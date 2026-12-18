'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { encode } from 'uqr';
import { useI18n } from '@/app/providers';
import { SITE_NAME } from '@/lib/seo';

function shareTargets(url: string, title: string) {
  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);
  const encodedText = encodeURIComponent(`${title} ${url}`);
  return [
    { id: 'x', label: 'X', href: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}` },
    { id: 'facebook', label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}` },
    { id: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${encodedText}` },
    { id: 'telegram', label: 'Telegram', href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}` },
    { id: 'weibo', label: '微博', href: `https://service.weibo.com/share/share.php?url=${encodedUrl}&title=${encodedTitle}` },
    { id: 'qq', label: 'QQ', href: `https://connect.qq.com/widget/shareqq/index.html?url=${encodedUrl}&title=${encodedTitle}` },
  ];
}

function QrCode({ value, label }: { value: string; label: string }) {
  const qr = encode(value, { ecc: 'M', border: 2 });
  const cells: string[] = [];
  qr.data.forEach((row, y) => {
    row.forEach((dark, x) => {
      if (dark) cells.push(`M${x} ${y}h1v1h-1z`);
    });
  });
  return (
    <svg className="share-qr" viewBox={`0 0 ${qr.size} ${qr.size}`} role="img" aria-label={label}>
      <rect width={qr.size} height={qr.size} fill="#ffffff" />
      <path d={cells.join('')} fill="#111111" />
    </svg>
  );
}

function IconShare() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 13V4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="m8.5 7.5 3.5-3.5 3.5 3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6 11.5V18a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-6.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function SharePage({
  url,
  title,
  variant = 'text',
  align = 'start',
}: {
  url: string;
  title: string;
  variant?: 'text' | 'icon';
  align?: 'start' | 'end';
}) {
  const { m } = useI18n();
  const label = title.trim() || SITE_NAME;
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [canSystemShare, setCanSystemShare] = useState(false);
  const [showQr, setShowQr] = useState(false);

  useEffect(() => {
    const systemShare = typeof navigator.share === 'function';
    setCanSystemShare(systemShare);
    setShowQr(!systemShare);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      return;
    }
    setCopied(true);
  }

  async function systemShare() {
    try {
      await navigator.share({ title: label, url });
      setOpen(false);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      throw error;
    }
  }

  return (
    <div ref={rootRef} className={`share-control is-${align}${variant === 'icon' ? ' is-icon' : ''}`}>
      <button
        type="button"
        className={variant === 'icon' ? 'play-icon-btn' : 'share-trigger'}
        aria-label={m.share}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        {variant === 'icon' ? <IconShare /> : m.share}
      </button>
      {open ? (
        <div id={panelId} className="share-panel" role="dialog" aria-label={m.share}>
          <button type="button" className="share-copy" onClick={() => void copyLink()}>
            {copied ? m.shareCopied : m.shareCopy}
          </button>
          <p className="sr-only" aria-live="polite">{copied ? m.shareCopied : ''}</p>
          {canSystemShare ? (
            <button type="button" className="share-system" onClick={() => void systemShare()}>
              {m.shareSystem}
            </button>
          ) : null}
          <div className="share-links">
            {shareTargets(url, label).map((target) => (
              <a key={target.id} href={target.href} target="_blank" rel="noopener noreferrer">
                {target.label}
              </a>
            ))}
          </div>
          {showQr ? (
            <div className="share-qr-block">
              <QrCode value={url} label={m.shareWechatHint} />
              <p className="share-qr-hint">{m.shareWechatHint}</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
