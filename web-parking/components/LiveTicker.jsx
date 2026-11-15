'use client';
import React, { useContext } from 'react';
import { ParkingContext } from '../context/ParkingContext';

export default function LiveTicker() {
  const { data, occ, brand } = useContext(ParkingContext);
  
  const occupied = occ();
  const capacity = data.capacity || 500;
  const available = Math.max(0, capacity - occupied);
  const statusText = occupied >= capacity 
    ? '🚨 PARKIR PENUH - Harap arahkan kendaraan ke zona parkir cadangan.'
    : `${brand.tickerActivePrefix} ${available} ${brand.tickerZoneSuffix}`;

  return (
    <div className="live-ticker">
      <div className="ticker-content" id="tickerText">
        {statusText}
      </div>
    </div>
  );
}
