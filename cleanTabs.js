const fs = require('fs');
let html = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/AllTabs.txt', 'utf8');

// The output from Select-String might have duplicates and > markers. Let's clean it up.
let lines = html.split('\n');
let clean = lines.map(l => l.replace(/^>\s*/, '').replace(/^\s*\d+:\s*/, ''));
fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/CleanTabs.txt', clean.join('\n'), 'utf8');
