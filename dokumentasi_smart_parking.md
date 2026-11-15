# Dokumentasi Lengkap — NexPark Enterprise & Smart Campus Parking v2.5 (Multi-Preset Edition)

> **Enterprise Smart Mobility & Building Access System (White-Label B2B Ready)**  
> Mendukung Mode Properti Komersial (Apartemen, Gedung Perkantoran, Mall, RS) & Mode Studi Kampus (FEB & FKS)

---

## 1. Gambaran Umum Proyek & Transformasi Komersial (B2B)

Sistem ini awalnya lahir dari riset urgensi kepadatan area parkir **FEB & FKS Telkom University**, kemudian dikembangkan menjadi **platform manajemen parkir pintar berstandar komersial (NexPark Enterprise)** yang siap dipasarkan ke sektor swasta seperti:
- **Apartemen & Hunian Vertikal** (*Resident & Visitor Pass*)
- **Gedung Perkantoran & Kawasan Bisnis** (*Corporate Tenant & VIP Slot*)
- **Pusat Perbelanjaan & Rumah Sakit** (*Dynamic POS Billing, QRIS, & Slot Booking*)
- **Kawasan Kampus & Institusi Pendidikan** (*RFID/KTM & Anti-Passback*)

### Fitur Unggulan Multi-Preset (White-Label Switcher)
Anda dapat beralih secara instan antara **🏢 Mode Komersial (Default)** dan **🎓 Mode Studi Kampus** melalui:
1. Tombol badge **`🏢 Mode: Properti Komersial`** di Navbar atas.
2. Menu **Presentasi → Switch Mode**.
3. Menu **Control Center → ⚙️ Pengaturan & Brand**, yang juga menyediakan fitur **Live Custom Brand Name** (memungkinkan Anda mengetik nama gedung/apartemen klien saat *pitching*, dan seluruh antarmuka langsung menyesuaikan nama perusahaan tersebut secara *real-time*).

---

## 2. Alur Kerja Sistem (System Flow)

```mermaid
flowchart TD
    A["Pengemudi tiba di Smart Barrier Gate"] -->|Tap Access Pass / KTM / Scan QR| B{"Validasi Identitas & Plat"}
    B -->|Tidak Terdaftar| C["DITOLAK: Kartu / Plat tidak dikenal"]
    B -->|Terdaftar| D{"Cek Anti-Passback"}
    D -->|Status masih INSIDE| E["DITOLAK: Kendaraan masih di dalam\n(Mencegah peminjaman kartu ganda)"]
    D -->|Status OUTSIDE| F{"Cek Kapasitas & Maintenance"}
    F -->|Penuh / Gate Maintenance| G["DITOLAK: Arahkan ke Zona Cadangan"]
    F -->|Slot Tersedia| H["DITERIMA: Barrier Gate Terbuka"]
    H --> I["Update Real-Time:\nStatus → INSIDE & Cek Member/Booking"]
    I --> J["Saat Keluar (TAP OUT):\nKalkulasi Tarif / Free Member & Struk QRIS"]
```

---

## 3. Daftar Fitur Utama (21 Fitur Aktif & Terverifikasi)

