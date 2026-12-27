/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Calendar, 
  Clock, 
  User as UserIcon, 
  Share2, 
  Facebook, 
  Twitter, 
  Linkedin, 
  Copy, 
  MessageSquare, 
  ChevronRight, 
  Play, 
  Check,
  Award,
  Sparkles
} from 'lucide-react';
import { Post, Comment, User, Category } from '../types';
import ArticleAudioPlayer from './ArticleAudioPlayer';
import InstagramEmbed from './InstagramEmbed';
import ShareMenu from './ShareMenu';
import { copyArticleLink, shareArticle, type SharePlatform } from '../lib/share';
import { trackPageView } from '../lib/analytics';
import { ReadingProgress, RetentionBox, MostReadAndSeries } from './Retention';
import { resolveArticleImage, enrichArticleHtml, relatedPosts, coverSrcSet, coverDerivative, hubsForPost, indiceForPost, indiceUpdateForPost } from '../lib/articleMedia';
import { 
  getUserById, 
  getCategoryById, 
  getComments, 
  saveComment, 
  getPosts, 
  incrementPostViews,
  handleImageError
} from '../utils/db';

interface ArticleViewProps {
  post: Post | null;
  onNavigate: (view: string, param?: string) => void;
}

export default function ArticleView({ post, onNavigate }: ArticleViewProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [author, setAuthor] = useState<User | null>(null);
  const [category, setCategory] = useState<Category | null>(null);
  
  // Comment Form fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [commentText, setCommentText] = useState('');
  const [commentSubmitted, setCommentSubmitted] = useState(false);
  
  // Interaction effects
  const [copiedLink, setCopiedLink] = useState(false);
  const [likesCount, setLikesCount] = useState(Math.floor(Math.random() * 120) + 40);
  const [liked, setLiked] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  const showShareFeedback = (message: string) => {
    setShareFeedback(message);
    setTimeout(() => setShareFeedback(null), 3500);
  };

  const handleDirectShare = async (platform: SharePlatform) => {
    if (!post) return;
    const result = await shareArticle(platform, { title: post.title, text: post.summary, slug: post.slug });
    if (result === 'copied') showShareFeedback('Link copiado.');
    if (result === 'failed') showShareFeedback('Não foi possível compartilhar agora.');
  };

  // Load contextual relative nodes
  useEffect(() => {
    if (!post) return;
    
    // Register reading event
    incrementPostViews(post.id);
    trackPageView(`/article/${post.slug}`, post.slug);
    
    const loadedComments = getComments(post.id);
    setComments(loadedComments);
    
    const loadedAuthor = getUserById(post.authorId);
    if (loadedAuthor) setAuthor(loadedAuthor);
    
    const loadedCategory = getCategoryById(post.categoryId);
    if (loadedCategory) setCategory(loadedCategory);

    // Smooth scroll top on transition
    window.scrollTo({ top: 0, behavior: 'smooth' });
    
    // Reset comment form
    setCommentSubmitted(false);
  }, [post]);

  const handleCopyLink = async () => {
    if (!post) return;
    const copied = await copyArticleLink(post.slug);
    setCopiedLink(copied);
    showShareFeedback(copied ? 'Link copiado.' : 'Não foi possível copiar o link.');
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handlePostComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !commentText.trim()) return;

    saveComment(post.id, name, email, commentText);
    setCommentSubmitted(true);
    setName('');
    setEmail('');
    setCommentText('');

    // Force reload comment list
    const updated = getComments(post.id);
    setComments(updated);
  };

  if (!post) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center">
        <strong className="text-xl text-neutral-900">Além do Bilhão</strong>
        <span className="text-gold-400">Carregando a matéria…</span>
      </main>
    );
  }

  const allPosts = getPosts();
  const related = relatedPosts(post, allPosts, 4);
  const heroImage = resolveArticleImage(post);
  const enrichedContent = enrichArticleHtml(post, related);

  // Format date helper
  const formatDateStr = (dateStr: string) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    });
  };

  return (
    <><ReadingProgress /><article id={`article-${post.id}`} className="min-h-screen bg-luxury-gray-50 py-6 sm:py-8 lg:py-16 px-4 md:px-8 overflow-x-hidden font-sans selection:bg-gold-500 selection:text-black">
      <div className="max-w-4xl mx-auto">
        
        {/* BREADCRUMB */}
        <div className="flex min-w-0 items-center gap-1.5 text-xs text-luxury-gray-400 font-mono uppercase tracking-wider mb-6">
          <span onClick={() => onNavigate('home')} className="hover:text-gold-400 cursor-pointer transition">Início</span>
          <ChevronRight size={10} className="text-luxury-gray-555" />
          {category && (
            <span onClick={() => onNavigate('category', category.slug)} className="hover:text-gold-400 cursor-pointer transition">
              {category.name}
            </span>
          )}
          <ChevronRight size={10} className="text-luxury-gray-555" />
          <span className="text-luxury-gray-500 truncate min-w-0 max-w-[45vw] sm:max-w-xs">{post.title}</span>
        </div>

        {/* HEADER INFORMATION */}
        <div className="border-b border-luxury-gray-200 pb-8 mb-8">
          
          {category && (
            <span 
              onClick={() => onNavigate('category', category.slug)}
              className="inline-block bg-luxury-gray-950 text-gold-400 font-mono text-[10px] font-bold uppercase tracking-[0.2em] px-3.5 py-1.5 rounded mb-4 hover:bg-gold-500 hover:text-neutral-950 cursor-pointer transition border border-gold-500/20"
            >
              {category.name}
            </span>
          )}

          <h1 className="font-serif font-black text-3xl md:text-4xl lg:text-5xl text-neutral-900 leading-[1.125] tracking-tight mb-4">
            {post.title}
          </h1>

          <p className="text-base md:text-lg text-luxury-gray-300 font-medium leading-relaxed tracking-wide mb-6">
            {post.summary}
          </p>

          {/* EDITORIAL AUTHOR AND STATS PANEL */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            
            <div className="flex items-center gap-3">
              {author && (
                author.avatarUrl ? (
                  <img
                    src={author.avatarUrl}
                    alt={author.name}
                    className="w-11 h-11 rounded-full border border-gold-400/80 object-cover shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full border border-gold-400/80 bg-luxury-gray-100 flex items-center justify-center shrink-0">
                    <UserIcon className="w-5 h-5 text-gold-400" />
                  </div>
                )
              )}
              <div>
                <h3 className="text-xs font-bold text-neutral-900 uppercase tracking-wider">{author?.name || 'Allan Lucas'}</h3>
                <div className="flex items-center gap-2 text-[11px] text-luxury-gray-400 font-medium font-mono mt-0.5">
                  <span className="flex items-center gap-1"><Calendar size={12} className="text-gold-400" /> {formatDateStr(post.publishedAt || post.createdAt)}</span>
                  <span>•</span>
                  <span className="flex items-center gap-1"><Clock size={12} className="text-gold-400" /> {post.readingTime} min de leitura</span>
                </div>
              </div>
            </div>

            {/* Micro Interaction Actions */}
            <div className="flex items-center gap-2 text-xs">
              <button 
                onClick={() => { setLiked(!liked); setLikesCount(p => liked ? p - 1 : p + 1); }}
                className={`flex items-center gap-1.5 border px-3 py-1.5 rounded-full font-mono font-semibold transition ${
                  liked ? 'bg-gold-950/40 text-gold-400 border-gold-500/50' : 'bg-luxury-gray-100 hover:bg-luxury-gray-150 border-luxury-gray-200 text-luxury-gray-300'
                }`}
              >
                <span>👍</span>
                <span>{likesCount} Recomendar</span>
              </button>

              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="flex min-h-11 items-center gap-2 rounded-full bg-neutral-100 px-5 py-2.5 text-neutral-950 transition hover:bg-neutral-200"
                aria-haspopup="dialog"
              >
                <Share2 size={17} />
                <span className="text-sm font-bold">Compartilhar</span>
              </button>
            </div>

          </div>
        </div>

        {/* IMAGE COVER CONTAINER: only with a real cover, never the logo */}
        {heroImage && (
          <>
            <div className="w-full relative overflow-hidden rounded-xl border border-luxury-gray-200 shadow-md mb-10 bg-luxury-gray-150">
              <picture>
                <source type="image/webp" srcSet={coverSrcSet(post, 'webp')} sizes="(max-width: 820px) 100vw, 820px" />
                <img
                  src={coverDerivative(post, '800x450', 'jpg')}
                  srcSet={coverSrcSet(post, 'jpg')}
                  sizes="(max-width: 820px) 100vw, 820px"
                  alt={heroImage.alt}
                  width={1200}
                  height={675}
                  fetchPriority="high"
                  decoding="async"
                  className="aspect-[16/9] w-full object-cover"
                  referrerPolicy="no-referrer"
                  onError={handleImageError}
                />
              </picture>
            </div>
            <p className="-mt-7 mb-10 text-xs leading-relaxed text-luxury-gray-400">{heroImage.caption}</p>
          </>
        )}

        {/* DOUBLE COLUMN LAYOUT: SIDEBAR ACTIONS + RICH WEB CONTENT */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start mb-16">
          
          {/* Side Editorial Control Track */}
          <div className="lg:col-span-1 hidden lg:flex flex-col items-center gap-5 sticky top-28">
            <span className="text-[10px] font-mono font-bold text-luxury-gray-400 uppercase tracking-widest leading-none mb-1">Social</span>
            <button
              type="button"
              onClick={() => void handleDirectShare('whatsapp')}
              className="w-9 h-9 rounded-full bg-luxury-gray-100 border border-luxury-gray-200 flex items-center justify-center text-luxury-gray-300 hover:text-white hover:bg-emerald-600 hover:border-emerald-600 transition duration-300 transform hover:scale-110 shadow-sm"
              aria-label="Compartilhar no WhatsApp"
            >
              <MessageSquare size={15} />
            </button>
            <button
              onClick={() => void handleDirectShare('facebook')}
              className="w-8 h-8 rounded-full bg-luxury-gray-100 border border-luxury-gray-200 flex items-center justify-center text-luxury-gray-300 hover:text-white hover:bg-sky-700 hover:border-sky-705 transition duration-300 transform hover:scale-110 shadow-sm"
              aria-label="Compartilhar no Facebook"
            >
              <Facebook size={14} />
            </button>
            <button
              onClick={() => void handleDirectShare('x')}
              className="w-8 h-8 rounded-full bg-luxury-gray-100 border border-luxury-gray-200 flex items-center justify-center text-luxury-gray-300 hover:text-white hover:bg-neutral-800 hover:border-neutral-850 transition duration-300 transform hover:scale-110 shadow-sm"
              aria-label="Compartilhar no X"
            >
              <Twitter size={14} />
            </button>
            <button
              onClick={() => void handleDirectShare('linkedin')}
              className="w-8 h-8 rounded-full bg-luxury-gray-100 border border-luxury-gray-200 flex items-center justify-center text-luxury-gray-300 hover:text-white hover:bg-blue-800 hover:border-blue-850 transition duration-300 transform hover:scale-110 shadow-sm"
              aria-label="Compartilhar no LinkedIn"
            >
              <Linkedin size={14} />
            </button>
            <button
              onClick={handleCopyLink}
              className="w-8 h-8 rounded-full bg-luxury-gray-100 border border-luxury-gray-200 flex items-center justify-center text-luxury-gray-300 hover:text-neutral-900 hover:bg-gold-500 hover:border-gold-500 transition duration-300 transform hover:scale-110 shadow-sm"
              title="Copiar URL"
            >
              {copiedLink ? <Check size={14} className="text-emerald-500" /> : <Copy size={13} />}
            </button>
          </div>

          {/* MAIN ARTICLE WEB CONTENT */}
          <div className="lg:col-span-11 min-w-0 max-w-none">
            
            {/* Article narration player */}
            <ArticleAudioPlayer title={post.title} summary={post.summary} contentHtml={post.content} />

            {/* Instagram Reel embedded in the article (Allan, 23 Dec 2026):
                a Reel sent in chat or posted manually becomes an article
                whose video plays inside the site, cover facade with a big
                play button first, official embed on tap. */}
            {post.videoUrl && post.videoUrl.trim() && (
              <div className="my-10">
                <div className="flex items-center justify-center gap-2 text-gold-400 font-serif font-semibold text-sm mb-4 uppercase tracking-wider">
                  <Play size={16} className="text-gold-400 fill-gold-400" />
                  <span>Assista ao Reels</span>
                </div>
                <InstagramEmbed url={post.videoUrl} coverUrl={post.imageUrl} title={post.title} />
              </div>
            )}

            {/* Post Rich HTML body from DB */}
            <div 
              className="article-content prose prose-stone prose-invert max-w-none text-luxury-gray-300 leading-relaxed font-sans select-text"
              dangerouslySetInnerHTML={{ __html: enrichedContent }}
            />

            {indiceUpdateForPost(post) && (
              <section className="mt-10 border-t border-luxury-gray-200 pt-8">
                <h2 className="font-serif font-black text-2xl text-neutral-900 mb-4 tracking-tight">{indiceUpdateForPost(post)!.heading}</h2>
                {indiceUpdateForPost(post)!.paragraphs.map((p, i) => (
                  <p key={i} className="mb-4 text-neutral-800 leading-relaxed">{p}</p>
                ))}
                <p className="text-neutral-800">Fonte: <a href={indiceUpdateForPost(post)!.sourceUrl} className="font-bold underline">{indiceUpdateForPost(post)!.sourceLabel}</a>. Registro no <a href="/indice-reveillon" className="font-bold underline">Índice Além do Bilhão — Preços da Escassez</a>, com <a href="/dados/indice-precos-escassez.csv" className="font-bold underline">CSV aberto</a>.</p>
              </section>
            )}

            {/* TAGS CLOUD ROW */}
            <div className="flex flex-wrap items-center gap-2 mt-8 py-4 border-t border-b border-luxury-gray-200">
              <span className="text-[11px] font-mono font-bold text-luxury-gray-400 uppercase tracking-widest mr-2">Tags:</span>
              {post.tags.map(tag => (
                <span 
                  key={tag}
                  className="bg-luxury-gray-100 hover:bg-gold-950/40 text-luxury-gray-300 hover:text-gold-400 text-xs px-3 py-1.5 rounded transition cursor-pointer border border-luxury-gray-200"
                >
                  #{tag}
                </span>
              ))}
            </div>

            <RetentionBox post={post} />
            {/* AUTHOR BIO EXPANSION BAR */}
            {author && (
              <div className="bg-luxury-gray-100/40 rounded-xl border border-luxury-gray-200 p-6 md:p-8 flex flex-col md:flex-row items-center gap-6 mt-12">
                {author.avatarUrl ? (
                  <img
                    src={author.avatarUrl}
                    alt={author.name}
                    className="w-16 h-16 rounded-full border border-gold-400 object-cover shadow"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full border border-gold-400 bg-luxury-gray-100 flex items-center justify-center shadow shrink-0">
                    <UserIcon className="w-7 h-7 text-gold-400" />
                  </div>
                )}
                <div className="flex-1 text-center md:text-left">
                  <div className="flex items-center justify-center md:justify-start gap-1.5">
                    <h4 className="font-serif font-black text-neutral-900 text-base">{author.name}</h4>
                    <Award size={13} className="text-gold-4005" />
                  </div>
                  <span className="text-[10px] text-gold-400 uppercase tracking-widest font-mono font-bold block mt-0.5">{author.role}</span>
                  <p className="text-xs text-luxury-gray-300 leading-relaxed mt-2.5">
                    {author.bio || 'Membro do conselho editorial sênior e especializado da nossa revista executiva.'}
                  </p>
                </div>
              </div>
            )}

            {/* MOBILE ONLY RESPONSIVE SHARE ROW */}
            <div className="lg:hidden mt-8 p-4 bg-luxury-gray-100/30 rounded-xl border border-luxury-gray-200 flex flex-col items-center gap-3">
              <span className="text-[10px] font-mono font-bold text-luxury-gray-400 uppercase tracking-widest leading-none">Compartilhar Artigo</span>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => void handleDirectShare('whatsapp')}
                  aria-label="Compartilhar no WhatsApp"
                  className="w-11 h-11 rounded-full bg-luxury-gray-100 border border-luxury-gray-200 flex items-center justify-center text-luxury-gray-300 hover:text-white hover:bg-emerald-600 transition"
                >
                  <MessageSquare size={17} />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDirectShare('facebook')}
                  className="w-10 h-10 rounded-full bg-luxury-gray-100 border border-luxury-gray-200 flex items-center justify-center text-luxury-gray-300 hover:text-white hover:bg-sky-700 transition"
                >
                  <Facebook size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDirectShare('x')}
                  className="w-10 h-10 rounded-full bg-luxury-gray-100 border border-luxury-gray-200 flex items-center justify-center text-luxury-gray-300 hover:text-white hover:bg-neutral-800 transition"
                >
                  <Twitter size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDirectShare('linkedin')}
                  className="w-10 h-10 rounded-full bg-luxury-gray-100 border border-luxury-gray-200 flex items-center justify-center text-luxury-gray-300 hover:text-white hover:bg-blue-800 transition"
                >
                  <Linkedin size={16} />
                </button>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="w-10 h-10 rounded-full bg-luxury-gray-100 border border-luxury-gray-200 flex items-center justify-center text-luxury-gray-300 hover:text-neutral-900 hover:bg-gold-500 transition"
                >
                  {copiedLink ? <Check size={16} className="text-emerald-500" /> : <Copy size={15} />}
                </button>
              </div>
            </div>

          </div>

        </div>

        <MostReadAndSeries post={post} allPosts={allPosts} onNavigate={onNavigate} />
        {/* RELATED ARTICLES ROW (Forbes Style bento cards) */}
        {related.length > 0 && (
          <div className="border-t border-luxury-gray-200 pt-12 pb-8">
            <h3 className="font-serif font-black text-xl text-neutral-900 mb-6 uppercase tracking-tight">Leia também</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {related.map(p => (
                <div 
                  key={p.id}
                  onClick={() => onNavigate('article', p.slug)}
                  className="group bg-luxury-gray-100 rounded-lg overflow-hidden border border-luxury-gray-200 hover:border-gold-400/50 hover:shadow-md transition cursor-pointer"
                >
                  <div className="aspect-video w-full overflow-hidden relative bg-luxury-gray-150">
                    <picture>
                      <source type="image/webp" srcSet={coverSrcSet(p, 'webp')} sizes="(max-width: 640px) 100vw, 400px" />
                      <img
                        src={coverDerivative(p, '400x225', 'jpg')}
                        srcSet={coverSrcSet(p, 'jpg')}
                        sizes="(max-width: 640px) 100vw, 400px"
                        alt={p.title}
                        width={400}
                        height={225}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-101 transition duration-500"
                        referrerPolicy="no-referrer"
                        onError={handleImageError}
                      />
                    </picture>
                  </div>
                  <div className="p-4 bg-luxury-gray-100">
                    <span className="text-[9px] font-mono font-bold text-gold-400 uppercase tracking-widest">Recomendação</span>
                    <h4 className="font-serif font-bold text-xs md:text-sm text-neutral-900 group-hover:text-gold-400 transition leading-snug tracking-tight mt-1 truncate-2-lines line-clamp-2">
                      {p.title}
                    </h4>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {(hubsForPost(post).length > 0 || indiceForPost(post)) && (
          <nav aria-label="Hub relacionado" className="border-t border-luxury-gray-200 pt-8 pb-4">
            <h3 className="font-serif font-black text-xl text-neutral-900 mb-4 uppercase tracking-tight">Hub relacionado</h3>
            {indiceForPost(post) && (
              <p className="mb-4 text-neutral-800">Este dado faz parte do <a href="/indice-reveillon" className="font-bold underline">Índice Além do Bilhão — Preços da Escassez</a>, a série comparável de quanto custa entrar, dormir e pertencer, com fonte, data e unidade em cada registro e <a href="/dados/indice-precos-escassez.csv" className="font-bold underline">CSV aberto</a>.</p>
            )}
            <ul className="flex flex-wrap gap-3">
              {hubsForPost(post).map((h) => (
                <li key={h.slug}><a href={`/hub/${h.slug}`} className="inline-flex min-h-11 items-center rounded-full border border-luxury-gray-200 px-5 py-2 text-sm font-bold text-neutral-900 hover:border-gold-400">{h.name}</a></li>
              ))}
              <li><a href="/newsletter" className="inline-flex min-h-11 items-center rounded-full border border-luxury-gray-200 px-5 py-2 text-sm font-bold text-neutral-900 hover:border-gold-400">Newsletter</a></li>
            </ul>
          </nav>
        )}

        {/* INTERACTIVE COMMENTS SECTION AND REGISTRATION BOARD */}
        <div className="border-t border-luxury-gray-200 pt-12 mt-4">
          <div className="flex items-center gap-2 font-serif font-black text-xl text-neutral-900 mb-8 uppercase tracking-tight">
            <MessageSquare className="text-gold-400" size={20} />
            <span>Comentários ({comments.filter(c=>c.status==='approved').length})</span>
          </div>

          {/* COMMENTS LIST */}
          <div className="space-y-6 mb-12">
            {comments.filter(c => c.status === 'approved').length === 0 ? (
              <p className="text-xs text-luxury-gray-400 font-mono italic text-center py-6 border border-dashed rounded-lg border-luxury-gray-200 bg-luxury-gray-100/30">
                Ainda não há comentários aprovados neste artigo. Seja o primeiro a opinar!
              </p>
            ) : (
              comments
                .filter(c => c.status === 'approved')
                .map(comment => (
                  <div key={comment.id} className="bg-luxury-gray-100 p-5 rounded-lg border border-luxury-gray-200 shadow-sm leading-relaxed">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-gold-950/50 border border-gold-500/25 flex items-center justify-center font-bold text-xs text-gold-400">
                          {comment.authorName.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-neutral-900 font-sans">{comment.authorName}</h4>
                          <span className="text-[10px] text-luxury-gray-400 font-mono">{formatDateStr(comment.createdAt)}</span>
                        </div>
                      </div>
                      <span className="bg-luxury-gray-150 text-luxury-gray-400 border border-luxury-gray-200 px-2 py-0.5 rounded text-[10px] font-mono">Leitor Certificado</span>
                    </div>
                    <p className="text-xs md:text-sm text-luxury-gray-200 font-sans pl-1">
                      {comment.content}
                    </p>
                  </div>
                ))
            )}
          </div>

          {/* ADD COMMENT FORM */}
          <div className="bg-luxury-gray-100 p-6 md:p-8 rounded-xl border border-luxury-gray-200 text-neutral-900 shadow-lg">
            <h3 className="font-serif font-semibold text-lg text-gold-400 mb-2 font-serif">Comente sobre esta análise</h3>
            <p className="text-xs text-luxury-gray-400 mb-6 leading-relaxed">
              Sua opinião qualificada nutre debates construtivos de mercado. Todos os comentários enviados são submetidos à inteligência de filtragem e aprovação do painel de administração da redação.
            </p>

            {commentSubmitted ? (
              <div className="flex items-center gap-3 bg-gold-950/40 border border-gold-500/30 p-5 rounded-lg text-xs leading-relaxed text-gold-100 animate-fadeIn font-sans">
                <Check className="text-gold-400 shrink-0" size={20} />
                <div>
                  <h4 className="font-bold text-sm text-gold-400 font-sans">Comentário Recebido!</h4>
                  <p className="text-[11px] mt-0.5 text-luxury-gray-300">
                    Sua mensagem foi enviada à fila de moderação dos administradores do Além do Bilhão. Assim que aprovada, aparecerá publicada acima.
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handlePostComment} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] text-luxury-gray-400 font-mono uppercase tracking-wider">Seu Nome *</label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Dr. Roberto Alencar"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="bg-luxury-gray-950 border border-luxury-gray-200 focus:border-gold-500 rounded text-xs text-neutral-900 px-4.5 py-3 outline-none transition"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] text-luxury-gray-400 font-mono uppercase tracking-wider">E-mail Profissional *</label>
                    <input
                      type="email"
                      required
                      placeholder="Ex: roberto@holding.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="bg-luxury-gray-950 border border-luxury-gray-200 focus:border-gold-500 rounded text-xs text-neutral-900 px-4.5 py-3 outline-none transition"
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] text-luxury-gray-400 font-mono uppercase tracking-wider">Comentário ou Opinião *</label>
                  <textarea
                    required
                    rows={4}
                    placeholder="Quais seus apontamentos estratégicos sobre este tema do Além do Bilhão corp?"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    className="bg-luxury-gray-950 border border-luxury-gray-200 focus:border-gold-500 rounded text-xs text-neutral-900 px-4.5 py-3 outline-none transition resize-none font-sans"
                  />
                </div>
                <button
                  id="btn-comment-submit"
                  type="submit"
                  className="bg-gold-500 hover:bg-gold-600 text-neutral-950 font-bold px-6 py-3 rounded text-xs uppercase tracking-wider transition duration-300 flex items-center justify-center gap-1.5 mt-2 shadow-lg shadow-gold-500/10"
                >
                  <span>Enviar Comentário</span>
                </button>
              </form>
            )}
          </div>

        </div>

      </div>

      <ShareMenu
        open={shareOpen}
        data={{ title: post.title, text: post.summary, slug: post.slug }}
        onClose={() => setShareOpen(false)}
        onFeedback={showShareFeedback}
      />

      {shareFeedback && (
        <div className="fixed bottom-6 right-6 z-50 bg-luxury-gray-950 border border-gold-500/20 text-neutral-900 rounded-xl px-5 py-3.5 shadow-2xl flex items-center gap-3 animate-pulse font-sans">
          <Sparkles className="text-gold-400 shrink-0 animate-spin" size={16} />
          <span className="text-xs font-medium font-serif tracking-tight text-neutral-900">{shareFeedback}</span>
        </div>
      )}
    </article></>
  );
}
