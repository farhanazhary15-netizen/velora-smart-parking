'use client';
import React, { useState, useContext, useEffect } from 'react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, Monitor, Smartphone, Tablet } from 'lucide-react';
import Navbar from '../components/Navbar';
import HeroSection from '../components/HeroSection';
import LiveStats from '../components/LiveStats';
import CampusNavigation from '../components/CampusNavigation';
import HowItWorks from '../components/HowItWorks';
import AdminDashboard from '../components/AdminDashboard';
import Modals from '../components/Modals';
import LiveTicker from '../components/LiveTicker';
import { ParkingProvider, ParkingContext } from '../context/ParkingContext';

import { useVelora, useNow, useEngine } from '../lib/velora/store';
import { getAdminSession } from '../lib/velora/security';
import { Loading, Toaster } from '../components/velora/ui';
import { AdminPinGateModal } from '../components/velora/SmartServices';
import LandingPage from '../components/velora/LandingPage';
import ResidentPortal from '../components/velora/ResidentPortal';
import AdminPortal from '../components/velora/AdminPortal';

function ClassicLayout({ onBackToVelora }) {
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [activeModal, setActiveModal] = useState(null);
  const { isAdmin } = useContext(ParkingContext);

  const toggleLightMode = () => {
    document.body.classList.toggle('light-mode');
  };

  return (
    <>
      <div
        style={{
          position: 'fixed',
          bottom: 18,
          left: 18,
          zIndex: 9999,
        }}
      >
        <button
          onClick={onBackToVelora}
          className="inline-flex items-center gap-2"
          style={{
            background: 'linear-gradient(180deg, #e2bd45, #c9a227)',
            color: '#0f172a',
            border: 0,
            padding: '10px 18px',
            borderRadius: 999,
            fontWeight: 700,
            fontSize: 13,
            boxShadow: '0 10px 30px rgba(0,0,0,0.4)',
            cursor: 'pointer',
          }}
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Kembali ke Velora Park (New White UI)</span>
        </button>
      </div>

      {!isAdmin && (
        <>
          <Navbar
            openAdminLogin={() => setShowAdminLogin(true)}
            openModal={setActiveModal}
            toggleLightMode={toggleLightMode}
          />
          <HeroSection openAdminLogin={() => setShowAdminLogin(true)} />
          <LiveStats />
          <CampusNavigation
            openModal={setActiveModal}
            openAdminLogin={() => setShowAdminLogin(true)}
            toggleLightMode={toggleLightMode}
          />
          <HowItWorks />
        </>
      )}

      <AdminDashboard />
      <LiveTicker />
      <Modals
        showAdminLogin={showAdminLogin}
        closeAdminLogin={() => setShowAdminLogin(false)}
        activeModal={activeModal}
        closeModal={() => setActiveModal(null)}
      />
    </>
  );
}

export default function Home({ initialView = 'landing' }) {
  useEngine();
  const state = useVelora();
  const now = useNow(1000);
  const shouldReduceMotion = useReducedMotion();
  const [view, setView] = useState(initialView === 'admin' ? 'landing' : initialView);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [deviceMode, setDeviceMode] = useState('auto'); // 'auto' | 'tablet' | 'android' | 'ios'

  const handleSwitchView = (targetView) => {
    if (targetView === 'admin') {
      if (getAdminSession()) {
        setView('admin');
      } else {
        setPinModalOpen(true);
      }
    } else {
      setView(targetView);
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const v = params.get('view') || initialView;
    const timer = window.setTimeout(() => {
      if (v === 'admin') {
        if (getAdminSession()) setView('admin');
        else setPinModalOpen(true);
      } else if (v === 'resident' || v === 'landing' || v === 'classic') {
        setView(v);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialView]);

  if (view === 'classic') {
    return (
      <MotionConfig reducedMotion="user">
        <ParkingProvider>
          <ClassicLayout onBackToVelora={() => setView('landing')} />
        </ParkingProvider>
      </MotionConfig>
    );
  }

  if (!state) {
    return (
      <MotionConfig reducedMotion="user">
        <Loading />
      </MotionConfig>
    );
  }

  const content = (
    <AnimatePresence mode="wait">
      <motion.div
        key={view}
        initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
        transition={
          shouldReduceMotion
            ? { duration: 0 }
            : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
        }
      >
        {view === 'landing' && (
          <LandingPage
            state={state}
            now={now}
            onSwitchView={handleSwitchView}
            onOpenClassic={() => setView('classic')}
          />
        )}
        {view === 'resident' && (
          <ResidentPortal
            state={state}
            now={now}
            onSwitchView={handleSwitchView}
          />
        )}
        {view === 'admin' && (
          <AdminPortal
            state={state}
            now={now}
            onSwitchView={handleSwitchView}
          />
        )}
      </motion.div>
    </AnimatePresence>
  );

  const deviceOptions = [
    { id: 'auto', label: 'Laptop/Auto', Icon: Monitor },
    { id: 'tablet', label: 'Tab/iPad', Icon: Tablet },
    { id: 'android', label: 'Android', Icon: Smartphone },
    { id: 'ios', label: 'iOS', Icon: Smartphone },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div className="vp-root">
        {deviceMode === 'auto' ? (
          content
        ) : (
          <div className="vp-frame-stage">
            <div className={`vp-frame-device ${deviceMode}`}>
              <div className="vp-frame-notch">
                <span>9:41</span>
                <span>
                  {deviceMode === 'ios'
                    ? 'iOS • iPhone 16 Pro (393px)'
                    : deviceMode === 'android'
                    ? 'Android • Pixel / Galaxy (412px)'
                    : 'Tablet • iPad Air (820px)'}
                </span>
                <span>5G • 100%</span>
              </div>
              {content}
            </div>
          </div>
        )}

        {/* Floating Device Viewport Switcher (Untuk Demo Multi-Device di Laptop) */}
        <div className="vp-device-switcher" role="group" aria-label="Pratinjau Responsif Perangkat">
          <span className="inline-flex items-center gap-1" style={{ padding: '0 6px', opacity: 0.85 }}>
            <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Layar:</span>
          </span>
          {deviceOptions.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className={`inline-flex items-center gap-1 ${deviceMode === id ? 'active' : ''}`}
              onClick={() => setDeviceMode(id)}
            >
              <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <AdminPinGateModal
          open={pinModalOpen}
          onSuccess={() => {
            setPinModalOpen(false);
            setView('admin');
          }}
          onCancel={() => setPinModalOpen(false)}
        />
        <Toaster />
      </div>
    </MotionConfig>
  );
}
