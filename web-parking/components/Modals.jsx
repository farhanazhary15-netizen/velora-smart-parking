'use client';
import React, { useState, useContext, useEffect } from 'react';
import { ParkingContext, isSameAccessId } from '../context/ParkingContext';
import ParkingMapWrapper from './ParkingMapWrapper';

const TOUR_STEPS = [
  {
    step: 1,
    target: '#home',
    title: '1. Smart Hero & Live Capacity Monitoring',
    desc: 'Halaman utama menyajikan ringkasan kapasitas parkir secara real-time, lengkap dengan dukungan Multi-Preset (Mode Properti Komersial untuk Apartemen/Gedung & Mode Kampus).',
  },
  {
    step: 2,
    target: '#parking',
    title: '2. Real-Time Telemetry & Occupancy Ring',
    desc: 'Memantau total kapasitas, jumlah kendaraan yang sedang parkir (INSIDE), slot kosong, serta persentase keterisian secara presisi.',
  },
  {
    step: 3,
    target: '#navSection',
    title: '3. Spatial 3D Denah & Global Slot Heat Map',
    desc: 'Dilengkapi visualisasi denah 3D, Peta GIS Interaktif 2D (Leaflet Geoman), serta Global Heat Map untuk memantau kepadatan tiap zona (Tower A/B atau FEB/FKS).',
  },
  {
    step: 4,
    target: '#how',
    title: '4. Automated Gate Workflow & Anti-Passback',
    desc: 'Alur masuk otomatis 4 tahap dengan proteksi Anti-Passback (mencegah 1 kartu akses dipakai ganda untuk 2 kendaraan sekaligus).',
  },
  {
    step: 5,
    target: '#home',
    title: '5. Enterprise Control Center & POS Kasir',
    desc: 'Klik "Control Center" atau "Masuk Sistem" (Login: ADMIN / ADMIN atau KORLAP / ICT) untuk mencoba simulasi Tap In/Out, Kasir QRIS, Subscription, dan Booking Slot!',
  },
];

