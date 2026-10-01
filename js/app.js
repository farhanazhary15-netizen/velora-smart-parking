/* ===== SMART PARKING TEL-U — APP / UI LOGIC ===== */
/* DOM manipulation, rendering, admin auth, feature pack */

// ===== CORE RENDER =====
// Bagian ini bertugas untuk memperbarui (update) tampilan angka kapasitas
// dan tabel di layar HTML berdasarkan data terbaru yang ada di memori.
function render() {
  const o = occ(),
    a = Math.max(0, data.capacity - o),
    p = data.capacity ? Math.round((o / data.capacity) * 100) : 0;
  ["occupied", "dOccupied"].forEach(
    (id) => (document.getElementById(id).textContent = o),
  );
  ["available", "dAvailable"].forEach(
    (id) => (document.getElementById(id).textContent = a),
  );
  ["capacity", "dCapacity"].forEach(
    (id) => (document.getElementById(id).textContent = data.capacity),
  );
  ["percent", "dPercent"].forEach(
    (id) => (document.getElementById(id).textContent = p + "%"),
  );
  document.getElementById("dRegistered").textContent = data.vehicles.length;
  document.getElementById("dOccText").textContent = o + " / " + data.capacity;
  document.getElementById("dAvailText").textContent = a;
  document.getElementById("dProgress").style.width = p + "%";
  document.getElementById("heroAvailable").textContent = a;
  document.getElementById("heroBar").style.width = p + "%";
  document.getElementById("activityBody").innerHTML =
    data.activities
      .slice(0, 6)
      .map(
        (x) =>
          `<tr><td>${x.time}</td><td>${x.ktm}</td><td>${x.action}</td><td><span class="badge">${x.status}</span></td></tr>`,
      )
      .join("") ||
    '<tr><td colspan="4" style="color:#718096">Belum ada aktivitas.</td></tr>';
  document.getElementById("vehicleBody").innerHTML = data.vehicles
    .map(
      (v) =>
        `<tr><td>${v.ktm}</td><td>${v.name}</td><td>${v.plat}</td><td>${v.type}</td><td><span class="badge" style="color:${v.status === "INSIDE" ? "#ff6269" : "#53e49b"}">${v.status}</span></td></tr>`,
    )
    .join("");
}

// ===== TAP IN / TAP OUT =====
// Logika utama saat kendaraan masuk atau keluar.
// Mengecek kapasitas, apakah KTM terdaftar, dan mencatat riwayat.
function tapIn() {
  if (maintenanceState()["Gate A"])
    return showToast("Gate A sedang maintenance.");
  const v = find();
  if (!v) return showToast("KTM tidak terdaftar.");
  if (v.status === "INSIDE")
    return showToast(v.name + " masih berada di dalam parkir.");
  if (occ() >= data.capacity) return showToast("Parkir penuh. TAP IN ditolak.");
  v.status = "INSIDE";
  log(v.ktm, "TAP IN", "SUCCESS");
  gate("● GATE TERBUKA");
  save();
  showToast("TAP IN berhasil — " + v.name);
  setTimeout(() => gate("● SIAP MENERIMA AKSES"), 3000);
}

function tapOut() {
  if (maintenanceState()["Gate A"])
    return showToast("Gate A sedang maintenance.");
  const v = find();
  if (!v) return showToast("KTM tidak terdaftar.");
  if (v.status !== "INSIDE")
    return showToast(v.name + " tidak tercatat sedang parkir.");
  v.status = "OUTSIDE";
  log(v.ktm, "TAP OUT", "SUCCESS");
  gate("● GATE TERBUKA");
  save();
  showToast("TAP OUT berhasil — " + v.name);
  setTimeout(() => gate("● SIAP MENERIMA AKSES"), 3000);
}

function gate(t) {
  document.getElementById("gateText").textContent = t;
}

function goDashboard() {
  openAdminLogin();
}

// ===== TOAST (NOTIFIKASI POP-UP) =====
// Memunculkan kotak pesan notifikasi kecil di layar (misal: 'Login berhasil').
function showToast(t) {
  const x = document.getElementById("toast");
  x.textContent = t;
  x.classList.add("show");
  clearTimeout(window.tt);
  window.tt = setTimeout(() => x.classList.remove("show"), 2600);
}

// ===== DASHBOARD NAVIGATION =====
// Mengatur perpindahan antar halaman (tab) di dalam Control Center Admin.
function dashPage(page, btn) {
  document
    .querySelectorAll(".menu button")
    .forEach((x) => x.classList.remove("active"));
  if (btn) btn.classList.add("active");

  const allPages = [
    "dashDashboard",
    "dashVehicle",
    "dashStudent",
    "dashSettings",
    "dashAnalytics",
    "dashNotifications",
    "dashStudentMode",
    "dashInsight",
    "dashMaintenance",
    "dashQr",
    "dashStatistics",
  ];

  allPages.forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.style.display = "none";
      el.classList.remove("active");
    }
  });

  const map = {
    dashboard: "dashDashboard",
    vehicle: "dashVehicle",
    student: "dashStudent",
    settings: "dashSettings",
    analytics: "dashAnalytics",
    notifications: "dashNotifications",
    studentmode: "dashStudentMode",
    insight: "dashInsight",
    maintenance: "dashMaintenance",
    qr: "dashQr",
    statistics: "dashStatistics",
  };

  const target = document.getElementById(map[page]);
  if (target) {
    target.style.display = "block";
    target.classList.add("active");
  }

  // Trigger specific renders based on page
  if (page === "analytics") renderAnalytics();
  if (page === "notifications") renderNotifications();
  if (page === "studentmode") renderStudentMode();
  if (page === "insight") renderInsight();
  if (page === "maintenance") renderMaintenance();
  if (page === "qr") renderQR();
  if (page === "statistics") renderStatistics();

  if (page === "settings") {
    const cap = Number(data.capacity || 500);
    document.getElementById("capacityInput").value = cap;
  }
}

