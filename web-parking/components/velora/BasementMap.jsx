'use client';
import React, { useState } from 'react';
import {
  SLOTS,
  SLOT_MAP,
  PILLARS,
  LIFT,
  ENTRY,
  EXIT,
  AISLE,
  CM_PER_PX,
  arrivalPoints,
  departurePoints,
  walkPoints,
  pathOf,
  metersOf,
} from '../../lib/velora/layout';
import { ARRIVE_MS, DEPART_MS, SLOT_STATUS_META } from '../../lib/velora/constants';
import { slotView } from '../../lib/velora/selectors';

// ============================================================================
// BASEMENT MAP — Denah Interaktif Top-Down Basement B1 Velora Residence
// Menampilkan posisi mobil/motor aktual sesuai jarak sensor ultrasonik (cm),
// gelombang sonar aktif, palang Smart Bollard, rute jalan kaki dari Lift,
// serta animasi kendaraan masuk/keluar melalui one-way loop.
// ============================================================================

const VIEWBOX_PRESETS = {
  all: '0 0 1200 800',
  A: '130 40 760 390',
  B: '130 400 760 390',
  C: '880 40 310 470',
};

const TONE_COLOR = {
  free: '#10b981',
  occupied: '#c9a227',
  warn: '#f59e0b',
  danger: '#e5484d',
  fault: '#64748b',
};

/** Interpolasi posisi (x, y, sudut) sepanjang polyline untuk animasi kendaraan */
function pointAtProgress(points, t) {
  if (!points || points.length === 0) return { x: 0, y: 0, angle: 0 };
  if (points.length === 1 || t <= 0) {
    const dx = (points[1]?.[0] ?? points[0][0]) - points[0][0];
    const dy = (points[1]?.[1] ?? points[0][1]) - points[0][1];
    return { x: points[0][0], y: points[0][1], angle: (Math.atan2(dy, dx) * 180) / Math.PI };
  }
  const segs = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const len = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    segs.push({ a: points[i - 1], b: points[i], len });
    total += len;
  }
  let target = Math.min(1, Math.max(0, t)) * total;
  for (const seg of segs) {
    if (target <= seg.len || seg === segs[segs.length - 1]) {
      const r = seg.len > 0 ? target / seg.len : 0;
      const x = seg.a[0] + (seg.b[0] - seg.a[0]) * r;
      const y = seg.a[1] + (seg.b[1] - seg.a[1]) * r;
      const angle = (Math.atan2(seg.b[1] - seg.a[1], seg.b[0] - seg.a[0]) * 180) / Math.PI;
      return { x, y, angle };
    }
    target -= seg.len;
  }
  const last = points[points.length - 1];
  return { x: last[0], y: last[1], angle: 0 };
}

/** Ilustrasi Top-Down Mobil (SVG Vektor) */
function TopDownCar({ x, y, facing = 'down', color = '#e7dcc0', highlight = false, alert = false }) {
  const rot = facing === 'up' ? 180 : 0;
  const stroke = alert ? '#e5484d' : highlight ? '#c9a227' : '#334155';
  return (
    <g transform={`translate(${x}, ${y}) rotate(${rot})`}>
      {/* Bayangan */}
      <rect x="-21" y="-42" width="42" height="84" rx="12" fill="rgba(15,23,42,0.16)" transform="translate(2, 3)" />
      {/* Roda */}
      <rect x="-23" y="-32" width="4" height="14" rx="2" fill="#0f172a" />
      <rect x="19" y="-32" width="4" height="14" rx="2" fill="#0f172a" />
      <rect x="-23" y="18" width="4" height="14" rx="2" fill="#0f172a" />
      <rect x="19" y="18" width="4" height="14" rx="2" fill="#0f172a" />
      {/* Bodi utama */}
      <rect x="-20" y="-42" width="40" height="84" rx="11" fill={color} stroke={stroke} strokeWidth={highlight || alert ? 2.2 : 1.4} />
      {/* Kap mesin & garis bodi */}
      <path d="M-15 22 L-13 38 L13 38 L15 22" fill="none" stroke="rgba(15,23,42,0.22)" strokeWidth="1" />
      {/* Kaca depan (menghadap bawah = arah jalur saat facing='down') */}
      <path d="M-16 10 L16 10 L13 24 L-13 24 Z" fill="#1e293b" opacity="0.88" />
      {/* Atap kabin */}
      <rect x="-15" y="-16" width="30" height="25" rx="5" fill="rgba(255,255,255,0.45)" stroke="rgba(15,23,42,0.18)" strokeWidth="1" />
      {/* Kaca belakang */}
      <path d="M-14 -28 L14 -28 L15 -17 L-15 -17 Z" fill="#1e293b" opacity="0.82" />
      {/* Lampu depan */}
      <rect x="-16" y="39" width="7" height="2.5" rx="1" fill="#fef08a" />
      <rect x="9" y="39" width="7" height="2.5" rx="1" fill="#fef08a" />
      {/* Lampu rem belakang */}
      <rect x="-16" y="-41.5" width="7" height="2.5" rx="1" fill="#ef4444" />
      <rect x="9" y="-41.5" width="7" height="2.5" rx="1" fill="#ef4444" />
      {/* Spion */}
      <rect x="-24" y="12" width="4" height="6" rx="2" fill={color} stroke={stroke} strokeWidth="1" />
      <rect x="20" y="12" width="4" height="6" rx="2" fill={color} stroke={stroke} strokeWidth="1" />
    </g>
  );
}

