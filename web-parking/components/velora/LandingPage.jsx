'use client';
import React, { useState, useMemo } from 'react';
import { VeloraMark } from './ui';
import BasementMap from './BasementMap';
import { occupancy, slotView, rupiah } from '../../lib/velora/selectors';
import { PLANS } from '../../lib/velora/constants';

// ============================================================================
// LANDING PAGE (Mockup 3 — Clean White Luxury Edition)
// ============================================================================

export default function LandingPage({ state, now, onSwitchView, onOpenClassic }) {
  const currentNow = now || state.lastTickAt || Date.now();
  const [previewSlotId, setPreviewSlotId] = useState('A17');
  const occ = useMemo(() => occupancy(state), [state]);
  const slotA17 = useMemo(() => slotView(state, 'A17', currentNow), [state, currentNow]);

  return (
    <div className="vp-root vp-land">
      {/* ==================== TOP NAVBAR (MOCKUP 3) ==================== */}
      <header className="vp-land-nav">
        <a href="#top" className="vp-row" style={{ gap: 10 }}>
          <VeloraMark size={36} />
          <span className="vp-wordmark">VELORA PARK</span>
        </a>

        <nav className="links" aria-label="Navigasi Utama">
          <a href="#features">Product</a>
          <a href="#live-map">Basement Map</a>
          <a href="#architecture">How It Works</a>
          <a href="#pricing">Pricing &amp; ROI</a>
        </nav>

        <div className="vp-row wrap" style={{ gap: 10, marginLeft: 'auto' }}>
          <button
            className="vp-btn gold"
            onClick={() => onSwitchView && onSwitchView('resident')}
          >
            Open Resident/Customer Portal
          </button>
          <button
            className="vp-btn dark"
            onClick={() => onSwitchView && onSwitchView('admin')}
          >
            Open Admin Control Center
          </button>
        </div>
      </header>

      {/* ==================== HERO SECTION (MOCKUP 3) ==================== */}
      <section className="vp-hero" id="top">
        <div>
          <div className="vp-eyebrow">ENTERPRISE B2B APARTMENT SMART PARKING</div>
          <h1>
            Intelligent Ultrasonic Parking for Modern <em>Apartments</em>
          </h1>
          <p className="lead">
            Sistem manajemen parkir pintar untuk apartemen, kondominium, dan gedung komersial — menggabungkan <b>telemetri jarak sensor ultrasonik (`cm`)</b>, <b>Smart Slot Bollard Lock</b>, <b>prediksi jam sibuk</b>, dan navigasi <i>top-down</i> real-time.
          </p>

          {/* Live Availability Pill (Persis Mockup 3) */}
          <div className="vp-live-pill">
            <span className="tag">
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#fff' }} />
              Live Availability
            </span>
            <span>
              Cars: <b>{occ.car.free} Available</b> &nbsp;|&nbsp; Motorcycles: <b>{occ.moto.free} Available</b>
            </span>
          </div>

          {/* 3 Feature Chips (Persis Mockup 3) */}
          <div className="vp-feature-chips">
            <span>
              <i>📡</i> Ultrasonic cm Radar
            </span>
            <span>
              <i>📈</i> Peak Hour Predictor
            </span>
            <span>
              <i>🔒</i> Smart Slot Lock
            </span>
          </div>

          <div className="vp-row wrap" style={{ gap: 12, marginTop: 26 }}>
            <button
              className="vp-btn gold"
              style={{ padding: '13px 22px', fontSize: 14 }}
              onClick={() => onSwitchView && onSwitchView('resident')}
            >
              👤 Masuk Portal Penghuni &amp; Tamu →
            </button>
            <button
              className="vp-btn dark"
              style={{ padding: '13px 22px', fontSize: 14 }}
              onClick={() => onSwitchView && onSwitchView('admin')}
            >
              🛡️ Masuk Admin Control &amp; Simulator Sensor →
            </button>
          </div>
        </div>

        {/* Visual Kanan + 2 Glassmorphic Sensor Cards (Persis Mockup 3) */}
        <div className="vp-hero-visual">
          <img
            src="/assets/bg-white-exterior.jpg"
            alt="Velora Park Luxury Apartment Garage"
          />

          {/* Floating Glass Card Kiri */}
          <div className="vp-glass" style={{ left: 10, bottom: 28 }}>
            <div className="vp-row" style={{ gap: 10, marginBottom: 8 }}>
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  background: 'linear-gradient(135deg, #d9f6eb, #10b981)',
                  display: 'grid',
                  placeItems: 'center',
                  color: '#fff',
                  fontWeight: 800,
                }}
              >
                ((•))
              </div>
              <div>
                <div className="vp-tiny vp-muted">ULTRASONIC NODE</div>
                <div className="vp-bold">JSN-SR04T Radar</div>
              </div>
            </div>
            <div className="vp-small">
              Slot <b>{slotA17.id}</b> · Distance: <b>{slotA17.distance} cm</b> ·{' '}
              <span style={{ color: '#059669', fontWeight: 700 }}>Optimal</span>
            </div>
          </div>

          {/* Floating Glass Card Kanan */}
          <div className="vp-glass" style={{ right: 10, bottom: 18 }}>
            <div className="vp-row" style={{ gap: 10, marginBottom: 8 }}>
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  background: 'linear-gradient(135deg, #f7eed3, #c9a227)',
                  display: 'grid',
                  placeItems: 'center',
                  color: '#fff',
                  fontWeight: 800,
                }}
              >
                🔒
              </div>
              <div>
                <div className="vp-tiny vp-muted">SMART BOLLARD</div>
                <div className="vp-bold">Dedicated &amp; VIP</div>
              </div>
            </div>
            <div className="vp-small">
              Remote Lock/Unlock · <b>Safety Interlock Active</b>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== LIVE INTERACTIVE BASEMENT PREVIEW ==================== */}
      <section className="vp-section" id="live-map" style={{ paddingTop: 20 }}>
        <div className="vp-card">
          <div className="vp-between" style={{ marginBottom: 14, flexWrap: 'wrap' }}>
            <div>
              <div className="vp-eyebrow">LIVE DIGITAL TWIN SIMULATION</div>
              <h2 style={{ fontSize: 26 }}>Simulasi Denah Basement B1 — Velora Residence</h2>
            </div>
            <div className="vp-row" style={{ gap: 8 }}>
              <button className="vp-btn sm gold" onClick={() => onSwitchView && onSwitchView('resident')}>
                Buka Layar Penuh di Portal Customer
              </button>
              <button className="vp-btn sm dark" onClick={() => onSwitchView && onSwitchView('admin')}>
                Uji Slider Sensor di Portal Admin
              </button>
            </div>
          </div>

          <BasementMap
            state={state}
            now={currentNow}
            selectedSlot={previewSlotId}
            onSelectSlot={setPreviewSlotId}
            zoneFilter="all"
          />
        </div>
      </section>

      {/* ==================== 6 FITUR INOVATIF ==================== */}
      <section className="vp-section" id="features" style={{ paddingTop: 10 }}>
        <div className="vp-eyebrow">OUT-OF-THE-BOX INNOVATIONS</div>
        <h2>6 Keunggulan Utama Velora Park untuk Properti Modern</h2>

        <div className="vp-feat-grid">
          <div className="vp-feat">
            <div className="ic">📡</div>
            <h3>1. Live Ultrasonic Distance Radar (cm)</h3>
            <p>
              Bukan sekadar indikator Kosong/Terisi. Sensor mengukur jarak aktual (`cm`) dari dinding belakang ke bumper untuk memberi peringatan dini jika kendaraan terlalu mepet (&lt;25 cm).
            </p>
          </div>
          <div className="vp-feat">
            <div className="ic">🗺️</div>
            <h3>2. Top-Down Visual Car &amp; Moto Pod Map</h3>
            <p>
              Peta interaktif menampilkan posisi mobil dan motor sesuai jarak sensor secara langsung, lengkap dengan sirkulasi <i>one-way loop</i> dan status EV Charger.
            </p>
          </div>
          <div className="vp-feat">
            <div className="ic">🔒</div>
            <h3>3. Smart Slot Bollard Lock</h3>
            <p>
              Penghuni VIP dan tamu yang melakukan reservasi dapat mengunci palang lantai dari ponsel agar slot miliknya tidak diserobot kendaraan lain.
            </p>
          </div>
          <div className="vp-feat">
            <div className="ic">📊</div>
            <h3>4. Peak-Hour Predictor &amp; Best Time</h3>
            <p>
              Analitik jam padat apartemen (18:00–21:00 saat penghuni pulang kerja) dan rekomendasi jam kunjungan terbaik bagi tamu.
            </p>
          </div>
          <div className="vp-feat">
            <div className="ic">🧭</div>
            <h3>5. Find My Vehicle &amp; Lift Wayfinding</h3>
            <p>
              Lupa parkir di blok mana? Ketik plat nomor dan sistem langsung menggambar rute jalan kaki terdekat dari pintu Lift Lobby B1 ke slot Anda.
            </p>
          </div>
          <div className="vp-feat">
            <div className="ic">🌡️</div>
            <h3>6. CO Air Quality &amp; Auto Exhaust Fan</h3>
            <p>
              Memantau kadar gas karbon monoksida (CO ppm) dan suhu basement secara <i>real-time</i> serta menyalakan kipas ventilasi otomatis saat diperlukan.
            </p>
          </div>
        </div>
      </section>

      {/* ==================== ARSITEKTUR SISTEM ==================== */}
      <section className="vp-section" id="architecture" style={{ paddingTop: 10 }}>
        <div className="vp-eyebrow">END-TO-END IOT ARCHITECTURE</div>
        <h2>Alur Kerja dari Sensor Fisik hingga Dashboard Cloud</h2>

        <div className="vp-steps4">
          <div>
            <div className="n">01</div>
            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>Tap Access Pass / ANPR</h3>
            <p className="vp-small vp-muted">
              Penghuni melakukan tap kartu (`VP-01A`) atau kamera ANPR membaca plat nomor tamu di Gate A, lengkap dengan proteksi <i>Anti-Passback</i>.
            </p>
          </div>
          <div>
            <div className="n">02</div>
            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>Navigasi &amp; Buka Bollard</h3>
            <p className="vp-small vp-muted">
              Sistem mengarahkan pengemudi ke slot kosong/dedicated terdekat dan menurunkan palang <i>Smart Bollard</i> secara otomatis.
            </p>
          </div>
          <div>
            <div className="n">03</div>
            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>Telemetri Ultrasonik + Debounce</h3>
            <p className="vp-small vp-muted">
              Sensor JSN-SR04T pada dinding belakang membaca jarak bumper (`cm`) dengan filter <i>debounce</i> 1,5 detik dan mengirimkannya ke aplikasi.
            </p>
          </div>
          <div>
            <div className="n">04</div>
            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>1-Click Extend &amp; Cashless Exit</h3>
            <p className="vp-small vp-muted">
              Pantau durasi parkir dari unit apartemen, perpanjang waktu 1 klik, dan keluar mulus melalui Gate B dengan QRIS / E-Money.
            </p>
          </div>
        </div>
      </section>

      {/* ==================== PAKET LANGGANAN & MODEL BISNIS ==================== */}
      <section className="vp-section" id="pricing" style={{ paddingTop: 10 }}>
        <div className="vp-eyebrow">REVENUE &amp; MONETIZATION MODEL</div>
        <h2>Skema Langganan Penghuni &amp; Monetisasi Pengelola Gedung</h2>

        <div className="vp-price-grid">
          {Object.values(PLANS).map((p) => (
            <div key={p.id} className={`vp-price ${p.id === 'premium' ? 'hl' : ''}`}>
              <div className="vp-between">
                <span className="vp-bold" style={{ fontSize: 17 }}>{p.name}</span>
                {p.id === 'premium' && <span className="vp-chip occupied">Paling Populer</span>}
              </div>
              <div className="p">
                {rupiah(p.price)} <span className="vp-small vp-muted">/ bulan</span>
              </div>
              <p className="vp-small vp-muted">{p.desc}</p>
              <ul>
                <li>Akses otomatis Gate A &amp; B tanpa tiket kertas</li>
                <li>Pantau radar ultrasonik (cm) &amp; CCTV slot via web</li>
                <li>Fitur Find My Vehicle &amp; rute jalan kaki dari Lift</li>
                {p.id !== 'basic' && <li>Kontrol jarak jauh Smart Slot Bollard Lock</li>}
                {p.id === 'ev' && <li>Prioritas stasiun pengisian daya EV Fast Charger</li>}
              </ul>
              <button
                className={`vp-btn block ${p.id === 'premium' ? 'gold' : 'dark'}`}
                style={{ marginTop: 20 }}
                onClick={() => onSwitchView && onSwitchView('resident')}
              >
                Coba di Portal Penghuni
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* ==================== FOOTER ==================== */}
      <footer className="vp-footer">
        <div className="vp-between" style={{ maxWidth: 1280, margin: '0 auto', flexWrap: 'wrap' }}>
          <span>
            © {new Date().getFullYear()} <b>Velora Park Enterprise</b> — Smart Ultrasonic Apartment Parking System.
          </span>
          <div className="vp-row" style={{ gap: 10 }}>
            <button className="vp-btn sm" onClick={() => onSwitchView && onSwitchView('resident')}>
              Customer Portal
            </button>
            <button className="vp-btn sm" onClick={() => onSwitchView && onSwitchView('admin')}>
              Admin Control
            </button>
            {onOpenClassic && (
              <button className="vp-btn sm" onClick={onOpenClassic}>
                Mode Klasik (Versi Sebelumnya)
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
