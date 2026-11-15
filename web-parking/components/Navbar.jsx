'use client';
import React, { useEffect, useState, useContext } from 'react';
import Link from 'next/link';
import { ParkingContext } from '../context/ParkingContext';

export default function Navbar({ openAdminLogin, openModal, toggleLightMode }) {
  const [scrolled, setScrolled] = useState(false);
  const [lang, setLang] = useState('ID');
  const { brand, brandMode, toggleBrandMode } = useContext(ParkingContext);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 40);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem('sp_lang');
    if (saved === 'ID' || saved === 'EN') {
      setLang(saved);
    }
  }, []);

  useEffect(() => {
    const dict = {
      ID: {
        nav_home: "Beranda",
        nav_feature: "Fitur",
        nav_how: "Cara Kerja",
        nav_login: "Masuk Sistem &rarr;",
        hero_desc: brand.heroDescID,
      },
      EN: {
        nav_home: "Home",
        nav_feature: "Features",
        nav_how: "How it Works",
        nav_login: "Login System &rarr;",
        hero_desc: brand.heroDescEN,
      }
    };

    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (dict[lang] && dict[lang][key]) {
        el.innerHTML = dict[lang][key];
      }
    });
  }, [lang, brand]);

  const handleToggleLang = () => {
    const next = lang === 'ID' ? 'EN' : 'ID';
    setLang(next);
    localStorage.setItem('sp_lang', next);
  };

  return (
    <nav className={`nav ${scrolled ? 'scrolled' : ''}`} id="nav">
      <Link href="#home" className="brand">
        <img
          src={brand.logo}
          alt={brand.logoAlt}
          style={{ height: brandMode === 'commercial' ? '38px' : 'auto', width: brandMode === 'commercial' ? 'auto' : '132px' }}
        />
      </Link>
      
      <div className="navlinks">
        <Link href="#home" className="active" data-i18n="nav_home">Beranda</Link>
        <Link href="#parking" data-i18n="nav_feature">Fitur</Link>
        <Link href="#how" data-i18n="nav_how">Cara Kerja</Link>

        <div className="dropdown">
          <button className="dropbtn">Presentasi</button>
          <div className="dropdown-content">
            <a href="#" onClick={(e) => { e.preventDefault(); toggleBrandMode(); }}>
              {brandMode === 'commercial' ? '🎓 Switch ke Mode Kampus' : '🏢 Switch ke Mode Komersial'}
            </a>
            <a href="#" onClick={(e) => { e.preventDefault(); toggleLightMode(); }}>Tema Terang/Gelap</a>
            <a href="#" onClick={(e) => { e.preventDefault(); openModal('zoneMap'); }}>Peta Zonasi 2D</a>
            <a href="#" onClick={(e) => { e.preventDefault(); openModal('studentApp'); }}>{brand.appModalMenuLabel}</a>
            <a href="#" onClick={(e) => { e.preventDefault(); openModal('tour'); }}>Mulai Tur Interaktif</a>
            <a href="#" onClick={(e) => { e.preventDefault(); openModal('heatMap'); }}>Global Heat Map</a>
            <a href="/test-parking.html" target="_blank">Map Editor 2D</a>
          </div>
        </div>

        <button className="nav-admin" onClick={openAdminLogin}>
          Control Center
        </button>
      </div>
      
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <button
          type="button"
          onClick={toggleBrandMode}
          title="Klik untuk beralih antara Mode Komersial (Apartemen/Gedung) dan Mode Studi Kampus"
          style={{
            padding: '7px 12px',
            borderRadius: '999px',
            fontSize: '11px',
            fontWeight: 700,
            border: brandMode === 'commercial' ? '1px solid rgba(56, 189, 248, 0.35)' : '1px solid rgba(239, 68, 68, 0.35)',
            background: brandMode === 'commercial' ? 'rgba(14, 165, 233, 0.12)' : 'rgba(239, 68, 68, 0.12)',
            color: brandMode === 'commercial' ? '#38bdf8' : '#f87171',
            cursor: 'pointer',
            whiteSpace: 'nowrap'
          }}
        >
          {brand.modeBadge}
        </button>
        <button id="lang-toggle" className="lang-switch" onClick={handleToggleLang}>
          {lang === 'ID' ? (
            <>ID | <span style={{ opacity: 0.5 }}>EN</span></>
          ) : (
            <><span style={{ opacity: 0.5 }}>ID</span> | EN</>
          )}
        </button>
        <button className="navbtn" onClick={openAdminLogin} data-i18n="nav_login">Masuk Sistem &rarr;</button>
      </div>
    </nav>
  );
}
