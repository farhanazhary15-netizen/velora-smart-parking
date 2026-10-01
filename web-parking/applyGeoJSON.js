const fs = require('fs');
let content = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/ParkingMap.jsx', 'utf8');

// Update Markers
content = content.replace(/const GATE_IN_COORDS = \[-6\.9725, 107\.6329\];/, 'const GATE_IN_COORDS = [-6.971999, 107.633346];');
content = content.replace(/const GATE_CLOSE_COORDS = \[-6\.9711, 107\.6306\];/, 'const GATE_CLOSE_COORDS = [-6.971547, 107.631689];');

// Restore DefaultFebZone with the route
const regex = /function DefaultFebZone\(\) \{\s*return null;\s*\}/;
const newFunc = unction DefaultFebZone() {
  const map = useMap();

  useEffect(() => {
    // Jalur Sirkulasi Kendaraan sesuai data GeoJSON dari user
    const route = L.polyline(
      [
        [-6.971999, 107.633346],
        [-6.970983, 107.631893],
        [-6.971430, 107.631560],
        [-6.971547, 107.631689]
      ],
      {
        color: '#10b981', // Emerald green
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
};

content = content.replace(regex, newFunc);

fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/ParkingMap.jsx', content, 'utf8');
