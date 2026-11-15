'use client';

import { useEffect, useContext } from 'react';
import { MapContainer, TileLayer, Marker, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css';
import { ParkingContext } from '../context/ParkingContext';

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
    ▶ GATE IN (ENTRY)
  </div>`,
  className: '',
  iconAnchor: [55, 16],
});

const gateCloseIcon = L.divIcon({
  html: `<div style="
    background:#dc2626; color:white; padding:6px 10px;
    border-radius:8px; font-size:12px; font-weight:700;
    white-space:nowrap; box-shadow:0 2px 8px rgba(0,0,0,0.4);
    border:2px solid #b91c1c;">
    ◀ GATE OUT (EXIT)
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

      map.pm.setGlobalOptions({
        pathOptions: {
          color: '#ef4444',
          fillColor: '#ef4444',
          fillOpacity: 0.2,
          weight: 3,
        },
      });

      map.on('pm:create', (e) => {
        if (e.shape === 'Line') {
          e.layer.setStyle({ color: '#22c55e', weight: 4, dashArray: '8 6' });
        } else if (e.shape !== 'Marker') {
          e.layer.setStyle({ color: '#ef4444', fillColor: '#ef4444', fillOpacity: 0.2 });
        }
      });
    });

    return () => {
      if (map.pm) map.pm.removeControls();
      map.off('pm:create');
    };
  }, [map]);

  return null;
}

// ===================================================================
// Sub-komponen: Overlay Zona Parkir Default & Jalur Sirkulasi
// ===================================================================
function DefaultParkingZone() {
  const map = useMap();

  useEffect(() => {
    const route = L.polyline(
      [
        [-6.971999, 107.633346],
        [-6.970983, 107.631893],
        [-6.971430, 107.631560],
        [-6.971547, 107.631689]
      ],
      {
        color: '#10b981',
        weight: 4,
        dashArray: '8 6',
        opacity: 0.9,
      }
    ).addTo(map);

    return () => {
      route.remove();
    };
  }, [map]);

  return null;
}

// ===================================================================
// KOMPONEN UTAMA: ParkingMap
// ===================================================================
export default function ParkingMap() {
  const { brand } = useContext(ParkingContext);
  const CENTER_COORDS = [-6.9716, 107.6313];
  const GATE_IN_COORDS = [-6.971999, 107.633346];
  const GATE_CLOSE_COORDS = [-6.971547, 107.631689];

  return (
    <div style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 1 }}>
      <MapContainer
        center={CENTER_COORDS}
        zoom={17}
        style={{ width: "100%", height: "100%" }}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={22}
          attribution={`&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> | ${brand?.brandName || 'NexPark Enterprise'}`}
        />

        <Marker position={GATE_IN_COORDS} icon={gateInIcon}>
          <Tooltip permanent direction="top" offset={[0, -5]} className="gate-tooltip">
            {brand?.gateAName || 'GATE A (ENTRY)'}
          </Tooltip>
        </Marker>

        <Marker position={GATE_CLOSE_COORDS} icon={gateCloseIcon}>
          <Tooltip permanent direction="top" offset={[0, -5]} className="gate-tooltip">
            {brand?.gateBName || 'GATE B (EXIT)'}
          </Tooltip>
        </Marker>

        <GeomanControls />
        <DefaultParkingZone />
      </MapContainer>
    </div>
  );
}
