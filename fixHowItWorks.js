const fs = require('fs');
let content = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/HowItWorks.jsx', 'utf8');

content = content.replace('className="kicker"', 'className="kicker text-slate-400"');
content = content.replace('className="reveal show"', 'className="reveal show text-white"'); // targets h2
content = content.replace(/<p>/g, '<p className="text-gray-300">');
content = content.replace(/<h3>/g, '<h3 className="text-white">');

fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/HowItWorks.jsx', content, 'utf8');
