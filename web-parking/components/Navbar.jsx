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

  return (
    <nav className={`nav ${scrolled ? 'scrolled' : ''}`} id="nav">
      <Link href="#home" className="brand">
        <img src="/assets/logo-telu.png" alt="Telkom University" />
      </Link>
      
      <div className="navlinks">
        <Link href="#home" className="active">Beranda</Link>
        <Link href="#parking">Fitur</Link>
        <Link href="#how">Cara Kerja</Link>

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
      
      <button className="navbtn" onClick={openAdminLogin}>Masuk Sistem →</button>
    </nav>
  );
}
