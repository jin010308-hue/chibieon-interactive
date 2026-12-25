// Run one runtime block of tests/guards.js by a substring of its title (token/time saver).
//   node tests/run-block.js --list            list block titles
//   node tests/run-block.js "<title part>"    run matching block(s); prints only failures + summary
//   add --verbose to print passing checks too
// Blocks get the same shared page as guards.js (fresh load, no saved progress). The full suite (npm run test:guards)
// stays the reference: if a block fails with a ReferenceError or depends on earlier blocks' state, run the full suite.
const fs = require('fs');
const path = require('path');
const http = require('http');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const guards = fs.readFileSync(path.join(__dirname, 'guards.js'), 'utf8');
const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const MARK = "console.log('\\n[실행 가드] ";
const blocks = [];
for (let i = guards.indexOf(MARK); i >= 0;) {
  const next = guards.indexOf("console.log('\\n[", i + MARK.length);
  const end = next >= 0 ? next : guards.lastIndexOf('} finally {');
  blocks.push({ title: guards.slice(i + MARK.length, guards.indexOf("');", i)), body: guards.slice(i, end) });
  i = next >= 0 && guards.startsWith(MARK, next) ? next : (next >= 0 ? guards.indexOf(MARK, next) : -1);
}
// The first block also opens the server, the browser and the try {} of the whole suite: this runner has its own.
blocks[0].body = blocks[0].body.slice(blocks[0].body.indexOf('await page.goto(url); await ready();'));
// The photo-save blocks share helpers declared between two blocks: hand them to each block that calls them.
const helperAt = guards.indexOf('    const UA = {'), helpers = guards.slice(helperAt, guards.indexOf(MARK, helperAt));
blocks.forEach((b) => { if (b.body.includes('await savePage(UA') && !b.body.includes('const UA = {')) b.body = helpers + b.body; });
const args = process.argv.slice(2), verbose = args.includes('--verbose');
const key = args.find((a) => !a.startsWith('--'));
if (args.includes('--list') || !key) { blocks.forEach((b, i) => console.log(`${i}: ${b.title}`)); process.exit(0); }
const picked = /^\d+$/.test(key) ? blocks.filter((b, i) => String(i) === key) : blocks.filter((b) => b.title.includes(key));
if (!picked.length) { console.error(`no block matches "${key}" (use --list)`); process.exit(2); }

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.css': 'text/css; charset=utf-8' };
(async () => {
  const srv = http.createServer((q, r) => {
    const p = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, p === '/' ? 'index.html' : p);
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b); } });
  }).listen(0);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const url = `http://127.0.0.1:${srv.address().port}/`;
  // Same shared page as the first block of guards.js (later blocks reuse ctx/page/errors/ready).
  const ctx = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
  const ready = () => page.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
  await page.goto(url); await ready();
  const failures = [];
  let passed = 0;
  const check = (name, ok, detail = '') => {
    if (ok) { passed++; if (verbose) console.log(`  ✅ ${name}`); } else { failures.push(name); console.log(`  ❌ ${name}${detail ? ' — ' + detail : ''}`); }
  };
  try {
    for (const b of picked) {
      const run = new Function('browser', 'url', 'check', 'src', 'fs', 'path', 'ROOT', 'chromium', 'http', 'ctx', 'page', 'errors', 'ready', `return (async () => {\n${b.body}\n})();`);
      await run(browser, url, check, src, fs, path, ROOT, chromium, http, ctx, page, errors, ready);
    }
  } finally { await browser.close(); srv.close(); }
  console.log(failures.length ? `❌ ${failures.length} failed, ${passed} passed` : `✅ ${passed} passed`);
  process.exit(failures.length ? 1 : 0);
})().catch((e) => { console.error(e); console.log('❌ block crashed'); process.exit(1); });
