import React, { useEffect, useState } from 'react';
import { Bookmark, Check, ChevronRight, Flame, Instagram } from 'lucide-react';
import type { Post } from '../types';
import { seriesFor, withArticleImage } from '../lib/articleMedia';
import ReachNewsletterForm from './ReachNewsletterForm';

export function ReadingProgress() {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const onScroll = () => {
      const el = document.documentElement;
      const max = el.scrollHeight - el.clientHeight;
      setProgress(max > 0 ? Math.min(100, (el.scrollTop / max) * 100) : 0);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return <div aria-hidden="true" className="fixed left-0 top-0 z-[70] h-[3px] bg-gold-500 transition-[width] duration-150" style={{ width: `${progress}%` }} />;
}

export function RetentionBox({ post }: { post: Post }) {
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    try {
      const savedList = JSON.parse(localStorage.getItem('alb_saved_articles') || '[]');
      setSaved(Array.isArray(savedList) && savedList.includes(post.slug));
      localStorage.setItem('alb_last_article', JSON.stringify({ slug: post.slug, title: post.title, at: Date.now() }));
    } catch {}
  }, [post.slug, post.title]);

  const toggleSaved = () => {
    try {
      const list: string[] = JSON.parse(localStorage.getItem('alb_saved_articles') || '[]');
      const next = saved ? list.filter((s) => s !== post.slug) : [post.slug, ...list].slice(0, 30);
      localStorage.setItem('alb_saved_articles', JSON.stringify(next));
      setSaved(!saved);
    } catch {}
  };

  return (
    <section aria-label="Continue no Além do Bilhão" className="my-10 rounded-2xl border border-gold-500/30 bg-luxury-gray-100/50 p-5 sm:p-7">
      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-gold-400">Newsletter do Além do Bilhão</p>
      <h2 className="mt-2 font-serif text-xl font-black leading-tight text-neutral-900 sm:text-2xl">Receba a leitura fria do jogo do capital no seu e-mail.</h2>
      <p className="mt-2 text-sm leading-relaxed text-luxury-gray-300">Capital, poder e os números da disputa, com fonte raiz. Sem ruído, sem coaching. Confirmação em duas etapas, cancele quando quiser.</p>
      <div className="mt-4">
        <ReachNewsletterForm />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <a href="https://www.instagram.com/alemdobilhao/" target="_blank" rel="noreferrer" className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-luxury-gray-200 px-4 text-xs font-bold text-neutral-900 transition hover:border-gold-400 hover:text-gold-400"><Instagram size={14} /> Seguir no Instagram</a>
        <a href="https://www.threads.com/@alemdobilhao" target="_blank" rel="noreferrer" className="inline-flex min-h-[40px] items-center rounded-full border border-luxury-gray-200 px-4 text-xs font-bold text-neutral-900 transition hover:border-gold-400 hover:text-gold-400">Seguir no Threads</a>
        <button type="button" onClick={toggleSaved} className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-luxury-gray-200 px-4 text-xs font-bold text-neutral-900 transition hover:border-gold-400 hover:text-gold-400">
          {saved ? <Check size={14} /> : <Bookmark size={14} />} {saved ? 'Matéria salva' : 'Salvar para ler depois'}
        </button>
      </div>
    </section>
  );
}

export function MostReadAndSeries({ post, allPosts, onNavigate }: { post: Post; allPosts: Post[]; onNavigate: (view: string, param?: string) => void }) {
  const now = Date.now();
  const published = allPosts.filter((p) => p.status === 'published' && p.id !== post.id && (!p.publishedAt || new Date(p.publishedAt).getTime() <= now));
  const mostRead = [...published].sort((a, b) => (b.views || 0) - (a.views || 0) || new Date(b.publishedAt || b.createdAt).getTime() - new Date(a.publishedAt || a.createdAt).getTime()).slice(0, 5).map(withArticleImage);
  const series = seriesFor(post);
  const seriesPosts = series ? series.slugs.map((slug) => allPosts.find((p) => p.slug === slug)).filter((p): p is Post => Boolean(p)).map(withArticleImage) : [];

  return (
    <div className="my-12 grid grid-cols-1 gap-8 lg:grid-cols-2">
      <section aria-label="Mais lidas">
        <h2 className="flex items-center gap-2 font-serif text-xl font-black uppercase tracking-tight text-neutral-900"><Flame size={18} className="text-gold-400" /> Mais lidas</h2>
        <ol className="mt-4 divide-y divide-luxury-gray-200 border-y border-luxury-gray-200">
          {mostRead.map((p, i) => (
            <li key={p.id}>
              <button type="button" onClick={() => onNavigate('article', p.slug)} className="group flex w-full items-start gap-3 py-3 text-left">
                <span className="font-serif text-2xl font-black leading-none text-gold-500">{i + 1}</span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold leading-snug text-neutral-900 group-hover:text-gold-400">{p.title}</span>
                  <span className="mt-1 block text-[11px] font-mono uppercase tracking-wider text-luxury-gray-400">{p.readingTime} min de leitura</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </section>
      {series && seriesPosts.length > 1 ? (
        <section aria-label={`Série ${series.name}`} className="rounded-2xl border border-luxury-gray-200 bg-luxury-gray-100/40 p-5">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-gold-400">Série</p>
          <h2 className="mt-1 font-serif text-xl font-black text-neutral-900">{series.name}</h2>
          <p className="mt-1 text-sm leading-relaxed text-luxury-gray-300">{series.description}</p>
          <div className="mt-4 space-y-2">
            {seriesPosts.map((p) => (
              <button key={p.id} type="button" disabled={p.slug === post.slug} onClick={() => onNavigate('article', p.slug)} className="group flex w-full items-center gap-3 rounded-xl border border-luxury-gray-200 p-2 text-left transition enabled:hover:border-gold-400 disabled:opacity-70">
                <img src={p.imageUrl || undefined} alt="" loading="lazy" className="h-14 w-20 shrink-0 rounded-lg object-cover" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                <span className="min-w-0 flex-1 text-sm font-bold leading-snug text-neutral-900 group-hover:text-gold-400">{p.title}{p.slug === post.slug ? ' · você está aqui' : ''}</span>
                <ChevronRight size={16} className="shrink-0 text-gold-400" />
              </button>
            ))}
          </div>
        </section>
      ) : (
        <section aria-label="Newsletter do Além do Bilhão" className="rounded-2xl border border-luxury-gray-200 bg-luxury-gray-100/40 p-5">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-gold-400">Newsletter</p>
          <h2 className="mt-1 font-serif text-xl font-black text-neutral-900">A próxima leitura chega no seu e-mail.</h2>
          <p className="mt-2 text-sm leading-relaxed text-luxury-gray-300">Entre para a newsletter e receba capital, poder e geopolítica sem depender do algoritmo.</p>
          <a href="/newsletter" className="mt-4 inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-gold-500 px-4 text-sm font-bold text-neutral-950 hover:bg-gold-600">Assinar a newsletter <ChevronRight size={16} /></a>
        </section>
      )}
    </div>
  );
}
