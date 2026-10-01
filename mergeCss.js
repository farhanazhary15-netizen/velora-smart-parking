const fs = require('fs');
const path = require('path');

const globalsCssPath = 'C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/app/globals.css';
const styleCssPath = 'C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/legacy-html/css/style.css';
const animCssPath = 'C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/legacy-html/css/animations.css';

let globalsCss = fs.readFileSync(globalsCssPath, 'utf8');
let styleCss = fs.readFileSync(styleCssPath, 'utf8');
let animCss = fs.readFileSync(animCssPath, 'utf8');

// Append both to globals.css
fs.writeFileSync(globalsCssPath, globalsCss + '\n\n/* --- LEGACY STYLE.CSS --- */\n' + styleCss + '\n\n/* --- LEGACY ANIMATIONS.CSS --- */\n' + animCss, 'utf8');
console.log('CSS merged successfully');
