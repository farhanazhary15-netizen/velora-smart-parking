// ============================================================================
// DENAH BASEMENT B1 — Velora Residence (koordinat SVG, viewBox 0 0 1200 800)
// Skala: slot mobil 110 px = 5 m  → 1 px ≈ 4,55 cm
// Sirkulasi satu arah (one-way loop):
//   Ramp Masuk (Gate A) → Jalur 1 (ke timur) → Jalur Vertikal (ke selatan)
//   → Jalur 2 (ke barat) → Ramp Keluar (Gate B)
// Kendaraan parkir MUNDUR (moncong menghadap jalur), sensor di dinding belakang.
// ============================================================================

export const VIEWBOX = { w: 1200, h: 800 };
export const CM_PER_PX = { car: 500 / 110, moto: 250 / 60 };
export const M_PER_PX = 0.0455;

const CAR_W = 62;
const CAR_H = 110;
const MOTO_W = 24;
const MOTO_H = 60;

export const AISLE = {
  a1: { y: 235, x1: 30, x2: 890 },
  a2: { y: 595, x1: 30, x2: 890 },
  v: { x: 845, y1: 130, y2: 640 },
  ma: { y: 160 },
  mb: { y: 380 },
};

export const LIFT = { x: 30, y: 300, w: 120, h: 230, doorTop: { x: 90, y: 300 }, doorBottom: { x: 90, y: 530 } };
export const ENTRY = { x: 30, y: 30, w: 120, h: 160, gateY: 182 };
export const EXIT = { x: 30, y: 640, w: 120, h: 140, gateY: 648 };

export const ZONES = {
  A: { id: 'A', name: 'Zone A', label: 'Zone A — Resident (Mobil)', kind: 'car', desc: 'Slot dedicated penghuni + 2 slot VIP tamu' },
  B: { id: 'B', name: 'Zone B', label: 'Zone B — Visitor & EV (Mobil)', kind: 'car', desc: 'Slot tamu, 4 EV charger, 2 slot difabel' },
  C: { id: 'C', name: 'Zone C', label: 'Zone C — Motorcycle Pod', kind: 'moto', desc: '40 slot motor penghuni & tamu' },
};

function pad(n) {
  return String(n).padStart(2, '0');
}

function buildSlots() {
  const slots = [];
  // Zone A
  for (let i = 0; i < 10; i++) {
    slots.push(carSlot(`A${pad(i + 1)}`, 'A', 160 + i * CAR_W, 80, 'down', 'a1'));
    slots.push(carSlot(`A${pad(i + 11)}`, 'A', 160 + i * CAR_W, 280, 'up', 'a1'));
  }
  // Zone B
  for (let i = 0; i < 10; i++) {
    slots.push(carSlot(`B${pad(i + 1)}`, 'B', 160 + i * CAR_W, 440, 'down', 'a2'));
    slots.push(carSlot(`B${pad(i + 11)}`, 'B', 160 + i * CAR_W, 640, 'up', 'a2'));
  }
  // Zone C — motor pod (4 baris x 10)
  const rows = [
    { y: 70, facing: 'down', aisle: 'ma', start: 1 },
    { y: 190, facing: 'up', aisle: 'ma', start: 11 },
    { y: 290, facing: 'down', aisle: 'mb', start: 21 },
    { y: 410, facing: 'up', aisle: 'mb', start: 31 },
  ];
  rows.forEach((r) => {
    for (let i = 0; i < 10; i++) {
      slots.push(motoSlot(`C${pad(r.start + i)}`, 920 + i * MOTO_W, r.y, r.facing, r.aisle));
    }
  });

  // Atribut khusus
  const special = { B01: 'ev', B02: 'ev', B03: 'ev', B04: 'ev', B11: 'disabled', B12: 'disabled', A19: 'vip', A20: 'vip' };
  slots.forEach((s) => {
    s.special = special[s.id] || null;
    s.hasBollard = s.zone === 'A' || s.special === 'vip';
  });
  return slots;
}

function carSlot(id, zone, x, y, facing, aisle) {
  return finalize({ id, zone, kind: 'car', x, y, w: CAR_W, h: CAR_H, facing, aisle });
}

function motoSlot(id, x, y, facing, aisle) {
  return finalize({ id, zone: 'C', kind: 'moto', x, y, w: MOTO_W, h: MOTO_H, facing, aisle });
}

function finalize(s) {
  const cx = s.x + s.w / 2;
  const cy = s.y + s.h / 2;
  const frontY = s.facing === 'down' ? s.y + s.h : s.y;
  const backY = s.facing === 'down' ? s.y : s.y + s.h;
  return { ...s, cx, cy, front: { x: cx, y: frontY }, back: { x: cx, y: backY } };
}

