/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * "Ouvir a matéria" player. Narration uses neural voices served by /api/tts
 * (pt-BR Thalita, en-US Aria newscast, es-ES Ximena, with fallbacks) played through a real audio
 * element, so pause, volume and progress behave like a normal player.
 * Browser speech synthesis is only a fallback if the audio service fails.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Headphones, Pause, Play, RotateCcw, Square, Volume2 } from 'lucide-react';
import { trackGa4Event } from '../lib/analytics';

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
  error: 'Não foi possível narrar agora',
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

/** Sentence-aligned chunks: short enough for one TTS request, long enough to flow. */
function splitIntoChunks(text: string, maxLength = 560): string[] {
  const sentences = text.match(/[^.!?…]+[.!?…]+["'”)]?\s*|[^.!?…]+$/g) || [text];
  const chunks: string[] = [];
  let current = '';
  for (const raw of sentences) {
    const sentence = raw.trim();
    if (!sentence) continue;
    if (sentence.length > maxLength) {
      if (current) chunks.push(current);
      current = '';
      let part = '';
      for (const word of sentence.split(/\s+/)) {
        if (`${part} ${word}`.trim().length > maxLength && part) {
          chunks.push(part);
          part = word;
        } else part = `${part} ${word}`.trim();
      }
      if (part) chunks.push(part);
      continue;
    }
    if (`${current} ${sentence}`.trim().length > maxLength && current) {
      chunks.push(current);
      current = sentence;
    } else current = `${current} ${sentence}`.trim();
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
  if (!translated || typeof translated !== 'string' || /MYMEMORY WARNING|USED ALL AVAILABLE FREE TRANSLATIONS/i.test(translated) || Number(data?.responseStatus) >= 400) {
    throw new Error('translation_failed');
  }
  return translated;
}

async function translateChunks(chunks: string[], language: NarrationLanguage): Promise<string[]> {
  if (language === 'pt-BR') return chunks;
  const target = language === 'en-US' ? 'en' : 'es';
  const translated: string[] = [];
  for (const chunk of chunks) translated.push(await translateChunk(chunk, target));
  return translated;
}

/** Fallback only: score browser voices so natural/neural ones win over robotic defaults. */
function pickBrowserVoice(language: NarrationLanguage): SpeechSynthesisVoice | undefined {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return undefined;
  const score = (voice: SpeechSynthesisVoice): number => {
    const name = voice.name.toLowerCase();
    let value = 0;
    if (voice.lang.toLowerCase() === language.toLowerCase()) value += 40;
    else if (voice.lang.toLowerCase().startsWith(language.slice(0, 2))) value += 15;
    else return -1;
    if (/natural|neural/.test(name)) value += 30;
    if (/thalita|francisca|antonio|aria|jenny|ava|ximena|elvira|alvaro/.test(name)) value += 25;
    if (/google/.test(name)) value += 18;
    if (/microsoft/.test(name)) value += 12;
    if (/online/.test(name)) value += 8;
    if (voice.default) value += 2;
    return value;
  };
  return window.speechSynthesis.getVoices().map((v) => ({ v, s: score(v) })).filter((x) => x.s >= 0).sort((a, b) => b.s - a.s)[0]?.v;
}

export default function ArticleAudioPlayer({ title, summary, contentHtml }: ArticleAudioPlayerProps) {
  const [language, setLanguage] = useState<NarrationLanguage>('pt-BR');
  const [volume, setVolume] = useState(1);
  const [status, setStatus] = useState<PlayerStatus>('idle');
  const [currentChunk, setCurrentChunk] = useState(0);
  const [totalChunks, setTotalChunks] = useState(0);
  const [chunkProgress, setChunkProgress] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const statusRef = useRef<PlayerStatus>('idle');
  const languageRef = useRef<NarrationLanguage>('pt-BR');
  const volumeRef = useRef(1);
  const chunksRef = useRef<string[]>([]);
  const indexRef = useRef(0);
  const sessionRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const translatedCacheRef = useRef<Partial<Record<NarrationLanguage, string[]>>>({});
  const fallbackRef = useRef(false);

  const sourceText = useMemo(() => {
    const body = htmlToPlainText(contentHtml);
    return [title, summary, body].filter(Boolean).join('. ').replace(/(\.\s*){2,}/g, '. ').trim();
  }, [title, summary, contentHtml]);
  const sourceChunks = useMemo(() => splitIntoChunks(sourceText), [sourceText]);

  const setPlayerStatus = useCallback((next: PlayerStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const getAudio = useCallback((): HTMLAudioElement => {
    if (!audioRef.current) {
      const audio = new Audio();
      audio.preload = 'auto';
      audioRef.current = audio;
    }
    audioRef.current.volume = volumeRef.current;
    return audioRef.current;
  }, []);

  const stopNarration = useCallback((nextStatus: PlayerStatus = 'idle') => {
    sessionRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    indexRef.current = 0;
    setCurrentChunk(0);
    setChunkProgress(0);
    setPlayerStatus(nextStatus);
  }, [setPlayerStatus]);

  useEffect(() => { languageRef.current = language; }, [language]);
  useEffect(() => {
    volumeRef.current = volume;
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  useEffect(() => {
    translatedCacheRef.current = {};
    audioCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
    audioCacheRef.current.clear();
    setTotalChunks(sourceChunks.length);
    stopNarration('idle');
    setNotice(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceText]);

  useEffect(() => () => {
    sessionRef.current += 1;
    if (audioRef.current) audioRef.current.pause();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  }, []);

  const fetchChunkAudio = useCallback(async (index: number): Promise<string> => {
    const key = `${languageRef.current}:${index}`;
    const cached = audioCacheRef.current.get(key);
    if (cached) return cached;
    let response: Response | null = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: chunksRef.current[index], lang: languageRef.current }),
      });
      if (response.ok) break;
      await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
    }
    if (!response || !response.ok) throw new Error('tts_failed');
    const blob = await response.blob();
    if (!blob.size) throw new Error('tts_empty');
    const url = URL.createObjectURL(blob);
    audioCacheRef.current.set(key, url);
    return url;
  }, []);

  const speakFallback = useCallback((startIndex: number, session: number) => {
    const chunks = chunksRef.current;
    if (startIndex >= chunks.length) {
      setCurrentChunk(chunks.length);
      setChunkProgress(0);
      setPlayerStatus('finished');
      return;
    }
    indexRef.current = startIndex;
    setCurrentChunk(startIndex + 1);
    setChunkProgress(0);
    setPlayerStatus('playing');
    const utterance = new SpeechSynthesisUtterance(chunks[startIndex]);
    utterance.lang = languageRef.current;
    utterance.volume = volumeRef.current;
    utterance.rate = 0.94;
    utterance.pitch = 0.98;
    const voice = pickBrowserVoice(languageRef.current);
    if (voice) utterance.voice = voice;
    utterance.onend = () => {
      if (sessionRef.current !== session || statusRef.current === 'paused') return;
      window.setTimeout(() => { if (sessionRef.current === session) speakFallback(startIndex + 1, session); }, 320);
    };
    utterance.onerror = (event) => {
      if (sessionRef.current !== session || event.error === 'canceled' || event.error === 'interrupted') return;
      setNotice('A narração foi interrompida pelo navegador. Toque em ouvir para tentar novamente.');
      setPlayerStatus('error');
    };
    window.speechSynthesis.speak(utterance);
  }, [setPlayerStatus]);

  const playFrom = useCallback(async (startIndex: number, session: number) => {
    const chunks = chunksRef.current;
    if (startIndex >= chunks.length) {
      indexRef.current = chunks.length;
      setCurrentChunk(chunks.length);
      setChunkProgress(0);
      setPlayerStatus('finished');
      return;
    }
    indexRef.current = startIndex;
    setCurrentChunk(startIndex + 1);
    setChunkProgress(0);

    if (fallbackRef.current) {
      speakFallback(startIndex, session);
      return;
    }

    setPlayerStatus('loading');
    let url: string;
    try {
      url = await fetchChunkAudio(startIndex);
    } catch {
      if (sessionRef.current !== session) return;
      fallbackRef.current = true;
      setNotice('A voz natural não respondeu agora. Seguindo com a melhor voz do seu navegador.');
      speakFallback(startIndex, session);
      return;
    }
    if (sessionRef.current !== session) return;

    const audio = getAudio();
    audio.src = url;
    audio.volume = volumeRef.current;
    audio.ontimeupdate = () => {
      if (sessionRef.current === session && audio.duration > 0) setChunkProgress(audio.currentTime / audio.duration);
    };
    audio.onended = () => {
      if (sessionRef.current === session) void playFrom(startIndex + 1, session);
    };
    audio.onerror = () => {
      if (sessionRef.current !== session) return;
      fallbackRef.current = true;
      speakFallback(startIndex, session);
    };
    try {
      await audio.play();
      if (sessionRef.current !== session) return;
      setPlayerStatus('playing');
      // Prefetch the next chunk so there is no gap between paragraphs.
      if (startIndex + 1 < chunks.length) void fetchChunkAudio(startIndex + 1).catch(() => undefined);
    } catch {
      if (sessionRef.current === session) setPlayerStatus('paused');
    }
  }, [fetchChunkAudio, getAudio, setPlayerStatus, speakFallback]);

  const startNarration = useCallback(async (fromIndex = 0) => {
    const session = sessionRef.current + 1;
    sessionRef.current = session;
    if (audioRef.current) audioRef.current.pause();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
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
          setNotice('A tradução não respondeu agora. A narração seguirá no texto original, com a voz do idioma escolhido.');
        }
        translatedCacheRef.current[languageRef.current] = chunks;
      }
      if (sessionRef.current !== session) return;
      chunksRef.current = chunks;
      setTotalChunks(chunks.length);
      await playFrom(fromIndex, session);
    } catch {
      if (sessionRef.current !== session) return;
      setNotice('Não foi possível preparar a narração. Tente novamente.');
      setPlayerStatus('error');
    }
  }, [playFrom, setPlayerStatus, sourceChunks]);

  const handlePlayPause = () => {
    if (status === 'playing') {
      if (fallbackRef.current) window.speechSynthesis.pause();
      else audioRef.current?.pause();
      setPlayerStatus('paused');
      return;
    }
    if (status === 'paused') {
      trackGa4Event('audio_play', { language, page_path: window.location.pathname, resumed: true });
      setPlayerStatus('playing');
      if (fallbackRef.current) window.speechSynthesis.resume();
      else void audioRef.current?.play().catch(() => setPlayerStatus('paused'));
      return;
    }
    trackGa4Event('audio_play', { language, page_path: window.location.pathname, resumed: false });
    void startNarration(0);
  };

  const handleLanguageChange = (nextLanguage: NarrationLanguage) => {
    if (nextLanguage === language) return;
    const wasActive = status === 'playing' || status === 'paused' || status === 'loading';
    stopNarration('idle');
    languageRef.current = nextLanguage;
    setLanguage(nextLanguage);
    setNotice(null);
    if (wasActive) window.setTimeout(() => void startNarration(0), 0);
  };

  const handleSeek = (event: React.MouseEvent<HTMLDivElement>) => {
    if (totalChunks === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const target = Math.min(totalChunks - 1, Math.floor(ratio * totalChunks));
    void startNarration(target);
  };

  const progress = totalChunks > 0
    ? Math.round(((Math.max(0, currentChunk - 1) + chunkProgress) / totalChunks) * 100)
    : 0;
  const isPlaying = status === 'playing';
  const isLoading = status === 'loading';

  return (
    <section aria-label="Ouvir a matéria" className="bg-gold-950/15 rounded-xl border border-gold-500/20 overflow-hidden mb-8 shadow-sm">
      <div className="bg-gold-950/30 border-b border-gold-500/25 px-4 sm:px-5 py-3 flex items-center gap-2 text-xs font-bold text-gold-400 uppercase tracking-widest font-sans">
        <Headphones size={15} className="text-gold-400 shrink-0" />
        <span>Ouvir a matéria</span>
      </div>

      <div className="p-4 sm:p-5 font-sans">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handlePlayPause}
            disabled={isLoading || sourceChunks.length === 0}
            aria-label={isPlaying ? 'Pausar narração' : 'Ouvir narração da matéria'}
            className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gold-500 text-neutral-950 shadow-lg shadow-gold-500/10 transition hover:bg-gold-600 disabled:cursor-wait disabled:opacity-60"
          >
            {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" className="ml-1" />}
          </button>

          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-neutral-900" aria-live="polite">
              {isLoading ? 'Preparando a narração...' : STATUS_LABEL[status]}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-luxury-gray-300">
              Narração do texto completo da matéria, no idioma escolhido.
            </p>
            <div
              className="mt-3 h-3 cursor-pointer rounded-full bg-luxury-gray-200/70 py-1 -my-1 bg-clip-content"
              role="progressbar"
              aria-label="Progresso da narração, toque para avançar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              onClick={handleSeek}
            >
              <div className="h-1.5 rounded-full bg-gold-500 transition-all duration-300" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-1.5 text-[11px] font-mono text-luxury-gray-400">
              {totalChunks > 0 ? `Trecho ${Math.min(currentChunk, totalChunks)} de ${totalChunks} · ${progress}%` : 'Sem texto para narrar'}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void startNarration(0)}
              disabled={isLoading || sourceChunks.length === 0}
              aria-label="Reiniciar narração"
              title="Reiniciar"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-luxury-gray-200 bg-luxury-gray-100 text-luxury-gray-300 transition hover:text-gold-400 disabled:opacity-50"
            >
              <RotateCcw size={16} />
            </button>
            <button
              type="button"
              onClick={() => stopNarration('idle')}
              disabled={status === 'idle' || status === 'finished'}
              aria-label="Parar narração"
              title="Parar"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-luxury-gray-200 bg-luxury-gray-100 text-luxury-gray-300 transition hover:text-gold-400 disabled:opacity-50"
            >
              <Square size={15} fill="currentColor" />
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-4 border-t border-gold-500/15 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Idioma da narração">
            {LANGUAGE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => handleLanguageChange(option.value)}
                aria-pressed={language === option.value}
                title={option.label}
                className={`min-h-[44px] rounded-full border px-4 py-2 text-xs font-bold tracking-wider transition ${
                  language === option.value
                    ? 'border-gold-500 bg-gold-500 text-neutral-950'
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
            <Volume2 size={17} className="text-gold-400 shrink-0" aria-hidden="true" />
            <span>Volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(event) => setVolume(Number(event.target.value))}
              aria-label="Volume da narração"
              className="h-11 w-full min-w-[120px] flex-1 accent-[#d4af37] sm:w-32 sm:flex-none"
            />
            <span className="w-10 shrink-0 font-mono text-[11px] text-luxury-gray-400">{Math.round(volume * 100)}%</span>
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
