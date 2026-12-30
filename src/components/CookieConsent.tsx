import { useEffect, useState } from 'react';
import { analyticsExcluded, consentState, denyConsent, grantConsent, initAnalyticsExclusion } from '../lib/analytics';

/**
 * Banner de consentimento no padrão dos grandes portais (referência:
 * CNN Brasil): cartão claro ancorado embaixo, sem bloquear a leitura,
 * copy curta de benefício, aceitar como ação principal e recusar
 * visível em um toque, sem peso visual igual.
 *
 * Consent Mode v2: sem aceite sai só medição anônima sem cookies
 * (ping denied); com aceite, o GA4 grava cookie de audiência.
 * Reabrível pelo rodapé ("Preferências de cookies" dispara
 * 'alb:open-consent'). Aparelho do Allan/admin não vê o banner.
 */
export default function CookieConsent() {
  const [visible, setVisible] = useState(false);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    initAnalyticsExclusion();
    if (analyticsExcluded()) return;
    let timer: number | undefined;
    const show = () => {
      setVisible(true);
      // Entra deslizando depois de montado; respeita reduced-motion no CSS inline.
      requestAnimationFrame(() => requestAnimationFrame(() => setEntered(true)));
    };
    if (consentState() === null) {
      // Espera a headline aparecer: banner que tampa a primeira tela
      // vira obstáculo, e obstáculo o leitor recusa.
      timer = window.setTimeout(show, 900);
    }
    const reopen = () => { if (!analyticsExcluded()) show(); };
    window.addEventListener('alb:open-consent', reopen);
    return () => {
      window.removeEventListener('alb:open-consent', reopen);
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  if (!visible) return null;

  const choose = (granted: boolean) => {
    if (granted) grantConsent();
    else denyConsent();
    setVisible(false);
    setEntered(false);
  };

  const reducedMotion = typeof window !== 'undefined'
    && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  return (
    <div
      role="dialog"
      aria-label="Consentimento de cookies"
      aria-describedby="alb-consent-text"
      style={{
        position: 'fixed', left: 12, right: 12,
        bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))', zIndex: 90,
        maxWidth: 520, margin: '0 auto',
        background: '#ffffff', color: '#111111',
        border: '1px solid rgba(0,0,0,0.08)', borderRadius: 16,
        padding: '16px 18px 14px',
        boxShadow: '0 16px 48px rgba(0,0,0,0.22)',
        fontFamily: 'Roboto, Arial, sans-serif',
        transform: entered || reducedMotion ? 'translateY(0)' : 'translateY(16px)',
        opacity: entered || reducedMotion ? 1 : 0,
        transition: reducedMotion ? 'none' : 'transform 320ms ease, opacity 320ms ease',
      }}
    >
      <p style={{ margin: '0 0 4px', fontSize: 15, fontWeight: 700, lineHeight: 1.35 }}>
        Sua privacidade
      </p>
      <p id="alb-consent-text" style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: '#333333' }}>
        Usamos cookies para entender o que você lê e melhorar o Além do
        Bilhão. Você decide.{' '}
        <a href="/privacidade" style={{ color: '#111111', textDecoration: 'underline', textUnderlineOffset: 2 }}>
          Política de privacidade
        </a>
      </p>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 14 }}>
        <button
          type="button"
          onClick={() => choose(true)}
          style={{
            flex: 1, minHeight: 48, padding: '12px 22px', borderRadius: 999, border: 'none',
            background: '#d4af37', color: '#0a0a0a', fontWeight: 700, fontSize: 15, cursor: 'pointer',
          }}
        >
          Aceitar
        </button>
        <button
          type="button"
          onClick={() => choose(false)}
          style={{
            minHeight: 48, padding: '12px 14px', borderRadius: 999, border: 'none',
            background: 'transparent', color: '#555555', fontWeight: 600, fontSize: 14,
            cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 3,
          }}
        >
          Recusar
        </button>
      </div>
    </div>
  );
}
