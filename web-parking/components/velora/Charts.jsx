'use client';
import React, { useState, useEffect } from 'react';
import { SLOT_STATUS_META, THRESHOLDS } from '../../lib/velora/constants';
import { clockSec, rupiah, rupiahShort } from '../../lib/velora/selectors';
import { getVehicleSpec } from '../../lib/velora/specs';
import { playBeep, beepProfileForDistance } from '../../lib/velora/audio';
import { Plate } from './ui';

// ============================================================================
// CHARTS, RADAR HUD & VEHICLE SPECIFICATION SHOWROOM
// ============================================================================

const RING_COLORS = {
  free: '#10b981',
  occupied: '#10b981',
  warn: '#f59e0b',
  danger: '#e5484d',
  fault: '#64748b',
};

export function RadarWidget({ slot, onChangeDistance }) {
  const [simTarget, setSimTarget] = useState(null);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [hudMode, setHudMode] = useState('cockpit'); // 'cockpit' (Tesla/BMW HUD) | 'sonar'
  const meta = SLOT_STATUS_META[slot.status] || SLOT_STATUS_META.EMPTY;
  const ringColor = RING_COLORS[meta.tone] || '#10b981';
  const t = THRESHOLDS[slot.kind] || THRESHOLDS.car;
  const maxGauge = slot.kind === 'car' ? 260 : 220;
  const pinPct = Math.min(98, Math.max(2, (slot.distance / maxGauge) * 100));
  const beepProfile = beepProfileForDistance(slot.distance, slot.kind);

  // Efek Audio Beep Sensor Parkir Mundur (Web Audio API Synthesizer - 0 KB Asset)
  useEffect(() => {
    if (!audioEnabled || !beepProfile || slot.status === 'FAULT') return;
    playBeep(beepProfile.freq, beepProfile.durationMs, beepProfile.volume, beepProfile.type);
    const timer = setInterval(() => {
      playBeep(beepProfile.freq, beepProfile.durationMs, beepProfile.volume, beepProfile.type);
    }, beepProfile.intervalMs);
    return () => clearInterval(timer);
  }, [audioEnabled, beepProfile?.intervalMs, beepProfile?.freq, slot.status]);

  // Animasi halus simulasi mobil mundur mendekati sensor ultrasonik
  useEffect(() => {
    if (simTarget === null || !onChangeDistance) return;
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
  }, [simTarget, slot.distance, slot.id, onChangeDistance]);

  let badgeLabel = 'No Wall Collision Risk';
  let badgeClass = 'solid-green';
  let subTitle = '(SAFE POSITION)';

  if (slot.status === 'TOO_CLOSE') {
    badgeLabel = '⚠️ DANGER: Wall Collision Risk (<25 cm)';
    badgeClass = 'danger';
    subTitle = '(TOO CLOSE TO WALL!)';
  } else if (slot.status === 'CAUTION') {
    badgeLabel = 'Caution: Getting Close to Wall';
    badgeClass = 'warn';
    subTitle = '(CLOSE POSITION)';
  } else if (slot.status === 'PARTIAL') {
    badgeLabel = 'Vehicle Protruding to Aisle';
    badgeClass = 'warn';
    subTitle = '(NOT FULLY INSIDE)';
  } else if (slot.status === 'EMPTY') {
    badgeLabel = 'Slot Clear • Ready for Parking';
    badgeClass = 'free';
    subTitle = '(SLOT EMPTY)';
  } else if (slot.status === 'FAULT') {
    badgeLabel = 'Ultrasonic Echo Timeout';
    badgeClass = 'fault';
    subTitle = '(SENSOR ERROR)';
  }

  return (
    <div className="vp-card">
      <div className="vp-card-head" style={{ marginBottom: 6 }}>
        <div>
          <h3 className="vp-card-title">Live Ultrasonic Distance Radar</h3>
          <p className="vp-card-sub">
            Slot <b>{slot.id}</b> ({slot.kind === 'car' ? 'Mobil' : 'Motor'})
            {slot.pendingSince ? ' • Memverifikasi debounce (1,5 dtk)…' : ''}
          </p>
        </div>
        <div className="vp-row" style={{ gap: 6 }}>
          <button
            type="button"
            className={`vp-btn sm ${audioEnabled ? 'gold' : ''}`}
            style={{ padding: '4px 10px', fontSize: 11.5 }}
            onClick={() => {
              const next = !audioEnabled;
              setAudioEnabled(next);
              if (next) playBeep(960, 70, 0.08, 'sine');
            }}
            title="Aktifkan suara Beep Sensor Parkir Mundur (Web Audio API Synthesizer)"
          >
            {audioEnabled ? '🔊 Beep ON' : '🔇 Beep OFF'}
          </button>
          <span className={`vp-chip ${meta.tone}`}>
            <span className="led blink" />
            {meta.label}
          </span>
        </div>
      </div>

      {audioEnabled && (
        <div className="vp-between vp-tiny" style={{ background: '#f8fafc', padding: '5px 10px', borderRadius: 8, marginBottom: 4 }}>
          <span className="vp-muted">🎵 Web Audio Synthesizer:</span>
          <b style={{ color: slot.status === 'TOO_CLOSE' ? '#e5484d' : '#0f172a' }}>
            {beepProfile ? `${beepProfile.label} (${beepProfile.freq} Hz / ${beepProfile.intervalMs} ms)` : 'Senyap (>145 cm)'}
          </b>
        </div>
      )}

      {/* Toggle Visual Mode: 3D Cockpit HUD vs Classic Sonar */}
      <div className="vp-between" style={{ marginBottom: 6 }}>
        <div className="vp-seg" style={{ width: '100%', justifyContent: 'center' }}>
          <button
            type="button"
            style={{ flex: 1, padding: '5px 10px', fontSize: 11.5 }}
            className={hudMode === 'cockpit' ? 'active' : ''}
            onClick={() => setHudMode('cockpit')}
          >
            🚘 3D Cockpit Assist HUD
          </button>
          <button
            type="button"
            style={{ flex: 1, padding: '5px 10px', fontSize: 11.5 }}
            className={hudMode === 'sonar' ? 'active' : ''}
            onClick={() => setHudMode('sonar')}
          >
            ((•)) Sonar Wave
          </button>
        </div>
      </div>

      {hudMode === 'cockpit' ? (
        /* Mode Visual Interaktif: Tesla / BMW Park Distance Control HUD (0 KB Asset, 60fps Smooth) */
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
            <text x="130" y="17" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#e2e8f0" letterSpacing="1.2">
              DINDING BELAKANG • ULTRASONIC NODE
            </text>

            {/* Garis Panduan Lajur Mundur (Trajectory Lines) */}
            <path d="M 78 22 L 58 146" stroke="rgba(201,162,39,0.45)" strokeWidth="2" strokeDasharray="4 4" />
            <path d="M 182 22 L 202 146" stroke="rgba(201,162,39,0.45)" strokeWidth="2" strokeDasharray="4 4" />

            {/* Pita Gelombang Jarak Dinamis (Merah / Kuning / Hijau) */}
            <path
              d="M 88 28 Q 130 36 172 28"
              fill="none"
              stroke="#ef4444"
              strokeWidth="4"
              strokeLinecap="round"
              opacity={slot.distance < 160 ? 0.95 : 0.22}
            />
            <path
              d="M 82 42 Q 130 52 178 42"
              fill="none"
              stroke="#f59e0b"
              strokeWidth="4"
              strokeLinecap="round"
              opacity={slot.distance >= 25 && slot.distance < 160 ? 0.95 : 0.22}
            />
            <path
              d="M 76 56 Q 130 68 184 56"
              fill="none"
              stroke="#10b981"
              strokeWidth="4"
              strokeLinecap="round"
              opacity={slot.distance >= 45 && slot.distance < 175 ? 0.95 : 0.22}
            />

            {/* Siluet Kendaraan Bergeser Halus Mengikuti Jarak Sensor (cm) */}
            {(() => {
              const carOffsetY = Math.min(82, Math.max(24, 20 + (slot.distance / 240) * 68));
              const isDanger = slot.status === 'TOO_CLOSE';
              return (
                <g
                  transform={`translate(130, ${carOffsetY})`}
                  style={{ transition: 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)' }}
                >
                  {/* Efek Glow Lampu Rem saat Terlalu Dekat */}
                  {isDanger && (
                    <ellipse cx="0" cy="0" rx="54" ry="12" fill="rgba(239,68,68,0.42)" />
                  )}
                  {/* Bodi Belakang Mobil */}
                  <rect
                    x="-44"
                    y="0"
                    width="88"
                    height="78"
                    rx="16"
                    fill="#f8fafc"
                    stroke={isDanger ? '#ef4444' : '#c9a227'}
                    strokeWidth="2.4"
                  />
                  {/* Kaca Belakang & Atap */}
                  <path d="M -34 14 L 34 14 L 30 34 L -30 34 Z" fill="#0f172a" />
                  <rect x="-32" y="36" width="64" height="34" rx="8" fill="#e2e8f0" />
                  {/* Lampu Rem Kiri & Kanan */}
                  <rect x="-38" y="1.5" width="18" height="5" rx="2" fill="#ef4444" />
                  <rect x="20" y="1.5" width="18" height="5" rx="2" fill="#ef4444" />
                  {/* 4 Titik Sensor Parkir di Bumper Belakang */}
                  {[-28, -10, 10, 28].map((sx) => (
                    <circle key={sx} cx={sx} cy="2" r="2.2" fill={ringColor} />
                  ))}
                </g>
              );
            })()}
          </svg>
        </div>
      ) : (
        /* Ilustrasi Gelombang Sonar Konsentris */
        <div className={`vp-radar ${slot.status === 'EMPTY' ? 'idle' : ''}`} style={{ '--ring': ringColor }}>
          <svg viewBox="0 0 260 140" width="100%" height="145" aria-hidden="true">
            {[32, 52, 72, 92].map((r, i) => (
              <g key={r} opacity={1 - i * 0.18}>
                <path
                  d={`M ${130 - r * 0.72} ${70 - r * 0.68} A ${r} ${r} 0 0 0 ${130 - r * 0.72} ${70 + r * 0.68}`}
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <path
                  d={`M ${130 + r * 0.72} ${70 - r * 0.68} A ${r} ${r} 0 0 1 ${130 + r * 0.72} ${70 + r * 0.68}`}
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </g>
            ))}
            {[22, 38, 54].map((r, i) => (
              <g key={`v-${r}`} opacity={0.95 - i * 0.22}>
                <path
                  d={`M ${130 - r * 0.65} ${70 + r * 0.65} A ${r} ${r} 0 0 0 ${130 + r * 0.65} ${70 + r * 0.65}`}
                  fill="none"
                  stroke="#c9a227"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <path
                  d={`M ${130 - r * 0.55} ${70 - r * 0.65} A ${r} ${r} 0 0 1 ${130 + r * 0.55} ${70 - r * 0.65}`}
                  fill="none"
                  stroke={ringColor}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </g>
            ))}
            <circle cx="130" cy="70" r="9" fill={ringColor} />
            <circle cx="130" cy="70" r="16" fill={ringColor} opacity="0.2" />
          </svg>
        </div>
      )}

      {/* Angka Jarak Besar */}
      <div style={{ textAlign: 'center', marginTop: -4 }}>
        <div className="vp-big" style={{ color: slot.status === 'TOO_CLOSE' ? '#e5484d' : '#0f172a' }}>
          {slot.status === 'FAULT' ? 'ERR' : slot.distance}
          {slot.status !== 'FAULT' && <small>cm</small>}
        </div>
        <div className="vp-small vp-bold" style={{ letterSpacing: '0.06em', marginTop: 6, color: '#334155' }}>
          {subTitle}
        </div>
        <div style={{ marginTop: 10 }}>
          <span className={`vp-chip ${badgeClass}`} style={{ padding: '6px 14px', fontSize: 12.5 }}>
            {badgeLabel}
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
        <div className="vp-gauge-labels">
          <span>0 cm</span>
          <span>{t.tooClose} (Bahaya)</span>
          <span>{t.caution}–{t.ideal} (Ideal)</span>
          <span>&gt;{t.partial} (Kosong)</span>
        </div>
      </div>

      {/* Slider & Animasi Halus Parkir Mundur */}
      {onChangeDistance && (
        <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px dashed var(--vp-line)' }}>
          <div className="vp-between vp-tiny vp-muted" style={{ marginBottom: 6 }}>
            <span>Simulasi Sensor Ultrasonik ({slot.id})</span>
            <b style={{ color: 'var(--vp-ink)' }}>{slot.distance} cm</b>
          </div>
          <input
            type="range"
            min="8"
            max={maxGauge}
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
          <div className="vp-row" style={{ marginTop: 8, gap: 6 }}>
            <button
              className="vp-btn sm"
              style={{ flex: 1, padding: '5px 8px', fontSize: 11 }}
              onClick={() => {
                setAudioEnabled(true);
                onChangeDistance(slot.id, 210);
                setTimeout(() => setSimTarget(42), 60);
              }}
            >
              🎬 Mundur + Beep (210→42cm)
            </button>
            <button
              className="vp-btn sm"
              style={{ padding: '5px 8px', fontSize: 11 }}
              onClick={() => {
                setAudioEnabled(true);
                setSimTarget(18);
              }}
            >
              ⚠️ 18cm
            </button>
            <button
              className="vp-btn sm"
              style={{ padding: '5px 8px', fontSize: 11 }}
              onClick={() => setSimTarget(240)}
            >
              Kosong
            </button>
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
      ? { label: '⚡ BEV • Listrik Murni', cls: 'free' }
      : spec.powertrain === 'HEV'
      ? { label: '🌿 HEV • Hybrid', cls: 'occupied' }
      : { label: '⛽ ICE • Bensin/Diesel', cls: '' };

  return (
    <div className="vp-card">
      <div className="vp-card-head" style={{ marginBottom: 10 }}>
        <div>
          <h3 className="vp-card-title">Vehicle &amp; Live Camera Inspector</h3>
          <p className="vp-card-sub">
            Spesifikasi fisik kendaraan &amp; kamera Slot <b>{slot.id}</b>
          </p>
        </div>
        <span className={`vp-chip ${ptBadge.cls}`}>{ptBadge.label}</span>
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
        }}
      >
        <div className="vp-between" style={{ marginBottom: 4 }}>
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
          <b style={{ color: spec.protruding ? '#e5484d' : '#047857' }}>
            {spec.protruding ? `Menonjol ${Math.abs(spec.frontMarginCm)} cm!` : `Depan +${spec.frontMarginCm} cm • Kiri/Kanan +${spec.sideMarginCm} cm`}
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
            className="vp-btn dark block"
            onClick={() => onTriggerExit && onTriggerExit(slot.session)}
          >
            🚗 Simulasikan {slot.session.plate} Keluar Halus → Gate B
          </button>
        ) : (
          <button
            className="vp-btn gold block"
            onClick={() => onTriggerArrive && onTriggerArrive(slot)}
          >
            📲 Simulasikan Kendaraan Masuk → Slot {slot.id}
          </button>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Grafik Jam Sibuk Apartemen (Today's Peak Occupancy — Mockup 1)
// ---------------------------------------------------------------------------
const SAMPLE_HOURS = [6, 8, 10, 12, 14, 16, 18, 20, 22];

export function PeakOccupancyChart({ profile }) {
  return (
    <div>
      <svg className="vp-chart" viewBox="0 0 300 130" aria-label="Grafik okupansi per jam">
        {[25, 55, 85].map((y) => (
          <line key={y} x1="28" y1={y} x2="292" y2={y} stroke="#eef1f5" strokeWidth="1" />
        ))}
        <text x="4" y="28" fontSize="9" fill="#64748b">100%</text>
        <text x="8" y="58" fontSize="9" fill="#64748b">50%</text>
        <text x="14" y="88" fontSize="9" fill="#64748b">0%</text>

        {SAMPLE_HOURS.map((h, i) => {
          const pct = profile.car[h] || 40;
          const barH = Math.max(8, (pct / 100) * 68);
          const x = 36 + i * 28;
          const y = 90 - barH;
          const isPeak = pct >= 80;
          const isCurrent = Math.abs(profile.hour - h) <= 1;
          const fill = isPeak ? '#c9a227' : '#10b981';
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
              <text x={x + 8} y="106" textAnchor="middle" fontSize="9" fill="#475569" fontWeight={isCurrent ? '700' : '500'}>
                {String(h).padStart(2, '0')}:00
              </text>
              <text x={x + 8} y={y - 4} textAnchor="middle" fontSize="8.5" fill="#64748b">
                {pct}%
              </text>
            </g>
          );
        })}
      </svg>

      <div className="vp-stack" style={{ gap: 6, marginTop: 4 }}>
        <div className="vp-between vp-tiny">
          <span className="vp-muted">🔥 Jam Puncak Penghuni Pulang:</span>
          <b style={{ color: '#8a6d0b' }}>18:00 – 21:00 (~92% Terisi)</b>
        </div>
        <div className="vp-between vp-tiny">
          <span className="vp-muted">✅ Waktu Terbaik Tamu Berkunjung:</span>
          <b style={{ color: '#047857' }}>09:00 – 15:00 (&gt;55% Kosong)</b>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Grafik Pendapatan Apartemen 12 Bulan (Mockup 2)
// ---------------------------------------------------------------------------
export function RevenueChart({ series }) {
  const maxVal = Math.max(...series.map((d) => Math.max(d.subs, d.visitor)), 1);
  const chartH = 125;
  const baseY = 145;

  const linePts = series
    .map((d, i) => {
      const x = 38 + i * 25 + 7;
      const avg = (d.subs + d.visitor) / 2;
      const y = baseY - (avg / maxVal) * chartH;
      return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');

  return (
    <div>
      <div className="vp-row wrap vp-tiny" style={{ gap: 14, marginBottom: 8 }}>
        <span className="vp-row" style={{ gap: 6 }}>
          <i style={{ width: 10, height: 10, borderRadius: 99, background: '#c9a227', display: 'inline-block' }} />
          Langganan Bulanan Penghuni
        </span>
        <span className="vp-row" style={{ gap: 6 }}>
          <i style={{ width: 10, height: 10, borderRadius: 99, background: '#10b981', display: 'inline-block' }} />
          Tarif Per Jam Tamu (Visitor)
        </span>
      </div>

      <svg className="vp-chart" viewBox="0 0 345 170" aria-label="Grafik pendapatan 12 bulan">
        {[30, 68, 106, 145].map((y) => (
          <line key={y} x1="28" y1={y} x2="335" y2={y} stroke="#eef1f5" strokeWidth="1" />
        ))}
        <text x="2" y="34" fontSize="8.5" fill="#64748b">{rupiahShort(maxVal)}</text>
        <text x="2" y="90" fontSize="8.5" fill="#64748b">{rupiahShort(maxVal / 2)}</text>
        <text x="12" y="148" fontSize="8.5" fill="#64748b">0</text>

        {series.map((d, i) => {
          const x = 34 + i * 25;
          const hSub = Math.max(4, (d.subs / maxVal) * chartH);
          const hVis = Math.max(4, (d.visitor / maxVal) * chartH);
          return (
            <g key={d.label}>
              <rect x={x} y={baseY - hSub} width="7" height={hSub} rx="2" fill="#c9a227" />
              <rect x={x + 8} y={baseY - hVis} width="7" height={hVis} rx="2" fill="#10b981" />
              <text x={x + 7} y="162" textAnchor="middle" fontSize="8.5" fill="#475569" fontWeight={d.current ? '700' : '500'}>
                {d.label}
              </text>
            </g>
          );
        })}

        <path d={linePts} fill="none" stroke="#0f172a" strokeWidth="1.8" />
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Kamera CCTV Live + ANPR Overlay
// ---------------------------------------------------------------------------
export function CctvFeed({ title = 'LIVE CCTV • ZONE A', plate = 'B 1240 VLR', slotId = 'A17', now, photo = '/assets/bg-white-interior.jpg' }) {
  return (
    <div className="vp-cam">
      <img src={photo} alt={title} />
      <div className="scan" />
      <div className="tag">
        <span className="rec" />
        {title}
      </div>
      <div className="ts">{now ? clockSec(now) : 'LIVE'} • CAM-B1</div>
      <div className="box" style={{ left: '26%', top: '28%', width: '46%', height: '42%' }} />
      {plate && (
        <div className="anpr">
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
          <h3 className="vp-card-title">⚡ Smart EV Charging &amp; Billing kWh (B01–B04)</h3>
          <p className="vp-card-sub">
            Monitoring baterai (SoC %), tagihan kWh, denda <i>Idle Overstay</i>, &amp; antrean EV
          </p>
        </div>
        <span className="vp-chip free">{evData.freeCount}/4 Charger Kosong</span>
      </div>

      <div className="vp-stack" style={{ gap: 10 }}>
        {evData.stations.map((st) => {
          const barClass =
            st.status === 'IDLE_OVERSTAY' ? 'danger' : st.status === 'FULL' ? 'warn' : '';
          return (
            <div
              key={st.id}
              onClick={() => onSelectSlot && onSelectSlot(st.id)}
              style={{
                border: '1px solid var(--vp-line)',
                borderRadius: 14,
                padding: '10px 12px',
                background: st.status === 'IDLE_OVERSTAY' ? '#fff8f8' : '#fafbfc',
                cursor: 'pointer',
              }}
            >
              <div className="vp-between" style={{ marginBottom: 6 }}>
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
                    {st.status === 'IDLE_OVERSTAY'
                      ? `⚠️ FULL • IDLE ${st.idleMins}m`
                      : st.status === 'FULL'
                      ? '100% PENUH'
                      : `⚡ Charging ${st.soc}%`}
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
                  <div className="vp-between vp-tiny">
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
                      🚗 Pindahkan / Checkout {st.session.plate} (Bebaskan Charger)
                    </button>
                  )}
                </>
              ) : (
                <div className="vp-between vp-tiny vp-muted">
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
                      ⚡ Panggil Antrean EV ke {st.id}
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
        <div className="vp-between" style={{ marginBottom: 6 }}>
          <span className="vp-tiny vp-bold vp-muted">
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
            <div key={q.id} className="vp-between vp-tiny" style={{ padding: '4px 0' }}>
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
