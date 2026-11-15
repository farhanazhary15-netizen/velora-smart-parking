'use client';
import React, { useState, useEffect, useContext } from 'react';
import { ParkingContext } from '../context/ParkingContext';

const DEFAULT_BOOKINGS = [
  { id: 'BK-20261007-001', user: 'Mochamad Farhan Azhari', ktm: 'ICT001', slot: 'A-01', tanggal: '2026-10-08', jam_mulai: '08:00', jam_selesai: '12:00', status: 'CONFIRMED', biaya: 20000, created_at: '2026-10-07T10:00:00' },
  { id: 'BK-20261007-002', user: 'Rafli', ktm: 'ICT004', slot: 'B-05', tanggal: '2026-10-08', jam_mulai: '09:00', jam_selesai: '17:00', status: 'CONFIRMED', biaya: 40000, created_at: '2026-10-07T11:30:00' },
  { id: 'BK-20261006-001', user: 'Alif Dzaka Khairul Anam', ktm: 'ICT002', slot: 'A-03', tanggal: '2026-10-07', jam_mulai: '07:00', jam_selesai: '15:00', status: 'CHECKED_IN', biaya: 40000, created_at: '2026-10-06T14:00:00' },
  { id: 'BK-20261005-001', user: 'Sajidan', ktm: 'ICT003', slot: 'C-10', tanggal: '2026-10-06', jam_mulai: '10:00', jam_selesai: '14:00', status: 'COMPLETED', biaya: 20000, created_at: '2026-10-05T09:00:00' },
  { id: 'BK-20261004-001', user: 'Hendra Gunawan', ktm: 'ICT010', slot: 'A-07', tanggal: '2026-10-05', jam_mulai: '08:00', jam_selesai: '11:00', status: 'CANCELLED', biaya: 0, created_at: '2026-10-04T16:00:00' },
  { id: 'BK-20261007-003', user: 'Dimas Pratama', ktm: 'ICT015', slot: 'B-02', tanggal: '2026-10-09', jam_mulai: '07:30', jam_selesai: '16:00', status: 'CONFIRMED', biaya: 42500, created_at: '2026-10-07T13:00:00' },
  { id: 'BK-20261006-002', user: 'Rizky Aditya', ktm: 'ICT022', slot: 'A-12', tanggal: '2026-10-07', jam_mulai: '13:00', jam_selesai: '18:00', status: 'NO_SHOW', biaya: 25000, created_at: '2026-10-06T20:00:00' },
];

const AVAILABLE_SLOTS = ['A-01','A-02','A-03','A-05','A-07','A-08','A-10','A-12','B-01','B-02','B-03','B-05','B-08','C-01','C-05','C-10'];

const fmt = (n) => new Intl.NumberFormat('id-ID').format(n);

const statusStyles = {
  CONFIRMED:  { bg: 'rgba(59,130,246,0.15)', color: '#60a5fa', label: 'Confirmed' },
  CHECKED_IN: { bg: 'rgba(16,185,129,0.15)', color: '#34d399', label: 'Checked In' },
  COMPLETED:  { bg: 'rgba(100,116,139,0.15)', color: '#94a3b8', label: 'Completed' },
  CANCELLED:  { bg: 'rgba(239,68,68,0.15)', color: '#f87171', label: 'Cancelled' },
  NO_SHOW:    { bg: 'rgba(251,191,36,0.15)', color: '#fbbf24', label: 'No Show' },
};

const inputStyle = {
  width: '100%', padding: '10px 14px', borderRadius: '10px',
  border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.04)',
  color: '#fff', fontSize: '13px', outline: 'none',
};

const labelStyle = {
  display: 'block', fontSize: '11px', fontWeight: 700,
  textTransform: 'uppercase', letterSpacing: '0.06em',
  color: '#64748b', marginBottom: '6px',
};

