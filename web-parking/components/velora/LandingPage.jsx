'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  ChevronDown,
  Compass,
  Lock,
  Map,
  Menu,
  Radio,
  ShieldCheck,
  Thermometer,
  UserCheck,
  X,
} from 'lucide-react';
import { VeloraMark, notify } from './ui';
import { VeloraResidenceCard } from '../ui/3d-card';
import { IotArchitectureBeam } from '../ui/iot-beam-flow';
import {
  SubscriptionPlanCard,
  SubscriptionCheckoutModal,
} from '../ui/subscription-screen';
import BasementMap from './BasementMap';
import { occupancy } from '../../lib/velora/selectors';
import { purchaseSubscription } from '../../lib/velora/engine';
import { run } from '../../lib/velora/store';

// ============================================================================
// LANDING PAGE — Velora Park Smart Ultrasonic Parking
// Alur logis: Hero -> Keunggulan -> Simulasi Denah -> Cara Kerja IoT ->
// Bukti & FAQ Interaktif -> Skema Langganan & CTA -> Footer
// ============================================================================

const NAV_LINKS = [
  { href: '#features', label: 'Keunggulan' },
  { href: '#live-map', label: 'Denah Live' },
  { href: '#architecture', label: 'Cara Kerja' },
  { href: '#faq', label: 'FAQ' },
  { href: '#pricing', label: 'Langganan' },
];

const FEATURE_ITEMS = [
  {
    Icon: Radio,
    title: '1. Radar Jarak Ultrasonik (cm)',
    desc: 'Sensor mengukur jarak aktual (cm) dari dinding belakang ke bumper untuk memberi peringatan dini jika kendaraan terlalu mepet (<25 cm).',
  },
  {
    Icon: Map,
    title: '2. Peta Visual Mobil & Pod Motor',
    desc: 'Peta interaktif menampilkan posisi kendaraan sesuai pembacaan sensor secara langsung, lengkap dengan sirkulasi one-way loop dan status EV Charger.',
  },
  {
    Icon: Lock,
    title: '3. Smart Slot Bollard Lock',
    desc: 'Penghuni VIP dan tamu yang melakukan reservasi dapat mengunci palang lantai dari ponsel agar slot miliknya tidak diserobot kendaraan lain.',
  },
  {
    Icon: BarChart3,
    title: '4. Prediksi Jam Padat & Waktu Terbaik',
    desc: 'Analitik jam padat apartemen (18:00–21:00 saat penghuni pulang kerja) beserta rekomendasi jam kunjungan terbaik bagi tamu.',
  },
  {
    Icon: Compass,
    title: '5. Find My Vehicle & Rute dari Lift',
    desc: 'Ketik plat nomor kendaraan dan sistem langsung menggambar rute jalan kaki terdekat dari pintu Lift Lobby B1 menuju slot Anda.',
  },
  {
    Icon: Thermometer,
    title: '6. Kualitas Udara CO & Auto Exhaust Fan',
    desc: 'Memantau kadar gas karbon monoksida (CO ppm) dan suhu basement secara berkala serta menyalakan kipas ventilasi otomatis saat ambang terlampaui.',
  },
];

const CAPABILITY_PROOFS = [
  { value: '80 Slot', label: 'Digital Twin Basement B1', detail: 'Zona A Dedicated, Zona B Visitor/EV, Zona C Motor' },
  { value: '4 Stasiun', label: 'EV Charging Terukur', detail: 'DC Fast CCS2 50 kW & AC Type-2 22 kW + Idle Fee' },
  { value: '24 Jam', label: 'Visitor Guest QR Pass', detail: 'Token kriptografis one-time pass dengan batas waktu' },
  { value: '100% Teruji', label: 'Anti-Passback & Interlock', detail: 'Tolak akses ganda & kunci gate otomatis saat maintenance' },
];

