#!/usr/bin/env node
// Guard for the Seven Luck walk (walk.html): opens from the 🗺️ button in the top tools, can be entered, and leads back here.
// Usage: node tests/seven-luck-walk-smoke.js [screenshotPrefix]   (exit 1 on failure)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const server = http.createServer((req, res) => {
  const p = decodeURIComponent((req.url || '/').split('?')[0]);
  const f = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
const shot = process.argv[2];
let failed = 0;
const check = (name, ok, info) => { console.log(`${ok ? '✅' : '❌'} ${name}${ok ? '' : ` — ${JSON.stringify(info)}`}`); if (!ok) failed++; };
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch();
  try {
    const page = await (await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 664 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })).newPage();
    const errors = [], home = `http://127.0.0.1:${server.address().port}/?test=1`;
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
    await page.route(/tailwindcss|fonts\.googleapis/, (r) => r.fulfill({ body: '', contentType: 'text/plain' }));
    const ready = () => page.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
    await page.goto(home); await ready();
    if (shot) await page.screenshot({ path: shot + '-menu.jpg', type: 'jpeg' });
    await page.click('#btn-walk', { noWaitAfter: true });
    await page.waitForURL(/walk\.html\?from=chibion&test=1/, { waitUntil: 'commit' });
    await page.waitForSelector('#enter:not([disabled])', { timeout: 90000 });
    await page.tap('#enter'); await page.waitForTimeout(6000); if (shot) await page.screenshot({ path: shot + '-walk.jpg', type: 'jpeg' });
    const walk = await page.evaluate(() => ({ playing: document.body.classList.contains('playing'), place: document.querySelector('#zone').textContent, home: !document.querySelector('#home').hidden, saved: Object.keys(localStorage).filter((k) => /stamps|visited/.test(k)) }));
    check('🗺️ → 세븐럭 워크 입장, 돌아가기 버튼, 테스트 모드는 저장하지 않음', walk.playing && !!walk.place && walk.home && !walk.saved.length, walk);
    await page.tap('#home', { noWaitAfter: true }); await page.waitForURL(home, { waitUntil: 'commit' }); await ready();
    check('돌아가기 → 치비언 메인', await page.evaluate(() => !!document.getElementById('btn-walk')));
    check('페이지 오류 없음', !errors.length, errors);
  } finally { await browser.close(); server.close(); }
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