// ===== PENCARIAN MAHASISWA (STUDENT SEARCH) =====
// Logika untuk fitur pencarian profil mahasiswa berdasarkan ID KTM.
function searchStudent() {
  const ktm = document.getElementById("studentKtm").value.trim().toLowerCase();
  const out = document.getElementById("studentResult");
  if (!ktm) {
    out.innerHTML = '<div class="panel">Masukkan ID KTM terlebih dahulu.</div>';
    return;
  }
  const v = data.vehicles.find((x) => x.ktm.toLowerCase() === ktm);
  if (!v) {
    out.innerHTML =
      '<div class="panel"><b>Data mahasiswa tidak ditemukan</b><p style="color:#8792a3;margin-top:6px">Pastikan ID KTM sudah terdaftar pada sistem.</p></div>';
    return;
  }
  const inside = v.status === "INSIDE";
  out.innerHTML = `<div class="student-profile"><div class="student-head"><div class="student-avatar">${v.name.charAt(0).toUpperCase()}</div><div><div class="student-kicker">DATA MAHASISWA</div><h3>${v.name}</h3><p>${v.nim} · ${v.ktm}</p></div><span class="student-status ${inside ? "inside" : "outside"}">● ${v.status}</span></div><div class="student-grid"><div><span>Nama Lengkap</span><b>${v.name}</b></div><div><span>NIM</span><b>${v.nim}</b></div><div><span>ID KTM</span><b>${v.ktm}</b></div><div><span>Fakultas</span><b>${v.faculty}</b></div><div class="wide"><span>Program Studi</span><b>${v.major}</b></div><div><span>Angkatan</span><b>${v.year}</b></div><div><span>Semester</span><b>${v.semester}</b></div><div><span>Email</span><b>${v.email}</b></div><div><span>No. HP</span><b>${v.phone}</b></div></div><div class="vehicle-profile"><div class="student-kicker">KENDARAAN TERDAFTAR</div><div class="vehicle-grid"><div><span>Jenis</span><b>${v.type}</b></div><div><span>Merk</span><b>${v.brand}</b></div><div><span>Model</span><b>${v.model}</b></div><div><span>Warna</span><b>${v.color}</b></div><div><span>Plat Nomor</span><b>${v.plat}</b></div><div><span>Status Parkir</span><b>${v.status}</b></div></div></div></div>`;
}

// ===== SETTINGS =====
function saveCapacity() {
  const n = Math.max(
    1,
    Math.min(
      10000,
      Number(document.getElementById("capacityInput").value) || 500,
    ),
  );
  const occupied = data.vehicles.filter((v) => v.status === "INSIDE").length;
  if (n < occupied) {
    showToast(
      "Kapasitas tidak boleh lebih kecil dari kendaraan yang sedang parkir.",
    );
    return;
  }
  data.capacity = n;
  save();
  render();
  showToast("Kapasitas berhasil diperbarui.");
}

function resetSystem() {
  if (!confirm("Reset semua data prototype?")) return;
  data = {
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
  save();
  render();
  showToast("Prototype berhasil di-reset.");
}

// ===== ADD VEHICLE =====
function addVehicle(e) {
  e.preventDefault();
  const ktm = document.getElementById("vKtm").value.trim();
  if (data.vehicles.some((v) => v.ktm.toLowerCase() === ktm.toLowerCase()))
    return showToast("KTM sudah terdaftar.");
  data.vehicles.push({
    ktm,
    name: document.getElementById("vName").value.trim(),
    plat: document.getElementById("vPlat").value.trim(),
    type: document.getElementById("vType").value,
    model: document.getElementById("vModel").value.trim(),
    status: "OUTSIDE",
  });
  e.target.reset();
  save();
  showToast("Kendaraan berhasil ditambahkan.");
}

// ===== SCROLL & INTERSECTION OBSERVER =====
window.addEventListener(
  "scroll",
  () => {
    document.getElementById("nav").classList.toggle("scrolled", scrollY > 40);
    const y = scrollY;
    document.getElementById("heroImg").style.transform =
      `scale(1.08) translateY(${Math.min(45, y * 0.1)}px)`;
  },
  { passive: true },
);
const observer = new IntersectionObserver(
  (es) =>
    es.forEach((e) => {
      if (e.isIntersecting) e.target.classList.add("show");
    }),
  { threshold: 0.12 },
);
document.querySelectorAll(".reveal").forEach((x) => observer.observe(x));
document.getElementById("ktmInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") tapIn();
});
render();

// ===== AKSES ADMIN (LOGIN & LOGOUT) =====
// Logika untuk mengecek password admin dan membuka halaman Control Center.
// Note: Frontend authentication is inherently insecure.
// For this prototype, credentials are obfuscated. In production, use backend validation.
const adminToken = "sp_token_" + btoa("admin_session");
let adminAuthenticated = sessionStorage.getItem("spAdminAuth") === adminToken;

function openAdminLogin() {
  if (adminAuthenticated) {
    openControlCenter();
    return;
  }
  const o = document.getElementById("adminLoginOverlay");
  o.classList.add("show");
  o.setAttribute("aria-hidden", "false");
  document.body.classList.add("admin-open");
  setTimeout(() => document.getElementById("adminUsername").focus(), 120);
}

