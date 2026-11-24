# Product Requirements Document (PRD) — Smart Parking Platform v4.5 (Velora Park & Pilot Telkom University)

**Versi Dokumen:** 4.5.0 (Patokan Tunggal Proyek / *Single Source of Truth*)  
**Status Aplikasi Saat Ini:** Fase 1 — Interactive Digital Twin & Client-Side Functional Prototype (`web-parking/`, Next.js 16 App Router, React 19, Tailwind CSS v4)  
**Target Evolusi:** Fase 2 (Supabase PostgreSQL + RLS + Realtime) → Fase 3 (IoT ESP32 JSN-SR04T + Kamera ANPR + Payment Gateway QRIS) → Fase 4 (Production Pilot)

---

## 1. Ringkasan Produk, Latar Belakang Pilot, & Target Bisnis

### 1.1 Ringkasan Produk
**Smart Parking Platform v4.5 (Velora Park)** adalah platform manajemen parkir berbasis *Digital Twin* 2D dan telemetri sensor ultrasonik yang mengintegrasikan pemantauan okupansi slot tingkat sentimeter (`cm`), kendali gerbang otomatis (*Smart Barrier Gate A & B*), kunci slot fisik (*Smart Bollard*), pengisian daya kendaraan listrik (*EV Charging Bay* kWh + *Idle Fee*), reservasi slot VIP/tamu, tiket tamu digital via WhatsApp (*Visitor Guest Pass 24 Jam*), serta kasir *Point of Sale* (POS) multi-metode (`QRIS`, `E-Money`, `Tunai`).

### 1.2 Latar Belakang Pilot Telkom University & Mode Dual-Preset
Proyek ini dikembangkan dari studi kasus operasional parkir kampus **Telkom University** (area Gedung FEB, FKS, dan GKU dengan kebutuhan manajemen ratusan kendaraan mahasiswa/dosen serta pemetaan zonasi GIS 2D) yang diperluas menjadi platform komersial B2B siap pakai (**Velora Park — Velora Residence Basement B1**, 80 slot terkalibrasi). Melalui arsitektur *white-label* (`lib/velora/constants.js` & `config/brandConfig.js`), sistem melayani dua skenario:
1. **Preset Hunian & Gedung Komersial (`Velora Park` — Mode Utama):** 80 slot basement (`Zone A` 20 slot mobil *Dedicated/VIP* dengan *Smart Bollard*, `Zone B` 20 slot mobil *Visitor & EV Charging B01–B04*, `Zone C` 40 slot *Motorcycle Pod*), langganan bulanan penghuni, *Valet Service*, dan kalkulator ROI B2B.
2. **Preset Kampus (`Smart Parking Tel-U` / Mode Klasik):** Manajemen akses sivitas akademika (KTM/RFID & QR), pemetaan GIS 2D poligon zona parkir kampus berbasis Leaflet-Geoman, dan paket keanggotaan fleksibel.

### 1.3 Target Bisnis & Aliran Pendapatan (*Monetization Streams*)
1. **Langganan Member / Penghuni (*Recurring Revenue*):**
   - **Skema Hunian/Gedung (`PLANS` di `lib/velora/constants.js:58-62`):**
     - `Resident Basic`: **Rp 250.000 / bulan** (1 slot mobil bersama/pool + 1 motor).
     - `Resident Premium`: **Rp 450.000 / bulan** (1 slot mobil *dedicated* + *Smart Bollard* + 1 motor).
     - `Resident EV+`: **Rp 650.000 / bulan** (Slot *dedicated* + prioritas *EV Charging* + *Smart Bollard*).
   - **Skema 4-Tier Fleksibel (`TabSubscription.jsx:5-10`):** Harian (**Rp 15.000**), Mingguan (**Rp 75.000**), Bulanan (**Rp 250.000**), dan Tahunan (**Rp 2.500.000**).
