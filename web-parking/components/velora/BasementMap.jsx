'use client';
import React, { useState, useEffect } from 'react';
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
import { getVehicleSpec } from '../../lib/velora/specs';
import { applyTimeLapseHour, tapIn } from '../../lib/velora/engine';
import { setState, run } from '../../lib/velora/store';
import { notify } from './ui';

// ============================================================================
// BASEMENT MAP — Denah Interaktif 60fps Smooth Animation & Live Spec Overlay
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

/** Cubic ease-in-out agar pergerakan mobil sangat halus saat mulai jalan & mengerem */
function easeInOutCubic(x) {
  const t = Math.min(1, Math.max(0, x));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Interpolasi posisi (x, y, sudut) sepanjang polyline dengan sudut belok kurva halus & sudut roda depan */
function pointAtProgress(points, rawProgress) {
  if (!points || points.length === 0) return { x: 0, y: 0, angle: 0, steerAngle: 0 };
  const t = easeInOutCubic(rawProgress);
  if (points.length === 1 || t <= 0) {
    const dx = (points[1]?.[0] ?? points[0][0]) - points[0][0];
    const dy = (points[1]?.[1] ?? points[0][1]) - points[0][1];
    return { x: points[0][0], y: points[0][1], angle: (Math.atan2(dy, dx) * 180) / Math.PI, steerAngle: 0, segIndex: 0, segCount: 1 };
  }
  const segs = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const len = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    const angle = (Math.atan2(points[i][1] - points[i - 1][1], points[i][0] - points[i - 1][0]) * 180) / Math.PI;
    segs.push({ a: points[i - 1], b: points[i], len, angle });
    total += len;
  }
  let target = Math.min(1, Math.max(0, t)) * total;
  for (let idx = 0; idx < segs.length; idx++) {
    const seg = segs[idx];
    if (target <= seg.len || idx === segs.length - 1) {
      const r = seg.len > 0 ? target / seg.len : 0;
      const x = seg.a[0] + (seg.b[0] - seg.a[0]) * r;
      const y = seg.a[1] + (seg.b[1] - seg.a[1]) * r;
      let angle = seg.angle;
      let steerAngle = 0;
      // Haluskan transisi sudut bodi & belokkan roda depan saat mendekati tikungan
      if (idx < segs.length - 1 && seg.len - target < 28) {
        const nextAngle = segs[idx + 1].angle;
        let diff = ((nextAngle - seg.angle + 540) % 360) - 180;
        const blend = (1 - (seg.len - target) / 28) * 0.5;
        angle = seg.angle + diff * blend;
        steerAngle = Math.max(-24, Math.min(24, diff * 0.35));
      } else if (idx > 0 && target < 28) {
        const prevAngle = segs[idx - 1].angle;
        let diff = ((seg.angle - prevAngle + 540) % 360) - 180;
        const blend = (1 - target / 28) * 0.5;
        angle = seg.angle - diff * blend;
        steerAngle = Math.max(-24, Math.min(24, diff * 0.3));
      }
      return { x, y, angle, steerAngle, segIndex: idx, segCount: segs.length };
    }
    target -= seg.len;
  }
  const last = points[points.length - 1];
  return { x: last[0], y: last[1], angle: 0, steerAngle: 0, segIndex: segs.length - 1, segCount: segs.length };
}

