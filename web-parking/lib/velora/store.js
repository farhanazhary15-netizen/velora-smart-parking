'use client';
import { useSyncExternalStore, useEffect, useState } from 'react';
import { STORAGE_KEY, STATE_VERSION } from './constants';
import { createSeed } from './seed';
import { tick } from './engine';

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
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === STATE_VERSION && parsed.slots) return parsed;
    }
  } catch {
    /* abaikan state korup */
  }
  const seed = createSeed(Date.now());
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
    try {
      const next = JSON.parse(e.newValue);
      if (next?.version === STATE_VERSION) {
        state = next;
        emit();
      }
    } catch {
      /* ignore */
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
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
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
  setState(createSeed(Date.now()));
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
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(t);
  }, [interval]);
  return now;
}

// ---------------------------------------------------------------------------
// Leader election sederhana: hanya 1 tab yang menjalankan tick simulasi
// (mencegah kendaraan diproses ganda bila banyak tab terbuka).
// ---------------------------------------------------------------------------
function amLeader(now) {
  try {
    const raw = localStorage.getItem(LEADER_KEY);
    const cur = raw ? JSON.parse(raw) : null;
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
        const cur = JSON.parse(localStorage.getItem(LEADER_KEY) || 'null');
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
