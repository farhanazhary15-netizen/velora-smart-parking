const fs = require('fs');
let content = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/ParkingMap.jsx', 'utf8');

const regex = /function DefaultFebZone\(\) \{[\s\S]*?return null;\n\}/;
const newFunc = "function DefaultFebZone() {\n  return null;\n}";

content = content.replace(regex, newFunc);
fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/ParkingMap.jsx', content, 'utf8');
