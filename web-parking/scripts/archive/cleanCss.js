const fs = require('fs');
let css = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/app/globals.css', 'utf8');

// Just remove the entire default block from Next.js
css = css.replace(/@media \(prefers-color-scheme: dark\) \{[\s\S]*?\}/g, '');
css = css.replace(/body\s*\{[\s\S]*?font-family: Arial, Helvetica, sans-serif;\s*\}/g, '');
css = css.replace(/body\s*\{[\s\S]*?background: var\(--background\);[\s\S]*?\}/g, '');

fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/app/globals.css', css, 'utf8');
console.log('Cleaned up Next.js default CSS.');
