const fs = require('fs');
let content = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/ParkingMap.jsx', 'utf8');

content = content.replace(/const GATE_IN_COORDS = \[-6\.9725, 107\.6330\];/, 'const GATE_IN_COORDS = [-6.9725, 107.6329];');
content = content.replace(/const GATE_CLOSE_COORDS = \[-6\.9710, 107\.6305\];/, 'const GATE_CLOSE_COORDS = [-6.9711, 107.6306];');

fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/ParkingMap.jsx', content, 'utf8');
