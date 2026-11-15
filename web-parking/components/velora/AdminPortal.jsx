'use client';
import React, { useState, useMemo } from 'react';
import { Brand, Plate, notify, toast } from './ui';
import BasementMap from './BasementMap';
import { RevenueChart, CctvFeed, EvChargingPanel } from './Charts';
import { EReceiptModal } from './SmartServices';
import { SLOTS } from '../../lib/velora/layout';
import { SLOT_STATUS_META, PLANS } from '../../lib/velora/constants';
import {
  setDistance,
  setFault,
  setBollard,
  tapIn,
  payAndExit,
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
  evOverview,
  ROI_DEFAULTS,
  computeRoi,
  rupiah,
  rupiahShort,
  clockSec,
} from '../../lib/velora/selectors';

// ============================================================================
// ADMIN CONTROL CENTER (Mockup 2 — Pengelola Apartemen & Simulator IoT)
// ============================================================================

const FEATURED_SLOTS = ['A01', 'A02', 'A04', 'A05', 'A06', 'A07', 'A08', 'A11', 'A12', 'A17', 'B13', 'C01'];

const TONE_FILL = {
  free: '#10b981',
  occupied: '#c9a227',
  warn: '#f59e0b',
  danger: '#e5484d',
  fault: '#64748b',
};

