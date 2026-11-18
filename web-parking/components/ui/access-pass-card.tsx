"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Bike,
  Building2,
  CalendarClock,
  Car,
  Crown,
  Lock,
  QrCode,
  RotateCw,
  ScanLine,
  ShieldCheck,
  Unlock,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type AccessPassTier =
  | "Resident Basic"
  | "Premium"
  | "EV+"
  | "basic"
  | "premium"
  | "ev";

export type AccessPassStatus =
  | "AKTIF"
  | "DIBLOKIR"
  | "EXPIRED"
  | "ACTIVE"
  | "BLOCKED";

export interface AccessPassVehicle {
  plate: string;
  type?: "car" | "moto" | string;
  model?: string;
}

export interface AccessPassCardProps {
  /** Resident full name */
  residentName: string;
  /** Apartment tower & unit label (e.g. "Tower A • Unit 1204") */
  unit: string;
  /** RFID / Digital pass ID (e.g. "VP-01A") */
  cardId: string;
  /** Registered vehicle plate strings or vehicle objects */
  plates: Array<string | AccessPassVehicle>;
  /** Active membership tier */
  tier: AccessPassTier | string;
  /** Card lifecycle status */
  status: AccessPassStatus | string;
  /** Back-face slot for QrMatrixSvg or vector QR */
  qrSlot?: React.ReactNode;
  /** Subscription expiry timestamp/date */
  validUntil?: Date | string | number;
  /** Optional pre-formatted validity string */
  validityText?: string;
  /** Optional dedicated slot label (e.g. "A17") */
  slotId?: string;
  /** Reference timestamp (ms) for deterministic countdown */
  now?: number;
  /** Toggle block/unblock action on back face */
  onToggleBlock?: () => void;
  /** Simulate Gate A tap-in action on back face */
  onSimulateTapIn?: () => void;
  /** Initial flip state (uncontrolled mode) */
  defaultFlipped?: boolean;
  /** Controlled flip state */
  flipped?: boolean;
  /** Controlled flip callback */
  onFlipChange?: (flipped: boolean) => void;
  className?: string;
}

function normalizeTier(tier: string): {
  label: "Resident Basic" | "Premium" | "EV+" | string;
  badgeClass: string;
  Icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
} {
  const key = String(tier || "basic").trim().toLowerCase();
  if (key === "ev" || key === "ev+" || key === "resident ev+") {
    return {
      label: "EV+",
      badgeClass: "bg-[#022C22] text-[#A7F3D0] border-[#34D399]/60",
      Icon: Zap,
    };
  }
  if (key === "premium" || key === "resident premium") {
    return {
      label: "Premium",
      badgeClass: "bg-[#E2BD45] text-[#0F172A] border-[#C9A227]",
      Icon: Crown,
    };
  }
  if (key === "basic" || key === "resident basic") {
    return {
      label: "Resident Basic",
      badgeClass: "bg-slate-800 text-slate-100 border-slate-600",
      Icon: ShieldCheck,
    };
  }
  return {
    label: tier,
    badgeClass: "bg-slate-800 text-slate-100 border-slate-600",
    Icon: ShieldCheck,
  };
}

function normalizeStatus(status: string): {
  code: "AKTIF" | "DIBLOKIR" | "EXPIRED";
  label: string;
  pillClass: string;
  Icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
} {
  const key = String(status || "AKTIF").trim().toUpperCase();
  if (key === "DIBLOKIR" || key === "BLOCKED") {
    return {
      code: "DIBLOKIR",
      label: "DIBLOKIR",
      pillClass: "bg-[#450A0A] text-[#FCA5A5] border-[#F87171]",
      Icon: Lock,
    };
  }
  if (key === "EXPIRED" || key === "KEDALUWARSA") {
    return {
      code: "EXPIRED",
      label: "EXPIRED",
      pillClass: "bg-[#451A03] text-[#FDE68A] border-[#FBBF24]",
      Icon: AlertTriangle,
    };
  }
  return {
    code: "AKTIF",
    label: "AKTIF",
    pillClass: "bg-[#022C22] text-[#A7F3D0] border-[#34D399]",
    Icon: ShieldCheck,
  };
}

