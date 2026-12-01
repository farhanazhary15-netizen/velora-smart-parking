import { SLOTS, SLOT_MAP, ZONES } from './layout.js';
import { isOccupiedStatus } from './sensor.js';
import { PLANS, TARIFF, EV_STATIONS, EV_IDLE_GRACE_MINUTES } from './constants.js';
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
        text: `[INTRUSI] SALAH SLOT: Hak milik ${assigned.name} (${assigned.unit}) diserobot ${ses ? ses.plate : 'Kendaraan Tanpa Izin'}!`,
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
    const idleFee = idleMins > EV_IDLE_GRACE_MINUTES ? (idleMins - EV_IDLE_GRACE_MINUTES) * st.idleFeePerMin : 0;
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
  const by = { visitor: 0, extend: 0, booking: 0, subscription: 0, ev: 0 };
  list.forEach((t) => (by[t.kind] = (by[t.kind] || 0) + t.amount));
  return { total: list.reduce((a, t) => a + t.amount, 0), count: list.length, by, list };
}

export function revenueBreakdown(s, now = Date.now()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const startMs = start.getTime();
  const monthStart = new Date(start.getFullYear(), start.getMonth(), 1).getTime();

  const txList = s?.transactions || [];
  const todayList = txList.filter((t) => t.at >= startMs);
  const monthList = txList.filter((t) => t.at >= monthStart);

  const classify = (list) => {
    const out = { subscription: 0, visitor: 0, booking: 0, ev: 0 };
    list.forEach((t) => {
      const amt = Math.max(0, Number(t.amount || 0));
      if (t.kind === 'subscription') {
        out.subscription += amt;
      } else if (t.kind === 'booking') {
        out.booking += amt;
      } else if (t.kind === 'ev') {
        out.ev += amt;
      } else if (typeof t.evAmount === 'number' && t.evAmount > 0) {
        const evPart = Math.min(amt, Math.max(0, t.evAmount));
        out.ev += evPart;
        out.visitor += Math.max(0, amt - evPart);
      } else if (EV_STATIONS[t.slotId] && String(t.method || '').toUpperCase().includes('EV')) {
        out.ev += amt;
      } else {
        out.visitor += amt;
      }
    });
    out.total = out.subscription + out.visitor + out.booking + out.ev;
    return out;
  };

  const today = classify(todayList);
  const monthTx = classify(monthList);
  const activeResidents = (s?.residents || []).filter((r) => isSubscriptionActive(r, now));
  const activeResidentSubMrr = activeResidents.reduce((acc, r) => acc + (PLANS[r.plan]?.price || 0), 0);

  const series = revenueSeries(s, now);
  const currentSeries = series[series.length - 1] || { subs: activeResidentSubMrr, visitor: 0 };
  const accruedEv = evOverview(s).stations.reduce((acc, st) => acc + (st.totalEvBill || 0), 0);

  const monthly = {
    subscription: currentSeries.subs + monthTx.subscription,
    visitor: Math.max(0, currentSeries.visitor - today.booking - today.ev - today.subscription),
    booking: monthTx.booking,
    ev: monthTx.ev + accruedEv,
  };
  monthly.total = monthly.subscription + monthly.visitor + monthly.booking + monthly.ev;

  return {
    today,
    monthly,
    accruedEv,
    activeResidentSubMrr,
    activeResidentCount: activeResidents.length,
    subscription: today.subscription,
    visitor: today.visitor,
    booking: today.booking,
    ev: today.ev,
    totalToday: today.total,
    totalMonthly: monthly.total,
  };
}

// ---------------------------------------------------------------------------
// Kalkulator ROI B2B & Model Keuangan Lengkap (untuk pitching pengelola gedung)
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
  // Parameter COGS, EV, OPEX & Member B2B
  qrisSharePct: 80,
  qrisMdrPct: 0.7,
  evDailySessions: 12,
  evAvgKwh: 18,
  evTariffPerKwh: 2466,
  evPlnCostPerKwh: 1444,
  cloudVarPerSlot: 1500,
  operatorCount: 2,
  operatorSalary: 4800000,
  internetAndPowerFixed: 2200000,
  bollardCount: 20,
  bollardUnitCost: 1850000,
  vipDailyBookings: 10,
  baseMemberCount: 90,
};

export function computeRoi(i = ROI_DEFAULTS) {
  const inp = { ...ROI_DEFAULTS, ...(i || {}) };
  const sensors = inp.carSlots * inp.sensorCostCar + inp.motoSlots * inp.sensorCostMoto;
  const gateways = Math.ceil((inp.carSlots + inp.motoSlots) / Math.max(1, inp.gatewayPer)) * inp.gatewayCost;
  const gates = inp.gateLanes * inp.gateLaneCost;
  const hardware = sensors + gateways + gates;
  const install = Math.round(hardware * (inp.installPct / 100));
  const capex = hardware + install;
  const opex = (inp.carSlots + inp.motoSlots) * inp.saasPerSlot;
  const visitorMonthly = inp.visitorDailyCars * inp.avgVisitorFee * 30;
  const leakageRecovered = Math.round(visitorMonthly * (inp.leakagePct / 100));
  const premiumRevenue = (inp.premiumSubsCount || 0) * (inp.premiumSubDelta || 250000);
  const staffSaving = inp.staffSaved * inp.staffCost;
  const benefit = leakageRecovered + premiumRevenue + staffSaving;
  const net = benefit - opex;
  const payback = net > 0 ? capex / net : Infinity;
  const roi3y = capex > 0 ? ((net * 36 - capex) / capex) * 100 : 0;
  return { sensors, gateways, gates, hardware, install, capex, opex, visitorMonthly, leakageRecovered, premiumRevenue, staffSaving, benefit, net, payback, roi3y };
}

