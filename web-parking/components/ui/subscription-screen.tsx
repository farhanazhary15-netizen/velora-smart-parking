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
  MessageCircle,
  Printer,
  QrCode,
  RefreshCw,
  ShieldCheck,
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

export interface SubscriptionCheckoutModalProps {
  open: boolean;
  onClose: () => void;
  initialPlanKey?: PlanKey;
  initialPeriodKey?: PeriodKey;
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

const PLAN_DETAILS: Record<
  PlanKey,
  {
    badge: string;
    Icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
    features: Array<{ text: string; included: boolean }>;
  }
> = {
  basic: {
    badge: "Hemat",
    Icon: ShieldCheck,
    features: [
      { text: "1 akses slot mobil pool (Zone B) tanpa tiket kertas", included: true },
      { text: "1 akses motor smart pod (Zone C)", included: true },
      { text: "Pantau radar jarak cm & E-Receipt otomatis", included: true },
      { text: "Slot dedicated & Smart Slot Bollard Lock", included: false },
    ],
  },
  premium: {
    badge: "Populer",
    Icon: Crown,
    features: [
      { text: "1 slot mobil dedicated (Zone A) milik Anda", included: true },
      { text: "Kontrol penuh Smart Slot Bollard Lock + Anti-Intrusi", included: true },
      { text: "1 akses motor smart pod (Zone C)", included: true },
      { text: "Prioritas antrean pengisian EV Fast Charger", included: false },
    ],
  },
  ev: {
    badge: "EV Ready",
    Icon: Zap,
    features: [
      { text: "1 slot mobil dedicated (Zone A) + Smart Bollard Lock", included: true },
      { text: "Prioritas stasiun EV Charging (B01–B04) & monitor SoC%", included: true },
      { text: "Peringatan otomatis EV Idle Fee sebelum overstay", included: true },
      { text: "1 akses motor smart pod (Zone C)", included: true },
    ],
  },
};

function SubscriptionCheckoutDialog({
  onClose,
  initialPlanKey = "premium",
  initialPeriodKey = "monthly",
  activeResident = null,
  now,
  onCompletePurchase,
  onGoToPortal,
  className,
}: Omit<SubscriptionCheckoutModalProps, "open">) {
  const shouldReduceMotion = useReducedMotion();
  const firstVeh = activeResident?.vehicles?.[0];
  const [step, setStep] = React.useState<1 | 2 | 3>(1);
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

  // Tutup dengan tombol Escape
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
  const planMeta = PLAN_DETAILS[selectedPlan];
  const PlanIcon = planMeta.Icon;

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
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.18 }}
          onMouseDown={onClose}
          className="fixed inset-0 z-[999] flex items-end sm:items-center justify-center bg-slate-950/60 p-0 sm:p-4"
        >
          <motion.div
            initial={
              shouldReduceMotion
                ? false
                : { opacity: 0, y: 16, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              shouldReduceMotion
                ? undefined
                : { opacity: 0, y: 12, scale: 0.98 }
            }
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : { duration: 0.2, ease: motionEase }
            }
            onMouseDown={(e) => e.stopPropagation()}
            className={cn(
              "relative flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl",
              className
            )}
          >
            {/* Solid High-Contrast Header */}
            <div className="flex items-center justify-between gap-3 bg-[#0F172A] px-5 py-4 text-white">
              <div className="flex items-center gap-3 min-w-0">
                <VeloraMark size={34} />
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E2BD45] px-2 py-0.5 text-[10px] font-extrabold text-[#0F172A]">
                    <span>Simulasi Checkout Langganan</span>
                  </div>
                  <h2 id="sub-checkout-title" className="mt-0.5 truncate text-base font-bold">
                    {currentPlan.name} • {currentPeriod.label}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup jendela langganan"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 bg-slate-800 text-white hover:bg-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* 3-Step Indicator */}
            <div className="grid grid-cols-3 gap-1 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] font-bold">
              {[
                { num: 1, label: "1. Paket & Durasi" },
                { num: 2, label: "2. Bayar [Simulasi]" },
                { num: 3, label: "3. Aktif & Struk" },
              ].map((item) => {
                const isActive = step === item.num;
                const isDone = step > item.num;
                return (
                  <div
                    key={item.num}
                    className={cn(
                      "flex items-center justify-center gap-1 rounded-lg px-2 py-1 text-center",
                      isActive
                        ? "bg-[#E2BD45] text-[#0F172A]"
                        : isDone
                          ? "bg-emerald-100 text-emerald-900"
                          : "text-slate-500"
                    )}
                  >
                    {isDone && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                    <span className="truncate">{item.label}</span>
                  </div>
                );
              })}
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {step === 1 && (
                <>
                  {/* Tier Selector */}
                  <div>
                    <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                      Pilih Tier Layanan
                    </div>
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
                              "flex min-h-[48px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-colors",
                              active
                                ? "border-[#0F172A] bg-[#0F172A] text-white"
                                : "border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"
                            )}
                          >
                            <span className="text-xs font-bold truncate w-full">
                              {p.name.replace("Resident ", "")}
                            </span>
                            <span
                              className={cn(
                                "text-[11px] tabular-nums",
                                active ? "text-[#E2BD45]" : "text-slate-600"
                              )}
                            >
                              {rupiah(p.price)}/bln
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Benefit Summary of Selected Tier */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                        <PlanIcon className="h-4 w-4 text-[#8a6d0b]" aria-hidden />
                        <span>Keuntungan {currentPlan.name}</span>
                      </span>
                      <span className="rounded-full bg-[#E2BD45] px-2.5 py-0.5 text-[10px] font-bold text-[#0F172A]">
                        {planMeta.badge}
                      </span>
                    </div>
                    <ul className="space-y-1.5 text-xs">
                      {planMeta.features.map((f, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          {f.included ? (
                            <Check className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                          ) : (
                            <X className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                          )}
                          <span className={f.included ? "text-slate-800" : "text-slate-400 line-through"}>
                            {f.text}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* 4-Tier Period RadioGroup */}
                  <div>
                    <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                      Pilih Durasi Langganan (4-Tier)
                    </div>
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
                              "flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl border-2 px-4 py-2.5 text-left transition-colors",
                              checked
                                ? "border-[#0F172A] bg-[#fffbeb]"
                                : "border-slate-200 bg-white hover:bg-slate-50"
                            )}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={cn(
                                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                                  checked ? "border-[#0F172A]" : "border-slate-400"
                                )}
                                aria-hidden="true"
                              >
                                {checked && <span className="h-2.5 w-2.5 rounded-full bg-[#0F172A]" />}
                              </span>
                              <div className="min-w-0">
                                <div className="text-sm font-bold text-slate-900 tabular-nums">
                                  {rupiah(price)}{" "}
                                  <span className="text-xs font-medium text-slate-600">
                                    {period.unitLabel}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-600 tabular-nums">
                                  {period.label} ({period.days} hari masa aktif)
                                </div>
                              </div>
                            </div>
                            <span
                              className={cn(
                                "shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-bold",
                                pKey === "annual" || pKey === "weekly"
                                  ? "bg-[#E2BD45] text-[#0F172A]"
                                  : "bg-slate-100 text-slate-700"
                              )}
                            >
                              {period.badge}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  {/* Ringkasan Pilihan */}
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-[#fffbeb] px-4 py-3">
                    <div>
                      <div className="text-xs font-semibold text-slate-700">
                        {currentPlan.name} • {currentPeriod.label} ({currentPeriod.days} hari)
                      </div>
                      <div className="text-lg font-extrabold text-[#0F172A] tabular-nums">
                        {rupiah(totalPrice)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      Ubah Paket
                    </button>
                  </div>

                  {/* Identitas & Plat Kendaraan */}
                  <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    {activeResident?.id ? (
                      <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2 text-xs">
                        <div>
                          <div className="font-bold text-slate-900">{activeResident.name}</div>
                          <div className="text-slate-600">{activeResident.unit}</div>
                        </div>
                        <span className="rounded-full bg-[#0F172A] px-2.5 py-1 font-mono text-[11px] font-bold text-white">
                          {activeResident.card}
                        </span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label htmlFor="sub-name" className="mb-1 block text-xs font-semibold text-slate-700">
                            Nama Lengkap / Pemesan
                          </label>
                          <input
                            id="sub-name"
                            type="text"
                            className="vp-input"
                            placeholder="Mis. Andi Wijaya"
                            value={subscriberName}
                            onChange={(e) => setSubscriberName(e.target.value)}
                          />
                        </div>
                        <div>
                          <label htmlFor="sub-unit" className="mb-1 block text-xs font-semibold text-slate-700">
                            Unit / Fakultas / Instansi
                          </label>
                          <input
                            id="sub-unit"
                            type="text"
                            className="vp-input"
                            placeholder="Mis. Tower B • 0812"
                            value={unitOrOrg}
                            onChange={(e) => setUnitOrOrg(e.target.value)}
                          />
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-2.5">
                      <div>
                        <label htmlFor="sub-plate" className="mb-1 block text-xs font-semibold text-slate-700">
                          Plat Nomor Kendaraan (Indonesia)
                        </label>
                        <input
                          id="sub-plate"
                          type="text"
                          className="vp-input font-mono uppercase"
                          placeholder="D 1234 ABC"
                          value={plate}
                          onChange={(e) => {
                            setPlate(e.target.value.toUpperCase());
                            setFormError("");
                          }}
                        />
                        {!plateOk && plate.trim().length > 0 && (
                          <p className="mt-1 text-[11px] font-medium text-red-700">
                            Gunakan format plat Indonesia (mis. D 1234 ABC).
                          </p>
                        )}
                      </div>
                      <div>
                        <span className="mb-1 block text-xs font-semibold text-slate-700">
                          Jenis Kendaraan
                        </span>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => setVehicleType("car")}
                            className={cn(
                              "inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border text-xs font-bold",
                              vehicleType === "car"
                                ? "border-[#0F172A] bg-[#0F172A] text-white"
                                : "border-slate-300 bg-white text-slate-700"
                            )}
                          >
                            <Car className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Mobil</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setVehicleType("moto")}
                            className={cn(
                              "inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border text-xs font-bold",
                              vehicleType === "moto"
                                ? "border-[#0F172A] bg-[#0F172A] text-white"
                                : "border-slate-300 bg-white text-slate-700"
                            )}
                          >
                            <Bike className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Motor</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Metode Pembayaran Simulasi (Tanpa Kartu Kredit) */}
                  <div>
                    <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                      Metode Pembayaran [Simulasi]
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: "QRIS", Icon: QrCode },
                          { id: "E-Money", Icon: CreditCard },
                          { id: "Tunai", Icon: Banknote },
                        ] as Array<{ id: PaymentMethodKey; Icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }> }>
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
                              "inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors",
                              active
                                ? "border-[#0F172A] bg-[#0F172A] text-white"
                                : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                            )}
                          >
                            <Icon className="h-4 w-4 shrink-0" aria-hidden />
                            <span>{id}</span>
                          </button>
                        );
                      })}
                    </div>

                    {paymentMethod === "QRIS" && (
                      <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                        {!qrisFailed ? (
                          <div className="flex flex-col sm:flex-row items-center gap-4">
                            <QrMatrixSvg
                              value={`VELORA-SUB:${selectedPlan}:${selectedPeriod}:${plate}:${totalPrice}`}
                              size={104}
                            />
                            <div className="flex-1 text-center sm:text-left space-y-1.5">
                              <div className="text-xs font-bold text-slate-900">
                                Scan QRIS Nasional (Lokal — 0 KB External Call)
                              </div>
                              <div className="text-xs text-slate-600 tabular-nums">
                                Nominal tagihan: <b className="text-slate-950">{rupiah(totalPrice)}</b>
                              </div>
                              <button
                                type="button"
                                onClick={() => setQrisFailed(true)}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-800 hover:bg-red-100"
                              >
                                <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                                <span>Simulasi QRIS Gagal</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2.5 text-xs">
                            <div className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-2.5 text-red-900">
                              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                              <div>
                                <b>Simulasi Pembayaran QRIS Timeout / Gagal.</b> Silakan ulangi pemindaian QRIS atau alihkan pembayaran ke Kasir Tunai.
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => setQrisFailed(false)}
                                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-900 hover:bg-slate-50"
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
                      <div className="mt-3 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                        <Wallet className="h-5 w-5 shrink-0 text-[#8a6d0b]" aria-hidden="true" />
                        <span>
                          Tempelkan kartu <b>Flazz / TapCash / Brizzi / Mandiri E-Money</b> pada reader terminal untuk mendebit <b className="tabular-nums text-slate-950">{rupiah(totalPrice)}</b> [Simulasi].
                        </span>
                      </div>
                    )}

                    {paymentMethod === "Tunai" && (
                      <div className="mt-3 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                        <div>
                          <label htmlFor="sub-cash" className="mb-1 block text-xs font-semibold text-slate-700">
                            Uang Tunai Diterima (Rp)
                          </label>
                          <input
                            id="sub-cash"
                            type="text"
                            inputMode="numeric"
                            className="vp-input vp-num"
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
                              className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 tabular-nums"
                            >
                              {nom === totalPrice ? `Pas (${rupiah(nom)})` : rupiah(nom)}
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-xs">
                          <span className="font-semibold text-slate-700">Kembalian:</span>
                          <span
                            className={cn(
                              "text-sm font-bold tabular-nums",
                              cashChange >= 0 ? "text-emerald-800" : "text-red-700"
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
                      className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-900"
                    >
                      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{formError}</span>
                    </div>
                  )}
                </>
              )}

              {step === 3 && (
                <div className="space-y-4">
                  <div className="flex items-start gap-2.5 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-950">
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-700" aria-hidden="true" />
                    <div>
                      <b>Langganan Aktif!</b> Kartu akses{" "}
                      <span className="font-mono font-bold">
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
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-900 hover:bg-slate-50"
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

            {/* Footer Action Bar */}
            <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
              {step === 1 && (
                <>
                  <div className="text-xs text-slate-600 tabular-nums">
                    Total: <b className="text-sm text-slate-950">{rupiah(totalPrice)}</b>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#E2BD45] px-5 text-sm font-bold text-[#0F172A] hover:bg-[#d4ac2b]"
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
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-800 hover:bg-slate-100"
                  >
                    <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Kembali</span>
                  </button>
                  <button
                    type="button"
                    disabled={qrisFailed || !isCashSufficient || !plateOk || !nameOk}
                    onClick={handleConfirmPayment}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#047857] px-4 text-sm font-bold text-white hover:bg-[#065f46] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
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
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-900 hover:bg-slate-100"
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
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] px-4 text-xs font-bold text-white hover:bg-slate-800"
                    >
                      <span>Buka Portal Penghuni</span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </button>
                  )}
                </>
              )}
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
    activeResident = null,
  } = props;
  const dialogKey = `${initialPlanKey}-${initialPeriodKey}-${activeResident?.id || "guest"}`;

  return (
    <AnimatePresence>
      {open ? <SubscriptionCheckoutDialog key={dialogKey} {...props} /> : null}
    </AnimatePresence>
  );
};

export const SubscriptionScreen = SubscriptionCheckoutModal;
export default SubscriptionCheckoutModal;
