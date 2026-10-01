'use client';
import React, { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import HeroSection from '../components/HeroSection';
import LiveStats from '../components/LiveStats';
import HowItWorks from '../components/HowItWorks';
import AdminDashboard from '../components/AdminDashboard';
import Modals from '../components/Modals';
import LiveTicker from '../components/LiveTicker';
import { ParkingProvider } from '../context/ParkingContext';

export default function Home() {
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [activeModal, setActiveModal] = useState(null); // 'zoneMap', 'heatMap', 'studentApp', 'tour'

  const toggleLightMode = () => {
    document.body.classList.toggle('light-mode');
  };

  return (
    <ParkingProvider>
      <Navbar 
        openAdminLogin={() => setShowAdminLogin(true)}
        openModal={setActiveModal}
        toggleLightMode={toggleLightMode}
      />
      
      <HeroSection openAdminLogin={() => setShowAdminLogin(true)} />
      
      <LiveStats />
      
      <HowItWorks />
      
      <AdminDashboard />
      
      <LiveTicker />

      <Modals 
        showAdminLogin={showAdminLogin}
        closeAdminLogin={() => setShowAdminLogin(false)}
        activeModal={activeModal}
        closeModal={() => setActiveModal(null)}
      />
    </ParkingProvider>
  );
}
