"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Bike,
  Car,
  Check,
  CheckCircle2,
  CreditCard,
  Crown,
  Lock,
  MessageCircle,
  Printer,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { VeloraMark } from "../velora/ui";
import { QrMatrixSvg } from "../velora/SmartServices";
import { AnimatedTicket } from "./ticket-confirmation-card";
import {
  computePlanPeriodPrice,
  PLANS,
  SUBSCRIPTION_PERIODS,
} from "../../lib/velora/constants";
import { rupiah } from "../../lib/velora/selectors";

export type PlanKey = "basic" | "premium" | "ev";
export type PeriodKey = "daily" | "weekly" | "monthly" | "annual";
export type PaymentMethodKey = "QRIS" | "E-Money" | "Tunai";

export interface SubscriptionResidentProfile {
  id?: string;
  name?: string;
  unit?: string;
  card?: string;
  plan?: string;
  subscriptionUntil?: number | null;
  vehicles?: Array<{ plate: string; type?: string; model?: string }>;
}

export interface PurchasePayload {
  residentId?: string | null;
  subscriberName: string;
  unitOrOrg: string;
  plate: string;
  vehicleType: "car" | "moto";
  model: string;
  planKey: PlanKey;
  periodKey: PeriodKey;
  paymentMethod: PaymentMethodKey;
}

export interface PurchaseResult {
  ok: boolean;
  message?: string;
  validUntil?: number;
  resident?: {
    id?: string;
    name?: string;
    card?: string;
    assignedSlot?: string | null;
  };
  receipt?: {
    id?: string;
    invoiceNo?: string;
    plate?: string;
    slotId?: string;
    durationText?: string;
    amount?: number;
    method?: string;
    at?: number;
  };
}

export interface SubscriptionPlanCardProps {
  planKey: PlanKey;
  selectedPeriod: PeriodKey;
  onSelectPeriod: (period: PeriodKey) => void;
  onSubscribe: (planKey: PlanKey, periodKey: PeriodKey) => void;
  isCurrentPlan?: boolean;
  currentCardLabel?: string;
  compact?: boolean;
  className?: string;
}

export interface SubscriptionCheckoutModalProps {
  open: boolean;
  onClose: () => void;
  initialPlanKey?: PlanKey;
  initialPeriodKey?: PeriodKey;
  initialStep?: 1 | 2;
  activeResident?: SubscriptionResidentProfile | null;
  now?: number;
  onCompletePurchase: (payload: PurchasePayload) => PurchaseResult | void;
  onGoToPortal?: () => void;
  className?: string;
}

const PLATE_VALID_RE = /^[A-Z]{1,2}\d{1,4}[A-Z]{0,3}$/;

function isPlateValid(raw: string) {
  const clean = String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  return PLATE_VALID_RE.test(clean);
}

const PLAN_CONFIG: Record<
  PlanKey,
  {
    shortLabel: string;
    badge: string;
    bannerImage: string;
    Icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
    features: Array<{
      text: string;
      included: boolean;
      Icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
    }>;
  }
> = {
  basic: {
    shortLabel: "BASIC",
    badge: "Hemat",
    bannerImage: "/assets/bg-white-exterior.jpg",
    Icon: ShieldCheck,
    features: [
      { text: "1 akses slot mobil pool (Zone B) nir-kertas", included: true, Icon: Smartphone },
      { text: "1 akses motor smart pod (Zone C)", included: true, Icon: Lock },
      { text: "Radar jarak cm & E-Receipt otomatis", included: true, Icon: ShieldCheck },
      { text: "Slot dedicated & Smart Slot Bollard Lock", included: false, Icon: Lock },
    ],
  },
  premium: {
    shortLabel: "PREMIUM",
    badge: "Paling Populer",
    bannerImage: "/assets/bg-white-interior.jpg",
    Icon: Crown,
    features: [
      { text: "1 slot mobil dedicated (Zone A) milik Anda", included: true, Icon: ShieldCheck },
      { text: "Kontrol Smart Slot Bollard Lock + Anti-Intrusi", included: true, Icon: Lock },
      { text: "1 akses motor smart pod (Zone C) & radar cm", included: true, Icon: Smartphone },
      { text: "Prioritas antrean pengisian EV Fast Charger", included: false, Icon: Zap },
    ],
  },
  ev: {
    shortLabel: "EV+",
    badge: "EV Ready",
    bannerImage: "/assets/map-3d.jpg",
    Icon: Zap,
    features: [
      { text: "1 slot mobil dedicated + proteksi Smart Bollard", included: true, Icon: Lock },
      { text: "Prioritas antrean stasiun EV Fast Charger (B01–B04)", included: true, Icon: Zap },
      { text: "Pantau kWh & timer idle real-time via portal", included: true, Icon: Smartphone },
      { text: "1 akses motor smart pod (Zone C)", included: true, Icon: ShieldCheck },
    ],
  },
};