export default function TabBooking() {
  const { showToast } = useContext(ParkingContext);
  const [bookings, setBookings] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ user: '', ktm: '', slot: AVAILABLE_SLOTS[0], tanggal: '', jam_mulai: '', jam_selesai: '' });

  useEffect(() => {
    try {
      const raw = localStorage.getItem('sp_bookings');
      const saved = raw ? JSON.parse(raw) : null;
      if (Array.isArray(saved) && saved.length) setBookings(saved);
      else setBookings(DEFAULT_BOOKINGS);
    } catch {
      setBookings(DEFAULT_BOOKINGS);
    }
  }, []);

  useEffect(() => {
    if (bookings.length) localStorage.setItem('sp_bookings', JSON.stringify(bookings));
  }, [bookings]);

  const confirmedCount = bookings.filter(b => b.status === 'CONFIRMED').length;
  const checkedInCount = bookings.filter(b => b.status === 'CHECKED_IN').length;
  const totalRevenue = bookings.filter(b => b.status !== 'CANCELLED').reduce((s, b) => s + b.biaya, 0);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.user || !form.ktm || !form.tanggal || !form.jam_mulai || !form.jam_selesai) {
      return showToast('Lengkapi semua field formulir booking!', 'error');
    }
    const [h1, m1] = form.jam_mulai.split(':').map(Number);
    const [h2, m2] = form.jam_selesai.split(':').map(Number);
    const durasi = Math.max(1, (h2 * 60 + m2) - (h1 * 60 + m1)) / 60;
    const biaya = Math.round(durasi * 5000);

    const dateStr = form.tanggal.replace(/-/g, '');
    const seq = String(bookings.filter(b => b.id.includes(dateStr)).length + 1).padStart(3, '0');

    const newBooking = {
      id: `BK-${dateStr}-${seq}`,
      user: form.user,
      ktm: form.ktm,
      slot: form.slot,
      tanggal: form.tanggal,
      jam_mulai: form.jam_mulai,
      jam_selesai: form.jam_selesai,
      status: 'CONFIRMED',
      biaya,
      created_at: new Date().toISOString(),
    };

    setBookings(prev => [newBooking, ...prev]);
    setShowForm(false);
    setForm({ user: '', ktm: '', slot: AVAILABLE_SLOTS[0], tanggal: '', jam_mulai: '', jam_selesai: '' });
    showToast(`Booking ${newBooking.id} berhasil dibuat! (Biaya: Rp ${fmt(biaya)})`, 'success');
  };

  const checkIn = (bookingId) => {
    setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, status: 'CHECKED_IN' } : b));
  };

  const cancelBooking = (bookingId) => {
    if (!confirm('Batalkan booking ini?')) return;
    setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, status: 'CANCELLED', biaya: 0 } : b));
  };

  const sorted = [...bookings].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  return (
    <div id="dashBooking">
      {/* KPI Row */}
      <div className="kpis">
        <div className="kpi text-white">
          <span className="text-slate-400">Total Booking</span>
          <b className="text-white">{bookings.length}</b>
        </div>
        <div className="kpi text-white">
          <span className="text-slate-400">Confirmed</span>
          <b style={{ color: '#60a5fa' }}>{confirmedCount}</b>
        </div>
        <div className="kpi text-white">
          <span className="text-slate-400">Checked In</span>
          <b style={{ color: '#34d399' }}>{checkedInCount}</b>
        </div>
        <div className="kpi text-white">
          <span className="text-slate-400">Revenue Booking</span>
          <b style={{ color: '#fbbf24' }}>Rp {fmt(totalRevenue)}</b>
        </div>
      </div>

      {/* Action Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '20px', marginBottom: '16px' }}>
        <button className="btn primary text-white" onClick={() => setShowForm(!showForm)}>
          {showForm ? '✕ Tutup Form' : '+ Buat Booking Baru'}
        </button>
        <span style={{ fontSize: '12px', color: '#64748b' }}>
          Hari ini: {new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </span>
      </div>

      {/* New Booking Form */}
      {showForm && (
        <div className="panel" style={{ marginBottom: '20px' }}>
          <h4 className="text-white" style={{ marginBottom: '16px' }}>📝 Form Booking Baru</h4>
          <form onSubmit={handleSubmit}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px' }}>
              <div>
                <label style={labelStyle}>Nama User</label>
                <input style={inputStyle} placeholder="Contoh: Ahmad" value={form.user} onChange={e => setForm({...form, user: e.target.value})} />
              </div>
              <div>
                <label style={labelStyle}>ID KTM / RFID</label>
                <input style={inputStyle} placeholder="Contoh: ICT01" value={form.ktm} onChange={e => setForm({...form, ktm: e.target.value})} />
              </div>
              <div>
                <label style={labelStyle}>Slot Parkir</label>
                <select style={{ ...inputStyle, cursor: 'pointer' }} value={form.slot} onChange={e => setForm({...form, slot: e.target.value})}>
                  {AVAILABLE_SLOTS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Tanggal</label>
                <input type="date" style={inputStyle} value={form.tanggal} onChange={e => setForm({...form, tanggal: e.target.value})} />
              </div>
              <div>
                <label style={labelStyle}>Jam Mulai</label>
                <input type="time" style={inputStyle} value={form.jam_mulai} onChange={e => setForm({...form, jam_mulai: e.target.value})} />
              </div>
              <div>
                <label style={labelStyle}>Jam Selesai</label>
                <input type="time" style={inputStyle} value={form.jam_selesai} onChange={e => setForm({...form, jam_selesai: e.target.value})} />
              </div>
            </div>
            <div style={{ marginTop: '16px', display: 'flex', gap: '10px' }}>
              <button type="submit" className="btn primary text-white">✓ Konfirmasi Booking</button>
              <button type="button" className="btn text-white" onClick={() => setShowForm(false)}>Batal</button>
            </div>
          </form>
        </div>
      )}

      {/* Booking Table */}
      <div className="panel">
        <h4 className="text-white" style={{ marginBottom: '16px' }}>📋 Riwayat Booking</h4>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                {['Kode', 'User', 'Slot', 'Tanggal', 'Waktu', 'Status', 'Biaya', 'Aksi'].map(h => (
                  <th key={h} style={{ padding: '10px 12px', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#64748b', textAlign: 'left' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map(bk => {
                const ss = statusStyles[bk.status] || statusStyles.CONFIRMED;
                return (
                  <tr key={bk.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                    <td style={{ padding: '10px 12px', fontSize: '12px', color: '#94a3b8', fontFamily: 'monospace', fontWeight: 600 }}>{bk.id}</td>
                    <td style={{ padding: '10px 12px', fontSize: '13px', color: '#fff', fontWeight: 600 }}>{bk.user}</td>
                    <td style={{ padding: '10px 12px' }}>
                      <span style={{ padding: '3px 8px', borderRadius: '6px', fontSize: '12px', fontWeight: 700, background: 'rgba(59,130,246,0.1)', color: '#60a5fa' }}>{bk.slot}</span>
                    </td>
                    <td style={{ padding: '10px 12px', fontSize: '13px', color: '#e2e8f0' }}>{bk.tanggal}</td>
                    <td style={{ padding: '10px 12px', fontSize: '12px', color: '#94a3b8' }}>{bk.jam_mulai} — {bk.jam_selesai}</td>
                    <td style={{ padding: '10px 12px' }}>
                      <span style={{
                        display: 'inline-block', padding: '4px 10px', borderRadius: '6px',
                        fontSize: '11px', fontWeight: 700, background: ss.bg, color: ss.color,
                      }}>
                        {ss.label}
                      </span>
                    </td>
                    <td style={{ padding: '10px 12px', fontSize: '13px', color: '#e2e8f0', fontWeight: 600 }}>
                      {bk.biaya > 0 ? `Rp ${fmt(bk.biaya)}` : '—'}
                    </td>
                    <td style={{ padding: '10px 12px' }}>
                      {bk.status === 'CONFIRMED' && (
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            onClick={() => checkIn(bk.id)}
                            style={{
                              padding: '4px 10px', borderRadius: '6px', border: '1px solid rgba(16,185,129,0.3)',
                              background: 'rgba(16,185,129,0.1)', color: '#34d399', fontSize: '11px',
                              fontWeight: 600, cursor: 'pointer',
                            }}
                          >
                            Check In
                          </button>
                          <button
                            onClick={() => cancelBooking(bk.id)}
                            style={{
                              padding: '4px 10px', borderRadius: '6px', border: '1px solid rgba(239,68,68,0.3)',
                              background: 'rgba(239,68,68,0.1)', color: '#f87171', fontSize: '11px',
                              fontWeight: 600, cursor: 'pointer',
                            }}
                          >
                            Batal
                          </button>
                        </div>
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
