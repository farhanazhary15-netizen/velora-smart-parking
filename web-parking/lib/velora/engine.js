import { SLOTS, SLOT_MAP } from './layout';
import { classifyDistance, isOccupiedStatus, randomParkedDistance, emptyDistance } from './sensor';
import { ARRIVE_MS, DEPART_MS, DEBOUNCE_MS, GATE_OPEN_MS, TARIFF, CO_LEVEL } from './constants';
import { uid } from './seed';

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

function speedOf(s) {
  return Math.max(0.25, s.sim?.speed || 1);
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
  if (!session) return { fee: 0, minutes: 0, hours: 0, gross: 0, paid: 0, reason: '-' };
  const minutes = Math.max(0, Math.round((now - session.entryAt) / 60000));
  const resident = session.residentId ? s.residents.find((r) => r.id === session.residentId) : null;
  if (session.kind === 'resident' && isSubscriptionActive(resident, now)) {
    return { fee: 0, minutes, hours: Math.ceil(minutes / 60), gross: 0, paid: 0, reason: 'Langganan penghuni aktif' };
  }
  if (minutes <= TARIFF.graceMinutes) {
    return { fee: 0, minutes, hours: 0, gross: 0, paid: session.paid || 0, reason: `Grace period ${TARIFF.graceMinutes} menit` };
  }
  const t = TARIFF[session.vehicleType] || TARIFF.car;
  const hours = Math.max(1, Math.ceil(minutes / 60));
  const raw = t.first + (hours - 1) * t.next;
  const gross = Math.min(raw, t.dailyMax * Math.ceil(hours / 24));
  const paid = session.paid || 0;
  const fee = Math.max(0, gross - paid);
  const reason = resident ? 'Langganan habis — tarif tamu' : gross < raw ? 'Tarif maksimal harian' : 'Tarif progresif tamu';
  return { fee, minutes, hours, gross, paid, reason };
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
// Gate actions
// ---------------------------------------------------------------------------
export function tapIn(state, identifier, now = Date.now(), opts = {}) {
  const raw = String(identifier || '').trim();
  if (!raw) return { state, result: { ok: false, message: 'Masukkan Access Card / plat nomor' } };
  const s = clone(state);
  const match = findResident(s, raw);
  let plate;
  let kind = 'visitor';
  let resident = null;
  let vehicle = null;
  let note = '';

  if (match) {
    resident = match.resident;
    vehicle = match.vehicle;
    plate = vehicle.plate;
    kind = isSubscriptionActive(resident, now) ? 'resident' : 'visitor';
    if (kind === 'visitor') note = ' (langganan habis → tarif tamu)';
  } else {
    if (!PLATE_RE.test(normPlate(raw))) {
      pushEvent(s, 'danger', `Gate A: "${raw}" ditolak — kartu/plat tidak dikenali ANPR`, now);
      return { state: s, result: { ok: false, message: `"${raw}" tidak dikenali. Gunakan Access Card (mis. VP-01A) atau plat nomor (mis. D 1234 ABC).` } };
    }
    plate = formatPlate(raw);
  }

  const vehicleType = vehicle?.type || opts.vehicleType || 'car';
  const existing = sessionByPlate(s, plate);
  if (existing && s.gate.antiPassback) {
    pushEvent(s, 'danger', `Gate A: ${plate} ditolak — ANTI-PASSBACK (tercatat masih di dalam, slot ${existing.slotId})`, now);
    return { state: s, result: { ok: false, message: `Anti-Passback: ${plate} masih tercatat di dalam (slot ${existing.slotId}). Kartu tidak bisa dipakai 2x / dipinjamkan.` } };
  }

  // Reservasi?
  let booking = s.bookings.find(
    (b) => b.status === 'confirmed' && normPlate(b.plate) === normPlate(plate) && now >= b.start - BOOKING_EARLY_MS && now <= b.end
  );
  let slotId = null;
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
  if (!slotId) {
    pushEvent(s, 'warn', `Gate A: ${plate} ditahan — area ${vehicleType === 'moto' ? 'motor' : 'mobil'} PENUH`, now);
    return { state: s, result: { ok: false, message: `Parkir ${vehicleType === 'moto' ? 'motor' : 'mobil'} PENUH. Papan informasi di ramp menampilkan "FULL".` } };
  }

  const st = s.slots[slotId];
  if (st.bollard === 'up') st.bollard = 'down';
  if (booking) booking.status = 'checked_in';

  const session = {
    id: uid('ses'),
    plate,
    slotId,
    kind,
    residentId: resident?.id || null,
    vehicleType,
    model: vehicle?.model || opts.model || (vehicleType === 'moto' ? 'Motor Tamu' : 'Mobil Tamu'),
    color: vehicle?.color || opts.color || randomColor(),
    ev: !!opts.ev,
    entryAt: now,
    phase: 'arriving',
    phaseAt: now,
    paid: 0,
    prepaidUntil: null,
    bookingId: booking?.id || null,
  };
  s.sessions.push(session);
  s.gate.a = 'open';
  s.gate.aAt = now;
  s.gate.lastPlateA = plate;
  const who = resident ? `${resident.name} (${resident.unit})` : 'Tamu';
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
  const session = s.sessions.find((x) => x.id === sessionId);
  if (!session) return { state, result: { ok: false, message: 'Sesi tidak ditemukan' } };
  const bill = computeFee(s, session, now);
  if (bill.fee > 0) {
    s.transactions.unshift({ id: uid('trx'), plate: session.plate, amount: bill.fee, method, at: now, kind: 'visitor' });
    if (s.transactions.length > 400) s.transactions.length = 400;
  }
  session.phase = 'departing';
  session.phaseAt = now;
  session.exitMethod = method;
  applyDistance(s, session.slotId, emptyDistance(session.vehicleType), now);
  s.gate.bOpenAt = now + (DEPART_MS * 0.7) / speedOf(s);
  s.gate.lastPlateB = session.plate;
  pushEvent(
    s,
    'info',
    `Gate B: ${session.plate} keluar dari ${session.slotId}${bill.fee > 0 ? ` • bayar ${rupiahShort(bill.fee)} via ${method}` : ' • gratis (' + bill.reason + ')'}`,
    now
  );
  return { state: s, result: { ok: true, message: `${session.plate} keluar. ${bill.fee > 0 ? 'Pembayaran diterima.' : bill.reason}`, fee: bill.fee } };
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
  s.transactions.unshift({ id: uid('trx'), plate: session.plate, amount, method, at: now, kind: 'extend' });
  pushEvent(s, 'success', `${session.plate} memperpanjang parkir +${hours} jam dari aplikasi (${rupiahShort(amount)})`, now);
  return { state: s, result: { ok: true, message: `Diperpanjang +${hours} jam. Dibayar ${rupiahShort(amount)}.` } };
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
  s.transactions.unshift({ id: uid('trx'), plate: bk.plate, amount: TARIFF.bookingFee, method: 'QRIS', at: now, kind: 'booking' });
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

  // 3) Gate auto-close
  if (state.gate.a === 'open' && now - state.gate.aAt > GATE_OPEN_MS) w().gate.a = 'closed';
  if (state.gate.bOpenAt && now >= state.gate.bOpenAt) {
    w().gate.b = 'open';
    s.gate.bAt = now;
    s.gate.bOpenAt = null;
  }
  if (state.gate.b === 'open' && now - state.gate.bAt > GATE_OPEN_MS) w().gate.b = 'closed';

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
  if (r < 0.32) return tapIn(s, randomPlate(), now, { vehicleType: 'car', ev: Math.random() < 0.15 }).state;
  if (r < 0.48) return tapIn(s, randomPlate(), now, { vehicleType: 'moto' }).state;
  if (r < 0.75 && parkedVisitors.length) {
    const pick = parkedVisitors[Math.floor(Math.random() * parkedVisitors.length)];
    return payAndExit(s, pick.id, ['QRIS', 'E-Money', 'Tunai'][Math.floor(Math.random() * 3)], now).state;
  }
  if (r < 0.88) {
    const outside = s.residents.filter((res) => !s.sessions.some((x) => x.residentId === res.id));
    if (outside.length) return tapIn(s, outside[Math.floor(Math.random() * outside.length)].card, now).state;
  }
  if (parkedResidents.length) {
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
