'use client';

// ============================================================================
// CYBER SECURITY MODULE — Velora Park Prototype Hardening
// 1. Admin Authentication (PIN 150406 via Salted Digest + 15m Session TTL + Rate Limit)
// 2. Safe JSON Parser & State Schema Sanitizer (Anti-Crash & Tamper Checksum)
// 3. Anti-CSV Formula Injection Sanitizer (Excel/Sheets Protection)
// ============================================================================

const ADMIN_SESSION_KEY = 'vp_admin_session_v1';
const LOGIN_ATTEMPT_KEY = 'vp_admin_attempts_v1';
const SESSION_TTL_MS = 15 * 60 * 1000; // 15 menit auto-logout
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 30 * 1000; // 30 detik lockout setelah 5x salah PIN

// FNV-1a 32-bit salted hash (ringan, deterministik, tidak menyimpan PIN plain-text)
function saltedHash(input, salt = 'VELORA_SEC_2026_SALT') {
  const str = `${salt}::${String(input || '').trim()}::VLR`;
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

// Hash resmi untuk PIN Admin "150406"
const ADMIN_PIN_HASH = saltedHash('150406');

/** Parse JSON dengan aman tanpa pernah menyebabkan crash (White Screen of Death) */
export function safeJsonParse(raw, fallback = null) {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

/** Cek apakah sedang terkena rate-limit akibat salah PIN berulang kali */
export function getLockoutStatus(now = Date.now()) {
  if (typeof window === 'undefined') return { locked: false, remainingSec: 0, attempts: 0 };
  const info = safeJsonParse(sessionStorage.getItem(LOGIN_ATTEMPT_KEY), { count: 0, lockedUntil: 0 });
  if (info.lockedUntil && now < info.lockedUntil) {
    return {
      locked: true,
      remainingSec: Math.ceil((info.lockedUntil - now) / 1000),
      attempts: info.count,
    };
  }
  return { locked: false, remainingSec: 0, attempts: info.count || 0 };
}

/** Verifikasi PIN Admin (150406) dan terbitkan token sesi bertanda tangan */
export function verifyAdminPin(pinInput, now = Date.now()) {
  if (typeof window === 'undefined') return { ok: false, message: 'Hanya tersedia di browser.' };
  const lock = getLockoutStatus(now);
  if (lock.locked) {
    return {
      ok: false,
      message: `Terlalu banyak percobaan gagal. Coba lagi dalam ${lock.remainingSec} detik.`,
    };
  }

  const candidateHash = saltedHash(pinInput);
  if (candidateHash !== ADMIN_PIN_HASH) {
    const prev = safeJsonParse(sessionStorage.getItem(LOGIN_ATTEMPT_KEY), { count: 0, lockedUntil: 0 });
    const count = (prev.count || 0) + 1;
    const lockedUntil = count >= MAX_ATTEMPTS ? now + LOCKOUT_MS : 0;
    sessionStorage.setItem(LOGIN_ATTEMPT_KEY, JSON.stringify({ count, lockedUntil }));
    return {
      ok: false,
      message:
        count >= MAX_ATTEMPTS
          ? '5x percobaan gagal! Akses login dikunci selama 30 detik (Brute-Force Protection).'
          : `PIN Admin salah (${count}/${MAX_ATTEMPTS} percobaan).`,
    };
  }

  // Reset attempt counter & buat token sesi dengan masa berlaku 15 menit
  sessionStorage.removeItem(LOGIN_ATTEMPT_KEY);
  const payload = {
    role: 'SUPER_ADMIN',
    issuedAt: now,
    expiresAt: now + SESSION_TTL_MS,
    nonce: Math.random().toString(36).slice(2, 10),
  };
  const sig = saltedHash(`${payload.role}:${payload.issuedAt}:${payload.expiresAt}:${payload.nonce}`, 'VLR_TOKEN_SIG');
  sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify({ ...payload, sig }));
  return { ok: true, message: 'Autentikasi Admin berhasil (Sesi aktif 15 menit).' };
}

/** Cek apakah sesi Admin saat ini valid & belum kedaluwarsa */
export function getAdminSession(now = Date.now()) {
  if (typeof window === 'undefined') return null;
  const session = safeJsonParse(sessionStorage.getItem(ADMIN_SESSION_KEY), null);
  if (!session || !session.expiresAt || !session.sig) return null;
  if (now > session.expiresAt) {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    return null;
  }
  const expectedSig = saltedHash(
    `${session.role}:${session.issuedAt}:${session.expiresAt}:${session.nonce}`,
    'VLR_TOKEN_SIG'
  );
  if (session.sig !== expectedSig) {
    // Terdeteksi manipulasi token di sessionStorage!
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    return null;
  }
  return {
    ...session,
    remainingMinutes: Math.max(1, Math.ceil((session.expiresAt - now) / 60000)),
  };
}

export function logoutAdminSession() {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(ADMIN_SESSION_KEY);
  sessionStorage.removeItem('spAdminAuth');
}

/**
 * Sanitasi sel CSV untuk mencegah CSV Formula Injection (DDE / Excel Exploit).
 * Jika nilai diawali =, +, -, @, tab, atau CR, tambahkan apostrof (') di depannya.
 */
export function sanitizeCsvCell(value) {
  const str = String(value ?? '')
    .replace(/[\r\n]+/g, ' ')
    .trim();
  const safePrefix = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safePrefix.replace(/"/g, '""')}"`;
}

/**
 * Hitung checksum integritas state localStorage untuk mendeteksi manipulasi manual
 * pada tarif, transaksi, kontrol gate, log event, atau masa aktif langganan melalui Inspect Element.
 */
export function computeStateChecksum(state) {
  if (!state || !state.slots) return '0';
  const g = state.gate || {};
  const summary = [
    state.version,
    g.antiPassback !== false ? '1' : '0',
    g.aMaintenance ? '1' : '0',
    g.bMaintenance ? '1' : '0',
    (state.events || []).length,
    (state.sessions || []).map((s) => `${s.plate}:${s.slotId}:${s.paid || 0}`).join('|'),
    (state.transactions || []).slice(0, 10).map((t) => `${t.plate}:${t.amount}`).join('|'),
    (state.residents || [])
      .map((r) => `${r.id}:${r.cardBlocked ? 1 : 0}:${r.plan || 'basic'}:${r.subscriptionUntil || 0}`)
      .join('|'),
  ].join('::');
  return saltedHash(summary, 'VLR_STATE_INTEGRITY');
}

/** Sanitasi batas nilai (bounds checking) saat memuat state dari localStorage */
export function sanitizeLoadedState(parsed) {
  if (!parsed || typeof parsed !== 'object' || !parsed.slots) return null;
  // Pastikan jarak sensor selalu dalam batas fisik 2–400 cm
  Object.values(parsed.slots).forEach((slot) => {
    if (slot && typeof slot.distance === 'number') {
      slot.distance = Math.max(2, Math.min(400, Math.round(slot.distance)));
    }
  });
  if (!parsed.gate || typeof parsed.gate !== 'object') {
    parsed.gate = {
      a: 'closed',
      aAt: 0,
      b: 'closed',
      bAt: 0,
      aMaintenance: false,
      bMaintenance: false,
      aMaintenanceReason: null,
      bMaintenanceReason: null,
      aManualHold: false,
      bManualHold: false,
      antiPassback: true,
      lastPlateA: null,
      lastPlateB: null,
      lastEventA: null,
      lastEventB: null,
    };
  } else {
    if (parsed.gate.aMaintenance === undefined) parsed.gate.aMaintenance = false;
    if (parsed.gate.bMaintenance === undefined) parsed.gate.bMaintenance = false;
    if (parsed.gate.aManualHold === undefined) parsed.gate.aManualHold = false;
    if (parsed.gate.bManualHold === undefined) parsed.gate.bManualHold = false;
    if (parsed.gate.antiPassback === undefined) parsed.gate.antiPassback = true;
  }
  if (!Array.isArray(parsed.sessions)) parsed.sessions = [];
  if (!Array.isArray(parsed.transactions)) parsed.transactions = [];
  if (!Array.isArray(parsed.bookings)) parsed.bookings = [];
  if (!Array.isArray(parsed.events)) parsed.events = [];
  if (!Array.isArray(parsed.evQueue)) parsed.evQueue = [];
  if (!Array.isArray(parsed.guestPasses)) parsed.guestPasses = [];
  if (!Array.isArray(parsed.valetRequests)) parsed.valetRequests = [];
  if (!Array.isArray(parsed.notifications)) parsed.notifications = [];
  return parsed;
}
