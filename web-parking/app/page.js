/**
 * app/page.js — Halaman Utama Smart Parking Telkom University (Next.js App Router)
 * 
 * PENTING: Komponen ParkingMap di-load menggunakan `next/dynamic` dengan `{ ssr: false }`
 * karena Leaflet menggunakan objek `window` yang hanya tersedia di browser (bukan di server).
 * Tanpa ini, Next.js akan throw error "window is not defined" saat Server-Side Rendering.
 */

import dynamic from 'next/dynamic';

// ─── Dynamic Import (SSR disabled) — wajib untuk Leaflet ───────────────────
const ParkingMap = dynamic(
  () => import('../components/ParkingMap'),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center h-full bg-slate-900 text-slate-400">
        <div className="text-center">
          <div className="animate-spin w-10 h-10 border-4 border-red-600 border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-sm">Memuat Peta Parkir FEB...</p>
        </div>
      </div>
    ),
  }
);

// ─── Halaman Utama ─────────────────────────────────────────────────────────
export default function Home() {
  return (
    <main className="min-h-screen bg-slate-950 text-white flex flex-col">

      {/* ── HEADER ─────────────────────────────────────────────── */}
      <header className="bg-slate-900 border-b border-slate-800 px-6 py-4 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-red-700 rounded-lg flex items-center justify-center font-bold text-lg">
            T
          </div>
          <div>
            <h1 className="text-lg font-bold text-white leading-tight">
              Smart Parking Tel-U
            </h1>
            <p className="text-xs text-slate-400">
              Interactive Parking Map — Fakultas Ekonomi &amp; Bisnis (FEB)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-green-400 animate-pulse inline-block"></span>
            <span className="text-slate-400">Sistem Online</span>
          </span>
        </div>
      </header>

      {/* ── STATS BAR ──────────────────────────────────────────── */}
      <div className="bg-slate-900 border-b border-slate-800 px-6 py-3 flex gap-6 text-sm flex-shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-slate-400">Kapasitas FEB:</span>
          <span className="font-bold text-white">300 slot</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-400">Status Gate 1:</span>
          <span className="font-bold text-green-400">BUKA</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-400">Status Gate 2:</span>
          <span className="font-bold text-red-400">TUTUP</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-400">Aturan:</span>
          <span className="font-bold text-yellow-400">1 KTM = 1 Motor</span>
        </div>
      </div>

      {/* ── PETA + INSTRUKSI ────────────────────────────────────── */}
      <div className="flex flex-1 min-h-0">

        {/* Peta — mengisi sisa ruang */}
        <div className="flex-1 relative min-h-[500px]">
          <ParkingMap />
        </div>

        {/* Side Panel Instruksi */}
        <aside className="w-72 bg-slate-900 border-l border-slate-800 p-5 flex flex-col gap-5 overflow-y-auto flex-shrink-0">
          <div>
            <h2 className="text-sm font-bold text-white mb-3 uppercase tracking-wider">
              Cara Menggunakan
            </h2>
            <ul className="space-y-2 text-sm text-slate-400">
              <li className="flex gap-2">
                <span>🟩</span>
                <span><strong className="text-white">Polyline</strong> — Gambar jalur sirkulasi kendaraan</span>
              </li>
              <li className="flex gap-2">
                <span>🟥</span>
                <span><strong className="text-white">Polygon/Rect</strong> — Tandai zona blok parkir</span>
              </li>
              <li className="flex gap-2">
                <span>📍</span>
                <span><strong className="text-white">Marker</strong> — Tandai posisi gate/pos tiket</span>
              </li>
              <li className="flex gap-2">
                <span>✏️</span>
                <span><strong className="text-white">Edit</strong> — Geser & ubah vertex</span>
              </li>
              <li className="flex gap-2">
                <span>🗑️</span>
                <span><strong className="text-white">Hapus</strong> — Klik objek lalu konfirmasi</span>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-bold text-white mb-3 uppercase tracking-wider">
              Legenda
            </h2>
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-3">
                <div className="w-4 h-4 rounded bg-red-500 opacity-70 flex-shrink-0"></div>
                <span className="text-slate-400">Zona Parkir (Polygon)</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-4 h-1 bg-green-500 flex-shrink-0"></div>
                <span className="text-slate-400">Rute Sirkulasi (Polyline)</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-green-500 text-base">▶</span>
                <span className="text-slate-400">Gate In (Masuk)</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-red-500 text-base">✖</span>
                <span className="text-slate-400">Gate Close (Keluar/Tutup)</span>
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-sm font-bold text-white mb-3 uppercase tracking-wider">
              Info Teknis
            </h2>
            <div className="space-y-1.5 text-xs text-slate-500">
              <p>📦 Leaflet + React-Leaflet + Geoman</p>
              <p>🗺️ Tile: OpenStreetMap (Free)</p>
              <p>📍 Center: FEB Telkom University</p>
              <p>🔐 Tanpa API Key</p>
            </div>
          </div>

          <a
            href="/"
            className="mt-auto text-center text-xs text-slate-500 hover:text-white transition-colors py-2 border border-slate-700 rounded-lg"
          >
            ← Kembali ke Dashboard Lama
          </a>
        </aside>
      </div>
    </main>
  );
}
