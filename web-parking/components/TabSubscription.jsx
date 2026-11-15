'use client';
import React, { useState, useEffect, useContext } from 'react';
import { ParkingContext } from '../context/ParkingContext';

const DEFAULT_PACKAGES = [
  { id: 'PKT-001', nama: 'Paket Harian', harga: 15000, periode: 'DAILY', max_kendaraan: 1, include_booking: false, priority_slot: false, is_active: true },
  { id: 'PKT-002', nama: 'Paket Mingguan', harga: 75000, periode: 'WEEKLY', max_kendaraan: 2, include_booking: true, priority_slot: false, is_active: true },
  { id: 'PKT-003', nama: 'Paket Bulanan', harga: 250000, periode: 'MONTHLY', max_kendaraan: 3, include_booking: true, priority_slot: true, is_active: true },
  { id: 'PKT-004', nama: 'Paket Tahunan', harga: 2500000, periode: 'YEARLY', max_kendaraan: 5, include_booking: true, priority_slot: true, is_active: true },
];

const DEFAULT_SUBSCRIPTIONS = [
  { id: 'SUB-001', user: 'Mochamad Farhan Azhari', ktm: 'ICT001', paket: 'PKT-003', tanggal_mulai: '2026-10-01', tanggal_berakhir: '2026-10-31', status: 'ACTIVE', auto_renew: true },
  { id: 'SUB-002', user: 'Alif Dzaka Khairul Anam', ktm: 'ICT002', paket: 'PKT-002', tanggal_mulai: '2026-10-05', tanggal_berakhir: '2026-10-12', status: 'ACTIVE', auto_renew: false },
  { id: 'SUB-003', user: 'Sajidan', ktm: 'ICT003', paket: 'PKT-001', tanggal_mulai: '2026-09-28', tanggal_berakhir: '2026-09-28', status: 'EXPIRED', auto_renew: false },
  { id: 'SUB-004', user: 'Rafli', ktm: 'ICT004', paket: 'PKT-004', tanggal_mulai: '2026-01-01', tanggal_berakhir: '2026-12-31', status: 'ACTIVE', auto_renew: true },
  { id: 'SUB-005', user: 'Hendra Gunawan', ktm: 'ICT010', paket: 'PKT-003', tanggal_mulai: '2026-10-01', tanggal_berakhir: '2026-10-31', status: 'ACTIVE', auto_renew: true },
  { id: 'SUB-006', user: 'Dimas Pratama', ktm: 'ICT015', paket: 'PKT-002', tanggal_mulai: '2026-09-20', tanggal_berakhir: '2026-09-27', status: 'EXPIRED', auto_renew: false },
  { id: 'SUB-007', user: 'Rizky Aditya', ktm: 'ICT022', paket: 'PKT-003', tanggal_mulai: '2026-10-01', tanggal_berakhir: '2026-10-31', status: 'ACTIVE', auto_renew: false },
];

const fmt = (n) => new Intl.NumberFormat('id-ID').format(n);

const statusColor = {
  ACTIVE: { bg: 'rgba(16,185,129,0.15)', color: '#34d399' },
  EXPIRED: { bg: 'rgba(239,68,68,0.15)', color: '#f87171' },
  CANCELLED: { bg: 'rgba(100,116,139,0.15)', color: '#94a3b8' },
  PENDING: { bg: 'rgba(251,191,36,0.15)', color: '#fbbf24' },
};

const periodeLabel = { DAILY: 'Harian', WEEKLY: 'Mingguan', MONTHLY: 'Bulanan', QUARTERLY: 'Triwulan', YEARLY: 'Tahunan' };

