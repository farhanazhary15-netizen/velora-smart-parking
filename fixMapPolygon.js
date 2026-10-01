const fs = require('fs');
let content = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/ParkingMap.jsx', 'utf8');

// Replace DefaultFebZone implementation
const oldFunctionStart = 'function DefaultFebZone() {';
const oldFunctionRegex = /function DefaultFebZone\(\) \{[\s\S]*?return null;\n\}/;

const newFunction = unction DefaultFebZone() {
  const map = useMap();

  useEffect(() => {
    // Zona Parkir FEB (Menyesuaikan dengan area parkir riil di sebelah utara gedung FEB)
    const febZone = L.polygon(
      [
        [-6.9708, 107.6296], // Kiri Atas
        [-6.9705, 107.6302], // Kanan Atas
        [-6.9711, 107.6306], // Kanan Bawah (Dekat Sekre UKM)
        [-6.9715, 107.6300], // Kiri Bawah
      ],
      {
        color: '#3b82f6', // Warna biru menyesuaikan contoh user
        fillColor: '#3b82f6',
        fillOpacity: 0.2,
        weight: 2,
        dashArray: '4 4',
      }
    )
      .bindPopup(
        '<b>Area Parkir FEB</b><br>Kapasitas: 300 slot<br>Fakultas Ekonomi dan Bisnis'
      )
      .addTo(map);

    // Jalur Sirkulasi Kendaraan (Dari Gate In Bawah ke Area Parkir Atas)
    const route = L.polyline(
      [
        [-6.9725, 107.6329], // Gate In (Kanan Bawah)
        [-6.9719, 107.6318], // Jalan lurus melewati FKS
        [-6.9714, 107.6309], // Dekat Sekre UKM
        [-6.9711, 107.6306], // Titik masuk area parkir FEB
      ],
      {
        color: '#22c55e', // Warna hijau rute
        weight: 4,
        dashArray: '10 6',
        opacity: 0.9,
      }
    )
      .bindPopup('<b>Jalur Sirkulasi FEB</b><br>Dari GATE IN menuju Area Parkir')
      .addTo(map);

    return () => {
      febZone.remove();
      route.remove();
    };
  }, [map]);

  return null;
};

content = content.replace(oldFunctionRegex, newFunction);

// Adjust map center slightly to fit both gate and polygon perfectly
content = content.replace(/const FEB_CENTER = \[-6\.974, 107\.630\];/, 'const FEB_CENTER = [-6.9716, 107.6313];');

fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/ParkingMap.jsx', content, 'utf8');
