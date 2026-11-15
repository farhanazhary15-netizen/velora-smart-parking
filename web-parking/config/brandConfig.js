// ============================================================================
// WHITE-LABEL & MULTI-PRESET BRAND CONFIGURATION
// Mendukung switching instan antara:
// 1. "commercial" (Default) -> Apartemen, Gedung Perkantoran, Mall, RS (B2B)
// 2. "campus"               -> Mode Akademik / Studi Kasus Kampus (FEB & FKS)
// ============================================================================

export const BRAND_PRESETS = {
  commercial: {
    id: 'commercial',
    modeBadge: '🏢 Mode: Properti Komersial',
    brandName: 'NexPark Enterprise',
    shortBrand: 'NEXPARK',
    tagline: 'Enterprise Smart Parking & Building Access',
    logo: '/assets/logo-brand.svg',
    logoAlt: 'NexPark Enterprise',
    heroPoster: '/assets/hero-commercial.svg',
    useCampusVideo: false, // Gunakan visual arsitektur gedung komersial modern
    eyebrow: 'NEXPARK INTELLIGENT ACCESS',
    heroDescID:
      'Sistem manajemen parkir pintar terintegrasi untuk apartemen, gedung perkantoran, dan kawasan komersial — menghubungkan Access Pass, validasi kendaraan, kapasitas real-time, dan smart barrier gate.',
    heroDescEN:
      'Integrated smart parking management system for apartments, office towers, and commercial estates — connecting Access Passes, vehicle validation, real-time capacity, and smart barrier gates.',
    featureSecurityDesc: 'Validasi Access Pass, RFID, & kendaraan terintegrasi.',
    realtimeDesc:
      'Pantau okupansi slot parkir secara real-time untuk membantu penghuni, tenant, dan pengunjung menemukan area parkir yang tersedia.',
    photoCaptionTitle: 'NexPark Smart Hub',
    photoCaptionSub: 'Tower A (Residence) & Tower B (Office Plaza)',
    navSectionBadge: 'SMART BUILDING GIS',
    navSectionTitle: 'Navigasi Kawasan & Denah 3D',
    navSectionDesc:
      'Peta navigasi 3D Isometrik yang menampilkan detail tata letak parkir Tower A (Apartemen & Hunian), Tower B (Gedung Perkantoran & Plaza), serta jalur sirkulasi kendaraan secara presisi.',
    statusZoneLabel: '📍 ZONA TOWER A & TOWER B: TERHUBUNG',
    howSub: 'Proses otomatis dari tap Access Card / QR hingga kendaraan masuk ke slot parkir gedung.',
    step1Title: 'Tap Access Pass / QR',
    step1Desc: 'Penghuni, karyawan, atau tamu melakukan tap Access Card / scan QR pada terminal gerbang.',
    step2Desc: 'Sistem memvalidasi status kartu, langganan member, reservasi slot, dan Anti-Passback.',
    idLabel: 'ID Akses / Pass',
    idPlaceholder: 'Contoh: ICT01, ICT001, atau D 7540 RPX',
    secondaryIdLabel: 'ID Unit / Tenant',
    groupLabel: 'Tower / Kategori Tenant',
    userRoleLabel: 'Penghuni & Tenant',
    appModalMenuLabel: 'App Penghuni (Mobile)',
    appModalHeaderSub: 'NEXPARK RESIDENT & TENANT PASS',
    appModalTitle: 'NexPark Mobile Pass',
    studentModeMenuLabel: '🏢 Resident Pass',
    studentModeTitle: 'Resident & Corporate Tenant Portal',
    studentModeDesc: 'Tampilan profil digital, status langganan, dan posisi parkir untuk penghuni apartemen / karyawan gedung.',
    gateAName: 'Gate A (Main Entry - Tower A)',
    gateBName: 'Gate B (Main Exit - Tower A)',
    zoneAName: 'Tower A (North Residence)',
    zoneBName: 'Tower B (South Office Plaza)',
    zoneAShort: 'Tower A (Hunian)',
    zoneBShort: 'Tower B (Perkantoran)',
    adminControlDesc: 'Panel pengelolaan NexPark Enterprise — Apartemen, Gedung Perkantoran, & Kawasan Komersial.',
    loginSub: 'Masuk menggunakan akun pengelola fasilitas NexPark Enterprise.',
    mapModalSub: 'Visualisasi spasial & sensor IoT area parkir Tower A (Residence) & Tower B (Commercial).',
    tickerActivePrefix: '🟢 Sistem NexPark Aktif.',
    tickerZoneSuffix: 'slot tersedia di Basement Tower A & B. Standby menerima akses...',
  },

  campus: {
    id: 'campus',
    modeBadge: '🎓 Mode: Studi Kampus',
    brandName: 'Smart Parking Tel-U',
    shortBrand: 'SMART PARKING TEL-U',
    tagline: 'Smart Campus Parking System',
    logo: '/assets/logo-telu.png',
    logoAlt: 'Smart Parking Kampus',
    heroPoster: '/assets/telu-campus.jpeg',
    useCampusVideo: true,
    eyebrow: 'SMART PARKING TEL-U',
    heroDescID:
      'Sistem parkir digital Telkom University yang menghubungkan KTM, validasi kendaraan, kapasitas parkir, dan gate dalam satu pengalaman yang modern.',
    heroDescEN:
      "Telkom University's digital parking system connecting student IDs, vehicle validation, parking capacity, and gates in one modern experience.",
    featureSecurityDesc: 'Validasi KTM dan kendaraan terintegrasi.',
    realtimeDesc:
      'Pantau kapasitas parkir secara real-time untuk membantu mahasiswa menemukan slot yang tersedia.',
    photoCaptionTitle: 'Telkom University',
    photoCaptionSub: 'Bandung — Smart Campus Parking (FEB & FKS)',
    navSectionBadge: 'VISUALISASI PINTAR',
    navSectionTitle: 'Navigasi Kampus',
    navSectionDesc:
      'Peta navigasi 3D Isometrik yang menampilkan detail tata letak Gedung Fakultas Ekonomi dan Bisnis (FEB), Fakultas Komunikasi dan Ilmu Sosial (FKS), serta area di sekitar kampus.',
    statusZoneLabel: '📍 ZONA FEB & FKS: TERHUBUNG',
    howSub: 'Proses sederhana dari KTM sampai kendaraan masuk area parkir.',
    step1Title: 'Tap KTM',
    step1Desc: 'Mahasiswa melakukan tap KTM pada reader di gerbang parkir.',
    step2Desc: 'Sistem mengecek KTM, kendaraan, dan status parkir (Anti-Passback).',
    idLabel: 'ID KTM / RFID',
    idPlaceholder: 'Contoh: ICT01, ICT001, atau D 7540 RPX',
    secondaryIdLabel: 'NIM',
    groupLabel: 'Fakultas / Prodi',
    userRoleLabel: 'Mahasiswa & Civitas',
    appModalMenuLabel: 'App Mahasiswa',
    appModalHeaderSub: 'SMART PARKING STUDENT APP',
    appModalTitle: 'Telkom University',
    studentModeMenuLabel: '🎓 Student Mode',
    studentModeTitle: 'Student Portal Pass',
    studentModeDesc: 'Tampilan profil digital kendaraan untuk mahasiswa dan civitas akademika.',
    gateAName: 'Gate A (Masuk FEB)',
    gateBName: 'Gate B (Keluar FEB)',
    zoneAName: 'Zona Parkir FEB',
    zoneBName: 'Zona Parkir FKS',
    zoneAShort: 'Parkir FEB',
    zoneBShort: 'Parkir FKS',
    adminControlDesc: 'Panel pengelolaan Smart Parking Kampus & Fasilitas Terpadu.',
    loginSub: 'Masuk menggunakan akun pengelola Smart Parking (KORLAP / ICT).',
    mapModalSub: 'Visualisasi spasial area parkir Fakultas Ekonomi & Bisnis (FEB) dan FKS.',
    tickerActivePrefix: '🟢 Sistem Parkir Aktif.',
    tickerZoneSuffix: 'slot tersedia di Zona FEB & FKS. Standby menerima akses...',
  },
};

