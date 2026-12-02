'use client';
import React, { useState, useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  Bell,
  CalendarCheck,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  CreditCard,
  Crown,
  FileText,
  Home,
  LayoutDashboard,
  Lock,
  LogOut,
  Navigation,
  Plus,
  QrCode,
  Receipt,
  ScanLine,
  Search,
  ShieldCheck,
  Siren,
  Unlock,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { Brand, Modal, Plate, notify, toast } from './ui';
import BasementMap from './BasementMap';
import { RadarWidget, PeakOccupancyChart, VehicleSpecShowroom, EvChargingPanel } from './Charts';
import {
  GuestQrPassModal,
  EReceiptModal,
  NotificationCenterModal,
  CardAndValetBentoCard,
  ParkingRulesAndGateModal,
  QrMatrixSvg,
} from './SmartServices';
import { AccessPassCard } from '../ui/access-pass-card';
import { SubscriptionCheckoutModal } from '../ui/subscription-screen';
import { SLOTS, SLOT_MAP, walkDirections } from '../../lib/velora/layout';
import {
  TARIFF,
  PLANS,
  SUBSCRIPTION_PERIODS,
  computePlanPeriodPrice,
} from '../../lib/velora/constants';
import {
  setDistance,
  setBollard,
  tapIn,
  payAndExit,
  extendSession,
  createBooking,
  cancelBooking,
  computeFee,
  simulateIntrusion,
  resolveIntrusion,
  assignEvFromQueue,
  addEvQueueItem,
  toggleBlockAccessCard,
  purchaseSubscription,
  isSubscriptionActive,
} from '../../lib/velora/engine';
import { run } from '../../lib/velora/store';
import {
  slotView,
  occupancy,
  alerts,
  peakProfile,
  evOverview,
  duration,
  rupiah,
  rupiahShort,
} from '../../lib/velora/selectors';

// ============================================================================
// RESIDENT / CUSTOMER PORTAL (Clean White Luxury Bento Grid)
// ============================================================================

const PLAN_FEATURES = {
  basic: {
    badge: 'Hemat',
    Icon: ShieldCheck,
    features: [
      { label: '1 Slot Mobil Bersama (Pool Zone B)', included: true },
      { label: '1 Akses Motor (Zone C)', included: true },
      { label: 'Slot Dedicated & Smart Bollard', included: false },
      { label: 'Prioritas Antrean EV Charging', included: false },
    ],
  },
  premium: {
    badge: 'Populer',
    Icon: Crown,
    features: [
      { label: '1 Slot Mobil Dedicated (Zone A)', included: true },
      { label: 'Kontrol Smart Bollard & Anti-Intrusi', included: true },
      { label: '1 Akses Motor (Zone C)', included: true },
      { label: 'Prioritas Antrean EV Charging', included: false },
    ],
  },
  ev: {
    badge: 'EV Ready',
    Icon: Zap,
    features: [
      { label: '1 Slot Mobil Dedicated + Smart Bollard', included: true },
      { label: 'Prioritas Antrean EV Charger (B01–B04)', included: true },
      { label: 'Monitoring SoC % & Alert Idle Fee', included: true },
      { label: '1 Akses Motor (Zone C)', included: true },
    ],
  },
};

export default function ResidentPortal({ state, now, onSwitchView }) {
  const currentNow = now || state.lastTickAt || state.createdAt || 0;
  const shouldReduceMotion = useReducedMotion();

  const [activeTab, setActiveTab] = useState('dashboard');
  const [zoneFilter, setZoneFilter] = useState('A');
  const [selectedResidentId, setSelectedResidentId] = useState('R01');
  const [selectedSlotId, setSelectedSlotId] = useState('A17');
  const [sensorInspected, setSensorInspected] = useState(false);
  const [showWalkRoute, setShowWalkRoute] = useState(false);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState('monthly');
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [subModalPlan, setSubModalPlan] = useState('premium');
  const [findQuery, setFindQuery] = useState('');

  // Form state untuk Booking Slot (valid Indonesian plate format)
  const [bookForm, setBookForm] = useState({
    slotId: 'A20',
    plate: 'B 8899 GST',
    name: 'Tamu Penghuni',
    hours: 2,
  });

  const activeResident = useMemo(
    () => state.residents.find((r) => r.id === selectedResidentId) || state.residents[0],
    [state.residents, selectedResidentId]
  );

  // Sesi parkir milik penghuni aktif (atau kendaraan di slot yang sedang dipilih)
  const mySession = useMemo(() => {
    const byRes = state.sessions.find((s) => s.residentId === activeResident?.id && s.phase !== 'departing');
    if (byRes) return byRes;
    const bySlot = state.sessions.find((s) => s.slotId === selectedSlotId && s.phase !== 'departing');
    return bySlot || null;
  }, [state.sessions, activeResident, selectedSlotId]);

  const currentSlot = useMemo(
    () => slotView(state, selectedSlotId || mySession?.slotId || 'A17', currentNow),
    [state, selectedSlotId, mySession, currentNow]
  );

  const occ = useMemo(() => occupancy(state), [state]);
  const peak = useMemo(() => peakProfile(state, currentNow), [state, currentNow]);
  const evData = useMemo(() => evOverview(state), [state]);
  const alertList = useMemo(() => alerts(state, currentNow), [state, currentNow]);
  const unreadNotifCount = useMemo(
    () => (state.notifications || []).filter((n) => !n.read).length + alertList.length,
    [state.notifications, alertList.length]
  );
  const myBill = useMemo(
    () => (mySession ? computeFee(state, mySession, currentNow) : null),
    [state, mySession, currentNow]
  );

  const activeIntrusionSlot = useMemo(
    () => SLOTS.map((g) => slotView(state, g.id, currentNow)).find((v) => v.intrusion) || null,
    [state, currentNow]
  );

  const walkInfo = useMemo(() => {
    const targetId = mySession?.slotId || currentSlot.id;
    const g = SLOT_MAP[targetId];
    return g ? walkDirections(g) : null;
  }, [mySession, currentSlot.id]);

  // Dynamic Interactive 4-Step Stepper Computation
  const isResidentSubActive = isSubscriptionActive(activeResident, currentNow);
  const accessCardStatus = activeResident?.cardBlocked
    ? 'BLOCKED'
    : isResidentSubActive
    ? 'ACTIVE'
    : 'EXPIRED';

  const hasConfirmedBooking = useMemo(
    () =>
      Boolean(currentSlot.booking) ||
      (state.bookings || []).some(
        (b) => b.status === 'confirmed' && b.slotId === currentSlot.id
      ),
    [currentSlot.booking, currentSlot.id, state.bookings]
  );

  const hasParkedSession = Boolean(mySession && mySession.phase !== 'departing');
  const hasBollardOrBooking = Boolean(
    (currentSlot.hasBollard && currentSlot.bollard === 'up') || hasConfirmedBooking
  );
  const hasCheckedSlot = Boolean(sensorInspected || currentSlot.id);

  const activeFlowStep = hasParkedSession
    ? 4
    : hasBollardOrBooking
    ? 3
    : hasCheckedSlot
    ? 2
    : 1;

  const flowSteps = [
    {
      num: 1,
      title: `Select Zone (${zoneFilter === 'all' ? 'All B1' : `Zone ${zoneFilter}`})`,
      state: activeFlowStep > 1 ? 'done' : 'active',
      onClick: () => {
        setZoneFilter((z) => (z === 'A' ? 'B' : z === 'B' ? 'C' : z === 'C' ? 'all' : 'A'));
      },
    },
    {
      num: 2,
      title: `Check Sensor (${currentSlot.id}: ${currentSlot.status === 'FAULT' ? 'ERR' : `${currentSlot.distance} cm`})`,
      state: activeFlowStep > 2 ? 'done' : activeFlowStep === 2 ? 'active' : 'pending',
      onClick: () => {
        setSensorInspected(true);
        document.getElementById('res-radar-section')?.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth', block: 'center' });
      },
    },
    {
      num: 3,
      title:
        currentSlot.hasBollard && currentSlot.bollard === 'up'
          ? `Bollard ${currentSlot.id} Locked`
          : hasConfirmedBooking
          ? `Slot ${currentSlot.id} Reserved`
          : 'Lock / Book Slot',
      state: activeFlowStep > 3 ? 'done' : activeFlowStep === 3 ? 'active' : 'pending',
      onClick: () => {
        if (currentSlot.hasBollard) {
          document.getElementById('res-bollard-section')?.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth', block: 'center' });
        } else {
          setBookingModalOpen(true);
        }
      },
    },
    {
      num: 4,
      title: hasParkedSession
        ? `Parked (${mySession.slotId} • ${duration(currentNow - mySession.entryAt)})`
        : 'Park & Checkout',
      state: activeFlowStep === 4 ? 'active' : 'pending',
      onClick: () => {
        if (hasParkedSession) {
          setExitModalOpen(true);
        } else {
          document.getElementById('res-parked-section')?.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth', block: 'center' });
        }
      },
    },
  ];

  // Bookable slots (bukan dedicated penghuni & kosong)
  const bookableSlots = useMemo(
    () =>
      SLOTS.filter(
        (g) =>
          !state.slots[g.id].assignedTo &&
          g.special !== 'disabled' &&
          state.slots[g.id].status === 'EMPTY'
      ),
    [state.slots]
  );

  // Transparent Reservation Price Preview Calculation
  const reservationPreview = useMemo(() => {
    const geo = SLOT_MAP[bookForm.slotId] || SLOT_MAP.A20;
    const vehicleKind = geo?.kind === 'moto' ? 'moto' : 'car';
    const rate = TARIFF[vehicleKind];
    const hours = Math.max(1, Number(bookForm.hours || 1));
    const rawParking = rate.first + (hours - 1) * rate.next;
    const estParking = Math.min(rawParking, rate.dailyMax * Math.ceil(hours / 24));
    return {
      vehicleLabel: vehicleKind === 'moto' ? 'Motor' : 'Mobil',
      firstRate: rate.first,
      nextRate: rate.next,
      dailyMax: rate.dailyMax,
      hours,
      bookingFee: TARIFF.bookingFee,
      estParking,
      estTotal: TARIFF.bookingFee + estParking,
    };
  }, [bookForm.slotId, bookForm.hours]);

  const handleResidentChange = (rid) => {
    setSelectedResidentId(rid);
    const r = state.residents.find((x) => x.id === rid);
    if (r?.assignedSlot) {
      setSelectedSlotId(r.assignedSlot);
    }
  };

  const handleFindVehicle = (e) => {
    e.preventDefault();
    const q = findQuery.trim().toLowerCase().replace(/\s+/g, '');
    if (!q) return;
    const found = state.sessions.find((s) => s.plate.toLowerCase().replace(/\s+/g, '').includes(q));
    if (found) {
      setSelectedSlotId(found.slotId);
      setZoneFilter('all');
      setShowWalkRoute(true);
      toast(`Kendaraan ${found.plate} ditemukan di Slot ${found.slotId}. Rute dari Lift ditampilkan.`, 'success');
    } else {
      toast(`Plat "${findQuery}" tidak ditemukan di dalam basement saat ini.`, 'warn');
    }
  };

  const pillNavItems = [
    { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard', Icon: LayoutDashboard },
    { id: 'rules', label: 'Ketentuan & Gate', shortLabel: 'Ketentuan', Icon: FileText },
    { id: 'qrwa', label: 'QR Tamu WA', shortLabel: 'QR Tamu', Icon: QrCode },
    { id: 'receipts', label: 'E-Receipt', shortLabel: 'E-Receipt', Icon: Receipt },
    { id: 'reservation', label: 'Reservation', shortLabel: 'Booking', Icon: CalendarCheck },
    { id: 'find', label: 'Find My Vehicle', shortLabel: 'Cari Mobil', Icon: Compass },
  ];

  const handlePillKeyDown = (e, currentIdx) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    let nextIdx = currentIdx;
    if (e.key === 'ArrowRight') nextIdx = (currentIdx + 1) % pillNavItems.length;
    else if (e.key === 'ArrowLeft') nextIdx = (currentIdx - 1 + pillNavItems.length) % pillNavItems.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = pillNavItems.length - 1;
    const nextItem = pillNavItems[nextIdx];
    setActiveTab(nextItem.id);
    document.getElementById(`res-tab-${nextItem.id}`)?.focus();
  };

  return (
    <div className="vp-root">
      {/* ==================== TOP FLOATING PILL NAVBAR ==================== */}
      <header className="vp-topbar">
        <Brand sub="Velora Residence • Basement B1" />

        <nav className="vp-pillnav" role="tablist" aria-label="Menu Portal Penghuni">
          {pillNavItems.map(({ id, label, shortLabel, Icon }, idx) => {
            const isSelected = activeTab === id;
            return (
              <button
                key={id}
                id={`res-tab-${id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onKeyDown={(e) => handlePillKeyDown(e, idx)}
                className={`${isSelected ? 'active' : ''} min-h-[44px] md:min-h-[36px] inline-flex items-center gap-1.5`}
                style={{
                  position: 'relative',
                  padding: '6px 10px',
                  fontSize: 12,
                  background: isSelected ? 'transparent' : undefined,
                }}
                onClick={() => {
                  setActiveTab(id);
                  if (id === 'find') {
                    setZoneFilter('all');
                    setShowWalkRoute(true);
                  }
                  if (id === 'rules') setRulesModalOpen(true);
                  if (id === 'reservation') setBookingModalOpen(true);
                  if (id === 'qrwa') setQrModalOpen(true);
                  if (id === 'receipts') setReceiptModalOpen(true);
                }}
              >
                {isSelected && (
                  <motion.span
                    layoutId={shouldReduceMotion ? undefined : 'residentTabIndicator'}
                    aria-hidden="true"
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 420, damping: 34 }
                    }
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 999,
                      background: '#eef0f3',
                      zIndex: 0,
                    }}
                  />
                )}
                <Icon className="h-3.5 w-3.5 shrink-0" style={{ position: 'relative', zIndex: 1 }} aria-hidden="true" />
                <span className="truncate md:hidden" style={{ position: 'relative', zIndex: 1 }}>{shortLabel}</span>
                <span className="hidden md:inline" style={{ position: 'relative', zIndex: 1 }}>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="vp-userpill flex-nowrap max-w-full" style={{ overflow: 'visible' }}>
          {/* Tombol Lonceng Notifikasi Real-Time */}
          <button
            type="button"
            className="vp-btn sm min-h-[44px] md:min-h-[36px] min-w-[44px] md:min-w-[36px] shrink-0"
            style={{ position: 'relative', padding: '0 8px', overflow: 'visible' }}
            onClick={() => setNotifModalOpen(true)}
            aria-label={`Buka Pusat Notifikasi (${unreadNotifCount} belum dibaca)`}
            title="Buka Pusat Notifikasi"
          >
            <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
            {unreadNotifCount > 0 && (
              <span
                className="vp-num pointer-events-none"
                style={{
                  position: 'absolute',
                  top: -3,
                  right: -3,
                  background: '#dc2626',
                  color: '#fff',
                  fontSize: 10,
                  fontWeight: 800,
                  lineHeight: 1.2,
                  padding: '1px 5px',
                  borderRadius: 999,
                  boxShadow: '0 0 0 2px #fff',
                }}
              >
                {unreadNotifCount}
              </span>
            )}
          </button>

          <button
            type="button"
            className="vp-btn sm dark min-h-[44px] md:min-h-[36px] shrink-0 whitespace-nowrap"
            style={{ padding: '0 12px', fontSize: 12 }}
            onClick={() => onSwitchView?.('admin')}
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Admin</span>
          </button>

          <div className="vp-avatar shrink-0">
            {activeResident?.name
              .split(' ')
              .map((w) => w[0])
              .join('')
              .slice(0, 2)}
          </div>

          <select
            aria-label="Pilih Profil Penghuni"
            value={selectedResidentId}
            onChange={(e) => handleResidentChange(e.target.value)}
            className="min-w-0 max-w-[115px] sm:max-w-[145px] truncate"
            style={{
              border: 0,
              background: 'transparent',
              fontWeight: 600,
              fontSize: 12.5,
              paddingRight: 4,
              minHeight: 36,
              cursor: 'pointer',
              outline: 'none',
            }}
          >
            {state.residents.slice(0, 10).map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.assignedSlot})
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* ==================== DYNAMIC INTERACTIVE 4-STEP STEPPER BAR ==================== */}
      <nav className="vp-stepper" aria-label="Alur Penggunaan Parkir Pintar">
        {flowSteps.map((step, idx) => {
          const isDone = step.state === 'done';
          const isActive = step.state === 'active';
          return (
            <React.Fragment key={step.num}>
              <button
                type="button"
                onClick={step.onClick}
                aria-current={isActive ? 'step' : undefined}
                className={`vp-step ${isDone ? 'done' : isActive ? 'active' : ''}`}
                style={{
                  border: isActive ? '1px solid rgba(201, 162, 39, 0.45)' : '1px solid transparent',
                  background: isActive ? '#fff' : 'transparent',
                  minHeight: 44,
                }}
              >
                <span className="n vp-num">
                  {isDone ? <Check className="h-3 w-3" aria-hidden="true" /> : step.num}
                </span>
                <span className="vp-num truncate min-w-0">
                  Step {step.num}: {step.title}
                </span>
              </button>
              {idx < flowSteps.length - 1 && (
                <ChevronRight className="vp-step-sep h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              )}
            </React.Fragment>
          );
        })}
      </nav>

      {/* ==================== MAIN BENTO GRID ==================== */}
      <main className="vp-page">
        {/* Alert Banner Deteksi Salah Slot */}
        {activeIntrusionSlot && (
          <div className="vp-alert-box danger flex-wrap" style={{ marginBottom: 14, alignItems: 'center' }}>
            <div className="inline-flex items-start gap-2.5 flex-1 min-w-0">
              <Siren className="h-5 w-5 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
              <div>
                <b>WRONG-SLOT INTRUSION ALERT (SLOT {activeIntrusionSlot.id}):</b>{' '}
                Slot Dedicated milik <b>{activeIntrusionSlot.assigned?.name} ({activeIntrusionSlot.assigned?.unit})</b> terdeteksi ditempati oleh kendaraan tidak berhak (<b>{activeIntrusionSlot.session?.plate || 'Tanpa Izin'}</b>)!
              </div>
            </div>
            <button
              type="button"
              className="vp-btn sm dark min-h-[44px]"
              onClick={() => {
                setSelectedSlotId(activeIntrusionSlot.id);
                notify(run(resolveIntrusion, activeIntrusionSlot.id, currentNow));
              }}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Tegur &amp; Pindahkan ke Zona Tamu</span>
            </button>
          </div>
        )}

        {/* Alert Banner jika kendaraan terlalu mepet dinding (<25 cm) */}
        {currentSlot.status === 'TOO_CLOSE' && (
          <div className="vp-alert-box danger" style={{ marginBottom: 16 }}>
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
            <div>
              <b>PERINGATAN SENSOR ULTRASONIK (SLOT {currentSlot.id}):</b>{' '}
              Jarak bumper belakang kendaraan tinggal <b className="vp-num">{currentSlot.distance} cm</b> dari dinding basement! Harap majukan sedikit kendaraan Anda agar aman dari benturan.
            </div>
          </div>
        )}

        <div className="vp-res-grid">
          {/* ==================== KOLOM KIRI ==================== */}
          <div className="vp-col">
            {/* 1. Live Ultrasonic Distance Radar */}
            <div id="res-radar-section">
              <RadarWidget
                slot={currentSlot}
                onChangeDistance={(id, cm) => {
                  setSensorInspected(true);
                  run(setDistance, id, cm, currentNow);
                }}
              />
            </div>

            {/* 2. 3D Flip Digital Access Pass Card */}
            <AccessPassCard
              residentName={activeResident?.name || 'Penghuni'}
              unit={activeResident?.unit || 'Velora Residence'}
              cardId={activeResident?.card || 'VP-01A'}
              plates={activeResident?.vehicles || []}
              tier={activeResident?.plan || 'basic'}
              status={accessCardStatus}
              slotId={activeResident?.assignedSlot}
              validUntil={activeResident?.subscriptionUntil}
              now={currentNow}
              qrSlot={
                <QrMatrixSvg
                  value={`${activeResident?.card || 'VP-01A'}:${activeResident?.id || 'R01'}:${activeResident?.plan || 'basic'}`}
                  size={84}
                />
              }
              onToggleBlock={() =>
                notify(
                  run(
                    toggleBlockAccessCard,
                    activeResident?.id,
                    'Kartu Hilang Dilaporkan dari App',
                    currentNow
                  )
                )
              }
              onSimulateTapIn={() => notify(run(tapIn, activeResident?.card, currentNow))}
            />

            {/* 3. Current Parked Card */}
            <div id="res-parked-section" className="vp-card">
              <div className="vp-card-head" style={{ marginBottom: 8 }}>
                <div>
                  <h3 className="vp-card-title">Current Parked</h3>
                  <p className="vp-card-sub">
                    {mySession
                      ? mySession.kind === 'resident'
                        ? 'Resident Pass Aktif'
                        : 'Sesi Parkir Tamu (Hourly)'
                      : 'Tidak ada sesi aktif'}
                  </p>
                </div>
                {mySession && (
                  <span className={`vp-chip ${mySession.kind === 'resident' ? 'occupied' : 'free'}`}>
                    <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>
                      {mySession.phase === 'arriving'
                        ? 'Menuju Slot…'
                        : mySession.phase === 'departing'
                        ? 'Menuju Gate B…'
                        : 'Terparkir'}
                    </span>
                  </span>
                )}
              </div>

              {mySession ? (
                <>
                  <div className="vp-kv">
                    <span className="vp-muted">Duration:</span>
                    <b className="vp-num" style={{ fontSize: 18 }}>{duration(currentNow - mySession.entryAt)}</b>
                  </div>
                  <div className="vp-kv">
                    <span className="vp-muted">Plate:</span>
                    <Plate>{mySession.plate}</Plate>
                  </div>
                  <div className="vp-kv">
                    <span className="vp-muted">Vehicle:</span>
                    <b>{mySession.model || 'Kendaraan'}</b>
                  </div>
                  <div className="vp-kv">
                    <span className="vp-muted">Slot:</span>
                    <b className="vp-num" style={{ fontSize: 16, color: '#8a6d0b' }}>{mySession.slotId}</b>
                  </div>
                  <div className="vp-kv">
                    <span className="vp-muted">Tarif Berjalan:</span>
                    <b className="vp-num">{myBill?.fee === 0 ? `Gratis (${myBill.reason})` : rupiah(myBill?.fee)}</b>
                  </div>

                  <div className="vp-row wrap" style={{ marginTop: 14, gap: 8 }}>
                    <button
                      type="button"
                      className="vp-btn sm min-h-[44px]"
                      style={{ flex: 1 }}
                      onClick={() => {
                        setSelectedSlotId(mySession.slotId);
                        setZoneFilter('all');
                        setShowWalkRoute((v) => !v);
                      }}
                    >
                      <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{showWalkRoute ? 'Tutup Rute' : `Arah ke ${mySession.slotId}`}</span>
                    </button>
                    <button
                      type="button"
                      className="vp-btn sm gold min-h-[44px]"
                      style={{ flex: 1 }}
                      onClick={() => notify(run(extendSession, mySession.id, 1, 'QRIS', currentNow))}
                    >
                      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>+1 Jam Extend</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    className="vp-btn dark block min-h-[44px]"
                    style={{ marginTop: 8 }}
                    onClick={() => setExitModalOpen(true)}
                  >
                    <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Checkout / Keluar (Gate B)</span>
                  </button>
                </>
              ) : (
                <div className="vp-stack">
                  <p className="vp-small vp-muted">
                    Kendaraan {activeResident?.name} sedang berada di luar gedung.
                  </p>
                  <button
                    type="button"
                    className="vp-btn gold block min-h-[44px]"
                    onClick={() => notify(run(tapIn, activeResident?.card, currentNow))}
                  >
                    <ScanLine className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Simulasikan Masuk Gate A ({activeResident?.vehicles[0]?.plate})</span>
                  </button>
                </div>
              )}
            </div>

            {/* 4. Basement Environment */}
            <div className="vp-card">
              <div className="vp-card-head" style={{ marginBottom: 10 }}>
                <div>
                  <h3 className="vp-card-title">Basement B1 Environment</h3>
                  <p className="vp-card-sub">Kualitas udara, suhu, &amp; stasiun EV</p>
                </div>
                <span className={`vp-chip ${state.env.co > 35 ? 'warn' : 'free'}`}>
                  <Wind className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{state.env.co > 35 ? 'Exhaust Fan ON' : 'Udara Bersih'}</span>
                </span>
              </div>
              <div className="vp-env">
                <div>
                  <div className="vp-tiny vp-muted">Suhu Basement</div>
                  <div className="v vp-num">{state.env.temp}°C</div>
                </div>
                <div>
                  <div className="vp-tiny vp-muted">Kelembapan</div>
                  <div className="v vp-num">{state.env.humidity}%</div>
                </div>
                <div>
                  <div className="vp-tiny vp-muted">Kadar CO Asap</div>
                  <div className="v vp-num">{state.env.co} ppm</div>
                </div>
                <div>
                  <div className="vp-tiny vp-muted">Mobil Kosong</div>
                  <div className="v vp-num" style={{ color: '#047857' }}>
                    {occ.car.free}/{occ.car.total}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ==================== KOLOM TENGAH (PETA INTERAKTIF) ==================== */}
          <div className="vp-col">
            <div className="vp-card">
              {/* Bar Pencarian "Find My Vehicle" & Toggle Rute Jalan Kaki */}
              <form
                onSubmit={handleFindVehicle}
                className="flex flex-col md:flex-row md:items-center md:justify-between gap-2.5"
                style={{
                  marginBottom: 14,
                  padding: '10px 12px',
                  background: '#f8fafc',
                  borderRadius: 14,
                  border: '1px solid var(--vp-line-2)',
                }}
              >
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <Search className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
                  <input
                    className="vp-input flex-1 min-w-[140px] max-w-[240px]"
                    style={{ padding: '7px 12px', fontSize: 13 }}
                    aria-label="Cari posisi kendaraan berdasarkan plat nomor"
                    placeholder="Cari plat (mis. B 1240 VLR)…"
                    value={findQuery}
                    onChange={(e) => setFindQuery(e.target.value)}
                  />
                  <button type="submit" className="vp-btn sm dark min-h-[44px] md:min-h-[38px] shrink-0 whitespace-nowrap">
                    Cari
                  </button>
                </div>

                <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    className={`vp-btn sm min-h-[44px] md:min-h-[38px] whitespace-nowrap ${showWalkRoute ? 'green' : ''}`}
                    onClick={() => {
                      if (!showWalkRoute) setZoneFilter('all');
                      setShowWalkRoute((v) => !v);
                    }}
                  >
                    <Navigation className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{showWalkRoute ? 'Rute Aktif' : 'Rute Lift'}</span>
                  </button>
                  <button
                    type="button"
                    className="vp-btn sm min-h-[44px] md:min-h-[38px] whitespace-nowrap"
                    onClick={() => {
                      const res = run(simulateIntrusion, currentSlot.id, currentNow);
                      notify(res);
                      if (res?.slotId) {
                        setSelectedSlotId(res.slotId);
                        setZoneFilter('A');
                      }
                    }}
                    title="Simulasikan mobil tamu menyerobot slot dedicated penghuni"
                  >
                    <Siren className="h-3.5 w-3.5 shrink-0 text-red-600" aria-hidden="true" />
                    <span>Uji Salah Slot</span>
                  </button>
                  <button
                    type="button"
                    className="vp-btn sm min-h-[44px] md:min-h-[38px] whitespace-nowrap"
                    onClick={() =>
                      notify(
                        run(tapIn, `B ${1000 + Math.floor(Math.random() * 8999)} VLR`, currentNow, {
                          vehicleType: zoneFilter === 'C' ? 'moto' : 'car',
                        })
                      )
                    }
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Tamu</span>
                  </button>
                </div>
              </form>

              {/* Komponen Peta Top-Down Basement */}
              <BasementMap
                state={state}
                now={currentNow}
                selectedSlot={currentSlot.id}
                onSelectSlot={(id) => {
                  setSelectedSlotId(id);
                  setSensorInspected(true);
                }}
                zoneFilter={zoneFilter}
                onZoneChange={setZoneFilter}
                walkSlotId={showWalkRoute ? currentSlot.id : null}
              />

              {/* Kotak Petunjuk Arah Jalan Kaki dari Lift */}
              {showWalkRoute && walkInfo && (
                <div className="vp-alert-box success" style={{ marginTop: 14 }}>
                  <Compass className="h-5 w-5 shrink-0 mt-0.5 text-emerald-800" aria-hidden="true" />
                  <div style={{ flex: 1 }}>
                    <div className="vp-bold vp-num" style={{ marginBottom: 4 }}>
                      Panduan Jalan Kaki dari Lift Lobby B1 ke Slot {currentSlot.id} (Estimasi {walkInfo.meters} meter • ~{Math.max(1, Math.round(walkInfo.meters / 45))} menit)
                    </div>
                    <ol style={{ margin: '4px 0 0 18px', padding: 0, fontSize: 12.5 }}>
                      {walkInfo.steps.map((st, i) => (
                        <li key={i}>{st}</li>
                      ))}
                    </ol>
                  </div>
                </div>
              )}
            </div>

            {/* Smart EV Charging Queue & Billing kWh (B01–B04) */}
            <EvChargingPanel
              evData={evData}
              onSelectSlot={(id) => {
                setSelectedSlotId(id);
                setZoneFilter('B');
              }}
              onAssignQueue={(slotId) => {
                setSelectedSlotId(slotId);
                setZoneFilter('B');
                notify(run(assignEvFromQueue, slotId, currentNow));
              }}
              onAddQueue={() =>
                notify(
                  run(
                    addEvQueueItem,
                    {
                      plate: `B ${2000 + Math.floor(Math.random() * 7999)} EV`,
                      model: 'Hyundai Ioniq 5',
                      owner: `${activeResident?.name} (${activeResident?.unit})`,
                    },
                    currentNow
                  )
                )
              }
              onCheckoutEv={(ses) => {
                setZoneFilter('all');
                notify(run(payAndExit, ses.id, 'QRIS EV Billing', currentNow));
              }}
            />

            {/* Paket Langganan & Tier Upgrade Simulator (Dark Obsidian Theme matching SubscriptionScreen) */}
            <div className="rounded-[24px] border border-[#242938] bg-[#0B0D12] p-4 sm:p-5 text-[#F8FAFC] shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                <div>
                  <h3 className="text-base font-bold text-[#F8FAFC]">
                    Paket Langganan Penghuni
                  </h3>
                  <p className="text-xs text-[#9BA8BE]">
                    [Simulasi] Pilih durasi &amp; lakukan checkout kartu{' '}
                    <span className="font-mono text-[#E2BD45]">{activeResident?.card}</span>
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                    isResidentSubActive
                      ? 'border-emerald-500/40 bg-emerald-950 text-emerald-200'
                      : 'border-red-500/40 bg-red-950 text-red-200'
                  }`}
                >
                  {isResidentSubActive ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>{isResidentSubActive ? 'ACTIVE' : 'EXPIRED'}</span>
                </span>
              </div>

              {/* Selector 4-Durasi: Harian | Mingguan | Bulanan | Tahunan */}
              <div
                role="radiogroup"
                aria-label="Pilih durasi langganan penghuni"
                className="flex flex-wrap items-center gap-1.5 mb-3.5"
              >
                {(['daily', 'weekly', 'monthly', 'annual']).map((periodKey) => {
                  const pMeta = SUBSCRIPTION_PERIODS[periodKey];
                  const isPeriodActive = selectedPeriod === periodKey;
                  return (
                    <button
                      key={periodKey}
                      type="button"
                      role="radio"
                      aria-checked={isPeriodActive}
                      onClick={() => setSelectedPeriod(periodKey)}
                      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all duration-150 ${
                        isPeriodActive
                          ? '-translate-y-0.5 scale-[1.02] border-[#E2BD45] bg-[#E2BD45] text-[#0F172A] shadow-[0_3px_0_#9a7406,0_8px_16px_-4px_rgba(226,189,69,0.45)] active:translate-y-0.5 active:scale-[0.97] active:shadow-[0_1px_0_#9a7406]'
                          : 'border-[#2A3144] bg-[#151924] text-[#E2E8F0] shadow-[0_2px_0_#090b10] hover:-translate-y-0.5 hover:bg-[#1C2230] active:translate-y-0.5 active:scale-[0.97]'
                      }`}
                    >
                      <span>{pMeta.label}</span>
                      {pMeta.badge && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                            isPeriodActive
                              ? 'bg-[#0F172A] text-[#E2BD45]'
                              : 'bg-[#252B3B] text-[#E2BD45]'
                          }`}
                        >
                          {pMeta.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-stretch">
                {(['basic', 'premium', 'ev']).map((planKey) => {
                  const planObj = PLANS[planKey];
                  const meta = PLAN_FEATURES[planKey];
                  const PlanIcon = meta.Icon;
                  const isCurrent = activeResident?.plan === planKey;
                  const periodMeta = SUBSCRIPTION_PERIODS[selectedPeriod] || SUBSCRIPTION_PERIODS.monthly;
                  const periodPrice = computePlanPeriodPrice(planKey, selectedPeriod);
                  return (
                    <div
                      key={planKey}
                      className={`flex flex-col rounded-2xl border p-3.5 transition-colors ${
                        isCurrent
                          ? 'border-[#E2BD45] bg-[#1C1912]'
                          : 'border-[#262C3D] bg-[#151924]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0B0D12] border border-[#2C3347] text-[#E2BD45]">
                            <PlanIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#F8FAFC] truncate">
                              {planObj.name}
                            </div>
                            <div className="text-[11px] font-bold text-[#E2BD45] vp-num">
                              {rupiahShort(periodPrice)}
                              <span className="font-medium text-[#9BA8BE]">
                                {periodMeta.unitLabel.replace(' / ', '/')}
                              </span>
                            </div>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isCurrent
                              ? 'bg-[#E2BD45] text-[#0F172A]'
                              : 'border border-[#2D354B] bg-[#0B0D12] text-[#CBD5E1]'
                          }`}
                        >
                          {isCurrent ? 'Aktif' : meta.badge}
                        </span>
                      </div>

                      <ul className="flex flex-col gap-1.5 text-[11.5px] mb-3 flex-1">
                        {meta.features.map((feat, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            {feat.included ? (
                              <Check className="h-3.5 w-3.5 text-[#34D399] shrink-0 mt-0.5" aria-hidden="true" />
                            ) : (
                              <X className="h-3.5 w-3.5 text-[#64748B] shrink-0 mt-0.5" aria-hidden="true" />
                            )}
                            <span className={feat.included ? 'text-[#E2E8F0]' : 'text-[#64748B] line-through'}>
                              {feat.label}
                            </span>
                          </li>
                        ))}
                      </ul>

                      <button
                        type="button"
                        className="vp-pop-gold mt-auto flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#E2BD45] px-3 py-2 text-xs font-bold text-[#0F172A] hover:bg-[#edd172]"
                        onClick={() => {
                          setSubModalPlan(planKey);
                          setSubModalOpen(true);
                        }}
                      >
                        {isCurrent
                          ? `Perpanjang (+${periodMeta.days}h)`
                          : `Checkout ${rupiahShort(periodPrice)}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ==================== KOLOM KANAN ==================== */}
          <div className="vp-col">
            {/* 1. Vehicle & Live Camera Inspector */}
            <VehicleSpecShowroom
              slot={currentSlot}
              now={currentNow}
              onTriggerExit={(ses) => {
                setZoneFilter('all');
                notify(run(payAndExit, ses.id, 'QRIS', currentNow));
              }}
              onTriggerArrive={(slot) => {
                setZoneFilter('all');
                const cardOrPlate = slot.assigned?.card || `B ${1000 + Math.floor(Math.random() * 8999)} VLR`;
                notify(run(tapIn, cardOrPlate, currentNow, { vehicleType: slot.kind }));
              }}
            />

            {/* 2. Smart Slot Bollard Lock */}
            <div id="res-bollard-section" className="vp-card">
              <div className="vp-card-head" style={{ marginBottom: 8 }}>
                <div>
                  <h3 className="vp-card-title">Smart Slot Bollard Lock</h3>
                  <p className="vp-card-sub">
                    Palang otomatis pengaman Slot <b>{currentSlot.id}</b>
                  </p>
                </div>
                {currentSlot.hasBollard ? (
                  <span className={`vp-chip ${currentSlot.bollard === 'up' ? 'occupied' : 'free'}`}>
                    {currentSlot.bollard === 'up' ? (
                      <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                    ) : (
                      <Unlock className="h-3 w-3 shrink-0" aria-hidden="true" />
                    )}
                    <span>{currentSlot.bollard === 'up' ? 'Locked (Up)' : 'Unlocked (Down)'}</span>
                  </span>
                ) : (
                  <span className="vp-chip">Reguler (Non-Bollard)</span>
                )}
              </div>

              {currentSlot.hasBollard ? (
                <>
                  <p className="vp-tiny vp-muted" style={{ marginBottom: 12 }}>
                    Kunci palang lantai dari aplikasi agar slot dedicated/reservasi Anda tidak ditempati kendaraan lain. Dilengkapi <b>Safety Interlock</b> (tidak bisa naik saat ada mobil di atasnya).
                  </p>
                  <div className="vp-row" style={{ gap: 10 }}>
                    <button
                      type="button"
                      className={`vp-btn min-h-[44px] ${currentSlot.bollard === 'up' ? 'gold' : ''}`}
                      style={{ flex: 1 }}
                      onClick={() =>
                        notify(run(setBollard, currentSlot.id, true, currentNow, activeResident?.name))
                      }
                    >
                      <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>LOCK</span>
                    </button>
                    <button
                      type="button"
                      className={`vp-btn min-h-[44px] ${currentSlot.bollard !== 'up' ? 'dark' : ''}`}
                      style={{ flex: 1 }}
                      onClick={() =>
                        notify(run(setBollard, currentSlot.id, false, currentNow, activeResident?.name))
                      }
                    >
                      <Unlock className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>UNLOCK</span>
                    </button>
                  </div>
                </>
              ) : (
                <p className="vp-small vp-muted">
                  Slot {currentSlot.id} adalah slot umum tamu tanpa bollard mekanis. Pilih slot di <b>Zone A (A01–A20)</b> untuk menguji fitur Smart Bollard Lock.
                </p>
              )}
            </div>

            {/* 3. Kartu Keamanan Kartu & VIP Valet Service */}
            <CardAndValetBentoCard
              state={state}
              activeResident={activeResident}
              now={currentNow}
              onOpenQrModal={() => setQrModalOpen(true)}
              onOpenReceiptModal={() => setReceiptModalOpen(true)}
              onSelectSlot={(id) => {
                setSelectedSlotId(id);
                setZoneFilter('all');
              }}
            />

            {/* 4. Today's Peak Occupancy + Book Parking Slot CTA */}
            <div className="vp-card">
              <div className="vp-card-head" style={{ marginBottom: 8 }}>
                <div>
                  <h3 className="vp-card-title">Today&apos;s Peak Occupancy</h3>
                  <p className="vp-card-sub">Prediksi kepadatan &amp; rekomendasi jam tamu</p>
                </div>
                <span className="vp-chip free vp-num">{occ.visitorCarFree} Slot Tamu Kosong</span>
              </div>

              <PeakOccupancyChart profile={peak} />

              <button
                type="button"
                className="vp-btn gold block min-h-[44px]"
                style={{ marginTop: 14, padding: '12px 18px', fontSize: 14 }}
                onClick={() => {
                  setBookForm((f) => ({
                    ...f,
                    slotId: bookableSlots[0]?.id || 'A20',
                  }));
                  setBookingModalOpen(true);
                }}
              >
                <CalendarPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Book Parking Slot (Reservasi Tamu / VIP)</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* ==================== MODAL RESERVASI SLOT (TRANSPARENT PRICE PREVIEW) ==================== */}
      <Modal open={bookingModalOpen} onClose={() => setBookingModalOpen(false)} ariaLabel="Reservasi Slot Parkir Tamu">
        <div className="vp-between" style={{ marginBottom: 12 }}>
          <h3 className="vp-card-title" style={{ fontSize: 18 }}>
            Reservasi Slot Parkir (Visitor / VIP Guest)
          </h3>
          <button
            type="button"
            className="vp-btn sm min-h-[44px] min-w-[44px]"
            aria-label="Tutup modal reservasi"
            onClick={() => setBookingModalOpen(false)}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <p className="vp-small vp-muted" style={{ marginBottom: 14 }}>
          Penghuni dapat memesan slot untuk tamu yang akan berkunjung. Jika slot dilengkapi Smart Bollard (A19/A20), palang otomatis naik menjaga slot hingga tamu tiba.
        </p>

        <div className="vp-field">
          <label htmlFor="book-slot-select" className="vp-label">Pilih Slot Kosong</label>
          <select
            id="book-slot-select"
            className="vp-select"
            value={bookForm.slotId}
            onChange={(e) => setBookForm({ ...bookForm, slotId: e.target.value })}
          >
            {bookableSlots.map((s) => (
              <option key={s.id} value={s.id}>
                Slot {s.id} — Zone {s.zone} ({s.kind === 'car' ? 'Mobil' : 'Motor'}
                {s.special ? ` • ${s.special.toUpperCase()}` : ''})
              </option>
            ))}
          </select>
        </div>

        <div className="vp-field">
          <label htmlFor="book-plate-input" className="vp-label">Plat Nomor Kendaraan Tamu</label>
          <input
            id="book-plate-input"
            className="vp-input"
            value={bookForm.plate}
            onChange={(e) => setBookForm({ ...bookForm, plate: e.target.value })}
            placeholder="Contoh: B 8899 GST"
          />
        </div>

        <div className="vp-field">
          <label htmlFor="book-name-input" className="vp-label">Nama Tamu / Keperluan</label>
          <input
            id="book-name-input"
            className="vp-input"
            value={bookForm.name}
            onChange={(e) => setBookForm({ ...bookForm, name: e.target.value })}
            placeholder="Contoh: Tamu Unit 1204"
          />
        </div>

        <div className="vp-field">
          <label htmlFor="book-hours-select" className="vp-label">Estimasi Durasi Parkir</label>
          <select
            id="book-hours-select"
            className="vp-select"
            value={bookForm.hours}
            onChange={(e) => setBookForm({ ...bookForm, hours: Number(e.target.value) })}
          >
            {[1, 2, 3, 4, 6].map((h) => (
              <option key={h} value={h}>
                {h} Jam (Biaya Reservasi {rupiah(TARIFF.bookingFee)})
              </option>
            ))}
          </select>
        </div>

        {/* Rincian Biaya Sebelum Checkout */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs mt-2">
          <div className="vp-tiny vp-bold vp-muted mb-2">
            RINCIAN BIAYA SEBELUM CHECKOUT
          </div>
          <div className="vp-kv" style={{ padding: '5px 0', fontSize: 12.5 }}>
            <span className="text-slate-700">Biaya Reservasi Slot VIP (Bayar Sekarang)</span>
            <b className="vp-num">{rupiah(reservationPreview.bookingFee)}</b>
          </div>
          <div className="vp-kv" style={{ padding: '5px 0', fontSize: 12.5 }}>
            <div>
              <div className="text-slate-700">
                Estimasi Tarif Progresif Tamu ({reservationPreview.vehicleLabel} • {reservationPreview.hours} jam)
              </div>
              <div className="vp-tiny vp-muted vp-num">
                Jam 1 {rupiah(reservationPreview.firstRate)} + {rupiah(reservationPreview.nextRate)}/jam (Maks {rupiah(reservationPreview.dailyMax)}/hari)
              </div>
            </div>
            <b className="vp-num">{rupiah(reservationPreview.estParking)}</b>
          </div>
          <div className="vp-kv" style={{ padding: '7px 0 2px', fontSize: 13 }}>
            <span className="font-bold text-slate-900">Estimasi Total Kunjungan</span>
            <b className="vp-num text-emerald-800" style={{ fontSize: 15 }}>
              {rupiah(reservationPreview.estTotal)}
            </b>
          </div>
          <div className="vp-tiny vp-muted mt-1.5">
            Grace period &le; {TARIFF.graceMinutes} menit gratis saat keluar Gate B; batas toleransi check-in 15 menit.
          </div>
        </div>

        <div className="vp-row" style={{ gap: 10, marginTop: 16 }}>
          <button
            type="button"
            className="vp-btn min-h-[44px]"
            style={{ flex: 1 }}
            onClick={() => setBookingModalOpen(false)}
          >
            Batal
          </button>
          <button
            type="button"
            className="vp-btn gold min-h-[44px]"
            style={{ flex: 1 }}
            onClick={() => {
              const res = run(
                createBooking,
                {
                  slotId: bookForm.slotId,
                  plate: bookForm.plate,
                  name: bookForm.name,
                  start: currentNow + 5 * 60 * 1000,
                  hours: bookForm.hours,
                },
                currentNow
              );
              notify(res);
              if (res?.ok) {
                setSelectedSlotId(bookForm.slotId);
                setBookingModalOpen(false);
              }
            }}
          >
            Konfirmasi &amp; Kunci Slot ({rupiah(reservationPreview.bookingFee)})
          </button>
        </div>

        {state.bookings.filter((b) => b.status === 'confirmed').length > 0 && (
          <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid var(--vp-line)' }}>
            <div className="vp-tiny vp-bold vp-muted" style={{ marginBottom: 8 }}>
              DAFTAR RESERVASI AKTIF
            </div>
            {state.bookings
              .filter((b) => b.status === 'confirmed')
              .map((b) => (
                <div key={b.id} className="vp-between vp-small flex-wrap" style={{ padding: '6px 0' }}>
                  <span>
                    <b className="vp-num">{b.slotId}</b> • <Plate>{b.plate}</Plate> ({b.name})
                  </span>
                  <div className="vp-row" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className="vp-btn sm green min-h-[44px]"
                      onClick={() => {
                        notify(run(tapIn, b.plate, currentNow));
                        setBookingModalOpen(false);
                      }}
                    >
                      Check-In Gate A
                    </button>
                    <button
                      type="button"
                      className="vp-btn sm min-h-[44px]"
                      onClick={() => notify(run(cancelBooking, b.id, currentNow))}
                    >
                      Batal
                    </button>
                  </div>
                </div>
              ))}
          </div>
        )}
      </Modal>

      {/* ==================== MODAL CHECKOUT / KELUAR GATE B (LINE-BY-LINE BREAKDOWN) ==================== */}
      <Modal open={exitModalOpen} onClose={() => setExitModalOpen(false)} ariaLabel="Checkout Parkir Gate B">
        <div className="vp-between" style={{ marginBottom: 12 }}>
          <h3 className="vp-card-title" style={{ fontSize: 18 }}>
            Checkout Parkir &amp; Buka Palang Gate B
          </h3>
          <button
            type="button"
            className="vp-btn sm min-h-[44px] min-w-[44px]"
            aria-label="Tutup modal checkout"
            onClick={() => setExitModalOpen(false)}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {mySession && myBill && (
          <>
            <div className="vp-kv">
              <span className="vp-muted">Plat Nomor:</span>
              <Plate>{mySession.plate}</Plate>
            </div>
            <div className="vp-kv">
              <span className="vp-muted">Slot Parkir:</span>
              <b className="vp-num">{mySession.slotId}</b>
            </div>
            <div className="vp-kv">
              <span className="vp-muted">Durasi Parkir:</span>
              <b className="vp-num">{myBill.minutes} menit ({myBill.hours} jam tagih)</b>
            </div>
            <div className="vp-kv">
              <span className="vp-muted">Keterangan Tarif:</span>
              <b>{myBill.reason}</b>
            </div>

            {/* Line-by-line myBill.breakdown (including EV kWh & Idle Fee) */}
            {Array.isArray(myBill.breakdown) && myBill.breakdown.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 my-3">
                <div className="vp-tiny vp-bold vp-muted mb-1">RINCIAN TAGIHAN</div>
                {myBill.breakdown.map((line, idx) => (
                  <div key={idx} className="vp-kv" style={{ padding: '5px 0', fontSize: 12.5 }}>
                    <span className="text-slate-700">{line.label}</span>
                    <b className="vp-num">
                      {line.amount < 0 ? `- ${rupiah(Math.abs(line.amount))}` : rupiah(line.amount)}
                    </b>
                  </div>
                ))}
              </div>
            )}

            <div className="vp-kv">
              <span className="vp-muted font-semibold">Total Tagihan:</span>
              <b className="vp-num" style={{ fontSize: 20, color: '#047857' }}>{rupiah(myBill.fee)}</b>
            </div>

            <div className="vp-row wrap" style={{ gap: 8, marginTop: 16 }}>
              {[
                { label: 'QRIS', Icon: QrCode },
                { label: 'E-Money (Flazz/TapCash)', Icon: CreditCard },
                { label: 'Resident Pass', Icon: ShieldCheck },
              ].map(({ label, Icon }) => (
                <button
                  key={label}
                  type="button"
                  className="vp-btn gold min-h-[44px]"
                  style={{ flex: '1 1 130px' }}
                  onClick={() => {
                    const res = run(payAndExit, mySession.id, label, currentNow);
                    notify(res);
                    if (res?.ok) {
                      setExitModalOpen(false);
                      setReceiptModalOpen(true);
                    }
                  }}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{myBill.fee > 0 ? `Bayar (${label})` : `Keluar (${label})`}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </Modal>

      {/* ==================== MODAL QR TAMU VIA WHATSAPP ==================== */}
      <GuestQrPassModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        state={state}
        activeResident={activeResident}
        now={currentNow}
        onSelectSlot={(id) => {
          setSelectedSlotId(id);
          setZoneFilter('all');
        }}
      />

      {/* ==================== MODAL E-RECEIPT & RIWAYAT TRANSAKSI ==================== */}
      <EReceiptModal
        open={receiptModalOpen}
        onClose={() => setReceiptModalOpen(false)}
        transactions={state.transactions || []}
      />

      {/* ==================== MODAL PUSAT NOTIFIKASI PINTAR ==================== */}
      <NotificationCenterModal
        open={notifModalOpen}
        onClose={() => setNotifModalOpen(false)}
        notifications={state.notifications || []}
        alerts={alertList}
      />

      {/* ==================== MODAL KETENTUAN & SIMULASI CLOSE-UP GATE A/B ==================== */}
      <ParkingRulesAndGateModal
        open={rulesModalOpen}
        onClose={() => setRulesModalOpen(false)}
        state={state}
        now={currentNow}
        onTriggerTapIn={() => {
          setZoneFilter('all');
          notify(
            run(tapIn, `B ${1100 + Math.floor(Math.random() * 8800)} VLR`, currentNow, {
              vehicleType: 'car',
              model: 'Hyundai Ioniq 5',
            })
          );
        }}
        onTriggerExit={() => {
          const targetSes = mySession || state.sessions.find((s) => s.phase === 'parked');
          if (targetSes) {
            setZoneFilter('all');
            notify(run(payAndExit, targetSes.id, 'QRIS', currentNow));
          } else {
            toast('Tidak ada kendaraan terparkir untuk dikeluarkan.', 'warn');
          }
        }}
      />

      {/* ==================== MODAL CHECKOUT LANGGANAN 4-DURASI ==================== */}
      <SubscriptionCheckoutModal
        open={subModalOpen}
        onClose={() => setSubModalOpen(false)}
        initialPlanKey={subModalPlan}
        initialPeriodKey={selectedPeriod}
        initialStep={1}
        activeResident={activeResident}
        now={currentNow}
        onCompletePurchase={(payload) => {
          const res = run(purchaseSubscription, payload, currentNow);
          notify(res);
          if (res?.ok && res?.resident?.id) {
            setSelectedResidentId(res.resident.id);
          }
          return res;
        }}
      />

      {/* ==================== STICKY MOBILE BOTTOM DOCK (360px+ Touch Targets) ==================== */}
      <nav className="vp-mobile-dock" aria-label="Menu Mobile Bawah">
        <button
          type="button"
          className={`min-h-[44px] ${activeTab === 'dashboard' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('dashboard');
            window.scrollTo({ top: 0, behavior: shouldReduceMotion ? 'auto' : 'smooth' });
          }}
        >
          <Home className="ic h-4 w-4" aria-hidden="true" />
          <span>Utama</span>
        </button>
        <button
          type="button"
          className={`min-h-[44px] ${activeTab === 'find' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('find');
            setZoneFilter('all');
            setShowWalkRoute((v) => !v);
          }}
        >
          <Compass className="ic h-4 w-4" aria-hidden="true" />
          <span>Rute Lift</span>
        </button>
        <button
          type="button"
          className={`min-h-[44px] ${qrModalOpen ? 'active' : ''}`}
          onClick={() => setQrModalOpen(true)}
        >
          <QrCode className="ic h-4 w-4" aria-hidden="true" />
          <span>QR WA</span>
        </button>
        <button
          type="button"
          className={`min-h-[44px] ${receiptModalOpen ? 'active' : ''}`}
          onClick={() => setReceiptModalOpen(true)}
        >
          <Receipt className="ic h-4 w-4" aria-hidden="true" />
          <span>E-Receipt</span>
        </button>
        <button
          type="button"
          className="min-h-[44px]"
          onClick={() => onSwitchView?.('admin')}
        >
          <ShieldCheck className="ic h-4 w-4" aria-hidden="true" />
          <span>Admin</span>
        </button>
      </nav>
    </div>
  );
}
