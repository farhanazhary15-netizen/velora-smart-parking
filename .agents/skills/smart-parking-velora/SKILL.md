---
name: smart-parking-velora
description: >-
  Runbook dan prosedur operasi standar (SOP) untuk mengembangkan fitur,
  mengaudit kejujuran label simulasi, memverifikasi logika bisnis (Tarif,
  Anti-Passback, Gate Maintenance Interlock, Guest Pass 24 Jam, Smart Bollard),
  menjaga standar visual Instrumen Telemetri (WCAG AA, tabular-nums, anti-slop),
  dan menyiapkan migrasi Supabase pada Smart Parking Platform v4.5 (Velora Park).
  Aktifkan skill ini setiap kali memodifikasi, menguji, atau mengaudit kode di
  web-parking/.
---

# Skill Runbook: Smart Parking Platform v4.5 (Velora Park)

Skill ini berisi prosedur langkah demi langkah (*engineering runbook*) untuk memastikan setiap perubahan pada `web-parking/` mematuhi [`PRD_SMART_PARKING_VELORA_V4_5.md`](../../../PRD_SMART_PARKING_VELORA_V4_5.md) dan [`GEMINI.md`](../../../GEMINI.md).

---

## 1. Peta Arsitektur Inti (`web-parking/`)

Sebelum menyentuh kode, pahami pembagian tanggung jawab file berikut:

| Layer | Lokasi File | Aturan & Tanggung Jawab |
| :--- | :--- | :--- |
| **Konstanta Bisnis & Sensor** | `lib/velora/constants.js` | Sumber tunggal untuk `TARIFF` (Mobil Rp 5rb + Rp 3rb/jam, maks Rp 40rb; Motor Rp 2rb + Rp 1rb/jam, maks Rp 15rb; Grace 10 mnt; Booking Rp 5rb), `PLANS` (`basic` Rp 250rb, `premium` Rp 450rb, `ev` Rp 650rb), `EV_STATIONS` (`B01–B04`), `THRESHOLDS` (`cm`), dan `DEBOUNCE_MS` (`1500`). |
| **Domain State Machine (Pure)** | `lib/velora/engine.js` | **100% Fungsi Murni** `(state, ...args, now) => ({ state, result })`. Tempat seluruh aturan `tapIn`, `quoteExit`, `payAndExit`, `computeFee`, `setGateMaintenance`, `toggleGateManual`, `createGuestQrPass`, `scanGuestQrPass`, `changeResidentPlan`, `setBollard`, dan `tick`. |
| **External Store & Sync** | `lib/velora/store.js` | Mengelola `useSyncExternalStore` (`velora_park_state_v1`), sinkronisasi lintas tab (`window.onstorage`), dan *leader election* timer `tick()`. |
| **Prototype Security Helpers** | `lib/velora/security.js` | Helper `sanitizeCsvCell` (Anti-Formula Injection), `safeJsonParse`, `clampSensorDistance`, serta simulasi sesi/checksum prototipe sisi klien. |
| **4 Permukaan UI Utama** | `components/velora/LandingPage.jsx`<br>`components/velora/ResidentPortal.jsx`<br>`components/velora/AdminPortal.jsx`<br>`components/velora/BasementMap.jsx`<br>`components/velora/SmartServices.jsx` | Permukaan Publik/Landing (`VeloraResidenceCard` dengan `cleanPhoto`), Portal Penghuni/Member, Control Center & POS Kasir Gate B, Peta Vektor Digital Twin 80 Slot 60fps, serta Modal Layanan (`AnimatedTicket` untuk E-Receipt & Guest Pass 24 Jam). |
| **Komponen UI Modern (TSX)** | `components/ui/3d-card.tsx`<br>`components/ui/ticket-confirmation-card.tsx` | Komponen TypeScript dengan `useReducedMotion()`, animasi terbatas pada `transform`/`opacity`, dan ikon vektor `lucide-react`. |

---

## 2. Prosedur 1: Menambah atau Memodifikasi Fitur Bisnis

Ikuti urutan langkah ini setiap kali menambahkan fitur atau mengubah logika parkir:

1. **Periksa Acuan PRD:** Pastikan angka tarif, durasi, dan perilaku status sesuai dengan Bagian 3 [`PRD_SMART_PARKING_VELORA_V4_5.md`](../../../PRD_SMART_PARKING_VELORA_V4_5.md).
2. **Tulis sebagai Fungsi Murni di `lib/velora/engine.js`:**
   - Terima parameter waktu `now = Date.now()` secara eksplisit (jangan memanggil `Date.now()` secara tersembunyi di tengah kalkulasi agar deterministik saat diuji).
   - Kloning state dengan `const s = clone(state);` sebelum melakukan mutasi.
   - Catat jejak audit ke `pushEvent(s, level, text, now)` dan bila relevan ke `recordGateEvent(s, gateKey, ...)` atau `pushNotification(...)`.
   - Kembalikan `{ state: s, result: { ok: boolean, reasonCode?: string, message: string, ... } }`.
