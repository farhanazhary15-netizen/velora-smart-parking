'use client';
import React, { useState, useMemo } from 'react';
import { Brand, Modal, Plate, notify, toast } from './ui';
import BasementMap from './BasementMap';
import { RadarWidget, PeakOccupancyChart, VehicleSpecShowroom, EvChargingPanel } from './Charts';
import {
  GuestQrPassModal,
  EReceiptModal,
  NotificationCenterModal,
  CardAndValetBentoCard,
  ParkingRulesAndGateModal,
} from './SmartServices';
import { SLOTS, SLOT_MAP, walkDirections } from '../../lib/velora/layout';
import { SLOT_STATUS_META, TARIFF } from '../../lib/velora/constants';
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
  clock,
} from '../../lib/velora/selectors';

// ============================================================================
// RESIDENT / CUSTOMER PORTAL (Mockup 1 — Clean White Luxury Bento Grid)
// ============================================================================

export default function ResidentPortal({ state, now, onSwitchView }) {
  const currentNow = now || state.lastTickAt || Date.now();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [zoneFilter, setZoneFilter] = useState('A');
  const [selectedResidentId, setSelectedResidentId] = useState('R01'); // Default: Nadia Putri (B 1240 VLR • Slot A17)
  const [selectedSlotId, setSelectedSlotId] = useState('A17');
  const [showWalkRoute, setShowWalkRoute] = useState(false);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');

  // Form state untuk Booking Slot
  const [bookForm, setBookForm] = useState({
    slotId: 'A20',
    plate: 'B 8899 GUEST',
    name: 'Tamu Penghuni',
    hours: 2,
  });

  const activeResident = useMemo(
    () => state.residents.find((r) => r.id === selectedResidentId) || state.residents[0],
    [state.residents, selectedResidentId]
  );

  // Sesi parkir milik penghuni yang sedang aktif (atau kendaraan di slot yang sedang dipilih)
  const mySession = useMemo(() => {
    const byRes = state.sessions.find((s) => s.residentId === activeResident?.id && s.phase !== 'departing');
    if (byRes) return byRes;
    const bySlot = state.sessions.find((s) => s.slotId === selectedSlotId && s.phase !== 'departing');
    return bySlot || state.sessions[0] || null;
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

  // Cari apakah ada slot yang sedang mengalami pelanggaran Salah Slot (Wrong-Slot Intrusion)
  const activeIntrusionSlot = useMemo(
    () =>
      SLOTS.map((g) => slotView(state, g.id, currentNow)).find((v) => v.intrusion) || null,
    [state, currentNow]
  );

  const walkInfo = useMemo(() => {
    const targetId = mySession?.slotId || currentSlot.id;
    const g = SLOT_MAP[targetId];
    return g ? walkDirections(g) : null;
  }, [mySession, currentSlot.id]);

  // Saat ganti profil penghuni di pojok kanan atas, otomatis sorot slot miliknya
  const handleResidentChange = (rid) => {
    setSelectedResidentId(rid);
    const r = state.residents.find((x) => x.id === rid);
    if (r?.assignedSlot) {
      setSelectedSlotId(r.assignedSlot);
    }
  };

  // Pencarian cepat "Find My Vehicle" berdasarkan plat nomor
  const handleFindVehicle = (e) => {
    e.preventDefault();
    const q = findQuery.trim().toLowerCase().replace(/\s+/g, '');
    if (!q) return;
    const found = state.sessions.find((s) => s.plate.toLowerCase().replace(/\s+/g, '').includes(q));
    if (found) {
      setSelectedSlotId(found.slotId);
      setZoneFilter('all');
      setShowWalkRoute(true);
      toast(`Kendaraan ${found.plate} ditemukan di Slot ${found.slotId}! Rute dari Lift ditampilkan.`, 'success');
    } else {
      toast(`Plat "${findQuery}" tidak ditemukan di dalam basement saat ini.`, 'warn');
    }
  };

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

  return (
    <div className="vp-root">
      {/* ==================== TOP FLOATING PILL NAVBAR ==================== */}
      <header className="vp-topbar">
        <Brand sub="Velora Residence • Basement B1" />

        <nav className="vp-pillnav" aria-label="Menu Portal Penghuni">
          {[
            ['dashboard', 'Dashboard'],
            ['rules', '📋 Ketentuan & Gate'],
            ['qrwa', '📲 QR Tamu WA'],
            ['receipts', '🧾 E-Receipt'],
            ['reservation', 'Reservation'],
            ['find', '🧭 Find My Vehicle'],
          ].map(([id, label]) => (
            <button
              key={id}
              className={activeTab === id ? 'active' : ''}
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
              {label}
            </button>
          ))}
        </nav>

        <div className="vp-userpill">
          {/* Tombol Lonceng Notifikasi Real-Time */}
          <button
            type="button"
            className="vp-btn sm"
            style={{ position: 'relative', padding: '6px 10px' }}
            onClick={() => setNotifModalOpen(true)}
            title="Buka Pusat Notifikasi"
          >
            🔔
            {unreadNotifCount > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: -4,
                  right: -4,
                  background: '#e5484d',
                  color: '#fff',
                  fontSize: 10,
                  fontWeight: 800,
                  padding: '1px 5px',
                  borderRadius: 999,
                }}
              >
                {unreadNotifCount}
              </span>
            )}
          </button>

          <div className="vp-seg" style={{ background: 'transparent', padding: 0 }}>
            <button className="active" style={{ padding: '6px 12px', fontSize: 12.5 }}>
              [Customer View]
            </button>
            <button
              style={{ padding: '6px 12px', fontSize: 12.5 }}
              onClick={() => onSwitchView && onSwitchView('admin')}
            >
              [Admin Control]
            </button>
          </div>
          <div className="vp-avatar">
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
            style={{
              border: 0,
              background: 'transparent',
              fontWeight: 600,
              fontSize: 12.5,
              paddingRight: 6,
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

      {/* ==================== INTERACTIVE STEPPER BAR ==================== */}
      <div className="vp-stepper">
        <span className="vp-step done">
          <span className="n">1</span> Step 1: Select Zone ({zoneFilter === 'all' ? 'All B1' : `Zone ${zoneFilter}`})
        </span>
        <span>→</span>
        <span className="vp-step active">
          <span className="n">2</span> Step 2: Check Ultrasonic Sensor (Slot {currentSlot.id}: {currentSlot.distance} cm)
        </span>
        <span>→</span>
        <span className="vp-step">
          <span className="n">3</span> Step 3: Lock / Book Slot
        </span>
        <span>→</span>
        <span className="vp-step">
          <span className="n">4</span> Step 4: Park &amp; Monitor Timer
        </span>
      </div>

      {/* ==================== MAIN BENTO GRID ==================== */}
      <main className="vp-page">
        {/* Alert Banner Deteksi Salah Slot (Wrong-Slot Intrusion Alert) */}
        {activeIntrusionSlot && (
          <div className="vp-alert-box danger" style={{ marginBottom: 14, alignItems: 'center' }}>
            <div style={{ flex: 1 }}>
              <b>🚨 WRONG-SLOT INTRUSION ALERT (SLOT {activeIntrusionSlot.id}):</b>{' '}
              Slot Dedicated milik <b>{activeIntrusionSlot.assigned?.name} ({activeIntrusionSlot.assigned?.unit})</b> terdeteksi ditempati oleh kendaraan tidak berhak (<b>{activeIntrusionSlot.session?.plate || 'Tanpa Izin'}</b>)!
            </div>
            <button
              className="vp-btn sm dark"
              onClick={() => {
                setSelectedSlotId(activeIntrusionSlot.id);
                notify(run(resolveIntrusion, activeIntrusionSlot.id, currentNow));
              }}
            >
              👮 Tegur &amp; Pindahkan ke Zona Tamu
            </button>
          </div>
        )}

        {/* Alert Banner jika ada kendaraan terlalu mepet dinding (<25 cm) */}
        {currentSlot.status === 'TOO_CLOSE' && (
          <div className="vp-alert-box danger" style={{ marginBottom: 16 }}>
            <b>⚠️ PERINGATAN SENSOR ULTRASONIK (SLOT {currentSlot.id}):</b>
            <span>
              Jarak bumper belakang kendaraan tinggal <b>{currentSlot.distance} cm</b> dari dinding basement! Harap majukan sedikit kendaraan Anda agar aman dari benturan.
            </span>
          </div>
        )}

        <div className="vp-res-grid">
          {/* ==================== KOLOM KIRI ==================== */}
          <div className="vp-col">
            {/* 1. Live Ultrasonic Distance Radar */}
            <RadarWidget
              slot={currentSlot}
              onChangeDistance={(id, cm) => run(setDistance, id, cm, currentNow)}
            />

            {/* 2. Current Parked Card (Timer, Plat, Slot, Extend, Checkout) */}
            <div className="vp-card">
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
                    {mySession.phase === 'arriving'
                      ? 'Menuju Slot…'
                      : mySession.phase === 'departing'
                      ? 'Menuju Gate B…'
                      : 'Terparkir'}
                  </span>
                )}
              </div>

              {mySession ? (
                <>
                  <div className="vp-kv">
                    <span className="vp-muted">Duration:</span>
                    <b style={{ fontSize: 18 }}>{duration(currentNow - mySession.entryAt)}</b>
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
                    <b style={{ fontSize: 16, color: '#8a6d0b' }}>{mySession.slotId}</b>
                  </div>
                  <div className="vp-kv">
                    <span className="vp-muted">Tarif Berjalan:</span>
                    <b>{myBill?.fee === 0 ? `Gratis (${myBill.reason})` : rupiah(myBill?.fee)}</b>
                  </div>

                  <div className="vp-row wrap" style={{ marginTop: 14, gap: 8 }}>
                    <button
                      className="vp-btn sm"
                      style={{ flex: 1 }}
                      onClick={() => {
                        setSelectedSlotId(mySession.slotId);
                        setZoneFilter('all');
                        setShowWalkRoute((v) => !v);
                      }}
                    >
                      🧭 {showWalkRoute ? 'Sembunyikan Rute' : 'Rute dari Lift'}
                    </button>
                    <button
                      className="vp-btn sm gold"
                      style={{ flex: 1 }}
                      onClick={() => notify(run(extendSession, mySession.id, 1, 'QRIS', currentNow))}
                    >
                      ⏱️ +1 Jam Extend
                    </button>
                  </div>
                  <button
                    className="vp-btn dark block"
                    style={{ marginTop: 8 }}
                    onClick={() => setExitModalOpen(true)}
                  >
                    🚗 Checkout / Keluar dari Basement (Gate B)
                  </button>
                </>
              ) : (
                <div className="vp-stack">
                  <p className="vp-small vp-muted">
                    Kendaraan {activeResident?.name} sedang berada di luar gedung.
                  </p>
                  <button
                    className="vp-btn gold block"
                    onClick={() => notify(run(tapIn, activeResident?.card, currentNow))}
                  >
                    📲 Simulasikan Masuk Gate A ({activeResident?.vehicles[0]?.plate})
                  </button>
                </div>
              )}
            </div>

            {/* 3. Kartu Keamanan Kartu Akses (Blokir Kartu Hilang), VIP Valet, QR WA, & E-Receipt */}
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

            {/* 4. Basement Environment & EV Telemetry */}
            <div className="vp-card">
              <div className="vp-card-head" style={{ marginBottom: 10 }}>
                <div>
                  <h3 className="vp-card-title">Basement B1 Environment</h3>
                  <p className="vp-card-sub">Kualitas udara, suhu, &amp; stasiun EV</p>
                </div>
                <span className={`vp-chip ${state.env.co > 35 ? 'warn' : 'free'}`}>
                  {state.env.co > 35 ? 'Exhaust Fan ON' : 'Udara Bersih'}
                </span>
              </div>
              <div className="vp-env">
                <div>
                  <div className="vp-tiny vp-muted">Suhu Basement</div>
                  <div className="v">{state.env.temp}°C</div>
                </div>
                <div>
                  <div className="vp-tiny vp-muted">Kelembapan</div>
                  <div className="v">{state.env.humidity}%</div>
                </div>
                <div>
                  <div className="vp-tiny vp-muted">Kadar CO Asap</div>
                  <div className="v">{state.env.co} ppm</div>
                </div>
                <div>
                  <div className="vp-tiny vp-muted">Mobil Kosong</div>
                  <div className="v" style={{ color: '#059669' }}>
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
                className="vp-between"
                style={{
                  marginBottom: 14,
                  padding: '10px 14px',
                  background: '#f8fafc',
                  borderRadius: 14,
                  border: '1px solid var(--vp-line-2)',
                  flexWrap: 'wrap',
                }}
              >
                <div className="vp-row wrap" style={{ gap: 8, flex: 1 }}>
                  <span className="vp-small vp-bold">🔎 Cari Posisi Kendaraan:</span>
                  <input
                    className="vp-input"
                    style={{ maxWidth: 210, padding: '6px 12px', fontSize: 13 }}
                    placeholder="Ketik Plat (mis. B 1240 VLR)…"
                    value={findQuery}
                    onChange={(e) => setFindQuery(e.target.value)}
                  />
                  <button type="submit" className="vp-btn sm dark">
                    Cari &amp; Tunjukkan Arah
                  </button>
                </div>

                <div className="vp-row wrap" style={{ gap: 8 }}>
                  <button
                    type="button"
                    className={`vp-btn sm ${showWalkRoute ? 'green' : ''}`}
                    onClick={() => {
                      if (!showWalkRoute) setZoneFilter('all');
                      setShowWalkRoute((v) => !v);
                    }}
                  >
                    🚶 {showWalkRoute ? 'Rute Lift Aktif' : 'Rute dari Lift'}
                  </button>
                  <button
                    type="button"
                    className="vp-btn sm"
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
                    🚨 Uji Deteksi Salah Slot
                  </button>
                  <button
                    type="button"
                    className="vp-btn sm"
                    onClick={() =>
                      notify(
                        run(tapIn, `B ${1000 + Math.floor(Math.random() * 8999)} VLR`, currentNow, {
                          vehicleType: zoneFilter === 'C' ? 'moto' : 'car',
                        })
                      )
                    }
                  >
                    + Tamu Masuk
                  </button>
                </div>
              </form>

              {/* Komponen Peta Top-Down Basement */}
              <BasementMap
                state={state}
                now={currentNow}
                selectedSlot={currentSlot.id}
                onSelectSlot={(id) => setSelectedSlotId(id)}
                zoneFilter={zoneFilter}
                onZoneChange={setZoneFilter}
                walkSlotId={showWalkRoute ? currentSlot.id : null}
              />

              {/* Kotak Petunjuk Arah Jalan Kaki dari Lift (muncul saat Find My Vehicle aktif) */}
              {showWalkRoute && walkInfo && (
                <div className="vp-alert-box success" style={{ marginTop: 14 }}>
                  <div style={{ flex: 1 }}>
                    <div className="vp-bold" style={{ marginBottom: 4 }}>
                      🧭 Panduan Jalan Kaki dari Lift Lobby B1 → Slot {currentSlot.id} (Estimasi {walkInfo.meters} meter • ~{Math.max(1, Math.round(walkInfo.meters / 45))} menit)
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

            {/* Smart EV Charging Queue & Billing kWh (Khusus Slot B01–B04) */}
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
          </div>

          {/* ==================== KOLOM KANAN ==================== */}
          <div className="vp-col">
            {/* 1. Vehicle & Live Camera Inspector + Spesifikasi Lengkap + Tombol Keluar/Masuk */}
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

            {/* 2. Smart Slot Bollard Lock (Persis Mockup 1) */}
            <div className="vp-card">
              <div className="vp-card-head" style={{ marginBottom: 8 }}>
                <div>
                  <h3 className="vp-card-title">Smart Slot Bollard Lock</h3>
                  <p className="vp-card-sub">
                    Palang otomatis pengaman Slot <b>{currentSlot.id}</b>
                  </p>
                </div>
                {currentSlot.hasBollard ? (
                  <span className={`vp-chip ${currentSlot.bollard === 'up' ? 'occupied' : 'free'}`}>
                    {currentSlot.bollard === 'up' ? '🔒 Locked (Up)' : '🔓 Unlocked (Down)'}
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
                      className={`vp-btn ${currentSlot.bollard === 'up' ? 'gold' : ''}`}
                      style={{ flex: 1 }}
                      onClick={() =>
                        notify(run(setBollard, currentSlot.id, true, currentNow, activeResident?.name))
                      }
                    >
                      🔒 LOCK
                    </button>
                    <button
                      className={`vp-btn ${currentSlot.bollard !== 'up' ? 'dark' : ''}`}
                      style={{ flex: 1 }}
                      onClick={() =>
                        notify(run(setBollard, currentSlot.id, false, currentNow, activeResident?.name))
                      }
                    >
                      🔓 UNLOCK
                    </button>
                  </div>
                </>
              ) : (
                <p className="vp-small vp-muted">
                  Slot {currentSlot.id} adalah slot umum tamu tanpa bollard mekanis. Pilih slot di <b>Zone A (A01–A20)</b> untuk menguji fitur Smart Bollard Lock.
                </p>
              )}
            </div>

            {/* 3. Today's Peak Occupancy + Book Parking Slot CTA */}
            <div className="vp-card">
              <div className="vp-card-head" style={{ marginBottom: 8 }}>
                <div>
                  <h3 className="vp-card-title">Today&apos;s Peak Occupancy</h3>
                  <p className="vp-card-sub">Prediksi kepadatan &amp; rekomendasi jam tamu</p>
                </div>
                <span className="vp-chip free">{occ.visitorCarFree} Slot Tamu Kosong</span>
              </div>

              <PeakOccupancyChart profile={peak} />

              <button
                className="vp-btn gold block"
                style={{ marginTop: 14, padding: '12px 18px', fontSize: 14 }}
                onClick={() => {
                  setBookForm((f) => ({
                    ...f,
                    slotId: bookableSlots[0]?.id || 'A20',
                  }));
                  setBookingModalOpen(true);
                }}
              >
                📅 Book Parking Slot (Reservasi Tamu / VIP)
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* ==================== MODAL RESERVASI SLOT ==================== */}
      <Modal open={bookingModalOpen} onClose={() => setBookingModalOpen(false)}>
        <div className="vp-between" style={{ marginBottom: 12 }}>
          <h3 className="vp-card-title" style={{ fontSize: 18 }}>
            Reservasi Slot Parkir (Visitor / VIP Guest)
          </h3>
          <button className="vp-btn sm" onClick={() => setBookingModalOpen(false)}>
            ✕
          </button>
        </div>
        <p className="vp-small vp-muted" style={{ marginBottom: 14 }}>
          Penghuni dapat memesan slot untuk tamu yang akan berkunjung. Jika slot dilengkapi Smart Bollard (A19/A20), palang otomatis naik menjaga slot hingga tamu tiba.
        </p>

        <div className="vp-field">
          <label className="vp-label">Pilih Slot Kosong</label>
          <select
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
          <label className="vp-label">Plat Nomor Kendaraan Tamu</label>
          <input
            className="vp-input"
            value={bookForm.plate}
            onChange={(e) => setBookForm({ ...bookForm, plate: e.target.value })}
            placeholder="Contoh: B 8899 GUEST"
          />
        </div>

        <div className="vp-field">
          <label className="vp-label">Nama Tamu / Keperluan</label>
          <input
            className="vp-input"
            value={bookForm.name}
            onChange={(e) => setBookForm({ ...bookForm, name: e.target.value })}
            placeholder="Contoh: Tamu Unit 1204"
          />
        </div>

        <div className="vp-field">
          <label className="vp-label">Durasi Reservasi</label>
          <select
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

        <div className="vp-row" style={{ gap: 10, marginTop: 16 }}>
          <button className="vp-btn" style={{ flex: 1 }} onClick={() => setBookingModalOpen(false)}>
            Batal
          </button>
          <button
            className="vp-btn gold"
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
            Konfirmasi &amp; Kunci Slot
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
                <div key={b.id} className="vp-between vp-small" style={{ padding: '6px 0' }}>
                  <span>
                    <b>{b.slotId}</b> • <Plate>{b.plate}</Plate> ({b.name})
                  </span>
                  <div className="vp-row" style={{ gap: 6 }}>
                    <button
                      className="vp-btn sm green"
                      onClick={() => {
                        notify(run(tapIn, b.plate, currentNow));
                        setBookingModalOpen(false);
                      }}
                    >
                      Check-In Gate A
                    </button>
                    <button
                      className="vp-btn sm"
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

      {/* ==================== MODAL CHECKOUT / KELUAR GATE B ==================== */}
      <Modal open={exitModalOpen} onClose={() => setExitModalOpen(false)}>
        <div className="vp-between" style={{ marginBottom: 12 }}>
          <h3 className="vp-card-title" style={{ fontSize: 18 }}>
            Checkout Parkir &amp; Buka Palang Gate B
          </h3>
          <button className="vp-btn sm" onClick={() => setExitModalOpen(false)}>
            ✕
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
              <b>{mySession.slotId}</b>
            </div>
            <div className="vp-kv">
              <span className="vp-muted">Durasi Parkir:</span>
              <b>{myBill.minutes} menit ({myBill.hours} jam tagih)</b>
            </div>
            <div className="vp-kv">
              <span className="vp-muted">Keterangan Tarif:</span>
              <b>{myBill.reason}</b>
            </div>
            <div className="vp-kv">
              <span className="vp-muted">Total Tagihan:</span>
              <b style={{ fontSize: 20, color: '#059669' }}>{rupiah(myBill.fee)}</b>
            </div>

            <div className="vp-row wrap" style={{ gap: 8, marginTop: 16 }}>
              {['QRIS', 'E-Money (Flazz/TapCash)', 'Resident Pass'].map((m) => (
                <button
                  key={m}
                  className="vp-btn gold"
                  style={{ flex: 1 }}
                  onClick={() => {
                    notify(run(payAndExit, mySession.id, m, currentNow));
                    setExitModalOpen(false);
                    setReceiptModalOpen(true);
                  }}
                >
                  {myBill.fee > 0 ? `Bayar (${m}) & Keluar` : `Buka Gate B (${m})`}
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

      {/* ==================== STICKY MOBILE BOTTOM DOCK (iOS & Android) ==================== */}
      <nav className="vp-mobile-dock" aria-label="Menu Mobile Bawah">
        <button
          type="button"
          className={activeTab === 'dashboard' ? 'active' : ''}
          onClick={() => {
            setActiveTab('dashboard');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        >
          <span className="ic">🏠</span>
          <span>Utama</span>
        </button>
        <button
          type="button"
          className={activeTab === 'find' ? 'active' : ''}
          onClick={() => {
            setActiveTab('find');
            setZoneFilter('all');
            setShowWalkRoute((v) => !v);
          }}
        >
          <span className="ic">🧭</span>
          <span>Rute Lift</span>
        </button>
        <button
          type="button"
          className={qrModalOpen ? 'active' : ''}
          onClick={() => setQrModalOpen(true)}
        >
          <span className="ic">📲</span>
          <span>QR WA</span>
        </button>
        <button
          type="button"
          className={receiptModalOpen ? 'active' : ''}
          onClick={() => setReceiptModalOpen(true)}
        >
          <span className="ic">🧾</span>
          <span>E-Receipt</span>
        </button>
        <button
          type="button"
          onClick={() => onSwitchView && onSwitchView('admin')}
        >
          <span className="ic">🛡️</span>
          <span>Admin</span>
        </button>
      </nav>
    </div>
  );
}
