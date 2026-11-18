"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Ban,
  Camera,
  CheckCircle2,
  Info,
  ScanLine,
  ShieldCheck,
  Wrench,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type AnprStatus =
  | "GRANTED"
  | "DENIED_APB"
  | "DENIED_MAINT"
  | "DENIED_BLOCKED"
  | "PAID";

export interface AnprViewfinderProps {
  /** Gate identifier shown on HUD top bar (e.g. "GATE A • ENTRY" or "GATE B • EXIT") */
  gateLabel: string;
  /** Detected vehicle license plate */
  plate: string;
  /** ANPR gate decision status */
  status: AnprStatus | string;
  /** Human-readable explanation for grant/denial/payment */
  reason?: string;
  /** OCR confidence score (e.g. 99.4 or "99.4%") */
  confidence?: number | string;
  /** Controls AnimatePresence visibility */
  open: boolean;
  /** Optional dismiss handler */
  onDismiss?: () => void;
  /** Optional formatted capture timestamp */
  timestampText?: string;
  className?: string;
}

interface StatusMeta {
  code: string;
  label: string;
  defaultReason: string;
  pillClass: string;
  bracketClass: string;
  scanLineClass: string;
  Icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

const STATUS_META: Record<string, StatusMeta> = {
  GRANTED: {
    code: "GRANTED",
    label: "GRANTED • AKSES DIIZINKAN",
    defaultReason: "Identitas terverifikasi, palang barrier terbuka otomatis.",
    pillClass: "bg-[#022C22] text-[#A7F3D0] border-[#34D399]",
    bracketClass: "border-[#34D399]",
    scanLineClass: "bg-[#34D399]/70",
    Icon: ShieldCheck,
  },
  PAID: {
    code: "PAID",
    label: "PAID • PEMBAYARAN LUNAS",
    defaultReason: "Checkout tervalidasi, palang Gate B terbuka untuk keluar.",
    pillClass: "bg-[#022C22] text-[#A7F3D0] border-[#34D399]",
    bracketClass: "border-[#34D399]",
    scanLineClass: "bg-[#34D399]/70",
    Icon: CheckCircle2,
  },
  DENIED_APB: {
    code: "DENIED_APB",
    label: "DENIED_APB • ANTI-PASSBACK",
    defaultReason: "Kendaraan masih tercatat aktif di dalam area parkir.",
    pillClass: "bg-[#451A03] text-[#FDE68A] border-[#FBBF24]",
    bracketClass: "border-[#FBBF24]",
    scanLineClass: "bg-[#FBBF24]/70",
    Icon: AlertTriangle,
  },
  DENIED_MAINT: {
    code: "DENIED_MAINT",
    label: "DENIED_MAINT • MAINTENANCE",
    defaultReason: "Jalur gerbang sedang dalam penguncian maintenance operator.",
    pillClass: "bg-[#451A03] text-[#FDE68A] border-[#FBBF24]",
    bracketClass: "border-[#FBBF24]",
    scanLineClass: "bg-[#FBBF24]/70",
    Icon: Wrench,
  },
  DENIED_BLOCKED: {
    code: "DENIED_BLOCKED",
    label: "DENIED_BLOCKED • KARTU DIBLOKIR",
    defaultReason: "Kartu akses berstatus diblokir atau langganan tidak aktif.",
    pillClass: "bg-[#450A0A] text-[#FCA5A5] border-[#F87171]",
    bracketClass: "border-[#F87171]",
    scanLineClass: "bg-[#F87171]/70",
    Icon: Ban,
  },
};

function formatConfidence(value?: number | string): string {
  if (value === undefined || value === null || value === "") return "99.4%";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "99.4%";
    const pct = value > 0 && value <= 1 ? value * 100 : value;
    return `${pct.toFixed(1)}%`;
  }
  const trimmed = String(value).trim();
  return trimmed.endsWith("%") ? trimmed : `${trimmed}%`;
}

function getStatusMeta(status: string): StatusMeta {
  const key = String(status || "GRANTED").trim().toUpperCase();
  if (STATUS_META[key]) return STATUS_META[key];
  return {
    code: key,
    label: key,
    defaultReason: "Status pembacaan kamera ANPR tercatat oleh sistem gerbang.",
    pillClass: "bg-slate-800 text-slate-100 border-slate-500",
    bracketClass: "border-slate-300",
    scanLineClass: "bg-slate-300/70",
    Icon: Info,
  };
}

/**
 * Live ANPR Camera AI Viewfinder HUD (`AnprViewfinder`).
 * Displays Gate ID, simulated OCR bounding-box crosshair over license plate,
 * confidence score, and accessible icon+label status pill.
 */
