const fs = require('fs');
let content = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/Modals.jsx', 'utf8');

// Replace unconditional ParkingMapWrapper with conditional rendering
content = content.replace(
    /<div style={{ flex: 1, position: 'relative' }}>\s*<ParkingMapWrapper \/>\s*<\/div>/g,
    "<div style={{ flex: 1, position: 'relative' }}>\n              {(activeModal === 'zoneMap' || activeModal === 'heatMap') && <ParkingMapWrapper />}\n            </div>"
);

fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/Modals.jsx', content, 'utf8');
