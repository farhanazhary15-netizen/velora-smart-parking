'use client';
import React from 'react';

export default function HowItWorks() {
  return (
    <section className="section reveal show" id="how">
      <div className="section-head reveal show">
        <div className="kicker text-slate-400">02 / How It Works</div>
        <h2 className="reveal show text-white">Bagaimana sistem bekerja?</h2>
        <p className="text-gray-300">Proses sederhana dari KTM sampai kendaraan masuk area parkir.</p>
      </div>
      <div className="steps">
        <div className="step reveal show">
          <div className="step-num">01</div>
          <div className="step-icon">💳</div>
          <h3 className="text-white">Tap KTM</h3>
          <p className="text-gray-300">Mahasiswa melakukan tap KTM pada reader di gerbang parkir.</p>
        </div>
        <div className="step reveal show">
          <div className="step-num">02</div>
          <div className="step-icon">🔎</div>
          <h3 className="text-white">Validasi</h3>
          <p className="text-gray-300">Sistem mengecek KTM, kendaraan, dan status parkir.</p>
        </div>
        <div className="step reveal show">
          <div className="step-num">03</div>
          <div className="step-icon">🟢</div>
          <h3 className="text-white">Gate Open</h3>
          <p className="text-gray-300">Jika valid dan slot tersedia, barrier gate terbuka.</p>
        </div>
        <div className="step reveal show">
          <div className="step-num">04</div>
          <div className="step-icon">🏍️</div>
          <h3 className="text-white">Parkir</h3>
          <p className="text-gray-300">Status kendaraan berubah menjadi INSIDE secara otomatis.</p>
        </div>
      </div>
    </section>
  );
}
