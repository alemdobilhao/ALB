/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Headphones, Pause, Play, RotateCcw, Square, Volume2 } from 'lucide-react';

type NarrationLanguage = 'pt-BR' | 'en-US' | 'es-ES';
type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'finished' | 'error';

interface ArticleAudioPlayerProps {
  title: string;
  summary?: string;
  contentHtml: string;
}

const LANGUAGE_OPTIONS: Array<{ value: NarrationLanguage; label: string; shortLabel: string }> = [
  { value: 'pt-BR', label: 'Português', shortLabel: 'PT' },
  { value: 'en-US', label: 'English', shortLabel: 'EN' },
  { value: 'es-ES', label: 'Español', shortLabel: 'ES' },
];

const STATUS_LABEL: Record<PlayerStatus, string> = {
  idle: 'Pronto para ouvir',
  loading: 'Preparando a narração',
  playing: 'Narrando a matéria',
  paused: 'Narração pausada',
  finished: 'Narração concluída',
  error: 'Não foi possível narrar neste navegador',
};

function htmlToPlainText(html: string): string {
  if (!html) return '';

  const withBreaks = html
    .replace(/<\s*br\s*\/?\s*>/gi, '. ')
    .replace(/<\/\s*(p|h1|h2|h3|h4|li|blockquote)\s*>/gi, '. ');

  if (typeof document !== 'undefined') {
    const container = document.createElement('div');
    container.innerHTML = withBreaks;
    return (container.textContent || '')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/\s+/g, ' ')
      .replace(/\s+([.,;:!?])/g, '$1')
      .replace(/(\.\s*){2,}/g, '. ')
      .trim();
  }

  return withBreaks.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function splitIntoChunks(text: string, maxLength = 450): string[] {
  const sentences = text.match(/[^.!?]+[.!?]+["'”)]?\s*|[^.!?]+$/g) || [text];
  const chunks: string[] = [];
  let current = '';

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;

    if (sentence.length > maxLength) {
      if (current) chunks.push(current);
      current = '';
      const words = sentence.split(/\s+/);
      let part = '';
      for (const word of words) {
        if (`${part} ${word}`.trim().length > maxLength && part) {
          chunks.push(part);
          part = word;
        } else {
          part = `${part} ${word}`.trim();
        }
      }
      if (part) chunks.push(part);
      continue;
    }

    if (`${current} ${sentence}`.trim().length > maxLength && current) {
      chunks.push(current);
      current = sentence;
    } else {
      current = `${current} ${sentence}`.trim();
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

async function translateChunk(chunk: string, target: 'en' | 'es'): Promise<string> {
  const endpoint = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunk)}&langpair=${encodeURIComponent(`pt|${target}`)}&de=${encodeURIComponent('contatoalemdobilhao@gmail.com')}`;
  const response = await fetch(endpoint);
  if (!response.ok) throw new Error('translation_failed');
  const data = await response.json();
  const translated = data?.responseData?.translatedText;
  if (
    !translated ||
    typeof translated !== 'string' ||
    /MYMEMORY WARNING|USED ALL AVAILABLE FREE TRANSLATIONS/i.test(translated) ||
    Number(data?.responseStatus) >= 400
  ) {
    throw new Error('translation_failed');
  }
  return translated;
}

async function translateChunks(chunks: string[], language: NarrationLanguage): Promise<string[]> {
  if (language === 'pt-BR') return chunks;
  const target = language === 'en-US' ? 'en' : 'es';
  const translated: string[] = [];

  // Sequential requests keep the free translation endpoint reliable and preserve order.
  for (const chunk of chunks) {
    // MyMemory accepts up to 500 characters per query; narration chunks are smaller.
    translated.push(await translateChunk(chunk, target));
  }

  return translated;
}

function pickVoice(language: NarrationLanguage): SpeechSynthesisVoice | undefined {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return undefined;
  const voices = window.speechSynthesis.getVoices();
  const exact = voices.filter((voice) => voice.lang.toLowerCase() === language.toLowerCase());
  const sameLanguage = voices.filter((voice) =>
    voice.lang.toLowerCase().startsWith(language.slice(0, 2).toLowerCase()),
  );
  const candidates = exact.length ? exact : sameLanguage;

  return (
    candidates.find((voice) => /natural|neural|google|microsoft/i.test(voice.name)) ||
    candidates.find((voice) => voice.default) ||
    candidates[0]
  );
}

export default function ArticleAudioPlayer({ title, summary, contentHtml }: ArticleAudioPlayerProps) {
  const [language, setLanguage] = useState<NarrationLanguage>('pt-BR');
  const [volume, setVolume] = useState(1);
  const [status, setStatus] = useState<PlayerStatus>('idle');
  const [currentChunk, setCurrentChunk] = useState(0);
  const [totalChunks, setTotalChunks] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const statusRef = useRef<PlayerStatus>('idle');
  const languageRef = useRef<NarrationLanguage>('pt-BR');
  const volumeRef = useRef(1);
  const chunksRef = useRef<string[]>([]);
  const indexRef = useRef(0);
  const sessionRef = useRef(0);
  const translatedCacheRef = useRef<Partial<Record<NarrationLanguage, string[]>>>({});

  const sourceText = useMemo(() => {
    const body = htmlToPlainText(contentHtml);
    return [title, summary, body].filter(Boolean).join('. ').replace(/(\.\s*){2,}/g, '. ').trim();
  }, [title, summary, contentHtml]);

  const sourceChunks = useMemo(() => splitIntoChunks(sourceText), [sourceText]);

  const setPlayerStatus = useCallback((next: PlayerStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const stopNarration = useCallback((nextStatus: PlayerStatus = 'idle') => {
    sessionRef.current += 1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    indexRef.current = 0;
    setCurrentChunk(0);
    setPlayerStatus(nextStatus);
  }, [setPlayerStatus]);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);

  useEffect(() => {
    translatedCacheRef.current = {};
    setTotalChunks(sourceChunks.length);
    stopNarration('idle');
    setNotice(null);
    // A new article must never inherit narration from the previous one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceText]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return undefined;
    const loadVoices = () => window.speechSynthesis.getVoices();
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
      sessionRef.current += 1;
      window.speechSynthesis.cancel();
    };
  }, []);

  const speakFrom = useCallback(
    (startIndex: number, session: number) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setPlayerStatus('error');
        return;
      }

      const chunks = chunksRef.current;
      if (startIndex >= chunks.length) {
        indexRef.current = chunks.length;
        setCurrentChunk(chunks.length);
        setPlayerStatus('finished');
        return;
      }

      indexRef.current = startIndex;
      setCurrentChunk(startIndex + 1);
      setPlayerStatus('playing');

      const utterance = new SpeechSynthesisUtterance(chunks[startIndex]);
      utterance.lang = languageRef.current;
      utterance.volume = volumeRef.current;
      utterance.rate = 1;
      utterance.pitch = 1;
      const voice = pickVoice(languageRef.current);
      if (voice) utterance.voice = voice;

      utterance.onend = () => {
        if (sessionRef.current !== session || statusRef.current === 'paused') return;
        speakFrom(startIndex + 1, session);
      };
      utterance.onerror = (event) => {
        if (sessionRef.current !== session) return;
        if (event.error === 'canceled' || event.error === 'interrupted') return;
        setNotice('A narração foi interrompida pelo navegador. Toque em ouvir para tentar novamente.');
        setPlayerStatus('error');
      };

      window.speechSynthesis.speak(utterance);
    },
    [setPlayerStatus],
  );

  const startNarration = useCallback(async () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setNotice('Este navegador não oferece narração por voz.');
      setPlayerStatus('error');
      return;
    }

    const session = sessionRef.current + 1;
    sessionRef.current = session;
    window.speechSynthesis.cancel();
    setNotice(null);
    setPlayerStatus('loading');

    try {
      let chunks = translatedCacheRef.current[languageRef.current];
      if (!chunks) {
        try {
          chunks = await translateChunks(sourceChunks, languageRef.current);
        } catch {
          if (languageRef.current === 'pt-BR') throw new Error('narration_failed');
          chunks = sourceChunks;
          setNotice(
            'A tradução não respondeu agora. A narração seguirá no texto original, com a voz do idioma escolhido.',
          );
        }
        translatedCacheRef.current[languageRef.current] = chunks;
      }

      if (sessionRef.current !== session) return;
      chunksRef.current = chunks;
      setTotalChunks(chunks.length);
      speakFrom(0, session);
    } catch {
      if (sessionRef.current !== session) return;
      setNotice('Não foi possível preparar a narração. Tente novamente.');
      setPlayerStatus('error');
    }
  }, [setPlayerStatus, sourceChunks, speakFrom]);

  const handlePlayPause = () => {
    if (status === 'playing') {
      window.speechSynthesis.pause();
      setPlayerStatus('paused');
      return;
    }

    if (status === 'paused') {
      setPlayerStatus('playing');
      window.speechSynthesis.resume();
      return;
    }

    void startNarration();
  };

  const handleLanguageChange = (nextLanguage: NarrationLanguage) => {
    if (nextLanguage === language) return;
    const wasActive = status === 'playing' || status === 'paused' || status === 'loading';
    stopNarration('idle');
    languageRef.current = nextLanguage;
    setLanguage(nextLanguage);
    setNotice(null);
    if (wasActive) {
      window.setTimeout(() => void startNarration(), 0);
    }
  };

  const progress = totalChunks > 0 ? Math.round((currentChunk / totalChunks) * 100) : 0;
  const isPlaying = status === 'playing';
  const isLoading = status === 'loading';

  return (
    <section
      aria-label="Ouvir a matéria"
      className="bg-gold-950/15 rounded-xl border border-gold-500/20 overflow-hidden mb-8 shadow-sm"
    >
      <div className="bg-gold-950/30 border-b border-gold-500/25 px-5 py-3 flex items-center gap-2 text-xs font-bold text-gold-400 uppercase tracking-widest font-sans">
        <Headphones size={15} className="text-gold-400" />
        <span>Ouvir a matéria</span>
      </div>

      <div className="p-5 font-sans">
        <div className="flex flex-col gap-5 md:flex-row md:items-center">
          <button
            type="button"
            onClick={handlePlayPause}
            disabled={isLoading || sourceChunks.length === 0}
            aria-label={isPlaying ? 'Pausar narração' : 'Ouvir narração da matéria'}
            className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gold-500 text-luxury-gray-950 shadow-lg shadow-gold-500/10 transition hover:bg-gold-600 disabled:cursor-wait disabled:opacity-60"
          >
            {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" className="ml-1" />}
          </button>

          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white" aria-live="polite">
              {isLoading ? 'Preparando a narração...' : STATUS_LABEL[status]}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-luxury-gray-300">
              Narração do texto completo da matéria, no idioma escolhido.
            </p>
            <div
              className="mt-3 h-1.5 overflow-hidden rounded-full bg-luxury-gray-200/70"
              role="progressbar"
              aria-label="Progresso da narração"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
            >
              <div className="h-full bg-gold-500 transition-all duration-300" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-1.5 text-[11px] font-mono text-luxury-gray-400">
              {totalChunks > 0 ? `Trecho ${Math.min(currentChunk, totalChunks)} de ${totalChunks}` : 'Sem texto para narrar'}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void startNarration()}
              disabled={isLoading || sourceChunks.length === 0}
              aria-label="Reiniciar narração"
              title="Reiniciar"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-luxury-gray-200 bg-luxury-gray-100 text-luxury-gray-300 transition hover:text-gold-400 disabled:opacity-50"
            >
              <RotateCcw size={16} />
            </button>
            <button
              type="button"
              onClick={() => stopNarration('idle')}
              disabled={status === 'idle' || status === 'finished'}
              aria-label="Parar narração"
              title="Parar"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-luxury-gray-200 bg-luxury-gray-100 text-luxury-gray-300 transition hover:text-gold-400 disabled:opacity-50"
            >
              <Square size={15} fill="currentColor" />
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-4 border-t border-gold-500/15 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2" role="group" aria-label="Idioma da narração">
            {LANGUAGE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => handleLanguageChange(option.value)}
                aria-pressed={language === option.value}
                title={option.label}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-bold tracking-wider transition ${
                  language === option.value
                    ? 'border-gold-500 bg-gold-500 text-luxury-gray-950'
                    : 'border-luxury-gray-200 bg-luxury-gray-100 text-luxury-gray-300 hover:border-gold-500/50 hover:text-gold-400'
                }`}
              >
                {option.shortLabel}
              </button>
            ))}
            <span className="ml-1 text-xs text-luxury-gray-300">
              {LANGUAGE_OPTIONS.find((option) => option.value === language)?.label}
            </span>
          </div>

          <label className="flex items-center gap-3 text-xs font-semibold text-luxury-gray-300">
            <Volume2 size={17} className="text-gold-400" aria-hidden="true" />
            <span>Volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(event) => setVolume(Number(event.target.value))}
              aria-label="Volume da narração"
              className="w-32 accent-[#d4af37]"
            />
            <span className="w-10 font-mono text-[11px] text-luxury-gray-400">{Math.round(volume * 100)}%</span>
          </label>
        </div>

        {notice && (
          <p className="mt-4 rounded-lg border border-gold-500/20 bg-luxury-gray-950/40 px-4 py-3 text-xs leading-relaxed text-luxury-gray-300" role="status">
            {notice}
          </p>
        )}
      </div>
    </section>
  );
}