2. **Tarif Parkir Tamu Progresif & POS Kasir (`TARIFF` di `lib/velora/constants.js:49-55`):** Pembayaran non-tunai (`QRIS`, `E-Money`) dan `Tunai` di Gate B dengan *grace period* 10 menit dan batas tarif maksimal harian (*daily max*).
3. **Reservasi / Booking Slot VIP & Tamu:** Biaya komitmen reservasi slot **Rp 5.000** (`TARIFF.bookingFee = 5000` di Velora / **Rp 5.000/jam** di Mode Klasik) dengan penguncian *Smart Bollard* otomatis dan batas *no-show* 15 menit (`BOOKING_GRACE_MS`).
4. **Monetisasi Stasiun EV Charging & Denda Overstay (`EV_STATIONS` di `lib/velora/constants.js:19-24`):** Tagihan energi per kWh (**Rp 2.466/kWh** untuk DC Fast CCS2 50 kW di `B01–B02`; **Rp 1.699/kWh** untuk AC Type-2 22 kW di `B03–B04`) ditambah *EV Idle Fee* (**Rp 1.000/menit** di DC Fast dan **Rp 500/menit** di AC Type-2 setelah baterai 100% melewati *grace period* 15 menit).
5. **Lisensi SaaS B2B & Penghematan Operasional Gedung:** Mengurangi kebocoran pendapatan kasir (*revenue leakage*) melalui *Anti-Passback* dan *E-Receipt* otomatis.

---

## 2. Persona Pengguna & 4 Permukaan Produk

| Persona | Tugas Kritis & Kebutuhan Utama | Permukaan Produk Utama |
| :--- | :--- | :--- |
| **1. Operator Control Center & Sekuriti** | Memantau okupansi zona, jarak sensor (`cm`), status Gate A/B, kadar CO basement, menindak *Wrong-Slot Intrusion*, mengaktifkan *Gate Maintenance Interlock*, melakukan *Manual Gate Override*, dan mengekspor CSV audit log dalam waktu baca **< 5 detik**. | **Permukaan 1: Control Center** (`components/velora/AdminPortal.jsx`) & **Permukaan 4: Peta 2D** (`BasementMap.jsx` / `ParkingMap.jsx`) |
| **2. Petugas POS Kasir (Gate B)** | Memproses kendaraan keluar dengan satu tangan/pintasan keyboard (`Enter` untuk *quoteExit*), membaca rincian tarif progresif + tagihan EV, menghitung uang kembalian tunai atau memverifikasi QRIS, dan membuka palang Gate B. | **Permukaan 2: POS Kasir** (`AdminPortal.jsx` Tab Gate & POS / `BillingModal.jsx`) |
| **3. Penghuni / Member Tetap** | Mencari posisi kendaraan (*Find My Car* + rute jalan kaki ke lift), mengunci/membuka *Smart Bollard* slot *dedicated*, membekukan kartu akses hilang (*Instant Card Freeze*), mengubah/memperpanjang paket langganan, dan membuat *QR Tamu WA*. | **Permukaan 3: Portal Publik & Penghuni** (`components/velora/ResidentPortal.jsx` & `SmartServices.jsx`) |
| **4. Pengunjung / Tamu (Visitor)** | Melihat ketersediaan slot sebelum tiba (layar mobile 360px), melakukan reservasi slot VIP/tamu, masuk menggunakan *Visitor Guest Pass 24 Jam* (QR optikal cadangan), memperpanjang durasi parkir, dan mengunduh *E-Receipt*. | **Permukaan 3: Portal Publik & Penghuni** (`LandingPage.jsx`, `ResidentPortal.jsx`, `AnimatedTicket`) |

---

## 3. Spesifikasi Fungsional & Aturan Bisnis Faktual (`lib/velora/constants.js` & `engine.js`)

Seluruh aturan bisnis di bawah ini mengacu langsung pada implementasi fungsi murni di `web-parking/lib/velora/constants.js` dan `web-parking/lib/velora/engine.js`:

### 3.1 Struktur Tarif Progresif, Grace Period, & Tagihan EV (`computeFee` — `engine.js:195-294`)
1. **Grace Period Antar-Jemput (`TARIFF.graceMinutes = 10`):** Durasi parkir `≤ 10 menit` dikenakan biaya parkir **`Rp 0`** (`Grace period 10 menit`).
2. **Penghuni dengan Langganan Aktif (`isSubscriptionActive` — `engine.js:150`):** Jika `session.kind === 'resident'` dan `resident.subscriptionUntil > now`, biaya parkir ruang adalah **`Rp 0`** (`Langganan penghuni aktif`). Jika masa langganan telah habis (`subscriptionUntil <= now`), sesi otomatis dikenakan tarif progresif tamu (`Langganan habis — tarif tamu`).
3. **Rumus Tarif Tamu Progresif (`TARIFF` — `constants.js:49-55`):**
   - **Mobil (`car`):** Jam ke-1 = **`Rp 5.000`**, tiap jam berikutnya (dibulatkan ke atas `Math.ceil(minutes / 60)`) = **`+Rp 3.000/jam`**, dengan batas maksimal harian (**`dailyMax`**) = **`Rp 40.000 / 24 jam`**.
   - **Motor (`moto`):** Jam ke-1 = **`Rp 2.000`**, tiap jam berikutnya = **`+Rp 1.000/jam`**, dengan batas maksimal harian (**`dailyMax`**) = **`Rp 15.000 / 24 jam`**.