export default function TabSubscription() {
  const { showToast } = useContext(ParkingContext);
  const [packages] = useState(DEFAULT_PACKAGES);
  const [subscriptions, setSubscriptions] = useState([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('sp_subscriptions');
      const saved = raw ? JSON.parse(raw) : null;
      if (Array.isArray(saved) && saved.length) setSubscriptions(saved);
      else setSubscriptions(DEFAULT_SUBSCRIPTIONS);
    } catch {
      setSubscriptions(DEFAULT_SUBSCRIPTIONS);
    }
  }, []);

  useEffect(() => {
    if (subscriptions.length) localStorage.setItem('sp_subscriptions', JSON.stringify(subscriptions));
  }, [subscriptions]);

  const activeCount = subscriptions.filter(s => s.status === 'ACTIVE').length;
  const expiredCount = subscriptions.filter(s => s.status === 'EXPIRED').length;
  const revenue = subscriptions.filter(s => s.status === 'ACTIVE').reduce((sum, s) => {
    const pkg = packages.find(p => p.id === s.paket);
    return sum + (pkg ? pkg.harga : 0);
  }, 0);

  const toggleAutoRenew = (subId) => {
    setSubscriptions(prev => prev.map(s => {
      if (s.id === subId) {
        const next = !s.auto_renew;
        showToast(`Auto-renew ${s.user} diubah: ${next ? 'Aktif' : 'Non-aktif'}`, 'info');
        return { ...s, auto_renew: next };
      }
      return s;
    }));
  };

  const cancelSub = (subId) => {
    if (!confirm('Batalkan langganan ini?')) return;
    setSubscriptions(prev => prev.map(s => s.id === subId ? { ...s, status: 'CANCELLED' } : s));
    showToast(`Langganan ${subId} berhasil dibatalkan!`, 'warn');
  };

  return (
    <div id="dashSubscription">
      {/* KPI Row */}
      <div className="kpis">
        <div className="kpi text-white">
          <span className="text-slate-400">Total Subscriber</span>
          <b className="text-white">{subscriptions.length}</b>
        </div>
        <div className="kpi text-white">
          <span className="text-slate-400">Aktif</span>
          <b style={{ color: '#34d399' }}>{activeCount}</b>
        </div>
        <div className="kpi text-white">
          <span className="text-slate-400">Expired</span>
          <b style={{ color: '#f87171' }}>{expiredCount}</b>
        </div>
        <div className="kpi text-white">
          <span className="text-slate-400">Revenue Aktif</span>
          <b style={{ color: '#fbbf24' }}>Rp {fmt(revenue)}</b>
        </div>
      </div>

      {/* Paket Langganan */}
      <div className="panel" style={{ marginTop: '24px' }}>
        <h4 className="text-white" style={{ marginBottom: '16px' }}>📦 Paket Langganan Tersedia</h4>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px' }}>
          {packages.map(pkg => (
            <div key={pkg.id} style={{
              background: 'linear-gradient(145deg, rgba(18,24,36,0.82), rgba(8,11,17,0.74))',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '16px',
              padding: '20px',
              transition: 'border-color 0.25s',
            }}>
              <span style={{
                display: 'inline-block', padding: '3px 10px', borderRadius: '6px', fontSize: '10px',
                fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em',
                background: 'rgba(239,68,68,0.12)', color: '#f87171', marginBottom: '12px',
              }}>
                {periodeLabel[pkg.periode]}
              </span>
              <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
                {pkg.nama}
              </div>
              <div style={{ fontSize: '28px', fontWeight: 900, color: '#fff', marginBottom: '14px' }}>
                Rp {fmt(pkg.harga)}
              </div>
              <div style={{ fontSize: '12px', color: '#8b97ad', lineHeight: 1.7 }}>
                <div>🚗 Maks {pkg.max_kendaraan} kendaraan</div>
                <div>{pkg.include_booking ? '✅' : '❌'} Include Booking</div>
                <div>{pkg.priority_slot ? '✅' : '❌'} Priority Slot</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Subscriber Table */}
      <div className="panel" style={{ marginTop: '24px' }}>
        <h4 className="text-white" style={{ marginBottom: '16px' }}>👥 Daftar Subscriber</h4>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                {['ID', 'User', 'KTM', 'Paket', 'Periode', 'Status', 'Auto-Renew', 'Aksi'].map(h => (
                  <th key={h} style={{ padding: '10px 12px', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#64748b', textAlign: 'left' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {subscriptions.map(sub => {
                const pkg = packages.find(p => p.id === sub.paket);
                const sc = statusColor[sub.status] || statusColor.PENDING;
                return (
                  <tr key={sub.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                    <td style={{ padding: '10px 12px', fontSize: '13px', color: '#94a3b8', fontFamily: 'monospace' }}>{sub.id}</td>
                    <td style={{ padding: '10px 12px', fontSize: '13px', color: '#fff', fontWeight: 600 }}>{sub.user}</td>
                    <td style={{ padding: '10px 12px', fontSize: '13px', color: '#94a3b8' }}>{sub.ktm}</td>
                    <td style={{ padding: '10px 12px', fontSize: '13px', color: '#e2e8f0' }}>{pkg ? pkg.nama : sub.paket}</td>
                    <td style={{ padding: '10px 12px', fontSize: '12px', color: '#94a3b8' }}>
                      {sub.tanggal_mulai} — {sub.tanggal_berakhir}
                    </td>
                    <td style={{ padding: '10px 12px' }}>
                      <span style={{
                        display: 'inline-block', padding: '4px 10px', borderRadius: '6px',
                        fontSize: '11px', fontWeight: 700, background: sc.bg, color: sc.color,
                      }}>
                        {sub.status}
                      </span>
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                      <button
                        onClick={() => toggleAutoRenew(sub.id)}
                        style={{
                          width: '36px', height: '20px', borderRadius: '10px', border: 'none', cursor: 'pointer',
                          background: sub.auto_renew ? '#10b981' : '#334155', transition: 'background 0.2s',
                          position: 'relative',
                        }}
                      >
                        <span style={{
                          position: 'absolute', top: '2px', left: sub.auto_renew ? '18px' : '2px',
                          width: '16px', height: '16px', borderRadius: '50%', background: '#fff',
                          transition: 'left 0.2s',
                        }} />
                      </button>
                    </td>
                    <td style={{ padding: '10px 12px' }}>
                      {sub.status === 'ACTIVE' && (
                        <button
                          onClick={() => cancelSub(sub.id)}
                          style={{
                            padding: '4px 10px', borderRadius: '6px', border: '1px solid rgba(239,68,68,0.3)',
                            background: 'rgba(239,68,68,0.1)', color: '#f87171', fontSize: '11px',
                            fontWeight: 600, cursor: 'pointer',
                          }}
                        >
                          Batalkan
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
