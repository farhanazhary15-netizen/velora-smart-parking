'use client';
import React, { useContext } from 'react';
import { ParkingContext } from '../context/ParkingContext';

export default function LiveStats() {
  const { data, occ } = useContext(ParkingContext);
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
            <span>Validasi KTM dan kendaraan terintegrasi.</span>
          </div>
        </div>
        <div className="feature">
          <div className="feature-icon">⚡</div>
          <div>
            <b>Terintegrasi</b>
            <span>Dapat diakses dari mana saja.</span>
          </div>
        </div>
      </section>

      {/* REAL-TIME PARKING */}
      <section className="section parking reveal show" id="parking">
        <div className="section-head reveal show">
          <div className="kicker">01 / Real-Time Parking</div>
          <h2 className="reveal show">Kondisi parkir saat ini.</h2>
          <p>
            Pantau kapasitas parkir secara real-time untuk membantu mahasiswa
            menemukan slot yang tersedia.
          </p>
        </div>
        <div className="parking-grid reveal show">
          <div className="parking-photo">
            <div className="photo-caption">
              <b>Telkom University</b>
              <p>Bandung — Smart Campus Parking</p>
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
