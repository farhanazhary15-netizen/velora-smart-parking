# Dokumentasi Lengkap — Smart Parking Telkom University v2.0

> **Prototype Web-Based Smart Campus Parking System**  
> Telkom University · Bandung · 2026  
> Parkir GRATIS — Tidak ada pungutan biaya apapun (sesuai aturan kampus)

---

## 1. Gambaran Umum Proyek

Sistem ini adalah **prototipe antarmuka web** untuk mengelola parkir di kampus Telkom University secara digital. Website ini mensimulasikan bagaimana seorang mahasiswa melakukan Tap KTM di gerbang, bagaimana admin (KORLAP) memantau kapasitas, dan bagaimana sistem mencegah penyalahgunaan akses (Anti-Passback).

**Latar belakang video** di halaman utama (Hero Section) menampilkan video drone kampus Telkom University sebagai elemen estetik — bukan rekaman parkiran.

---

## 2. Alur Kerja Sistem (System Flow)

### A. Alur Umum — Mahasiswa Masuk Parkir

```mermaid
flowchart TD
    A["Mahasiswa tiba di Gerbang Kampus"] -->|Tap KTM ke Reader| B{"Validasi KTM"}
    B -->|KTM Tidak Terdaftar| C["DITOLAK: KTM tidak dikenal"]
    B -->|KTM Terdaftar| D{"Cek Anti-Passback"}
    D -->|Status masih INSIDE| E["DITOLAK: Kendaraan masih di dalam\n(Mencegah pinjam KTM)"]
    D -->|Status OUTSIDE| F{"Cek Kapasitas Area"}
    F -->|Area Penuh| G["DITOLAK: Slot habis\nArahkan ke area lain"]
    F -->|Slot Tersedia| H["DITERIMA: Gerbang Terbuka"]
    H --> I["Update Database:\nStatus → INSIDE\nSlot -1"]
    I --> J["Dashboard Admin terupdate otomatis"]
```

---

## 3. Audit Fitur: Status Pengerjaan (UPDATE TERBARU)

### ✅ SEMUA 19 FITUR UTAMA SUDAH SELESAI & BERFUNGSI SEMPURNA

| # | Fitur | Lokasi | Penjelasan |
|---|---|---|---|
| 1 | **Tap In / Tap Out** | `app.js` | Simulasi gerbang. Ketik ID KTM, tekan tombol, status berubah |
| 2 | **Anti-Passback (1 KTM = 1 Motor)** | `app.js` | Jika KTM sudah INSIDE, Tap In kedua DITOLAK otomatis |
| 3 | **Dashboard Admin (Control Center)** | `index.html` | 11 halaman menu: Dashboard, Vehicles, Student, Settings, Analytics, dll |
| 4 | **Login Admin** | `app.js` | Kredensial: `KORLAP` / `ICT`. Dilindungi sessionStorage |
| 5 | **Pencarian Mahasiswa** | `app.js` | Ketik KTM → tampil profil lengkap (NIM, Fakultas, Prodi, HP) |
| 6 | **Registrasi Kendaraan Baru** | `app.js` | Form tambah kendaraan, tersimpan di LocalStorage |
| 7 | **Analytics & Statistics** | `app.js` | Grafik bar chart, success rate, distribusi kendaraan |
| 8 | **Maintenance Mode** | `app.js` | Toggle Gate A/B dan Area A/B ke mode maintenance |
| 9 | **Notifikasi Otomatis** | `app.js` | Peringatan otomatis saat parkir >80% atau >95% |
| 10 | **QR Backup Access** | `app.js` | Simulasi alternatif masuk via QR jika RFID rusak |
| 11 | **Video Background** | `index.html` | Video drone kampus Tel-U di Hero Section dengan poster fallback |
| 12 | **Peta Zonasi Kampus (Interaktif)** | `app.js` | Klik pada Area FEB/FKS menampilkan detail kapasitas, gate aktif, dan simulasi **visual grid 32 slot parkir** |
| 13 | **App Mahasiswa Mobile (Dinamis)** | `app.js` | Simulasi antarmuka HP dengan *Bottom Navigation Bar* (Tab Status & QR). Mengambil data langsung secara *real-time* |
| 14 | **Student Mode di Dashboard** | `app.js` | Fitur refresh data *live* beserta *Visual 16 Grid Slot* yang menunjukkan titik parkir mahasiswa secara presisi (warna merah) |
| 15 | **Tur Interaktif (Onboarding v2)** | `app.js` | Tur 5 langkah dengan konten akurat dan panah penunjuk (arrow pointer) yang memandu audiens dengan mulus |
| 16 | **Dark/Light Mode (Polesan Total)** | `style.css` | Tampilan bisa di-switch ke mode putih cerah tanpa ada satupun teks yang tak terbaca |
| 17 | **Live Ticker IoT** | `app.js` | Simulasi data sensor masuk setiap 6 detik di bar merah bawah |
| 18 | **Parallax & Glassmorphism** | CSS/JS | Efek scroll, partikel, tilt card, blur navbar yang sangat mewah |
| 19 | **Komentar Dokumentasi Kode** | Semua file | Setiap blok kode sudah diberi penjelasan berbahasa Indonesia |


