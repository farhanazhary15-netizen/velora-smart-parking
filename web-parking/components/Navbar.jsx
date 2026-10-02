'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';

export default function Navbar({ openAdminLogin, openModal, toggleLightMode }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 40);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    // Vanilla JS i18n Logic injected modularly
    if (typeof window === 'undefined' || window.__i18n_initialized) return;
    window.__i18n_initialized = true;

    const dict = {
      ID: {
        nav_home: "Beranda",
        nav_feature: "Fitur",
        nav_how: "Cara Kerja",
        nav_login: "Masuk Sistem &rarr;",
        hero_desc: "Sistem parkir digital Telkom University yang menghubungkan KTM, validasi kendaraan, kapasitas parkir, dan gate dalam satu pengalaman yang modern."
      },
      EN: {
        nav_home: "Home",
        nav_feature: "Features",
        nav_how: "How it Works",
        nav_login: "Login System &rarr;",
        hero_desc: "Telkom University's digital parking system connecting student IDs, vehicle validation, parking capacity, and gates in one modern experience."
      }
    };

    let currentLang = localStorage.getItem('sp_lang') || 'ID';
    
    function updateDOM() {
      document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (dict[currentLang] && dict[currentLang][key]) {
          el.innerHTML = dict[currentLang][key];
        }
      });
      const btn = document.getElementById('lang-toggle');
      if (btn) btn.innerHTML = currentLang === 'ID' ? 'ID | <span style="opacity:0.5">EN</span>' : '<span style="opacity:0.5">ID</span> | EN';
    }

    window.__toggleLanguage = () => {
      currentLang = currentLang === 'ID' ? 'EN' : 'ID';
      localStorage.setItem('sp_lang', currentLang);
      updateDOM();
    };

    // Run once on load to apply initial state
    setTimeout(updateDOM, 50);
  }, []);

  return (
    <nav className={`nav ${scrolled ? 'scrolled' : ''}`} id="nav">
      <Link href="#home" className="brand">
        <img src="/assets/logo-telu.png" alt="Telkom University" />
      </Link>
      
      <div className="navlinks">
        <Link href="#home" className="active" data-i18n="nav_home">Beranda</Link>
        <Link href="#parking" data-i18n="nav_feature">Fitur</Link>
        <Link href="#how" data-i18n="nav_how">Cara Kerja</Link>

        <div className="dropdown">
          <button className="dropbtn">Presentasi</button>
          <div className="dropdown-content">
            <a href="#" onClick={(e) => { e.preventDefault(); toggleLightMode(); }}>Tema Terang/Gelap</a>
            <a href="#" onClick={(e) => { e.preventDefault(); openModal('zoneMap'); }}>Peta Zonasi</a>
            <a href="#" onClick={(e) => { e.preventDefault(); openModal('studentApp'); }}>App Mahasiswa</a>
            <a href="#" onClick={(e) => { e.preventDefault(); openModal('tour'); }}>Mulai Tur Interaktif</a>
            <a href="#" onClick={(e) => { e.preventDefault(); openModal('heatMap'); }}>Global Heat Map</a>
            <a href="/test-parking.html" target="_blank">Map Editor 2D</a>
          </div>
        </div>

        <button className="nav-admin" onClick={openAdminLogin}>
          Control Center
        </button>
      </div>
      
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <button id="lang-toggle" className="lang-switch" onClick={() => window.__toggleLanguage && window.__toggleLanguage()}>ID | EN</button>
        <button className="navbtn" onClick={openAdminLogin} data-i18n="nav_login">Masuk Sistem &rarr;</button>
      </div>
    </nav>
  );
}
