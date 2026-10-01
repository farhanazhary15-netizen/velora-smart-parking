'use client';

/**
 * components/ParkingMapWrapper.jsx
 * 
 * Client Component pembungkus yang mengizinkan penggunaan
 * next/dynamic dengan { ssr: false } untuk Leaflet.
 * Diperlukan karena Next.js 15+ melarang ssr:false di Server Components.
 */
import dynamic from 'next/dynamic';

function LoadingFallback() {
  return (
    <div className="flex items-center justify-center h-full bg-slate-900 text-slate-400">
      <div className="text-center">
        <div
          className="w-10 h-10 border-4 border-red-600 border-t-transparent rounded-full mx-auto mb-4"
          style={{ animation: 'spin 1s linear infinite' }}
        />
        <p className="text-sm">Memuat Peta Parkir FEB...</p>
      </div>
    </div>
  );
}

// ParkingMap di-load client-only — aman dari error 'window is not defined'
const ParkingMap = dynamic(() => import('./ParkingMap'), {
  ssr: false,
  loading: LoadingFallback,
});

export default function ParkingMapWrapper() {
  return <ParkingMap />;
}
