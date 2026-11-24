"use client";

import * as React from "react";
import { useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRightLeft,
  Building2,
  CheckCircle2,
  Download,
  SlidersHorizontal,
  TrendingUp,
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

const SCENARIO_LABELS: Array<{ id: FinancialScenario; label: string; tag: string }> = [
  { id: "conservative", label: "Konservatif", tag: "75%" },
  { id: "realistic", label: "Realistis", tag: "100%" },
  { id: "optimistic", label: "Optimis", tag: "125%" },
];

const HORIZON_MAP: Record<HorizonOption, number> = {
  "12 Bln": 12,
  "24 Bln": 24,
  "36 Bln": 36,
};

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

function TileShell({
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
        "relative flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 text-slate-900 shadow-sm",
        className
      )}
    >
      {(title || action) && (
        <header className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          {title && (
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              {title}
            </h3>
          )}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

function ScenarioPills<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: Array<{ id: T; text: string }>;
  onChange: (next: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex flex-wrap rounded-full border border-slate-200 bg-slate-100 p-0.5"
    >
      {options.map((opt) => {
        const checked = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onChange(opt.id)}
            className={cn(
              "min-h-[34px] rounded-full px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap",
              checked
                ? "bg-[#0F172A] text-white"
                : "text-slate-700 hover:text-slate-950"
            )}
          >
            {opt.text}
          </button>
        );
      })}
    </div>
  );
}