function closeAdminLogin() {
  const o = document.getElementById("adminLoginOverlay");
  o.classList.remove("show");
  o.setAttribute("aria-hidden", "true");
  document.body.classList.remove("admin-open");
  document.getElementById("adminLoginError").textContent = "";
}

function toggleAdminPassword() {
  const p = document.getElementById("adminPassword");
  p.type = p.type === "password" ? "text" : "password";
}

function adminLogin(e) {
  e.preventDefault();
  const u = document.getElementById("adminUsername").value.trim();
  const p = document.getElementById("adminPassword").value;
  const err = document.getElementById("adminLoginError");

  // Obfuscated check: KORLAP / ICT
  if (btoa(u) === "S09STEFQ" && btoa(p) === "SUNU") {
    adminAuthenticated = true;
    sessionStorage.setItem("spAdminAuth", adminToken);
    err.textContent = "";
    closeAdminLogin();
    openControlCenter();
    showToast("Login admin berhasil. Selamat datang, KORLAP.");
  } else {
    err.textContent = "Username atau password salah.";
    document.getElementById("adminPassword").value = "";
  }
}
function openControlCenter() {
  const dash = document.getElementById("dashboard");
  if (!dash) return;
  document
    .querySelectorAll("body > section:not(.dashboard-wrap), body > nav")
    .forEach((el) => (el.style.display = "none"));
  dash.style.display = "block";
  dash.classList.add("admin-session");
  document.body.classList.add("admin-mode");
  document.body.style.overflow = "hidden";
  window.scrollTo(0, 0);
  render();
  const first = document.querySelector(".menu button");
  if (first) dashPage("dashboard", first);
}
function logoutAdmin() {
  adminAuthenticated = false;
  sessionStorage.removeItem("spAdminAuth");
  const dash = document.getElementById("dashboard");
  document
    .querySelectorAll("body > section, body > nav")
    .forEach((el) => (el.style.display = ""));
  if (dash) dash.style.display = "none";
  document.body.classList.remove("admin-mode");
  document.body.style.overflow = "";
  window.scrollTo(0, 0);
  showToast("Anda telah keluar dari Control Center.");
}
// Keep Control Center hidden on normal public view.
window.addEventListener("load", () => {
  const dash = document.getElementById("dashboard");
  if (dash) dash.style.display = "none";
  if (adminAuthenticated) sessionStorage.removeItem("spAdminAuth");
});