| # | Fitur | Lokasi Komponen | Penjelasan |
| --- | --- | --- | --- |
| 1 | **Multi-Preset White-Label Engine** | `config/brandConfig.js` | Switch instan antara mode **NexPark Enterprise** (Apartemen/Gedung) dan **Mode Kampus** (FEB/FKS), lengkap dengan kustomisasi nama perusahaan klien. |
| 2 | **Smart Search Tap In / Tap Out** | `ParkingContext.jsx` | Mendukung input fleksibel: ID pendek (`ICT01`), ID penuh (`ICT001`), maupun **Plat Nomor** (`D 7540 RPX`). |
| 3 | **Anti-Passback Protection** | `AdminDashboard.jsx` | Jika kendaraan sudah berstatus `INSIDE`, percobaan Tap In kedua otomatis ditolak dan dicatat di log audit. |
| 4 | **POS Kasir Keluar & Struk QRIS** | `BillingModal.jsx` | Kalkulasi tarif otomatis berdasarkan jenis kendaraan (Mobil/Motor), durasi parkir, diskon 100% untuk *Subscriber*, serta cetak struk. |
| 5 | **Manajemen Paket Langganan** | `TabSubscription.jsx` | Pengelolaan paket Harian, Mingguan, Bulanan, dan Tahunan beserta status *Auto-Renew* dan *Revenue* aktif. |
| 6 | **Reservasi / Booking Slot** | `TabBooking.jsx` | Pemesanan slot parkir spesifik (`A-01`, `B-05`, dll.) lengkap dengan kalkulasi biaya dan aksi *Check-In*. |
| 7 | **Optical QR Scanner & Visitor Pass** | `TabQrScanner.jsx` | Simulasi pemindaian QR gerbang serta generator tiket QR khusus Tamu (*Guest Pass* 24 jam). |
| 8 | **Global Slot Heat Map (32-Slot IoT)** | `Modals.jsx` | Visualisasi denah 32 sensor slot per zona (Tower A & B / FEB & FKS). Klik slot untuk melihat detail kendaraan yang sedang parkir. |
| 9 | **Interactive 2D GIS Map (Leaflet)** | `ParkingMap.jsx` | Peta interaktif dengan *Leaflet-Geoman Drawing Tools* untuk menggambar poligon zona parkir dan jalur sirkulasi. |
| 10 | **Resident / Student Mobile App** | `Modals.jsx` | Simulasi aplikasi HP dengan *Bottom Navigation Bar* (Tab Status, QR Pass Dinamis, & Riwayat) yang terhubung *real-time*. |
| 11 | **Resident / Student Portal & 16-Grid** | `AdminDashboard.jsx` | Profil penghuni/mahasiswa di dashboard lengkap dengan *16-Grid Slot Locator* yang menandai posisi parkir kendaraan. |
| 12 | **Tur Produk Interaktif 5 Langkah** | `Modals.jsx` | Panduan *onboarding* bertahap dengan *auto-scroll* ke setiap bagian halaman untuk memudahkan presentasi. |
| 13 | **Export Laporan CSV / Excel** | `ParkingContext.jsx` | Unduh log aktivitas gerbang dan master data kendaraan ke file `.csv` dengan nama kolom yang menyesuaikan mode brand. |
| 14 | **Facility Maintenance Mode** | `AdminDashboard.jsx` | Menonaktifkan sementara Gate A/B atau Zona Parkir saat perbaikan perangkat keras. |
| 15 | **Smart Automated Alerts** | `AdminDashboard.jsx` | Peringatan otomatis saat kapasitas normal, padat (>80%), kritis (>95%), atau ada gerbang yang sedang *maintenance*. |

---

## 4. Panduan Presentasi & Pitching (Klien Swasta vs Kampus)

### A. Kredensial Login Control Center
- **Mode Komersial (Apartemen / Gedung):** Username `ADMIN` / Password `ADMIN` (tersedia tombol **⚡ Auto-Fill Komersial** di popup login).
- **Mode Akademik (Kampus):** Username `KORLAP` / Password `ICT` (tersedia tombol **🎓 Auto-Fill Kampus** di popup login).

### B. Skenario Demo Terbaik (5 Menit)
1. **Tunjukkan Fleksibilitas Brand (White-Label):**
   - Tunjukkan tampilan utama **NexPark Enterprise** yang elegan dengan logo dan ilustrasi arsitektur gedung modern.
   - Klik tombol **`🏢 Mode: Properti Komersial`** di kanan atas untuk memperlihatkan betapa mudahnya sistem beradaptasi antara ekosistem Gedung/Apartemen dan Kampus.
2. **Pamerkan Global Slot Heat Map & Peta GIS 2D:**
   - Klik tombol **🔥 Live Slot Heat Map** di bagian Navigasi Kawasan.
   - Klik salah satu slot merah (misal `A-01`) untuk menampilkan detail pemilik kendaraan, jenis mobil/motor, dan unit apartemen/perusahaannya.
   - Beralih ke tab **🗺️ Peta GIS 2D** untuk mendemonstrasikan fitur penggambaran jalur sirkulasi dan zona parkir.
3. **Demo Aplikasi Mobile Penghuni / Member:**
   - Buka menu **Presentasi → App Penghuni (Mobile)**.
   - Pindah ke tab **📱 QR Pass** di bagian bawah layar HP, lalu klik **▶ Simulasi Tap In dari HP** — status kendaraan dan kapasitas gedung langsung terupdate detik itu juga!
4. **Demo Anti-Passback & Kasir Keluar (Control Center):**
   - Klik **Control Center** → Klik **⚡ Auto-Fill Komersial (ADMIN)** → **Authenticate**.
   - Klik chip uji cepat **`ICT01`** (atau ketik plat **`D 7540 RPX`**), lalu klik **▶ TAP IN** → Gerbang terbuka!
   - Klik **`ICT01`** lagi dan tekan **▶ TAP IN** → Sistem langsung menolak dengan peringatan **Anti-Passback**!
   - Klik **`ICT02`** (Mobil Honda HR-V) lalu tekan **◀ TAP OUT (Keluar & Kasir)** → Muncul struk pembayaran lengkap dengan QRIS dan verifikasi diskon Member!
