'use client';
import React, { useState, useMemo } from 'react';
import {
  ArrowRight,
  BarChart3,
  Compass,
  Lock,
  Map,
  Radio,
  ShieldCheck,
  Thermometer,
  UserCheck,
} from 'lucide-react';
import { VeloraMark, notify } from './ui';
import { VeloraResidenceCard } from '../ui/3d-card';
import { IotArchitectureBeam } from '../ui/iot-beam-flow';
import { SubscriptionCheckoutModal } from '../ui/subscription-screen';
import BasementMap from './BasementMap';
import { occupancy, rupiah } from '../../lib/velora/selectors';
import {
  PLANS,
  SUBSCRIPTION_PERIODS,
  computePlanPeriodPrice,
} from '../../lib/velora/constants';
import { purchaseSubscription } from '../../lib/velora/engine';
import { run } from '../../lib/velora/store';

// ============================================================================
// LANDING PAGE (Mockup 3 — Clean White Luxury Edition)
// ============================================================================

export default function LandingPage({ state, now, onSwitchView, onOpenClassic }) {
  const [fallbackNow] = useState(() => Date.now());
  const currentNow = now || state.lastTickAt || fallbackNow;
  const [previewSlotId, setPreviewSlotId] = useState('A17');
  const [selectedPeriod, setSelectedPeriod] = useState('monthly');
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [subModalPlan, setSubModalPlan] = useState('premium');
  const occ = useMemo(() => occupancy(state), [state]);

  return (
    <div className="vp-root vp-land">
      {/* ==================== TOP NAVBAR (MOCKUP 3) ==================== */}
      <header className="vp-land-nav">
        <a href="#top" className="vp-row shrink-0 whitespace-nowrap" style={{ gap: 10, flexShrink: 0 }}>
          <VeloraMark size={36} animated />
          <span className="vp-wordmark">VELORA PARK</span>
        </a>

        <nav className="links" aria-label="Navigasi Utama">
          <a href="#features">Product</a>
          <a href="#live-map">Basement Map</a>
          <a href="#architecture">How It Works</a>
          <a href="#pricing">Pricing &amp; ROI</a>
        </nav>

        <div className="vp-row shrink-0" style={{ gap: 10, marginLeft: 'auto', flexShrink: 0 }}>
          <button
            className="vp-btn gold shrink-0 whitespace-nowrap"
            onClick={() => onSwitchView && onSwitchView('resident')}
          >
            Portal Penghuni
          </button>
          <button
            className="vp-btn dark shrink-0 whitespace-nowrap"
            onClick={() => onSwitchView && onSwitchView('admin')}
          >
            Admin Control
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
              Cars: <b className="tabular-nums">{occ.car.free} Available</b> &nbsp;|&nbsp; Motorcycles: <b className="tabular-nums">{occ.moto.free} Available</b>
            </span>
          </div>

          <div className="vp-row wrap" style={{ gap: 12, marginTop: 26 }}>
            <button
              className="vp-btn gold inline-flex items-center gap-2"
              style={{ padding: '13px 22px', fontSize: 14 }}
              onClick={() => onSwitchView && onSwitchView('resident')}
            >
              <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Masuk Portal Penghuni &amp; Tamu</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
            <button
              className="vp-btn dark inline-flex items-center gap-2"
              style={{ padding: '13px 22px', fontSize: 14 }}
              onClick={() => onSwitchView && onSwitchView('admin')}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Masuk Admin Control &amp; Simulator Sensor</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Visual Kanan: Clean 3D Residence Photo */}
        <div className="w-full min-w-0">
          {/* Catatan: foto sementara memakai /assets/bg-white-exterior.jpg sebelum diganti foto apartemen final */}
          <VeloraResidenceCard
            imageUrl="/assets/bg-white-exterior.jpg"
            imageAlt="Velora Residences — Basement B1 Smart Parking"
            cleanPhoto
          />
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
            <div className="ic text-amber-900">
              <Radio className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3>1. Live Ultrasonic Distance Radar (cm)</h3>
            <p>
              Bukan sekadar indikator Kosong/Terisi. Sensor mengukur jarak aktual (`cm`) dari dinding belakang ke bumper untuk memberi peringatan dini jika kendaraan terlalu mepet (&lt;25 cm).
            </p>
          </div>
          <div className="vp-feat">
            <div className="ic text-amber-900">
              <Map className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3>2. Top-Down Visual Car &amp; Moto Pod Map</h3>
            <p>
              Peta interaktif menampilkan posisi mobil dan motor sesuai jarak sensor secara langsung, lengkap dengan sirkulasi <i>one-way loop</i> dan status EV Charger.
            </p>
          </div>
          <div className="vp-feat">
            <div className="ic text-amber-900">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3>3. Smart Slot Bollard Lock</h3>
            <p>
              Penghuni VIP dan tamu yang melakukan reservasi dapat mengunci palang lantai dari ponsel agar slot miliknya tidak diserobot kendaraan lain.
            </p>
          </div>
          <div className="vp-feat">
            <div className="ic text-amber-900">
              <BarChart3 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3>4. Peak-Hour Predictor &amp; Best Time</h3>
            <p>
              Analitik jam padat apartemen (18:00–21:00 saat penghuni pulang kerja) dan rekomendasi jam kunjungan terbaik bagi tamu.
            </p>
          </div>
          <div className="vp-feat">
            <div className="ic text-amber-900">
              <Compass className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3>5. Find My Vehicle &amp; Lift Wayfinding</h3>
            <p>
              Lupa parkir di blok mana? Ketik plat nomor dan sistem langsung menggambar rute jalan kaki terdekat dari pintu Lift Lobby B1 ke slot Anda.
            </p>
          </div>
          <div className="vp-feat">
            <div className="ic text-amber-900">
              <Thermometer className="h-5 w-5" aria-hidden="true" />
            </div>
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
        <h2 style={{ marginBottom: 24 }}>Alur Kerja dari Sensor Fisik hingga Dashboard Cloud</h2>

        <IotArchitectureBeam />
      </section>

      {/* ==================== PAKET LANGGANAN & MODEL BISNIS ==================== */}
      <section className="vp-section" id="pricing" style={{ paddingTop: 10 }}>
        <div className="vp-eyebrow">REVENUE &amp; MONETIZATION MODEL</div>
        <h2>Skema Langganan Penghuni &amp; Konsumen Parkir</h2>
        <p className="vp-small vp-muted" style={{ maxWidth: 680, marginTop: 6 }}>
          Pilih durasi langganan (Harian hingga Tahunan), lengkapi plat nomor, dan uji checkout
          pembayaran instan [Simulasi] untuk langsung menerbitkan kartu akses &amp; E-Receipt digital.
        </p>

        {/* 4-Tier Period Selector */}
        <div
          role="radiogroup"
          aria-label="Pilih durasi langganan parkir"
          className="mt-5 flex flex-wrap items-center gap-2"
        >
          {(['daily', 'weekly', 'monthly', 'annual']).map((periodKey) => {
            const pMeta = SUBSCRIPTION_PERIODS[periodKey];
            const active = selectedPeriod === periodKey;
            return (
              <button
                key={periodKey}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setSelectedPeriod(periodKey)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[#0F172A] bg-[#0F172A] text-white'
                    : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                <span>{pMeta.label}</span>
                {pMeta.badge && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      active
                        ? 'bg-[#E2BD45] text-[#0F172A]'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {pMeta.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="vp-price-grid">
          {Object.values(PLANS).map((p) => {
            const periodMeta = SUBSCRIPTION_PERIODS[selectedPeriod] || SUBSCRIPTION_PERIODS.monthly;
            const periodPrice = computePlanPeriodPrice(p.id, selectedPeriod);
            return (
              <div key={p.id} className={`vp-price ${p.id === 'premium' ? 'hl' : ''}`}>
                <div className="vp-between">
                  <span className="vp-bold" style={{ fontSize: 17 }}>{p.name}</span>
                  {p.id === 'premium' && <span className="vp-chip occupied">Paling Populer</span>}
                </div>
                <div className="p tabular-nums">
                  {rupiah(periodPrice)}{' '}
                  <span className="vp-small vp-muted">{periodMeta.unitLabel}</span>
                </div>
                <div className="vp-tiny vp-muted tabular-nums mb-2">
                  Aktif {periodMeta.days} hari • Basis {rupiah(p.price)}/bulan
                </div>
                <p className="vp-small vp-muted">{p.desc}</p>
                <ul style={{ marginBottom: 20 }}>
                  <li>Akses otomatis Gate A &amp; B tanpa tiket kertas</li>
                  <li>Pantau radar ultrasonik (cm) &amp; CCTV slot via web</li>
                  <li>Fitur Find My Vehicle &amp; rute jalan kaki dari Lift</li>
                  {p.id !== 'basic' && <li>Kontrol jarak jauh Smart Slot Bollard Lock</li>}
                  {p.id === 'ev' && <li>Prioritas stasiun pengisian daya EV Fast Charger</li>}
                </ul>
                <div className="mt-auto flex flex-col gap-2">
                  <button
                    type="button"
                    className={`vp-btn block min-h-[44px] ${p.id === 'premium' ? 'gold' : 'dark'}`}
                    onClick={() => {
                      setSubModalPlan(p.id);
                      setSubModalOpen(true);
                    }}
                  >
                    Pilih &amp; Berlangganan
                  </button>
                  <button
                    type="button"
                    className="vp-btn sm block min-h-[44px]"
                    onClick={() => onSwitchView && onSwitchView('resident')}
                  >
                    Lihat Portal Penghuni
                  </button>
                </div>
              </div>
            );
          })}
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

      <SubscriptionCheckoutModal
        open={subModalOpen}
        onClose={() => setSubModalOpen(false)}
        initialPlanKey={subModalPlan}
        initialPeriodKey={selectedPeriod}
        now={currentNow}
        onCompletePurchase={(payload) => {
          const res = run(purchaseSubscription, payload, currentNow);
          notify(res);
          return res;
        }}
        onGoToPortal={() => {
          setSubModalOpen(false);
          if (onSwitchView) onSwitchView('resident');
        }}
      />
    </div>
  );
}
