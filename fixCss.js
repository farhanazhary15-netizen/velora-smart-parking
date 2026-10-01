const fs = require('fs');
let css = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/app/globals.css', 'utf8');
css = css.replace(/url\(\.\.\/assets\//g, 'url(/assets/');
css = css.replace(/url\(\'\.\.\/assets\//g, "url('/assets/");
css = css.replace(/url\(\"\.\.\/assets\//g, 'url("/assets/');
css = css.replace(/url\(\.\/assets\//g, 'url(/assets/');
fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/app/globals.css', css, 'utf8');
