const fs = require('fs');
let content = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/HeroSection.jsx', 'utf8');

content = content.replace('className="eyebrow"', 'className="eyebrow text-slate-300"');
content = content.replace('className="reveal show"', 'className="reveal show text-white"');
content = content.replace('<p>', '<p className="text-gray-300">');
content = content.replace('className="btn"', 'className="btn text-white"'); // targets the second button
content = content.replace('className="scrollhint"', 'className="scrollhint text-gray-300"');

fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/HeroSection.jsx', content, 'utf8');
