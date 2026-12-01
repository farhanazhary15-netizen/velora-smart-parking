import { SLOTS, SLOT_MAP } from './layout.js';
import { classifyDistance, isOccupiedStatus, randomParkedDistance, emptyDistance } from './sensor.js';
import {
  ARRIVE_MS,
  DEPART_MS,
  DEBOUNCE_MS,
  GATE_OPEN_MS,
  TARIFF,
  CO_LEVEL,
  EV_STATIONS,
  EV_IDLE_GRACE_MINUTES,
  PLANS,
  SUBSCRIPTION_PERIODS,
  computePlanPeriodPrice,
} from './constants.js';
import { uid } from './seed.js';

// ============================================================================
// ENGINE — seluruh logika bisnis & simulasi (fungsi murni: state lama → state baru)
// ============================================================================

const BOOKING_GRACE_MS = 15 * 60 * 1000; // no-show → reservasi hangus
const BOOKING_EARLY_MS = 30 * 60 * 1000; // boleh check-in 30 menit lebih awal
const MAX_EVENTS = 80;

export const normPlate = (p) => String(p || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const PLATE_RE = /^[A-Z]{1,2}\d{1,4}[A-Z]{0,3}$/;

export function formatPlate(p) {
  const n = normPlate(p);
  const m = n.match(/^([A-Z]{1,2})(\d{1,4})([A-Z]{0,3})$/);
  return m ? [m[1], m[2], m[3]].filter(Boolean).join(' ') : String(p || '').toUpperCase().trim();
}

function clone(s) {
  return structuredClone(s);
}

function pushEvent(s, level, text, now) {
  s.events.unshift({ id: uid('ev'), at: now, level, text });
  if (s.events.length > MAX_EVENTS) s.events.length = MAX_EVENTS;
}

function pushNotification(s, level, title, body, now) {
  if (!Array.isArray(s.notifications)) s.notifications = [];
  s.notifications.unshift({
    id: uid('ntf'),
    at: now,
    level,
    title,
    body,
    read: false,
  });
  if (s.notifications.length > 40) s.notifications.length = 40;
}

function makeInvoiceNo(now) {
  const d = new Date(now);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const rnd = Math.floor(100 + Math.random() * 900);
  return `INV-VLR-${mm}${dd}-${rnd}`;
}

function speedOf(s) {
  return Math.max(0.25, s.sim?.speed || 1);
}

function ensureGate(s) {
  if (!s.gate || typeof s.gate !== 'object') {
    s.gate = {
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
    if (s.gate.aMaintenance === undefined) s.gate.aMaintenance = false;
    if (s.gate.bMaintenance === undefined) s.gate.bMaintenance = false;
    if (s.gate.aManualHold === undefined) s.gate.aManualHold = false;
    if (s.gate.bManualHold === undefined) s.gate.bManualHold = false;
    if (s.gate.antiPassback === undefined) s.gate.antiPassback = true;
  }
  return s.gate;
}

function recordGateEvent(s, gateKey, { plate, status, reason, at, confidence = 99.4 }) {
  const gate = ensureGate(s);
  const key = gateKey === 'b' ? 'lastEventB' : 'lastEventA';
  gate[key] = {
    plate: plate || '-',
    status,
    reason: reason || '',
    at,
    confidence,
  };
}

function generateGuestPassCode() {
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : null;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const bytes = new Uint8Array(3);
    cryptoObj.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    return `VGP-${hex}`;
  }
  const fallbackHex = (
    ((Date.now() & 0xfff) << 12) |
    (Math.floor(Math.random() * 0xfff) & 0xfff)
  )
    .toString(16)
    .toUpperCase()
    .padStart(6, '0')
    .slice(0, 6);
  return `VGP-${fallbackHex}`;
}

// ---------------------------------------------------------------------------
// Query helpers
// ---------------------------------------------------------------------------
export function findResident(s, query) {
  const q = normPlate(query);
  if (!q) return null;
  for (const r of s.residents) {
    if (normPlate(r.card) === q) return { resident: r, vehicle: r.vehicles.find((v) => v.type === 'car') || r.vehicles[0], via: 'card' };
    const v = r.vehicles.find((x) => normPlate(x.plate) === q);
    if (v) return { resident: r, vehicle: v, via: 'plate' };
  }
  return null;
}

export function sessionByPlate(s, plate) {
  const q = normPlate(plate);
  return s.sessions.find((x) => normPlate(x.plate) === q) || null;
}

export function sessionBySlot(s, slotId) {
  return s.sessions.find((x) => x.slotId === slotId) || null;
}

export function isSubscriptionActive(resident, now) {
  return !!resident && resident.subscriptionUntil && resident.subscriptionUntil > now;
}

export function activeBookingForSlot(s, slotId, now, { window = true } = {}) {
  return (
    s.bookings.find(
      (b) =>
        b.slotId === slotId &&
        (b.status === 'confirmed' || b.status === 'checked_in') &&
        (!window || (now >= b.start - BOOKING_EARLY_MS * 2 && now <= b.end))
    ) || null
  );
}

function slotAvailable(s, slotId, now, { plate = null, residentId = null } = {}) {
  const st = s.slots[slotId];
  const geo = SLOT_MAP[slotId];
  if (!st || !geo) return false;
  if (st.fault || st.status === 'FAULT') return false;
  if (isOccupiedStatus(st.status)) return false;
  if (sessionBySlot(s, slotId)) return false;
  if (st.assignedTo && st.assignedTo !== residentId) return false;
  const bk = activeBookingForSlot(s, slotId, now);
  if (bk && normPlate(bk.plate) !== normPlate(plate)) return false;
  return true;
}

export function pickSlot(s, { kind, ev = false, residentId = null, plate = null, now }) {
  const ok = (id) => slotAvailable(s, id, now, { plate, residentId });
  if (kind === 'moto') return SLOTS.find((g) => g.kind === 'moto' && ok(g.id))?.id || null;
  const zoneB = SLOTS.filter((g) => g.zone === 'B' && g.kind === 'car');
  if (ev) {
    const evSlot = zoneB.find((g) => g.special === 'ev' && ok(g.id));
    if (evSlot) return evSlot.id;
  }
  const general = zoneB.find((g) => !g.special && ok(g.id));
  if (general) return general.id;
  // overflow: slot VIP tamu Zone A (jika tidak direservasi)
  return SLOTS.find((g) => g.special === 'vip' && ok(g.id))?.id || null;
}

// ---------------------------------------------------------------------------
// Billing
// ---------------------------------------------------------------------------
export function computeFee(s, session, now) {
  if (!session) {
    return {
      fee: 0,
      minutes: 0,
      hours: 0,
      gross: 0,
      paid: 0,
      reason: '-',
      parkingFee: 0,
      evEnergyFee: 0,
      evIdleFee: 0,
      evStationName: null,
      breakdown: [],
    };
  }
  const minutes = Math.max(0, Math.round((now - session.entryAt) / 60000));
  const resident = session.residentId ? s.residents.find((r) => r.id === session.residentId) : null;
  const activeSub = session.kind === 'resident' && isSubscriptionActive(resident, now);
  const paid = session.paid || 0;

  let parkingFee = 0;
  let hours = 0;
  let parkingReason = '';
  let parkingLabel = '';

  if (activeSub) {
    hours = Math.ceil(minutes / 60);
    parkingFee = 0;
    parkingReason = 'Langganan penghuni aktif';
    parkingLabel = `Parkir Penghuni (${minutes} mnt — Langganan Aktif)`;
  } else if (minutes <= TARIFF.graceMinutes) {
    hours = 0;
    parkingFee = 0;
    parkingReason = `Grace period ${TARIFF.graceMinutes} menit`;
    parkingLabel = `Parkir (${minutes} mnt — Grace Period ${TARIFF.graceMinutes} mnt)`;
  } else {
    const t = TARIFF[session.vehicleType] || TARIFF.car;
    hours = Math.max(1, Math.ceil(minutes / 60));
    const raw = t.first + (hours - 1) * t.next;
    parkingFee = Math.min(raw, t.dailyMax * Math.ceil(hours / 24));
    parkingReason = resident
      ? 'Langganan habis — tarif tamu'
      : parkingFee < raw
      ? 'Tarif maksimal harian'
      : 'Tarif progresif tamu';
    const typeLabel = session.vehicleType === 'moto' ? 'Motor' : 'Mobil';
    parkingLabel = `Parkir ${typeLabel} (${hours} jam${parkingFee < raw ? ' • Maks Harian' : ''})`;
  }

  const evStation = session.evCharging ? EV_STATIONS[session.slotId] || null : null;
  const kwhDelivered = evStation ? Math.max(0, Number(session.kwhDelivered || 0)) : 0;
  const idleMinutes = evStation ? Math.max(0, Math.floor(Number(session.idleMinutes || 0))) : 0;
  const evEnergyFee = evStation ? Math.round(kwhDelivered * evStation.ratePerKwh) : 0;
  const evIdleFee =
    evStation && idleMinutes > EV_IDLE_GRACE_MINUTES
      ? (idleMinutes - EV_IDLE_GRACE_MINUTES) * evStation.idleFeePerMin
      : 0;
  const evStationName = evStation ? evStation.name : null;

  const breakdown = [{ label: parkingLabel, amount: parkingFee }];
  if (evStation) {
    breakdown.push({
      label: `EV Charging (${kwhDelivered.toFixed(1)} kWh × ${rupiahShort(evStation.ratePerKwh)})`,
      amount: evEnergyFee,
    });
    if (evIdleFee > 0) {
      breakdown.push({
        label: `EV Idle Fee (${idleMinutes - EV_IDLE_GRACE_MINUTES} mnt overstay × ${rupiahShort(evStation.idleFeePerMin)})`,
        amount: evIdleFee,
      });
    }
  }
  if (paid > 0) {
    breakdown.push({
      label: 'Sudah Dibayar (Extend/Deposit)',
      amount: -paid,
    });
  }

  const gross = parkingFee + evEnergyFee + evIdleFee;
  const fee = Math.max(0, gross - paid);
  const reason = evStation
    ? `${parkingReason} + EV Charging${evIdleFee > 0 ? ' & Idle Fee' : ''}`
    : parkingReason;

  return {
    fee,
    minutes,
    hours,
    gross,
    paid,
    reason,
    parkingFee,
    evEnergyFee,
    evIdleFee,
    evStationName,
    breakdown,
  };
}

// ---------------------------------------------------------------------------
// Sensor actions
// ---------------------------------------------------------------------------
function applyDistance(s, slotId, cm, now) {
  const st = s.slots[slotId];
  const geo = SLOT_MAP[slotId];
  if (!st || !geo) return;
  st.distance = Math.round(cm);
  st.fault = false;
  const next = classifyDistance(st.distance, geo.kind, false);
  if (next !== st.status) st.pendingSince = st.pendingSince ?? now;
  else st.pendingSince = null;
}

export function setDistance(state, slotId, cm, now = Date.now()) {
  const s = clone(state);
  applyDistance(s, slotId, cm, now);
  return s;
}

export function setFault(state, slotId, fault, now = Date.now()) {
  const s = clone(state);
  const st = s.slots[slotId];
  if (!st) return state;
  st.fault = !!fault;
  if (fault) {
    st.status = 'FAULT';
    st.pendingSince = null;
    pushEvent(s, 'warn', `Sensor ${slotId}: tidak ada echo (SENSOR ERROR) — teknisi perlu cek`, now);
  } else {
    st.pendingSince = now;
  }
  return s;
}

// ---------------------------------------------------------------------------
// Gate actions & Maintenance / Manual Override
// ---------------------------------------------------------------------------
export function setGateMaintenance(state, gateKey, maintenance, reason = '', now = Date.now()) {
  const key = String(gateKey || '').toLowerCase();
  if (key !== 'a' && key !== 'b') {
    return { state, result: { ok: false, message: 'Pilih gate yang valid ("a" atau "b").' } };
  }
  const s = clone(state);
  const gate = ensureGate(s);
  const maint = Boolean(maintenance);
  const maintKey = key === 'a' ? 'aMaintenance' : 'bMaintenance';
  const reasonKey = key === 'a' ? 'aMaintenanceReason' : 'bMaintenanceReason';
  const holdKey = key === 'a' ? 'aManualHold' : 'bManualHold';
  const gateName = key === 'a' ? 'Gate A (Masuk)' : 'Gate B (Keluar)';
  const cleanReason = String(reason || '').trim() || 'Perawatan teknis operator';

  gate[maintKey] = maint;
  gate[reasonKey] = maint ? cleanReason : null;

  if (maint) {
    gate[key] = 'closed';
    gate[holdKey] = false;
    if (key === 'b') gate.bOpenAt = null;
    recordGateEvent(s, key, {
      plate: 'MAINTENANCE',
      status: 'DENIED_MAINT',
      reason: cleanReason,
      at: now,
      confidence: 100,
    });
    pushEvent(s, 'danger', `[MAINTENANCE] ${gateName} masuk mode MAINTENANCE (${cleanReason}) — akses & manual override dikunci`, now);
    pushNotification(
      s,
      'warn',
      `${gateName} Maintenance Aktif`,
      `${gateName} ditutup sementara oleh operator: ${cleanReason}.`,
      now
    );
    return { state: s, result: { ok: true, message: `${gateName} dikunci dalam mode MAINTENANCE.` } };
  }

  pushEvent(s, 'success', `[NORMAL] ${gateName} selesai MAINTENANCE — beroperasi normal kembali`, now);
  pushNotification(
    s,
    'success',
    `${gateName} Kembali Normal`,
    `Mode maintenance ${gateName} telah dinonaktifkan.`,
    now
  );
  return { state: s, result: { ok: true, message: `${gateName} kembali beroperasi normal.` } };
}

export function toggleGateManual(state, gateKey, open, reason = '', now = Date.now()) {
  const key = String(gateKey || '').toLowerCase();
  if (key !== 'a' && key !== 'b') {
    return { state, result: { ok: false, message: 'Pilih gate yang valid ("a" atau "b").' } };
  }
  const s = clone(state);
  const gate = ensureGate(s);
  const maintKey = key === 'a' ? 'aMaintenance' : 'bMaintenance';
  const atKey = key === 'a' ? 'aAt' : 'bAt';
  const holdKey = key === 'a' ? 'aManualHold' : 'bManualHold';
  const gateName = key === 'a' ? 'Gate A (Masuk)' : 'Gate B (Keluar)';
  const cleanReason = String(reason || '').trim();
  const shouldOpen = Boolean(open);

  if (shouldOpen && gate[maintKey]) {
    recordGateEvent(s, key, {
      plate: 'MANUAL OVERRIDE',
      status: 'DENIED_MAINT',
      reason: gate[key === 'a' ? 'aMaintenanceReason' : 'bMaintenanceReason'] || `${gateName} sedang maintenance`,
      at: now,
      confidence: 100,
    });
    pushEvent(s, 'danger', `[MAINTENANCE] ${gateName}: Perintah buka manual ditolak — gate sedang dalam mode MAINTENANCE`, now);
    return {
      state: s,
      result: {
        ok: false,
        reasonCode: 'MAINTENANCE',
        message: `${gateName} sedang MAINTENANCE. Nonaktifkan mode maintenance terlebih dahulu sebelum membuka palang.`,
      },
    };
  }

  if (shouldOpen) {
    gate[key] = 'open';
    gate[atKey] = now;
    gate[holdKey] = true;
    if (key === 'b') gate.bOpenAt = null;
    recordGateEvent(s, key, {
      plate: 'MANUAL OPEN',
      status: 'GRANTED',
      reason: cleanReason || 'Dibuka manual oleh operator',
      at: now,
      confidence: 100,
    });
    pushEvent(s, 'warn', `[OPEN] Override Manual ${gateName}: Palang DIBUKA operator${cleanReason ? ` (${cleanReason})` : ''}`, now);
    return { state: s, result: { ok: true, message: `${gateName} dibuka secara manual.` } };
  }

  gate[key] = 'closed';
  gate[atKey] = now;
  gate[holdKey] = false;
  if (key === 'b') gate.bOpenAt = null;
  pushEvent(s, 'info', `[CLOSED] Override Manual ${gateName}: Palang DITUTUP operator${cleanReason ? ` (${cleanReason})` : ''}`, now);
  return { state: s, result: { ok: true, message: `${gateName} ditutup.` } };
}

export function tapIn(state, identifier, now = Date.now(), opts = {}) {
  const raw = String(identifier || '').trim();
  if (!raw) return { state, result: { ok: false, message: 'Masukkan Access Card / plat nomor' } };
  const s = clone(state);
  const gate = ensureGate(s);
  const match = findResident(s, raw);
  const requestedSlotId = opts.slotId || opts.targetSlotId || null;

  const previewPlate = match
    ? match.vehicle.plate
    : PLATE_RE.test(normPlate(raw))
    ? formatPlate(raw)
    : raw.toUpperCase();

  if (gate.aMaintenance) {
    gate.a = 'closed';
    recordGateEvent(s, 'a', {
      plate: previewPlate,
      status: 'DENIED_MAINT',
      reason: gate.aMaintenanceReason || 'Gate A sedang maintenance',
      at: now,
      confidence: 99.4,
    });
    pushEvent(s, 'danger', `[MAINTENANCE] GATE A MAINTENANCE: Percobaan masuk ${previewPlate} ditolak — Gate A ditutup sementara`, now);
    return {
      state: s,
      result: {
        ok: false,
        reasonCode: 'MAINTENANCE',
        message: 'GATE A SEDANG MAINTENANCE — Akses masuk ditutup sementara oleh operator.',
      },
    };
  }

  let plate;
  let kind = 'visitor';
  let resident = null;
  let vehicle = null;
  let note = '';

  if (match) {
    resident = match.resident;
    vehicle = match.vehicle;
    if (requestedSlotId && match.via === 'card' && SLOT_MAP[requestedSlotId]?.kind === 'moto') {
      const motoVeh = resident.vehicles.find((v) => v.type === 'moto');
      if (motoVeh) vehicle = motoVeh;
    }
    if (resident.cardBlocked) {
      recordGateEvent(s, 'a', {
        plate: vehicle?.plate || resident.card,
        status: 'DENIED_BLOCKED',
        reason: resident.cardBlockedReason || `Kartu ${resident.card} diblokir`,
        at: now,
        confidence: 99.4,
      });
      pushEvent(
        s,
        'danger',
        `[TERBLOKIR] KARTU DIBLOKIR: Percobaan tap kartu hilang ${resident.card} (${resident.name}) ditolak di Gate A!`,
        now
      );
      pushNotification(
        s,
        'danger',
        `Percobaan Pakai Kartu Diblokir (${resident.card})`,
        `Seseorang mencoba tap kartu akses ${resident.card} yang telah Anda blokir di Gate A. Akses ditolak otomatis.`,
        now
      );
      return {
        state: s,
        result: {
          ok: false,
          reasonCode: 'BLOCKED',
          message: `[DITOLAK] AKSES DITOLAK: Kartu ${resident.card} (${resident.name}) berstatus DIBLOKIR (Laporan Kartu Hilang)!`,
        },
      };
    }
    plate = vehicle.plate;
    kind = isSubscriptionActive(resident, now) ? 'resident' : 'visitor';
    if (kind === 'visitor') note = ' (langganan habis → tarif tamu)';
  } else {
    if (!PLATE_RE.test(normPlate(raw))) {
      recordGateEvent(s, 'a', {
        plate: raw.toUpperCase(),
        status: 'DENIED_BLOCKED',
        reason: 'Kartu / plat tidak dikenali ANPR',
        at: now,
        confidence: 99.4,
      });
      pushEvent(s, 'danger', `Gate A: "${raw}" ditolak — kartu/plat tidak dikenali ANPR`, now);
      return {
        state: s,
        result: {
          ok: false,
          reasonCode: 'INVALID_IDENTIFIER',
          message: `"${raw}" tidak dikenali. Gunakan Access Card (mis. VP-01A) atau plat nomor (mis. D 1234 ABC).`,
        },
      };
    }
    plate = formatPlate(raw);
  }

  const targetGeo = requestedSlotId ? SLOT_MAP[requestedSlotId] : null;
  if (requestedSlotId && !targetGeo) {
    return { state: s, result: { ok: false, reasonCode: 'SLOT_UNAVAILABLE', message: `Slot ${requestedSlotId} tidak ditemukan.` } };
  }

  const vehicleType = vehicle?.type || opts.vehicleType || targetGeo?.kind || 'car';
  const existing = sessionByPlate(s, plate);
  if (existing && gate.antiPassback) {
    recordGateEvent(s, 'a', {
      plate,
      status: 'DENIED_APB',
      reason: `Anti-Passback: masih tercatat di slot ${existing.slotId}`,
      at: now,
      confidence: 99.4,
    });
    pushEvent(s, 'danger', `Gate A: ${plate} ditolak — ANTI-PASSBACK (tercatat masih di dalam, slot ${existing.slotId})`, now);
    return {
      state: s,
      result: {
        ok: false,
        reasonCode: 'ANTI_PASSBACK',
        message: `Anti-Passback: ${plate} masih tercatat di dalam (slot ${existing.slotId}). Kartu tidak bisa dipakai 2x / dipinjamkan.`,
      },
    };
  }

  // Reservasi?
  let booking = s.bookings.find(
    (b) => b.status === 'confirmed' && normPlate(b.plate) === normPlate(plate) && now >= b.start - BOOKING_EARLY_MS && now <= b.end
  );
  let slotId = null;

  if (requestedSlotId) {
    if (targetGeo.kind !== vehicleType) {
      recordGateEvent(s, 'a', {
        plate,
        status: 'DENIED_BLOCKED',
        reason: `Slot ${requestedSlotId} khusus ${targetGeo.kind === 'moto' ? 'motor' : 'mobil'}`,
        at: now,
        confidence: 99.4,
      });
      return {
        state: s,
        result: {
          ok: false,
          reasonCode: 'SLOT_UNAVAILABLE',
          message: `Slot ${requestedSlotId} khusus untuk ${targetGeo.kind === 'moto' ? 'motor' : 'mobil'}.`,
        },
      };
    }
    if (!slotAvailable(s, requestedSlotId, now, { plate, residentId: resident?.id })) {
      recordGateEvent(s, 'a', {
        plate,
        status: 'DENIED_BLOCKED',
        reason: `Slot ${requestedSlotId} tidak tersedia`,
        at: now,
        confidence: 99.4,
      });
      pushEvent(s, 'warn', `Gate A: ${plate} ditahan — slot pilihan ${requestedSlotId} tidak tersedia`, now);
      return {
        state: s,
        result: {
          ok: false,
          reasonCode: 'SLOT_UNAVAILABLE',
          message: `Slot ${requestedSlotId} tidak tersedia (terisi, fault, atau dedicated penghuni/reservasi lain).`,
        },
      };
    }
    slotId = requestedSlotId;
    if (booking && booking.slotId !== requestedSlotId) booking = null;
  } else {
    if (booking && slotAvailable(s, booking.slotId, now, { plate, residentId: resident?.id })) {
      slotId = booking.slotId;
    } else booking = null;

    if (!slotId && resident && vehicleType === 'car' && resident.assignedSlot && kind === 'resident') {
      if (slotAvailable(s, resident.assignedSlot, now, { plate, residentId: resident.id })) slotId = resident.assignedSlot;
      else pushEvent(s, 'warn', `Slot dedicated ${resident.assignedSlot} milik ${resident.name} sedang terisi kendaraan lain!`, now);
    }
    if (!slotId) {
      slotId = pickSlot(s, { kind: vehicleType, ev: !!opts.ev, residentId: resident?.id, plate, now });
    }
  }

  if (!slotId) {
    recordGateEvent(s, 'a', {
      plate,
      status: 'DENIED_BLOCKED',
      reason: `Area ${vehicleType === 'moto' ? 'motor' : 'mobil'} penuh`,
      at: now,
      confidence: 99.4,
    });
    pushEvent(s, 'warn', `Gate A: ${plate} ditahan — area ${vehicleType === 'moto' ? 'motor' : 'mobil'} PENUH`, now);
    return {
      state: s,
      result: {
        ok: false,
        reasonCode: 'FULL',
        message: `Parkir ${vehicleType === 'moto' ? 'motor' : 'mobil'} PENUH. Papan informasi di ramp menampilkan "FULL".`,
      },
    };
  }

  const st = s.slots[slotId];
  const slotGeo = SLOT_MAP[slotId];
  if (st.bollard === 'up') st.bollard = 'down';
  if (booking) booking.status = 'checked_in';

  const isEvBay = slotGeo?.special === 'ev';
  const startEvCharging = Boolean(opts.evCharging || (isEvBay && opts.ev));

  const session = {
    id: uid('ses'),
    plate,
    slotId,
    kind,
    residentId: resident?.id || null,
    vehicleType,
    model: vehicle?.model || opts.model || (vehicleType === 'moto' ? 'Motor Tamu' : 'Mobil Tamu'),
    color: vehicle?.color || opts.color || randomColor(),
    ev: Boolean(opts.ev || isEvBay),
    ...(startEvCharging
      ? {
          evCharging: true,
          soc: opts.soc ?? 40,
          targetSoc: opts.targetSoc ?? 90,
          kwhDelivered: opts.kwhDelivered ?? 0,
          idleMinutes: 0,
        }
      : {}),
    entryAt: now,
    phase: 'arriving',
    phaseAt: now,
    paid: 0,
    prepaidUntil: null,
    bookingId: booking?.id || null,
  };
  s.sessions.push(session);
  gate.a = 'open';
  gate.aAt = now;
  gate.aManualHold = false;
  gate.lastPlateA = plate;
  const who = resident ? `${resident.name} (${resident.unit})` : 'Tamu';
  recordGateEvent(s, 'a', {
    plate,
    status: 'GRANTED',
    reason: `${who}${note} → Slot ${slotId}${booking ? ' (reservasi)' : ''}`,
    at: now,
    confidence: 99.4,
  });
  pushEvent(s, 'success', `Gate A: ${plate} • ${who}${note} → diarahkan ke ${slotId}${booking ? ' (reservasi)' : ''}`, now);
  return { state: s, result: { ok: true, message: `Selamat datang! ${plate} → menuju slot ${slotId}${note}`, slotId, sessionId: session.id } };
}

export function quoteExit(state, identifier, now = Date.now()) {
  const raw = String(identifier || '').trim();
  const match = findResident(state, raw);
  let session = null;
  if (match) {
    session = state.sessions.find((x) => x.residentId === match.resident.id && x.phase !== 'departing' && normPlate(x.plate) === normPlate(match.vehicle.plate))
      || state.sessions.find((x) => x.residentId === match.resident.id && x.phase !== 'departing');
  } else session = sessionByPlate(state, raw);
  if (!session) return { ok: false, message: `Tidak ada sesi parkir aktif untuk "${raw}".` };
  if (session.phase === 'arriving') return { ok: false, message: `${session.plate} belum sampai di slot.` };
  if (session.phase === 'departing') return { ok: false, message: `${session.plate} sedang menuju gate keluar.` };
  const bill = computeFee(state, session, now);
  return { ok: true, session, bill };
}

export function payAndExit(state, sessionId, method = 'QRIS', now = Date.now()) {
  const s = clone(state);
  const gate = ensureGate(s);
  const session = s.sessions.find((x) => x.id === sessionId);
  if (!session) return { state, result: { ok: false, message: 'Sesi tidak ditemukan' } };

  if (gate.bMaintenance) {
    gate.b = 'closed';
    gate.bOpenAt = null;
    recordGateEvent(s, 'b', {
      plate: session.plate,
      status: 'DENIED_MAINT',
      reason: gate.bMaintenanceReason || 'Gate B sedang maintenance',
      at: now,
      confidence: 99.4,
    });
    pushEvent(s, 'danger', `[MAINTENANCE] GATE B MAINTENANCE: Keluar ${session.plate} dari ${session.slotId} ditolak — Gate B ditutup sementara`, now);
    return {
      state: s,
      result: {
        ok: false,
        reasonCode: 'MAINTENANCE',
        message: 'GATE B SEDANG MAINTENANCE — Gunakan jalur keluar darurat / hubungi operator.',
      },
    };
  }

  const bill = computeFee(s, session, now);
  const trx = {
    id: uid('trx'),
    invoiceNo: makeInvoiceNo(now),
    plate: session.plate,
    slotId: session.slotId,
    durationText: `${bill.minutes} mnt (${bill.hours || 1} jam)`,
    amount: bill.fee,
    parkingAmount: Math.max(0, bill.parkingFee),
    evAmount: bill.evEnergyFee + bill.evIdleFee,
    evEnergyFee: bill.evEnergyFee,
    evIdleFee: bill.evIdleFee,
    breakdown: bill.breakdown,
    method,
    at: now,
    kind: session.kind === 'resident' ? 'resident' : 'visitor',
  };
  s.transactions.unshift(trx);
  if (s.transactions.length > 400) s.transactions.length = 400;
  pushNotification(
    s,
    'info',
    `E-Receipt ${trx.invoiceNo} • ${session.plate}`,
    `Checkout dari Slot ${session.slotId} (${trx.durationText}). Total: ${bill.fee > 0 ? rupiahShort(bill.fee) + ' via ' + method : 'Gratis (' + bill.reason + ')'}.`,
    now
  );
  session.phase = 'departing';
  session.phaseAt = now;
  session.exitMethod = method;
  applyDistance(s, session.slotId, emptyDistance(session.vehicleType), now);
  gate.bOpenAt = now + (DEPART_MS * 0.7) / speedOf(s);
  gate.bManualHold = false;
  gate.lastPlateB = session.plate;
  recordGateEvent(s, 'b', {
    plate: session.plate,
    status: 'PAID',
    reason: bill.fee > 0 ? `Lunas ${rupiahShort(bill.fee)} via ${method} (Slot ${session.slotId})` : `Keluar Gratis • ${bill.reason} (Slot ${session.slotId})`,
    at: now,
    confidence: 99.4,
  });
  pushEvent(
    s,
    'info',
    `Gate B: ${session.plate} keluar dari ${session.slotId}${bill.fee > 0 ? ` • bayar ${rupiahShort(bill.fee)} via ${method}` : ' • gratis (' + bill.reason + ')'}`,
    now
  );
  return { state: s, result: { ok: true, message: `${session.plate} keluar. E-Receipt ${trx.invoiceNo} diterbitkan.`, fee: bill.fee, bill, receipt: trx } };
}

export function changeResidentPlan(state, residentId, nextPlan, now = Date.now()) {
  const planKey = String(nextPlan || '').toLowerCase();
  const planObj = PLANS[planKey];
  if (!planObj) {
    return { state, result: { ok: false, message: 'Paket langganan tidak valid (pilih basic, premium, atau ev).' } };
  }
  const s = clone(state);
  const r = s.residents.find((x) => x.id === residentId);
  if (!r) {
    return { state, result: { ok: false, message: 'Penghuni tidak ditemukan.' } };
  }

  const prevPlan = r.plan;
  const wasActive = isSubscriptionActive(r, now);
  r.plan = planKey;
  r.subscriptionUntil = Math.max(r.subscriptionUntil || now, now) + 30 * 24 * 3600 * 1000;

  const actionLabel =
    prevPlan === planKey
      ? wasActive
        ? `Perpanjang ${planObj.name} (+30 hari)`
        : `Aktivasi ulang ${planObj.name} (30 hari)`
      : `Ubah paket ke ${planObj.name}`;

  const trx = {
    id: uid('trx'),
    invoiceNo: makeInvoiceNo(now),
    plate: r.vehicles[0]?.plate || r.card,
    slotId: r.assignedSlot || 'A01',
    durationText: `Langganan 30 hari • ${planObj.name}`,
    amount: planObj.price,
    method: 'QRIS',
    at: now,
    kind: 'subscription',
    residentId: r.id,
    plan: planKey,
  };
  s.transactions.unshift(trx);
  if (s.transactions.length > 400) s.transactions.length = 400;

  pushEvent(s, 'success', `[LANGGANAN] ${actionLabel} — ${r.name} (${r.card}) • ${rupiahShort(planObj.price)}`, now);
  pushNotification(
    s,
    'success',
    `Paket ${planObj.name} Aktif`,
    `${actionLabel} untuk ${r.name} berhasil (${rupiahShort(planObj.price)}). Aktif hingga ${new Date(r.subscriptionUntil).toLocaleDateString('id-ID')}.`,
    now
  );

  return {
    state: s,
    result: {
      ok: true,
      message: `${actionLabel} berhasil (${rupiahShort(planObj.price)}).`,
      resident: r,
      plan: planObj,
      receipt: trx,
    },
  };
}

const ALLOWED_SUB_METHODS = ['QRIS', 'E-Money', 'Tunai'];

/**
 * Proses pembelian atau perpanjangan paket langganan 4-tier (Harian / Mingguan / Bulanan / Tahunan)
 * untuk penghuni terdaftar (residentId) maupun konsumen baru dari halaman publik.
 */
export function purchaseSubscription(state, payload = {}, now = Date.now()) {
  const planKey = String(payload.planKey || 'premium').toLowerCase();
  const periodKey = String(payload.periodKey || 'monthly').toLowerCase();
  const paymentMethod = String(payload.paymentMethod || 'QRIS').trim();
  const vehicleType = payload.vehicleType === 'moto' ? 'moto' : 'car';

  const planObj = PLANS[planKey];
  const periodObj = SUBSCRIPTION_PERIODS[periodKey];
  if (!planObj) {
    return {
      state,
      result: { ok: false, reasonCode: 'VALIDATION_ERROR', message: 'Paket langganan tidak valid (pilih basic, premium, atau ev).' },
    };
  }
  if (!periodObj) {
    return {
      state,
      result: { ok: false, reasonCode: 'VALIDATION_ERROR', message: 'Periode langganan tidak valid (harian, mingguan, bulanan, atau tahunan).' },
    };
  }
  if (!ALLOWED_SUB_METHODS.includes(paymentMethod)) {
    return {
      state,
      result: { ok: false, reasonCode: 'VALIDATION_ERROR', message: 'Metode pembayaran harus QRIS, E-Money, atau Tunai.' },
    };
  }

  const rawPlate = String(payload.plate || '').trim();
  if (!PLATE_RE.test(normPlate(rawPlate))) {
    return {
      state,
      result: {
        ok: false,
        reasonCode: 'VALIDATION_ERROR',
        message: 'Format plat nomor tidak valid (contoh: D 1234 ABC atau B 8899 GST).',
      },
    };
  }

  const formattedPlate = formatPlate(rawPlate);
  const amount = computePlanPeriodPrice(planKey, periodKey);
  const durationMs = periodObj.days * 24 * 3600 * 1000;
  const s = clone(state);

  let targetResident = payload.residentId
    ? s.residents.find((x) => x.id === payload.residentId) || null
    : null;
  let isNewMember = false;

  if (targetResident) {
    targetResident.plan = planKey;
    targetResident.subscriptionUntil = Math.max(targetResident.subscriptionUntil || now, now) + durationMs;

    if (!Array.isArray(targetResident.vehicles)) targetResident.vehicles = [];
    const existingVeh = targetResident.vehicles.find(
      (v) => normPlate(v.plate) === normPlate(formattedPlate)
    );
    if (!existingVeh) {
      targetResident.vehicles.push({
        plate: formattedPlate,
        type: vehicleType,
        model: String(payload.model || (vehicleType === 'moto' ? 'Motor Member' : 'Mobil Member')).trim().slice(0, 48),
        color: '#334155',
      });
    } else if (payload.model) {
      existingVeh.model = String(payload.model).trim().slice(0, 48);
    }

    // Jika upgrade dari basic ke dedicated dan belum punya assignedSlot, carikan slot kosong Zone A yang belum dedicated
    if (planKey !== 'basic' && vehicleType === 'car' && !targetResident.assignedSlot) {
      const freeDedicated = SLOTS.find(
        (g) =>
          g.zone === 'A' &&
          g.special !== 'vip' &&
          !s.slots[g.id]?.assignedTo &&
          !isOccupiedStatus(s.slots[g.id]?.status) &&
          !sessionBySlot(s, g.id)
      );
      if (freeDedicated) {
        targetResident.assignedSlot = freeDedicated.id;
        s.slots[freeDedicated.id].assignedTo = targetResident.id;
      }
    }
  } else {
    const subscriberName = String(payload.subscriberName || '').trim().slice(0, 60);
    if (!subscriberName) {
      return {
        state,
        result: { ok: false, reasonCode: 'VALIDATION_ERROR', message: 'Masukkan nama pelanggan/penghuni terlebih dahulu.' },
      };
    }
    isNewMember = true;
    const newId = uid('res');
    const unitOrOrg = String(payload.unitOrOrg || 'Civitas / Tamu Terdaftar').trim().slice(0, 60);
    const cardNo = `VP-${String((s.residents?.length || 0) + 1).padStart(2, '0')}A`;

    let assignedSlot = null;
    if (planKey !== 'basic' && vehicleType === 'car') {
      const freeDedicated = SLOTS.find(
        (g) =>
          g.zone === 'A' &&
          g.special !== 'vip' &&
          !s.slots[g.id]?.assignedTo &&
          !isOccupiedStatus(s.slots[g.id]?.status) &&
          !sessionBySlot(s, g.id)
      );
      if (freeDedicated) {
        assignedSlot = freeDedicated.id;
        s.slots[freeDedicated.id].assignedTo = newId;
      }
    }

    targetResident = {
      id: newId,
      name: subscriberName,
      unit: unitOrOrg,
      plan: planKey,
      card: cardNo,
      assignedSlot,
      subscriptionUntil: now + durationMs,
      cardBlocked: false,
      vehicles: [
        {
          plate: formattedPlate,
          type: vehicleType,
          model: String(payload.model || (vehicleType === 'moto' ? 'Motor Member' : 'Mobil Member')).trim().slice(0, 48),
          color: '#334155',
        },
      ],
    };
    s.residents.unshift(targetResident);
  }

  const slotLabel = targetResident.assignedSlot || 'Pool Zone B/C';
  const durationText = `Langganan ${periodObj.label} (${periodObj.days} hari) • ${planObj.name}`;
  const breakdown = [
    { label: `${planObj.name} — ${periodObj.label} (${periodObj.days} hari)`, amount },
  ];

  const trx = {
    id: uid('trx'),
    invoiceNo: makeInvoiceNo(now),
    plate: formattedPlate,
    slotId: slotLabel,
    durationText,
    amount,
    method: paymentMethod,
    at: now,
    kind: 'subscription',
    residentId: targetResident.id,
    plan: planKey,
    period: periodKey,
    validUntil: targetResident.subscriptionUntil,
    breakdown,
  };
  s.transactions.unshift(trx);
  if (s.transactions.length > 400) s.transactions.length = 400;

  const actionVerb = isNewMember ? 'Aktivasi member baru' : 'Perpanjangan/upgrade';
  pushEvent(
    s,
    'success',
    `${actionVerb} ${planObj.name} (${periodObj.label}) — ${targetResident.name} (${targetResident.card} • ${formattedPlate}) via ${paymentMethod} • ${rupiahShort(amount)}`,
    now
  );
  pushNotification(
    s,
    'success',
    `Langganan ${planObj.name} (${periodObj.label}) Aktif`,
    `E-Receipt ${trx.invoiceNo}: ${targetResident.name} (${formattedPlate}) via ${paymentMethod}. Aktif s/d ${new Date(targetResident.subscriptionUntil).toLocaleDateString('id-ID')}.`,
    now
  );

  return {
    state: s,
    result: {
      ok: true,
      message: `${planObj.name} (${periodObj.label}) aktif untuk ${formattedPlate} via ${paymentMethod}.`,
      resident: targetResident,
      plan: planObj,
      period: periodObj,
      receipt: trx,
      validUntil: targetResident.subscriptionUntil,
    },
  };
}

export function extendSession(state, sessionId, hours = 1, method = 'QRIS', now = Date.now()) {
  const s = clone(state);
  const session = s.sessions.find((x) => x.id === sessionId);
  if (!session) return { state, result: { ok: false, message: 'Sesi tidak ditemukan' } };
  const t = TARIFF[session.vehicleType] || TARIFF.car;
  const bill = computeFee(s, session, now);
  // Bayar tagihan berjalan + blok jam tambahan (prepaid)
  const amount = bill.fee + hours * t.next;
  session.paid = (session.paid || 0) + amount;
  session.prepaidUntil = Math.max(session.prepaidUntil || now, now) + hours * 3600 * 1000;
  const trx = {
    id: uid('trx'),
    invoiceNo: makeInvoiceNo(now),
    plate: session.plate,
    slotId: session.slotId,
    durationText: `Extend +${hours} jam`,
    amount,
    method,
    at: now,
    kind: 'extend',
  };
  s.transactions.unshift(trx);
  pushNotification(
    s,
    'success',
    `Parkir Diperpanjang (+${hours} Jam)`,
    `E-Receipt ${trx.invoiceNo}: ${session.plate} di Slot ${session.slotId} diperpanjang +${hours} jam (${rupiahShort(amount)}).`,
    now
  );
  pushEvent(s, 'success', `${session.plate} memperpanjang parkir +${hours} jam dari aplikasi (${rupiahShort(amount)})`, now);
  return { state: s, result: { ok: true, message: `Diperpanjang +${hours} jam. E-Receipt ${trx.invoiceNo} (${rupiahShort(amount)}).`, receipt: trx } };
}

// ---------------------------------------------------------------------------
// Bollard & Booking
// ---------------------------------------------------------------------------
export function setBollard(state, slotId, up, now = Date.now(), actor = 'Admin') {
  const geo = SLOT_MAP[slotId];
  const st = state.slots[slotId];
  if (!geo?.hasBollard || !st) return { state, result: { ok: false, message: `Slot ${slotId} tidak memiliki Smart Bollard.` } };
  if (up && (isOccupiedStatus(st.status) || sessionBySlot(state, slotId))) {
    return { state, result: { ok: false, message: `Safety interlock: bollard ${slotId} tidak bisa naik karena sensor mendeteksi kendaraan di atasnya.` } };
  }
  const s = clone(state);
  s.slots[slotId].bollard = up ? 'up' : 'down';
  pushEvent(s, 'info', `${actor}: bollard ${slotId} ${up ? 'DINAIKKAN (slot dikunci)' : 'DITURUNKAN (slot dibuka)'}`, now);
  return { state: s, result: { ok: true, message: `Bollard ${slotId} ${up ? 'terkunci' : 'terbuka'}.` } };
}

export function createBooking(state, { slotId, plate, name, start, hours }, now = Date.now()) {
  const geo = SLOT_MAP[slotId];
  if (!geo) return { state, result: { ok: false, message: 'Pilih slot terlebih dahulu.' } };
  if (!PLATE_RE.test(normPlate(plate))) return { state, result: { ok: false, message: 'Format plat tidak valid (contoh: D 1234 ABC).' } };
  const st = state.slots[slotId];
  if (st.assignedTo) return { state, result: { ok: false, message: `${slotId} adalah slot dedicated penghuni — tidak bisa direservasi tamu.` } };
  if (geo.special === 'disabled') return { state, result: { ok: false, message: `${slotId} khusus difabel — tidak bisa direservasi online.` } };
  const end = start + hours * 3600 * 1000;
  const overlap = state.bookings.find((b) => b.slotId === slotId && (b.status === 'confirmed' || b.status === 'checked_in') && b.start < end && start < b.end);
  if (overlap) return { state, result: { ok: false, message: `${slotId} sudah direservasi pada jam tersebut.` } };
  if (start - now < 60 * 60 * 1000 && (isOccupiedStatus(st.status) || sessionBySlot(state, slotId))) {
    return { state, result: { ok: false, message: `${slotId} sedang terisi. Pilih slot lain atau jam yang lebih lambat.` } };
  }
  if (sessionByPlate(state, plate)) return { state, result: { ok: false, message: `${formatPlate(plate)} sedang berada di dalam area parkir.` } };
  const s = clone(state);
  const bk = { id: uid('bk'), slotId, plate: formatPlate(plate), name: name || 'Tamu', start, end, status: 'confirmed', createdAt: now, fee: TARIFF.bookingFee };
  s.bookings.unshift(bk);
  s.transactions.unshift({
    id: uid('trx'),
    invoiceNo: makeInvoiceNo(now),
    plate: bk.plate,
    slotId,
    durationText: `Reservasi ${hours} jam`,
    amount: TARIFF.bookingFee,
    method: 'QRIS',
    at: now,
    kind: 'booking',
  });
  if (geo.hasBollard && !isOccupiedStatus(st.status)) s.slots[slotId].bollard = 'up';
  pushEvent(s, 'info', `Reservasi ${slotId} untuk ${bk.plate} (${bk.name}) dikonfirmasi`, now);
  return { state: s, result: { ok: true, message: `Reservasi ${slotId} berhasil. Datang maksimal 15 menit setelah jam mulai.`, booking: bk } };
}

export function cancelBooking(state, bookingId, now = Date.now()) {
  const s = clone(state);
  const bk = s.bookings.find((b) => b.id === bookingId);
  if (!bk || bk.status !== 'confirmed') return { state, result: { ok: false, message: 'Reservasi tidak bisa dibatalkan.' } };
  bk.status = 'cancelled';
  const geo = SLOT_MAP[bk.slotId];
  if (geo?.hasBollard && !s.slots[bk.slotId].assignedTo) s.slots[bk.slotId].bollard = 'down';
  pushEvent(s, 'info', `Reservasi ${bk.slotId} (${bk.plate}) dibatalkan`, now);
  return { state: s, result: { ok: true, message: 'Reservasi dibatalkan.' } };
}

// ---------------------------------------------------------------------------
// Admin / simulasi lain
// ---------------------------------------------------------------------------
export function patchState(state, fn) {
  const s = clone(state);
  fn(s);
  return s;
}

export function triggerCoSpike(state, now = Date.now()) {
  return patchState(state, (s) => {
    s.env.coSpikeUntil = now + 45000;
    pushEvent(s, 'warn', 'Simulasi: kadar CO naik (mesin kendaraan menyala lama di basement)', now);
  });
}

// ---------------------------------------------------------------------------
// 1. Blokir Kartu Hilang dari Aplikasi (Instant Lost Card Freeze)
// ---------------------------------------------------------------------------
export function toggleBlockAccessCard(state, residentId, reason = 'Kartu Hilang / Dicuri', now = Date.now()) {
  const s = clone(state);
  const r = s.residents.find((x) => x.id === residentId);
  if (!r) return { state, result: { ok: false, message: 'Penghuni tidak ditemukan.' } };
  r.cardBlocked = !r.cardBlocked;
  r.cardBlockedReason = r.cardBlocked ? reason : null;
  r.cardBlockedAt = r.cardBlocked ? now : null;

  if (r.cardBlocked) {
    pushEvent(s, 'danger', `[KARTU DIBLOKIR] Access Card ${r.card} milik ${r.name} (${r.unit}) dinonaktifkan (${reason})`, now);
    pushNotification(
      s,
      'danger',
      `Kartu Akses ${r.card} Diblokir`,
      `Kartu ${r.card} (${r.name}) telah dinonaktifkan karena "${reason}". Segala percobaan tap di Gate A/B otomatis ditolak.`,
      now
    );
  } else {
    pushEvent(s, 'success', `[KARTU AKTIF] Access Card ${r.card} milik ${r.name} diaktifkan kembali`, now);
    pushNotification(
      s,
      'success',
      `Kartu Akses ${r.card} Diaktifkan Kembali`,
      `Kartu ${r.card} (${r.name}) telah aktif dan dapat digunakan kembali di gerbang parkir.`,
      now
    );
  }
  return {
    state: s,
    result: {
      ok: true,
      message: r.cardBlocked
        ? `[DIBLOKIR] Kartu ${r.card} berhasil DIBLOKIR! Coba tap di Gate A untuk menguji penolakan.`
        : `[AKTIF] Kartu ${r.card} diaktifkan kembali.`,
    },
  };
}

// ---------------------------------------------------------------------------
// 2. QR Tamu via WhatsApp (Visitor QR Pass + Share WA + Scan Gate A)
// ---------------------------------------------------------------------------
export function createGuestQrPass(state, { hostId, guestName, guestPhone, plate, slotId, hours = 24 }, now = Date.now()) {
  if (!PLATE_RE.test(normPlate(plate))) {
    return { state, result: { ok: false, message: 'Format plat nomor tamu tidak valid (contoh: B 8899 GST).' } };
  }
  const s = clone(state);
  const host = s.residents.find((r) => r.id === hostId) || s.residents[0];
  const cleanPhone = String(guestPhone || '').replace(/[^0-9]/g, '');
  const rawHours = Number(hours);
  const clampedHours = Number.isFinite(rawHours) ? Math.max(1, Math.min(24, Math.round(rawHours))) : 24;
  const code = generateGuestPassCode();
  const targetSlot =
    slotId && slotAvailable(s, slotId, now)
      ? slotId
      : pickSlot(s, { kind: 'car', now }) || 'B09';

  const pass = {
    id: uid('gqr'),
    code,
    hostId: host.id,
    hostName: `${host.name} (${host.unit})`,
    guestName: (guestName || 'Tamu Undangan').slice(0, 40),
    guestPhone: cleanPhone.startsWith('0') ? `62${cleanPhone.slice(1)}` : cleanPhone,
    plate: formatPlate(plate),
    slotId: targetSlot,
    durationHours: clampedHours,
    validUntil: now + clampedHours * 3600 * 1000,
    createdAt: now,
    status: 'ACTIVE',
  };
  if (!Array.isArray(s.guestPasses)) s.guestPasses = [];
  s.guestPasses.unshift(pass);

  pushEvent(s, 'info', `[QR TAMU] ${code} diterbitkan oleh ${host.name} untuk ${pass.guestName} (${pass.plate} → Slot ${targetSlot}, ${clampedHours} jam)`, now);
  pushNotification(
    s,
    'success',
    `QR Tamu ${code} Siap Dikirim ke WhatsApp`,
    `Undangan parkir untuk ${pass.guestName} (${pass.plate}) di Slot ${targetSlot} aktif selama ${clampedHours} jam.`,
    now
  );
  return {
    state: s,
    result: {
      ok: true,
      message: `QR Pass ${code} berhasil dibuat untuk ${pass.guestName} (Slot ${targetSlot}, ${clampedHours} jam).`,
      pass,
    },
  };
}

export function scanGuestQrPass(state, passIdOrCode, now = Date.now()) {
  const s = clone(state);
  const gate = ensureGate(s);
  const pass = (s.guestPasses || []).find((p) => p.id === passIdOrCode || p.code === passIdOrCode);
  if (!pass) return { state, result: { ok: false, message: 'QR Pass tidak ditemukan.' } };

  if (gate.aMaintenance) {
    gate.a = 'closed';
    recordGateEvent(s, 'a', {
      plate: pass.plate,
      status: 'DENIED_MAINT',
      reason: gate.aMaintenanceReason || `Gate A maintenance (QR ${pass.code})`,
      at: now,
      confidence: 99.4,
    });
    pushEvent(s, 'danger', `[MAINTENANCE] GATE A MAINTENANCE: Scan QR ${pass.code} (${pass.plate}) ditolak — Gate A ditutup sementara`, now);
    return {
      state: s,
      result: {
        ok: false,
        reasonCode: 'MAINTENANCE',
        message: 'GATE A SEDANG MAINTENANCE — Akses masuk ditutup sementara oleh operator.',
      },
    };
  }

  if (pass.status === 'CHECKED_IN') {
    return { state, result: { ok: false, reasonCode: 'ALREADY_USED', message: `QR Pass ${pass.code} sudah digunakan (One-Time Pass).` } };
  }

  if (pass.status === 'EXPIRED' || now > pass.validUntil) {
    pass.status = 'EXPIRED';
    recordGateEvent(s, 'a', {
      plate: pass.plate,
      status: 'DENIED_BLOCKED',
      reason: `QR Pass ${pass.code} sudah kedaluwarsa`,
      at: now,
      confidence: 99.4,
    });
    pushEvent(s, 'danger', `Gate A QR Scan: ${pass.code} (${pass.plate}) ditolak — QR Pass sudah kedaluwarsa (EXPIRED)`, now);
    return {
      state: s,
      result: {
        ok: false,
        reasonCode: 'EXPIRED',
        message: `QR Pass ${pass.code} sudah kedaluwarsa dan tidak dapat digunakan lagi.`,
      },
    };
  }

  const existing = sessionByPlate(s, pass.plate);
  if (existing && gate.antiPassback) {
    recordGateEvent(s, 'a', {
      plate: pass.plate,
      status: 'DENIED_APB',
      reason: `Anti-Passback: ${pass.plate} masih di slot ${existing.slotId}`,
      at: now,
      confidence: 99.4,
    });
    pushEvent(s, 'danger', `Gate A QR Scan: ${pass.code} (${pass.plate}) ditolak — ANTI-PASSBACK (masih di slot ${existing.slotId})`, now);
    return {
      state: s,
      result: {
        ok: false,
        reasonCode: 'ANTI_PASSBACK',
        message: `Anti-Passback: ${pass.plate} masih tercatat di dalam (slot ${existing.slotId}). QR tidak dapat dipakai ulang saat kendaraan masih parkir.`,
      },
    };
  }

  const slotId = slotAvailable(s, pass.slotId, now, { plate: pass.plate })
    ? pass.slotId
    : pickSlot(s, { kind: 'car', plate: pass.plate, now });

  if (!slotId) {
    recordGateEvent(s, 'a', {
      plate: pass.plate,
      status: 'DENIED_BLOCKED',
      reason: 'Area parkir mobil penuh',
      at: now,
      confidence: 99.4,
    });
    pushEvent(s, 'warn', `Gate A QR Scan: ${pass.code} (${pass.plate}) ditahan — area mobil PENUH`, now);
    return { state: s, result: { ok: false, reasonCode: 'FULL', message: 'Parkir mobil PENUH. Tamu belum dapat masuk.' } };
  }

  pass.status = 'CHECKED_IN';
  pass.slotId = slotId;
  s.slots[slotId].bollard = 'down';
  s.sessions.push({
    id: uid('ses'),
    plate: pass.plate,
    slotId,
    kind: 'visitor',
    vehicleType: 'car',
    model: `Tamu ${pass.guestName}`,
    color: '#1565c0',
    entryAt: now,
    phase: 'arriving',
    phaseAt: now,
    paid: 0,
  });
  gate.a = 'open';
  gate.aAt = now;
  gate.aManualHold = false;
  gate.lastPlateA = pass.plate;
  recordGateEvent(s, 'a', {
    plate: pass.plate,
    status: 'GRANTED',
    reason: `QR Tamu ${pass.code} (${pass.guestName}) → Slot ${slotId}`,
    at: now,
    confidence: 99.4,
  });

  pushEvent(s, 'success', `[QR TAMU] Gate A QR Scan: ${pass.code} (${pass.guestName} • ${pass.plate}) valid → menuju Slot ${slotId}`, now);
  pushNotification(
    s,
    'info',
    `Tamu Anda Tiba di Gate A (${pass.plate})`,
    `${pass.guestName} telah men-scan QR ${pass.code} dan sedang menuju Slot ${slotId}.`,
    now
  );
  return {
    state: s,
    result: {
      ok: true,
      slotId,
      message: `[VALID] QR ${pass.code} Valid! Palang Gate A terbuka — ${pass.plate} menuju Slot ${slotId}.`,
    },
  };
}

// ---------------------------------------------------------------------------
// 3. Valet Parking Request (Titip Mobil di Lobby & Panggil Mobil ke Lobby)
// ---------------------------------------------------------------------------
const VALET_ATTENDANTS = ['Hendra S. (ID: VLT-04)', 'Rizky Pratama (ID: VLT-07)', 'Bagus W. (ID: VLT-11)'];

export function requestValetDropoff(state, { residentId, plate, model, lobby = 'Lobby Utara Tower A' }, now = Date.now()) {
  const rawPlate = formatPlate(plate || 'B 8821 VLT');
  if (!PLATE_RE.test(normPlate(rawPlate))) {
    return { state, result: { ok: false, message: 'Masukkan plat nomor kendaraan yang valid.' } };
  }
  const s = clone(state);
  const gate = ensureGate(s);
  if (gate.aMaintenance) {
    gate.a = 'closed';
    recordGateEvent(s, 'a', {
      plate: rawPlate,
      status: 'DENIED_MAINT',
      reason: gate.aMaintenanceReason || 'Gate A sedang maintenance',
      at: now,
      confidence: 99.4,
    });
    pushEvent(s, 'danger', `[MAINTENANCE] GATE A MAINTENANCE: Valet dropoff ${rawPlate} ditolak — Gate A ditutup sementara`, now);
    return {
      state: s,
      result: {
        ok: false,
        reasonCode: 'MAINTENANCE',
        message: 'GATE A SEDANG MAINTENANCE — Akses masuk ditutup sementara oleh operator.',
      },
    };
  }
  const existing = sessionByPlate(s, rawPlate);
  if (existing && gate.antiPassback) {
    recordGateEvent(s, 'a', {
      plate: rawPlate,
      status: 'DENIED_APB',
      reason: `Anti-Passback: masih di slot ${existing.slotId}`,
      at: now,
      confidence: 99.4,
    });
    return { state: s, result: { ok: false, reasonCode: 'ANTI_PASSBACK', message: `${rawPlate} sudah tercatat di dalam basement (Slot ${existing.slotId}).` } };
  }
  const res = s.residents.find((r) => r.id === residentId);
  const slotId =
    (res?.assignedSlot && slotAvailable(s, res.assignedSlot, now, { residentId: res.id }))
      ? res.assignedSlot
      : SLOTS.find((g) => g.special === 'vip' && slotAvailable(s, g.id, now))?.id || pickSlot(s, { kind: 'car', now });

  if (!slotId) return { state, result: { ok: false, message: 'Slot Valet/Mobil sedang penuh.' } };

  const ticketNo = `VLT-${Math.floor(100 + Math.random() * 899)}`;
  const attendant = VALET_ATTENDANTS[Math.floor(Math.random() * VALET_ATTENDANTS.length)];
  s.slots[slotId].bollard = 'down';
  s.sessions.push({
    id: uid('ses'),
    plate: rawPlate,
    slotId,
    kind: res ? 'resident' : 'visitor',
    residentId: res?.id || null,
    vehicleType: 'car',
    model: model || 'Toyota Alphard',
    color: '#c9a227',
    valetTicket: ticketNo,
    entryAt: now,
    phase: 'arriving',
    phaseAt: now,
    paid: 0,
  });
  gate.a = 'open';
  gate.aAt = now;
  gate.aManualHold = false;
  gate.lastPlateA = rawPlate;
  recordGateEvent(s, 'a', {
    plate: rawPlate,
    status: 'GRANTED',
    reason: `Valet ${ticketNo} (${lobby}) → Slot ${slotId}`,
    at: now,
    confidence: 99.4,
  });

  const vlt = {
    id: uid('vlt'),
    ticketNo,
    residentId: res?.id || null,
    ownerName: res ? `${res.name} (${res.unit})` : 'Tamu VIP Valet',
    plate: rawPlate,
    model: model || 'Toyota Alphard',
    slotId,
    lobby,
    attendant,
    keyBox: `Kotak Kunci #${slotId}`,
    status: 'PARKED',
    updatedAt: now,
  };
  if (!Array.isArray(s.valetRequests)) s.valetRequests = [];
  s.valetRequests.unshift(vlt);

  pushEvent(s, 'success', `[VALET] Valet ${ticketNo}: Petugas ${attendant} memarkirkan ${rawPlate} dari ${lobby} ke Slot ${slotId}`, now);
  pushNotification(
    s,
    'success',
    `Valet Tiket ${ticketNo} • ${rawPlate}`,
    `Mobil Anda sedang diparkirkan oleh ${attendant} menuju Slot ${slotId}. Kunci tersimpan di ${vlt.keyBox}.`,
    now
  );
  return {
    state: s,
    result: {
      ok: true,
      slotId,
      message: `[VALET] Tiket ${ticketNo}: Petugas ${attendant} membawa ${rawPlate} masuk dari ${lobby} ke Slot ${slotId}.`,
    },
  };
}

export function summonValetCar(state, valetId, now = Date.now()) {
  const s = clone(state);
  const vlt = (s.valetRequests || []).find((v) => v.id === valetId || v.ticketNo === valetId);
  if (!vlt) return { state, result: { ok: false, message: 'Tiket Valet tidak ditemukan.' } };
  const ses = sessionByPlate(s, vlt.plate);
  vlt.status = 'SUMMONED';
  vlt.updatedAt = now;

  if (ses && ses.phase === 'parked') {
    const exitRes = payAndExit(s, ses.id, 'VIP Valet Service', now);
    pushNotification(
      exitRes.state,
      'info',
      `[VALET] Mobil ${vlt.plate} Sedang Diantar ke ${vlt.lobby}`,
      `Petugas ${vlt.attendant} sedang mengeluarkan ${vlt.model} dari Slot ${vlt.slotId} menuju ${vlt.lobby}.`,
      now
    );
    return {
      state: exitRes.state,
      result: {
        ok: true,
        message: `[VALET] Petugas ${vlt.attendant} sedang mengantar ${vlt.plate} dari Slot ${vlt.slotId} ke ${vlt.lobby}!`,
      },
    };
  }

  pushNotification(
    s,
    'info',
    `[VALET] Mobil ${vlt.plate} Siap di ${vlt.lobby}`,
    `Permintaan Valet ${vlt.ticketNo} diproses oleh ${vlt.attendant}.`,
    now
  );
  return {
    state: s,
    result: { ok: true, message: `[VALET] Mobil ${vlt.plate} sedang disiapkan menuju ${vlt.lobby}.` },
  };
}

export function markAllNotificationsRead(state) {
  return patchState(state, (s) => {
    (s.notifications || []).forEach((n) => {
      n.read = true;
    });
  });
}

// ---------------------------------------------------------------------------
// Deteksi Salah Slot (Wrong-Slot Intrusion Alert)
// ---------------------------------------------------------------------------
export function simulateIntrusion(state, preferredSlotId = null, now = Date.now()) {
  const s = clone(state);
  // Cari slot dedicated penghuni di Zone A yang sedang kosong
  let targetId =
    preferredSlotId && s.slots[preferredSlotId]?.assignedTo && !sessionBySlot(s, preferredSlotId)
      ? preferredSlotId
      : SLOTS.find((g) => g.zone === 'A' && s.slots[g.id]?.assignedTo && !sessionBySlot(s, g.id))?.id;

  if (!targetId) {
    targetId = 'A05';
    s.sessions = s.sessions.filter((x) => x.slotId !== targetId);
  }

  const st = s.slots[targetId];
  const owner = s.residents.find((r) => r.id === st.assignedTo);
  st.bollard = 'down';
  st.distance = 52;
  st.status = classifyDistance(52, 'car');
  st.pendingSince = null;

  const intruderPlate = `B ${8100 + Math.floor(Math.random() * 899)} SLR`;
  s.sessions.push({
    id: uid('ses'),
    plate: intruderPlate,
    slotId: targetId,
    kind: 'visitor',
    residentId: null,
    intruder: true,
    vehicleType: 'car',
    model: 'Honda HR-V',
    color: '#c62828',
    entryAt: now - 4 * 60 * 1000,
    phase: 'parked',
    phaseAt: now,
    paid: 0,
  });

  pushEvent(
    s,
    'danger',
    `[INTRUSI] INTRUSI SALAH SLOT: Tamu (${intruderPlate}) parkir di Slot Dedicated ${targetId} milik ${owner?.name || 'Penghuni'} (${owner?.unit || 'Tower A'})!`,
    now
  );
  return {
    state: s,
    result: {
      ok: true,
      slotId: targetId,
      message: `[INTRUSI] Simulasi Intrusi Aktif: ${intruderPlate} menyerobot Slot Dedicated ${targetId} (Milik ${owner?.name})!`,
    },
  };
}

export function resolveIntrusion(state, slotId, now = Date.now()) {
  const s = clone(state);
  const ses = sessionBySlot(s, slotId);
  const st = s.slots[slotId];
  if (!st) return { state, result: { ok: false, message: 'Slot tidak ditemukan.' } };

  // Cari slot tamu kosong di Zone B
  const freeVisitorSlot = SLOTS.find(
    (g) => g.zone === 'B' && !g.special && !isOccupiedStatus(s.slots[g.id].status) && !sessionBySlot(s, g.id)
  );

  if (ses && freeVisitorSlot) {
    ses.slotId = freeVisitorSlot.id;
    ses.intruder = false;
    s.slots[freeVisitorSlot.id].distance = 58;
    s.slots[freeVisitorSlot.id].status = 'OCCUPIED';
  } else if (ses) {
    s.sessions = s.sessions.filter((x) => x.id !== ses.id);
  }

  st.distance = emptyDistance('car');
  st.status = 'EMPTY';
  st.pendingSince = null;
  if (SLOT_MAP[slotId]?.hasBollard) st.bollard = 'up';

  pushEvent(
    s,
    'success',
    `[SEKURITI] Kendaraan pelanggar di ${slotId} dipindahkan ke ${freeVisitorSlot?.id || 'Gate Keluar'} & Smart Bollard ${slotId} dikunci kembali.`,
    now
  );
  return {
    state: s,
    result: {
      ok: true,
      message: `Pelanggaran di ${slotId} diselesaikan. Kendaraan dipindahkan ke ${freeVisitorSlot?.id || 'luar'} & Bollard dinaikkan.`,
    },
  };
}

// ---------------------------------------------------------------------------
// Smart EV Charging Queue & Billing kWh (Slot B01–B04)
// ---------------------------------------------------------------------------
export function assignEvFromQueue(state, slotId = 'B03', now = Date.now()) {
  const s = clone(state);
  const gate = ensureGate(s);
  if (!EV_STATIONS[slotId]) return { state, result: { ok: false, message: 'Pilih slot EV (B01–B04).' } };
  if (sessionBySlot(s, slotId) || isOccupiedStatus(s.slots[slotId]?.status)) {
    return { state, result: { ok: false, message: `Stasiun ${slotId} sedang digunakan.` } };
  }

  const queue = Array.isArray(s.evQueue) ? s.evQueue : [];
  const candidate = queue[0] || {
    id: uid('evq'),
    plate: 'B 1920 ION',
    model: 'Hyundai Ioniq 5',
    owner: 'Tamu EV Fast Charge',
  };

  const existing = sessionByPlate(s, candidate.plate);
  if (existing && gate.antiPassback) {
    pushEvent(
      s,
      'danger',
      `[EV] EV Charger ${slotId}: ${candidate.plate} ditolak — ANTI-PASSBACK (masih aktif di Slot ${existing.slotId})`,
      now
    );
    return {
      state: s,
      result: {
        ok: false,
        reasonCode: 'ANTI_PASSBACK',
        message: `Anti-Passback: ${candidate.plate} masih tercatat di dalam (Slot ${existing.slotId}). Tidak dapat memulai sesi EV ganda.`,
      },
    };
  }

  if (queue.length) queue.shift();

  const resMatch = findResident(s, candidate.plate);
  const resident = resMatch?.resident || null;
  const kind = resident && isSubscriptionActive(resident, now) ? 'resident' : 'visitor';

  s.slots[slotId].distance = 48;
  s.slots[slotId].status = 'OCCUPIED';
  s.sessions.push({
    id: uid('ses'),
    plate: formatPlate(candidate.plate),
    slotId,
    kind,
    residentId: resident?.id || null,
    vehicleType: 'car',
    model: candidate.model || 'Hyundai Ioniq 5',
    color: '#1e88e5',
    ev: true,
    evCharging: true,
    soc: 32,
    targetSoc: 90,
    kwhDelivered: 4.2,
    idleMinutes: 0,
    entryAt: now,
    phase: 'parked',
    phaseAt: now,
    paid: 0,
  });

  pushEvent(s, 'success', `[EV] EV Charger ${slotId}: ${candidate.plate} (${candidate.model}) mulai mengisi daya dari 32% SoC`, now);
  return { state: s, result: { ok: true, message: `[EV] ${candidate.plate} terhubung ke ${EV_STATIONS[slotId].name}.` } };
}

export function addEvQueueItem(state, { plate, model, owner }, now = Date.now()) {
  const raw = formatPlate(plate || 'B 7700 EVQ');
  const s = clone(state);
  if (!Array.isArray(s.evQueue)) s.evQueue = [];
  s.evQueue.push({
    id: uid('evq'),
    plate: raw,
    model: model || 'BYD Atto 3',
    owner: owner || 'Penghuni / Tamu EV',
    requestedPower: '50 kW DC',
    createdAt: now,
  });
  pushEvent(s, 'info', `[EV] Antrean EV: ${raw} (${model || 'EV'}) masuk daftar tunggu pengisian daya`, now);
  return { state: s, result: { ok: true, message: `${raw} ditambahkan ke antrean EV Charging.` } };
}

// ---------------------------------------------------------------------------
// Simulasi Time-Lapse 24 Jam Apartemen (Slider 00:00 – 23:59)
// ---------------------------------------------------------------------------
const HOUR_RESIDENT_COUNT = [16, 17, 17, 17, 17, 16, 13, 9, 6, 5, 5, 6, 7, 6, 6, 7, 9, 12, 15, 17, 17, 17, 17, 16];
const HOUR_VISITOR_COUNT = [2, 1, 1, 1, 1, 2, 3, 5, 7, 9, 11, 12, 13, 12, 11, 11, 12, 13, 14, 13, 11, 8, 5, 3];
const HOUR_MOTO_COUNT = [28, 29, 29, 29, 28, 25, 19, 14, 11, 10, 11, 14, 17, 15, 13, 14, 18, 23, 27, 30, 31, 30, 29, 28];

export function applyTimeLapseHour(state, hour, now = Date.now()) {
  const h = Math.max(0, Math.min(23, Math.round(hour)));
  const s = clone(state);
  s.sim.timelapseHour = h;
  s.sim.autoTraffic = false;

  // Reset seluruh slot & sesi ke kondisi deterministik sesuai jam h
  SLOTS.forEach((g) => {
    const st = s.slots[g.id];
    st.distance = emptyDistance(g.kind);
    st.status = 'EMPTY';
    st.pendingSince = null;
    if (g.hasBollard) st.bollard = st.assignedTo ? 'up' : 'down';
  });
  s.sessions = [];

  const resTarget = HOUR_RESIDENT_COUNT[h] ?? 10;
  const visTarget = HOUR_VISITOR_COUNT[h] ?? 7;
  const motoTarget = HOUR_MOTO_COUNT[h] ?? 15;

  // 1) Tempatkan mobil penghuni di Zone A
  s.residents.slice(0, resTarget).forEach((r, idx) => {
    const slotId = r.assignedSlot;
    if (!slotId || !s.slots[slotId]) return;
    const v = r.vehicles[0];
    const dist = 42 + ((idx * 9) % 45);
    s.slots[slotId].distance = dist;
    s.slots[slotId].status = classifyDistance(dist, 'car');
    s.slots[slotId].bollard = 'down';
    s.sessions.push({
      id: uid('ses'),
      plate: v.plate,
      slotId,
      kind: 'resident',
      residentId: r.id,
      vehicleType: 'car',
      model: v.model,
      color: v.color,
      entryAt: now - ((idx % 6) + 1) * 3600 * 1000,
      phase: 'parked',
      phaseAt: now,
      paid: 0,
    });
  });

  // 2) Tempatkan mobil tamu & EV di Zone B
  const zoneBSlots = SLOTS.filter((g) => g.zone === 'B' && g.kind === 'car');
  const visitorModels = [
    ['B 1029 EVX', 'BYD Atto 3', '#1e88e5', true],
    ['B 8080 EVF', 'Wuling Air EV', '#80cbc4', true],
    ['B 7781 TMU', 'Toyota Avanza', '#cfd8dc', false],
    ['D 2290 KLM', 'Honda HR-V', '#c62828', false],
    ['B 5150 GRB', 'Toyota Corolla Cross', '#e7dcc0', false],
    ['D 9012 ZXA', 'Mitsubishi Xpander', '#90a4ae', false],
    ['B 3344 KUR', 'Suzuki Ertiga', '#fafafa', false],
    ['D 6620 TAM', 'Toyota Fortuner', '#212121', false],
  ];
  zoneBSlots.slice(0, visTarget).forEach((g, idx) => {
    const [plate, model, color, isEv] = visitorModels[idx % visitorModels.length];
    const uniquePlate = idx < visitorModels.length ? plate : `${plate.slice(0, 5)}${10 + idx}`;
    const dist = g.id === 'B13' && h >= 18 ? 19 : 46 + ((idx * 11) % 48);
    s.slots[g.id].distance = dist;
    s.slots[g.id].status = classifyDistance(dist, 'car');
    s.sessions.push({
      id: uid('ses'),
      plate: uniquePlate,
      slotId: g.id,
      kind: 'visitor',
      vehicleType: 'car',
      model,
      color,
      ev: isEv || g.special === 'ev',
      evCharging: g.special === 'ev',
      soc: g.id === 'B01' ? 100 : 55 + ((idx * 13) % 40),
      targetSoc: 90,
      kwhDelivered: 14 + idx * 3.5,
      idleMinutes: g.id === 'B01' ? 19 : 0,
      entryAt: now - ((idx % 4) + 1) * 2400 * 1000,
      phase: 'parked',
      phaseAt: now,
      paid: 0,
    });
  });

  // 3) Tempatkan motor di Zone C
  const zoneCSlots = SLOTS.filter((g) => g.zone === 'C');
  zoneCSlots.slice(0, motoTarget).forEach((g, idx) => {
    const dist = 36 + ((idx * 7) % 38);
    s.slots[g.id].distance = dist;
    s.slots[g.id].status = classifyDistance(dist, 'moto');
    s.sessions.push({
      id: uid('ses'),
      plate: `D ${3100 + idx * 17} MTR`,
      slotId: g.id,
      kind: idx % 2 === 0 ? 'resident' : 'visitor',
      vehicleType: 'moto',
      model: 'Honda Vario 160',
      color: '#334155',
      entryAt: now - ((idx % 5) + 1) * 1800 * 1000,
      phase: 'parked',
      phaseAt: now,
      paid: 0,
    });
  });

  return s;
}

// ---------------------------------------------------------------------------
// TICK — dijalankan tiap detik oleh tab "leader"
// ---------------------------------------------------------------------------
export function tick(state, now = Date.now()) {
  let s = state;
  const w = () => {
    if (s === state) s = clone(state);
    return s;
  };
  const speed = speedOf(state);

  // 1) Debounce sensor → konfirmasi status
  for (const id in state.slots) {
    const st = state.slots[id];
    if (st.pendingSince && now - st.pendingSince >= DEBOUNCE_MS / Math.min(speed, 2)) {
      const ns = w().slots[id];
      const geo = SLOT_MAP[id];
      const prev = ns.status;
      ns.status = classifyDistance(ns.distance, geo.kind, ns.fault);
      ns.pendingSince = null;
      if (ns.status !== prev) {
        const ses = sessionBySlot(s, id);
        if (ns.status === 'TOO_CLOSE') pushEvent(s, 'danger', `Slot ${id}: bumper ${ns.distance} cm dari dinding — TERLALU DEKAT!${ses ? ` (${ses.plate})` : ''}`, now);
        else if (ns.status === 'PARTIAL') pushEvent(s, 'warn', `Slot ${id}: kendaraan menonjol ke jalur (${ns.distance} cm)`, now);
        else if (ns.status === 'EMPTY' && prev !== 'FAULT') pushEvent(s, 'info', `Slot ${id}: kosong (${ns.distance} cm)`, now);
        if (isOccupiedStatus(ns.status) && !ses) {
          pushEvent(s, 'warn', `Slot ${id} terisi tanpa transaksi gate — kemungkinan salah slot / parkir liar`, now);
        }
        if (isOccupiedStatus(ns.status) && ns.bollard === 'up') ns.bollard = 'down';
      }
    }
  }

  // 2) Lifecycle sesi (animasi datang/pergi)
  for (const ses of state.sessions) {
    if (ses.phase === 'arriving' && now - ses.phaseAt >= ARRIVE_MS / speed) {
      const x = w().sessions.find((y) => y.id === ses.id);
      x.phase = 'parked';
      x.phaseAt = now;
      applyDistance(s, x.slotId, randomParkedDistance(x.vehicleType), now);
    }
  }
  const departed = state.sessions.filter((ses) => ses.phase === 'departing' && now - ses.phaseAt >= DEPART_MS / speed);
  if (departed.length) {
    w();
    s.sessions = s.sessions.filter((x) => !departed.some((d) => d.id === x.id));
    departed.forEach((d) => {
      const st = s.slots[d.slotId];
      if (SLOT_MAP[d.slotId]?.hasBollard && st.assignedTo) st.bollard = 'up'; // auto-guard slot penghuni
    });
  }

  // 3) Gate auto-close (hanya jika tidak dikunci terbuka manual oleh operator)
  if (state.gate.a === 'open' && !state.gate.aManualHold && now - state.gate.aAt > GATE_OPEN_MS) {
    w().gate.a = 'closed';
  }
  if (state.gate.bOpenAt && now >= state.gate.bOpenAt && !state.gate.bMaintenance) {
    w().gate.b = 'open';
    s.gate.bAt = now;
    s.gate.bOpenAt = null;
  }
  if (state.gate.b === 'open' && !state.gate.bManualHold && now - state.gate.bAt > GATE_OPEN_MS) {
    w().gate.b = 'closed';
  }

  // 4) Reservasi: no-show & selesai
  state.bookings.forEach((b, i) => {
    if (b.status === 'confirmed' && now > b.start + BOOKING_GRACE_MS) {
      const bk = w().bookings[i];
      bk.status = 'expired';
      const st = s.slots[bk.slotId];
      if (st && !st.assignedTo && st.bollard === 'up') st.bollard = 'down';
      pushEvent(s, 'warn', `Reservasi ${bk.slotId} (${bk.plate}) hangus — tidak datang dalam 15 menit (no-show)`, now);
    } else if (b.status === 'checked_in' && now > b.end) {
      w().bookings[i].status = 'completed';
    }
  });

  // 5) Lingkungan basement (setiap 5 detik)
  if (now - (state.env.lastAt || 0) > 5000) {
    const e = w().env;
    const moving = s.sessions.filter((x) => x.phase !== 'parked').length;
    const spike = now < (e.coSpikeUntil || 0) ? 38 : 0;
    const fanOn = e.fan === 'on' || (e.fan === 'auto' && e.co > CO_LEVEL.warn - 5);
    const target = 9 + moving * 4 + spike - (fanOn ? 6 : 0);
    e.co = Math.max(4, Math.round((e.co + (target - e.co) * 0.35 + (Math.random() - 0.5) * 2) * 10) / 10);
    e.temp = Math.round(Math.min(31, Math.max(25, e.temp + (Math.random() - 0.5) * 0.3 + (fanOn ? -0.05 : 0.02))) * 10) / 10;
    e.humidity = Math.round(Math.min(78, Math.max(52, e.humidity + (Math.random() - 0.5) * 1.2)));
    if (fanOn !== e.fanOn) pushEvent(s, fanOn ? 'warn' : 'info', fanOn ? `Exhaust fan ON — CO ${e.co} ppm` : 'Exhaust fan OFF — kualitas udara normal', now);
    e.fanOn = fanOn;
    e.lastAt = now;
  }

  // 5b) Progres pengisian daya EV di B01–B04 (setiap 4 detik)
  if (now - (state.lastEvTickAt || 0) > 4000) {
    const ns = w();
    ns.lastEvTickAt = now;
    ns.sessions.forEach((ses) => {
      if (ses.evCharging && EV_STATIONS[ses.slotId]) {
        if ((ses.soc || 50) < 100) {
          ses.soc = Math.min(100, (ses.soc || 50) + 1);
          ses.kwhDelivered = Math.round(((ses.kwhDelivered || 10) + 0.45) * 10) / 10;
        } else {
          ses.idleMinutes = (ses.idleMinutes || 0) + 1;
        }
      }
    });
  }

  // 6) Auto-traffic (lalu lintas otomatis untuk demo)
  if (state.sim.autoTraffic && now - (state.sim.lastAutoAt || 0) > 6500 / speed) {
    w().sim.lastAutoAt = now;
    s = autoTrafficStep(s, now);
  }

  if (s !== state) s.lastTickAt = now;
  return s;
}

function autoTrafficStep(s, now) {
  const r = Math.random();
  const parkedVisitors = s.sessions.filter((x) => x.phase === 'parked' && x.kind === 'visitor');
  const parkedResidents = s.sessions.filter((x) => x.phase === 'parked' && x.kind === 'resident');
  if (!s.gate?.aMaintenance) {
    if (r < 0.32) return tapIn(s, randomPlate(), now, { vehicleType: 'car', ev: Math.random() < 0.15 }).state;
    if (r < 0.48) return tapIn(s, randomPlate(), now, { vehicleType: 'moto' }).state;
  }
  if (!s.gate?.bMaintenance) {
    if (r < 0.75 && parkedVisitors.length) {
      const pick = parkedVisitors[Math.floor(Math.random() * parkedVisitors.length)];
      return payAndExit(s, pick.id, ['QRIS', 'E-Money', 'Tunai'][Math.floor(Math.random() * 3)], now).state;
    }
  }
  if (!s.gate?.aMaintenance && r < 0.88) {
    const outside = s.residents.filter((res) => !s.sessions.some((x) => x.residentId === res.id));
    if (outside.length) return tapIn(s, outside[Math.floor(Math.random() * outside.length)].card, now).state;
  }
  if (!s.gate?.bMaintenance && parkedResidents.length) {
    const pick = parkedResidents[Math.floor(Math.random() * parkedResidents.length)];
    return payAndExit(s, pick.id, 'Langganan', now).state;
  }
  return s;
}

const LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ';
function randomPlate() {
  const l = () => LETTERS[Math.floor(Math.random() * LETTERS.length)];
  return `${Math.random() < 0.5 ? 'B' : 'D'} ${1000 + Math.floor(Math.random() * 8999)} ${l()}${l()}${Math.random() < 0.6 ? l() : ''}`;
}

const COLORS = ['#fafafa', '#cfd8dc', '#212121', '#90a4ae', '#b71c1c', '#1565c0', '#e7dcc0', '#455a64', '#2e7d32'];
function randomColor() {
  return COLORS[Math.floor(Math.random() * COLORS.length)];
}

function rupiahShort(n) {
  return 'Rp ' + Math.round(n).toLocaleString('id-ID');
}
