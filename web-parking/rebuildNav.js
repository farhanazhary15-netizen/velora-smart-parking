const fs = require('fs');

const content = 'use client';
import React, { useState } from 'react';

export default function CampusNavigation() {
  const [dropdownOpen, setDropdownOpen] = useState(false);

  return (
    <div className="w-full flex flex-col">
      
      {/* SECTION 1: Navigasi Kampus (Hero/Feature Section) */}
      <section className="w-full bg-[#0D1117] py-24">
        <div className="max-w-7xl mx-auto px-6 flex flex-col lg:flex-row gap-12 items-center">
          
          {/* Kolom Kiri: 60% - Peta 3D */}
          <div 
            className="w-full lg:w-[60%] rounded-2xl relative overflow-hidden min-h-[500px]"
            style={{ 
              backgroundImage: "url('/assets/map-3d.jpg')", 
              backgroundSize: 'cover', 
              backgroundPosition: 'center',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
            }}
          >
          </div>

          {/* Kolom Kanan: 40% - Konten Card */}
          <div className="w-full lg:w-[40%]">
            <div className="bg-white rounded-2xl p-8 lg:p-10 shadow-2xl w-full flex flex-col justify-center min-h-[400px]">
              
              <span className="inline-block px-4 py-1.5 bg-pink-100 text-pink-600 font-bold text-xs rounded-full mb-6 uppercase tracking-wider w-max">
                VISUALISASI PINTAR
              </span>
              
              <h2 className="text-4xl font-extrabold text-black mb-6 tracking-tight leading-tight">
                Navigasi Kampus
              </h2>
              
              <p className="text-gray-600 mb-10 leading-relaxed text-base">
                Peta navigasi 3D Isometrik yang menampilkan detail tata letak Gedung Fakultas Ekonomi dan Bisnis (FEB), 
                Fakultas Komunikasi dan Ilmu Sosial (FKS), serta area di sekitar Telkom University.
              </p>
              
              <button 
                onClick={() => {
                  const el = document.getElementById('heatmapOverlay');
                  if(el) { el.classList.add('show'); el.setAttribute('aria-hidden', 'false'); }
                }}
                className="flex items-center gap-2 text-red-600 font-bold text-lg hover:text-red-700 transition w-max group"
              >
                Buka Global Heat Map 
                <span className="group-hover:translate-x-1 transition-transform">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
                </span>
              </button>
            </div>
          </div>

        </div>
      </section>

      {/* SECTION 2: Dasbor 'Map Editor 2D' (Full Screen Interface) */}
      <section 
        className="w-full h-screen min-h-[800px] relative bg-[#0D1117]"
        style={{ 
          backgroundImage: "url('/assets/map-satellite.jpg')", 
          backgroundSize: 'cover', 
          backgroundPosition: 'center' 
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
                   <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={\	ransition-transform duration-200 \\}><path d="m6 9 6 6 6-6"/></svg>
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

      </section>
    </div>
  );
}
;

fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/CampusNavigation.jsx', content, 'utf8');
