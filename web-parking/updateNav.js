const fs = require('fs');
let content = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/CampusNavigation.jsx', 'utf8');

// Update 3D Map Section
content = content.replace(
    /<div className="w-full lg:w-\[60%\] bg-\[#1a2332\] rounded-3xl flex flex-col items-center justify-center border border-white\/5 relative overflow-hidden min-h-\[500px\]">[\s\S]*?<\/div>/,
    <div className="w-full lg:w-[60%] bg-[#1a2332] rounded-3xl flex flex-col items-center justify-center border border-white/5 relative overflow-hidden min-h-[500px]" style={{ backgroundImage: "url('/assets/map-3d.jpg')", backgroundSize: 'cover', backgroundPosition: 'center' }}>
           <div className="absolute inset-0 bg-black/20"></div>
           {/* Hapus placeholder icon dan text */}
        </div>
);

// Update Right Column Text
content = content.replace(
    /<p className="text-slate-600 mb-8 leading-relaxed text-\[15px\]">[\s\S]*?<\/p>/,
    <p className="text-slate-600 mb-8 leading-relaxed text-[15px]">
                Peta navigasi 3D Isometrik yang menampilkan detail tata letak Gedung Fakultas Ekonomi dan Bisnis (FEB), Fakultas Komunikasi dan Ilmu Sosial (FKS), serta area di sekitar Telkom University. 
              </p>
);

// Update Satellite Map Section
content = content.replace(
    /<div className="absolute inset-0 flex items-center justify-center overflow-hidden">[\s\S]*?<\/div>\s*<\/div>/,
    <div className="absolute inset-0 flex items-center justify-center overflow-hidden" style={{ backgroundImage: "url('/assets/map-satellite.jpg')", backgroundSize: 'cover', backgroundPosition: 'center' }}>
           <div className="absolute inset-0 bg-black/10"></div>
        </div>
);

fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/CampusNavigation.jsx', content, 'utf8');
