'use client';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  Box,
  Camera,
  CarFront,
  Clock,
  Crosshair,
  Eye,
  Lock,
  Moon,
  Pause,
  Play,
  Radar,
  ShieldAlert,
  Sparkles,
  Sun,
  Sunset,
  Unlock,
  Wrench,
  Zap,
  Star,
} from 'lucide-react';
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
import { clockSec, slotView } from '../../lib/velora/selectors';
import { getVehicleSpec } from '../../lib/velora/specs';
import { applyTimeLapseHour, setBollard, tapIn } from '../../lib/velora/engine';
import { setState, run } from '../../lib/velora/store';
import { AnprViewfinder } from '../ui/anpr-viewfinder';
import { Plate, notify } from './ui';

// ============================================================================
// BASEMENT MAP — Denah Interaktif 60fps Smooth Animation & Live Telemetry
// ============================================================================

const VIEWBOX_PRESETS = {
  all: '0 0 1200 800',
  A: '148 40 748 390',
  B: '148 400 748 390',
  C: '880 40 310 470',
};

// Colorblind-safe semantic palette (distinct hues + distinct shapes)
const TONE_COLOR = {
  free: '#059669',
  occupied: '#3D4247',
  warn: '#D97706',
  danger: '#DC2626',
  fault: '#475569',
};

function parseViewBox(vb) {
  const parts = String(vb || VIEWBOX_PRESETS.all)
    .trim()
    .split(/\s+/)
    .map(Number);
  if (parts.length === 4 && parts.every(Number.isFinite)) {
    return { x: parts[0], y: parts[1], w: parts[2], h: parts[3] };
  }
  return { x: 0, y: 0, w: 1200, h: 800 };
}

/** Cubic ease-in-out agar pergerakan mobil halus saat mulai jalan & mengerem */
function easeInOutCubic(x) {
  const t = Math.min(1, Math.max(0, x));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Interpolasi posisi (x, y, sudut) sepanjang polyline dengan sudut belok kurva halus & sudut roda depan */
function pointAtProgress(points, rawProgress) {
  if (!points || points.length === 0) return { x: 0, y: 0, angle: 0, steerAngle: 0, segIndex: 0, segCount: 1 };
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
      if (idx < segs.length - 1 && seg.len - target < 28) {
        const nextAngle = segs[idx + 1].angle;
        const diff = ((nextAngle - seg.angle + 540) % 360) - 180;
        const blend = (1 - (seg.len - target) / 28) * 0.5;
        angle = seg.angle + diff * blend;
        steerAngle = Math.max(-24, Math.min(24, diff * 0.35));
      } else if (idx > 0 && target < 28) {
        const prevAngle = segs[idx - 1].angle;
        const diff = ((seg.angle - prevAngle + 540) % 360) - 180;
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

/** Bentuk marker sensor non-warna-saja: circle (free), square (occupied), triangle (warn), diamond (danger), cross (fault) */
function SensorShapeMarker({ cx, cy, tone, color, size = 3.8 }) {
  if (tone === 'occupied') {
    const s = size * 1.9;
    return <rect x={cx - s / 2} y={cy - s / 2} width={s} height={s} rx="1" fill={color} stroke="#fff" strokeWidth="1" />;
  }
  if (tone === 'warn') {
    const r = size * 1.25;
    return (
      <polygon
        points={`${cx},${cy - r} ${cx + r},${cy + r * 0.85} ${cx - r},${cy + r * 0.85}`}
        fill={color}
        stroke="#fff"
        strokeWidth="1"
      />
    );
  }
  if (tone === 'danger') {
    const r = size * 1.3;
    return (
      <polygon
        points={`${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`}
        fill={color}
        stroke="#fff"
        strokeWidth="1"
      />
    );
  }
  if (tone === 'fault') {
    const r = size * 1.1;
    return (
      <g>
        <circle cx={cx} cy={cy} r={r * 1.15} fill="#fff" stroke={color} strokeWidth="1" />
        <path
          d={`M${cx - r * 0.65} ${cy - r * 0.65} L${cx + r * 0.65} ${cy + r * 0.65} M${cx + r * 0.65} ${cy - r * 0.65} L${cx - r * 0.65} ${cy + r * 0.65}`}
          stroke={color}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </g>
    );
  }
  return <circle cx={cx} cy={cy} r={size} fill={color} stroke="#fff" strokeWidth="1" />;
}

/** Ilustrasi Top-Down Mobil (4 Variasi Bodi: SUV, Sport Sedan, Compact EV, Luxury MPV) */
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
  reducedMotion = false,
}) {
  const rot = facing === 'up' ? 180 : 0;
  const stroke = alert ? '#DC2626' : highlight ? '#0f172a' : '#334155';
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
      style={!moving && !reducedMotion ? { transition: 'transform 0.38s cubic-bezier(0.22, 1, 0.36, 1)' } : undefined}
    >
      {(lidarMode || moving) && (
        <ellipse
          cx="0"
          cy="0"
          rx={halfW + 7}
          ry={halfL + 7}
          fill="none"
          stroke={alert ? '#DC2626' : moving ? '#D97706' : '#059669'}
          strokeWidth="1.4"
          strokeDasharray="5 4"
          opacity="0.78"
        />
      )}

      {moving && (
        <g opacity="0.6">
          <polygon points={`${-halfW + 4},${halfL - 2} ${-halfW - 10},${halfL + 44} -3,${halfL + 44}`} fill="url(#headlightBeam)" />
          <polygon points={`${halfW - 4},${halfL - 2} 3,${halfL + 44} ${halfW + 10},${halfL + 44}`} fill="url(#headlightBeam)" />
        </g>
      )}

      <rect
        x={-halfW - 1}
        y={-halfL}
        width={fullW + 2}
        height={fullL}
        rx={bodyType === 'mpv' ? 9 : 12}
        fill="rgba(15,23,42,0.18)"
        transform="translate(2.5, 3.5)"
      />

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

      <path
        d={`M${-halfW + 5} ${halfL - 20} L${-halfW + 7} ${halfL - 4} L${halfW - 7} ${halfL - 4} L${halfW - 5} ${halfL - 20}`}
        fill="none"
        stroke="rgba(15,23,42,0.22)"
        strokeWidth="1"
      />

      <path d={`M${-halfW + 4} 8 L${halfW - 4} 8 L${halfW - 7} 22 L${-halfW + 7} 22 Z`} fill="#1e293b" opacity="0.9" />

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

      <path
        d={`M${-halfW + 6} ${-halfL + 12} L${halfW - 6} ${-halfL + 12} L${halfW - 5} ${-halfL + 21} L${-halfW + 5} ${-halfL + 21} Z`}
        fill="#1e293b"
        opacity="0.84"
      />

      <rect x={-halfW + 4} y={halfL - 3} width="7" height="2.5" rx="1" fill="#fef08a" />
      <rect x={halfW - 11} y={halfL - 3} width="7" height="2.5" rx="1" fill="#fef08a" />

      <rect x={-halfW + 4} y={-halfL + 0.5} width="8" height="2.8" rx="1" fill="#DC2626" />
      <rect x={halfW - 12} y={-halfL + 0.5} width="8" height="2.8" rx="1" fill="#DC2626" />
      {reversing && (
        <>
          <circle cx={-halfW + 3} cy={-halfL + 2} r="3.2" fill="#D97706" className={reducedMotion ? undefined : 'blink'} />
          <circle cx={halfW - 3} cy={-halfL + 2} r="3.2" fill="#D97706" className={reducedMotion ? undefined : 'blink'} />
          <rect x="-6" y={-halfL - 2} width="12" height="2.5" rx="1" fill="#ffffff" />
        </>
      )}

      <rect x={-halfW - 3.5} y="10" width="3.5" height="6" rx="1.8" fill={color} stroke={stroke} strokeWidth="1" />
      <rect x={halfW} y="10" width="3.5" height="6" rx="1.8" fill={color} stroke={stroke} strokeWidth="1" />
    </g>
  );
}

