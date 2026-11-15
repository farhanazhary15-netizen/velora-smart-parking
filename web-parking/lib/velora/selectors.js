import { SLOTS, SLOT_MAP, ZONES } from './layout.js';
import { isOccupiedStatus } from './sensor.js';
import { PLANS, TARIFF, EV_STATIONS } from './constants.js';
import { activeBookingForSlot, isSubscriptionActive, sessionBySlot } from './engine.js';

// ============================================================================
// SELECTORS & ANALYTICS — data turunan untuk UI
// ============================================================================

export const rupiah = (n) => 'Rp ' + Math.round(n || 0).toLocaleString('id-ID');
export const rupiahShort = (n) => {
  const v = Math.round(n || 0);
  if (Math.abs(v) >= 1e9) return `Rp ${(v / 1e9).toFixed(1).replace('.', ',')} M`;
  if (Math.abs(v) >= 1e6) return `Rp ${(v / 1e6).toFixed(1).replace('.', ',')} jt`;
  if (Math.abs(v) >= 1e3) return `Rp ${Math.round(v / 1e3)}rb`;
  return `Rp ${v}`;
};

export function duration(ms) {
  if (ms == null || ms < 0) return '--:--:--';
  const t = Math.floor(ms / 1000);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = t % 60;
  return [h, m, sec].map((x) => String(x).padStart(2, '0')).join(':');
}

