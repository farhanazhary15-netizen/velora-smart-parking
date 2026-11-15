const fs = require('fs');
let content = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/ParkingMap.jsx', 'utf8');

// Update coordinates and zoom
content = content.replace(/const FEB_CENTER = \[-6\.9719, 107\.6319\];/, 'const FEB_CENTER = [-6.974, 107.630];');
content = content.replace(/zoom={18}/, 'zoom={17}');

// Fix fill container styles
content = content.replace(/<div className="w-full h-full relative">/, '<div style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 1 }}>');
content = content.replace(/className="w-full h-full"/, '');
content = content.replace(/style={{ minHeight: '100%' }}/, 'style={{ width: "100%", height: "100%" }}');

fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/ParkingMap.jsx', content, 'utf8');
