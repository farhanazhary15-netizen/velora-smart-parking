'use client';
import React, { useState, useContext } from 'react';
import { ParkingContext } from '../context/ParkingContext';
import ParkingMapWrapper from './ParkingMapWrapper';

export default function Modals({
  showAdminLogin, closeAdminLogin,
  activeModal, closeModal
}) {
  const { loginAdmin } = useContext(ParkingContext);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLogin = (e) => {
    e.preventDefault();
    if (loginAdmin(username, password)) {
      closeAdminLogin();
    } else {
      setError('Username atau password salah.');
      setPassword('');
    }
  };

  return (
    <>
      {/* ADMIN LOGIN MODAL */}
      <div className={`admin-login-overlay ${showAdminLogin ? 'show' : ''}`} aria-hidden={!showAdminLogin}>
        <div className="admin-login-card">
          <button className="login-close" onClick={closeAdminLogin} aria-label="Tutup">×</button>
          <div className="login-brand">
            <img src="/assets/logo-telu.png" alt="Telkom University" />
          </div>
          <div className="login-kicker">RESTRICTED ACCESS</div>
          <h2 className="reveal show">Admin Control Center</h2>
          <p>Masuk menggunakan akun pengelola Smart Parking Tel-U.</p>
          <form onSubmit={handleLogin}>
            <label>Username</label>
            <input
              autoComplete="username"
              placeholder="Masukkan username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <label>Password</label>
            <div className="password-wrap">
              <input
                type="password"
                autoComplete="current-password"
                placeholder="Masukkan password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error && <div style={{ color: '#ff5960', fontSize: '13px', marginTop: '10px' }}>{error}</div>}
            <button type="submit" className="login-submit">Authenticate</button>
          </form>
        </div>
      </div>

      {/* PETA ZONASI & GLOBAL HEAT MAP (LEAFLET INTERACTIVE MAP) */}
      <div className={`admin-login-overlay ${(activeModal === 'zoneMap' || activeModal === 'heatMap') ? 'show' : ''}`} aria-hidden="true">
        <div className="login-box" style={{ maxWidth: '1000px', width: '90%', height: '80vh', padding: 0, background: '#0a0f1a', display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '15px 25px', background: '#08101b', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
            <div>
              <h2 style={{ color: 'white', margin: 0, fontSize: '18px' }}>
                {activeModal === 'heatMap' ? 'Global Heat Map: FEB & FKS' : 'Interactive Parking Map 2D'}
              </h2>
              <p style={{ color: '#8792a3', fontSize: '12px', margin: '4px 0 0 0' }}>
                Visualisasi spasial area parkir Fakultas Ekonomi Bisnis.
              </p>
            </div>
            <button className="close-btn" style={{ position: 'relative', top: 0, right: 0 }} onClick={closeModal}>×</button>
          </div>
          <div style={{ flex: 1, position: 'relative' }}>
              {(activeModal === 'zoneMap' || activeModal === 'heatMap') && <ParkingMapWrapper />}
            </div>
        </div>
      </div>

      {/* STUDENT APP MODAL */}
      <div className={`admin-login-overlay ${activeModal === 'studentApp' ? 'show' : ''}`} aria-hidden="true">
        <div className="login-box" style={{ maxWidth: '360px', height: '600px', padding: 0, background: '#f8fafc', overflow: 'hidden', position: 'relative', display: 'flex', flexDirection: 'column' }}>
          <div style={{ background: '#d71920', padding: '20px', color: 'white' }}>
            <button className="close-btn" style={{ color: 'white', top: '15px' }} onClick={closeModal}>×</button>
            <div style={{ fontSize: '11px', opacity: 0.8, marginBottom: '5px' }}>SMART PARKING APP</div>
            <h2 style={{ color: 'white', fontSize: '20px', margin: 0 }}>Telkom University</h2>
          </div>
          <div style={{ flex: 1, padding: '20px', color: '#1e293b' }}>
            <div style={{ background: 'white', borderRadius: '12px', padding: '20px', boxShadow: '0 4px 15px rgba(0,0,0,0.05)', textAlign: 'center' }}>
              <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: '#e2e8f0', margin: '0 auto 15px', display: 'grid', placeItems: 'center', fontSize: '24px', fontWeight: 'bold', color: '#64748b' }}>
                MA
              </div>
              <h3 style={{ margin: '0 0 5px 0', fontSize: '18px' }}>Mahasiswa Aktif</h3>
              <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>KTM: ICT01</p>
              
              <div style={{ marginTop: '20px', padding: '15px', background: '#f1f5f9', borderRadius: '8px' }}>
                <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '5px' }}>Status Parkir Saat Ini</div>
                <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#10b981' }}>OUTSIDE</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* TOUR GUIDE OVERLAY */}
      <div className={`tour-overlay ${activeModal === 'tour' ? 'show' : ''}`} id="tourOverlay">
        <div className="tour-box">
          <button className="close-btn" onClick={closeModal}>×</button>
          <h4>Tur Interaktif</h4>
          <p>Anda sedang berada dalam mode tur. Ikuti petunjuk untuk memahami fitur-fitur yang ada.</p>
          <button className="btn primary" onClick={closeModal} style={{ marginTop: '15px', width: '100%' }}>Selesai Tur</button>
        </div>
      </div>
    </>
  );
}
