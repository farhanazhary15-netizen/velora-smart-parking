"use client";
import React, { createContext, useState, useEffect, useCallback, useMemo } from 'react';
import { defaultVehicles } from './vehicles';
import { BRAND_PRESETS, getVehicleOrganization, getVehicleSecondaryId } from '../config/brandConfig';

export const ParkingContext = createContext();

// Normalisasi ID Akses agar input "ICT01", "ICT001", "PASS01", atau "MBR01" cocok satu sama lain
export function normalizeAccessId(raw) {
  if (!raw) return '';
  const cleaned = String(raw).trim().toUpperCase().replace(/[\s-_]/g, '');
  const match = cleaned.match(/^(?:ICT|MBR|PASS|CARD|RES|TNT)0*(\d+)$/);
  if (match) {
    return `ICT${String(parseInt(match[1], 10)).padStart(3, '0')}`;
  }
  return cleaned;
}

export function isSameAccessId(a, b) {
  if (!a || !b) return false;
  return normalizeAccessId(a) === normalizeAccessId(b);
}

export const ParkingProvider = ({ children }) => {
  const KEY = "smartParkingTelU_v2";
  const [brandMode, setBrandModeState] = useState('commercial'); // Default: Commercial B2B (Apartemen & Gedung)
  const [customBrandName, setCustomBrandNameState] = useState('');

  const [data, setData] = useState({
    capacity: 500,
    vehicles: [],
    activities: [
      { time: '13:48:35', ktm: 'ICT003', action: 'TAP IN', status: 'SUCCESS' },
      { time: '13:48:29', ktm: 'ICT002', action: 'TAP IN', status: 'SUCCESS' },
      { time: '13:47:12', ktm: 'ICT010', action: 'TAP OUT', status: 'SUCCESS' },
      { time: '13:46:05', ktm: 'ICT005', action: 'TAP IN', status: 'SUCCESS' },
      { time: '13:45:55', ktm: 'ICT012', action: 'TAP IN', status: 'SUCCESS' },
      { time: '13:45:30', ktm: 'UNKNOWN', action: 'TAP IN', status: 'FAILED' },
      { time: '13:42:10', ktm: 'ICT008', action: 'TAP OUT', status: 'SUCCESS' },
      { time: '13:40:05', ktm: 'ICT015', action: 'TAP IN', status: 'SUCCESS' },
      { time: '13:38:50', ktm: 'ICT004', action: 'TAP IN', status: 'SUCCESS' },
      { time: '13:35:20', ktm: 'ICT022', action: 'TAP OUT', status: 'SUCCESS' },
      { time: '13:34:11', ktm: 'ICT025', action: 'TAP IN', status: 'SUCCESS' },
      { time: '13:30:05', ktm: 'ICT030', action: 'TAP IN', status: 'SUCCESS' },
      { time: '13:28:44', ktm: 'ICT045', action: 'TAP OUT', status: 'SUCCESS' },
      { time: '13:25:30', ktm: 'ICT019', action: 'TAP IN', status: 'SUCCESS' },
      { time: '13:22:15', ktm: 'ICT011', action: 'TAP IN', status: 'SUCCESS' }
    ]
  });

  const [isLoaded, setIsLoaded] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '', type: 'info' });

  // Toast auto dismiss
  const showToast = useCallback((message, type = 'info') => {
    setToast({ show: true, message, type });
    clearTimeout(window.__toastTimeout);
    window.__toastTimeout = setTimeout(() => {
      setToast({ show: false, message: '', type: 'info' });
    }, 3200);
  }, []);

  useEffect(() => {
    const defaultState = {
      capacity: 500,
      vehicles: defaultVehicles.vehicles,
      activities: [
        { time: '13:48:35', ktm: 'ICT003', action: 'TAP IN', status: 'SUCCESS' },
        { time: '13:48:29', ktm: 'ICT002', action: 'TAP IN', status: 'SUCCESS' },
        { time: '13:47:12', ktm: 'ICT010', action: 'TAP OUT', status: 'SUCCESS' },
        { time: '13:46:05', ktm: 'ICT005', action: 'TAP IN', status: 'SUCCESS' },
        { time: '13:45:55', ktm: 'ICT012', action: 'TAP IN', status: 'SUCCESS' },
        { time: '13:45:30', ktm: 'UNKNOWN', action: 'TAP IN', status: 'FAILED' },
        { time: '13:42:10', ktm: 'ICT008', action: 'TAP OUT', status: 'SUCCESS' },
        { time: '13:40:05', ktm: 'ICT015', action: 'TAP IN', status: 'SUCCESS' },
        { time: '13:38:50', ktm: 'ICT004', action: 'TAP IN', status: 'SUCCESS' },
        { time: '13:35:20', ktm: 'ICT022', action: 'TAP OUT', status: 'SUCCESS' },
        { time: '13:34:11', ktm: 'ICT025', action: 'TAP IN', status: 'SUCCESS' },
        { time: '13:30:05', ktm: 'ICT030', action: 'TAP IN', status: 'SUCCESS' },
        { time: '13:28:44', ktm: 'ICT045', action: 'TAP OUT', status: 'SUCCESS' },
        { time: '13:25:30', ktm: 'ICT019', action: 'TAP IN', status: 'SUCCESS' },
        { time: '13:22:15', ktm: 'ICT011', action: 'TAP IN', status: 'SUCCESS' }
      ]
    };

    const savedMode = localStorage.getItem('sp_brand_mode');
    if (savedMode === 'commercial' || savedMode === 'campus') {
      setBrandModeState(savedMode);
    }
    const savedCustomName = localStorage.getItem('sp_custom_brand_name');
    if (savedCustomName) {
      setCustomBrandNameState(savedCustomName);
    }

    const local = localStorage.getItem(KEY);
    if (local) {
      try {
        const parsed = JSON.parse(local);
        if (parsed && parsed.vehicles && parsed.vehicles.length >= 50) {
          setData(parsed);
        } else {
          localStorage.setItem(KEY, JSON.stringify(defaultState));
          setData(defaultState);
        }
      } catch(e) {
        setData(defaultState);
      }
    } else {
      localStorage.setItem(KEY, JSON.stringify(defaultState));
      setData(defaultState);
    }

    setIsAdmin(sessionStorage.getItem("spAdminAuth") === "1");
    setIsLoaded(true);
  }, []);

  const setBrandMode = useCallback((mode) => {
    if (mode !== 'commercial' && mode !== 'campus') return;
    setBrandModeState(mode);
    localStorage.setItem('sp_brand_mode', mode);
    showToast(
      mode === 'commercial'
        ? '🏢 Beralih ke Mode Komersial (Apartemen & Gedung Perkantoran)'
        : '🎓 Beralih ke Mode Studi Kampus (FEB & FKS)',
      'info'
    );
  }, [showToast]);

  const toggleBrandMode = useCallback(() => {
    const next = brandMode === 'commercial' ? 'campus' : 'commercial';
    setBrandMode(next);
  }, [brandMode, setBrandMode]);

  const setCustomBrandName = useCallback((name) => {
    const clean = (name || '').trim();
    setCustomBrandNameState(clean);
    if (clean) {
      localStorage.setItem('sp_custom_brand_name', clean);
    } else {
      localStorage.removeItem('sp_custom_brand_name');
    }
  }, []);

  const brand = useMemo(() => {
    const base = BRAND_PRESETS[brandMode] || BRAND_PRESETS.commercial;
    if (!customBrandName) return base;
    return {
      ...base,
      brandName: customBrandName,
      shortBrand: customBrandName.toUpperCase(),
      eyebrow: `${customBrandName.toUpperCase()} SMART ACCESS`,
      photoCaptionTitle: customBrandName,
      appModalTitle: customBrandName,
    };
  }, [brandMode, customBrandName]);

  const save = useCallback((newData) => {
    setData(newData);
    localStorage.setItem(KEY, JSON.stringify(newData));
  }, []);

  const occ = useCallback(() => {
    return data.vehicles.filter((v) => v.status === "INSIDE").length;
  }, [data.vehicles]);

  const logActivity = useCallback((ktm, action, status) => {
    const newActivity = {
      time: new Date().toLocaleTimeString("id-ID"),
      ktm,
      action,
      status,
    };
    setData(prev => {
      const next = { ...prev, activities: [newActivity, ...prev.activities] };
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  // Pencarian pintar: mendukung ID (ICT01 / ICT001 / PASS01), Plat Nomor (D 7540 RPX), maupun NIM/Unit
  const findVehicle = useCallback((query) => {
    if (!query) return null;
    const q = String(query).trim();
    if (!q) return null;
    const normQ = normalizeAccessId(q);
    const cleanPlateQ = q.toLowerCase().replace(/\s+/g, '');

    return (
      data.vehicles.find((v) => {
        if (v.ktm.toLowerCase() === q.toLowerCase()) return true;
        if (normalizeAccessId(v.ktm) === normQ) return true;
        if (v.plat && v.plat.toLowerCase().replace(/\s+/g, '') === cleanPlateQ) return true;
        if (v.nim && v.nim.toLowerCase() === q.toLowerCase()) return true;
        return false;
      }) || null
    );
  }, [data.vehicles]);

  // Check Subscription Status (mendukung pencocokan ICT01 <-> ICT001)
  const checkSubscription = useCallback((ktm) => {
    if (!ktm) return null;
    try {
      const subs = JSON.parse(localStorage.getItem('sp_subscriptions') || 'null');
      const list = Array.isArray(subs) && subs.length > 0 ? subs : [
        { id: 'SUB-001', user: 'Mochamad Farhan Azhari', ktm: 'ICT001', paket: 'PKT-003', status: 'ACTIVE' },
        { id: 'SUB-002', user: 'Alif Dzaka Khairul Anam', ktm: 'ICT002', paket: 'PKT-002', status: 'ACTIVE' },
        { id: 'SUB-004', user: 'Rafli', ktm: 'ICT004', paket: 'PKT-004', status: 'ACTIVE' },
        { id: 'SUB-005', user: 'Hendra Gunawan', ktm: 'ICT010', paket: 'PKT-003', status: 'ACTIVE' },
        { id: 'SUB-007', user: 'Rizky Aditya', ktm: 'ICT022', paket: 'PKT-003', status: 'ACTIVE' },
      ];
      const active = list.find(s => isSameAccessId(s.ktm, ktm) && s.status === 'ACTIVE');
      return active || null;
    } catch (e) {
      return null;
    }
  }, []);

  // Check Booking Status (mendukung pencocokan ICT01 <-> ICT001)
  const checkActiveBooking = useCallback((ktm) => {
    if (!ktm) return null;
    try {
      const bks = JSON.parse(localStorage.getItem('sp_bookings') || '[]');
      const today = new Date().toISOString().split('T')[0];
      const active = bks.find(b =>
        isSameAccessId(b.ktm, ktm) &&
        (b.status === 'CONFIRMED' || b.status === 'CHECKED_IN') &&
        (!b.tanggal || b.tanggal >= today || b.status === 'CONFIRMED')
      );
      return active || null;
    } catch (e) {
      return null;
    }
  }, []);

  // Calculate Parking Fee
  const calculateBilling = useCallback((vehicle) => {
    const isCar = vehicle.type === 'Mobil';
    const baseRate = isCar ? 4000 : 2000;
    const hourlyRate = isCar ? 2000 : 1000;

    let hours = 2;
    if (vehicle.entryTime) {
      const diffMs = new Date() - new Date(vehicle.entryTime);
      hours = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60)));
    } else {
      hours = Math.floor(Math.random() * 3) + 1;
    }

    const sub = checkSubscription(vehicle.ktm);
    const subActive = !!sub;

    const rawFee = baseRate + (Math.max(0, hours - 1) * hourlyRate);
    const discount = subActive ? rawFee : 0;
    const finalFee = subActive ? 0 : rawFee;

    return {
      vehicle,
      durationHours: hours,
      baseRate,
      hourlyRate,
      rawFee,
      discount,
      finalFee,
      isSubscriber: subActive,
      subscriberPackage: sub?.paket || null,
      timestamp: new Date().toLocaleTimeString('id-ID'),
      date: new Date().toLocaleDateString('id-ID')
    };
  }, [checkSubscription]);

  // Immutable Vehicle Status Update (sinkron dengan logActivity)
  const setVehicleStatus = useCallback((ktm, status) => {
    setData(prev => {
      const updatedVehicles = prev.vehicles.map(v => {
        if (isSameAccessId(v.ktm, ktm)) {
          return {
            ...v,
            status,
            entryTime: status === 'INSIDE' ? new Date().toISOString() : null
          };
        }
        return v;
      });
      const next = { ...prev, vehicles: updatedVehicles };
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  // Export Data to CSV (Dinamis mengikuti Mode Komersial / Kampus)
  const exportToCSV = useCallback((type = 'activities') => {
    let csvContent = "";
    let filename = "";
    const prefix = brand.shortBrand.replace(/\s+/g, '_');

    if (type === 'activities') {
      filename = `${prefix}_Aktivitas_${new Date().toISOString().slice(0, 10)}.csv`;
      csvContent = `Waktu,${brand.idLabel},Aktivitas,Status\n`;
      data.activities.forEach(a => {
        csvContent += `"${a.time}","${a.ktm}","${a.action}","${a.status}"\n`;
      });
    } else if (type === 'vehicles') {
      filename = `${prefix}_Kendaraan_${new Date().toISOString().slice(0, 10)}.csv`;
      csvContent = `${brand.idLabel},Nama,${brand.secondaryIdLabel},Plat Nomor,Jenis,Merk / Model,Status,${brand.groupLabel}\n`;
      data.vehicles.forEach(v => {
        const secId = getVehicleSecondaryId(v, brandMode);
        const org = getVehicleOrganization(v, brandMode);
        csvContent += `"${v.ktm}","${v.name}","${secId}","${v.plat}","${v.type}","${v.model || v.brand || '-'}","${v.status}","${org}"\n`;
      });
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Berhasil mengunduh ${filename}`, 'success');
  }, [data, brand, brandMode, showToast]);

  // Mendukung login Komersial (ADMIN / ADMIN) maupun Akademik (KORLAP / ICT)
  const loginAdmin = (username, password) => {
    const u = (username || '').trim().toUpperCase();
    const p = (password || '').trim().toUpperCase();
    if (
      (u === "KORLAP" && p === "ICT") ||
      (u === "ADMIN" && (p === "ADMIN" || p === "ICT" || p === "123456")) ||
      (u === "NEXPARK" && (p === "ADMIN" || p === "ICT"))
    ) {
      setIsAdmin(true);
      sessionStorage.setItem("spAdminAuth", "1");
      return true;
    }
    return false;
  };

  const logoutAdmin = () => {
    setIsAdmin(false);
    sessionStorage.removeItem("spAdminAuth");
  };

  if (!isLoaded) return null;

  return (
    <ParkingContext.Provider value={{
      data, setData: save, occ, logActivity, findVehicle,
      isAdmin, loginAdmin, logoutAdmin,
      toast, showToast,
      setVehicleStatus, checkSubscription, checkActiveBooking,
      calculateBilling, exportToCSV,
      brandMode, setBrandMode, toggleBrandMode,
      customBrandName, setCustomBrandName, brand,
      getVehicleOrganization: (v) => getVehicleOrganization(v, brandMode),
      getVehicleSecondaryId: (v) => getVehicleSecondaryId(v, brandMode),
    }}>
      {children}
    </ParkingContext.Provider>
  );
};
