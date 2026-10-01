/**
 * app/page.jsx — Halaman Utama Smart Parking Tel-U (Server Component)
 * ParkingMap diimpor melalui ParkingMapWrapper (Client Component)
 * agar aturan Next.js 15+ tentang ssr:false terpenuhi.
 */
import ParkingMapWrapper from '../components/ParkingMapWrapper';

export const metadata = {
  title: 'Smart Parking Tel-U — Peta Parkir FEB',
  description: 'Interactive parking map for Telkom University FEB area',
};

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-950 text-white flex flex-col">

      {/* ── HEADER ── */}
      <header className="bg-slate-900 border-b border-slate-800 px-6 py-4 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-red-700 rounded-lg flex items-center justify-center font-bold text-lg">T</div>
          <div>
            <h1 className="text-lg font-bold text-white leading-tight">Smart Parking Tel-U</h1>
            <p className="text-xs text-slate-400">
              Interactive Parking Map — Fakultas Ekonomi &amp; Bisnis (FEB)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="w-2.5 h-2.5 rounded-full bg-green-400 inline-block"></span>
          <span className="text-slate-400">Sistem Online</span>
        </div>
      </header>

      {/* ── STATS BAR ── */}
      <div className="bg-slate-900 border-b border-slate-800 px-6 py-3 flex flex-wrap gap-6 text-sm flex-shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-slate-400">Kapasitas FEB:</span>
          <span className="font-bold text-white">300 slot</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-400">Status Gate In:</span>
          <span className="font-bold text-green-400">BUKA</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-400">Status Gate Close:</span>
          <span className="font-bold text-red-400">TUTUP</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-400">Aturan:</span>
          <span className="font-bold text-yellow-400">1 KTM = 1 Motor</span>
        </div>
      </div>

      {/* ── PETA + SIDE PANEL ── */}
      <div className="flex flex-1 min-h-0">

        {/* Peta mengisi sisa ruang */}
        <div className="flex-1 relative min-h-[500px]">
          <ParkingMapWrapper />
        </div>

        {/* Side Panel Instruksi */}
        <aside className="w-72 bg-slate-900 border-l border-slate-800 p-5 flex flex-col gap-5 overflow-y-auto flex-shrink-0">
          <div>
            <h2 className="text-sm font-bold text-white mb-3 uppercase tracking-wider">Cara Menggunakan</h2>
            <ul className="space-y-2 text-sm text-slate-400">
              <li className="flex gap-2"><span>🟩</span><span><strong className="text-white">Polyline</strong> — Gambar jalur sirkulasi kendaraan</span></li>
              <li className="flex gap-2"><span>🟥</span><span><strong className="text-white">Polygon/Rect</strong> — Tandai zona blok parkir</span></li>
              <li className="flex gap-2"><span>📍</span><span><strong className="text-white">Marker</strong> — Tandai posisi gate/pos tiket</span></li>
              <li className="flex gap-2"><span>✏️</span><span><strong className="text-white">Edit</strong> — Geser &amp; ubah vertex</span></li>
              <li className="flex gap-2"><span>🗑️</span><span><strong className="text-white">Hapus</strong> — Klik objek lalu konfirmasi</span></li>
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-bold text-white mb-3 uppercase tracking-wider">Legenda</h2>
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
            <h2 className="text-sm font-bold text-white mb-3 uppercase tracking-wider">Info Teknis</h2>
            <div className="space-y-1.5 text-xs text-slate-500">
              <p>📦 Next.js 16 + Leaflet + Geoman</p>
              <p>🗺️ Tile: OpenStreetMap (Free, no API Key)</p>
              <p>📍 Center: FEB Telkom University</p>
              <p>⚛️ App Router + Tailwind CSS</p>
              <p>🔒 Tanpa Backend — Prototype</p>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