export default function Modals({
  showAdminLogin, closeAdminLogin,
  activeModal, closeModal
}) {
  const {
    data,
    occ,
    loginAdmin,
    brand,
    brandMode,
    setVehicleStatus,
    logActivity,
    showToast,
    checkSubscription,
    getVehicleOrganization,
  } = useContext(ParkingContext);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  // State untuk Map / HeatMap Modal
  const [mapViewTab, setMapViewTab] = useState('heatmap'); // 'heatmap' | 'gis'
  const [selectedZone, setSelectedZone] = useState('A'); // 'A' | 'B'
  const [selectedSlotInfo, setSelectedSlotInfo] = useState(null);

  // State untuk Mobile App Modal (Resident / Student Pass)
  const [appUserKtm, setAppUserKtm] = useState('ICT001');
  const [appTab, setAppTab] = useState('status'); // 'status' | 'qr' | 'history'

  // State untuk Interactive Tour
  const [tourIdx, setTourIdx] = useState(0);

  useEffect(() => {
    if (activeModal === 'heatMap') {
      setMapViewTab('heatmap');
    } else if (activeModal === 'zoneMap') {
      setMapViewTab('gis');
    } else if (activeModal === 'tour') {
      setTourIdx(0);
    }
  }, [activeModal]);

  const handleLogin = (e) => {
    e.preventDefault();
    if (loginAdmin(username, password)) {
      setError('');
      closeAdminLogin();
    } else {
      setError('Kredensial tidak valid. Gunakan ADMIN / ADMIN atau KORLAP / ICT.');
      setPassword('');
    }
  };

  const fillDemoCredentials = (u, p) => {
    setUsername(u);
    setPassword(p);
    setError('');
  };

  // Data untuk Heat Map Grid (32 slot per Zona)
  const insideVehicles = data.vehicles.filter(v => v.status === 'INSIDE');
  const zoneAVehicles = insideVehicles.filter((_, idx) => idx % 2 === 0);
  const zoneBVehicles = insideVehicles.filter((_, idx) => idx % 2 === 1);
  const activeZoneVehicles = selectedZone === 'A' ? zoneAVehicles : zoneBVehicles;
  const zonePrefix = selectedZone === 'A' ? 'A' : 'B';

  const gridSlots = Array.from({ length: 32 }, (_, idx) => {
    const slotCode = `${zonePrefix}-${String(idx + 1).padStart(2, '0')}`;
    const vehicle = activeZoneVehicles[idx] || null;
    return {
      code: slotCode,
      occupied: !!vehicle,
      vehicle,
    };
  });

  // Data untuk Mobile Resident/Student App
  const appVehicle =
    data.vehicles.find(v => isSameAccessId(v.ktm, appUserKtm)) ||
    data.vehicles[0] || {
      ktm: 'ICT001',
      name: 'Mochamad Farhan Azhari',
      plat: 'D 7540 RPX',
      type: 'Motor',
      model: 'KLX 150',
      status: 'OUTSIDE',
    };
  const appSub = checkSubscription(appVehicle?.ktm);
  const appActivities = data.activities.filter(a => isSameAccessId(a.ktm, appVehicle?.ktm));
  const occupiedCount = occ();
  const availableCount = Math.max(0, (data.capacity || 500) - occupiedCount);

  const handleMobileQuickTap = () => {
    if (!appVehicle) return;
    if (appVehicle.status === 'INSIDE') {
      setVehicleStatus(appVehicle.ktm, 'OUTSIDE');
      logActivity(appVehicle.ktm, 'MOBILE TAP OUT', 'SUCCESS');
      showToast(`Mobile Check-Out Berhasil: ${appVehicle.name}`, 'success');
    } else {
      setVehicleStatus(appVehicle.ktm, 'INSIDE');
      logActivity(appVehicle.ktm, 'MOBILE TAP IN', 'SUCCESS');
      showToast(`Mobile Check-In Berhasil: ${appVehicle.name}`, 'success');
    }
  };

  // Navigasi Tur Interaktif
  const currentTour = TOUR_STEPS[tourIdx] || TOUR_STEPS[0];
  const goToTourStep = (nextIdx) => {
    if (nextIdx < 0 || nextIdx >= TOUR_STEPS.length) {
      closeModal();
      return;
    }
    setTourIdx(nextIdx);
    const stepObj = TOUR_STEPS[nextIdx];
    if (stepObj?.target) {
      const el = document.querySelector(stepObj.target);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <>
      {/* ===================================================================== */}
      {/* 1. ADMIN LOGIN MODAL                                                  */}
      {/* ===================================================================== */}
      <div className={`admin-login-overlay ${showAdminLogin ? 'show' : ''}`} aria-hidden={!showAdminLogin}>
        <div className="admin-login-card">
          <button className="login-close" onClick={closeAdminLogin} aria-label="Tutup">×</button>
          <div className="login-brand">
            <img
              src={brand.logo}
              alt={brand.logoAlt}
              style={{ height: brandMode === 'commercial' ? '42px' : 'auto', width: brandMode === 'commercial' ? 'auto' : '130px' }}
            />
          </div>
          <div className="login-kicker">RESTRICTED ACCESS</div>
          <h2 className="reveal show">Admin Control Center</h2>
          <p>{brand.loginSub}</p>

          {/* Quick Demo Credential Buttons */}
          <div style={{
            display: 'flex',
            gap: '8px',
            marginBottom: '14px',
            flexWrap: 'wrap',
          }}>
            <button
              type="button"
              onClick={() => fillDemoCredentials('ADMIN', 'ADMIN')}
              style={{
                flex: 1,
                padding: '7px 10px',
                borderRadius: '8px',
                fontSize: '11px',
                fontWeight: 700,
                background: 'rgba(14, 165, 233, 0.12)',
                border: '1px solid rgba(56, 189, 248, 0.3)',
                color: '#38bdf8',
              }}
            >
              ⚡ Auto-Fill Komersial (ADMIN)
            </button>
            <button
              type="button"
              onClick={() => fillDemoCredentials('KORLAP', 'ICT')}
              style={{
                flex: 1,
                padding: '7px 10px',
                borderRadius: '8px',
                fontSize: '11px',
                fontWeight: 700,
                background: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                color: '#f87171',
              }}
            >
              🎓 Auto-Fill Kampus (KORLAP)
            </button>
          </div>

          <form onSubmit={handleLogin}>
            <label>Username</label>
            <input
              autoComplete="username"
              placeholder="ADMIN atau KORLAP"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <label>Password</label>
            <div className="password-wrap">
              <input
                type="password"
                autoComplete="current-password"
                placeholder="ADMIN atau ICT"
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

      {/* ===================================================================== */}
      {/* 2. PETA ZONASI 2D & GLOBAL HEAT MAP MODAL                             */}
      {/* ===================================================================== */}
      <div className={`admin-login-overlay ${(activeModal === 'zoneMap' || activeModal === 'heatMap') ? 'show' : ''}`} aria-hidden="true">
        <div
          className="login-box"
          style={{
            maxWidth: '1060px',
            width: '94%',
            height: '84vh',
            padding: 0,
            background: '#0a0f1a',
            display: 'flex',
            flexDirection: 'column',
            borderRadius: '20px',
            overflow: 'hidden',
            border: '1px solid rgba(255,255,255,0.12)'
          }}
        >
          {/* Modal Top Header */}
          <div style={{
            padding: '16px 24px',
            background: '#08101b',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            borderBottom: '1px solid rgba(255,255,255,0.08)'
          }}>
            <div>
              <h2 style={{ color: 'white', margin: 0, fontSize: '18px', fontWeight: 800 }}>
                {mapViewTab === 'heatmap'
                  ? `Global Live Slot Heat Map: ${brand.zoneAShort} & ${brand.zoneBShort}`
                  : `Interactive Spatial GIS Map 2D — ${brand.brandName}`}
              </h2>
              <p style={{ color: '#8792a3', fontSize: '12px', margin: '4px 0 0 0' }}>
                {brand.mapModalSub}
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{
                display: 'flex',
                background: 'rgba(255,255,255,0.05)',
                padding: '4px',
                borderRadius: '10px',
                border: '1px solid rgba(255,255,255,0.08)'
              }}>
                <button
                  type="button"
                  onClick={() => setMapViewTab('heatmap')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '7px',
                    fontSize: '12px',
                    fontWeight: 700,
                    border: 'none',
                    background: mapViewTab === 'heatmap' ? '#ef4444' : 'transparent',
                    color: mapViewTab === 'heatmap' ? '#fff' : '#94a3b8'
                  }}
                >
                  🔥 Grid Sensor IoT
                </button>
                <button
                  type="button"
                  onClick={() => setMapViewTab('gis')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '7px',
                    fontSize: '12px',
                    fontWeight: 700,
                    border: 'none',
                    background: mapViewTab === 'gis' ? '#ef4444' : 'transparent',
                    color: mapViewTab === 'gis' ? '#fff' : '#94a3b8'
                  }}
                >
                  🗺️ Peta GIS 2D
                </button>
              </div>

              <button
                className="close-btn"
                style={{ position: 'relative', top: 0, right: 0 }}
                onClick={closeModal}
              >
                ×
              </button>
            </div>
          </div>

          {/* Modal Content Body */}
          <div style={{ flex: 1, position: 'relative', overflowY: 'auto' }}>
            {mapViewTab === 'gis' && (activeModal === 'zoneMap' || activeModal === 'heatMap') && (
              <ParkingMapWrapper />
            )}

            {mapViewTab === 'heatmap' && (
              <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {/* Zone Selector Cards */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
                  {[
                    {
                      id: 'A',
                      name: brand.zoneAName,
                      gate: brand.gateAName,
                      occCount: zoneAVehicles.length,
                      capCount: 32,
                    },
                    {
                      id: 'B',
                      name: brand.zoneBName,
                      gate: brand.gateBName,
                      occCount: zoneBVehicles.length,
                      capCount: 32,
                    },
                  ].map((z) => {
                    const isSelected = selectedZone === z.id;
                    const zPct = Math.min(100, Math.round((z.occCount / z.capCount) * 100));
                    return (
                      <div
                        key={z.id}
                        onClick={() => {
                          setSelectedZone(z.id);
                          setSelectedSlotInfo(null);
                        }}
                        style={{
                          padding: '16px 20px',
                          borderRadius: '14px',
                          cursor: 'pointer',
                          background: isSelected ? 'rgba(239, 68, 68, 0.12)' : 'rgba(255, 255, 255, 0.03)',
                          border: isSelected ? '2px solid #ef4444' : '1px solid rgba(255, 255, 255, 0.08)',
                          transition: 'all 0.2s'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                          <b style={{ color: '#fff', fontSize: '15px' }}>{z.name}</b>
                          <span style={{
                            fontSize: '11px',
                            fontWeight: 800,
                            padding: '3px 8px',
                            borderRadius: '6px',
                            background: zPct >= 80 ? 'rgba(239,68,68,0.2)' : 'rgba(16,185,129,0.2)',
                            color: zPct >= 80 ? '#f87171' : '#34d399'
                          }}>
                            {z.occCount} / {z.capCount} Terisi ({zPct}%)
                          </span>
                        </div>
                        <div style={{ fontSize: '12px', color: '#94a3b8' }}>Akses Utama: {z.gate}</div>
                      </div>
                    );
                  })}
                </div>

                {/* 32-Slot Visual Sensor Grid */}
                <div style={{
                  background: '#08101b',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: '16px',
                  padding: '20px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                      <h4 style={{ color: '#fff', margin: 0, fontSize: '15px' }}>
                        Denah Sensor Slot Real-Time — {selectedZone === 'A' ? brand.zoneAName : brand.zoneBName}
                      </h4>
                      <span style={{ fontSize: '12px', color: '#64748b' }}>
                        Klik pada kotak slot untuk melihat detail kendaraan yang sedang parkir.
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '14px', fontSize: '12px', color: '#cbd5e1' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <i style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#ef4444', display: 'inline-block' }} /> Terisi (INSIDE)
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <i style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#10b981', display: 'inline-block' }} /> Tersedia (EMPTY)
                      </span>
                    </div>
                  </div>

                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(105px, 1fr))',
                    gap: '10px'
                  }}>
                    {gridSlots.map((slot) => (
                      <button
                        key={slot.code}
                        type="button"
                        onClick={() => setSelectedSlotInfo(slot)}
                        style={{
                          padding: '12px 8px',
                          borderRadius: '10px',
                          border: slot.occupied
                            ? '1px solid rgba(239, 68, 68, 0.45)'
                            : '1px solid rgba(16, 185, 129, 0.35)',
                          background: slot.occupied
                            ? 'rgba(239, 68, 68, 0.16)'
                            : 'rgba(16, 185, 129, 0.1)',
                          color: '#fff',
                          textAlign: 'center',
                          transition: 'transform 0.15s'
                        }}
                      >
                        <div style={{ fontSize: '11px', fontWeight: 800, color: slot.occupied ? '#fca5a5' : '#6ee7b7' }}>
                          {slot.code}
                        </div>
                        <div style={{ fontSize: '12px', fontWeight: 700, marginTop: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {slot.occupied ? slot.vehicle.plat : 'KOSONG'}
                        </div>
                        <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '2px' }}>
                          {slot.occupied ? `${slot.vehicle.type} · ${slot.vehicle.ktm}` : 'Siap Pakai'}
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* Detail Slot yang Diklik */}
                  {selectedSlotInfo && (
                    <div style={{
                      marginTop: '18px',
                      padding: '14px 18px',
                      borderRadius: '12px',
                      background: 'rgba(255,255,255,0.04)',
                      border: '1px solid rgba(255,255,255,0.1)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '10px'
                    }}>
                      {selectedSlotInfo.occupied ? (
                        <div>
                          <div style={{ fontSize: '11px', color: '#f87171', fontWeight: 800 }}>
                            SLOT {selectedSlotInfo.code} — TERISI OLEH KENDARAAN:
                          </div>
                          <div style={{ fontSize: '15px', fontWeight: 800, color: '#fff', marginTop: '2px' }}>
                            {selectedSlotInfo.vehicle.name} ({selectedSlotInfo.vehicle.plat})
                          </div>
                          <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                            {brand.idLabel}: <strong style={{ color: '#e2e8f0' }}>{selectedSlotInfo.vehicle.ktm}</strong> · Kendaraan: {selectedSlotInfo.vehicle.type} ({selectedSlotInfo.vehicle.model}) · {getVehicleOrganization(selectedSlotInfo.vehicle)}
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div style={{ fontSize: '11px', color: '#34d399', fontWeight: 800 }}>
                            SLOT {selectedSlotInfo.code} — TERSEDIA
                          </div>
                          <div style={{ fontSize: '13px', color: '#cbd5e1', marginTop: '2px' }}>
                            Sensor ultrasonik tidak mendeteksi objek. Slot ini siap digunakan atau dipesan melalui menu Booking Slot.
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 3. RESIDENT / STUDENT MOBILE APP MODAL (DINAMIS DENGAN BOTTOM NAV)    */}
      {/* ===================================================================== */}
      <div className={`admin-login-overlay ${activeModal === 'studentApp' ? 'show' : ''}`} aria-hidden="true">
        <div
          className="login-box"
          style={{
            maxWidth: '380px',
            width: '92%',
            height: '650px',
            padding: 0,
            background: '#f8fafc',
            overflow: 'hidden',
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            borderRadius: '28px',
            boxShadow: '0 30px 90px rgba(0,0,0,0.75)',
            border: '4px solid #1e293b'
          }}
        >
          {/* App Top Bar */}
          <div style={{ background: 'linear-gradient(135deg, #d71920, #991b1b)', padding: '18px 20px', color: 'white' }}>
            <button className="close-btn" style={{ color: 'white', top: '14px', right: '16px' }} onClick={closeModal}>×</button>
            <div style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '0.12em', opacity: 0.9, marginBottom: '4px' }}>
              {brand.appModalHeaderSub}
            </div>
            <h2 style={{ color: 'white', fontSize: '19px', margin: 0, fontWeight: 800 }}>{brand.appModalTitle}</h2>

            {/* User Switcher Dropdown inside Mobile App */}
            <div style={{ marginTop: '10px' }}>
              <select
                value={appVehicle?.ktm || 'ICT001'}
                onChange={(e) => setAppUserKtm(e.target.value)}
                style={{
                  width: '100%',
                  padding: '6px 10px',
                  borderRadius: '8px',
                  border: '1px solid rgba(255,255,255,0.25)',
                  background: 'rgba(0,0,0,0.25)',
                  color: '#fff',
                  fontSize: '12px',
                  fontWeight: 600
                }}
              >
                {data.vehicles.slice(0, 15).map(v => (
                  <option key={v.ktm} value={v.ktm} style={{ color: '#0f172a' }}>
                    {v.ktm} — {v.name} ({v.plat})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* App Body Content */}
          <div style={{ flex: 1, padding: '16px 18px', color: '#1e293b', overflowY: 'auto' }}>
            {appTab === 'status' && (
              <>
                <div style={{ background: 'white', borderRadius: '16px', padding: '16px', boxShadow: '0 4px 15px rgba(0,0,0,0.05)', textAlign: 'center' }}>
                  <div style={{
                    width: '54px',
                    height: '54px',
                    borderRadius: '50%',
                    background: '#fee2e2',
                    margin: '0 auto 10px',
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: '20px',
                    fontWeight: 800,
                    color: '#dc2626'
                  }}>
                    {appVehicle.name.substring(0, 2).toUpperCase()}
                  </div>
                  <h3 style={{ margin: '0 0 2px 0', fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                    {appVehicle.name}
                  </h3>
                  <p style={{ margin: 0, fontSize: '11px', color: '#64748b' }}>
                    {getVehicleOrganization(appVehicle)}
                  </p>
                  <div style={{ marginTop: '6px', display: 'inline-block', padding: '3px 10px', borderRadius: '999px', background: '#f1f5f9', fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                    {appVehicle.type}: {appVehicle.plat} ({appVehicle.model})
                  </div>

                  {/* Live Status Box */}
                  <div style={{
                    marginTop: '14px',
                    padding: '12px',
                    background: appVehicle.status === 'INSIDE' ? '#ecfdf5' : '#f8fafc',
                    border: appVehicle.status === 'INSIDE' ? '1px solid #a7f3d0' : '1px solid #e2e8f0',
                    borderRadius: '12px'
                  }}>
                    <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '2px' }}>Status Kendaraan Saat Ini</div>
                    <div style={{
                      fontSize: '18px',
                      fontWeight: 900,
                      color: appVehicle.status === 'INSIDE' ? '#059669' : '#475569'
                    }}>
                      ● {appVehicle.status === 'INSIDE' ? 'TERPARKIR (INSIDE)' : 'DI LUAR (OUTSIDE)'}
                    </div>
                    {appSub && (
                      <div style={{ fontSize: '11px', color: '#d97706', fontWeight: 700, marginTop: '4px' }}>
                        🛡️ Member Aktif ({appSub.paket}) · Bebas Biaya
                      </div>
                    )}
                  </div>
                </div>

                {/* Live Quota Mini Card */}
                <div style={{
                  marginTop: '12px',
                  background: 'white',
                  borderRadius: '14px',
                  padding: '12px 14px',
                  boxShadow: '0 4px 15px rgba(0,0,0,0.04)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}>
                  <div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>Sisa Kuota Gedung Live</div>
                    <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>{availableCount} Slot Kosong</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAppTab('qr')}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: 'none',
                      background: '#dc2626',
                      color: '#fff',
                      fontSize: '11px',
                      fontWeight: 700
                    }}
                  >
                    Buka QR Akses →
                  </button>
                </div>
              </>
            )}

            {appTab === 'qr' && (
              <div style={{ background: 'white', borderRadius: '16px', padding: '18px', boxShadow: '0 4px 15px rgba(0,0,0,0.05)', textAlign: 'center' }}>
                <div style={{ fontSize: '11px', fontWeight: 800, color: '#dc2626', letterSpacing: '0.08em' }}>
                  DYNAMIC GATE PASS
                </div>
                <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>
                  {appVehicle.name}
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '12px' }}>
                  {brand.idLabel}: <strong>{appVehicle.ktm}</strong> · {appVehicle.plat}
                </div>

                <div style={{
                  padding: '12px',
                  border: '2px dashed #cbd5e1',
                  borderRadius: '14px',
                  display: 'inline-block',
                  background: '#fff'
                }}>
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=NEXPARK_PASS_${appVehicle.ktm}_${appVehicle.plat}`}
                    alt="QR Pass"
                    style={{ width: '150px', height: '150px', display: 'block' }}
                  />
                </div>

                <p style={{ fontSize: '11px', color: '#64748b', margin: '10px 0 14px' }}>
                  Arahkan QR Code ini ke pemindai optik di {brand.gateAName} atau klik tombol simulasi di bawah:
                </p>

                <button
                  type="button"
                  onClick={handleMobileQuickTap}
                  style={{
                    width: '100%',
                    padding: '12px',
                    borderRadius: '10px',
                    border: 'none',
                    background: appVehicle.status === 'INSIDE' ? '#ef4444' : '#10b981',
                    color: '#fff',
                    fontSize: '12px',
                    fontWeight: 800,
                    cursor: 'pointer'
                  }}
                >
                  {appVehicle.status === 'INSIDE' ? '◀ Simulasi Tap Out dari HP' : '▶ Simulasi Tap In dari HP'}
                </button>
              </div>
            )}

            {appTab === 'history' && (
              <div style={{ background: 'white', borderRadius: '16px', padding: '16px', boxShadow: '0 4px 15px rgba(0,0,0,0.05)' }}>
                <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', color: '#0f172a' }}>Riwayat Akses Gerbang</h4>
                {appActivities.length === 0 ? (
                  <p style={{ fontSize: '12px', color: '#64748b', textAlign: 'center', padding: '20px 0' }}>
                    Belum ada aktivitas tercatat untuk ID {appVehicle.ktm}.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {appActivities.slice(0, 8).map((act, idx) => (
                      <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', background: '#f8fafc', borderRadius: '8px', fontSize: '12px' }}>
                        <div>
                          <strong style={{ color: '#0f172a' }}>{act.action}</strong>
                          <div style={{ fontSize: '10px', color: '#64748b' }}>{act.time}</div>
                        </div>
                        <span style={{
                          padding: '2px 8px',
                          borderRadius: '6px',
                          fontSize: '10px',
                          fontWeight: 700,
                          background: act.status === 'SUCCESS' ? '#dcfce7' : '#fee2e2',
                          color: act.status === 'SUCCESS' ? '#15803d' : '#b91c1c'
                        }}>
                          {act.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom Navigation Bar */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            background: '#ffffff',
            borderTop: '1px solid #e2e8f0',
            padding: '8px 6px'
          }}>
            {[
              { id: 'status', icon: '🏠', label: 'Status' },
              { id: 'qr', icon: '📱', label: 'QR Pass' },
              { id: 'history', icon: '🕒', label: 'Riwayat' }
            ].map(t => (
              <button
                key={t.id}
                type="button"
                onClick={() => setAppTab(t.id)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '2px',
                  fontSize: '11px',
                  fontWeight: appTab === t.id ? 800 : 600,
                  color: appTab === t.id ? '#dc2626' : '#64748b'
                }}
              >
                <span style={{ fontSize: '16px' }}>{t.icon}</span>
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 4. INTERACTIVE 5-STEP TOUR GUIDE OVERLAY                              */}
      {/* ===================================================================== */}
      <div className={`tour-overlay ${activeModal === 'tour' ? 'show' : ''}`} id="tourOverlay">
        <div className="tour-box" style={{ maxWidth: '420px' }}>
          <button className="close-btn" onClick={closeModal}>×</button>
          <div style={{ fontSize: '11px', fontWeight: 800, color: '#ef4444', letterSpacing: '0.08em', marginBottom: '4px' }}>
            INTERACTIVE PRODUCT TOUR · LANGKAH {tourIdx + 1} / {TOUR_STEPS.length}
          </div>
          <h4 style={{ marginBottom: '8px' }}>{currentTour.title}</h4>
          <p style={{ fontSize: '13px', lineHeight: 1.6, color: '#cbd5e1' }}>{currentTour.desc}</p>

          {/* Progress Dots */}
          <div style={{ display: 'flex', gap: '6px', margin: '14px 0' }}>
            {TOUR_STEPS.map((_, i) => (
              <span
                key={i}
                style={{
                  flex: 1,
                  height: '4px',
                  borderRadius: '999px',
                  background: i <= tourIdx ? '#ef4444' : 'rgba(255,255,255,0.15)'
                }}
              />
            ))}
          </div>

          <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
            {tourIdx > 0 && (
              <button
                type="button"
                className="btn text-white"
                onClick={() => goToTourStep(tourIdx - 1)}
                style={{ flex: 1, padding: '10px' }}
              >
                ← Sebelumnya
              </button>
            )}
            <button
              type="button"
              className="btn primary text-white"
              onClick={() => {
                if (tourIdx + 1 < TOUR_STEPS.length) {
                  goToTourStep(tourIdx + 1);
                } else {
                  closeModal();
                }
              }}
              style={{ flex: 2, padding: '10px' }}
            >
              {tourIdx + 1 < TOUR_STEPS.length ? 'Langkah Berikutnya →' : '✓ Selesai Tur'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
