/* ===== SMART PARKING TEL-U — DATA / STATE LAYER ===== */
/* Bagian ini bertindak sebagai 'Database' lokal untuk prototipe ini.
   Semua data mahasiswa, kendaraan, kapasitas, dan riwayat aktivitas disimpan
   menggunakan LocalStorage agar tidak hilang saat browser di-refresh. */

const KEY = "smartParkingTelU_v2";
let data = JSON.parse(localStorage.getItem(KEY) || "null") || {
  capacity: 500,
  vehicles: [
    {
      ktm: "ICT01",
      name: "Rajakanyuy",
      nim: "1201234567",
      plat: "D 1234 ABC",
      type: "Motor",
      model: "Yamaha XSR 155",
      brand: "Yamaha",
      color: "Hitam",
      status: "OUTSIDE",
      faculty: "Fakultas Ekonomi dan Bisnis",
      major: "S1 Manajemen Bisnis Telekomunikasi & Informatika",
      year: "2024",
      semester: "5",
      email: "rajakanyuy@student.telkomuniversity.ac.id",
      phone: "0812-0000-0001",
    },
    {
      ktm: "ICT02",
      name: "Adindun",
      nim: "1201234568",
      plat: "D 5678 XYZ",
      type: "Motor",
      model: "Honda Vario 160",
      brand: "Honda",
      color: "Putih",
      status: "OUTSIDE",
      faculty: "Fakultas Ekonomi dan Bisnis",
      major: "S1 Manajemen",
      year: "2024",
      semester: "5",
      email: "adindun@student.telkomuniversity.ac.id",
      phone: "0812-0000-0002",
    },
    {
      ktm: "ICT03",
      name: "Rapuy",
      nim: "1201234569",
      plat: "D 9012 DEF",
      type: "Motor",
      model: "Yamaha NMAX",
      brand: "Yamaha",
      color: "Biru",
      status: "OUTSIDE",
      faculty: "Fakultas Informatika",
      major: "S1 Informatika",
      year: "2023",
      semester: "7",
      email: "rapuy@student.telkomuniversity.ac.id",
      phone: "0812-0000-0003",
    },
  ],
  activities: [],
};

// Backward-compatible student fields for data created by older versions
data.vehicles = data.vehicles.map((v) => ({
  ...v,
  nim: v.nim || "-",
  faculty: v.faculty || "Belum diisi",
  major: v.major || "Belum diisi",
  year: v.year || "-",
  semester: v.semester || "-",
  email: v.email || "-",
  phone: v.phone || "-",
  brand: v.brand || "-",
  color: v.color || "-",
}));

// Fungsi untuk MENYIMPAN perubahan data ke memori browser (LocalStorage)
function save() {
  localStorage.setItem(KEY, JSON.stringify(data));
  render();
}

// Fungsi untuk MENGHITUNG jumlah kendaraan yang statusnya sedang 'INSIDE' (di dalam)
function occ() {
  return data.vehicles.filter((v) => v.status === "INSIDE").length;
}

// Fungsi untuk MENCATAT riwayat aktivitas (Tap In/Out) ke dalam tabel
function log(ktm, action, status) {
  data.activities.unshift({
    time: new Date().toLocaleTimeString("id-ID"),
    ktm,
    action,
    status,
  });
}

function find() {
  return data.vehicles.find(
    (v) =>
      v.ktm.toLowerCase() ===
      document.getElementById("ktmInput").value.trim().toLowerCase(),
  );
}

function maintenanceState() {
  return JSON.parse(localStorage.getItem("spMaintenance") || "{}");
}

function successfulActivities() {
  return data.activities.filter((x) => x.status === "SUCCESS");
}