/** Ilustrasi Top-Down Mobil (4 Variasi Bodi: SUV, Sport Sedan, Compact EV, Luxury MPV + Roda Depan Belok, Lampu Sein & LiDAR) */
function TopDownCar({
  x,
  y,
  facing = 'down',
  color = '#e7dcc0',
  model = '',
  highlight = false,
  alert = false,
  moving = false,
  reversing = false,
  lidarMode = false,
  steerAngle = 0,
}) {
  const rot = facing === 'up' ? 180 : 0;
  const stroke = alert ? '#e5484d' : highlight ? '#c9a227' : '#334155';
  const m = (model || '').toLowerCase();
  const bodyType =
    m.includes('air ev') || m.includes('brio') || m.includes('jazz')
      ? 'compact'
      : m.includes('alphard') || m.includes('zenix') || m.includes('xpander')
      ? 'mpv'
      : m.includes('320i') || m.includes('civic') || m.includes('model 3') || m.includes('vios')
      ? 'sedan'
      : 'suv';

  const halfL = bodyType === 'compact' ? 32 : bodyType === 'mpv' ? 45 : 42;
  const fullL = halfL * 2;
  const halfW = bodyType === 'compact' ? 17.5 : bodyType === 'mpv' ? 21 : 20;
  const fullW = halfW * 2;

  return (
    <g
      transform={`translate(${x}, ${y}) rotate(${rot})`}
      style={!moving ? { transition: 'transform 0.38s cubic-bezier(0.22, 1, 0.36, 1)' } : undefined}
    >
      {/* Ring LiDAR / Autonomous Perimeter (aktif saat mode Tesla LiDAR atau saat bergerak) */}
      {(lidarMode || moving) && (
        <ellipse
          cx="0"
          cy="0"
          rx={halfW + 7}
          ry={halfL + 7}
          fill="none"
          stroke={alert ? '#ef4444' : moving ? '#c9a227' : '#10b981'}
          strokeWidth="1.4"
          strokeDasharray="5 4"
          opacity="0.75"
        />
      )}

      {/* Sorot lampu depan saat mobil sedang bergerak */}
      {moving && (
        <g opacity="0.6">
          <polygon points={`${-halfW + 4},${halfL - 2} ${-halfW - 10},${halfL + 44} -3,${halfL + 44}`} fill="url(#headlightBeam)" />
          <polygon points={`${halfW - 4},${halfL - 2} 3,${halfL + 44} ${halfW + 10},${halfL + 44}`} fill="url(#headlightBeam)" />
        </g>
      )}

      {/* Bayangan */}
      <rect
        x={-halfW - 1}
        y={-halfL}
        width={fullW + 2}
        height={fullL}
        rx={bodyType === 'mpv' ? 9 : 12}
        fill="rgba(15,23,42,0.18)"
        transform="translate(2.5, 3.5)"
      />

      {/* 4 Roda (Roda depan dapat berbelok mengikuti sudut kemudi steerAngle!) */}
      <rect x={-halfW - 2.5} y={-halfL + 9} width="4" height="13" rx="2" fill="#0f172a" />
      <rect x={halfW - 1.5} y={-halfL + 9} width="4" height="13" rx="2" fill="#0f172a" />
      <rect
        x={-halfW - 2.5}
        y={halfL - 22}
        width="4"
        height="13"
        rx="2"
        fill="#0f172a"
        transform={steerAngle ? `rotate(${steerAngle}, ${-halfW - 0.5}, ${halfL - 15.5})` : undefined}
      />
      <rect
        x={halfW - 1.5}
        y={halfL - 22}
        width="4"
        height="13"
        rx="2"
        fill="#0f172a"
        transform={steerAngle ? `rotate(${steerAngle}, ${halfW + 0.5}, ${halfL - 15.5})` : undefined}
      />

      {/* Bodi Utama */}
      <rect
        x={-halfW}
        y={-halfL}
        width={fullW}
        height={fullL}
        rx={bodyType === 'mpv' ? 8 : bodyType === 'compact' ? 10 : 12}
        fill={color}
        stroke={stroke}
        strokeWidth={highlight || alert ? 2.2 : 1.4}
      />

      {/* Garis kap mesin */}
      <path
        d={`M${-halfW + 5} ${halfL - 20} L${-halfW + 7} ${halfL - 4} L${halfW - 7} ${halfL - 4} L${halfW - 5} ${halfL - 20}`}
        fill="none"
        stroke="rgba(15,23,42,0.22)"
        strokeWidth="1"
      />

      {/* Kaca depan */}
      <path
        d={`M${-halfW + 4} 8 L${halfW - 4} 8 L${halfW - 7} 22 L${-halfW + 7} 22 Z`}
        fill="#1e293b"
        opacity="0.9"
      />

      {/* Atap Kabin (Panoramic Glass untuk Sedan/EV vs Roof Rail untuk SUV/MPV) */}
      <rect
        x={-halfW + 5}
        y={-halfL + 22}
        width={fullW - 10}
        height={halfL - 15}
        rx="5"
        fill={bodyType === 'sedan' ? '#1e293b' : 'rgba(255,255,255,0.48)'}
        stroke="rgba(15,23,42,0.2)"
        strokeWidth="1"
      />
      {(bodyType === 'suv' || bodyType === 'mpv') && (
        <>
          <line x1={-halfW + 7} y1={-halfL + 24} x2={-halfW + 7} y2="4" stroke="rgba(15,23,42,0.35)" strokeWidth="1.5" />
          <line x1={halfW - 7} y1={-halfL + 24} x2={halfW - 7} y2="4" stroke="rgba(15,23,42,0.35)" strokeWidth="1.5" />
        </>
      )}

      {/* Kaca belakang */}
      <path
        d={`M${-halfW + 6} ${-halfL + 12} L${halfW - 6} ${-halfL + 12} L${halfW - 5} ${-halfL + 21} L${-halfW + 5} ${-halfL + 21} Z`}
        fill="#1e293b"
        opacity="0.84"
      />

      {/* Lampu depan */}
      <rect x={-halfW + 4} y={halfL - 3} width="7" height="2.5" rx="1" fill="#fef08a" />
      <rect x={halfW - 11} y={halfL - 3} width="7" height="2.5" rx="1" fill="#fef08a" />

      {/* Lampu rem belakang & lampu mundur putih saat reversing */}
      <rect x={-halfW + 4} y={-halfL + 0.5} width="8" height="2.8" rx="1" fill="#ef4444" />
      <rect x={halfW - 12} y={-halfL + 0.5} width="8" height="2.8" rx="1" fill="#ef4444" />
      {reversing && (
        <>
          <circle cx={-halfW + 3} cy={-halfL + 2} r="3.2" fill="#f59e0b" className="blink" />
          <circle cx={halfW - 3} cy={-halfL + 2} r="3.2" fill="#f59e0b" className="blink" />
          <rect x="-6" y={-halfL - 2} width="12" height="2.5" rx="1" fill="#ffffff" />
        </>
      )}

      {/* Spion kiri & kanan */}
      <rect x={-halfW - 3.5} y="10" width="3.5" height="6" rx="1.8" fill={color} stroke={stroke} strokeWidth="1" />
      <rect x={halfW} y="10" width="3.5" height="6" rx="1.8" fill={color} stroke={stroke} strokeWidth="1" />
    </g>
  );
}

