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
    const enter = async () => { await page.waitForSelector('#enter:not([disabled])', { timeout: 90000 }); await page.tap('#enter'); await page.waitForTimeout(4000); };
    // floor, x, z, yaw, face, pitch, zoom: the walk writes these from its live state every second
    const look = () => page.evaluate(() => ({ playing: document.body.classList.contains('playing'), place: document.querySelector('#zone').textContent, home: !document.querySelector('#home').hidden,
      at: (localStorage.getItem('test:slw.plan.at') || '').split(',').map(Number), real: Object.keys(localStorage).filter((k) => /^slw\./.test(k)), old: localStorage.getItem('test:slw.stamps') }));
    const same = (a, b) => a.length === 7 && b.length === 7 && a.every((v, i) => Math.abs(v - b[i]) < 0.03);
    await page.evaluate(() => { localStorage.setItem('test:slw.at', '3,-40,0,0,0.2,5,1'); localStorage.setItem('test:slw.stamps', '["lobby"]'); }); // notes of the walk before the floor plans
    await page.reload({ waitUntil: 'commit' }); await enter();
    const first = await look();
    check('🗺️ → 세븐럭 워크 입장, 돌아가기 버튼, 테스트 모드는 실제 기록을 건드리지 않음', first.playing && /^1층/.test(first.place) && first.home && !first.real.length, first);
    // Walk through the door, turn and zoom the camera, change the language and the sound
    await page.keyboard.down('KeyW');
    await page.waitForFunction((z) => Math.abs(Number((localStorage.getItem('test:slw.plan.at') || '').split(',')[2]) - z) > 5, first.at[2], { timeout: 120000 }).catch(() => {});
    await page.keyboard.up('KeyW');
    const walked = await look();
    check('걸어서 이동', Math.hypot(walked.at[1] - first.at[1], walked.at[2] - first.at[2]) > 5, { first, walked });
    // The map leads to 3F
    await page.tap('#mini'); await page.tap('#tabs button:nth-child(1)'); await page.tap('#places button:nth-child(4)'); await page.waitForTimeout(2500);
    const up = await look();
    check('지도에서 3층 폴라리스로 이동', up.at[0] === 2 && /폴라리스/.test(up.place), up);
    // Being in Polaris counts for the tour of 3F; notes of the tasks stay under the test prefix
    const tasks = await page.evaluate(() => ({ badge: document.querySelector('#jobs').textContent, note: localStorage.getItem('test:slw.plan.quests'), real: localStorage.getItem('slw.plan.quests') }));
    check('할 일: 폴라리스 방문이 기록되고 실제 기록은 그대로', /0\/6/.test(tasks.badge) && /polaris/.test(tasks.note || '') && tasks.real === null, tasks);
    await page.evaluate(() => {
      const v = document.querySelector('#view'), o = { pointerId: 7, pointerType: 'mouse', bubbles: true };
      v.dispatchEvent(new PointerEvent('pointerdown', { ...o, clientX: 200, clientY: 300 })); v.dispatchEvent(new PointerEvent('pointermove', { ...o, clientX: 330, clientY: 340 })); v.dispatchEvent(new PointerEvent('pointerup', { ...o, clientX: 330, clientY: 340 }));
      v.dispatchEvent(new WheelEvent('wheel', { deltaY: -200, bubbles: true, cancelable: true }));
      const l = document.querySelector('#rows select.lang'); l.value = 'vi'; l.dispatchEvent(new Event('change')); document.querySelector('#sound').click();
    });
    await page.waitForTimeout(4000);
    const left = await look(); if (shot) await page.screenshot({ path: shot + '-left.jpg', type: 'jpeg' });
    check('시점을 돌리고 확대하면 저장됨', Math.abs(left.at[3] - up.at[3]) > 0.1 && Math.abs(left.at[6] - up.at[6]) > 0.1, { up, left });
    await page.tap('#home', { noWaitAfter: true }); await page.waitForURL(home, { waitUntil: 'commit' }); await ready();
    check('돌아가기 → 치비언 메인, 워크에서 고른 언어를 따름', await page.evaluate(() => !!document.getElementById('btn-walk') && ChibiSettings.lang === 'vi' && ChibiSettings.volume === 0));
    await page.click('#btn-group-play'); await page.click('#btn-walk', { noWaitAfter: true }); await page.waitForURL(/walk\.html/, { waitUntil: 'commit' }); await enter();
    const again = await look(); if (shot) await page.screenshot({ path: shot + '-again.jpg', type: 'jpeg' });
    check('다시 들어오면 층·위치·시점·언어가 이어짐', same(left.at, again.at) && again.place === left.place && /Polaris/.test(again.place), { left, again });
    check('소리 설정 유지', await page.evaluate(() => document.querySelector('#sound').getAttribute('aria-pressed') === 'false'));
    await page.reload({ waitUntil: 'commit' }); await enter();
    const fresh = await look();
    check('새로고침해도 이어짐, 예전 워크의 도장 기록은 그대로', same(left.at, fresh.at) && !fresh.real.length && fresh.old === '["lobby"]', { left, fresh });
    // Without ?test=1 the walk has its own notes: it starts new, then resumes too
    await page.goto(home.replace('?test=1', 'walk.html?from=chibion')); await enter();
    const live = await page.evaluate(() => ({ at: localStorage.getItem('slw.plan.at'), test: localStorage.getItem('test:slw.plan.at') }));
    check('일반 주소는 테스트 기록과 분리', !!live.at && live.at !== live.test && live.at.startsWith('0,'), live);
    check('페이지 오류 없음', !errors.length, errors);
  } finally { await browser.close(); server.close(); }
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
