import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { COLUMNISTS } from '../data/columnists';
import { Post } from '../types';
import { handleImageError } from '../utils/db';

interface Props {
  slug: string;
  posts: Post[];
  syncDone: boolean;
  onNavigate: (view: string, param?: string) => void;
  formatDateStr: (dateStr: string) => string;
}

export default function ColumnistPage({ slug, posts, syncDone, onNavigate, formatDateStr }: Props) {
  const columnist = COLUMNISTS.find((c) => c.slug === slug);

  if (!columnist) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 px-6 py-16 text-center">
        <strong className="font-serif text-2xl text-neutral-900">Coluna não encontrada.</strong>
        <a href="/#portal-columnists" className="text-gold-500 font-bold hover:underline">
          Voltar às colunas
        </a>
      </div>
    );
  }

  const articles = posts
    .filter(
      (p) =>
        columnist.authorIds.includes(p.authorId) &&
        p.status === 'published' &&
        (!p.publishedAt || new Date(p.publishedAt).getTime() <= Date.now())
    )
    .sort(
      (a, b) =>
        new Date(b.publishedAt || b.createdAt).getTime() -
        new Date(a.publishedAt || a.createdAt).getTime()
    );

  return (
    <div className="max-w-4xl mx-auto px-4 md:px-8 py-10 space-y-10">
      <a
        href="/#portal-columnists"
        className="inline-flex items-center gap-2 text-sm font-bold text-gold-500 hover:underline"
      >
        <ArrowLeft size={16} /> Voltar às colunas
      </a>

      <header className="flex flex-col sm:flex-row items-start gap-6">
        <img
          src={columnist.photoUrl}
          alt={columnist.name}
          style={{ objectPosition: columnist.objectPosition }}
          className="w-28 h-28 md:w-36 md:h-36 rounded-full object-cover border-2 border-black/10 shadow-md flex-shrink-0"
        />
        <div className="space-y-3">
          <p className="font-sans text-xs md:text-sm font-bold uppercase tracking-widest text-gold-500">
            {columnist.columnTitle}
          </p>
          <h1 className="font-serif font-black tracking-tight text-3xl md:text-4xl text-neutral-900">
            {columnist.name}
          </h1>
          <p className="font-sans text-base md:text-lg leading-relaxed text-neutral-700">
            {columnist.presentation}
          </p>
        </div>
      </header>

      <section className="space-y-6">
        <h2 className="font-serif font-black text-xl md:text-2xl text-neutral-900 border-b border-black/10 pb-2">
          Artigos
        </h2>
        {!syncDone ? (
          <p className="text-neutral-500">Carregando artigos…</p>
        ) : articles.length === 0 ? (
          <p className="text-neutral-500">Em breve, novos artigos.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {articles.map((post) => (
              <a
                key={post.id}
                href={`/article/${post.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('article', post.slug);
                }}
                className="group block space-y-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500 rounded-xl"
              >
                {post.imageUrl && (
                  <div className="aspect-video w-full overflow-hidden rounded-lg">
                    <img
                      src={post.imageUrl}
                      alt=""
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                      referrerPolicy="no-referrer"
                      onError={handleImageError}
                    />
                  </div>
                )}
                <h3 className="font-serif font-bold text-base md:text-lg text-neutral-900 group-hover:text-gold-500 transition leading-snug">
                  {post.title}
                </h3>
                {post.summary && (
                  <p className="text-sm text-neutral-600 leading-normal line-clamp-2 font-sans">
                    {post.summary}
                  </p>
                )}
                <p className="text-xs font-mono text-neutral-500">
                  {formatDateStr(post.publishedAt || post.createdAt)}
                </p>
              </a>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
