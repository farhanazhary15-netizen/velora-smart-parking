'use client';
import React, { useState, useContext } from 'react';
import Navbar from '../components/Navbar';
import HeroSection from '../components/HeroSection';
import LiveStats from '../components/LiveStats';
import CampusNavigation from '../components/CampusNavigation';
import HowItWorks from '../components/HowItWorks';
import AdminDashboard from '../components/AdminDashboard';
import Modals from '../components/Modals';
import LiveTicker from '../components/LiveTicker';
import { ParkingProvider, ParkingContext } from '../context/ParkingContext';

function MainLayout() {
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [activeModal, setActiveModal] = useState(null);
  const { isAdmin } = useContext(ParkingContext);

  const toggleLightMode = () => {
    document.body.classList.toggle('light-mode');
  };

  return (
    <>
      {/* Jika BUKAN admin, tampilkan UI Publik */}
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

      {/* Jika ADMIN, tampilkan Dashboard (UI Publik otomatis hilang) */}
      <AdminDashboard />

      {/* Ticker dan Modals selalu tersedia */}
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

export default function Home() {
  return (
    <ParkingProvider>
      <MainLayout />
    </ParkingProvider>
  );
}