4. **Integrasi Tagihan EV Charging Saat Checkout (`engine.js:245-280`):**
   - Jika kendaraan mengisi daya di slot `B01–B04` (`session.evCharging === true`), fungsi `computeFee` otomatis menjumlahkan:
     - `evEnergyFee = Math.round(kwhDelivered * evStation.ratePerKwh)`
     - `evIdleFee = idleMinutes > 15 ? (idleMinutes - 15) * evStation.idleFeePerMin : 0`
     - `gross = parkingFee + evEnergyFee + evIdleFee` dan `fee = Math.max(0, gross - paid)` (dilengkapi array `breakdown` baris demi baris pada struk `payAndExit`).

### 3.2 Validasi Format Plat Nomor & Anti-Passback (`tapIn` — `engine.js:24-31, 441-568`)
1. **Standar Plat Nomor (`PLATE_RE`):** Input plat dinormalisasi dengan `normPlate(p)` dan wajib memenuhi regex TNKB Indonesia `/^[A-Z]{1,2}\d{1,4}[A-Z]{0,3}$/` (1–2 huruf kode wilayah, 1–4 angka, 0–3 huruf seri belakang; contoh valid: `D 1234 ABC`, `B 8899 GST`).
2. **Aturan Anti-Passback (`gate.antiPassback === true`):**
   - Setiap kendaraan atau kartu yang melakukan *Tap-In* di Gate A (`tapIn` di `engine.js:549`), *Scan QR Tamu* (`scanGuestQrPass` di `engine.js:1102`), *Valet Drop-off* (`requestValetDropoff` di `engine.js:1215`), maupun *Assign EV Queue* (`assignEvFromQueue` di `engine.js:1461`) wajib diperiksa dengan `sessionByPlate(s, plate)`.
   - Jika plat nomor masih memiliki sesi aktif di dalam basement, akses **ditolak keras** dengan kode `reasonCode: 'ANTI_PASSBACK'`, status gerbang `DENIED_APB`, dan dicatat ke `state.events` (`level: 'danger'`).
3. **Blokir Kartu Hilang Instan (`toggleBlockAccessCard` — `engine.js:488-516, 961-997`):** Jika `resident.cardBlocked === true`, segala percobaan tap kartu di Gate A langsung ditolak (`reasonCode: 'BLOCKED'`, `status: 'DENIED_BLOCKED'`) dan memicu notifikasi keamanan ke penghuni.

### 3.3 Gate Maintenance Interlock & Manual Override (`setGateMaintenance` & `toggleGateManual` — `engine.js:334-439`)
1. **Gate Maintenance Interlock:**
   - Operator dapat mengaktifkan mode perawatan pada **Gate A (`aMaintenance`)** maupun **Gate B (`bMaintenance`)** beserta alasan teknisnya (`aMaintenanceReason` / `bMaintenanceReason`).
   - Saat `gate.aMaintenance === true`, palang Gate A otomatis dikunci tertutup (`closed`), `aManualHold` di-reset ke `false`, dan **seluruh jalur masuk** (`tapIn`, `scanGuestQrPass`, `requestValetDropoff`, `toggleGateManual(state, 'a', true)`, serta `autoTrafficStep`) **ditolak otomatis** dengan `reasonCode: 'MAINTENANCE'` (`status: 'DENIED_MAINT'`).
   - Saat `gate.bMaintenance === true`, palang Gate B dikunci tertutup dan proses checkout keluar (`payAndExit` di `engine.js:718` maupun `toggleGateManual(state, 'b', true)`) ditolak hingga mode maintenance dicabut.
2. **Manual Single-Gate Override (`toggleGateManual`):**
   - Operator dapat membuka (`open = true`, mengaktifkan `aManualHold`/`bManualHold` agar palang tidak tertutup otomatis oleh timer 3,5 detik `GATE_OPEN_MS`) atau menutup (`open = false`) Gate A maupun Gate B secara individual disertai pencatatan wajib ke *Audit Event Log* (`pushEvent`).
   - *Manual Override* **tidak dapat mem-bypass** *Gate Maintenance Interlock* (`engine.js:398`).

