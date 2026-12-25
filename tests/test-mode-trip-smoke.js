#!/usr/bin/env node
// Guard: leaving the main page for the walk or Pang and coming back keeps the outfit, props, color, texture and background,
// in test mode (?test=1, tab-only copy) and on the normal URL (saved progress). A plain reload in test mode still starts clean.
// Usage: node tests/test-mode-trip-smoke.js [screenshotPrefix]   (exit 1 on failure)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const server = http.createServer((req, res) => {
  const p = decodeURIComponent((req.url || '/').split('?')[0]), f = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
const shot = process.argv[2];
let failed = 0;
const check = (name, ok, info) => { console.log(`${ok ? '✅' : '❌'} ${name}${ok ? '' : ` — ${JSON.stringify(info)}`}`); if (!ok) failed++; };
const SAVED = JSON.stringify({ format: 'chibion-progress', version: 1, level: 40, affection: 20, activeThemeId: 'original' });
const look = (page) => page.evaluate(() => ({ costume: COS.active && COS.active.id, worn: Object.entries(accEquipped).filter(([, id]) => id).sort().join(' '), theme: state.activeThemeId, texture: TEXTURE.mode, background: BG.mode, level: state.level, affection: Math.round(state.affection) }));

async function trip(browser, query) {
  const name = query ? '테스트 모드' : '일반 주소';
  const page = await (await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true })).newPage();
  const errors = [], home = `http://127.0.0.1:${server.address().port}/${query}`;
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
  await page.route(/tailwindcss|fonts\.googleapis/, (r) => r.fulfill({ body: '', contentType: 'text/plain' }));
  await page.addInitScript((s) => { if (!localStorage.getItem('chibion-progress-v1')) localStorage.setItem('chibion-progress-v1', s); }, SAVED);
  const ready = () => page.waitForFunction(() => typeof state !== 'undefined' && progressStorageReady && renderer.info.render.frame > 3, null, { timeout: 60000 });
  await page.goto(home); await ready();
  const clean = await look(page);
  await page.evaluate(() => {
    setCostume('t_seoul');
    equipAccessory(Object.values(ACC_BY_ID).find((a) => a.slot === 'hand').id);
    applyColorTheme('snow', true); setTexture('jelly', { silent: true }); setBackground('lotte', { silent: true });
  });
  const before = await look(page); if (shot) { await page.waitForTimeout(2500); await page.screenshot({ path: `${shot}-${query ? 'test' : 'live'}-before.jpg`, type: 'jpeg' }); }
  check(`${name}: 옷·소품·배경을 바꿈`, before.costume === 't_seoul' && !!before.worn && before.theme === 'snow' && before.texture === 'jelly' && before.background === 'lotte', before);
  await page.click('#btn-group-play'); await page.click('#btn-walk', { noWaitAfter: true }); await page.waitForURL(/walk\.html/, { waitUntil: 'commit' });
  await page.waitForSelector('#enter:not([disabled])', { timeout: 90000 });
  await page.evaluate(() => { document.querySelector('#home').click(); }); await page.waitForURL(home, { waitUntil: 'commit' }); await ready();
  const walked = await look(page); if (shot) { await page.waitForTimeout(2500); await page.screenshot({ path: `${shot}-${query ? 'test' : 'live'}-after.jpg`, type: 'jpeg' }); }
  check(`${name}: 워크에서 돌아와도 그대로`, JSON.stringify(walked) === JSON.stringify(before), { before, walked });
  await page.evaluate(() => { document.querySelector('.gp-item[data-game="pang"]').click(); }); await page.waitForURL(/pang\.html/, { waitUntil: 'domcontentloaded' });
  await page.goto(home); await ready();
  const played = await look(page);
  check(`${name}: 팡에서 돌아와도 그대로`, JSON.stringify(played) === JSON.stringify(before), { before, played });
  if (query) {
    await page.reload(); await ready();
    const reloaded = await look(page);
    check('테스트 모드: 새로고침은 예전처럼 초기화, 실제 진행 기록은 그대로', JSON.stringify(reloaded) === JSON.stringify(clean) && await page.evaluate((s) => localStorage.getItem('chibion-progress-v1') === s, SAVED), { clean, reloaded });
  }
  check(`${name}: 페이지 오류 없음`, !errors.length, errors);
}
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch();
  try { await Promise.all([trip(browser, '?test=1'), trip(browser, '')]); } finally { await browser.close(); server.close(); }
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
