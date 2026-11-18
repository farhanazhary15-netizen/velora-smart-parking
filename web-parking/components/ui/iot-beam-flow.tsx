"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Cpu,
  CreditCard,
  Gauge,
  Lock,
  Network,
  Radio,
  ScanLine,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface IotSpecItem {
  label: string;
  value: string;
  kind?: "hardware" | "protocol" | "timing" | "security";
}

export interface IotArchitectureStage {
  id: string;
  step: string;
  title: string;
  shortSubtitle: string;
  summary: string;
  badgeText: string;
  iconKey: "scan" | "lock" | "radio" | "card";
  specs: IotSpecItem[];
}

export interface IotArchitectureBeamProps {
  /** Optional custom stage definitions (defaults to the 4 Velora Park IoT pipeline stages) */
  stages?: IotArchitectureStage[];
  /** Controlled active stage ID */
  activeStageId?: string;
  /** Initial active stage ID (uncontrolled) */
  defaultStageId?: string;
  /** Callback when user selects a node */
  onSelectStage?: (stage: IotArchitectureStage) => void;
  className?: string;
}

export const DEFAULT_IOT_STAGES: IotArchitectureStage[] = [
  {
    id: "tap-anpr",
    step: "01",
    title: "01 Tap Pass & ANPR",
    shortSubtitle: "Gate A RFID + Optical OCR",
    summary:
      "Penghuni melakukan tap kartu (VP-01A) atau tamu memindai QR 24 Jam, sementara kamera ANPR memverifikasi plat nomor dengan validasi Anti-Passback.",
    badgeText: "ENTRY VERIFY",
    iconKey: "scan",
    specs: [
      { label: "Microcontroller", value: "ESP32-S3 + Wiegand 26-bit", kind: "hardware" },
      { label: "Transport", value: "MQTT TLS / WebSocket", kind: "protocol" },
      { label: "OCR Pipeline", value: "< 350 ms @ 99.4%", kind: "timing" },
      { label: "Interlock", value: "Anti-Passback + Maint Lock", kind: "security" },
    ],
  },
  {
    id: "smart-bollard",
    step: "02",
    title: "02 Smart Bollard Interlock",
    shortSubtitle: "Aktuator Slot Dedicated",
    summary:
      "Bollard mekanis pada slot dedicated atau EV charging menurunkan palang pengaman otomatis setelah identitas penghuni atau reservasi terkonfirmasi.",
    badgeText: "ACTUATOR",
    iconKey: "lock",
    specs: [
      { label: "Controller & Relay", value: "ESP32 + Relay Optocoupler 24V", kind: "hardware" },
      { label: "Command Broker", value: "MQTT QoS 1 (Retained)", kind: "protocol" },
      { label: "Actuation Time", value: "1.2 detik buka/tutup", kind: "timing" },
      { label: "Fail-Safe", value: "Wrong-Slot Intrusion Alarm", kind: "security" },
    ],
  },
  {
    id: "ultrasonic-sensor",
    step: "03",
    title: "03 Sensor JSN-SR04T (cm)",
    shortSubtitle: "Ultrasonik Bumper + Debounce",
    summary:
      "Sensor ultrasonik waterproof pada dinding belakang mengukur jarak bumper 2–400 cm secara presisi dengan filter debounce 1,5 detik agar bebas false-trigger.",
    badgeText: "TELEMETRY",
    iconKey: "radio",
    specs: [
      { label: "Transducer", value: "ESP32 + JSN-SR04T (2–400 cm)", kind: "hardware" },
      { label: "Stream", value: "WebSocket Live Telemetry", kind: "protocol" },
      { label: "Debounce Filter", value: "1.5 s (3 sampel @ 500 ms)", kind: "timing" },
      { label: "Safety Zones", value: "<25 cm Bahaya • 40–140 cm Ideal", kind: "security" },
    ],
  },
  {
    id: "cloud-qris",
    step: "04",
    title: "04 Cloud & QRIS Checkout",
    shortSubtitle: "Billing Progresif & Gate B",
    summary:
      "Mesin billing menghitung tarif progresif, kWh & idle fee EV, menerbitkan e-receipt QR vektor, lalu membuka palang Gate B setelah status PAID tercatat.",
    badgeText: "SETTLEMENT",
    iconKey: "card",
    specs: [
      { label: "Edge Gateway", value: "Raspberry Pi / Cloud Sync Node", kind: "hardware" },
      { label: "API & Sync", value: "WebSocket + Signed Checksum", kind: "protocol" },
      { label: "Grace Period", value: "10 menit gratis • 1x Extend", kind: "timing" },
      { label: "Payment & Audit", value: "QRIS / E-Money + CSV Log", kind: "security" },
    ],
  },
];

