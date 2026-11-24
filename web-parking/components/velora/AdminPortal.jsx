'use client';
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  Ban,
  Banknote,
  Bike,
  BookOpen,
  Building2,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Coins,
  Cpu,
  DoorOpen,
  Download,
  FileSpreadsheet,
  Info,
  Lock,
  LogOut,
  QrCode,
  Radar,
  Receipt,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Search,
  ShieldAlert,
  ShieldCheck,
  Siren,
  TrendingUp,
  Unlock,
  User,
  Video,
  Wind,
  Wrench,
  XCircle,
} from 'lucide-react';
import { Brand, Plate, notify, toast } from './ui';
import BasementMap from './BasementMap';
import { RevenueChart, RoiBreakEvenChart, CctvFeed, EvChargingPanel } from './Charts';
import { EReceiptModal, QrMatrixSvg } from './SmartServices';
import { AnimatedTicket } from '../ui/ticket-confirmation-card';
import { AnprViewfinder } from '../ui/anpr-viewfinder';
import { ConfirmDangerModal } from '../ui/confirm-danger-modal';
import { SLOTS } from '../../lib/velora/layout';
import { SLOT_STATUS_META, PLANS } from '../../lib/velora/constants';
import {
  setDistance,
  setFault,
  tapIn,
  quoteExit,
  payAndExit,
  setGateMaintenance,
  toggleGateManual,
  patchState,
  triggerCoSpike,
  computeFee,
  isSubscriptionActive,
  simulateIntrusion,
  resolveIntrusion,
  assignEvFromQueue,
  addEvQueueItem,
  toggleBlockAccessCard,
} from '../../lib/velora/engine';
import { run, resetDemo } from '../../lib/velora/store';
import { sanitizeCsvCell, logoutAdminSession } from '../../lib/velora/security';
import {
  slotView,
  occupancy,
  alerts,
  revenueSeries,
  todayRevenue,
  revenueBreakdown,
  evOverview,
  ROI_DEFAULTS,
  computeRoi,
  computeRoiTimeline,
  rupiah,
  rupiahShort,
  clockSec,
} from '../../lib/velora/selectors';

// ============================================================================
// ADMIN CONTROL CENTER (Pengelola Apartemen, POS Kasir & Simulator IoT)
// ============================================================================

const FEATURED_SLOTS = ['A01', 'A02', 'A04', 'A05', 'A06', 'A07', 'A08', 'A11', 'A12', 'A17', 'B13', 'C01'];

const TONE_FILL = {
  free: '#10b981',
  occupied: '#c9a227',
  warn: '#f59e0b',
  danger: '#e5484d',
  fault: '#64748b',
};

const ROI_PRESETS = [
  {
    id: 'tower1',
    label: 'Apartemen 1 Tower (200 Mobil)',
    sub: '200 Mobil • 200 Motor • 2 Gate',
    values: {
      carSlots: 200,
      motoSlots: 200,
      gateLanes: 2,
      visitorDailyCars: 120,
      avgVisitorFee: 10000,
      premiumSubsCount: 40,
      staffSaved: 2,
      leakagePct: 15,
    },
  },
  {
    id: 'tower2',
    label: '2 Tower Residence (450 Slot)',
    sub: '220 Mobil • 230 Motor • 2 Gate',
    values: {
      carSlots: 220,
      motoSlots: 230,
      gateLanes: 2,
      visitorDailyCars: 160,
      avgVisitorFee: 10000,
      premiumSubsCount: 65,
      staffSaved: 2,
      leakagePct: 15,
    },
  },
  {
    id: 'campus',
    label: 'Kampus / Komersial (800 Slot)',
    sub: '450 Mobil • 350 Motor • 4 Gate',
    values: {
      carSlots: 450,
      motoSlots: 350,
      gateLanes: 4,
      visitorDailyCars: 420,
      avgVisitorFee: 12000,
      premiumSubsCount: 90,
      staffSaved: 4,
      leakagePct: 18,
    },
  },
];

const ROI_SLIDER_FIELDS = [
  ['carSlots', 'Jumlah Slot Mobil Gedung', 50, 1000, 10, false],
  ['motoSlots', 'Jumlah Slot Motor Gedung', 50, 1500, 10, false],
  ['sensorCostCar', 'Biaya Node Sensor Mobil (Rp)', 150000, 800000, 25000, true],
  ['visitorDailyCars', 'Rata-rata Tamu Mobil / Hari', 20, 600, 10, false],
  ['avgVisitorFee', 'Rata-rata Tarif per Tamu (Rp)', 5000, 30000, 1000, true],
  ['leakagePct', 'Kebocoran Kasir Manual (%)', 5, 30, 1, false],
];

const SENSOR_STATUS_ICON = {
  EMPTY: CheckCircle2,
  OCCUPIED: Car,
  PARTIAL: AlertTriangle,
  CAUTION: AlertTriangle,
  TOO_CLOSE: Siren,
  FAULT: XCircle,
};

function getGateMeta(gate, key) {
  const isMaint = key === 'a' ? Boolean(gate?.aMaintenance) : Boolean(gate?.bMaintenance);
  const isOpen = gate?.[key] === 'open';
  const isHold = key === 'a' ? Boolean(gate?.aManualHold) : Boolean(gate?.bManualHold);
  const maintReason = key === 'a' ? gate?.aMaintenanceReason : gate?.bMaintenanceReason;

  if (isMaint) {
    return {
      status: 'MAINTENANCE',
      label: 'MAINTENANCE',
      tone: 'warn',
      Icon: Wrench,
      reason: maintReason || 'Perawatan operator aktif',
    };
  }
  if (isOpen) {
    return {
      status: 'TERBUKA',
      label: isHold ? 'TERBUKA (MANUAL)' : 'TERBUKA',
      tone: 'free',
      Icon: Unlock,
      reason: null,
    };
  }
  return {
    status: 'TERTUTUP',
    label: 'TERTUTUP',
    tone: 'fault',
    Icon: Lock,
    reason: null,
  };
}

