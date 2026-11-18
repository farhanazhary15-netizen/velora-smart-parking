import { SLOTS } from './layout.js';
import { classifyDistance, emptyDistance } from './sensor.js';
import { STATE_VERSION } from './constants.js';

// Data penghuni demo — Tower A & Tower B Velora Residence
const RESIDENT_ROWS = [
  ['R01', 'Nadia Putri', 'Tower A • Unit 1204', 'premium', 'B 1240 VLR', 'Toyota Corolla Cross', '#e7dcc0', 'A17', 'B 4412 NDP'],
  ['R02', 'Rafi Pratama', 'Tower A • Unit 0910', 'premium', 'D 1717 RFP', 'Honda HR-V', '#ffffff', 'A01', null],
  ['R03', 'Clara Wijaya', 'Tower A • Penthouse 2101', 'ev', 'B 88 CLR', 'Hyundai Ioniq 5', '#cfd8dc', 'A02', null],
  ['R04', 'Budi Santoso', 'Tower A • Unit 0508', 'premium', 'D 1508 BS', 'Mitsubishi Xpander', '#9e9e9e', 'A03', 'D 3321 BSN'],
  ['R05', 'Siti Rahma', 'Tower A • Unit 0712', 'premium', 'B 2712 SRA', 'Suzuki Ertiga', '#b71c1c', 'A04', null],
  ['R06', 'Kevin Halim', 'Tower B • Unit 1501', 'premium', 'B 1501 KVH', 'BMW 320i', '#263238', 'A05', null],
  ['R07', 'Ayu Lestari', 'Tower B • Unit 0303', 'basic', 'D 3303 AYL', 'Honda Brio', '#f9a825', 'A06', 'D 5521 AYU'],
  ['R08', 'Dimas Arya', 'Tower B • Unit 1108', 'premium', 'B 1108 DMS', 'Toyota Fortuner', '#424242', 'A07', null],
  ['R09', 'Maya Sari', 'Tower B • Unit 0815', 'premium', 'D 815 MYS', 'Mazda CX-5', '#8d1d2c', 'A08', null],
  ['R10', 'Hendra Gunawan', 'Tower A • Unit 1902', 'premium', 'B 1902 HGN', 'Toyota Alphard', '#111111', 'A09', null],
  ['R11', 'Intan Permata', 'Tower A • Unit 1406', 'basic', 'D 1406 IPM', 'Daihatsu Rocky', '#1565c0', 'A10', 'D 7712 IPM'],
  ['R12', 'Yoga Prasetyo', 'Tower B • Unit 0602', 'premium', 'B 602 YGP', 'Honda Civic', '#eeeeee', 'A11', null],
  ['R13', 'Lina Marlina', 'Tower B • Unit 1010', 'premium', 'D 1010 LNM', 'Wuling Air EV', '#80cbc4', 'A12', null],
  ['R14', 'Arif Hidayat', 'Tower A • Unit 1111', 'premium', 'B 1111 ARF', 'Toyota Innova Zenix', '#5d4037', 'A13', 'B 6611 ARF'],
  ['R15', 'Putri Ananda', 'Tower B • Unit 1703', 'premium', 'D 1703 PTA', 'Honda CR-V', '#fafafa', 'A14', null],
  ['R16', 'Gilang Ramadhan', 'Tower A • Unit 0201', 'basic', 'B 201 GLR', 'Suzuki XL7', '#607d8b', 'A15', null],
  ['R17', 'Sarah Jenkins', 'Tower B • Unit 2005', 'ev', 'B 2005 SJK', 'Tesla Model 3', '#e53935', 'A16', null],
  ['R18', 'Fajar Nugraha', 'Tower B • Unit 1209', 'premium', 'D 1209 FJN', 'Nissan Kicks e-Power', '#37474f', 'A18', 'D 4409 FJR'],
];