/** Ilustrasi Top-Down Motor (SVG Vektor) */
function TopDownMoto({ x, y, facing = 'down', color = '#334155', highlight = false }) {
  const rot = facing === 'up' ? 180 : 0;
  return (
    <g transform={`translate(${x}, ${y}) rotate(${rot})`}>
      <rect x="-6" y="-20" width="12" height="40" rx="5" fill="rgba(15,23,42,0.15)" transform="translate(1.5, 2)" />
      {/* Roda belakang & depan */}
      <rect x="-2.5" y="-21" width="5" height="9" rx="2" fill="#0f172a" />
      <rect x="-2.5" y="12" width="5" height="9" rx="2" fill="#0f172a" />
      {/* Bodi & jok */}
      <rect x="-5.5" y="-14" width="11" height="28" rx="5" fill={color} stroke={highlight ? '#c9a227' : '#0f172a'} strokeWidth="1.2" />
      <rect x="-4" y="-9" width="8" height="14" rx="3" fill="#0f172a" />
      {/* Stang */}
      <line x1="-9" y1="9" x2="9" y2="9" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="0" cy="13" r="2.2" fill="#fef08a" />
    </g>
  );
}

export default function BasementMap({
  state,
  now,
  selectedSlot,
  onSelectSlot,
  zoneFilter = 'all',
  onZoneChange,
  walkSlotId = null,
  compact = false,
}) {
  const [hoverSlot, setHoverSlot] = useState(null);
  const currentNow = now || state.lastTickAt || Date.now();
  const speed = Math.max(0.25, state.sim?.speed || 1);
  const viewBox = VIEWBOX_PRESETS[zoneFilter] || VIEWBOX_PRESETS.all;

  const walkSlot = walkSlotId ? SLOT_MAP[walkSlotId] : null;
  const walkPts = walkSlot ? walkPoints(walkSlot) : null;

  return (
    <div>
      {onZoneChange && (
        <div className="vp-between" style={{ marginBottom: 14, flexWrap: 'wrap' }}>
          <div>
            <h2 className="vp-card-title" style={{ fontSize: 19 }}>Velora Residence Parking — Basement B1</h2>
            <p className="vp-card-sub">
              Klik slot untuk melihat radar sensor ultrasonik (cm), kamera, atau melakukan reservasi &amp; kunci palang.
            </p>
          </div>
          <div className="vp-seg" role="tablist" aria-label="Pilih zona parkir">
            <button className={zoneFilter === 'A' ? 'active' : ''} onClick={() => onZoneChange('A')}>
              Zone A (Cars)
            </button>
            <button className={zoneFilter === 'B' ? 'active' : ''} onClick={() => onZoneChange('B')}>
              Zone B (Visitor &amp; EV)
            </button>
            <button className={zoneFilter === 'C' ? 'active' : ''} onClick={() => onZoneChange('C')}>
              Zone C (Motorcycle Pod)
            </button>
            <button className={zoneFilter === 'all' ? 'active' : ''} onClick={() => onZoneChange('all')}>
              All Basement
            </button>
          </div>
        </div>
      )}

      <div className="vp-map-wrap">
        <svg className="vp-map" viewBox={viewBox} aria-label="Denah interaktif Basement B1 Velora Park">
          <defs>
            <linearGradient id="slotSelectedGreen" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#10b981" stopOpacity="0.32" />
              <stop offset="1" stopColor="#10b981" stopOpacity="0.82" />
            </linearGradient>
            <linearGradient id="slotSelectedGold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f5d76e" stopOpacity="0.28" />
              <stop offset="1" stopColor="#c9a227" stopOpacity="0.65" />
            </linearGradient>
            <linearGradient id="slotAlertRed" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ef4444" stopOpacity="0.2" />
              <stop offset="1" stopColor="#ef4444" stopOpacity="0.58" />
            </linearGradient>
            <pattern id="wallHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="8" stroke="#94a3b8" strokeWidth="2" />
            </pattern>
          </defs>

          {/* Lantai dasar basement */}
          <rect x="12" y="12" width="1176" height="776" rx="22" fill="#eef1f5" stroke="#cbd5e1" strokeWidth="2" />

          {/* Dinding struktural kiri + tekstur arsir (persis Mockup 1) */}
          <rect x="136" y="70" width="14" height="325" fill="url(#wallHatch)" stroke="#64748b" strokeWidth="1.5" />
          <rect x="136" y="430" width="14" height="325" fill="url(#wallHatch)" stroke="#64748b" strokeWidth="1.5" />

          {/* Jalur sirkulasi kendaraan (asphalt terang) */}
          <rect x="30" y="192" width="860" height="86" rx="10" fill="#e4e8ee" />
          <rect x="30" y="552" width="860" height="86" rx="10" fill="#e4e8ee" />
          <rect x="802" y="192" width="88" height="446" rx="10" fill="#e4e8ee" />
          <rect x="890" y="132" width="275" height="54" rx="8" fill="#e4e8ee" />
          <rect x="890" y="352" width="275" height="54" rx="8" fill="#e4e8ee" />

          {/* Garis putus-putus tengah jalur & panah one-way loop */}
          <line x1="150" y1={AISLE.a1.y} x2="835" y2={AISLE.a1.y} stroke="#cbd5e1" strokeWidth="2" strokeDasharray="10 10" />
          <line x1={AISLE.v.x} y1="240" x2={AISLE.v.x} y2="590" stroke="#cbd5e1" strokeWidth="2" strokeDasharray="10 10" />
          <line x1="150" y1={AISLE.a2.y} x2="835" y2={AISLE.a2.y} stroke="#cbd5e1" strokeWidth="2" strokeDasharray="10 10" />

          {/* Panah arah lalu lintas satu arah */}
          {[280, 480, 680].map((x) => (
            <path key={`a1-${x}`} d={`M${x - 12} 235 L${x + 8} 235 M${x + 2} 229 L${x + 10} 235 L${x + 2} 241`} stroke="#64748b" strokeWidth="2" fill="none" className="flow-arrow" />
          ))}
          {[330, 450].map((y) => (
            <path key={`av-${y}`} d={`M845 ${y - 10} L845 ${y + 10} M839 ${y + 3} L845 ${y + 11} L851 ${y + 3}`} stroke="#64748b" strokeWidth="2" fill="none" className="flow-arrow" />
          ))}
          {[680, 480, 280].map((x) => (
            <path key={`a2-${x}`} d={`M${x + 12} 595 L${x - 8} 595 M${x - 2} 589 L${x - 10} 595 L${x - 2} 601`} stroke="#64748b" strokeWidth="2" fill="none" className="flow-arrow" />
          ))}

          {/* Label Zona */}
          <text x="165" y="62" fontSize="13" fontWeight="700" fill="#334155">
            ZONE A — RESIDENT DEDICATED &amp; VIP (A01–A20)
          </text>
          <text x="165" y="424" fontSize="13" fontWeight="700" fill="#334155">
            ZONE B — VISITOR, EV CHARGING &amp; ACCESSIBLE (B01–B20)
          </text>
          <text x="920" y="56" fontSize="13" fontWeight="700" fill="#334155">
            ZONE C — MOTORCYCLE SMART POD (C01–C40)
          </text>

          {/* RAMP ENTRY (Gate A) */}
          <g>
            <rect x={ENTRY.x} y={ENTRY.y} width={ENTRY.w} height={ENTRY.h} rx="12" fill="#fff" stroke="#cbd5e1" strokeWidth="1.5" />
            <text x={ENTRY.x + 60} y={ENTRY.y + 26} textAnchor="middle" fontSize="11" fontWeight="800" fill="#0f172a">
              GATE A • ENTRY
            </text>
            <text x={ENTRY.x + 60} y={ENTRY.y + 42} textAnchor="middle" fontSize="10" fill="#64748b">
              Ramp Masuk B1
            </text>
            <path d="M90 60 L90 155 M82 145 L90 156 L98 145" stroke="#10b981" strokeWidth="3" fill="none" strokeLinecap="round" />
            {/* Palang Gate A */}
            <circle cx="44" cy={ENTRY.gateY} r="6" fill="#0f172a" />
            <line
              x1="44"
              y1={ENTRY.gateY}
              x2={state.gate.a === 'open' ? 54 : 136}
              y2={state.gate.a === 'open' ? ENTRY.gateY - 42 : ENTRY.gateY}
              stroke="#e5484d"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <circle cx="136" cy={ENTRY.gateY - 12} r="4.5" fill={state.gate.a === 'open' ? '#10b981' : '#e5484d'} />
          </g>

          {/* LIFT LOBBY */}
          <g>
            <rect x={LIFT.x} y={LIFT.y} width={LIFT.w} height={LIFT.h} rx="14" fill="#fff" stroke="#c9a227" strokeWidth="2" />
            <rect x={LIFT.x + 14} y={LIFT.y + 42} width="40" height="44" rx="6" fill="#f8fafc" stroke="#94a3b8" />
            <rect x={LIFT.x + 66} y={LIFT.y + 42} width="40" height="44" rx="6" fill="#f8fafc" stroke="#94a3b8" />
            <text x={LIFT.x + 34} y={LIFT.y + 68} textAnchor="middle" fontSize="10" fontWeight="700" fill="#334155">LIFT 1</text>
            <text x={LIFT.x + 86} y={LIFT.y + 68} textAnchor="middle" fontSize="10" fontWeight="700" fill="#334155">LIFT 2</text>
            <text x={LIFT.x + 60} y={LIFT.y + 24} textAnchor="middle" fontSize="11" fontWeight="800" fill="#8a6d0b">
              LIFT LOBBY B1
            </text>
            <text x={LIFT.x + 60} y={LIFT.y + 112} textAnchor="middle" fontSize="10" fill="#64748b">
              Tower A &amp; B Access
            </text>
            <rect x={LIFT.x + 16} y={LIFT.y + 132} width="88" height="26" rx="8" fill="#f1fbf7" stroke="#9de3c8" />
            <text x={LIFT.x + 60} y={LIFT.y + 149} textAnchor="middle" fontSize="10" fontWeight="700" fill="#047857">
              Kiosk Wayfinding
            </text>
            <text x={LIFT.x + 60} y={LIFT.y + 186} textAnchor="middle" fontSize="9.5" fill="#64748b">
              Pintu Utara &amp; Selatan
            </text>
          </g>

          {/* RAMP EXIT (Gate B) */}
          <g>
            <rect x={EXIT.x} y={EXIT.y} width={EXIT.w} height={EXIT.h} rx="12" fill="#fff" stroke="#cbd5e1" strokeWidth="1.5" />
            <circle cx="44" cy={EXIT.gateY} r="6" fill="#0f172a" />
            <line
              x1="44"
              y1={EXIT.gateY}
              x2={state.gate.b === 'open' ? 54 : 136}
              y2={state.gate.b === 'open' ? EXIT.gateY - 40 : EXIT.gateY}
              stroke="#e5484d"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <circle cx="136" cy={EXIT.gateY + 12} r="4.5" fill={state.gate.b === 'open' ? '#10b981' : '#e5484d'} />
            <path d="M90 668 L90 735 M82 725 L90 736 L98 725" stroke="#c9a227" strokeWidth="3" fill="none" strokeLinecap="round" />
            <text x={EXIT.x + 60} y={EXIT.y + 114} textAnchor="middle" fontSize="11" fontWeight="800" fill="#0f172a">
              GATE B • EXIT
            </text>
            <text x={EXIT.x + 60} y={EXIT.y + 129} textAnchor="middle" fontSize="10" fill="#64748b">
              POS &amp; ANPR Keluar
            </text>
          </g>

          {/* Info Panel Kanan Bawah (di bawah Motorcycle Pod) */}
          <g transform="translate(915, 515)">
            <rect x="0" y="0" width="250" height="245" rx="16" fill="#fff" stroke="#e2e8f0" />
            <text x="18" y="28" fontSize="12" fontWeight="800" fill="#0f172a">
              TELEMETRI SENSOR ULTRASONIK
            </text>
            <text x="18" y="46" fontSize="10.5" fill="#64748b">
              Sensor dipasang di dinding belakang slot
            </text>
            {[
              ['#10b981', '> 180 cm', 'KOSONG (Echo jauh)'],
              ['#f59e0b', '140–180 cm', 'BELUM MASUK PENUH'],
              ['#c9a227', '40–140 cm', 'TERPARKIR IDEAL (Aman)'],
              ['#f59e0b', '25–40 cm', 'MEPET DINDING (Hati-hati)'],
              ['#e5484d', '< 25 cm', 'BAHAYA! Terlalu dekat dinding'],
            ].map(([c, range, desc], idx) => (
              <g key={range} transform={`translate(18, ${68 + idx * 30})`}>
                <circle cx="7" cy="-4" r="6" fill={c} />
                <text x="22" y="0" fontSize="11" fontWeight="700" fill="#0f172a">{range}</text>
                <text x="92" y="0" fontSize="10.5" fill="#475569">{desc}</text>
              </g>
            ))}
            <text x="18" y="226" fontSize="10" fill="#64748b">
              Skala presisi: 1 slot mobil = 2,5 m × 5,0 m
            </text>
          </g>

          {/* RENDER SELURUH 80 SLOT PARKIR */}
          {SLOTS.map((geo) => {
            const v = slotView(state, geo.id, currentNow);
            const isSelected = selectedSlot === geo.id;
            const meta = SLOT_STATUS_META[v.status] || SLOT_STATUS_META.EMPTY;
            const toneColor = TONE_COLOR[meta.tone] || '#10b981';

            // Warna latar slot
            let fill = '#f8fafc';
            if (v.status === 'TOO_CLOSE') fill = 'url(#slotAlertRed)';
            else if (isSelected && !v.occupied) fill = 'url(#slotSelectedGreen)';
            else if (isSelected && v.occupied) fill = 'url(#slotSelectedGold)';
            else if (v.booking) fill = '#fef9c3';
            else if (v.status === 'FAULT') fill = '#e2e8f0';

            // Hitung posisi mobil/motor aktual berdasarkan jarak sensor (cm) dari dinding belakang!
            const cmPerPx = CM_PER_PX[geo.kind];
            const clampedCm = Math.max(8, Math.min(geo.kind === 'car' ? 190 : 140, v.distance));
            const gapPx = clampedCm / cmPerPx;
            const halfLen = geo.kind === 'car' ? 42 : 20;
            const vehCenterY =
              geo.facing === 'down'
                ? geo.back.y + gapPx + halfLen
                : geo.back.y - gapPx - halfLen;

            const showParkedVehicle = v.occupied && (!v.session || v.session.phase === 'parked');
            const sensorY = geo.facing === 'down' ? geo.y + 4 : geo.y + geo.h - 4;
            const bollardY = geo.facing === 'down' ? geo.y + geo.h - 7 : geo.y + 7;

            return (
              <g
                key={geo.id}
                className="slot-g"
                onClick={() => onSelectSlot && onSelectSlot(geo.id)}
                onMouseEnter={() => setHoverSlot(v)}
                onMouseLeave={() => setHoverSlot(null)}
              >
                {/* Kotak dasar slot */}
                <rect
                  className="slot"
                  x={geo.x}
                  y={geo.y}
                  width={geo.w}
                  height={geo.h}
                  fill={fill}
                  stroke={isSelected ? '#0f172a' : '#64748b'}
                  strokeWidth={isSelected ? 2.4 : 1.1}
                />

                {/* Garis dinding belakang tebal */}
                <line
                  x1={geo.x}
                  y1={geo.back.y}
                  x2={geo.x + geo.w}
                  y2={geo.back.y}
                  stroke="#334155"
                  strokeWidth="2.8"
                />

                {/* Badge atribut khusus (EV / VIP / Disabled) */}
                {geo.special === 'ev' && (
                  <text x={geo.x + 8} y={geo.facing === 'down' ? geo.y + 18 : geo.y + geo.h - 8} fontSize="11" fontWeight="800" fill="#059669">
                    ⚡EV
                  </text>
                )}
                {geo.special === 'vip' && (
                  <text x={geo.x + 8} y={geo.facing === 'down' ? geo.y + 18 : geo.y + geo.h - 8} fontSize="10" fontWeight="800" fill="#b45309">
                    ★VIP
                  </text>
                )}
                {geo.special === 'disabled' && (
                  <text x={geo.x + 8} y={geo.facing === 'down' ? geo.y + 18 : geo.y + geo.h - 8} fontSize="11" fontWeight="800" fill="#2563eb">
                    ♿
                  </text>
                )}

                {/* Kode Slot (A01, A17, dll.) */}
                <text
                  x={geo.cx}
                  y={v.occupied ? (geo.facing === 'down' ? geo.y + geo.h - 10 : geo.y + 18) : geo.cy + 5}
                  textAnchor="middle"
                  fontSize={geo.kind === 'car' ? (isSelected ? 15 : 13) : 8.5}
                  fontWeight={isSelected ? '800' : '600'}
                  fill={isSelected && !v.occupied ? '#fff' : '#475569'}
                >
                  {geo.id}
                </text>

                {/* Titik Sensor Ultrasonik di dinding belakang + gelombang sonar */}
                <circle cx={geo.cx} cy={sensorY} r={geo.kind === 'car' ? 3.8 : 2.4} fill={toneColor} stroke="#fff" strokeWidth="1" />
                {(isSelected || v.status === 'TOO_CLOSE') && (
                  <>
                    <circle
                      cx={geo.cx}
                      cy={sensorY}
                      r={geo.kind === 'car' ? 11 : 7}
                      fill="none"
                      stroke={toneColor}
                      strokeWidth="1.6"
                      className="sonar"
                    />
                    {/* Garis ukur jarak dari dinding ke bumper */}
                    {showParkedVehicle && (
                      <line
                        x1={geo.cx}
                        y1={geo.back.y}
                        x2={geo.cx}
                        y2={geo.facing === 'down' ? vehCenterY - halfLen : vehCenterY + halfLen}
                        stroke={toneColor}
                        strokeWidth="1.8"
                        strokeDasharray="3 3"
                      />
                    )}
                  </>
                )}

                {/* Palang Smart Bollard di mulut slot */}
                {geo.hasBollard && v.bollard === 'up' && !v.occupied && (
                  <g>
                    <rect
                      x={geo.cx - 14}
                      y={bollardY - 3}
                      width="28"
                      height="6"
                      rx="3"
                      fill="#c9a227"
                      stroke="#78350f"
                      strokeWidth="1"
                    />
                  </g>
                )}

                {/* Ilustrasi Kendaraan Top-Down (Mobil / Motor) */}
                {showParkedVehicle &&
                  (geo.kind === 'car' ? (
                    <TopDownCar
                      x={geo.cx}
                      y={vehCenterY}
                      facing={geo.facing}
                      color={v.session?.color || '#e7dcc0'}
                      highlight={isSelected}
                      alert={v.status === 'TOO_CLOSE'}
                    />
                  ) : (
                    <TopDownMoto
                      x={geo.cx}
                      y={vehCenterY}
                      facing={geo.facing}
                      color={v.session?.color || '#334155'}
                      highlight={isSelected}
                    />
                  ))}

                {/* Pill Jarak Sensor (42cm) di bibir slot — persis Mockup 1 */}
                {geo.kind === 'car' && (isSelected || v.status === 'TOO_CLOSE' || v.status === 'PARTIAL') && (
                  <g transform={`translate(${geo.cx}, ${geo.facing === 'down' ? geo.y - 11 : geo.y + geo.h + 15})`}>
                    <rect
                      x="-26"
                      y="-11"
                      width="52"
                      height="20"
                      rx="10"
                      fill={v.status === 'TOO_CLOSE' ? '#e5484d' : '#0f172a'}
                    />
                    <text x="0" y="3" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">
                      {v.status === 'FAULT' ? 'ERR' : `${v.distance}cm`}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Tiang struktural basement (kuning-hitam) */}
          {PILLARS.map(([px, py], i) => (
            <g key={i}>
              <rect x={px} y={py} width="14" height="14" rx="3" fill="#eab308" stroke="#0f172a" strokeWidth="1.5" />
              <line x1={px + 2} y1={py + 12} x2={px + 12} y2={py + 2} stroke="#0f172a" strokeWidth="2" />
            </g>
          ))}

          {/* Rute Jalan Kaki dari Lift Lobby ke Kendaraan (Find My Vehicle) */}
          {walkPts && (
            <g>
              <path d={pathOf(walkPts)} fill="none" stroke="#10b981" strokeWidth="5" className="route-walk" />
              <circle cx={walkPts[0][0]} cy={walkPts[0][1]} r="7" fill="#10b981" stroke="#fff" strokeWidth="2" />
              <circle
                cx={walkPts[walkPts.length - 1][0]}
                cy={walkPts[walkPts.length - 1][1]}
                r="8"
                fill="#c9a227"
                stroke="#fff"
                strokeWidth="2"
              />
              <g transform={`translate(${walkPts[Math.floor(walkPts.length / 2)][0]}, ${walkPts[Math.floor(walkPts.length / 2)][1] - 16})`}>
                <rect x="-58" y="-12" width="116" height="22" rx="11" fill="#065f46" />
                <text x="0" y="3" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">
                  🚶 Rute Lift • {metersOf(walkPts)} m
                </text>
              </g>
            </g>
          )}

          {/* Kendaraan yang sedang bergerak masuk (arriving) atau keluar (departing) */}
          {state.sessions
            .filter((s) => s.phase === 'arriving' || s.phase === 'departing')
            .map((ses) => {
              const slot = SLOT_MAP[ses.slotId];
              if (!slot) return null;
              const dur = (ses.phase === 'arriving' ? ARRIVE_MS : DEPART_MS) / speed;
              const progress = Math.min(1, Math.max(0, (currentNow - ses.phaseAt) / dur));
              const pts = ses.phase === 'arriving' ? arrivalPoints(slot) : departurePoints(slot);
              const pos = pointAtProgress(pts, progress);
              return (
                <g key={ses.id}>
                  <path
                    d={pathOf(pts)}
                    fill="none"
                    stroke={ses.phase === 'arriving' ? '#c9a227' : '#3b82f6'}
                    strokeWidth="3"
                    className="route-drive"
                    opacity="0.75"
                  />
                  <g transform={`translate(${pos.x}, ${pos.y}) rotate(${pos.angle - 90})`}>
                    {ses.vehicleType === 'moto' ? (
                      <TopDownMoto x={0} y={0} facing="down" color={ses.color || '#0f172a'} highlight />
                    ) : (
                      <TopDownCar x={0} y={0} facing="down" color={ses.color || '#c9a227'} highlight />
                    )}
                  </g>
                </g>
              );
            })}
        </svg>

        {/* Banner mengambang jika slot dipilih & butuh info cepat */}
        {hoverSlot && !compact && (
          <div style={{ position: 'absolute', left: 14, bottom: 12, background: 'rgba(15,23,42,0.88)', color: '#fff', padding: '7px 12px', borderRadius: 10, fontSize: 12 }}>
            <b>Slot {hoverSlot.id}</b> • Sensor: <b>{hoverSlot.distance} cm</b> ({SLOT_STATUS_META[hoverSlot.status]?.label})
            {hoverSlot.session ? ` • ${hoverSlot.session.plate} (${hoverSlot.session.model})` : ''}
            {hoverSlot.assigned ? ` • Dedicated: ${hoverSlot.assigned.name}` : ''}
          </div>
        )}
      </div>

      {!compact && (
        <div className="vp-map-legend">
          <span><i style={{ background: '#10b981' }} /> Kosong (&gt;180 cm)</span>
          <span><i style={{ background: '#c9a227' }} /> Terisi Ideal (40–140 cm)</span>
          <span><i style={{ background: '#f59e0b' }} /> Mepet / Belum Masuk Penuh</span>
          <span><i style={{ background: '#e5484d' }} /> Terlalu Dekat Dinding (&lt;25 cm)</span>
          <span><i style={{ background: '#fef9c3', borderColor: '#c9a227' }} /> Reservasi Aktif / Bollard Naik</span>
          <span>⚡ EV Charger (B01–B04)</span>
          <span>★ VIP Tamu (A19–A20)</span>
        </div>
      )}
    </div>
  );
}
