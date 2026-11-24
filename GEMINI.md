# Aturan Proyek & Tata Kelola Kode — Smart Parking Platform v4.5 (Velora Park)

Dokumen ini adalah aturan kerja wajib (*Always-On Workspace Rules*) bagi setiap agen AI dan pengembang yang bekerja di repositori `Smart Parking Telkom University` (`web-parking/`, Next.js 16 App Router, React 19, Tailwind CSS v4).  
Acuan utama spesifikasi produk dan bisnis adalah [`PRD_SMART_PARKING_VELORA_V4_5.md`](./PRD_SMART_PARKING_VELORA_V4_5.md).Untuk prosedur kerja langkah demi langkah (*runbook*), aktifkan skill workspace `smart-parking-velora` (`.agents/skills/smart-parking-velora/SKILL.md`).

---

## 1. Aturan Kejujuran Prototype & Transparansi Simulasi (WAJIB)

1. **Kejujuran Status Implementasi:**
   - Aplikasi di `web-parking/` saat ini adalah **Fase 1: Interactive Digital Twin & Client-Side Functional Prototype**.
   - **Wajib membedakan secara tegas** antara:
     - **`Logika Teruji Client`**: Aturan bisnis deterministik di `lib/velora/engine.js` (`computeFee` + tagihan EV, `Anti-Passback`, `Gate Maintenance Interlock`, `Guest Pass 24 Jam` + cek `validUntil`, `Smart Bollard Safety Interlock`, `sanitizeCsvCell`).
     - **`Simulasi Client (Prototype)`**: Input slider sensor ultrasonik JSN-SR04T (`cm`), overlay kamera CCTV/ANPR, pembayaran QRIS/E-Money/Tunai instan di browser, bunyi *beep* Web Audio API, serta PIN Admin `150406` & checksum `localStorage` (`lib/velora/security.js`).
     - **`Target Fase Produksi (Supabase + IoT)`**: Persistensi PostgreSQL lintas perangkat, Row-Level Security (RLS), autentikasi server `middleware.ts`, telemetri perangkat keras ESP32 via MQTT/HTTP, dan webhook Payment Gateway.
2. **Kewajiban Pelabelan `"Simulasi"` di UI:**
   - Setiap kontrol UI yang memicu skenario virtual (slider jarak sensor `cm`, tombol *Uji Salah Slot / Intrusi*, *Time-Lapse 24 Jam*, *Auto-Traffic*, pratinjau *CCTV ANPR*, dan tombol *Auto-Fill PIN Demo*) **wajib** diberi label eksplisit (`[Simulasi]`, `Mode Simulator`, atau dikelompokkan dalam toolbar simulasi).
3. **Larangan Klaim Keamanan Berlebihan (*No Security Overclaiming*):**
   - **DILARANG KERAS** mengklaim di teks UI, komentar kode, maupun dokumentasi bahwa validasi sisi klien (`localStorage` checksum, `sessionStorage` lockout, atau hash FNV-1a di bundle client) adalah sistem keamanan produksi yang tidak bisa ditembus. Sebutkan secara jujur sebagai *"Simulasi Hardening Sisi Klien (Prototype Safeguard)"* yang akan digantikan oleh validasi otoritatif server pada Fase 2 (Supabase Auth + RLS + RPC).

---

## 2. Aturan Keamanan & Integritas Logika Bisnis Wajib

1. **Penegakan Anti-Passback (`gate.antiPassback`):**
   - Setiap fungsi yang membuat sesi parkir masuk (`tapIn`, `scanGuestQrPass`, `requestValetDropoff`, `assignEvFromQueue`) **wajib** memeriksa `sessionByPlate(s, plate)` dan menolak akses dengan `reasonCode: 'ANTI_PASSBACK'` (`status: 'DENIED_APB'`) apabila kendaraan masih tercatat aktif di dalam area parkir.
2. **Penegakan Gate Maintenance Interlock (`aMaintenance` & `bMaintenance`):**
   - Saat `gate.aMaintenance === true`, palang Gate A wajib terkunci tertutup (`closed`) dan **seluruh jalur masuk** (RFID/Kartu, Plat ANPR, QR Tamu, Valet, Auto-Traffic, hingga *Manual Gate Override*) wajib ditolak dengan `reasonCode: 'MAINTENANCE'` (`status: 'DENIED_MAINT'`).
   - Saat `gate.bMaintenance === true`, palang Gate B wajib terkunci tertutup dan proses checkout keluar (`payAndExit` maupun *Manual Gate Override*) wajib ditolak hingga mode maintenance dinonaktifkan operator.
