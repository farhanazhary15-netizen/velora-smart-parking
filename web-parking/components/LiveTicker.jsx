'use client';
import React, { useContext } from 'react';
import { ParkingContext } from '../context/ParkingContext';

export default function LiveTicker() {
  const { data, occ } = useContext(ParkingContext);
  
  const occupied = occ();
  const capacity = data.capacity || 500;
  const available = Math.max(0, capacity - occupied);
  const statusText = occupied >= capacity 
    ? '🚨 PARKIR PENUH - Harap cari alternatif parkir lain.'
    : `🟢 Sistem Parkir Aktif. ${available} slot tersedia di FEB. Standby menerima akses...`;

  return (
    <div className="live-ticker">
      <div className="ticker-content" id="tickerText">
        {statusText}
      </div>
    </div>
  );
}
