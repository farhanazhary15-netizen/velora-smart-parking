# Dokumentasi Lengkap Sistem, Changelog Fitur, & Alur Parkir — Velora Park Enterprise

Dokumen ini mencatat seluruh riwayat perubahan (*changelog*), arsitektur modul, diagram alur parkir (*parking flow*), teknik optimasi performa agar tetap ringan (60fps tanpa *frame drop*), serta panduan referensi desain & animasi di **Freepik / Magnific AI**.

---

## 1. Catatan Perubahan & Fitur yang Telah Dikerjakan (*Feature Changelog*)

| Tahap | Fitur / Modul | File Terkait | Detail Implementasi & Fungsi |
| :--- | :--- | :--- | :--- |
| **Fase 1: Rebranding & Desain** | **Transformasi ke Velora Park (Clean White Luxury UI)** | [`app/velora.css`](web-parking/app/velora.css), [`ui.jsx`](web-parking/components/velora/ui.jsx) | Mengubah tema dari sistem parkir kampus menjadi produk B2B komersial apartemen & gedung dengan palet *Clean White* (`#FFFFFF`), *Warm Slate* (`#F3F5F8`), *Champagne Gold* (`#C9A227`), dan *Emerald* (`#10B981`). |
| **Fase 2: 3 Layar Utama** | **Integrasi 3 Mockup Utama (Landing, Customer, Admin)** | [`LandingPage.jsx`](web-parking/components/velora/LandingPage.jsx), [`ResidentPortal.jsx`](web-parking/components/velora/ResidentPortal.jsx), [`AdminPortal.jsx`](web-parking/components/velora/AdminPortal.jsx) | Memisahkan konteks tampilan menjadi: (1) Halaman Depan B2B, (2) Portal Penghuni/Tamu bergaya Bento Grid + *Floating Pill Navbar*, dan (3) Portal Admin Pengelola Apartemen. Mode klasik tetap disimpan dan bisa diakses lewat tombol *Mode Klasik*. |
| **Fase 3: Denah & IoT** | **Denah Digital Twin Basement B1 (80 Slot) & Telemetri Ultrasonik (`cm`)** | [`layout.js`](web-parking/lib/velora/layout.js), [`sensor.js`](web-parking/lib/velora/sensor.js), [`BasementMap.jsx`](web-parking/components/velora/BasementMap.jsx) | Peta interaktif skala presisi (`Zone A` 20 slot mobil penghuni/VIP, `Zone B` 20 slot mobil tamu/EV, `Zone C` 40 slot motor). Posisi mobil di dalam kotak parkir bergeser secara proporsional mengikuti bacaan jarak sensor ultrasonik (`cm`) dari dinding belakang. |
| **Fase 4: Spek & Animasi 60fps** | **60fps Smooth Vehicle Entry/Exit + Kartu Spesifikasi Kendaraan** | [`specs.js`](web-parking/lib/velora/specs.js), [`Charts.jsx`](web-parking/components/velora/Charts.jsx) | Pergerakan mobil masuk/keluar menggunakan `requestAnimationFrame` + *cubic ease-in-out*, lampu depan menyala, manuver parkir mundur ke slot, dan kartu spesifikasi lengkap (`Dimensi P×L×T`, `Powertrain EV/HEV/ICE`, `Tinggi Bumper`, & `Sisa Ruang Slot`). |
| **Fase 5: 5 Fitur Interaktif Baru** | **1. Efek Audio Beep Sensor Parkir Mundur (*Web Audio API*)** | [`audio.js`](web-parking/lib/velora/audio.js), [`Charts.jsx`](web-parking/components/velora/Charts.jsx) | Synthesizer suara *beep... beep... BEEEEP!* otomatis menggunakan `OscillatorNode` bawaan browser (ukuran file **0 KB**, tanpa MP3). Frekuensi dan jeda ketukan makin cepat saat jarak `<140 cm` → `<80 cm` → `<40 cm` → alarm `<25 cm`. |
| **Fase 5: 5 Fitur Interaktif Baru** | **2. Mode 3D Isometric Camera Tilt (`2D ↔ 2.5D`)** | [`velora.css`](web-parking/app/velora.css), [`BasementMap.jsx`](web-parking/components/velora/BasementMap.jsx) | Tombol **`🧊 Mode 3D Tilt`** di atas peta yang memiringkan sudut pandang basement menjadi perspektif 2.5D (`perspective(1350px) rotateX(26deg)`) menggunakan akselerasi GPU CSS murni tanpa beban WebGL/Three.js. |
| **Fase 5: 5 Fitur Interaktif Baru** | **3. Simulasi *Time-Lapse* 24 Jam Apartemen (`00:00–23:59`)** | [`engine.js`](web-parking/lib/velora/engine.js), [`BasementMap.jsx`](web-parking/components/velora/BasementMap.jsx) | Slider waktu interaktif + tombol **`▶️ Play 24h Time-Lapse`** untuk melihat perubahan ritme parkir apartemen dari dini hari (94% penuh), pagi berangkat kerja, siang lengang (42%), hingga puncak pulang kerja malam (95%). |
| **Fase 5: 5 Fitur Interaktif Baru** | **4. Smart EV Charging Queue & Billing kWh (`B01–B04`)** | [`constants.js`](web-parking/lib/velora/constants.js), [`selectors.js`](web-parking/lib/velora/selectors.js), [`Charts.jsx`](web-parking/components/velora/Charts.jsx) | Panel monitoring 4 stasiun EV Charger (`50 kW DC Fast` & `22 kW AC`), persentase baterai (`SoC %`), energi terpakai (`kWh`), perhitungan tarif (`Rp 2.466/kWh`), denda *Idle Overstay* jika baterai sudah 100% >15 menit, serta daftar antrean EV. |
| **Fase 5: 5 Fitur Interaktif Baru** | **5. Deteksi Salah Slot (*Wrong-Slot Intrusion Alert*)** | [`engine.js`](web-parking/lib/velora/engine.js), [`ResidentPortal.jsx`](web-parking/components/velora/ResidentPortal.jsx), [`AdminPortal.jsx`](web-parking/components/velora/AdminPortal.jsx) | Mendeteksi otomatis apabila slot *Dedicated* milik penghuni ditempati oleh kendaraan tamu/plat asing. Dilengkapi tombol simulasi **`🚨 Uji Salah Slot`** dan tombol tindakan sekuriti **`👮 Tegur & Pindahkan ke Zona Tamu`**. |
| **Fase 6: Cyber Security Hardening** | **1. Proteksi Login Admin (PIN `150406`) + Session TTL + Rate Limit** | [`security.js`](web-parking/lib/velora/security.js), [`SmartServices.jsx`](web-parking/components/velora/SmartServices.jsx), [`page.jsx`](web-parking/app/page.jsx) | Mengunci akses `/admin` dan tombol `[Admin Control]` dengan PIN **`150406`** (diverifikasi dengan *Salted Hash FNV-1a*, token sesi bertanda tangan dengan masa aktif 15 menit, dan kunci otomatis 30 detik jika 5x salah PIN). |
| **Fase 6: Cyber Security Hardening** | **2. Sanitasi Anti-CSV Injection & `safeJsonParse` + Checksum** | [`security.js`](web-parking/lib/velora/security.js), [`store.js`](web-parking/lib/velora/store.js), [`AdminPortal.jsx`](web-parking/components/velora/AdminPortal.jsx), [`ParkingContext.jsx`](web-parking/context/ParkingContext.jsx) | Menetralkan karakter berbahaya (`=`, `+`, `-`, `@`) saat ekspor CSV agar aman dibuka di Excel, mengamankan seluruh `JSON.parse` dari data korup, serta memvalidasi *checksum* integritas `localStorage`. |
| **Fase 7: 5 Fitur Layanan Apartemen** | **1. QR Tamu via WhatsApp & Scan Gate A (`VQR-XXXX`)** | [`SmartServices.jsx`](web-parking/components/velora/SmartServices.jsx), [`engine.js`](web-parking/lib/velora/engine.js) | Penghuni membuat undangan QR Pass untuk tamu lengkap dengan pratinjau pesan chat WhatsApp, tombol kirim langsung ke `wa.me`, dan simulasi tamu scan QR di Gate A. |
| **Fase 7: 5 Fitur Layanan Apartemen** | **2. E-Receipt Digital & Riwayat Transaksi (`INV-VLR-...`)** | [`SmartServices.jsx`](web-parking/components/velora/SmartServices.jsx), [`engine.js`](web-parking/lib/velora/engine.js) | Setiap transaksi menerbitkan struk digital resmi lengkap dengan QR verifikasi QRIS, rincian durasi/tarif, tombol cetak/PDF (`window.print`), dan kirim struk ke WhatsApp. |
| **Fase 7: 5 Fitur Layanan Apartemen** | **3. Pusat Notifikasi Pintar (*Smart Notification Center*)** | [`SmartServices.jsx`](web-parking/components/velora/SmartServices.jsx), [`ResidentPortal.jsx`](web-parking/components/velora/ResidentPortal.jsx) | Lonceng notifikasi `🔔` di bar atas dengan penghitung pesan belum dibaca untuk peringatan sensor `<25 cm`, baterai EV penuh, intrusi slot, kartu diblokir, dan kedatangan tamu. |
| **Fase 7: 5 Fitur Layanan Apartemen** | **4. Blokir Kartu Hilang dari Aplikasi (*Instant Card Freeze*)** | [`SmartServices.jsx`](web-parking/components/velora/SmartServices.jsx), [`engine.js`](web-parking/lib/velora/engine.js) | Penghuni/Admin dapat memblokir kartu akses (`VP-01A`) yang hilang dalam 1 klik. Jika kartu tersebut dicoba tap di Gate A, akses langsung ditolak dan memicu alarm keamanan. |
| **Fase 7: 5 Fitur Layanan Apartemen** | **5. VIP Valet Parking Request (Titip & Panggil Mobil ke Lobby)** | [`SmartServices.jsx`](web-parking/components/velora/SmartServices.jsx), [`engine.js`](web-parking/lib/velora/engine.js) | Layanan titip parkir Valet (`VLT-XXX`) lengkap dengan nama petugas, nomor kotak penyimpanan kunci, dan tombol **`🚗 Panggil Mobil ke Lobby`** untuk mengantar mobil keluar dari slot menuju Lobby. |
| **Fase 8: Animasi Simulasi Penuh & Ketentuan Resmi** | **1. Animasi Gate A/B (Laser ANPR, Loop Detector, Spring Barrier, LED Matrix)** | [`BasementMap.jsx`](web-parking/components/velora/BasementMap.jsx), [`SmartServices.jsx`](web-parking/components/velora/SmartServices.jsx), [`velora.css`](web-parking/app/velora.css) | Sorot laser hijau kamera ANPR saat gate terbuka, sensor *Inductive Loop Coil* di aspal, palang *Spring Bounce* (`80°`), layar **LED Matrix** berjalan (`🟢 IN / 🟢 OUT`), serta modal **`📋 Ketentuan & Gate`**. |
| **Fase 8: Animasi Simulasi Penuh & Ketentuan Resmi** | **2. Fisika Belok Roda Depan, Echo Bounce Ultrasonik, & Aliran Energi EV** | [`BasementMap.jsx`](web-parking/components/velora/BasementMap.jsx), [`SmartServices.jsx`](web-parking/components/velora/SmartServices.jsx) | Roda depan mobil berbelok mengikuti sudut kemudi tikungan (`±24°`), gelombang pantul *Echo Bounce* dua arah antara dinding & bumper, aliran energi listrik pada slot EV (`B01–B04`), serta animasi centang pembayaran QRIS. |

