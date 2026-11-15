'use client';

// ============================================================================
// WEB AUDIO API — Parking Sensor Beep Synthesizer (0 KB Asset Overhead)
// Menghasilkan bunyi "beep... beep... BEEEEP!" layaknya sensor parkir mundur
// mobil asli menggunakan OscillatorNode bawaan browser (tanpa file MP3).
// ============================================================================

let audioCtx = null;

function getCtx() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/** Bunyikan 1 beep pendek dengan frekuensi (Hz) dan durasi (ms) tertentu */
export function playBeep(freq = 960, durationMs = 75, volume = 0.08, type = 'sine') {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationMs / 1000 + 0.015);
  } catch {
    /* ignore autoplay block */
  }
}

/**
 * Hitung parameter interval & frekuensi beep berdasarkan jarak ultrasonik (cm).
 * Mengembalikan null jika jarak aman/kosong (>140 cm) sehingga tidak berbunyi.
 */
export function beepProfileForDistance(cm, kind = 'car') {
  if (cm == null || Number.isNaN(cm)) return null;
  const maxDetect = kind === 'moto' ? 115 : 145;
  const danger = kind === 'moto' ? 12 : 25;
  const caution = kind === 'moto' ? 22 : 40;

  if (cm > maxDetect) return null;
  if (cm < danger) {
    // Sangat dekat dinding (<25 cm): alarm cepat & nada tinggi!
    return { intervalMs: 110, freq: 1380, durationMs: 85, volume: 0.11, type: 'triangle', label: 'ALARM BAHAYA (<25 cm)' };
  }
  if (cm < caution) {
    // Mulai mepet (25–40 cm): beep cepat
    return { intervalMs: 210, freq: 1140, durationMs: 75, volume: 0.09, type: 'sine', label: 'Beep Cepat (Mepet)' };
  }
  if (cm <= 80) {
    // Jarak parkir ideal dekat (40–80 cm): beep sedang
    return { intervalMs: 390, freq: 960, durationMs: 65, volume: 0.07, type: 'sine', label: 'Beep Sedang (Ideal)' };
  }
  // Baru masuk slot (80–145 cm): beep lambat
  return { intervalMs: 680, freq: 840, durationMs: 60, volume: 0.05, type: 'sine', label: 'Beep Lambat (Masuk)' };
}