3. **Verifikasi 4 Invarian Keamanan Domain (Wajib Lulus):**
   - **Invarian A — Anti-Passback (`gate.antiPassback`):** Apakah aksi masuk memeriksa `sessionByPlate(s, plate)` dan menolak kendaraan yang sudah memiliki sesi aktif di dalam parkir (`reasonCode: 'ANTI_PASSBACK'`)?
   - **Invarian B — Gate Maintenance Interlock (`aMaintenance` / `bMaintenance`):** Apakah aksi masuk/buka Gate A ditolak saat `gate.aMaintenance === true`? Apakah aksi keluar/buka Gate B ditolak saat `gate.bMaintenance === true` (`reasonCode: 'MAINTENANCE'`)?
   - **Invarian C — Guest Pass 24 Jam (`validUntil` & One-Time Use):** Apakah `scanGuestQrPass` menolak tiket yang sudah berstatus `'CHECKED_IN'` (`ALREADY_USED`) atau yang sudah melewati `now > pass.validUntil` (`EXPIRED`)?
   - **Invarian D — Tagihan EV & POS Deterministik:** Apakah `computeFee` menyertakan `evEnergyFee` dan `evIdleFee` pada slot `B01–B04`, dan apakah status kendaraan tetap berada di dalam parkir sampai pembayaran dikonfirmasi?

---

## 3. Prosedur 2: Audit Kejujuran Label Simulasi (*Honesty Audit*)

Setiap kali membuat atau meninjau komponen UI/UX dan dokumentasi, jalankan checklist kejujuran ini:

1. **Cek Pemisahan Kontrol Operasional vs Simulator:**
   - Kontrol seperti *Ultrasonic Distance Slider*, tombol *Uji Salah Slot (Intrusi)*, *Time-Lapse 24 Jam*, *Auto-Traffic*, dan tombol *Auto-Fill PIN Demo* **harus** menyertakan indikator jelas (`[Simulasi]`, `Mode Simulator`, atau penjelasan bahwa fitur tersebut adalah pemicu skenario demo).
2. **Cek Klaim Kamera ANPR, Sensor & Pembayaran QRIS:**
   - Pastikan overlay kamera di `Charts.jsx` (`CctvFeed`) hanya menampilkan kotak deteksi plat ketika slot benar-benar terisi (`slot.status !== 'EMPTY'`) dan tidak mengklaim streaming RTSP kamera fisik jika masih menggunakan aset gambar simulasi.
   - Pastikan pembayaran QRIS di prototipe menggunakan `<QrMatrixSvg>` lokal (0 byte keluar ke internet) dan tidak meminta input kartu kredit (`last4Digits`, `cardHolder`, `cvv`).
3. **Cek Klaim Keamanan:**
   - Pastikan tidak ada teks UI atau dokumen yang menyebut PIN client-side `150406` atau checksum `localStorage` sebagai keamanan tingkat produksi; selalu rujuk arsitektur target **Supabase Auth + PostgreSQL RLS + Server RPC** untuk penegakan produksi.

---

## 4. Prosedur 3: Checklist UI/UX, Aksesibilitas & Anti-AI-Slop

Sebelum menyimpan perubahan pada file `.jsx`, `.tsx`, atau `.css`, periksa 7 poin berikut:

1. **Nol Emoji OS:** Jalankan pencarian regex emoji pada file yang diedit. Semua ikon wajib menggunakan `lucide-react` atau `<svg>` inline monoline.
2. **Kontras WCAG AA (`≥ 4.5:1`):**
   - Latar emas/kuning/amber (`#e2bd45`, `#c9a227`, `#f59e0b`, `#FFC20E`, `#F2A900`) **wajib** dipasangkan dengan teks gelap (`#0f172a` / `#1A1A1A`).
   - Latar hijau solid (`.vp-btn.green`) **wajib** menggunakan emerald gelap (`#047857`) jika memakai teks putih `#ffffff`.
3. **Status Terbaca Tanpa Warna:** Setiap badge status gerbang/slot wajib memiliki **ikon + teks label eksplisit** (mis. `GATE A: OPEN`, `MAINTENANCE`, `OCCUPIED • 48 cm`, `FAULT`).
4. **Tipografi Angka (`tabular-nums` & Rata Kanan):**
   - Semua nominal Rupiah (`Rp 15.000`), durasi (`45 mnt`), dan jarak (`48 cm`) wajib memakai class `.vp-num` atau `tabular-nums`.
   - Semua sel tabel (`<th>` dan `<td>`) yang berisi angka/nominal wajib memakai class `.num` (`text-align: right`).