export function clock(ts) {
  return new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

export function clockSec(ts) {
  return new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

/** Gabungan geometri + state sensor + sesi + reservasi + deteksi salah slot */
export function slotView(s, id, now = Date.now()) {
  const geo = SLOT_MAP[id];
  const st = s.slots[id];
  const session = sessionBySlot(s, id);
  const booking = activeBookingForSlot(s, id, now);
  const assigned = st.assignedTo ? s.residents.find((r) => r.id === st.assignedTo) : null;
  const occupied = isOccupiedStatus(st.status);
  // Deteksi Salah Slot (Wrong-Slot Intrusion): Slot dedicated penghuni terisi kendaraan bukan pemiliknya
  const intrusion = !!assigned && occupied && (!session || session.residentId !== assigned.id || !!session.intruder);
  const evStation = EV_STATIONS[id] || null;
  return {
    ...geo,
    ...st,
    session,
    booking,
    assigned,
    occupied,
    unknown: occupied && !session,
    intrusion,
    evStation,
  };
}

export function occupancy(s) {
  const out = { car: { total: 0, used: 0 }, moto: { total: 0, used: 0 }, zones: {} };
  Object.keys(ZONES).forEach((z) => (out.zones[z] = { total: 0, used: 0, alerts: 0 }));
  SLOTS.forEach((g) => {
    const st = s.slots[g.id];
    const used = isOccupiedStatus(st.status) || !!sessionBySlot(s, g.id);
    out[g.kind].total += 1;
    out.zones[g.zone].total += 1;
    if (used) {
      out[g.kind].used += 1;
      out.zones[g.zone].used += 1;
    }
    if (['TOO_CLOSE', 'CAUTION', 'PARTIAL', 'FAULT'].includes(st.status)) out.zones[g.zone].alerts += 1;
  });
  out.car.free = out.car.total - out.car.used;
  out.moto.free = out.moto.total - out.moto.used;
  // slot mobil yang benar-benar tersedia untuk tamu (bukan dedicated penghuni)
  out.visitorCarFree = SLOTS.filter((g) => g.kind === 'car' && !s.slots[g.id].assignedTo && !isOccupiedStatus(s.slots[g.id].status) && !sessionBySlot(s, g.id)).length;
  return out;
}

export function alerts(s, now = Date.now()) {
  const list = [];
  SLOTS.forEach((g) => {
    const st = s.slots[g.id];
    const ses = sessionBySlot(s, g.id);
    const assigned = st.assignedTo ? s.residents.find((r) => r.id === st.assignedTo) : null;
    const occupied = isOccupiedStatus(st.status);
    if (assigned && occupied && (!ses || ses.residentId !== assigned.id || ses.intruder)) {
      list.push({
        level: 'danger',
        kind: 'intrusion',
        slot: g.id,
        text: `🚨 SALAH SLOT: Hak milik ${assigned.name} (${assigned.unit}) diserobot ${ses ? ses.plate : 'Kendaraan Tanpa Izin'}!`,
        plate: ses?.plate,
      });
    }
    if (st.status === 'TOO_CLOSE') list.push({ level: 'danger', slot: g.id, text: `Bumper ${st.distance} cm dari dinding`, plate: ses?.plate });
    else if (st.status === 'FAULT') list.push({ level: 'warn', slot: g.id, text: 'Sensor error / tidak ada echo' });
    else if (st.status === 'PARTIAL') list.push({ level: 'warn', slot: g.id, text: `Menonjol ke jalur (${st.distance} cm)`, plate: ses?.plate });
    else if (st.status === 'CAUTION') list.push({ level: 'info', slot: g.id, text: `Mepet dinding (${st.distance} cm)`, plate: ses?.plate });
    if (occupied && !ses && !assigned) list.push({ level: 'warn', slot: g.id, text: 'Terisi tanpa transaksi gate' });
  });
  s.sessions.forEach((ses) => {
    const r = ses.residentId ? s.residents.find((x) => x.id === ses.residentId) : null;
    if (r && !isSubscriptionActive(r, now)) list.push({ level: 'info', slot: ses.slotId, text: `Langganan ${r.name} habis`, plate: ses.plate });
  });
  return list;
}

/** Ringkasan 4 Stasiun EV Charging (B01–B04) & Antrean */
export function evOverview(s) {
  const stations = Object.values(EV_STATIONS).map((st) => {
    const ses = sessionBySlot(s, st.id);
    const slotSt = s.slots[st.id];
    const occupied = isOccupiedStatus(slotSt?.status) || !!ses;
    const soc = ses?.soc ?? 0;
    const kwh = ses?.kwhDelivered ?? 0;
    const energyCost = Math.round(kwh * st.ratePerKwh);
    const idleMins = ses?.idleMinutes ?? 0;
    const idleFee = idleMins > 15 ? (idleMins - 15) * st.idleFeePerMin : 0;
    const status = !occupied
      ? 'AVAILABLE'
      : soc >= 100
      ? idleMins > 15
        ? 'IDLE_OVERSTAY'
        : 'FULL'
      : 'CHARGING';
    return {
      ...st,
      occupied,
      session: ses,
      soc,
      kwh,
      energyCost,
      idleMins,
      idleFee,
      totalEvBill: energyCost + idleFee,
      status,
    };
  });
  return {
    stations,
    queue: s.evQueue || [],
    freeCount: stations.filter((x) => !x.occupied).length,
  };
}

// ---------------------------------------------------------------------------
// Peak hour profile (apartemen): penghuni berangkat pagi, pulang sore-malam.
// Nilai = % okupansi mobil. Jam berjalan diganti okupansi live.
// ---------------------------------------------------------------------------
const WEEKDAY_CAR = [93, 94, 94, 94, 93, 90, 78, 58, 44, 40, 41, 45, 50, 48, 46, 49, 58, 72, 86, 92, 95, 95, 94, 93];
const WEEKEND_CAR = [94, 95, 95, 95, 95, 94, 92, 88, 80, 70, 64, 66, 70, 68, 66, 68, 72, 78, 85, 90, 92, 94, 94, 94];
const MOTO = [70, 70, 70, 70, 68, 62, 48, 36, 30, 28, 30, 38, 46, 40, 36, 38, 46, 58, 66, 72, 74, 74, 72, 71];

export function peakProfile(s, now = Date.now()) {
  const d = new Date(now);
  const weekend = d.getDay() === 0 || d.getDay() === 6;
  const base = weekend ? WEEKEND_CAR : WEEKDAY_CAR;
  const occ = occupancy(s);
  const hour = d.getHours();
  const car = base.map((v, h) => (h === hour ? Math.round((occ.car.used / occ.car.total) * 100) : v));
  const moto = MOTO.map((v, h) => (h === hour ? Math.round((occ.moto.used / occ.moto.total) * 100) : v));
  // Rekomendasi tamu: jam paling lengang antara 08–21
  const window = car.map((v, h) => ({ h, v })).filter((x) => x.h >= 8 && x.h <= 21);
  const best = [...window].sort((a, b) => a.v - b.v).slice(0, 3).map((x) => x.h).sort((a, b) => a - b);
  const peak = [...car.map((v, h) => ({ h, v }))].filter((x) => x.h >= 6 && x.h <= 23).sort((a, b) => b.v - a.v).slice(0, 3).map((x) => x.h).sort((a, b) => a - b);
  return { car, moto, hour, best, peak, weekend };
}

// ---------------------------------------------------------------------------
// Revenue (12 bulan, sintetis deterministik + bulan berjalan dari transaksi live)
// ---------------------------------------------------------------------------
export function revenueSeries(s, now = Date.now()) {
  const monthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const subMonthly = s.residents.reduce((acc, r) => acc + (PLANS[r.plan]?.price || 0), 0);
  const d = new Date(now);
  const out = [];
  for (let i = 11; i >= 0; i--) {
    const m = new Date(d.getFullYear(), d.getMonth() - i, 1);
    const seasonal = 1 + 0.12 * Math.sin((m.getMonth() / 12) * Math.PI * 2 + 1.2);
    const growth = 0.78 + (11 - i) * 0.02;
    const subs = Math.round((subMonthly * 7.5 * growth) / 1000) * 1000; // skala 18 sampel → ±135 unit berlangganan
    const visitor = Math.round(18_500_000 * seasonal * growth);
    out.push({ label: monthsShort[m.getMonth()], subs, visitor, current: i === 0 });
  }
  const today = todayRevenue(s, now);
  out[11].visitor = Math.round(out[11].visitor * (d.getDate() / 30)) + today.total;
  return out;
}

export function todayRevenue(s, now = Date.now()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const list = s.transactions.filter((t) => t.at >= start.getTime());
  const by = { visitor: 0, extend: 0, booking: 0 };
  list.forEach((t) => (by[t.kind] = (by[t.kind] || 0) + t.amount));
  return { total: list.reduce((a, t) => a + t.amount, 0), count: list.length, by, list };
}

// ---------------------------------------------------------------------------
// Kalkulator ROI B2B (untuk pitching ke pengelola gedung)
// ---------------------------------------------------------------------------
export const ROI_DEFAULTS = {
  carSlots: 200,
  motoSlots: 250,
  sensorCostCar: 285000, // Node ESP32 + JSN-SR04T waterproof + LED indikator + casing
  sensorCostMoto: 185000,
  gatewayPer: 40, // 1 ESP-NOW/MQTT gateway per 40 slot
  gatewayCost: 1200000,
  gateLanes: 2,
  gateLaneCost: 35000000, // barrier + ANPR camera + RFID reader per lajur
  installPct: 12,
  saasPerSlot: 8000, // biaya cloud & maintenance per slot / bulan
  premiumSubsCount: 45, // penghuni upgrade ke Dedicated Slot + Smart Bollard
  premiumSubDelta: 250000, // tambahan biaya langganan per bulan untuk fitur Smart Bollard
  visitorDailyCars: 140,
  avgVisitorFee: 10000,
  leakagePct: 15, // kebocoran kasir manual yang berhasil diselamatkan sistem cashless
  staffSaved: 2,
  staffCost: 4800000,
};

export function computeRoi(i) {
  const sensors = i.carSlots * i.sensorCostCar + i.motoSlots * i.sensorCostMoto;
  const gateways = Math.ceil((i.carSlots + i.motoSlots) / i.gatewayPer) * i.gatewayCost;
  const gates = i.gateLanes * i.gateLaneCost;
  const hardware = sensors + gateways + gates;
  const install = Math.round(hardware * (i.installPct / 100));
  const capex = hardware + install;
  const opex = (i.carSlots + i.motoSlots) * i.saasPerSlot;
  const visitorMonthly = i.visitorDailyCars * i.avgVisitorFee * 30;
  const leakageRecovered = Math.round(visitorMonthly * (i.leakagePct / 100));
  const premiumRevenue = (i.premiumSubsCount || 0) * (i.premiumSubDelta || 250000);
  const staffSaving = i.staffSaved * i.staffCost;
  const benefit = leakageRecovered + premiumRevenue + staffSaving;
  const net = benefit - opex;
  const payback = net > 0 ? capex / net : Infinity;
  const roi3y = capex > 0 ? ((net * 36 - capex) / capex) * 100 : 0;
  return { sensors, gateways, gates, hardware, install, capex, opex, visitorMonthly, leakageRecovered, premiumRevenue, staffSaving, benefit, net, payback, roi3y };
}

export { TARIFF, PLANS };
