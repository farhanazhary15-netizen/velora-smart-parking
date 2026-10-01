const fs = require('fs');
let content = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/app/page.jsx', 'utf8');

// Add import
content = content.replace("import LiveStats from '../components/LiveStats';", "import LiveStats from '../components/LiveStats';\nimport CampusNavigation from '../components/CampusNavigation';");

// Insert component
content = content.replace("<LiveStats />", "<LiveStats />\n          <CampusNavigation />");

fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/app/page.jsx', content, 'utf8');
