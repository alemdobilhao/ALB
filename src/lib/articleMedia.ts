import type { Post } from '../types';

export interface ArticleImage { src: string; alt: string; caption: string; }
interface MediaEntry { cover?: ArticleImage; internal: ArticleImage[]; }

const wm = (file: string) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=1280`;

export const ARTICLE_MEDIA: Record<string, MediaEntry> = {
  'gucci-60-milhoes-ano-nome-equipe-formula-1-2027': {
    cover: { src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/22/2024_Alpine_A524_Show_car.jpg/1280px-2024_Alpine_A524_Show_car.jpg', alt: 'Carro de Fórmula 1 da Alpine exposto', caption: 'Carro da Alpine, equipe que deve carregar o nome Gucci a partir de 2027. Foto ilustrativa: Wikimedia Commons.' },
    internal: [{ src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/Gucci_NYC_Flagship_%2848064046878%29.jpg/1280px-Gucci_NYC_Flagship_%2848064046878%29.jpg', alt: 'Loja da Gucci em Nova York', caption: 'A Gucci leva uma grife de luxo para o nome de uma equipe da Fórmula 1. Foto ilustrativa: Wikimedia Commons.' }],
  },
  'conghonhas-shopping-luxo-chefs-55-milhoes-comida': {
    cover: { src: wm('Aeroporto de Congonhas - Aeronaves.jpg'), alt: 'Aeronaves no pátio do Aeroporto de Congonhas, em São Paulo', caption: 'Aeroporto de Congonhas, em São Paulo. Foto ilustrativa: Valter Campanato, Agência Brasil, CC BY 3.0 BR.' },
    internal: [{ src: wm('Congonhas-São Paulo International Airport 0.jpg'), alt: 'Terminal do Aeroporto de Congonhas', caption: 'O novo terminal de Congonhas concentra a aposta em gastronomia e varejo. Foto ilustrativa: Wikimedia Commons.' }],
  },
  'mercedes-classe-g-nasce-austria-trem-europa-cadeia-luxo': {
    cover: { src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dc/Car_train_and_ICE_side_by_side.jpeg/1280px-Car_train_and_ICE_side_by_side.jpeg', alt: 'Trem transportando automóveis ao lado de trem de passageiros na Europa', caption: 'Transporte ferroviário de automóveis na Europa. Foto ilustrativa: Robot8A, Wikimedia Commons, CC BY-SA 4.0.' },
    internal: [{ src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/30/Mercedes-Benz_W463_G_350_BlueTEC_01_%28cropped%29.jpg/1280px-Mercedes-Benz_W463_G_350_BlueTEC_01_%28cropped%29.jpg', alt: 'Mercedes-Benz Classe G', caption: 'O Classe G é montado pela Magna Steyr em Graz, na Áustria. Foto ilustrativa: Wikimedia Commons.' }],
  },
  'consulado-nova-york-vaga-27-mil-quem-ja-pode-trabalhar-eua': {
    cover: { src: wm('Above Gotham.jpg'), alt: 'Manhattan vista de cima, em Nova York', caption: 'Manhattan, em Nova York. Foto ilustrativa: Anthony Quintano, Wikimedia Commons, CC BY 2.0.' },
    internal: [{ src: wm('Above Gotham.jpg'), alt: 'Prédios de Manhattan, em Nova York', caption: 'A vaga é presencial em Nova York e exige autorização prévia para trabalhar nos Estados Unidos. Foto ilustrativa: Anthony Quintano, CC BY 2.0.' }],
  },
  'papai-noel-treno-tres-ferraris-monza-sp2-48-milhoes': {
    cover: { src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b3/2021_Ferrari_Monza_SP2.jpg/1280px-2021_Ferrari_Monza_SP2.jpg', alt: 'Ferrari Monza SP2', caption: 'Ferrari Monza SP2, modelo de série limitada a 499 unidades somando SP1 e SP2. Foto ilustrativa: Wikimedia Commons, CC0.' },
    internal: [{ src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e4/2020_Ferrari_Monza_SP2.jpg/1280px-2020_Ferrari_Monza_SP2.jpg', alt: 'Ferrari Monza SP2 em exposição', caption: 'Cada Monza SP2 foi lançada por cerca de € 1,6 milhão. Foto ilustrativa: Wikimedia Commons.' }],
  },
  'trancoso-casa-reveillon-550-mil-festa-78-mil-pessoa': {
    cover: { src: 'https://upload.wikimedia.org/wikipedia/commons/0/0b/Trancoso%2C_Porto_Seguro%2C_Bahia_Brazil.jpg', alt: 'Trancoso, em Porto Seguro, na Bahia', caption: 'Trancoso, no sul da Bahia, destino disputado no Réveillon. Foto ilustrativa: Michel Y. G. Meunier, domínio público.' },
    internal: [{ src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6a/Trancoso_July_2016-2.jpg/1280px-Trancoso_July_2016-2.jpg', alt: 'Paisagem de Trancoso, na Bahia', caption: 'Casas, hotéis e festas concentram a disputa por hospedagem na virada. Foto ilustrativa: Alvesgaspar, Wikimedia Commons, CC BY-SA 4.0.' }],
  },
  'festa-tesla-austin-polvo-fogo-robo-papai-noel': {
    cover: { src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b6/Gigafactory_Texas_Building_1_June_2022.jpg/1280px-Gigafactory_Texas_Building_1_June_2022.jpg', alt: 'Gigafactory Texas, fábrica da Tesla em Austin', caption: 'Gigafactory Texas, em Austin. Foto ilustrativa: Wikimedia Commons.' },
    internal: [{ src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f4/Skyline_of_Austin%2C_Texas_%28cropped%29.jpg/1280px-Skyline_of_Austin%2C_Texas_%28cropped%29.jpg', alt: 'Horizonte de Austin, no Texas', caption: 'Moradores de Austin relataram o som da festa a quilômetros de distância. Foto ilustrativa: Wikimedia Commons.' }],
  },
  'casas-bahia-perde-447-bilhoes-propoe-desconto-80-credores': {
    cover: { src: 'https://commons.wikimedia.org/wiki/Special:FilePath/Fachada_de_uma_loja_Casas_Bahia_em_S%C3%A3o_Louren%C3%A7o,_Minas_Gerais.jpg?width=1280', alt: 'Fachada de loja das Casas Bahia', caption: 'Loja das Casas Bahia. Foto ilustrativa: ZeroTwoAndHiroWW2, Wikimedia Commons, CC BY-SA 4.0.' },
    internal: [],
  },
  'banco-nacional-quebrado-lucrou-62-bilhoes-btg': {
    cover: { src: wm('Andre Esteves.jpg'), alt: 'André Esteves, controlador do BTG Pactual', caption: 'André Esteves, do BTG Pactual. Foto: LSP Luiz Prado, Wikimedia Commons, CC BY-SA 2.0.' },
    internal: [{ src: wm('São Paulo city 03.jpg'), alt: 'Avenida Faria Lima, em São Paulo', caption: 'Avenida Faria Lima, centro financeiro de São Paulo. Foto ilustrativa: Wilfredo Rodríguez, Wikimedia Commons, CC0.' }],
  },
  'copacabana-palace-reveillon-5950-dormir-186-mil': {
    cover: { src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/49/R%C3%A8veillon_2013_%288333332944%29.jpg/1280px-R%C3%A8veillon_2013_%288333332944%29.jpg', alt: 'Fogos do Réveillon em Copacabana, no Rio de Janeiro', caption: 'Fogos do Réveillon em Copacabana. Foto: Leandro Neumann Ciuffo, CC BY 2.0, via Wikimedia Commons.' },
    internal: [],
  },
  'esposa-bezos-barrada-3-quilos-voltou-pilotando': {
    cover: { src: 'https://commons.wikimedia.org/wiki/Special:FilePath/Lauren_S%C3%A1nchez_and_Jeff_Bezos.jpg?width=1280', alt: 'Lauren Sánchez ao lado de Jeff Bezos em evento público', caption: 'Lauren Sánchez e Jeff Bezos. Foto: Number 10, CC BY 2.0, via Wikimedia Commons.' },
    internal: [],
  },
  'chef-cobranca-925-undecilhoes-sinal-menos-cornwall': {
    cover: { src: 'https://alemdobilhao.com/images/alemdobilhao-chef-cobranca-925-undecilhoes-nik-boyle-capa.jpg', alt: 'Chef Nik Boyle segurando a notificação de cobrança do Cornwall Council', caption: 'Nik Boyle com a notificação de 925 undecilhões de libras. Foto: Cornwall Live.' },
    internal: [{ src: 'https://commons.wikimedia.org/wiki/Special:FilePath/Lys_Kernow_2023.jpg?width=1280', alt: 'Sede do Cornwall Council, Lys Kernow, em Truro', caption: 'Lys Kernow, sede do Cornwall Council. Foto: NachoVy, Wikimedia Commons, CC BY-SA 4.0.' }],
  },
  'vivek-ramaswamy-65-milhoes-eleicao-ohio': {
    cover: { src: 'https://commons.wikimedia.org/wiki/Special:FilePath/Vivek_Ramaswamy_by_Gage_Skidmore.jpg?width=1280', alt: 'Vivek Ramaswamy falando ao microfone durante evento político nos Estados Unidos', caption: 'Vivek Ramaswamy em evento político. Foto: Gage Skidmore, Wikimedia Commons, CC BY-SA 3.0.' },
    internal: [],
  },
  'navio-guerra-eua-12-km-cuba-temor-ataque': {
    cover: { src: 'https://alemdobilhao.com/images/alemdobilhao-navio-eua-cuba-uss-woody-williams-capa.jpg', alt: 'Navio militar americano USS Hershel Woody Williams navegando perto da costa de Cuba, visto de um navio de cruzeiro', caption: 'USS Hershel Woody Williams filmado de um cruzeiro perto de Cuba. Foto: Scott Sanfilippo.' },
    internal: [],
  },
  'henry-jacques-perfume-9-mil-euros-sheiks-sultoes': {
    cover: { src: 'https://alemdobilhao.com/images/alemdobilhao-henry-jacques-mr-h-perfume-materia.jpg', alt: 'Frasco de cristal do perfume Mr. H, da Henry Jacques, sendo retirado da caixa preta', caption: 'Mr. H, da Henry Jacques. Frame do vídeo de @silardsillage.' },
    internal: [],
  },
  'poularde-bresse-vapor-champanhe-cote-saint-jacques': {
    cover: { src: 'https://alemdobilhao.com/images/alemdobilhao-poularde-bresse-cote-saint-jacques-materia.jpg', alt: 'Poularde de Bresse inteira em panela de barro vidrado aberta à mesa no La Côte Saint-Jacques', caption: 'Poularde de Bresse à la vapeur de champagne. Frame do vídeo de Alexis Thiebaut (@leparisdalexis).' },
    internal: [],
  },
  'inflacao-sobe-067-dezembro-fecha-2026-508-acima-teto-meta': {
    internal: [{ src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e2/Supermarket_in_recife%2C_Pernambuco%2C_Brazil_2.jpg/1280px-Supermarket_in_recife%2C_Pernambuco%2C_Brazil_2.jpg', alt: 'Corredor de supermercado no Brasil', caption: 'Alimentação e bebidas puxaram a inflação de dezembro. Foto ilustrativa: Wikimedia Commons, CC BY-SA 4.0.' }],
  },
};

const LOGO_PATH = '/images/logo_alb_preto.jpg';
export function isValidCoverUrl(url?: string | null): boolean {
  const u = String(url || '').trim();
  return Boolean(u) && !u.includes(LOGO_PATH) && !/logo_alb/i.test(u);
}

export function resolveArticleImage(post: Post): ArticleImage | null {
  const entry = ARTICLE_MEDIA[post.slug];
  // Curated cover wins: a stored image_url can be broken (Palace 404 fell back to logo).
  if (entry?.cover) return entry.cover;
  if (isValidCoverUrl(post.imageUrl)) {
    return { src: post.imageUrl.trim(), alt: post.title, caption: 'Foto ilustrativa.' };
  }
  // Guard (Allan, 25 Dec 2026): no valid cover means NO hero image.
  // The brand logo must never render as the article photo again.
  return null;
}

export function withArticleImage(post: Post): Post {
  return { ...post, imageUrl: resolveArticleImage(post)?.src || '' };
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Insere fotos internas e um Leia também no meio do corpo, sem reescrever o texto. */
export function enrichArticleHtml(post: Post, related: Post[]): string {
  const html = post.content || '';
  if (html.includes('alb-inline-figure')) return html;
  const images = (ARTICLE_MEDIA[post.slug]?.internal || []).filter((i) => i.src !== resolveArticleImage(post)?.src || post.slug.startsWith('consulado'));
  const parts = html.split(/(<\/p>)/i);
  // parts alterna texto e </p>; conta parágrafos fechados
  let paragraphs = 0;
  let out = '';
  let imageIndex = 0;
  let leiaTambemInserted = false;
  const totalParagraphs = (html.match(/<\/p>/gi) || []).length;
  for (const part of parts) {
    out += part;
    if (/^<\/p>$/i.test(part)) {
      paragraphs += 1;
      const shouldImage = imageIndex < images.length && paragraphs === (imageIndex === 0 ? 2 : 5) && totalParagraphs >= 4;
      if (shouldImage) {
        const img = images[imageIndex++];
        out += `<figure class="alb-inline-figure"><img src="${esc(img.src)}" alt="${esc(img.alt)}" loading="lazy" decoding="async" width="1280" height="720" /><figcaption>${esc(img.caption)}</figcaption></figure>`;
      }
      if (!leiaTambemInserted && related.length && paragraphs >= Math.max(3, Math.floor(totalParagraphs / 2)) && totalParagraphs >= 5) {
        leiaTambemInserted = true;
        const items = related.slice(0, 2).map((r) => `<li><a href="/article/${esc(r.slug)}">${esc(r.title)}</a></li>`).join('');
        out += `<aside class="alb-leia-tambem" aria-label="Leia também"><strong>Leia também</strong><ul>${items}</ul></aside>`;
      }
    }
  }
  return out;
}

export function relatedPosts(post: Post, all: Post[], limit = 4): Post[] {
  const now = Date.now();
  const live = all
    .filter((p) => p.id !== post.id && p.status === 'published' && (!p.publishedAt || new Date(p.publishedAt).getTime() <= now));
  const scored = live
    .map((p) => {
      const sharedTags = (p.tags || []).filter((t) => (post.tags || []).includes(t)).length;
      const stop = new Set(['para','com','sem','dos','das','que','por','uma','anos','milhoes','bilhoes','sobre','depois','antes','entre','como','mais']);
      const tokens = (t: string) => new Set(t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !stop.has(w)));
      const mine = tokens(post.title);
      const sharedWords = [...tokens(p.title)].filter((w) => mine.has(w)).length;
      const score = sharedTags * 4 + (p.categoryId === post.categoryId ? 3 : 0) + sharedWords * 2 + Math.min(1, (p.views || 0) / 5000);
      return { p, score };
    })
    .sort((a, b) => b.score - a.score || new Date(b.p.publishedAt || b.p.createdAt).getTime() - new Date(a.p.publishedAt || a.p.createdAt).getTime());
  const picked = scored.slice(0, Math.max(0, limit - 1)).map(({ p }) => p);
  // Slot de cobertura, espelho de relatedScored em api/index.js: o ultimo
  // slot gira pela metade mais antiga do arquivo (hash do slug), para a
  // cauda antiga / sem hub tambem receber link de outra materia.
  if (limit > 1 && live.length > picked.length) {
    const byAge = [...live].sort((a, b) => new Date(a.publishedAt || a.createdAt).getTime() - new Date(b.publishedAt || b.createdAt).getTime());
    const pool = byAge.slice(0, Math.max(1, Math.ceil(byAge.length / 2))).filter((p) => !picked.some((r) => r.slug === p.slug));
    if (pool.length) {
      let hash = 0;
      for (const ch of post.slug) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
      picked.push(pool[hash % pool.length]);
    }
  }
  return picked.slice(0, limit).map((p) => withArticleImage(p));
}

export interface SeriesInfo { name: string; description: string; slugs: string[]; }
export function seriesFor(post: Post): SeriesInfo | null {
  const reveillon = ['st-moritz-5-mil-moradores-41-milhoes-euros-reveillon-2027', 'st-barths-bilionario-nao-pousa-jato-vaga-cais-luz-reveillon-2027', 'trancoso-casa-reveillon-550-mil-festa-78-mil-pessoa'];
  if (reveillon.includes(post.slug)) return { name: 'Réveillon dos bilionários', description: 'Onde o dinheiro grande vira o ano, quanto custa entrar e o que nem ele consegue comprar.', slugs: reveillon };
  const luxo = ['gucci-60-milhoes-ano-nome-equipe-formula-1-2027', 'mercedes-classe-g-nasce-austria-trem-europa-cadeia-luxo', 'papai-noel-treno-tres-ferraris-monza-sp2-48-milhoes', 'arvore-natal-joias-taj-palace-recorde-mundial'];
  if (luxo.includes(post.slug)) return { name: 'A cadeia do luxo', description: 'Quem ganha em cada etapa quando um ícone do luxo se move pelo mundo.', slugs: luxo };
  return null;
}

/** Derivadas no domínio próprio (/img/<slug>/<WxH>.webp), geradas da capa. */
export function coverDerivative(post: Post, size: '400x225' | '800x450' | '1200x675' | '1600x900' = '800x450', format: 'webp' | 'jpg' = 'webp'): string {
  return `/img/${post.slug}/${size}.${format}`;
}
export function coverSrcSet(post: Post, format: 'webp' | 'jpg' = 'webp'): string {
  return (['400x225', '800x450', '1200x675'] as const)
    .map((z) => `${coverDerivative(post, z, format)} ${z.split('x')[0]}w`).join(', ');
}

export interface HubInfo { slug: string; name: string; }
const HUB_KEYWORDS: Array<HubInfo & { keywords: string[] }> = [
  { slug: 'reveillon-dos-bilionarios', name: 'Réveillon dos bilionários', keywords: ['reveillon', 'st-moritz', 'st-barths', 'trancoso', 'copacabana'] },
  { slug: 'quanto-custa-pertencer', name: 'Quanto custa pertencer', keywords: ['perfume', 'gucci', 'ferrari', 'mercedes', 'palace', 'joias', 'poularde'] },
  { slug: 'bilionarios-brasileiros-e-ativos', name: 'Bilionários brasileiros e ativos', keywords: ['casas-bahia', 'banco-nacional', 'btg', 'inflacao', 'conghonhas', 'congonhas', 'trancoso', 'copacabana'] },
  { slug: 'geopolitica-do-capital', name: 'Geopolítica do capital', keywords: ['cuba', 'china', 'chips', 'ormuz', 'kiev', 'russia', 'trump'] },
  { slug: 'gastronomia-de-elite', name: 'Gastronomia de elite', keywords: ['poularde', 'michelin', 'moqueca', 'chef', 'conghonhas', 'congonhas'] },
];
// Retroalimentacao curada (26 dez 2026), espelho do mapa em api/index.js:
// materia revisada slug a slug; lista vazia = sem hub, de proposito.
const POST_HUBS: Record<string, string[]> = {
  "netflix-compra-natal-nfl-espera-audiencia-justificar-pacote-milionario": [],
  "harry-potter-estreia-27-milhoes-reino-unido-aposta-2-bilhoes-hbo": [],
  "cinema-fatura-279-milhoes-natal-volta-patamar-pre-pandemia": [],
  "tereza-paim-jantar-baiano-comandatuba-moqueca-sete-noites": ["gastronomia-de-elite", "reveillon-dos-bilionarios"],
  "davide-scabin-perde-estrela-michelin-carignano-turim-500-euros": ["gastronomia-de-elite", "reveillon-dos-bilionarios"],
  "sao-paulo-recesso-ritual-do-fogo-lavva-980-fasano": ["gastronomia-de-elite"],
  "cohere-aleph-alpha-ia-soberana-canada-alemanha": ["geopolitica-do-capital"],
  "renesas-atom-chips-robo-humanoide-1-milhao-2040": [],
  "sk-hynix-10-bilhoes-fundo-ia-chips-2027": ["geopolitica-do-capital"],
  "russia-bombardeia-kiev-fim-tregua-natal-3-mil-predios-sem-aquecimento": ["geopolitica-do-capital"],
  "navio-atingido-oma-dois-desaparecidos-petroleo-ormuz-brent-9080": ["geopolitica-do-capital"],
  "trump-diz-que-vai-assinar-lei-chips-ia-china-retaliacao": ["geopolitica-do-capital"],
  "poularde-bresse-vapor-champanhe-cote-saint-jacques": ["gastronomia-de-elite", "quanto-custa-pertencer"],
  "henry-jacques-perfume-9-mil-euros-sheiks-sultoes": ["quanto-custa-pertencer"],
  "vivek-ramaswamy-65-milhoes-eleicao-ohio": [],
  "navio-guerra-eua-12-km-cuba-temor-ataque": ["geopolitica-do-capital"],
  "chef-cobranca-925-undecilhoes-sinal-menos-cornwall": [],
  "esposa-bezos-barrada-3-quilos-voltou-pilotando": [],
  "banco-nacional-quebrado-lucrou-62-bilhoes-btg": ["bilionarios-brasileiros-e-ativos"],
  "casas-bahia-perde-447-bilhoes-propoe-desconto-80-credores": ["bilionarios-brasileiros-e-ativos"],
  "copacabana-palace-reveillon-5950-dormir-186-mil": ["reveillon-dos-bilionarios", "quanto-custa-pertencer"],
  "festa-tesla-austin-polvo-fogo-robo-papai-noel": [],
  "trancoso-casa-reveillon-550-mil-festa-78-mil-pessoa": ["reveillon-dos-bilionarios", "quanto-custa-pertencer"],
  "papai-noel-treno-tres-ferraris-monza-sp2-48-milhoes": ["quanto-custa-pertencer"],
  "consulado-nova-york-vaga-27-mil-quem-ja-pode-trabalhar-eua": [],
  "mercedes-classe-g-nasce-austria-trem-europa-cadeia-luxo": ["quanto-custa-pertencer"],
  "conghonhas-shopping-luxo-chefs-55-milhoes-comida": ["gastronomia-de-elite", "bilionarios-brasileiros-e-ativos"],
  "gucci-60-milhoes-ano-nome-equipe-formula-1-2027": ["quanto-custa-pertencer"],
  "st-barths-bilionario-nao-pousa-jato-vaga-cais-luz-reveillon-2027": ["reveillon-dos-bilionarios"],
  "australia-sem-doadores-familias-desembolsam-11-mil-frasco-esperma": [],
  "st-moritz-5-mil-moradores-41-milhoes-euros-reveillon-2027": ["reveillon-dos-bilionarios"],
  "reveillon-dos-milagres-pacote-mais-de-50-mil-sete-noites": ["reveillon-dos-bilionarios", "quanto-custa-pertencer"],
  "arvore-natal-joias-taj-palace-recorde-mundial": ["quanto-custa-pertencer"],
  "inflacao-sobe-067-dezembro-fecha-2026-508-acima-teto-meta": ["bilionarios-brasileiros-e-ativos"],
};
const INDICE_SLUGS = new Set(["copacabana-palace-reveillon-5950-dormir-186-mil", "trancoso-casa-reveillon-550-mil-festa-78-mil-pessoa", "st-barths-bilionario-nao-pousa-jato-vaga-cais-luz-reveillon-2027", "st-moritz-5-mil-moradores-41-milhoes-euros-reveillon-2027", "davide-scabin-perde-estrela-michelin-carignano-turim-500-euros", "tereza-paim-jantar-baiano-comandatuba-moqueca-sete-noites", "sao-paulo-recesso-ritual-do-fogo-lavva-980-fasano", "poularde-bresse-vapor-champanhe-cote-saint-jacques", "henry-jacques-perfume-9-mil-euros-sheiks-sultoes", "papai-noel-treno-tres-ferraris-monza-sp2-48-milhoes", "gucci-60-milhoes-ano-nome-equipe-formula-1-2027", "arvore-natal-joias-taj-palace-recorde-mundial", "reveillon-dos-milagres-pacote-mais-de-50-mil-sete-noites"]);
export function indiceForPost(post: Post): boolean { return INDICE_SLUGS.has(post.slug); }
// Atualizacao de preco do indice (26 dez 2026), espelho de INDICE_UPDATES em api/index.js.
export interface IndiceUpdate { heading: string; paragraphs: string[]; sourceLabel: string; sourceUrl: string; }
const INDICE_UPDATES: Record<string, IndiceUpdate> = {
  "tereza-paim-jantar-baiano-comandatuba-moqueca-sete-noites": {
    heading: "Atualização de preço, 26 de dezembro de 2026: quanto custa dormir em Comandatuba no Réveillon",
    paragraphs: [
      "Na página oficial de ofertas do Transamerica Comandatuba, consultada em 26 de dezembro de 2026, o pacote de Réveillon de 7 noites, de 27 de dezembro de 2026 a 3 de janeiro de 2027, somente hospedagem all inclusive, aparece a partir de 10x R$ 5.112, ou R$ 51.120 no pacote, para 2 adultos, com até 2 crianças de até 11 anos com hospedagem cortesia, exceto no Bangalô Standard. A noite derivada é R$ 7.303 para a família inteira (R$ 51.120 divididos por 7).",
      "O valor oficial vigente é menor que o anunciado no release do resort reproduzido em novembro de 2026, de 10x R$ 5.432, ou R$ 54.320, com noite derivada de R$ 7.760. O Índice Além do Bilhão registra o preço oficial da coleta e guarda o anunciado como histórico. Com aéreo de São Paulo e transfer, a página oficial mostra a partir de 10x R$ 6.245 para 2 adultos. Valores a partir de, sujeitos a disponibilidade. É o piso do Dormir brasileiro no índice: uma semana de ilha all inclusive para a família custa menos que uma noite da casa topo de Trancoso, a R$ 55 mil por noite derivada.",
    ],
    sourceLabel: "Transamerica Comandatuba, página oficial da oferta de Réveillon",
    sourceUrl: "https://www.transamericacomandatuba.com.br/oferta/reveillon-resort-all-inclusive/",
  },
  "st-barths-bilionario-nao-pousa-jato-vaga-cais-luz-reveillon-2027": {
    heading: "Atualização de preço, 26 de dezembro de 2026: quanto custa dormir em St. Barths no Réveillon",
    paragraphs: [
      "A tabela oficial Eden Rock Villa Rental 2026-2027 da Villa Neo, villa de 6 quartos sobre a baía de St. Jean, cobra US$ 360 mil por semana na temporada festiva, de 17 de dezembro de 2026 a 3 de janeiro de 2027, sem taxa de turismo de 5% nem serviço de 15%.",
      "A regra que muda a leitura: reserva que inclui Natal ou Ano Novo exige mínimo de 14 dias. O compromisso mínimo real é US$ 720 mil antes das taxas, cerca de US$ 864 mil com os 20%, e a noite derivada é cerca de US$ 51.429 antes das taxas (US$ 720 mil divididos por 14). Em St. Barths não se compra a virada, compra-se a quinzena. É o teto do Dormir no Índice Além do Bilhão, em preço de tabela oficial, não preço de transação nem disponibilidade confirmada para a virada.",
    ],
    sourceLabel: "Eden Rock Villa Rental, tabela oficial 2026-2027 da Villa Neo (PDF)",
    sourceUrl: "https://www.edenrockvillarental.com/media/pdzg5245/neo-en.pdf",
  },
};
export function indiceUpdateForPost(post: Post): IndiceUpdate | null { return INDICE_UPDATES[post.slug] || null; }
export function hubsForPost(post: Post): HubInfo[] {
  if (Object.prototype.hasOwnProperty.call(POST_HUBS, post.slug)) {
    return HUB_KEYWORDS.filter((h) => POST_HUBS[post.slug].includes(h.slug))
      .map(({ slug, name }) => ({ slug, name }));
  }
  const hay = `${post.slug} ${post.title} ${(post.tags || []).join(' ')}`.toLowerCase();
  return HUB_KEYWORDS.filter((h) => h.keywords.some((k) => hay.includes(k)))
    .map(({ slug, name }) => ({ slug, name }));
}
