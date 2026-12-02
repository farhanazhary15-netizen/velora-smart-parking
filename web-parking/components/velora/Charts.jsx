'use client';
import React, { useState, useEffect, useMemo } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  CarFront,
  CheckCircle2,
  Flame,
  Fuel,
  Leaf,
  LogIn,
  LogOut,
  Play,
  Radar,
  Radio,
  Target,
  TrendingDown,
  TrendingUp,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { SLOT_STATUS_META, THRESHOLDS } from '../../lib/velora/constants';
import { clockSec, rupiah, rupiahShort } from '../../lib/velora/selectors';
import { getVehicleSpec } from '../../lib/velora/specs';
import { playBeep, beepProfileForDistance } from '../../lib/velora/audio';
import { Plate } from './ui';

// ============================================================================
// CHARTS, RADAR HUD, ROI BREAK-EVEN & VEHICLE SPECIFICATION SHOWROOM
// ============================================================================

const RING_COLORS = {
  free: '#059669',
  occupied: '#3D4247',
  warn: '#D97706',
  danger: '#DC2626',
  fault: '#475569',
};

/** Ticker angka cm berbasis transform (translateY) yang menghormati useReducedMotion */
function DistanceNumberTicker({ value, isDanger, reducedMotion }) {
  const safeVal = Math.max(0, Math.round(Number(value) || 0));
  const digits = String(safeVal).split('');

  if (reducedMotion) {
    return (
      <span
        style={{
          fontVariantNumeric: 'tabular-nums',
          color: isDanger ? '#DC2626' : '#0f172a',
        }}
      >
        {safeVal}
      </span>
    );
  }

  return (
    <span
      aria-label={String(safeVal)}
      style={{
        display: 'inline-flex',
        alignItems: 'baseline',
        fontVariantNumeric: 'tabular-nums',
        color: isDanger ? '#DC2626' : '#0f172a',
      }}
    >
      {digits.map((ch, idx) => {
        const digit = Number(ch);
        if (Number.isNaN(digit)) {
          return (
            <span key={`char-${idx}`} aria-hidden="true">
              {ch}
            </span>
          );
        }
        return (
          <span
            key={`pos-${digits.length - idx}`}
            aria-hidden="true"
            style={{
              display: 'inline-block',
              height: '1em',
              overflow: 'hidden',
              lineHeight: 1,
              verticalAlign: 'bottom',
            }}
          >
            <motion.span
              initial={false}
              animate={{ y: `-${digit * 10}%`, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 26, mass: 0.7 }}
              style={{
                display: 'flex',
                flexDirection: 'column',
                lineHeight: 1,
              }}
            >
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <span
                  key={n}
                  style={{
                    height: '1em',
                    lineHeight: 1,
                    display: 'block',
                  }}
                >
                  {n}
                </span>
              ))}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}

export function RadarWidget({ slot, onChangeDistance }) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [simTarget, setSimTarget] = useState(null);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [hudMode, setHudMode] = useState('cockpit'); // 'cockpit' | 'sonar'
  const meta = SLOT_STATUS_META[slot.status] || SLOT_STATUS_META.EMPTY;
  const ringColor = RING_COLORS[meta.tone] || '#059669';
  const t = THRESHOLDS[slot.kind] || THRESHOLDS.car;
  const maxGauge = slot.kind === 'car' ? 260 : 220;
  const pinPct = Math.min(98, Math.max(2, (slot.distance / maxGauge) * 100));

  const beepProfile = useMemo(
    () => beepProfileForDistance(slot.distance, slot.kind),
    [slot.distance, slot.kind]
  );

  // Efek Audio Beep Sensor Parkir Mundur (Web Audio API Synthesizer)
  useEffect(() => {
    if (!audioEnabled || !beepProfile || slot.status === 'FAULT') return undefined;
    playBeep(beepProfile.freq, beepProfile.durationMs, beepProfile.volume, beepProfile.type);
    const timer = setInterval(() => {
      playBeep(beepProfile.freq, beepProfile.durationMs, beepProfile.volume, beepProfile.type);
    }, beepProfile.intervalMs);
    return () => clearInterval(timer);
  }, [audioEnabled, beepProfile, slot.status]);

  // Animasi halus simulasi mobil mundur mendekati sensor ultrasonik
  useEffect(() => {
    if (simTarget === null || !onChangeDistance || shouldReduceMotion) return undefined;
    const timer = setInterval(() => {
      const diff = simTarget - slot.distance;
      if (Math.abs(diff) <= 2) {
        onChangeDistance(slot.id, simTarget);
        setSimTarget(null);
      } else {
        const step = Math.sign(diff) * Math.max(2, Math.round(Math.abs(diff) * 0.16));
        onChangeDistance(slot.id, slot.distance + step);
      }
    }, 45);
    return () => clearInterval(timer);
  }, [simTarget, slot.distance, slot.id, onChangeDistance, shouldReduceMotion]);

  const triggerDistancePreset = (targetCm) => {
    if (!onChangeDistance) return;
    if (shouldReduceMotion) {
      setSimTarget(null);
      onChangeDistance(slot.id, targetCm);
    } else {
      setSimTarget(targetCm);
    }
  };

  let badgeLabel = 'Posisi Aman • Tanpa Risiko Benturan';
  let badgeClass = 'solid-green';
  let subTitle = '(SAFE POSITION)';

  if (slot.status === 'TOO_CLOSE') {
    badgeLabel = `BAHAYA: Risiko Benturan Dinding (<${t.tooClose} cm)`;
    badgeClass = 'danger';
    subTitle = '(TOO CLOSE TO WALL)';
  } else if (slot.status === 'CAUTION') {
    badgeLabel = 'Hati-hati: Mendekati Dinding';
    badgeClass = 'warn';
    subTitle = '(CLOSE POSITION)';
  } else if (slot.status === 'PARTIAL') {
    badgeLabel = 'Kendaraan Menonjol ke Jalur';
    badgeClass = 'warn';
    subTitle = '(NOT FULLY INSIDE)';
  } else if (slot.status === 'EMPTY') {
    badgeLabel = 'Slot Kosong • Siap Parkir';
    badgeClass = 'free';
    subTitle = '(SLOT EMPTY)';
  } else if (slot.status === 'FAULT') {
    badgeLabel = 'Ultrasonic Echo Timeout';
    badgeClass = 'fault';
    subTitle = '(SENSOR ERROR)';
  }

  // Kecepatan gelombang sonar & echo menyesuaikan jarak ke bumper
  const proximityDurationSec =
    slot.status === 'FAULT'
      ? 0
      : slot.status === 'EMPTY'
      ? 3.2
      : Math.max(0.55, Math.min(2.6, 0.42 + (slot.distance / 180) * 2.1));

  const carOffsetY = Math.min(82, Math.max(24, 20 + (slot.distance / 240) * 68));
  const isDanger = slot.status === 'TOO_CLOSE';

  return (
    <div className="vp-card" id="radar-widget">
      <div style={{ marginBottom: 8 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h3 className="vp-card-title" style={{ fontSize: 15, lineHeight: 1.25 }}>
              Ultrasonic Distance Radar
            </h3>
            <p className="vp-card-sub" style={{ fontVariantNumeric: 'tabular-nums', marginTop: 2 }}>
              Slot <b>{slot.id}</b> ({slot.kind === 'car' ? 'Mobil' : 'Motor'})
              {slot.pendingSince ? ' • Debounce 1,5 dtk…' : ''}
            </p>
          </div>
          <button
            type="button"
            className={`vp-btn sm ${audioEnabled ? 'gold' : ''}`}
            style={{ padding: '4px 10px', fontSize: 11.5, flexShrink: 0, whiteSpace: 'nowrap' }}
            onClick={() => {
              const next = !audioEnabled;
              setAudioEnabled(next);
              if (next) playBeep(960, 70, 0.08, 'sine');
            }}
            title="Aktifkan suara Beep Sensor Parkir Mundur (Web Audio API Synthesizer)"
          >
            {audioEnabled ? (
              <>
                <Volume2 size={14} aria-hidden="true" />
                <span>Beep ON</span>
              </>
            ) : (
              <>
                <VolumeX size={14} aria-hidden="true" />
                <span>Beep OFF</span>
              </>
            )}
          </button>
        </div>

        <div style={{ marginTop: 8 }}>
          <span className={`vp-chip ${meta.tone}`}>
            <span className={shouldReduceMotion ? 'led' : 'led blink'} />
            <span>{meta.label}</span>
          </span>
        </div>
      </div>

      {audioEnabled && (
        <div
          className="vp-between vp-tiny"
          style={{
            background: '#f8fafc',
            padding: '5px 10px',
            borderRadius: 8,
            marginBottom: 6,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          <span className="vp-muted inline-flex items-center gap-1.5">
            <Radio size={12} aria-hidden="true" />
            <span>Web Audio Synthesizer:</span>
          </span>
          <b style={{ color: isDanger ? '#DC2626' : '#0f172a' }}>
            {beepProfile ? `${beepProfile.label} (${beepProfile.freq} Hz / ${beepProfile.intervalMs} ms)` : 'Senyap (>145 cm)'}
          </b>
        </div>
      )}

      {/* Toggle Visual Mode: 3D Cockpit vs Sonar Wave */}
      <div className="vp-between" style={{ marginBottom: 8 }}>
        <div className="vp-seg" role="tablist" aria-label="Pilih mode tampilan radar" style={{ width: '100%', justifyContent: 'center' }}>
          <button
            type="button"
            role="tab"
            aria-selected={hudMode === 'cockpit'}
            aria-label="3D Cockpit Assist HUD"
            style={{
              flex: 1,
              padding: '6px 10px',
              fontSize: 11.5,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              whiteSpace: 'nowrap',
            }}
            className={hudMode === 'cockpit' ? 'active' : ''}
            onClick={() => setHudMode('cockpit')}
          >
            <CarFront size={14} aria-hidden="true" />
            <span>3D Cockpit</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={hudMode === 'sonar'}
            aria-label="Sonar Wave"
            style={{
              flex: 1,
              padding: '6px 10px',
              fontSize: 11.5,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              whiteSpace: 'nowrap',
            }}
            className={hudMode === 'sonar' ? 'active' : ''}
            onClick={() => setHudMode('sonar')}
          >
            <Radar size={14} aria-hidden="true" />
            <span>Sonar Wave</span>
          </button>
        </div>
      </div>

      {hudMode === 'cockpit' ? (
        /* 3D Cockpit Assist HUD dengan Echo Bounce Pulses (hanya transform & opacity) */
        <div
          style={{
            background: 'linear-gradient(180deg, #0f172a 0%, #1e293b 100%)',
            borderRadius: 16,
            padding: '10px 12px',
            marginBottom: 8,
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08)',
          }}
        >
          <svg viewBox="0 0 260 152" width="100%" height="148" aria-label="3D Cockpit Parking Assist HUD">
            {/* Dinding Belakang Beton Basement */}
            <rect x="24" y="8" width="212" height="12" rx="4" fill="#334155" stroke="#64748b" strokeWidth="1" />
            <circle cx="130" cy="14" r="3.5" fill={ringColor} />
            <text x="130" y="17" textAnchor="middle" fontSize="8" fontWeight="700" fill="#e2e8f0" letterSpacing="1">
              DINDING BELAKANG • NODE ULTRASONIK
            </text>

            {/* Garis Panduan Lajur Mundur (Trajectory Lines) */}
            <path d="M 78 22 L 58 146" stroke="rgba(201,162,39,0.45)" strokeWidth="2" strokeDasharray="4 4" />
            <path d="M 182 22 L 202 146" stroke="rgba(201,162,39,0.45)" strokeWidth="2" strokeDasharray="4 4" />

            {/* Pita Gelombang Jarak Dinamis */}
            <path
              d="M 88 28 Q 130 36 172 28"
              fill="none"
              stroke="#DC2626"
              strokeWidth="4"
              strokeLinecap="round"
              opacity={slot.distance < 160 ? 0.95 : 0.22}
            />
            <path
              d="M 82 42 Q 130 52 178 42"
              fill="none"
              stroke="#D97706"
              strokeWidth="4"
              strokeLinecap="round"
              opacity={slot.distance >= 25 && slot.distance < 160 ? 0.95 : 0.22}
            />
            <path
              d="M 76 56 Q 130 68 184 56"
              fill="none"
              stroke="#059669"
              strokeWidth="4"
              strokeLinecap="round"
              opacity={slot.distance >= 45 && slot.distance < 175 ? 0.95 : 0.22}
            />

            {/* Echo Bounce Pulses (Transmit ke Bumper + Echo Balik ke Dinding) */}
            {slot.status !== 'FAULT' && (
              !shouldReduceMotion ? (
                <g aria-hidden="true">
                  {/* Pulsa TX turun dari sensor dinding menuju bumper */}
                  <motion.path
                    d="M 114 22 Q 130 28 146 22"
                    fill="none"
                    stroke={ringColor}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    initial={{ y: 0, opacity: 0.9 }}
                    animate={{ y: Math.max(8, carOffsetY - 24), opacity: [0.9, 0.75, 0] }}
                    transition={{
                      duration: proximityDurationSec,
                      repeat: Infinity,
                      ease: 'easeIn',
                    }}
                  />
                  {/* Pulsa Echo Bounce memantul kembali dari bumper ke sensor */}
                  <motion.path
                    d="M 116 0 Q 130 -6 144 0"
                    fill="none"
                    stroke="#e2bd45"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    initial={{ y: carOffsetY, opacity: 0 }}
                    animate={{ y: 22, opacity: [0, 0.95, 0] }}
                    transition={{
                      duration: proximityDurationSec,
                      repeat: Infinity,
                      ease: 'easeOut',
                      delay: proximityDurationSec * 0.45,
                    }}
                  />
                </g>
              ) : (
                <line
                  x1="130"
                  y1="22"
                  x2="130"
                  y2={carOffsetY}
                  stroke={ringColor}
                  strokeWidth="1.8"
                  strokeDasharray="3 3"
                  opacity="0.7"
                />
              )
            )}

            {/* Siluet Kendaraan Bergeser Halus Mengikuti Jarak Sensor (cm) */}
            <motion.g
              initial={false}
              animate={{ x: 130, y: carOffsetY }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 260, damping: 26 }
              }
            >
              {isDanger && <ellipse cx="0" cy="0" rx="54" ry="12" fill="rgba(220,38,38,0.42)" />}
              <rect
                x="-44"
                y="0"
                width="88"
                height="78"
                rx="16"
                fill="#f8fafc"
                stroke={isDanger ? '#DC2626' : '#c9a227'}
                strokeWidth="2.4"
              />
              <path d="M -34 14 L 34 14 L 30 34 L -30 34 Z" fill="#0f172a" />
              <rect x="-32" y="36" width="64" height="34" rx="8" fill="#e2e8f0" />
              <rect x="-38" y="1.5" width="18" height="5" rx="2" fill="#DC2626" />
              <rect x="20" y="1.5" width="18" height="5" rx="2" fill="#DC2626" />
              {[-28, -10, 10, 28].map((sx) => (
                <circle key={sx} cx={sx} cy="2" r="2.2" fill={ringColor} />
              ))}
            </motion.g>
          </svg>
        </div>
      ) : (
        /* Mode Sonar Wave: Radiating Live Sonar Rings dengan kecepatan sesuai jarak */
        <div
          className="vp-radar"
          style={{
            '--ring': ringColor,
            background: '#f8fafc',
            borderRadius: 16,
            border: '1px solid var(--vp-line-2)',
            marginBottom: 8,
          }}
        >
          <svg viewBox="0 0 260 140" width="100%" height="145" aria-label="Sonar gelombang ultrasonik">
            {/* Static guide rings */}
            {[28, 48, 68].map((r, i) => (
              <circle
                key={`guide-${r}`}
                cx="130"
                cy="70"
                r={r}
                fill="none"
                stroke="#cbd5e1"
                strokeWidth="1.2"
                strokeDasharray="4 4"
                opacity={0.7 - i * 0.18}
              />
            ))}

            {/* Radiating live sonar rings (hanya transform scale & opacity) */}
            {!shouldReduceMotion && slot.status !== 'FAULT'
              ? [0, 1, 2].map((idx) => (
                  <motion.circle
                    key={`pulse-${idx}-${proximityDurationSec.toFixed(2)}`}
                    cx="130"
                    cy="70"
                    r="24"
                    fill="none"
                    stroke={ringColor}
                    strokeWidth="2.4"
                    style={{ transformOrigin: '130px 70px' }}
                    initial={{ scale: 0.45, opacity: 0.9 }}
                    animate={{ scale: 2.6, opacity: 0 }}
                    transition={{
                      duration: proximityDurationSec,
                      repeat: Infinity,
                      ease: 'easeOut',
                      delay: idx * (proximityDurationSec / 3),
                    }}
                  />
                ))
              : [32, 50].map((r, idx) => (
                  <circle
                    key={`static-ring-${r}`}
                    cx="130"
                    cy="70"
                    r={r}
                    fill="none"
                    stroke={ringColor}
                    strokeWidth="2"
                    opacity={0.55 - idx * 0.2}
                  />
                ))}

            <circle cx="130" cy="70" r="18" fill={ringColor} opacity="0.18" />
            <circle cx="130" cy="70" r="9" fill={ringColor} />
          </svg>
        </div>
      )}

      {/* Angka Jarak Besar dengan Number Ticker */}
      <div style={{ textAlign: 'center', marginTop: -2 }}>
        <div className="vp-big" style={{ color: isDanger ? '#DC2626' : '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
          {slot.status === 'FAULT' ? (
            'ERR'
          ) : (
            <>
              <DistanceNumberTicker value={slot.distance} isDanger={isDanger} reducedMotion={shouldReduceMotion} />
              <small>cm</small>
            </>
          )}
        </div>
        <div className="vp-small vp-bold" style={{ letterSpacing: '0.06em', marginTop: 6, color: '#334155' }}>
          {subTitle}
        </div>
        <div style={{ marginTop: 10 }}>
          <span className={`vp-chip ${badgeClass}`} style={{ padding: '6px 14px', fontSize: 12 }}>
            {(slot.status === 'TOO_CLOSE' || slot.status === 'CAUTION' || slot.status === 'PARTIAL' || slot.status === 'FAULT') && (
              <AlertTriangle size={14} aria-hidden="true" />
            )}
            {slot.status === 'OCCUPIED' || slot.status === 'EMPTY' ? (
              <CheckCircle2 size={14} aria-hidden="true" />
            ) : null}
            <span>{badgeLabel}</span>
          </span>
        </div>
      </div>

      {/* Gauge Ambang Batas Sensor */}
      <div style={{ marginTop: 16 }}>
        <div
          className="vp-gauge"
          style={{
            '--g1': `${(t.tooClose / maxGauge) * 100}%`,
            '--g2': `${(t.caution / maxGauge) * 100}%`,
            '--g3': `${(t.ideal / maxGauge) * 100}%`,
            '--g4': `${(t.partial / maxGauge) * 100}%`,
          }}
        >
          <div className="pin" style={{ left: `${pinPct}%` }} />
        </div>
        <div className="vp-gauge-labels" style={{ fontVariantNumeric: 'tabular-nums' }}>
          <span>0 cm</span>
          <span>{t.tooClose} (Bahaya)</span>
          <span>{t.caution}–{t.ideal} (Ideal)</span>
          <span>&gt;{t.partial} (Kosong)</span>
        </div>
      </div>

      {/* Slider & Preset Jarak Sensor Ultrasonik */}
      {onChangeDistance && (
        <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px dashed var(--vp-line)' }}>
          <div className="vp-between vp-tiny vp-muted" style={{ marginBottom: 6, fontVariantNumeric: 'tabular-nums' }}>
            <span>Simulasi Sensor Ultrasonik ({slot.id})</span>
            <b style={{ color: 'var(--vp-ink)' }}>{slot.distance} cm</b>
          </div>
          <input
            type="range"
            min="8"
            max={maxGauge}
            aria-label={`Atur jarak sensor slot ${slot.id} dalam sentimeter`}
            value={slot.distance}
            onChange={(e) => {
              setSimTarget(null);
              onChangeDistance(slot.id, Number(e.target.value));
            }}
            className="vp-range"
            style={{
              '--pct': `${(slot.distance / maxGauge) * 100}%`,
              '--fill': ringColor,
            }}
          />

          <div className="vp-stack" style={{ gap: 8, marginTop: 10 }}>
            <button
              type="button"
              className="vp-btn sm block"
              style={{ padding: '6px 10px', fontSize: 11.5 }}
              onClick={() => {
                setAudioEnabled(true);
                if (shouldReduceMotion) {
                  onChangeDistance(slot.id, 42);
                } else {
                  onChangeDistance(slot.id, 210);
                  setTimeout(() => setSimTarget(42), 60);
                }
              }}
            >
              <Play size={13} aria-hidden="true" />
              <span style={{ fontVariantNumeric: 'tabular-nums' }}>Simulasi Mundur + Beep (210→42 cm)</span>
            </button>

            <div className="vp-row wrap" style={{ gap: 6 }}>
              {[
                { cm: 18, label: '18 cm Bahaya', activeTone: 'danger' },
                { cm: 48, label: '48 cm Ideal', activeTone: 'free' },
                { cm: 160, label: '160 cm Menonjol', activeTone: 'warn' },
                { cm: 240, label: '240 cm Kosong', activeTone: '' },
              ].map((preset) => {
                const isNear = Math.abs(slot.distance - preset.cm) <= 4;
                return (
                  <button
                    key={preset.cm}
                    type="button"
                    className={`vp-btn sm ${isNear ? (preset.activeTone === 'danger' ? 'danger' : preset.activeTone === 'free' ? 'green' : 'gold') : ''}`}
                    style={{
                      flex: '1 1 calc(50% - 6px)',
                      padding: '5px 8px',
                      fontSize: 11,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                    onClick={() => {
                      if (preset.cm <= 25) setAudioEnabled(true);
                      triggerDistancePreset(preset.cm);
                    }}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Kartu Spesifikasi Detail Kendaraan & Simulasi Keluar/Masuk Halus
// ---------------------------------------------------------------------------
export function VehicleSpecShowroom({ slot, now, onTriggerExit, onTriggerArrive }) {
  const modelName =
    slot.session?.model ||
    slot.assigned?.vehicles?.[0]?.model ||
    (slot.kind === 'moto' ? 'Honda Vario 160' : 'Toyota Corolla Cross');
  const spec = getVehicleSpec(modelName, slot.kind, slot.distance);
  const plate = slot.session?.plate || slot.assigned?.vehicles?.[0]?.plate || null;

  const ptBadge =
    spec.powertrain === 'EV'
      ? { label: 'BEV • Listrik Murni', cls: 'free', Icon: Zap }
      : spec.powertrain === 'HEV'
      ? { label: 'HEV • Hybrid', cls: 'occupied', Icon: Leaf }
      : { label: 'ICE • Bensin/Diesel', cls: '', Icon: Fuel };
  const PtIcon = ptBadge.Icon;

  return (
    <div className="vp-card">
      <div className="vp-card-head" style={{ marginBottom: 10 }}>
        <div>
          <h3 className="vp-card-title">Vehicle &amp; Live Camera Inspector</h3>
          <p className="vp-card-sub">
            Spesifikasi fisik kendaraan &amp; kamera Slot <b>{slot.id}</b>
          </p>
        </div>
        <span className={`vp-chip ${ptBadge.cls}`}>
          <PtIcon size={13} aria-hidden="true" />
          <span>{ptBadge.label}</span>
        </span>
      </div>

      <CctvFeed
        title={`ZONE ${slot.zone} • SLOT ${slot.id}`}
        plate={plate ? `${plate}${slot.session ? '' : ' (OUTSIDE)'}` : 'SLOT EMPTY'}
        slotId={slot.id}
        now={now}
      />

      {/* Detail Spesifikasi Kendaraan */}
      <div
        style={{
          marginTop: 12,
          padding: '10px 12px',
          background: '#f8fafc',
          borderRadius: 14,
          border: '1px solid var(--vp-line-2)',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        <div className="vp-between" style={{ marginBottom: 4, flexWrap: 'wrap', gap: 6 }}>
          <b style={{ fontSize: 15 }}>{spec.model}</b>
          {plate && <Plate>{plate}</Plate>}
        </div>
        <div className="vp-tiny vp-muted" style={{ marginBottom: 8 }}>
          {spec.category} • {spec.engine}
        </div>

        <div className="vp-kv" style={{ padding: '5px 0', fontSize: 12.5 }}>
          <span className="vp-muted">Dimensi Kendaraan (P×L×T):</span>
          <b>
            {(spec.lengthCm / 100).toFixed(2)}m × {(spec.widthCm / 100).toFixed(2)}m × {(spec.heightCm / 100).toFixed(2)}m
          </b>
        </div>
        <div className="vp-kv" style={{ padding: '5px 0', fontSize: 12.5 }}>
          <span className="vp-muted">Tinggi Bumper (Target Sensor):</span>
          <b>{spec.bumperHeightCm} cm dari lantai</b>
        </div>
        <div className="vp-kv" style={{ padding: '5px 0', fontSize: 12.5 }}>
          <span className="vp-muted">Sisa Ruang Depan &amp; Samping:</span>
          <b style={{ color: spec.protruding ? '#DC2626' : '#047857' }}>
            {spec.protruding ? `Menonjol ${Math.abs(spec.frontMarginCm)} cm` : `Depan +${spec.frontMarginCm} cm • Samping +${spec.sideMarginCm} cm`}
          </b>
        </div>
        <div className="vp-kv" style={{ padding: '5px 0', fontSize: 12.5 }}>
          <span className="vp-muted">Emisi Gas Buang (Basement):</span>
          <b>{spec.coEmission}</b>
        </div>
      </div>

      {/* Tombol Aksi Interaktif: Simulasikan Keluar atau Masuk */}
      <div style={{ marginTop: 12 }}>
        {slot.session && slot.session.phase === 'parked' ? (
          <button
            type="button"
            className="vp-btn dark block"
            onClick={() => onTriggerExit && onTriggerExit(slot.session)}
          >
            <LogOut size={15} aria-hidden="true" />
            <span>Simulasikan {slot.session.plate} Keluar → Gate B</span>
          </button>
        ) : (
          <button
            type="button"
            className="vp-btn gold block"
            onClick={() => onTriggerArrive && onTriggerArrive(slot)}
          >
            <LogIn size={15} aria-hidden="true" />
            <span>Simulasikan Kendaraan Masuk → Slot {slot.id}</span>
          </button>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Grafik Jam Sibuk Apartemen (Today's Peak Occupancy)
// ---------------------------------------------------------------------------
const SAMPLE_HOURS = [6, 8, 10, 12, 14, 16, 18, 20, 22];

export function PeakOccupancyChart({ profile }) {
  return (
    <div>
      <svg className="vp-chart" viewBox="0 0 324 132" aria-label="Grafik okupansi parkir per jam">
        {[25, 55, 85].map((y) => (
          <line key={y} x1="26" y1={y} x2="316" y2={y} stroke="#eef1f5" strokeWidth="1" />
        ))}
        <text x="2" y="28" fontSize="8.5" fill="#475569">100%</text>
        <text x="6" y="58" fontSize="8.5" fill="#475569">50%</text>
        <text x="12" y="88" fontSize="8.5" fill="#475569">0%</text>

        {SAMPLE_HOURS.map((h, i) => {
          const pct = profile.car[h] || 40;
          const barH = Math.max(8, (pct / 100) * 68);
          const x = 34 + i * 31;
          const y = 90 - barH;
          const isPeak = pct >= 80;
          const isCurrent = Math.abs(profile.hour - h) <= 1;
          const fill = isPeak ? '#D97706' : '#059669';
          return (
            <g key={h}>
              <rect
                x={x}
                y={y}
                width="16"
                height={barH}
                rx="4"
                fill={fill}
                opacity={isCurrent ? 1 : 0.85}
                stroke={isCurrent ? '#0f172a' : 'none'}
                strokeWidth="1.5"
              />
              <text x={x + 8} y="106" textAnchor="middle" fontSize="7.5" fill="#334155" fontWeight={isCurrent ? '700' : '500'}>
                {String(h).padStart(2, '0')}:00
              </text>
              <text x={x + 8} y={y - 4} textAnchor="middle" fontSize="8" fill="#475569">
                {pct}%
              </text>
            </g>
          );
        })}
      </svg>

      <div className="vp-stack" style={{ gap: 6, marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>
        <div className="vp-between vp-tiny" style={{ flexWrap: 'wrap' }}>
          <span className="vp-muted inline-flex items-center gap-1.5">
            <Flame size={13} color="#D97706" aria-hidden="true" />
            <span>Jam Puncak Penghuni Pulang:</span>
          </span>
          <b style={{ color: '#78350f' }}>18:00 – 21:00 (~92% Terisi)</b>
        </div>
        <div className="vp-between vp-tiny" style={{ flexWrap: 'wrap' }}>
          <span className="vp-muted inline-flex items-center gap-1.5">
            <CheckCircle2 size={13} color="#047857" aria-hidden="true" />
            <span>Waktu Terbaik Tamu Berkunjung:</span>
          </span>
          <b style={{ color: '#047857' }}>09:00 – 15:00 (&gt;55% Kosong)</b>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Grafik Pendapatan Apartemen 12 Bulan (Stacked: Subscription + Visitor/Booking + EV)
// ---------------------------------------------------------------------------
export function RevenueChart({ series = [], breakdown = null }) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const stacked = useMemo(
    () =>
      (series || []).map((d) => {
        const subs = Math.max(0, Number(d.subs || 0));
        let ev = 0;
        let visitorBooking = 0;

        if (d.ev != null || d.booking != null) {
          ev = Math.max(0, Number(d.ev || 0));
          visitorBooking = Math.max(0, Number(d.visitor || 0) + Number(d.booking || 0));
        } else if (d.current && breakdown?.monthly) {
          ev = Math.max(0, Number(breakdown.monthly.ev || 0));
          visitorBooking = Math.max(
            0,
            Number(breakdown.monthly.visitor || 0) + Number(breakdown.monthly.booking || 0)
          );
        } else {
          const rawVis = Math.max(0, Number(d.visitor || 0));
          ev = Math.round(rawVis * 0.09);
          visitorBooking = Math.max(0, rawVis - ev);
        }

        const total = subs + visitorBooking + ev;
        return { ...d, subs, visitorBooking, ev, total };
      }),
    [series, breakdown]
  );

  const maxVal = Math.max(...stacked.map((d) => d.total), 1);
  const chartH = 118;
  const baseY = 144;
  const startX = 48;
  const stepX = 25;

  const activeIndex = hoveredIdx !== null ? hoveredIdx : stacked.length > 0 ? stacked.length - 1 : null;
  const activePoint = activeIndex !== null ? stacked[activeIndex] : null;

  const totalLinePts = stacked
    .map((d, i) => {
      const x = startX + i * stepX + 7;
      const y = baseY - (d.total / maxVal) * chartH;
      return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');

  return (
    <div style={{ minWidth: 0 }}>
      {/* Legenda Colorblind-safe: Shape + Warna + Teks */}
      <div className="vp-row wrap vp-tiny" style={{ gap: 12, marginBottom: 8 }}>
        <span className="inline-flex items-center gap-1.5">
          <svg width="11" height="11" viewBox="0 0 11 11" aria-hidden="true">
            <rect x="1" y="1" width="9" height="9" rx="1.5" fill="#1E293B" />
          </svg>
          <span>Langganan Penghuni</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="11" height="11" viewBox="0 0 11 11" aria-hidden="true">
            <circle cx="5.5" cy="5.5" r="4.5" fill="#059669" />
          </svg>
          <span>Visitor &amp; Reservasi</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="11" height="11" viewBox="0 0 11 11" aria-hidden="true">
            <polygon points="5.5,0.5 10.5,5.5 5.5,10.5 0.5,5.5" fill="#C9A227" />
          </svg>
          <span>EV Charging</span>
        </span>
      </div>

      {/* Tooltip Interaktif (terjepit aman di dalam kartu, bebas overflow 360px) */}
      <AnimatePresence mode="wait" initial={false}>
        {activePoint && (
          <motion.div
            key={activePoint.label}
            initial={shouldReduceMotion ? false : { opacity: 0, y: -3 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -3 }}
            transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.14 }}
            style={{
              background: '#f8fafc',
              border: '1px solid var(--vp-line-2)',
              borderRadius: 12,
              padding: '8px 10px',
              marginBottom: 8,
              fontSize: 11.5,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <div className="vp-between" style={{ marginBottom: 4, flexWrap: 'wrap', gap: 6 }}>
              <b style={{ color: '#0f172a' }}>
                {activePoint.label} {activePoint.current ? '(Bulan Berjalan)' : ''}
              </b>
              <b style={{ color: '#047857' }}>Total: {rupiah(activePoint.total)}</b>
            </div>
            <div className="vp-row wrap vp-tiny" style={{ gap: 10, color: '#334155' }}>
              <span>Langganan: <b>{rupiah(activePoint.subs)}</b></span>
              <span>Visitor/Booking: <b>{rupiah(activePoint.visitorBooking)}</b></span>
              <span>EV: <b>{rupiah(activePoint.ev)}</b></span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <svg
        className="vp-chart"
        viewBox="0 0 360 172"
        role="img"
        aria-label="Grafik pendapatan bulanan bertumpuk 12 bulan untuk langganan, tamu, dan EV"
      >
        {[26, 65, 104, 144].map((y) => (
          <line key={y} x1="44" y1={y} x2="350" y2={y} stroke="#eef1f5" strokeWidth="1" />
        ))}
        <text x="40" y="30" textAnchor="end" fontSize="8.5" fill="#475569" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {rupiahShort(maxVal)}
        </text>
        <text x="40" y="88" textAnchor="end" fontSize="8.5" fill="#475569" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {rupiahShort(maxVal / 2)}
        </text>
        <text x="40" y="147" textAnchor="end" fontSize="8.5" fill="#475569">0</text>

        {stacked.map((d, i) => {
          const x = startX + i * stepX;
          const hSub = Math.max(0, (d.subs / maxVal) * chartH);
          const hVis = Math.max(0, (d.visitorBooking / maxVal) * chartH);
          const hEv = Math.max(0, (d.ev / maxVal) * chartH);

          const ySub = baseY - hSub;
          const yVis = ySub - hVis;
          const yEv = yVis - hEv;
          const isFocused = activeIndex === i;

          return (
            <g
              key={d.label}
              tabIndex={0}
              role="button"
              aria-label={`${d.label}: Total ${rupiah(d.total)}, Langganan ${rupiah(d.subs)}, Visitor dan Reservasi ${rupiah(d.visitorBooking)}, EV ${rupiah(d.ev)}`}
              style={{ cursor: 'pointer', outline: 'none' }}
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
              onFocus={() => setHoveredIdx(i)}
              onBlur={() => setHoveredIdx(null)}
              onClick={() => setHoveredIdx(i)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setHoveredIdx(i);
                }
              }}
            >
              {isFocused && (
                <rect x={x - 3} y="22" width="20" height="124" rx="4" fill="rgba(15,23,42,0.06)" />
              )}
              <rect x={x} y={ySub} width="14" height={hSub} rx="1.5" fill="#1E293B" />
              <rect x={x} y={yVis} width="14" height={hVis} rx="1.5" fill="#059669" />
              <rect x={x} y={yEv} width="14" height={hEv} rx="1.5" fill="#C9A227" />
              <text
                x={x + 7}
                y="162"
                textAnchor="middle"
                fontSize="8.5"
                fill={isFocused ? '#0f172a' : '#475569'}
                fontWeight={d.current || isFocused ? '800' : '500'}
              >
                {d.label}
              </text>
            </g>
          );
        })}

        {stacked.length > 1 && (
          <path d={totalLinePts} fill="none" stroke="#0f172a" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.5" />
        )}
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Grafik Proyeksi Break-Even ROI 36 Bulan (Cumulative Cost vs Cumulative Benefit)
// ---------------------------------------------------------------------------
export function RoiBreakEvenChart({ roiTimeline }) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const timeline = useMemo(() => roiTimeline?.timeline || [], [roiTimeline]);
  const [selectedMonth, setSelectedMonth] = useState(null);

  if (!timeline.length) {
    return (
      <div className="vp-card" style={{ marginTop: 14 }}>
        <p className="vp-small vp-muted">Data proyeksi ROI belum tersedia.</p>
      </div>
    );
  }

  const maxMonth = timeline[timeline.length - 1]?.month ?? 36;
  const bepMonth = roiTimeline?.bepMonth ?? null;
  const paybackMonths = roiTimeline?.paybackMonths ?? null;
  const defaultFocusMonth =
    bepMonth != null && bepMonth <= maxMonth ? bepMonth : Math.min(12, maxMonth);
  const activeMonth = selectedMonth !== null ? Math.max(0, Math.min(maxMonth, selectedMonth)) : defaultFocusMonth;
  const activePoint = timeline[activeMonth] || timeline[0];

  const padL = 56;
  const padR = 16;
  const padT = 28;
  const padB = 34;
  const viewW = 460;
  const viewH = 220;
  const plotW = viewW - padL - padR;
  const plotH = viewH - padT - padB;

  const maxVal = Math.max(
    ...timeline.map((p) => Math.max(p.cumulativeCost || 0, p.cumulativeBenefit || 0)),
    1
  );

  const xOf = (m) => padL + (m / Math.max(1, maxMonth)) * plotW;
  const yOf = (val) => padT + plotH - (Math.max(0, val) / maxVal) * plotH;

  const costPath = timeline
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.month).toFixed(1)} ${yOf(p.cumulativeCost).toFixed(1)}`)
    .join(' ');
  const benefitPath = timeline
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.month).toFixed(1)} ${yOf(p.cumulativeBenefit).toFixed(1)}`)
    .join(' ');
  const benefitArea = `${benefitPath} L ${xOf(maxMonth).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${xOf(0).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  const hasBep = bepMonth != null && bepMonth <= maxMonth;
  const exactBepM = paybackMonths != null && paybackMonths <= maxMonth ? paybackMonths : bepMonth;
  const bepX = hasBep ? xOf(exactBepM) : null;
  const bepVal = hasBep && roiTimeline?.benefit ? roiTimeline.benefit * exactBepM : timeline[bepMonth || 0]?.cumulativeBenefit;
  const bepY = hasBep ? yOf(bepVal) : null;

  const quickCheckpoints = Array.from(
    new Set([0, 12, ...(hasBep ? [bepMonth] : []), 24, maxMonth])
  ).sort((a, b) => a - b);

  return (
    <div style={{ marginTop: 16 }}>
      <div className="vp-between" style={{ marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h3 className="vp-card-title" style={{ fontSize: 15 }}>
            Kurva Titik Impas Investasi (ROI Break-Even 36 Bulan)
          </h3>
          <p className="vp-card-sub">
            Perbandingan Biaya Kumulatif (CAPEX + OPEX) vs Manfaat Kumulatif
          </p>
        </div>
        {hasBep ? (
          <span className="vp-chip occupied" style={{ fontVariantNumeric: 'tabular-nums' }}>
            <Target size={13} aria-hidden="true" />
            <span>BEP Bulan ke-{paybackMonths ?? bepMonth}</span>
          </span>
        ) : (
          <span className="vp-chip warn">
            <AlertTriangle size={13} aria-hidden="true" />
            <span>BEP &gt; {maxMonth} Bulan</span>
          </span>
        )}
      </div>

      {/* Legenda Colorblind-safe */}
      <div className="vp-row wrap vp-tiny" style={{ gap: 14, marginBottom: 8 }}>
        <span className="inline-flex items-center gap-1.5">
          <svg width="18" height="10" viewBox="0 0 18 10" aria-hidden="true">
            <line x1="0" y1="5" x2="18" y2="5" stroke="#DC2626" strokeWidth="2.2" strokeDasharray="4 3" />
            <rect x="6" y="2" width="6" height="6" fill="#DC2626" />
          </svg>
          <span>Biaya Kumulatif (CAPEX + OPEX)</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="18" height="10" viewBox="0 0 18 10" aria-hidden="true">
            <line x1="0" y1="5" x2="18" y2="5" stroke="#059669" strokeWidth="2.5" />
            <circle cx="9" cy="5" r="3.5" fill="#059669" />
          </svg>
          <span>Manfaat Kumulatif</span>
        </span>
        {hasBep && (
          <span className="inline-flex items-center gap-1.5">
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <polygon points="6,1 11,6 6,11 1,6" fill="#8A6D0B" />
            </svg>
            <span>Titik Impas (BEP)</span>
          </span>
        )}
      </div>

      {/* Interactive Tooltip Panel */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activePoint.month}
          initial={shouldReduceMotion ? false : { opacity: 0, y: -2 }}
          animate={{ opacity: 1, y: 0 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -2 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.12 }}
          style={{
            background: '#f8fafc',
            border: '1px solid var(--vp-line-2)',
            borderRadius: 12,
            padding: '8px 12px',
            marginBottom: 8,
            fontVariantNumeric: 'tabular-nums',
            fontSize: 12,
          }}
        >
          <div className="vp-between" style={{ flexWrap: 'wrap', gap: 8, marginBottom: 4 }}>
            <b style={{ color: '#0f172a' }}>
              Proyeksi Bulan ke-{activePoint.month}
              {hasBep && activePoint.month === bepMonth ? ' (Titik Impas / BEP)' : ''}
            </b>
            <span
              className={`vp-chip ${activePoint.netCashflow >= 0 ? 'free' : 'warn'}`}
              style={{ padding: '2px 8px', fontSize: 11 }}
            >
              {activePoint.netCashflow >= 0 ? (
                <TrendingUp size={12} aria-hidden="true" />
              ) : (
                <TrendingDown size={12} aria-hidden="true" />
              )}
              <span>
                Net: {activePoint.netCashflow >= 0 ? '+' : ''}
                {rupiahShort(activePoint.netCashflow)}
              </span>
            </span>
          </div>
          <div className="vp-row wrap vp-tiny" style={{ gap: 14, color: '#334155' }}>
            <span>
              Biaya (CAPEX+OPEX): <b style={{ color: '#DC2626' }}>{rupiahShort(activePoint.cumulativeCost)}</b>
            </span>
            <span>
              Manfaat Kumulatif: <b style={{ color: '#047857' }}>{rupiahShort(activePoint.cumulativeBenefit)}</b>
            </span>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* SVG Break-Even Chart */}
      <div
        role="region"
        tabIndex={0}
        aria-label={`Grafik ROI Break-Even 36 bulan. Gunakan panah kiri dan kanan untuk melihat detail bulan ke-${activeMonth}.`}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            setSelectedMonth((m) => Math.min(maxMonth, (m ?? defaultFocusMonth) + 1));
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            setSelectedMonth((m) => Math.max(0, (m ?? defaultFocusMonth) - 1));
          }
        }}
        style={{ outline: 'none' }}
      >
        <svg className="vp-chart" viewBox={`0 0 ${viewW} ${viewH}`}>
          <defs>
            <linearGradient id="roiBenefitGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#059669" stopOpacity="0.22" />
              <stop offset="1" stopColor="#059669" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal Y gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const val = maxVal * ratio;
            const y = yOf(val);
            return (
              <g key={ratio}>
                <line x1={padL} y1={y} x2={viewW - padR} y2={y} stroke="#eef1f5" strokeWidth="1" />
                <text
                  x={padL - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill="#475569"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {ratio === 0 ? '0' : rupiahShort(val)}
                </text>
              </g>
            );
          })}

          {/* X-axis labels */}
          {[0, 6, 12, 18, 24, 30, 36]
            .filter((m) => m <= maxMonth)
            .map((m) => (
              <g key={`x-${m}`}>
                <line x1={xOf(m)} y1={padT + plotH} x2={xOf(m)} y2={padT + plotH + 4} stroke="#94a3b8" strokeWidth="1" />
                <text x={xOf(m)} y={viewH - 10} textAnchor="middle" fontSize="9.5" fill="#475569">
                  Bln {m}
                </text>
              </g>
            ))}

          {/* Area & Benefit Curve */}
          <path d={benefitArea} fill="url(#roiBenefitGrad)" />
          <path d={benefitPath} fill="none" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" />

          {/* Cost Curve (CAPEX + OPEX) */}
          <path d={costPath} fill="none" stroke="#DC2626" strokeWidth="2.2" strokeDasharray="6 4" />

          {/* Vertical BEP / Titik Impas Marker */}
          {hasBep && bepX !== null && bepY !== null && (
            <g>
              <line
                x1={bepX}
                y1={padT}
                x2={bepX}
                y2={padT + plotH}
                stroke="#8A6D0B"
                strokeWidth="1.8"
                strokeDasharray="4 3"
              />
              <polygon
                points={`${bepX},${bepY - 6} ${bepX + 6},${bepY} ${bepX},${bepY + 6} ${bepX - 6},${bepY}`}
                fill="#E2BD45"
                stroke="#78350F"
                strokeWidth="1.8"
              />
              {(() => {
                const labelW = 92;
                const clampedX = Math.max(padL + labelW / 2, Math.min(viewW - padR - labelW / 2, bepX));
                return (
                  <g transform={`translate(${clampedX}, ${padT - 12})`}>
                    <rect x={-labelW / 2} y="-10" width={labelW} height="18" rx="9" fill="#0f172a" />
                    <text x="0" y="2.5" textAnchor="middle" fontSize="9" fontWeight="800" fill="#E2BD45">
                      BEP • Bln {paybackMonths ?? bepMonth}
                    </text>
                  </g>
                );
              })()}
            </g>
          )}

          {/* Active scrubbed vertical crosshair + markers */}
          <line
            x1={xOf(activePoint.month)}
            y1={padT}
            x2={xOf(activePoint.month)}
            y2={padT + plotH}
            stroke="#0f172a"
            strokeWidth="1"
            opacity="0.35"
          />
          <rect
            x={xOf(activePoint.month) - 4}
            y={yOf(activePoint.cumulativeCost) - 4}
            width="8"
            height="8"
            rx="1"
            fill="#DC2626"
            stroke="#fff"
            strokeWidth="1.5"
          />
          <circle
            cx={xOf(activePoint.month)}
            cy={yOf(activePoint.cumulativeBenefit)}
            r="4.5"
            fill="#059669"
            stroke="#fff"
            strokeWidth="1.5"
          />

          {/* Interactive Hover / Tap Hit Columns */}
          {timeline.map((p) => {
            const colW = plotW / Math.max(1, timeline.length - 1);
            return (
              <rect
                key={`hit-${p.month}`}
                x={Math.max(padL, xOf(p.month) - colW / 2)}
                y={padT}
                width={colW}
                height={plotH}
                fill="transparent"
                style={{ cursor: 'crosshair' }}
                onMouseEnter={() => setSelectedMonth(p.month)}
                onClick={() => setSelectedMonth(p.month)}
              />
            );
          })}
        </svg>
      </div>

      {/* Quick checkpoint scrubber buttons (ramah layar sentuh 360px) */}
      <div className="vp-row wrap" style={{ gap: 6, marginTop: 6 }}>
        {quickCheckpoints.map((m) => (
          <button
            key={`ckpt-${m}`}
            type="button"
            className={`vp-btn sm ${activeMonth === m ? 'dark' : ''}`}
            style={{ padding: '4px 10px', fontSize: 11, fontVariantNumeric: 'tabular-nums' }}
            onClick={() => setSelectedMonth(m)}
          >
            {hasBep && m === bepMonth ? `BEP (Bln ${m})` : `Bln ${m}`}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Kamera CCTV Live + ANPR Overlay
// ---------------------------------------------------------------------------
export function CctvFeed({ title = 'LIVE CCTV • ZONE A', plate = 'B 1240 VLR', slotId = 'A17', now, photo = '/assets/bg-white-interior.jpg' }) {
  return (
    <div className="vp-cam">
      <Image
        src={photo}
        alt={title}
        fill
        sizes="(max-width: 768px) 100vw, 420px"
        unoptimized
      />
      <div className="scan" />
      <div className="tag">
        <span className="rec" />
        <span>{title}</span>
      </div>
      <div className="ts" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {now ? clockSec(now) : 'LIVE'} • CAM-B1
      </div>
      <div className="box" style={{ left: '26%', top: '28%', width: '46%', height: '42%' }} />
      {plate && (
        <div className="anpr" style={{ fontVariantNumeric: 'tabular-nums' }}>
          ANPR: {plate} {slotId ? `• ${slotId}` : ''}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Smart EV Charging Queue & Billing kWh (Khusus Slot B01–B04)
// ---------------------------------------------------------------------------
export function EvChargingPanel({ evData, onAssignQueue, onAddQueue, onCheckoutEv, onSelectSlot }) {
  return (
    <div className="vp-card">
      <div className="vp-card-head" style={{ marginBottom: 10 }}>
        <div>
          <h3 className="vp-card-title inline-flex items-center gap-1.5">
            <Zap size={16} color="#059669" aria-hidden="true" />
            <span>Smart EV Charging &amp; Billing kWh (B01–B04)</span>
          </h3>
          <p className="vp-card-sub">
            Monitoring baterai (SoC %), tagihan kWh, denda <i>Idle Overstay</i>, &amp; antrean EV
          </p>
        </div>
        <span className="vp-chip free" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {evData.freeCount}/4 Charger Kosong
        </span>
      </div>

      <div className="vp-stack" style={{ gap: 10 }}>
        {evData.stations.map((st) => {
          const barClass =
            st.status === 'IDLE_OVERSTAY' ? 'danger' : st.status === 'FULL' ? 'warn' : '';
          return (
            <div
              key={st.id}
              role={onSelectSlot ? 'button' : undefined}
              tabIndex={onSelectSlot ? 0 : undefined}
              onClick={() => onSelectSlot && onSelectSlot(st.id)}
              onKeyDown={(e) => {
                if (onSelectSlot && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  onSelectSlot(st.id);
                }
              }}
              style={{
                border: '1px solid var(--vp-line)',
                borderRadius: 14,
                padding: '10px 12px',
                background: st.status === 'IDLE_OVERSTAY' ? '#fff8f8' : '#fafbfc',
                cursor: onSelectSlot ? 'pointer' : 'default',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <div className="vp-between" style={{ marginBottom: 6, flexWrap: 'wrap', gap: 6 }}>
                <span className="vp-small vp-bold">
                  {st.id} • {st.powerKw} kW ({st.id <= 'B02' ? 'DC Fast' : 'AC Type-2'})
                </span>
                {st.occupied ? (
                  <span
                    className={`vp-chip ${
                      st.status === 'IDLE_OVERSTAY'
                        ? 'danger'
                        : st.status === 'FULL'
                        ? 'warn'
                        : 'free'
                    }`}
                  >
                    {st.status === 'IDLE_OVERSTAY' ? (
                      <>
                        <AlertTriangle size={12} aria-hidden="true" />
                        <span>FULL • IDLE {st.idleMins}m</span>
                      </>
                    ) : st.status === 'FULL' ? (
                      <>
                        <CheckCircle2 size={12} aria-hidden="true" />
                        <span>100% PENUH</span>
                      </>
                    ) : (
                      <>
                        <Zap size={12} aria-hidden="true" />
                        <span>Charging {st.soc}%</span>
                      </>
                    )}
                  </span>
                ) : (
                  <span className="vp-chip">Tersedia</span>
                )}
              </div>

              {st.occupied && st.session ? (
                <>
                  <div className="vp-ev-bar" style={{ marginBottom: 6 }}>
                    <span className={barClass} style={{ width: `${st.soc}%` }} />
                  </div>
                  <div className="vp-between vp-tiny" style={{ flexWrap: 'wrap', gap: 6 }}>
                    <span>
                      <Plate>{st.session.plate}</Plate> • {st.session.model}
                    </span>
                    <b>
                      {st.kwh} kWh • {rupiah(st.totalEvBill)}
                      {st.idleFee > 0 ? ` (Termasuk Idle Fee ${rupiah(st.idleFee)})` : ''}
                    </b>
                  </div>
                  {st.status === 'IDLE_OVERSTAY' && onCheckoutEv && (
                    <button
                      type="button"
                      className="vp-btn sm danger block"
                      style={{ marginTop: 8 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onCheckoutEv(st.session);
                      }}
                    >
                      <LogOut size={14} aria-hidden="true" />
                      <span>Pindahkan / Checkout {st.session.plate} (Bebaskan Charger)</span>
                    </button>
                  )}
                </>
              ) : (
                <div className="vp-between vp-tiny vp-muted" style={{ flexWrap: 'wrap', gap: 6 }}>
                  <span>Tarif: {rupiah(st.ratePerKwh)} / kWh</span>
                  {onAssignQueue && (
                    <button
                      type="button"
                      className="vp-btn sm gold"
                      style={{ padding: '4px 10px', fontSize: 11 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onAssignQueue(st.id);
                      }}
                    >
                      <Zap size={13} aria-hidden="true" />
                      <span>Panggil Antrean EV ke {st.id}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Antrean EV Charging */}
      <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px dashed var(--vp-line)' }}>
        <div className="vp-between" style={{ marginBottom: 6, flexWrap: 'wrap', gap: 6 }}>
          <span className="vp-tiny vp-bold vp-muted" style={{ fontVariantNumeric: 'tabular-nums' }}>
            DAFTAR ANTREAN EV ({evData.queue.length} Menunggu)
          </span>
          {onAddQueue && (
            <button
              type="button"
              className="vp-btn sm"
              style={{ padding: '3px 9px', fontSize: 11 }}
              onClick={onAddQueue}
            >
              + Tambah Antrean EV
            </button>
          )}
        </div>
        {evData.queue.length === 0 ? (
          <p className="vp-tiny vp-muted">Tidak ada antrean — seluruh EV dapat langsung mengisi daya.</p>
        ) : (
          evData.queue.map((q, idx) => (
            <div
              key={q.id}
              className="vp-between vp-tiny"
              style={{ padding: '4px 0', flexWrap: 'wrap', gap: 6, fontVariantNumeric: 'tabular-nums' }}
            >
              <span>
                #{idx + 1} <Plate>{q.plate}</Plate> • {q.model}
              </span>
              <span className="vp-muted">{q.owner}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