### 3.4 Visitor Guest Pass 24 Jam & QR Optikal Cadangan (`createGuestQrPass` & `scanGuestQrPass` — `engine.js:1002-1182`)
1. **Penerbitan Tiket Tamu (`createGuestQrPass`):**
   - Penghuni dapat menerbitkan tiket QR tamu dengan kode kriptografis `VGP-XXXXXX` (`crypto.getRandomValues` di `generateGuestPassCode`, `engine.js:108-125`), durasi default **24 jam** (`hours = 24`, dapat dipilih `1–24 jam`), dan masa berlaku `validUntil = now + clampedHours * 3600 * 1000`.
   - QR dirender secara lokal sebagai matriks SVG deterministik 0 KB (`<QrMatrixSvg>`) di dalam komponen kartu tiket `AnimatedTicket` (`mode="guest_pass"`) tanpa mengirim data PII ke server pihak ketiga.
2. **Validasi Scan Masuk (`scanGuestQrPass`):**
   - Menolak scan jika Gate A sedang *Maintenance* (`reasonCode: 'MAINTENANCE'`).
   - Menolak scan ulang jika `pass.status === 'CHECKED_IN'` (**One-Time Pass**, `reasonCode: 'ALREADY_USED'`).
   - Menolak scan jika `pass.status === 'EXPIRED' || now > pass.validUntil` (mengubah status menjadi `'EXPIRED'`, `reasonCode: 'EXPIRED'`).
   - Menolak scan jika plat nomor tamu masih tercatat di dalam parkir (`reasonCode: 'ANTI_PASSBACK'`).

### 3.5 Telemetri Ultrasonik, Debounce 1,5 Detik, Smart Bollard & Intrusion Alert (`constants.js:30-42`, `engine.js:885-940, 1349-1440`)
1. **Klasifikasi Jarak Sensor (`THRESHOLDS` & `SENSOR_RANGE` 2–400 cm):**
   - **Mobil (`car`):** `< 25 cm` = `TOO_CLOSE` (Bahaya/Red Alert), `25–40 cm` = `CAUTION` (Mepet Dinding), `40–140 cm` = `OCCUPIED` (Posisi Ideal), `140–180 cm` = `PARTIAL` (Menonjol ke Jalur), `> 180 cm` = `EMPTY`. Di luar `2–400 cm` atau `fault === true` = `FAULT` (Sensor Error).
   - **Motor (`moto`):** `< 10 cm` = `TOO_CLOSE`, `10–20 cm` = `CAUTION`, `20–100 cm` = `OCCUPIED`, `100–150 cm` = `PARTIAL`, `> 150 cm` = `EMPTY`.
   - **Debounce Hardware (`DEBOUNCE_MS = 1500`):** Perubahan status baru dikonfirmasi setelah pembacaan jarak stabil selama **1,5 detik** (`engine.js:1657`) untuk mencegah kedipan palsu saat pejalan kaki melintas di depan sensor.
2. **Smart Bollard Safety Interlock (`setBollard` — `engine.js:885-896`):** Perintah menaikkan bollard (`up = true`) pada slot Zone A ditolak secara otomatis apabila sensor mendeteksi kendaraan di atas slot (`isOccupiedStatus(st.status) || sessionBySlot(state, slotId)`).
3. **Wrong-Slot Intrusion Alert & Resolusi Sekuriti (`simulateIntrusion` & `resolveIntrusion`):** Jika kendaraan tamu atau penghuni lain memarkir kendaraan di slot *dedicated* milik penghuni tertentu, sistem memicu peringatan `INTRUSI SALAH SLOT` dan menyediakan aksi sekuriti 1-klik untuk memindahkan sesi pelanggar ke slot kosong Zone B serta mengunci kembali *Smart Bollard*.

### 3.6 Ekspor Laporan CSV Aman (`sanitizeCsvCell` — `lib/velora/security.js:128-134`)
- Operator dapat mengekspor data ke CSV dengan sanitasi *Anti-CSV Formula Injection* (menambahkan prefiks apostrof `'` pada sel yang diawali karakter `=`, `+`, `-`, `@`, `\t`, `\r` dan menggandakan tanda kutip `""`).

---

