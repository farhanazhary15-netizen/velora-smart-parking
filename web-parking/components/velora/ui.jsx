'use client';
import React, { useEffect, useId, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { BRAND } from '../../lib/velora/constants';

// ---------------------------------------------------------------------------
// Logo Velora Park — Siluet menara apartemen + monogram "VP" + sonar ultrasonik
// ---------------------------------------------------------------------------
export function VeloraMark({ size = 34, animated = false, className = '' }) {
  const gradId = useId();
  const shouldReduceMotion = useReducedMotion();
  const pulseSonar = Boolean(animated && !shouldReduceMotion);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      className={className || undefined}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e2bd45" />
          <stop offset="0.55" stopColor="#c9a227" />
          <stop offset="1" stopColor="#8a6d0b" />
        </linearGradient>
      </defs>

      {/* Bingkai logo putih bersih */}
      <rect x="1" y="1" width="46" height="46" rx="12" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.2" />

      {/* Siluet Menara Apartemen Modern (Navy #0F172A & Emerald #047857) */}
      <g strokeLinecap="round" strokeLinejoin="round">
        {/* Sayap kiri tower (navy) */}
        <path
          d="M15.5 21 V14.2 L18.5 12.8 V21"
          fill="none"
          stroke="#0f172a"
          strokeWidth="1.7"
        />
        {/* Menara utama tengah (navy) */}
        <path
          d="M18.5 21 V10.2 L25 7.2 V22.5 M21.8 9 V20.5"
          fill="none"
          stroke="#0f172a"
          strokeWidth="1.8"
        />
        {/* Menara kanan emerald */}
        <path
          d="M27.5 18.8 V11 L32.2 13 V18.8 M29.8 12.1 V18.5"
          fill="none"
          stroke="#047857"
          strokeWidth="1.75"
        />
      </g>

      {/* Monogram VP — Navy luar + pita Emas dalam */}
      <path
        d="M9.5 18.5 L20.5 40.5 L27.5 26.2 C29.3 22.8 32.8 21.8 35.8 23.4 C38.8 25 39.2 29.3 36.8 31.8 C34.5 34.1 30.2 33.8 27.2 31.8 V40.5"
        fill="none"
        stroke="#0f172a"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12.6 18.5 L20.5 34.4 L25.6 24.4 C27.7 20.6 32.4 19.2 36.6 21.2 C40.5 23.1 41.4 28.4 38.6 32.2 C36 35.7 31 35.8 27.6 33.6"
        fill="none"
        stroke={`url(#${gradId})`}
        strokeWidth="2.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Aksen pondasi emas & garis emerald di bawah P */}
      <polygon points="22.8,40.5 25.3,35.6 25.3,40.5" fill="#c9a227" />
      <line x1="30.2" y1="35.6" x2="30.2" y2="40.5" stroke="#047857" strokeWidth="1.7" strokeLinecap="round" />
      <line x1="33.1" y1="35.6" x2="33.1" y2="40.5" stroke="#047857" strokeWidth="1.7" strokeLinecap="round" />

      {/* Gelombang Sonar Ultrasonik Emerald (#047857) */}
      {pulseSonar ? (
        <g fill="none" stroke="#047857" strokeLinecap="round">
          <motion.path
            d="M17.8 23.2 a4.2 4.2 0 0 1 5.4 0"
            strokeWidth="1.65"
            animate={{ opacity: [0.45, 1, 0.45] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut', delay: 0 }}
          />
          <motion.path
            d="M16.2 20.8 a6.8 6.8 0 0 1 8.6 0"
            strokeWidth="1.6"
            animate={{ opacity: [0.3, 0.95, 0.3] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut', delay: 0.35 }}
          />
          <motion.path
            d="M31.6 26.2 a3.1 3.1 0 0 1 0 4.2"
            strokeWidth="1.6"
            animate={{ opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut', delay: 0.2 }}
          />
          <motion.path
            d="M33.8 24.7 a5.6 5.6 0 0 1 0 7.2"
            strokeWidth="1.5"
            animate={{ opacity: [0.25, 0.9, 0.25] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut', delay: 0.55 }}
          />
        </g>
      ) : (
        <g fill="none" stroke="#047857" strokeLinecap="round">
          <path d="M17.8 23.2 a4.2 4.2 0 0 1 5.4 0" strokeWidth="1.65" />
          <path d="M16.2 20.8 a6.8 6.8 0 0 1 8.6 0" strokeWidth="1.6" opacity="0.72" />
          <path d="M31.6 26.2 a3.1 3.1 0 0 1 0 4.2" strokeWidth="1.6" />
          <path d="M33.8 24.7 a5.6 5.6 0 0 1 0 7.2" strokeWidth="1.5" opacity="0.65" />
        </g>
      )}
    </svg>
  );
}

export function Brand({ size = 34, sub }) {
  return (
    <Link href="/" className="vp-brand" title="Kembali ke beranda">
      <VeloraMark size={size} />
      <span>
        {BRAND.short}
        {sub && (
          <span className="vp-tiny vp-muted" style={{ display: 'block', letterSpacing: 0, fontWeight: 500 }}>
            {sub}
          </span>
        )}
      </span>
    </Link>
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

const TOAST_META = {
  success: { cls: 'success', Icon: CheckCircle2 },
  warn: { cls: 'warn', Icon: AlertTriangle },
  warning: { cls: 'warn', Icon: AlertTriangle },
  error: { cls: 'error', Icon: XCircle },
  info: { cls: 'info', Icon: Info },
};

export function Toaster() {
  const [list, setList] = useState(() => toasts);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    toastListeners.add(setList);
    return () => {
      toastListeners.delete(setList);
    };
  }, []);

  return (
    <div className="vp-toasts" role="status" aria-live="polite">
      <AnimatePresence initial={false}>
        {list.map((t) => {
          const meta = TOAST_META[t.type] || TOAST_META.info;
          const ToastIcon = meta.Icon;
          return (
            <motion.div
              key={t.id}
              className={`vp-toast ${meta.cls}`}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
              }
            >
              <ToastIcon size={18} className="vp-toast-ic" aria-hidden="true" />
              <span style={{ flex: 1, minWidth: 0 }}>{t.message}</span>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

export function Modal({ open, onClose, children, width, ariaLabel, ariaLabelledBy }) {
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="vp-modal-backdrop"
          className="vp-modal-bg"
          onMouseDown={onClose}
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.15 }}
        >
          <motion.div
            key="vp-modal-panel"
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel || (!ariaLabelledBy ? 'Dialog Velora Park' : undefined)}
            aria-labelledby={ariaLabelledBy}
            className="vp-modal"
            style={width ? { width: `min(${width}px, 100%)` } : undefined}
            onMouseDown={(e) => e.stopPropagation()}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.985 }}
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
            }
          >
            {children}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export function Loading({ text = 'Memuat simulasi Velora Park…' }) {
  return (
    <div className="vp-loading">
      <div style={{ display: 'grid', placeItems: 'center', gap: 12 }}>
        <VeloraMark size={46} animated />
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
  return useMemo(() => fn(), []); // eslint-disable-line react-hooks/exhaustive-deps
}
