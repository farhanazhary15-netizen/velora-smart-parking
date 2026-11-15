// ============================================================================
// DATABASE SPESIFIKASI KENDARAAN (Relevan terhadap Geometri Slot & Sensor IoT)
// Menghubungkan jenis mobil/motor dengan dimensi fisik (P x L x T), tinggi
// bumper belakang (target pantulan sensor ultrasonik), tipe mesin (EV/HEV/ICE),
// dan sisa ruang parkir (slot clearance) pada slot standar 500 x 250 cm.
// ============================================================================

export const VEHICLE_SPECS = {
  'Toyota Corolla Cross': {
    category: 'Compact SUV • Hybrid',
    powertrain: 'HEV',
    engine: '1.8L Hybrid Synergy Drive (122 PS)',
    lengthCm: 446,
    widthCm: 182,
    heightCm: 162,
    bumperHeightCm: 54,
    weightKg: 1385,
    coEmission: 'Rendah (Hybrid)',
  },
  'Honda HR-V': {
    category: 'Compact Crossover',
    powertrain: 'ICE',
    engine: '1.5L DOHC i-VTEC (121 PS)',
    lengthCm: 438,
    widthCm: 179,
    heightCm: 159,
    bumperHeightCm: 53,
    weightKg: 1250,
    coEmission: 'Standar Euro 4',
  },
  'Hyundai Ioniq 5': {
    category: 'Electric Crossover • BEV',
    powertrain: 'EV',
    engine: 'Dual Motor AWD • Baterai 72.6 kWh (305 PS)',
    lengthCm: 463,
    widthCm: 189,
    heightCm: 160,
    bumperHeightCm: 52,
    weightKg: 1990,
    coEmission: '0 g/km (Zero Emission)',
  },
  'Mitsubishi Xpander': {
    category: '7-Seater MPV',
    powertrain: 'ICE',
    engine: '1.5L MIVEC (105 PS)',
    lengthCm: 459,
    widthCm: 175,
    heightCm: 175,
    bumperHeightCm: 56,
    weightKg: 1260,
    coEmission: 'Standar Euro 4',
  },
  'Suzuki Ertiga': {
    category: '7-Seater MPV • Smart Hybrid',
    powertrain: 'HEV',
    engine: '1.5L K15B + ISG Mild Hybrid (104 PS)',
    lengthCm: 439,
    widthCm: 173,
    heightCm: 169,
    bumperHeightCm: 52,
    weightKg: 1170,
    coEmission: 'Rendah (Mild Hybrid)',
  },
  'BMW 320i': {
    category: 'Luxury Sport Sedan (G20)',
    powertrain: 'ICE',
    engine: '2.0L TwinPower Turbo (184 HP)',
    lengthCm: 471,
    widthCm: 182,
    heightCm: 144,
    bumperHeightCm: 46,
    weightKg: 1545,
    coEmission: 'Standar Euro 6',
  },
  'Honda Brio': {
    category: 'City Hatchback',
    powertrain: 'ICE',
    engine: '1.2L i-VTEC (90 PS)',
    lengthCm: 381,
    widthCm: 168,
    heightCm: 148,
    bumperHeightCm: 48,
    weightKg: 935,
    coEmission: 'Rendah (City Car)',
  },
  'Toyota Fortuner': {
    category: 'Large Ladder-Frame SUV',
    powertrain: 'ICE',
    engine: '2.8L 1GD-FTV VNT Turbo Diesel (204 PS)',
    lengthCm: 479,
    widthCm: 185,
    heightCm: 183,
    bumperHeightCm: 62,
    weightKg: 2130,
    coEmission: 'Tinggi (Diesel 2.8L)',
  },
  'Mazda CX-5': {
    category: 'Premium Medium SUV',
    powertrain: 'ICE',
    engine: '2.5L Skyactiv-G (190 PS)',
    lengthCm: 457,
    widthCm: 184,
    heightCm: 168,
    bumperHeightCm: 55,
    weightKg: 1610,
    coEmission: 'Standar Euro 5',
  },
  'Toyota Alphard': {
    category: 'Luxury VIP MPV • Hybrid',
    powertrain: 'HEV',
    engine: '2.5L A25A-FXS Hybrid (250 PS)',
    lengthCm: 501,
    widthCm: 185,
    heightCm: 194,
    bumperHeightCm: 54,
    weightKg: 2290,
    coEmission: 'Rendah (Hybrid VIP)',
  },
  'Tesla Model 3': {
    category: 'Electric Fastback Sedan • BEV',
    powertrain: 'EV',
    engine: 'Rear-Wheel Drive LFP 60 kWh (283 HP)',
    lengthCm: 472,
    widthCm: 185,
    heightCm: 144,
    bumperHeightCm: 47,
    weightKg: 1760,
    coEmission: '0 g/km (Zero Emission)',
  },
  'Wuling Air EV': {
    category: 'Micro Electric City Car • BEV',
    powertrain: 'EV',
    engine: 'Permanent Magnet Sync Motor 26.7 kWh (40 HP)',
    lengthCm: 297,
    widthCm: 150,
    heightCm: 163,
    bumperHeightCm: 50,
    weightKg: 860,
    coEmission: '0 g/km (Zero Emission)',
  },
  'BYD Atto 3': {
    category: 'Electric Compact SUV • BEV',
    powertrain: 'EV',
    engine: 'Blade Battery 60.5 kWh (204 PS)',
    lengthCm: 445,
    widthCm: 187,
    heightCm: 161,
    bumperHeightCm: 54,
    weightKg: 1750,
    coEmission: '0 g/km (Zero Emission)',
  },
  'Honda Vario 160': {
    category: 'Automatic Scooter • ABS',
    powertrain: 'ICE',
    engine: '156.9cc eSP+ 4-Katup (15.4 PS)',
    lengthCm: 192,
    widthCm: 67,
    heightCm: 108,
    bumperHeightCm: 45,
    weightKg: 117,
    coEmission: 'Rendah (Motor)',
  },
};

export function getVehicleSpec(model = '', kind = 'car', distanceCm = 48) {
  const base =
    VEHICLE_SPECS[model] ||
    (kind === 'moto'
      ? {
          category: 'Urban Commuter Motorcycle',
          powertrain: 'ICE',
          engine: '150cc Fuel Injection',
          lengthCm: 190,
          widthCm: 68,
          heightCm: 107,
          bumperHeightCm: 45,
          weightKg: 115,
          coEmission: 'Rendah (Motor)',
        }
      : {
          category: 'Passenger Car • Multi-Purpose',
          powertrain: model.toLowerCase().includes('ev') ? 'EV' : 'ICE',
          engine: '1.5L Dual VVT-i (107 PS)',
          lengthCm: 442,
          widthCm: 176,
          heightCm: 160,
          bumperHeightCm: 52,
          weightKg: 1240,
          coEmission: 'Standar Euro 4',
        });

  const slotLengthCm = kind === 'moto' ? 230 : 550;
  const slotWidthCm = kind === 'moto' ? 90 : 250;
  // Posisi ujung depan kendaraan terhadap garis bibir jalur (positif = masih di dalam kotak, negatif = menonjol keluar!)
  const frontMarginCm = slotLengthCm - (distanceCm + base.lengthCm);
  const sideMarginCm = Math.round((slotWidthCm - base.widthCm) / 2);

  return {
    ...base,
    model: model || (kind === 'moto' ? 'Honda Vario 160' : 'Toyota Corolla Cross'),
    slotLengthCm,
    slotWidthCm,
    frontMarginCm,
    sideMarginCm,
    protruding: frontMarginCm < 0,
  };
}
