'use client';
import React, { useState } from 'react';

export default function CampusNavigation() {
  const [dropdownOpen, setDropdownOpen] = useState(false);

  return (
    <div className="w-full flex flex-col bg-[#0a0f1a]">
      {/* SECTION 1: Fitur Utama (2 Kolom) */}
      <section className="w-full max-w-7xl mx-auto px-6 py-24 flex flex-col lg:flex-row gap-8 items-center lg:items-stretch">
        
        {/* Kolom Kiri: 60% - Image Placeholder */}
        <div className="w-full lg:w-[60%] bg-[#1a2332] rounded-3xl flex flex-col items-center justify-center border border-white/5 relative overflow-hidden min-h-[500px]">
           <div className="text-center z-10 px-6">
              <span className="text-6xl block mb-4">🏙️</span>
              <h3 className="text-2xl font-bold text-slate-200">Peta Kampus 3D Isometrik</h3>
              <p className="text-slate-400 mt-2 text-sm">Ganti placeholder ini dengan aset gambar 3D Anda</p>
           </div>
           {/* Decorative background grid */}
           <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'linear-gradient(#ffffff 1px, transparent 1px), linear-gradient(90deg, #ffffff 1px, transparent 1px)', backgroundSize: '40px 40px' }}></div>
        </div>

        {/* Kolom Kanan: 40% - White Card SaaS Style */}
        <div className="w-full lg:w-[40%] flex">
          <div className="bg-white rounded-3xl p-8 lg:p-10 shadow-2xl w-full flex flex-col justify-between transform transition hover:-translate-y-1 duration-300">
            
            <div>
              <span className="inline-block px-3 py-1 bg-red-100 text-red-600 font-bold text-[11px] rounded-full mb-5 uppercase tracking-wider">
                Web Membership
              </span>
              <h2 className="text-3xl lg:text-4xl font-extrabold text-slate-900 mb-4 tracking-tight">
                Navigasi Kampus
              </h2>
              <p className="text-slate-600 mb-8 leading-relaxed text-[15px]">
                Kelola dan perpanjang keanggotaan parkir dengan mudah. Melalui website atau aplikasi, 
                pengguna dapat menikmati kemudahan akses parkir digital tanpa perlu antre atau proses manual.
              </p>
              
              <button className="flex items-center gap-3 text-red-600 font-bold text-lg hover:text-red-700 transition mb-8 group">
                Pelajari 
                <span className="w-8 h-8 rounded-full bg-red-600 text-white flex items-center justify-center group-hover:bg-red-700 transition shadow-lg shadow-red-600/30">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
                </span>
              </button>

              <div className="flex gap-4 mb-8">
                 <div className="w-1/2 aspect-video bg-slate-100 rounded-xl overflow-hidden border border-slate-200 flex items-center justify-center text-slate-400 text-sm font-medium">
                   [Mockup App 1]
                 </div>
                 <div className="w-1/2 aspect-video bg-slate-100 rounded-xl overflow-hidden border border-slate-200 flex items-center justify-center text-slate-400 text-sm font-medium">
                   [Mockup App 2]
                 </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-6 border-t border-slate-100 mt-auto">
               <span className="text-[13px] font-semibold text-slate-500">Ingin mengetahui lebih lanjut?</span>
               <button className="px-5 py-2 border-2 border-red-100 text-red-600 hover:bg-red-50 text-[13px] font-bold rounded-full transition-colors flex items-center gap-2">
                 <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                 Tanya Kami!
               </button>
            </div>

          </div>
        </div>
      </section>

      {/* SECTION 2: Antarmuka Dasbor Map Editor 2D */}
      <section className="w-full h-[80vh] min-h-[700px] relative bg-slate-900 border-t border-white/5">
        
        {/* Background Image Placeholder */}
        <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
           <div className="text-center z-0 opacity-40">
              <span className="text-6xl mb-4 block">🛰️</span>
              <h3 className="text-2xl font-bold text-slate-300">Peta Satelit Top-Down</h3>
              <p className="text-slate-500 mt-2 text-sm">Upload gambar satelit Anda sebagai background section ini</p>
           </div>
           <div className="absolute inset-0" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)', backgroundSize: '50px 50px' }}></div>
        </div>

        {/* Floating Navigation Overlay */}
        <div className="absolute top-0 left-0 right-0 p-6 flex justify-center z-20">
          <nav className="bg-[#0f1522]/90 backdrop-blur-md border border-white/5 rounded-full px-8 py-3.5 flex items-center gap-10 shadow-2xl">
            <div className="text-white font-bold tracking-widest text-[13px] flex items-center gap-2">
               <span className="text-red-500 text-lg">📍</span> SMART PARKING
            </div>
            
            <div className="flex items-center gap-8 text-[14px] font-medium text-slate-400">
               <a href="#" className="hover:text-white transition">Fitur</a>
               <a href="#" className="hover:text-white transition">Cara Kerja</a>
               
               {/* Dropdown Presentasi */}
               <div className="relative">
                 <button 
                   onClick={() => setDropdownOpen(!dropdownOpen)}
                   className="flex items-center gap-2 text-white font-bold hover:text-slate-200 transition"
                 >
                   Presentasi 
                   <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`}><path d="m6 9 6 6 6-6"/></svg>
                 </button>
                 
                 {/* Dropdown Menu */}
                 {dropdownOpen && (
                   <div className="absolute top-full left-1/2 -translate-x-1/2 mt-6 w-56 bg-[#1a2332] border border-white/10 rounded-2xl shadow-[0_20px_40px_-15px_rgba(0,0,0,0.7)] overflow-hidden py-2 animate-in fade-in slide-in-from-top-2 duration-200">
                     <a href="#" className="block px-6 py-2.5 hover:bg-slate-700/50 text-slate-300 hover:text-white transition text-[14px]">Tema Terang/Gelap</a>
                     <a href="#" className="block px-6 py-2.5 hover:bg-slate-700/50 text-slate-300 hover:text-white transition text-[14px]">Peta Zonasi</a>
                     <a href="#" className="block px-6 py-2.5 hover:bg-slate-700/50 text-slate-300 hover:text-white transition text-[14px]">App Mahasiswa</a>
                     <a href="#" className="block px-6 py-2.5 hover:bg-slate-700/50 text-slate-300 hover:text-white transition text-[14px]">Mulai Tur Interaktif</a>
                     <a href="#" className="block px-6 py-2.5 hover:bg-slate-700/50 text-slate-300 hover:text-white transition text-[14px]">Global Heat Map</a>
                     <a href="#" className="block px-6 py-2.5 hover:bg-slate-700/50 text-slate-300 hover:text-white transition text-[14px]">Map Editor 2D</a>
                   </div>
                 )}
               </div>
            </div>

            <button className="flex items-center gap-2.5 px-5 py-2.5 bg-[#1a2332] hover:bg-slate-800 border border-slate-700 rounded-full text-slate-300 hover:text-white text-[13px] font-semibold transition ml-4">
               <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]"></span> Control Center
            </button>
          </nav>
        </div>
      </section>
    </div>
  );
}
