const fs = require('fs');
let content = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/CampusNavigation.jsx', 'utf8');

// Fix Layout: lg:items-stretch to lg:items-center
content = content.replace(
  /className="w-full max-w-7xl mx-auto px-6 py-24 flex flex-col lg:flex-row gap-8 items-center lg:items-stretch"/,
  'className="w-full max-w-7xl mx-auto px-6 py-24 flex flex-col lg:flex-row gap-8 items-center"'
);

// Change Label
content = content.replace(
  /Web Membership/,
  'VISUALISASI PINTAR'
);

// Replace double mockups with single Heatmap image
const mockupRegex = /<div className="flex gap-4 mb-8">[\s\S]*?<\/div>\s*<\/div>/;
const newMockup = <div className="w-full h-40 bg-slate-100 rounded-xl overflow-hidden border border-slate-200 relative group cursor-pointer">
                 <div className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-105" style={{ backgroundImage: "url('/assets/map-satellite.jpg')" }}></div>
                 <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-colors"></div>
                 <div className="absolute bottom-3 left-4">
                    <span className="px-2 py-1 bg-white/90 backdrop-blur text-slate-800 text-[10px] font-bold rounded shadow-sm">HEATMAP 2D</span>
                 </div>
              </div>;

content = content.replace(mockupRegex, newMockup);

fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/CampusNavigation.jsx', content, 'utf8');