// Helper untuk memetakan atribut Fakultas/Prodi ke Unit Apartemen/Tenant Gedung saat di mode Komersial
export function getVehicleOrganization(vehicle, brandMode = 'commercial') {
  if (!vehicle) return '-';
  if (brandMode === 'campus') {
    return vehicle.faculty || 'Fakultas Ekonomi dan Bisnis';
  }
  if (vehicle.commercialUnit) return vehicle.commercialUnit;

  // Pemetaan deterministik dari data kendaraan yang ada agar tampak seperti data penghuni apartemen & tenant gedung
  const num = parseInt((vehicle.ktm || '1').replace(/\D/g, ''), 10) || 1;
  const units = [
    'Tower A — Apt. Unit 1204 (Resident)',
    'Tower B — Lt. 8 PT Nusantara Digital (Corporate Tenant)',
    'Tower A — Apt. Unit 0910 (Resident)',
    'Tower B — Lt. 15 Bank Mandiri Regional (VIP Tenant)',
    'Tower A — Penthouse 2101 (VIP Resident)',
    'Tower B — Lt. 5 Creative Hub Co-Working (Tenant)',
    'Tower A — Apt. Unit 0508 (Resident)',
    'South Wing — Retail & F&B Management (Merchant)',
  ];
  return units[(num - 1) % units.length];
}

// Helper untuk memetakan NIM ke Nomor Unit / Badge Korporat saat di mode Komersial
export function getVehicleSecondaryId(vehicle, brandMode = 'commercial') {
  if (!vehicle) return '-';
  if (brandMode === 'campus') {
    return vehicle.nim || '-';
  }
  const num = parseInt((vehicle.ktm || '1').replace(/\D/g, ''), 10) || 1;
  const prefix = num % 2 === 0 ? 'TWR-B' : 'TWR-A';
  return `${prefix}-${String(100 + num).padStart(4, '0')}`;
}