/** Ilustrasi Top-Down Motor (SVG Vektor) */
function TopDownMoto({ x, y, facing = 'down', color = '#334155', highlight = false, moving = false }) {
  const rot = facing === 'up' ? 180 : 0;
  return (
    <g
      transform={`translate(${x}, ${y}) rotate(${rot})`}
      style={!moving ? { transition: 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)' } : undefined}
    >
      <rect x="-6" y="-20" width="12" height="40" rx="5" fill="rgba(15,23,42,0.15)" transform="translate(1.5, 2)" />
      <rect x="-2.5" y="-21" width="5" height="9" rx="2" fill="#0f172a" />
      <rect x="-2.5" y="12" width="5" height="9" rx="2" fill="#0f172a" />
      <rect x="-5.5" y="-14" width="11" height="28" rx="5" fill={color} stroke={highlight ? '#c9a227' : '#0f172a'} strokeWidth="1.2" />
      <rect x="-4" y="-9" width="8" height="14" rx="3" fill="#0f172a" />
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
  const [rafNow, setRafNow] = useState(null);
  const [visualStyle, setVisualStyle] = useState('showroom'); // 'showroom' | 'lidar' | 'iso3d'
  const [timelapsePlaying, setTimelapsePlaying] = useState(false);
  const iso3d = visualStyle === 'iso3d';
  const lidarMode = visualStyle === 'lidar';

  const movingSessions = state.sessions.filter((s) => s.phase === 'arriving' || s.phase === 'departing');
  const hasMoving = movingSessions.length > 0;

  // Auto-play Time-Lapse 24 jam (ringan: 1 step tiap 900ms, berhenti saat di-pause)
  useEffect(() => {
    if (!timelapsePlaying) return;
    const timer = setInterval(() => {
      setState((prev) => {
        const nextHour = ((prev.sim?.timelapseHour ?? new Date().getHours()) + 1) % 24;
        return applyTimeLapseHour(prev, nextHour, Date.now());
      });
    }, 900);
    return () => clearInterval(timer);
  }, [timelapsePlaying]);

  // 60fps requestAnimationFrame loop saat ada mobil bergerak masuk/keluar!
  useEffect(() => {
    if (!hasMoving) {
      setRafNow(null);
      return;
    }
    let frameId;
    const loop = () => {
      setRafNow(Date.now());
      frameId = requestAnimationFrame(loop);
    };
    frameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frameId);
  }, [hasMoving]);

  const currentNow = rafNow || now || state.lastTickAt || Date.now();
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
              Klik slot untuk melihat spesifikasi kendaraan, radar sensor ultrasonik (cm), atau simulasi keluar-masuk mobil.
            </p>
          </div>
          <div className="vp-row wrap" style={{ gap: 8 }}>
            <button
              type="button"
              className="vp-btn sm gold"
              onClick={() => {
                onZoneChange('all');
                const models = ['Hyundai Ioniq 5', 'BMW 320i', 'Toyota Alphard', 'Wuling Air EV'];
                const pickModel = models[Math.floor(Math.random() * models.length)];
                const res = run(
                  tapIn,
                  `B ${1100 + Math.floor(Math.random() * 8800)} VLR`,
                  currentNow,
                  { vehicleType: 'car', model: pickModel }
                );
                notify(res);
                if (res?.slotId && onSelectSlot) onSelectSlot(res.slotId);
              }}
              title="Jalankan animasi 60fps mobil masuk dari Gate A hingga manuver parkir mundur ke slot"
            >
              🎬 Uji Animasi Parkir Mulus
            </button>

            <div className="vp-seg" role="group" aria-label="Pilih gaya visual animasi">
              <button
                type="button"
                className={visualStyle === 'showroom' ? 'active' : ''}
                onClick={() => setVisualStyle('showroom')}
              >
                ✨ Showroom 2D
              </button>
              <button
                type="button"
                className={visualStyle === 'lidar' ? 'active' : ''}
                onClick={() => setVisualStyle('lidar')}
              >
                📡 Tesla LiDAR
              </button>
              <button
                type="button"
                className={visualStyle === 'iso3d' ? 'active' : ''}
                onClick={() => setVisualStyle('iso3d')}
              >
                🧊 2.5D Tilt
              </button>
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
        </div>
      )}

      <div className={`vp-map-wrap ${iso3d ? 'iso-3d' : ''}`}>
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
            <linearGradient id="headlightBeam" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fef08a" stopOpacity="0.75" />
              <stop offset="1" stopColor="#fef08a" stopOpacity="0" />
            </linearGradient>
            <pattern id="wallHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="8" stroke="#94a3b8" strokeWidth="2" />
            </pattern>
          </defs>

          {/* Lantai dasar basement */}
          <rect x="12" y="12" width="1176" height="776" rx="22" fill="#eef1f5" stroke="#cbd5e1" strokeWidth="2" />

          {/* Dinding struktural kiri + tekstur arsir */}
          <rect x="136" y="70" width="14" height="325" fill="url(#wallHatch)" stroke="#64748b" strokeWidth="1.5" />
          <rect x="136" y="430" width="14" height="325" fill="url(#wallHatch)" stroke="#64748b" strokeWidth="1.5" />

          {/* Jalur sirkulasi kendaraan */}
          <rect x="30" y="192" width="860" height="86" rx="10" fill="#e4e8ee" />
          <rect x="30" y="552" width="860" height="86" rx="10" fill="#e4e8ee" />
          <rect x="802" y="192" width="88" height="446" rx="10" fill="#e4e8ee" />
          <rect x="890" y="132" width="275" height="54" rx="8" fill="#e4e8ee" />
          <rect x="890" y="352" width="275" height="54" rx="8" fill="#e4e8ee" />

          {/* Garis putus-putus tengah jalur */}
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

          {/* RAMP ENTRY (Gate A) + Loop Detector + Laser ANPR + LED Matrix */}
          <g>
            <rect x={ENTRY.x} y={ENTRY.y} width={ENTRY.w} height={ENTRY.h} rx="12" fill="#fff" stroke="#cbd5e1" strokeWidth="1.5" />
            {/* Papan LED Matrix Gate A */}
            <rect x={ENTRY.x + 8} y={ENTRY.y + 8} width={ENTRY.w - 16} height="22" rx="6" fill="#090e1a" />
            <text x={ENTRY.x + 60} y={ENTRY.y + 22} textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#22c55e">
              {state.gate.a === 'open' ? `🟢 IN: ${state.gate.lastPlateA || 'VALID'}` : 'GATE A • READY'}
            </text>
            <text x={ENTRY.x + 60} y={ENTRY.y + 44} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#475569">
              ANPR &amp; Access Pass
            </text>
            {/* Inductive Loop Detector Coil */}
            <rect
              x={ENTRY.x + 28}
              y={ENTRY.y + 82}
              width="64"
              height="34"
              rx="6"
              fill={state.gate.a === 'open' ? 'rgba(16,185,129,0.18)' : 'none'}
              stroke={state.gate.a === 'open' ? '#10b981' : '#94a3b8'}
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <text x={ENTRY.x + 60} y={ENTRY.y + 102} textAnchor="middle" fontSize="8" fontWeight="700" fill="#64748b">
              LOOP SENSOR
            </text>
            {/* Sorot Laser Kamera ANPR saat Gate A Terbuka */}
            {state.gate.a === 'open' && (
              <polygon
                points="138,142 58,92 122,92"
                fill="rgba(16,185,129,0.28)"
                stroke="#10b981"
                strokeWidth="1"
                strokeDasharray="3 2"
              />
            )}
            <path d="M90 55 L90 155 M82 145 L90 156 L98 145" stroke="#10b981" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.6" />
            {/* Palang Barrier Gate A dengan Spring Bounce */}
            <circle cx="44" cy={ENTRY.gateY} r="6" fill="#0f172a" />
            <line
              className="vp-gate-arm"
              x1="44"
              y1={ENTRY.gateY}
              x2={state.gate.a === 'open' ? 54 : 136}
              y2={state.gate.a === 'open' ? ENTRY.gateY - 46 : ENTRY.gateY}
              stroke="#e5484d"
              strokeWidth="5.5"
              strokeLinecap="round"
            />
            <circle cx="136" cy={ENTRY.gateY - 12} r="5" fill={state.gate.a === 'open' ? '#10b981' : '#e5484d'} />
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

          {/* RAMP EXIT (Gate B) + Loop Detector + Laser ANPR + LED Matrix */}
          <g>
            <rect x={EXIT.x} y={EXIT.y} width={EXIT.w} height={EXIT.h} rx="12" fill="#fff" stroke="#cbd5e1" strokeWidth="1.5" />
            <circle cx="44" cy={EXIT.gateY} r="6" fill="#0f172a" />
            <line
              className="vp-gate-arm"
              x1="44"
              y1={EXIT.gateY}
              x2={state.gate.b === 'open' ? 54 : 136}
              y2={state.gate.b === 'open' ? EXIT.gateY - 44 : EXIT.gateY}
              stroke="#e5484d"
              strokeWidth="5.5"
              strokeLinecap="round"
            />
            <circle cx="136" cy={EXIT.gateY + 12} r="5" fill={state.gate.b === 'open' ? '#10b981' : '#e5484d'} />
            {/* Loop Detector Exit */}
            <rect
              x={EXIT.x + 28}
              y={EXIT.y + 28}
              width="64"
              height="32"
              rx="6"
              fill={state.gate.b === 'open' ? 'rgba(201,162,39,0.22)' : 'none'}
              stroke={state.gate.b === 'open' ? '#c9a227' : '#94a3b8'}
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            {state.gate.b === 'open' && (
              <polygon
                points="138,660 58,690 122,690"
                fill="rgba(16,185,129,0.28)"
                stroke="#10b981"
                strokeWidth="1"
                strokeDasharray="3 2"
              />
            )}
            <path d="M90 668 L90 735 M82 725 L90 736 L98 725" stroke="#c9a227" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.65" />
            {/* Papan LED Matrix Gate B */}
            <rect x={EXIT.x + 8} y={EXIT.y + 108} width={EXIT.w - 16} height="22" rx="6" fill="#090e1a" />
            <text x={EXIT.x + 60} y={EXIT.y + 122} textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#22c55e">
              {state.gate.b === 'open' ? `🟢 OUT: ${state.gate.lastPlateB || 'LUNAS'}` : 'GATE B • QRIS EXIT'}
            </text>
          </g>

          {/* Info Panel Kanan Bawah */}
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

            let fill = '#f8fafc';
            if (v.intrusion) fill = '#fde4e4';
            else if (v.status === 'TOO_CLOSE') fill = 'url(#slotAlertRed)';
            else if (isSelected && !v.occupied) fill = 'url(#slotSelectedGreen)';
            else if (isSelected && v.occupied) fill = 'url(#slotSelectedGold)';
            else if (v.booking) fill = '#fef9c3';
            else if (v.status === 'FAULT') fill = '#e2e8f0';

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

                <line
                  x1={geo.x}
                  y1={geo.back.y}
                  x2={geo.x + geo.w}
                  y2={geo.back.y}
                  stroke="#334155"
                  strokeWidth="2.8"
                />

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

                <circle cx={geo.cx} cy={sensorY} r={geo.kind === 'car' ? 3.8 : 2.4} fill={toneColor} stroke="#fff" strokeWidth="1" />
                {(isSelected || v.status === 'TOO_CLOSE' || (lidarMode && showParkedVehicle)) && (
                  <>
                    {/* Gelombang Berangkat dari Sensor Dinding */}
                    <circle
                      cx={geo.cx}
                      cy={sensorY}
                      r={geo.kind === 'car' ? 11 : 7}
                      fill="none"
                      stroke={toneColor}
                      strokeWidth="1.6"
                      className="sonar"
                    />
                    {showParkedVehicle && (
                      <>
                        {/* Garis Sinyal & Echo Bounce Pantulan dari Bumper Mobil */}
                        <line
                          x1={geo.cx}
                          y1={geo.back.y}
                          x2={geo.cx}
                          y2={geo.facing === 'down' ? vehCenterY - halfLen : vehCenterY + halfLen}
                          stroke={toneColor}
                          strokeWidth="1.8"
                          strokeDasharray="3 3"
                        />
                        <circle
                          cx={geo.cx}
                          cy={geo.facing === 'down' ? vehCenterY - halfLen : vehCenterY + halfLen}
                          r={geo.kind === 'car' ? 8 : 5}
                          fill="none"
                          stroke={toneColor}
                          strokeWidth="1.4"
                          className="sonar"
                        />
                      </>
                    )}
                  </>
                )}

                {/* Aliran Energi Listrik EV Charging (Slot B01–B04) */}
                {geo.special === 'ev' && showParkedVehicle && v.session?.evCharging && (
                  <line
                    x1={geo.x + 12}
                    y1={geo.back.y}
                    x2={geo.cx - 8}
                    y2={vehCenterY}
                    stroke="#10b981"
                    strokeWidth="2.5"
                    className="vp-ev-flow"
                  />
                )}

                {/* Palang Smart Bollard 3D Pop-Up */}
                {geo.hasBollard && !v.occupied && (
                  <g>
                    <rect
                      x={geo.cx - 15}
                      y={bollardY - (v.bollard === 'up' ? 4 : 2)}
                      width="30"
                      height={v.bollard === 'up' ? 7 : 3.5}
                      rx="3"
                      fill={v.bollard === 'up' ? '#c9a227' : '#cbd5e1'}
                      stroke={v.bollard === 'up' ? '#78350f' : '#94a3b8'}
                      strokeWidth="1"
                    />
                    {v.bollard === 'up' && (
                      <text x={geo.cx} y={bollardY - 7} textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#78350f">
                        🔒LOCK
                      </text>
                    )}
                  </g>
                )}

                {showParkedVehicle &&
                  (geo.kind === 'car' ? (
                    <TopDownCar
                      x={geo.cx}
                      y={vehCenterY}
                      facing={geo.facing}
                      color={v.session?.color || '#e7dcc0'}
                      model={v.session?.model || ''}
                      highlight={isSelected}
                      alert={v.status === 'TOO_CLOSE'}
                      lidarMode={lidarMode}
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

                {geo.kind === 'car' && (isSelected || v.status === 'TOO_CLOSE' || v.status === 'PARTIAL' || v.intrusion || (geo.special === 'ev' && v.session?.evCharging)) && (
                  <g transform={`translate(${geo.cx}, ${geo.facing === 'down' ? geo.y - 11 : geo.y + geo.h + 15})`}>
                    <rect
                      x="-29"
                      y="-11"
                      width="58"
                      height="20"
                      rx="10"
                      fill={
                        v.intrusion
                          ? '#b91c1c'
                          : v.status === 'TOO_CLOSE'
                          ? '#e5484d'
                          : geo.special === 'ev' && v.session?.evCharging
                          ? '#047857'
                          : '#0f172a'
                      }
                    />
                    <text x="0" y="3" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#fff">
                      {v.intrusion
                        ? '🚨 SALAH!'
                        : geo.special === 'ev' && v.session?.evCharging
                        ? `⚡${v.session.soc || 68}%`
                        : v.status === 'FAULT'
                        ? 'ERR'
                        : `${v.distance}cm`}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Tiang struktural basement */}
          {PILLARS.map(([px, py], i) => (
            <g key={i}>
              <rect x={px} y={py} width="14" height="14" rx="3" fill="#eab308" stroke="#0f172a" strokeWidth="1.5" />
              <line x1={px + 2} y1={py + 12} x2={px + 12} y2={py + 2} stroke="#0f172a" strokeWidth="2" />
            </g>
          ))}

          {/* Rute Jalan Kaki dari Lift Lobby */}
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

          {/* KENDARAAN BERGERAK 60FPS (MASUK / KELUAR) DENGAN FLOATING SPEC TAG */}
          {movingSessions.map((ses) => {
            const slot = SLOT_MAP[ses.slotId];
            if (!slot) return null;
            const dur = (ses.phase === 'arriving' ? ARRIVE_MS : DEPART_MS) / speed;
            const progress = Math.min(1, Math.max(0, (currentNow - ses.phaseAt) / dur));
            const pts = ses.phase === 'arriving' ? arrivalPoints(slot) : departurePoints(slot);
            const pos = pointAtProgress(pts, progress);
            // Saat segmen terakhir masuk ke slot, mobil melakukan manuver parkir mundur (moncong menghadap jalur)
            const isReversingIntoSlot = ses.phase === 'arriving' && pos.segIndex === pos.segCount - 1;
            const carAngle = isReversingIntoSlot ? pos.angle + 90 : pos.angle - 90;
            const spec = getVehicleSpec(ses.model, ses.vehicleType);

            return (
              <g key={ses.id}>
                <path
                  d={pathOf(pts)}
                  fill="none"
                  stroke={ses.phase === 'arriving' ? '#c9a227' : '#3b82f6'}
                  strokeWidth="3.5"
                  className="route-drive"
                  opacity="0.8"
                />
                <g transform={`translate(${pos.x}, ${pos.y}) rotate(${carAngle})`}>
                  {ses.vehicleType === 'moto' ? (
                    <TopDownMoto x={0} y={0} facing="down" color={ses.color || '#0f172a'} highlight moving />
                  ) : (
                    <TopDownCar
                      x={0}
                      y={0}
                      facing="down"
                      color={ses.color || '#c9a227'}
                      model={ses.model || ''}
                      highlight
                      moving
                      reversing={isReversingIntoSlot}
                      lidarMode={lidarMode}
                      steerAngle={pos.steerAngle || 0}
                    />
                  )}
                </g>

                {/* Floating Live Spec Bubble mengikuti mobil yang sedang berjalan */}
                <g transform={`translate(${Math.min(1040, Math.max(150, pos.x))}, ${Math.max(38, pos.y - 54)})`}>
                  <rect
                    x="-115"
                    y="-22"
                    width="230"
                    height="38"
                    rx="10"
                    fill="#0f172a"
                    stroke={ses.phase === 'arriving' ? '#c9a227' : '#3b82f6'}
                    strokeWidth="1.5"
                  />
                  <text x="0" y="-6" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#fff">
                    {ses.phase === 'arriving'
                      ? isReversingIntoSlot
                        ? `⏪ Parkir Mundur ke ${ses.slotId}`
                        : `🟢 Masuk → Slot ${ses.slotId}`
                      : `🔵 Keluar dari ${ses.slotId} → Gate B`}{' '}
                    • {ses.plate}
                  </text>
                  <text x="0" y="9" textAnchor="middle" fontSize="9.5" fill="#cbd5e1">
                    {spec.model} ({spec.powertrain} • {spec.lengthCm}×{spec.widthCm} cm)
                  </text>
                </g>
              </g>
            );
          })}
        </svg>

        {/* Tooltip detail saat kursor di atas slot */}
        {hoverSlot && !compact && (
          <div style={{ position: 'absolute', left: 14, bottom: 12, background: 'rgba(15,23,42,0.9)', color: '#fff', padding: '8px 14px', borderRadius: 12, fontSize: 12 }}>
            <b>Slot {hoverSlot.id}</b> • Sensor: <b>{hoverSlot.distance} cm</b> ({SLOT_STATUS_META[hoverSlot.status]?.label})
            {hoverSlot.session
              ? ` • ${hoverSlot.session.plate} — ${hoverSlot.session.model} (${getVehicleSpec(hoverSlot.session.model, hoverSlot.kind).category})`
              : ''}
            {hoverSlot.assigned ? ` • Dedicated: ${hoverSlot.assigned.name}` : ''}
          </div>
        )}
      </div>

      {!compact && (
        <>
          {/* Simulasi Time-Lapse 24 Jam Apartemen (Slider Waktu 00:00 – 23:59) */}
          <div className="vp-timelapse">
            <div className="vp-between" style={{ marginBottom: 8, flexWrap: 'wrap' }}>
              <div className="vp-row" style={{ gap: 8 }}>
                <span className="vp-bold vp-small">
                  ⏳ Simulasi Time-Lapse 24 Jam Apartemen:
                </span>
                <span className="vp-chip occupied">
                  Pukul {String(state.sim?.timelapseHour ?? new Date(currentNow).getHours()).padStart(2, '0')}:00 WIB
                </span>
                <span className="vp-tiny vp-muted">
                  {(() => {
                    const h = state.sim?.timelapseHour ?? new Date(currentNow).getHours();
                    if (h >= 0 && h <= 5) return '🌙 Dini Hari — Penghuni Istirahat (~94% Penuh)';
                    if (h >= 6 && h <= 9) return '🌅 Rush Pagi — Penghuni Berangkat Kerja';
                    if (h >= 10 && h <= 15) return '☀️ Siang Lengang — Waktu Terbaik Tamu & Kurir (~42% Terisi)';
                    if (h >= 16 && h <= 18) return '🌇 Sore Hari — Penghuni Mulai Pulang';
                    return '🔥 Jam Puncak Malam — Penghuni di Rumah (~95% Penuh)';
                  })()}
                </span>
              </div>
              <div className="vp-row" style={{ gap: 6 }}>
                <button
                  type="button"
                  className={`vp-btn sm ${timelapsePlaying ? 'danger' : 'gold'}`}
                  onClick={() => setTimelapsePlaying((p) => !p)}
                >
                  {timelapsePlaying ? '⏸ Pause Time-Lapse' : '▶️ Play 24h Time-Lapse'}
                </button>
                {[
                  [2, '02:00 Malam'],
                  [8, '08:00 Pagi'],
                  [13, '13:00 Siang'],
                  [19, '19:00 Puncak'],
                ].map(([hr, lbl]) => (
                  <button
                    key={hr}
                    type="button"
                    className="vp-btn sm"
                    style={{ padding: '4px 9px', fontSize: 11 }}
                    onClick={() => {
                      setTimelapsePlaying(false);
                      setState((prev) => applyTimeLapseHour(prev, hr, currentNow));
                    }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
            <input
              type="range"
              min="0"
              max="23"
              value={state.sim?.timelapseHour ?? new Date(currentNow).getHours()}
              onChange={(e) => {
                setTimelapsePlaying(false);
                setState((prev) => applyTimeLapseHour(prev, Number(e.target.value), currentNow));
              }}
              className="vp-range"
              style={{
                '--pct': `${((state.sim?.timelapseHour ?? new Date(currentNow).getHours()) / 23) * 100}%`,
                '--fill': '#c9a227',
              }}
            />
            <div className="vp-gauge-labels">
              <span>00:00 (Malam Penuh)</span>
              <span>06:00 (Berangkat)</span>
              <span>12:00 (Siang Lengang)</span>
              <span>18:00 (Pulang Kerja)</span>
              <span>23:00 (Malam)</span>
            </div>
          </div>

          <div className="vp-map-legend">
            <span><i style={{ background: '#10b981' }} /> Kosong (&gt;180 cm)</span>
            <span><i style={{ background: '#c9a227' }} /> Terisi Ideal (40–140 cm)</span>
            <span><i style={{ background: '#f59e0b' }} /> Mepet / Belum Masuk Penuh</span>
            <span><i style={{ background: '#e5484d' }} /> Terlalu Dekat (&lt;25 cm) / 🚨 Salah Slot</span>
            <span><i style={{ background: '#fef9c3', borderColor: '#c9a227' }} /> Reservasi Aktif / Bollard Naik</span>
            <span>⚡ EV Charger (B01–B04)</span>
            <span>★ VIP Tamu (A19–A20)</span>
          </div>
        </>
      )}
    </div>
  );
}