export const SLOTS = buildSlots();
export const SLOT_MAP = Object.fromEntries(SLOTS.map((s) => [s.id, s]));

export const PILLARS = [
  [153, 73], [463, 73], [773, 73],
  [153, 383], [463, 383], [773, 383],
  [153, 433], [463, 433], [773, 433],
  [153, 743], [463, 743], [773, 743],
];

function aisleY(slot) {
  return AISLE[slot.aisle].y;
}

function toPath(points) {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ');
}

function lengthOf(points) {
  let d = 0;
  for (let i = 1; i < points.length; i++) {
    d += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  }
  return d;
}

/** Rute kendaraan: Ramp masuk → slot */
export function arrivalPoints(slot) {
  const start = [[90, 10], [90, AISLE.a1.y]];
  if (slot.zone === 'A') return [...start, [slot.cx, AISLE.a1.y], [slot.cx, slot.cy]];
  if (slot.zone === 'B') return [...start, [AISLE.v.x, AISLE.a1.y], [AISLE.v.x, AISLE.a2.y], [slot.cx, AISLE.a2.y], [slot.cx, slot.cy]];
  const ay = aisleY(slot);
  return [...start, [AISLE.v.x, AISLE.a1.y], [AISLE.v.x, ay], [slot.cx, ay], [slot.cx, slot.cy]];
}

/** Rute kendaraan: slot → Ramp keluar (mengikuti one-way loop) */
export function departurePoints(slot) {
  const tail = [[AISLE.v.x, AISLE.a2.y], [90, AISLE.a2.y], [90, 795]];
  if (slot.zone === 'A') return [[slot.cx, slot.cy], [slot.cx, AISLE.a1.y], [AISLE.v.x, AISLE.a1.y], ...tail];
  if (slot.zone === 'B') return [[slot.cx, slot.cy], [slot.cx, AISLE.a2.y], [90, AISLE.a2.y], [90, 795]];
  const ay = aisleY(slot);
  return [[slot.cx, slot.cy], [slot.cx, ay], [AISLE.v.x, ay], ...tail];
}

/** Rute jalan kaki: Lift Lobby → slot (fitur Find My Vehicle) */
export function walkPoints(slot) {
  if (slot.zone === 'B') {
    return [[LIFT.doorBottom.x, LIFT.doorBottom.y], [90, AISLE.a2.y], [slot.cx, AISLE.a2.y], [slot.cx, slot.front.y]];
  }
  if (slot.zone === 'A') {
    return [[LIFT.doorTop.x, LIFT.doorTop.y], [90, AISLE.a1.y], [slot.cx, AISLE.a1.y], [slot.cx, slot.front.y]];
  }
  const ay = aisleY(slot);
  return [[LIFT.doorTop.x, LIFT.doorTop.y], [90, AISLE.a1.y], [AISLE.v.x, AISLE.a1.y], [AISLE.v.x, ay], [slot.cx, ay], [slot.cx, slot.front.y]];
}

export const pathOf = (pts) => toPath(pts);
export const metersOf = (pts) => Math.round(lengthOf(pts) * M_PER_PX);

/** Instruksi arah teks untuk Find My Vehicle */
export function walkDirections(slot) {
  const meters = metersOf(walkPoints(slot));
  const side = slot.facing === 'down' ? 'kiri' : 'kanan';
  if (slot.zone === 'A') {
    return {
      meters,
      steps: [
        'Keluar dari Lift Lobby (pintu utara)',
        'Belok kanan menyusuri Jalur 1 (searah panah)',
        `Slot ${slot.id} ada di sisi ${side} jalur — cari tiang bernomor ${slot.id.slice(0, 2)}`,
      ],
    };
  }
  if (slot.zone === 'B') {
    return {
      meters,
      steps: [
        'Keluar dari Lift Lobby (pintu selatan)',
        'Belok kanan menyusuri Jalur 2 (melawan arah kendaraan — gunakan jalur pejalan kaki)',
        `Slot ${slot.id} ada di sisi ${slot.facing === 'down' ? 'kiri' : 'kanan'} jalur`,
      ],
    };
  }
  return {
    meters,
    steps: [
      'Keluar dari Lift Lobby (pintu utara)',
      'Ikuti Jalur 1 sampai ujung timur, lalu masuk area Motorcycle Pod',
      `Slot motor ${slot.id} — baris ${Math.ceil(parseInt(slot.id.slice(1), 10) / 10)}`,
    ],
  };
}

export const CAR_SLOTS = SLOTS.filter((s) => s.kind === 'car');
export const MOTO_SLOTS = SLOTS.filter((s) => s.kind === 'moto');
