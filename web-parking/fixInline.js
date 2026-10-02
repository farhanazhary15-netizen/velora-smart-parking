const fs = require('fs');
let content = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/CampusNavigation.jsx', 'utf8');

content = content.replace(/style=\{\{ minHeight: 'auto', padding: 0 \}\}/, "style={{ padding: 0 }}");

fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/CampusNavigation.jsx', content, 'utf8');