export default function AdminPortal({ state, now, onSwitchView }) {
  const currentNow = now || state.lastTickAt || state.createdAt || 0;
  const shouldReduceMotion = useReducedMotion();

  const [section, setSection] = useState('ultrasonic');
  const [matrixFilter, setMatrixFilter] = useState('featured');
  const [selectedSlotId, setSelectedSlotId] = useState('A01');
  const [gateInput, setGateInput] = useState('VP-01A');
  const [roiInput, setRoiInput] = useState(ROI_DEFAULTS);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);

  // Accessible CSV export menu state
  const [csvMenuOpen, setCsvMenuOpen] = useState(false);
  const csvMenuRef = useRef(null);
  const csvTriggerRef = useRef(null);

  // ConfirmDangerModal target ('evacuate' | 'reset' | null)
  const [dangerModal, setDangerModal] = useState(null);

  // Tab 2: POS Cashier Terminal & Live ANPR Viewfinder state
  const [posQuery, setPosQuery] = useState('');
  const [posMethod, setPosMethod] = useState('QRIS'); // 'QRIS' | 'Tunai'
  const [cashInput, setCashInput] = useState('');
  const [qrisFailed, setQrisFailed] = useState(false);
  const [posReceipt, setPosReceipt] = useState(null);
  const [dismissedAnprA, setDismissedAnprA] = useState(null);
  const [dismissedAnprB, setDismissedAnprB] = useState(null);
  const [maintReasonA, setMaintReasonA] = useState('Kalibrasi sensor loop & palang Gate A');
  const [maintReasonB, setMaintReasonB] = useState('Perawatan terminal QRIS & palang Gate B');

  useEffect(() => {
    if (!csvMenuOpen) return undefined;
    const onMouseDown = (e) => {
      if (csvMenuRef.current && !csvMenuRef.current.contains(e.target)) {
        setCsvMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setCsvMenuOpen(false);
        csvTriggerRef.current?.focus();
      }
    };
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [csvMenuOpen]);

  const occ = useMemo(() => occupancy(state), [state]);
  const alertList = useMemo(() => alerts(state, currentNow), [state, currentNow]);
  const revSeries = useMemo(() => revenueSeries(state, currentNow), [state, currentNow]);
  const todayRev = useMemo(() => todayRevenue(state, currentNow), [state, currentNow]);
  const revSummary = useMemo(() => revenueBreakdown(state, currentNow), [state, currentNow]);
  const evData = useMemo(() => evOverview(state), [state]);
  const roi = useMemo(() => computeRoi(roiInput), [roiInput]);
  const roiTimeline = useMemo(() => computeRoiTimeline(roiInput, 36), [roiInput]);

  const activeIntrusionSlot = useMemo(
    () => SLOTS.map((g) => slotView(state, g.id, currentNow)).find((v) => v.intrusion) || null,
    [state, currentNow]
  );

  const gateAMeta = getGateMeta(state.gate, 'a');
  const gateBMeta = getGateMeta(state.gate, 'b');
  const GateAIcon = gateAMeta.Icon;
  const GateBIcon = gateBMeta.Icon;

  const evA = state.gate?.lastEventA || null;
  const evB = state.gate?.lastEventB || null;
  const anprAOpen = Boolean(evA) && dismissedAnprA !== evA.at;
  const anprBOpen = Boolean(evB) && dismissedAnprB !== evB.at;

  const posQuote = useMemo(
    () => (posQuery.trim() ? quoteExit(state, posQuery, currentNow) : null),
    [state, posQuery, currentNow]
  );

  const activePresetId = useMemo(() => {
    const found = ROI_PRESETS.find(
      (p) =>
        roiInput.carSlots === p.values.carSlots &&
        roiInput.motoSlots === p.values.motoSlots &&
        roiInput.gateLanes === p.values.gateLanes
    );
    return found ? found.id : null;
  }, [roiInput.carSlots, roiInput.motoSlots, roiInput.gateLanes]);

  // Daftar slot yang ditampilkan di Telemetry Matrix
  const displayedSlots = useMemo(() => {
    if (matrixFilter === 'featured') return FEATURED_SLOTS.map((id) => slotView(state, id, currentNow));
    if (matrixFilter === 'alerts') {
      const list = SLOTS.map((g) => slotView(state, g.id, currentNow)).filter((s) =>
        ['TOO_CLOSE', 'CAUTION', 'PARTIAL', 'FAULT'].includes(s.status)
      );
      return list.length ? list : FEATURED_SLOTS.map((id) => slotView(state, id, currentNow));
    }
    return SLOTS.filter((g) => g.zone === matrixFilter).map((g) => slotView(state, g.id, currentNow));
  }, [state, matrixFilter, currentNow]);

  const exportCsv = (reportType = 'telemetry') => {
    const dateStamp = new Date(currentNow).toISOString().slice(0, 10);
    let rows = [];
    let filename = `Velora_Park_Telemetri_80_Slot_${dateStamp}.csv`;
    let toastLabel = 'Laporan CSV Telemetri 80 Slot';

    if (reportType === 'events') {
      rows = [
        ['ID_Event', 'Waktu_ISO', 'Waktu_Lokal', 'Level', 'Deskripsi_Audit'],
        ...(state.events || []).map((ev) => [
          ev.id || '-',
          new Date(ev.at).toISOString(),
          clockSec(ev.at),
          ev.level || 'info',
          ev.text || '-',
        ]),
      ];
      filename = `Velora_Park_Audit_Event_Log_${dateStamp}.csv`;
      toastLabel = 'Laporan CSV Audit Event Log';
    } else if (reportType === 'transactions') {
      rows = [
        [
          'No_Invoice',
          'Waktu_ISO',
          'Plat_Nomor',
          'Slot',
          'Kategori',
          'Durasi_Keterangan',
          'Metode_Bayar',
          'Biaya_Parkir_Rp',
          'Biaya_EV_Rp',
          'Total_Dibayar_Rp',
        ],
        ...(state.transactions || []).map((t) => [
          t.invoiceNo || t.id || '-',
          new Date(t.at).toISOString(),
          t.plate || '-',
          t.slotId || '-',
          t.kind || '-',
          t.durationText || '-',
          t.method || '-',
          t.parkingAmount ?? t.amount ?? 0,
          t.evAmount ?? 0,
          t.amount ?? 0,
        ]),
      ];
      filename = `Velora_Park_Riwayat_Transaksi_POS_${dateStamp}.csv`;
      toastLabel = 'Laporan CSV Riwayat Transaksi POS';
    } else {
      rows = [
        ['Slot', 'Zona', 'Jenis', 'Jarak_cm', 'Status_Sensor', 'Bollard', 'Plat_Nomor', 'Kategori', 'Pemilik_Dedicated'],
        ...SLOTS.map((g) => {
          const v = slotView(state, g.id, currentNow);
          return [
            v.id,
            v.zone,
            v.kind,
            v.distance,
            v.status,
            v.bollard ? v.bollard.toUpperCase() : '-',
            v.session?.plate || '-',
            v.session?.kind || '-',
            v.assigned?.name || '-',
          ];
        }),
      ];
    }

    const csv = rows.map((r) => r.map(sanitizeCsvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    setCsvMenuOpen(false);
    toast(`${toastLabel} berhasil diunduh (Sanitasi Anti-CSV Injection aktif).`, 'success');
  };

  const handleLoadPos = (identifier) => {
    setPosQuery(identifier);
    setPosReceipt(null);
    setQrisFailed(false);
    setCashInput('');
  };

  const handlePosPayment = (methodLabel, cashPaidAmount = null) => {
    if (!posQuote?.ok) return;
    const res = run(payAndExit, posQuote.session.id, methodLabel, currentNow);
    notify(res);
    if (res?.ok) {
      const fee = res.bill?.fee ?? posQuote.bill.fee;
      setPosReceipt({
        receipt: res.receipt,
        breakdown: res.bill?.breakdown || posQuote.bill.breakdown,
        method: methodLabel,
        cashPaid: cashPaidAmount,
        change: cashPaidAmount !== null ? Math.max(0, cashPaidAmount - fee) : 0,
      });
      setQrisFailed(false);
      setCashInput('');
    }
  };

  const handleRoiFieldChange = (key, rawVal, min, max) => {
    const parsed = Number(rawVal);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(min, Math.min(max, parsed));
    setRoiInput((prev) => ({ ...prev, [key]: clamped }));
  };

  const navItems = [
    { id: 'ultrasonic', label: 'Ultrasonic Radar Monitor', Icon: Radar, badge: alertList.length || null },
    { id: 'gate', label: 'Gate Barrier Control', Icon: DoorOpen, badge: null },
    { id: 'vehicles', label: 'Vehicles & Residents', Icon: Car, badge: state.sessions.length },
    { id: 'revenue', label: 'Revenue & ROI B2B', Icon: TrendingUp, badge: null },
    { id: 'cctv', label: 'CCTV Matrix (4 Cam)', Icon: Video, badge: null },
    { id: 'guide', label: 'Admin Demo Guide', Icon: BookOpen, badge: null },
  ];

  const activeTabMeta = navItems.find((item) => item.id === section) || navItems[0];
  const ActiveTabIcon = activeTabMeta.Icon;

  const handleTabKeyDown = (e, currentIdx) => {
    const keys = ['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    let nextIdx = currentIdx;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') nextIdx = (currentIdx + 1) % navItems.length;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') nextIdx = (currentIdx - 1 + navItems.length) % navItems.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = navItems.length - 1;
    const nextItem = navItems[nextIdx];
    setSection(nextItem.id);
    const btn = document.getElementById(`admin-tab-${nextItem.id}`);
    btn?.focus();
  };

  const parsedCash = Number(String(cashInput || '').replace(/[^0-9]/g, '') || 0);
  const posFee = posQuote?.ok ? posQuote.bill.fee : 0;
  const cashChange = parsedCash - posFee;

  return (
    <div className="vp-root">
      <div className="vp-admin">
        {/* ==================== SIDEBAR KIRI ==================== */}
        <aside className="vp-side">
          <Brand sub="Enterprise Admin Control" />

          <div role="tablist" aria-label="Navigasi Modul Admin" style={{ display: 'contents' }}>
            {navItems.map(({ id, label, Icon, badge }, idx) => {
              const isSelected = section === id;
              return (
                <button
                  key={id}
                  id={`admin-tab-${id}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`admin-panel-${id}`}
                  tabIndex={isSelected ? 0 : -1}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`vp-side-link ${isSelected ? 'active' : ''}`}
                  style={isSelected ? { background: 'transparent' } : undefined}
                  onClick={() => setSection(id)}
                >
                  {isSelected && (
                    <motion.span
                      layoutId={shouldReduceMotion ? undefined : 'adminTabIndicator'}
                      aria-hidden="true"
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 420, damping: 34 }
                      }
                      style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: 12,
                        background: 'var(--vp-gold-soft)',
                        border: '1px solid rgba(201, 162, 39, 0.45)',
                        zIndex: 0,
                      }}
                    />
                  )}
                  <Icon className="h-4 w-4 shrink-0" style={{ position: 'relative', zIndex: 1 }} aria-hidden="true" />
                  <span style={{ position: 'relative', zIndex: 1 }}>{label}</span>
                  {badge ? (
                    <span className="badge vp-num" style={{ position: 'relative', zIndex: 1 }}>
                      {badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="vp-side-sep" />

          <div style={{ padding: '6px 10px', flexShrink: 0 }}>
            <div className="vp-tiny vp-bold vp-muted" style={{ marginBottom: 8 }}>
              SIMULASI LALU LINTAS OTOMATIS
            </div>
            <button
              type="button"
              className={`vp-btn sm block ${state.sim.autoTraffic ? 'green' : ''}`}
              onClick={() =>
                run(patchState, (s) => {
                  s.sim.autoTraffic = !s.sim.autoTraffic;
                })
              }
            >
              {state.sim.autoTraffic ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{state.sim.autoTraffic ? 'Auto-Traffic: ON' : 'Auto-Traffic: OFF'}</span>
            </button>
            <div className="vp-row" style={{ gap: 6, marginTop: 8 }}>
              {[1, 2, 4].map((spd) => (
                <button
                  key={spd}
                  type="button"
                  className={`vp-btn sm vp-num ${state.sim.speed === spd ? 'gold' : ''}`}
                  style={{ flex: 1, padding: '4px 0' }}
                  onClick={() =>
                    run(patchState, (s) => {
                      s.sim.speed = spd;
                    })
                  }
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          <div className="vp-spacer hidden lg:block" />

          <div className="vp-stack" style={{ gap: 8, padding: '0 6px' }}>
            <button
              type="button"
              className="vp-btn sm block"
              onClick={() => setReceiptModalOpen(true)}
            >
              <Receipt className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="vp-num">E-Receipt ({state.transactions?.length || 0})</span>
            </button>
            <button
              type="button"
              className="vp-btn gold block"
              onClick={() => onSwitchView?.('resident')}
            >
              <User className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Buka Customer Portal</span>
            </button>
            <button
              type="button"
              className="vp-btn sm block"
              onClick={() => setDangerModal('reset')}
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Reset Data Simulasi</span>
            </button>
            <button
              type="button"
              className="vp-btn sm dark block"
              onClick={() => {
                logoutAdminSession();
                toast('Sesi Admin telah dikunci (Logout).', 'info');
                onSwitchView?.('landing');
              }}
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Kunci Sesi Admin (Logout)</span>
            </button>
          </div>
        </aside>

        {/* ==================== KONTEN UTAMA KANAN ==================== */}
        <main className="vp-main">
          {/* Operational Header Toolbar (1 Baris Bersih) + Accessible 3-Report CSV Export Menu */}
          <div className="vp-guide flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                <ActiveTabIcon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h1 className="text-[15px] font-bold text-slate-900 leading-tight truncate">
                  {activeTabMeta.label}
                </h1>
                <p className="text-xs text-slate-600 vp-num truncate">
                  {occ.car.used + occ.moto.used}/{occ.car.total + occ.moto.total} slot terisi • {state.sessions.length} sesi aktif • {alertList.length} peringatan • Gate A {gateAMeta.status} / B {gateBMeta.status}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
              <button
                type="button"
                className="vp-btn sm danger min-h-[44px] md:min-h-[38px] whitespace-nowrap"
                onClick={() => {
                  const res = run(simulateIntrusion, selectedSlotId, currentNow);
                  notify(res);
                  if (res?.slotId) setSelectedSlotId(res.slotId);
                }}
              >
                <Siren className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Uji Salah Slot</span>
              </button>

              {/* Accessible CSV Export Menu */}
              <div className="relative" ref={csvMenuRef}>
                <button
                  ref={csvTriggerRef}
                  type="button"
                  className="vp-btn sm min-h-[44px] md:min-h-[38px] whitespace-nowrap"
                  aria-haspopup="menu"
                  aria-expanded={csvMenuOpen}
                  aria-controls="admin-csv-export-menu"
                  onClick={() => setCsvMenuOpen((v) => !v)}
                >
                  <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Export CSV</span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </button>

                {csvMenuOpen && (
                  <div
                    id="admin-csv-export-menu"
                    role="menu"
                    aria-label="Pilih laporan CSV untuk diunduh"
                    className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-24px)] rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl z-50"
                  >
                    <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Pilih Laporan CSV (Anti-Injection)
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => exportCsv('telemetry')}
                      className="flex w-full min-h-[44px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-slate-900"
                    >
                      <span className="inline-flex items-center gap-2">
                        <FileSpreadsheet className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
                        <span>Telemetri 80 Slot</span>
                      </span>
                      <span className="vp-tiny vp-muted vp-num">{SLOTS.length} slot</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => exportCsv('events')}
                      className="flex w-full min-h-[44px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-slate-900"
                    >
                      <span className="inline-flex items-center gap-2">
                        <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0" aria-hidden="true" />
                        <span>Audit Event Log</span>
                      </span>
                      <span className="vp-tiny vp-muted vp-num">{state.events?.length || 0} log</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => exportCsv('transactions')}
                      className="flex w-full min-h-[44px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-slate-900"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Receipt className="h-4 w-4 text-slate-800 shrink-0" aria-hidden="true" />
                        <span>Riwayat Transaksi POS</span>
                      </span>
                      <span className="vp-tiny vp-muted vp-num">{state.transactions?.length || 0} trx</span>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                className="vp-btn sm dark min-h-[44px] md:min-h-[38px] whitespace-nowrap"
                onClick={() => onSwitchView?.('landing')}
              >
                Halaman Depan
              </button>
            </div>
          </div>

          {activeIntrusionSlot && (
            <div className="vp-alert-box danger flex-wrap" style={{ marginBottom: 16, alignItems: 'center' }}>
              <div className="inline-flex items-start gap-2.5 flex-1 min-w-0">
                <Siren className="h-5 w-5 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
                <div>
                  <b>PELANGGARAN SLOT DEDICATED ({activeIntrusionSlot.id}):</b> Hak milik{' '}
                  <b>{activeIntrusionSlot.assigned?.name} ({activeIntrusionSlot.assigned?.unit})</b> ditempati oleh kendaraan{' '}
                  <b>{activeIntrusionSlot.session?.plate || 'Tanpa Izin'}</b>!
                </div>
              </div>
              <button
                type="button"
                className="vp-btn sm dark min-h-[44px]"
                onClick={() => notify(run(resolveIntrusion, activeIntrusionSlot.id, currentNow))}
              >
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Pindahkan ke Zona Tamu &amp; Kunci Bollard</span>
              </button>
            </div>
          )}

          {/* KPI Strip — 5-Second Glance (3x2 Simetris di 1280px, 6x1 di layar lebar) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3.5 mb-4">
            <div className="vp-kpi">
              <div className="k inline-flex items-center gap-1.5">
                <Car className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>Okupansi Mobil (Zone A &amp; B)</span>
              </div>
              <div className="v vp-num">
                {occ.car.used} <span className="vp-small vp-muted">/ {occ.car.total} slot</span>
              </div>
              <div className="s vp-num">{occ.visitorCarFree} slot tamu tersedia</div>
            </div>

            <div className="vp-kpi">
              <div className="k inline-flex items-center gap-1.5">
                <Bike className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>Motorcycle Pod (Zone C)</span>
              </div>
              <div className="v vp-num">
                {occ.moto.used} <span className="vp-small vp-muted">/ {occ.moto.total} slot</span>
              </div>
              <div className="s vp-num">{occ.moto.free} slot motor kosong</div>
            </div>

            <div className="vp-kpi">
              <div className="k inline-flex items-center gap-1.5">
                {alertList.length ? (
                  <AlertTriangle className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                )}
                <span>Peringatan Sensor Aktif</span>
              </div>
              <div className="v vp-num inline-flex items-center gap-2" style={{ color: alertList.length ? '#dc2626' : '#047857' }}>
                <span>{alertList.length}</span>
                <span className={`vp-chip ${alertList.length ? 'danger' : 'free'}`} style={{ fontSize: 10.5 }}>
                  {alertList.length ? 'PERLU CEK' : 'AMAN'}
                </span>
              </div>
              <div className="s">Bumper &lt;25 cm / Sensor fault</div>
            </div>

            <div className="vp-kpi">
              <div className="k inline-flex items-center gap-1.5">
                <Coins className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                <span>Pendapatan Tamu Hari Ini</span>
              </div>
              <div className="v vp-num" style={{ color: '#047857' }}>{rupiahShort(todayRev.total)}</div>
              <div className="s vp-num">{todayRev.count} transaksi tercatat</div>
            </div>

            <div className="vp-kpi">
              <div className="k inline-flex items-center gap-1.5">
                <Wind className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>Udara Basement (CO)</span>
              </div>
              <div className="v vp-num">
                {state.env.co} <span className="vp-small vp-muted">ppm</span>
              </div>
              <div className="s vp-num">
                Suhu {state.env.temp}°C • Fan {state.env.fanOn ? 'ON' : 'Standby'}
              </div>
            </div>

            <div className="vp-kpi">
              <div className="k inline-flex items-center gap-1.5">
                <DoorOpen className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>Status Gerbang (In / Out)</span>
              </div>
              <div className="flex flex-col gap-1.5 mt-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-700">Gate A (In)</span>
                  <span className={`vp-chip ${gateAMeta.tone}`} style={{ padding: '2px 8px', fontSize: 11 }}>
                    <GateAIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{gateAMeta.status}</span>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-700">Gate B (Out)</span>
                  <span className={`vp-chip ${gateBMeta.tone}`} style={{ padding: '2px 8px', fontSize: 11 }}>
                    <GateBIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{gateBMeta.status}</span>
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* ==================== TAB 1: ULTRASONIC RADAR MONITOR ==================== */}
          {section === 'ultrasonic' && (
            <div id="admin-panel-ultrasonic" role="tabpanel" aria-labelledby="admin-tab-ultrasonic" className="vp-admin-grid">
              <div className="vp-stack" style={{ gap: 20 }}>
                {/* Multi-Slot Ultrasonic Sensor Telemetry Matrix */}
                <div className="vp-card">
                  <div className="vp-card-head" style={{ flexWrap: 'wrap' }}>
                    <div>
                      <h2 className="vp-card-title" style={{ fontSize: 18 }}>
                        Multi-Slot Ultrasonic Sensor Telemetry Matrix
                      </h2>
                      <p className="vp-card-sub">
                        Geser slider jarak (`cm`) untuk menguji respons sensor JSN-SR04T pada tiap slot parkir.
                      </p>
                    </div>
                    <div className="vp-seg">
                      {[
                        ['featured', '12 Slot Utama'],
                        ['A', 'Zone A (20)'],
                        ['B', 'Zone B (20)'],
                        ['C', 'Zone C Motor (40)'],
                        ['alerts', `Alert (${alertList.length})`],
                      ].map(([id, lbl]) => (
                        <button
                          key={id}
                          type="button"
                          className={matrixFilter === id ? 'active' : ''}
                          onClick={() => setMatrixFilter(id)}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="vp-sensor-grid">
                    {displayedSlots.map((s) => {
                      const meta = SLOT_STATUS_META[s.status] || SLOT_STATUS_META.EMPTY;
                      const maxCm = s.kind === 'car' ? 250 : 220;
                      const fill = TONE_FILL[meta.tone] || '#10b981';
                      const StatusIcon = SENSOR_STATUS_ICON[s.status] || CheckCircle2;
                      const statusText =
                        s.status === 'TOO_CLOSE'
                          ? 'TOO CLOSE - RED ALERT'
                          : s.status === 'OCCUPIED'
                          ? 'OCCUPIED'
                          : s.status === 'PARTIAL'
                          ? 'PARTIAL - PROTRUDING'
                          : s.status === 'CAUTION'
                          ? 'CAUTION - NEAR WALL'
                          : s.status === 'FAULT'
                          ? 'SENSOR ECHO FAULT'
                          : 'EMPTY';

                      return (
                        <div
                          key={s.id}
                          className={`vp-sensor ${selectedSlotId === s.id ? 'sel' : ''}`}
                          onClick={() => setSelectedSlotId(s.id)}
                        >
                          <div className="vp-between">
                            <span className="t vp-num">
                              {s.kind === 'moto' ? `Pod ${s.id}` : s.id}: {s.status === 'FAULT' ? 'ERR' : `${s.distance} cm`}
                            </span>
                            <button
                              type="button"
                              className="vp-btn sm"
                              style={{ padding: '2px 7px', fontSize: 10 }}
                              title="Simulasikan kabel sensor putus / echo timeout"
                              onClick={(e) => {
                                e.stopPropagation();
                                run(setFault, s.id, !s.fault, currentNow);
                              }}
                            >
                              {s.fault ? 'Fix' : 'Fault'}
                            </button>
                          </div>

                          <div className={`st tone-${meta.tone} inline-flex items-center gap-1`}>
                            <StatusIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>{statusText}</span>
                          </div>

                          <input
                            type="range"
                            min="5"
                            max={maxCm}
                            aria-label={`Jarak sensor slot ${s.id}`}
                            value={s.distance}
                            onChange={(e) => run(setDistance, s.id, Number(e.target.value), currentNow)}
                            className="vp-range"
                            style={{
                              '--pct': `${(s.distance / maxCm) * 100}%`,
                              '--fill': fill,
                            }}
                          />

                          <div className="presets">
                            <button type="button" onClick={() => run(setDistance, s.id, 18, currentNow)}>18cm Alert</button>
                            <button type="button" onClick={() => run(setDistance, s.id, 48, currentNow)}>48cm Ideal</button>
                            <button type="button" onClick={() => run(setDistance, s.id, 240, currentNow)}>240cm Empty</button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Peta Sinkronisasi Langsung di Bawah Matrix */}
                <div className="vp-card">
                  <BasementMap
                    state={state}
                    now={currentNow}
                    selectedSlot={selectedSlotId}
                    onSelectSlot={setSelectedSlotId}
                    zoneFilter="all"
                  />
                </div>
              </div>

              {/* KOLOM KANAN: Smart Barrier Gate Relay (Separate Gate A & Gate B) + Revenue + EV + Log */}
              <div className="vp-stack" style={{ gap: 20 }}>
                <div className="vp-card">
                  <div className="flex flex-col gap-2.5 mb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="vp-card-title">Smart Barrier Gate Relay</h3>
                        <p className="vp-card-sub">Status Gate A (In) &amp; Gate B (Out) terpisah</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`vp-chip ${gateAMeta.tone}`}>
                        <GateAIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>Gate A (In): {gateAMeta.status}</span>
                      </span>
                      <span className={`vp-chip ${gateBMeta.tone}`}>
                        <GateBIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>Gate B (Out): {gateBMeta.status}</span>
                      </span>
                    </div>
                  </div>

                  <CctvFeed
                    title="LIVE CCTV • GATE A & BASEMENT"
                    plate={state.gate.lastPlateA || 'B 1240 VLR'}
                    slotId={selectedSlotId}
                    now={currentNow}
                  />

                  <div className="vp-between" style={{ marginTop: 12 }}>
                    <span className="vp-small vp-muted">Anti-Passback status</span>
                    <button
                      type="button"
                      className={`vp-chip ${state.gate.antiPassback ? 'free' : 'warn'}`}
                      style={{ border: '1px solid #047857', cursor: 'pointer' }}
                      onClick={() =>
                        run(patchState, (s) => {
                          s.gate.antiPassback = !s.gate.antiPassback;
                        })
                      }
                    >
                      {state.gate.antiPassback ? (
                        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>Anti-Passback {state.gate.antiPassback ? 'ON' : 'OFF'}</span>
                    </button>
                  </div>

                  {/* Quick Tap-In Simulator */}
                  <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px dashed var(--vp-line)' }}>
                    <div className="flex items-center gap-2">
                      <input
                        className="vp-input flex-1 min-w-0"
                        style={{ padding: '7px 10px', fontSize: 12.5 }}
                        aria-label="Masukkan kartu akses atau plat nomor untuk Tap In Gate A"
                        value={gateInput}
                        onChange={(e) => setGateInput(e.target.value)}
                        placeholder="Kartu (VP-01A) / Plat (B 1240 VLR)"
                      />
                      <button
                        type="button"
                        className="vp-btn sm gold shrink-0 whitespace-nowrap min-h-[44px] md:min-h-[38px]"
                        onClick={() => notify(run(tapIn, gateInput, currentNow))}
                      >
                        <ScanLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Tap In Gate A</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Apartment Revenue Overview */}
                <div className="vp-card">
                  <div className="vp-card-head" style={{ marginBottom: 6 }}>
                    <div>
                      <h3 className="vp-card-title">Apartment Revenue Overview</h3>
                      <p className="vp-card-sub">Langganan penghuni vs tarif per jam tamu</p>
                    </div>
                  </div>
                  <RevenueChart series={revSeries} breakdown={revSummary} />
                </div>

                {/* Smart EV Charging Queue & Billing kWh (B01–B04) */}
                <EvChargingPanel
                  evData={evData}
                  onSelectSlot={(id) => setSelectedSlotId(id)}
                  onAssignQueue={(slotId) => {
                    setSelectedSlotId(slotId);
                    notify(run(assignEvFromQueue, slotId, currentNow));
                  }}
                  onAddQueue={() =>
                    notify(
                      run(
                        addEvQueueItem,
                        {
                          plate: `B ${3000 + Math.floor(Math.random() * 5999)} EV`,
                          model: 'BYD Atto 3',
                          owner: 'Tamu EV Apartemen',
                        },
                        currentNow
                      )
                    )
                  }
                  onCheckoutEv={(ses) => notify(run(payAndExit, ses.id, 'QRIS EV Billing', currentNow))}
                />

                {/* Log Aktivitas Real-Time */}
                <div className="vp-card">
                  <div className="vp-card-head" style={{ marginBottom: 8 }}>
                    <h3 className="vp-card-title">Live System Event Log</h3>
                    <span className="vp-tiny vp-muted vp-num">{state.events.length} events</span>
                  </div>
                  <div className="vp-events" style={{ maxHeight: 230 }}>
                    {state.events.slice(0, 15).map((ev) => (
                      <div key={ev.id} className="vp-event">
                        <span className={`d ${ev.level}`} />
                        <time className="vp-num">{clockSec(ev.at)}</time>
                        <span>{ev.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 2: GATE BARRIER CONTROL + ANPR + POS KASIR ==================== */}
          {section === 'gate' && (
            <div id="admin-panel-gate" role="tabpanel" aria-labelledby="admin-tab-gate" className="vp-admin-grid">
              <div className="vp-stack" style={{ gap: 20 }}>
                {/* Live ANPR Camera AI Viewfinders (Gate A & Gate B) */}
                <div className="vp-card">
                  <div className="vp-card-head" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
                    <div>
                      <h2 className="vp-card-title" style={{ fontSize: 18 }}>
                        Live ANPR Camera HUD — Gate A (In) &amp; Gate B (Out)
                      </h2>
                      <p className="vp-card-sub">
                        Pembacaan OCR plat nomor otomatis &amp; status keputusan palang barrier real-time.
                      </p>
                    </div>
                    {(!anprAOpen || !anprBOpen) && (
                      <button
                        type="button"
                        className="vp-btn sm min-h-[44px]"
                        onClick={() => {
                          setDismissedAnprA(null);
                          setDismissedAnprB(null);
                        }}
                      >
                        <ScanLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Tampilkan Semua Kamera ANPR</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                    <AnprViewfinder
                      gateLabel="GATE A • ENTRY (IN)"
                      plate={evA?.plate || state.gate?.lastPlateA || 'B 1029 EVX'}
                      status={state.gate?.aMaintenance ? 'DENIED_MAINT' : evA?.status || 'GRANTED'}
                      reason={
                        state.gate?.aMaintenance
                          ? state.gate?.aMaintenanceReason || 'Gate A sedang maintenance'
                          : evA?.reason
                      }
                      confidence={evA?.confidence || 99.4}
                      timestampText={evA?.at ? clockSec(evA.at) : undefined}
                      open={anprAOpen}
                      onDismiss={() => setDismissedAnprA(evA?.at ?? null)}
                    />

                    <AnprViewfinder
                      gateLabel="GATE B • EXIT (OUT)"
                      plate={evB?.plate || state.gate?.lastPlateB || 'D 6620 TAM'}
                      status={state.gate?.bMaintenance ? 'DENIED_MAINT' : evB?.status || 'PAID'}
                      reason={
                        state.gate?.bMaintenance
                          ? state.gate?.bMaintenanceReason || 'Gate B sedang maintenance'
                          : evB?.reason
                      }
                      confidence={evB?.confidence || 99.4}
                      timestampText={evB?.at ? clockSec(evB.at) : undefined}
                      open={anprBOpen}
                      onDismiss={() => setDismissedAnprB(evB?.at ?? null)}
                    />
                  </div>
                </div>

                {/* Gate A Entry Simulator + Per-Gate Manual Override & Maintenance Interlock */}
                <div className="vp-card">
                  <h2 className="vp-card-title" style={{ marginBottom: 6 }}>
                    Simulator Gate Masuk (Gate A) &amp; Kontrol Override / Maintenance Interlock
                  </h2>
                  <p className="vp-card-sub" style={{ marginBottom: 14 }}>
                    Uji Tap Access Card (`VP-01A` s/d `VP-18B`), ANPR Plat Tamu (`B 7788 XYZ`), atau kunci gerbang dalam mode Maintenance Interlock.
                  </p>

                  {/* LED Matrix Signboard di Ramp Masuk */}
                  <div className="vp-signboard" style={{ marginBottom: 16 }}>
                    <div>
                      <span>CAR SLOTS (B1)</span>
                      <b className={`vp-num ${occ.car.free === 0 ? 'full' : ''}`}>
                        {occ.car.free === 0 ? 'FULL' : `${occ.car.free} FREE`}
                      </b>
                    </div>
                    <div>
                      <span>VISITOR BAY</span>
                      <b className={`vp-num ${occ.visitorCarFree === 0 ? 'full' : ''}`}>
                        {occ.visitorCarFree === 0 ? 'FULL' : `${occ.visitorCarFree} FREE`}
                      </b>
                    </div>
                    <div>
                      <span>MOTORCYCLE POD</span>
                      <b className={`vp-num ${occ.moto.free === 0 ? 'full' : ''}`}>
                        {occ.moto.free === 0 ? 'FULL' : `${occ.moto.free} FREE`}
                      </b>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 mb-3.5">
                    <input
                      className="vp-input flex-1 min-w-0"
                      aria-label="Masukkan Access Card atau plat nomor untuk simulasi Gate A"
                      value={gateInput}
                      onChange={(e) => setGateInput(e.target.value)}
                      placeholder="Access Card (VP-01A) atau Plat Nomor (D 1234 ABC)"
                    />
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        className="vp-btn gold min-h-[44px] whitespace-nowrap flex-1 sm:flex-initial"
                        onClick={() => notify(run(tapIn, gateInput, currentNow))}
                      >
                        <Car className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Tap In Mobil</span>
                      </button>
                      <button
                        type="button"
                        className="vp-btn dark min-h-[44px] whitespace-nowrap flex-1 sm:flex-initial"
                        onClick={() => notify(run(tapIn, gateInput, currentNow, { vehicleType: 'moto' }))}
                      >
                        <Bike className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Tap In Motor</span>
                      </button>
                    </div>
                  </div>

                  <div className="vp-row wrap" style={{ gap: 8 }}>
                    <span className="vp-tiny vp-muted">Contoh Uji Cepat:</span>
                    {[
                      ['VP-02A', 'Penghuni Diluar (Rafi • A01)'],
                      ['VP-01A', 'Uji Anti-Passback (Nadia • Sudah di A17)'],
                      ['VP-07B', 'Langganan Habis (Ayu • Tarif Tamu)'],
                      ['B 9090 VIP', 'Tamu Reservasi VIP (Slot A19)'],
                    ].map(([code, desc]) => (
                      <button
                        key={code}
                        type="button"
                        className="vp-btn sm min-h-[44px]"
                        onClick={() => {
                          setGateInput(code);
                          notify(run(tapIn, code, currentNow));
                        }}
                      >
                        {code} — {desc}
                      </button>
                    ))}
                  </div>

                  {/* Per-Gate Visual Barrier + Manual Override + Maintenance Interlock */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
                    {/* Gate A Control Box */}
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col gap-3">
                      <div className="vp-between flex-wrap">
                        <span className="text-sm font-bold text-slate-900">Gate A (In — Entry)</span>
                        <span className={`vp-chip ${gateAMeta.tone}`}>
                          <GateAIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{gateAMeta.label}</span>
                        </span>
                      </div>

                      <div className={`vp-barrier ${state.gate.a === 'open' && !state.gate.aMaintenance ? 'open' : ''}`}>
                        <div className="post" />
                        <div className="light" />
                        <div className="arm" />
                        <div className="lbl">GATE A (IN) • {gateAMeta.status}</div>
                      </div>

                      <div className="flex flex-col gap-2">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={Boolean(state.gate.aMaintenance)}
                            className={`vp-btn sm min-h-[44px] flex-1 ${state.gate.a === 'open' ? 'dark' : 'gold'}`}
                            onClick={() =>
                              notify(
                                run(
                                  toggleGateManual,
                                  'a',
                                  state.gate.a !== 'open',
                                  'Override manual operator Gate A',
                                  currentNow
                                )
                              )
                            }
                          >
                            {state.gate.a === 'open' ? (
                              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            ) : (
                              <Unlock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            )}
                            <span>
                              {state.gate.aMaintenance
                                ? 'Interlock Maintenance'
                                : state.gate.a === 'open'
                                ? 'Tutup Manual Gate A'
                                : 'Buka Manual Gate A'}
                            </span>
                          </button>

                          <button
                            type="button"
                            className={`vp-btn sm min-h-[44px] flex-1 ${state.gate.aMaintenance ? 'green' : 'danger'}`}
                            onClick={() =>
                              notify(
                                run(
                                  setGateMaintenance,
                                  'a',
                                  !state.gate.aMaintenance,
                                  maintReasonA,
                                  currentNow
                                )
                              )
                            }
                          >
                            <Wrench className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>
                              {state.gate.aMaintenance ? 'Selesai Maintenance' : 'Maintenance Lock'}
                            </span>
                          </button>
                        </div>

                        <input
                          className="vp-input"
                          style={{ padding: '7px 10px', fontSize: 12 }}
                          aria-label="Alasan Maintenance Gate A"
                          value={maintReasonA}
                          onChange={(e) => setMaintReasonA(e.target.value)}
                          placeholder="Catatan maintenance Gate A..."
                        />
                      </div>
                    </div>

                    {/* Gate B Control Box */}
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col gap-3">
                      <div className="vp-between flex-wrap">
                        <span className="text-sm font-bold text-slate-900">Gate B (Out — Exit)</span>
                        <span className={`vp-chip ${gateBMeta.tone}`}>
                          <GateBIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{gateBMeta.label}</span>
                        </span>
                      </div>

                      <div className={`vp-barrier ${state.gate.b === 'open' && !state.gate.bMaintenance ? 'open' : ''}`}>
                        <div className="post" />
                        <div className="light" />
                        <div className="arm" />
                        <div className="lbl">GATE B (OUT) • {gateBMeta.status}</div>
                      </div>

                      <div className="flex flex-col gap-2">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={Boolean(state.gate.bMaintenance)}
                            className={`vp-btn sm min-h-[44px] flex-1 ${state.gate.b === 'open' ? 'dark' : 'gold'}`}
                            onClick={() =>
                              notify(
                                run(
                                  toggleGateManual,
                                  'b',
                                  state.gate.b !== 'open',
                                  'Override manual operator Gate B',
                                  currentNow
                                )
                              )
                            }
                          >
                            {state.gate.b === 'open' ? (
                              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            ) : (
                              <Unlock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            )}
                            <span>
                              {state.gate.bMaintenance
                                ? 'Interlock Maintenance'
                                : state.gate.b === 'open'
                                ? 'Tutup Manual Gate B'
                                : 'Buka Manual Gate B'}
                            </span>
                          </button>

                          <button
                            type="button"
                            className={`vp-btn sm min-h-[44px] flex-1 ${state.gate.bMaintenance ? 'green' : 'danger'}`}
                            onClick={() =>
                              notify(
                                run(
                                  setGateMaintenance,
                                  'b',
                                  !state.gate.bMaintenance,
                                  maintReasonB,
                                  currentNow
                                )
                              )
                            }
                          >
                            <Wrench className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>
                              {state.gate.bMaintenance ? 'Selesai Maintenance' : 'Maintenance Lock'}
                            </span>
                          </button>
                        </div>

                        <input
                          className="vp-input"
                          style={{ padding: '7px 10px', fontSize: 12 }}
                          aria-label="Alasan Maintenance Gate B"
                          value={maintReasonB}
                          onChange={(e) => setMaintReasonB(e.target.value)}
                          placeholder="Catatan maintenance Gate B..."
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* POS Kasir Terminal Gate B */}
                <div className="vp-card">
                  <div className="vp-card-head" style={{ flexWrap: 'wrap', marginBottom: 12 }}>
                    <div>
                      <h3 className="vp-card-title" style={{ fontSize: 18 }}>
                        Terminal POS Kasir &amp; Checkout Gate B
                      </h3>
                      <p className="vp-card-sub">
                        Cari plat nomor/kartu atau klik baris pada tabel kendaraan aktif di bawah untuk memproses pembayaran QRIS / Tunai.
                      </p>
                    </div>
                    <span className={`vp-chip ${gateBMeta.tone}`}>
                      <GateBIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Gate B: {gateBMeta.status}</span>
                    </span>
                  </div>

                  {state.gate.bMaintenance && (
                    <div className="vp-alert-box warn" style={{ marginBottom: 14 }}>
                      <Wrench className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <b>Gate B dalam Mode Maintenance Interlock:</b> Pembayaran keluar (`payAndExit`) akan ditolak otomatis hingga maintenance dinonaktifkan.
                      </div>
                    </div>
                  )}

                  {/* Search Input & Quick Load Chips */}
                  <div className="flex flex-wrap gap-2.5 mb-3">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        className="vp-input"
                        style={{ paddingLeft: 36 }}
                        aria-label="Cari plat nomor atau Access Card di POS Kasir"
                        value={posQuery}
                        onChange={(e) => {
                          setPosQuery(e.target.value);
                          setPosReceipt(null);
                          setQrisFailed(false);
                        }}
                        placeholder="Masukkan plat nomor (mis. B 8080 EVF) atau Access Card (VP-01A)..."
                      />
                    </div>
                    {posQuery && (
                      <button
                        type="button"
                        className="vp-btn sm min-h-[44px]"
                        onClick={() => handleLoadPos('')}
                      >
                        Bersihkan
                      </button>
                    )}
                  </div>

                  <div className="vp-row wrap" style={{ gap: 6, marginBottom: 16 }}>
                    <span className="vp-tiny vp-muted">Muat Cepat:</span>
                    {state.sessions
                      .filter((s) => s.phase === 'parked')
                      .slice(0, 5)
                      .map((ses) => (
                        <button
                          key={ses.id}
                          type="button"
                          className={`vp-btn sm min-h-[44px] ${
                            posQuote?.ok && posQuote.session.id === ses.id ? 'gold' : ''
                          }`}
                          onClick={() => handleLoadPos(ses.plate)}
                        >
                          <span>{ses.slotId} • {ses.plate}</span>
                        </button>
                      ))}
                  </div>

                  {/* POS Receipt Result after successful payAndExit */}
                  {posReceipt?.receipt ? (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 flex flex-col gap-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-2 text-sm font-bold text-emerald-900">
                          <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0" aria-hidden="true" />
                          <span>Pembayaran Berhasil — Palang Gate B Terbuka</span>
                        </div>
                        <button
                          type="button"
                          className="vp-btn sm min-h-[44px]"
                          onClick={() => {
                            setPosReceipt(null);
                            setPosQuery('');
                          }}
                        >
                          Transaksi Baru
                        </button>
                      </div>

                      {posReceipt.method === 'Tunai' && posReceipt.cashPaid !== null && (
                        <div className="grid grid-cols-2 gap-2 rounded-xl border border-emerald-200 bg-white p-3 text-xs">
                          <div>
                            <span className="vp-muted">Uang Diterima:</span>{' '}
                            <b className="vp-num">{rupiah(posReceipt.cashPaid)}</b>
                          </div>
                          <div className="text-right">
                            <span className="vp-muted">Kembalian:</span>{' '}
                            <b className="vp-num text-emerald-800">{rupiah(posReceipt.change)}</b>
                          </div>
                        </div>
                      )}

                      {Array.isArray(posReceipt.breakdown) && posReceipt.breakdown.length > 0 && (
                        <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
                          <div className="vp-tiny vp-bold vp-muted mb-1.5">RINCIAN ITEM STRUK</div>
                          {posReceipt.breakdown.map((item, idx) => (
                            <div key={idx} className="vp-kv" style={{ padding: '4px 0', fontSize: 12.5 }}>
                              <span className="text-slate-700">{item.label}</span>
                              <b className="vp-num">
                                {item.amount < 0 ? `- ${rupiah(Math.abs(item.amount))}` : rupiah(item.amount)}
                              </b>
                            </div>
                          ))}
                        </div>
                      )}

                      <AnimatedTicket
                        mode="receipt"
                        ticketId={posReceipt.receipt.invoiceNo || posReceipt.receipt.id}
                        plate={posReceipt.receipt.plate}
                        slotId={posReceipt.receipt.slotId || 'B1'}
                        status="PAID"
                        barcodeValue={`${posReceipt.receipt.invoiceNo || posReceipt.receipt.id}-${posReceipt.receipt.plate}`}
                        amount={posReceipt.receipt.amount}
                        date={posReceipt.receipt.at}
                        durationText={posReceipt.receipt.durationText}
                        paymentMethod={posReceipt.receipt.method}
                        qrSlot={
                          <QrMatrixSvg
                            value={`${posReceipt.receipt.invoiceNo || posReceipt.receipt.id}:${posReceipt.receipt.plate}:${posReceipt.receipt.amount}`}
                            size={84}
                          />
                        }
                      />
                    </div>
                  ) : posQuote && !posQuote.ok ? (
                    <div className="vp-alert-box warn">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{posQuote.message}</span>
                    </div>
                  ) : posQuote?.ok ? (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                      {/* Left: Itemized Bill Breakdown */}
                      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4">
                        <div className="vp-between flex-wrap">
                          <div className="flex items-center gap-2">
                            <Plate>{posQuote.session.plate}</Plate>
                            <span className="vp-chip occupied vp-num">Slot {posQuote.session.slotId}</span>
                          </div>
                          <span className="vp-tiny vp-muted vp-num">
                            {posQuote.bill.minutes} mnt ({posQuote.bill.hours} jam tagih)
                          </span>
                        </div>

                        <div className="text-xs text-slate-600">
                          {posQuote.session.model} • {posQuote.session.kind === 'resident' ? 'Penghuni' : 'Tamu'} •{' '}
                          <b>{posQuote.bill.reason}</b>
                        </div>

                        <div className="border-t border-dashed border-slate-200 pt-2">
                          <div className="vp-tiny vp-bold vp-muted mb-1">RINCIAN TAGIHAN KELUAR</div>
                          {(posQuote.bill.breakdown || []).map((line, idx) => (
                            <div key={idx} className="vp-kv" style={{ padding: '6px 0', fontSize: 13 }}>
                              <span className="text-slate-700">{line.label}</span>
                              <b className="vp-num">
                                {line.amount < 0 ? `- ${rupiah(Math.abs(line.amount))}` : rupiah(line.amount)}
                              </b>
                            </div>
                          ))}
                        </div>

                        <div className="vp-between rounded-xl bg-slate-900 text-white px-3.5 py-3 mt-auto">
                          <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                            Total Tagihan
                          </span>
                          <span className="text-xl font-extrabold vp-num text-[#E2BD45]">
                            {posQuote.bill.fee === 0 ? 'Rp 0 (Gratis)' : rupiah(posQuote.bill.fee)}
                          </span>
                        </div>
                      </div>

                      {/* Right: Payment Method Terminal (QRIS & Tunai) */}
                      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4">
                        <div className="vp-seg" style={{ width: '100%' }}>
                          <button
                            type="button"
                            style={{ flex: 1 }}
                            className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 ${
                              posMethod === 'QRIS' ? 'active' : ''
                            }`}
                            onClick={() => {
                              setPosMethod('QRIS');
                              setQrisFailed(false);
                            }}
                          >
                            <QrCode className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>QRIS Dinamis</span>
                          </button>
                          <button
                            type="button"
                            style={{ flex: 1 }}
                            className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 ${
                              posMethod === 'Tunai' ? 'active' : ''
                            }`}
                            onClick={() => {
                              setPosMethod('Tunai');
                              setQrisFailed(false);
                            }}
                          >
                            <Banknote className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>Tunai (Cash)</span>
                          </button>
                        </div>

                        {posMethod === 'QRIS' ? (
                          <div className="flex flex-col gap-3">
                            {qrisFailed ? (
                              <div className="rounded-xl border border-red-300 bg-red-50 p-3.5 flex flex-col gap-3">
                                <div className="flex items-start gap-2 text-red-900">
                                  <XCircle className="h-5 w-5 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
                                  <div className="text-xs leading-relaxed">
                                    <b>Pembayaran QRIS Gagal (Issuer Timeout / Ditolak)</b>
                                    <div>
                                      Verifikasi pembayaran sebesar <b className="vp-num">{rupiah(posFee)}</b> tidak diterima gateway. Pilih pemulihan di bawah:
                                    </div>
                                  </div>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    className="vp-btn sm gold min-h-[44px] flex-1"
                                    onClick={() => {
                                      setQrisFailed(false);
                                      toast('Kode QRIS baru siap dipindai ulang.', 'info');
                                    }}
                                  >
                                    <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                    <span>Coba Ulang QRIS</span>
                                  </button>
                                  <button
                                    type="button"
                                    className="vp-btn sm dark min-h-[44px] flex-1"
                                    onClick={() => {
                                      setQrisFailed(false);
                                      setPosMethod('Tunai');
                                    }}
                                  >
                                    <Banknote className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                    <span>Ganti ke Tunai</span>
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <div className="flex flex-col sm:flex-row items-center gap-3.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                                  <QrMatrixSvg
                                    value={`VELORA-POS:${posQuote.session.id}:${posQuote.session.plate}:${posFee}`}
                                    size={118}
                                  />
                                  <div className="flex-1 text-center sm:text-left min-w-0">
                                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                      QRIS VELORA PARK • NMID 10202604
                                    </div>
                                    <div className="text-lg font-extrabold text-slate-900 vp-num mt-0.5">
                                      {rupiah(posFee)}
                                    </div>
                                    <div className="text-xs text-slate-600 mt-1">
                                      Scan dari e-wallet/m-banking tamu, lalu klik konfirmasi lunas di bawah.
                                    </div>
                                  </div>
                                </div>

                                <div className="flex flex-col sm:flex-row gap-2">
                                  <button
                                    type="button"
                                    className="vp-btn green min-h-[44px] flex-1"
                                    onClick={() => handlePosPayment('QRIS')}
                                  >
                                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                                    <span>Konfirmasi QRIS Lunas</span>
                                  </button>
                                  <button
                                    type="button"
                                    className="vp-btn danger min-h-[44px]"
                                    onClick={() => {
                                      setQrisFailed(true);
                                      toast('Simulasi QRIS gagal: koneksi ke issuer terputus.', 'error');
                                    }}
                                  >
                                    <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                                    <span>Simulasi QRIS Gagal</span>
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-col gap-3">
                            <div>
                              <label htmlFor="pos-cash-input" className="vp-label">
                                Uang Tunai Diterima (Rp)
                              </label>
                              <input
                                id="pos-cash-input"
                                type="text"
                                inputMode="numeric"
                                className="vp-input vp-num"
                                value={cashInput}
                                onChange={(e) => setCashInput(e.target.value.replace(/[^0-9]/g, ''))}
                                placeholder={posFee > 0 ? `Minimal ${posFee}` : '0'}
                              />
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              {[
                                ['Uang Pas', posFee],
                                ['Rp 10rb', 10000],
                                ['Rp 20rb', 20000],
                                ['Rp 50rb', 50000],
                                ['Rp 100rb', 100000],
                              ].map(([lbl, amt]) => (
                                <button
                                  key={lbl}
                                  type="button"
                                  className="vp-btn sm min-h-[44px] vp-num"
                                  onClick={() => setCashInput(String(amt))}
                                >
                                  {lbl}
                                </button>
                              ))}
                            </div>

                            <div
                              className={`vp-alert-box ${
                                posFee === 0 || (parsedCash > 0 && cashChange >= 0)
                                  ? 'success'
                                  : parsedCash > 0
                                  ? 'danger'
                                  : 'info'
                              }`}
                            >
                              {posFee === 0 ? (
                                <>
                                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                                  <span className="vp-num">Tagihan Rp 0 (Gratis) — Kembalian Rp 0</span>
                                </>
                              ) : parsedCash === 0 ? (
                                <>
                                  <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                                  <span className="vp-num">Masukkan nominal tunai (tagihan {rupiah(posFee)}).</span>
                                </>
                              ) : cashChange < 0 ? (
                                <>
                                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                                  <span className="vp-num">
                                    Kurang <b>{rupiah(Math.abs(cashChange))}</b> dari total tagihan.
                                  </span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                                  <span className="vp-num">
                                    Kembalian: <b>{rupiah(cashChange)}</b>
                                  </span>
                                </>
                              )}
                            </div>

                            <button
                              type="button"
                              disabled={posFee > 0 && cashChange < 0}
                              className="vp-btn gold block min-h-[44px]"
                              onClick={() => handlePosPayment('Tunai', parsedCash)}
                            >
                              <Banknote className="h-4 w-4 shrink-0" aria-hidden="true" />
                              <span>Bayar Tunai &amp; Buka Gate B</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center text-xs text-slate-600">
                      Pilih salah satu kendaraan dari chip <b>Muat Cepat</b> atau klik baris di tabel <b>Kendaraan Parkir Aktif</b> di bawah untuk memulai transaksi POS.
                    </div>
                  )}
                </div>

                {/* Daftar Kendaraan Aktif (Static Table — NO row/cell animations!) */}
                <div className="vp-card">
                  <div className="vp-card-head" style={{ marginBottom: 10 }}>
                    <div>
                      <h3 className="vp-card-title">Kendaraan Parkir Aktif (Klik Baris untuk Muat ke POS)</h3>
                      <p className="vp-card-sub">Daftar sesi kendaraan di dalam Basement B1 saat ini</p>
                    </div>
                    <span className="vp-chip occupied vp-num">{state.sessions.length} kendaraan</span>
                  </div>
                  <div className="vp-table-wrap">
                    <table className="vp-table">
                      <thead>
                        <tr>
                          <th>Slot</th>
                          <th>Plat Nomor</th>
                          <th>Kategori</th>
                          <th className="num">Durasi</th>
                          <th className="num">Tagihan</th>
                          <th>Aksi POS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {state.sessions.map((ses) => {
                          const bill = computeFee(state, ses, currentNow);
                          const isLoaded = posQuote?.ok && posQuote.session.id === ses.id;
                          return (
                            <tr
                              key={ses.id}
                              onClick={() => handleLoadPos(ses.plate)}
                              style={{
                                cursor: 'pointer',
                                background: isLoaded ? '#fffbeb' : undefined,
                              }}
                            >
                              <td><b className="vp-num">{ses.slotId}</b></td>
                              <td><Plate>{ses.plate}</Plate></td>
                              <td>
                                <span className="inline-flex items-center gap-1.5">
                                  {ses.kind === 'resident' ? (
                                    <Building2 className="h-3.5 w-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                                  ) : (
                                    <Car className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                                  )}
                                  <span>{ses.kind === 'resident' ? 'Penghuni' : 'Tamu'}</span>
                                </span>
                              </td>
                              <td className="num vp-num">{bill.minutes} mnt</td>
                              <td className="num vp-num">
                                <b>{bill.fee === 0 ? 'Gratis' : rupiah(bill.fee)}</b>
                                <div className="vp-tiny vp-muted">{bill.reason}</div>
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className={`vp-btn sm min-h-[44px] ${isLoaded ? 'dark' : 'gold'}`}
                                  disabled={ses.phase !== 'parked'}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleLoadPos(ses.plate);
                                  }}
                                >
                                  {ses.phase !== 'parked'
                                    ? ses.phase
                                    : isLoaded
                                    ? 'Aktif di POS'
                                    : 'Muat ke POS'}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Right Column: Kontrol Lingkungan & Evakuasi Darurat */}
              <div className="vp-stack">
                <div className="vp-card">
                  <h3 className="vp-card-title" style={{ marginBottom: 8 }}>Kontrol Lingkungan &amp; Darurat</h3>
                  <p className="vp-small vp-muted" style={{ marginBottom: 12 }}>
                    Simulasikan lonjakan gas buang CO di basement untuk menguji otomatisasi <i>Exhaust Fan</i> atau lakukan prosedur evakuasi darurat.
                  </p>
                  <button
                    type="button"
                    className="vp-btn warn block min-h-[44px]"
                    style={{ marginBottom: 10 }}
                    onClick={() => {
                      run(triggerCoSpike, currentNow);
                      toast('Simulasi lonjakan CO diaktifkan — Exhaust Fan menyala otomatis!', 'warn');
                    }}
                  >
                    <Wind className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Simulasikan Lonjakan Asap CO (&gt;35 ppm)</span>
                  </button>
                  <button
                    type="button"
                    className="vp-btn danger block min-h-[44px]"
                    onClick={() => setDangerModal('evacuate')}
                  >
                    <Siren className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Buka Semua Palang (Evakuasi Darurat)</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 3: VEHICLES & RESIDENTS ==================== */}
          {section === 'vehicles' && (
            <div id="admin-panel-vehicles" role="tabpanel" aria-labelledby="admin-tab-vehicles" className="vp-card">
              <div className="vp-card-head" style={{ flexWrap: 'wrap' }}>
                <div>
                  <h2 className="vp-card-title">Master Data Penghuni Apartemen (Tower A &amp; Tower B)</h2>
                  <p className="vp-card-sub">
                    Kelola kartu akses (`Access Pass`), slot dedicated, Smart Bollard, dan masa aktif langganan bulanan.
                  </p>
                </div>
                <button type="button" className="vp-btn sm min-h-[44px]" onClick={() => exportCsv('telemetry')}>
                  <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Export CSV Telemetri</span>
                </button>
              </div>

              <div className="vp-table-wrap" style={{ maxHeight: 560 }}>
                <table className="vp-table">
                  <thead>
                    <tr>
                      <th>Access Card</th>
                      <th>Nama Penghuni</th>
                      <th>Unit Apartemen</th>
                      <th>Paket</th>
                      <th className="num">Tarif/Bln</th>
                      <th>Slot Dedicated</th>
                      <th>Kendaraan</th>
                      <th>Status Langganan</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.residents.map((r) => {
                      const active = isSubscriptionActive(r, currentNow);
                      const inSession = state.sessions.find((s) => s.residentId === r.id);
                      const slotSt = r.assignedSlot ? state.slots[r.assignedSlot] : null;
                      const planObj = PLANS[r.plan] || PLANS.basic;
                      return (
                        <tr key={r.id}>
                          <td>
                            <b className="vp-num">{r.card}</b>
                            {r.cardBlocked && (
                              <span className="vp-chip danger" style={{ marginLeft: 6, fontSize: 10, padding: '1px 6px' }}>
                                <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
                                <span>BLOCKED</span>
                              </span>
                            )}
                          </td>
                          <td>{r.name}</td>
                          <td>{r.unit}</td>
                          <td>{planObj.name}</td>
                          <td className="num vp-num">{rupiah(planObj.price)}</td>
                          <td>
                            <b className="vp-num">{r.assignedSlot || 'Pool'}</b>
                            {slotSt?.bollard && (
                              <span className="vp-tiny vp-muted" style={{ display: 'block' }}>
                                Bollard: {slotSt.bollard.toUpperCase()}
                              </span>
                            )}
                          </td>
                          <td>
                            {r.vehicles.map((v) => (
                              <span key={v.plate} style={{ marginRight: 6 }}>
                                <Plate>{v.plate}</Plate>
                              </span>
                            ))}
                          </td>
                          <td>
                            <span className={`vp-chip ${active ? 'free' : 'danger'}`}>
                              {active ? (
                                <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                              ) : (
                                <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                              )}
                              <span>{active ? 'ACTIVE' : 'EXPIRED'}</span>
                            </span>
                          </td>
                          <td>
                            <div className="vp-row wrap" style={{ gap: 6 }}>
                              {!inSession ? (
                                <button
                                  type="button"
                                  className="vp-btn sm gold min-h-[44px]"
                                  onClick={() => notify(run(tapIn, r.card, currentNow))}
                                >
                                  Tap In
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="vp-btn sm min-h-[44px]"
                                  onClick={() => notify(run(payAndExit, inSession.id, 'Langganan', currentNow))}
                                >
                                  Tap Out
                                </button>
                              )}
                              <button
                                type="button"
                                className={`vp-btn sm min-h-[44px] ${r.cardBlocked ? 'green' : 'danger'}`}
                                onClick={() =>
                                  notify(run(toggleBlockAccessCard, r.id, 'Diblokir oleh Admin', currentNow))
                                }
                              >
                                {r.cardBlocked ? (
                                  <Unlock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                ) : (
                                  <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                )}
                                <span>{r.cardBlocked ? 'Buka Blokir' : 'Blokir Kartu'}</span>
                              </button>
                              {!active && (
                                <button
                                  type="button"
                                  className="vp-btn sm green min-h-[44px]"
                                  onClick={() => {
                                    run(patchState, (s) => {
                                      const target = s.residents.find((x) => x.id === r.id);
                                      if (target) target.subscriptionUntil = currentNow + 30 * 24 * 3600 * 1000;
                                    });
                                    toast(`Langganan ${r.name} diperpanjang +30 hari.`, 'success');
                                  }}
                                >
                                  Perpanjang +30h
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== TAB 4: REVENUE & UPGRADED ROI B2B ==================== */}
          {section === 'revenue' && (
            <div id="admin-panel-revenue" role="tabpanel" aria-labelledby="admin-tab-revenue" className="vp-admin-grid">
              <div className="vp-stack" style={{ gap: 20 }}>
                <div className="vp-card">
                  <div className="vp-card-head" style={{ flexWrap: 'wrap', marginBottom: 12 }}>
                    <div>
                      <h2 className="vp-card-title" style={{ marginBottom: 4 }}>
                        Kalkulator Investasi &amp; ROI B2B (Proyeksi 36 Bulan)
                      </h2>
                      <p className="vp-card-sub">
                        Pilih preset skala properti atau sesuaikan slider/input untuk menghitung CAPEX perangkat keras, OPEX SaaS, dan titik impas (<i>Break-Even Point</i>).
                      </p>
                    </div>
                  </div>

                  {/* 3 Property Scale Presets */}
                  <div className="mb-4">
                    <div className="vp-tiny vp-bold vp-muted mb-2 inline-flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>PRESET SKALA PROPERTI</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 items-stretch">
                      {ROI_PRESETS.map((preset) => {
                        const isActive = activePresetId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => setRoiInput((prev) => ({ ...prev, ...preset.values }))}
                            className={`flex h-full flex-col items-start justify-between gap-1 rounded-xl border p-3 text-left transition-colors min-h-[44px] ${
                              isActive
                                ? 'border-[#C9A227] bg-[#fffbeb] text-slate-900'
                                : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-white'
                            }`}
                          >
                            <span className="text-xs font-bold leading-snug">{preset.label}</span>
                            <span className="text-[11px] text-slate-600 vp-num">{preset.sub}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Paired Numeric Inputs & Interactive Range Sliders */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 items-stretch">
                    {ROI_SLIDER_FIELDS.map(([key, label, min, max, step, isCurrency]) => {
                      const val = Number(roiInput[key] ?? min);
                      const pct = Math.max(0, Math.min(100, ((val - min) / Math.max(1, max - min)) * 100));
                      return (
                        <div key={key} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                          <div className="flex items-start justify-between gap-2 min-h-[34px] mb-1.5">
                            <label htmlFor={`roi-${key}`} className="text-xs font-semibold text-slate-700 leading-snug">
                              {label}
                            </label>
                            <span className="text-[11px] font-bold text-slate-900 vp-num shrink-0 whitespace-nowrap">
                              {isCurrency ? rupiahShort(val) : key === 'leakagePct' ? `${val}%` : val}
                            </span>
                          </div>
                          <div>
                            <input
                              id={`roi-${key}`}
                              type="number"
                              className="vp-input vp-num"
                              style={{ padding: '7px 10px', fontSize: 13, marginBottom: 8 }}
                              min={min}
                              max={max}
                              step={step}
                              value={val}
                              onChange={(e) => handleRoiFieldChange(key, e.target.value, min, max)}
                            />
                            <input
                              type="range"
                              aria-label={`Slider ${label}`}
                              min={min}
                              max={max}
                              step={step}
                              value={val}
                              onChange={(e) => handleRoiFieldChange(key, e.target.value, min, max)}
                              className="vp-range"
                              style={{ '--pct': `${pct}%`, '--fill': '#c9a227' }}
                            />
                            <div className="vp-between vp-tiny vp-muted vp-num mt-1">
                              <span>{isCurrency ? rupiahShort(min) : min}</span>
                              <span>{isCurrency ? rupiahShort(max) : max}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* KPI Ringkas ROI (4 Kolom Simetris) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mt-4">
                    <div className="vp-kpi">
                      <div className="k">Total Investasi Awal (CAPEX)</div>
                      <div className="v vp-num">{rupiahShort(roi.capex)}</div>
                      <div className="s vp-num">{roiInput.carSlots + roiInput.motoSlots} slot • {roiInput.gateLanes} gate</div>
                    </div>
                    <div className="vp-kpi">
                      <div className="k">Manfaat Bersih / Bulan</div>
                      <div className="v vp-num" style={{ color: '#047857' }}>{rupiahShort(roi.net)}</div>
                      <div className="s vp-num">Benefit {rupiahShort(roi.benefit)} - OPEX {rupiahShort(roi.opex)}</div>
                    </div>
                    <div className="vp-kpi">
                      <div className="k">Estimasi Balik Modal (BEP)</div>
                      <div className="v vp-num" style={{ color: '#8a6d0b' }}>
                        {roiTimeline.bepMonth ? `Bulan ke-${roiTimeline.bepMonth}` : Number.isFinite(roi.payback) ? `${roi.payback.toFixed(1)} bln` : '—'}
                      </div>
                      <div className="s vp-num">
                        Payback {roiTimeline.paybackMonths !== null ? `${roiTimeline.paybackMonths} bln` : '—'}
                      </div>
                    </div>
                    <div className="vp-kpi">
                      <div className="k">ROI 3 Tahun (36 Bln)</div>
                      <div className="v vp-num" style={{ color: '#047857' }}>{Math.round(roi.roi3y)}%</div>
                      <div className="s">Return on Investment</div>
                    </div>
                  </div>

                  {/* Break-Even Timeline Chart (36 Months) */}
                  <div className="mt-4 pt-4 border-t border-slate-200">
                    <h3 className="vp-card-title" style={{ marginBottom: 6 }}>
                      Proyeksi Kurva Break-Even Point (36 Bulan)
                    </h3>
                    <RoiBreakEvenChart roiTimeline={roiTimeline} />
                  </div>

                  {/* Itemized CAPEX & OPEX Table (Static Table — right-aligned .num) */}
                  <div className="mt-4">
                    <h3 className="vp-card-title" style={{ marginBottom: 8 }}>
                      Rincian CAPEX, OPEX &amp; Manfaat Finansial Bulanan
                    </h3>
                    <div className="vp-table-wrap">
                      <table className="vp-table">
                        <thead>
                          <tr>
                            <th>Komponen Finansial</th>
                            <th>Kategori</th>
                            <th>Keterangan Teknis</th>
                            <th className="num">Nilai (Rp)</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td>Node Sensor Ultrasonik (JSN-SR04T + ESP32)</td>
                            <td>CAPEX</td>
                            <td className="vp-num">{roiInput.carSlots} mobil + {roiInput.motoSlots} motor</td>
                            <td className="num vp-num">{rupiah(roiTimeline.breakdown.sensors)}</td>
                          </tr>
                          <tr>
                            <td>ESP-NOW / MQTT Gateway</td>
                            <td>CAPEX</td>
                            <td className="vp-num">
                              {Math.ceil((roiInput.carSlots + roiInput.motoSlots) / Math.max(1, roiInput.gatewayPer))} unit (@ 1/{roiInput.gatewayPer} slot)
                            </td>
                            <td className="num vp-num">{rupiah(roiTimeline.breakdown.gateways)}</td>
                          </tr>
                          <tr>
                            <td>Sistem Gate (Barrier + Kamera ANPR + RFID)</td>
                            <td>CAPEX</td>
                            <td className="vp-num">{roiInput.gateLanes} lajur masuk/keluar</td>
                            <td className="num vp-num">{rupiah(roiTimeline.breakdown.gates)}</td>
                          </tr>
                          <tr>
                            <td>Instalasi, Kabel &amp; Commissioning</td>
                            <td>CAPEX</td>
                            <td className="vp-num">{roiInput.installPct}% dari perangkat keras</td>
                            <td className="num vp-num">{rupiah(roiTimeline.breakdown.install)}</td>
                          </tr>
                          <tr style={{ background: '#f8fafc', fontWeight: 700 }}>
                            <td>Total Investasi Awal (CAPEX)</td>
                            <td>CAPEX</td>
                            <td>Investasi awal satu kali</td>
                            <td className="num vp-num">{rupiah(roiTimeline.breakdown.capex)}</td>
                          </tr>
                          <tr>
                            <td>Cloud SaaS &amp; Maintenance Platform</td>
                            <td>OPEX / Bln</td>
                            <td className="vp-num">{roiInput.carSlots + roiInput.motoSlots} slot × {rupiah(roiInput.saasPerSlot)}</td>
                            <td className="num vp-num">- {rupiah(roiTimeline.breakdown.opex)}</td>
                          </tr>
                          <tr>
                            <td>Pemulihan Kebocoran Kasir Manual</td>
                            <td>Benefit / Bln</td>
                            <td className="vp-num">{roiInput.leakagePct}% dari omzet tamu ({rupiahShort(roi.visitorMonthly)}/bln)</td>
                            <td className="num vp-num" style={{ color: '#047857' }}>+ {rupiah(roi.leakageRecovered)}</td>
                          </tr>
                          <tr>
                            <td>Upgrade Langganan Smart Bollard</td>
                            <td>Benefit / Bln</td>
                            <td className="vp-num">{roiInput.premiumSubsCount} penghuni × {rupiahShort(roiInput.premiumSubDelta)}</td>
                            <td className="num vp-num" style={{ color: '#047857' }}>+ {rupiah(roi.premiumRevenue)}</td>
                          </tr>
                          <tr>
                            <td>Efisiensi Operasional Pos Kasir</td>
                            <td>Benefit / Bln</td>
                            <td className="vp-num">{roiInput.staffSaved} shift × {rupiahShort(roiInput.staffCost)}</td>
                            <td className="num vp-num" style={{ color: '#047857' }}>+ {rupiah(roi.staffSaving)}</td>
                          </tr>
                          <tr style={{ background: '#ecfdf5', fontWeight: 700 }}>
                            <td>Manfaat Bersih per Bulan (Net Cashflow)</td>
                            <td>NET / Bln</td>
                            <td>Total Benefit dikurangi OPEX SaaS</td>
                            <td className="num vp-num" style={{ color: '#047857' }}>{rupiah(roiTimeline.net)}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: RevenueChart + revenueBreakdown Summary */}
              <div className="vp-stack" style={{ gap: 20 }}>
                <div className="vp-card">
                  <h3 className="vp-card-title" style={{ marginBottom: 8 }}>
                    Apartment Revenue Overview (12 Bulan)
                  </h3>
                  <RevenueChart series={revSeries} breakdown={revSummary} />
                </div>

                <div className="vp-card">
                  <div className="vp-card-head" style={{ marginBottom: 10 }}>
                    <div>
                      <h3 className="vp-card-title">Ringkasan Sumber Pendapatan</h3>
                      <p className="vp-card-sub">
                        Langganan, Visitor, Reservasi VIP, &amp; EV Charging kWh
                      </p>
                    </div>
                    <span className="vp-chip free vp-num">
                      {revSummary.activeResidentCount} Penghuni Aktif
                    </span>
                  </div>

                  <div className="vp-table-wrap">
                    <table className="vp-table">
                      <thead>
                        <tr>
                          <th>Sumber Pendapatan</th>
                          <th className="num">Hari Ini</th>
                          <th className="num">Proyeksi Bln Ini</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>Langganan Penghuni</td>
                          <td className="num vp-num">{rupiah(revSummary.today.subscription)}</td>
                          <td className="num vp-num">{rupiah(revSummary.monthly.subscription)}</td>
                        </tr>
                        <tr>
                          <td>Tarif Progresif Tamu</td>
                          <td className="num vp-num">{rupiah(revSummary.today.visitor)}</td>
                          <td className="num vp-num">{rupiah(revSummary.monthly.visitor)}</td>
                        </tr>
                        <tr>
                          <td>Reservasi VIP Slot</td>
                          <td className="num vp-num">{rupiah(revSummary.today.booking)}</td>
                          <td className="num vp-num">{rupiah(revSummary.monthly.booking)}</td>
                        </tr>
                        <tr>
                          <td>EV Charging &amp; Idle Fee</td>
                          <td className="num vp-num">{rupiah(revSummary.today.ev)}</td>
                          <td className="num vp-num">{rupiah(revSummary.monthly.ev)}</td>
                        </tr>
                        <tr style={{ background: '#f8fafc', fontWeight: 700 }}>
                          <td>Total Pendapatan</td>
                          <td className="num vp-num" style={{ color: '#047857' }}>{rupiah(revSummary.today.total)}</td>
                          <td className="num vp-num" style={{ color: '#047857' }}>{rupiah(revSummary.monthly.total)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 mt-3 text-xs">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                      <div className="vp-tiny vp-muted">MRR Langganan Aktif</div>
                      <div className="font-bold text-slate-900 vp-num mt-0.5">
                        {rupiah(revSummary.activeResidentSubMrr)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                      <div className="vp-tiny vp-muted">EV Berjalan (B01–B04)</div>
                      <div className="font-bold text-emerald-800 vp-num mt-0.5">
                        {rupiah(revSummary.accruedEv)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 5: CCTV MATRIX ==================== */}
          {section === 'cctv' && (
            <div
              id="admin-panel-cctv"
              role="tabpanel"
              aria-labelledby="admin-tab-cctv"
              style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 18 }}
            >
              {[
                ['CAM-01 • GATE A ENTRY & ANPR', state.gate.lastPlateA || 'B 1240 VLR', 'GATE-A', '/assets/bg-white-exterior.jpg'],
                ['CAM-02 • ZONE A RESIDENT BASEMENT', 'B 1240 VLR', 'A17', '/assets/bg-white-interior.jpg'],
                ['CAM-03 • ZONE B VISITOR & EV CHARGING BAY', 'B 1029 EVX', 'B02', '/assets/bg-white-interior.jpg'],
                ['CAM-04 • ZONE C MOTORCYCLE SMART POD', 'D 4521 ABX', 'C01', '/assets/bg-white-exterior.jpg'],
              ].map(([title, plate, slotId, photo]) => (
                <div key={title} className="vp-card">
                  <CctvFeed title={title} plate={plate} slotId={slotId} now={currentNow} photo={photo} />
                </div>
              ))}
            </div>
          )}

          {/* ==================== TAB 6: ADMIN DEMO GUIDE ==================== */}
          {section === 'guide' && (
            <div id="admin-panel-guide" role="tabpanel" aria-labelledby="admin-tab-guide" className="vp-card">
              <h2 className="vp-card-title" style={{ fontSize: 20, marginBottom: 8 }}>
                Panduan Presentasi &amp; Arsitektur Teknis Velora Park
              </h2>
              <p className="vp-card-sub" style={{ marginBottom: 18 }}>
                Ringkasan poin penting dari detail terkecil hingga arsitektur besar untuk menjawab pertanyaan dosen penguji maupun calon klien gedung apartemen.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 16 }}>
                <div className="vp-feat">
                  <div className="ic">
                    <Radar className="h-5 w-5 text-amber-800" aria-hidden="true" />
                  </div>
                  <h3>1. Mengapa Sensor Ultrasonik (cm) Lebih Unggul?</h3>
                  <p>
                    Berbeda dari sensor magnetik yang hanya tahu <i>Ada/Tidak</i>, sensor ultrasonik (JSN-SR04T) dipasang di dinding belakang setinggi bumper dan mengukur jarak presisi (<span className="vp-num">2–400 cm</span>). Sistem dapat membedakan: <b>Kosong (&gt;180 cm)</b>, <b>Menonjol ke Jalur (140–180 cm)</b>, <b>Parkir Ideal (40–140 cm)</b>, dan <b>Bahaya Benturan Dinding (&lt;25 cm)</b>.
                  </p>
                </div>
                <div className="vp-feat">
                  <div className="ic">
                    <Cpu className="h-5 w-5 text-amber-800" aria-hidden="true" />
                  </div>
                  <h3>2. Filter Debounce 1,5 Detik (Anti-False Trigger)</h3>
                  <p>
                    Pertanyaan klasik dosen: <i>&quot;Bagaimana kalau ada orang jalan kaki lewat di depan sensor?&quot;</i> Sistem menerapkan <b>Debounce 3 sampel berturut-turut (1,5 detik)</b> sebelum mengubah status slot, serta mendeteksi <i>Echo Timeout</i> (`FAULT`) jika kabel sensor terputus.
                  </p>
                </div>
                <div className="vp-feat">
                  <div className="ic">
                    <Lock className="h-5 w-5 text-amber-800" aria-hidden="true" />
                  </div>
                  <h3>3. Smart Bollard &amp; Safety Interlock</h3>
                  <p>
                    Slot penghuni dilengkapi palang lantai otomatis (<i>Smart Bollard</i>). Dilengkapi pengaman ganda: bollard menolak perintah naik (`LOCK`) apabila sensor ultrasonik mendeteksi ada kendaraan di atas slot tersebut.
                  </p>
                </div>
                <div className="vp-feat">
                  <div className="ic">
                    <ShieldCheck className="h-5 w-5 text-amber-800" aria-hidden="true" />
                  </div>
                  <h3>4. Anti-Passback &amp; Dual-Tariff Engine</h3>
                  <p>
                    Kartu akses penghuni tidak bisa dipinjamkan ke kendaraan kedua (ditolak otomatis oleh <i>Anti-Passback</i>). Sistem menghitung otomatis: gratis untuk penghuni aktif, atau tarif progresif + batas maksimum harian untuk tamu.
                  </p>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Modal E-Receipt & Riwayat Transaksi */}
      <EReceiptModal
        open={receiptModalOpen}
        onClose={() => setReceiptModalOpen(false)}
        transactions={state.transactions || []}
      />

      {/* Accessible ConfirmDangerModal for Evakuasi Darurat & Reset Data Simulasi */}
      <ConfirmDangerModal
        open={dangerModal === 'evacuate'}
        tone="danger"
        title="Buka Semua Palang (Evakuasi Darurat)"
        description="Tindakan ini akan membuka paksa palang Gate A (Masuk) dan Gate B (Keluar) secara bersamaan serta menonaktifkan penguncian maintenance sementara untuk evakuasi kendaraan."
        consequences={[
          'Gate A dan Gate B ditahan terbuka (Manual Hold) hingga operator menutupnya kembali.',
          'Validasi tarif keluar dan Anti-Passback tidak menahan arus keluar selama darurat.',
          'Peristiwa evakuasi tercatat permanen pada Audit Event Log.',
        ]}
        confirmLabel="Ya, Buka Semua Palang Sekarang"
        cancelLabel="Batal"
        closeOnConfirm
        onClose={() => setDangerModal(null)}
        onConfirm={() => {
          run(patchState, (s) => {
            s.gate.a = 'open';
            s.gate.b = 'open';
            s.gate.aAt = currentNow;
            s.gate.bAt = currentNow;
            s.gate.aManualHold = true;
            s.gate.bManualHold = true;
            s.gate.aMaintenance = false;
            s.gate.bMaintenance = false;
            s.gate.aMaintenanceReason = null;
            s.gate.bMaintenanceReason = null;
            s.events.unshift({
              id: `ev_emerg_${currentNow}`,
              at: currentNow,
              level: 'danger',
              text: 'EVAKUASI DARURAT: Seluruh palang Gate A & Gate B dibuka paksa oleh operator',
            });
          });
          toast('Mode Evakuasi Darurat aktif — Gate A & Gate B dibuka.', 'warn');
        }}
      />

      <ConfirmDangerModal
        open={dangerModal === 'reset'}
        tone="warn"
        title="Reset Data Simulasi Velora Park"
        description="Seluruh sesi parkir aktif, log kejadian, riwayat transaksi POS, dan perubahan jarak sensor akan dikembalikan ke skenario demo awal."
        consequences={[
          'Semua transaksi POS dan kartu yang baru dibuat akan terhapus.',
          'Seluruh 80 slot sensor dan status Gate A/B kembali ke kondisi seed awal.',
        ]}
        confirmLabel="Ya, Reset Data Simulasi"
        cancelLabel="Batal"
        closeOnConfirm
        onClose={() => setDangerModal(null)}
        onConfirm={() => {
          resetDemo();
          setPosQuery('');
          setPosReceipt(null);
          setQrisFailed(false);
          setCashInput('');
          toast('Seluruh data demo dikembalikan ke kondisi awal.', 'info');
        }}
      />
    </div>
  );
}