5. **Kartu Hero Bersih (`cleanPhoto`):** Pada `LandingPage.jsx`, pastikan `VeloraResidenceCard` menggunakan `cleanPhoto={true}` agar foto gedung tampil bersih tanpa tumpukan teks/tombol yang menduplikasi judul hero.
6. **Gerak & `prefers-reduced-motion`:**
   - Hanya animasikan `transform` dan `opacity`.
   - Jangan pasang animasi pada baris tabel data Control Center.
   - Pastikan `useReducedMotion()` (di Framer Motion) dan `@media (prefers-reduced-motion: reduce)` (di CSS) aktif.
7. **Responsivitas 360px & Touch Target ≥ 44px:**
   - Pastikan `.vp-topbar`, `.vp-pillnav`, dan `.vp-userpill` tidak bertabrakan di desktop (`flex-nowrap`) dan tidak *overflow* di layar mobile `360px`.
   - Pastikan kartu dalam satu baris grid memiliki tinggi seragam (`h-full` / `align-items: stretch`).

---

## 5. Prosedur 4: Pengujian & Verifikasi Kode Wajib (*Verification Commands*)

Jalankan perintah berikut dari direktori `web-parking/` untuk memverifikasi perubahan:

```powershell
# 1. Verifikasi TypeScript (wajib exit code 0)
npx tsc --noEmit

# 2. Verifikasi ESLint pada modul utama & komponen yang diubah (wajib 0 error)
npx eslint app/page.jsx lib/utils.ts components/ui components/velora lib/velora

# 3. Smoke-test fungsi murni engine.js dengan Node.js (contoh verifikasi cepat)
node -e "import('./lib/velora/seed.js').then(async ({createSeed}) => { const eng = await import('./lib/velora/engine.js'); let s = createSeed(); const r1 = eng.setGateMaintenance(s, 'a', true, 'Uji Maint'); const r2 = eng.tapIn(r1.state, 'D 1234 ABC'); console.assert(!r2.result.ok && r2.result.reasonCode === 'MAINTENANCE', 'Maint interlock gagal'); console.log('Engine smoke test OK'); })"

# 4. Verifikasi Production Build Next.js (wajib sukses)
npm run build
```

> **Catatan Penting React 19 Compiler (`react-hooks/purity`):**  
> Jangan pernah memanggil `Date.now()` atau `Math.random()` secara langsung di body render komponen React. Gunakan prop waktu `now` dari hook atau `const currentNow = now ?? state.lastTickAt ?? state.createdAt;`.

---

## 6. Prosedur 5: Checklist Prasyarat Sebelum Migrasi ke Supabase (Fase 2)

Ketika pengguna meminta implementasi migrasi ke Supabase, ikuti urutan arsitektur ini:

1. **Buat Repository Interface (`lib/repositories/*`) Terlebih Dahulu:**
   - Pisahkan pembacaan/penulisan `localStorage` dari komponen UI ke dalam modul async (`slotRepo.ts`, `sessionRepo.ts`, `bookingRepo.ts`, `guestPassRepo.ts`, `auditRepo.ts`).
2. **Pertahankan `lib/velora/engine.js` untuk Preview & Unit Test:**
   - Jangan menghapus fungsi murni `computeFee` atau `classifyDistance`; gunakan fungsi tersebut untuk *instant UI preview* di klien sementara transaksi final dieksekusi secara atomik oleh **PostgreSQL RPC** (`rpc_tap_in`, `rpc_pay_and_exit`, `rpc_scan_guest_pass`).
3. **Terapkan Row-Level Security (RLS) Berbasis 4 Peran:**
   - `operator`: akses baca penuh + kontrol maintenance/manual override gate + resolusi intrusi.
   - `kasir`: akses POS Gate B (`quoteExit`, konfirmasi pembayaran tunai/manual, baca transaksi shift).
   - `member` (penghuni): hanya dapat membaca/mengubah slot *dedicated*, *Smart Bollard*, kartu akses (`cardBlocked`), dan *Guest Pass* miliknya sendiri (`auth.uid() = user_id`).
   - `tamu` (publik): hanya dapat membaca ringkasan ketersediaan slot per zona (tanpa PII penghuni/plat lengkap) dan memvalidasi tiket miliknya.
4. **Ganti PIN Client dengan Middleware Server:**
   - Implementasikan `middleware.ts` dengan sesi Supabase Auth (`@supabase/ssr` HttpOnly cookies) untuk memproteksi rute `/admin` dan `/resident`.
