'use client';
import React, { useState, useContext } from 'react';
import { ParkingContext } from '../context/ParkingContext';

export default function AdminDashboard() {
  const { data, occ, isAdmin, logoutAdmin, logActivity, setData } = useContext(ParkingContext);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [ktmInput, setKtmInput] = useState('');
  
  if (!isAdmin) return null;

  const occupied = occ();
  const capacity = data.capacity || 500;
  const available = Math.max(0, capacity - occupied);

  const handleTapIn = () => {
    if (!ktmInput) return alert('Masukkan ID KTM');
    const v = data.vehicles.find(v => v.ktm.toLowerCase() === ktmInput.toLowerCase());
    if (!v) return alert('KTM tidak terdaftar');
    if (v.status === 'INSIDE') return alert('Masih di dalam parkir');
    if (occupied >= capacity) return alert('Parkir Penuh');
    
    v.status = 'INSIDE';
    logActivity(v.ktm, 'TAP IN', 'SUCCESS');
    setKtmInput('');
  };

  const handleTapOut = () => {
    if (!ktmInput) return alert('Masukkan ID KTM');
    const v = data.vehicles.find(v => v.ktm.toLowerCase() === ktmInput.toLowerCase());
    if (!v) return alert('KTM tidak terdaftar');
    if (v.status !== 'INSIDE') return alert('Tidak di dalam parkir');
    
    v.status = 'OUTSIDE';
    logActivity(v.ktm, 'TAP OUT', 'SUCCESS');
    setKtmInput('');
  };

  return (
    <section className="section dashboard-wrap admin-dashboard admin-session" style={{ display: 'block' }}>
      <div className="section-head reveal show">
        <div className="kicker">ADMIN / SMART CONTROL CENTER</div>
        <h2 className="reveal show">Control center.</h2>
        <p>Panel pengelolaan Smart Parking Tel-U.</p>
      </div>
      <div className="dashboard reveal show">
        
        {/* SIDEBAR */}
        <aside className="side">
          <div className="side-logo">
            <img src="/assets/logo-telu.png" alt="Telkom University" />
          </div>
          <div className="menu-title">Menu</div>
          <div className="menu">
            <button className={activeTab === 'dashboard' ? 'active' : ''} onClick={() => setActiveTab('dashboard')}>
              📊 Dashboard
            </button>
            <button className={activeTab === 'vehicle' ? 'active' : ''} onClick={() => setActiveTab('vehicle')}>
              🚗 Kendaraan
            </button>
            <button className={activeTab === 'settings' ? 'active' : ''} onClick={() => setActiveTab('settings')}>
              ⚙️ Pengaturan
            </button>
          </div>
          <div style={{ marginTop: 'auto', padding: '20px' }}>
            <div className="menu-title">Sesi Aktif</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div className="admin">👨‍💻 Admin — KORLAP</div>
              <button className="logout-btn" onClick={logoutAdmin}>Keluar</button>
            </div>
          </div>
        </aside>
        
        {/* CONTENT */}
        <main className="content">
          <div className="content-head">
            <div>
              <h3>{activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}</h3>
              <p>Smart Parking System - Telkom University</p>
            </div>
          </div>

          {activeTab === 'dashboard' && (
            <div id="dashDashboard">
              <div className="kpis">
                <div className="kpi">
                  <span>Total Kapasitas</span><b>{capacity}</b>
                </div>
                <div className="kpi">
                  <span>Sedang Parkir</span><b>{occupied}</b>
                </div>
                <div className="kpi">
                  <span>Slot Tersedia</span><b>{available}</b>
                </div>
                <div className="kpi">
                  <span>Kendaraan Terdaftar</span><b>{data.vehicles.length}</b>
                </div>
              </div>
              <div className="dash-grid">
                <div className="panel access">
                  <h4>Parking Access</h4>
                  <p style={{ fontSize: '11px', color: '#7e8a9d', marginBottom: '10px' }}>
                    Tap / Masukkan ID KTM
                  </p>
                  <input
                    id="ktmInput"
                    placeholder="Contoh: ICT01"
                    value={ktmInput}
                    onChange={(e) => setKtmInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleTapIn()}
                  />
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button className="btn primary" style={{ flex: 1 }} onClick={handleTapIn}>
                      TAP IN
                    </button>
                    <button className="btn" style={{ flex: 1 }} onClick={handleTapOut}>
                      TAP OUT
                    </button>
                  </div>
                  <div className="gate-status">
                    <span className="gate-icon">🚧</span>
                    <span id="gateText">● SIAP MENERIMA AKSES</span>
                  </div>
                </div>
                
                <div className="panel">
                  <h4>Aktivitas Terbaru</h4>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Waktu</th>
                          <th>KTM</th>
                          <th>Aksi</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.activities.slice(0, 6).map((act, i) => (
                          <tr key={i}>
                            <td>{act.time}</td>
                            <td>{act.ktm}</td>
                            <td>{act.action}</td>
                            <td><span className="badge">{act.status}</span></td>
                          </tr>
                        ))}
                        {data.activities.length === 0 && (
                          <tr><td colSpan="4" style={{ color: '#718096', textAlign: 'center' }}>Belum ada aktivitas.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'vehicle' && (
            <div id="dashVehicle">
              <div className="panel" style={{ padding: '0' }}>
                <div style={{ padding: '24px 24px 16px 24px', borderBottom: '1px solid #e2e8f0' }}>
                  <h4>Data Kendaraan Aktif</h4>
                  <p style={{ color: '#8792a3', fontSize: '13px' }}>
                    Daftar mahasiswa dan kendaraan yang terintegrasi KTM.
                  </p>
                </div>
                <div className="table-wrap" style={{ maxHeight: '500px', overflowY: 'auto' }}>
                  <table className="v-table">
                    <thead>
                      <tr>
                        <th>ID KTM</th>
                        <th>Nama</th>
                        <th>Plat Nomor</th>
                        <th>Kendaraan</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.vehicles.map((v, i) => (
                        <tr key={i}>
                          <td>{v.ktm}</td>
                          <td>{v.name}</td>
                          <td>{v.plat}</td>
                          <td>{v.type}</td>
                          <td>
                            <span className="badge" style={{ color: v.status === 'INSIDE' ? '#ff6269' : '#53e49b' }}>
                              {v.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div id="dashSettings">
              <div className="panel">
                <h4>Pengaturan Sistem</h4>
                <div style={{ marginTop: '20px' }}>
                  <label>Kapasitas Maksimal Parkir</label>
                  <input
                    type="number"
                    defaultValue={capacity}
                    id="capacityInput"
                    style={{ width: '100%', maxWidth: '300px' }}
                    onChange={(e) => {
                      const newCap = Number(e.target.value);
                      if(newCap >= occupied) {
                        setData({ ...data, capacity: newCap });
                      }
                    }}
                  />
                  <p style={{ fontSize: '11px', color: '#8792a3', marginTop: '6px' }}>
                    Tentukan jumlah maksimal kendaraan yang dapat parkir secara bersamaan.
                  </p>
                </div>
              </div>
            </div>
          )}

        </main>
      </div>
    </section>
  );
}