const STAGE_ICONS: Record<
  IotArchitectureStage["iconKey"],
  React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>
> = {
  scan: ScanLine,
  lock: Lock,
  radio: Radio,
  card: CreditCard,
};

const SPEC_ICONS: Record<
  NonNullable<IotSpecItem["kind"]>,
  React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>
> = {
  hardware: Cpu,
  protocol: Network,
  timing: Gauge,
  security: ShieldCheck,
};

function BeamConnector({
  index,
  highlighted,
  reducedMotion,
}: {
  index: number;
  highlighted: boolean;
  reducedMotion: boolean;
}) {
  const pulseColor = highlighted ? "#047857" : "#8A6D0B";
  const trackColor = highlighted ? "#6EE7B7" : "#CBD5E1";

  return (
    <>
      {/* Desktop horizontal beam */}
      <div
        aria-hidden="true"
        className="hidden md:flex items-center justify-center px-1"
      >
        <svg viewBox="0 0 48 16" className="h-4 w-10 lg:w-12 overflow-visible">
          <line
            x1="2"
            y1="8"
            x2="44"
            y2="8"
            stroke={trackColor}
            strokeWidth="2"
            strokeDasharray="4 4"
            strokeLinecap="round"
          />
          <path
            d="M40 4 L46 8 L40 12"
            fill="none"
            stroke={highlighted ? "#047857" : "#64748B"}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {!reducedMotion ? (
            <motion.g
              initial={{ x: 0, opacity: 0 }}
              animate={{ x: 30, opacity: [0, 1, 1, 0] }}
              transition={{
                duration: 1.5,
                repeat: Infinity,
                ease: "linear",
                delay: index * 0.35,
              }}
            >
              <rect x="2" y="6" width="12" height="4" rx="2" fill={pulseColor} />
            </motion.g>
          ) : (
            <circle cx="22" cy="8" r="2.5" fill={pulseColor} />
          )}
        </svg>
      </div>

      {/* Mobile vertical beam */}
      <div
        aria-hidden="true"
        className="flex md:hidden items-center justify-center py-0.5"
      >
        <svg viewBox="0 0 16 28" className="h-7 w-4 overflow-visible">
          <line
            x1="8"
            y1="2"
            x2="8"
            y2="24"
            stroke={trackColor}
            strokeWidth="2"
            strokeDasharray="3 3"
            strokeLinecap="round"
          />
          <path
            d="M4 20 L8 26 L12 20"
            fill="none"
            stroke={highlighted ? "#047857" : "#64748B"}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {!reducedMotion ? (
            <motion.g
              initial={{ y: 0, opacity: 0 }}
              animate={{ y: 14, opacity: [0, 1, 1, 0] }}
              transition={{
                duration: 1.4,
                repeat: Infinity,
                ease: "linear",
                delay: index * 0.3,
              }}
            >
              <rect x="6" y="2" width="4" height="8" rx="2" fill={pulseColor} />
            </motion.g>
          ) : (
            <circle cx="8" cy="13" r="2.5" fill={pulseColor} />
          )}
        </svg>
      </div>
    </>
  );
}

/**
 * Interactive 4-stage IoT Architecture flow (`IotArchitectureBeam`).
 * Animated beam pulses use strictly `transform` and `opacity` and disable under `prefers-reduced-motion`.
 */
export const IotArchitectureBeam = React.forwardRef<
  HTMLDivElement,
  IotArchitectureBeamProps