function normalizePlates(plates: Array<string | AccessPassVehicle>): AccessPassVehicle[] {
  if (!Array.isArray(plates) || plates.length === 0) {
    return [{ plate: "-", type: "car" }];
  }
  return plates.map((item) =>
    typeof item === "string"
      ? { plate: item, type: "car" }
      : {
          plate: item.plate || "-",
          type: item.type || "car",
          model: item.model,
        }
  );
}

function formatValiditySummary(
  validUntil: Date | string | number | undefined,
  validityText: string | undefined,
  refNow: number | null
): { dateLabel: string; countdownLabel: string } {
  if (validityText) {
    return { dateLabel: validityText, countdownLabel: "" };
  }
  if (validUntil === undefined || validUntil === null || validUntil === "") {
    return { dateLabel: "Berlaku Aktif", countdownLabel: "" };
  }

  const targetDate = validUntil instanceof Date ? validUntil : new Date(validUntil);
  if (Number.isNaN(targetDate.getTime())) {
    return { dateLabel: String(validUntil), countdownLabel: "" };
  }

  const dateLabel = targetDate.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  if (refNow === null) {
    return { dateLabel, countdownLabel: "" };
  }

  const diffMs = targetDate.getTime() - refNow;
  const dayMs = 86_400_000;
  if (diffMs <= 0) {
    const daysPast = Math.max(1, Math.ceil(Math.abs(diffMs) / dayMs));
    return {
      dateLabel,
      countdownLabel: `Kedaluwarsa ${daysPast} hari lalu`,
    };
  }
  const daysLeft = Math.ceil(diffMs / dayMs);
  return {
    dateLabel,
    countdownLabel: `${daysLeft} hari tersisa`,
  };
}

/**
 * 3D Flip Digital Access Pass (`AccessPassCard`).
 * Front shows resident identity, unit, Card ID, vehicle plate(s), tier, and status.
 * Flips (`rotateY(180deg)` or instant swap under `prefers-reduced-motion`) to Back
 * with QR code slot, validity countdown, and quick actions.
 */