### ❌ BELUM DIKERJAKAN (Ide Ekspansi ke Depan)

| # | Fitur | Deskripsi | Tingkat Kesulitan |
|---|---|---|---|
| 1 | **Heat Map Visual Slot Parkir Global** | Grid interaktif besar di Dashboard Utama yang menunjukkan seluruh slot se-kampus | ⭐⭐⭐ Sedang |
| 2 | **Barcode/QR Scanner via Kamera HP** | Menggunakan library JS agar kamera HP admin bisa scan layar HP mahasiswa | ⭐⭐⭐⭐ Sulit |
| 3 | **Progressive Web App (PWA)** | Menambahkan `manifest.json` agar website bisa di-install langsung dari Chrome ke *Home Screen* Android/iOS | ⭐⭐⭐ Sedang |
| 4 | **Sistem Reservasi/Booking Slot** | Mahasiswa bisa memesan slot khusus dosen 1 jam sebelum datang | ⭐⭐⭐⭐ Sulit |
| 5 | **Export Laporan PDF** | Tombol di Control Center untuk mendownload log aktivitas parkir sebagai file PDF | ⭐⭐⭐ Sedang |
| 6 | **Integrasi Backend Nyata** | Mengganti LocalStorage dengan database awan (Firebase/Supabase) agar 2 HP yang berbeda saling tersinkronisasi | ⭐⭐⭐⭐⭐ Sangat Sulit |
| 7 | **Integrasi IoT Hardware** | Menyambungkan sistem website ke mikrokontroler (ESP32) dan palang pintu asli | ⭐⭐⭐⭐⭐ Sangat Sulit |

---

## 4. Panduan Presentasi (Step-by-Step Terbaik)

Gunakan urutan ini saat mendemonstrasikan di depan dosen agar 19 fitur tersebut terekspos sempurna:

### Langkah 1: Tur Interaktif
- Klik menu **Presentasi → Mulai Tur Interaktif**
- Biarkan sistem menjelaskan fitur satu per satu (panah penunjuk akan menuntun mata audiens ke Hero, Fitur Utama, dan Cara Kerja).

### Langkah 2: Pamerkan Peta Zonasi Baru
- Klik **Presentasi → Peta Zonasi**
- Klik salah satu kotak, misal **Parkir FEB** (yang berwarna merah).
- Tunjukkan ke dosen: *"Sistem mampu merinci ke level area. Di FEB, kapasitas 300 sudah penuh 100%. Bapak/Ibu bisa melihat simulasi denah visual slotnya yang merah semua di bawah."*

### Langkah 3: Tunjukkan App Mahasiswa Dinamis
- Klik **Presentasi → App Mahasiswa**
- Tunjukkan navigasi bar di bawah HP: *"Mahasiswa punya antarmuka sendiri. Mereka bisa melihat barcode akses dan sisa kuota parkiran mereka secara live dari HP."*

### Langkah 4: Demo Anti-Passback
- Buka **Control Center** → Login (KORLAP / ICT)
- Di kolom KTM (Menu Dasbor), ketik `ICT01`, klik **TAP IN** → Berhasil
- Ketik `ICT01` lagi, klik **TAP IN** → **DITOLAK!**
- Jelaskan: *"Fitur mutlak: Anti-Passback. Tidak ada lagi joki atau pinjam-meminjam KTM karena sistem tahu dia belum keluar."*

### Langkah 5: Penutup Estetik (Light Mode)
- Switch ke **Tema Terang/Gelap**
- Semua layout berubah instan menjadi putih bersih tanpa cacat desain, memberikan kesan profesional di akhir presentasi.

---

> [!NOTE]
> Seluruh perbaikan bug dan penyempurnaan fitur telah diimplementasikan dengan kode asli tanpa campur tangan framework (*Pure Vanilla JS & CSS*), menjadikan sistem ini sangat ringan, responsif, dan mudah dikembangkan lebih lanjut.