---

## 2. Mengapa Website Ini Tetap Sangat Ringan (Anti Frame-Rate Drop)?

1. **Zero Heavy 3D/Audio Dependencies (0 KB Tambahan Library):**
   * Tidak menggunakan library berat seperti Three.js, Babylon, atau file audio `.mp3`/`.wav`.
   * Suara sensor parkir dibangkitkan secara matematis oleh **Web Audio API** (`0 KB`), dan efek perspektif 3D menggunakan **GPU-Accelerated CSS Transform (`will-change: transform`)**.
2. **On-Demand `requestAnimationFrame` Loop:**
   * Loop animasi 60fps di [`BasementMap.jsx`](web-parking/components/velora/BasementMap.jsx) **hanya menyala selama 4,5 detik saat ada mobil yang sedang bergerak masuk/keluar**, lalu otomatis *sleep* (`cancelAnimationFrame`) begitu mobil berhenti terparkir. Akibatnya pemakaian CPU/GPU saat diam mendekati **0%**.
3. **Throttled LocalStorage Persistence:**
   * Penyimpanan state ke `localStorage` di [`store.js`](web-parking/lib/velora/store.js) di-*batch* setiap `80 ms` dan sinkronisasi antar-tab menggunakan event native `window.onstorage`.

---

## 3. Struktur Keseluruhan Sistem (File & Module Architecture)

