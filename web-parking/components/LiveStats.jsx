'use client';
import React, { useContext } from 'react';
import { ParkingContext } from '../context/ParkingContext';

export default function LiveStats() {
  const { data, occ, brand, brandMode } = useContext(ParkingContext);
  const occupied = occ();
  const capacity = data.capacity || 500;
  const available = Math.max(0, capacity - occupied);
  const percent = capacity ? Math.round((occupied / capacity) * 100) : 0;

  return (
    <>
      {/* STRIP KEUNGGULAN */}
      <section className="strip">
        <div className="feature">
          <div className="feature-icon">P</div>
          <div>
            <b>Sistem Modern</b>
            <span>Teknologi terkini untuk pengelolaan parkir.</span>
          </div>
        </div>
        <div className="feature">
          <div className="feature-icon">🔒</div>
          <div>
            <b>Aman &amp; Terpercaya</b>
            <span>{brand.featureSecurityDesc}</span>
          </div>
        </div>
        <div className="feature">
          <div className="feature-icon">⚡</div>
          <div>
            <b>Terintegrasi</b>
            <span>Dapat diakses &amp; dipantau dari mana saja.</span>
          </div>
        </div>
      </section>

      {/* REAL-TIME PARKING */}
      <section className="section parking reveal show" id="parking">
        <div className="section-head reveal show">
          <div className="kicker">01 / Real-Time Parking</div>
          <h2 className="reveal show">Kondisi parkir saat ini.</h2>
          <p>{brand.realtimeDesc}</p>
        </div>
        <div className="parking-grid reveal show">
          <div
            className="parking-photo"
            style={
              brandMode === 'commercial'
                ? {
                    backgroundImage:
                      "linear-gradient(180deg, rgba(6,10,18,0.2), rgba(6,10,18,0.88)), url('/assets/hero-commercial.svg')",
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }
                : undefined
            }
          >
            <div className="photo-caption">
              <b>{brand.photoCaptionTitle}</b>
              <p>{brand.photoCaptionSub}</p>
            </div>
          </div>
          <div className="stats">
            <div className="stat-card">
              <div className="label text-slate-400">Total Kapasitas</div>
              <div className="num count-pop text-white" id="capacity">{capacity}</div>
              <small className="text-slate-400">slot kendaraan</small>
            </div>
            <div className="stat-card">
              <div className="label text-slate-400">Sedang Parkir</div>
              <div className="num count-pop text-white" id="occupied">{occupied}</div>
              <small className="text-slate-400">kendaraan</small>
            </div>
            <div className="stat-card">
              <div className="label text-slate-400">Slot Tersedia</div>
              <div className="num count-pop text-white" id="available">{available}</div>
              <small className="text-slate-400">slot kosong</small>
            </div>
            <div className="stat-card" style={{ display: 'grid', placeItems: 'center' }}>
              <div className="ring"><span id="percent" className="text-white">{percent}%</span></div>
              <small className="text-slate-400">Kapasitas terisi</small>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
