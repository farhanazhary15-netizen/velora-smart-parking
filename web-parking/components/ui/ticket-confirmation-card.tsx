"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  BadgeCheck,
  Car,
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  Receipt,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type TicketMode = "receipt" | "guest_pass";
export type TicketStatus = "PAID" | "ACTIVE" | "EXPIRED" | "USED";

export interface AnimatedTicketProps {
  /** Dual-mode: Struk E-Receipt Lunas ("receipt") or Guest Pass 24 Jam ("guest_pass") */
  mode?: TicketMode;
  ticketId: string;
  plate: string;
  slotId?: string;
  status?: TicketStatus | string;
  barcodeValue?: string;
  qrSlot?: React.ReactNode;
  /** Receipt mode fields */
  amount?: number;
  date?: Date | string | number;
  durationText?: string;
  paymentMethod?: string;
  /** Guest Pass mode fields */
  guestName?: string;
  hostName?: string;
  validUntil?: Date | string | number;
  /** Optional facility branding overrides */
  facilityName?: string;
  facilitySub?: string;
  className?: string;
}

const formatRupiah = (amount: number): string =>
  `Rp ${Math.round(amount || 0).toLocaleString("id-ID")}`;

const formatDateId = (value?: Date | string | number): string => {
  if (value === undefined || value === null || value === "") return "-";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

function getStatusMeta(status: string | undefined, mode: TicketMode) {
  const normalized = (status || (mode === "receipt" ? "PAID" : "ACTIVE")).toUpperCase();
  switch (normalized) {
    case "PAID":
      return {
        label: "LUNAS",
        badgeClass: "bg-emerald-50 text-emerald-900 border-emerald-300",
        Icon: CheckCircle2,
      };
    case "ACTIVE":
      return {
        label: "AKTIF 24 JAM",
        badgeClass: "bg-emerald-50 text-emerald-900 border-emerald-300",
        Icon: ShieldCheck,
      };
    case "EXPIRED":
      return {
        label: "KEDALUWARSA",
        badgeClass: "bg-red-50 text-red-900 border-red-300",
        Icon: AlertTriangle,
      };
    case "USED":
      return {
        label: "SUDAH DIGUNAKAN",
        badgeClass: "bg-slate-100 text-slate-800 border-slate-300",
        Icon: BadgeCheck,
      };
    default:
      return {
        label: normalized,
        badgeClass: "bg-slate-100 text-slate-800 border-slate-300",
        Icon: BadgeCheck,
      };
  }
}

function buildBarcodePattern(seedText: string): number[] {
  const source = seedText || "VELORA-PARK";
  const bars: number[] = [];
  for (let i = 0; i < 32; i++) {
    const code = source.charCodeAt(i % source.length);
    const width = ((code + i * 7) % 3) + 1;
    bars.push(width);
  }
  return bars;
}

/**
 * Dual-mode parking ticket & digital e-receipt stub for Velora Park.
 * Supports `mode="receipt"` and `mode="guest_pass"` with Lucide icon status badges,
 * Rupiah `tabular-nums` formatting, and `prefers-reduced-motion` support.
 */
export const AnimatedTicket = React.forwardRef<HTMLDivElement, AnimatedTicketProps>(
  (
    {
      mode = "receipt",
      ticketId,
      plate,
      slotId = "B1",
      status,
      barcodeValue,
      qrSlot,
      amount,
      date,
      durationText,
      paymentMethod,
      guestName,
      hostName,
      validUntil,
      facilityName = "VELORA PARK ENTERPRISE",
      facilitySub,
      className,
    },
    ref
  ) => {
    const shouldReduceMotion = useReducedMotion();
    const isGuestPass = mode === "guest_pass";
    const statusMeta = getStatusMeta(status, mode);
    const StatusIcon = statusMeta.Icon;

    const resolvedSub =
      facilitySub ||
      (isGuestPass
        ? "Velora Residence • Digital Guest Pass 24 Jam"
        : "Velora Residence • Automated Parking E-Receipt");

    const codeText = barcodeValue || ticketId;
    const barcodeWidths = React.useMemo(
      () => buildBarcodePattern(codeText),
      [codeText]
    );

    return (
      <motion.div
        ref={ref}
        initial={shouldReduceMotion ? false : { opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={
          shouldReduceMotion
            ? { duration: 0 }
            : { duration: 0.35, ease: [0.22, 1, 0.36, 1] }
        }
        className={cn(
          "relative w-full max-w-md mx-auto overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-lg",
          className
        )}
      >
        {/* Top architectural accent stripe */}
        <div
          aria-hidden="true"
          className={cn(
            "h-1.5 w-full",
            isGuestPass ? "bg-[#92400E]" : "bg-[#0F172A]"
          )}
        />

        {/* Header section */}
        <div className="px-4 pt-4 pb-3 sm:px-5 sm:pt-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {isGuestPass ? (
                  <ShieldCheck className="h-3.5 w-3.5 text-[#92400E]" aria-hidden />
                ) : (
                  <Receipt className="h-3.5 w-3.5 text-[#0F172A]" aria-hidden />
                )}
                <span>{isGuestPass ? "VISITOR GUEST PASS" : "OFFICIAL E-RECEIPT"}</span>
              </div>
              <h3 className="mt-1 text-sm sm:text-base font-bold tracking-tight text-slate-900 truncate">
                {facilityName}
              </h3>
              <p className="text-xs text-slate-600">{resolvedSub}</p>
            </div>

            <div
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold tracking-wide shrink-0",
                statusMeta.badgeClass
              )}
            >
              <StatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>{statusMeta.label}</span>
            </div>
          </div>

          {/* Primary highlight: Rupiah Total (Receipt) or Plate & Slot (Guest Pass) */}
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
            {isGuestPass ? (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Kendaraan Tamu
                  </div>
                  <div className="mt-0.5 font-mono text-lg sm:text-xl font-bold tracking-wider text-slate-900 tabular-nums">
                    {plate}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Slot Tujuan
                  </div>
                  <div className="mt-0.5 inline-flex items-center gap-1 rounded-lg bg-[#0F172A] px-2.5 py-1 text-sm font-bold text-white tabular-nums">
                    <MapPin className="h-3.5 w-3.5 text-amber-400" aria-hidden />
                    <span>{slotId}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Total Pembayaran
                </span>
                <span className="text-xl sm:text-2xl font-extrabold text-emerald-800 tabular-nums">
                  {formatRupiah(amount ?? 0)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Metadata grid */}
        <div className="px-4 pb-4 sm:px-5 space-y-2.5 text-xs sm:text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">
              {isGuestPass ? "Kode Pass" : "No. E-Receipt"}
            </span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums text-right">
              {ticketId}
            </span>
          </div>

          {!isGuestPass ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-slate-500">
                  <Car className="h-3.5 w-3.5" aria-hidden />
                  <span>Plat Nomor</span>
                </span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  {plate}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-slate-500">
                  <MapPin className="h-3.5 w-3.5" aria-hidden />
                  <span>Slot &amp; Layanan</span>
                </span>
                <span className="font-semibold text-slate-900 text-right tabular-nums">
                  {slotId}
                  {durationText ? ` • ${durationText}` : ""}
                </span>
              </div>

              {paymentMethod ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-slate-500">
                    <CreditCard className="h-3.5 w-3.5" aria-hidden />
                    <span>Metode Bayar</span>
                  </span>
                  <span className="font-semibold text-slate-900">{paymentMethod}</span>
                </div>
              ) : null}

              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-slate-500">
                  <Clock className="h-3.5 w-3.5" aria-hidden />
                  <span>Waktu Transaksi</span>
                </span>
                <span className="font-medium text-slate-800 tabular-nums text-right">
                  {formatDateId(date)}
                </span>
              </div>
            </>
          ) : (
            <>
              {guestName ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-slate-500">
                    <UserCheck className="h-3.5 w-3.5" aria-hidden />
                    <span>Nama Tamu</span>
                  </span>
                  <span className="font-semibold text-slate-900 text-right">
                    {guestName}
                  </span>
                </div>
              ) : null}

              {hostName ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Penghuni Pengundang</span>
                  <span className="font-semibold text-slate-900 text-right">
                    {hostName}
                  </span>
                </div>
              ) : null}

              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-slate-500">
                  <Clock className="h-3.5 w-3.5" aria-hidden />
                  <span>Berlaku Hingga</span>
                </span>
                <span className="font-semibold text-slate-900 tabular-nums text-right">
                  {formatDateId(validUntil)}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Perforated ticket stub divider with side notches */}
        <div className="relative flex items-center">
          <span
            aria-hidden="true"
            className="-ml-2.5 h-5 w-5 rounded-full border border-slate-200 bg-slate-100"
          />
          <div className="flex-1 border-t-2 border-dashed border-slate-300 mx-1" />
          <span
            aria-hidden="true"
            className="-mr-2.5 h-5 w-5 rounded-full border border-slate-200 bg-slate-100"
          />
        </div>

        {/* Lower stub: embedded QR slot + optical barcode verification */}
        <div className="bg-slate-50/70 px-4 py-3.5 sm:px-5">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            {qrSlot ? (
              <div className="shrink-0 rounded-xl border border-slate-200 bg-white p-2 shadow-xs">
                {qrSlot}
              </div>
            ) : null}

            <div className="flex flex-1 flex-col items-center sm:items-end justify-center min-w-0 w-full">
              <div
                aria-hidden="true"
                className="flex h-9 w-full max-w-[200px] items-stretch justify-center gap-[2px] rounded bg-white px-2 py-1.5 border border-slate-200"
              >
                {barcodeWidths.map((w, idx) => (
                  <span
                    key={idx}
                    className="bg-slate-900"
                    style={{
                      width: `${w}px`,
                      opacity: idx % 5 === 0 ? 0.85 : 1,
                    }}
                  />
                ))}
              </div>
              <span className="mt-1.5 max-w-full truncate font-mono text-[11px] font-medium tracking-wider text-slate-600 tabular-nums">
                {codeText}
              </span>
            </div>
          </div>
        </div>
      </motion.div>
    );
  }
);

AnimatedTicket.displayName = "AnimatedTicket";