const FAQ_ITEMS = [
  {
    id: 'faq-sensor',
    q: 'Bagaimana cara kerja deteksi jarak ultrasonik (cm) pada prototype ini?',
    a: 'Pada lingkungan produksi, sensor JSN-SR04T mengukur pantulan gelombang ultrasonik dari dinding belakang ke bumper kendaraan. Pada Fase 1 (Prototype Digital Twin) saat ini, Anda dapat menguji ambang batas jarak (<25 cm terlalu dekat, 25–40 cm hati-hati, 40–180 cm terisi) melalui slider simulator di Portal Admin & Penghuni.',
  },
  {
    id: 'faq-security',
    q: 'Apakah aturan Anti-Passback dan Gate Maintenance Interlock benar-benar ditegakkan di kode?',
    a: 'Ya. Seluruh jalur masuk (RFID, ANPR, Guest Pass, Valet, hingga antrean EV) memeriksa sesi aktif plat nomor di engine deterministik sebelum membuka palang. Jika Gate A atau B berstatus Maintenance, seluruh akses otomatis maupun manual override akan ditolak hingga mode maintenance dicabut.',
  },
  {
    id: 'faq-bollard',
    q: 'Apa perbedaan paket Resident Basic, Premium, dan EV+?',
    a: 'Resident Basic memberi akses slot pool (Zona B) + 1 pod motor (Zona C). Resident Premium menyediakan slot dedicated (Zona A) lengkap dengan kontrol Smart Slot Bollard Lock & alarm intrusi. Resident EV+ menambahkan prioritas antrean stasiun EV Fast Charger (B01–B04).',
  },
  {
    id: 'faq-production',
    q: 'Apakah arsitektur aplikasi siap dihubungkan ke Supabase & perangkat keras ESP32?',
    a: 'Seluruh aturan bisnis inti (tarif, Anti-Passback, Guest Pass, dan model keuangan B2B) telah dipisahkan dari komponen antarmuka di dalam engine murni, sehingga siap dipindahkan ke PostgreSQL + Row-Level Security (RLS) dan telemetri MQTT/HTTP pada Fase 2 tanpa menulis ulang UI.',
  },
];

