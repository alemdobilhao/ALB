/**
 * Analytics + contagem de views do Além do Bilhão.
 *
 * Exclusão do tráfego do Allan/admin, em qualquer aparelho:
 *   https://alemdobilhao.com/?alb_admin=1  -> marca o aparelho e nunca mais conta
 *   https://alemdobilhao.com/?alb_admin=0  -> desmarca
 * Também não conta: usuário logado no painel (ab_db_current_user),
 * rotas /admin* e bots conhecidos (checados de novo no servidor).
 */
const EXCLUDE_KEY = 'alb_exclude_analytics';

export function initAnalyticsExclusion() {
  try {
    const flag = new URLSearchParams(window.location.search).get('alb_admin');
    if (flag === '1') window.localStorage.setItem(EXCLUDE_KEY, '1');
    if (flag === '0') window.localStorage.removeItem(EXCLUDE_KEY);
  } catch {}
}

export function analyticsExcluded(url?: string): boolean {
  try {
    if (window.localStorage.getItem(EXCLUDE_KEY) === '1') return true;
    if (window.localStorage.getItem('ab_db_current_user')) return true;
  } catch {}
  const path = url ? new URL(url, window.location.origin).pathname : window.location.pathname;
  return path.startsWith('/admin');
}

/** Vercel Analytics beforeSend: null descarta o evento. */
export function analyticsBeforeSend<T extends { url: string }>(event: T): T | null {
  return analyticsExcluded(event.url) ? null : event;
}

const counted = new Set<string>();

/**
 * Registra 1 pageview no servidor (tabela alb_pageviews) e, em matéria,
 * incrementa posts.views. Uma vez por caminho por sessão do navegador,
 * para StrictMode/re-render não duplicar. Fire-and-forget.
 */
export function trackPageView(path: string, slug?: string) {
  initAnalyticsExclusion();
  initGa4();
  sendGaPageView(path, slug);
  if (analyticsExcluded(path)) return;
  const key = slug ? `article:${slug}` : `path:${path}`;
  if (counted.has(key)) return;
  counted.add(key);
  try {
    const sessionKey = `alb_counted_${key}`;
    if (window.sessionStorage.getItem(sessionKey)) return;
    window.sessionStorage.setItem(sessionKey, '1');
  } catch {}
  const payload = JSON.stringify({ path, slug: slug || null, referrer: document.referrer || null });
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/analytics/view', new Blob([payload], { type: 'application/json' }));
      return;
    }
  } catch {}
  fetch('/api/analytics/view', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
    keepalive: true,
  }).catch(() => {});
}


// GA4 da propriedade oficial (conta contatoalemdobilhao@gmail.com).
// ID público: vem de VITE_GA4_MEASUREMENT_ID na Vercel, com fallback no
// código para o build nunca ficar sem tag. Nunca carrega no aparelho do
// Allan/admin (analyticsExcluded). Consent Mode v2:
// a tag carrega com analytics_storage negado por padrão (ping sem cookie,
// sem identificar o leitor) e só grava cookie após o aceite no banner.
// Antes ela só carregava após o aceite e o gtag empurrava um array em vez
// do objeto arguments, então o GA4 nunca recebeu dado (28 dez 2026).
const GA4_FALLBACK_ID = 'G-XHXGGKVP0R';
export const CONSENT_KEY = 'alb_consent';

export function consentState(): 'granted' | 'denied' | null {
  try {
    const value = window.localStorage.getItem(CONSENT_KEY);
    return value === 'granted' || value === 'denied' ? value : null;
  } catch { return null; }
}

/** Aceitar no banner: registra, carrega a tag e conta a página atual. */
export function grantConsent() {
  try { window.localStorage.setItem(CONSENT_KEY, 'granted'); } catch {}
  initGa4();
  window.gtag?.('consent', 'update', { analytics_storage: 'granted' });
  trackGa4Event('consent_choice', { choice: 'granted' });
  // Sem page_view novo se a página atual já foi contada (ping denied na
  // chegada): sendGaPageView deduplica o mesmo caminho consecutivo.
  sendGaPageView(window.location.pathname);
}

