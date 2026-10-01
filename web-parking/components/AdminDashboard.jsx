'use client';
import React, { useState, useContext, useEffect } from 'react';
import { ParkingContext } from '../context/ParkingContext';

export default function AdminDashboard() {
  const { data, occ, isAdmin, logoutAdmin, logActivity, setData } = useContext(ParkingContext);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [ktmInput, setKtmInput] = useState('');
  const [maintenance, setMaintenance] = useState({});
  const [studentModeKtm, setStudentModeKtm] = useState('');

  // Hydrate maintenance state
  useEffect(() => {
    try {
      setMaintenance(JSON.parse(localStorage.getItem('spMaintenance') || '{}'));
    } catch(e) {}
  }, []);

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
  const ins = successActs.filter(a => a.action === 'TAP IN').length;
  const outs = successActs.filter(a => a.action === 'TAP OUT').length;
  const failed = data.activities.filter(a => a.status !== 'SUCCESS').length;
  const totalActs = successActs.length + failed;
  const successRate = totalActs ? Math.round((successActs.length / totalActs) * 100) : 100;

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

  // Add Vehicle Form State
  const addVehicle = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const vKtm = fd.get('ktm').trim();
    if (data.vehicles.some(v => v.ktm.toLowerCase() === vKtm.toLowerCase())) {
      return alert('KTM sudah terdaftar');
    }
    const newV = {
      ktm: vKtm,
      name: fd.get('name').trim(),
      plat: fd.get('plat').trim(),
      type: fd.get('type'),
      model: fd.get('model').trim(),
      status: 'OUTSIDE'
    };
    setData({ ...data, vehicles: [...data.vehicles, newV] });
    e.target.reset();
    alert('Kendaraan ditambahkan');
  };

  return (
    <section className="section dashboard-wrap admin-dashboard admin-session" style={{ display: 'block' }}>
      <div className="section-head reveal show">
        <div className="kicker text-slate-400">ADMIN / SMART CONTROL CENTER</div>
        <h2 className="reveal show text-white">Control center.</h2>
        <p className="text-slate-400">Panel pengelolaan Smart Parking Tel-U.</p>
      </div>
      <div className="dashboard reveal show">
        
        {/* SIDEBAR */}
        <aside className="side">
          <div className="side-logo">
            <img src="/assets/logo-telu.png" alt="Telkom University" />
          </div>
          <div className="menu-title text-slate-500">Menu</div>
          <div className="menu">
            <button className={activeTab === 'dashboard' ? 'active' : ''} onClick={() => setActiveTab('dashboard')}>📊 Dashboard</button>
            <button className={activeTab === 'vehicle' ? 'active' : ''} onClick={() => setActiveTab('vehicle')}>🚗 Kendaraan</button>
            <button className={activeTab === 'analytics' ? 'active' : ''} onClick={() => setActiveTab('analytics')}>📈 Analytics</button>
            <button className={activeTab === 'notifications' ? 'active' : ''} onClick={() => setActiveTab('notifications')}>🔔 Notifikasi</button>
            <button className={activeTab === 'studentmode' ? 'active' : ''} onClick={() => setActiveTab('studentmode')}>🎓 Student Mode</button>
            <button className={activeTab === 'insight' ? 'active' : ''} onClick={() => setActiveTab('insight')}>💡 Parking Insight</button>
            <button className={activeTab === 'maintenance' ? 'active' : ''} onClick={() => setActiveTab('maintenance')}>🛠️ Maintenance</button>
            <button className={activeTab === 'qr' ? 'active' : ''} onClick={() => setActiveTab('qr')}>📱 QR Backup</button>
            <button className={activeTab === 'statistics' ? 'active' : ''} onClick={() => setActiveTab('statistics')}>📋 Statistik</button>
            <button className={activeTab === 'settings' ? 'active' : ''} onClick={() => setActiveTab('settings')}>⚙️ Pengaturan</button>
          </div>
          <div style={{ marginTop: 'auto', padding: '20px' }}>
            <div className="menu-title text-slate-500">Sesi Aktif</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div className="admin text-slate-300">👨‍💻 Admin — KORLAP</div>
              <button className="logout-btn" onClick={logoutAdmin}>Keluar</button>
            </div>
          </div>
        </aside>
        
        {/* CONTENT */}
        <main className="content">
          <div className="content-head">
            <div>
              <h3 className="text-white">{activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}</h3>
              <p className="text-slate-400">Smart Parking System - Telkom University</p>
            </div>
          </div>

          {activeTab === 'dashboard' && (
            <div id="dashDashboard">
              <div className="kpis">
                <div className="kpi text-white">
                  <span className="text-slate-400">Total Kapasitas</span><b className="text-white">{capacity}</b>
                </div>
                <div className="kpi text-white">
                  <span className="text-slate-400">Sedang Parkir</span><b className="text-white">{occupied}</b>
                </div>
                <div className="kpi text-white">
                  <span className="text-slate-400">Slot Tersedia</span><b className="text-white">{available}</b>
                </div>
                <div className="kpi text-white">
                  <span className="text-slate-400">Kendaraan Terdaftar</span><b className="text-white">{data.vehicles.length}</b>
                </div>
              </div>
              <div className="dash-grid">
                <div className="panel access">
                  <h4 className="text-white">Parking Access</h4>
                  <p className="text-slate-400 text-[11px] mb-[10px]">
                    Tap / Masukkan ID KTM
                  </p>
                  <input
                    id="ktmInput"
                    placeholder="Contoh: ICT01"
                    value={ktmInput}
                    onChange={(e) => setKtmInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleTapIn()}
                    className="text-white"
                  />
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button className="btn primary text-white" style={{ flex: 1 }} onClick={handleTapIn}>
                      TAP IN
                    </button>
                    <button className="btn text-white" style={{ flex: 1, background: '#ef4444', borderColor: '#ef4444' }} onClick={handleTapOut}>
                      TAP OUT
                    </button>
                  </div>
                  <div className="gate-status text-slate-300">
                    <span className="gate-icon">🚧</span>
                    <span id="gateText">● SIAP MENERIMA AKSES</span>
                  </div>
                </div>
                
                <div className="panel">
                  <h4 className="text-white">Aktivitas Terbaru</h4>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th className="text-slate-400">Waktu</th>
                          <th className="text-slate-400">KTM</th>
                          <th className="text-slate-400">Aksi</th>
                          <th className="text-slate-400">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.activities.slice(0, 6).map((act, i) => (
                          <tr key={i}>
                            <td className="text-slate-300">{act.time}</td>
                            <td className="text-slate-300">{act.ktm}</td>
                            <td className="text-slate-300">{act.action}</td>
                            <td><span className="badge">{act.status}</span></td>
                          </tr>
                        ))}
                        {data.activities.length === 0 && (
                          <tr><td colSpan="4" className="text-slate-500 text-center">Belum ada aktivitas.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'vehicle' && (
            <div id="dashVehicle" className="vehicle-section">
              <h3 className="text-white mb-2">Data Kendaraan</h3>
              <p className="text-slate-400 text-xs mb-4">Kelola kendaraan terdaftar untuk prototype.</p>
              
              <form className="form mb-5 flex flex-wrap gap-2" onSubmit={addVehicle}>
                <input name="ktm" placeholder="KTM / ID" required className="text-white flex-1 min-w-[120px] bg-[#08101b] border border-white/10 p-2 rounded" />
                <input name="name" placeholder="Nama" required className="text-white flex-1 min-w-[120px] bg-[#08101b] border border-white/10 p-2 rounded" />
                <input name="plat" placeholder="Plat Nomor" required className="text-white flex-1 min-w-[120px] bg-[#08101b] border border-white/10 p-2 rounded" />
                <select name="type" className="text-white bg-[#08101b] border border-white/10 p-2 rounded">
                  <option>Motor</option>
                  <option>Mobil</option>
                </select>
                <input name="model" placeholder="Merk / Model" className="text-white flex-1 min-w-[120px] bg-[#08101b] border border-white/10 p-2 rounded" />
                <button type="submit" className="btn primary text-white">Tambah</button>
              </form>

              <div className="table-wrap" style={{ maxHeight: '500px', overflowY: 'auto' }}>
                <table className="vehicle-table w-full text-left border-collapse">
                  <thead>
                    <tr>
                      <th className="text-slate-400 p-3 border-b border-white/10">KTM</th>
                      <th className="text-slate-400 p-3 border-b border-white/10">Nama</th>
                      <th className="text-slate-400 p-3 border-b border-white/10">Plat</th>
                      <th className="text-slate-400 p-3 border-b border-white/10">Jenis</th>
                      <th className="text-slate-400 p-3 border-b border-white/10">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.vehicles.map((v, i) => (
                      <tr key={i} className="border-b border-white/5">
                        <td className="text-slate-200 p-3">{v.ktm}</td>
                        <td className="text-slate-200 p-3">{v.name}</td>
                        <td className="text-slate-200 p-3">{v.plat}</td>
                        <td className="text-slate-200 p-3">{v.type}</td>
                        <td className="p-3">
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
          )}

          {activeTab === 'analytics' && (
            <div id="dashAnalytics" className="vehicle-section feature-pack">
              <h3 className="text-white">Parking Analytics</h3>
              <p className="sub text-slate-400">Analisis okupansi dan pola kedatangan kendaraan.</p>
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
                  <span className="sub text-slate-400">akses berhasil</span>
                </div>
              </div>
              <div className="panel reveal show" style={{ marginTop: '12px' }}>
                <h4 className="text-white">Occupancy Trend - 07:00-17:00</h4>
                <div className="chart flex items-end gap-2 mt-4 h-32 border-b border-l border-slate-700 p-2">
                  {[22, 35, 48, 63, 76, 72, 68, 60, 54, 46, 38].map((v, i) => (
                    <div key={i} className="flex-1 bg-red-600/80 hover:bg-red-500 rounded-t transition-all relative group" style={{ height: `${Math.max(12, v * 1.5)}px` }}>
                      <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[10px] text-slate-400">{7+i}</span>
                      <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-xs text-white opacity-0 group-hover:opacity-100">{v}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div id="dashNotifications" className="vehicle-section feature-pack">
              <h3 className="text-white">Smart Notification</h3>
              <p className="sub text-slate-400">Peringatan sistem berdasarkan kondisi parkir.</p>
              <div className="mt-5 space-y-3">
                {pct >= 95 ? (
                  <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex gap-4 items-center">
                    <div className="text-2xl">🔴</div>
                    <div>
                      <b className="text-white">Parking Full</b>
                      <p className="text-slate-400 text-sm m-0">Kapasitas parkir mencapai {Math.round(pct)}%. TAP IN dapat ditolak.</p>
                    </div>
                  </div>
                ) : pct >= 80 ? (
                  <div className="p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl flex gap-4 items-center">
                    <div className="text-2xl">🟠</div>
                    <div>
                      <b className="text-white">Parking Almost Full</b>
                      <p className="text-slate-400 text-sm m-0">Okupansi sudah {Math.round(pct)}%. Pertimbangkan area lain.</p>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-xl flex gap-4 items-center">
                    <div className="text-2xl">🟢</div>
                    <div>
                      <b className="text-white">Parking Available</b>
                      <p className="text-slate-400 text-sm m-0">Parkir masih memiliki {available} slot tersedia.</p>
                    </div>
                  </div>
                )}
                {Object.keys(maintenance).filter(k => maintenance[k]).map(k => (
                  <div key={k} className="p-4 bg-orange-500/10 border border-orange-500/20 rounded-xl flex gap-4 items-center">
                    <div className="text-2xl">⚒️</div>
                    <div>
                      <b className="text-white">{k} Maintenance</b>
                      <p className="text-slate-400 text-sm m-0">Area/gate sedang dalam mode maintenance.</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'studentmode' && (
            <div id="dashStudentMode" className="vehicle-section feature-pack">
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div>
                  <h3 className="text-white">Student Mode</h3>
                  <p className="sub text-slate-400">Tampilan ringkas untuk mahasiswa.</p>
                </div>
                <div className="mode-toggle">
                  <button className="active">STUDENT</button>
                  <button onClick={() => alert('Admin Mode aktif di prototype')}>ADMIN</button>
                </div>
              </div>
              <div className="panel reveal show" style={{ marginTop: '18px' }}>
                <label className="sub text-slate-400">Pilih KTM</label>
                <select
                  value={studentModeKtm}
                  onChange={(e) => setStudentModeKtm(e.target.value)}
                  style={{ width: '100%', marginTop: '7px', background: '#08101b', color: 'white', border: '1px solid var(--line)', padding: '12px', borderRadius: '10px' }}
                >
                  <option value="">-- Pilih Mahasiswa --</option>
                  {data.vehicles.map(v => (
                    <option key={v.ktm} value={v.ktm}>{v.ktm} — {v.name}</option>
                  ))}
                </select>
                
                {studentModeKtm && (
                  <div style={{ marginTop: '15px' }}>
                    {(() => {
                      const v = data.vehicles.find(x => x.ktm === studentModeKtm);
                      if(!v) return null;
                      return (
                        <div className="student-card p-4 bg-[#0a0f1a] border border-white/10 rounded-xl flex items-center gap-4">
                          <div className="avatar w-12 h-12 bg-slate-800 rounded-full flex items-center justify-center font-bold text-slate-300">
                            {v.name.substring(0,2).toUpperCase()}
                          </div>
                          <div>
                            <b className="text-white text-lg">{v.name}</b>
                            <p className="text-slate-400 text-sm m-0">{v.ktm} · Mahasiswa Tel-U</p>
                            <p className="text-slate-300 text-sm mt-1">Status: <strong style={{color: v.status === 'INSIDE' ? '#53e49b' : '#aeb8c8'}}>{v.status}</strong></p>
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
            <div id="dashInsight" className="vehicle-section feature-pack">
              <h3 className="text-white">Parking Insight</h3>
              <p className="sub text-slate-400">Insight otomatis dari aktivitas prototype.</p>
              <div style={{ display: 'grid', gap: '10px', marginTop: '18px' }}>
                <div className="p-4 bg-[#08101b] border border-white/10 rounded-xl">
                  <b className="text-white block mb-1">Current Occupancy</b>
                  <p className="text-slate-400 text-sm m-0">Saat ini {Math.round(pct)}% kapasitas parkir sedang digunakan.</p>
                </div>
                <div className="p-4 bg-[#08101b] border border-white/10 rounded-xl">
                  <b className="text-white block mb-1">Traffic Balance</b>
                  <p className="text-slate-400 text-sm m-0">Terdapat {ins} TAP IN dan {outs} TAP OUT yang tercatat.</p>
                </div>
                <div className="p-4 bg-[#08101b] border border-white/10 rounded-xl">
                  <b className="text-white block mb-1">Operational Tip</b>
                  <p className="text-slate-400 text-sm m-0">
                    {pct >= 80 ? "Okupansi tinggi. Prioritaskan informasi slot alternatif." : "Kapasitas masih cukup. Sistem dapat menerima akses kendaraan terdaftar."}
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'maintenance' && (
            <div id="dashMaintenance" className="vehicle-section feature-pack">
              <h3 className="text-white">Maintenance Mode</h3>
              <p className="sub text-slate-400">Tandai area/gate yang sedang menjalani perawatan.</p>
              <div style={{ display: 'grid', gap: '10px', marginTop: '18px' }}>
                {['Gate A', 'Gate B', 'Parking Area A', 'Parking Area B'].map(k => (
                  <div key={k} className="flex justify-between items-center p-4 bg-[#08101b] border border-white/10 rounded-xl">
                    <div>
                      <b className="text-white">{k}</b>
                      <p className="text-slate-400 text-sm m-0">{maintenance[k] ? 'Maintenance in progress' : 'Normal / Online'}</p>
                    </div>
                    <button 
                      className={`btn ${maintenance[k] ? 'primary' : ''} text-white`} 
                      style={maintenance[k] ? { background: '#ef4444', borderColor: '#ef4444' } : {}}
                      onClick={() => saveMaintenance({...maintenance, [k]: !maintenance[k]})}
                    >
                      {maintenance[k] ? 'RESTORE' : 'SET MAINTENANCE'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'qr' && (
            <div id="dashQr" className="vehicle-section feature-pack">
              <h3 className="text-white">QR Backup Access</h3>
              <p className="sub text-slate-400">Simulasi akses cadangan ketika KTM/RFID tidak dapat digunakan.</p>
              <div className="panel reveal show" style={{ marginTop: '18px', textAlign: 'center' }}>
                <div className="w-48 h-48 mx-auto bg-white p-2 rounded-xl border-4 border-slate-700 mb-4 flex items-center justify-center">
                  <img src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=SMARTPARKING_TELU" alt="QR" />
                </div>
                <b className="text-white block">QR ACCESS</b>
                <p className="sub text-slate-400 mt-2">Prototype QR - belum terhubung ke hardware.</p>
                <button className="btn primary text-white mt-4" onClick={() => alert('Scanner simulasi aktif!')}>
                  SIMULATE SCAN QR
                </button>
              </div>
            </div>
          )}

          {activeTab === 'statistics' && (
            <div id="dashStatistics" className="vehicle-section feature-pack">
              <h3 className="text-white">Parking Statistics</h3>
              <p className="sub text-slate-400">Ringkasan penggunaan parkir dari seluruh aktivitas prototype.</p>
              <div className="feature-grid" style={{ marginTop: '18px' }}>
                <div className="feature-card">
                  <span className="sub text-slate-400">Total Aktivitas</span>
                  <div className="big text-white">{data.activities.length}</div>
                </div>
                <div className="feature-card">
                  <span className="sub text-slate-400">Kendaraan Terdaftar</span>
                  <div className="big text-white">{data.vehicles.length}</div>
                </div>
                <div className="feature-card">
                  <span className="sub text-slate-400">Sedang Parkir</span>
                  <div className="big text-white">{occupied}</div>
                </div>
                <div className="feature-card">
                  <span className="sub text-slate-400">Kapasitas Terpakai</span>
                  <div className="big text-white">{Math.round(pct)}%</div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div id="dashSettings">
              <div className="panel">
                <h4 className="text-white">Pengaturan Sistem</h4>
                <div style={{ marginTop: '20px' }}>
                  <label className="text-slate-300 block mb-2">Kapasitas Maksimal Parkir</label>
                  <input
                    type="number"
                    defaultValue={capacity}
                    id="capacityInput"
                    style={{ width: '100%', maxWidth: '300px' }}
                    className="text-white bg-[#08101b] border border-white/10 p-2 rounded"
                    onChange={(e) => {
                      const newCap = Number(e.target.value);
                      if(newCap >= occupied) {
                        setData({ ...data, capacity: newCap });
                      }
                    }}
                  />
                  <p className="text-slate-400 text-[11px] mt-[6px]">
                    Tentukan jumlah maksimal kendaraan yang dapat parkir secara bersamaan.
                  </p>
                </div>
                <div style={{ marginTop: '30px' }}>
                  <button className="btn text-white" style={{ background: '#ef4444', borderColor: '#ef4444' }} onClick={() => {
                    if(confirm('Anda yakin ingin mereset seluruh data?')) {
                      localStorage.removeItem('smartParkingTelU_v2');
                      window.location.reload();
                    }
                  }}>RESET DATA PROTOTYPE</button>
                </div>
              </div>
            </div>
          )}

        </main>
      </div>
    </section>
  );
}
