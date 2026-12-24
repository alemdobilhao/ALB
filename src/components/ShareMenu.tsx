import React, { useEffect } from 'react';
import { Copy, Facebook, Linkedin, MoreHorizontal, X } from 'lucide-react';
import { shareArticle, type ShareData, type SharePlatform } from '../lib/share';

interface ShareMenuProps {
  open: boolean;
  data: ShareData;
  onClose: () => void;
  onFeedback: (message: string) => void;
}

function WhatsAppIcon({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3.5a8.5 8.5 0 0 0-7.3 12.8L3.5 20.5l4.3-1.1A8.5 8.5 0 1 0 12 3.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M9.2 8.2c.2-.5.5-.5.8-.5h.6c.2 0 .4.1.5.4l.7 1.7c.1.2 0 .5-.2.7l-.5.6a6.8 6.8 0 0 0 2.8 2.8l.6-.5c.2-.2.5-.3.7-.2l1.7.7c.3.1.4.3.4.5v.6c0 .3-.2.6-.5.8-2.9 1.2-8.3-3.6-7.6-7.6Z"
        fill="currentColor"
      />
    </svg>
  );
}

function XIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-6.4L6.4 22H3.3l7.3-8.3L2.8 2h6.4l4.4 5.9L18.9 2Zm-1.1 18h1.7L7.1 3.9H5.3L17.8 20Z" />
    </svg>
  );
}

const OPTIONS: Array<{
  platform: SharePlatform;
  label: string;
  icon: React.ReactNode;
}> = [
  { platform: 'copy', label: 'Copiar Link', icon: <Copy size={25} strokeWidth={1.8} /> },
  { platform: 'whatsapp', label: 'WhatsApp', icon: <WhatsAppIcon /> },
  { platform: 'facebook', label: 'Facebook', icon: <Facebook size={27} fill="currentColor" /> },
  { platform: 'x', label: 'X', icon: <XIcon /> },
  { platform: 'linkedin', label: 'LinkedIn', icon: <Linkedin size={26} fill="currentColor" /> },
  { platform: 'more', label: 'Mais', icon: <MoreHorizontal size={28} /> },
];

export default function ShareMenu({ open, data, onClose, onFeedback }: ShareMenuProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const choose = async (platform: SharePlatform) => {
    const result = await shareArticle(platform, data);
    if (result === 'copied') onFeedback('Link copiado.');
    if (result === 'failed') onFeedback('Não foi possível compartilhar agora.');
    if (result !== 'cancelled') onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-black/55 sm:items-center sm:p-6"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="alb-share-title"
        className="w-full max-w-xl rounded-t-[28px] bg-white px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-6 text-neutral-950 shadow-2xl sm:rounded-[28px] sm:px-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="alb-share-title" className="text-2xl font-black tracking-tight">
              Compartilhar
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-neutral-500">
              Ajude a levar informação de qualidade para mais pessoas
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar compartilhamento"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-red-600 text-neutral-950 transition hover:bg-red-50"
          >
            <X size={24} />
          </button>
        </div>

        <div className="mt-8 grid grid-cols-3 gap-x-4 gap-y-7">
          {OPTIONS.map((option) => (
            <button
              key={option.platform}
              type="button"
              onClick={() => void choose(option.platform)}
              className="group flex min-h-24 flex-col items-center justify-start gap-2.5 text-sm font-medium text-neutral-800"
            >
              <span className="flex h-[68px] w-[68px] items-center justify-center rounded-full border border-neutral-300 bg-white text-neutral-950 transition group-hover:border-neutral-950 group-hover:bg-neutral-100 group-active:scale-95">
                {option.icon}
              </span>
              <span>{option.label}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