export function computeRoiTimeline(i = ROI_DEFAULTS, months = 36) {
  const roi = computeRoi(i);
  const totalMonths = Math.max(1, Math.min(120, Math.round(Number(months) || 36)));
  const timeline = [];
  let bepMonth = null;

  for (let month = 0; month <= totalMonths; month++) {
    const cumulativeCost = roi.capex + roi.opex * month;
    const cumulativeBenefit = roi.benefit * month;
    const netCashflow = cumulativeBenefit - cumulativeCost;
    if (bepMonth === null && month > 0 && netCashflow >= 0) {
      bepMonth = month;
    }
    timeline.push({
      month,
      cumulativeCost,
      cumulativeBenefit,
      netCashflow,
    });
  }

  return {
    timeline,
    bepMonth,
    paybackMonths: Number.isFinite(roi.payback) ? Number(roi.payback.toFixed(1)) : null,
    breakdown: {
      sensors: roi.sensors,
      gateways: roi.gateways,
      gates: roi.gates,
      install: roi.install,
      capex: roi.capex,
      opex: roi.opex,
    },
    sensors: roi.sensors,
    gateways: roi.gateways,
    gates: roi.gates,
    install: roi.install,
    capex: roi.capex,
    opex: roi.opex,
    benefit: roi.benefit,
    net: roi.net,
    roi3y: roi.roi3y,
  };
}

const SCENARIO_MULTIPLIERS = {
  conservative: 0.75,
  realistic: 1.0,
  optimistic: 1.25,
};

/**
 * Model Keuangan Bisnis Lengkap B2B Smart Parking (Revenue, CAPEX, COGS, OPEX, Gross Margin, BEP Waktu & Volume).
 * 100% deterministik tanpa Math.random().
 */
