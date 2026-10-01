const fs = require('fs');
let content = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/context/vehicles.js', 'utf8');

// Change status of first 15 vehicles to INSIDE
let matches = 0;
content = content.replace(/"status":\s*"OUTSIDE"/g, (match) => {
    if (matches < 15) {
        matches++;
        return '"status": "INSIDE"';
    }
    return match;
});

fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/context/vehicles.js', content, 'utf8');
