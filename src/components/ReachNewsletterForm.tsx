/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { trackGa4Event } from '../lib/analytics';

// Hostinger Reach (plano gratuito): o script oficial monta o formulário no
// placeholder [data-reach-form] e usa data-reach-profile para os popups do
// perfil. A confirmação em duas etapas (double opt-in) é do Reach: quem se
// inscreve só entra na lista depois de confirmar no e-mail recebido.
const REACH_PROFILE_ID = '52fef00a-739e-46b8-a74d-cd7a50ea6b56';
const REACH_FORM_ID = '535d92e0-ea83-4d32-b69b-bcfb0840885b';
const REACH_EMBED_SRC = 'https://cdn-reach.hostinger.com/js/embed.js';

export default function ReachNewsletterForm({ className }: { className?: string }) {
  useEffect(() => {
    // O embed do Reach dispara 'reach:form-submitted' (bubbles) no container
    // quando o formulário é enviado. É o submit, ainda antes da confirmação
    // em duas etapas no e-mail; sem e-mail/dado pessoal no evento.
    const onSubmitted = () =>
      trackGa4Event('newsletter_signup', { method: 'reach', form_location: window.location.pathname });
    document.addEventListener('reach:form-submitted', onSubmitted);
    return () => document.removeEventListener('reach:form-submitted', onSubmitted);
  }, []);

  useEffect(() => {
    if (document.querySelector(`script[src="${REACH_EMBED_SRC}"]`)) return;
    const script = document.createElement('script');
    script.src = REACH_EMBED_SRC;
    script.async = true;
    script.dataset.reachProfile = REACH_PROFILE_ID;
    document.body.appendChild(script);
  }, []);

  return (
    <div
      className={className}
      data-reach-form={REACH_FORM_ID}
      aria-label="Formulário de inscrição na newsletter do Além do Bilhão"
    />
  );
}
