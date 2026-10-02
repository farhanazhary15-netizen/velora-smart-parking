'use client';
import React, { useState } from 'react';

export default function CampusNavigation() {
  const [dropdownOpen, setDropdownOpen] = useState(false);

  return (
    <div className="w-full flex flex-col bg-[#0a0f1a]">
      
      {/* SECTION 1: Navigasi Kampus (Hero/Feature Section) */}
      <section className="section" style={{ background: '#0D1117' }}>
        <div className="parking-grid">
          
          {/* Kolom Kiri: Peta 3D (Class parking-photo dari Rektorat) */}
          <div className="parking-photo" style={{ padding: 0 }}>
            <img 
              src="/assets/map-3d.jpg" 
              alt="Peta Kampus 3D" 
              style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }}
            />
          </div>

          {/* Kolom Kanan: Konten Card (Class stat-card dari metrik) */}
          <div className="stat-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '100%' }}>
              <span className="inline-block px-4 py-1.5 bg-red-500/10 text-red-500 font-bold text-xs rounded-full mb-6 uppercase tracking-wider w-max border border-red-500/20">
                VISUALISASI PINTAR
              </span>
              
              <h2 className="text-4xl font-extrabold text-white mb-6 tracking-tight leading-tight">
                Navigasi Kampus
              </h2>
              
              <p className="text-slate-300 mb-10 leading-relaxed text-base">
                Peta navigasi 3D Isometrik yang menampilkan detail tata letak Gedung Fakultas Ekonomi dan Bisnis (FEB), 
                Fakultas Komunikasi dan Ilmu Sosial (FKS), serta area di sekitar Telkom University.
              </p>
              
              <button 
                onClick={() => {
                  const el = document.getElementById('heatmapOverlay');
                  if(el) { el.classList.add('show'); el.setAttribute('aria-hidden', 'false'); }
                }}
                className="flex items-center gap-2 text-red-500 font-bold text-lg hover:text-red-400 transition w-max group"
              >
                Buka Global Heat Map 
                <span className="group-hover:translate-x-1 transition-transform">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
                </span>
              </button>
          </div>

        </div>
      </section>

      {/* SECTION 2: Dasbor 'Map Editor 2D' (Contained Interface) */}
      <section className="section" style={{ paddingTop: '0', paddingBottom: '110px', background: '#0a0f1a' }}>
        <div 
          className="relative w-full rounded-[24px] overflow-hidden shadow-[0_35px_100px_rgba(0,0,0,0.35)]"
          style={{ 
            height: '60vh',
            minHeight: '500px',
            backgroundImage: "url('/assets/map-satellite.jpg')", 
            backgroundSize: 'cover', 
            backgroundPosition: 'center',
            border: '1px solid rgba(255, 255, 255, 0.08)'
          }}
        >
          {/* Navigasi (Top Bar) */}
          <nav className="absolute top-0 left-0 right-0 w-full bg-black/70 backdrop-blur-md border-b border-white/10 z-20">
            <div className="max-w-screen-2xl mx-auto px-6 py-4 flex items-center justify-between">
              <div className="text-white font-bold tracking-widest text-sm flex items-center gap-2">
                 <span className="text-red-500 text-xl">📍</span> SMART PARKING
              </div>
              
              <div className="flex items-center gap-8 text-sm font-medium text-gray-300">
                 <a href="#" className="hover:text-white transition">Fitur</a>
                 <a href="#" className="hover:text-white transition">Cara Kerja</a>
                 
                 {/* Dropdown Presentasi */}
                 <div className="relative">
                   <button 
                     onClick={() => setDropdownOpen(!dropdownOpen)}
                     className="flex items-center gap-2 text-white font-bold hover:text-gray-200 transition"
                   >
                     Presentasi 
                     <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`}><path d="m6 9 6 6 6-6"/></svg>
                   </button>
                   
                   {/* Dropdown Menu */}
                   {dropdownOpen && (
                     <div className="absolute top-full left-0 mt-4 w-56 bg-[#161b22] border border-white/10 rounded-xl shadow-2xl overflow-hidden py-2 animate-in fade-in slide-in-from-top-2 duration-200">
                       <a href="#" className="block px-6 py-2.5 hover:bg-slate-700/50 text-gray-300 hover:text-white transition text-sm">Tema Terang/Gelap</a>
                       <a href="#" className="block px-6 py-2.5 hover:bg-slate-700/50 text-gray-300 hover:text-white transition text-sm">Peta Zonasi</a>
                       <a href="#" className="block px-6 py-2.5 hover:bg-slate-700/50 text-gray-300 hover:text-white transition text-sm">App Mahasiswa</a>
                       <a href="#" className="block px-6 py-2.5 hover:bg-slate-700/50 text-gray-300 hover:text-white transition text-sm">Mulai Tur Interaktif</a>
                       <a href="#" className="block px-6 py-2.5 hover:bg-slate-700/50 text-gray-300 hover:text-white transition text-sm">Global Heat Map</a>
                       <a href="/test-parking.html" target="_blank" className="block px-6 py-2.5 hover:bg-slate-700/50 text-gray-300 hover:text-white transition text-sm">Map Editor 2D</a>
                     </div>
                   )}
                 </div>
              </div>

              <button className="flex items-center gap-2.5 px-6 py-2 bg-slate-800/80 hover:bg-slate-700 border border-slate-600 rounded-full text-white text-sm font-semibold transition">
                 <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]"></span> Control Center
              </button>
            </div>
          </nav>

          {/* Status Bar (Bottom) */}
          <div className="absolute bottom-0 left-0 right-0 w-full bg-red-600 text-white text-xs font-semibold py-2 px-6 flex justify-between items-center z-20 shadow-[0_-4px_15px_rgba(220,38,38,0.3)]">
            <div className="flex gap-6">
              <span>🔴 LIVE STATUS: OPERASIONAL</span>
              <span>📍 ZONA FEB & FKS: TERHUBUNG</span>
            </div>
            <div>Smart Parking System v2.0 - Map Editor Mode</div>
          </div>
        </div>
      </section>

    </div>
  );
}
