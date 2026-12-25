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
    await page.click('#btn-group-play'); await page.click('#btn-walk', { noWaitAfter: true });
    await page.waitForURL(/walk\.html\?from=chibion&test=1/, { waitUntil: 'commit' });
    const enter = async () => { await page.waitForSelector('#enter:not([disabled])', { timeout: 90000 }); await page.tap('#enter'); await page.waitForTimeout(6000); };
    const look = () => page.evaluate(() => ({ playing: document.body.classList.contains('playing'), place: document.querySelector('#zone').textContent, home: !document.querySelector('#home').hidden,
      count: document.querySelector('#count').textContent, at: (localStorage.getItem('test:slw.at') || '').split(',').map(Number), real: Object.keys(localStorage).filter((k) => /^slw\./.test(k)) }));
    // x, z, yaw, face, pitch, zoom, auto pitch: the walk writes these from its live state every second.
    const same = (a, b) => a.length === 7 && b.length === 7 && a.every((v, i) => Math.abs(v - b[i]) < 0.03);
    await enter();
    const first = await look();
    check('🗺️ → 세븐럭 워크 입장, 돌아가기 버튼, 테스트 모드는 실제 진행 상황을 건드리지 않음', first.playing && !!first.place && first.home && !first.real.length, first);
    // Walk into the lobby, turn and zoom the camera, change the language and the sound.
    await page.keyboard.down('KeyW');
    await page.waitForFunction((z) => Number((localStorage.getItem('test:slw.at') || '').split(',')[1]) < z - 8 || Number((localStorage.getItem('test:slw.at') || '').split(',')[1]) > z + 8, first.at[1], { timeout: 120000 }).catch(() => {});
    await page.keyboard.up('KeyW');
    await page.evaluate(() => {
      const v = document.querySelector('#view'), o = { pointerId: 7, pointerType: 'mouse', bubbles: true };
      v.dispatchEvent(new PointerEvent('pointerdown', { ...o, clientX: 200, clientY: 300 })); v.dispatchEvent(new PointerEvent('pointermove', { ...o, clientX: 330, clientY: 340 })); v.dispatchEvent(new PointerEvent('pointerup', { ...o, clientX: 330, clientY: 340 }));
      v.dispatchEvent(new WheelEvent('wheel', { deltaY: -200, bubbles: true, cancelable: true }));
      const l = document.querySelector('#rows select.lang'); l.value = 'en'; l.dispatchEvent(new Event('change')); document.querySelector('#sound').click();
    });
    await page.waitForTimeout(4000);
    const left = await look(); if (shot) await page.screenshot({ path: shot + '-left.jpg', type: 'jpeg' });
    check('걸어서 이동 + 도장', Math.hypot(left.at[0] - first.at[0], left.at[1] - first.at[1]) > 5 && /[1-9]\d*\/12/.test(left.count), { first, left });
    await page.tap('#home', { noWaitAfter: true }); await page.waitForURL(home, { waitUntil: 'commit' }); await ready();
    check('돌아가기 → 치비언 메인', await page.evaluate(() => !!document.getElementById('btn-walk')));
    await page.click('#btn-group-play'); await page.click('#btn-walk', { noWaitAfter: true }); await page.waitForURL(/walk\.html/, { waitUntil: 'commit' }); await enter();
    const again = await look(); if (shot) await page.screenshot({ path: shot + '-again.jpg', type: 'jpeg' });
    check('다시 들어오면 위치·시점·방·도장·언어가 이어짐', same(left.at, again.at) && again.place === left.place && again.count === left.count, { left, again });
    check('소리 설정 유지', await page.evaluate(() => document.querySelector('#sound').getAttribute('aria-pressed') === 'false'));
    await page.reload({ waitUntil: 'commit' }); await enter();
    const fresh = await look();
    check('새로고침해도 이어짐', same(left.at, fresh.at) && fresh.count === left.count && !fresh.real.length, { left, fresh });
    // Without ?test=1 the walk has its own progress: it starts new, then resumes too.
    await page.goto(home.replace('?test=1', 'walk.html?from=chibion')); await enter();
    const live = await page.evaluate(() => ({ at: localStorage.getItem('slw.at'), count: document.querySelector('#count').textContent, test: localStorage.getItem('test:slw.at') }));
    check('일반 주소는 테스트 기록과 분리', !!live.at && live.at !== live.test && /0\/12/.test(live.count), live);
    check('페이지 오류 없음', !errors.length, errors);
  } finally { await browser.close(); server.close(); }
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