## 4. Matriks Kejujuran Status Fitur & Aturan Pelabelan Simulasi (*Honesty Matrix*)

> **Prinsip Utama (Kepatuhan Catatan #1 & #2 Pengguna):**  
> Produk ini saat ini berada pada **Fase 1 (Interactive Digital Twin & Client-Side Functional Prototype)**. Seluruh logika aturan bisnis (`engine.js`) berjalan 100% secara deterministik di browser, namun perangkat keras fisik (sensor ultrasonik ESP32, kamera ANPR, motor relay palang, payment gateway QRIS) dan persistensi database server (Supabase PostgreSQL) **masih disimulasikan di sisi klien (`localStorage` / `sessionStorage`)**.  
> **DILARANG KERAS** mengklaim bahwa mekanisme keamanan client-side (seperti PIN `150406` di bundle JS, checksum `localStorage`, atau simulasi kamera ANPR) sudah merupakan penegakan keamanan tingkat produksi (*production-grade server enforcement*).

### 4.1 Tabel Transparansi Status Fitur

| No | Modul / Fitur Produk | Kategori Status Saat Ini | Detail Implementasi Faktual Saat Ini (`web-parking/`) | Target Fase Produksi (Supabase + IoT Hardware) |
| :-: | :--- | :---: | :--- | :--- |
| 1 | **Kalkulasi Tarif Progresif, Grace Period 10m, Daily Max, & Billing EV (kWh + Idle Fee)** | **`Logika Teruji Client`** | Fungsi murni deterministik `computeFee` (`lib/velora/engine.js:195-294`) menghitung tarif mobil/motor, *grace period*, langganan aktif, kWh EV, dan *idle fee* lengkap dengan `breakdown`. | Dipindahkan ke PostgreSQL Stored Procedure / RPC (`rpc_quote_exit`, `rpc_pay_and_exit`) sebagai *server-authoritative billing*. |
| 2 | **Aturan Anti-Passback & Gate Maintenance Interlock** | **`Logika Teruji Client`** | Ditegakkan secara konsisten di `tapIn`, `scanGuestQrPass`, `requestValetDropoff`, `assignEvFromQueue`, `payAndExit`, dan `toggleGateManual` (`engine.js:334-737, 1058-1225`). | Ditegakkan di database melalui *Unique Partial Index* (`WHERE exited_at IS NULL`) dan transaksi atomik RPC PostgreSQL. |
| 3 | **Visitor Guest Pass 24 Jam, One-Time Scan & Validasi Expiry (`validUntil`)** | **`Logika Teruji Client`** | `createGuestQrPass` & `scanGuestQrPass` (`engine.js:1002-1182`) membuat kode `VGP-XXXXXX` (`crypto.getRandomValues`), mengecek `status === 'CHECKED_IN'`, dan menolak tiket jika `now > pass.validUntil`. | Token QR ditandatangani HMAC-SHA256 di server dan diverifikasi oleh *Gate Controller API* terhadap tabel `guest_passes`. |
| 4 | **Smart Bollard Safety Interlock & Deteksi Salah Slot (*Intrusion Alert*)** | **`Logika Teruji Client`** | `setBollard` (`engine.js:885`) menolak naik jika slot terisi; `slotView` (`selectors.js:45`) & `resolveIntrusion` (`engine.js:1402`) mendeteksi dan merelokasi kendaraan pelanggar. | Integrasi aktuator fisik *Bollard Relay* via MQTT dengan *hardware current/obstacle sensor* sebagai pengaman lapis kedua. |
| 5 | **Sanitasi Ekspor CSV (*Anti-Formula Injection*)** | **`Logika Teruji Client`** | `sanitizeCsvCell` (`lib/velora/security.js:128-134`) menetralkan karakter berbahaya `=`, `+`, `-`, `@`, `\t`, `\r` sebelum mengunduh laporan CSV. | Ekspor laporan mengambil data dari tabel *append-only* `audit_logs` & `transactions` di Supabase melalui Server Route Handler. |
| 6 | **Pembacaan Jarak Sensor Ultrasonik JSN-SR04T (`cm`) & Debounce 1,5 Detik** | **`Simulasi Client (Prototype)`** | Disimulasikan melalui *Ultrasonic Distance Slider* (`2–400 cm`), *Auto-Traffic*, *Time-Lapse 24h*, dan timer `tick()` (`DEBOUNCE_MS = 1500`). **Wajib berlabel `[Simulasi]` di UI.** | Mikrokontroler ESP32 membaca sensor fisik JSN-SR04T dan mengirim telemetri ke `POST /api/iot/telemetry` / MQTT TLS. |
| 7 | **Kamera CCTV Matrix & Pengenalan Plat Nomor (ANPR Overlay)** | **`Simulasi Client (Prototype)`** | Menggunakan foto latar dengan *bounding box* dan pembacaan plat berbasis state sesi slot (`Charts.jsx:CctvFeed`). **Bukan** pemrosesan komputer visi RTSP nyata. **Wajib berlabel `[Simulasi ANPR]`.** | Stream RTSP/WebRTC kamera IP dengan mesin OCR ANPR (mis. YOLO/OpenALPR) yang memanggil webhook `POST /api/gate/anpr`. |
| 8 | **Pembayaran POS Kasir QRIS, E-Money, Tunai & Penerbitan E-Receipt** | **`Simulasi Client (Prototype)`** | Menggunakan matriks QR SVG deterministik `<QrMatrixSvg>` dan konfirmasi lunas instan 1-klik di client (`payAndExit`) untuk menghasilkan struk `INV-VLR-...`. **Wajib berlabel `[Simulasi Pembayaran]`.** | Integrasi Payment Gateway berlisensi BI (Midtrans/Xendit Dynamic QRIS); palang Gate B hanya terbuka setelah *Server Webhook* `SETTLEMENT`. |
| 9 | **Audio Radar Beep (Web Audio API) & Animasi Manuver Parkir 60fps** | **`Simulasi Client (Prototype)`** | `lib/velora/audio.js` (`OscillatorNode` 0 KB) dan `BasementMap.jsx` (`requestAnimationFrame` parkir mundur + lampu mundur/sein) merepresentasikan *Digital Twin* di layar. | Tetap dipertahankan di dashboard operator & aplikasi penghuni sebagai visualisasi *Digital Twin* atas koordinat sensor nyata. |
| 10 | **Login PIN Admin (`150406`), Lockout 5x, & Checksum `localStorage`** | **`Simulasi Client (Prototype)`** | Berjalan di `sessionStorage`/`localStorage` (`lib/velora/security.js`) dengan tombol bantu demo. **Tidak aman untuk produksi** karena kode berjalan di browser. | Digantikan sepenuhnya oleh **Supabase Auth (JWT HttpOnly Cookie)** + Next.js `middleware.ts` + PostgreSQL Row-Level Security (RLS). |
| 11 | **Sinkronisasi Lintas Perangkat & Penyimpanan Database Permanen** | **`Belum Ada / Target Fase Supabase + IoT`** | Saat ini hanya sinkron antar-tab pada 1 browser yang sama via event `window.onstorage` (`lib/velora/store.js:60`). | **Fase 2:** Tabel PostgreSQL Supabase + **Supabase Realtime** (`postgres_changes` & `broadcast`) lintas perangkat operator, kasir, dan penghuni. |
| 12 | **Kontrol Relay Fisik Palang Gate A/B & Kipas Exhaust CO Basement** | **`Belum Ada / Target Fase Supabase + IoT`** | Perubahan state `gate.a = 'open'` dan `env.fanOn = true` hanya menggerakkan palang SVG/CSS di layar. | **Fase 3:** Perintah MQTT terautentikasi (`mTLS`) ke mikrokontroler relay GPIO pada panel kontrol palang gerbang dan sistem HVAC gedung. |

### 4.2 Aturan Pelabelan Badge "Simulasi" di UI & Etika Presentasi
1. **Kewajiban Label UI:** Setiap kontrol yang memanipulasi kondisi fisik secara virtual (seperti *Ultrasonic Distance Slider*, tombol *Uji Salah Slot / Intrusi*, *Time-Lapse 24 Jam*, *Auto-Traffic*, *Kamera CCTV ANPR*, dan tombol *Auto-Fill PIN Demo*) **wajib** diberi penanda visual yang jujur (`[Simulasi]`, `Mode Simulator`, atau ditempatkan di dalam panel/toolbar simulasi) agar operator, dosen penguji, maupun calon klien B2B memahami batas antara kontrol operasional dan pemicu skenario demo.
2. **Etika Klaim Keamanan & Arsitektur:** Dalam dokumentasi, laporan, maupun teks UI, fitur keamanan di `lib/velora/security.js` wajib disebut sebagai **"Simulasi Hardening Sisi Klien (Client-Side Prototype Safeguard)"**, dan dokumentasi arsitektur wajib menyertakan jalur migrasi ke validasi otoritatif di server (Supabase Auth + RLS + RPC).

---

## 5. Standar Non-Fungsional (Keamanan, A11y, Performa & Anti-AI-Slop)

### 5.1 Keamanan & Privasi Data
1. **Zero External PII Leakage:** Dilarang mengirim nomor plat, NIM/KTM, nama penghuni, nomor telepon, atau nominal transaksi ke API gambar pihak ketiga (seperti `api.qrserver.com`). Seluruh kode QR wajib dirender secara lokal menggunakan komponen SVG `<QrMatrixSvg>`.
2. **Zero Credit Card & Zero Hardcoded Production Secrets:** Dilarang meminta/menyimpan data kartu kredit (`cardNumber`, `cvv`, `last4Digits`, `cardHolder`) di komponen mana pun; gunakan terminologi domain parkir Indonesia (`QRIS`, `E-Money`, `Tunai`, `Langganan Penghuni`).
3. **HTTP Security Headers & Sanitasi XSS:** Pertahankan header `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, dan `Permissions-Policy` di `next.config.ts`, gunakan `sanitizeCsvCell` pada setiap ekspor CSV, dan hindari penggunaan `innerHTML` / `dangerouslySetInnerHTML` pada input pengguna.

### 5.2 Aksesibilitas (WCAG 2.1 Level AA) & Ergonomi Operator
1. **Rasio Kontras Minimal 4.5:1:** Teks normal wajib memiliki rasio kontras `≥ 4.5:1` terhadap latar belakangnya (dan `≥ 3.0:1` untuk teks besar/komponen grafis). Tombol atau badge berlatar kuning/emas/amber (`#e2bd45`, `#c9a227`, `#f59e0b`, `#FFC20E`, `#F2A900`) **wajib menggunakan teks gelap (`#0f172a` / `#1A1A1A`)**, bukan teks putih.
2. **Isyarat Status Non-Warna (*Colorblind-Safe*):** Status gerbang (`OPEN`, `CLOSED`, `MAINTENANCE`) dan status slot (`EMPTY`, `OCCUPIED`, `CAUTION`, `TOO_CLOSE`, `FAULT`) tidak boleh hanya mengandalkan titik warna; wajib menyertakan **ikon vektor SVG (Lucide) + label teks eksplisit + perbedaan bentuk/border**.
3. **Navigasi Keyboard & ARIA:** Seluruh modal wajib mendukung penutupan dengan tombol `Escape` dan atribut `role="dialog" aria-modal="true"`; sistem tab wajib menggunakan `role="tablist"`, `role="tab"`, dan `aria-selected`; slot peta SVG `<g>` wajib dapat diakses via keyboard (`tabIndex={0}`, `role="button"`, `aria-label`); dan seluruh kontrol interaktif wajib memiliki indikator `:focus-visible` yang jelas.
4. **Dukungan `prefers-reduced-motion`:** Wajib mematikan/memangkas seluruh animasi CSS berulang (`@media (prefers-reduced-motion: reduce)`) dan menggunakan `useReducedMotion()` pada komponen `framer-motion` serta loop `requestAnimationFrame`.

### 5.3 Responsivitas Mobile (≥ 360px), Tipografi Data, & Performa
1. **Mobile-First 360px & Touch Target ≥ 44×44px:** Seluruh halaman publik, portal penghuni, tiket QR, dan POS kasir wajib bebas *horizontal overflow* pada lebar layar **360px**, dengan tinggi area sentuh tombol minimal **44px** pada layar mobile/tablet.
2. **Disiplin Tipografi Angka (`tabular-nums`):** Seluruh angka harga (`Rp 15.000`), durasi (`45 mnt`), jarak sensor (`48 cm`), persentase okupansi, dan penghitung waktu wajib menggunakan `font-variant-numeric: tabular-nums` (class `.vp-num` / `tabular-nums`) dan diratakan ke kanan (`text-align: right`, class `.num`) di dalam tabel.
3. **Performa & Target Lighthouse Mobile ≥ 85:**
   - Animasi hanya diizinkan pada properti kompositor GPU (`transform` dan `opacity`).
   - **Dilarang keras** memasang animasi transisi baris pada tabel data *Control Center* yang diperbarui secara *real-time*.
   - Gunakan *lazy-loading* (`next/dynamic` dengan `ssr: false`) untuk modul peta berat (`Leaflet` & `Leaflet-Geoman`) agar tidak membebani *initial bundle* halaman utama.

### 5.4 Standar Visual "Instrumen Telemetri" & Larangan "AI Slop"
1. **Arah Desain Resmi:** Mengadopsi prinsip **"Instrumen Telemetri"** (*Technical-Precision Instrument Panel*) yang bersih, berlatar terang terstruktur (`#f8fafc` / `#f1f5f9` / `#e4e5e6`), hirarki kartu Bento yang simetris, serta kontras rambu yang tegas pada POS dan Peta 2D.
2. **Daftar Larangan Visual (*Anti-AI-Slop*):**
   - **Dilarang** menggunakan glyph emoji OS (`📊`, `🚗`, `🛠️`, `✨`, `🚀`) pada navigasi tab, tombol CTA, atau header kartu UI; gunakan ikon SVG monoline (`lucide-react` / SVG inline `stroke-width: 1.75px–2px`).
   - **Dilarang** menumpuk teks judul, badge, atau tombol *glassmorphism* di atas foto gedung (`cleanPhoto={true}` wajib dipertahankan pada kartu Hero agar foto arsitektur tampil bersih tanpa teks duplikat).
   - **Dilarang** menggunakan efek *cyber-neon glow*, *floating orbs*, klaim pemasaran palsu seperti *"AI-Powered Insights"* untuk logika `if-else` biasa, atau angka acak `Math.random()` pada perhitungan tagihan kasir.

---

## 6. Roadmap Evolusi Produk (Fase 1 → Fase 4)

| Fase | Fokus Utama | Deliverables Teknis & Kriteria Selesai (*Definition of Done*) |
| :--- | :--- | :--- |
| **Fase 1: Interactive Digital Twin & Client Prototype** *(Status Saat Ini)* | Validasi UX 4 permukaan, aturan bisnis murni di `engine.js`, simulasi sensor ultrasonik & kartu 3D/Tiket. | - Engine murni (`tapIn`, `payAndExit`, `computeFee` + EV, `Anti-Passback`, `Gate Maintenance Interlock`, `Guest Pass 24 Jam`, `Smart Bollard`).<br>- UI bersih bebas emoji OS, lulus kontras WCAG AA, `tabular-nums`, `prefers-reduced-motion`, dan `npm run build` sukses 0 error. |
| **Fase 2: Repository Pattern & Migrasi Supabase (Server-Authoritative)** *(Estimasi: 5–7 Hari Kerja)* | Memindahkan *state* dari `localStorage` ke PostgreSQL, autentikasi server, RBAC, dan sinkronisasi lintas perangkat. | - Abstraksi `lib/repositories/*` (`slotRepo`, `sessionRepo`, `bookingRepo`, `guestPassRepo`).<br>- Skema PostgreSQL Supabase + Row-Level Security (RLS) untuk 4 role (`operator`, `kasir`, `member`, `tamu`).<br>- Transaksi atomik via PostgreSQL RPC (`rpc_tap_in`, `rpc_pay_and_exit`) + **Supabase Realtime** (`postgres_changes`).<br>- Next.js `middleware.ts` + Supabase Auth (menggantikan PIN client `150406`). |
| **Fase 3: Integrasi Hardware IoT ESP32, Kamera ANPR & Payment Gateway** | Menghubungkan *Digital Twin* dengan sensor fisik gedung, palang gerbang, dan pembayaran QRIS nyata. | - Endpoint `POST /api/iot/telemetry` (menerima jarak `cm` dari ESP32 + JSN-SR04T dengan verifikasi HMAC/mTLS).<br>- Endpoint `POST /api/gate/anpr` (menerima pembacaan plat OCR kamera ANPR di Gate A/B).<br>- Webhook Payment Gateway (`POST /api/payments/qris-webhook`) yang membuka relay Gate B hanya setelah status `SETTLEMENT`. |
| **Fase 4: Production Pilot (Telkom University / Gedung Mitra)** | Uji coba lapangan (*live shadow mode* → *full cutover*), pemantauan SLA, dan audit keamanan produksi. | - Uji beban (*load testing*) pada jam sibuk masuk/keluar kampus/apartemen.<br>- Pencatatan *audit log append-only* untuk kepatuhan keuangan dan perlindungan data pribadi (UU PDP). |