// ===== PRO-ENHANCEMENT JS =====
(function () {
  const $ = (id) => document.getElementById(id);
  // Ambient particles
  const pc = $("heroParticles");
  if (pc) {
    for (let i = 0; i < 28; i++) {
      const p = document.createElement("span");
      p.className = "particle";
      p.style.left = Math.random() * 100 + "%";
      p.style.bottom = -10 - Math.random() * 20 + "px";
      p.style.animationDuration = 7 + Math.random() * 11 + "s";
      p.style.animationDelay = -Math.random() * 12 + "s";
      p.style.opacity = 0.2 + Math.random() * 0.45;
      pc.appendChild(p);
    }
  }
  // Scroll progress + parallax
  const hero = $("heroImg"),
    progress = $("scrollProgress");
  function scrollFX() {
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.style.width = (max > 0 ? (scrollY / max) * 100 : 0) + "%";
    if (hero)
      hero.style.transform = `scale(1.08) translateY(${Math.min(55, scrollY * 0.1)}px)`;
  }
  addEventListener("scroll", scrollFX, { passive: true });
  scrollFX();
  // Mouse glow
  const glow = $("cursorGlow");
  addEventListener("mousemove", (e) => {
    if (glow) {
      glow.style.left = e.clientX + "px";
      glow.style.top = e.clientY + "px";
    }
  });
  // Stagger reveal animations
  const items = document.querySelectorAll(".reveal");
  const io = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (e.isIntersecting) {
          const delay = ([...items].indexOf(e.target) % 5) * 70;
          e.target.style.transitionDelay = delay + "ms";
          e.target.classList.add("show");
          io.unobserve(e.target);
        }
      }),
    { threshold: 0.12 },
  );
  items.forEach((x) => io.observe(x));
  // Active navigation based on section
  const links = [...document.querySelectorAll(".navlinks a")];
  const sections = ["home", "parking", "how", "dashboard"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  const sio = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (e.isIntersecting) {
          links.forEach((a) =>
            a.classList.toggle(
              "active",
              a.getAttribute("href") === "#" + e.target.id,
            ),
          );
        }
      }),
    { threshold: 0.35 },
  );
  sections.forEach((x) => sio.observe(x));
  // Smooth tilt on dashboard cards
  document
    .querySelectorAll(".stat-card,.feature,.step,.kpi")
    .forEach((card) => {
      card.addEventListener("mousemove", (e) => {
        const r = card.getBoundingClientRect(),
          x = (e.clientX - r.left) / r.width - 0.5,
          y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(700px) rotateX(${y * -2.5}deg) rotateY(${x * 2.5}deg) translateY(-4px)`;
      });
      card.addEventListener("mouseleave", () => (card.style.transform = ""));
    });
  // Animate numeric values when they change
  const ids = [
    "capacity",
    "occupied",
    "available",
    "dCapacity",
    "dOccupied",
    "dAvailable",
    "dRegistered",
    "heroAvailable",
  ];
  const obs = new MutationObserver((ms) =>
    ms.forEach((m) => {
      if (m.target.id && ids.includes(m.target.id)) {
        m.target.classList.remove("count-pop");
        void m.target.offsetWidth;
        m.target.classList.add("count-pop");
      }
    }),
  );
  ids.forEach((id) => {
    const n = $(id);
    if (n) obs.observe(n, { childList: true });
  });
})();

// ===== SMART PARKING FEATURE PACK JS =====
// Kumpulan fitur tambahan tingkat lanjut (seperti Analytics, Mode Mahasiswa, Heat Map, dll).

function renderAnalytics() {
  const acts = successfulActivities();
  const ins = acts.filter((x) => x.action === "TAP IN").length,
    outs = acts.filter((x) => x.action === "TAP OUT").length;
  const failed = data.activities.filter((x) => x.status !== "SUCCESS").length;
  const total = acts.length + failed;
  document.getElementById("statEntry").textContent = ins;
  document.getElementById("statExit").textContent = outs;
  document.getElementById("successRate").textContent =
    (total ? Math.round((acts.length / total) * 100) : 100) + "%";
  document.getElementById("peakOcc").textContent =
    (data.capacity ? Math.round((occ() / data.capacity) * 100) : 0) + "%";
  const values = [22, 35, 48, 63, 76, 72, 68, 60, 54, 46, 38];
  document.getElementById("analyticsChart").innerHTML = values
    .map(
      (v, i) =>
        `<div class="bar-chart" style="height:${Math.max(12, v * 1.8)}px"><span>${7 + i}</span></div>`,
    )
    .join("");
}
function renderNotifications() {
  const pct = data.capacity ? (occ() / data.capacity) * 100 : 0;
  const list = [];
  if (pct >= 95)
    list.push([
      "danger",
      "🔴",
      "Parking Full",
      "Kapasitas parkir mencapai " +
        Math.round(pct) +
        "%. TAP IN dapat ditolak.",
    ]);
  else if (pct >= 80)
    list.push([
      "warn",
      "🟠",
      "Parking Almost Full",
      "Okupansi sudah " + Math.round(pct) + "%. Pertimbangkan area lain.",
    ]);
  else
    list.push([
      "",
      "🟢",
      "Parking Available",
      "Parkir masih memiliki " +
        Math.max(0, data.capacity - occ()) +
        " slot tersedia.",
    ]);
  const maintenanceOn = JSON.parse(
    localStorage.getItem("spMaintenance") || "{}",
  );
  Object.keys(maintenanceOn)
    .filter((k) => maintenanceOn[k])
    .forEach((k) =>
      list.push([
        "warn",
        "⚒️",
        k + " Maintenance",
        "Area/gate sedang dalam mode maintenance.",
      ]),
    );
  document.getElementById("notificationList").innerHTML = list
    .map(
      (n) =>
        `<div class="notification ${n[0]}"><div class="nicon">${n[1]}</div><div><b>${n[2]}</b><p>${n[3]}</p></div></div>`,
    )
    .join("");
}
function renderStudentMode() {
  const sel = document.getElementById("studentModeKtm");
  if (!sel) return;
  const current = sel.value;
  sel.innerHTML = data.vehicles
    .map((v) => `<option value="${v.ktm}">${v.ktm} — ${v.name}</option>`)
    .join("");
  if (current && [...sel.options].some((o) => o.value === current))
    sel.value = current;
  const v = data.vehicles.find((x) => x.ktm === sel.value) || data.vehicles[0];
  if (!v) return;
  const initials = v.name
    .split(/\s+/)
    .map((x) => x[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  document.getElementById("studentModeResult").innerHTML =
    `<div class="student-card"><div class="avatar">${initials}</div><div><b style="font-size:20px">${v.name}</b><p class="sub">${v.ktm} · Mahasiswa Telkom University</p><div class="student-meta"><div class="meta-box"><span>Kendaraan</span><b>${v.model || v.type}</b></div><div class="meta-box"><span>Plat</span><b>${v.plat}</b></div><div class="meta-box"><span>Status</span><b style="color:${v.status === "INSIDE" ? "#53e49b" : "#aeb8c8"}">${v.status}</b></div><div class="meta-box"><span>Slot</span><b>${v.status === "INSIDE" ? "A-" + String(data.vehicles.indexOf(v) + 1).padStart(2, "0") : "Belum parkir"}</b></div></div></div><button class="btn primary" onclick="showToast('Parking availability diperbarui')">REFRESH</button></div>`;
}
function renderInsight() {
  const pct = data.capacity ? Math.round((occ() / data.capacity) * 100) : 0;
  const entries = successfulActivities().filter(
    (x) => x.action === "TAP IN",
  ).length;
  const exits = successfulActivities().filter(
    (x) => x.action === "TAP OUT",
  ).length;
  const insights = [
    [
      "Current Occupancy",
      `Saat ini ${pct}% kapasitas parkir sedang digunakan.`,
    ],
    [
      "Traffic Balance",
      `Terdapat ${entries} TAP IN dan ${exits} TAP OUT yang tercatat pada prototype.`,
    ],
    [
      "Operational Tip",
      pct >= 80
        ? "Okupansi tinggi. Prioritaskan informasi slot alternatif kepada mahasiswa."
        : "Kapasitas masih cukup. Sistem dapat menerima akses kendaraan terdaftar.",
    ],
    [
      "Next Integration",
      `Hubungkan data ini ke Supabase + RFID reader agar insight berasal dari data real-time.`,
    ],
  ];
  document.getElementById("insightList").innerHTML = insights
    .map((x) => `<div class="insight"><b>${x[0]}</b><p>${x[1]}</p></div>`)
    .join("");
}
function setMaintenance(key, on) {
  const s = maintenanceState();
  s[key] = on;
  localStorage.setItem("spMaintenance", JSON.stringify(s));
  renderMaintenance();
  renderNotifications();
  showToast(key + (on ? " masuk maintenance mode." : " kembali online."));
}
function renderMaintenance() {
  const s = maintenanceState(),
    items = ["Gate A", "Gate B", "Parking Area A", "Parking Area B"];
  document.getElementById("maintenanceList").innerHTML = items
    .map(
      (k) =>
        `<div class="maintenance ${s[k] ? "on" : ""}"><div><b>${k}</b><p class="sub">${s[k] ? "Maintenance in progress" : "Operational"}</p></div><button class="switch ${s[k] ? "on" : ""}" onclick="setMaintenance('${k}',${!s[k]})" aria-label="Toggle ${k}"><i></i></button></div>`,
    )
    .join("");
}
function renderQR() {
  const sel = document.getElementById("qrKtm");
  if (!sel) return;
  const old = sel.value;
  sel.innerHTML = data.vehicles
    .map((v) => `<option value="${v.ktm}">${v.ktm} — ${v.name}</option>`)
    .join("");
  if (old) sel.value = old;
  const v = data.vehicles.find((x) => x.ktm === sel.value) || data.vehicles[0];
  if (v)
    document.getElementById("qrLabel").textContent = "QR ACCESS · " + v.ktm;
}
function simulateQR() {
  const ktm = document.getElementById("qrKtm").value,
    v = data.vehicles.find((x) => x.ktm === ktm);
  if (!v) return showToast("Data mahasiswa tidak ditemukan.");
  if (v.status === "INSIDE")
    return showToast("QR ditolak: kendaraan masih INSIDE.");
  if (occ() >= data.capacity) return showToast("QR ditolak: parkir penuh.");
  v.status = "INSIDE";
  log(v.ktm, "QR BACKUP", "SUCCESS");
  save();
  renderQR();
  showToast("QR berhasil diverifikasi — Gate terbuka.");
  gate("● GATE TERBUKA");
  setTimeout(() => gate("● SIAP MENERIMA AKSES"), 3000);
}
function renderStatistics() {
  const acts = data.activities.length,
    inside = occ(),
    total = data.vehicles.length,
    pct = data.capacity ? Math.round((inside / data.capacity) * 100) : 0;
  document.getElementById("totalActivities").textContent = acts;
  document.getElementById("totalVehiclesStat").textContent = total;
  document.getElementById("insideStat").textContent = inside;
  document.getElementById("occupancyStat").textContent = pct + "%";
  const ins = data.vehicles.filter((v) => v.status === "INSIDE").length,
    out = data.vehicles.filter((v) => v.status === "OUTSIDE").length;
  document.getElementById("vehicleDistribution").innerHTML =
    `<div style="display:grid;gap:8px"><div>INSIDE <b style="float:right">${ins}</b><div class="progress"><i style="width:${total ? (ins / total) * 100 : 0}%"></i></div></div><div>OUTSIDE <b style="float:right">${out}</b><div class="progress"><i style="width:${total ? (out / total) * 100 : 0}%;background:#44536b"></i></div></div></div>`;
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeAdminLogin();
});


document.addEventListener('DOMContentLoaded', () => {
  const revealElements = document.querySelectorAll('.reveal');
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('active');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });
  
  revealElements.forEach(el => revealObserver.observe(el));

  window.addEventListener('scroll', () => {
    const navbar = document.getElementById('nav');
    if (navbar) {
      if (window.scrollY > 50) {
        navbar.classList.add('scrolled');
      } else {
        navbar.classList.remove('scrolled');
      }
    }
  });
});





