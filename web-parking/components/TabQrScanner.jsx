'use client';
import React, { useState, useContext } from 'react';
import { ParkingContext } from '../context/ParkingContext';

export default function TabQrScanner({ onOpenBilling }) {
  const { data, occ, logActivity, findVehicle, setVehicleStatus, showToast, brand } = useContext(ParkingContext);
  const [selectedKtm, setSelectedKtm] = useState(data.vehicles[0]?.ktm || 'ICT001');
  const [manualCode, setManualCode] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState(null);
  const [qrType, setQrType] = useState('registered'); // 'registered' | 'visitor'
  const [visitorName, setVisitorName] = useState('');
  const [visitorPlat, setVisitorPlat] = useState('');
  const [generatedVisitorQR, setGeneratedVisitorQR] = useState(null);

  const currentVehicle = findVehicle(selectedKtm) || data.vehicles[0];

  const handleSimulateScan = () => {
    const targetKtm = manualCode.trim() || selectedKtm;
    const v = findVehicle(targetKtm);

    if (!v) {
      showToast('QR Code tidak valid / Kendaraan tidak terdaftar!', 'error');
      setScanResult({ success: false, message: 'Data tidak ditemukan di sistem' });
      return;
    }

    setIsScanning(true);
    setScanResult(null);

    setTimeout(() => {
      setIsScanning(false);
      const isInside = v.status === 'INSIDE';

      if (!isInside) {
        // TAP IN via QR
        if (occ() >= (data.capacity || 500)) {
          showToast('Scan QR Gagal: Kapasitas Parkir Penuh!', 'error');
          setScanResult({ success: false, message: 'Parkir Penuh' });
          return;
        }

        setVehicleStatus(v.ktm, 'INSIDE');
        logActivity(v.ktm, 'QR TAP IN', 'SUCCESS');
        showToast(`Scan QR Berhasil! ${v.name} Masuk Parkir`, 'success');
        setScanResult({
          success: true,
          action: 'TAP IN',
          vehicle: v,
          message: 'Gate Terbuka Otomatis. Silakan Masuk.'
        });
      } else {
        // TAP OUT via QR -> triggers checkout / billing
        setVehicleStatus(v.ktm, 'OUTSIDE');
        logActivity(v.ktm, 'QR TAP OUT', 'SUCCESS');
        showToast(`Scan QR Berhasil! ${v.name} Keluar Parkir`, 'success');
        setScanResult({
          success: true,
          action: 'TAP OUT',
          vehicle: v,
          message: 'Gate Terbuka Otomatis. Terima Kasih.'
        });

        if (onOpenBilling) {
          onOpenBilling(v);
        }
      }
    }, 1200);
  };

  const handleGenerateVisitorPass = (e) => {
    e.preventDefault();
    if (!visitorName || !visitorPlat) {
      return showToast('Isi nama tamu dan plat nomor!', 'error');
    }
    const visitorId = `VISITOR-${Math.floor(1000 + Math.random() * 9000)}`;
    setGeneratedVisitorQR({
      id: visitorId,
      name: visitorName,
      plat: visitorPlat,
      issuedAt: new Date().toLocaleTimeString('id-ID'),
      expiry: '24 Jam'
    });
    showToast(`Tiket Tamu ${visitorId} berhasil dibuat!`, 'success');
  };

  return (
    <div id="dashQr">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h3 className="text-white">QR Code Backup & Visitor Gate Scanner</h3>
          <p className="sub text-slate-400">Simulasi scan akses cadangan RFID / Tiket Tamu tanpa kontak fisik.</p>
        </div>
        <div className="mode-toggle">
          <button 
            className={qrType === 'registered' ? 'active' : ''} 
            onClick={() => setQrType('registered')}
          >
            MEMBER / TERDAFTAR
          </button>
          <button 
            className={qrType === 'visitor' ? 'active' : ''} 
            onClick={() => setQrType('visitor')}
          >
            TIKET TAMU (VISITOR)
          </button>
        </div>
      </div>

      {qrType === 'registered' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '18px' }}>
          {/* Scanner Simulation Panel */}
          <div className="panel reveal show" style={{ textAlign: 'center' }}>
            <h4 className="text-white" style={{ marginBottom: '16px' }}>📷 Optical QR Scanner Simulator</h4>

            {/* Viewfinder Window */}
            <div style={{
              width: '240px',
              height: '240px',
              margin: '0 auto 18px',
              borderRadius: '20px',
              border: isScanning ? '3px solid #10b981' : '3px dashed rgba(255,255,255,0.2)',
              background: '#04070e',
              position: 'relative',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: isScanning ? '0 0 35px rgba(16,185,129,0.3)' : 'none',
              transition: 'all 0.3s'
            }}>
              {/* QR Code image in scanner */}
              {currentVehicle && (
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=SMARTPARK_${currentVehicle.ktm}_${currentVehicle.plat}`}
                  alt="QR"
                  style={{
                    width: '160px',
                    height: '160px',
                    borderRadius: '10px',
                    filter: isScanning ? 'brightness(1.15)' : 'brightness(0.9)',
                    transition: 'all 0.3s'
                  }}
                />
              )}

              {/* Animated Laser Scanning Beam */}
              {isScanning && (
                <div style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: '3px',
                  background: 'linear-gradient(90deg, transparent, #10b981, #53e49b, transparent)',
                  boxShadow: '0 0 15px #10b981',
                  animation: 'scanBeam 1.2s ease-in-out infinite'
                }} />
              )}

              {/* Corner markers */}
              <div style={{ position: 'absolute', top: '10px', left: '10px', width: '16px', height: '16px', borderTop: '3px solid #ef4444', borderLeft: '3px solid #ef4444' }} />
              <div style={{ position: 'absolute', top: '10px', right: '10px', width: '16px', height: '16px', borderTop: '3px solid #ef4444', borderRight: '3px solid #ef4444' }} />
              <div style={{ position: 'absolute', bottom: '10px', left: '10px', width: '16px', height: '16px', borderBottom: '3px solid #ef4444', borderLeft: '3px solid #ef4444' }} />
              <div style={{ position: 'absolute', bottom: '10px', right: '10px', width: '16px', height: '16px', borderBottom: '3px solid #ef4444', borderRight: '3px solid #ef4444' }} />
            </div>

            <b className="text-white block" style={{ fontSize: '15px' }}>
              QR ACCESS CODE: <span style={{ color: '#ff4b52', fontFamily: 'monospace' }}>{currentVehicle?.ktm}</span>
            </b>
            <p className="sub text-slate-400 mt-1">
              Plat: <strong style={{ color: '#fff' }}>{currentVehicle?.plat}</strong> · Status: <span style={{ color: currentVehicle?.status === 'INSIDE' ? '#ff6269' : '#53e49b', fontWeight: 700 }}>{currentVehicle?.status}</span>
            </p>

            <button
              className="btn primary text-white mt-4"
              onClick={handleSimulateScan}
              disabled={isScanning}
              style={{
                width: '100%',
                maxWidth: '280px',
                padding: '12px 20px',
                margin: '16px auto 0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px'
              }}
            >
              {isScanning ? '🔍 Mendeteksi QR...' : '⚡ SIMULATE SCAN QR GATE'}
            </button>

            {/* Scan Result Feedback */}
            {scanResult && (
              <div style={{
                marginTop: '16px',
                padding: '12px',
                borderRadius: '12px',
                background: scanResult.success ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                border: scanResult.success ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(239, 68, 68, 0.3)',
                color: scanResult.success ? '#34d399' : '#f87171',
                fontSize: '12px',
                fontWeight: 600
              }}>
                <div>{scanResult.success ? `✅ AKSES DIIZINKAN [${scanResult.action}]` : '❌ AKSES DITOLAK'}</div>
                <div style={{ color: '#cbd5e1', fontSize: '11px', marginTop: '4px' }}>{scanResult.message}</div>
              </div>
            )}
          </div>

          {/* Selector / Target Config Panel */}
          <div className="panel reveal show">
            <h4 className="text-white" style={{ marginBottom: '16px' }}>🎯 Pilih Target Uji Coba QR</h4>
            <div style={{ marginBottom: '14px' }}>
              <label className="sub text-slate-400" style={{ display: 'block', marginBottom: '6px' }}>Pilih dari Data Kendaraan</label>
              <select
                value={selectedKtm}
                onChange={(e) => {
                  setSelectedKtm(e.target.value);
                  setManualCode('');
                  setScanResult(null);
                }}
                style={{
                  width: '100%',
                  background: '#08101b',
                  color: 'white',
                  border: '1px solid var(--line)',
                  padding: '12px',
                  borderRadius: '10px',
                  fontSize: '13px'
                }}
              >
                {data.vehicles.slice(0, 25).map(v => (
                  <option key={v.ktm} value={v.ktm}>
                    {v.ktm} — {v.name} ({v.plat} · {v.type} · {v.status})
                  </option>
                ))}
              </select>
            </div>

            <div style={{ marginBottom: '14px' }}>
              <label className="sub text-slate-400" style={{ display: 'block', marginBottom: '6px' }}>Atau Masukkan Manual ID / Plat</label>
              <input
                type="text"
                placeholder="Contoh: ICT01 atau D 1234 ABC"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                style={{
                  width: '100%',
                  background: '#08101b',
                  color: 'white',
                  border: '1px solid var(--line)',
                  padding: '12px',
                  borderRadius: '10px',
                  fontSize: '13px'
                }}
              />
            </div>

            <div style={{
              background: 'rgba(255,255,255,0.03)',
              borderRadius: '12px',
              padding: '14px',
              fontSize: '12px',
              color: '#94a3b8',
              lineHeight: 1.6
            }}>
              <div style={{ fontWeight: 700, color: '#fff', marginBottom: '4px' }}>ℹ️ Cara Kerja Backup QR:</div>
              <ol style={{ paddingLeft: '18px', margin: 0 }}>
                <li>Pengemudi menampilkan QR code dari layar ponsel atau kartu cetak.</li>
                <li>Sensor kamera di gerbang memindai kode QR dalam jarak 10-30 cm.</li>
                <li>Sistem memvalidasi status kendaraan & otomatis menggerakkan palang gate.</li>
                <li>Jika berstatus INSIDE, saat scan akan membuka popup kasir keluar untuk konfirmasi pembayaran.</li>
              </ol>
            </div>
          </div>
        </div>
      )}

      {qrType === 'visitor' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px' }}>
          {/* Visitor Pass Generator Form */}
          <div className="panel reveal show">
            <h4 className="text-white" style={{ marginBottom: '16px' }}>🎟️ Terbitkan Tiket Tamu (Guest QR Pass)</h4>
            <form onSubmit={handleGenerateVisitorPass}>
              <div style={{ marginBottom: '12px' }}>
                <label className="sub text-slate-400" style={{ display: 'block', marginBottom: '6px' }}>Nama Lengkap Tamu / Tamu Instansi</label>
                <input
                  type="text"
                  placeholder="Contoh: Budi Santoso (PT Mitra Abadi)"
                  value={visitorName}
                  onChange={(e) => setVisitorName(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    background: '#08101b',
                    color: 'white',
                    border: '1px solid var(--line)',
                    padding: '11px',
                    borderRadius: '10px',
                    fontSize: '13px'
                  }}
                />
              </div>

              <div style={{ marginBottom: '14px' }}>
                <label className="sub text-slate-400" style={{ display: 'block', marginBottom: '6px' }}>Nomor Plat Kendaraan Tamu</label>
                <input
                  type="text"
                  placeholder="Contoh: B 1999 ZZZ"
                  value={visitorPlat}
                  onChange={(e) => setVisitorPlat(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    background: '#08101b',
                    color: 'white',
                    border: '1px solid var(--line)',
                    padding: '11px',
                    borderRadius: '10px',
                    fontSize: '13px'
                  }}
                />
              </div>

              <button type="submit" className="btn primary text-white" style={{ width: '100%', padding: '12px' }}>
                ✓ Terbitkan E-Pass Tamu
              </button>
            </form>
          </div>

          {/* Generated Visitor Pass Card */}
          <div className="panel reveal show" style={{ textAlign: 'center' }}>
            <h4 className="text-white" style={{ marginBottom: '16px' }}>📱 Preview Tiket QR Tamu</h4>
            {generatedVisitorQR ? (
              <div style={{
                background: '#fff',
                color: '#0f172a',
                borderRadius: '16px',
                padding: '20px',
                maxWidth: '280px',
                margin: '0 auto',
                boxShadow: '0 10px 40px rgba(0,0,0,0.5)'
              }}>
                <div style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '1px', color: '#e11d48' }}>VISITOR GUEST PASS</div>
                <div style={{ fontSize: '16px', fontWeight: 900, marginTop: '2px' }}>{generatedVisitorQR.name}</div>
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>{generatedVisitorQR.plat}</div>
                <div style={{ margin: '14px 0' }}>
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=SMARTPARK_GUEST_${generatedVisitorQR.id}_${generatedVisitorQR.plat}`}
                    alt="Visitor QR"
                    style={{ width: '130px', height: '130px', margin: '0 auto', display: 'block' }}
                  />
                </div>
                <div style={{ fontSize: '11px', color: '#64748b' }}>Kode: <strong>{generatedVisitorQR.id}</strong></div>
                <div style={{ fontSize: '10px', color: '#10b981', fontWeight: 700, marginTop: '4px' }}>Berlaku: 24 Jam sejak {generatedVisitorQR.issuedAt}</div>
              </div>
            ) : (
              <div style={{ padding: '40px 20px', color: '#64748b', fontSize: '13px' }}>
                Isi form di samping untuk menerbitkan tiket tamu digital.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
