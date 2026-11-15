'use client';
import React, { useState } from 'react';

const fmt = (n) => new Intl.NumberFormat('id-ID').format(n);

export default function BillingModal({ billingData, onClose, onConfirmPayment }) {
  const [paymentMethod, setPaymentMethod] = useState('QRIS');
  const [paid, setPaid] = useState(false);

  if (!billingData) return null;

  const {
    vehicle,
    durationHours,
    baseRate,
    hourlyRate,
    rawFee,
    discount,
    finalFee,
    isSubscriber,
    subscriberPackage,
    timestamp,
    date
  } = billingData;

  const handlePay = () => {
    setPaid(true);
    setTimeout(() => {
      onConfirmPayment(billingData, paymentMethod);
      setPaid(false);
    }, 700);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="admin-login-overlay show" style={{ zIndex: 10050 }}>
      <div 
        className="admin-login-card" 
        style={{ 
          maxWidth: '520px', 
          width: '94%',
          background: 'linear-gradient(145deg, rgba(16, 23, 36, 0.98), rgba(7, 10, 17, 0.99))',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          boxShadow: '0 30px 100px rgba(0,0,0,0.8), 0 0 40px rgba(226, 29, 43, 0.15)'
        }}
      >
        <button 
          className="login-close" 
          onClick={onClose}
          style={{ position: 'absolute', top: '16px', right: '16px' }}
        >
          ×
        </button>

        {/* Modal Header */}
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <span style={{ 
            fontSize: '10px', 
            letterSpacing: '2px', 
            textTransform: 'uppercase', 
            fontWeight: 800, 
            color: '#ff4b52',
            background: 'rgba(239, 68, 68, 0.12)',
            padding: '4px 12px',
            borderRadius: '999px',
            display: 'inline-block',
            marginBottom: '8px'
          }}>
            POS KASIR KELUAR · SMART CHECKOUT
          </span>
          <h2 style={{ color: '#fff', fontSize: '22px', margin: 0, fontWeight: 800 }}>
            Struk Pembayaran Parkir
          </h2>
          <p style={{ color: '#94a3b8', fontSize: '12px', margin: '4px 0 0 0' }}>
            ID Akses: <span style={{ color: '#fff', fontWeight: 600 }}>{vehicle.ktm}</span> · {date} {timestamp}
          </p>
        </div>

        {/* Vehicle & Member Summary Card */}
        <div style={{
          background: 'rgba(255, 255, 255, 0.03)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: '14px',
          padding: '14px 18px',
          marginBottom: '16px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <div>
              <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase' }}>Pengemudi / Pemilik</span>
              <div style={{ fontSize: '15px', fontWeight: 700, color: '#fff' }}>{vehicle.name}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase' }}>Plat Nomor</span>
              <div style={{ 
                fontSize: '13px', 
                fontWeight: 800, 
                color: '#fff',
                background: '#0f172a',
                padding: '3px 8px',
                borderRadius: '6px',
                border: '1px solid rgba(255, 255, 255, 0.1)'
              }}>
                {vehicle.plat}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#94a3b8', borderTop: '1px dashed rgba(255,255,255,0.08)', paddingTop: '8px' }}>
            <span>Jenis: <strong style={{ color: '#e2e8f0' }}>{vehicle.type}</strong> ({vehicle.model || vehicle.brand || '-'})</span>
            <span>Durasi: <strong style={{ color: '#38bdf8' }}>{durationHours} Jam</strong></span>
          </div>

          {isSubscriber && (
            <div style={{
              marginTop: '10px',
              padding: '6px 12px',
              borderRadius: '8px',
              background: 'rgba(16, 185, 129, 0.12)',
              border: '1px solid rgba(16, 185, 129, 0.3)',
              color: '#34d399',
              fontSize: '11px',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <span>🛡️ MEMBER TERVERIFIKASI:</span>
              <span>Paket Langganan Aktif ({subscriberPackage || 'MEMBER'}) — Bebas Biaya Parkir</span>
            </div>
          )}
        </div>

        {/* Breakdown Tarif */}
        <div style={{
          background: 'rgba(0, 0, 0, 0.25)',
          borderRadius: '12px',
          padding: '12px 16px',
          fontSize: '12px',
          marginBottom: '18px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94a3b8', marginBottom: '6px' }}>
            <span>Tarif Jam Pertama</span>
            <span style={{ color: '#fff' }}>Rp {fmt(baseRate)}</span>
          </div>
          {durationHours > 1 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94a3b8', marginBottom: '6px' }}>
              <span>Tarif Jam Lanjutan ({durationHours - 1} jam × Rp {fmt(hourlyRate)})</span>
              <span style={{ color: '#fff' }}>Rp {fmt((durationHours - 1) * hourlyRate)}</span>
            </div>
          )}
          {discount > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#34d399', marginBottom: '6px' }}>
              <span>Diskon Subscription Member</span>
              <span>- Rp {fmt(discount)}</span>
            </div>
          )}
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '1px solid rgba(255, 255, 255, 0.1)',
            paddingTop: '8px',
            marginTop: '6px'
          }}>
            <span style={{ fontSize: '13px', fontWeight: 700, color: '#fff' }}>Total Tagihan</span>
            <span style={{ fontSize: '20px', fontWeight: 900, color: finalFee === 0 ? '#34d399' : '#fbbf24' }}>
              {finalFee === 0 ? 'GRATIS (Rp 0)' : `Rp ${fmt(finalFee)}`}
            </span>
          </div>
        </div>

        {/* Pilihan Metode Pembayaran (Hanya tampil jika ada biaya) */}
        {finalFee > 0 && (
          <div style={{ marginBottom: '18px' }}>
            <label style={{ display: 'block', fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', marginBottom: '8px' }}>
              Pilih Metode Pembayaran
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
              {[
                { id: 'QRIS', label: '📱 QRIS Dinamis' },
                { id: 'EMONEY', label: '💳 E-Money / Tap' },
                { id: 'TUNAI', label: '💵 Tunai di Pos' }
              ].map(m => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaymentMethod(m.id)}
                  style={{
                    padding: '10px 8px',
                    borderRadius: '10px',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    border: paymentMethod === m.id ? '1px solid #ef4444' : '1px solid rgba(255,255,255,0.08)',
                    background: paymentMethod === m.id ? 'rgba(239, 68, 68, 0.15)' : 'rgba(255,255,255,0.03)',
                    color: paymentMethod === m.id ? '#ff6469' : '#94a3b8'
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {paymentMethod === 'QRIS' && (
              <div style={{
                marginTop: '12px',
                textAlign: 'center',
                padding: '12px',
                borderRadius: '12px',
                background: '#fff',
                color: '#000'
              }}>
                <img 
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=SMARTPARK_PAY_${vehicle.ktm}_${finalFee}`} 
                  alt="QRIS" 
                  style={{ width: '100px', height: '100px', margin: '0 auto', display: 'block' }}
                />
                <div style={{ fontSize: '11px', fontWeight: 800, marginTop: '6px' }}>QRIS RESMI PARKIR</div>
                <div style={{ fontSize: '10px', color: '#475569' }}>Scan via BCA Mobile / GoPay / OVO / DANA</div>
              </div>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            type="button"
            className="btn primary text-white"
            onClick={handlePay}
            disabled={paid}
            style={{
              flex: 2,
              padding: '13px',
              fontSize: '13px',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >
            {paid ? '⏳ Memproses...' : (finalFee === 0 ? '✓ Buka Gate (Akses Member)' : `✓ Konfirmasi Bayar (Rp ${fmt(finalFee)})`)}
          </button>
          <button
            type="button"
            className="btn text-white"
            onClick={handlePrint}
            style={{
              flex: 1,
              padding: '13px',
              fontSize: '12px',
              background: 'rgba(255,255,255,0.06)'
            }}
          >
            🖨️ Cetak
          </button>
        </div>
      </div>
    </div>
  );
}
