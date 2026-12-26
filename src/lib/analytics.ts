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
  window.gtag?.('event', 'page_view', { page_path: path });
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


// GA4 preparado: ativa somente com VITE_GA4_MEASUREMENT_ID configurado na
// Vercel (ID da propriedade oficial) e consentimento registrado pelo leitor
// em localStorage 'alb_consent' = 'granted'. Sem ID ou sem consentimento,
// nenhum script do Google é carregado.
declare global { interface Window { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void } }
let ga4Started = false;
export function initGa4() {
  if (ga4Started || analyticsExcluded()) return;
  const id = (import.meta as any).env?.VITE_GA4_MEASUREMENT_ID as string | undefined;
  if (!id || !/^G-[A-Z0-9]+$/.test(id)) return;
  try { if (window.localStorage.getItem('alb_consent') !== 'granted') return; } catch { return; }
  ga4Started = true;
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
  document.head.appendChild(script);
  window.dataLayer = window.dataLayer || [];
  window.gtag = (...args: unknown[]) => { window.dataLayer!.push(args); };
  window.gtag('js', new Date());
  window.gtag('config', id, { send_page_view: false, anonymize_ip: true });
  document.addEventListener('click', (event) => {
    const link = (event.target as HTMLElement)?.closest?.('a') as HTMLAnchorElement | null;
    if (!link?.href) return;
    const url = new URL(link.href, window.location.origin);
    if (url.hostname.includes('instagram.com') || url.hostname.includes('threads.')) {
      trackGa4Event('outbound_social_click', { destination: url.hostname });
    }
  }, { passive: true });
}
export function trackGa4Event(name: string, params: Record<string, unknown> = {}) {
  initGa4();
  window.gtag?.('event', name, params);
}
