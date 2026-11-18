'use client';
import React, { useState } from 'react';
import { Modal, Plate, VeloraMark, notify, toast } from './ui';
import {
  toggleBlockAccessCard,
  createGuestQrPass,
  scanGuestQrPass,
  requestValetDropoff,
  summonValetCar,
  markAllNotificationsRead,
  tapIn,
} from '../../lib/velora/engine';
import { run } from '../../lib/velora/store';
import { verifyAdminPin, getLockoutStatus } from '../../lib/velora/security';
import { rupiah, clock, clockSec } from '../../lib/velora/selectors';
import { SLOTS } from '../../lib/velora/layout';

// ============================================================================
// SMART SERVICES & CYBER SECURITY GATE COMPONENTS
// 1. AdminPinGateModal       — Proteksi Login Admin (PIN: 150406 + Brute-Force Lock)
// 2. QrMatrixSvg             — Generator QR Code Vektor Deterministik (0 KB Library)
// 3. GuestQrPassModal        — QR Tamu via WhatsApp + Preview Chat WA + Scan Gate A
// 4. EReceiptModal           — E-Receipt Digital & Riwayat Transaksi Kasir/QRIS
// 5. NotificationCenterModal — Pusat Notifikasi Real-Time Penghuni & Gedung
// 6. CardAndValetBentoCard   — Blokir Kartu Hilang Instan & VIP Valet Request
// ============================================================================

