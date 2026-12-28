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
  if (!analyticsExcluded(path)) window.gtag?.('event', 'page_view', { page_path: path });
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
// código para o build nunca ficar sem tag. A tag só carrega depois do
// consentimento do leitor ('alb_consent' = 'granted' no banner de cookies)
// e nunca no aparelho do Allan/admin (analyticsExcluded). Consent Mode v2:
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
  if (!analyticsExcluded()) {
    window.gtag?.('event', 'page_view', { page_path: window.location.pathname });
  }
}

/** Recusar no banner: registra e a tag nunca carrega neste aparelho. */
export function denyConsent() {
  try { window.localStorage.setItem(CONSENT_KEY, 'denied'); } catch {}
  initGa4();
  window.gtag?.('consent', 'update', { analytics_storage: 'denied' });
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
  window.gtag('config', id, { send_page_view: false, anonymize_ip: true });
  document.addEventListener('click', (event) => {
    const link = (event.target as HTMLElement)?.closest?.('a') as HTMLAnchorElement | null;
    if (!link?.href) return;
    const url = new URL(link.href, window.location.origin);
    if (url.hostname.includes('instagram.com') || url.hostname.includes('threads.')) {
      trackGa4Event('outbound_social_click', { destination: url.hostname });
    } else if (url.protocol === 'mailto:' || url.protocol === 'tel:') {
      trackGa4Event('outbound_click', { destination: url.protocol.replace(':', '') });
    } else if ((url.protocol === 'http:' || url.protocol === 'https:') && url.hostname !== window.location.hostname) {
      // Só o host, nunca a URL completa (query pode carregar dado pessoal).
      trackGa4Event('outbound_click', { destination: url.hostname });
    }
  }, { passive: true });
}
export function trackGa4Event(name: string, params: Record<string, unknown> = {}) {
  if (analyticsExcluded()) return;
  initGa4();
  window.gtag?.('event', name, params);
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