/** Recusar no banner: registra e a tag nunca carrega neste aparelho. */
export function denyConsent() {
  try { window.localStorage.setItem(CONSENT_KEY, 'denied'); } catch {}
  initGa4();
  window.gtag?.('consent', 'update', { analytics_storage: 'denied' });
  trackGa4Event('consent_choice', { choice: 'denied' });
}


// --- Deduplicação, UTM de chegada e origem da sessão (28 dez 2026) ---
// page_view manual é a única fonte (config send_page_view:false e
// Enhanced Measurement sem "page changes based on history events").
// O mesmo caminho consecutivo nunca conta duas vezes: cobre StrictMode,
// re-render do ArticleView e o aceite do banner após o ping denied.
// Voltar ao caminho depois de outra página conta de novo, como deve ser.
let lastGaPagePath: string | null = null;
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const;
const UTM_SESSION_KEY = 'alb_utm_session';

function cleanUtm(value: string | null): string | undefined {
  if (!value) return undefined;
  const clean = value.toLowerCase().replace(/[^a-z0-9._-]/g, '-').slice(0, 100);
  return clean || undefined;
}

/** UTM da URL de chegada, guardada na sessão para atribuir eventos. */
export function sessionUtm(): Record<string, string> {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl: Record<string, string> = {};
    for (const key of UTM_KEYS) {
      const value = cleanUtm(params.get(key));
      if (value) fromUrl[key] = value;
    }
    if (Object.keys(fromUrl).length) {
      window.sessionStorage.setItem(UTM_SESSION_KEY, JSON.stringify(fromUrl));
      return fromUrl;
    }
    const saved = window.sessionStorage.getItem(UTM_SESSION_KEY);
    return saved ? JSON.parse(saved) : {};
  } catch { return {}; }
}

