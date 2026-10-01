const fs = require('fs');
let content = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/AdminDashboard.jsx', 'utf8');

// Remove 'className="vehicle-section"' or ' vehicle-section' from class names
content = content.replace(/className="vehicle-section"/g, 'className=""');
content = content.replace(/ vehicle-section/g, '');

fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/AdminDashboard.jsx', content, 'utf8');
