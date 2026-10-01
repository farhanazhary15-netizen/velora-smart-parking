const fs = require('fs');
let content = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/ParkingMap.jsx', 'utf8');

// Update Markers
content = content.replace(/const GATE_IN_COORDS = \[-6\.9725, 107\.6329\];/, 'const GATE_IN_COORDS = [-6.971999, 107.633346];');
content = content.replace(/const GATE_CLOSE_COORDS = \[-6\.9711, 107\.6306\];/, 'const GATE_CLOSE_COORDS = [-6.971547, 107.631689];');

// Restore DefaultFebZone with the route
const regex = /function DefaultFebZone\(\) \{\s*return null;\s*\}/;
const newFunc = "function DefaultFebZone() {\n" +
"  const map = useMap();\n\n" +
"  useEffect(() => {\n" +
"    // Jalur Sirkulasi Kendaraan sesuai data GeoJSON dari user\n" +
"    const route = L.polyline(\n" +
"      [\n" +
"        [-6.971999, 107.633346],\n" +
"        [-6.970983, 107.631893],\n" +
"        [-6.971430, 107.631560],\n" +
"        [-6.971547, 107.631689]\n" +
"      ],\n" +
"      {\n" +
"        color: '#10b981', // Emerald green\n" +
"        weight: 4,\n" +
"        dashArray: '8 6',\n" +
"        opacity: 0.9,\n" +
"      }\n" +
"    ).addTo(map);\n\n" +
"    return () => {\n" +
"      route.remove();\n" +
"    };\n" +
"  }, [map]);\n\n" +
"  return null;\n" +
"}";

content = content.replace(regex, newFunc);

fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/ParkingMap.jsx', content, 'utf8');
