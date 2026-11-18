"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, AlertTriangle, ShieldAlert, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ConfirmDangerTone = "danger" | "warn";

export interface ConfirmDangerModalProps {
  /** Controls alertdialog visibility */
  open: boolean;
  /** Dialog heading */
  title: string;
  /** Clear summary of the destructive or sensitive action */
  description: string;
  /** Optional list of operational consequences displayed in a caution callout */
  consequences?: string[];
  /** Label for the confirmation button */
  confirmLabel: string;
  /** Label for the cancel button (defaults to "Batal") */
  cancelLabel?: string;
  /** Visual and semantic severity tone */
  tone?: ConfirmDangerTone;
  /** Called when user confirms the action */
  onConfirm: () => void;
  /** Called on Escape, backdrop click, close button, or Cancel */
  onClose: () => void;
  /** Optionally close dialog automatically right after calling onConfirm */
  closeOnConfirm?: boolean;
  className?: string;
}

/**
 * High-caution accessible confirmation modal (`role="alertdialog"`, `aria-modal="true"`).
 * Subtle 120ms entrance (`opacity` + `scale: 0.98->1`), instant under `prefers-reduced-motion`.
 */
export function ConfirmDangerModal({
  open,
  title,
  description,
  consequences,
  confirmLabel,
  cancelLabel = "Batal",
  tone = "danger",
  onConfirm,
  onClose,
  closeOnConfirm = false,
  className,
}: ConfirmDangerModalProps) {
  const shouldReduceMotion = useReducedMotion();
  const titleId = React.useId();
  const descId = React.useId();
  const cancelBtnRef = React.useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const timer = window.setTimeout(() => {
      cancelBtnRef.current?.focus();
    }, 0);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [open, onClose]);

  const isDanger = tone === "danger";
  const ToneIcon = isDanger ? ShieldAlert : AlertTriangle;

  const handleConfirmClick = () => {
    onConfirm();
    if (closeOnConfirm) {
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="confirm-danger-backdrop"
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.12 }}
          onMouseDown={onClose}
          className="fixed inset-0 z-[1050] flex items-end sm:items-center justify-center bg-slate-950/60 p-3 sm:p-5"
        >
          <motion.div
            key="confirm-danger-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={descId}
            onMouseDown={(e) => e.stopPropagation()}
            initial={
              shouldReduceMotion ? false : { opacity: 0, scale: 0.98 }
            }
            animate={{ opacity: 1, scale: 1 }}
            exit={
              shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98 }
            }
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : { duration: 0.12, ease: "easeOut" }
            }
            className={cn(
              "w-full max-w-md rounded-2xl border bg-white p-5 text-slate-900 shadow-2xl",
              isDanger ? "border-red-300" : "border-amber-300",
              className
            )}
          >
            {/* Header with status icon + explicit severity label + close button */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={cn(
                    "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border",
                    isDanger
                      ? "border-red-200 bg-red-50 text-[#B91C1C]"
                      : "border-amber-200 bg-amber-50 text-[#92400E]"
                  )}
                >
                  <ToneIcon className="h-5 w-5" aria-hidden />
                </div>

                <div className="flex flex-col gap-1 min-w-0">
                  <span
                    className={cn(
                      "inline-flex w-fit items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase",
                      isDanger
                        ? "border-red-200 bg-red-50 text-[#991B1B]"
                        : "border-amber-200 bg-amber-50 text-[#92400E]"
                    )}
                  >
                    <ToneIcon className="h-3 w-3 shrink-0" aria-hidden />
                    <span>
                      {isDanger ? "KONFIRMASI BERISIKO" : "PERINGATAN OPERASIONAL"}
                    </span>
                  </span>

                  <h2
                    id={titleId}
                    className="text-base sm:text-lg font-bold leading-snug text-slate-900"
                  >
                    {title}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup dialog konfirmasi"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>

            {/* Description */}
            <div
              id={descId}
              className="mt-3 text-sm leading-relaxed text-slate-700"
            >
              {description}
            </div>

            {/* Optional operational consequences list */}
            {consequences && consequences.length > 0 ? (
              <div
                className={cn(
                  "mt-3.5 rounded-xl border p-3.5",
                  isDanger
                    ? "border-red-200 bg-red-50/80 text-[#7F1D1D]"
                    : "border-amber-200 bg-amber-50/80 text-[#78350F]"
                )}
              >
                <div className="text-[11px] font-bold tracking-wider uppercase mb-2">
                  Dampak Eksekusi:
                </div>
                <ul className="flex flex-col gap-1.5 text-xs sm:text-sm leading-snug">
                  {consequences.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <AlertCircle
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        aria-hidden
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {/* Action buttons: Cancel safe default + high-contrast Confirm */}
            <div className="mt-5 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
              <button
                ref={cancelBtnRef}
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]"
              >
                {cancelLabel}
              </button>

              <button
                type="button"
                onClick={handleConfirmClick}
                className={cn(
                  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]",
                  isDanger
                    ? "bg-[#DC2626] hover:bg-[#B91C1C]"
                    : "bg-[#92400E] hover:bg-[#78350F]"
                )}
              >
                <ToneIcon className="h-4 w-4 shrink-0" aria-hidden />
                <span>{confirmLabel}</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
