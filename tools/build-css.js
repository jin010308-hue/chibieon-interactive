#!/usr/bin/env node
// Builds vendor/tailwindcss-index.css and vendor/tailwindcss-pang.css from the class names used in the pages.
//   npm run build:css          write both files (after adding a Tailwind class anywhere)
//   npm run build:css -- --check   exit 1 when a file is out of date (part of npm run test:ar)
// Old: the pages loaded cdn.tailwindcss.com, so a visitor whose network blocks that server got a page without its layout.
const fs = require('fs'), path = require('path'), postcss = require('postcss'), tailwind = require('tailwindcss');
const ROOT = path.resolve(__dirname, '..'), check = process.argv.includes('--check');
const js = fs.readdirSync(ROOT).filter((f) => /\.js$/.test(f) && f !== 'tailwind.config.js').concat('src/**/*.js');
const PAGES = { index: ['index.html', ...js], pang: ['pang.html', 'chibi-settings.js', 'candy-ui.js', 'device-fit.js', 'backup.js', 'effects-core.js', 'level-plan.js', 'move-address.js', 'test-server.js'] };
(async () => {
  let stale = 0;
  for (const [name, files] of Object.entries(PAGES)) {
    const config = { ...require('../tailwind.config.js'), content: files.map((f) => path.join(ROOT, f)) };
    const r = await postcss([tailwind(config)]).process('@tailwind base;@tailwind components;@tailwind utilities;', { from: undefined });
    const css = `/* made by tools/build-css.js: do not edit */\n${r.css.replace(/\n\s+/g, '\n')}\n`, out = path.join(ROOT, `vendor/tailwindcss-${name}.css`);
    const old = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
    if (check) { if (old !== css) { stale++; console.log(`❌ vendor/tailwindcss-${name}.css is out of date: run npm run build:css`); } else console.log(`✅ vendor/tailwindcss-${name}.css is up to date`); }
    else { fs.writeFileSync(out, css); console.log(`${out} ${css.length}`); }
  }
  process.exit(stale ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
