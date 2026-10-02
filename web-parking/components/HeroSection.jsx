'use client';
import React, { useEffect, useState, useContext } from 'react';
import { ParkingContext } from '../context/ParkingContext';

export default function HeroSection({ openAdminLogin }) {
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      setScrollY(window.scrollY);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scale = 1.08;
  const translateY = Math.min(55, scrollY * 0.1);

  return (
    <section className="hero" id="home">
      <video
        className="hero-video-bg"
        id="heroImg"
        autoPlay
        loop
        muted
        playsInline
        poster="/assets/telu-campus.jpeg"
        src="/assets/bg-parkir.mp4"
        style={{ transform: `scale(${scale}) translateY(${translateY}px)` }}
      ></video>
      <div className="hero-content">
        <span className="eyebrow text-slate-300">
          <i className="live-dot"></i> SMART PARKING TEL-U
        </span>
        <h1 className="reveal show text-white">
          Parkir Lebih <span>Cerdas.</span><br />Lebih Cepat.<br />Lebih Teratur.
        </h1>
        <p className="text-gray-300" data-i18n="hero_desc">
          Sistem parkir digital Telkom University yang menghubungkan KTM,
          validasi kendaraan, kapasitas parkir, dan gate dalam satu pengalaman
          yang modern.
        </p>
        <div className="actions">
          <button className="btn primary" onClick={openAdminLogin}>
            Masuk Sistem Parkir →
          </button>
          <button
            className="btn text-white"
            onClick={() => document.querySelector('#how').scrollIntoView({ behavior: 'smooth' })}
          >
            Lihat Cara Kerja
          </button>
        </div>
      </div>
      <div className="scrollhint text-gray-300">
        <span className="scrollline"></span> Scroll untuk menjelajahi
      </div>
    </section>
  );
}
