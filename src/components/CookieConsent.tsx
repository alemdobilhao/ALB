import { useEffect, useState } from 'react';
import { analyticsExcluded, consentState, denyConsent, grantConsent, initAnalyticsExclusion } from '../lib/analytics';

/**
 * Banner simples de consentimento de cookies (aceitar/recusar).
 * Só aparece para quem ainda não escolheu; a tag do GA4 só carrega
 * depois do aceite. Aparelho do Allan/admin (alb_admin=1) não vê o
 * banner e nunca é medido.
 */
export default function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    initAnalyticsExclusion();
    if (analyticsExcluded()) return;
    if (consentState() === null) setVisible(true);
  }, []);

  if (!visible) return null;

  const choose = (granted: boolean) => {
    if (granted) grantConsent();
    else denyConsent();
    setVisible(false);
  };

  return (
    <div
      role="dialog"
      aria-label="Consentimento de cookies"
      style={{
        position: 'fixed', left: 12, right: 12, bottom: 12, zIndex: 90,
        maxWidth: 640, margin: '0 auto', background: '#0a0a0a', color: '#ffffff',
        borderRadius: 16, padding: '16px 18px', boxShadow: '0 12px 40px rgba(0,0,0,0.35)',
        fontFamily: 'Roboto, Arial, sans-serif',
      }}
    >
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>
        Usamos cookies de medição de audiência (Google Analytics) para entender
        quais matérias você lê. Sem o seu aceite, nada é coletado.{' '}
        <a href="/privacidade" style={{ color: '#d4af37', textDecoration: 'underline' }}>
          Política de privacidade
        </a>
      </p>
      <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => choose(true)}
          style={{
            minHeight: 44, padding: '10px 22px', borderRadius: 999, border: 'none',
            background: '#d4af37', color: '#0a0a0a', fontWeight: 700, fontSize: 14, cursor: 'pointer',
          }}
        >
          Aceitar
        </button>
        <button
          type="button"
          onClick={() => choose(false)}
          style={{
            minHeight: 44, padding: '10px 22px', borderRadius: 999,
            border: '1px solid rgba(255,255,255,0.45)', background: 'transparent',
            color: '#ffffff', fontWeight: 600, fontSize: 14, cursor: 'pointer',
          }}
        >
          Recusar
        </button>
      </div>
    </div>
  );
}