export default function LandingPage({ state, now, onSwitchView, onOpenClassic }) {
  const rootRef = useRef(null);
  const [fallbackNow] = useState(() => Date.now());
  const currentNow = now || state.lastTickAt || fallbackNow;
  const currentYear = new Date(currentNow).getFullYear();

  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaqId, setOpenFaqId] = useState(FAQ_ITEMS[0].id);
  const [previewSlotId, setPreviewSlotId] = useState('A17');
  const [periodByPlan, setPeriodByPlan] = useState({
    basic: 'monthly',
    premium: 'monthly',
    ev: 'monthly',
  });
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [subModalPlan, setSubModalPlan] = useState('premium');
  const [subModalPeriod, setSubModalPeriod] = useState('monthly');

  const occ = useMemo(() => occupancy(state), [state]);

  // 1. Navbar berubah gaya halus saat di-scroll + tutup menu mobile dengan Escape
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // 2. Scroll reveal halus via IntersectionObserver (hanya opacity & transform, hormati reduced-motion)
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const nodes = Array.from(root.querySelectorAll('[data-reveal]'));
    if (!nodes.length) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      nodes.forEach((el) => el.classList.add('is-visible'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -32px 0px' }
    );

    nodes.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={rootRef} className="vp-root vp-land">
      {/* ==================== STICKY TOP NAVBAR + MOBILE DRAWER ==================== */}
      <header className={`vp-land-header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="vp-land-nav">
          <a
            href="#top"
            className="vp-row shrink-0 whitespace-nowrap"
            style={{ gap: 10, flexShrink: 0 }}
            onClick={() => setMobileMenuOpen(false)}
          >
            <VeloraMark size={36} animated />
            <span className="vp-wordmark">VELORA PARK</span>
          </a>

          <nav className="links" aria-label="Navigasi Utama">
            {NAV_LINKS.map((item) => (
              <a key={item.href} href={item.href}>
                {item.label}
              </a>
            ))}
          </nav>

          <div className="vp-land-actions">
            <button
              type="button"
              className="vp-btn gold shrink-0 whitespace-nowrap"
              onClick={() => onSwitchView && onSwitchView('resident')}
            >
              Portal Penghuni
            </button>
            <button
              type="button"
              className="vp-btn dark shrink-0 whitespace-nowrap"
              onClick={() => onSwitchView && onSwitchView('admin')}
            >
              Admin Control
            </button>
          </div>

          <button
            type="button"
            className="vp-nav-toggle"
            aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileMenuOpen}
            aria-controls="vp-mobile-nav-drawer"
            onClick={() => setMobileMenuOpen((v) => !v)}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Mobile Drawer (muncul halus di < 1024px) */}
        {mobileMenuOpen && (
          <div id="vp-mobile-nav-drawer" className="vp-mobile-nav-panel">
            <nav className="vp-mobile-nav-links" aria-label="Navigasi Mobile">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                className="vp-btn gold block"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (onSwitchView) onSwitchView('resident');
                }}
              >
                Portal Penghuni
              </button>
              <button
                type="button"
                className="vp-btn dark block"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (onSwitchView) onSwitchView('admin');
                }}
              >
                Admin Control
              </button>
            </div>
          </div>
        )}
      </header>

      {/* ==================== MAIN CONTENT (SEMANTIC FLOW) ==================== */}
      <main id="main-content">
        {/* 1. HERO SECTION */}
        <section className="vp-hero" id="top">
          <div>
            <div className="vp-eyebrow">ENTERPRISE B2B APARTMENT SMART PARKING</div>
            <h1>
              Intelligent Ultrasonic Parking for Modern <em>Apartments</em>
            </h1>
            <p className="lead">
              Sistem manajemen parkir pintar untuk apartemen, kondominium, dan gedung komersial — menggabungkan <b>telemetri jarak sensor ultrasonik (cm)</b>, <b>Smart Slot Bollard Lock</b>, <b>prediksi jam sibuk</b>, dan navigasi <i>top-down</i> real-time.
            </p>

            {/* Live Availability Pill (Jujur menandai status Simulasi Digital Twin) */}
            <div className="vp-live-pill">
              <span className="tag">
                <span
                  style={{ width: 8, height: 8, borderRadius: '50%', background: '#fff' }}
                  aria-hidden="true"
                />
                Simulasi Live
              </span>
              <span>
                Mobil: <b className="tabular-nums">{occ.car.free} Kosong</b> &nbsp;|&nbsp; Motor:{' '}
                <b className="tabular-nums">{occ.moto.free} Kosong</b>
              </span>
            </div>

            <div className="vp-row wrap" style={{ gap: 12, marginTop: 24 }}>
              <button
                type="button"
                className="vp-btn gold inline-flex items-center gap-2"
                style={{ padding: '12px 22px', fontSize: 14 }}
                onClick={() => onSwitchView && onSwitchView('resident')}
              >
                <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Masuk Portal Penghuni &amp; Tamu</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                className="vp-btn dark inline-flex items-center gap-2"
                style={{ padding: '12px 22px', fontSize: 14 }}
                onClick={() => onSwitchView && onSwitchView('admin')}
              >
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Admin Control &amp; Simulator</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Visual Kanan: Clean 3D Residence Photo */}
          <div className="w-full min-w-0">
            <VeloraResidenceCard
              imageUrl="/assets/bg-white-exterior.jpg"
              imageAlt="Velora Residences — Basement B1 Smart Parking"
              cleanPhoto
            />
          </div>
        </section>

        {/* 2. MANFAAT UTAMA (6 KEUNGGULAN) */}
        <section className="vp-section vp-reveal" id="features" data-reveal>
          <div className="vp-eyebrow">OUT-OF-THE-BOX INNOVATIONS</div>
          <h2>6 Keunggulan Utama Velora Park untuk Properti Modern</h2>

          <div className="vp-feat-grid">
            {FEATURE_ITEMS.map((item) => {
              const Icon = item.Icon;
              return (
                <article key={item.title} className="vp-feat">
                  <div className="ic text-amber-900">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.desc}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* 3. KONTEN UTAMA: LIVE INTERACTIVE BASEMENT PREVIEW */}
        <section className="vp-section vp-reveal" id="live-map" data-reveal>
          <div className="vp-card">
            <div className="vp-between" style={{ marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
              <div>
                <div className="vp-eyebrow">LIVE DIGITAL TWIN SIMULATION</div>
                <h2 style={{ fontSize: 'clamp(22px, 2.4vw, 28px)' }}>
                  Simulasi Denah Basement B1 — Velora Residence
                </h2>
              </div>
              <div className="vp-row wrap" style={{ gap: 8 }}>
                <button
                  type="button"
                  className="vp-btn sm gold"
                  onClick={() => onSwitchView && onSwitchView('resident')}
                >
                  Buka Layar Penuh (Penghuni)
                </button>
                <button
                  type="button"
                  className="vp-btn sm dark"
                  onClick={() => onSwitchView && onSwitchView('admin')}
                >
                  Uji Slider Sensor (Admin)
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

        {/* 4. CARA KERJA & ARSITEKTUR IOT */}
        <section className="vp-section vp-reveal" id="architecture" data-reveal>
          <div className="vp-eyebrow">END-TO-END IOT ARCHITECTURE</div>
          <h2 style={{ marginBottom: 24 }}>
            Alur Kerja dari Sensor Fisik hingga Dashboard Cloud
          </h2>

          <IotArchitectureBeam />
        </section>

        {/* 5. BUKTI KAPABILITAS & FAQ INTERAKTIF (ACCORDION) */}
        <section className="vp-section vp-reveal" id="faq" data-reveal>
          <div className="vp-eyebrow">SYSTEM CAPABILITIES &amp; FAQ</div>
          <h2>Terverifikasi untuk Presentasi Operasional &amp; Skala Gedung</h2>

          <div className="vp-proof-grid">
            {CAPABILITY_PROOFS.map((metric) => (
              <div key={metric.label} className="vp-proof-card">
                <div
                  className="tabular-nums font-bold"
                  style={{ fontSize: 'clamp(22px, 2.2vw, 28px)', color: '#8a6d0b', lineHeight: 1.1 }}
                >
                  {metric.value}
                </div>
                <div className="mt-1.5 text-sm font-bold text-slate-900">{metric.label}</div>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">{metric.detail}</p>
              </div>
            ))}
          </div>

          <div className="vp-faq-list" role="region" aria-label="Pertanyaan yang Sering Diajukan">
            {FAQ_ITEMS.map((item) => {
              const isOpen = openFaqId === item.id;
              return (
                <div key={item.id} className={`vp-faq-item ${isOpen ? 'is-open' : ''}`}>
                  <button
                    type="button"
                    className="vp-faq-trigger"
                    aria-expanded={isOpen}
                    aria-controls={`${item.id}-panel`}
                    onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                  >
                    <span>{item.q}</span>
                    <ChevronDown className="vp-faq-chevron h-5 w-5" aria-hidden="true" />
                  </button>
                  {isOpen && (
                    <div id={`${item.id}-panel`} className="vp-faq-panel">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 6. CTA & PAKET LANGGANAN (DARK OBSIDIAN SHOWCASE) */}
        <section className="vp-section vp-reveal" id="pricing" data-reveal>
          <div className="vp-eyebrow">REVENUE &amp; MONETIZATION MODEL</div>
          <h2>Skema Langganan Penghuni &amp; Konsumen Parkir</h2>
          <p className="vp-small vp-muted" style={{ maxWidth: 680, marginTop: 8 }}>
            Pilih paket dan durasi langsung di kartu (Harian hingga Tahunan), lalu lanjutkan ke
            simulasi checkout pembayaran QRIS / E-Money / Tunai untuk menerbitkan E-Receipt digital.
          </p>

          <div className="mt-6 rounded-[32px] border border-[#1E2330] bg-[#0B0D12] p-4 sm:p-8 text-[#F8FAFC] shadow-xl">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
              {(['basic', 'premium', 'ev']).map((planKey) => (
                <SubscriptionPlanCard
                  key={planKey}
                  planKey={planKey}
                  selectedPeriod={periodByPlan[planKey] || 'monthly'}
                  onSelectPeriod={(nextPeriod) =>
                    setPeriodByPlan((prev) => ({ ...prev, [planKey]: nextPeriod }))
                  }
                  onSubscribe={(chosenPlan, chosenPeriod) => {
                    setSubModalPlan(chosenPlan);
                    setSubModalPeriod(chosenPeriod);
                    setSubModalOpen(true);
                  }}
                />
              ))}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#1E2330] pt-5 text-xs text-[#9BA8BE]">
              <span>
                [Simulasi] Seluruh harga &amp; aktivasi kartu langsung tersinkron ke state Portal Penghuni &amp; Laporan Pendapatan Admin.
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#2C3347] bg-[#13161F] px-4 py-1.5 font-semibold text-[#F8FAFC] transition-transform active:scale-[0.97] hover:bg-[#1C212E]"
                  onClick={() => onSwitchView && onSwitchView('resident')}
                >
                  <span>Buka Portal Penghuni</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#E2BD45] px-4 py-1.5 font-bold text-[#0F172A] transition-transform active:scale-[0.97] hover:bg-[#edd172]"
                  onClick={() => onSwitchView && onSwitchView('admin')}
                >
                  <span>Kalkulator ROI B2B (Admin)</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ==================== FOOTER ==================== */}
      <footer className="vp-footer">
        <div
          className="vp-between"
          style={{ maxWidth: 1280, margin: '0 auto', flexWrap: 'wrap', gap: 12 }}
        >
          <span>
            © {currentYear} <b>Velora Park Enterprise</b> — Smart Ultrasonic Apartment Parking System.
          </span>
          <div className="vp-row wrap" style={{ gap: 8 }}>
            <button
              type="button"
              className="vp-btn sm"
              onClick={() => onSwitchView && onSwitchView('resident')}
            >
              Portal Penghuni
            </button>
            <button
              type="button"
              className="vp-btn sm"
              onClick={() => onSwitchView && onSwitchView('admin')}
            >
              Admin Control
            </button>
            {onOpenClassic && (
              <button type="button" className="vp-btn sm" onClick={onOpenClassic}>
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
        initialPeriodKey={subModalPeriod}
        initialStep={2}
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