export function ParkingFinanceBento({
  roiInput,
  onChangeRoiInput,
  presets = [],
  now,
  className,
}: ParkingFinanceBentoProps) {
  const shouldReduceMotion = useReducedMotion();
  const [scenario, setScenario] = React.useState<FinancialScenario>("realistic");
  const [horizon, setHorizon] = React.useState<HorizonOption>("36 Bln");
  const [compareManual, setCompareManual] = React.useState(false);
  const [allocTab, setAllocTab] = React.useState<"revenue" | "cost">("revenue");
  const [hoverDayIdx, setHoverDayIdx] = React.useState<number | null>(null);
  const [hoverAllocIdx, setHoverAllocIdx] = React.useState<number | null>(null);
  const [scrubMonthIdx, setScrubMonthIdx] = React.useState<number | null>(null);
  const [showAllSliders, setShowAllSliders] = React.useState(false);

  const safeInput = React.useMemo(
    () => ({ ...ROI_DEFAULTS, ...(roiInput || {}) }),
    [roiInput]
  );

  const horizonMonths = HORIZON_MAP[horizon];
  const model = React.useMemo(
    () => computeFinancialModel(safeInput, scenario, horizonMonths) as FinancialModelResult,
    [safeInput, scenario, horizonMonths]
  );

  const activePresetId = React.useMemo(() => {
    const found = presets.find(
      (p) =>
        safeInput.carSlots === p.values.carSlots &&
        safeInput.motoSlots === p.values.motoSlots &&
        safeInput.gateLanes === p.values.gateLanes
    );
    return found?.id ?? null;
  }, [presets, safeInput.carSlots, safeInput.motoSlots, safeInput.gateLanes]);

  const handleFieldChange = (key: string, rawVal: string, min: number, max: number) => {
    const parsed = Number(rawVal);
    const clamped = Number.isFinite(parsed)
      ? Math.max(min, Math.min(max, parsed))
      : min;
    onChangeRoiInput((prev) => ({ ...prev, [key]: clamped }));
  };

  // Export CSV P&L & BEP sanitized via sanitizeCsvCell()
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

  // Data Hero 30 Hari
  const maxDailyRev = Math.max(...model.daily30.map((d) => d.revenue), 1);
  const activeDay = hoverDayIdx !== null ? model.daily30[hoverDayIdx] : null;

  // Data Gauge ROI & Skenario
  const roiGaugeRatio = Math.max(0, Math.min(1, model.roi3yPct / 300));
  const gaugeRadius = 62;
  const gaugeArcLen = Math.PI * gaugeRadius;
  const gaugeAngle = -90 + roiGaugeRatio * 180;

  // Data Grafik BEP 2-Garis
  const W = 640;
  const H = 220;
  const tl = model.timeline;
  const maxChartY = Math.max(
    1,
    ...tl.map((p) => Math.max(p.cumulativeGrossProfit, p.cumulativeTotalOutflow))
  );
  const yPos = (val: number) => H - 18 - (val / maxChartY) * (H - 36);
  const ptsBenefit = tl.map(
    (p, idx) => [(idx / Math.max(1, tl.length - 1)) * W, yPos(p.cumulativeGrossProfit)] as const
  );
  const ptsOutflow = tl.map(
    (p, idx) => [(idx / Math.max(1, tl.length - 1)) * W, yPos(p.cumulativeTotalOutflow)] as const
  );
  const pathBenefit = smoothPath(ptsBenefit);
  const pathOutflow = smoothPath(ptsOutflow);
  const activeChartIdx =
    scrubMonthIdx !== null
      ? Math.max(0, Math.min(tl.length - 1, scrubMonthIdx))
      : tl.length - 1;
  const activeChartPoint = tl[activeChartIdx];
  const scrubXRatio = activeChartIdx / Math.max(1, tl.length - 1);

  const handleChartPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setScrubMonthIdx(Math.round(ratio * Math.max(1, tl.length - 1)));
  };

  // Data Segmented Bar (Pendapatan vs Biaya)
  const revenueSegments = [
    { label: "Langganan Member", amount: model.revenues.memberSubscription, color: "#0F172A" },
    { label: "Tarif Tamu Progresif", amount: model.revenues.visitorHourly, color: "#047857" },
    { label: "Pemulihan Kebocoran", amount: model.revenues.leakageRecovered, color: "#C9A227" },
    { label: "EV Charging & Idle", amount: model.revenues.evCharging, color: "#2563EB" },
    { label: "Booking Slot VIP", amount: model.revenues.vipBooking, color: "#64748B" },
  ];
  const costSegments = [
    { label: "Gaji Operator Control", amount: model.opex.operatorPayroll, color: "#0F172A" },
    { label: "HPP Listrik PLN EV", amount: model.cogs.evPlnEnergy, color: "#2563EB" },
    { label: "Lisensi SaaS Platform", amount: model.opex.saasLicense, color: "#D97706" },
    { label: "Internet & Listrik Gate", amount: model.opex.facilityFixed, color: "#64748B" },
    { label: "MDR QRIS & Cloud", amount: model.cogs.qrisMdr + model.cogs.cloudTelemetry, color: "#DC2626" },
  ];
  const activeSegments = allocTab === "revenue" ? revenueSegments : costSegments;
  const activeSegTotal = Math.max(
    1,
    activeSegments.reduce((acc, item) => acc + item.amount, 0)
  );

  // Daily BEP Volume Bar
  const maxDailyScale = Math.max(model.bepDailyCars * 2, model.projectedDailyCars * 1.25, 100);
  const bepVolumePct = Math.min(96, Math.max(4, (model.bepDailyCars / maxDailyScale) * 100));
  const currentVolumePct = Math.min(
    96,
    Math.max(4, (model.projectedDailyCars / maxDailyScale) * 100)
  );
  const volumeSurplus = model.projectedDailyCars >= model.bepDailyCars;

  const displayedSliders = showAllSliders ? SLIDER_CONTROLS : SLIDER_CONTROLS.slice(0, 6);

  return (
    <div className={cn("w-full space-y-4", className)}>
      {/* Top Simulasi & Comparison Header */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between shadow-sm">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-[#f7eed3] px-2.5 py-0.5 text-[11px] font-bold text-[#78350f]">
              <TrendingUp className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Simulasi Proyeksi B2B</span>
            </span>
            <span className="text-xs font-medium text-slate-600 tabular-nums">
              {model.totalSlots} Total Slot • Skenario {SCENARIO_LABELS.find((s) => s.id === scenario)?.label}
            </span>
          </div>
          <h2 className="mt-1 text-base sm:text-lg font-bold text-slate-900">
            Dashboard Kelayakan Bisnis, BEP, COGS &amp; Arus Kas Parkir
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCompareManual((v) => !v)}
            aria-pressed={compareManual}
            className={cn(
              "inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors",
              compareManual
                ? "border-amber-400 bg-[#E2BD45] text-[#0F172A]"
                : "border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100"
            )}
          >
            <ArrowRightLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{compareManual ? "Mode: Bandingkan vs Manual" : "Bandingkan vs Parkir Manual"}</span>
          </button>

          <button
            type="button"
            onClick={handleExportFinanceCsv}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Export P&amp;L (.CSV)</span>
          </button>
        </div>
      </div>

      {/* Main Bento Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {/* TILE 1: Hero Revenue & 30-Day Deterministic Strip */}
        <TileShell
          className="md:col-span-2"
          title="Proyeksi Omzet & Arus Kas 30 Hari [Simulasi]"
          action={
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 tabular-nums">
              +{rupiahShort(model.comparison.monthlyNetDelta)}/bln vs Manual
            </span>
          }
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-600">
                {compareManual ? "Omzet Sistem Manual (Bocor)" : "Total Pendapatan Bulanan (Velora)"}
              </div>
              <div className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 tabular-nums">
                {rupiah(
                  compareManual
                    ? model.comparison.manual.revenue
                    : model.revenues.totalRevenue
                )}
              </div>
              <div className="mt-1 text-xs text-slate-600 tabular-nums">
                Laba Bersih Operasional:{" "}
                <b className="text-emerald-800">
                  {rupiah(
                    compareManual
                      ? model.comparison.manual.netProfit
                      : model.netOperatingProfit
                  )}
                </b>{" "}
                ({model.operatingMarginPct.toFixed(1)}% margin)
              </div>
            </div>

            <div className="text-left sm:text-right">
              <div className="text-xs font-medium text-slate-600">Gross Margin (pasca COGS)</div>
              <div className="mt-1 text-2xl font-bold text-emerald-800 tabular-nums">
                {model.grossMarginPct.toFixed(1)}%
              </div>
              <div className="mt-0.5 text-xs text-slate-600 tabular-nums">
                COGS: {rupiahShort(model.cogs.totalCogs)} • OPEX: {rupiahShort(model.opex.totalOpex)}
              </div>
            </div>
          </div>

          {compareManual && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs">
              <div>
                <div className="text-slate-600">Omzet Manual</div>
                <div className="font-bold text-slate-900 tabular-nums">
                  {rupiah(model.comparison.manual.revenue)}
                </div>
              </div>
              <div>
                <div className="text-slate-600">Omzet Velora</div>
                <div className="font-bold text-emerald-800 tabular-nums">
                  {rupiah(model.comparison.velora.revenue)}
                </div>
              </div>
              <div>
                <div className="text-slate-600">Selisih Laba Bersih</div>
                <div className="font-bold text-emerald-800 tabular-nums">
                  +{rupiah(model.comparison.monthlyNetDelta)}/bln
                </div>
              </div>
            </div>
          )}

          {/* Interactive 30-Day Bar Strip (scaleY + opacity only) */}
          <div className="mt-5 flex flex-1 flex-col justify-end">
            <div
              className="flex h-20 items-end gap-[3px]"
              onPointerLeave={() => setHoverDayIdx(null)}
            >
              {model.daily30.map((d, idx) => {
                const scale = Math.max(0.18, d.revenue / maxDailyRev);
                const isHovered = hoverDayIdx === idx;
                const dimmed = hoverDayIdx !== null && !isHovered;
                const bg = d.deltaPct >= 0 ? "#047857" : "#C9A227";
                return (
                  <button
                    key={d.dayNumber}
                    type="button"
                    onPointerEnter={() => setHoverDayIdx(idx)}
                    onFocus={() => setHoverDayIdx(idx)}
                    onBlur={() => setHoverDayIdx(null)}
                    aria-label={`Hari ke-${d.dayNumber}: ${d.cars} mobil, ${rupiah(d.revenue)}`}
                    className="h-full flex-1 rounded-t-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
                    style={{
                      transform: `scaleY(${scale.toFixed(3)})`,
                      transformOrigin: "bottom",
                      backgroundColor: bg,
                      opacity: dimmed ? 0.3 : isHovered ? 1 : 0.85,
                      transition: shouldReduceMotion
                        ? "none"
                        : "transform 180ms cubic-bezier(0.22, 1, 0.36, 1), opacity 150ms ease",
                    }}
                  />
                );
              })}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-slate-600 tabular-nums">
              <span>Hari 1</span>
              <span className="font-semibold text-slate-900" aria-live="polite">
                {activeDay
                  ? `Hari ${activeDay.dayNumber} • ${activeDay.cars} mobil • ${rupiah(activeDay.revenue)}`
                  : "Arahkan kursor / fokus ke batang untuk melihat proyeksi harian"}
              </span>
              <span>Hari 30</span>
            </div>
          </div>
        </TileShell>

        {/* TILE 2: Presets & Interactive Business Parameter Controls (Replaces CardsTile) */}
        <TileShell
          title="Preset Gedung & Parameter Bisnis"
          action={
            <button
              type="button"
              onClick={() => setShowAllSliders((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-950"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{showAllSliders ? "Ringkas (6)" : "Semua (8)"}</span>
            </button>
          }
        >
          {presets.length > 0 && (
            <div className="mb-3 grid grid-cols-1 gap-1.5">
              {presets.map((p) => {
                const isActive = activePresetId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onChangeRoiInput((prev) => ({ ...prev, ...p.values }))}
                    className={cn(
                      "flex min-h-[40px] items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-left transition-colors",
                      isActive
                        ? "border-[#C9A227] bg-[#f7eed3] text-[#0F172A]"
                        : "border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"
                    )}
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold truncate">
                      <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{p.label}</span>
                    </span>
                    <span className="text-[11px] font-medium text-slate-700 shrink-0 tabular-nums">
                      {p.values.carSlots + p.values.motoSlots} slot
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="space-y-2.5">
            {displayedSliders.map((ctrl) => {
              const val = Number(safeInput[ctrl.key] ?? ctrl.min);
              const pct = Math.max(
                0,
                Math.min(100, ((val - ctrl.min) / Math.max(1, ctrl.max - ctrl.min)) * 100)
              );
              const formatted =
                ctrl.format === "currency"
                  ? rupiahShort(val)
                  : ctrl.format === "percent"
                    ? `${val}%`
                    : `${val}`;
              return (
                <div key={ctrl.key}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-[11.5px]">
                    <label htmlFor={`bento-${ctrl.key}`} className="font-semibold text-slate-700">
                      {ctrl.label}
                    </label>
                    <span className="font-bold text-slate-950 tabular-nums">{formatted}</span>
                  </div>
                  <input
                    id={`bento-${ctrl.key}`}
                    type="range"
                    min={ctrl.min}
                    max={ctrl.max}
                    step={ctrl.step}
                    value={val}
                    onChange={(e) => handleFieldChange(ctrl.key, e.target.value, ctrl.min, ctrl.max)}
                    className="vp-range"
                    style={{ "--pct": `${pct}%`, "--fill": "#c9a227" } as React.CSSProperties}
                  />
                </div>
              );
            })}
          </div>
        </TileShell>

        {/* TILE 3: Scenario Gauge & BEP Target */}
        <TileShell
          title="Skenario Bisnis & ROI 3 Thn"
          action={
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700 tabular-nums">
              {SCENARIO_LABELS.find((s) => s.id === scenario)?.tag}
            </span>
          }
        >
          <div className="flex flex-1 flex-col items-center justify-center py-2">
            <svg width="150" height="88" viewBox="0 0 150 88" aria-hidden="true">
              <path
                d="M 13 78 A 62 62 0 0 1 137 78"
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="10"
                strokeLinecap="round"
              />
              <path
                d="M 13 78 A 62 62 0 0 1 137 78"
                fill="none"
                stroke="#047857"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={gaugeArcLen}
                strokeDashoffset={gaugeArcLen * (1 - roiGaugeRatio)}
              />
              <g
                style={{
                  transform: `rotate(${gaugeAngle}deg)`,
                  transformOrigin: "75px 78px",
                  transition: shouldReduceMotion
                    ? "none"
                    : "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
              >
                <line
                  x1="75"
                  y1="78"
                  x2="75"
                  y2="28"
                  stroke="#0F172A"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </g>
              <circle cx="75" cy="78" r="5" fill="#0F172A" />
            </svg>

            <div className="mt-1 text-center">
              <div className="text-2xl font-bold text-slate-950 tabular-nums">
                {Math.round(model.roi3yPct)}%
              </div>
              <div className="text-xs font-medium text-slate-600 tabular-nums">
                ROI 36 Bulan • BEP{" "}
                {model.bepMonth
                  ? `Bulan ke-${model.bepMonth}`
                  : model.paybackMonths
                    ? `${model.paybackMonths} bln`
                    : "Belum impas"}
              </div>
            </div>
          </div>

          <div className="mt-3 flex justify-center">
            <ScenarioPills
              label="Pilih Skenario Proyeksi"
              value={scenario}
              options={SCENARIO_LABELS.map((s) => ({ id: s.id, text: s.label }))}
              onChange={setScenario}
            />
          </div>
        </TileShell>

        {/* TILE 4: Interactive 2-Line BEP Break-Even Curve */}
        <TileShell
          className="md:col-span-2"
          title="Kurva Break-Even Point: Laba Kotor vs Modal (CAPEX + OPEX)"
          action={
            <ScenarioPills
              label="Horizon Proyeksi"
              value={horizon}
              options={[
                { id: "12 Bln", text: "12 Bln" },
                { id: "24 Bln", text: "24 Bln" },
                { id: "36 Bln", text: "36 Bln" },
              ]}
              onChange={setHorizon}
            />
          }
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap gap-6">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <span className="h-1 w-4 rounded-full bg-[#047857]" aria-hidden="true" />
                  <span>Akumulasi Laba Kotor</span>
                </div>
                <div className="mt-0.5 text-lg font-bold text-emerald-800 tabular-nums">
                  {rupiahShort(activeChartPoint?.cumulativeGrossProfit ?? 0)}
                </div>
              </div>
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <span
                    className="h-0 w-4 border-t-2 border-dashed border-slate-700"
                    aria-hidden="true"
                  />
                  <span>CAPEX + Akumulasi OPEX</span>
                </div>
                <div className="mt-0.5 text-lg font-bold text-slate-800 tabular-nums">
                  {rupiahShort(activeChartPoint?.cumulativeTotalOutflow ?? 0)}
                </div>
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-[#f7eed3] px-3 py-1 text-xs font-bold text-[#78350f] tabular-nums">
              {model.bepMonth ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>BEP Bulan ke-{model.bepMonth} ({model.paybackMonths} bln)</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>BEP &gt; {horizonMonths} bulan</span>
                </>
              )}
            </div>
          </div>

          <div
            className="relative mt-3 h-52 w-full select-none"
            onPointerMove={handleChartPointerMove}
            onPointerLeave={() => setScrubMonthIdx(null)}
            role="img"
            aria-label={`Grafik proyeksi BEP selama ${horizonMonths} bulan`}
          >
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-full w-full" aria-hidden="true">
              <defs>
                <linearGradient id="bentoBepFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#047857" stopOpacity="0.22" />
                  <stop offset="1" stopColor="#047857" stopOpacity="0.01" />
                </linearGradient>
              </defs>
              {[0.25, 0.5, 0.75].map((f) => (
                <line
                  key={f}
                  x1={0}
                  x2={W}
                  y1={H * f}
                  y2={H * f}
                  stroke="#e2e8f0"
                  strokeDasharray="3 5"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              {model.bepMonth !== null && model.bepMonth <= horizonMonths && (
                <line
                  x1={(model.bepMonth / Math.max(1, tl.length - 1)) * W}
                  x2={(model.bepMonth / Math.max(1, tl.length - 1)) * W}
                  y1={8}
                  y2={H - 8}
                  stroke="#C9A227"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  vectorEffect="non-scaling-stroke"
                />
              )}
              <path d={`${pathBenefit} L ${W} ${H} L 0 ${H} Z`} fill="url(#bentoBepFill)" />
              <path
                d={pathOutflow}
                fill="none"
                stroke="#334155"
                strokeWidth={2}
                strokeDasharray="5 5"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d={pathBenefit}
                fill="none"
                stroke="#047857"
                strokeWidth={2.6}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>

            {/* Scrub Crosshair */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-px -translate-x-1/2 bg-slate-400"
              style={{
                left: `${scrubXRatio * 100}%`,
                opacity: scrubMonthIdx !== null ? 1 : 0.35,
              }}
            />
          </div>

          {/* Checkpoint Month Buttons for Keyboard + Touch */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap gap-1.5">
              {[0, 6, 12, 24, 36]
                .filter((m) => m <= horizonMonths)
                .map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setScrubMonthIdx(m)}
                    className={cn(
                      "rounded-full border px-2 py-0.5 font-semibold tabular-nums",
                      activeChartIdx === m
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    )}
                  >
                    Bln {m}
                  </button>
                ))}
            </div>
            <div className="font-semibold text-slate-800 tabular-nums" aria-live="polite">
              Bln {activeChartPoint?.month}: Net Cashflow{" "}
              <span
                className={
                  (activeChartPoint?.cumulativeNetCashflow ?? 0) >= 0
                    ? "text-emerald-800"
                    : "text-red-700"
                }
              >
                {rupiahShort(activeChartPoint?.cumulativeNetCashflow ?? 0)}
              </span>
            </div>
          </div>
        </TileShell>

        {/* TILE 5: Revenue & Cost Allocation Segmented Bar */}
        <TileShell
          title="Komposisi Pendapatan & Biaya"
          action={
            <ScenarioPills
              label="Pilih Komposisi"
              value={allocTab}
              options={[
                { id: "revenue", text: "Pendapatan" },
                { id: "cost", text: "COGS & OPEX" },
              ]}
              onChange={(next) => {
                setAllocTab(next);
                setHoverAllocIdx(null);
              }}
            />
          }
        >
          <div className="text-xl font-bold text-slate-950 tabular-nums">
            {rupiah(
              allocTab === "revenue"
                ? model.revenues.totalRevenue
                : model.cogs.totalCogs + model.opex.totalOpex
            )}
            <span className="ml-1 text-xs font-normal text-slate-600">/ bulan</span>
          </div>

          <div
            className="mt-3 flex h-8 gap-1"
            onPointerLeave={() => setHoverAllocIdx(null)}
          >
            {activeSegments.map((seg, idx) => {
              const pct = Math.max(4, (seg.amount / activeSegTotal) * 100);
              const isHover = hoverAllocIdx === idx;
              const dimmed = hoverAllocIdx !== null && !isHover;
              return (
                <button
                  key={seg.label}
                  type="button"
                  onPointerEnter={() => setHoverAllocIdx(idx)}
                  onFocus={() => setHoverAllocIdx(idx)}
                  onBlur={() => setHoverAllocIdx(null)}
                  aria-label={`${seg.label}: ${rupiah(seg.amount)} (${((seg.amount / activeSegTotal) * 100).toFixed(1)}%)`}
                  className="h-full rounded-md focus-visible:outline-2 focus-visible:outline-slate-900"
                  style={{
                    flexBasis: `${pct}%`,
                    backgroundColor: seg.color,
                    opacity: dimmed ? 0.3 : 1,
                    transform: isHover && !shouldReduceMotion ? "scaleY(1.08)" : "scaleY(1)",
                    transition: shouldReduceMotion
                      ? "none"
                      : "transform 160ms ease, opacity 160ms ease",
                  }}
                />
              );
            })}
          </div>

          <ul className="mt-4 space-y-2">
            {activeSegments.map((seg, idx) => {
              const share = (seg.amount / activeSegTotal) * 100;
              return (
                <li
                  key={seg.label}
                  onPointerEnter={() => setHoverAllocIdx(idx)}
                  onPointerLeave={() => setHoverAllocIdx(null)}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: seg.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-slate-700">{seg.label}</span>
                  </span>
                  <span className="shrink-0 font-semibold text-slate-900 tabular-nums">
                    {share.toFixed(0)}% • {rupiahShort(seg.amount)}
                  </span>
                </li>
              );
            })}
          </ul>
        </TileShell>

        {/* TILE 6: Solid Accent Feasibility Card (Gold WCAG AA #0F172A on #E2BD45) */}
        <section className="flex min-w-0 flex-col justify-between rounded-2xl border border-[#C9A227] bg-[#E2BD45] p-4 sm:p-5 text-[#0F172A] shadow-sm">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider">
                Kelayakan &amp; Unit Economics
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#0F172A] px-2.5 py-0.5 text-[10px] font-bold text-white">
                {model.netOperatingProfit > 0 ? "LAYAK" : "TINJAU TARIF"}
              </span>
            </div>

            <div className="mt-4 text-3xl font-extrabold leading-none tracking-tight tabular-nums">
              {model.paybackMonths !== null ? `${model.paybackMonths} Bln` : "N/A"}
            </div>
            <div className="mt-1 text-xs font-semibold text-[#0F172A]/85">
              Estimasi Balik Modal (Payback CAPEX {rupiahShort(model.capex.totalCapex)})
            </div>

            <dl className="mt-4 space-y-1.5 rounded-xl bg-[#0F172A]/10 p-3 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="font-medium">ARPS (Omzet / Slot / Bln)</dt>
                <dd className="font-bold tabular-nums">{rupiah(model.arps)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="font-medium">Gross Margin (pasca COGS)</dt>
                <dd className="font-bold tabular-nums">{model.grossMarginPct.toFixed(1)}%</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="font-medium">Efisiensi SDM / Bln</dt>
                <dd className="font-bold tabular-nums">+{rupiahShort(model.staffSaving)}</dd>
              </div>
            </dl>
          </div>

          <div className="mt-4 pt-2">
            <div className="mb-1 flex justify-between text-[11px] font-bold tabular-nums">
              <span>Progres 36 Bln</span>
              <span>
                {model.bepMonth
                  ? `${Math.min(100, Math.round((model.bepMonth / 36) * 100))}% titik impas`
                  : "Di luar horizon 36 bln"}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[#0F172A]/20">
              <div
                className="h-full w-full rounded-full bg-[#0F172A]"
                style={{
                  transform: `scaleX(${
                    model.bepMonth ? Math.min(1, model.bepMonth / 36).toFixed(3) : "1"
                  })`,
                  transformOrigin: "left",
                  transition: shouldReduceMotion
                    ? "none"
                    : "transform 240ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
              />
            </div>
          </div>
        </section>

        {/* TILE 7: Daily Volume BEP Threshold Indicator */}
        <TileShell
          className="md:col-span-2 xl:col-span-4"
          title="Titik Impas Volume Harian (BEP Kendaraan Tamu vs Kapasitas OPEX)"
          action={
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold tabular-nums",
                volumeSurplus
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-red-50 text-red-800 border border-red-200"
              )}
            >
              {volumeSurplus ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>
                {volumeSurplus
                  ? `SURPLUS +${model.projectedDailyCars - model.bepDailyCars} mobil/hari di atas BEP`
                  : `KURANG ${model.bepDailyCars - model.projectedDailyCars} mobil/hari menuju BEP`}
              </span>
            </span>
          }
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[240px_1fr] md:items-center">
            <div className="flex items-baseline gap-3">
              <div>
                <div className="text-xs text-slate-600">Ambang BEP OPEX</div>
                <div className="text-xl font-bold text-slate-950 tabular-nums">
                  {model.bepDailyCars} <span className="text-xs font-normal">mobil/hari</span>
                </div>
              </div>
              <div className="border-l border-slate-200 pl-3">
                <div className="text-xs text-slate-600">Proyeksi Saat Ini</div>
                <div className="text-xl font-bold text-emerald-800 tabular-nums">
                  {model.projectedDailyCars} <span className="text-xs font-normal">mobil/hari</span>
                </div>
              </div>
            </div>

            <div>
              <div className="relative h-7 rounded-full bg-slate-100 border border-slate-200 overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-emerald-100 border-r-2 border-amber-600"
                  style={{ width: `${bepVolumePct}%` }}
                />
                <div
                  className="absolute top-1 bottom-1 w-2.5 rounded-full bg-[#0F172A]"
                  style={{
                    left: `${currentVolumePct}%`,
                    transform: "translateX(-50%)",
                    transition: shouldReduceMotion
                      ? "none"
                      : "left 200ms cubic-bezier(0.22, 1, 0.36, 1)",
                  }}
                />
              </div>
              <div className="mt-1.5 flex justify-between text-[11px] font-medium text-slate-600 tabular-nums">
                <span>0 mobil/hari</span>
                <span>Garis Impas OPEX: {model.bepDailyCars} mobil/hari</span>
                <span>Skala {Math.round(maxDailyScale)} mobil/hari</span>
              </div>
            </div>
          </div>
        </TileShell>
      </div>

      {/* TILE 8: Static P&L & CAPEX Breakdown Table (ZERO row animations) */}
      <TileShell title="Laporan Laba Rugi Bulanan (P&L) & Struktur Investasi CAPEX [Simulasi]">
        <div className="vp-table-wrap">
          <table className="vp-table">
            <thead>
              <tr>
                <th>Pos Keuangan</th>
                <th>Kategori</th>
                <th>Basis Perhitungan</th>
                <th className="num">Nilai (Rp)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Langganan Member (Basic, Dedicated &amp; EV+)</td>
                <td>Revenue</td>
                <td className="vp-num">{safeInput.baseMemberCount} Basic + {Math.round(safeInput.premiumSubsCount * model.scenarioMultiplier)} Dedicated</td>
                <td className="num vp-num">{rupiah(model.revenues.memberSubscription)}</td>
              </tr>
              <tr>
                <td>Tarif Parkir Tamu Progresif</td>
                <td>Revenue</td>
                <td className="vp-num">{model.projectedDailyCars} mobil/hari × 30 hr × {rupiahShort(safeInput.avgVisitorFee)}</td>
                <td className="num vp-num">{rupiah(model.revenues.visitorHourly)}</td>
              </tr>
              <tr>
                <td>Booking Slot VIP &amp; Smart Bollard</td>
                <td>Revenue</td>
                <td className="vp-num">{safeInput.vipDailyBookings} booking/hari × 30 hr</td>
                <td className="num vp-num">{rupiah(model.revenues.vipBooking)}</td>
              </tr>
              <tr>
                <td>EV Charging (kWh) &amp; Idle Fee</td>
                <td>Revenue</td>
                <td className="vp-num">{safeInput.evDailySessions} sesi/hari × {safeInput.evAvgKwh} kWh</td>
                <td className="num vp-num">{rupiah(model.revenues.evCharging)}</td>
              </tr>
              <tr>
                <td>Pemulihan Kebocoran Kasir Manual</td>
                <td>Revenue</td>
                <td className="vp-num">{safeInput.leakagePct}% dari omzet tamu</td>
                <td className="num vp-num">{rupiah(model.revenues.leakageRecovered)}</td>
              </tr>
              <tr style={{ background: "#f8fafc", fontWeight: 700 }}>
                <td>Total Pendapatan Bulanan (Total Revenue)</td>
                <td>REVENUE</td>
                <td>5 aliran pendapatan terpadu</td>
                <td className="num vp-num">{rupiah(model.revenues.totalRevenue)}</td>
              </tr>
              <tr>
                <td>Biaya MDR QRIS Payment Gateway</td>
                <td>(-) COGS</td>
                <td className="vp-num">{safeInput.qrisMdrPct}% × {safeInput.qrisSharePct}% omzet cashless</td>
                <td className="num vp-num" style={{ color: "#b91c1c" }}>- {rupiah(model.cogs.qrisMdr)}</td>
              </tr>
              <tr>
                <td>HPP Listrik PLN Stasiun EV Charging</td>
                <td>(-) COGS</td>
                <td className="vp-num">Rp 1.444/kWh harga pokok PLN</td>
                <td className="num vp-num" style={{ color: "#b91c1c" }}>- {rupiah(model.cogs.evPlnEnergy)}</td>
              </tr>
              <tr>
                <td>Cloud Database &amp; Storage Foto ANPR</td>
                <td>(-) COGS</td>
                <td className="vp-num">{model.totalSlots} slot × {rupiah(safeInput.cloudVarPerSlot)}</td>
                <td className="num vp-num" style={{ color: "#b91c1c" }}>- {rupiah(model.cogs.cloudTelemetry)}</td>
              </tr>
              <tr style={{ background: "#ecfdf5", fontWeight: 700 }}>
                <td>Laba Kotor (Gross Profit)</td>
                <td>GROSS</td>
                <td className="vp-num">Gross Margin {model.grossMarginPct.toFixed(1)}%</td>
                <td className="num vp-num" style={{ color: "#047857" }}>{rupiah(model.grossProfit)}</td>
              </tr>
              <tr>
                <td>Lisensi SaaS Velora Park</td>
                <td>(-) OPEX</td>
                <td className="vp-num">{model.totalSlots} slot × {rupiah(safeInput.saasPerSlot)}/bln</td>
                <td className="num vp-num" style={{ color: "#b91c1c" }}>- {rupiah(model.opex.saasLicense)}</td>
              </tr>
              <tr>
                <td>Gaji Operator Control Center</td>
                <td>(-) OPEX</td>
                <td className="vp-num">{safeInput.operatorCount} personil × {rupiahShort(safeInput.operatorSalary)}</td>
                <td className="num vp-num" style={{ color: "#b91c1c" }}>- {rupiah(model.opex.operatorPayroll)}</td>
              </tr>
              <tr>
                <td>Cadangan Sparepart &amp; Listrik/Fiber Gate</td>
                <td>(-) OPEX</td>
                <td>1,5% CAPEX/thn + Internet/Listrik</td>
                <td className="num vp-num" style={{ color: "#b91c1c" }}>- {rupiah(model.opex.maintenanceReserve + model.opex.facilityFixed)}</td>
              </tr>
              <tr style={{ background: "#fffbeb", fontWeight: 700 }}>
                <td>Laba Bersih Operasional (EBITDA / Bln)</td>
                <td>NET</td>
                <td className="vp-num">Operating Margin {model.operatingMarginPct.toFixed(1)}%</td>
                <td className="num vp-num" style={{ color: model.netOperatingProfit >= 0 ? "#047857" : "#b91c1c" }}>
                  {rupiah(model.netOperatingProfit)}
                </td>
              </tr>
              <tr>
                <td>Penghematan Shift Kasir Manual</td>
                <td>(+) Efisiensi</td>
                <td className="vp-num">{safeInput.staffSaved} shift kasir × {rupiahShort(safeInput.staffCost)}</td>
                <td className="num vp-num" style={{ color: "#047857" }}>+ {rupiah(model.staffSaving)}</td>
              </tr>
              <tr style={{ background: "#f8fafc", fontWeight: 700 }}>
                <td>Total Investasi Perangkat Keras &amp; Instalasi (CAPEX)</td>
                <td>CAPEX</td>
                <td className="vp-num">Sensor, Gateway, Gate ANPR, Bollard &amp; 12% Instalasi</td>
                <td className="num vp-num">{rupiah(model.capex.totalCapex)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </TileShell>
    </div>
  );
}

export default ParkingFinanceBento;