/** page_location com só as UTM (nunca alb_admin nem query qualquer). */
function pageLocationFor(path: string): string {
  const url = new URL(path, window.location.origin);
  if (path === window.location.pathname) {
    const params = new URLSearchParams(window.location.search);
    for (const key of UTM_KEYS) {
      const value = cleanUtm(params.get(key));
      if (value) url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function contentTypeFor(path: string): string {
  if (path === '/') return 'home';
  if (path.startsWith('/article/')) return 'article';
  if (path.startsWith('/category/')) return 'category';
  if (path.startsWith('/hub')) return 'hub';
  if (path.startsWith('/colunas/')) return 'columnist';
  if (path === '/newsletter') return 'newsletter';
  return 'page';
}

export function sendGaPageView(path: string, slug?: string) {
  if (analyticsExcluded(path) || !window.gtag) return;
  if (lastGaPagePath === path) return;
  lastGaPagePath = path;
  window.gtag('event', 'page_view', {
    page_path: path,
    page_location: pageLocationFor(path),
    page_title: document.title,
    content_type: contentTypeFor(path),
    ...(slug ? { item_id: slug } : {}),
    ...sessionUtm(),
    ...(debugMode() ? { debug_mode: true } : {}),
  });
}

/** ?ga_debug=1 em perfil limpo (não-admin) liga o DebugView do GA4. */
export function debugMode(): boolean {
  try { return new URLSearchParams(window.location.search).get('ga_debug') === '1'; }
  catch { return false; }
}

declare global { interface Window { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void } }
let ga4Started = false;
export function initGa4() {
  if (ga4Started || analyticsExcluded()) return;
  const id = ((import.meta as any).env?.VITE_GA4_MEASUREMENT_ID as string | undefined) || GA4_FALLBACK_ID;
  if (!/^G-[A-Z0-9]+$/.test(id)) return;
  ga4Started = true;
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
  document.head.appendChild(script);
  window.dataLayer = window.dataLayer || [];
  // Formato oficial do snippet: push do objeto arguments, não de array.
  window.gtag = function () { window.dataLayer!.push(arguments); } as (...args: unknown[]) => void;
  window.gtag('consent', 'default', {
    analytics_storage: consentState() === 'granted' ? 'granted' : 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    wait_for_update: 500,
  });
  window.gtag('js', new Date());
  window.gtag('config', id, { send_page_view: false, anonymize_ip: true, ...(debugMode() ? { debug_mode: true } : {}) });
  document.addEventListener('click', (event) => {
    const link = (event.target as HTMLElement)?.closest?.('a') as HTMLAnchorElement | null;
    if (!link?.href) return;
    const url = new URL(link.href, window.location.origin);
    const fileMatch = url.pathname.match(/\.(csv|pdf|zip|xlsx?|docx?|mp3|mp4)$/i);
    if (fileMatch && url.hostname === window.location.hostname) {
      trackGa4Event('file_download', { file_name: url.pathname.split('/').pop(), file_extension: fileMatch[1].toLowerCase(), link_url: url.pathname });
    } else if (url.hostname === window.location.hostname && url.pathname.startsWith('/article/')) {
      trackGa4Event('article_click', { item_id: url.pathname.replace('/article/', '').split('/')[0], link_url: url.pathname });
    } else if (url.hostname.includes('instagram.com') || url.hostname.includes('threads.')) {
      trackGa4Event('outbound_social_click', { destination: url.hostname });
    } else if (url.protocol === 'mailto:' || url.protocol === 'tel:') {
      trackGa4Event('outbound_click', { destination: url.protocol.replace(':', '') });
    } else if ((url.protocol === 'http:' || url.protocol === 'https:') && url.hostname !== window.location.hostname) {
      // Só o host, nunca a URL completa (query pode carregar dado pessoal).
      trackGa4Event('outbound_click', { destination: url.hostname });
    }
  }, { passive: true });
  // Scroll depth próprio (25/50/75/90 por página): Enhanced Measurement
  // "scrolls" fica desligado no painel para não duplicar com nome diverso.
  let scrollPath = window.location.pathname;
  let scrollSent = new Set<number>();
  let scrollTicking = false;
  document.addEventListener('scroll', () => {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(() => {
      scrollTicking = false;
      if (analyticsExcluded()) return;
      if (window.location.pathname !== scrollPath) {
        scrollPath = window.location.pathname;
        scrollSent = new Set<number>();
      }
      const el = document.documentElement;
      const max = el.scrollHeight - el.clientHeight;
      if (max < el.clientHeight * 0.2) return;
      const percent = Math.min(100, (el.scrollTop / max) * 100);
      for (const threshold of [25, 50, 75, 90]) {
        if (percent >= threshold && !scrollSent.has(threshold)) {
          scrollSent.add(threshold);
          trackGa4Event('scroll_depth', { percent_scrolled: threshold, page_path: scrollPath });
        }
      }
    });
  }, { passive: true });
}
export function trackGa4Event(name: string, params: Record<string, unknown> = {}) {
  if (analyticsExcluded()) return;
  initGa4();
  window.gtag?.('event', name, {
    page_path: window.location.pathname,
    ...sessionUtm(),
    ...(debugMode() ? { debug_mode: true } : {}),
    ...params,
  });
}

/**
 * Padrão UTM do Além do Bilhão (detalhe e exemplos em docs/utm-e-eventos-ga4.md).
 * Regras: tudo minúsculo, sem acento nem espaço; utm_campaign = slug da matéria
 * (ou tema fixo: perfil, newsletter, hub-<nome>). Nunca usar UTM em link
 * interno, canonical ou sitemap — só em link que sai do site e volta
 * (story, Threads, bio) e nos links de compartilhamento gerados aqui.
 *   Story:   ?utm_source=instagram&utm_medium=story&utm_campaign=<slug>
 *   Threads: ?utm_source=threads&utm_medium=social&utm_campaign=<slug>
 *   Bio IG:  ?utm_source=instagram&utm_medium=bio&utm_campaign=perfil
 *   Bio TH:  ?utm_source=threads&utm_medium=bio&utm_campaign=perfil
 */
export function withUtm(url: string, source: string, medium: string, campaign: string): string {
  try {
    const parsed = new URL(url);
    parsed.searchParams.set('utm_source', source);
    parsed.searchParams.set('utm_medium', medium);
    parsed.searchParams.set('utm_campaign', campaign);
    return parsed.toString();
  } catch {
    return url;
  }
}