/** Ilustrasi Top-Down Motor (SVG Vektor) */
function TopDownMoto({ x, y, facing = 'down', color = '#334155', highlight = false, moving = false, reducedMotion = false }) {
  const rot = facing === 'up' ? 180 : 0;
  return (
    <g
      transform={`translate(${x}, ${y}) rotate(${rot})`}
      style={!moving && !reducedMotion ? { transition: 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)' } : undefined}
    >
      <rect x="-6" y="-20" width="12" height="40" rx="5" fill="rgba(15,23,42,0.15)" transform="translate(1.5, 2)" />
      <rect x="-2.5" y="-21" width="5" height="9" rx="2" fill="#0f172a" />
      <rect x="-2.5" y="12" width="5" height="9" rx="2" fill="#0f172a" />
      <rect x="-5.5" y="-14" width="11" height="28" rx="5" fill={color} stroke={highlight ? '#0f172a' : '#334155'} strokeWidth="1.2" />
      <rect x="-4" y="-9" width="8" height="14" rx="3" fill="#0f172a" />
      <line x1="-9" y1="9" x2="9" y2="9" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="0" cy="13" r="2.2" fill="#fef08a" />
    </g>
  );
}

function parkToSlotAction(selectedView, state) {
  if (!selectedView) return;
  const ts = Date.now();
  const carModels = ['Hyundai Ioniq 5', 'Toyota Corolla Cross', 'BMW 320i', 'Toyota Alphard'];
  const pickModel =
    selectedView.kind === 'moto'
      ? 'Honda Vario 160'
      : selectedView.special === 'ev'
      ? ['Hyundai Ioniq 5', 'BYD Atto 3', 'Tesla Model 3'][Math.floor(Math.random() * 3)]
      : carModels[Math.floor(Math.random() * carModels.length)];

  let identifier =
    selectedView.kind === 'moto'
      ? `D ${1100 + Math.floor(Math.random() * 8800)} VLR`
      : `B ${1100 + Math.floor(Math.random() * 8800)} VLR`;

  if (selectedView.booking?.plate) {
    identifier = selectedView.booking.plate;
  } else if (selectedView.assigned) {
    const ownerVeh =
      selectedView.assigned.vehicles?.find((veh) => veh.type === selectedView.kind) ||
      selectedView.assigned.vehicles?.[0];
    const alreadyInside = (state?.sessions || []).some(
      (ses) => ownerVeh && ses.plate.replace(/\s+/g, '') === ownerVeh.plate.replace(/\s+/g, '')
    );
    identifier = alreadyInside ? ownerVeh?.plate || selectedView.assigned.card : selectedView.assigned.card;
  }

  const res = run(tapIn, identifier, ts, {
    vehicleType: selectedView.kind,
    slotId: selectedView.id,
    model: pickModel,
    ev: selectedView.special === 'ev',
    evCharging: selectedView.special === 'ev',
  });
  notify(res);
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
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [hoverSlot, setHoverSlot] = useState(null);
  const [rafTick, setRafTick] = useState(null);
  const [visualStyle, setVisualStyle] = useState('showroom'); // 'showroom' | 'lidar' | 'iso3d'
  const [timelapsePlaying, setTimelapsePlaying] = useState(false);
  const [localZone, setLocalZone] = useState(zoneFilter);
  const [followCar, setFollowCar] = useState(false);
  const [anprManualOpen, setAnprManualOpen] = useState(false);
  const [dismissedEventKey, setDismissedEventKey] = useState(null);
  const [sensorInspectOpen, setSensorInspectOpen] = useState(false);

  const camRef = useRef({ x: 0, y: 0, w: 1200, h: 800, initialized: false });

  const activeZone = onZoneChange ? zoneFilter : localZone;
  const handleZoneChange = onZoneChange || setLocalZone;
  const iso3d = !shouldReduceMotion && visualStyle === 'iso3d';
  const lidarMode = visualStyle === 'lidar';

  const rawSessions = state?.sessions;
  const movingSessions = useMemo(
    () => (rawSessions || []).filter((s) => s.phase === 'arriving' || s.phase === 'departing'),
    [rawSessions]
  );
  const hasMoving = movingSessions.length > 0;
  const speed = Math.max(0.25, state?.sim?.speed || 1);

  // Auto-play Time-Lapse 24 jam
  useEffect(() => {
    if (!timelapsePlaying) return undefined;
    const stepMs = shouldReduceMotion ? 1400 : 900;
    const timer = setInterval(() => {
      setState((prev) => {
        const nextHour = ((prev.sim?.timelapseHour ?? new Date().getHours()) + 1) % 24;
        return applyTimeLapseHour(prev, nextHour, Date.now());
      });
    }, stepMs);
    return () => clearInterval(timer);
  }, [timelapsePlaying, shouldReduceMotion]);

  // 60fps requestAnimationFrame loop (dithrottle ke ~350ms saat Reduce Motion aktif)
  useEffect(() => {
    if (!hasMoving) {
      camRef.current.initialized = false;
      return undefined;
    }

    if (shouldReduceMotion) {
      const timer = setInterval(() => {
        setRafTick({ now: Date.now(), followBox: null });
      }, 350);
      return () => clearInterval(timer);
    }

    let frameId;
    const presetBox = parseViewBox(VIEWBOX_PRESETS[activeZone] || VIEWBOX_PRESETS.all);

    const loop = () => {
      const ts = Date.now();
      let followBox = null;

      if (followCar && movingSessions[0]) {
        const ses = movingSessions[0];
        const slot = SLOT_MAP[ses.slotId];
        if (slot) {
          const dur = (ses.phase === 'arriving' ? ARRIVE_MS : DEPART_MS) / speed;
          const progress = Math.min(1, Math.max(0, (ts - ses.phaseAt) / dur));
          const pts = ses.phase === 'arriving' ? arrivalPoints(slot) : departurePoints(slot);
          const pos = pointAtProgress(pts, progress);
          const tw = 540;
          const th = 360;
          const tx = Math.max(0, Math.min(1200 - tw, pos.x - tw / 2));
          const ty = Math.max(0, Math.min(800 - th, pos.y - th / 2));

          if (!camRef.current.initialized) {
            camRef.current = { ...presetBox, initialized: true };
          }
          const c = camRef.current;
          const alpha = 0.14;
          c.x += (tx - c.x) * alpha;
          c.y += (ty - c.y) * alpha;
          c.w += (tw - c.w) * alpha;
          c.h += (th - c.h) * alpha;
          followBox = `${c.x.toFixed(1)} ${c.y.toFixed(1)} ${c.w.toFixed(1)} ${c.h.toFixed(1)}`;
        }
      } else {
        camRef.current.initialized = false;
      }

      setRafTick({ now: ts, followBox });
      frameId = requestAnimationFrame(loop);
    };

    frameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frameId);
  }, [hasMoving, shouldReduceMotion, followCar, activeZone, movingSessions, speed]);

  const currentNow = (hasMoving && rafTick?.now ? rafTick.now : null) || now || state.lastTickAt || 0;
  const viewBox =
    !shouldReduceMotion && followCar && hasMoving && rafTick?.followBox
      ? rafTick.followBox
      : VIEWBOX_PRESETS[activeZone] || VIEWBOX_PRESETS.all;

  const walkSlot = walkSlotId ? SLOT_MAP[walkSlotId] : null;
  const walkPts = walkSlot ? walkPoints(walkSlot) : null;

  // Live ANPR Event Listener (state.gate.lastEventA / lastEventB)
  const evA = state?.gate?.lastEventA || null;
  const evB = state?.gate?.lastEventB || null;
  let latestGate = 'A';
  let latestEvent = evA;
  if (evA && evB) {
    if ((evB.at || 0) >= (evA.at || 0)) {
      latestGate = 'B';
      latestEvent = evB;
    }
  } else if (evB) {
    latestGate = 'B';
    latestEvent = evB;
  }

  const isRecentGateEvent = Boolean(
    latestEvent?.at && currentNow > 0 && currentNow - latestEvent.at < 7000 && currentNow - latestEvent.at > -5000
  );
  const latestEventKey = latestEvent
    ? `${latestGate}:${latestEvent.at}:${latestEvent.plate}:${latestEvent.status}`
    : null;
  const anprOpen = !compact && (anprManualOpen || (isRecentGateEvent && latestEventKey !== dismissedEventKey));

  const gateAMaint = Boolean(state?.gate?.aMaintenance);
  const gateBMaint = Boolean(state?.gate?.bMaintenance);
  const gateAOpen = !gateAMaint && state?.gate?.a === 'open';
  const gateBOpen = !gateBMaint && state?.gate?.b === 'open';

  const selectedView = selectedSlot && SLOT_MAP[selectedSlot] ? slotView(state, selectedSlot, currentNow) : null;
  const selectedMeta = selectedView ? SLOT_STATUS_META[selectedView.status] || SLOT_STATUS_META.EMPTY : null;
  const canParkSelected = Boolean(
    selectedView && !selectedView.occupied && !selectedView.session && selectedView.status !== 'FAULT'
  );
  const selectedSpec = selectedView
    ? getVehicleSpec(selectedView.session?.model || '', selectedView.kind, selectedView.distance)
    : null;

  const activeMotoDetail =
    hoverSlot?.kind === 'moto'
      ? hoverSlot
      : selectedView?.kind === 'moto'
      ? selectedView
      : null;

  const currentHour = state.sim?.timelapseHour ?? new Date(currentNow || 0).getHours();

  const renderTimelapsePeriod = (h) => {
    if (h >= 0 && h <= 5) {
      return (
        <span className="inline-flex items-center gap-1.5">
          <Moon size={13} aria-hidden="true" />
          <span>Dini Hari — Penghuni Istirahat (~94% Penuh)</span>
        </span>
      );
    }
    if (h >= 6 && h <= 9) {
      return (
        <span className="inline-flex items-center gap-1.5">
          <Sunset size={13} aria-hidden="true" />
          <span>Rush Pagi — Penghuni Berangkat Kerja</span>
        </span>
      );
    }
    if (h >= 10 && h <= 15) {
      return (
        <span className="inline-flex items-center gap-1.5">
          <Sun size={13} aria-hidden="true" />
          <span>Siang Lengang — Waktu Terbaik Tamu &amp; Kurir (~42% Terisi)</span>
        </span>
      );
    }
    if (h >= 16 && h <= 18) {
      return (
        <span className="inline-flex items-center gap-1.5">
          <Sunset size={13} aria-hidden="true" />
          <span>Sore Hari — Penghuni Mulai Pulang</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5">
        <AlertTriangle size={13} aria-hidden="true" />
        <span>Jam Puncak Malam — Penghuni di Rumah (~95% Penuh)</span>
      </span>
    );
  };

  const handleParkToSelectedSlot = () => parkToSlotAction(selectedView, state);

  return (
    <div style={{ minWidth: 0 }}>
      {!compact && (
        <div style={{ marginBottom: 12 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            {onZoneChange ? (
              <div style={{ minWidth: 0, flex: '1 1 260px' }}>
                <h2 className="vp-card-title" style={{ fontSize: 19, lineHeight: 1.25 }}>
                  Velora Residence Parking — Basement B1
                </h2>
                <p className="vp-card-sub">
                  Klik slot untuk melihat spesifikasi kendaraan, radar sensor ultrasonik (cm), atau simulasi parkir langsung.
                </p>
              </div>
            ) : (
              <div className="vp-row wrap" style={{ gap: 6, alignItems: 'center' }}>
                <span className="vp-chip" style={{ fontWeight: 700 }}>
                  Denah Interaktif B1 (80 Slot)
                </span>
                {(gateAMaint || gateBMaint) && (
                  <span className="vp-chip warn">
                    <Wrench size={12} aria-hidden="true" />
                    <span>
                      {gateAMaint && gateBMaint
                        ? 'Gate A & B Maintenance'
                        : gateAMaint
                        ? 'Gate A Maintenance'
                        : 'Gate B Maintenance'}
                    </span>
                  </span>
                )}
              </div>
            )}

            <div className="vp-row wrap" style={{ gap: 8, alignItems: 'center', maxWidth: '100%' }}>
              <button
                type="button"
                className="vp-btn sm gold"
                style={{ whiteSpace: 'nowrap' }}
                onClick={() => {
                  handleZoneChange('all');
                  const models = ['Hyundai Ioniq 5', 'BMW 320i', 'Toyota Alphard', 'Wuling Air EV'];
                  const pickModel = models[Math.floor(Math.random() * models.length)];
                  const res = run(
                    tapIn,
                    `B ${1100 + Math.floor(Math.random() * 8800)} VLR`,
                    Date.now(),
                    { vehicleType: 'car', model: pickModel }
                  );
                  notify(res);
                  if (res?.slotId && onSelectSlot) onSelectSlot(res.slotId);
                }}
                title="Jalankan animasi mobil masuk dari Gate A hingga manuver parkir mundur ke slot"
              >
                <Play size={14} aria-hidden="true" />
                <span>Uji Animasi Parkir</span>
              </button>

              <button
                type="button"
                className={`vp-btn sm ${anprOpen ? 'dark' : ''}`}
                style={{ whiteSpace: 'nowrap' }}
                aria-pressed={anprOpen}
                onClick={() => {
                  if (anprOpen) {
                    setAnprManualOpen(false);
                    if (latestEventKey) setDismissedEventKey(latestEventKey);
                  } else {
                    setAnprManualOpen(true);
                  }
                }}
                title="Tampilkan atau sembunyikan live viewfinder kamera ANPR Gate A/B"
              >
                <Camera size={14} aria-hidden="true" />
                <span>Kamera ANPR</span>
                {isRecentGateEvent && (
                  <span
                    aria-hidden="true"
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      background: '#10b981',
                      display: 'inline-block',
                    }}
                  />
                )}
              </button>

              <button
                type="button"
                className={`vp-btn sm ${!shouldReduceMotion && followCar ? 'green' : ''}`}
                style={{ whiteSpace: 'nowrap' }}
                aria-pressed={!shouldReduceMotion && followCar}
                disabled={shouldReduceMotion}
                onClick={() => setFollowCar((f) => !f)}
                title={
                  shouldReduceMotion
                    ? 'Dinonaktifkan otomatis saat mode Reduce Motion aktif'
                    : 'Zoom dan ikuti kendaraan yang sedang bergerak menuju slot'
                }
              >
                <Crosshair size={14} aria-hidden="true" />
                <span>Follow Mobil</span>
              </button>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
              marginTop: 10,
              maxWidth: '100%',
            }}
          >
            <div className="vp-seg" role="group" aria-label="Pilih gaya visual animasi" style={{ maxWidth: '100%' }}>
              <button
                type="button"
                className={visualStyle === 'showroom' ? 'active' : ''}
                onClick={() => setVisualStyle('showroom')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}
              >
                <Sparkles size={13} aria-hidden="true" />
                <span>Showroom 2D</span>
              </button>
              <button
                type="button"
                className={visualStyle === 'lidar' ? 'active' : ''}
                onClick={() => setVisualStyle('lidar')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}
              >
                <Radar size={13} aria-hidden="true" />
                <span>Tesla LiDAR</span>
              </button>
              <button
                type="button"
                className={visualStyle === 'iso3d' ? 'active' : ''}
                disabled={shouldReduceMotion}
                onClick={() => setVisualStyle('iso3d')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}
                title={shouldReduceMotion ? 'Tilt 2.5D dinonaktifkan saat Reduce Motion aktif' : 'Tampilan perspektif 2.5D'}
              >
                <Box size={13} aria-hidden="true" />
                <span>2.5D Tilt</span>
              </button>
            </div>

            <div className="vp-seg" role="tablist" aria-label="Pilih zona parkir" style={{ maxWidth: '100%' }}>
              <button
                type="button"
                role="tab"
                aria-selected={activeZone === 'A'}
                aria-label="Zone A (Mobil Penghuni)"
                className={activeZone === 'A' ? 'active' : ''}
                onClick={() => handleZoneChange('A')}
                style={{ whiteSpace: 'nowrap' }}
              >
                Zone A
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeZone === 'B'}
                aria-label="Zone B (Visitor dan EV)"
                className={activeZone === 'B' ? 'active' : ''}
                onClick={() => handleZoneChange('B')}
                style={{ whiteSpace: 'nowrap' }}
              >
                Zone B • EV
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeZone === 'C'}
                aria-label="Zone C (Motor Pod)"
                className={activeZone === 'C' ? 'active' : ''}
                onClick={() => handleZoneChange('C')}
                style={{ whiteSpace: 'nowrap' }}
              >
                Zone C • Moto
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeZone === 'all'}
                aria-label="All Basement"
                className={activeZone === 'all' ? 'active' : ''}
                onClick={() => handleZoneChange('all')}
                style={{ whiteSpace: 'nowrap' }}
              >
                All Basement
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live ANPR Viewfinder Panel (muncul otomatis saat gate event < 7 detik atau via tombol Kamera ANPR) */}
      {!compact && (
        <div style={{ marginBottom: anprOpen ? 12 : 0 }}>
          <AnprViewfinder
            gateLabel={latestGate === 'B' ? 'GATE B • EXIT' : 'GATE A • ENTRY'}
            plate={
              latestEvent?.plate ||
              (gateAMaint ? 'MAINTENANCE' : state?.gate?.lastPlateA || 'STANDBY')
            }
            status={
              latestEvent?.status ||
              (gateAMaint ? 'DENIED_MAINT' : 'GRANTED')
            }
            reason={
              latestEvent?.reason ||
              (gateAMaint
                ? state?.gate?.aMaintenanceReason || 'Gate A dalam mode maintenance operator.'
                : 'Kamera ANPR aktif memantau pembacaan plat nomor di Gate A & B.')
            }
            confidence={latestEvent?.confidence ?? 99.4}
            open={anprOpen}
            timestampText={latestEvent?.at ? clockSec(latestEvent.at) : undefined}
            onDismiss={() => {
              setAnprManualOpen(false);
              if (latestEventKey) setDismissedEventKey(latestEventKey);
            }}
          />
        </div>
      )}

      <div className={`vp-map-wrap ${iso3d ? 'iso-3d' : ''}`}>
        <div className={`vp-map-scroll ${activeZone === 'all' ? 'is-all' : ''}`}>
          <svg className="vp-map" viewBox={viewBox} aria-label="Denah interaktif Basement B1 Velora Park">
          <defs>
            <linearGradient id="slotSelectedGreen" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#059669" stopOpacity="0.22" />
              <stop offset="1" stopColor="#059669" stopOpacity="0.58" />
            </linearGradient>
            <linearGradient id="slotSelectedGraphite" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#cbd5e1" stopOpacity="0.45" />
              <stop offset="1" stopColor="#475569" stopOpacity="0.45" />
            </linearGradient>
            <linearGradient id="slotAlertRed" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#DC2626" stopOpacity="0.16" />
              <stop offset="1" stopColor="#DC2626" stopOpacity="0.42" />
            </linearGradient>
            <linearGradient id="headlightBeam" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fef08a" stopOpacity="0.75" />
              <stop offset="1" stopColor="#fef08a" stopOpacity="0" />
            </linearGradient>
            <pattern id="wallHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="8" stroke="#94a3b8" strokeWidth="2" />
            </pattern>
            <pattern id="maintHatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="10" height="10" fill="#fef3c7" />
              <line x1="0" y1="0" x2="0" y2="10" stroke="#f59e0b" strokeWidth="3" opacity="0.45" />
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
          <text x="165" y="62" fontSize="13" fontWeight="700" fill="#1e293b">
            ZONE A — RESIDENT DEDICATED &amp; VIP (A01–A20)
          </text>
          <text x="165" y="424" fontSize="13" fontWeight="700" fill="#1e293b">
            ZONE B — VISITOR, EV CHARGING &amp; ACCESSIBLE (B01–B20)
          </text>
          <text x="905" y="56" fontSize="12.5" fontWeight="700" fill="#1e293b">
            ZONE C — MOTORCYCLE POD (C01–C40)
          </text>

          {/* Header Aisle Zone C (>= 11px) untuk keterbacaan slot motor */}
          <g aria-hidden="true">
            <rect x="955" y="136" width="170" height="20" rx="5" fill="#ffffff" stroke="#cbd5e1" />
            <polygon points="971,142 976,150 966,150" fill="#0f172a" />
            <text x="1046" y="150" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0f172a">
              BARIS C01–C10
            </text>
            <rect x="955" y="162" width="170" height="20" rx="5" fill="#ffffff" stroke="#cbd5e1" />
            <polygon points="966,168 976,168 971,176" fill="#0f172a" />
            <text x="1046" y="176" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0f172a">
              BARIS C11–C20
            </text>

            <rect x="955" y="356" width="170" height="20" rx="5" fill="#ffffff" stroke="#cbd5e1" />
            <polygon points="971,362 976,370 966,370" fill="#0f172a" />
            <text x="1046" y="370" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0f172a">
              BARIS C21–C30
            </text>
            <rect x="955" y="382" width="170" height="20" rx="5" fill="#ffffff" stroke="#cbd5e1" />
            <polygon points="966,388 976,388 971,396" fill="#0f172a" />
            <text x="1046" y="396" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0f172a">
              BARIS C31–C40
            </text>
          </g>

          {/* RAMP ENTRY (Gate A) + Loop Detector + Laser ANPR + LED Matrix + Maintenance State */}
          <g>
            <rect
              x={ENTRY.x}
              y={ENTRY.y}
              width={ENTRY.w}
              height={ENTRY.h}
              rx="12"
              fill={gateAMaint ? 'url(#maintHatch)' : '#fff'}
              stroke={gateAMaint ? '#D97706' : '#cbd5e1'}
              strokeWidth={gateAMaint ? 2.2 : 1.5}
            />
            {/* Papan LED Matrix Gate A */}
            <rect
              x={ENTRY.x + 8}
              y={ENTRY.y + 8}
              width={ENTRY.w - 16}
              height="22"
              rx="6"
              fill={gateAMaint ? '#451a03' : '#090e1a'}
              stroke={gateAMaint ? '#f59e0b' : 'none'}
              strokeWidth="1"
            />
            {gateAMaint ? (
              <g>
                <polygon
                  points={`${ENTRY.x + 19},${ENTRY.y + 13} ${ENTRY.x + 24},${ENTRY.y + 23} ${ENTRY.x + 14},${ENTRY.y + 23}`}
                  fill="#fbbf24"
                />
                <text x={ENTRY.x + 68} y={ENTRY.y + 22} textAnchor="middle" fontSize="8.8" fontWeight="800" fill="#fbbf24">
                  MAINTENANCE
                </text>
              </g>
            ) : (
              <g>
                <circle cx={ENTRY.x + 16} cy={ENTRY.y + 19} r="3" fill={gateAOpen ? '#22c55e' : '#64748b'} />
                <text
                  x={ENTRY.x + 64}
                  y={ENTRY.y + 22}
                  textAnchor="middle"
                  fontSize="8.8"
                  fontWeight="800"
                  fill={gateAOpen ? '#22c55e' : '#e2e8f0'}
                >
                  {gateAOpen ? `IN: ${state.gate.lastPlateA || 'VALID'}` : 'GATE A • READY'}
                </text>
              </g>
            )}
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
              fill={gateAMaint ? 'rgba(217,119,6,0.12)' : gateAOpen ? 'rgba(5,150,105,0.18)' : 'none'}
              stroke={gateAMaint ? '#D97706' : gateAOpen ? '#059669' : '#94a3b8'}
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <text x={ENTRY.x + 60} y={ENTRY.y + 102} textAnchor="middle" fontSize="8" fontWeight="700" fill="#475569">
              {gateAMaint ? 'LOCKED' : 'LOOP SENSOR'}
            </text>

            {gateAMaint ? (
              <g transform={`translate(${ENTRY.x + 60}, ${ENTRY.y + 132})`}>
                <rect x="-48" y="-11" width="96" height="20" rx="6" fill="#78350f" stroke="#fbbf24" strokeWidth="1" />
                <polygon points="-38,-6 -33,4 -43,4" fill="#fbbf24" />
                <text x="6" y="3" textAnchor="middle" fontSize="8.8" fontWeight="800" fill="#fff">
                  MAINTENANCE
                </text>
              </g>
            ) : (
              <>
                {gateAOpen && (
                  <polygon
                    points="138,142 58,92 122,92"
                    fill="rgba(5,150,105,0.28)"
                    stroke="#059669"
                    strokeWidth="1"
                    strokeDasharray="3 2"
                  />
                )}
                <path d="M90 55 L90 155 M82 145 L90 156 L98 145" stroke="#059669" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.65" />
              </>
            )}

            {/* Palang Barrier Gate A */}
            <circle cx="44" cy={ENTRY.gateY} r="6" fill="#0f172a" />
            <line
              className={shouldReduceMotion ? undefined : 'vp-gate-arm'}
              x1="44"
              y1={ENTRY.gateY}
              x2={gateAOpen ? 54 : 136}
              y2={gateAOpen ? ENTRY.gateY - 46 : ENTRY.gateY}
              stroke={gateAMaint ? '#D97706' : '#DC2626'}
              strokeWidth="5.5"
              strokeLinecap="round"
            />
            <circle cx="136" cy={ENTRY.gateY - 12} r="5" fill={gateAMaint ? '#D97706' : gateAOpen ? '#059669' : '#DC2626'} />
          </g>

          {/* LIFT LOBBY */}
          <g>
            <rect x={LIFT.x} y={LIFT.y} width={LIFT.w} height={LIFT.h} rx="14" fill="#fff" stroke="#c9a227" strokeWidth="2" />
            <rect x={LIFT.x + 14} y={LIFT.y + 42} width="40" height="44" rx="6" fill="#f8fafc" stroke="#94a3b8" />
            <rect x={LIFT.x + 66} y={LIFT.y + 42} width="40" height="44" rx="6" fill="#f8fafc" stroke="#94a3b8" />
            <text x={LIFT.x + 34} y={LIFT.y + 68} textAnchor="middle" fontSize="10" fontWeight="700" fill="#334155">LIFT 1</text>
            <text x={LIFT.x + 86} y={LIFT.y + 68} textAnchor="middle" fontSize="10" fontWeight="700" fill="#334155">LIFT 2</text>
            <text x={LIFT.x + 60} y={LIFT.y + 24} textAnchor="middle" fontSize="11" fontWeight="800" fill="#78350f">
              LIFT LOBBY B1
            </text>
            <text x={LIFT.x + 60} y={LIFT.y + 112} textAnchor="middle" fontSize="10" fill="#475569">
              Tower A &amp; B Access
            </text>
            <rect x={LIFT.x + 16} y={LIFT.y + 132} width="88" height="26" rx="8" fill="#ecfdf5" stroke="#6ee7b7" />
            <text x={LIFT.x + 60} y={LIFT.y + 149} textAnchor="middle" fontSize="10" fontWeight="700" fill="#047857">
              Kiosk Wayfinding
            </text>
            <text x={LIFT.x + 60} y={LIFT.y + 186} textAnchor="middle" fontSize="9.5" fill="#475569">
              Pintu Utara &amp; Selatan
            </text>
          </g>

          {/* RAMP EXIT (Gate B) + Loop Detector + Laser ANPR + LED Matrix + Maintenance State */}
          <g>
            <rect
              x={EXIT.x}
              y={EXIT.y}
              width={EXIT.w}
              height={EXIT.h}
              rx="12"
              fill={gateBMaint ? 'url(#maintHatch)' : '#fff'}
              stroke={gateBMaint ? '#D97706' : '#cbd5e1'}
              strokeWidth={gateBMaint ? 2.2 : 1.5}
            />
            <circle cx="44" cy={EXIT.gateY} r="6" fill="#0f172a" />
            <line
              className={shouldReduceMotion ? undefined : 'vp-gate-arm'}
              x1="44"
              y1={EXIT.gateY}
              x2={gateBOpen ? 54 : 136}
              y2={gateBOpen ? EXIT.gateY - 44 : EXIT.gateY}
              stroke={gateBMaint ? '#D97706' : '#DC2626'}
              strokeWidth="5.5"
              strokeLinecap="round"
            />
            <circle cx="136" cy={EXIT.gateY + 12} r="5" fill={gateBMaint ? '#D97706' : gateBOpen ? '#059669' : '#DC2626'} />

            {/* Loop Detector Exit */}
            <rect
              x={EXIT.x + 28}
              y={EXIT.y + 28}
              width="64"
              height="32"
              rx="6"
              fill={gateBMaint ? 'rgba(217,119,6,0.14)' : gateBOpen ? 'rgba(5,150,105,0.18)' : 'none'}
              stroke={gateBMaint ? '#D97706' : gateBOpen ? '#059669' : '#94a3b8'}
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            {gateBMaint ? (
              <g transform={`translate(${EXIT.x + 60}, ${EXIT.y + 82})`}>
                <rect x="-48" y="-11" width="96" height="20" rx="6" fill="#78350f" stroke="#fbbf24" strokeWidth="1" />
                <polygon points="-38,-6 -33,4 -43,4" fill="#fbbf24" />
                <text x="6" y="3" textAnchor="middle" fontSize="8.8" fontWeight="800" fill="#fff">
                  MAINTENANCE
                </text>
              </g>
            ) : (
              <>
                {gateBOpen && (
                  <polygon
                    points="138,660 58,690 122,690"
                    fill="rgba(5,150,105,0.28)"
                    stroke="#059669"
                    strokeWidth="1"
                    strokeDasharray="3 2"
                  />
                )}
                <path d="M90 668 L90 735 M82 725 L90 736 L98 725" stroke="#0f172a" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.55" />
              </>
            )}

            {/* Papan LED Matrix Gate B */}
            <rect
              x={EXIT.x + 8}
              y={EXIT.y + 108}
              width={EXIT.w - 16}
              height="22"
              rx="6"
              fill={gateBMaint ? '#451a03' : '#090e1a'}
              stroke={gateBMaint ? '#f59e0b' : 'none'}
              strokeWidth="1"
            />
            {gateBMaint ? (
              <g>
                <polygon
                  points={`${EXIT.x + 19},${EXIT.y + 113} ${EXIT.x + 24},${EXIT.y + 123} ${EXIT.x + 14},${EXIT.y + 123}`}
                  fill="#fbbf24"
                />
                <text x={EXIT.x + 68} y={EXIT.y + 122} textAnchor="middle" fontSize="8.8" fontWeight="800" fill="#fbbf24">
                  MAINTENANCE
                </text>
              </g>
            ) : (
              <g>
                <circle cx={EXIT.x + 16} cy={EXIT.y + 119} r="3" fill={gateBOpen ? '#22c55e' : '#64748b'} />
                <text
                  x={EXIT.x + 64}
                  y={EXIT.y + 122}
                  textAnchor="middle"
                  fontSize="8.8"
                  fontWeight="800"
                  fill={gateBOpen ? '#22c55e' : '#e2e8f0'}
                >
                  {gateBOpen ? `OUT: ${state.gate.lastPlateB || 'LUNAS'}` : 'GATE B • QRIS EXIT'}
                </text>
              </g>
            )}
          </g>

          {/* Info Panel Kanan Bawah — Colorblind-safe Shapes & Legends */}
          <g transform="translate(915, 515)">
            <rect x="0" y="0" width="250" height="245" rx="16" fill="#fff" stroke="#cbd5e1" />
            <text x="18" y="28" fontSize="12" fontWeight="800" fill="#0f172a">
              TELEMETRI SENSOR ULTRASONIK
            </text>
            <text x="18" y="46" fontSize="10.5" fill="#475569">
              Sensor dipasang di dinding belakang slot
            </text>
            {[
              ['free', '#059669', '> 180 cm', 'KOSONG (Echo jauh)'],
              ['warn', '#D97706', '140–180 cm', 'BELUM MASUK PENUH'],
              ['occupied', '#3D4247', '40–140 cm', 'TERPARKIR IDEAL'],
              ['warn', '#D97706', '25–40 cm', 'MEPET DINDING'],
              ['danger', '#DC2626', '< 25 cm', 'BAHAYA / INTRUSI'],
            ].map(([tone, c, range, desc], idx) => (
              <g key={`${range}-${idx}`} transform={`translate(18, ${68 + idx * 30})`}>
                <SensorShapeMarker cx={7} cy={-4} tone={tone} color={c} size={5.2} />
                <text x="22" y="0" fontSize="11" fontWeight="700" fill="#0f172a">{range}</text>
                <text x="92" y="0" fontSize="10.5" fill="#334155">{desc}</text>
              </g>
            ))}
            <text x="18" y="226" fontSize="10" fill="#475569">
              Skala presisi: 1 slot mobil = 2,5 m × 5,0 m
            </text>
          </g>

          {/* RENDER SELURUH 80 SLOT PARKIR (Keyboard Accessible + Colorblind-safe Shapes) */}
          {SLOTS.map((geo) => {
            const v = slotView(state, geo.id, currentNow);
            const isSelected = selectedSlot === geo.id;
            const meta = SLOT_STATUS_META[v.status] || SLOT_STATUS_META.EMPTY;
            const effectiveTone = v.intrusion ? 'danger' : meta.tone;
            const toneColor = TONE_COLOR[effectiveTone] || '#059669';

            let fill = '#f8fafc';
            if (v.intrusion) fill = '#fde4e4';
            else if (v.status === 'TOO_CLOSE') fill = 'url(#slotAlertRed)';
            else if (isSelected && !v.occupied) fill = 'url(#slotSelectedGreen)';
            else if (isSelected && v.occupied) fill = 'url(#slotSelectedGraphite)';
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
            const sensorY = geo.facing === 'down' ? geo.y + 5 : geo.y + geo.h - 5;
            const bollardY = geo.facing === 'down' ? geo.y + geo.h - 7 : geo.y + 7;

            const slotAriaLabel = [
              `Slot ${geo.id}`,
              geo.kind === 'car' ? 'Mobil' : 'Motor',
              geo.special ? geo.special.toUpperCase() : null,
              `status ${v.intrusion ? 'Salah Slot Intrusi' : meta.label}`,
              `jarak ${v.distance} cm`,
              v.session ? `plat ${v.session.plate}` : null,
              v.hasBollard ? `bollard ${v.bollard === 'up' ? 'terkunci' : 'terbuka'}` : null,
            ]
              .filter(Boolean)
              .join(', ');

            const displayLabel = geo.kind === 'moto' ? geo.id.slice(1) : geo.id;

            return (
              <g
                key={geo.id}
                className="slot-g"
                tabIndex={0}
                role="button"
                aria-label={slotAriaLabel}
                aria-pressed={isSelected}
                onClick={() => onSelectSlot && onSelectSlot(geo.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (onSelectSlot) onSelectSlot(geo.id);
                  }
                }}
                onMouseEnter={() => setHoverSlot(v)}
                onMouseLeave={() => setHoverSlot(null)}
                onFocus={() => setHoverSlot(v)}
                onBlur={() => setHoverSlot(null)}
              >
                <rect
                  className="slot"
                  x={geo.x}
                  y={geo.y}
                  width={geo.w}
                  height={geo.h}
                  fill={fill}
                  stroke={isSelected ? '#0f172a' : '#64748b'}
                  strokeWidth={isSelected ? 2.5 : 1.1}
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
                  <text x={geo.x + 8} y={geo.facing === 'down' ? geo.y + 18 : geo.y + geo.h - 8} fontSize="10.5" fontWeight="800" fill="#047857">
                    EV
                  </text>
                )}
                {geo.special === 'vip' && (
                  <text x={geo.x + 8} y={geo.facing === 'down' ? geo.y + 18 : geo.y + geo.h - 8} fontSize="10.5" fontWeight="800" fill="#78350f">
                    VIP
                  </text>
                )}
                {geo.special === 'disabled' && (
                  <text x={geo.x + 8} y={geo.facing === 'down' ? geo.y + 18 : geo.y + geo.h - 8} fontSize="10.5" fontWeight="800" fill="#1d4ed8">
                    PWD
                  </text>
                )}

                <SensorShapeMarker
                  cx={geo.cx}
                  cy={sensorY}
                  tone={effectiveTone}
                  color={toneColor}
                  size={geo.kind === 'car' ? 4 : 2.6}
                />

                {(isSelected || v.status === 'TOO_CLOSE' || (lidarMode && showParkedVehicle)) && (
                  <>
                    {!shouldReduceMotion && (
                      <circle
                        cx={geo.cx}
                        cy={sensorY}
                        r={geo.kind === 'car' ? 11 : 7}
                        fill="none"
                        stroke={toneColor}
                        strokeWidth="1.6"
                        className="sonar"
                      />
                    )}
                    {showParkedVehicle && (
                      <>
                        <line
                          x1={geo.cx}
                          y1={geo.back.y}
                          x2={geo.cx}
                          y2={geo.facing === 'down' ? vehCenterY - halfLen : vehCenterY + halfLen}
                          stroke={toneColor}
                          strokeWidth="1.8"
                          strokeDasharray="3 3"
                        />
                        {!shouldReduceMotion && (
                          <circle
                            cx={geo.cx}
                            cy={geo.facing === 'down' ? vehCenterY - halfLen : vehCenterY + halfLen}
                            r={geo.kind === 'car' ? 8 : 5}
                            fill="none"
                            stroke={toneColor}
                            strokeWidth="1.4"
                            className="sonar"
                          />
                        )}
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
                    stroke="#059669"
                    strokeWidth="2.5"
                    className={shouldReduceMotion ? undefined : 'vp-ev-flow'}
                    strokeDasharray={shouldReduceMotion ? '4 4' : undefined}
                  />
                )}

                {/* Palang Smart Bollard */}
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
                      <text x={geo.cx} y={bollardY - 7} textAnchor="middle" fontSize="9" fontWeight="800" fill="#78350f">
                        LOCK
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
                      alert={v.status === 'TOO_CLOSE' || v.intrusion}
                      lidarMode={lidarMode}
                      reducedMotion={shouldReduceMotion}
                    />
                  ) : (
                    <TopDownMoto
                      x={geo.cx}
                      y={vehCenterY}
                      facing={geo.facing}
                      color={v.session?.color || '#334155'}
                      highlight={isSelected}
                      reducedMotion={shouldReduceMotion}
                    />
                  ))}

                {/* Label nomor slot dirender DI ATAS layer kendaraan agar tidak tertimpa bumper */}
                {v.occupied ? (
                  geo.kind === 'car' ? (
                    <g transform={`translate(${geo.cx}, ${geo.facing === 'down' ? geo.y + geo.h - 12 : geo.y + 12})`}>
                      <rect
                        x="-19"
                        y="-9"
                        width="38"
                        height="18"
                        rx="6"
                        fill="rgba(255,255,255,0.92)"
                        stroke={isSelected ? '#0F172A' : '#cbd5e1'}
                        strokeWidth={isSelected ? '1.4' : '1'}
                      />
                      <text
                        x="0"
                        y="4"
                        textAnchor="middle"
                        fontSize={isSelected ? 12 : 11}
                        fontWeight="800"
                        fill="#0F172A"
                      >
                        {displayLabel}
                      </text>
                    </g>
                  ) : (
                    <g transform={`translate(${geo.cx}, ${geo.facing === 'down' ? geo.y + geo.h - 10 : geo.y + 10})`}>
                      <rect
                        x="-10"
                        y="-8"
                        width="20"
                        height="16"
                        rx="6"
                        fill="rgba(255,255,255,0.92)"
                        stroke={isSelected ? '#0F172A' : '#cbd5e1'}
                        strokeWidth={isSelected ? '1.3' : '0.9'}
                      />
                      <text
                        x="0"
                        y="3.8"
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="800"
                        fill="#0F172A"
                      >
                        {displayLabel}
                      </text>
                    </g>
                  )
                ) : (
                  <text
                    x={geo.cx}
                    y={geo.cy + 4}
                    textAnchor="middle"
                    fontSize={geo.kind === 'car' ? (isSelected ? 15 : 13) : 11}
                    fontWeight={isSelected ? '800' : '700'}
                    fill={isSelected ? '#0F172A' : '#334155'}
                  >
                    {displayLabel}
                  </text>
                )}

                {geo.kind === 'car' && (isSelected || v.status === 'TOO_CLOSE' || v.status === 'PARTIAL' || v.intrusion || (geo.special === 'ev' && v.session?.evCharging)) && (
                  <g transform={`translate(${geo.cx}, ${geo.facing === 'down' ? geo.y - 11 : geo.y + geo.h + 15})`}>
                    <rect
                      x="-32"
                      y="-11"
                      width="64"
                      height="20"
                      rx="10"
                      fill={
                        v.intrusion
                          ? '#991b1b'
                          : v.status === 'TOO_CLOSE'
                          ? '#DC2626'
                          : geo.special === 'ev' && v.session?.evCharging
                          ? '#047857'
                          : '#0f172a'
                      }
                    />
                    <text x="0" y="3" textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff">
                      {v.intrusion
                        ? 'INTRUSI!'
                        : geo.special === 'ev' && v.session?.evCharging
                        ? `EV ${v.session.soc || 68}%`
                        : v.status === 'FAULT'
                        ? 'ERR'
                        : `${v.distance}cm`}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Zone C Crisp Detail Pill saat hover atau terpilih */}
          {activeMotoDetail && (
            <g transform="translate(902, 476)" aria-hidden="true">
              <rect x="0" y="0" width="268" height="28" rx="8" fill="#0f172a" stroke="#334155" strokeWidth="1" />
              <text x="134" y="18" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#fff">
                {activeMotoDetail.id} • {(SLOT_STATUS_META[activeMotoDetail.status]?.label || 'Status').slice(0, 14)} ({activeMotoDetail.distance} cm)
                {activeMotoDetail.session ? ` • ${activeMotoDetail.session.plate}` : ''}
              </text>
            </g>
          )}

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
              <path
                d={pathOf(walkPts)}
                fill="none"
                stroke="#059669"
                strokeWidth="5"
                className={shouldReduceMotion ? undefined : 'route-walk'}
                strokeDasharray={shouldReduceMotion ? '3 8' : undefined}
              />
              <circle cx={walkPts[0][0]} cy={walkPts[0][1]} r="7" fill="#059669" stroke="#fff" strokeWidth="2" />
              <circle
                cx={walkPts[walkPts.length - 1][0]}
                cy={walkPts[walkPts.length - 1][1]}
                r="8"
                fill="#c9a227"
                stroke="#fff"
                strokeWidth="2"
              />
              <g transform={`translate(${walkPts[Math.floor(walkPts.length / 2)][0]}, ${walkPts[Math.floor(walkPts.length / 2)][1] - 16})`}>
                <rect x="-64" y="-12" width="128" height="22" rx="11" fill="#065f46" />
                <text x="0" y="3" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">
                  RUTE LIFT • {metersOf(walkPts)} m
                </text>
              </g>
            </g>
          )}

          {/* KENDARAAN BERGERAK (MASUK / KELUAR) DENGAN FLOATING SPEC TAG */}
          {movingSessions.map((ses) => {
            const slot = SLOT_MAP[ses.slotId];
            if (!slot) return null;
            const dur = (ses.phase === 'arriving' ? ARRIVE_MS : DEPART_MS) / speed;
            const progress = Math.min(1, Math.max(0, (currentNow - ses.phaseAt) / dur));
            const pts = ses.phase === 'arriving' ? arrivalPoints(slot) : departurePoints(slot);
            const pos = pointAtProgress(pts, progress);
            const isReversingIntoSlot = ses.phase === 'arriving' && pos.segIndex === pos.segCount - 1;
            const carAngle = isReversingIntoSlot ? pos.angle + 90 : pos.angle - 90;
            const spec = getVehicleSpec(ses.model, ses.vehicleType);

            return (
              <g key={ses.id}>
                <path
                  d={pathOf(pts)}
                  fill="none"
                  stroke={ses.phase === 'arriving' ? '#D97706' : '#2563eb'}
                  strokeWidth="3.5"
                  className={shouldReduceMotion ? undefined : 'route-drive'}
                  strokeDasharray={shouldReduceMotion ? '8 6' : undefined}
                  opacity="0.82"
                />
                <g transform={`translate(${pos.x}, ${pos.y}) rotate(${carAngle})`}>
                  {ses.vehicleType === 'moto' ? (
                    <TopDownMoto x={0} y={0} facing="down" color={ses.color || '#0f172a'} highlight moving reducedMotion={shouldReduceMotion} />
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
                      reducedMotion={shouldReduceMotion}
                    />
                  )}
                </g>

                <g transform={`translate(${Math.min(1040, Math.max(150, pos.x))}, ${Math.max(38, pos.y - 54)})`}>
                  <rect
                    x="-118"
                    y="-22"
                    width="236"
                    height="38"
                    rx="10"
                    fill="#0f172a"
                    stroke={ses.phase === 'arriving' ? '#c9a227' : '#3b82f6'}
                    strokeWidth="1.5"
                  />
                  <text x="0" y="-6" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#fff">
                    {ses.phase === 'arriving'
                      ? isReversingIntoSlot
                        ? `MUNDUR KE ${ses.slotId}`
                        : `MASUK -> SLOT ${ses.slotId}`
                      : `KELUAR ${ses.slotId} -> GATE B`}{' '}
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
        </div>

        {/* Tooltip detail saat kursor di atas slot */}
        {hoverSlot && !compact && (
          <div
            style={{
              position: 'absolute',
              left: 12,
              right: 12,
              bottom: 10,
              maxWidth: 'calc(100% - 24px)',
              width: 'fit-content',
              background: 'rgba(15,23,42,0.92)',
              color: '#fff',
              padding: '8px 14px',
              borderRadius: 12,
              fontSize: 12,
              fontVariantNumeric: 'tabular-nums',
              pointerEvents: 'none',
            }}
          >
            <b>Slot {hoverSlot.id}</b> • Sensor: <b>{hoverSlot.distance} cm</b> ({SLOT_STATUS_META[hoverSlot.status]?.label})
            {hoverSlot.session
              ? ` • ${hoverSlot.session.plate} — ${hoverSlot.session.model} (${getVehicleSpec(hoverSlot.session.model, hoverSlot.kind).category})`
              : ''}
            {hoverSlot.assigned ? ` • Dedicated: ${hoverSlot.assigned.name}` : ''}
          </div>
        )}
      </div>

      {!compact && activeZone === 'all' && (
        <div className="sm:hidden mt-2 text-[11px] text-slate-600 text-center">
          Geser denah ke samping atau ketuk <b>Zone A / B / C</b> untuk memperbesar tampilan slot.
        </div>
      )}

      {/* Interactive "Klik Slot -> Aksi" Bar */}
      {!compact && onSelectSlot && selectedView && (
        <div
          role="region"
          aria-label={`Panel aksi cepat untuk Slot ${selectedView.id}`}
          style={{
            marginTop: 12,
            borderRadius: 16,
            border: '1px solid var(--vp-line)',
            background: '#ffffff',
            padding: '12px 14px',
            boxShadow: 'var(--vp-shadow)',
          }}
        >
          <div className="vp-between" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div className="vp-row wrap" style={{ gap: 8, minWidth: 0 }}>
              <span
                className="vp-chip dark"
                style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 800 }}
              >
                <CarFront size={13} aria-hidden="true" />
                <span>
                  Slot {selectedView.id} ({selectedView.kind === 'car' ? 'Mobil' : 'Motor'})
                </span>
              </span>

              <span
                className={`vp-chip ${selectedView.intrusion ? 'danger' : selectedMeta?.tone || 'free'}`}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {selectedView.intrusion || selectedView.status === 'TOO_CLOSE' ? (
                  <ShieldAlert size={13} aria-hidden="true" />
                ) : selectedView.status === 'CAUTION' || selectedView.status === 'PARTIAL' ? (
                  <AlertTriangle size={13} aria-hidden="true" />
                ) : (
                  <span
                    aria-hidden="true"
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: selectedView.occupied ? 2 : 99,
                      background: TONE_COLOR[selectedMeta?.tone || 'free'],
                      display: 'inline-block',
                    }}
                  />
                )}
                <span>
                  {selectedView.intrusion ? 'Salah Slot / Intrusi' : selectedMeta?.label} •{' '}
                  {selectedView.status === 'FAULT' ? 'ERR' : `${selectedView.distance} cm`}
                </span>
              </span>

              {selectedView.session && (
                <span className="vp-row" style={{ gap: 6 }}>
                  <Plate>{selectedView.session.plate}</Plate>
                  <span className="vp-tiny vp-muted">{selectedView.session.model}</span>
                </span>
              )}

              {!selectedView.session && selectedView.assigned && (
                <span className="vp-tiny vp-muted">
                  Dedicated: <b>{selectedView.assigned.name}</b> ({selectedView.assigned.unit})
                </span>
              )}
            </div>

            <div className="vp-row wrap" style={{ gap: 8, maxWidth: '100%' }}>
              {canParkSelected && (
                <button
                  type="button"
                  className="vp-btn sm gold"
                  onClick={handleParkToSelectedSlot}
                >
                  <CarFront size={14} aria-hidden="true" />
                  <span>
                    {selectedView.kind === 'moto'
                      ? 'Parkirkan Motor ke Slot Ini'
                      : 'Parkirkan Mobil ke Slot Ini'}
                  </span>
                </button>
              )}

              {selectedView.hasBollard && (
                <button
                  type="button"
                  className={`vp-btn sm ${selectedView.bollard === 'up' ? 'dark' : ''}`}
                  onClick={() =>
                    notify(
                      run(
                        setBollard,
                        selectedView.id,
                        selectedView.bollard !== 'up',
                        Date.now(),
                        'Operator'
                      )
                    )
                  }
                >
                  {selectedView.bollard === 'up' ? (
                    <>
                      <Unlock size={14} aria-hidden="true" />
                      <span>Buka Bollard</span>
                    </>
                  ) : (
                    <>
                      <Lock size={14} aria-hidden="true" />
                      <span>Kunci Bollard</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                className={`vp-btn sm ${sensorInspectOpen ? 'green' : ''}`}
                aria-expanded={sensorInspectOpen}
                onClick={() => setSensorInspectOpen((o) => !o)}
              >
                <Eye size={14} aria-hidden="true" />
                <span>Inspeksi Sensor</span>
              </button>
            </div>
          </div>

          <AnimatePresence initial={false}>
            {sensorInspectOpen && selectedSpec && (
              <motion.div
                key="sensor-inspector"
                initial={shouldReduceMotion ? false : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.16, ease: 'easeOut' }}
                style={{
                  marginTop: 10,
                  paddingTop: 10,
                  borderTop: '1px dashed var(--vp-line)',
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 12,
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: 12,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <div className="vp-row wrap" style={{ gap: 14 }}>
                  <span>
                    <span className="vp-muted">Jarak Dinding:</span>{' '}
                    <b>{selectedView.status === 'FAULT' ? 'ERR (Timeout)' : `${selectedView.distance} cm`}</b>
                  </span>
                  <span>
                    <span className="vp-muted">Debounce:</span>{' '}
                    <b>{selectedView.pendingSince ? 'Verifikasi 1,5 dtk...' : 'Stabil'}</b>
                  </span>
                  <span>
                    <span className="vp-muted">Dimensi Slot:</span>{' '}
                    <b>
                      {(selectedSpec.slotLengthCm / 100).toFixed(1)}m × {(selectedSpec.slotWidthCm / 100).toFixed(1)}m
                    </b>
                  </span>
                  {selectedView.occupied && (
                    <span>
                      <span className="vp-muted">Clearance Depan:</span>{' '}
                      <b style={{ color: selectedSpec.protruding ? '#DC2626' : '#047857' }}>
                        {selectedSpec.protruding
                          ? `Menonjol ${Math.abs(selectedSpec.frontMarginCm)} cm`
                          : `+${selectedSpec.frontMarginCm} cm`}
                      </b>
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  className="vp-btn sm"
                  onClick={() => handleZoneChange(selectedView.zone)}
                >
                  Zoom Zona {selectedView.zone}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {!compact && (
        <>
          {/* Simulasi Time-Lapse 24 Jam Apartemen (Slider Waktu 00:00 – 23:59) */}
          <div className="vp-timelapse">
            <div className="vp-between" style={{ marginBottom: 8, flexWrap: 'wrap' }}>
              <div className="vp-row wrap" style={{ gap: 8 }}>
                <span className="vp-bold vp-small inline-flex items-center gap-1.5">
                  <Clock size={14} aria-hidden="true" />
                  <span>Simulasi Time-Lapse 24 Jam Apartemen:</span>
                </span>
                <span className="vp-chip occupied" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  Pukul {String(currentHour).padStart(2, '0')}:00 WIB
                </span>
                <span className="vp-tiny vp-muted">{renderTimelapsePeriod(currentHour)}</span>
              </div>
              <div className="vp-row wrap" style={{ gap: 6 }}>
                <button
                  type="button"
                  className={`vp-btn sm ${timelapsePlaying ? 'danger' : 'gold'}`}
                  onClick={() => setTimelapsePlaying((p) => !p)}
                >
                  {timelapsePlaying ? (
                    <>
                      <Pause size={13} aria-hidden="true" />
                      <span>Pause Time-Lapse</span>
                    </>
                  ) : (
                    <>
                      <Play size={13} aria-hidden="true" />
                      <span>Play 24h Time-Lapse</span>
                    </>
                  )}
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
                    style={{ padding: '4px 9px', fontSize: 11, fontVariantNumeric: 'tabular-nums' }}
                    onClick={() => {
                      setTimelapsePlaying(false);
                      setState((prev) => applyTimeLapseHour(prev, hr, Date.now()));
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
              aria-label="Simulasi jam time-lapse 24 jam"
              value={currentHour}
              onChange={(e) => {
                setTimelapsePlaying(false);
                setState((prev) => applyTimeLapseHour(prev, Number(e.target.value), Date.now()));
              }}
              className="vp-range"
              style={{
                '--pct': `${(currentHour / 23) * 100}%`,
                '--fill': '#c9a227',
              }}
            />
            <div className="vp-gauge-labels" style={{ fontVariantNumeric: 'tabular-nums' }}>
              <span>00:00<span className="hidden sm:inline"> (Malam Penuh)</span></span>
              <span>06:00<span className="hidden sm:inline"> (Berangkat)</span></span>
              <span>12:00<span className="hidden sm:inline"> (Siang Lengang)</span></span>
              <span>18:00<span className="hidden sm:inline"> (Pulang Kerja)</span></span>
              <span>23:00<span className="hidden sm:inline"> (Malam)</span></span>
            </div>
          </div>

          {/* Colorblind-safe Legend (Shape + Color + Text, Zero Emojis) */}
          <div className="vp-map-legend" style={{ fontVariantNumeric: 'tabular-nums' }}>
            <span>
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <circle cx="7" cy="7" r="5" fill="#059669" />
              </svg>
              Kosong (&gt;180 cm)
            </span>
            <span>
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <rect x="2" y="2" width="10" height="10" rx="1.5" fill="#3D4247" />
              </svg>
              Terisi Ideal (40–140 cm)
            </span>
            <span>
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <polygon points="7,2 12,12 2,12" fill="#D97706" />
              </svg>
              Mepet / Belum Masuk Penuh
            </span>
            <span>
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <polygon points="7,1.5 12.5,7 7,12.5 1.5,7" fill="#DC2626" />
              </svg>
              Terlalu Dekat (&lt;25 cm) / Intrusi
            </span>
            <span>
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <path d="M3 3 L11 11 M11 3 L3 11" stroke="#475569" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
              Sensor Fault / Maint
            </span>
            <span>
              <Lock size={13} color="#78350f" aria-hidden="true" />
              Reservasi / Bollard Naik
            </span>
            <span>
              <Zap size={13} color="#059669" aria-hidden="true" />
              EV Charger (B01–B04)
            </span>
            <span>
              <Star size={13} color="#78350f" aria-hidden="true" />
              VIP Tamu (A19–A20)
            </span>
          </div>
        </>
      )}
    </div>
  );
}
