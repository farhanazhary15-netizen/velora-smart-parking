# Audit Keamanan Siber — Velora Park (Smart Parking)

Tanggal audit: 17 November 2026 • Cakupan: folder `web-parking` (Velora Park + Mode Klasik) dan `legacy-html`

> [!IMPORTANT]
> **Inti temuan dalam satu kalimat (untuk presentasi):**
> Saat ini **semua "otak" sistem berjalan di browser pengguna**, jadi siapa pun yang membuka *Inspect Element* bisa mengubah datanya. Untuk prototipe dan demo ini masih wajar, tapi **sebelum dipakai di gedung sungguhan, logika tarif, login, dan palang pintu wajib dipindahkan ke server (Supabase)**.

---

## 1. Celah Keamanan Saat Ini

| # | Celah | Tingkat | Bukti di kode | Penjelasan sederhana |
| :-: | :--- | :-: | :--- | :--- |
| 1 | **Halaman Admin Velora tanpa login** | 🔴 Tinggi | [admin/page.jsx](file:///c:/Users/USER/OneDrive/Desktop/Smart%20Parking%20Telkom%20University/web-parking/app/admin/page.jsx), [page.jsx](file:///c:/Users/USER/OneDrive/Desktop/Smart%20Parking%20Telkom%20University/web-parking/app/page.jsx) | Siapa pun yang mengetik `/admin` atau `?view=admin` langsung masuk ke Admin Control (ubah sensor, buka gate, matikan Anti-Passback, reset data). |
| 2 | **Password admin tertulis di kode** | 🔴 Tinggi | [ParkingContext.jsx L326-339](file:///c:/Users/USER/OneDrive/Desktop/Smart%20Parking%20Telkom%20University/web-parking/context/ParkingContext.jsx#L326-L339), [Modals.jsx L88](file:///c:/Users/USER/OneDrive/Desktop/Smart%20Parking%20Telkom%20University/web-parking/components/Modals.jsx#L88) | `ADMIN/ADMIN`, `ADMIN/123456`, `KORLAP/ICT` ikut terkirim ke browser. Pesan error login bahkan menampilkan password-nya. |
| 3 | **Status login cuma tulisan "1" di `sessionStorage`** | 🔴 Tinggi | [ParkingContext.jsx L114](file:///c:/Users/USER/OneDrive/Desktop/Smart%20Parking%20Telkom%20University/web-parking/context/ParkingContext.jsx#L114) | Cukup ketik `sessionStorage.setItem("spAdminAuth","1")` di Console → langsung jadi admin tanpa password. Tidak ada batas waktu sesi. |
| 4 | **Seluruh data parkir bisa diedit di `localStorage`** | 🟠 Sedang* | [store.js L22-37](file:///c:/Users/USER/OneDrive/Desktop/Smart%20Parking%20Telkom%20University/web-parking/lib/velora/store.js#L22-L37) | Data sesi, langganan, transaksi, dan setting Anti-Passback disimpan polos tanpa pengecekan. Bisa diubah lewat DevTools → *Application* → *Local Storage*. |
| 5 | **Tarif dihitung di browser** | 🟠 Sedang* | [engine.js `computeFee`](file:///c:/Users/USER/OneDrive/Desktop/Smart%20Parking%20Telkom%20University/web-parking/lib/velora/engine.js) | Biaya dihitung dari `entryAt`, `paid`, dan `subscriptionUntil` yang semuanya bisa diedit pengguna. |
| 6 | **Pemakaian `innerHTML` di versi lama** | 🟡 Rendah | [legacy-html/js/app.js L179](file:///c:/Users/USER/OneDrive/Desktop/Smart%20Parking%20Telkom%20University/legacy-html/js/app.js#L179), [Navbar.jsx L47](file:///c:/Users/USER/OneDrive/Desktop/Smart%20Parking%20Telkom%20University/web-parking/components/Navbar.jsx#L47) | Potensi XSS (sisip script) kalau data nama/plat diganti dengan kode HTML. Di `Navbar.jsx` sumbernya kamus statis, jadi aman untuk sekarang. |
| 7 | **Ekspor CSV tanpa pembersihan** | 🟡 Rendah | [ParkingContext.jsx `exportToCSV`](file:///c:/Users/USER/OneDrive/Desktop/Smart%20Parking%20Telkom%20University/web-parking/context/ParkingContext.jsx#L292-L323) | Kalau ada nama yang diawali `=`, `+`, `-`, atau `@`, Excel bisa menjalankannya sebagai rumus (*CSV injection*). |
| 8 | **`JSON.parse` tanpa pengaman** | 🟡 Rendah | [TabBooking.jsx L47](file:///c:/Users/USER/OneDrive/Desktop/Smart%20Parking%20Telkom%20University/web-parking/components/TabBooking.jsx#L47), [TabSubscription.jsx L40](file:///c:/Users/USER/OneDrive/Desktop/Smart%20Parking%20Telkom%20University/web-parking/components/TabSubscription.jsx#L40) | Data rusak di storage bisa bikin halaman *crash* (layar putih). |
| 9 | **Belum ada security header** | 🟡 Rendah | [next.config.ts](file:///c:/Users/USER/OneDrive/Desktop/Smart%20Parking%20Telkom%20University/web-parking/next.config.ts) | Belum ada CSP & anti-*clickjacking* (website bisa disisipkan diam-diam di iframe situs lain). |

\* *Sekarang "Sedang" karena data hanya tersimpan di browser masing-masing, jadi yang diubah cuma data di perangkat si pelaku sendiri. Kalau polanya tetap sama saat sudah online, statusnya naik jadi **Tinggi**.*

**✅ Yang sudah aman / bagus:**
- Komponen Velora **tidak memakai `dangerouslySetInnerHTML`**. React otomatis "menjinakkan" teks, jadi XSS lewat form nama atau plat praktis tertutup.
- Format plat sudah divalidasi dengan regex (`PLATE_RE`) di Tap In dan Booking.
- Logika bisnisnya sudah benar: Anti-Passback, *Safety Interlock* bollard, dan deteksi salah slot. Tinggal dipindah ke server supaya tidak bisa diakali.

---

## 2. Risiko Bisnis & Operasional

| Skenario pengguna nakal | Cara (lewat Inspect Element / Console) | Dampak ke bisnis |
| :--- | :--- | :--- |
| **Parkir gratis selamanya** | Ubah `subscriptionUntil` jadi tahun 2099, atau isi `paid` dengan angka besar | Pendapatan bocor, padahal ini yang mau diperbaiki dari kasir manual |
| **Bypass Anti-Passback** | Hapus sesi dari `sessions`, atau ubah `gate.antiPassback: false` | 1 kartu dipakai bergantian beberapa mobil (joki kartu) |
| **Masuk Admin tanpa izin** | Buka `/admin` atau set `spAdminAuth = "1"` | Bisa buka palang, matikan alarm, hapus data, dan "Reset Data Simulasi" |
| **Laporan pendapatan dipalsukan** | Edit atau hapus isi `transactions` | Rekap kasir tidak cocok dengan uang di laci, sehingga pengelola sulit audit |
| **Status slot dipalsukan** | Ubah `distance` jadi 260 cm (kosong) | Sistem mengarahkan mobil ke slot yang sebenarnya terisi, dan alarm salah slot tidak bunyi |

**Kalimat kunci saat ditanya dosen:** *"Di versi demo, data sengaja disimpan di browser supaya bisa dipresentasikan tanpa server. Kami sudah memetakan risikonya, dan di fase produksi semua keputusan penting (tarif, buka palang, login) diputuskan di server, bukan di browser."*

---

## 3. Solusi Perbaikan Cepat di Frontend

> [!WARNING]
> Perbaikan di frontend hanya **"polisi tidur"**. Gunanya menghalangi pengguna iseng, **bukan peretas serius**, karena kode browser selalu bisa dibaca. Termasuk "enkripsi" `localStorage`: kuncinya ikut ada di browser, jadi sifatnya penyamaran, bukan pengamanan sungguhan. Pengamanan yang sebenarnya ada di Poin 4.

| Prioritas | Perbaikan | Usaha | Menutup celah # |
| :-: | :--- | :-: | :-: |
| 1 | **Kunci `/admin` & `?view=admin` dengan layar login/PIN**, dan sesi otomatis habis setelah 15 menit tidak aktif | ±1 jam | 1, 3 |
| 2 | **Hapus password dari pesan error & teks bantuan.** Tombol *auto-fill* demo hanya muncul jika `NEXT_PUBLIC_DEMO_MODE=true` | 15 menit | 2 |
| 3 | **Simpan token sesi acak + waktu kedaluwarsa**, bukan sekadar `"1"` | 30 menit | 3 |
| 4 | **Validasi data saat dimuat dari storage**: angka harus wajar (misal `subscriptionUntil` maks +1 tahun, `distance` 2–400 cm). Tambah *checksum* supaya editan manual ketahuan dan data di-reset | ±1 jam | 4, 5 |
| 5 | **Batasi panjang input** (`maxLength={40}` di nama tamu) dan **bersihkan karakter `= + - @`** di awal teks saat ekspor CSV | 20 menit | 7 |
| 6 | **Bungkus `JSON.parse` dengan `try/catch`** | 10 menit | 8 |
| 7 | **Tambah security header** di `next.config.ts`: `Content-Security-Policy`, `X-Frame-Options: DENY`, `Referrer-Policy` | 20 menit | 9 |
| 8 | **Arsipkan `legacy-html`** atau ganti `innerHTML` → `textContent` | 15 menit | 6 |

---

## 4. Rencana Keamanan Fase Lanjutan (Supabase + ESP32)

### A. Server & Database (Supabase / PostgreSQL)

| Ancaman | Solusi | Penjelasan untuk awam |
| :--- | :--- | :--- |
| Login palsu | **Supabase Auth + JWT** berumur pendek, **MFA** untuk admin, batas percobaan login | Setiap request membawa "tiket digital" bertanda tangan yang tidak bisa dipalsukan |
| Pengguna naik pangkat jadi admin | Simpan peran (`admin`, `kasir`, `sekuriti`, `penghuni`) di **`app_metadata`**, **bukan** `user_metadata` | `user_metadata` bisa diedit sendiri oleh pengguna; `app_metadata` hanya bisa diubah server |
| Penghuni mengintip data penghuni lain | **Row Level Security (RLS)**: penghuni hanya bisa melihat kendaraan & sesinya sendiri. Tamu anonim hanya melihat jumlah slot kosong | Database-nya sendiri yang menolak, meskipun kode frontend dibobol |
| Tarif diakali | **Hitung tarif di server** (Postgres Function / Edge Function). Pembayaran hanya sah lewat **webhook payment gateway** (Midtrans/Xendit) yang tanda tangannya diverifikasi | Browser tidak pernah mengirim harga, hanya meminta "berapa tagihan saya?" |
| Bypass Anti-Passback | Jadikan **aturan database**: `create unique index one_active_session on parking_sessions(plate) where exited_at is null;` | Secara teknis mustahil ada 2 sesi aktif untuk 1 plat |
| Jejak dihapus | **Audit log append-only**: tabel log tanpa izin `UPDATE`/`DELETE` | Setiap perubahan tarif, buka palang manual, atau hapus data tercatat permanen |
| Kunci master bocor | Kunci `service_role` **tidak pernah** ditaruh di frontend maupun ESP32 | Kunci ini bisa melewati semua RLS, jadi hanya boleh ada di server |

Contoh kebijakan RLS sederhana:

```sql
alter table parking_sessions enable row level security;

-- Penghuni hanya bisa melihat sesi parkir miliknya sendiri
create policy "penghuni lihat sesi sendiri" on parking_sessions
  for select using (resident_id = auth.uid());

-- Hanya admin/kasir yang boleh melihat semua sesi
create policy "admin lihat semua" on parking_sessions
  for select using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin','kasir'));
```

### B. Perangkat IoT (ESP32, Sensor Ultrasonik, Palang Pintu)

| Ancaman | Solusi |
| :--- | :--- |
| Perangkat palsu mengirim data sensor | **Identitas unik per ESP32** (device key / sertifikat) dan koneksi **MQTT over TLS (port 8883)**. Setiap alat hanya boleh mengirim ke topiknya sendiri, misal `velora/b1/sensor/A17` |
| Sinyal "buka palang" direkam lalu diputar ulang (*replay attack*) | Perintah gate **ditandatangani HMAC-SHA256 + timestamp + nonce**. ESP32 menolak perintah yang lebih tua dari 5 detik atau yang sudah pernah dipakai |
| Sensor dimanipulasi (ditutup kardus) | Server **mencocokkan data sensor dengan transaksi gate**. Logika deteksi salah slot / "terisi tanpa transaksi" yang sudah ada tinggal dipindah ke server |
| Alat mati / kabel diputus diam-diam | **Heartbeat tiap 30 detik**. Kalau tidak ada kabar, status otomatis `FAULT` dan teknisi diberi notifikasi |
| Jaringan Wi-Fi gedung dibobol | IoT di **jaringan terpisah (VLAN/SSID khusus)**, ganti semua password bawaan, matikan port debug serial di produksi |
| Firmware disusupi | **OTA update bertanda tangan** (ESP32 Secure Boot + Flash Encryption) |
| Sistem down saat darurat | **Fail-safe lokal**: tombol buka manual di pos sekuriti dan mode evakuasi tetap jalan walau internet putus |

```mermaid
flowchart LR
    S["Sensor Ultrasonik + ESP32"] -->|"MQTT over TLS (data jarak cm)"| B["MQTT Broker / Edge Function"]
    B -->|"Validasi + simpan"| DB[("Supabase PostgreSQL + RLS")]
    W["Website (JWT Auth)"] -->|"Minta tagihan / buka gate"| E["Edge Function (cek peran + tarif)"]
    E --> DB
    E -->|"Perintah bertanda tangan HMAC + timestamp"| G["ESP32 Relay Palang Gate"]
    G -->|"Tolak jika > 5 detik / nonce dobel"| G
```

---

## Bonus: Contekan Tanya-Jawab Presentasi

| Pertanyaan yang mungkin muncul | Jawaban singkat |
| :--- | :--- |
| *"Kalau ada yang buka Inspect Element terus ubah tarifnya?"* | Di demo memang bisa, karena belum ada server. Di produksi, tarif dihitung di server dan pembayaran diverifikasi lewat webhook payment gateway, jadi ubahan di browser tidak berpengaruh. |
| *"Bagaimana mencegah satu kartu dipakai banyak mobil?"* | Anti-Passback. Di produksi kami jadikan aturan unik di database: satu plat hanya boleh punya satu sesi aktif. |
| *"Bagaimana kalau sinyal palang disadap?"* | Perintah palang ditandatangani digital dan punya batas waktu 5 detik, jadi sinyal rekaman tidak bisa dipakai ulang. |
| *"Data penghuni aman?"* | Pakai Row Level Security: penghuni hanya bisa melihat datanya sendiri, dan dicek langsung oleh database. |
| *"Kalau internet mati?"* | Palang punya mode darurat lokal dan tombol manual di pos sekuriti. Data sensor disimpan sementara di ESP32 lalu dikirim saat online lagi. |
