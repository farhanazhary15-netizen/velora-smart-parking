const fs = require('fs');
let html = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/legacy_index.html', 'utf8');

// Find Dashboard
let dashStart = html.indexOf('<section class="section dashboard-wrap admin-dashboard"');
let dashEnd = html.indexOf('</section>', dashStart) + 10;
let dashboardHtml = html.substring(dashStart, dashEnd);

// convert class to className
let jsx = dashboardHtml.replace(/class=/g, 'className=');

// convert style="display: none" to style={{ display: 'none' }}
// We will just do a simple replacement for styles
jsx = jsx.replace(/style="display:\s*none"/g, "style={{ display: 'none' }}");
jsx = jsx.replace(/style="display:\s*grid;\s*place-items:\s*center"/g, "style={{ display: 'grid', placeItems: 'center' }}");
jsx = jsx.replace(/style="font-size:\s*11px;\s*color:\s*#7e8a9d;\s*margin-bottom:\s*10px"/g, "style={{ fontSize: '11px', color: '#7e8a9d', marginBottom: '10px' }}");
jsx = jsx.replace(/style="width:\s*40px"/g, "style={{ width: '40px' }}");
jsx = jsx.replace(/style="display:\s*flex;\s*align-items:\s*center;\s*gap:\s*10px"/g, "style={{ display: 'flex', alignItems: 'center', gap: '10px' }}");

// convert onclick to onClick (camelCase)
jsx = jsx.replace(/onclick=/g, 'onClick=');
jsx = jsx.replace(/onsubmit=/g, 'onSubmit=');

// replace HTML comments
jsx = jsx.replace(/<!--[\s\S]*?-->/g, '');

// un-closing tags
jsx = jsx.replace(/<img(.*?)>/g, (match) => {
  if (match.endsWith('/>')) return match;
  return match.slice(0, -1) + ' />';
});
jsx = jsx.replace(/<input(.*?)>/g, (match) => {
  if (match.endsWith('/>')) return match;
  return match.slice(0, -1) + ' />';
});
jsx = jsx.replace(/<br>/g, '<br />');

// We will write it to a temporary file
fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/RawDashboard.txt', jsx, 'utf8');
console.log('Dashboard JSX extracted.');
