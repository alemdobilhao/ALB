import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Instagram } from 'lucide-react';
import InstagramEmbed, { instagramShortcode } from './InstagramEmbed';
import { getPosts, getReels } from '../utils/db';

type ReelItem = {
  id: string;
  title: string;
  url: string;
  badge: 'Recente' | 'Viral';
};

/**
 * Real @alemdobilhao Reels, checked on Instagram on 24 Dec 2026.
 * Recent first, then the account's historic viral converters.
 * New articles with a Reel in video_url and valid reels saved in the
 * admin are merged in front of this list at runtime, so the section
 * keeps moving without ever falling back to mock covers.
 */
const CURATED_REELS: ReelItem[] = [
  { id: 'DhVOwXwzBBo', badge: 'Recente', title: 'Papai Noel trocou as renas por três Ferraris Monza SP2', url: 'https://www.instagram.com/reel/DhVOwXwzBBo/' },
  { id: 'DhVoQuyptSo', badge: 'Recente', title: 'A festa da Tesla em Austin foi ouvida a quase 6,5 km', url: 'https://www.instagram.com/reel/DhVoQuyptSo/' },
  { id: 'DhVnuXhJodx', badge: 'Recente', title: 'Em Trancoso, dormir custa R$ 550 mil no Réveillon', url: 'https://www.instagram.com/reel/DhVnuXhJodx/' },
  { id: 'DhUP7mJuoM9', badge: 'Recente', title: 'O Mercedes Classe G viaja de trem pela Europa', url: 'https://www.instagram.com/reel/DhUP7mJuoM9/' },
  { id: 'DhVKfOTTUcd', badge: 'Recente', title: 'Congonhas vai virar shopping de luxo com chefs renomados', url: 'https://www.instagram.com/reel/DhVKfOTTUcd/' },
  { id: 'DhUAWD3Ooff', badge: 'Recente', title: 'Gucci deve pagar até US$ 60 milhões por ano na Fórmula 1', url: 'https://www.instagram.com/reel/DhUAWD3Ooff/' },
  { id: 'DhTxUs7OS2h', badge: 'Recente', title: 'Em St. Barths, bilionário não pousa de jato no Réveillon', url: 'https://www.instagram.com/reel/DhTxUs7OS2h/' },
  { id: 'DhTnaBQOa77', badge: 'Recente', title: 'Bilionários devem deixar € 41 milhões em St. Moritz', url: 'https://www.instagram.com/reel/DhTnaBQOa77/' },
  { id: 'DMp91_tOZam', badge: 'Viral', title: 'Salt Bae e a carne com ouro que parou a internet', url: 'https://www.instagram.com/reel/DMp91_tOZam/' },
  { id: 'DMNpG-YOnQs', badge: 'Viral', title: 'Vertu, o celular de luxo contra o smartphone', url: 'https://www.instagram.com/reel/DMNpG-YOnQs/' },
  { id: 'DMbLZOgJ40A', badge: 'Viral', title: 'Faria Lima e Itaim, a zona de comando do dinheiro', url: 'https://www.instagram.com/reel/DMbLZOgJ40A/' },
  { id: 'DMAysKYOR6t', badge: 'Viral', title: 'Terry Waya, o bilionário que as monarquias respeitam', url: 'https://www.instagram.com/reel/DMAysKYOR6t/' },
];

function collectReels(): ReelItem[] {
  const seen = new Set<string>();
  const items: ReelItem[] = [];
  const push = (item: ReelItem) => {
    const ig = instagramShortcode(item.url);
    if (!ig || seen.has(ig.code)) return;
    seen.add(ig.code);
    items.push({ ...item, id: ig.code });
  };

  // Newest published articles that already carry their Reel.
  const now = Date.now();
  getPosts()
    .filter((post) => post.status === 'published' && post.videoUrl)
    .filter((post) => {
      const published = new Date(post.publishedAt).getTime();
      return Number.isNaN(published) || published <= now;
    })
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .forEach((post) => push({ id: post.id, badge: 'Recente', title: post.title, url: post.videoUrl as string }));

  // Valid reels saved in the admin. Mock entries point at the generic
  // /reels/ address, have no shortcode and are dropped here.
  getReels().forEach((reel) =>
    push({ id: reel.id, badge: 'Recente', title: reel.title, url: reel.videoUrl })
  );

  CURATED_REELS.forEach(push);
  return items.slice(0, 12);
}

