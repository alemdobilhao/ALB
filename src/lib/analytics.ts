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