3. **Validasi Visitor Guest Pass 24 Jam (`createGuestQrPass` & `scanGuestQrPass`):**
   - Kode tiket tamu wajib dibuat menggunakan generator kriptografis (`crypto.getRandomValues` → `VGP-XXXXXX`), bukan `Math.random()` 4 digit yang mudah ditebak.
   - Durasi default Guest Pass adalah **24 jam** (`hours = 24`, rentang `1–24 jam`) dengan stempel `validUntil` yang jelas.
   - Saat di-scan (`scanGuestQrPass`), sistem **wajib** memeriksa dan menolak tiket apabila: (a) Gate A sedang *Maintenance*, (b) tiket sudah pernah dipakai (`status === 'CHECKED_IN'` — *One-Time Pass*), (c) waktu saat ini sudah melewati masa berlaku (`now > pass.validUntil` → ubah status menjadi `'EXPIRED'`), atau (d) plat nomor melanggar *Anti-Passback*.
4. **Integritas Kasir POS & Tagihan EV (`computeFee` & `payAndExit`):**
   - Status sesi kendaraan **tidak boleh** diubah menjadi selesai/keluar sebelum pembayaran dikonfirmasi lunas.
   - Perhitungan `computeFee` wajib selalu menyertakan biaya energi EV (`kwhDelivered * ratePerKwh`) dan denda *EV Idle Overstay* (`(idleMinutes - 15) * idleFeePerMin`) jika kendaraan menggunakan slot EV Charger (`B01–B04`).
   - Dilarang menggunakan `Math.random()` untuk menentukan durasi atau nominal tagihan parkir.
5. **Sanitasi Ekspor CSV (*Anti-Formula Injection*):**
   - Seluruh sel data yang diekspor ke file `.csv` (Telemetri Slot, Audit Event Log, Transaksi Kasir, Daftar Penghuni) **wajib** melewati `sanitizeCsvCell(value)` (`lib/velora/security.js`) untuk menetralkan prefix berbahaya (`=`, `+`, `-`, `@`, `\t`, `\r`).
6. **Privasi Data (UU PDP) & Larangan Field Kartu Kredit:**
   - **Dilarang** mengirim PII (plat nomor, NIM/KTM, nama, nomor HP, nominal tagihan) ke layanan pembuat QR pihak ketiga (seperti `api.qrserver.com`). Gunakan generator vektor lokal `<QrMatrixSvg>` (`SmartServices.jsx`).
   - **Dilarang** membuat field atau prop kartu kredit (`cardNumber`, `cvv`, `last4Digits`, `cardHolder`) di komponen mana pun; gunakan metode pembayaran domain parkir (`QRIS`, `E-Money`, `Tunai`, `Langganan Penghuni`).
   - **Dilarang** menggunakan `dangerouslySetInnerHTML` atau menyuntikkan input pengguna tanpa sanitasi ke `innerHTML` (termasuk pada `attribution` Leaflet).

---

## 3. Aturan UI/UX, Tipografi, Aksesibilitas & Anti-AI-Slop

1. **Kepatuhan Kontras WCAG 2.1 Level AA (≥ 4.5:1):**
   - Seluruh teks normal wajib memiliki rasio kontras minimal **4.5:1** (dan **3.0:1** untuk teks besar/komponen UI).
   - Tombol, chip, atau badge berlatar emas, kuning, atau amber (`#e2bd45`, `#c9a227`, `#f59e0b`, `#FFC20E`, `#F2A900`) **WAJIB menggunakan teks gelap (`#0f172a` atau `#1A1A1A`)**, dilarang keras menggunakan teks putih `#ffffff`.
2. **Indikator Status Non-Warna (*Colorblind-Safe*):**
   - Status gerbang (`OPEN`, `CLOSED`, `MAINTENANCE`) dan status slot sensor (`EMPTY`, `OCCUPIED`, `CAUTION`, `TOO_CLOSE`, `FAULT`) **wajib** dapat dibedakan tanpa mengandalkan warna semata, yakni dengan kombinasi **ikon vektor Lucide/SVG + label teks eksplisit + bentuk/garis tepi**.
3. **Disiplin Tipografi Data & Format Rupiah (`tabular-nums`):**
   - Seluruh nominal uang, durasi, jarak sensor (`cm`), persentase, dan timer wajib menerapkan `font-variant-numeric: tabular-nums` (class `.vp-num` atau `tabular-nums`).
   - Format mata uang wajib konsisten menggunakan pemisah titik ribuan standar Indonesia dengan spasi setelah `Rp` (contoh: `Rp 5.000`, `Rp 15.000`, `Rp 250.000`).
   - Di dalam seluruh tabel (`<table>`), kolom angka, durasi, dan nominal Rupiah **wajib rata kanan** (`text-align: right`, class `.num`).
