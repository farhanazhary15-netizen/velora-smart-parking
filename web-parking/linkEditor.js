const fs = require('fs');
let content = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/CampusNavigation.jsx', 'utf8');

content = content.replace(
  /<a href="#" className="block px-6 py-2.5 hover:bg-slate-700\/50 text-slate-300 hover:text-white transition text-\[14px\]">Map Editor 2D<\/a>/,
  '<a href="/test-parking.html" target="_blank" className="block px-6 py-2.5 hover:bg-slate-700/50 text-slate-300 hover:text-white transition text-[14px]">Map Editor 2D</a>'
);

fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/CampusNavigation.jsx', content, 'utf8');
