'use client';
import React, { useEffect, useState, useContext } from 'react';
import { ParkingContext } from '../context/ParkingContext';

export default function HeroSection({ openAdminLogin }) {
  const [scrollY, setScrollY] = useState(0);
  const { brand, data, occ } = useContext(ParkingContext);

  useEffect(() => {
    const handleScroll = () => {
      setScrollY(window.scrollY);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scale = 1.08;
  const translateY = Math.min(55, scrollY * 0.1);
  const occupied = occ();
  const capacity = data.capacity || 500;
  const available = Math.max(0, capacity - occupied);
  const pct = capacity ? Math.min(100, Math.round((occupied / capacity) * 100)) : 0;

  return (
    <section className="hero" id="home">
      {brand.useCampusVideo ? (
        <video
          className="hero-video-bg"
          id="heroImg"
          autoPlay
          loop
          muted
          playsInline
          poster={brand.heroPoster}
          src="/assets/bg-parkir.mp4"
          style={{ transform: `scale(${scale}) translateY(${translateY}px)` }}
        ></video>
      ) : (
        <div
          className="hero-video-bg"
          id="heroImg"
          style={{
            backgroundImage: `url('${brand.heroPoster}')`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            transform: `scale(${scale}) translateY(${translateY}px)`,
          }}
        />
      )}

      <div className="hero-content">
        <span className="eyebrow text-slate-300">
          <i className="live-dot"></i> {brand.eyebrow}
        </span>
        <h1 className="reveal show text-white">
          Parkir Lebih <span>Cerdas.</span><br />Lebih Cepat.<br />Lebih Teratur.
        </h1>
        <p className="text-gray-300" data-i18n="hero_desc">
          {brand.heroDescID}
        </p>
        <div className="actions">
          <button className="btn primary" onClick={openAdminLogin}>
            Masuk Sistem Parkir →
          </button>
          <button
            className="btn text-white"
            onClick={() => document.querySelector('#how')?.scrollIntoView({ behavior: 'smooth' })}
          >
            Lihat Cara Kerja
          </button>
        </div>
      </div>

      {/* Live Capacity Floating Widget */}
      <div className="hero-stat">
        <span className="small">LIVE PARKING CAPACITY</span>
        <strong id="heroAvailable">{available}</strong>
        <span className="small">slot tersedia dari {capacity}</span>
        <div className="mini-bar">
          <i id="heroBar" style={{ width: `${pct}%` }}></i>
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '7px',
            marginTop: '12px',
            fontSize: '10px',
            color: '#8f9aaa',
          }}
        >
          <i className="live-dot"></i> {brand.shortBrand} · Online Real-Time
        </div>
      </div>

      <div className="scrollhint text-gray-300">
        <span className="scrollline"></span> Scroll untuk menjelajahi
      </div>
    </section>
  );
}