export const AnprViewfinder = React.forwardRef<HTMLDivElement, AnprViewfinderProps>(
  (
    {
      gateLabel,
      plate,
      status,
      reason,
      confidence = 99.4,
      open,
      onDismiss,
      timestampText,
      className,
    },
    ref
  ) => {
    const shouldReduceMotion = useReducedMotion();
    const meta = getStatusMeta(status);
    const StatusIcon = meta.Icon;
    const confidenceLabel = formatConfidence(confidence);
    const displayPlate = (plate || "---").toUpperCase();

    return (
      <AnimatePresence initial={false}>
        {open ? (
          <motion.section
            ref={ref}
            key="anpr-viewfinder"
            role="region"
            aria-label={`Live ANPR HUD ${gateLabel}`}
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.985 }}
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
            }
            className={cn(
              "relative w-full min-w-0 overflow-hidden rounded-2xl border border-slate-700 bg-[#0B1120] text-slate-100 shadow-lg",
              className
            )}
          >
            {/* Subtle optical telemetry grid */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  "linear-gradient(to right, rgba(148,163,184,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.22) 1px, transparent 1px)",
                backgroundSize: "24px 24px",
              }}
            />

            {/* Top telemetry bar */}
            <div className="relative flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/90 px-3.5 py-2.5 sm:px-4">
              <div className="flex min-w-0 items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded border border-red-400/40 bg-red-950/80 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-red-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-red-400" aria-hidden="true" />
                  <span>LIVE</span>
                </span>
                <Camera className="h-4 w-4 shrink-0 text-slate-300" aria-hidden />
                <span className="truncate font-mono text-xs font-bold tracking-wider text-white uppercase">
                  {gateLabel}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-xs font-semibold text-slate-200 tabular-nums">
                  <ScanLine className="h-3.5 w-3.5 text-[#E2BD45]" aria-hidden />
                  <span>OCR {confidenceLabel}</span>
                </span>

                {timestampText ? (
                  <span className="hidden sm:inline font-mono text-[11px] text-slate-400 tabular-nums">
                    {timestampText}
                  </span>
                ) : null}

                {onDismiss ? (
                  <button
                    type="button"
                    onClick={onDismiss}
                    aria-label="Tutup tampilan ANPR HUD"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    <X className="h-4 w-4" aria-hidden />
                  </button>
                ) : null}
              </div>
            </div>

            {/* Simulated AI ROI bounding box & crosshair over detected plate */}
            <div className="relative flex flex-col items-center justify-center px-4 py-6 sm:px-6 sm:py-7">
              <div className="relative w-full max-w-[300px] px-4 py-4">
                {/* 4 corner AI bounding-box brackets */}
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute top-0 left-0 h-4 w-4 border-t-2 border-l-2",
                    meta.bracketClass
                  )}
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute top-0 right-0 h-4 w-4 border-t-2 border-r-2",
                    meta.bracketClass
                  )}
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute bottom-0 left-0 h-4 w-4 border-b-2 border-l-2",
                    meta.bracketClass
                  )}
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute right-0 bottom-0 h-4 w-4 border-b-2 border-r-2",
                    meta.bracketClass
                  )}
                />

                {/* Crosshair axis ticks */}
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute top-0 left-1/2 h-2 w-px -translate-x-1/2 border-l",
                    meta.bracketClass
                  )}
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute bottom-0 left-1/2 h-2 w-px -translate-x-1/2 border-l",
                    meta.bracketClass
                  )}
                />

                {/* Subtle ROI scan sweep animating only transform + opacity */}
                {!shouldReduceMotion ? (
                  <motion.div
                    aria-hidden="true"
                    initial={{ y: -14, opacity: 0.25 }}
                    animate={{ y: 46, opacity: [0.25, 0.85, 0.25] }}
                    transition={{
                      duration: 1.8,
                      repeat: Infinity,
                      repeatType: "reverse",
                      ease: "easeInOut",
                    }}
                    className={cn(
                      "pointer-events-none absolute right-3 left-3 top-3 h-0.5 rounded-full",
                      meta.scanLineClass
                    )}
                  />
                ) : null}

                <div className="relative flex flex-col items-center gap-2 text-center">
                  <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-slate-300 uppercase">
                    ANPR ROI • CONF {confidenceLabel}
                  </span>

                  <div className="w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 font-mono text-xl sm:text-2xl font-extrabold tracking-[0.14em] text-white tabular-nums">
                    {displayPlate}
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom decision status pill + reason */}
            <div className="relative flex flex-col gap-2 border-t border-slate-800 bg-slate-950/95 px-3.5 py-3 sm:px-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-bold tracking-wide",
                    meta.pillClass
                  )}
                >
                  <StatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>{meta.label}</span>
                </div>

                <span className="font-mono text-[11px] font-semibold text-slate-300 tabular-nums">
                  {meta.code}
                </span>
              </div>

              <div className="text-xs sm:text-sm leading-snug text-slate-200">
                {reason || meta.defaultReason}
              </div>
            </div>
          </motion.section>
        ) : null}
      </AnimatePresence>
    );
  }
);

AnprViewfinder.displayName = "AnprViewfinder";
