// ============================================================================
// VELORA PARK — Konstanta bisnis & teknis
// Semua angka di sini adalah ASUMSI DEMO. Sesuaikan dengan survei lapangan
// (harga sensor, tarif parkir gedung, harga langganan penghuni) sebelum pitching.
// ============================================================================

export const BRAND = {
  name: 'Velora Park',
  short: 'VELORA PARK',
  tagline: 'Smart Ultrasonic Parking for Modern Residences',
  site: 'Velora Residence — Basement B1',
};

export const STORAGE_KEY = 'velora_park_state_v1';
export const STATE_VERSION = 6;
export const EV_IDLE_GRACE_MINUTES = 15;

// Spesifikasi Stasiun Pengisian Daya Mobil Listrik (EV Charging Bay B01–B04)
export const EV_STATIONS = {
  B01: { id: 'B01', name: 'EV Charger #1 • DC Fast CCS2', powerKw: 50, ratePerKwh: 2466, idleFeePerMin: 1000 },
  B02: { id: 'B02', name: 'EV Charger #2 • DC Fast CCS2', powerKw: 50, ratePerKwh: 2466, idleFeePerMin: 1000 },
  B03: { id: 'B03', name: 'EV Charger #3 • AC Type-2', powerKw: 22, ratePerKwh: 1699, idleFeePerMin: 500 },
  B04: { id: 'B04', name: 'EV Charger #4 • AC Type-2', powerKw: 22, ratePerKwh: 1699, idleFeePerMin: 500 },
};

// Sensor ultrasonik (mis. JSN-SR04T waterproof / HC-SR04) dipasang di DINDING
// BELAKANG slot setinggi bumper, menghadap ke luar. Kendaraan parkir MUNDUR,
// sehingga sensor membaca jarak ke bumper belakang.
// Rentang efektif sensor ±2–400 cm. Di luar itu = tidak ada echo / sensor error.
export const SENSOR_RANGE = { min: 2, max: 400 };

// Ambang batas per jenis slot (cm)
export const THRESHOLDS = {
  car: { tooClose: 25, caution: 40, ideal: 140, partial: 180 },
  moto: { tooClose: 10, caution: 20, ideal: 100, partial: 150 },
};

// Debounce: status baru dikonfirmasi setelah pembacaan stabil selama X ms
// (di perangkat nyata: 3 pembacaan berturut-turut @500 ms). Mencegah status
// berkedip ketika ada orang lewat di depan sensor.
export const DEBOUNCE_MS = 1500;

// Durasi animasi kendaraan (ms, pada kecepatan 1x)
export const ARRIVE_MS = 4500;
export const DEPART_MS = 4500;
export const GATE_OPEN_MS = 3500;

// Tarif tamu (visitor) — model progresif + tarif maksimal harian
export const TARIFF = {
  car: { first: 5000, next: 3000, dailyMax: 40000 },
  moto: { first: 2000, next: 1000, dailyMax: 15000 },
  graceMinutes: 10, // keluar < 10 menit = gratis (antar-jemput)
  bookingFee: 5000, // biaya reservasi slot tamu
  extendBlockHours: 1,
};

// Paket langganan penghuni (basis per bulan)
export const PLANS = {
  basic: { id: 'basic', name: 'Resident Basic', price: 250000, desc: '1 slot mobil bersama (pool) + 1 motor' },
  premium: { id: 'premium', name: 'Resident Premium', price: 450000, desc: '1 slot mobil dedicated + Smart Bollard + 1 motor' },
  ev: { id: 'ev', name: 'Resident EV+', price: 650000, desc: 'Slot dedicated + prioritas EV charging + bollard' },
};

// Skema durasi langganan 4-tier (Harian / Mingguan / Bulanan / Tahunan)
export const SUBSCRIPTION_PERIODS = {
  daily: { id: 'daily', label: 'Harian', days: 1, multiplier: 0.08, unitLabel: '/ hari', badge: 'Fleksibel' },
  weekly: { id: 'weekly', label: 'Mingguan', days: 7, multiplier: 0.3, unitLabel: '/ minggu', badge: 'Hemat 12%' },
  monthly: { id: 'monthly', label: 'Bulanan', days: 30, multiplier: 1, unitLabel: '/ bulan', badge: 'Paling Populer' },
  annual: { id: 'annual', label: 'Tahunan', days: 365, multiplier: 10.2, unitLabel: '/ tahun', badge: 'Hemat 15%' },
};

/** Hitung harga langganan 4-tier dibulatkan ke ribuan Rupiah terdekat */
export function computePlanPeriodPrice(planKey, periodKey) {
  const plan = PLANS[String(planKey || 'premium').toLowerCase()];
  const period = SUBSCRIPTION_PERIODS[String(periodKey || 'monthly').toLowerCase()];
  if (!plan || !period) return 0;
  return Math.round((plan.price * period.multiplier) / 1000) * 1000;
}

// Lokasi kualitas udara basement (ppm CO). Acuan umum: >35 ppm perlu ventilasi,
// >50 ppm berbahaya untuk paparan lama.
export const CO_LEVEL = { warn: 35, danger: 50 };

export const SLOT_STATUS_META = {
  EMPTY: { label: 'Kosong', tone: 'free', desc: 'Tidak ada kendaraan terdeteksi' },
  PARTIAL: { label: 'Belum Masuk Penuh', tone: 'warn', desc: 'Kendaraan menonjol ke jalur — majukan/mundurkan lagi' },
  OCCUPIED: { label: 'Terisi • Posisi Ideal', tone: 'occupied', desc: 'Kendaraan terparkir dengan jarak aman' },
  CAUTION: { label: 'Mepet Dinding', tone: 'warn', desc: 'Jarak bumper ke dinding mulai dekat' },
  TOO_CLOSE: { label: 'Terlalu Dekat!', tone: 'danger', desc: 'Risiko benturan dinding/tiang' },
  FAULT: { label: 'Sensor Error', tone: 'fault', desc: 'Tidak ada echo / di luar jangkauan — cek kabel & sensor' },
};