export function createResidents() {
  return RESIDENT_ROWS.map(([id, name, unit, plan, plate, model, color, slot, moto]) => ({
    id,
    name,
    unit,
    plan,
    card: `VP-${id.slice(1)}${unit.includes('Tower A') ? 'A' : 'B'}`,
    assignedSlot: slot,
    subscriptionUntil: null, // diisi saat seed (relatif terhadap "now")
    vehicles: [
      { plate, type: 'car', model, color },
      ...(moto ? [{ plate: moto, type: 'moto', model: 'Honda Vario 160', color: '#212121' }] : []),
    ],
  }));
}

const VISITOR_CARS = [
  ['B 7781 TMU', 'Toyota Avanza', '#cfd8dc'],
  ['D 2290 KLM', 'Honda Jazz', '#c62828'],
  ['B 5150 GRB', 'GrabCar • Toyota Vios', '#2e7d32'],
  ['D 9012 ZXA', 'Daihatsu Sigra', '#90a4ae'],
  ['B 3344 KUR', 'Kurir • Suzuki APV', '#fafafa'],
  ['D 6620 TAM', 'Mitsubishi Pajero', '#212121'],
  ['B 1029 EVX', 'BYD Atto 3', '#1e88e5', true],
];

const VISITOR_MOTOS = ['D 4521 ABX', 'B 3312 GJK', 'D 6672 SHP', 'B 9901 GFD', 'D 1180 KRR', 'B 7023 OJL', 'D 3349 MTR', 'B 2208 NMX'];