>(
  (
    {
      stages = DEFAULT_IOT_STAGES,
      activeStageId,
      defaultStageId,
      onSelectStage,
      className,
    },
    ref
  ) => {
    const shouldReduceMotion = Boolean(useReducedMotion());
    const initialId = defaultStageId || stages[0]?.id || "";
    const [internalId, setInternalId] = React.useState(initialId);

    const isControlled = typeof activeStageId === "string";
    const currentId = isControlled ? activeStageId : internalId;
    const activeIndex = Math.max(
      0,
      stages.findIndex((s) => s.id === currentId)
    );
    const activeStage = stages[activeIndex] || stages[0];

    const handleSelect = (stage: IotArchitectureStage) => {
      if (!isControlled) setInternalId(stage.id);
      onSelectStage?.(stage);
    };

    return (
      <div
        ref={ref}
        className={cn(
          "flex w-full min-w-0 flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 text-slate-900 shadow-sm",
          className
        )}
      >
        {/* Interactive 4-node flow pipeline */}
        <div
          role="group"
          aria-label="Tahapan Arsitektur IoT Velora Park"
          className="flex flex-col md:grid md:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] md:items-stretch gap-1 md:gap-0"
        >
          {stages.map((stage, idx) => {
            const Icon = STAGE_ICONS[stage.iconKey] || ScanLine;
            const isSelected = stage.id === activeStage?.id;

            return (
              <React.Fragment key={stage.id}>
                <button
                  type="button"
                  onClick={() => handleSelect(stage)}
                  aria-pressed={isSelected}
                  className={cn(
                    "group flex min-h-[44px] w-full min-w-0 flex-col justify-between gap-2.5 rounded-2xl border p-3.5 text-left transition-colors",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]",
                    isSelected
                      ? "border-[#0F172A] bg-[#0F172A] text-white shadow-md"
                      : "border-slate-200 bg-slate-50 text-slate-900 hover:border-slate-400 hover:bg-white"
                  )}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span
                      className={cn(
                        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border",
                        isSelected
                          ? "border-[#C9A227] bg-[#E2BD45] text-[#0F172A]"
                          : "border-slate-200 bg-white text-[#0F172A]"
                      )}
                    >
                      <Icon className="h-4 w-4" aria-hidden />
                    </span>

                    <span
                      className={cn(
                        "inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider uppercase",
                        isSelected
                          ? "border-[#34D399]/60 bg-[#022C22] text-[#A7F3D0]"
                          : "border-slate-300 bg-white text-slate-700"
                      )}
                    >
                      {isSelected ? `AKTIF • ${stage.step}` : stage.badgeText}
                    </span>
                  </div>

                  <div className="flex flex-col gap-0.5 min-w-0">
                    <div
                      className={cn(
                        "text-sm font-bold leading-snug tracking-tight tabular-nums",
                        isSelected ? "text-white" : "text-slate-900"
                      )}
                    >
                      {stage.title}
                    </div>
                    <div
                      className={cn(
                        "text-xs leading-snug",
                        isSelected ? "text-slate-300" : "text-slate-600"
                      )}
                    >
                      {stage.shortSubtitle}
                    </div>
                  </div>
                </button>

                {idx < stages.length - 1 ? (
                  <BeamConnector
                    index={idx}
                    highlighted={idx < activeIndex}
                    reducedMotion={shouldReduceMotion}
                  />
                ) : null}
              </React.Fragment>
            );
          })}
        </div>

        {/* Technical Spec Inspector Panel */}
        {activeStage ? (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeStage.id}
              aria-live="polite"
              initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { duration: 0.16, ease: "easeOut" }
              }
              className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="text-[11px] font-bold tracking-[0.12em] text-[#78350F] uppercase">
                    SPESIFIKASI TEKNIS • STAGE {activeStage.step}
                  </div>
                  <div className="text-base font-bold text-slate-900 tabular-nums">
                    {activeStage.title}
                  </div>
                </div>

                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-700/20 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-900">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>{activeStage.badgeText}</span>
                </span>
              </div>

              <div className="text-xs sm:text-sm leading-relaxed text-slate-700">
                {activeStage.summary}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {activeStage.specs.map((spec) => {
                  const SpecIcon = SPEC_ICONS[spec.kind || "hardware"] || Cpu;
                  return (
                    <div
                      key={spec.label}
                      className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-3"
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                        <SpecIcon className="h-3.5 w-3.5 text-[#78350F] shrink-0" aria-hidden />
                        <span>{spec.label}</span>
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-slate-900 tabular-nums">
                        {spec.value}
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </AnimatePresence>
        ) : null}
      </div>
    );
  }
);

IotArchitectureBeam.displayName = "IotArchitectureBeam";