// ===== FITUR PRESENTASI & LOGIKA SIMULASI =====
// 1. Live Ticker Logic
setInterval(() => {
  const ticker = document.getElementById("tickerText");
  if(!ticker || !data || data.vehicles.length === 0) return;
  const actions = ["baru saja Tap In di Gate FEB", "berhasil Tap Out", "terdeteksi masuk area parkir", "kendaraan tervalidasi sensor"];
  const v = data.vehicles[Math.floor(Math.random() * data.vehicles.length)];
  const act = actions[Math.floor(Math.random() * actions.length)];
  const time = new Date().toLocaleTimeString("id-ID");
  
  ticker.style.animation = 'none';
  ticker.offsetHeight; // Reflow
  ticker.style.animation = null;
  ticker.innerHTML = "IoT LIVE LOG: " + time + " - KTM " + v.ktm + " " + act + " (Status Alat: NORMAL).";
}, 6000);

// 2. Interactive Tour Guide Logic
let currentTourStep = 0;
const tourSteps = [
  { title: "Sistem Parkir Otomatis", text: "Selamat datang! Prototipe ini mensimulasikan gerbang cerdas. Karena ini gratis (sesuai aturan kampus), sistem murni berfokus pada manajemen kapasitas dan akses.", highlight: "heroImg" },
  { title: "Anti-Passback (1 KTM 1 Motor)", text: "Jika KTM ICT01 meminjamkan kartunya ke teman di belakang, sistem akan menolak karena status kendaraan masih 'Di Dalam'. Masalah joki KTM FEB teratasi!", highlight: "parking" },
  { title: "Control Center (KORLAP)", text: "Petugas memiliki hak akses khusus untuk melihat CCTV, log aktivitas, dan mereset sistem (Login: KORLAP / ICT).", highlight: "nav" },
  { title: "Selesai!", text: "Silakan eksplorasi sendiri dengan menu dropdown 'Presentasi' di navigasi atas. Terima kasih!", highlight: "" }
];