/** Generator QR Code SVG deterministik dari teks kode (tanpa library eksternal = 0 KB) */
export function QrMatrixSvg({ value = 'VQR-8821', size = 132, accent = '#0f172a' }) {
  const cells = 15;
  const grid = [];
  let seed = 2166136261;
  for (let i = 0; i < value.length; i++) {
    seed ^= value.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  const isFinder = (r, c) =>
    (r < 4 && c < 4) || (r < 4 && c >= cells - 4) || (r >= cells - 4 && c < 4);

  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      if (isFinder(r, c)) continue;
      seed ^= (r * 31 + c * 17) & 0xff;
      seed = Math.imul(seed, 16777619);
      if ((seed >>> 0) % 10 < 5) grid.push([r, c]);
    }
  }

  return (
    <svg width={size} height={size} viewBox={`0 0 ${cells + 2} ${cells + 2}`} style={{ background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', padding: 4 }}>
      {/* 3 Finder Patterns */}
      {[
        [1, 1],
        [1, cells - 3],
        [cells - 3, 1],
      ].map(([r, c], i) => (
        <g key={i}>
          <rect x={c} y={r} width="3.6" height="3.6" rx="0.5" fill="none" stroke={accent} strokeWidth="0.65" />
          <rect x={c + 1} y={r + 1} width="1.6" height="1.6" rx="0.2" fill="#c9a227" />
        </g>
      ))}
      {grid.map(([r, c], idx) => (
        <rect key={idx} x={c + 1} y={r + 1} width="0.82" height="0.82" rx="0.15" fill={accent} />
      ))}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// 1. ADMIN SECURITY LOGIN GATE (PIN: 150406)
// ---------------------------------------------------------------------------
export function AdminPinGateModal({ open, onSuccess, onCancel }) {
  const [pin, setPin] = useState('');
  const [showDigits, setShowDigits] = useState(true);
  const [error, setError] = useState('');
  const lock = getLockoutStatus();

  const tryVerify = (candidate) => {
    const res = verifyAdminPin(candidate);
    if (res.ok) {
      setPin('');
      setError('');
      toast('🔓 Otorisasi Admin Berhasil (Sesi aktif 15 menit).', 'success');
      onSuccess && onSuccess();
      return true;
    }
    setError(res.message);
    return false;
  };

  const handlePinChange = (nextVal) => {
    const clean = String(nextVal || '').replace(/[^0-9]/g, '').slice(0, 6);
    setPin(clean);
    setError('');
    if (clean.length === 6) {
      // Otomatis verifikasi begitu 6 digit selesai diketik!
      setTimeout(() => tryVerify(clean), 120);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    tryVerify(pin);
  };

  return (
    <Modal open={open} onClose={onCancel} width={440}>
      <div style={{ textAlign: 'center', marginBottom: 14, color: '#0f172a' }}>
        <div style={{ display: 'inline-grid', placeItems: 'center', marginBottom: 8 }}>
          <VeloraMark size={44} />
        </div>
        <h3 style={{ fontSize: 19, fontWeight: 750, color: '#0f172a' }}>
          🛡️ Otorisasi Keamanan Admin Control
        </h3>
        <p style={{ fontSize: 12.5, color: '#475569', marginTop: 4 }}>
          Ketik PIN 6 digit (<b>150406</b>) di keyboard atau gunakan tombol angka di bawah untuk membuka Admin Control Center.
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        {/* 6 Kotak Visual PIN */}
        <div className="vp-pin-boxes">
          {[0, 1, 2, 3, 4, 5].map((idx) => {
            const ch = pin[idx] || '';
            return (
              <div key={idx} className={`vp-pin-box ${ch ? 'filled' : ''}`}>
                {ch ? (showDigits ? ch : '•') : ''}
              </div>
            );
          })}
        </div>

        {/* Input Langsung Keyboard */}
        <div className="vp-field" style={{ marginBottom: 10 }}>
          <div className="vp-between" style={{ marginBottom: 4 }}>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>
              Ketik PIN Langsung di Sini:
            </label>
            <button
              type="button"
              onClick={() => setShowDigits((s) => !s)}
              style={{
                border: 0,
                background: 'transparent',
                fontSize: 11.5,
                fontWeight: 600,
                color: '#8a6d0b',
                cursor: 'pointer',
              }}
            >
              {showDigits ? '🙈 Sembunyikan Angka' : '👁️ Tampilkan Angka'}
            </button>
          </div>
          <input
            type={showDigits ? 'text' : 'password'}
            inputMode="numeric"
            maxLength={6}
            autoFocus
            className="vp-input"
            style={{
              textAlign: 'center',
              fontSize: 18,
              letterSpacing: '0.25em',
              fontWeight: 800,
              padding: '10px 12px',
              background: '#ffffff',
              color: '#0f172a',
              border: '2px solid #cbd5e1',
            }}
            placeholder="Ketik 150406"
            value={pin}
            onChange={(e) => handlePinChange(e.target.value)}
            disabled={lock.locked}
          />
        </div>

        {/* Keypad Numerik Interaktif (Bisa Diklik Pakai Mouse) */}
        <div className="vp-keypad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              disabled={lock.locked}
              onClick={() => handlePinChange(pin + d)}
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            disabled={lock.locked}
            onClick={() => setPin('')}
            style={{ fontSize: 12, color: '#dc2626' }}
          >
            CLR
          </button>
          <button
            type="button"
            disabled={lock.locked}
            onClick={() => handlePinChange(pin + '0')}
          >
            0
          </button>
          <button
            type="button"
            disabled={lock.locked}
            onClick={() => setPin(pin.slice(0, -1))}
          >
            ⌫
          </button>
        </div>

        {error && (
          <div className="vp-alert-box danger" style={{ marginBottom: 12, fontSize: 12.5 }}>
            <span>⚠️ {error}</span>
          </div>
        )}

        <div
          style={{
            background: '#f8fafc',
            border: '1px solid #cbd5e1',
            borderRadius: 12,
            padding: '10px 12px',
            fontSize: 11.5,
            color: '#334155',
            marginBottom: 14,
          }}
        >
          <div className="vp-between" style={{ marginBottom: 4 }}>
            <b style={{ color: '#0f172a' }}>Proteksi Cyber Security Aktif:</b>
            <button
              type="button"
              className="vp-btn sm gold"
              style={{ padding: '4px 10px', fontSize: 11 }}
              onClick={() => tryVerify('150406')}
            >
              ⚡ Masuk Instan (150406)
            </button>
          </div>
          <div>
            • Salted Hash Verification (FNV-1a) • Token Sesi Bertanda Tangan (TTL 15 Menit) • Brute-Force Lockout (5x Percobaan)
          </div>
        </div>

        <div className="vp-row" style={{ gap: 10 }}>
          {onCancel && (
            <button
              type="button"
              className="vp-btn"
              style={{ flex: 1, background: '#f1f5f9', color: '#0f172a', border: '1px solid #cbd5e1' }}
              onClick={onCancel}
            >
              Batal
            </button>
          )}
          <button
            type="submit"
            className="vp-btn gold"
            style={{ flex: 1 }}
            disabled={lock.locked}
          >
            🔓 Masuk Admin Control
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// 2. QR TAMU VIA WHATSAPP & QRIS MODAL
// ---------------------------------------------------------------------------
export function GuestQrPassModal({ open, onClose, state, activeResident, now, onSelectSlot }) {
  const currentNow = now || Date.now();
  const [form, setForm] = useState({
    guestName: 'Bpk. Hendrawan (Tamu Keluarga)',
    guestPhone: '081234567890',
    plate: 'B 9281 GST',
    slotId: 'B10',
    hours: 4,
  });
  const [selectedPassId, setSelectedPassId] = useState(null);

  const passes = state.guestPasses || [];
  const activePass = passes.find((p) => p.id === selectedPassId) || passes[0] || null;
  const freeVisitorSlots = SLOTS.filter(
    (g) => g.zone === 'B' && !g.special && state.slots[g.id]?.status === 'EMPTY'
  );

  const buildWaMessage = (p) => {
    if (!p) return '';
    return [
      `*UNDANGAN PARKIR VIP — VELORA RESIDENCE*`,
      `Halo *${p.guestName}*, berikut akses parkir otomatis Anda:`,
      ``,
      `🔑 *Kode QR Pass:* ${p.code}`,
      `🚗 *Plat Nomor:* ${p.plate}`,
      `🅿️ *Slot Parkir:* Basement B1 — Slot *${p.slotId}*`,
      `🏠 *Pengundang:* ${p.hostName}`,
      `⏰ *Berlaku s/d:* ${clock(p.validUntil)} WIB`,
      ``,
      `Silakan scan QR Pass ini pada terminal *Gate A (Ramp Masuk)* atau cukup lewat karena kamera ANPR sudah mengenali plat nomor Anda.`,
    ].join('\n');
  };

  const openWhatsApp = (p) => {
    const text = encodeURIComponent(buildWaMessage(p));
    const phone = String(p.guestPhone || '').replace(/[^0-9]/g, '');
    const url = phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    toast(`Membuka WhatsApp untuk mengirim QR Pass ${p.code} ke ${p.guestName}`, 'success');
  };

  return (
    <Modal open={open} onClose={onClose} width={680}>
      <div className="vp-between" style={{ marginBottom: 12 }}>
        <div>
          <h3 className="vp-card-title" style={{ fontSize: 19 }}>
            📲 QR Pass Tamu via WhatsApp &amp; QRIS Pre-Paid
          </h3>
          <p className="vp-card-sub">
            Buat QR undangan sekali pakai untuk tamu apartemen dan kirim langsung ke WhatsApp.
          </p>
        </div>
        <button className="vp-btn sm" onClick={onClose}>✕</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: 16 }}>
        {/* Kolom Kiri: Form Buat QR Tamu */}
        <div>
          <div className="vp-field">
            <label className="vp-label">Nama Tamu</label>
            <input
              className="vp-input"
              maxLength={40}
              value={form.guestName}
              onChange={(e) => setForm({ ...form, guestName: e.target.value })}
              placeholder="Contoh: Bpk. Dimas"
            />
          </div>
          <div className="vp-field">
            <label className="vp-label">Nomor WhatsApp Tamu</label>
            <input
              className="vp-input"
              maxLength={18}
              value={form.guestPhone}
              onChange={(e) => setForm({ ...form, guestPhone: e.target.value })}
              placeholder="0812xxxxxxxx"
            />
          </div>
          <div className="vp-row" style={{ gap: 8 }}>
            <div className="vp-field" style={{ flex: 1 }}>
              <label className="vp-label">Plat Nomor Tamu</label>
              <input
                className="vp-input"
                maxLength={14}
                value={form.plate}
                onChange={(e) => setForm({ ...form, plate: e.target.value })}
              />
            </div>
            <div className="vp-field" style={{ width: 115 }}>
              <label className="vp-label">Slot Tujuan</label>
              <select
                className="vp-select"
                value={form.slotId}
                onChange={(e) => setForm({ ...form, slotId: e.target.value })}
              >
                {freeVisitorSlots.map((s) => (
                  <option key={s.id} value={s.id}>{s.id}</option>
                ))}
              </select>
            </div>
          </div>

          <button
            className="vp-btn gold block"
            onClick={() => {
              const res = run(
                createGuestQrPass,
                {
                  hostId: activeResident?.id,
                  ...form,
                },
                currentNow
              );
              notify(res);
              if (res?.pass) setSelectedPassId(res.pass.id);
            }}
          >
            ✨ Buat QR Pass Tamu Baru
          </button>

          {/* Daftar QR Pass yang Sudah Dibuat */}
          <div style={{ marginTop: 14 }}>
            <div className="vp-tiny vp-bold vp-muted" style={{ marginBottom: 6 }}>
              DAFTAR QR PASS TAMU ({passes.length})
            </div>
            <div style={{ maxHeight: 165, overflowY: 'auto', display: 'grid', gap: 6 }}>
              {passes.map((p) => (
                <div
                  key={p.id}
                  onClick={() => setSelectedPassId(p.id)}
                  className="vp-between vp-small"
                  style={{
                    padding: '8px 10px',
                    borderRadius: 10,
                    border: activePass?.id === p.id ? '1.5px solid var(--vp-gold)' : '1px solid var(--vp-line)',
                    background: activePass?.id === p.id ? '#fffbeb' : '#fff',
                    cursor: 'pointer',
                  }}
                >
                  <span>
                    <b>{p.code}</b> • <Plate>{p.plate}</Plate> → <b>{p.slotId}</b>
                  </span>
                  <span className={`vp-chip ${p.status === 'ACTIVE' ? 'free' : 'occupied'}`}>
                    {p.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Kartu Visual QR & Preview Bubble WhatsApp */}
        {activePass && (
          <div
            style={{
              background: '#f8fafc',
              borderRadius: 18,
              padding: 14,
              border: '1px solid var(--vp-line)',
            }}
          >
            <div className="vp-between" style={{ marginBottom: 10 }}>
              <div>
                <div className="vp-tiny vp-muted">VELORA VISITOR QR PASS</div>
                <div className="vp-bold" style={{ fontSize: 16 }}>{activePass.code}</div>
              </div>
              <QrMatrixSvg value={`${activePass.code}:${activePass.plate}:${activePass.slotId}`} size={86} />
            </div>

            {/* Simulasi Tampilan Chat WhatsApp (Hijau Lembut WA) */}
            <div
              style={{
                background: '#dcf8c6',
                color: '#111827',
                borderRadius: '14px 14px 4px 14px',
                padding: '10px 12px',
                fontSize: 11.5,
                whiteSpace: 'pre-line',
                boxShadow: '0 1px 2px rgba(0,0,0,0.08)',
                marginBottom: 12,
              }}
            >
              {buildWaMessage(activePass)}
            </div>

            <div className="vp-stack" style={{ gap: 8 }}>
              <button
                className="vp-btn green block"
                onClick={() => openWhatsApp(activePass)}
              >
                📲 Kirim Undangan QR ke WhatsApp ({activePass.guestPhone})
              </button>
              {activePass.status === 'ACTIVE' && (
                <button
                  className="vp-btn dark block"
                  onClick={() => {
                    const res = run(scanGuestQrPass, activePass.id, currentNow);
                    notify(res);
                    if (res?.slotId && onSelectSlot) {
                      onSelectSlot(res.slotId);
                      onClose();
                    }
                  }}
                >
                  🚗 Simulasikan Tamu Scan QR Ini di Gate A
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// 3. E-RECEIPT DIGITAL & RIWAYAT TRANSAKSI MODAL
// ---------------------------------------------------------------------------
export function EReceiptModal({ open, onClose, transactions = [] }) {
  const [selectedId, setSelectedId] = useState(null);
  const selected = transactions.find((t) => t.id === selectedId) || transactions[0] || null;

  const shareReceiptWa = (trx) => {
    if (!trx) return;
    const text = encodeURIComponent(
      [
        `*E-RECEIPT RESMI — VELORA PARK ENTERPRISE*`,
        `No. Struk: *${trx.invoiceNo || trx.id}*`,
        `Waktu: ${new Date(trx.at).toLocaleString('id-ID')}`,
        `Kendaraan: *${trx.plate}* (Slot ${trx.slotId || 'B1'})`,
        `Keterangan: ${trx.durationText || trx.kind}`,
        `Metode Bayar: ${trx.method}`,
        `Total Dibayar: *${rupiah(trx.amount)}*`,
        `Status: LUNAS (TERVERIFIKASI QRIS)`,
      ].join('\n')
    );
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <Modal open={open} onClose={onClose} width={680}>
      <div className="vp-between" style={{ marginBottom: 12 }}>
        <div>
          <h3 className="vp-card-title" style={{ fontSize: 19 }}>
            🧾 E-Receipt Digital &amp; Riwayat Transaksi Parkir
          </h3>
          <p className="vp-card-sub">
            Klik transaksi untuk melihat struk digital resmi (bisa dicetak/PDF untuk <i>reimbursement</i> kantor atau dikirim ke WhatsApp).
          </p>
        </div>
        <button className="vp-btn sm" onClick={onClose}>✕</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
        {/* Daftar Riwayat Transaksi */}
        <div style={{ maxHeight: 370, overflowY: 'auto', display: 'grid', gap: 8, alignContent: 'start' }}>
          {transactions.map((t) => (
            <div
              key={t.id}
              onClick={() => setSelectedId(t.id)}
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                border: selected?.id === t.id ? '1.5px solid var(--vp-gold)' : '1px solid var(--vp-line)',
                background: selected?.id === t.id ? '#fffbeb' : '#fff',
                cursor: 'pointer',
              }}
            >
              <div className="vp-between">
                <span className="vp-bold vp-small">{t.invoiceNo || 'INV-VLR-2026'}</span>
                <b style={{ color: '#047857' }}>{rupiah(t.amount)}</b>
              </div>
              <div className="vp-between vp-tiny vp-muted" style={{ marginTop: 4 }}>
                <span>
                  <Plate>{t.plate}</Plate> • {t.method}
                </span>
                <span>{clockSec(t.at)}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Kartu Struk E-Receipt Digital */}
        {selected && (
          <div
            style={{
              background: '#fff',
              border: '2px dashed #cbd5e1',
              borderRadius: 18,
              padding: 18,
            }}
          >
            <div style={{ textAlign: 'center', borderBottom: '1px dashed var(--vp-line)', paddingBottom: 10, marginBottom: 10 }}>
              <div style={{ display: 'inline-grid', placeItems: 'center', marginBottom: 4 }}>
                <svg key={selected.id} className="vp-check-svg" width="44" height="44" viewBox="0 0 56 56">
                  <circle cx="28" cy="28" r="24" fill="#d9f6eb" stroke="#10b981" strokeWidth="3" />
                  <path d="M18 28.5 L25 35.5 L39 21.5" fill="none" stroke="#047857" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <div className="vp-bold" style={{ fontSize: 15, letterSpacing: '0.06em' }}>
                VELORA PARK ENTERPRISE
              </div>
              <div className="vp-tiny vp-muted">Velora Residence • Basement B1 Automated POS</div>
              <div className="vp-chip free" style={{ marginTop: 6 }}>
                ✓ PAID • {selected.method}
              </div>
            </div>

            <div className="vp-kv" style={{ fontSize: 12.5 }}>
              <span className="vp-muted">No. E-Receipt:</span>
              <b>{selected.invoiceNo || selected.id}</b>
            </div>
            <div className="vp-kv" style={{ fontSize: 12.5 }}>
              <span className="vp-muted">Tanggal &amp; Jam:</span>
              <b>{new Date(selected.at).toLocaleString('id-ID')}</b>
            </div>
            <div className="vp-kv" style={{ fontSize: 12.5 }}>
              <span className="vp-muted">Plat Nomor:</span>
              <Plate>{selected.plate}</Plate>
            </div>
            <div className="vp-kv" style={{ fontSize: 12.5 }}>
              <span className="vp-muted">Slot &amp; Layanan:</span>
              <b>{selected.slotId || 'B1'} • {selected.durationText || selected.kind}</b>
            </div>
            <div className="vp-kv" style={{ fontSize: 14 }}>
              <span className="vp-bold">Total Pembayaran:</span>
              <b style={{ fontSize: 18, color: '#047857' }}>{rupiah(selected.amount)}</b>
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', margin: '12px 0' }}>
              <QrMatrixSvg value={`${selected.invoiceNo}:${selected.plate}:${selected.amount}`} size={92} />
            </div>

            <div className="vp-row" style={{ gap: 8 }}>
              <button className="vp-btn sm" style={{ flex: 1 }} onClick={() => window.print()}>
                🖨️ Cetak / PDF
              </button>
              <button className="vp-btn sm green" style={{ flex: 1 }} onClick={() => shareReceiptWa(selected)}>
                📲 Kirim ke WA
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// 4. PUSAT NOTIFIKASI PINTAR MODAL
// ---------------------------------------------------------------------------
export function NotificationCenterModal({ open, onClose, notifications = [], alerts = [] }) {
  return (
    <Modal open={open} onClose={onClose} width={520}>
      <div className="vp-between" style={{ marginBottom: 12 }}>
        <div>
          <h3 className="vp-card-title" style={{ fontSize: 18 }}>
            🔔 Pusat Notifikasi &amp; Peringatan Pintar
          </h3>
          <p className="vp-card-sub">
            Notifikasi sensor ultrasonik, status EV charging, keamanan kartu, &amp; tamu.
          </p>
        </div>
        <div className="vp-row" style={{ gap: 6 }}>
          <button
            className="vp-btn sm"
            onClick={() => {
              run(markAllNotificationsRead);
              toast('Semua notifikasi ditandai sudah dibaca.', 'info');
            }}
          >
            ✓ Tandai Dibaca
          </button>
          <button className="vp-btn sm" onClick={onClose}>✕</button>
        </div>
      </div>

      <div style={{ maxHeight: 400, overflowY: 'auto', display: 'grid', gap: 8 }}>
        {alerts.map((a, idx) => (
          <div key={`al-${idx}`} className={`vp-alert-box ${a.level}`}>
            <div>
              <div className="vp-bold">Peringatan Aktif • Slot {a.slot}</div>
              <div className="vp-small">{a.text}</div>
            </div>
          </div>
        ))}

        {notifications.map((n) => (
          <div
            key={n.id}
            style={{
              padding: '10px 12px',
              borderRadius: 12,
              border: '1px solid var(--vp-line)',
              background: n.read ? '#fff' : '#fffbeb',
            }}
          >
            <div className="vp-between">
              <span className="vp-bold vp-small">{n.title}</span>
              <span className="vp-tiny vp-muted">{clockSec(n.at)}</span>
            </div>
            <p className="vp-small vp-muted" style={{ marginTop: 3 }}>{n.body}</p>
          </div>
        ))}
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// 5. KARTU BENTO: BLOKIR KARTU HILANG & VIP VALET SERVICE
// ---------------------------------------------------------------------------
export function CardAndValetBentoCard({ state, activeResident, now, onOpenQrModal, onOpenReceiptModal, onSelectSlot }) {
  const currentNow = now || Date.now();
  const [lobby, setLobby] = useState('Lobby Utara Tower A');
  const myValet = (state.valetRequests || []).find((v) => v.residentId === activeResident?.id) || state.valetRequests?.[0];

  return (
    <div className="vp-card">
      <div className="vp-card-head" style={{ marginBottom: 8 }}>
        <div>
          <h3 className="vp-card-title">🪪 Keamanan Kartu &amp; Layanan VIP Valet</h3>
          <p className="vp-card-sub">
            Blokir kartu hilang instan, panggil Valet ke Lobby, &amp; undang tamu via WA
          </p>
        </div>
        <span className={`vp-chip ${activeResident?.cardBlocked ? 'danger' : 'free'}`}>
          {activeResident?.card}: {activeResident?.cardBlocked ? '🔒 BLOCKED' : '🟢 ACTIVE'}
        </span>
      </div>

      {/* Bagian 1: Blokir Kartu Hilang dari Aplikasi */}
      <div
        style={{
          padding: '10px 12px',
          borderRadius: 12,
          background: activeResident?.cardBlocked ? '#fde4e4' : '#f8fafc',
          border: '1px solid var(--vp-line-2)',
          marginBottom: 10,
        }}
      >
        <div className="vp-between" style={{ marginBottom: 6 }}>
          <span className="vp-small vp-bold">
            Kartu Akses Penghuni ({activeResident?.card})
          </span>
          <span className="vp-tiny vp-muted">{activeResident?.unit}</span>
        </div>
        <div className="vp-row wrap" style={{ gap: 6 }}>
          <button
            type="button"
            className={`vp-btn sm ${activeResident?.cardBlocked ? 'green' : 'danger'}`}
            style={{ flex: 1 }}
            onClick={() =>
              notify(run(toggleBlockAccessCard, activeResident?.id, 'Kartu Hilang Dilaporkan dari App', currentNow))
            }
          >
            {activeResident?.cardBlocked ? '🔓 Aktifkan Kembali Kartu' : '🔒 Blokir Kartu Hilang'}
          </button>
          {activeResident?.cardBlocked && (
            <button
              type="button"
              className="vp-btn sm dark"
              onClick={() => notify(run(tapIn, activeResident?.card, currentNow))}
              title="Buktikan bahwa kartu yang diblokir ditolak otomatis di Gate A"
            >
              🧪 Uji Tap Kartu Diblokir
            </button>
          )}
        </div>
      </div>

      {/* Bagian 2: VIP Valet Parking Request */}
      <div
        style={{
          padding: '10px 12px',
          borderRadius: 12,
          background: '#fafbfc',
          border: '1px solid var(--vp-line-2)',
          marginBottom: 10,
        }}
      >
        <div className="vp-between" style={{ marginBottom: 6 }}>
          <span className="vp-small vp-bold">🛎️ VIP Valet Service</span>
          {myValet && <span className="vp-chip occupied">{myValet.ticketNo} • {myValet.status}</span>}
        </div>
        <select
          className="vp-select"
          style={{ padding: '6px 10px', fontSize: 12, marginBottom: 8 }}
          value={lobby}
          onChange={(e) => setLobby(e.target.value)}
        >
          <option value="Lobby Utara Tower A">📍 Titik Antar/Jemput: Lobby Utara Tower A</option>
          <option value="Lobby Selatan Tower B">📍 Titik Antar/Jemput: Lobby Selatan Tower B</option>
          <option value="VIP Drop-Off Lounge">📍 Titik Antar/Jemput: VIP Drop-Off Lounge</option>
        </select>
        <div className="vp-row" style={{ gap: 6 }}>
          <button
            type="button"
            className="vp-btn sm gold"
            style={{ flex: 1 }}
            onClick={() => {
              const res = run(
                requestValetDropoff,
                {
                  residentId: activeResident?.id,
                  plate: `B ${1100 + Math.floor(Math.random() * 8800)} VLT`,
                  model: 'Toyota Alphard',
                  lobby,
                },
                currentNow
              );
              notify(res);
              if (res?.slotId && onSelectSlot) onSelectSlot(res.slotId);
            }}
          >
            🛎️ Titip Valet Masuk
          </button>
          {myValet && (
            <button
              type="button"
              className="vp-btn sm dark"
              style={{ flex: 1 }}
              onClick={() => notify(run(summonValetCar, myValet.id, currentNow))}
            >
              🚗 Panggil Mobil ke Lobby
            </button>
          )}
        </div>
      </div>

      {/* Bagian 3: Pintasan ke QR Tamu WA & E-Receipt */}
      <div className="vp-row" style={{ gap: 8 }}>
        <button type="button" className="vp-btn sm green" style={{ flex: 1 }} onClick={onOpenQrModal}>
          📲 QR Tamu via WA
        </button>
        <button type="button" className="vp-btn sm" style={{ flex: 1 }} onClick={onOpenReceiptModal}>
          🧾 E-Receipt ({state.transactions?.length || 0})
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 6. MODAL KETENTUAN SISTEM & SIMULASI CLOSE-UP PINTU GATE A / GATE B
// ---------------------------------------------------------------------------
export function ParkingRulesAndGateModal({ open, onClose, state, now, onTriggerTapIn, onTriggerExit }) {
  const gateAOpen = state?.gate?.a === 'open';
  const gateBOpen = state?.gate?.b === 'open';

  return (
    <Modal open={open} onClose={onClose} width={760}>
      <div className="vp-between" style={{ marginBottom: 12 }}>
        <div>
          <h3 className="vp-card-title" style={{ fontSize: 19 }}>
            📋 Ketentuan Sistem &amp; Simulasi Visual Gerbang (Gate A &amp; Gate B)
          </h3>
          <p className="vp-card-sub">
            Aturan operasional resmi apartemen serta simulasi <i>close-up</i> palang pintu, laser ANPR, &amp; layar LED Matrix.
          </p>
        </div>
        <button className="vp-btn sm" onClick={onClose}>✕</button>
      </div>

      {/* Bagian Atas: Visual Close-Up Gate A (Masuk) & Gate B (Keluar) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 14, marginBottom: 16 }}>
        {/* Gate A Visual Simulator */}
        <div style={{ background: '#f8fafc', border: '1px solid var(--vp-line)', borderRadius: 16, padding: 14 }}>
          <div className="vp-between" style={{ marginBottom: 8 }}>
            <b style={{ fontSize: 14 }}>🚧 Gate A — Pintu Masuk (Ramp B1)</b>
            <span className={`vp-chip ${gateAOpen ? 'free' : ''}`}>
              {gateAOpen ? '🟢 OPEN (80°)' : '🔴 STANDBY'}
            </span>
          </div>
          <div className="vp-led-bar" style={{ marginBottom: 10 }}>
            <span className="dot" />
            <span>
              {gateAOpen
                ? `WELCOME • ${state.gate.lastPlateA || 'B 1240 VLR'} → PROCEED TO SLOT`
                : 'TAP ACCESS PASS / SCAN VISITOR QR • ANPR READY'}
            </span>
          </div>
          <div className={`vp-barrier ${gateAOpen ? 'open' : ''}`} style={{ marginBottom: 10 }}>
            <div className="post" />
            <div className="light" />
            <div className="arm" />
            <div className="lbl">ANPR + RFID READER</div>
          </div>
          <button
            type="button"
            className="vp-btn sm gold block"
            onClick={() => onTriggerTapIn && onTriggerTapIn()}
          >
            📲 Simulasikan Mobil Tap-In &amp; Buka Gate A
          </button>
        </div>

        {/* Gate B Visual Simulator */}
        <div style={{ background: '#f8fafc', border: '1px solid var(--vp-line)', borderRadius: 16, padding: 14 }}>
          <div className="vp-between" style={{ marginBottom: 8 }}>
            <b style={{ fontSize: 14 }}>🚧 Gate B — Pintu Keluar (Cashless POS)</b>
            <span className={`vp-chip ${gateBOpen ? 'free' : ''}`}>
              {gateBOpen ? '🟢 OPEN (80°)' : '🔴 STANDBY'}
            </span>
          </div>
          <div className="vp-led-bar" style={{ marginBottom: 10 }}>
            <span className="dot" />
            <span>
              {gateBOpen
                ? `THANK YOU • ${state.gate.lastPlateB || 'LUNAS QRIS'} • SAFE DRIVE`
                : 'SCAN QRIS / RESIDENT PASS FOR AUTOMATIC EXIT'}
            </span>
          </div>
          <div className={`vp-barrier ${gateBOpen ? 'open' : ''}`} style={{ marginBottom: 10 }}>
            <div className="post" />
            <div className="light" />
            <div className="arm" />
            <div className="lbl">QRIS &amp; LOOP SENSOR</div>
          </div>
          <button
            type="button"
            className="vp-btn sm dark block"
            onClick={() => onTriggerExit && onTriggerExit()}
          >
            🚗 Simulasikan Mobil Bayar QRIS &amp; Keluar Gate B
          </button>
        </div>
      </div>

      {/* Bagian Bawah: Tabel Ketentuan Resmi Sistem Parkir Apartemen */}
      <div style={{ maxHeight: 310, overflowY: 'auto', border: '1px solid var(--vp-line)', borderRadius: 14, padding: 14, background: '#fff' }}>
        <h4 style={{ fontSize: 14.5, fontWeight: 750, marginBottom: 10 }}>
          📌 5 Ketentuan Utama Sistem Smart Parking Velora Residence
        </h4>
        <div className="vp-stack" style={{ gap: 10, fontSize: 12.5 }}>
          <div>
            <b>1. Ketentuan Pembagian Zona &amp; Hak Slot (80 Slot Basement B1):</b>
            <div className="vp-muted">
              • <b>Zone A (A01–A20):</b> Khusus Penghuni Dedicated (dilengkapi palang <i>Smart Bollard</i> otomatis) &amp; 2 slot Tamu VIP (A19–A20).<br />
              • <b>Zone B (B01–B20):</b> Khusus Tamu Reguler, 4 stasiun <b>EV Fast Charging (B01–B04)</b>, &amp; 2 slot ramah Difabel (B11–B12).<br />
              • <b>Zone C (C01–C40):</b> <i>Motorcycle Smart Pod</i> khusus kendaraan roda dua penghuni &amp; tamu/kurir.
            </div>
          </div>
          <div>
            <b>2. Ketentuan Sensor Ultrasonik Dinding Belakang (`cm`) &amp; Filter Debounce:</b>
            <div className="vp-muted">
              • Sensor JSN-SR04T dipasang setinggi `55 cm` di dinding belakang (kendaraan wajib parkir mundur).<br />
              • <b>&gt;180 cm:</b> Kosong (`EMPTY`) | <b>140–180 cm:</b> Belum Masuk Penuh (`PARTIAL`) | <b>40–140 cm:</b> Posisi Ideal (`OCCUPIED`) | <b>25–40 cm:</b> Mepet (`CAUTION`) | <b>&lt;25 cm:</b> Bahaya Benturan (`TOO CLOSE` + Alarm Cepat 1380 Hz).<br />
              • Setiap perubahan jarak wajib stabil selama <b>1,5 detik (Debounce 3 sampel)</b> agar pejalan kaki yang lewat tidak memicu status palsu.
            </div>
          </div>
          <div>
            <b>3. Ketentuan Tarif, Grace Period, &amp; Denda Idle EV Charging:</b>
            <div className="vp-muted">
              • <b>Penghuni Aktif:</b> Gratis (`Rp 0`) tanpa batas masuk/keluar selama masa langganan bulanan aktif.<br />
              • <b>Grace Period Drop-Off:</b> Kunjungan singkat <b>≤ 10 menit gratis (`Rp 0`)</b> untuk pengantaran penumpang/paket.<br />
              • <b>Tarif Progresif Tamu:</b> Mobil `Rp 5.000` jam pertama + `Rp 3.000`/jam berikutnya (Maks `Rp 40.000`/hari). Motor `Rp 2.000` + `Rp 1.000`/jam (Maks `Rp 15.000`/hari).<br />
              • <b>EV Idle Overstay Fee:</b> Jika baterai mobil listrik di `B01–B04` sudah `100%` penuh lebih dari `15 menit` dan belum dipindahkan, dikenakan denda `Rp 1.000/menit` agar pengantre EV berikutnya dapat terlayani.
            </div>
          </div>
          <div>
            <b>4. Ketentuan Keamanan Fisik (Anti-Passback, Safety Interlock, &amp; Deteksi Salah Slot):</b>
            <div className="vp-muted">
              • <b>Anti-Passback:</b> 1 kartu akses tidak dapat di-tap masuk 2 kali berturut-turut sebelum kendaraan pertama tercatat keluar di Gate B.<br />
              • <b>Bollard Safety Interlock:</b> Palang lantai menolak perintah naik (`LOCK`) selama sensor ultrasonik mendeteksi ada kendaraan di atas slot.<br />
              • <b>Wrong-Slot Intrusion:</b> Jika tamu menyerobot slot Dedicated penghuni di Zone A, sistem membunyikan alarm merah dan sekuriti memindahkan kendaraan ke Zone B.
            </div>
          </div>
          <div>
            <b>5. Ketentuan Otorisasi Admin &amp; Perlindungan Data:</b>
            <div className="vp-muted">
              • Panel Admin dikunci dengan <b>PIN 6 Digit (`150406`)</b> berbasis <i>Salted Hash</i>, masa aktif sesi 15 menit, kunci otomatis 30 detik jika 5x salah PIN, sanitasi Anti-CSV Injection, dan validasi Checksum penyimpanan.
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