export function computeFinancialModel(roiInput = ROI_DEFAULTS, scenario = 'realistic', horizonMonths = 36) {
  const inp = { ...ROI_DEFAULTS, ...(roiInput || {}) };
  const mult = SCENARIO_MULTIPLIERS[scenario] ?? 1.0;
  const totalSlots = Math.max(1, Math.round((inp.carSlots || 0) + (inp.motoSlots || 0)));

  // 1. CAPEX
  const sensors = inp.carSlots * inp.sensorCostCar + inp.motoSlots * inp.sensorCostMoto;
  const gateways = Math.ceil(totalSlots / Math.max(1, inp.gatewayPer)) * inp.gatewayCost;
  const gates = inp.gateLanes * inp.gateLaneCost;
  const bollards = Math.max(0, inp.bollardCount) * Math.max(0, inp.bollardUnitCost);
  const hardware = sensors + gateways + gates + bollards;
  const install = Math.round(hardware * (inp.installPct / 100));
  const totalCapex = hardware + install;

  // 2. 5 Sumber Pendapatan Bulanan (Revenues)
  const projectedDailyCars = Math.round(inp.visitorDailyCars * mult);
  const memberSubscription =
    Math.max(0, inp.baseMemberCount) * PLANS.basic.price +
    Math.round(Math.max(0, inp.premiumSubsCount) * mult) * PLANS.premium.price;
  const visitorHourly = projectedDailyCars * inp.avgVisitorFee * 30;
  const vipBooking = Math.round(Math.max(0, inp.vipDailyBookings) * mult) * (TARIFF.bookingFee * 2) * 30;
  const evCharging = Math.round(
    Math.max(0, inp.evDailySessions) * mult * inp.evAvgKwh * inp.evTariffPerKwh * 30
  );
  const leakageRecovered = Math.round(visitorHourly * (inp.leakagePct / 100));
  const totalRevenue = memberSubscription + visitorHourly + vipBooking + evCharging + leakageRecovered;

  // 3. COGS Bulanan (HPP)
  const qrisMdr = Math.round(totalRevenue * (inp.qrisSharePct / 100) * (inp.qrisMdrPct / 100));
  const evPlnEnergy = Math.round(
    Math.max(0, inp.evDailySessions) * mult * inp.evAvgKwh * inp.evPlnCostPerKwh * 30
  );
  const cloudTelemetry = totalSlots * inp.cloudVarPerSlot;
  const totalCogs = qrisMdr + evPlnEnergy + cloudTelemetry;

  // 4. Gross Profit & Margin
  const grossProfit = totalRevenue - totalCogs;
  const grossMarginPct = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;

  // 5. OPEX Tetap Bulanan
  const saasLicense = totalSlots * inp.saasPerSlot;
  const operatorPayroll = Math.max(0, inp.operatorCount) * Math.max(0, inp.operatorSalary);
  const maintenanceReserve = Math.round((totalCapex * 0.015) / 12);
  const facilityFixed = Math.max(0, inp.internetAndPowerFixed);
  const totalOpex = saasLicense + operatorPayroll + maintenanceReserve + facilityFixed;

  // 6. Efisiensi SDM & Laba Bersih Operasional (EBITDA)
  const staffSaving = Math.max(0, inp.staffSaved) * Math.max(0, inp.staffCost);
  const netOperatingProfit = grossProfit - totalOpex;
  const netBenefitWithSaving = netOperatingProfit + staffSaving;
  const operatingMarginPct = totalRevenue > 0 ? (netOperatingProfit / totalRevenue) * 100 : 0;

  // 7. BEP Waktu, BEP Volume Harian, ARPS & ROI 3 Tahun
  const paybackMonths =
    netOperatingProfit > 0 ? Number((totalCapex / netOperatingProfit).toFixed(1)) : null;
  const netPerVisitorCar = Math.max(
    1000,
    inp.avgVisitorFee * (1 - (inp.qrisSharePct / 100) * (inp.qrisMdrPct / 100))
  );
  const bepDailyCars = Math.ceil(totalOpex / (netPerVisitorCar * 30));
  const arps = Math.round(totalRevenue / totalSlots);
  const roi3yPct = totalCapex > 0 ? ((netOperatingProfit * 36 - totalCapex) / totalCapex) * 100 : 0;

  // 8. Kurva Timeline (0..horizonMonths)
  const monthsCount = Math.max(1, Math.min(60, Math.round(Number(horizonMonths) || 36)));
  const timeline = [];
  let bepMonth = null;
  for (let m = 0; m <= monthsCount; m++) {
    const cumulativeGrossProfit = grossProfit * m;
    const cumulativeTotalOutflow = totalCapex + totalOpex * m;
    const cumulativeNetCashflow = netOperatingProfit * m - totalCapex;
    if (bepMonth === null && m > 0 && cumulativeGrossProfit >= cumulativeTotalOutflow) {
      bepMonth = m;
    }
    timeline.push({
      month: m,
      cumulativeGrossProfit,
      cumulativeTotalOutflow,
      cumulativeNetCashflow,
    });
  }

  // 9. Strip Harian Deterministik 30 Hari (tanpa Math.random)
  const baseDailyRev = totalRevenue / 30;
  const daily30 = [];
  for (let dIdx = 0; dIdx < 30; dIdx++) {
    const weeklyCycle = 1 + 0.14 * Math.sin(((dIdx % 7) / 7) * Math.PI * 2 + 0.4);
    const monthTrend = 0.94 + (dIdx / 29) * 0.12;
    const factor = weeklyCycle * monthTrend;
    const revenue = Math.round((baseDailyRev * factor) / 1000) * 1000;
    const cars = Math.max(1, Math.round(projectedDailyCars * factor));
    const deltaPct = Number(((factor - 1) * 100).toFixed(1));
    daily30.push({
      dayOffset: 29 - dIdx,
      dayNumber: dIdx + 1,
      revenue,
      cars,
      deltaPct,
    });
  }

  // 10. Perbandingan Parkir Manual vs Velora Smart Parking
  const manualVisitorHourly = Math.max(0, visitorHourly - leakageRecovered);
  const manualMemberRev = Math.max(0, inp.baseMemberCount) * PLANS.basic.price;
  const manualRevenue = manualMemberRev + manualVisitorHourly;
  const manualStaffPayroll = operatorPayroll + staffSaving;
  const manualOpex = manualStaffPayroll + facilityFixed;
  const manualNetProfit = manualRevenue - manualOpex;

  return {
    scenario,
    scenarioMultiplier: mult,
    totalSlots,
    capex: {
      sensors,
      gateways,
      gates,
      bollards,
      hardware,
      install,
      totalCapex,
    },
    revenues: {
      memberSubscription,
      visitorHourly,
      vipBooking,
      evCharging,
      leakageRecovered,
      totalRevenue,
    },
    cogs: {
      qrisMdr,
      evPlnEnergy,
      cloudTelemetry,
      totalCogs,
    },
    grossProfit,
    grossMarginPct,
    opex: {
      saasLicense,
      operatorPayroll,
      maintenanceReserve,
      facilityFixed,
      totalOpex,
    },
    staffSaving,
    netOperatingProfit,
    netBenefitWithSaving,
    operatingMarginPct,
    paybackMonths,
    bepMonth,
    bepDailyCars,
    projectedDailyCars,
    arps,
    roi3yPct,
    timeline,
    daily30,
    comparison: {
      manual: {
        revenue: manualRevenue,
        cogs: 0,
        opex: manualOpex,
        netProfit: manualNetProfit,
      },
      velora: {
        revenue: totalRevenue,
        cogs: totalCogs,
        opex: totalOpex,
        netProfit: netOperatingProfit,
      },
      monthlyNetDelta: netOperatingProfit - manualNetProfit,
    },
  };
}

export { TARIFF, PLANS };