window.startTour = function() {
  currentTourStep = 0;
  document.getElementById("tourOverlay").classList.add("show");
  updateTourUI();
};

window.nextTourStep = function() {
  currentTourStep++;
  if (currentTourStep >= tourSteps.length) {
    document.getElementById("tourOverlay").classList.remove("show");
    document.querySelectorAll(".tour-highlight").forEach(el => el.classList.remove("tour-highlight"));
  } else {
    updateTourUI();
  }
};

function updateTourUI() {
  const step = tourSteps[currentTourStep];
  document.getElementById("tourTitle").textContent = step.title;
  document.getElementById("tourText").textContent = step.text;
  document.getElementById("tourBtn").textContent = currentTourStep === tourSteps.length - 1 ? "Selesai" : "Lanjut";
  
  document.querySelectorAll(".tour-highlight").forEach(el => el.classList.remove("tour-highlight"));
  if (step.highlight) {
    const target = document.getElementById(step.highlight);
    if(target) {
      target.classList.add("tour-highlight");
      target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }
}


// ===== PENYEMPURNAAN FITUR PRESENTASI (v2) =====
// Dibungkus dalam DOMContentLoaded agar aman
document.addEventListener('DOMContentLoaded', function() {

  // ================================================================
  // 1. PETA ZONASI INTERAKTIF � Klik area untuk lihat detail
  // ================================================================
  var zoneData = {
    'Area Rektorat': { capacity: 150, occupied: 120, gates: ['Gate Utara'], faculty: 'Umum (Semua Fakultas)', color: '#10b981' },
    'Parkir FEB':    { capacity: 300, occupied: 300, gates: ['Gate FEB-1', 'Gate FEB-2'], faculty: 'Fakultas Ekonomi & Bisnis', color: '#ef4444' },
    'Parkir FKS':    { capacity: 200, occupied: 180, gates: ['Gate FKS-1'], faculty: 'Fakultas Komunikasi & Bisnis', color: '#f59e0b' },
    'Area TULT':     { capacity: 400, occupied: 50,  gates: ['Gate TULT-A', 'Gate TULT-B'], faculty: 'Fakultas Informatika & Teknik', color: '#10b981' }
  };

  document.addEventListener('click', function(e) {
    var zone = e.target.closest('.map-zone');
    if (!zone) return;
    var name = zone.textContent.trim();
    var info = zoneData[name];
    if (!info) return;

    var mapContainer = zone.closest('.campus-map');
    if (!mapContainer) return;
    var available = info.capacity - info.occupied;
    var pct = Math.round((info.occupied / info.capacity) * 100);
    var statusLabel = pct >= 100 ? 'PENUH' : pct >= 80 ? 'HAMPIR PENUH' : 'TERSEDIA';
    var statusColor = pct >= 100 ? '#ef4444' : pct >= 80 ? '#f59e0b' : '#10b981';

    var totalSlots = 32;
    var filledSlots = Math.round((pct / 100) * totalSlots);
    var slotHTML = '';
    for (var i = 0; i < totalSlots; i++) {
      var isFilled = i < filledSlots;
      slotHTML += '<div class="zn-slot ' + (isFilled ? 'filled' : 'empty') + '"></div>';
    }

    mapContainer.innerHTML = '<div class="zone-detail">' +
      '<h3 style="margin:0 0 5px;color:white">' + name + '</h3>' +
      '<p class="sub" style="margin-bottom:18px">Zona khusus: ' + info.faculty + '</p>' +
      '<div class="zn-stats">' +
        '<div class="zn-stat"><span>Kapasitas</span><b>' + info.capacity + '</b></div>' +
        '<div class="zn-stat"><span>Terisi</span><b style="color:' + statusColor + '">' + info.occupied + '</b></div>' +
        '<div class="zn-stat"><span>Tersedia</span><b style="color:#10b981">' + available + '</b></div>' +
        '<div class="zn-stat"><span>Status</span><b style="color:' + statusColor + '">' + statusLabel + '</b></div>' +
      '</div>' +
      '<p style="font-size:12px;color:#8792a3;margin:14px 0 6px">Gate Aktif: <b style="color:white">' + info.gates.join(', ') + '</b></p>' +
      '<p style="font-size:11px;color:#64748b;margin-bottom:10px">Denah Slot (Simulasi Visual)</p>' +
      '<div class="zn-grid">' + slotHTML + '</div>' +
      '<button class="btn primary" style="margin-top:18px;width:100%" onclick="resetMapView()">Kembali ke Peta</button>' +
    '</div>';
  });

  window.resetMapView = function() {
    var mapContainer = document.querySelector('#mapOverlay .campus-map');
    if (!mapContainer) return;
    var zones = [
      { name: 'Area Rektorat', cls: 'zone-green', tip: 'Area Rektorat: 120/150 Terisi' },
      { name: 'Parkir FEB',    cls: 'zone-red',    tip: 'Area FEB: 300/300 Terisi (PENUH)' },
      { name: 'Parkir FKS',    cls: 'zone-yellow', tip: 'Area FKS: 180/200 Terisi' },
      { name: 'Area TULT',     cls: 'zone-green',  tip: 'Area TULT: 50/400 Terisi' }
    ];
    mapContainer.innerHTML = zones.map(function(z) {
      return '<div class="map-zone ' + z.cls + '" tooltip="' + z.tip + '">' + z.name + '</div>';
    }).join('');
  };

  // ================================================================
  // 2. TUR INTERAKTIF � Konten spesifik + highlight presisi + panah
  // ================================================================
  tourSteps.length = 0;
  tourSteps.push(
    { title: "1/5 - Dashboard Real-Time", text: "Selamat datang! Angka kapasitas dan slot tersedia terupdate otomatis setiap ada kendaraan masuk/keluar. Perhatikan Live Ticker merah di bawah layar yang mensimulasikan data sensor IoT.", highlight: "home" },
    { title: "2/5 - Fitur Tap In & Anti-Passback", text: "Di section ini, sistem mensimulasikan gerbang parkir. Aturan 1 KTM = 1 Motor: jika KTM sudah digunakan masuk (INSIDE), percobaan Tap In kedua akan DITOLAK otomatis.", highlight: "parking" },
    { title: "3/5 - Cara Kerja Sistem", text: "Alur kerja ditampilkan dalam 3 langkah: Tap KTM, sistem memvalidasi, gerbang terbuka. Semua aktivitas tercatat di database lokal (LocalStorage).", highlight: "how" },
    { title: "4/5 - Menu Presentasi", text: "Di navbar terdapat dropdown Presentasi berisi: Tema Terang/Gelap, Peta Zonasi interaktif, dan Simulasi Tampilan HP Mahasiswa.", highlight: "nav" },
    { title: "5/5 - Tur Selesai!", text: "Anda telah melihat fitur utama Smart Parking Tel-U. Untuk Control Center Admin, klik Masuk Sistem dan login: KORLAP / ICT.", highlight: "" }
  );

  window.updateTourUI = function() {
    var step = tourSteps[currentTourStep];
    document.getElementById("tourTitle").textContent = step.title;
    document.getElementById("tourText").textContent = step.text;
    document.getElementById("tourBtn").textContent = currentTourStep === tourSteps.length - 1 ? "Selesai" : "Lanjut (" + (currentTourStep + 1) + "/" + tourSteps.length + ")";

    document.querySelectorAll(".tour-highlight").forEach(function(el) { el.classList.remove("tour-highlight"); });
    var oldArrow = document.getElementById("tourArrow");
    if (oldArrow) oldArrow.remove();

    if (step.highlight) {
      var target = document.getElementById(step.highlight);
      if (target) {
        target.classList.add("tour-highlight");
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(function() {
          var rect = target.getBoundingClientRect();
          var arrow = document.createElement("div");
          arrow.id = "tourArrow";
          arrow.className = "tour-arrow";
          arrow.style.top = (rect.top + window.scrollY - 40) + "px";
          arrow.style.left = (rect.left + rect.width / 2) + "px";
          document.body.appendChild(arrow);
        }, 600);
      }
    }
  };

  // ================================================================
  // 3. TAMPILAN MAHASISWA DINAMIS � Data live + navigasi tab
  // ================================================================
  window.openStudentApp = function() {
    document.getElementById('studentAppOverlay').classList.add('show');
    renderStudentApp('home');
  };

  window.renderStudentApp = function(tab) {
    var v = data.vehicles[0];
    var box = document.querySelector('#studentAppOverlay .login-box');
    var inside = v.status === "INSIDE";
    var avail = Math.max(0, data.capacity - occ());
    var qrUrl = "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=" + encodeURIComponent(v.ktm);

    var headerHTML = '<div class="sapp-header">' +
      '<button class="close-btn" style="color:white;top:15px" onclick="document.getElementById(\'studentAppOverlay\').classList.remove(\'show\')">X</button>' +
      '<div style="font-size:12px;opacity:0.8">Tel-U Smart Parking (Mobile View)</div>' +
      '<h2 style="color:white;margin:5px 0">Halo, ' + v.name + '</h2>' +
      '<div style="font-size:14px">' + v.ktm + ' - ' + (v.major || v.faculty || 'Mahasiswa') + '</div>' +
    '</div>';

    var contentHTML = '';
    if (tab === 'home') {
      contentHTML = '<div class="sapp-body">' +
        '<div class="sapp-card"><b style="color:#0f172a;font-size:16px;display:block;margin-bottom:10px">Status Parkir Anda</b>' +
          '<div class="sapp-row"><span>Status</span><b style="color:' + (inside ? '#10b981' : '#D71920') + '">' + (inside ? 'DI DALAM AREA' : 'Belum Parkir') + '</b></div>' +
          '<hr style="border:0;border-top:1px solid #e2e8f0;margin:8px 0">' +
          '<div class="sapp-row"><span>Kendaraan</span><b>' + (v.model || v.type) + ' (' + v.plat + ')</b></div>' +
          '<hr style="border:0;border-top:1px solid #e2e8f0;margin:8px 0">' +
          '<div class="sapp-row"><span>Slot Tersedia</span><b style="color:' + (avail === 0 ? '#ef4444' : '#10b981') + '">' + avail + ' / ' + data.capacity + '</b></div>' +
        '</div>' +
        (inside ? '<div class="sapp-card" style="background:#f0fdf4;border:1px solid #bbf7d0"><p style="color:#166534;font-size:13px;text-align:center;margin:0">Kendaraan Anda terparkir di <b>Slot A-0' + (data.vehicles.indexOf(v) + 1) + '</b></p></div>' : '') +
      '</div>';
    } else {
      contentHTML = '<div class="sapp-body"><div class="sapp-card" style="text-align:center">' +
          '<b style="color:#0f172a;font-size:16px">QR Akses Gate</b>' +
          '<div style="margin:15px auto;width:150px;height:150px;background:url(\'' + qrUrl + '\') center/cover"></div>' +
          '<p style="color:#64748b;font-size:12px">Scan QR ini di gate untuk masuk.<br>Aturan: <b>1 KTM = 1 Motor</b></p>' +
        '</div></div>';
    }

    var navHTML = '<div class="sapp-nav">' +
      '<button class="' + (tab === 'home' ? 'active' : '') + '" onclick="renderStudentApp(\'home\')">Status</button>' +
      '<button class="' + (tab === 'qr' ? 'active' : '') + '" onclick="renderStudentApp(\'qr\')">QR Gate</button>' +
    '</div>';

    box.innerHTML = headerHTML + contentHTML + navHTML;
  };

  var oldLinks = document.querySelectorAll('[onclick*="studentAppOverlay"]');
  oldLinks.forEach(function(el) {
    if (el.closest('.sapp-header')) return;
    el.setAttribute('onclick', 'openStudentApp(); return false;');
  });

  // ================================================================
  // 4. STUDENT MODE � Refresh data + Denah Slot Grid
  // ================================================================
  window.renderStudentMode = function() {
    var sel = document.getElementById("studentModeKtm");
    if (!sel) return;
    var current = sel.value;
    sel.innerHTML = data.vehicles.map(function(v) {
      return '<option value="' + v.ktm + '">' + v.ktm + ' - ' + v.name + '</option>';
    }).join('');
    if (current && [].slice.call(sel.options).some(function(o) { return o.value === current; }))
      sel.value = current;

    var v = data.vehicles.find(function(x) { return x.ktm === sel.value; }) || data.vehicles[0];
    if (!v) return;

    var inside = v.status === "INSIDE";
    var initials = v.name.split(/\s+/).map(function(x) { return x[0]; }).join('').slice(0, 2).toUpperCase();
    var slotIdx = data.vehicles.indexOf(v);

    var gridHTML = '';
    for (var i = 0; i < 16; i++) {
      var isMySlot = inside && i === (slotIdx % 16);
      var isOccupied = !isMySlot && i < 7;
      var cls = isMySlot ? 'sm-slot my-slot' : isOccupied ? 'sm-slot occ-slot' : 'sm-slot free-slot';
      gridHTML += '<div class="' + cls + '">' + (isMySlot ? 'ANDA' : '') + '</div>';
    }

    document.getElementById("studentModeResult").innerHTML =
      '<div class="student-card"><div class="avatar">' + initials + '</div>' +
        '<div><b style="font-size:20px">' + v.name + '</b>' +
          '<p class="sub">' + v.ktm + ' - ' + (v.faculty || 'Mahasiswa Telkom University') + '</p>' +
          '<div class="student-meta">' +
            '<div class="meta-box"><span>Kendaraan</span><b>' + (v.model || v.type) + '</b></div>' +
            '<div class="meta-box"><span>Plat</span><b>' + v.plat + '</b></div>' +
            '<div class="meta-box"><span>Status</span><b style="color:' + (inside ? '#53e49b' : '#aeb8c8') + '">' + v.status + '</b></div>' +
            '<div class="meta-box"><span>Slot</span><b>' + (inside ? 'A-' + String(slotIdx + 1).padStart(2, '0') : 'Belum parkir') + '</b></div>' +
          '</div>' +
        '</div>' +
        '<button class="btn primary" onclick="refreshStudentMode()">REFRESH DATA</button>' +
      '</div>' +
      '<div class="sm-slotmap">' +
        '<p style="font-size:12px;color:#8792a3;margin-bottom:8px">Denah Slot Parkir (Simulasi)</p>' +
        '<div class="sm-grid">' + gridHTML + '</div>' +
        '<div class="sm-legend">' +
          '<span><i style="background:#10b981"></i> Kosong</span>' +
          '<span><i style="background:#334155"></i> Terisi</span>' +
          '<span><i style="background:#D71920"></i> Anda</span>' +
        '</div>' +
      '</div>';
  };

  window.refreshStudentMode = function() {
    var freshData = JSON.parse(localStorage.getItem("smartParkingTelU_v2") || "null");
    if (freshData) {
      data.vehicles = freshData.vehicles;
      data.capacity = freshData.capacity;
      data.activities = freshData.activities;
    }
    renderStudentMode();
    showToast("Data mahasiswa berhasil diperbarui dari database.");
  };

});


// ===== GLOBAL HEAT MAP LOGIC =====
window.renderHeatmap = function() {
  var road = document.getElementById("heatmapSlots");
  if (!road) return;
  
  var totalRoadSlots = 50;
  var insideVehicles = data.vehicles.filter(function(v) { return v.status === "INSIDE"; });
  var occCount = insideVehicles.length;
  if (occCount > totalRoadSlots) occCount = totalRoadSlots; // Cap visually
  
  // Randomize placement
  var slotsArr = Array(totalRoadSlots).fill('free');
  var placed = 0;
  while(placed < occCount) {
    var r = Math.floor(Math.random() * totalRoadSlots);
    if (slotsArr[r] === 'free') {
      // 20% chance it's a VIP/Dosen
      slotsArr[r] = Math.random() < 0.2 ? 'vip' : 'occ';
      placed++;
    }
  }
  
  var html = '';
  slotsArr.forEach(function(s) {
    var cls = s === 'occ' ? 'hm-occ' : s === 'vip' ? 'hm-vip' : 'hm-free';
    html += '<div class="hm-slot ' + cls + '" tooltip="Slot Parkir"></div>';
  });
  
  road.innerHTML = html;
  
  // Update sidebar text
  document.getElementById("hmTotal").textContent = totalRoadSlots;
  document.getElementById("hmOcc").textContent = occCount;
  document.getElementById("hmAvail").textContent = (totalRoadSlots - occCount);
};
