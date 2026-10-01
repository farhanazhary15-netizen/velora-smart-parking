const fs = require('fs');
let content = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/ParkingMap.jsx', 'utf8');

const regex = /function DefaultFebZone\(\) \{[\s\S]*?return null;\n\}/;

const newFunc = "function DefaultFebZone() {\n" +
"  const map = useMap();\n\n" +
"  useEffect(() => {\n" +
"    // Zona Parkir FEB (Menyesuaikan dengan area parkir di sebelah utara gedung FEB)\n" +
"    const febZone = L.polygon(\n" +
"      [\n" +
"        [-6.9708, 107.6296], // Kiri Atas\n" +
"        [-6.9705, 107.6302], // Kanan Atas\n" +
"        [-6.9711, 107.6306], // Kanan Bawah (Dekat Sekre UKM)\n" +
"        [-6.9715, 107.6300], // Kiri Bawah\n" +
"      ],\n" +
"      {\n" +
"        color: '#3b82f6',\n" +
"        fillColor: '#3b82f6',\n" +
"        fillOpacity: 0.2,\n" +
"        weight: 2,\n" +
"        dashArray: '4 4',\n" +
"      }\n" +
"    )\n" +
"      .bindPopup(\n" +
"        '<b>Area Parkir FEB</b><br>Kapasitas: 300 slot<br>Fakultas Ekonomi dan Bisnis'\n" +
"      )\n" +
"      .addTo(map);\n\n" +
"    // Jalur Sirkulasi Kendaraan (Dari Gate In Bawah ke Area Parkir Atas)\n" +
"    const route = L.polyline(\n" +
"      [\n" +
"        [-6.9725, 107.6329], // Gate In (Kanan Bawah)\n" +
"        [-6.9719, 107.6318], // Jalan lurus melewati FKS\n" +
"        [-6.9714, 107.6309], // Dekat Sekre UKM\n" +
"        [-6.9711, 107.6306], // Titik masuk area parkir FEB\n" +
"      ],\n" +
"      {\n" +
"        color: '#22c55e',\n" +
"        weight: 4,\n" +
"        dashArray: '10 6',\n" +
"        opacity: 0.9,\n" +
"      }\n" +
"    )\n" +
"      .bindPopup('<b>Jalur Sirkulasi FEB</b><br>Dari GATE IN menuju Area Parkir')\n" +
"      .addTo(map);\n\n" +
"    return () => {\n" +
"      febZone.remove();\n" +
"      route.remove();\n" +
"    };\n" +
"  }, [map]);\n\n" +
"  return null;\n" +
"}";

content = content.replace(regex, newFunc);
content = content.replace(/const FEB_CENTER = \[-6\.974, 107\.630\];/, 'const FEB_CENTER = [-6.9716, 107.6313];');

fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/ParkingMap.jsx', content, 'utf8');
