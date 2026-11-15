'use client';
import React, { useState, useContext, useEffect } from 'react';
import { ParkingContext } from '../context/ParkingContext';
import TabSubscription from './TabSubscription';
import TabBooking from './TabBooking';
import TabQrScanner from './TabQrScanner';
import BillingModal from './BillingModal';

export default function AdminDashboard() {
  const {
    data,
    occ,
    isAdmin,
    logoutAdmin,
    logActivity,
    findVehicle,
    setData,
    toast,
    showToast,
    setVehicleStatus,
    checkSubscription,
    checkActiveBooking,
    calculateBilling,
    exportToCSV,
    brand,
    brandMode,
    setBrandMode,
    toggleBrandMode,
    customBrandName,
    setCustomBrandName,
    getVehicleOrganization,
  } = useContext(ParkingContext);

  const [activeTab, setActiveTab] = useState('dashboard');
  const [ktmInput, setKtmInput] = useState('');
  const [maintenance, setMaintenance] = useState({});
  const [studentModeKtm, setStudentModeKtm] = useState('ICT001');
  const [gateStatusText, setGateStatusText] = useState('● SIAP MENERIMA AKSES');
  const [gateOpen, setGateOpen] = useState(false);
  const [activeBilling, setActiveBilling] = useState(null);
  const [brandNameDraft, setBrandNameDraft] = useState('');

  // Hydrate maintenance state & custom brand input
  useEffect(() => {
    try {
      setMaintenance(JSON.parse(localStorage.getItem('spMaintenance') || '{}'));
    } catch(e) {}
  }, []);

  useEffect(() => {
    setBrandNameDraft(customBrandName || '');
  }, [customBrandName]);

  const saveMaintenance = (newState) => {
    setMaintenance(newState);
    localStorage.setItem('spMaintenance', JSON.stringify(newState));
  };

  if (!isAdmin) return null;

  const occupied = occ();
  const capacity = data.capacity || 500;
  const available = Math.max(0, capacity - occupied);
  const pct = capacity ? (occupied / capacity) * 100 : 0;

  // Derived Stats
  const successActs = data.activities.filter(a => a.status === 'SUCCESS');
  const ins = successActs.filter(a => a.action.includes('TAP IN')).length;
  const outs = successActs.filter(a => a.action.includes('TAP OUT')).length;
  const failed = data.activities.filter(a => a.status !== 'SUCCESS').length;
  const totalActs = successActs.length + failed;
  const successRate = totalActs ? Math.round((successActs.length / totalActs) * 100) : 100;

  const gateAKey = 'Gate A (Entry)';
  const gateBKey = 'Gate B (Exit)';

  // Animate Barrier Gate
  const triggerGate = (text) => {
    setGateStatusText(text);
    setGateOpen(true);
    setTimeout(() => {
      setGateStatusText('● SIAP MENERIMA AKSES');
      setGateOpen(false);
    }, 3200);
  };

  const handleTapIn = () => {
    if (!ktmInput.trim()) {
      return showToast(`Masukkan ${brand.idLabel} atau Plat Nomor terlebih dahulu!`, 'error');
    }

    if (maintenance[gateAKey] || maintenance['Gate A (Masuk FEB)']) {
      return showToast(`Akses Ditolak: ${brand.gateAName} sedang dalam masa maintenance!`, 'error');
    }

    const v = findVehicle(ktmInput.trim());
    if (!v) {
      logActivity(ktmInput.trim().toUpperCase(), 'TAP IN', 'FAILED');
      return showToast(`ID / Plat "${ktmInput}" tidak terdaftar dalam sistem!`, 'error');
    }

    if (v.status === 'INSIDE') {
      logActivity(v.ktm, 'TAP IN [ANTI-PASSBACK]', 'FAILED');
      return showToast(`Anti-Passback: ${v.name} (${v.ktm}) sudah tercatat di dalam parkir!`, 'warn');
    }

    if (occupied >= capacity) {
      logActivity(v.ktm, 'TAP IN', 'FAILED');
      return showToast('Akses Ditolak: Kapasitas Parkir Sudah Penuh!', 'error');
    }

    const sub = checkSubscription(v.ktm);
    const bk = checkActiveBooking(v.ktm);

    setVehicleStatus(v.ktm, 'INSIDE');
    logActivity(v.ktm, 'TAP IN', 'SUCCESS');
    triggerGate('● GATE MASUK TERBUKA');

    if (sub) {
      showToast(`TAP IN Berhasil: ${v.name} (Member ${sub.paket} — Bebas Biaya)`, 'success');
    } else if (bk) {
      showToast(`TAP IN Berhasil: ${v.name} (Reservasi Slot ${bk.slot})`, 'success');
    } else {
      showToast(`TAP IN Berhasil — Selamat Datang, ${v.name} (${v.plat})!`, 'success');
    }

    setKtmInput('');
  };

  const handleTapOut = () => {
    if (!ktmInput.trim()) {
      return showToast(`Masukkan ${brand.idLabel} atau Plat Nomor terlebih dahulu!`, 'error');
    }

    if (maintenance[gateBKey] || maintenance['Gate B (Keluar FEB)']) {
      return showToast(`Akses Ditolak: ${brand.gateBName} sedang dalam masa maintenance!`, 'error');
    }

    const v = findVehicle(ktmInput.trim());
    if (!v) {
      return showToast(`ID / Plat "${ktmInput}" tidak terdaftar dalam sistem!`, 'error');
    }

    if (v.status !== 'INSIDE') {
      return showToast(`${v.name} (${v.ktm}) tidak tercatat sedang parkir (Status OUTSIDE)!`, 'warn');
    }

    const bill = calculateBilling(v);
    setActiveBilling(bill);
    setKtmInput('');
  };

  const handleConfirmPayment = (billing, method) => {
    const { vehicle, finalFee } = billing;
    setVehicleStatus(vehicle.ktm, 'OUTSIDE');
    logActivity(vehicle.ktm, `TAP OUT [${method}]`, 'SUCCESS');
    triggerGate('● GATE KELUAR TERBUKA');
    setActiveBilling(null);

    const feeMsg = finalFee === 0 ? 'Member Bebas Biaya' : `Lunas via ${method}`;
    showToast(`TAP OUT Berhasil (${feeMsg}) — Terima kasih, ${vehicle.name}!`, 'success');
  };

  const addVehicle = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const vKtm = fd.get('ktm').trim().toUpperCase();
    if (findVehicle(vKtm)) {
      return showToast(`${brand.idLabel} "${vKtm}" sudah terdaftar!`, 'error');
    }
    const newV = {
      ktm: vKtm,
      name: fd.get('name').trim(),
      plat: fd.get('plat').trim().toUpperCase(),
      type: fd.get('type'),
      model: fd.get('model').trim() || '-',
      faculty: fd.get('org')?.trim() || (brandMode === 'commercial' ? 'Tower A — Resident' : 'Fakultas Ekonomi dan Bisnis'),
      commercialUnit: fd.get('org')?.trim() || undefined,
      status: 'OUTSIDE'
    };
    setData({ ...data, vehicles: [newV, ...data.vehicles] });
    e.target.reset();
    showToast(`Kendaraan ${newV.name} (${newV.plat}) berhasil ditambahkan!`, 'success');
  };

  const maintenanceItems = [
    { key: gateAKey, label: brand.gateAName },
    { key: gateBKey, label: brand.gateBName },
    { key: 'Zone A', label: brand.zoneAName },
    { key: 'Zone B', label: brand.zoneBName },
  ];

  return (
    <section className="section dashboard-wrap admin-dashboard admin-session" style={{ display: 'block' }}>
      <div className="section-head reveal show" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div className="kicker text-slate-400">ADMIN / SMART CONTROL CENTER</div>
          <h2 className="reveal show text-white">{brand.brandName} Control Center.</h2>
          <p className="text-slate-400">{brand.adminControlDesc}</p>
        </div>
        <button
          type="button"
          onClick={toggleBrandMode}
          className="btn text-white"
          style={{
            fontSize: '12px',
            padding: '10px 16px',
            borderColor: brandMode === 'commercial' ? 'rgba(56,189,248,0.4)' : 'rgba(239,68,68,0.4)',
            background: brandMode === 'commercial' ? 'rgba(14,165,233,0.15)' : 'rgba(239,68,68,0.15)',
          }}
        >
          {brand.modeBadge} (Klik untuk Switch)
        </button>
      </div>

      <div className="dashboard reveal show">
        {/* SIDEBAR */}
        <aside className="side">
          <div className="side-logo">
            <img
              src={brand.logo}
              alt={brand.logoAlt}
              style={{ maxHeight: '42px', width: 'auto' }}
            />
          </div>
          <div className="menu-title text-slate-500">Menu Operasional</div>
          <div className="menu">
            <button className={activeTab === 'dashboard' ? 'active' : ''} onClick={() => setActiveTab('dashboard')}>📊 Dashboard</button>
            <button className={activeTab === 'vehicle' ? 'active' : ''} onClick={() => setActiveTab('vehicle')}>🚗 Kendaraan</button>
            <button className={activeTab === 'analytics' ? 'active' : ''} onClick={() => setActiveTab('analytics')}>📈 Analytics</button>
            <button className={activeTab === 'notifications' ? 'active' : ''} onClick={() => setActiveTab('notifications')}>🔔 Notifikasi</button>
            <button className={activeTab === 'studentmode' ? 'active' : ''} onClick={() => setActiveTab('studentmode')}>{brand.studentModeMenuLabel}</button>
            <button className={activeTab === 'insight' ? 'active' : ''} onClick={() => setActiveTab('insight')}>💡 Parking Insight</button>
            <button className={activeTab === 'maintenance' ? 'active' : ''} onClick={() => setActiveTab('maintenance')}>🛠️ Maintenance</button>
            <button className={activeTab === 'qr' ? 'active' : ''} onClick={() => setActiveTab('qr')}>📱 QR Scanner</button>
            <button className={activeTab === 'statistics' ? 'active' : ''} onClick={() => setActiveTab('statistics')}>📋 Statistik</button>
            <button className={activeTab === 'settings' ? 'active' : ''} onClick={() => setActiveTab('settings')}>⚙️ Pengaturan &amp; Brand</button>
          </div>

          <div className="menu-title text-slate-500" style={{ marginTop: '16px' }}>Bisnis &amp; Monetisasi</div>
          <div className="menu">
            <button className={activeTab === 'subscription' ? 'active' : ''} onClick={() => setActiveTab('subscription')}>🎫 Subscription</button>
            <button className={activeTab === 'booking' ? 'active' : ''} onClick={() => setActiveTab('booking')}>📅 Booking Slot</button>
          </div>

          <div style={{ marginTop: 'auto', padding: '20px' }}>
            <div className="menu-title text-slate-500">Sesi Aktif</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', justifyContent: 'space-between' }}>
              <div className="admin text-slate-300" style={{ fontSize: '12px' }}>
                👨‍💻 {brandMode === 'commercial' ? 'Facility Manager' : 'KORLAP (Admin)'}
              </div>
              <button className="logout-btn" onClick={logoutAdmin}>Keluar</button>
            </div>
          </div>
        </aside>
        
        {/* CONTENT */}
        <main className="content">
          <div className="content-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h3 className="text-white">{activeTab === 'studentmode' ? brand.studentModeTitle : activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}</h3>
              <p className="text-slate-400">{brand.brandName} · Real-Time Control Engine</p>
            </div>
            
            {/* Quick Export Actions in Header */}
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="btn text-white"
                onClick={() => exportToCSV('activities')}
                style={{ fontSize: '11px', padding: '8px 12px' }}
                title="Ekspor seluruh log aktivitas ke format CSV / Excel"
              >
                📥 Export Log CSV
              </button>
              <button
                type="button"
                className="btn text-white"
                onClick={() => exportToCSV('vehicles')}
                style={{ fontSize: '11px', padding: '8px 12px' }}
                title="Ekspor seluruh master data kendaraan"
              >
                🚗 Export Kendaraan
              </button>
            </div>
          </div>

          {activeTab === 'dashboard' && (
            <div id="dashDashboard">
              <div className="kpis">
                <div className="kpi text-white">
                  <span className="text-slate-400">Total Kapasitas</span><b className="text-white">{capacity}</b>
                </div>
                <div className="kpi text-white">
                  <span className="text-slate-400">Sedang Parkir</span><b style={{ color: occupied >= capacity ? '#ef4444' : '#fff' }}>{occupied}</b>
                </div>
                <div className="kpi text-white">
                  <span className="text-slate-400">Slot Tersedia</span><b style={{ color: '#10b981' }}>{available}</b>
                </div>
                <div className="kpi text-white">
                  <span className="text-slate-400">Kendaraan Terdaftar</span><b className="text-white">{data.vehicles.length}</b>
                </div>
              </div>

              <div className="dash-grid">
                <div className="panel access">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <h4 className="text-white" style={{ margin: 0 }}>Gate Access Control</h4>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>Mode: Auto Barrier Relay</span>
                  </div>

                  <p className="text-slate-400 text-[11px] mb-[10px]">
                    Tap Kartu RFID / Masukkan <strong>{brand.idLabel}</strong> atau <strong>Plat Nomor</strong> untuk verifikasi akses masuk &amp; keluar.
                  </p>

                  <input
                    id="ktmInput"
                    placeholder={brand.idPlaceholder}
                    value={ktmInput}
                    onChange={(e) => setKtmInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleTapIn()}
                    className="text-white"
                    autoFocus
                  />

                  {/* Quick Test Chips for Smooth Demo */}
                  <div style={{ display: 'flex', gap: '6px', marginTop: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{ fontSize: '10px', color: '#64748b' }}>Uji Cepat:</span>
                    {['ICT01', 'ICT02', 'D 7540 RPX', 'ICT04'].map(sample => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => setKtmInput(sample)}
                        style={{
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontSize: '10px',
                          fontWeight: 700,
                          background: 'rgba(255,255,255,0.05)',
                          border: '1px solid rgba(255,255,255,0.1)',
                          color: '#cbd5e1'
                        }}
                      >
                        {sample}
                      </button>
                    ))}
                  </div>

                  <div style={{ display: 'flex', gap: '10px', marginTop: '12px' }}>
                    <button 
                      className="btn primary text-white" 
                      style={{ flex: 1, padding: '13px' }} 
                      onClick={handleTapIn}
                    >
                      ▶ TAP IN (Masuk)
                    </button>
                    <button 
                      className="btn text-white" 
                      style={{ flex: 1, background: '#ef4444', borderColor: '#ef4444', padding: '13px' }} 
                      onClick={handleTapOut}
                    >
                      ◀ TAP OUT (Keluar &amp; Kasir)
                    </button>
                  </div>

                  {/* Real-time Barrier Status */}
                  <div 
                    className="gate-status" 
                    style={{
                      marginTop: '16px',
                      padding: '12px 16px',
                      borderRadius: '12px',
                      background: gateOpen ? 'rgba(16, 185, 129, 0.15)' : 'rgba(255, 255, 255, 0.03)',
                      border: gateOpen ? '1px solid #10b981' : '1px solid rgba(255, 255, 255, 0.08)',
                      transition: 'all 0.3s',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ fontSize: '20px' }}>{gateOpen ? '🟢' : '🚧'}</span>
                      <div>
                        <div style={{ fontSize: '10px', color: '#64748b', textTransform: 'uppercase' }}>STATUS PALANG PINTU (BARRIER GATE)</div>
                        <div style={{ fontSize: '14px', fontWeight: 800, color: gateOpen ? '#34d399' : '#fff' }}>
                          {gateStatusText}
                        </div>
                      </div>
                    </div>
                    {gateOpen && (
                      <span style={{ fontSize: '11px', color: '#10b981', fontWeight: 700 }}>
                        OPENING...
                      </span>
                    )}
                  </div>
                </div>
                
                {/* Recent Activities Panel */}
                <div className="panel">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '13px' }}>
                    <h4 className="text-white" style={{ margin: 0 }}>Aktivitas Terbaru</h4>
                    <span style={{ fontSize: '11px', color: '#64748b' }}>Live Event Stream</span>
                  </div>

                  <div className="table-wrap" style={{ maxHeight: '280px', overflowY: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                          <th style={{ textAlign: 'left', padding: '8px 10px', color: '#64748b' }}>Waktu</th>
                          <th style={{ textAlign: 'left', padding: '8px 10px', color: '#64748b' }}>{brand.idLabel}</th>
                          <th style={{ textAlign: 'left', padding: '8px 10px', color: '#64748b' }}>Aksi</th>
                          <th style={{ textAlign: 'left', padding: '8px 10px', color: '#64748b' }}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.activities.slice(0, 10).map((act, i) => (
                          <tr key={i} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                            <td style={{ padding: '8px 10px', color: '#cbd5e1' }}>{act.time}</td>
                            <td style={{ padding: '8px 10px', color: '#fff', fontWeight: 600 }}>{act.ktm}</td>
                            <td style={{ padding: '8px 10px', color: act.action.includes('TAP IN') ? '#34d399' : '#f87171' }}>
                              {act.action}
                            </td>
                            <td style={{ padding: '8px 10px' }}>
                              <span className="badge" style={{
                                background: act.status === 'SUCCESS' ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
                                color: act.status === 'SUCCESS' ? '#34d399' : '#f87171'
                              }}>
                                {act.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                        {data.activities.length === 0 && (
                          <tr><td colSpan="4" className="text-slate-500 text-center" style={{ padding: '20px' }}>Belum ada aktivitas.</td></tr>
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
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <h3 className="text-white mb-1">Master Data Kendaraan ({brand.userRoleLabel})</h3>
                  <p className="text-slate-400 text-xs">Kelola seluruh kendaraan terdaftar beserta unit/organisasi dan status parkir.</p>
                </div>
                <button
                  type="button"
                  className="btn text-white"
                  onClick={() => exportToCSV('vehicles')}
                  style={{ fontSize: '12px' }}
                >
                  📥 Export Kendaraan (.csv)
                </button>
              </div>
              
              <form className="form mb-5 flex flex-wrap gap-2" onSubmit={addVehicle}>
                <input name="ktm" placeholder={brand.idLabel} required className="text-white flex-1 min-w-[120px] bg-[#08101b] border border-white/10 p-2 rounded" />
                <input name="name" placeholder="Nama Pemilik" required className="text-white flex-1 min-w-[140px] bg-[#08101b] border border-white/10 p-2 rounded" />
                <input name="plat" placeholder="Plat Nomor (B 1234 NEX)" required className="text-white flex-1 min-w-[130px] bg-[#08101b] border border-white/10 p-2 rounded" />
                <select name="type" className="text-white bg-[#08101b] border border-white/10 p-2 rounded">
                  <option>Mobil</option>
                  <option>Motor</option>
                </select>
                <input name="model" placeholder="Merk / Model" className="text-white flex-1 min-w-[120px] bg-[#08101b] border border-white/10 p-2 rounded" />
                <input name="org" placeholder={brand.groupLabel} className="text-white flex-1 min-w-[140px] bg-[#08101b] border border-white/10 p-2 rounded" />
                <button type="submit" className="btn primary text-white">+ Tambah Kendaraan</button>
              </form>

              <div className="table-wrap" style={{ maxHeight: '500px', overflowY: 'auto' }}>
                <table className="vehicle-table w-full text-left border-collapse">
                  <thead>
                    <tr>
                      <th className="text-slate-400 p-3 border-b border-white/10">{brand.idLabel}</th>
                      <th className="text-slate-400 p-3 border-b border-white/10">Nama</th>
                      <th className="text-slate-400 p-3 border-b border-white/10">{brand.groupLabel}</th>
                      <th className="text-slate-400 p-3 border-b border-white/10">Plat Nomor</th>
                      <th className="text-slate-400 p-3 border-b border-white/10">Jenis</th>
                      <th className="text-slate-400 p-3 border-b border-white/10">Status</th>
                      <th className="text-slate-400 p-3 border-b border-white/10">Aksi Cepat</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.vehicles.map((v, i) => (
                      <tr key={i} className="border-b border-white/5">
                        <td className="text-slate-200 p-3 font-mono">{v.ktm}</td>
                        <td className="text-slate-200 p-3 font-medium">{v.name}</td>
                        <td className="text-slate-400 p-3 text-xs">{getVehicleOrganization(v)}</td>
                        <td className="text-slate-200 p-3 font-mono">{v.plat}</td>
                        <td className="text-slate-200 p-3">{v.type} ({v.model || '-'})</td>
                        <td className="p-3">
                          <span className="badge" style={{ color: v.status === 'INSIDE' ? '#ff6269' : '#53e49b' }}>
                            ● {v.status}
                          </span>
                        </td>
                        <td className="p-3">
                          {v.status === 'INSIDE' ? (
                            <button
                              type="button"
                              onClick={() => {
                                const bill = calculateBilling(v);
                                setActiveBilling(bill);
                              }}
                              style={{
                                padding: '4px 10px',
                                borderRadius: '6px',
                                background: 'rgba(239,68,68,0.15)',
                                border: '1px solid rgba(239,68,68,0.3)',
                                color: '#f87171',
                                fontSize: '11px',
                                fontWeight: 600,
                                cursor: 'pointer'
                              }}
                            >
                              Checkout Kasir
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setVehicleStatus(v.ktm, 'INSIDE');
                                logActivity(v.ktm, 'TAP IN', 'SUCCESS');
                                triggerGate('● GATE MASUK TERBUKA');
                                showToast(`${v.name} berhasil TAP IN!`, 'success');
                              }}
                              style={{
                                padding: '4px 10px',
                                borderRadius: '6px',
                                background: 'rgba(16,185,129,0.15)',
                                border: '1px solid rgba(16,185,129,0.3)',
                                color: '#34d399',
                                fontSize: '11px',
                                fontWeight: 600,
                                cursor: 'pointer'
                              }}
                            >
                              Tap In Cepat
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'analytics' && (
            <div id="dashAnalytics">
              <h3 className="text-white">Parking Analytics &amp; Demand Prediction</h3>
              <p className="sub text-slate-400">Analisis okupansi, jam sibuk, dan throughput gate kendaraan.</p>
              <div className="feature-grid" style={{ marginTop: '18px' }}>
                <div className="feature-card">
                  <span className="sub text-slate-400">Peak Occupancy</span>
                  <div className="big text-white">{Math.round(pct)}%</div>
                  <span className="sub text-slate-400">estimasi jam sibuk</span>
                </div>
                <div className="feature-card">
                  <span className="sub text-slate-400">Entry Hari Ini</span>
                  <div className="big text-white">{ins}</div>
                  <span className="sub text-slate-400">TAP IN berhasil</span>
                </div>
                <div className="feature-card">
                  <span className="sub text-slate-400">Exit Hari Ini</span>
                  <div className="big text-white">{outs}</div>
                  <span className="sub text-slate-400">TAP OUT berhasil</span>
                </div>
                <div className="feature-card">
                  <span className="sub text-slate-400">Success Rate</span>
                  <div className="big text-white">{successRate}%</div>
                  <span className="sub text-slate-400">akses gerbang lancar</span>
                </div>
              </div>
              <div className="panel reveal show" style={{ marginTop: '12px' }}>
                <h4 className="text-white">Occupancy Trend - 07:00-17:00 (Hourly Throughput)</h4>
                <div className="chart flex items-end gap-2 mt-4 h-32 border-b border-l border-slate-700 p-2">
                  {[22, 35, 48, 63, 76, 72, 68, 60, 54, 46, 38].map((v, i) => (
                    <div key={i} className="flex-1 bg-red-600/80 hover:bg-red-500 rounded-t transition-all relative group" style={{ height: `${Math.max(12, v * 1.5)}px` }}>
                      <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[10px] text-slate-400">{7+i}:00</span>
                      <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-xs text-white opacity-0 group-hover:opacity-100">{v}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div id="dashNotifications">
              <h3 className="text-white">Smart Automated Alerts</h3>
              <p className="sub text-slate-400">Peringatan otomatis berdasarkan ambang batas okupansi &amp; status gerbang.</p>
              <div className="mt-5 space-y-3">
                {pct >= 95 ? (
                  <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex gap-4 items-center">
                    <div className="text-2xl">🔴</div>
                    <div>
                      <b className="text-white">Parking Capacity Critical (Penuh)</b>
                      <p className="text-slate-400 text-sm m-0">Kapasitas parkir mencapai {Math.round(pct)}%. Sistem menyarankan pengalihan ke area cadangan.</p>
                    </div>
                  </div>
                ) : pct >= 80 ? (
                  <div className="p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl flex gap-4 items-center">
                    <div className="text-2xl">🟠</div>
                    <div>
                      <b className="text-white">Parking Almost Full (Padat)</b>
                      <p className="text-slate-400 text-sm m-0">Okupansi sudah {Math.round(pct)}%. Rekomendasikan slot cadangan di zona lain.</p>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-xl flex gap-4 items-center">
                    <div className="text-2xl">🟢</div>
                    <div>
                      <b className="text-white">Normal Operational Capacity</b>
                      <p className="text-slate-400 text-sm m-0">Area parkir {brand.zoneAShort} &amp; {brand.zoneBShort} beroperasi optimal dengan {available} slot tersedia.</p>
                    </div>
                  </div>
                )}
                {Object.keys(maintenance).filter(k => maintenance[k]).map(k => (
                  <div key={k} className="p-4 bg-orange-500/10 border border-orange-500/20 rounded-xl flex gap-4 items-center">
                    <div className="text-2xl">⚒️</div>
                    <div>
                      <b className="text-white">{k} dalam Perawatan (Maintenance Mode)</b>
                      <p className="text-slate-400 text-sm m-0">Gate/Zona ini dinonaktifkan sementara untuk pemeliharaan perangkat.</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'studentmode' && (
            <div id="dashStudentMode">
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div>
                  <h3 className="text-white">{brand.studentModeTitle}</h3>
                  <p className="sub text-slate-400">{brand.studentModeDesc}</p>
                </div>
              </div>
              <div className="panel reveal show" style={{ marginTop: '18px' }}>
                <label className="sub text-slate-400">Pilih Identitas ({brand.userRoleLabel})</label>
                <select
                  value={studentModeKtm}
                  onChange={(e) => setStudentModeKtm(e.target.value)}
                  style={{ width: '100%', marginTop: '7px', background: '#08101b', color: 'white', border: '1px solid var(--line)', padding: '12px', borderRadius: '10px' }}
                >
                  <option value="">-- Pilih Identitas --</option>
                  {data.vehicles.slice(0, 30).map(v => (
                    <option key={v.ktm} value={v.ktm}>{v.ktm} — {v.name} ({v.plat} · {v.type})</option>
                  ))}
                </select>
                
                {studentModeKtm && (
                  <div style={{ marginTop: '18px' }}>
                    {(() => {
                      const v = findVehicle(studentModeKtm);
                      if (!v) return null;
                      const sub = checkSubscription(v.ktm);
                      const vNum = parseInt(v.ktm.replace(/\D/g, ''), 10) || 1;
                      const assignedSlotIdx = (vNum - 1) % 16;

                      return (
                        <div style={{ display: 'grid', gap: '16px' }}>
                          <div className="student-card p-4 bg-[#0a0f1a] border border-white/10 rounded-xl flex items-center justify-between flex-wrap gap-4">
                            <div className="flex items-center gap-4">
                              <div className="avatar w-12 h-12 bg-red-500/20 border border-red-500/40 rounded-full flex items-center justify-center font-bold text-red-400">
                                {v.name.substring(0,2).toUpperCase()}
                              </div>
                              <div>
                                <b className="text-white text-lg">{v.name}</b>
                                <p className="text-slate-400 text-sm m-0">{v.ktm} · {getVehicleOrganization(v)}</p>
                                <p className="text-slate-300 text-sm mt-1">
                                  Kendaraan: <strong>{v.type} {v.model} ({v.plat})</strong> · Status: <strong style={{color: v.status === 'INSIDE' ? '#53e49b' : '#aeb8c8'}}>{v.status}</strong>
                                  {sub && <span style={{ marginLeft: '10px', color: '#fbbf24', fontWeight: 700 }}>· 🛡️ Member {sub.paket}</span>}
                                </p>
                              </div>
                            </div>
                          </div>

                          {/* Visual 16-Grid Slot Locator */}
                          <div className="p-4 bg-[#0a0f1a] border border-white/10 rounded-xl">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                              <b className="text-white text-sm">📍 Visual 16-Grid Slot Locator ({brand.zoneAShort})</b>
                              <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                                {v.status === 'INSIDE'
                                  ? `Kendaraan terdeteksi di Slot A-${String(assignedSlotIdx + 1).padStart(2, '0')}`
                                  : 'Kendaraan sedang berada di luar gedung (OUTSIDE)'}
                              </span>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                              {Array.from({ length: 16 }, (_, idx) => {
                                const isUserSlot = v.status === 'INSIDE' && idx === assignedSlotIdx;
                                const isOtherOccupied = !isUserSlot && idx % 3 === 1;
                                return (
                                  <div
                                    key={idx}
                                    style={{
                                      padding: '10px',
                                      borderRadius: '8px',
                                      textAlign: 'center',
                                      fontSize: '11px',
                                      fontWeight: 700,
                                      border: isUserSlot
                                        ? '2px solid #ef4444'
                                        : isOtherOccupied
                                        ? '1px solid rgba(255,255,255,0.1)'
                                        : '1px solid rgba(16,185,129,0.25)',
                                      background: isUserSlot
                                        ? 'rgba(239,68,68,0.28)'
                                        : isOtherOccupied
                                        ? 'rgba(255,255,255,0.04)'
                                        : 'rgba(16,185,129,0.08)',
                                      color: isUserSlot ? '#fff' : isOtherOccupied ? '#64748b' : '#34d399',
                                    }}
                                  >
                                    <div>A-{String(idx + 1).padStart(2, '0')}</div>
                                    <div style={{ fontSize: '10px', marginTop: '2px' }}>
                                      {isUserSlot ? `🎯 ${v.plat}` : isOtherOccupied ? 'Terisi' : 'Kosong'}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'insight' && (
            <div id="dashInsight">
              <h3 className="text-white">AI-Powered Parking Insights</h3>
              <p className="sub text-slate-400">Rangkuman otomatis metrik operasional dan utilisasi fasilitas {brand.brandName}.</p>
              <div style={{ display: 'grid', gap: '10px', marginTop: '18px' }}>
                <div className="p-4 bg-[#08101b] border border-white/10 rounded-xl">
                  <b className="text-white block mb-1">Current Occupancy Load</b>
                  <p className="text-slate-400 text-sm m-0">Saat ini {Math.round(pct)}% kapasitas parkir aktif digunakan oleh {occupied} kendaraan di {brand.zoneAShort} &amp; {brand.zoneBShort}.</p>
                </div>
                <div className="p-4 bg-[#08101b] border border-white/10 rounded-xl">
                  <b className="text-white block mb-1">Traffic Balance &amp; Gate Velocity</b>
                  <p className="text-slate-400 text-sm m-0">Tercatat {ins} kendaraan masuk dan {outs} kendaraan keluar hari ini.</p>
                </div>
                <div className="p-4 bg-[#08101b] border border-white/10 rounded-xl">
                  <b className="text-white block mb-1">Commercial Optimization Tip</b>
                  <p className="text-slate-400 text-sm m-0">
                    {pct >= 80 ? "Utilisasi tinggi: Waktu tepat mengaktifkan Dynamic Pricing atau memprioritaskan slot untuk Member & Tenant." : "Kapasitas tersedia melimpah: Sistem siap menerima lonjakan kendaraan pengunjung komersial."}
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'maintenance' && (
            <div id="dashMaintenance">
              <h3 className="text-white">Facility &amp; Hardware Maintenance</h3>
              <p className="sub text-slate-400">Kendalikan status operasional barrier gate dan zona parkir saat perbaikan.</p>
              <div style={{ display: 'grid', gap: '10px', marginTop: '18px' }}>
                {maintenanceItems.map(item => (
                  <div key={item.key} className="flex justify-between items-center p-4 bg-[#08101b] border border-white/10 rounded-xl">
                    <div>
                      <b className="text-white">{item.label}</b>
                      <p className="text-slate-400 text-sm m-0">{maintenance[item.key] ? '⚠️ Maintenance in progress (Gerbang Ditutup)' : '🟢 Operational / Online'}</p>
                    </div>
                    <button 
                      className={`btn ${maintenance[item.key] ? 'primary' : ''} text-white`} 
                      style={maintenance[item.key] ? { background: '#ef4444', borderColor: '#ef4444' } : {}}
                      onClick={() => {
                        const next = !maintenance[item.key];
                        saveMaintenance({...maintenance, [item.key]: next});
                        showToast(`${item.label} diubah menjadi ${next ? 'MAINTENANCE' : 'ONLINE'}`, next ? 'warn' : 'success');
                      }}
                    >
                      {maintenance[item.key] ? 'PULIHKAN (ONLINE)' : 'SET MAINTENANCE'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'qr' && (
            <TabQrScanner onOpenBilling={(v) => {
              const bill = calculateBilling(v);
              setActiveBilling(bill);
            }} />
          )}

          {activeTab === 'statistics' && (
            <div id="dashStatistics">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <h3 className="text-white mb-1">Rekapitulasi &amp; Statistik Fasilitas</h3>
                  <p className="sub text-slate-400">Ringkasan penggunaan, throughput, dan audit aktivitas.</p>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn primary text-white"
                    onClick={() => exportToCSV('activities')}
                    style={{ fontSize: '12px' }}
                  >
                    📥 Unduh Laporan Log (.csv)
                  </button>
                  <button
                    type="button"
                    className="btn text-white"
                    onClick={() => window.print()}
                    style={{ fontSize: '12px', background: 'rgba(255,255,255,0.06)' }}
                  >
                    🖨️ Cetak Audit
                  </button>
                </div>
              </div>

              <div className="feature-grid" style={{ marginTop: '18px' }}>
                <div className="feature-card">
                  <span className="sub text-slate-400">Total Transaksi &amp; Aktivitas</span>
                  <div className="big text-white">{data.activities.length}</div>
                </div>
                <div className="feature-card">
                  <span className="sub text-slate-400">Total Kendaraan Terdaftar</span>
                  <div className="big text-white">{data.vehicles.length}</div>
                </div>
                <div className="feature-card">
                  <span className="sub text-slate-400">Kendaraan Sedang Parkir</span>
                  <div className="big text-white" style={{ color: '#38bdf8' }}>{occupied}</div>
                </div>
                <div className="feature-card">
                  <span className="sub text-slate-400">Tingkat Okupansi</span>
                  <div className="big text-white" style={{ color: '#fbbf24' }}>{Math.round(pct)}%</div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div id="dashSettings" style={{ display: 'grid', gap: '18px' }}>
              {/* WHITE-LABEL & PRESET SWITCHER PANEL */}
              <div className="panel">
                <h4 className="text-white">🏢 Konfigurasi White-Label &amp; Mode Preset (B2B / Akademik)</h4>
                <p className="text-slate-400 text-xs mt-1">
                  Ubah mode tampilan secara instan sesuai audiens presentasi Anda (Perusahaan Swasta, Apartemen, Gedung Perkantoran, atau Kampus).
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px', marginTop: '16px' }}>
                  <div
                    onClick={() => setBrandMode('commercial')}
                    style={{
                      padding: '16px',
                      borderRadius: '14px',
                      cursor: 'pointer',
                      border: brandMode === 'commercial' ? '2px solid #38bdf8' : '1px solid rgba(255,255,255,0.1)',
                      background: brandMode === 'commercial' ? 'rgba(14,165,233,0.12)' : 'rgba(255,255,255,0.03)',
                    }}
                  >
                    <div style={{ fontSize: '12px', fontWeight: 800, color: '#38bdf8' }}>🏢 MODE KOMERSIAL (DEFAULT B2B)</div>
                    <div style={{ fontSize: '15px', fontWeight: 800, color: '#fff', marginTop: '4px' }}>Apartemen, Gedung, &amp; Mall</div>
                    <p style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                      Menggunakan brand <strong>NexPark Enterprise</strong>, istilah Access Pass, Resident/Tenant, serta zona Tower A &amp; Tower B tanpa atribut kampus.
                    </p>
                  </div>

                  <div
                    onClick={() => setBrandMode('campus')}
                    style={{
                      padding: '16px',
                      borderRadius: '14px',
                      cursor: 'pointer',
                      border: brandMode === 'campus' ? '2px solid #ef4444' : '1px solid rgba(255,255,255,0.1)',
                      background: brandMode === 'campus' ? 'rgba(239,68,68,0.12)' : 'rgba(255,255,255,0.03)',
                    }}
                  >
                    <div style={{ fontSize: '12px', fontWeight: 800, color: '#f87171' }}>🎓 MODE STUDI KAMPUS</div>
                    <div style={{ fontSize: '15px', fontWeight: 800, color: '#fff', marginTop: '4px' }}>Studi Kasus Parkir FEB &amp; FKS</div>
                    <p style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                      Menggunakan istilah KTM, NIM, Fakultas, dan studi kasus kepadatan parkiran FEB &amp; FKS untuk presentasi akademik.
                    </p>
                  </div>
                </div>

                {/* Custom Client / Property Name Override */}
                <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                  <label className="text-slate-300 block mb-2 text-sm font-semibold">
                    Kustomisasi Nama Perusahaan / Nama Gedung Klien (White-Label Pitching)
                  </label>
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      placeholder="Contoh: Grand Setiabudi Apartment / Menara Sudirman"
                      value={brandNameDraft}
                      onChange={(e) => setBrandNameDraft(e.target.value)}
                      style={{ flex: 1, minWidth: '240px' }}
                      className="text-white bg-[#08101b] border border-white/10 p-2.5 rounded-lg"
                    />
                    <button
                      type="button"
                      className="btn primary text-white"
                      onClick={() => {
                        setCustomBrandName(brandNameDraft);
                        showToast(
                          brandNameDraft.trim()
                            ? `Nama brand diubah menjadi "${brandNameDraft.trim()}"!`
                            : 'Nama brand dikembalikan ke default preset!',
                          'success'
                        );
                      }}
                    >
                      Terapkan Nama Brand
                    </button>
                    {customBrandName && (
                      <button
                        type="button"
                        className="btn text-white"
                        onClick={() => {
                          setBrandNameDraft('');
                          setCustomBrandName('');
                          showToast('Nama brand direset ke default', 'info');
                        }}
                      >
                        Reset Nama
                      </button>
                    )}
                  </div>
                  <p className="text-slate-400 text-[11px] mt-[6px]">
                    Kosongkan jika ingin menggunakan nama default (<strong>NexPark Enterprise</strong>).
                  </p>
                </div>
              </div>

              {/* CAPACITY & FACTORY RESET PANEL */}
              <div className="panel">
                <h4 className="text-white">Pengaturan Kapasitas &amp; Parameter Sistem</h4>
                <div style={{ marginTop: '20px' }}>
                  <label className="text-slate-300 block mb-2">Kapasitas Maksimal Lot Parkir</label>
                  <input
                    type="number"
                    defaultValue={capacity}
                    id="capacityInput"
                    style={{ width: '100%', maxWidth: '300px' }}
                    className="text-white bg-[#08101b] border border-white/10 p-2 rounded"
                    onChange={(e) => {
                      const newCap = Number(e.target.value);
                      if (newCap >= occupied && newCap > 0) {
                        setData({ ...data, capacity: newCap });
                        showToast(`Kapasitas diperbarui menjadi ${newCap} slot`, 'success');
                      }
                    }}
                  />
                  <p className="text-slate-400 text-[11px] mt-[6px]">
                    Tentukan jumlah maksimal kendaraan yang dapat ditampung secara bersamaan.
                  </p>
                </div>
                <div style={{ marginTop: '30px' }}>
                  <button className="btn text-white" style={{ background: '#ef4444', borderColor: '#ef4444' }} onClick={() => {
                    if(confirm('Anda yakin ingin mereset seluruh data simulasi ke pengaturan pabrik?')) {
                      localStorage.removeItem('smartParkingTelU_v2');
                      localStorage.removeItem('sp_subscriptions');
                      localStorage.removeItem('sp_bookings');
                      localStorage.removeItem('spMaintenance');
                      localStorage.removeItem('sp_custom_brand_name');
                      window.location.reload();
                    }
                  }}>RESET SELURUH DATA PROTOTYPE</button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'subscription' && <TabSubscription />}
          {activeTab === 'booking' && <TabBooking />}

        </main>
      </div>

      {/* Dynamic Checkout & Struk Modal */}
      {activeBilling && (
        <BillingModal
          billingData={activeBilling}
          onClose={() => setActiveBilling(null)}
          onConfirmPayment={handleConfirmPayment}
        />
      )}

      {/* In-App Toast Notification */}
      {toast.show && (
        <div 
          className="toast show"
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            background: toast.type === 'error' ? 'rgba(239, 68, 68, 0.95)' :
                        toast.type === 'warn' ? 'rgba(245, 158, 11, 0.95)' :
                        toast.type === 'success' ? 'rgba(16, 185, 129, 0.95)' :
                        'rgba(30, 41, 59, 0.95)',
            color: '#fff',
            padding: '12px 20px',
            borderRadius: '12px',
            boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
            fontSize: '13px',
            fontWeight: 600,
            zIndex: 10100,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            backdropFilter: 'blur(8px)'
          }}
        >
          <span>{toast.type === 'error' ? '❌' : toast.type === 'warn' ? '⚠️' : toast.type === 'success' ? '✅' : 'ℹ️'}</span>
          <span>{toast.message}</span>
        </div>
      )}
    </section>
  );
}
