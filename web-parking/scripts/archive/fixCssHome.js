const fs = require("fs");

// 1. Fix globals.css (Remove Next.js default :root and @theme)
let css = fs.readFileSync(
  "C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/app/globals.css",
  "utf8",
);
css = css.replace(/:root\s*\{[\s\S]*?--foreground:\s*#171717;\s*\}/g, "");
css = css.replace(/@theme\s+inline\s*\{[\s\S]*?--font-mono:[\s\S]*?\}/g, "");
// Also remove tailwind preflight body background if any, but removing the vars should fix it since legacy CSS sets background.
// To be absolutely safe against Tailwind's preflight overriding h1, h2, etc., we can put the legacy CSS AFTER tailwind (which it already is).
fs.writeFileSync(
  "C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/app/globals.css",
  css,
  "utf8",
);

console.log("CSS fixed.");
