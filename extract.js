const fs = require('fs');
let js = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/legacy-html/js/data.js', 'utf8');
let start = js.indexOf('vehicles: [');
let end = js.indexOf('activities: [');
let arr = js.substring(start, end).trim();
if(arr.endsWith(',')) arr = arr.slice(0,-1);
fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/context/vehicles.js', 'export const defaultVehicles = {\n  ' + arr + '\n};', 'utf8');
