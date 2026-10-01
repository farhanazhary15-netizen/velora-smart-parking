const fs = require('fs');
let cssLines = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/app/globals.css', 'utf8').split('\n');

// Find the stray } between .gate-tooltip and LEGACY STYLE.CSS
let strayIndex = -1;
for (let i = 20; i < 40; i++) {
  if (cssLines[i] && cssLines[i].trim() === '}') {
    strayIndex = i;
    break;
  }
}

if (strayIndex !== -1) {
  cssLines.splice(strayIndex, 1);
  fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/app/globals.css', cssLines.join('\n'), 'utf8');
  console.log('Fixed stray brace.');
} else {
  console.log('Stray brace not found.');
}
