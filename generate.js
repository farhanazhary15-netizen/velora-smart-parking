const fs = require("fs");
const path =
  "C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/js/data.js";

let dataJs = fs.readFileSync(path, "utf8");

const names = [
  "Mochamad Farhan Azhari",
  "Alif Dzaka Khairul Anam",
  "Sajidan",
  "Rafli",
  "Andreuw",
  "Budi Santoso",
  "Siti Aminah",
  "Agus Setiawan",
  "Dewi Lestari",
  "Hendra Gunawan",
  "Putri Andini",
  "Rizky Pratama",
  "Ayu Lestari",
  "Wahyu Hidayat",
  "Nadia Safitri",
  "Dedi Supriyadi",
  "Rina Marlina",
  "Fajar Ramadhan",
  "Dina Fitriani",
  "Eko Prasetyo",
  "Maya Sari",
  "Rangga Wijaya",
  "Siska Amelia",
  "Aditya Nugroho",
  "Indah Permata",
  "Reza Pahlevi",
  "Citra Kirana",
  "Dicky Darmawan",
  "Wulan Guritno",
  "Fikri Haikal",
  "Gita Gutawa",
  "Iqbal Ramadhan",
  "Kiki Fatmala",
  "Lukman Hakim",
  "Mita Diran",
  "Niko Al Hakim",
  "Olla Ramlan",
  "Panji Pragiwaksono",
  "Qory Sandioriva",
  "Raffi Ahmad",
  "Syahnaz Sadiqah",
  "Tora Sudiro",
  "Ussy Sulistiawaty",
  "Vino G Bastian",
  "Wendi Cagur",
  "Xena",
  "Yayan Ruhian",
  "Zaskia Adya Mecca",
  "Ariel Tatum",
  "Bunga Citra Lestari",
];

const faculties = [
  "Fakultas Ekonomi dan Bisnis",
  "Fakultas Komunikasi dan Ilmu Sosial",
];
const majors = {
  "Fakultas Ekonomi dan Bisnis": ["S1 Manajemen", "S1 Akuntansi", "S1 MBTI"],
  "Fakultas Komunikasi dan Ilmu Sosial": [
    "S1 Ilmu Komunikasi",
    "S1 Administrasi Bisnis",
    "S1 Hubungan Masyarakat",
  ],
};
const brands = ["Honda", "Yamaha", "Suzuki", "Kawasaki"];
const models = {
  Honda: ["Vario 160", "Beat", "Scoopy", "PCX"],
  Yamaha: ["NMAX", "Aerox", "Mio", "XSR 155"],
  Suzuki: ["GSX-R150", "Nex II", "Satria F150"],
  Kawasaki: ["Ninja 250", "KLX 150"],
};
const colors = ["Hitam", "Putih", "Merah", "Biru", "Silver", "Abu-abu"];

const vehicles = [];
for (let i = 0; i < 50; i++) {
  const ktm = "ICT" + String(i + 1).padStart(3, "0");
  const name = names[i];
  const nim = "12012" + String(Math.floor(Math.random() * 90000) + 10000);
  const plat =
    "D " +
    (Math.floor(Math.random() * 9000) + 1000) +
    " " +
    String.fromCharCode(65 + Math.floor(Math.random() * 26)) +
    String.fromCharCode(65 + Math.floor(Math.random() * 26)) +
    String.fromCharCode(65 + Math.floor(Math.random() * 26));
  const type = "Motor";
  const brand = brands[Math.floor(Math.random() * brands.length)];
  const model = models[brand][Math.floor(Math.random() * models[brand].length)];
  const color = colors[Math.floor(Math.random() * colors.length)];

  const status = Math.random() > 0.4 ? "INSIDE" : "OUTSIDE";

  const faculty = faculties[Math.floor(Math.random() * faculties.length)];
  const major =
    majors[faculty][Math.floor(Math.random() * majors[faculty].length)];
  const year = "202" + Math.floor(Math.random() * 5);
  const semester = String(Math.floor(Math.random() * 8) + 1);
  const email =
    name.split(" ")[0].toLowerCase() + "@student.telkomuniversity.ac.id";
  const phone =
    "0812" + String(Math.floor(Math.random() * 90000000) + 10000000);

  vehicles.push({
    ktm,
    name,
    nim,
    plat,
    type,
    model,
    brand,
    color,
    status,
    faculty,
    major,
    year,
    semester,
    email,
    phone,
  });
}

const vStr = JSON.stringify(vehicles, null, 4);

let idxStart = dataJs.indexOf("vehicles: [");
let idxEnd = dataJs.indexOf("activities: [");
if (idxStart > -1 && idxEnd > -1) {
  let newDataJs =
    dataJs.substring(0, idxStart) +
    "capacity: 500,\n  vehicles: " +
    vStr +
    ",\n  " +
    dataJs.substring(idxEnd);
  fs.writeFileSync(path, newDataJs, "utf8");
  console.log("Successfully generated 50 users.");
} else {
  console.log("Error parsing data.js", idxStart, idxEnd);
}
