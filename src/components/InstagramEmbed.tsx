/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ExternalLink } from 'lucide-react';

interface InstagramEmbedProps {
  /** Instagram Reel/post URL (or any video URL) saved in post.videoUrl */
  url: string;
  /** Kept for call-site compatibility; no cover facade is shown. */
  coverUrl?: string;
  title?: string;
  /** Carousel card: full card width, no secondary link under the video. */
  compact?: boolean;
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
 * Official Instagram embed inside the article, loaded directly.
 *
 * Permanent template rule (Allan, 23 Dec 2026): every article with an
 * embedded Reel shows the video itself right away, exactly as the
 * official Instagram embed renders it. No cover facade, no house play
 * button on top, no extra tap before the reader sees the Reel. The
 * embed's own play control is the only one. "Ver no Instagram" stays
 * as a secondary link, never the only path.
 *
 * Non-Instagram URLs keep the generic iframe behaviour, and a
 * broken/short Instagram URL falls back to a plain link.
 */
export default function InstagramEmbed({ url, title, compact }: InstagramEmbedProps) {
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
    ? `https://www.instagram.com/${ig.kind}/${ig.code}/embed/`
    : '';

  return (
    <div className={compact ? 'w-full' : 'mx-auto w-full max-w-[420px]'}>
      <div className="relative w-full overflow-hidden rounded-xl border border-luxury-gray-200 bg-black shadow-xl aspect-[9/16] max-h-[720px]">
        {ig ? (
          <iframe
            src={embedSrc}
            title={title || 'Reels do Além do Bilhão no Instagram'}
            className="absolute inset-0 h-full w-full border-0"
            allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
            allowFullScreen
            loading="lazy"
            scrolling="no"
          />
        ) : (
          <a
            href={permalink}
            target="_blank"
            rel="noopener noreferrer"
            className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm font-semibold text-neutral-900"
          >
            Ver o Reels no Instagram
          </a>
        )}
      </div>
      {!compact && (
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
      )}
    </div>
  );
}
