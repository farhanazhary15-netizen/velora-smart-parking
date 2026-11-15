'use client';
import React, { useMemo, useState } from 'react';
import { BRAND } from '../../lib/velora/constants';

// ---------------------------------------------------------------------------
// Logo Velora Park — monogram "V" emas + gelombang sonar
// ---------------------------------------------------------------------------
export function VeloraMark({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id="vpGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ecd27a" />
          <stop offset="0.55" stopColor="#c9a227" />
          <stop offset="1" stopColor="#8a6d0b" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="46" height="46" rx="14" fill="#fff" stroke="#efe6c8" />
      <path d="M11 13 L24 37 L37 13" fill="none" stroke="url(#vpGold)" strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M17.5 13 L24 25.5 L30.5 13" fill="none" stroke="#0f172a" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" opacity="0.85" />
      <path d="M33 30 a6 6 0 0 1 0 8" fill="none" stroke="#10b981" strokeWidth="2" strokeLinecap="round" />
      <path d="M36.5 27.5 a10 10 0 0 1 0 13" fill="none" stroke="#10b981" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}

export function Brand({ size = 34, sub }) {
  return (
    <a href="/" className="vp-brand" title="Kembali ke beranda">
      <VeloraMark size={size} />
      <span>
        {BRAND.short}
        {sub && <span className="vp-tiny vp-muted" style={{ display: 'block', letterSpacing: 0, fontWeight: 500 }}>{sub}</span>}
      </span>
    </a>
  );
}

// ---------------------------------------------------------------------------
// Toast (notifikasi kecil) — dipanggil dari mana saja: toast('pesan', 'success')
// ---------------------------------------------------------------------------
let toastId = 0;
const toastListeners = new Set();
let toasts = [];
export function toast(message, type = 'info') {
  toastId += 1;
  const t = { id: toastId, message, type };
  toasts = [...toasts, t].slice(-4);
  toastListeners.forEach((l) => l(toasts));
  setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== t.id);
    toastListeners.forEach((l) => l(toasts));
  }, 4200);
}
export function notify(result) {
  if (!result) return;
  toast(result.message, result.ok ? 'success' : 'error');
}

export function Toaster() {
  const [list, setList] = useState([]);
  React.useEffect(() => {
    toastListeners.add(setList);
    return () => toastListeners.delete(setList);
  }, []);
  return (
    <div className="vp-toasts" role="status" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className={`vp-toast ${t.type}`}>{t.message}</div>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, children, width }) {
  if (!open) return null;
  return (
    <div className="vp-modal-bg" onMouseDown={onClose}>
      <div className="vp-modal" style={width ? { width: `min(${width}px, 100%)` } : undefined} onMouseDown={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

export function Loading({ text = 'Memuat simulasi Velora Park…' }) {
  return (
    <div className="vp-loading">
      <div style={{ display: 'grid', placeItems: 'center', gap: 12 }}>
        <VeloraMark size={46} />
        <div className="dot" />
        <span>{text}</span>
      </div>
    </div>
  );
}

export function Plate({ children }) {
  return <span className="vp-plate">{children}</span>;
}

export function useStable(fn) {
  return useMemo(fn, []); // eslint-disable-line react-hooks/exhaustive-deps
}
