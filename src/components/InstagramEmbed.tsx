/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Play, Instagram, ExternalLink } from 'lucide-react';

interface InstagramEmbedProps {
  /** Instagram Reel/post URL (or any video URL) saved in post.videoUrl */
  url: string;
  /** Article cover used as the facade poster before the embed loads */
  coverUrl?: string;
  title?: string;
}

/**
 * Extracts the shortcode from an Instagram URL:
 * instagram.com/reel/<code>, /reels/<code>, /p/<code> or /tv/<code>.
 * Returns null for anything that is not an Instagram post/Reel.
 */
export function instagramShortcode(url: string): { kind: string; code: string } | null {
  if (!url) return null;
  const match = url.match(
    /instagram\.com\/(?:[^/?#]+\/)?(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i
  );
  if (!match) return null;
  const kind = match[1].toLowerCase() === 'reels' ? 'reel' : match[1].toLowerCase();
  return { kind, code: match[2] };
}

/**
 * Official Instagram embed inside the article.
 *
 * Flow (Allan, 23 Dec 2026): a Reel sent in chat or posted manually on
 * Instagram becomes an article whose video plays inside the site, without
 * sending the reader away. The facade shows the article cover with a big
 * play button; one tap swaps in the official Instagram embed iframe
 * (instagram.com/<kind>/<code>/embed/), which autoplays muted per
 * Instagram's own rules when the browser allows it, and always offers
 * tap-to-play with sound inside the frame. "Ver no Instagram" stays as a
 * secondary link, never the only path.
 *
 * Non-Instagram URLs keep the previous generic iframe behaviour, and a
 * broken/short Instagram URL falls back to a cover card linking out.
 */
export default function InstagramEmbed({ url, coverUrl, title }: InstagramEmbedProps) {
  const [playing, setPlaying] = useState(false);
  const ig = instagramShortcode(url);
  const cleanUrl = url.trim();

  // Generic video (YouTube embed etc.): previous behaviour, 16:9.
  if (!ig && /^https?:\/\//i.test(cleanUrl) && !/instagram\.com/i.test(cleanUrl)) {
    return (
      <div className="aspect-video w-full rounded-lg overflow-hidden border border-luxury-gray-200 bg-black">
        <iframe
          src={cleanUrl}
          title={title || 'Além do Bilhão Vídeo Incorporado'}
          className="w-full h-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          loading="lazy"
        />
      </div>
    );
  }

  const permalink = ig
    ? `https://www.instagram.com/${ig.kind}/${ig.code}/`
    : cleanUrl;
  const embedSrc = ig
    ? `https://www.instagram.com/${ig.kind}/${ig.code}/embed/?autoplay=1`
    : '';

  return (
    <div className="mx-auto w-full max-w-[420px]">
      <div className="relative w-full overflow-hidden rounded-xl border border-luxury-gray-200 bg-black shadow-xl aspect-[9/16] max-h-[720px]">
        {playing && ig ? (
          <iframe
            src={embedSrc}
            title={title || 'Reels do Além do Bilhão no Instagram'}
            className="absolute inset-0 h-full w-full border-0"
            allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
            allowFullScreen
            scrolling="no"
          />
        ) : (
          <button
            type="button"
            onClick={() => ig && setPlaying(true)}
            className="group absolute inset-0 block h-full w-full text-left"
            aria-label="Assistir ao Reels dentro da matéria"
          >
            {coverUrl ? (
              <img
                src={coverUrl}
                alt={title || 'Capa do Reels do Além do Bilhão'}
                className="absolute inset-0 h-full w-full object-cover"
                referrerPolicy="no-referrer"
                loading="lazy"
              />
            ) : (
              <span className="absolute inset-0 bg-luxury-gray-950" />
            )}
            <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/10" />
            <span className="absolute left-4 top-4 flex items-center gap-1.5 rounded bg-black/70 px-2.5 py-1.5 text-[10px] font-mono font-bold uppercase tracking-widest text-white backdrop-blur-sm">
              <Instagram size={13} className="text-gold-400" />
              @alemdobilhao
            </span>
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex h-20 w-20 items-center justify-center rounded-full bg-gold-500/95 shadow-2xl transition-transform duration-300 group-hover:scale-110 group-active:scale-95">
                <Play size={34} className="ml-1 fill-black text-black" />
              </span>
            </span>
            <span className="absolute inset-x-0 bottom-0 p-4 text-center text-sm font-semibold text-white">
              Assistir ao Reels aqui na matéria
            </span>
          </button>
        )}
      </div>
      <div className="mt-3 text-center">
        <a
          href={permalink}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-mono font-semibold uppercase tracking-wider text-luxury-gray-300 transition hover:text-gold-400"
        >
          Ver no Instagram
          <ExternalLink size={12} />
        </a>
      </div>
    </div>
  );
}
