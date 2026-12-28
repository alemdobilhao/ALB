/*
 * GA4 das páginas estáticas do Além do Bilhão (/newsletter, /privacidade,
 * /sobre, hubs e institucionais em public/*.html). Mesma lógica do app
 * React (src/lib/analytics.ts): Consent Mode v2, page_view manual único,
 * sem medição no aparelho admin, UTM de chegada preservada, scroll_depth,
 * outbound/file_download e newsletter_signup do Reach.
 * Enhanced Measurement no painel: page_view por histórico, scrolls,
 * outbound clicks e form interactions DESLIGADOS (duplicariam estes).
 */
(function () {
  var ID = 'G-XHXGGKVP0R';
  try {
    var flag = new URLSearchParams(window.location.search).get('alb_admin');
    if (flag === '1') localStorage.setItem('alb_exclude_analytics', '1');
    if (flag === '0') localStorage.removeItem('alb_exclude_analytics');
    if (localStorage.getItem('alb_exclude_analytics') === '1') return;
    if (localStorage.getItem('ab_db_current_user')) return;
  } catch (e) { return; }
  if (window.location.pathname.indexOf('/admin') === 0) return;

  var consent = null;
  try { consent = localStorage.getItem('alb_consent'); } catch (e) {}
  var debug = false;
  try { debug = new URLSearchParams(window.location.search).get('ga_debug') === '1'; } catch (e) {}

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag('consent', 'default', {
    analytics_storage: consent === 'granted' ? 'granted' : 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    wait_for_update: 500
  });
  var script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
  document.head.appendChild(script);
  window.gtag('js', new Date());
  var config = { send_page_view: false, anonymize_ip: true };
  if (debug) config.debug_mode = true;
  window.gtag('config', ID, config);

  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  function cleanUtm(v) {
    if (!v) return null;
    var c = v.toLowerCase().replace(/[^a-z0-9._-]/g, '-').slice(0, 100);
    return c || null;
  }
  function sessionUtm() {
    try {
      var params = new URLSearchParams(window.location.search);
      var fromUrl = {};
      UTM_KEYS.forEach(function (k) { var v = cleanUtm(params.get(k)); if (v) fromUrl[k] = v; });
      if (Object.keys(fromUrl).length) {
        sessionStorage.setItem('alb_utm_session', JSON.stringify(fromUrl));
        return fromUrl;
      }
      var saved = sessionStorage.getItem('alb_utm_session');
      return saved ? JSON.parse(saved) : {};
    } catch (e) { return {}; }
  }
  function pageLocation() {
    var url = new URL(window.location.pathname, window.location.origin);
    var params = new URLSearchParams(window.location.search);
    UTM_KEYS.forEach(function (k) { var v = cleanUtm(params.get(k)); if (v) url.searchParams.set(k, v); });
    return url.toString();
  }
  function track(name, params) {
    var payload = { page_path: window.location.pathname };
    var utm = sessionUtm();
    Object.keys(utm).forEach(function (k) { payload[k] = utm[k]; });
    if (debug) payload.debug_mode = true;
    Object.keys(params || {}).forEach(function (k) { payload[k] = params[k]; });
    window.gtag('event', name, payload);
  }

  var pageViewSent = false;
  function sendPageView() {
    if (pageViewSent) return;
    pageViewSent = true;
    track('page_view', { page_location: pageLocation(), page_title: document.title, content_type: 'page' });
  }
  sendPageView();

  document.addEventListener('reach:form-submitted', function () {
    track('newsletter_signup', { method: 'reach', form_location: window.location.pathname });
  });

  document.addEventListener('click', function (event) {
    var link = event.target && event.target.closest ? event.target.closest('a') : null;
    if (!link || !link.href) return;
    var url;
    try { url = new URL(link.href, window.location.origin); } catch (e) { return; }
    var file = url.pathname.match(/\.(csv|pdf|zip|xlsx?|docx?|mp3|mp4)$/i);
    if (file && url.hostname === window.location.hostname) {
      track('file_download', { file_name: url.pathname.split('/').pop(), file_extension: file[1].toLowerCase(), link_url: url.pathname });
    } else if (url.hostname.indexOf('instagram.com') > -1 || url.hostname.indexOf('threads.') > -1) {
      track('outbound_social_click', { destination: url.hostname });
    } else if (url.protocol === 'mailto:' || url.protocol === 'tel:') {
      track('outbound_click', { destination: url.protocol.replace(':', '') });
    } else if ((url.protocol === 'http:' || url.protocol === 'https:') && url.hostname !== window.location.hostname) {
      track('outbound_click', { destination: url.hostname });
    }
  }, { passive: true });

  var sent = {};
  var ticking = false;
  document.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var el = document.documentElement;
      var max = el.scrollHeight - el.clientHeight;
      if (max < el.clientHeight * 0.2) return;
      var percent = Math.min(100, (el.scrollTop / max) * 100);
      [25, 50, 75, 90].forEach(function (t) {
        if (percent >= t && !sent[t]) { sent[t] = true; track('scroll_depth', { percent_scrolled: t }); }
      });
    });
  }, { passive: true });

  // Banner nas páginas estáticas (mesma copy do app) + reabrir preferências.
  function showBanner() {
    if (document.getElementById('alb-consent-banner')) return;
    var box = document.createElement('div');
    box.id = 'alb-consent-banner';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Consentimento de cookies');
    box.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:90;max-width:640px;margin:0 auto;background:#0a0a0a;color:#fff;border-radius:16px;padding:16px 18px;box-shadow:0 12px 40px rgba(0,0,0,.35);font-family:Roboto,Arial,sans-serif';
    box.innerHTML = '<p style="margin:0;font-size:14px;line-height:1.5">Medimos audiência com o Google Analytics para entender quais matérias você lê. Sem o seu aceite, só medição anônima, sem cookies. Com o aceite, cookies de audiência ajudam a contar leitores que voltam. <a href="/privacidade" style="color:#d4af37;text-decoration:underline">Política de privacidade</a></p>' +
      '<div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap">' +
      '<button type="button" id="alb-consent-accept" style="min-height:44px;padding:10px 22px;border-radius:999px;border:none;background:#d4af37;color:#0a0a0a;font-weight:700;font-size:14px;cursor:pointer">Aceitar</button>' +
      '<button type="button" id="alb-consent-deny" style="min-height:44px;padding:10px 22px;border-radius:999px;border:1px solid rgba(255,255,255,.45);background:transparent;color:#fff;font-weight:600;font-size:14px;cursor:pointer">Recusar</button></div>';
    document.body.appendChild(box);
    document.getElementById('alb-consent-accept').addEventListener('click', function () { choose(true); });
    document.getElementById('alb-consent-deny').addEventListener('click', function () { choose(false); });
    function choose(granted) {
      try { localStorage.setItem('alb_consent', granted ? 'granted' : 'denied'); } catch (e) {}
      window.gtag('consent', 'update', { analytics_storage: granted ? 'granted' : 'denied' });
      track('consent_choice', { choice: granted ? 'granted' : 'denied' });
      box.remove();
    }
  }
  if (consent !== 'granted' && consent !== 'denied') {
    if (document.body) showBanner();
    else document.addEventListener('DOMContentLoaded', showBanner);
  }
  window.addEventListener('alb:open-consent', showBanner);
})();