```
web-parking/
├── app/
│   ├── layout.tsx                 # Root layout Next.js + import globals.css & velora.css
│   ├── page.jsx                   # Entry utama (Switcher: Landing ↔ Resident ↔ Admin ↔ Classic)
│   ├── resident/page.jsx          # Rute langsung Portal Penghuni/Customer (/resident)
│   ├── admin/page.jsx             # Rute langsung Portal Admin & Simulator (/admin)
│   └── velora.css                 # Design system Clean White Luxury + animasi GPU 2.5D
│
├── lib/velora/                    # CORE ENGINE & LOGIKA BISNIS (Pure JS — Tanpa Beban UI)
│   ├── constants.js               # Konstanta ambang sensor (cm), tarif, paket penghuni, & stasiun EV
│   ├── sensor.js                  # Klasifikasi jarak ultrasonik (EMPTY, PARTIAL, OCCUPIED, CAUTION, TOO_CLOSE, FAULT)
│   ├── layout.js                  # Geometri koordinat SVG 80 slot Basement B1 + rute mobil & jalan kaki Lift
│   ├── specs.js                   # Database spesifikasi fisik mobil/motor (P×L×T, bumper cm, EV/HEV/ICE, clearance)
│   ├── audio.js                   # Web Audio API Synthesizer untuk bunyi Beep sensor parkir mundur
│   ├── seed.js                    # Data awal realistis (18 penghuni Tower A/B, tamu, EV charging, reservasi)
│   ├── engine.js                  # Mesin transaksi: Tap In/Out, Anti-Passback, Bollard, EV Queue, Intrusi, Time-Lapse
│   ├── selectors.js               # Perhitungan okupansi, alert, grafik jam sibuk, revenue 12 bulan, & kalkulator ROI
│   └── store.js                   # State global reaktif (useSyncExternalStore) + sinkronisasi lintas tab browser
│
└── components/velora/             # KOMPONEN ANTARMUKA (UI)
    ├── ui.jsx                     # Komponen dasar: Logo VeloraMark, Toast notifikasi, Modal, Badge Plat
    ├── BasementMap.jsx            # Peta SVG Top-Down & 2.5D Tilt + animasi mobil 60fps + Time-Lapse 24h bar
    ├── Charts.jsx                 # RadarWidget (dengan Beep Audio), VehicleSpecShowroom, EvChargingPanel, Grafik
    ├── ResidentPortal.jsx         # Tampilan 1: Portal Penghuni & Tamu (Bento Grid Putih)
    ├── AdminPortal.jsx            # Tampilan 2: Portal Admin Pengelola & Multi-Slot Ultrasonic Slider Matrix
    └── LandingPage.jsx            # Tampilan 3: Halaman Depan Komersial B2B
```