export default function AdminPortal({ state, now, onSwitchView }) {
  const currentNow = now || state.lastTickAt || Date.now();
  const [section, setSection] = useState('ultrasonic');
  const [matrixFilter, setMatrixFilter] = useState('featured');
  const [selectedSlotId, setSelectedSlotId] = useState('A01');
  const [gateInput, setGateInput] = useState('VP-01A');
  const [roiInput, setRoiInput] = useState(ROI_DEFAULTS);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);

  const occ = useMemo(() => occupancy(state), [state]);
  const alertList = useMemo(() => alerts(state, currentNow), [state, currentNow]);
  const revSeries = useMemo(() => revenueSeries(state, currentNow), [state, currentNow]);
  const todayRev = useMemo(() => todayRevenue(state, currentNow), [state, currentNow]);
  const evData = useMemo(() => evOverview(state), [state]);
  const roi = useMemo(() => computeRoi(roiInput), [roiInput]);
  const activeIntrusionSlot = useMemo(
    () => SLOTS.map((g) => slotView(state, g.id, currentNow)).find((v) => v.intrusion) || null,
    [state, currentNow]
  );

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

  const exportCsv = () => {
    const rows = [
      ['Slot', 'Zona', 'Jenis', 'Jarak_cm', 'Status_Sensor', 'Plat_Nomor', 'Kategori', 'Pemilik_Dedicated'],
      ...SLOTS.map((g) => {
        const v = slotView(state, g.id, currentNow);
        return [
          v.id,
          v.zone,
          v.kind,
          v.distance,
          v.status,
          v.session?.plate || '-',
          v.session?.kind || '-',
          v.assigned?.name || '-',
        ];
      }),
    ];
    const csv = rows.map((r) => r.map(sanitizeCsvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Velora_Park_Telemetry_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast('Laporan CSV Telemetri berhasil diunduh (Dilengkapi sanitasi Anti-CSV Injection).', 'success');
  };

  return (
    <div className="vp-root">
      <div className="vp-admin">
        {/* ==================== SIDEBAR KIRI (MOCKUP 2) ==================== */}
        <aside className="vp-side">
          <Brand sub="Enterprise Admin Control" />

          {[
            ['ultrasonic', '⊞ Ultrasonic Radar Monitor', alertList.length || null],
            ['gate', '🚧 Gate Barrier Control', null],
            ['vehicles', '🚗 Vehicles & Residents', state.sessions.length],
            ['revenue', '💰 Revenue & ROI B2B', null],
            ['cctv', '📹 CCTV Matrix (4 Cam)', null],
            ['guide', '📖 Admin Demo Guide', null],
          ].map(([id, label, badge]) => (
            <button
              key={id}
              className={`vp-side-link ${section === id ? 'active' : ''}`}
              onClick={() => setSection(id)}
            >
              <span>{label}</span>
              {badge ? <span className="badge">{badge}</span> : null}
            </button>
          ))}

          <div className="vp-side-sep" />

          <div style={{ padding: '6px 10px' }}>
            <div className="vp-tiny vp-bold vp-muted" style={{ marginBottom: 8 }}>
              SIMULASI LALU LINTAS OTOMATIS
            </div>
            <button
              className={`vp-btn sm block ${state.sim.autoTraffic ? 'green' : ''}`}
              onClick={() =>
                run(patchState, (s) => {
                  s.sim.autoTraffic = !s.sim.autoTraffic;
                })
              }
            >
              {state.sim.autoTraffic ? '🟢 Auto-Traffic: ON' : '⚪ Auto-Traffic: OFF'}
            </button>
            <div className="vp-row" style={{ gap: 6, marginTop: 8 }}>
              {[1, 2, 4].map((spd) => (
                <button
                  key={spd}
                  className={`vp-btn sm ${state.sim.speed === spd ? 'gold' : ''}`}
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

          <div className="vp-spacer" />

          <div className="vp-stack" style={{ gap: 8, padding: '0 6px' }}>
            <button
              className="vp-btn sm block"
              onClick={() => setReceiptModalOpen(true)}
            >
              🧾 E-Receipt &amp; Transaksi ({state.transactions?.length || 0})
            </button>
            <button
              className="vp-btn gold block"
              onClick={() => onSwitchView && onSwitchView('resident')}
            >
              👤 Buka Customer Portal
            </button>
            <button
              className="vp-btn sm block"
              onClick={() => {
                resetDemo();
                toast('Seluruh data demo dikembalikan ke kondisi awal.', 'info');
              }}
            >
              ↺ Reset Data Simulasi
            </button>
            <button
              className="vp-btn sm dark block"
              onClick={() => {
                logoutAdminSession();
                toast('🔒 Sesi Admin telah dikunci (Logout).', 'info');
                onSwitchView && onSwitchView('landing');
              }}
            >
              🔒 Kunci Sesi Admin (Logout)
            </button>
          </div>
        </aside>

        {/* ==================== KONTEN UTAMA KANAN ==================== */}
        <main className="vp-main">
          {/* Interactive Presentation Guide Bar (Persis Mockup 2) */}
          <div className="vp-guide">
            <span>
              <b>Interactive Presentation Guide:</b> Gunakan <i>Ultrasonic Distance Slider</i> untuk mensimulasikan deteksi kendaraan (<b>40–140 cm</b> = Ideal) atau peringatan mepet dinding (<b>&lt;25 cm</b> = Red Alert). Perubahan langsung tersinkron ke layar Customer!
            </span>
            <div className="vp-spacer" />
            <button
              className="vp-btn sm danger"
              onClick={() => {
                const res = run(simulateIntrusion, selectedSlotId, currentNow);
                notify(res);
                if (res?.slotId) setSelectedSlotId(res.slotId);
              }}
            >
              🚨 Uji Salah Slot (Intrusi)
            </button>
            <button className="vp-btn sm" onClick={exportCsv}>
              ⬇ Export CSV
            </button>
            <button className="vp-btn sm dark" onClick={() => onSwitchView && onSwitchView('landing')}>
              Halaman Depan
            </button>
          </div>

          {activeIntrusionSlot && (
            <div className="vp-alert-box danger" style={{ marginBottom: 16, alignItems: 'center' }}>
              <div style={{ flex: 1 }}>
                <b>🚨 PELANGGARAN SLOT DEDICATED ({activeIntrusionSlot.id}):</b> Hak milik{' '}
                <b>{activeIntrusionSlot.assigned?.name} ({activeIntrusionSlot.assigned?.unit})</b> ditempati oleh kendaraan{' '}
                <b>{activeIntrusionSlot.session?.plate || 'Tanpa Izin'}</b>!
              </div>
              <button
                className="vp-btn sm dark"
                onClick={() => notify(run(resolveIntrusion, activeIntrusionSlot.id, currentNow))}
              >
                👮 Pindahkan ke Zona Tamu &amp; Kunci Bollard
              </button>
            </div>
          )}

          {/* KPI Strip */}
          <div className="vp-kpis">
            <div className="vp-kpi">
              <div className="k">Okupansi Mobil (Zone A &amp; B)</div>
              <div className="v">
                {occ.car.used} <span className="vp-small vp-muted">/ {occ.car.total} slot</span>
              </div>
              <div className="s">{occ.visitorCarFree} slot tamu tersedia</div>
            </div>
            <div className="vp-kpi">
              <div className="k">Motorcycle Pod (Zone C)</div>
              <div className="v">
                {occ.moto.used} <span className="vp-small vp-muted">/ {occ.moto.total} slot</span>
              </div>
              <div className="s">{occ.moto.free} slot motor kosong</div>
            </div>
            <div className="vp-kpi">
              <div className="k">Peringatan Sensor Aktif</div>
              <div className="v" style={{ color: alertList.length ? '#e5484d' : '#10b981' }}>
                {alertList.length}
              </div>
              <div className="s">Bumper &lt;25 cm / Sensor fault</div>
            </div>
            <div className="vp-kpi">
              <div className="k">Pendapatan Tamu Hari Ini</div>
              <div className="v" style={{ color: '#059669' }}>{rupiahShort(todayRev.total)}</div>
              <div className="s">{todayRev.count} transaksi tercatat</div>
            </div>
            <div className="vp-kpi">
              <div className="k">Udara Basement (CO)</div>
              <div className="v">{state.env.co} <span className="vp-small vp-muted">ppm</span></div>
              <div className="s">Suhu {state.env.temp}°C • Fan {state.env.fanOn ? 'ON' : 'Standby'}</div>
            </div>
          </div>

          {/* ==================== TAB 1: ULTRASONIC RADAR MONITOR (MOCKUP 2) ==================== */}
          {section === 'ultrasonic' && (
            <div className="vp-admin-grid">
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
                      const statusText =
                        s.status === 'TOO_CLOSE'
                          ? '[TOO CLOSE TO WALL - RED ALERT!]'
                          : s.status === 'OCCUPIED'
                          ? '[OCCUPIED]'
                          : s.status === 'PARTIAL'
                          ? '[PARTIAL - NOT FULLY IN]'
                          : s.status === 'CAUTION'
                          ? '[CAUTION - NEAR WALL]'
                          : s.status === 'FAULT'
                          ? '[SENSOR ECHO FAULT]'
                          : '[EMPTY]';

                      return (
                        <div
                          key={s.id}
                          className={`vp-sensor ${selectedSlotId === s.id ? 'sel' : ''}`}
                          onClick={() => setSelectedSlotId(s.id)}
                        >
                          <div className="vp-between">
                            <span className="t">
                              {s.kind === 'moto' ? `Pod ${s.id}` : s.id}: {s.status === 'FAULT' ? 'ERR' : `${s.distance} cm`}
                            </span>
                            <button
                              className="vp-btn sm"
                              style={{ padding: '2px 7px', fontSize: 10 }}
                              title="Simulasikan kabel sensor putus / echo timeout"
                              onClick={(e) => {
                                e.stopPropagation();
                                run(setFault, s.id, !s.fault, currentNow);
                              }}
                            >
                              {s.fault ? 'Fix' : '⋮'}
                            </button>
                          </div>

                          <div className={`st tone-${meta.tone}`}>{statusText}</div>

                          <input
                            type="range"
                            min="5"
                            max={maxCm}
                            value={s.distance}
                            onChange={(e) => run(setDistance, s.id, Number(e.target.value), currentNow)}
                            className="vp-range"
                            style={{
                              '--pct': `${(s.distance / maxCm) * 100}%`,
                              '--fill': fill,
                            }}
                          />

                          <div className="presets">
                            <button onClick={() => run(setDistance, s.id, 18, currentNow)}>18cm Alert</button>
                            <button onClick={() => run(setDistance, s.id, 48, currentNow)}>48cm Ideal</button>
                            <button onClick={() => run(setDistance, s.id, 240, currentNow)}>240cm Empty</button>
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

              {/* KOLOM KANAN MOCKUP 2 (Gate Relay + Revenue Overview) */}
              <div className="vp-stack" style={{ gap: 20 }}>
                <div className="vp-card">
                  <div className="vp-card-head" style={{ marginBottom: 10 }}>
                    <div>
                      <h3 className="vp-card-title">Smart Barrier Gate Relay</h3>
                      <p className="vp-card-sub">(Gate A Entry / Gate B Exit)</p>
                    </div>
                    <span className={`vp-chip ${state.gate.a === 'open' || state.gate.b === 'open' ? 'free' : ''}`}>
                      Gate A: {state.gate.a.toUpperCase()}
                    </span>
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
                      className={`vp-chip ${state.gate.antiPassback ? 'free' : 'warn'}`}
                      style={{ border: '1px solid #10b981', cursor: 'pointer' }}
                      onClick={() =>
                        run(patchState, (s) => {
                          s.gate.antiPassback = !s.gate.antiPassback;
                        })
                      }
                    >
                      ✓ Anti-Passback {state.gate.antiPassback ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  {/* Quick Tap-In Simulator */}
                  <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px dashed var(--vp-line)' }}>
                    <div className="vp-row" style={{ gap: 8 }}>
                      <input
                        className="vp-input"
                        style={{ padding: '7px 10px', fontSize: 12.5 }}
                        value={gateInput}
                        onChange={(e) => setGateInput(e.target.value)}
                        placeholder="Kartu (VP-01A) / Plat (B 1240 VLR)"
                      />
                      <button
                        className="vp-btn sm gold"
                        onClick={() => notify(run(tapIn, gateInput, currentNow))}
                      >
                        Tap In Gate A
                      </button>
                    </div>
                  </div>
                </div>

                {/* Apartment Revenue Overview (Persis Mockup 2) */}
                <div className="vp-card">
                  <div className="vp-card-head" style={{ marginBottom: 6 }}>
                    <div>
                      <h3 className="vp-card-title">Apartment Revenue Overview</h3>
                      <p className="vp-card-sub">Langganan penghuni vs tarif per jam tamu</p>
                    </div>
                  </div>
                  <RevenueChart series={revSeries} />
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
                    <span className="vp-tiny vp-muted">{state.events.length} events</span>
                  </div>
                  <div className="vp-events" style={{ maxHeight: 230 }}>
                    {state.events.slice(0, 15).map((ev) => (
                      <div key={ev.id} className="vp-event">
                        <span className={`d ${ev.level}`} />
                        <time>{clockSec(ev.at)}</time>
                        <span>{ev.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 2: GATE BARRIER CONTROL ==================== */}
          {section === 'gate' && (
            <div className="vp-admin-grid">
              <div className="vp-stack" style={{ gap: 20 }}>
                <div className="vp-card">
                  <h2 className="vp-card-title" style={{ marginBottom: 6 }}>
                    Simulator Gate Masuk (Gate A) &amp; Validasi Anti-Passback
                  </h2>
                  <p className="vp-card-sub" style={{ marginBottom: 14 }}>
                    Uji skenario Tap Access Card penghuni (`VP-01A` s/d `VP-18B`) atau ANPR Plat Tamu (`B 7788 XYZ`). Jika kartu yang sudah di dalam di-tap lagi, Anti-Passback akan menolak akses!
                  </p>

                  {/* LED Matrix Signboard di Ramp Masuk */}
                  <div className="vp-signboard" style={{ marginBottom: 16 }}>
                    <div>
                      <span>CAR SLOTS (B1)</span>
                      <b className={occ.car.free === 0 ? 'full' : ''}>
                        {occ.car.free === 0 ? 'FULL' : `${occ.car.free} FREE`}
                      </b>
                    </div>
                    <div>
                      <span>VISITOR BAY</span>
                      <b className={occ.visitorCarFree === 0 ? 'full' : ''}>
                        {occ.visitorCarFree === 0 ? 'FULL' : `${occ.visitorCarFree} FREE`}
                      </b>
                    </div>
                    <div>
                      <span>MOTORCYCLE POD</span>
                      <b className={occ.moto.free === 0 ? 'full' : ''}>
                        {occ.moto.free === 0 ? 'FULL' : `${occ.moto.free} FREE`}
                      </b>
                    </div>
                  </div>

                  <div className="vp-row wrap" style={{ gap: 10, marginBottom: 14 }}>
                    <input
                      className="vp-input"
                      style={{ flex: 1, minWidth: 220 }}
                      value={gateInput}
                      onChange={(e) => setGateInput(e.target.value)}
                      placeholder="Masukkan Access Card (VP-01A) atau Plat Nomor (D 1234 ABC)"
                    />
                    <button
                      className="vp-btn gold"
                      onClick={() => notify(run(tapIn, gateInput, currentNow))}
                    >
                      🚗 Tap In Mobil (Gate A)
                    </button>
                    <button
                      className="vp-btn dark"
                      onClick={() => notify(run(tapIn, gateInput, currentNow, { vehicleType: 'moto' }))}
                    >
                      🏍️ Tap In Motor
                    </button>
                  </div>

                  <div className="vp-row wrap" style={{ gap: 8 }}>
                    <span className="vp-tiny vp-muted">Contoh Uji Cepat:</span>
                    {[
                      ['VP-02A', 'Penghuni Diluar (Rafi • A01)'],
                      ['VP-01A', 'Uji Anti-Passback (Nadia • Sudah di A17)'],
                      ['VP-07B', 'Langganan Habis (Ayu • Jadi Tarif Tamu)'],
                      ['B 9090 VIP', 'Tamu Reservasi VIP (Slot A19)'],
                    ].map(([code, desc]) => (
                      <button
                        key={code}
                        className="vp-btn sm"
                        onClick={() => {
                          setGateInput(code);
                          notify(run(tapIn, code, currentNow));
                        }}
                      >
                        {code} — {desc}
                      </button>
                    ))}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginTop: 18 }}>
                    <div className={`vp-barrier ${state.gate.a === 'open' ? 'open' : ''}`}>
                      <div className="post" />
                      <div className="light" />
                      <div className="arm" />
                      <div className="lbl">GATE A (ENTRY) • {state.gate.a.toUpperCase()}</div>
                    </div>
                    <div className={`vp-barrier ${state.gate.b === 'open' ? 'open' : ''}`}>
                      <div className="post" />
                      <div className="light" />
                      <div className="arm" />
                      <div className="lbl">GATE B (EXIT) • {state.gate.b.toUpperCase()}</div>
                    </div>
                  </div>
                </div>

                {/* Daftar Kendaraan di Dalam untuk Checkout Gate B */}
                <div className="vp-card">
                  <h3 className="vp-card-title" style={{ marginBottom: 10 }}>
                    POS Kasir &amp; Checkout Keluar (Gate B)
                  </h3>
                  <div className="vp-table-wrap">
                    <table className="vp-table">
                      <thead>
                        <tr>
                          <th>Slot</th>
                          <th>Plat Nomor</th>
                          <th>Kategori</th>
                          <th>Durasi</th>
                          <th>Tagihan</th>
                          <th>Aksi Gate B</th>
                        </tr>
                      </thead>
                      <tbody>
                        {state.sessions.map((ses) => {
                          const bill = computeFee(state, ses, currentNow);
                          return (
                            <tr key={ses.id}>
                              <td><b>{ses.slotId}</b></td>
                              <td><Plate>{ses.plate}</Plate></td>
                              <td>{ses.kind === 'resident' ? '🏢 Penghuni' : '🎟️ Tamu'}</td>
                              <td>{bill.minutes} mnt</td>
                              <td>
                                <b>{bill.fee === 0 ? 'Gratis' : rupiah(bill.fee)}</b>
                                <div className="vp-tiny vp-muted">{bill.reason}</div>
                              </td>
                              <td>
                                <button
                                  className="vp-btn sm gold"
                                  disabled={ses.phase !== 'parked'}
                                  onClick={() => notify(run(payAndExit, ses.id, 'QRIS', currentNow))}
                                >
                                  {ses.phase === 'parked' ? 'Bayar & Buka Gate B' : ses.phase}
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

              <div className="vp-stack">
                <div className="vp-card">
                  <h3 className="vp-card-title" style={{ marginBottom: 8 }}>Kontrol Lingkungan &amp; Darurat</h3>
                  <p className="vp-small vp-muted" style={{ marginBottom: 12 }}>
                    Simulasikan lonjakan gas buang CO di basement untuk menguji otomatisasi <i>Exhaust Fan</i>.
                  </p>
                  <button
                    className="vp-btn warn block"
                    style={{ marginBottom: 8 }}
                    onClick={() => {
                      run(triggerCoSpike, currentNow);
                      toast('Simulasi lonjakan CO diaktifkan — Exhaust Fan menyala otomatis!', 'warn');
                    }}
                  >
                    💨 Simulasikan Lonjakan Asap CO (&gt;35 ppm)
                  </button>
                  <button
                    className="vp-btn block"
                    onClick={() =>
                      run(patchState, (s) => {
                        s.gate.a = 'open';
                        s.gate.b = 'open';
                        s.gate.aAt = currentNow + 30000;
                        s.gate.bAt = currentNow + 30000;
                      })
                    }
                  >
                    🚨 Buka Semua Palang (Mode Evakuasi Darurat)
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 3: VEHICLES & RESIDENTS ==================== */}
          {section === 'vehicles' && (
            <div className="vp-card">
              <div className="vp-card-head">
                <div>
                  <h2 className="vp-card-title">Master Data Penghuni Apartemen (Tower A &amp; Tower B)</h2>
                  <p className="vp-card-sub">
                    Kelola kartu akses (`Access Pass`), slot dedicated, Smart Bollard, dan masa aktif langganan bulanan.
                  </p>
                </div>
                <button className="vp-btn sm" onClick={exportCsv}>
                  ⬇ Export CSV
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
                      return (
                        <tr key={r.id}>
                          <td>
                            <b>{r.card}</b>
                            {r.cardBlocked && (
                              <span className="vp-chip danger" style={{ marginLeft: 6, fontSize: 10, padding: '1px 6px' }}>
                                BLOCKED
                              </span>
                            )}
                          </td>
                          <td>{r.name}</td>
                          <td>{r.unit}</td>
                          <td>{PLANS[r.plan]?.name}</td>
                          <td>
                            <b>{r.assignedSlot || 'Pool'}</b>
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
                              {active ? 'ACTIVE' : 'EXPIRED'}
                            </span>
                          </td>
                          <td>
                            <div className="vp-row wrap" style={{ gap: 6 }}>
                              {!inSession ? (
                                <button
                                  className="vp-btn sm gold"
                                  onClick={() => notify(run(tapIn, r.card, currentNow))}
                                >
                                  Tap In
                                </button>
                              ) : (
                                <button
                                  className="vp-btn sm"
                                  onClick={() => notify(run(payAndExit, inSession.id, 'Langganan', currentNow))}
                                >
                                  Tap Out
                                </button>
                              )}
                              <button
                                className={`vp-btn sm ${r.cardBlocked ? 'green' : 'danger'}`}
                                onClick={() =>
                                  notify(run(toggleBlockAccessCard, r.id, 'Diblokir oleh Admin', currentNow))
                                }
                              >
                                {r.cardBlocked ? '🔓 Buka Blokir' : '🔒 Blokir Kartu'}
                              </button>
                              {!active && (
                                <button
                                  className="vp-btn sm green"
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

          {/* ==================== TAB 4: REVENUE & KALKULATOR ROI B2B ==================== */}
          {section === 'revenue' && (
            <div className="vp-admin-grid">
              <div className="vp-card">
                <h2 className="vp-card-title" style={{ marginBottom: 4 }}>
                  Kalkulator Investasi &amp; ROI B2B (Bahan Pitching Dosen / Pengelola Gedung)
                </h2>
                <p className="vp-card-sub" style={{ marginBottom: 16 }}>
                  Sesuaikan parameter gedung apartemen di bawah ini untuk menghitung otomatis kebutuhan perangkat keras (Sensor Ultrasonik JSN-SR04T + Mikrokontroler ESP32 + Gateway), potensi penghematan kebocoran parkir, dan waktu balik modal (<i>Payback Period</i>).
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                  {[
                    ['carSlots', 'Jumlah Slot Mobil Gedung', 50, 1000, 10],
                    ['motoSlots', 'Jumlah Slot Motor Gedung', 50, 1500, 10],
                    ['sensorCostCar', 'Biaya Node Sensor Mobil (Rp)', 150000, 800000, 25000],
                    ['visitorDailyCars', 'Rata-rata Tamu Mobil / Hari', 20, 600, 10],
                    ['avgVisitorFee', 'Rata-rata Tarif per Tamu (Rp)', 5000, 30000, 1000],
                    ['leakagePct', 'Kebocoran Kasir Manual (%)', 5, 30, 1],
                  ].map(([key, label, min, max, step]) => (
                    <div key={key} className="vp-field">
                      <label className="vp-label">{label}</label>
                      <input
                        type="number"
                        className="vp-input"
                        min={min}
                        max={max}
                        step={step}
                        value={roiInput[key]}
                        onChange={(e) => setRoiInput({ ...roiInput, [key]: Number(e.target.value) })}
                      />
                    </div>
                  ))}
                </div>

                <div className="vp-kpis" style={{ marginTop: 14 }}>
                  <div className="vp-kpi">
                    <div className="k">Total Investasi Awal (CAPEX)</div>
                    <div className="v">{rupiahShort(roi.capex)}</div>
                    <div className="s">Sensor + Gateway + 2 Lajur Gate</div>
                  </div>
                  <div className="vp-kpi">
                    <div className="k">Manfaat Bersih / Bulan</div>
                    <div className="v" style={{ color: '#059669' }}>{rupiahShort(roi.net)}</div>
                    <div className="s">Setelah dikurangi SaaS fee</div>
                  </div>
                  <div className="vp-kpi">
                    <div className="k">Estimasi Balik Modal (BEP)</div>
                    <div className="v" style={{ color: '#8a6d0b' }}>
                      {Number.isFinite(roi.payback) ? `${roi.payback.toFixed(1)} bln` : '—'}
                    </div>
                    <div className="s">Payback period investasi</div>
                  </div>
                  <div className="vp-kpi">
                    <div className="k">ROI 3 Tahun</div>
                    <div className="v" style={{ color: '#059669' }}>{Math.round(roi.roi3y)}%</div>
                    <div className="s">Return on Investment</div>
                  </div>
                </div>
              </div>

              <div className="vp-card">
                <h3 className="vp-card-title" style={{ marginBottom: 8 }}>Apartment Revenue Overview (12 Bulan)</h3>
                <RevenueChart series={revSeries} />
              </div>
            </div>
          )}

          {/* ==================== TAB 5: CCTV MATRIX ==================== */}
          {section === 'cctv' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 18 }}>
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
            <div className="vp-card">
              <h2 className="vp-card-title" style={{ fontSize: 20, marginBottom: 8 }}>
                Panduan Presentasi &amp; Arsitektur Teknis Velora Park
              </h2>
              <p className="vp-card-sub" style={{ marginBottom: 18 }}>
                Ringkasan poin penting dari detail terkecil hingga arsitektur besar untuk menjawab pertanyaan dosen penguji maupun calon klien gedung apartemen.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
                <div className="vp-feat">
                  <div className="ic">📡</div>
                  <h3>1. Mengapa Sensor Ultrasonik (cm) Lebih Unggul?</h3>
                  <p>
                    Berbeda dari sensor magnetik yang hanya tahu <i>Ada/Tidak</i>, sensor ultrasonik (JSN-SR04T) dipasang di dinding belakang setinggi bumper dan mengukur jarak presisi (`2–400 cm`). Sistem dapat membedakan: <b>Kosong (&gt;180 cm)</b>, <b>Menonjol ke Jalur (140–180 cm)</b>, <b>Parkir Ideal (40–140 cm)</b>, dan <b>Bahaya Benturan Dinding (&lt;25 cm)</b>.
                  </p>
                </div>
                <div className="vp-feat">
                  <div className="ic">⏱️</div>
                  <h3>2. Filter Debounce 1,5 Detik (Anti-False Trigger)</h3>
                  <p>
                    Pertanyaan klasik dosen: <i>&quot;Bagaimana kalau ada orang jalan kaki lewat di depan sensor?&quot;</i> Sistem menerapkan <b>Debounce 3 sampel berturut-turut (1,5 detik)</b> sebelum mengubah status slot, serta mendeteksi <i>Echo Timeout</i> (`FAULT`) jika kabel sensor terputus.
                  </p>
                </div>
                <div className="vp-feat">
                  <div className="ic">🔒</div>
                  <h3>3. Smart Bollard &amp; Safety Interlock</h3>
                  <p>
                    Slot penghuni dilengkapi palang lantai otomatis (<i>Smart Bollard</i>). Dilengkapi pengaman ganda: bollard menolak perintah naik (`LOCK`) apabila sensor ultrasonik mendeteksi ada kendaraan di atas slot tersebut.
                  </p>
                </div>
                <div className="vp-feat">
                  <div className="ic">🛡️</div>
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
    </div>
  );
}