let idCounter = 0;
export function uid(prefix = 'id') {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter}_${Math.random().toString(36).slice(2, 6)}`;
}

function seededSlots() {
  const map = {};
  SLOTS.forEach((s) => {
    const d = emptyDistance(s.kind);
    map[s.id] = {
      id: s.id,
      distance: d,
      status: classifyDistance(d, s.kind),
      pendingSince: null,
      fault: false,
      bollard: s.hasBollard ? 'down' : null,
      assignedTo: null,
    };
  });
  return map;
}

export function createSeed(now = Date.now()) {
  const residents = createResidents();
  const slots = seededSlots();
  const sessions = [];
  const H = 3600 * 1000;

  residents.forEach((r, i) => {
    r.subscriptionUntil = now + (i === 6 ? -2 : 18 + i) * 24 * H; // R07 sengaja expired (demo)
    if (r.assignedSlot) slots[r.assignedSlot].assignedTo = r.id;
  });

  const park = (slotId, plate, kind, extra = {}, distance = null) => {
    const slot = SLOTS.find((s) => s.id === slotId);
    const d = distance ?? (slot.kind === 'moto' ? 40 + ((plate.length * 7) % 40) : 50 + ((plate.charCodeAt(2) * 13) % 70));
    slots[slotId].distance = d;
    slots[slotId].status = classifyDistance(d, slot.kind);
    sessions.push({
      id: uid('ses'),
      plate,
      slotId,
      kind,
      phase: 'parked',
      phaseAt: now,
      entryAt: now - (extra.hoursAgo ?? 2) * H,
      prepaidUntil: null,
      vehicleType: slot.kind,
      ...extra,
    });
  };

  // Penghuni yang sedang di rumah (mobil terparkir di slot dedicated; R03 & R17 di luar/antrean EV)
  const homeResidents = ['R01', 'R04', 'R05', 'R06', 'R08', 'R09', 'R10', 'R12', 'R14', 'R15'];
  homeResidents.forEach((rid, i) => {
    const r = residents.find((x) => x.id === rid);
    const v = r.vehicles[0];
    park(r.assignedSlot, v.plate, 'resident', { residentId: r.id, model: v.model, color: v.color, hoursAgo: 1 + (i % 9) }, rid === 'R01' ? 42 : null);
  });
  // Slot penghuni yang kosong → bollard naik (dijaga)
  residents.forEach((r) => {
    if (!homeResidents.includes(r.id) && r.assignedSlot) slots[r.assignedSlot].bollard = 'up';
  });

  // Tamu di Zone B (termasuk EV Charging di B01 & B02)
  const visitorSlots = ['B05', 'B06', 'B08', 'B13', 'B15', 'B17', 'B02'];
  VISITOR_CARS.forEach(([plate, model, color, ev], i) => {
    park(visitorSlots[i], plate, 'visitor', {
      model,
      color,
      ev: !!ev,
      hoursAgo: 0.4 + i * 0.6,
      ...(visitorSlots[i] === 'B02'
        ? { evCharging: true, soc: 68, targetSoc: 90, kwhDelivered: 24.5, idleMinutes: 0 }
        : {}),
    });
  });
  // Tambah 1 EV di B01 yang sudah 100% penuh dan terkena peringatan Idle Fee
  park(
    'B01',
    'B 8080 EVF',
    'visitor',
    {
      model: 'Wuling Air EV',
      color: '#80cbc4',
      ev: true,
      evCharging: true,
      soc: 100,
      targetSoc: 100,
      kwhDelivered: 18.2,
      idleMinutes: 19,
      hoursAgo: 1.8,
    },
    52
  );
  // Satu kendaraan terlalu mundur → demo alert
  slots.B13.distance = 19;
  slots.B13.status = classifyDistance(19, 'car');

  // Motor
  const motoSlots = ['C01', 'C02', 'C04', 'C07', 'C12', 'C13', 'C15', 'C21', 'C22', 'C25', 'C33', 'C36'];
  motoSlots.forEach((sid, i) => {
    const residentMoto = residents.flatMap((r) => r.vehicles.filter((v) => v.type === 'moto').map((v) => ({ r, v })))[i];
    if (residentMoto) {
      park(sid, residentMoto.v.plate, 'resident', { residentId: residentMoto.r.id, model: residentMoto.v.model, color: '#212121', hoursAgo: 3 + i });
    } else {
      park(sid, VISITOR_MOTOS[i % VISITOR_MOTOS.length], 'visitor', { model: 'Motor Tamu', color: '#455a64', hoursAgo: 0.5 + (i % 4) });
    }
  });

  const bookings = [
    {
      id: uid('bk'),
      slotId: 'A19',
      plate: 'B 9090 VIP',
      name: 'Tamu VIP — Bpk. Wirawan (Tamu Unit 2101)',
      start: now + 40 * 60 * 1000,
      end: now + 3 * H,
      status: 'confirmed',
      createdAt: now - 2 * H,
      fee: 5000,
    },
  ];
  slots.A19.bollard = 'up';

  const transactions = [
    { id: uid('trx'), invoiceNo: 'INV-VLR-261101', plate: 'D 7781 KUR', slotId: 'B05', durationText: '2 jam 15 mnt', amount: 8000, method: 'QRIS', at: now - 5.2 * H, kind: 'visitor' },
    { id: uid('trx'), invoiceNo: 'INV-VLR-261102', plate: 'B 5521 TGR', slotId: 'B08', durationText: '3 jam 05 mnt', amount: 11000, method: 'E-Money', at: now - 4.1 * H, kind: 'visitor' },
    { id: uid('trx'), invoiceNo: 'INV-VLR-261103', plate: 'D 3301 MTR', slotId: 'C04', durationText: '1 jam 40 mnt', amount: 2000, method: 'QRIS', at: now - 3.6 * H, kind: 'visitor' },
    { id: uid('trx'), invoiceNo: 'INV-VLR-261104', plate: 'B 9090 VIP', slotId: 'A19', durationText: 'Reservasi VIP', amount: 5000, method: 'QRIS', at: now - 2 * H, kind: 'booking' },
    { id: uid('trx'), invoiceNo: 'INV-VLR-261105', plate: 'D 6620 TAM', slotId: 'B17', durationText: '3 jam 50 mnt', amount: 14000, method: 'Tunai', at: now - 1.3 * H, kind: 'visitor' },
  ];

  const guestPasses = [
    {
      id: uid('gqr'),
      code: 'VGP-8F4A2C',
      hostId: 'R01',
      hostName: 'Nadia Putri (Tower A • Unit 1204)',
      guestName: 'Bpk. Dimas Pratama',
      guestPhone: '6281234567890',
      plate: 'B 9191 GST',
      slotId: 'B09',
      durationHours: 24,
      validUntil: now + 24 * H,
      createdAt: now - 25 * 60 * 1000,
      status: 'ACTIVE', // ACTIVE | CHECKED_IN | EXPIRED
    },
  ];

  const valetRequests = [
    {
      id: uid('vlt'),
      ticketNo: 'VLT-901',
      residentId: 'R01',
      ownerName: 'Nadia Putri (Unit 1204)',
      plate: 'B 1240 VLR',
      model: 'Toyota Corolla Cross',
      slotId: 'A17',
      lobby: 'Lobby Utara Tower A',
      attendant: 'Hendra S. (ID: VLT-04)',
      keyBox: 'Kotak Kunci #A-17',
      status: 'PARKED', // REQUESTED | PARKED | SUMMONED | COMPLETED
      updatedAt: now - 45 * 60 * 1000,
    },
  ];

  const notifications = [
    {
      id: uid('ntf'),
      at: now - 2 * 60 * 1000,
      level: 'danger',
      title: 'Peringatan Sensor Ultrasonik (Slot B13)',
      body: 'Jarak bumper kendaraan D 2290 KLM hanya 19 cm dari dinding belakang (<25 cm).',
      read: false,
    },
    {
      id: uid('ntf'),
      at: now - 8 * 60 * 1000,
      level: 'warn',
      title: 'EV Charger B01 Penuh (100% SoC • Idle 19m)',
      body: 'Baterai Wuling Air EV (B 8080 EVF) sudah penuh. Harap pindahkan kendaraan untuk menghindari denda Idle Fee.',
      read: false,
    },
    {
      id: uid('ntf'),
      at: now - 24 * 60 * 1000,
      level: 'success',
      title: 'QR Pass Tamu VGP-8F4A2C Siap Digunakan',
      body: 'Undangan parkir untuk Bpk. Dimas Pratama (B 9191 GST • Slot B09) aktif selama 24 jam.',
      read: false,
    },
  ];

  return {
    version: STATE_VERSION,
    createdAt: now,
    slots,
    residents,
    sessions,
    bookings,
    transactions,
    guestPasses,
    valetRequests,
    notifications,
    events: [
      { id: uid('ev'), at: now - 60 * 1000, level: 'danger', text: 'Slot B13: bumper hanya 19 cm dari dinding (TOO CLOSE)' },
      { id: uid('ev'), at: now - 4 * 60 * 1000, level: 'success', text: 'Gate A: B 1029 EVX masuk → diarahkan ke B02 (EV Charger)' },
      { id: uid('ev'), at: now - 9 * 60 * 1000, level: 'info', text: 'Reservasi A19 dikonfirmasi untuk Tamu VIP Unit 2101' },
    ],
    gate: {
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
      lastEventA: {
        plate: 'B 1029 EVX',
        status: 'GRANTED',
        reason: 'Gate A entry → diarahkan ke B02 (EV Charger)',
        at: now - 4 * 60 * 1000,
        confidence: 99.4,
      },
      lastEventB: {
        plate: 'D 6620 TAM',
        status: 'PAID',
        reason: 'Checkout Slot B17 • Lunas Tunai (Rp 14.000)',
        at: now - 1.3 * H,
        confidence: 99.4,
      },
    },
    env: { temp: 27.4, humidity: 64, co: 12, fan: 'auto', fanOn: false, coSpikeUntil: 0 },
    evQueue: [
      { id: uid('evq'), plate: 'B 88 CLR', model: 'Hyundai Ioniq 5', owner: 'Clara Wijaya (Unit 2101)', requestedPower: '50 kW DC', createdAt: now - 12 * 60 * 1000 },
      { id: uid('evq'), plate: 'B 2005 SJK', model: 'Tesla Model 3', owner: 'Sarah Jenkins (Unit 2005)', requestedPower: '50 kW DC', createdAt: now - 5 * 60 * 1000 },
    ],
    sim: { autoTraffic: false, speed: 1, lastAutoAt: now, timelapseHour: null },
    lastTickAt: now,
  };
}