---

## 4. Diagram Alur Sistem Parkir (*End-to-End Parking Flow*)

### A. Alur Masuk, Navigasi Slot, & Parkir Mundur Ultrasonik
1. **Gerbang Masuk (Gate A):**
   * Penghuni melakukan *Tap Access Card* (`VP-01A`) atau kamera ANPR membaca plat nomor tamu.
   * Sistem memeriksa **Anti-Passback** (apakah kartu/plat tersebut sudah tercatat di dalam?). Jika ya → **Ditolak**.
   * Jika lolos:
     * **Penghuni Aktif** → Diarahkan ke **Slot Dedicated Zone A** (dan palang *Smart Bollard* diturunkan otomatis).
     * **Tamu Reservasi** → Diarahkan ke slot yang telah dibooking (`A19`/`A20`).
     * **Tamu EV / Reguler** → Diarahkan ke **Slot EV (`B01–B04`)** atau slot kosong terdekat di **Zone B / Zone C (Motor)**.
2. **Manuver Parkir Mundur & Telemetri Sensor Ultrasonik (`cm`):**
   * Kendaraan melaju mengikuti jalur satu arah (*one-way loop*) lalu mundur masuk ke slot.
   * Sensor ultrasonik (JSN-SR04T) di dinding belakang mengukur jarak ke bumper setiap `500 ms` dengan **filter Debounce 1,5 detik**:
     * `> 180 cm` → **EMPTY** (Kosong)
     * `140 – 180 cm` → **PARTIAL** (Peringatan: moncong mobil masih menonjol ke jalur)
     * `40 – 140 cm` → **OCCUPIED IDEAL** (Posisi aman + *Beep* sedang)
     * `25 – 40 cm` → **CAUTION** (Mulai mepet dinding + *Beep* cepat)
     * `< 25 cm` → **TOO CLOSE ALERT** (Bahaya benturan dinding + Alarm cepat & banner merah di UI)
