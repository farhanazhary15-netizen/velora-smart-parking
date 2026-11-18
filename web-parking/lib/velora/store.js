'use client';
import { useSyncExternalStore, useEffect, useState } from 'react';
import { STORAGE_KEY, STATE_VERSION } from './constants.js';
import { createSeed } from './seed.js';
import { tick } from './engine.js';
import { safeJsonParse, sanitizeLoadedState, computeStateChecksum } from './security.js';

// ============================================================================
// STORE — state global ringan + persist localStorage + sinkron antar-tab.
// Buka Portal Penghuni & Admin di 2 jendela berdampingan: perubahan slider
// sensor di Admin langsung terlihat di Portal Penghuni (via event "storage").
// Di produksi, peran ini digantikan backend (MQTT broker + WebSocket).
// ============================================================================

const LEADER_KEY = 'velora_park_leader';
const TAB_ID = typeof window !== 'undefined' ? Math.random().toString(36).slice(2) : 'server';

let state = null;
const listeners = new Set();
let persistTimer = null;
let syncAttached = false;

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = sanitizeLoadedState(safeJsonParse(raw, null));
      if (parsed && parsed.version === STATE_VERSION && parsed.slots) {
        const expected = computeStateChecksum(parsed);
        if (!parsed.checksum || parsed.checksum !== expected) {
          // Terdeteksi manipulasi manual pada localStorage → reset ke seed aman
          const cleanSeed = createSeed(Date.now());
          cleanSeed.checksum = computeStateChecksum(cleanSeed);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanSeed));
          return cleanSeed;
        }
        return parsed;
      }
    }
  } catch {
    /* abaikan state korup */
  }
  const seed = createSeed(Date.now());
  seed.checksum = computeStateChecksum(seed);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
  } catch {
    /* quota */
  }
  return seed;
}

function emit() {
  listeners.forEach((l) => l());
}

function attachSync() {
  if (syncAttached || typeof window === 'undefined') return;
  syncAttached = true;
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY || !e.newValue) return;
    const next = sanitizeLoadedState(safeJsonParse(e.newValue, null));
    if (next?.version === STATE_VERSION && next.slots) {
      const expected = computeStateChecksum(next);
      if (!next.checksum || next.checksum !== expected) {
        const cleanSeed = createSeed(Date.now());
        cleanSeed.checksum = computeStateChecksum(cleanSeed);
        state = cleanSeed;
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanSeed));
        } catch {
          /* quota */
        }
        emit();
        return;
      }
      state = next;
      emit();
    }
  });
}

export function getState() {
  if (state === null && typeof window !== 'undefined') {
    state = load();
    attachSync();
  }
  return state;
}

function persistSoon() {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      if (state) {
        state.checksum = computeStateChecksum(state);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      }
    } catch {
      /* quota */
    }
  }, 80);
}

export function setState(updater) {
  const prev = getState();
  const next = typeof updater === 'function' ? updater(prev) : updater;
  if (!next || next === prev) return;
  state = next;
  persistSoon();
  emit();
}

/** Jalankan action engine yang mengembalikan { state, result } */
export function run(action, ...args) {
  const prev = getState();
  const out = action(prev, ...args);
  if (out && out.state) {
    setState(out.state);
    return out.result;
  }
  setState(out);
  return null;
}

export function resetDemo() {
  const cleanSeed = createSeed(Date.now());
  cleanSeed.checksum = computeStateChecksum(cleanSeed);
  setState(cleanSeed);
}

function subscribe(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

const getServerSnapshot = () => null;

/** Hook utama: mengembalikan state (null saat SSR / sebelum hydrate). */
export function useVelora() {
  return useSyncExternalStore(subscribe, getState, getServerSnapshot);
}

/** Jam yang berdetak (untuk timer durasi). null sampai ter-mount di client. */
export function useNow(interval = 1000) {
  const [now, setNow] = useState(null);
  useEffect(() => {
    const init = setTimeout(() => setNow(Date.now()), 0);
    const t = setInterval(() => setNow(Date.now()), interval);
    return () => {
      clearTimeout(init);
      clearInterval(t);
    };
  }, [interval]);
  return now;
}

// ---------------------------------------------------------------------------
// Leader election sederhana: hanya 1 tab yang menjalankan tick simulasi
// (mencegah kendaraan diproses ganda bila banyak tab terbuka).
// ---------------------------------------------------------------------------
function amLeader(now) {
  try {
    const cur = safeJsonParse(localStorage.getItem(LEADER_KEY), null);
    if (!cur || cur.id === TAB_ID || now - cur.at > 3000) {
      localStorage.setItem(LEADER_KEY, JSON.stringify({ id: TAB_ID, at: now }));
      return true;
    }
  } catch {
    return true;
  }
  return false;
}

export function useEngine() {
  useEffect(() => {
    getState();
    const t = setInterval(() => {
      const now = Date.now();
      if (!amLeader(now)) return;
      setState((s) => tick(s, now));
    }, 500);
    const release = () => {
      try {
        const cur = safeJsonParse(localStorage.getItem(LEADER_KEY), null);
        if (cur?.id === TAB_ID) localStorage.removeItem(LEADER_KEY);
      } catch {
        /* ignore */
      }
    };
    window.addEventListener('beforeunload', release);
    return () => {
      clearInterval(t);
      window.removeEventListener('beforeunload', release);
      release();
    };
  }, []);
}
