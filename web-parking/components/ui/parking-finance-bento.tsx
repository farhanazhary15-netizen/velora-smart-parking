"use client";

import * as React from "react";
import { useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Download,
  Receipt,
  Server,
  SlidersHorizontal,
  Table2,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { sanitizeCsvCell } from "../../lib/velora/security";
import {
  computeFinancialModel,
  ROI_DEFAULTS,
  rupiah,
  rupiahShort,
} from "../../lib/velora/selectors";

export type FinancialScenario = "conservative" | "realistic" | "optimistic";
export type HorizonOption = "12 Bln" | "24 Bln" | "36 Bln";

export interface RoiPresetItem {
  id: string;
  label: string;
  sub: string;
  values: Record<string, number>;
}

export interface ParkingFinanceBentoProps {
  roiInput: Record<string, number>;
  onChangeRoiInput: (
    updater:
      | Record<string, number>
      | ((prev: Record<string, number>) => Record<string, number>)
  ) => void;
  presets?: RoiPresetItem[];
  now?: number;
  className?: string;
}

interface DailyPoint {
  dayOffset: number;
  dayNumber: number;
  revenue: number;
  cars: number;
  deltaPct: number;
}

interface TimelinePoint {
  month: number;
  cumulativeGrossProfit: number;
  cumulativeTotalOutflow: number;
  cumulativeNetCashflow: number;
}

interface FinancialModelResult {
  scenario: FinancialScenario;
  scenarioMultiplier: number;
  totalSlots: number;
  capex: {
    sensors: number;
    gateways: number;
    gates: number;
    bollards: number;
    hardware: number;
    install: number;
    totalCapex: number;
  };
  revenues: {
    memberSubscription: number;
    visitorHourly: number;
    vipBooking: number;
    evCharging: number;
    leakageRecovered: number;
    totalRevenue: number;
  };
  cogs: {
    qrisMdr: number;
    evPlnEnergy: number;
    cloudTelemetry: number;
    totalCogs: number;
  };
  grossProfit: number;
  grossMarginPct: number;
  opex: {
    saasLicense: number;
    operatorPayroll: number;
    maintenanceReserve: number;
    facilityFixed: number;
    totalOpex: number;
  };
  staffSaving: number;
  netOperatingProfit: number;
  netBenefitWithSaving: number;
  operatingMarginPct: number;
  paybackMonths: number | null;
  bepMonth: number | null;
  bepDailyCars: number;
  projectedDailyCars: number;
  arps: number;
  roi3yPct: number;
  timeline: TimelinePoint[];
  daily30: DailyPoint[];
  comparison: {
    manual: { revenue: number; cogs: number; opex: number; netProfit: number };
    velora: { revenue: number; cogs: number; opex: number; netProfit: number };
    monthlyNetDelta: number;
  };
}

interface ScaleCardItem {
  id: string;
  label: string;
  passCode: string;
  scaleDetail: string;
  totalSlots: number;
  color: string;
  color2: string;
  ink: string;
  values: Record<string, number>;
}

const GOLD = "#E2BD45";
const GOLD_DEEP = "#C9A227";
const GOLD_TEXT = "#9A7406";
const EMERALD_TEXT = "#047857";
const EMERALD_SEG = "#059669";
const RED_TEXT = "#DC2626";

const SLIDER_CONTROLS: Array<{
  key: keyof typeof ROI_DEFAULTS;
  label: string;
  min: number;
  max: number;
  step: number;
  format: "count" | "currency" | "percent";
}> = [
  { key: "carSlots", label: "Slot Mobil Gedung", min: 50, max: 1000, step: 10, format: "count" },
  { key: "motoSlots", label: "Slot Motor Gedung", min: 50, max: 1500, step: 10, format: "count" },
  { key: "visitorDailyCars", label: "Tamu Mobil / Hari", min: 20, max: 600, step: 10, format: "count" },
  { key: "avgVisitorFee", label: "Tarif Rata-rata Tamu", min: 5000, max: 30000, step: 1000, format: "currency" },
  { key: "leakagePct", label: "Kebocoran Terselamatkan", min: 5, max: 30, step: 1, format: "percent" },
  { key: "qrisSharePct", label: "Porsi Cashless QRIS", min: 30, max: 100, step: 5, format: "percent" },
  { key: "evDailySessions", label: "Sesi EV Charger / Hari", min: 0, max: 60, step: 2, format: "count" },
  { key: "premiumSubsCount", label: "Member Smart Bollard", min: 0, max: 250, step: 5, format: "count" },
];

const SCENARIO_PILLS: Array<{ id: FinancialScenario; text: string }> = [
  { id: "conservative", text: "Konservatif" },
  { id: "realistic", text: "Realistis" },
  { id: "optimistic", text: "Optimis" },
];

const HORIZON_OPTIONS: HorizonOption[] = ["12 Bln", "24 Bln", "36 Bln"];
const HORIZON_MAP: Record<HorizonOption, number> = {
  "12 Bln": 12,
  "24 Bln": 24,
  "36 Bln": 36,
};

const DEFAULT_SCALE_PRESETS: RoiPresetItem[] = [
  {
    id: "scale-boutique",
    label: "Boutique Tower",
    sub: "120 Mobil + 80 Motor • 2 Gate",
    values: { carSlots: 120, motoSlots: 80, gateLanes: 2, visitorDailyCars: 70 },
  },
  {
    id: "scale-mid",
    label: "Apartemen Menengah",
    sub: "250 Mobil + 200 Motor • 2 Gate",
    values: { carSlots: 250, motoSlots: 200, gateLanes: 2, visitorDailyCars: 140 },
  },
  {
    id: "scale-campus",
    label: "Mixed-Use & Kampus",
    sub: "500 Mobil + 700 Motor • 4 Gate",
    values: { carSlots: 500, motoSlots: 700, gateLanes: 4, visitorDailyCars: 340 },
  },
];

const CARD_PALETTES = [
  { color: "#DBEAFE", color2: "#93C5FD", ink: "#0F172A" },
  { color: "#D1FAE5", color2: "#6EE7B7", ink: "#0F172A" },
  { color: "#FEF08A", color2: GOLD, ink: "#0F172A" },
];

function smoothPath(pts: ReadonlyArray<readonly [number, number]>) {
  return pts
    .map(([x, y], i) => {
      if (i === 0) return `M ${x.toFixed(1)} ${y.toFixed(1)}`;
      const [px, py] = pts[i - 1];
      const m = (px + x) / 2;
      return `C ${m.toFixed(1)} ${py.toFixed(1)}, ${m.toFixed(1)} ${y.toFixed(1)}, ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

function WhiteTile({
  title,
  action,
  className,
  children,
}: {
  title?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "relative flex min-w-0 flex-col overflow-hidden rounded-[26px] border border-slate-200 bg-white p-5 text-[#0F172A] shadow-sm transition-shadow hover:shadow-md",
        className
      )}
    >
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {title && (
            <h3 className="text-[13px] font-semibold text-slate-600">{title}</h3>
          )}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

function WhitePills<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: Array<{ id: T; text: string }>;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex flex-wrap rounded-full border border-slate-200 bg-slate-100 p-0.5"
    >
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.id)}
            className={cn(
              "min-h-[32px] rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold transition-all duration-150 whitespace-nowrap active:translate-y-px active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A]",
              active
                ? "bg-[#0F172A] text-white shadow-[0_2px_0_#020617,0_4px_10px_rgba(15,23,42,0.18)]"
                : "text-slate-700 hover:bg-white/70 hover:text-slate-950"
            )}
          >
            {o.text}
          </button>
        );
      })}
    </div>
  );
}

function PassChipSvg() {
  return (
    <svg width="26" height="20" viewBox="0 0 26 20" aria-hidden="true">
      <rect
        x="0.5"
        y="0.5"
        width="25"
        height="19"
        rx="4.5"
        fill="#FFFBEB"
        stroke="#8A6D0B"
        strokeOpacity="0.65"
      />
      <path
        d="M0.5 7h7.5v6H0.5M25.5 7H18v6h7.5M8 0.5v19M18 0.5v19M8 10h10"
        fill="none"
        stroke="#8A6D0B"
        strokeOpacity="0.6"
        strokeWidth="0.9"
      />
    </svg>
  );
}

export function ParkingFinanceBento({
  roiInput,
  onChangeRoiInput,
  presets,
  now,
  className,
}: ParkingFinanceBentoProps) {
  const uid = React.useId().replace(/:/g, "");
  const shouldReduceMotion = useReducedMotion();

  const [scenario, setScenario] = React.useState<FinancialScenario>("realistic");
  const [horizon, setHorizon] = React.useState<HorizonOption>("36 Bln");
  const [allocTab, setAllocTab] = React.useState<"Revenue" | "Biaya">("Revenue");
  const [hoverDayIdx, setHoverDayIdx] = React.useState<number | null>(null);
  const [hoverAllocIdx, setHoverAllocIdx] = React.useState<number | null>(null);
  const [scrubMonthIdx, setScrubMonthIdx] = React.useState<number | null>(null);
  const [showParamsDrawer, setShowParamsDrawer] = React.useState(false);
  const [showTableDrawer, setShowTableDrawer] = React.useState(false);
  const [glare, setGlare] = React.useState(32);

  const safeInput = React.useMemo(
    () => ({ ...ROI_DEFAULTS, ...(roiInput || {}) }),
    [roiInput]
  );

  const horizonMonths = HORIZON_MAP[horizon];
  const model = React.useMemo(
    () => computeFinancialModel(safeInput, scenario, horizonMonths) as FinancialModelResult,
    [safeInput, scenario, horizonMonths]
  );

  // Petakan preset skala gedung menjadi 3 kartu bertumpuk interaktif (tanpa data kartu kredit)
  const scaleCards = React.useMemo<ScaleCardItem[]>(() => {
    const source = presets && presets.length >= 3 ? presets.slice(0, 3) : DEFAULT_SCALE_PRESETS;
    return source.map((p, idx) => {
      const cars = Number(p.values.carSlots ?? ROI_DEFAULTS.carSlots);
      const motos = Number(p.values.motoSlots ?? ROI_DEFAULTS.motoSlots);
      const total = cars + motos;
      const gates = Number(p.values.gateLanes ?? ROI_DEFAULTS.gateLanes);
      const pal = CARD_PALETTES[idx % CARD_PALETTES.length];
      return {
        id: p.id,
        label: p.label,
        passCode: `VLR-${String(total).padStart(4, "0")}`,
        scaleDetail: `${cars} Mobil + ${motos} Motor · ${gates} Gate`,
        totalSlots: total,
        color: pal.color,
        color2: pal.color2,
        ink: pal.ink,
        values: p.values,
      };
    });
  }, [presets]);

  const [frontCardId, setFrontCardId] = React.useState<string | null>(null);
  const cardOrder = React.useMemo(() => {
    const matchingIdx = scaleCards.findIndex(
      (c) =>
        c.values.carSlots === safeInput.carSlots &&
        c.values.motoSlots === safeInput.motoSlots
    );
    const activeId =
      frontCardId && scaleCards.some((c) => c.id === frontCardId)
        ? frontCardId
        : matchingIdx >= 0
          ? scaleCards[matchingIdx].id
          : scaleCards[scaleCards.length - 1].id;
    return [
      ...scaleCards.filter((c) => c.id !== activeId),
      ...scaleCards.filter((c) => c.id === activeId),
    ];
  }, [scaleCards, frontCardId, safeInput.carSlots, safeInput.motoSlots]);

  const frontCard = cardOrder[cardOrder.length - 1];

  const handleFieldChange = (
    key: keyof typeof ROI_DEFAULTS,
    rawVal: string,
    min: number,
    max: number
  ) => {
    const parsed = Number(rawVal);
    const clamped = Number.isFinite(parsed)
      ? Math.max(min, Math.min(max, parsed))
      : min;
    onChangeRoiInput((prev) => ({ ...prev, [key]: clamped }));
  };

  // Ekspor CSV P&L & BEP disanitasi via sanitizeCsvCell()
  const handleExportFinanceCsv = () => {
    const stamp = now ? new Date(now).toISOString().slice(0, 10) : "simulasi";
    const rows = [
      ["Kategori", "Komponen", "Keterangan", "Nilai_Rp"],
      ["REVENUE", "Langganan Member (MRR)", `${safeInput.baseMemberCount} Basic + Member Dedicated`, model.revenues.memberSubscription],
      ["REVENUE", "Tarif Parkir Tamu Progresif", `${model.projectedDailyCars} mobil/hari x 30 hari`, model.revenues.visitorHourly],
      ["REVENUE", "Booking Slot VIP & Bollard", `${safeInput.vipDailyBookings} booking/hari`, model.revenues.vipBooking],
      ["REVENUE", "EV Charging & Idle Fee", `${safeInput.evDailySessions} sesi/hari x ${safeInput.evAvgKwh} kWh`, model.revenues.evCharging],
      ["REVENUE", "Pemulihan Kebocoran Kasir", `${safeInput.leakagePct}% dari omzet tamu`, model.revenues.leakageRecovered],
      ["REVENUE_TOTAL", "Total Pendapatan Bulanan", `Skenario ${scenario}`, model.revenues.totalRevenue],
      ["COGS", "MDR Payment Gateway QRIS", `${safeInput.qrisMdrPct}% x ${safeInput.qrisSharePct}% omzet`, -model.cogs.qrisMdr],
      ["COGS", "HPP Listrik PLN EV Charger", `Rp ${safeInput.evPlnCostPerKwh}/kWh`, -model.cogs.evPlnEnergy],
      ["COGS", "Cloud & Storage Telemetri/ANPR", `${model.totalSlots} slot x Rp ${safeInput.cloudVarPerSlot}`, -model.cogs.cloudTelemetry],
      ["GROSS_PROFIT", "Laba Kotor (Gross Profit)", `Gross Margin ${model.grossMarginPct.toFixed(1)}%`, model.grossProfit],
      ["OPEX", "Lisensi SaaS Platform", `${model.totalSlots} slot x Rp ${safeInput.saasPerSlot}`, -model.opex.saasLicense],
      ["OPEX", "Gaji Operator Control Center", `${safeInput.operatorCount} personil`, -model.opex.operatorPayroll],
      ["OPEX", "Cadangan Sparepart & Maintenance", "1.5% CAPEX / tahun", -model.opex.maintenanceReserve],
      ["OPEX", "Internet Fiber & Listrik Gate", "Biaya tetap bulanan", -model.opex.facilityFixed],
      ["EBITDA", "Net Operating Profit / Bulan", `Margin ${model.operatingMarginPct.toFixed(1)}%`, model.netOperatingProfit],
      ["SAVING", "Efisiensi Shift Kasir Manual", `${safeInput.staffSaved} shift kasir dihemat`, model.staffSaving],
      ["CAPEX", "Total Investasi Awal (CAPEX)", `${model.totalSlots} slot + ${safeInput.gateLanes} lajur gate`, model.capex.totalCapex],
      ["BEP", "Payback Period (Bulan)", model.paybackMonths !== null ? `${model.paybackMonths} bulan` : "N/A", model.bepMonth ?? 0],
      ["BEP_VOLUME", "BEP Volume Harian (Mobil/Hari)", `Target ${model.projectedDailyCars} mobil/hari`, model.bepDailyCars],
    ];
    const csv = rows.map((r) => r.map(sanitizeCsvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Velora_Park_Analisis_Keuangan_BEP_${stamp}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // 1. Hero 30-day bars
  const dailyMaxAbs = React.useMemo(
    () => Math.max(...model.daily30.map((d) => Math.abs(d.deltaPct)), 4),
    [model.daily30]
  );

  // 2. Margin gauge needle angle (-90..90 deg)
  const marginRatio = Math.max(0, Math.min(1, model.grossMarginPct / 100));
  const gaugeRadius = 62;
  const gaugeArcLen = Math.PI * gaugeRadius;
  const gaugeAngle = -90 + marginRatio * 180;

  // 3. Chart geometry (Cumulative Gross Profit vs CAPEX + Cumulative Outflow)
  const W = 640;
  const H = 220;
  const tl = model.timeline;
  const chartMax = Math.max(
    1,
    ...tl.map((p) => Math.max(p.cumulativeGrossProfit, p.cumulativeTotalOutflow))
  );
  const chartMin = Math.min(
    0,
    ...tl.map((p) => Math.min(p.cumulativeGrossProfit, p.cumulativeTotalOutflow))
  );
  const yChart = (val: number) =>
    H - 18 - ((val - chartMin) / Math.max(1, chartMax - chartMin)) * (H - 36);
  const ptsProfit = tl.map(
    (p, idx) =>
      [(idx / Math.max(1, tl.length - 1)) * W, yChart(p.cumulativeGrossProfit)] as const
  );
  const ptsOutflow = tl.map(
    (p, idx) =>
      [(idx / Math.max(1, tl.length - 1)) * W, yChart(p.cumulativeTotalOutflow)] as const
  );
  const pathProfit = smoothPath(ptsProfit);
  const pathOutflow = smoothPath(ptsOutflow);
  const activeChartIdx =
    scrubMonthIdx !== null
      ? Math.max(0, Math.min(tl.length - 1, scrubMonthIdx))
      : tl.length - 1;
  const activePoint = tl[activeChartIdx];
  const chartLeftPct = `${(ptsProfit[activeChartIdx][0] / W) * 100}%`;

  const chartAxisLabels =
    horizon === "12 Bln"
      ? ["Bln 1", "Bln 3", "Bln 6", "Bln 9", "Bln 12"]
      : horizon === "24 Bln"
        ? ["Bln 1", "Bln 6", "Bln 12", "Bln 18", "Bln 24"]
        : ["Bln 1", "Bln 9", "Bln 18", "Bln 27", "Bln 36"];

  // 4. Allocation segmented bar
  const revenueSegments = [
    { label: "Member", amount: model.revenues.memberSubscription, color: GOLD_DEEP },
    { label: "Tamu", amount: model.revenues.visitorHourly, color: EMERALD_SEG },
    { label: "Anti-Bocor", amount: model.revenues.leakageRecovered, color: "#2563EB" },
    { label: "EV", amount: model.revenues.evCharging, color: "#7C3AED" },
    { label: "VIP", amount: model.revenues.vipBooking, color: "#475569" },
  ];
  const costSegments = [
    { label: "Operator", amount: model.opex.operatorPayroll, color: "#7C3AED" },
    { label: "PLN EV", amount: model.cogs.evPlnEnergy, color: "#2563EB" },
    { label: "SaaS", amount: model.opex.saasLicense, color: GOLD_DEEP },
    { label: "Fasilitas", amount: model.opex.facilityFixed, color: "#475569" },
    { label: "MDR+Cloud", amount: model.cogs.qrisMdr + model.cogs.cloudTelemetry, color: RED_TEXT },
  ];
  const activeSegments = allocTab === "Revenue" ? revenueSegments : costSegments;
  const allocTotal = Math.max(
    1,
    activeSegments.reduce((sum, s) => sum + s.amount, 0)
  );

  // 5. BEP Volume range indicator
  const rangeLo = 0;
  const rangeTargetMax = Math.max(model.bepDailyCars * 1.9, model.projectedDailyCars * 1.35, 100);
  const posPct = (v: number) =>
    Math.max(4, Math.min(96, ((v - rangeLo) / Math.max(1, rangeTargetMax - rangeLo)) * 100));
  const optimalLo = model.bepDailyCars;
  const optimalHi = rangeTargetMax * 0.88;
  const aboveBep = model.projectedDailyCars >= model.bepDailyCars;

  // 6. 42 deterministic traffic cycle bars
  const cycleBars = React.useMemo(() => {
    const baseOcc = Math.max(0.32, Math.min(0.88, safeInput.visitorDailyCars / 420));
    const leakBoost = safeInput.leakagePct / 100;
    return Array.from({ length: 42 }, (_, i) => {
      const wave =
        0.5 +
        0.32 * Math.sin(i * 0.55 + baseOcc * 3) +
        0.18 * Math.cos(i * 0.27 + leakBoost * 5);
      const fill = Math.max(0.28, Math.min(1, 0.35 + wave * 0.65 * model.scenarioMultiplier * 0.9));
      return { idx: i, fill };
    });
  }, [safeInput.visitorDailyCars, safeInput.leakagePct, model.scenarioMultiplier]);

  const bepProgressPct = model.bepMonth
    ? Math.max(12, Math.min(100, Math.round((1 - (model.bepMonth - 1) / 36) * 100)))
    : 15;
  const lastTimelinePoint = tl[tl.length - 1];
  const miniBarScales = [0.46, 0.54, 0.5, 0.64, 0.61, 0.75, 0.72, 0.85, 0.82, 1];

  return (
    <div
      className={cn(
        "w-full rounded-[30px] border border-slate-200 bg-[#F8FAFC] p-4 sm:p-6 text-[#0F172A] shadow-sm",
        className
      )}
    >
      {/* Top Bar */}
      <nav
        className="mb-4 flex flex-wrap items-center justify-between gap-2.5 px-0.5"
        aria-label="Navigasi Model Keuangan B2B"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-amber-300 bg-[#FFFBEB] px-3 py-1 text-[11px] font-bold text-[#78350F]">
            [Simulasi Proyeksi B2B]
          </span>
          <button
            type="button"
            onClick={() => setShowParamsDrawer((v) => !v)}
            className={cn(
              "inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 active:translate-y-0.5 active:scale-[0.97]",
              showParamsDrawer
                ? "vp-pop-gold border-[#C9A227] bg-[#E2BD45] text-[#0F172A]"
                : "border-slate-300 bg-white text-slate-800 shadow-[0_2px_0_#cbd5e1] hover:-translate-y-0.5 hover:bg-slate-50"
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Parameter (8 Slider)</span>
          </button>
          <button
            type="button"
            onClick={() => setShowTableDrawer((v) => !v)}
            className={cn(
              "inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 active:translate-y-0.5 active:scale-[0.97]",
              showTableDrawer
                ? "vp-pop-gold border-[#C9A227] bg-[#E2BD45] text-[#0F172A]"
                : "border-slate-300 bg-white text-slate-800 shadow-[0_2px_0_#cbd5e1] hover:-translate-y-0.5 hover:bg-slate-50"
            )}
          >
            <Table2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Tabel P&amp;L &amp; CAPEX</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="flex min-h-[36px] items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-800 tabular-nums shadow-xs">
            <span
              className="size-2 rounded-full shrink-0"
              style={{ background: GOLD_DEEP }}
              aria-hidden="true"
            />
            {model.totalSlots} Slot · {safeInput.gateLanes} Gate
          </span>
          <span className="inline-flex min-h-[36px] items-center rounded-full bg-[#0F172A] px-3.5 py-1 font-mono text-xs font-semibold text-[#E2BD45]">
            velora.finance
          </span>
        </div>
      </nav>

      {/* Collapsible 8-Slider Parameter Drawer */}
      {showParamsDrawer && (
        <div className="mb-4 rounded-[24px] border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-[#0F172A]">
                Variabel Asumsi Operasional &amp; Tarif [Simulasi]
              </h4>
              <p className="text-xs text-slate-600">
                Ubah jumlah slot, trafik tamu harian, porsi QRIS, dan sesi EV untuk menguji BEP seketika.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 tabular-nums">
              Manual:{" "}
              <span className="font-semibold text-[#DC2626]">
                {rupiahShort(model.comparison.manual.netProfit)}/bln
              </span>{" "}
              vs Velora:{" "}
              <span className="font-bold text-[#047857]">
                {rupiahShort(model.comparison.velora.netProfit)}/bln
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {SLIDER_CONTROLS.map((ctrl) => {
              const val = Number(safeInput[ctrl.key] ?? ctrl.min);
              const formatted =
                ctrl.format === "currency"
                  ? rupiahShort(val)
                  : ctrl.format === "percent"
                    ? `${val}%`
                    : `${val}`;
              return (
                <div
                  key={ctrl.key}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/80 p-3"
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                    <label
                      htmlFor={`bento-white-${ctrl.key}`}
                      className="font-semibold text-slate-700"
                    >
                      {ctrl.label}
                    </label>
                    <span className="font-mono font-bold text-[#8A6D0B] tabular-nums">
                      {formatted}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      id={`bento-white-${ctrl.key}`}
                      type="range"
                      min={ctrl.min}
                      max={ctrl.max}
                      step={ctrl.step}
                      value={val}
                      onChange={(e) =>
                        handleFieldChange(ctrl.key, e.target.value, ctrl.min, ctrl.max)
                      }
                      className="w-full accent-[#C9A227] cursor-pointer"
                    />
                    <input
                      type="number"
                      aria-label={`Angka ${ctrl.label}`}
                      min={ctrl.min}
                      max={ctrl.max}
                      step={ctrl.step}
                      value={val}
                      onChange={(e) =>
                        handleFieldChange(ctrl.key, e.target.value, ctrl.min, ctrl.max)
                      }
                      className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs font-semibold text-[#0F172A] tabular-nums"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== 9-TILE CLEAN WHITE BENTO GRID ==================== */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* TILE 1: Hero Greeting, Net Operating Profit & 30-Day Interactive Strip */}
        <WhiteTile className="sm:col-span-2 lg:col-span-2 lg:col-start-1 lg:row-start-1">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[26px] sm:text-[32px] font-semibold leading-[1.1] tracking-[-0.03em] text-[#0F172A]">
                Halo, <span style={{ color: GOLD_TEXT }}>Pengelola</span>
              </p>
              <p className="mt-1.5 text-sm text-slate-600">
                Arus kas bersih &amp; performa 30 hari gedung [Simulasi].
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-medium text-slate-600">Net Operating Profit / Bln</p>
              <p className="mt-1 font-mono text-[28px] sm:text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-[#0F172A]">
                {rupiah(model.netOperatingProfit)}
              </p>
              <p className="mt-1.5 font-mono text-xs tabular-nums">
                <span
                  className="font-semibold"
                  style={{ color: model.comparison.monthlyNetDelta >= 0 ? EMERALD_TEXT : RED_TEXT }}
                >
                  {model.comparison.monthlyNetDelta >= 0 ? "+" : "−"}
                  {rupiahShort(Math.abs(model.comparison.monthlyNetDelta))} vs manual
                </span>
                <span className="text-slate-600">
                  {" "}
                  · Margin {model.operatingMarginPct.toFixed(1)}%
                </span>
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-1 flex-col">
            <div
              className="flex flex-1 items-end gap-[3px]"
              style={{ height: 68 }}
              onPointerLeave={() => setHoverDayIdx(null)}
            >
              {model.daily30.map((d, i) => {
                const maxRev = Math.max(1, model.daily30.reduce((m, x) => Math.max(m, x.revenue), 1));
                const hPct = Math.max(18, Math.min(100, (d.revenue / maxRev) * 100));
                const positive = d.deltaPct >= 0;
                const activeHover = hoverDayIdx === i;
                const barOpacity =
                  hoverDayIdx === null
                    ? 0.45 + (Math.abs(d.deltaPct) / dailyMaxAbs) * 0.55
                    : activeHover
                      ? 1
                      : 0.25;
                return (
                  <button
                    key={d.dayNumber}
                    type="button"
                    onPointerEnter={() => setHoverDayIdx(i)}
                    onFocus={() => setHoverDayIdx(i)}
                    onBlur={() => setHoverDayIdx(null)}
                    aria-label={`Hari ${d.dayNumber}: ${rupiah(d.revenue)}`}
                    className="relative flex-1 rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A]"
                    style={{
                      height: `${hPct}%`,
                      background: positive ? GOLD_DEEP : RED_TEXT,
                      opacity: Math.min(1, barOpacity),
                      transform: activeHover && !shouldReduceMotion ? "scaleY(1.06)" : "scaleY(1)",
                      transformOrigin: "bottom",
                      transition: shouldReduceMotion
                        ? "none"
                        : "transform 180ms ease, opacity 180ms ease",
                    }}
                  />
                );
              })}
            </div>
            <div className="mt-2.5 flex items-center justify-between font-mono text-[11px] text-slate-600">
              <span>Hari 1</span>
              <span className="font-semibold text-[#0F172A] tabular-nums" aria-live="polite">
                {hoverDayIdx !== null
                  ? `H-${model.daily30[hoverDayIdx].dayNumber} · ${rupiah(model.daily30[hoverDayIdx].revenue)} (${model.daily30[hoverDayIdx].deltaPct >= 0 ? "+" : "−"}${Math.abs(model.daily30[hoverDayIdx].deltaPct).toFixed(1)}%)`
                  : `Proyeksi ${model.projectedDailyCars} mobil/hari`}
              </span>
              <span>Hari 30</span>
            </div>
          </div>
        </WhiteTile>

        {/* TILE 2: Fanned Stack of 3 Property Scale Cards (Clean White Dock, Zero Backdrop Blur) */}
        <WhiteTile
          title={
            <span>
              Skala Gedung <sup className="font-mono text-[10px]">{scaleCards.length}</sup>
            </span>
          }
          className="lg:col-start-3 lg:row-start-1"
        >
          <div
            className="relative -mx-5 -mb-5 flex flex-1 flex-col justify-end overflow-hidden pt-1"
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              if (r.width > 0) setGlare(((e.clientX - r.left) / r.width) * 100);
            }}
            onPointerLeave={() => setGlare(32)}
          >
            <div className="relative" style={{ minHeight: 196 }}>
              {cardOrder.map((c, pos) => {
                const fromFront = cardOrder.length - 1 - pos;
                const isFront = fromFront === 0;
                const yOffset = (cardOrder.length - 1 - fromFront) * 44;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setFrontCardId(c.id);
                      onChangeRoiInput((prev) => ({ ...prev, ...c.values }));
                    }}
                    aria-label={`Preset ${c.label} (${c.scaleDetail})${isFront ? ", aktif" : ", pilih preset"}`}
                    aria-pressed={isFront}
                    className="group absolute left-1/2 top-0 block w-[calc(100%-32px)] max-w-[300px] rounded-[12px] p-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A]"
                    style={{
                      zIndex: pos + 1,
                      transform: `translateX(-50%) translateY(${yOffset}px) scale(${1 - fromFront * 0.055})`,
                      transformOrigin: "top center",
                      color: c.ink,
                      boxShadow: "0 -6px 20px -10px rgba(15, 23, 42, 0.25)",
                      transition: shouldReduceMotion
                        ? "none"
                        : "transform 480ms cubic-bezier(0.22, 1, 0.36, 1)",
                      cursor: isFront ? "default" : "pointer",
                    }}
                  >
                    <span className="relative block w-full" style={{ paddingTop: "63.08%" }}>
                      <span className="absolute inset-0 block overflow-hidden rounded-[12px]">
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 rounded-[12px]"
                          style={{
                            backgroundImage: [
                              "linear-gradient(180deg, rgba(255,255,255,0.35) 0%, transparent 36%)",
                              `radial-gradient(110% 90% at 100% 0%, ${c.color2} 0%, transparent 60%)`,
                              `linear-gradient(135deg, ${c.color} 0%, ${c.color2} 100%)`,
                            ].join(", "),
                            boxShadow:
                              "inset 0 1px 0 rgba(255,255,255,0.7), inset 0 0 0 1px rgba(15,23,42,0.18)",
                          }}
                        />
                        {!shouldReduceMotion && (
                          <span
                            aria-hidden="true"
                            className="absolute inset-0"
                            style={{
                              backgroundImage:
                                "linear-gradient(115deg, transparent 20%, rgba(255,255,255,0.45) 48%, transparent 76%)",
                              transform: `translateX(${((glare + fromFront * 12) - 50) * 0.6}%)`,
                              transition: "transform 350ms ease",
                            }}
                          />
                        )}
                        <span className="relative flex items-center justify-between gap-2 px-4 pt-3.5">
                          <span className="flex min-w-0 items-center gap-2">
                            <PassChipSvg />
                            <span className="truncate text-[13px] font-bold tracking-tight">
                              {c.label}
                            </span>
                          </span>
                          <span className="shrink-0 font-mono text-[11px] font-bold tabular-nums">
                            {c.passCode}
                          </span>
                        </span>
                        <span className="relative mt-2 block px-4 text-[11px] font-semibold">
                          {c.totalSlots} total slot
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Solid Clean White/Slate Dock Panel */}
            <div
              className="relative z-10 flex shrink-0 items-end justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 pb-4 pt-3"
              aria-live="polite"
            >
              <div className="min-w-0">
                <p className="truncate font-mono text-[13px] font-bold tabular-nums text-[#0F172A]">
                  {frontCard.passCode} · {frontCard.label}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-slate-600">
                  {frontCard.scaleDetail}
                </p>
              </div>
              <p className="shrink-0 font-mono text-[13px] font-bold tabular-nums text-[#8A6D0B]">
                {rupiahShort(model.netOperatingProfit)}/bln
              </p>
            </div>
          </div>
        </WhiteTile>

        {/* TILE 3: Semicircular Gross Margin & Scenario Gauge */}
        <WhiteTile
          title="Gross Margin"
          className="lg:col-start-4 lg:row-start-1"
          action={<span className="font-mono text-[11px] text-slate-600">simulasi</span>}
        >
          <div className="flex flex-1 flex-col items-center justify-center">
            <div className="relative" style={{ width: 150, height: 86 }}>
              <svg width="150" height="86" viewBox="0 0 150 86" aria-hidden="true">
                <path
                  d="M 13 78 A 62 62 0 0 1 137 78"
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="10"
                  strokeLinecap="round"
                />
                <path
                  d="M 13 78 A 62 62 0 0 1 137 78"
                  fill="none"
                  stroke={GOLD_DEEP}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={gaugeArcLen}
                  strokeDashoffset={gaugeArcLen * (1 - marginRatio)}
                />
                <g
                  style={{
                    transform: `rotate(${gaugeAngle}deg)`,
                    transformOrigin: "75px 78px",
                    transition: shouldReduceMotion
                      ? "none"
                      : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
                  }}
                >
                  <line
                    x1="75"
                    y1="78"
                    x2="75"
                    y2="30"
                    stroke="#0F172A"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                </g>
                <circle cx="75" cy="78" r="5" fill="#0F172A" />
              </svg>
            </div>
            <p className="mt-2 font-mono text-[26px] font-bold leading-none tabular-nums text-[#0F172A]">
              {model.grossMarginPct.toFixed(1)}
              <span className="text-sm font-semibold text-slate-600">%</span>
            </p>
            <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-600">
              COGS {rupiahShort(model.cogs.totalCogs)} / bln
            </p>
          </div>
          <div className="mt-4 flex justify-center">
            <WhitePills
              label="Pilih skenario proyeksi"
              value={scenario}
              options={SCENARIO_PILLS}
              onChange={setScenario}
            />
          </div>
        </WhiteTile>

        {/* TILE 4: Cumulative Gross Profit vs Investment BEP Dual Chart */}
        <WhiteTile
          title="Kumulatif Gross Profit vs Total Investasi (BEP)"
          className="sm:col-span-2 lg:col-span-2 lg:col-start-1 lg:row-span-2 lg:row-start-2"
          action={
            <WhitePills
              label="Pilih horizon proyeksi"
              value={horizon}
              options={HORIZON_OPTIONS.map((h) => ({ id: h, text: h }))}
              onChange={setHorizon}
            />
          }
        >
          <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
            <div>
              <p className="flex items-center gap-2 text-xs font-medium text-slate-600">
                <span
                  className="h-[3px] w-4 rounded-full"
                  style={{ background: GOLD_TEXT }}
                  aria-hidden="true"
                />
                Gross Profit Kumulatif
              </p>
              <p className="mt-1 font-mono text-[20px] font-bold tabular-nums text-[#0F172A]">
                {rupiah(activePoint.cumulativeGrossProfit)}
              </p>
            </div>
            <div>
              <p className="flex items-center gap-2 text-xs font-medium text-slate-600">
                <span
                  className="h-0 w-4 border-t-2 border-dashed border-slate-500"
                  aria-hidden="true"
                />
                CAPEX + Kumulatif OPEX
              </p>
              <p className="mt-1 font-mono text-[20px] font-semibold tabular-nums text-slate-700">
                {rupiah(activePoint.cumulativeTotalOutflow)}
              </p>
            </div>
            <span
              className="ml-auto rounded-full px-2.5 py-1 font-mono text-[11px] font-bold tabular-nums"
              style={
                model.bepMonth
                  ? { background: GOLD, color: "#0F172A" }
                  : { background: EMERALD_TEXT, color: "#FFFFFF" }
              }
            >
              {model.bepMonth ? `BEP Bln ke-${model.bepMonth}` : `ROI ${Math.round(model.roi3yPct)}%`}
            </span>
          </div>

          <div
            className="relative mt-4 flex-1 touch-pan-y cursor-crosshair"
            style={{ minHeight: 220 }}
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              if (!r.width) return;
              const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
              setScrubMonthIdx(Math.round(ratio * Math.max(1, tl.length - 1)));
            }}
            onPointerLeave={() => setScrubMonthIdx(null)}
            role="img"
            aria-label={`Kurva BEP ${horizon}: Gross Profit ${rupiah(activePoint.cumulativeGrossProfit)} vs Outflow ${rupiah(activePoint.cumulativeTotalOutflow)}`}
          >
            <svg
              viewBox={`0 0 ${W} ${H}`}
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={`${uid}-grad`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor={GOLD} stopOpacity="0.34" />
                  <stop offset="1" stopColor={GOLD} stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[0.25, 0.5, 0.75].map((f) => (
                <line
                  key={f}
                  x1={0}
                  x2={W}
                  y1={H * f}
                  y2={H * f}
                  vectorEffect="non-scaling-stroke"
                  strokeDasharray="1 5"
                  stroke="#CBD5E1"
                />
              ))}
              <path d={`${pathProfit} L ${W} ${H} L 0 ${H} Z`} fill={`url(#${uid}-grad)`} />
              <path
                d={pathOutflow}
                fill="none"
                strokeWidth={1.75}
                strokeDasharray="5 5"
                vectorEffect="non-scaling-stroke"
                stroke="#64748B"
              />
              <path
                d={pathProfit}
                fill="none"
                strokeWidth={2.5}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                stroke={GOLD_TEXT}
              />
            </svg>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-px -translate-x-1/2 bg-slate-400"
              style={{
                left: chartLeftPct,
                opacity: scrubMonthIdx !== null ? 1 : 0,
                transition: shouldReduceMotion ? "none" : "opacity 150ms ease",
              }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-xs"
              style={{
                left: chartLeftPct,
                top: `${(ptsProfit[activeChartIdx][1] / H) * 100}%`,
                background: GOLD_TEXT,
              }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-slate-600"
              style={{
                left: chartLeftPct,
                top: `${(ptsOutflow[activeChartIdx][1] / H) * 100}%`,
                opacity: scrubMonthIdx !== null ? 1 : 0,
              }}
            />
          </div>
          <div className="mt-3 flex items-center justify-between font-mono text-[11px] text-slate-600">
            <span>{chartAxisLabels[0]}</span>
            <span className="font-semibold text-[#8A6D0B] tabular-nums">
              {scrubMonthIdx !== null
                ? `Bulan ke-${activePoint.month} · Kas Bersih ${rupiahShort(activePoint.cumulativeNetCashflow)}`
                : chartAxisLabels.slice(1, -1).join(" · ")}
            </span>
            <span>{chartAxisLabels[chartAxisLabels.length - 1]}</span>
          </div>
        </WhiteTile>

        {/* TILE 5: Allocation Segmented Bar */}
        <WhiteTile
          title="Komposisi Kas"
          className="lg:col-start-3 lg:row-start-2"
          action={
            <WhitePills
              label="Pilih komposisi pendapatan atau biaya"
              value={allocTab}
              options={[
                { id: "Revenue", text: "Revenue" },
                { id: "Biaya", text: "Biaya" },
              ]}
              onChange={setAllocTab}
            />
          }
        >
          <p className="font-mono text-[20px] font-bold tabular-nums text-[#0F172A]">
            {rupiah(allocTotal)}
          </p>
          <div
            className="mt-4 flex h-9 gap-1"
            onPointerLeave={() => setHoverAllocIdx(null)}
          >
            {activeSegments.map((seg, i) => (
              <span
                key={seg.label}
                onPointerEnter={() => setHoverAllocIdx(i)}
                className="rounded-[8px]"
                style={{
                  flexBasis: `${Math.max(4, (seg.amount / allocTotal) * 100)}%`,
                  background: seg.color,
                  opacity: hoverAllocIdx === null || hoverAllocIdx === i ? 1 : 0.3,
                  transition: shouldReduceMotion ? "none" : "opacity 180ms ease",
                }}
                aria-hidden="true"
              />
            ))}
          </div>
          <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2">
            {activeSegments.map((seg, i) => (
              <li
                key={seg.label}
                className="flex items-center justify-between gap-1.5 text-xs"
                onPointerEnter={() => setHoverAllocIdx(i)}
                onPointerLeave={() => setHoverAllocIdx(null)}
              >
                <span className="flex items-center gap-1.5 truncate font-medium text-slate-700">
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ background: seg.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{seg.label}</span>
                </span>
                <span className="font-mono font-semibold tabular-nums text-slate-600">
                  {((seg.amount / allocTotal) * 100).toFixed(0)}%
                </span>
              </li>
            ))}
          </ul>
        </WhiteTile>

        {/* TILE 6: Solid Gold Accent Tall Card (WCAG AA Dark Text #0F172A on #E2BD45) */}
        <section
          className="relative flex min-w-0 flex-col overflow-hidden rounded-[26px] border border-[#C9A227] p-5 shadow-sm lg:col-start-4 lg:row-span-2 lg:row-start-2"
          style={{ background: GOLD, color: "#0F172A" }}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[13px] font-bold text-[#0F172A]">Kelayakan ROI</h3>
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#0F172A]"
              style={{ background: "rgba(15, 23, 42, 0.14)" }}
            >
              {model.bepMonth && model.bepMonth <= 24 ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{model.bepMonth && model.bepMonth <= 24 ? "Layak" : "Pantau"}</span>
            </span>
          </div>

          <p className="mt-5 font-mono text-[46px] font-semibold leading-none tracking-[-0.05em] tabular-nums text-[#0F172A]">
            {Math.round(model.roi3yPct)}
            <span className="text-[22px]">%</span>
          </p>
          <p className="mt-1.5 text-xs font-semibold text-[#1E293B]">
            ROI 36 Bulan · {model.totalSlots} Slot Aktif
          </p>

          <div
            className="mt-5 rounded-2xl p-3"
            style={{ background: "rgba(15, 23, 42, 0.11)" }}
          >
            <div className="flex items-baseline justify-between text-xs font-bold text-[#0F172A]">
              <span>Target Balik Modal</span>
              <span className="font-mono tabular-nums">
                {model.bepMonth ? `Bln ke-${model.bepMonth}` : "> 36 Bln"}
              </span>
            </div>
            <div
              className="mt-2 h-1.5 overflow-hidden rounded-full"
              style={{ background: "rgba(15, 23, 42, 0.18)" }}
            >
              <div
                className="h-full w-full rounded-full bg-[#0F172A]"
                style={{
                  transform: `scaleX(${bepProgressPct / 100})`,
                  transformOrigin: "left",
                  transition: shouldReduceMotion ? "none" : "transform 420ms ease",
                }}
              />
            </div>
          </div>

          <dl className="mt-3.5 space-y-1.5 text-xs">
            {[
              ["Total CAPEX", rupiahShort(model.capex.totalCapex)],
              ["COGS / Bulan", rupiahShort(model.cogs.totalCogs)],
              ["OPEX / Bulan", rupiahShort(model.opex.totalOpex)],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-2">
                <dt className="font-medium text-[#1E293B]">{k}</dt>
                <dd className="font-mono font-bold tabular-nums text-[#0F172A]">{v}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-auto pt-5">
            <p className="text-xs font-semibold text-[#1E293B]">
              Kas Bersih Kumulatif ({horizonMonths} Bln)
            </p>
            <p className="mt-1 font-mono text-[20px] font-bold tabular-nums text-[#0F172A]">
              {rupiahShort(lastTimelinePoint.cumulativeNetCashflow)}
            </p>

            <div className="mt-4 flex h-11 items-end gap-1" aria-hidden="true">
              {miniBarScales.map((scaleVal, idx) => (
                <span
                  key={idx}
                  className="flex-1 rounded-[4px] bg-[#0F172A]"
                  style={{
                    height: `${scaleVal * 100}%`,
                    opacity: 0.18 + (idx / miniBarScales.length) * 0.55,
                  }}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportFinanceCsv}
              className="vp-pop-dark mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0F172A] px-3 py-2.5 text-xs font-bold text-[#E2BD45] hover:bg-[#1E293B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A]"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Unduh CSV P&amp;L &amp; BEP</span>
            </button>
          </div>
        </section>

        {/* TILE 7: Daily Volume BEP Range Indicator */}
        <WhiteTile
          title="BEP Volume Harian"
          className="lg:col-start-3 lg:row-start-3"
          action={
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold"
              style={
                aboveBep
                  ? { background: GOLD, color: "#0F172A" }
                  : { background: RED_TEXT, color: "#FFFFFF" }
              }
            >
              {aboveBep ? "Di Atas BEP" : "Di Bawah BEP"}
            </span>
          }
        >
          <p className="font-mono text-[22px] font-bold tabular-nums text-[#0F172A]">
            {model.projectedDailyCars} mobil/hari
          </p>
          <p className="font-mono text-[11px] text-slate-600">
            proyeksi trafik ({scenario})
          </p>

          <div
            className="relative mt-5 h-10"
            role="img"
            aria-label={`Volume harian ${model.projectedDailyCars} mobil terhadap titik BEP ${model.bepDailyCars} mobil per hari`}
          >
            <div className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-slate-200" />
            <div
              className="absolute top-1/2 h-10 -translate-y-1/2 rounded-[10px]"
              style={{
                left: `${posPct(optimalLo)}%`,
                width: `${Math.max(8, posPct(optimalHi) - posPct(optimalLo))}%`,
                background:
                  "repeating-linear-gradient(135deg, rgba(201,162,39,0.28) 0 6px, rgba(201,162,39,0.12) 6px 12px)",
                boxShadow: "inset 0 0 0 1px rgba(154,116,6,0.55)",
              }}
            />
            <div
              className="absolute top-1/2 h-14 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0F172A]"
              style={{ left: `${posPct(model.projectedDailyCars)}%` }}
            />
          </div>

          <div className="mt-2 flex justify-between font-mono text-[11px] tabular-nums text-slate-600">
            <span>BEP {model.bepDailyCars} mbl</span>
            <span>Target {Math.round(optimalHi)} mbl</span>
          </div>
          <p className="mt-auto pt-4 text-xs text-slate-600">
            ARPS rata-rata{" "}
            <span className="font-mono font-bold tabular-nums text-[#0F172A]">
              {rupiahShort(model.arps)}/slot
            </span>
          </p>
        </WhiteTile>

        {/* TILE 8: Deterministic Traffic Cycles & Leakage Stream (42 bars, zero random) */}
        <WhiteTile
          title="Siklus Trafik & Pemulihan Kebocoran"
          className="sm:col-span-2 lg:col-span-2 lg:col-start-1 lg:row-start-4"
          action={<span className="font-mono text-[11px] text-slate-600">42 siklus [Simulasi]</span>}
        >
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[22px] font-bold tabular-nums text-[#0F172A]">
                +{rupiah(model.revenues.leakageRecovered)}
                <span className="text-xs font-normal text-slate-600"> / bln</span>
              </p>
              <p className="font-mono text-[11px] tabular-nums text-slate-600">
                {safeInput.leakagePct}% kebocoran kasir manual terselamatkan
              </p>
            </div>
            <p className="font-mono text-[11px] font-medium text-slate-600">Gate ANPR + RFID</p>
          </div>

          <div
            className="mt-4 flex flex-1 items-end gap-[3px]"
            style={{ height: 64 }}
            aria-hidden="true"
          >
            {cycleBars.map((b, i) => {
              const isLast = i === cycleBars.length - 1;
              return (
                <span
                  key={b.idx}
                  className="flex-1 rounded-[3px]"
                  style={{
                    height: `${b.fill * 100}%`,
                    background: isLast ? GOLD_DEEP : "#64748B",
                    opacity: isLast ? 1 : 0.22 + (i / cycleBars.length) * 0.48,
                  }}
                />
              );
            })}
          </div>

          <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-slate-200 pt-3">
            {[
              ["BEP Harian", `${model.bepDailyCars} mbl`],
              ["Efisiensi Shift", `+${rupiahShort(model.staffSaving)}`],
              ["Net Margin", `${model.operatingMarginPct.toFixed(1)}%`],
            ].map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-[11px] text-slate-600">{k}</dt>
                <dd className="mt-0.5 font-mono text-[13px] font-bold tabular-nums text-[#0F172A]">
                  {v}
                </dd>
              </div>
            ))}
          </dl>
        </WhiteTile>

        {/* TILE 9: 4-Row Monthly Cashflow Ledger (P&L) */}
        <WhiteTile
          title="Rincian Arus Kas Bulanan (P&L)"
          className="sm:col-span-2 lg:col-span-2 lg:col-start-3 lg:row-start-4"
          action={<span className="font-mono text-[11px] text-slate-600">bulanan</span>}
        >
          <ul className="-mx-2 -my-1 space-y-1">
            {[
              {
                id: "pnl-rev-core",
                Icon: ArrowUpRight,
                title: "Langganan Penghuni & Tarif Tamu",
                detail: `${safeInput.baseMemberCount} member · ${model.projectedDailyCars} tamu/hari`,
                amount: `+${rupiah(model.revenues.memberSubscription + model.revenues.visitorHourly)}`,
                amountColor: EMERALD_TEXT,
                tag: "rutin",
                tagColor: EMERALD_TEXT,
              },
              {
                id: "pnl-rev-add",
                Icon: Zap,
                title: "EV Charging, VIP & Pemulihan Bocor",
                detail: `${safeInput.evDailySessions} sesi EV/hari · ${safeInput.leakagePct}% leakage`,
                amount: `+${rupiah(model.revenues.evCharging + model.revenues.vipBooking + model.revenues.leakageRecovered)}`,
                amountColor: EMERALD_TEXT,
                tag: "terukur",
                tagColor: GOLD_TEXT,
              },
              {
                id: "pnl-cogs",
                Icon: Receipt,
                title: "Total HPP / COGS (QRIS, PLN EV, Cloud)",
                detail: `MDR ${safeInput.qrisMdrPct}% · PLN Rp ${safeInput.evPlnCostPerKwh}/kWh`,
                amount: `−${rupiah(model.cogs.totalCogs)}`,
                amountColor: "#0F172A",
                tag: "variabel",
                tagColor: "#475569",
              },
              {
                id: "pnl-opex",
                Icon: Server,
                title: "Total OPEX (SaaS, Operator, Rawat)",
                detail: `${safeInput.operatorCount} operator · ${model.totalSlots} slot SaaS`,
                amount: `−${rupiah(model.opex.totalOpex)}`,
                amountColor: "#0F172A",
                tag: "tetap",
                tagColor: "#475569",
              },
            ].map((row) => {
              const RowIcon = row.Icon;
              return (
                <li
                  key={row.id}
                  className="flex flex-wrap sm:flex-nowrap items-start sm:items-center justify-between gap-2.5 sm:gap-3 rounded-2xl px-2 py-2.5 transition-colors hover:bg-slate-50"
                >
                  <div className="flex items-start sm:items-center gap-2.5 min-w-[165px] flex-1">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-amber-200 bg-amber-50 text-[#8A6D0B]">
                      <RowIcon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold leading-snug sm:truncate text-[#0F172A]">
                        {row.title}
                      </p>
                      <p className="text-[11px] leading-snug sm:truncate text-slate-600">
                        {row.detail}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 pl-11 sm:pl-0">
                    <p
                      className="font-mono text-[13px] font-bold tabular-nums"
                      style={{ color: row.amountColor }}
                    >
                      {row.amount}
                    </p>
                    <p
                      className="mt-0.5 font-mono text-[10px] font-semibold"
                      style={{ color: row.tagColor }}
                    >
                      {row.tag}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </WhiteTile>
      </div>

      {/* Collapsible Static Itemized CAPEX & P&L Table (Zero Row Transitions, Right-Aligned .num) */}
      {showTableDrawer && (
        <div className="mt-4 rounded-[24px] border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-[#0F172A]">
                Laporan Rinci CAPEX, COGS, OPEX &amp; Titik Impas (P&amp;L)
              </h4>
              <p className="text-xs text-slate-600">
                Skenario {scenario} · Horizon {horizonMonths} bulan · [Simulasi Proyeksi B2B]
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportFinanceCsv}
              className="vp-pop-gold inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#E2BD45] px-3.5 py-2 text-xs font-bold text-[#0F172A] hover:bg-[#edd172]"
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Ekspor CSV P&amp;L</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[11px] uppercase tracking-wider text-slate-600">
                  <th className="py-2.5 pr-3 font-semibold">Komponen Finansial</th>
                  <th className="py-2.5 px-3 font-semibold">Kategori</th>
                  <th className="py-2.5 px-3 font-semibold">Basis Perhitungan</th>
                  <th className="py-2.5 pl-3 text-right font-semibold">Nilai (Rp)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-800">
                {[
                  ["Langganan Penghuni (MRR)", "REVENUE", `${safeInput.baseMemberCount} penghuni + tier`, rupiah(model.revenues.memberSubscription), "text-[#047857] font-semibold"],
                  ["Tarif Parkir Tamu Progresif", "REVENUE", `${model.projectedDailyCars} mobil/hari x 30 hr`, rupiah(model.revenues.visitorHourly), "text-[#047857] font-semibold"],
                  ["EV Charging & Idle Fee", "REVENUE", `${safeInput.evDailySessions} sesi/hari x ${safeInput.evAvgKwh} kWh`, rupiah(model.revenues.evCharging), "text-[#047857] font-semibold"],
                  ["Booking Slot VIP & Pemulihan Kebocoran", "REVENUE", `${safeInput.vipDailyBookings} booking + ${safeInput.leakagePct}% anti-bocor`, rupiah(model.revenues.vipBooking + model.revenues.leakageRecovered), "text-[#047857] font-semibold"],
                  ["Total Pendapatan Kotor / Bulan", "SUBTOTAL", `ARPS ${rupiahShort(model.arps)}/slot`, rupiah(model.revenues.totalRevenue), "font-bold text-[#8A6D0B]"],
                  ["MDR Payment Gateway QRIS", "COGS", `${safeInput.qrisMdrPct}% x ${safeInput.qrisSharePct}% omzet`, `- ${rupiah(model.cogs.qrisMdr)}`, "text-[#DC2626]"],
                  ["HPP Listrik PLN EV Charger", "COGS", `Rp ${safeInput.evPlnCostPerKwh}/kWh`, `- ${rupiah(model.cogs.evPlnEnergy)}`, "text-[#DC2626]"],
                  ["Cloud & Telemetri Sensor/ANPR", "COGS", `${model.totalSlots} slot x Rp ${safeInput.cloudVarPerSlot}`, `- ${rupiah(model.cogs.cloudTelemetry)}`, "text-[#DC2626]"],
                  ["Laba Kotor (Gross Profit)", "MARGIN", `Gross Margin ${model.grossMarginPct.toFixed(1)}%`, rupiah(model.grossProfit), "font-bold text-[#0F172A]"],
                  ["OPEX Bulanan (SaaS, Operator, Rawat, Gate)", "OPEX", `${safeInput.operatorCount} personil & pemeliharaan`, `- ${rupiah(model.opex.totalOpex)}`, "text-[#DC2626]"],
                  ["Net Operating Profit / Bulan", "EBITDA", `Operating Margin ${model.operatingMarginPct.toFixed(1)}%`, rupiah(model.netOperatingProfit), "font-bold text-[#047857]"],
                  ["Total Investasi Awal (CAPEX)", "CAPEX", `${model.totalSlots} slot + ${safeInput.gateLanes} lajur gate`, rupiah(model.capex.totalCapex), "font-bold text-[#8A6D0B]"],
                ].map(([name, cat, basis, valStr, valCls]) => (
                  <tr key={name}>
                    <td className="py-2.5 pr-3 font-medium text-[#0F172A]">{name}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">{cat}</td>
                    <td className="py-2.5 px-3 text-slate-700 tabular-nums">{basis}</td>
                    <td className={cn("py-2.5 pl-3 text-right font-mono tabular-nums", valCls)}>
                      {valStr}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default ParkingFinanceBento;
