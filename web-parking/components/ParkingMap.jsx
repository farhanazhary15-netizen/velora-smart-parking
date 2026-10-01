'use client';

import { useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css';

// ===================================================================
// Fix Leaflet default icon path yang sering broken di Next.js/Webpack
// ===================================================================
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// ===================================================================
// Custom Icon untuk Gate Masuk & Keluar
// ===================================================================
const gateInIcon = L.divIcon({
  html: `<div style="
    background:#16a34a; color:white; padding:6px 10px;
    border-radius:8px; font-size:12px; font-weight:700;
    white-space:nowrap; box-shadow:0 2px 8px rgba(0,0,0,0.4);
    border:2px solid #15803d;">
    ▶ GATE IN
  </div>`,
  className: '',
  iconAnchor: [45, 16],
});

const gateCloseIcon = L.divIcon({
  html: `<div style="
    background:#dc2626; color:white; padding:6px 10px;
    border-radius:8px; font-size:12px; font-weight:700;
    white-space:nowrap; box-shadow:0 2px 8px rgba(0,0,0,0.4);
    border:2px solid #b91c1c;">
    ✖ GATE CLOSE
  </div>`,
  className: '',
  iconAnchor: [55, 16],
});

// ===================================================================
// Sub-komponen: Aktivasi Geoman Toolbar (harus di dalam MapContainer)
// ===================================================================
function GeomanControls() {
  const map = useMap();

  useEffect(() => {
    // Dinamis import Geoman agar tidak error SSR
    import('@geoman-io/leaflet-geoman-free').then(() => {
      if (!map.pm) return;

      map.pm.addControls({
        position: 'topleft',
        drawCircle: false,
        drawCircleMarker: false,
        drawText: false,
        cutPolygon: false,
        rotateMode: false,
        drawPolyline: true,   // Rute sirkulasi (hijau)
        drawPolygon: true,    // Zona parkir bebas
        drawRectangle: true,  // Zona parkir kotak
        drawMarker: true,     // Gate / pos tiket
        editMode: true,       // Edit vertex
        removalMode: true,    // Hapus objek
      });

      // Atur warna default setiap shape yang digambar
      map.pm.setGlobalOptions({
        pathOptions: {
          color: '#ef4444',
          fillColor: '#ef4444',
          fillOpacity: 0.2,
          weight: 3,
        },
      });

      // Ubah warna Polyline menjadi hijau secara otomatis saat selesai digambar
      map.on('pm:create', (e) => {
        if (e.shape === 'Line') {
          e.layer.setStyle({ color: '#22c55e', weight: 4, dashArray: '8 6' });
        } else if (e.shape !== 'Marker') {
          e.layer.setStyle({ color: '#ef4444', fillColor: '#ef4444', fillOpacity: 0.2 });
        }
      });
    });

    return () => {
      // Cleanup: hapus controls saat komponen unmount
      if (map.pm) map.pm.removeControls();
      map.off('pm:create');
    };
  }, [map]);

  return null;
}

// ===================================================================
// Sub-komponen: Overlay Zona Parkir FEB default (contoh awal)
// ===================================================================
function DefaultFebZone() {
  const map = useMap();

  useEffect(() => {
    // Zona Parkir FEB — Polygon dengan outline merah
    const febZone = L.polygon(
      [
        [-6.9713, 107.6298],
        [-6.9713, 107.6325],
        [-6.9728, 107.6325],
        [-6.9728, 107.6298],
      ],
      {
        color: '#ef4444',
        fillColor: '#ef4444',
        fillOpacity: 0.12,
        weight: 2,
        dashArray: '6 4',
      }
    )
      .bindPopup(
        '<b>Zona Parkir FEB</b><br>Kapasitas: 300 slot<br>Fakultas Ekonomi dan Bisnis'
      )
      .addTo(map);

    // Jalur Sirkulasi Kendaraan — Polyline hijau putus-putus
    const route = L.polyline(
      [
        [-6.9710, 107.6305], // Gate Close / Exit atas
        [-6.9715, 107.6312],
        [-6.9720, 107.6319],
        [-6.9725, 107.6325], // Gate In / Entrance bawah
      ],
      {
        color: '#22c55e',
        weight: 4,
        dashArray: '10 6',
        opacity: 0.85,
      }
    )
      .bindPopup('<b>Jalur Sirkulasi FEB</b><br>Gate Close (atas) → Gate In (bawah)')
      .addTo(map);

    return () => {
      febZone.remove();
      route.remove();
    };
  }, [map]);

  return null;
}

// ===================================================================
// KOMPONEN UTAMA: ParkingMap
// ===================================================================
export default function ParkingMap() {
  // Koordinat FEB Telkom University
  const FEB_CENTER = [-6.974, 107.630];
  const GATE_IN_COORDS = [-6.9725, 107.6330];
  const GATE_CLOSE_COORDS = [-6.9710, 107.6305];

  return (
    <div style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 1 }}>
      <MapContainer
        center={FEB_CENTER}
        zoom={17}
        
        style={{ width: "100%", height: "100%" }}
      >
        {/* ── Base Tile: OpenStreetMap gratis, tanpa API Key ── */}
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={22}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> | Smart Parking Tel-U'
        />

        {/* ── Marker 1: GATE IN — Gerbang Masuk FEB ── */}
        <Marker position={GATE_IN_COORDS} icon={gateInIcon}>
          <Tooltip permanent direction="top" offset={[0, -5]} className="gate-tooltip">
            GATE IN
          </Tooltip>
        </Marker>

        {/* ── Marker 2: GATE CLOSE — Gerbang Keluar / Tutup FEB ── */}
        <Marker position={GATE_CLOSE_COORDS} icon={gateCloseIcon}>
          <Tooltip permanent direction="top" offset={[0, -5]} className="gate-tooltip">
            GATE CLOSE
          </Tooltip>
        </Marker>

        {/* ── Geoman Toolbar (Drawing Tools) ── */}
        <GeomanControls />

        {/* ── Zona dan Rute FEB Default ── */}
        <DefaultFebZone />
      </MapContainer>
    </div>
  );
}