/* -------------------------------------------------------------------------- */
/*  1. Inline Dark SubscriptionScreen Card (Landing #pricing & Portal Cards)  */
/* -------------------------------------------------------------------------- */

export const SubscriptionPlanCard: React.FC<SubscriptionPlanCardProps> = ({
  planKey,
  selectedPeriod,
  onSelectPeriod,
  onSubscribe,
  isCurrentPlan = false,
  currentCardLabel,
  compact = false,
  className,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const planObj = PLANS[planKey];
  const cfg = PLAN_CONFIG[planKey];
  const TierIcon = cfg.Icon;
  const isHighlighted = planKey === "premium" || isCurrentPlan;

  return (
    <article
      className={cn(
        "relative flex h-full w-full flex-col justify-end overflow-hidden rounded-[26px] border bg-[#0B0D12] text-[#F8FAFC] shadow-xl transition-transform duration-200",
        !shouldReduceMotion && "hover:-translate-y-1",
        isHighlighted ? "border-[#E2BD45]" : "border-[#242938]",
        className
      )}
    >
      {/* Architectural Photo Banner (Zero <img> warning via CSS backgroundImage) */}
      <div className={cn("relative w-full shrink-0", compact ? "h-24" : "h-32")}>
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${cfg.bannerImage})` }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(11, 13, 18, 0.35) 0%, rgba(11, 13, 18, 0.94) 100%)",
          }}
        />
        <div className="relative z-10 flex items-center justify-between gap-2 px-3 sm:px-4 pt-3.5">
          <span className="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full border border-white/15 bg-[#0B0D12]/90 px-2 py-0.5 text-[10px] sm:px-2.5 sm:py-1 sm:text-[10.5px] font-semibold text-[#E2E8F0]">
            <TierIcon className="h-3.5 w-3.5 shrink-0 text-[#E2BD45]" aria-hidden />
            <span>{currentCardLabel ? `Kartu ${currentCardLabel}` : "Velora Access Pass"}</span>
          </span>
          <span
            className={cn(
              "shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] sm:px-2.5 sm:py-1 sm:text-[10.5px] font-bold uppercase tracking-wide",
              isHighlighted
                ? "bg-[#E2BD45] text-[#0F172A]"
                : "border border-[#2E3548] bg-[#13161F] text-[#E2E8F0]"
            )}
          >
            {isCurrentPlan ? "Aktif" : cfg.badge}
          </span>
        </div>
      </div>

      {/* Rounded-t-3xl Obsidian Sheet matching SubscriptionScreen anatomy */}
      <div className="relative z-10 -mt-5 flex flex-1 flex-col items-center rounded-t-3xl border-t border-[#262C3D] bg-[#12151E] px-5 pt-9 pb-5">
        {/* Centered Overlapping Emblem */}
        <div
          aria-hidden="true"
          className="absolute -top-7 left-1/2 flex h-14 w-14 -translate-x-1/2 items-center justify-center rounded-2xl border-2 border-[#E2BD45]/75 bg-[#0B0D12] shadow-lg"
        >
          <VeloraMark size={30} />
        </div>

        {/* Title matching `{appName} <span className="text-primary">{planType}</span>` */}
        <div className="mt-2 text-center">
          <h3 className="text-xl font-bold tracking-tight text-[#F8FAFC]">
            Velora Park{" "}
            <span className="font-semibold text-[#E2BD45]">{cfg.shortLabel}</span>
          </h3>
          <p className="mt-1 text-xs text-[#9BA8BE]">{planObj.desc}</p>
        </div>

        {/* Features List */}
        <ul className="mt-4 w-full space-y-2.5 self-start text-xs">
          {cfg.features.map((feat, idx) => {
            const FeatIcon = feat.Icon;
            return (
              <li
                key={idx}
                className={cn(
                  "flex items-center gap-2.5",
                  feat.included ? "text-[#E2E8F0]" : "text-[#64748B] line-through"
                )}
              >
                <FeatIcon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    feat.included ? "text-[#E2BD45]" : "text-[#475569]"
                  )}
                  aria-hidden
                />
                <span>{feat.text}</span>
              </li>
            );
          })}
        </ul>

        {/* 4-Tier Period Radio Options matching SubscriptionScreen RadioGroup */}
        <div
          role="radiogroup"
          aria-label={`Pilih durasi langganan ${planObj.name}`}
          className="mt-5 w-full space-y-2"
        >
          {(["daily", "weekly", "monthly", "annual"] as PeriodKey[]).map((periodKey) => {
            const period = SUBSCRIPTION_PERIODS[periodKey];
            const price = computePlanPeriodPrice(planKey, periodKey);
            const checked = selectedPeriod === periodKey;
            return (
              <button
                key={periodKey}
                type="button"
                role="radio"
                aria-checked={checked}
                onClick={() => onSelectPeriod(periodKey)}
                className={cn(
                  "flex min-h-[46px] w-full items-center justify-between gap-2 rounded-xl border-2 px-3.5 py-2 text-left transition-all duration-150",
                  !shouldReduceMotion && "active:translate-y-0.5 active:scale-[0.98]",
                  checked
                    ? cn(
                        "border-[#E2BD45] bg-[#242015] shadow-[0_4px_0_#9a7406,0_10px_20px_-6px_rgba(226,189,69,0.45)]",
                        !shouldReduceMotion && "-translate-y-0.5 scale-[1.015]"
                      )
                    : cn(
                        "border-[#222736] bg-[#181C28] shadow-[0_2px_0_#090b10] hover:border-[#333B52] hover:bg-[#1E2332]",
                        !shouldReduceMotion && "hover:-translate-y-0.5"
                      )
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                      checked ? "border-[#E2BD45]" : "border-[#64748B]"
                    )}
                  >
                    <AnimatePresence initial={false}>
                      {checked && (
                        <motion.span
                          initial={shouldReduceMotion ? { scale: 1 } : { scale: 0 }}
                          animate={{ scale: 1 }}
                          exit={shouldReduceMotion ? { opacity: 0 } : { scale: 0 }}
                          transition={{ duration: shouldReduceMotion ? 0 : 0.16 }}
                          className="h-2.5 w-2.5 rounded-full bg-[#E2BD45]"
                        />
                      )}
                    </AnimatePresence>
                  </span>
                  <div className="flex flex-wrap items-baseline gap-x-1.5 min-w-0">
                    <span className="text-sm font-bold text-[#F8FAFC] tabular-nums">
                      {rupiah(price)}
                    </span>
                    <span className="text-xs text-[#9BA8BE]">{period.label}</span>
                  </div>
                </div>
                {period.badge && (
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                      checked || periodKey === "annual" || periodKey === "weekly"
                        ? "bg-[#E2BD45] text-[#0F172A]"
                        : "bg-[#232838] text-[#CBD5E1]"
                    )}
                  >
                    {period.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Full-Width CTA (Raised / Timbul Tactile Feedback) */}
        <button
          type="button"
          onClick={() => onSubscribe(planKey, selectedPeriod)}
          className="vp-pop-gold mt-5 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#E2BD45] px-4 py-2.5 text-sm font-bold text-[#0F172A] hover:bg-[#edd172]"
        >
          <span>{isCurrentPlan ? "Perpanjang Paket" : "Berlangganan Sekarang"}</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>

        {/* Footer Text */}
        <p className="mt-3 text-center text-[11px] text-[#9BA8BE]">
          [Simulasi] Aktivasi kartu &amp; E-Receipt instan. Batalkan kapan saja.
        </p>
      </div>
    </article>
  );
};

/* -------------------------------------------------------------------------- */
/*  2. Dark Obsidian 3-Step Checkout Modal (SubscriptionScreen Anatomy)       */
/* -------------------------------------------------------------------------- */

function SubscriptionCheckoutDialog({
  onClose,
  initialPlanKey = "premium",
  initialPeriodKey = "monthly",
  initialStep = 1,
  activeResident = null,
  now,
  onCompletePurchase,
  onGoToPortal,
  className,
}: Omit<SubscriptionCheckoutModalProps, "open">) {
  const shouldReduceMotion = useReducedMotion();
  const firstVeh = activeResident?.vehicles?.[0];

  const [step, setStep] = React.useState<1 | 2 | 3>(initialStep);
  const [selectedPlan, setSelectedPlan] = React.useState<PlanKey>(initialPlanKey);
  const [selectedPeriod, setSelectedPeriod] = React.useState<PeriodKey>(initialPeriodKey);
  const [subscriberName, setSubscriberName] = React.useState<string>(activeResident?.name || "");
  const [unitOrOrg, setUnitOrOrg] = React.useState<string>(
    activeResident?.unit || "Tower A • Unit 1204"
  );
  const [plate, setPlate] = React.useState<string>(firstVeh?.plate || "D 1234 VLR");
  const [vehicleType, setVehicleType] = React.useState<"car" | "moto">(
    firstVeh?.type === "moto" ? "moto" : "car"
  );
  const vehicleModel = firstVeh?.model || "";
  const [paymentMethod, setPaymentMethod] = React.useState<PaymentMethodKey>("QRIS");
  const [cashInput, setCashInput] = React.useState<string>("");
  const [qrisFailed, setQrisFailed] = React.useState<boolean>(false);
  const [formError, setFormError] = React.useState<string>("");
  const [purchaseResult, setPurchaseResult] = React.useState<PurchaseResult | null>(null);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const currentPlan = PLANS[selectedPlan];
  const currentPeriod = SUBSCRIPTION_PERIODS[selectedPeriod];
  const totalPrice = computePlanPeriodPrice(selectedPlan, selectedPeriod);
  const planCfg = PLAN_CONFIG[selectedPlan];

  const parsedCash = Number(String(cashInput || "").replace(/[^0-9]/g, "")) || 0;
  const cashChange = parsedCash - totalPrice;
  const isCashSufficient = paymentMethod !== "Tunai" || parsedCash >= totalPrice;
  const plateOk = isPlateValid(plate);
  const nameOk = Boolean(activeResident?.id) || subscriberName.trim().length > 0;

  const quickCashOptions = React.useMemo(() => {
    const roundUp = (stepUnit: number) => Math.ceil(totalPrice / stepUnit) * stepUnit;
    const candidates = [totalPrice, roundUp(50000), roundUp(100000), roundUp(500000)];
    return Array.from(new Set(candidates)).slice(0, 4);
  }, [totalPrice]);

  const handleConfirmPayment = () => {
    if (!nameOk) {
      setFormError("Masukkan nama pelanggan atau penghuni terlebih dahulu.");
      return;
    }
    if (!plateOk) {
      setFormError("Format plat nomor tidak valid (contoh: D 1234 ABC atau B 8899 GST).");
      return;
    }
    if (!isCashSufficient) {
      setFormError(`Nominal tunai kurang ${rupiah(Math.abs(cashChange))}.`);
      return;
    }

    setFormError("");
    const res = onCompletePurchase({
      residentId: activeResident?.id || null,
      subscriberName: activeResident?.name || subscriberName.trim(),
      unitOrOrg: activeResident?.unit || unitOrOrg.trim() || "Civitas / Tamu Terdaftar",
      plate,
      vehicleType,
      model: vehicleModel.trim() || (vehicleType === "moto" ? "Motor Member" : "Mobil Member"),
      planKey: selectedPlan,
      periodKey: selectedPeriod,
      paymentMethod,
    });

    if (res && !res.ok) {
      setFormError(res.message || "Gagal memproses aktivasi langganan.");
      return;
    }
    if (res) {
      setPurchaseResult(res);
    }
    setStep(3);
  };

  const shareReceiptWa = () => {
    const trx = purchaseResult?.receipt;
    if (!trx) return;
    const text = encodeURIComponent(
      [
        "*E-RECEIPT LANGGANAN — VELORA PARK*",
        `No. Invoice: *${trx.invoiceNo || trx.id}*`,
        `Paket: *${currentPlan.name} (${currentPeriod.label} • ${currentPeriod.days} hari)*`,
        `Plat Nomor: *${trx.plate || plate}*`,
        `Metode Bayar: ${trx.method || paymentMethod}`,
        `Total Dibayar: *${rupiah(trx.amount ?? totalPrice)}*`,
        `Berlaku s/d: ${
          purchaseResult?.validUntil
            ? new Date(purchaseResult.validUntil).toLocaleDateString("id-ID")
            : "-"
        }`,
      ].join("\n")
    );
    window.open(`https://wa.me/?text=${text}`, "_blank", "noopener,noreferrer");
  };

  const motionEase = [0.22, 1, 0.36, 1] as const;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sub-checkout-title"
      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.18 }}
      onMouseDown={onClose}
      className="fixed inset-0 z-[999] flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
    >
      <motion.div
        initial={
          shouldReduceMotion
            ? false
            : { y: 32, opacity: 0 }
        }
        animate={{ y: 0, opacity: 1 }}
        exit={shouldReduceMotion ? { opacity: 0 } : { y: 24, opacity: 0 }}
        transition={
          shouldReduceMotion ? { duration: 0 } : { duration: 0.24, ease: motionEase }
        }
        onMouseDown={(e) => e.stopPropagation()}
        className={cn(
          "relative flex max-h-[94vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl sm:rounded-[28px] border border-[#262C3D] bg-[#0B0D12] text-[#F8FAFC] shadow-2xl",
          className
        )}
      >
        {/* Top Dark Architectural Banner matching SubscriptionScreen */}
        <div className="relative h-28 shrink-0 w-full">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url(${planCfg.bannerImage})` }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(11, 13, 18, 0.42) 0%, rgba(11, 13, 18, 0.96) 100%)",
            }}
          />
          <div className="relative z-10 flex items-center justify-between gap-2 px-4 pt-3.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E2BD45] px-2.5 py-1 text-[10.5px] font-extrabold text-[#0F172A]">
              <span>[Simulasi] Langkah {step}/3</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup jendela langganan"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 bg-black/80 text-white hover:bg-black"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Rounded-t-3xl Obsidian Body Shell */}
        <div className="relative z-10 -mt-5 flex flex-1 flex-col rounded-t-3xl border-t border-[#262C3D] bg-[#12151E] min-h-0">
          {/* Centered Floating Emblem */}
          <div
            aria-hidden="true"
            className="absolute -top-7 left-1/2 z-20 flex h-14 w-14 -translate-x-1/2 items-center justify-center rounded-2xl border-2 border-[#E2BD45]/80 bg-[#0B0D12] shadow-lg"
          >
            <VeloraMark size={30} />
          </div>

          {/* Title Bar + Step Progress */}
          <div className="shrink-0 border-b border-[#222736] px-5 pt-9 pb-3 text-center">
            <h2
              id="sub-checkout-title"
              className="text-lg font-bold tracking-tight text-[#F8FAFC]"
            >
              Velora Park{" "}
              <span className="font-semibold text-[#E2BD45]">{planCfg.shortLabel}</span>
            </h2>
            <p className="text-[11.5px] text-[#9BA8BE] tabular-nums">
              {currentPlan.name} · {currentPeriod.label} ({currentPeriod.days} hari)
            </p>
          </div>

          {/* Scrollable Content */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {step === 1 && (
              <>
                {/* Tier Switcher */}
                <div className="grid grid-cols-3 gap-2">
                  {(["basic", "premium", "ev"] as PlanKey[]).map((key) => {
                    const p = PLANS[key];
                    const active = selectedPlan === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSelectedPlan(key)}
                        className={cn(
                          "flex min-h-[46px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-all duration-150",
                          !shouldReduceMotion && "active:translate-y-0.5 active:scale-[0.97]",
                          active
                            ? cn(
                                "border-[#E2BD45] bg-[#242015] text-[#F8FAFC] shadow-[0_3px_0_#9a7406,0_8px_16px_-4px_rgba(226,189,69,0.4)]",
                                !shouldReduceMotion && "-translate-y-0.5"
                              )
                            : cn(
                                "border-[#222736] bg-[#181C28] text-[#CBD5E1] shadow-[0_2px_0_#090b10] hover:bg-[#1E2332]",
                                !shouldReduceMotion && "hover:-translate-y-0.5"
                              )
                        )}
                      >
                        <span className="text-xs font-bold truncate w-full">
                          {p.name.replace("Resident ", "")}
                        </span>
                        <span className="text-[10.5px] font-semibold text-[#E2BD45] tabular-nums">
                          {rupiah(p.price)}/bln
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Feature Bullets */}
                <ul className="space-y-2 rounded-xl border border-[#222736] bg-[#181C28] p-3.5 text-xs">
                  {planCfg.features.map((f, idx) => {
                    const FeatIcon = f.Icon;
                    return (
                      <li
                        key={idx}
                        className={cn(
                          "flex items-center gap-2.5",
                          f.included ? "text-[#E2E8F0]" : "text-[#64748B] line-through"
                        )}
                      >
                        <FeatIcon
                          className={cn(
                            "h-4 w-4 shrink-0",
                            f.included ? "text-[#E2BD45]" : "text-[#475569]"
                          )}
                          aria-hidden
                        />
                        <span>{f.text}</span>
                      </li>
                    );
                  })}
                </ul>

                {/* 4-Tier Period Radio Options */}
                <div
                  role="radiogroup"
                  aria-label="Pilih periode durasi langganan"
                  className="space-y-2"
                >
                  {(["daily", "weekly", "monthly", "annual"] as PeriodKey[]).map((pKey) => {
                    const period = SUBSCRIPTION_PERIODS[pKey];
                    const price = computePlanPeriodPrice(selectedPlan, pKey);
                    const checked = selectedPeriod === pKey;
                    return (
                      <button
                        key={pKey}
                        type="button"
                        role="radio"
                        aria-checked={checked}
                        onClick={() => setSelectedPeriod(pKey)}
                        className={cn(
                          "flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl border-2 px-3.5 py-2 text-left transition-all duration-150",
                          !shouldReduceMotion && "active:translate-y-0.5 active:scale-[0.98]",
                          checked
                            ? cn(
                                "border-[#E2BD45] bg-[#242015] shadow-[0_4px_0_#9a7406,0_10px_20px_-6px_rgba(226,189,69,0.45)]",
                                !shouldReduceMotion && "-translate-y-0.5 scale-[1.015]"
                              )
                            : cn(
                                "border-[#222736] bg-[#181C28] shadow-[0_2px_0_#090b10] hover:bg-[#1E2332]",
                                !shouldReduceMotion && "hover:-translate-y-0.5"
                              )
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            aria-hidden="true"
                            className={cn(
                              "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                              checked ? "border-[#E2BD45]" : "border-[#64748B]"
                            )}
                          >
                            {checked && (
                              <span className="h-2.5 w-2.5 rounded-full bg-[#E2BD45]" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <span className="text-sm font-bold text-[#F8FAFC] tabular-nums">
                              {rupiah(price)}{" "}
                            </span>
                            <span className="text-xs text-[#9BA8BE]">{period.label}</span>
                          </div>
                        </div>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                            checked || pKey === "annual" || pKey === "weekly"
                              ? "bg-[#E2BD45] text-[#0F172A]"
                              : "bg-[#232838] text-[#CBD5E1]"
                          )}
                        >
                          {period.badge}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {step === 2 && (
              <>
                {/* Selected Plan Summary */}
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E2BD45]/50 bg-[#1B1810] px-4 py-3">
                  <div>
                    <div className="text-xs font-medium text-[#CBD5E1]">
                      {currentPlan.name} · {currentPeriod.label} ({currentPeriod.days} hari)
                    </div>
                    <div className="text-lg font-extrabold text-[#E2BD45] tabular-nums">
                      {rupiah(totalPrice)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="min-h-[38px] rounded-lg border border-[#32394D] bg-[#181C28] px-3 text-xs font-semibold text-[#F8FAFC] hover:bg-[#22283A]"
                  >
                    Ubah Paket
                  </button>
                </div>

                {/* Identity & Vehicle Plate */}
                <div className="space-y-3 rounded-xl border border-[#222736] bg-[#181C28] p-3.5">
                  {activeResident?.id ? (
                    <div className="flex items-center justify-between gap-2 border-b border-[#252B3B] pb-2 text-xs">
                      <div>
                        <div className="font-bold text-[#F8FAFC]">{activeResident.name}</div>
                        <div className="text-[#9BA8BE]">{activeResident.unit}</div>
                      </div>
                      <span className="rounded-full bg-[#E2BD45] px-2.5 py-1 font-mono text-[11px] font-bold text-[#0F172A]">
                        {activeResident.card}
                      </span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label
                          htmlFor="sub-name"
                          className="mb-1 block text-xs font-semibold text-[#CBD5E1]"
                        >
                          Nama Lengkap / Pemesan
                        </label>
                        <input
                          id="sub-name"
                          type="text"
                          className="w-full min-h-[42px] rounded-xl border border-[#2D354B] bg-[#0B0D12] px-3 py-2 text-xs text-[#F8FAFC] placeholder:text-[#64748B]"
                          placeholder="Mis. Andi Wijaya"
                          value={subscriberName}
                          onChange={(e) => setSubscriberName(e.target.value)}
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="sub-unit"
                          className="mb-1 block text-xs font-semibold text-[#CBD5E1]"
                        >
                          Unit / Fakultas / Instansi
                        </label>
                        <input
                          id="sub-unit"
                          type="text"
                          className="w-full min-h-[42px] rounded-xl border border-[#2D354B] bg-[#0B0D12] px-3 py-2 text-xs text-[#F8FAFC] placeholder:text-[#64748B]"
                          placeholder="Mis. Tower B • 0812"
                          value={unitOrOrg}
                          onChange={(e) => setUnitOrOrg(e.target.value)}
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_132px] gap-2.5">
                    <div>
                      <label
                        htmlFor="sub-plate"
                        className="mb-1 block text-xs font-semibold text-[#CBD5E1]"
                      >
                        Plat Nomor Kendaraan
                      </label>
                      <input
                        id="sub-plate"
                        type="text"
                        className="w-full min-h-[42px] rounded-xl border border-[#2D354B] bg-[#0B0D12] px-3 py-2 font-mono text-xs font-semibold uppercase text-[#F8FAFC] placeholder:text-[#64748B]"
                        placeholder="D 1234 ABC"
                        value={plate}
                        onChange={(e) => {
                          setPlate(e.target.value.toUpperCase());
                          setFormError("");
                        }}
                      />
                      {!plateOk && plate.trim().length > 0 && (
                        <p className="mt-1 text-[11px] font-medium text-[#FCA5A5]">
                          Gunakan format plat Indonesia (mis. D 1234 ABC).
                        </p>
                      )}
                    </div>
                    <div>
                      <span className="mb-1 block text-xs font-semibold text-[#CBD5E1]">
                        Kendaraan
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setVehicleType("car")}
                          className={cn(
                            "inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl border text-xs font-bold",
                            vehicleType === "car"
                              ? "border-[#E2BD45] bg-[#E2BD45] text-[#0F172A]"
                              : "border-[#2D354B] bg-[#0B0D12] text-[#CBD5E1]"
                          )}
                        >
                          <Car className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Mobil</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setVehicleType("moto")}
                          className={cn(
                            "inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl border text-xs font-bold",
                            vehicleType === "moto"
                              ? "border-[#E2BD45] bg-[#E2BD45] text-[#0F172A]"
                              : "border-[#2D354B] bg-[#0B0D12] text-[#CBD5E1]"
                          )}
                        >
                          <Bike className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Motor</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Payment Methods (NO Credit Card Fields) */}
                <div>
                  <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#9BA8BE]">
                    Metode Pembayaran [Simulasi]
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: "QRIS", Icon: QrCode },
                        { id: "E-Money", Icon: CreditCard },
                        { id: "Tunai", Icon: Banknote },
                      ] as Array<{
                        id: PaymentMethodKey;
                        Icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
                      }>
                    ).map(({ id, Icon }) => {
                      const active = paymentMethod === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            setPaymentMethod(id);
                            setQrisFailed(false);
                            setFormError("");
                          }}
                          className={cn(
                            "inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-all",
                            active
                              ? "vp-pop-gold border-[#B69022] bg-[#E2BD45] text-[#0F172A]"
                              : "vp-pop-dark border-[#2D354B] bg-[#181C28] text-[#E2E8F0] hover:bg-[#202636]"
                          )}
                        >
                          <Icon className="h-4 w-4 shrink-0" aria-hidden />
                          <span>{id}</span>
                        </button>
                      );
                    })}
                  </div>

                  {paymentMethod === "QRIS" && (
                    <div className="mt-3 rounded-xl border border-[#222736] bg-[#181C28] p-3.5">
                      {!qrisFailed ? (
                        <div className="flex flex-col sm:flex-row items-center gap-4">
                          <div className="rounded-xl bg-white p-1.5 shrink-0">
                            <QrMatrixSvg
                              value={`VELORA-SUB:${selectedPlan}:${selectedPeriod}:${plate}:${totalPrice}`}
                              size={96}
                            />
                          </div>
                          <div className="flex-1 text-center sm:text-left space-y-1.5">
                            <div className="text-xs font-bold text-[#F8FAFC]">
                              Scan QRIS Lokal (0 KB Eksternal)
                            </div>
                            <div className="text-xs text-[#9BA8BE] tabular-nums">
                              Tagihan: <b className="text-[#E2BD45]">{rupiah(totalPrice)}</b>
                            </div>
                            <button
                              type="button"
                              onClick={() => setQrisFailed(true)}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#F87171]/40 bg-[#2C1519] px-2.5 py-1 text-[11px] font-semibold text-[#FCA5A5] hover:bg-[#3A1B20]"
                            >
                              <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>Simulasi QRIS Gagal</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2.5 text-xs">
                          <div className="flex items-start gap-2 rounded-lg border border-[#F87171]/40 bg-[#2C1519] p-2.5 text-[#FECACA]">
                            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                            <div>
                              <b>Simulasi QRIS Timeout / Gagal.</b> Ulangi pemindaian atau alihkan ke pembayaran Tunai.
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => setQrisFailed(false)}
                              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#32394D] bg-[#0B0D12] px-3 text-xs font-bold text-[#F8FAFC]"
                            >
                              <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>Ulangi QRIS</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setQrisFailed(false);
                                setPaymentMethod("Tunai");
                              }}
                              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#E2BD45] px-3 text-xs font-bold text-[#0F172A]"
                            >
                              <Banknote className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>Pindah ke Tunai</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {paymentMethod === "E-Money" && (
                    <div className="mt-3 flex items-center gap-3 rounded-xl border border-[#222736] bg-[#181C28] p-3.5 text-xs text-[#CBD5E1]">
                      <Wallet className="h-5 w-5 shrink-0 text-[#E2BD45]" aria-hidden="true" />
                      <span>
                        Tempelkan <b>Flazz / TapCash / Brizzi / E-Money</b> ke terminal untuk debit{" "}
                        <b className="tabular-nums text-[#E2BD45]">{rupiah(totalPrice)}</b> [Simulasi].
                      </span>
                    </div>
                  )}

                  {paymentMethod === "Tunai" && (
                    <div className="mt-3 space-y-2.5 rounded-xl border border-[#222736] bg-[#181C28] p-3.5">
                      <div>
                        <label
                          htmlFor="sub-cash"
                          className="mb-1 block text-xs font-semibold text-[#CBD5E1]"
                        >
                          Uang Tunai Diterima (Rp)
                        </label>
                        <input
                          id="sub-cash"
                          type="text"
                          inputMode="numeric"
                          className="w-full min-h-[42px] rounded-xl border border-[#2D354B] bg-[#0B0D12] px-3 py-2 font-mono text-xs font-bold text-[#F8FAFC] tabular-nums"
                          placeholder={String(totalPrice)}
                          value={cashInput}
                          onChange={(e) => {
                            setCashInput(e.target.value.replace(/[^0-9]/g, ""));
                            setFormError("");
                          }}
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {quickCashOptions.map((nom) => (
                          <button
                            key={nom}
                            type="button"
                            onClick={() => setCashInput(String(nom))}
                            className="min-h-[36px] rounded-lg border border-[#32394D] bg-[#0B0D12] px-2.5 text-xs font-semibold text-[#F8FAFC] hover:bg-[#1F2536] tabular-nums"
                          >
                            {nom === totalPrice ? `Pas (${rupiah(nom)})` : rupiah(nom)}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center justify-between border-t border-[#262C3D] pt-2 text-xs">
                        <span className="font-semibold text-[#9BA8BE]">Kembalian:</span>
                        <span
                          className={cn(
                            "text-sm font-bold tabular-nums",
                            cashChange >= 0 ? "text-[#34D399]" : "text-[#F87171]"
                          )}
                        >
                          {cashChange >= 0
                            ? rupiah(cashChange)
                            : `Kurang ${rupiah(Math.abs(cashChange))}`}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-xl border border-[#F87171]/40 bg-[#2C1519] px-3 py-2 text-xs font-semibold text-[#FECACA]"
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{formError}</span>
                  </div>
                )}
              </>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div className="flex items-start gap-2.5 rounded-xl border border-[#34D399]/40 bg-[#0D261F] p-3 text-xs text-[#D1FAE5]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#34D399]" aria-hidden="true" />
                  <div>
                    <b>Langganan Aktif!</b> Kartu akses{" "}
                    <span className="font-mono font-bold text-[#E2BD45]">
                      {purchaseResult?.resident?.card || activeResident?.card || "VP-MEMBER"}
                    </span>{" "}
                    berlaku hingga{" "}
                    <b className="tabular-nums">
                      {purchaseResult?.validUntil
                        ? new Date(purchaseResult.validUntil).toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })
                        : "-"}
                    </b>
                    .
                  </div>
                </div>

                <div className="flex justify-center">
                  <AnimatedTicket
                    mode="receipt"
                    ticketId={purchaseResult?.receipt?.invoiceNo || "INV-VLR-SUB"}
                    plate={purchaseResult?.receipt?.plate || plate}
                    slotId={
                      purchaseResult?.receipt?.slotId ||
                      purchaseResult?.resident?.assignedSlot ||
                      "Pool"
                    }
                    durationText={
                      purchaseResult?.receipt?.durationText ||
                      `${currentPlan.name} (${currentPeriod.label})`
                    }
                    paymentMethod={purchaseResult?.receipt?.method || paymentMethod}
                    amount={purchaseResult?.receipt?.amount ?? totalPrice}
                    date={new Date(purchaseResult?.receipt?.at || now || 0)}
                    status="PAID"
                    barcodeValue={`${purchaseResult?.receipt?.invoiceNo || "SUB"}-${plate}`}
                    qrSlot={
                      <QrMatrixSvg
                        value={`${purchaseResult?.receipt?.invoiceNo || "SUB"}:${plate}:${totalPrice}`}
                        size={78}
                      />
                    }
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#32394D] bg-[#181C28] px-3 text-xs font-bold text-[#F8FAFC] hover:bg-[#22283A]"
                  >
                    <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Cetak / PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={shareReceiptWa}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#047857] px-3 text-xs font-bold text-white hover:bg-[#065f46]"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Kirim ke WA</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Dark Footer Action Bar */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#222736] bg-[#0E1118] px-5 py-3.5">
            {step === 1 && (
              <>
                <div className="text-xs text-[#9BA8BE] tabular-nums">
                  Total: <b className="text-sm text-[#E2BD45]">{rupiah(totalPrice)}</b>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="vp-pop-gold inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#E2BD45] px-5 text-sm font-bold text-[#0F172A] hover:bg-[#edd172]"
                >
                  <span>Lanjut ke Pembayaran</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </>
            )}

            {step === 2 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                    setFormError("");
                  }}
                  className="vp-pop-dark inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#32394D] bg-[#181C28] px-4 text-xs font-bold text-[#F8FAFC] hover:bg-[#22283A]"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Paket</span>
                </button>
                <button
                  type="button"
                  disabled={qrisFailed || !isCashSufficient || !plateOk || !nameOk}
                  onClick={handleConfirmPayment}
                  className="vp-pop-gold inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#E2BD45] px-4 text-sm font-bold text-[#0F172A] hover:bg-[#edd172] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none disabled:transform-none"
                >
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="tabular-nums">
                    Bayar {rupiah(totalPrice)} &amp; Aktifkan
                  </span>
                </button>
              </>
            )}

            {step === 3 && (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="vp-pop-dark inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-[#32394D] bg-[#181C28] px-4 text-xs font-bold text-[#F8FAFC] hover:bg-[#22283A]"
                >
                  Tutup
                </button>
                {onGoToPortal && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onGoToPortal();
                    }}
                    className="vp-pop-gold inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#E2BD45] px-4 text-xs font-bold text-[#0F172A] hover:bg-[#edd172]"
                  >
                    <span>Buka Portal Penghuni</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export const SubscriptionCheckoutModal: React.FC<SubscriptionCheckoutModalProps> = (
  props
) => {
  const {
    open,
    initialPlanKey = "premium",
    initialPeriodKey = "monthly",
    initialStep = 1,
    activeResident = null,
  } = props;
  const dialogKey = `${initialPlanKey}-${initialPeriodKey}-${initialStep}-${activeResident?.id || "guest"}`;

  return (
    <AnimatePresence>
      {open ? <SubscriptionCheckoutDialog key={dialogKey} {...props} /> : null}
    </AnimatePresence>
  );
};

export const SubscriptionScreen = SubscriptionCheckoutModal;
export default SubscriptionCheckoutModal;