export function InstagramReelsSection() {
  const [reels, setReels] = useState<ReelItem[]>(() => collectReels());
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const refresh = () => setReels(collectReels());
    refresh();
    window.addEventListener('supabase-sync-completed', refresh);
    return () => window.removeEventListener('supabase-sync-completed', refresh);
  }, []);

  const scrollByCard = (direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.querySelector<HTMLElement>('[data-reel-card]');
    const step = card ? card.offsetWidth + 16 : track.clientWidth * 0.85;
    track.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  if (reels.length === 0) return null;

  return (
    <section id="portal-reels" className="w-full py-8 px-4 md:px-8 border-y border-luxury-gray-200 bg-luxury-gray-900">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between pb-1">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-tr from-yellow-500 via-pink-600 to-purple-600 p-2 rounded-xl text-white shadow-lg">
              <Instagram size={22} strokeWidth={2.2} />
            </div>
            <div>
              <h2 className="font-sans font-black tracking-tighter text-xl md:text-2xl uppercase text-neutral-900 flex items-center gap-1.5">
                Além do Bilhão <span className="text-gold-400 font-serif lowercase italic font-normal">reels</span>
              </h2>
              <p className="text-[10px] text-luxury-gray-400 font-mono tracking-wider uppercase">
                Direto do Instagram • Recentes e virais
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollByCard(-1)}
              className="min-h-[44px] min-w-[44px] p-1.5 rounded-lg bg-white border border-luxury-gray-200 hover:border-gold-500/50 hover:text-gold-450 transition active:scale-95 text-luxury-gray-400"
              aria-label="Voltar reels"
            >
              <ChevronLeft size={20} strokeWidth={2.5} className="mx-auto" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard(1)}
              className="min-h-[44px] min-w-[44px] p-1.5 rounded-lg bg-white border border-luxury-gray-200 hover:border-gold-500/50 hover:text-gold-450 transition active:scale-95 text-luxury-gray-400"
              aria-label="Avançar reels"
            >
              <ChevronRight size={20} strokeWidth={2.5} className="mx-auto" />
            </button>
          </div>
        </div>

        {/*
          Official Instagram embed, direct: no house cover image, no
          overlay, no play button of ours. Only Instagram's own player.
        */}
        <div
          ref={trackRef}
          className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 [-webkit-overflow-scrolling:touch]"
          aria-label="Carrossel de Reels do Além do Bilhão no Instagram"
        >
          {reels.map((reel) => (
            <article
              key={reel.id}
              data-reel-card
              className="snap-start shrink-0 w-[82%] max-w-[320px] sm:w-[320px] space-y-2"
            >
              <InstagramEmbed url={reel.url} title={reel.title} compact />
              <div className="flex items-start gap-2 px-0.5">
                <span
                  className={
                    reel.badge === 'Viral'
                      ? 'shrink-0 rounded border border-gold-500/40 bg-gold-950 px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase tracking-wider text-gold-400'
                      : 'shrink-0 rounded border border-luxury-gray-200 bg-white px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase tracking-wider text-luxury-gray-400'
                  }
                >
                  {reel.badge}
                </span>
                <h3 className="text-xs font-semibold leading-snug text-neutral-900 line-clamp-2">
                  {reel.title}
                </h3>
              </div>
            </article>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl bg-white/70 border border-luxury-gray-200 text-xs font-mono text-luxury-gray-400">
          <span>Os vídeos tocam aqui dentro, direto do Instagram do Além do Bilhão.</span>
          <a
            href="https://www.instagram.com/alemdobilhao/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[44px] items-center gap-1.5 text-gold-450 hover:text-gold-300 font-bold transition whitespace-nowrap"
          >
            Seguir @alemdobilhao
            <ExternalLink size={12} />
          </a>
        </div>
      </div>
    </section>
  );
}