3. **Monitoring Selama Parkir:**
   * Jika plat kendaraan di slot *Dedicated* tidak cocok dengan pemilik slot → Sistem memicu **🚨 Wrong-Slot Intrusion Alert** ke sekuriti.
   * Jika parkir di slot EV (`B01–B04`), sistem menghitung pengisian daya (`SoC %` & `kWh`) dan memicu peringatan **Idle Fee** bila baterai sudah `100%` lebih dari 15 menit.
   * Jika penghuni lupa posisi parkir → Fitur **🧭 Find My Vehicle** menggambar rute jalan kaki terdekat dari pintu **Lift Lobby B1**.
4. **Alur Keluar (Gate B):**
   * Penghuni dengan langganan aktif atau tamu dalam *Grace Period* (`≤ 10 menit`) → **Rp 0 (Palang Gate B langsung terbuka)**.
   * Tamu reguler / EV → Membayar tarif progresif (+ tagihan kWh EV jika ada) via **QRIS / E-Money**, palang Gate B terbuka, dan *Smart Bollard* pada slot penghuni otomatis naik kembali untuk menjaga slot.

---

## 5. Rekomendasi Pencarian & Prompt di Freepik / Magnific AI (Tetap Ringan & Tajam)

Jika Anda ingin mencari atau meng-*upscale* aset visual tambahan menggunakan **Freepik** dan **Magnific AI** seperti saran teman Anda tanpa membuat website menjadi berat, gunakan panduan berikut:

### A. Kata Kunci Pencarian di Freepik (Untuk Aset Vektor / Ilustrasi)
* **Untuk Ilustrasi Mobil Top-Down:**
  * Keyword: `top view modern car vector flat`, `luxury suv top down illustration svg`, `electric car charging top view isometric`
  * *Tips Ringan:* Unduh dalam format **SVG** (bukan PNG ukuran besar), karena ukuran SVG hanya `3–8 KB` dan tidak pernah pecah saat di-*zoom*.
* **Untuk Latar Basement & Gedung Apartemen Putih:**
  * Keyword: `minimalist white underground parking garage architectural photography`, `luxury modern apartment entrance daylight clean white`
* **Untuk Animasi Ikon Interaktif:**
  * Keyword di Freepik / LottieFiles: `radar pulse loop svg`, `smart lock shield animation`, `ev battery charging indicator`

### B. Prompt Siap Pakai untuk Magnific AI / Freepik Pikaso Generator
Jika Anda ingin membuat gambar render 3D isometrik untuk bahan slide presentasi atau kartu UI:
1. **Prompt Isometric Basement Garage (Gaya Dribbble / Apple Clean White):**
   > *"Isometric 3D architectural cutaway of a luxury modern white apartment underground parking basement, clean white epoxy floor with champagne gold lane markings, top-down luxury SUVs parked in bays, glowing emerald ultrasonic radar waves behind each car bumper, glass elevator lobby in the corner, soft studio daylight, Octane render, 8k ultra-detailed, minimalist UI aesthetic."*
2. **Prompt Smart Ultrasonic Sensor & Bollard Hardware (Untuk Slide Penjelasan Alat IoT):**
   > *"Product design render of a sleek matte-white wall-mounted ultrasonic parking sensor node with a subtle glowing emerald LED ring and a matching champagne-gold automatic floor parking bollard lock, architectural studio lighting, clean white background, industrial design showcase."*

### C. Aturan Emas Menjaga Bobot Aset dari Magnific AI Agar Tidak Lag
* Hasil *upscale* Magnific AI biasanya berukuran `8 MB – 20 MB` (PNG resolusi 4K/8K). **Jangan pernah langsung menaruh file PNG mentah ke folder `public/assets/`!**
* Konversi terlebih dahulu ke format **`.webp` atau `.avif`** dengan resolusi maksimal `1600px` (kualitas `80%`) sehingga ukurannya turun drastis menjadi **`80 KB – 150 KB`** saja namun tetap terlihat sangat tajam di layar laptop.