4. **Standar Gerak & `prefers-reduced-motion`:**
   - Animasi hanya diizinkan pada properti `transform` dan `opacity`.
   - **DILARANG** memasang animasi transisi pada baris tabel data *Control Center* atau pembaruan angka log frekuensi tinggi.
   - Setiap animasi CSS (`velora.css`, `globals.css`), komponen `framer-motion` (`useReducedMotion()`), dan loop `requestAnimationFrame` (`BasementMap.jsx`) **wajib** menghormati preferensi `prefers-reduced-motion: reduce`.
5. **Larangan Keras "AI Slop" & Aturan Kebersihan Visual:**
   - **Nol Emoji OS di UI:** Dilarang menggunakan karakter emoji OS (`📊`, `🚗`, `🚧`, `💰`, `✨`, `🚀`) pada tab navigasi, tombol, badge, atau judul kartu. Gunakan komponen ikon vektor `lucide-react` atau SVG monoline (`stroke-width: 1.75px–2px`).
   - **Foto Arsitektur Bersih (`cleanPhoto`):** Dilarang menumpuk judul, subtitle, badge status, atau tombol CTA di atas foto gedung pada kartu 3D Hero (`VeloraResidenceCard` pada `LandingPage.jsx` wajib mempertahankan `cleanPhoto={true}` agar tidak menduplikasi teks halaman).
   - **Nol Efek Dekoratif Berlebihan:** Dilarang menambahkan *neon glow*, *floating orbs*, *glassmorphism* berkontras rendah (`bg-white/10`), klaim palsu *"AI-Powered"* untuk logika deterministik, atau garis pembagi latar vertikal yang memotong halaman secara asimetris.
6. **Responsivitas Mobile 360px, Simetri Grid, & Touch Target ≥ 44px:**
   - Seluruh halaman dan modal wajib bebas *horizontal overflow* mulai dari lebar layar **360px** hingga desktop (`1280px+`).
   - Bar navigasi atas (`.vp-topbar`, `.vp-pillnav`, `.vp-userpill`) wajib sejajar dalam 1 baris rapi di desktop (`flex-nowrap`), dan kartu dalam satu baris Bento Grid wajib memiliki tinggi yang selaras (`align-items: stretch` / `h-full`).
   - Seluruh tombol interaktif (terutama pada POS Kasir dan kontrol mobile) wajib memiliki tinggi area sentuh minimal **44×44px** pada layar sentuh (`@media (max-width: 767px)`).

---

## 4. Aturan Arsitektur, Kualitas Kode & Verifikasi Wajib

1. **Kemurnian Domain Engine & Kesiapan Repository Layer:**
   - Seluruh aturan bisnis inti wajib tetap berada di fungsi murni `web-parking/lib/velora/engine.js` (menerima `(state, ...args, now)` dan mengembalikan `{ state, result }` tanpa efek samping DOM).
   - Saat mempersiapkan atau mengimplementasikan migrasi ke Supabase (Fase 2), semua akses data wajib diabstraksikan melalui *Repository Layer* (`lib/repositories/*`) dan *Server-Authoritative RPC*, bukan memanggil query Supabase langsung di dalam komponen JSX.
2. **Disiplin Dependensi & Lazy-Loading:**
   - **Dilarang** menginstal package npm baru tanpa instruksi eksplisit atau alasan teknis tertulis yang disetujui.
   - Modul peta GIS berat (`leaflet`, `react-leaflet`, `@geoman-io/leaflet-geoman-free`) wajib selalu dimuat secara dinamis (`next/dynamic` dengan `{ ssr: false }`) agar tidak masuk ke bundle awal halaman utama.
3. **Gerbang Verifikasi Sebelum Menyelesaikan Tugas (*Mandatory Verification Gate*):**
   Setiap perubahan kode di `web-parking/` **wajib** diverifikasi dan lulus ketiga pemeriksaan berikut sebelum dilaporkan selesai:
   - `npx tsc --noEmit` (0 TypeScript error pada seluruh file `.ts`/`.tsx`).
   - `npx eslint <file-yang-diubah>` (0 error pada komponen yang disentuh; dilarang memanggil `Date.now()` atau `Math.random()` secara langsung di body render komponen React).
   - `npm run build` (kompilasi produksi Next.js sukses tanpa kegagalan build).
