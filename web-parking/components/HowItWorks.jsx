'use client';
import React, { useContext } from 'react';
import { ParkingContext } from '../context/ParkingContext';

export default function HowItWorks() {
  const { brand } = useContext(ParkingContext);

  return (
    <section className="section reveal show" id="how">
      <div className="section-head reveal show">
        <div className="kicker text-slate-400">02 / How It Works</div>
        <h2 className="reveal show text-white">Bagaimana sistem bekerja?</h2>
        <p className="text-gray-300">{brand.howSub}</p>
      </div>
      <div className="steps">
        <div className="step reveal show">
          <div className="step-num">01</div>
          <div className="step-icon">💳</div>
          <h3 className="text-white">{brand.step1Title}</h3>
          <p className="text-gray-300">{brand.step1Desc}</p>
        </div>
        <div className="step reveal show">
          <div className="step-num">02</div>
          <div className="step-icon">🔎</div>
          <h3 className="text-white">Validasi</h3>
          <p className="text-gray-300">{brand.step2Desc}</p>
        </div>
        <div className="step reveal show">
          <div className="step-num">03</div>
          <div className="step-icon">🟢</div>
          <h3 className="text-white">Gate Open</h3>
          <p className="text-gray-300">Jika terverifikasi dan slot tersedia, smart barrier gate terbuka otomatis.</p>
        </div>
        <div className="step reveal show">
          <div className="step-num">04</div>
          <div className="step-icon">🚗</div>
          <h3 className="text-white">Parkir &amp; Monitor</h3>
          <p className="text-gray-300">Status kendaraan berubah menjadi INSIDE dan terpantau secara real-time di dashboard.</p>
        </div>
      </div>
    </section>
  );
}