export const AccessPassCard = React.forwardRef<HTMLDivElement, AccessPassCardProps>(
  (
    {
      residentName,
      unit,
      cardId,
      plates,
      tier,
      status,
      qrSlot,
      validUntil,
      validityText,
      slotId,
      now,
      onToggleBlock,
      onSimulateTapIn,
      defaultFlipped = false,
      flipped: controlledFlipped,
      onFlipChange,
      className,
    },
    ref
  ) => {
    const shouldReduceMotion = useReducedMotion();
    const [internalFlipped, setInternalFlipped] = React.useState(defaultFlipped);
    const [mountedNow, setMountedNow] = React.useState<number | null>(
      typeof now === "number" ? now : null
    );

    React.useEffect(() => {
      if (typeof now === "number") {
        setMountedNow(now);
      } else {
        setMountedNow(Date.now());
      }
    }, [now]);

    const isControlled = typeof controlledFlipped === "boolean";
    const isFlipped = isControlled ? controlledFlipped : internalFlipped;

    const setFlipped = (next: boolean) => {
      if (!isControlled) setInternalFlipped(next);
      onFlipChange?.(next);
    };

    const tierMeta = normalizeTier(tier);
    const TierIcon = tierMeta.Icon;
    const statusMeta = normalizeStatus(status);
    const StatusIcon = statusMeta.Icon;
    const vehicleList = normalizePlates(plates);
    const validity = formatValiditySummary(validUntil, validityText, mountedNow);

    const isBlocked = statusMeta.code === "DIBLOKIR";

    const frontFace = (
      <button
        type="button"
        onClick={() => setFlipped(true)}
        aria-expanded={isFlipped}
        aria-label={`Kartu Akses ${cardId} milik ${residentName}, status ${statusMeta.label}. Tekan untuk membalik kartu ke kode QR dan aksi cepat.`}
        tabIndex={isFlipped ? -1 : 0}
        className={cn(
          "col-start-1 row-start-1 flex w-full min-w-0 flex-col justify-between gap-4 rounded-2xl border p-4 sm:p-5 text-left transition-colors",
          "bg-[#0F172A] text-white border-slate-700 shadow-lg",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E2BD45]",
          isFlipped ? "pointer-events-none" : "cursor-pointer"
        )}
        style={{
          backfaceVisibility: "hidden",
          WebkitBackfaceVisibility: "hidden",
          transform: shouldReduceMotion ? undefined : "rotateY(0deg)",
        }}
      >
        {/* Top metallic hairline & header row */}
        <div className="flex w-full flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 min-w-0">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#C9A227]/60 bg-slate-900 text-[#E2BD45]">
                <Building2 className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <div className="text-[10px] font-bold tracking-[0.14em] text-[#E2BD45] uppercase">
                  VELORA ACCESS PASS
                </div>
                <div className="truncate text-xs font-medium text-slate-300">
                  {unit}
                </div>
              </div>
            </div>

            {/* Card Status Pill (Icon + Label, never color alone) */}
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold tracking-wide shrink-0",
                statusMeta.pillClass
              )}
            >
              <StatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>{statusMeta.label}</span>
            </span>
          </div>

          {/* Resident Name + Card ID + Tier */}
          <div className="flex flex-wrap items-end justify-between gap-2 border-y border-slate-800 py-3">
            <div className="min-w-0">
              <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Pemegang Kartu
              </div>
              <div className="truncate text-base sm:text-lg font-bold tracking-tight text-white">
                {residentName}
              </div>
            </div>

            <div className="flex flex-col items-end gap-1 shrink-0">
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold",
                  tierMeta.badgeClass
                )}
              >
                <TierIcon className="h-3 w-3 shrink-0" aria-hidden />
                <span>{tierMeta.label}</span>
              </span>
              <span className="font-mono text-xs font-bold tracking-wider text-slate-200 tabular-nums">
                ID: {cardId}
                {slotId ? ` • SLOT ${slotId}` : ""}
              </span>
            </div>
          </div>

          {/* Registered Vehicle Plates */}
          <div className="flex flex-col gap-1.5">
            <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Kendaraan Terdaftar
            </div>
            <div className="flex flex-wrap gap-2">
              {vehicleList.map((v, idx) => {
                const isMoto = String(v.type).toLowerCase() === "moto";
                const VehicleIcon = isMoto ? Bike : Car;
                return (
                  <span
                    key={`${v.plate}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs font-bold tracking-wider text-white tabular-nums"
                  >
                    <VehicleIcon className="h-3.5 w-3.5 text-[#E2BD45] shrink-0" aria-hidden />
                    <span>{v.plate}</span>
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom Flip Hint Bar */}
        <div className="flex w-full items-center justify-between gap-2 border-t border-slate-800 pt-2.5 text-xs font-semibold text-slate-200">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <QrCode className="h-3.5 w-3.5 text-[#E2BD45]" aria-hidden />
            <span>QR &amp; Kontrol Kartu</span>
          </span>
          <span className="inline-flex min-h-[28px] items-center gap-1.5 rounded-full bg-slate-800 px-3 py-1 text-[11px] font-bold text-white border border-slate-600">
            <RotateCw className="h-3 w-3" aria-hidden />
            <span>Balik Kartu</span>
          </span>
        </div>
      </button>
    );

    const backFace = (
      <div
        aria-hidden={!isFlipped}
        className={cn(
          "col-start-1 row-start-1 flex w-full min-w-0 flex-col justify-between gap-3 rounded-2xl border p-4 sm:p-5",
          "bg-white text-slate-900 border-slate-300 shadow-lg",
          !isFlipped ? "pointer-events-none" : ""
        )}
        style={{
          backfaceVisibility: "hidden",
          WebkitBackfaceVisibility: "hidden",
          transform: shouldReduceMotion ? undefined : "rotateY(180deg)",
        }}
      >
        {/* Back Header + Flip-back Button */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
          <div className="min-w-0">
            <div className="font-mono text-xs font-bold tracking-wider text-slate-900 tabular-nums">
              {cardId} • {residentName}
            </div>
            <div className="text-[11px] font-medium text-slate-600 truncate">
              {tierMeta.label} • {unit}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setFlipped(false)}
            tabIndex={isFlipped ? 0 : -1}
            aria-expanded={isFlipped}
            aria-label="Lihat sisi depan kartu akses"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-900 hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A] shrink-0"
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden />
            <span>Depan</span>
          </button>
        </div>

        {/* QR Code Slot & Validity */}
        <div className="flex flex-col sm:flex-row items-center gap-3.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="shrink-0 rounded-xl border border-slate-200 bg-white p-2 shadow-xs">
            {qrSlot ? (
              qrSlot
            ) : (
              <div
                aria-label={`QR Code ${cardId}`}
                className="flex h-[84px] w-[84px] flex-col items-center justify-center gap-1 rounded-lg bg-slate-100 text-slate-800"
              >
                <QrCode className="h-10 w-10" aria-hidden />
                <span className="font-mono text-[10px] font-bold tabular-nums">{cardId}</span>
              </div>
            )}
          </div>

          <div className="flex flex-1 flex-col gap-1.5 text-center sm:text-left min-w-0 w-full">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold",
                  statusMeta.pillClass
                )}
              >
                <StatusIcon className="h-3 w-3 shrink-0" aria-hidden />
                <span>{statusMeta.label}</span>
              </span>
            </div>

            <div className="flex items-center justify-center sm:justify-start gap-1.5 text-xs font-semibold text-slate-700">
              <CalendarClock className="h-3.5 w-3.5 text-slate-500 shrink-0" aria-hidden />
              <span>Masa Berlaku Langganan</span>
            </div>

            <div className="text-sm font-bold text-slate-900 tabular-nums">
              {validity.dateLabel}
            </div>

            {validity.countdownLabel ? (
              <div className="text-xs font-semibold text-slate-600 tabular-nums">
                {validity.countdownLabel}
              </div>
            ) : null}
          </div>
        </div>

        {/* Quick Actions (44px+ touch targets, WCAG AA contrast) */}
        <div className="flex flex-col sm:flex-row items-stretch gap-2">
          {onToggleBlock ? (
            <button
              type="button"
              onClick={onToggleBlock}
              tabIndex={isFlipped ? 0 : -1}
              className={cn(
                "inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]",
                isBlocked
                  ? "bg-[#047857] text-white hover:bg-[#065F46]"
                  : "bg-[#DC2626] text-white hover:bg-[#B91C1C]"
              )}
            >
              {isBlocked ? (
                <>
                  <Unlock className="h-4 w-4 shrink-0" aria-hidden />
                  <span>Aktifkan Kartu</span>
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4 shrink-0" aria-hidden />
                  <span>Blokir Kartu</span>
                </>
              )}
            </button>
          ) : null}

          {onSimulateTapIn ? (
            <button
              type="button"
              onClick={onSimulateTapIn}
              tabIndex={isFlipped ? 0 : -1}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#C9A227] bg-[#E2BD45] px-3.5 py-2 text-xs font-bold text-[#0F172A] hover:bg-[#D4AC2B] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]"
            >
              <ScanLine className="h-4 w-4 shrink-0" aria-hidden />
              <span>Simulasi Tap Gate A</span>
            </button>
          ) : null}
        </div>
      </div>
    );

    return (
      <div
        ref={ref}
        className={cn("w-full min-w-0", className)}
        style={{ perspective: shouldReduceMotion ? undefined : "1200px" }}
      >
        {shouldReduceMotion ? (
          <div className="grid w-full">
            {isFlipped ? backFace : frontFace}
          </div>
        ) : (
          <motion.div
            animate={{ rotateY: isFlipped ? 180 : 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformStyle: "preserve-3d" }}
            className="grid w-full"
          >
            {frontFace}
            {backFace}
          </motion.div>
        )}
      </div>
    );
  }
);

AccessPassCard.displayName = "AccessPassCard";
