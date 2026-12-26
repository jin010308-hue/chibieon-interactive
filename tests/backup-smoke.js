#!/usr/bin/env node
// Automatic backup (user 12-26): records wiped from the browser come back from the server-set cookies.
// Serves the pages with the real api/backup.js handler. Usage: node tests/backup-smoke.js   (exit 1 on failure)
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const api = require('../api/backup.js');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript' };
const calls = [];
const server = http.createServer((req, res) => {
  const p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p === '/api/backup') {
    let body = ''; req.on('data', (c) => { body += c; });
    return req.on('end', () => { calls.push(req.method); req.body = body; api(req, res); });
  }
  const f = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
let failed = 0;
const check = (name, ok, info) => { console.log(`${ok ? '✅' : '❌'} ${name}${ok ? '' : ` — ${JSON.stringify(info)}`}`); if (!ok) failed++; };
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const at = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } });
    await context.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
    await context.route(/tailwindcss|fonts\.googleapis/, (r) => r.fulfill({ body: '', contentType: 'text/plain' }));
    const page = await context.newPage();
    const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    const ready = () => page.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 2 && window.ChibiBackup, null, { timeout: 60000 });
    const level = () => page.evaluate(() => [state.level, Math.floor(state.affection), Object.keys(STORE_STAMPS).length]);
    const cookies = async () => (await context.cookies(at + 'api/backup')).filter((c) => c.name.startsWith('chibion_bk'));
    await page.goto(at); await ready();
    check('첫 방문: 백업이 없으면 처음부터 시작', (await level())[0] === 1, await level());

    // A long history with every store stamp, snack and colour filled in
    const size = await page.evaluate(async () => {
      state.level = 30; state.affection = 42; state.legacyLevel = 20;
      SECRET_STORES.forEach((s) => { STORE_STAMPS[s.id] = '2026-12-26'; });
      for (let i = 0; i < 60; i++) ITEM_COLORS['prop_name_' + i] = '#a1b2c3';
      saveProgress();
      localStorage.setItem('chibion_pang_best_v2', '12345');
      localStorage.setItem('slw.stamps', JSON.stringify(Array.from({ length: 12 }, (_, i) => 'room' + i)));
      await ChibiBackup.backUp();
      return localStorage.getItem('chibion-progress-v1').length;
    });
    const jar = await cookies(), bytes = jar.reduce((n, c) => n + c.value.length, 0);
    console.log(`   기록 ${size}자 → 쿠키 ${bytes}바이트`);
    check('쿠키: HttpOnly · 백업 주소 전용 · 400일 안팎 · 4KB 한 장 안', jar.length === 1 && jar[0].httpOnly && jar[0].path === '/api/backup' && jar[0].expires - Date.now() / 1000 > 390 * 86400 && bytes < 3800, jar.map((c) => [c.name, c.value.length, c.httpOnly]));

    // The collection book filled to the last place, a different day each: the most this record can grow today (three cookies hold 11,400)
    const places = await page.evaluate(async () => {
      [...COSTUMES.map((d) => 'cos:' + d.id), ...ACCESSORIES.map((d) => 'acc:' + d.id)].forEach((k, i) => { BOOK[k] = new Date(Date.UTC(2026, 11, 27) + i * 2.7 * 86400000).toISOString().slice(0, 10); });
      saveProgress(); await ChibiBackup.backUp(); return Object.keys(BOOK).length;
    });
    const full = await cookies(), fullBytes = full.reduce((n, c) => n + c.value.length, 0);
    console.log(`   도감 ${places}칸을 다 채우면 쿠키 ${full.length}장 ${fullBytes}바이트`);
    check('도감을 다 채워도 백업 한도의 절반 아래', full.length <= 2 && fullBytes < 5700, [full.length, fullBytes]);

    // Safari's clean-up takes what scripts stored, not the server's cookies
    await page.goto(at + 'none'); await page.evaluate(() => localStorage.clear());
    await page.goto(at); await ready();
    check('지워진 뒤 다시 열면 레벨·스탬프가 돌아옴', String(await level()) === '30,42,3', await level());
    check('도감도 돌아옴', (await page.evaluate(() => Object.keys(BOOK).length)) === places, places);
    check('팡 최고 기록과 워크 스탬프도 돌아옴', await page.evaluate(() => localStorage.getItem('chibion_pang_best_v2') === '12345' && JSON.parse(localStorage.getItem('slw.stamps')).length === 12));

    // Restore failed while offline: the new start must not replace the longer history
    await page.goto(at + 'none'); await page.evaluate(() => localStorage.clear());
    await page.route('**/api/backup', (r) => (r.request().method() === 'GET' ? r.abort() : r.fallback()));
    await page.goto(at); await ready();
    check('백업을 못 읽은 채 시작', (await level())[0] === 1, await level());
    // The page's own backup may already be on its way (then this call returns at once), so wait for the answer to arrive
    await page.evaluate(() => ChibiBackup.backUp());
    await page.waitForFunction(() => { saveProgress(); return state.level === 30; }, null, { timeout: 20000, polling: 500 }).catch(() => {});
    check('새 기록이 긴 기록을 덮지 않고, 레벨을 되찾음', (await level())[0] === 30, await level());
    await page.unroute('**/api/backup');

    for (const name of ['pang.html', 'walk.html']) {
      await page.goto(at + 'none'); await page.evaluate(() => localStorage.clear());
      await page.goto(at + name); await page.waitForFunction(() => window.ChibiBackup);
      check(`${name}로 바로 들어와도 복원`, await page.evaluate(() => (JSON.parse(localStorage.getItem('chibion-progress-v1') || '{}').level) === 30));
    }

    const taken = await page.evaluate(() => {
      const mine = ChibiBackup.snapshot(), at = (level) => ({ 'chibion-progress-v1': JSON.stringify({ format: 'chibion-progress', version: 1, level, affection: 0 }), chibion_pang_best_v2: '1' });
      const less = ChibiBackup.take(at(2)), kept = localStorage.getItem('chibion-progress-v1') === mine['chibion-progress-v1'];
      const more = ChibiBackup.take(at(40));
      return [less, kept, more, JSON.parse(localStorage.getItem('chibion-progress-v1')).level];
    });
    check('옮겨 받기: 더 적은 기록은 무시, 더 많은 기록만 적용', String(taken) === 'false,true,true,40', taken);
    const cross = await context.request.post(at + 'api/backup', { headers: { Origin: 'https://example.com' }, data: { data: { 'chibion-progress-v1': '{}' } } });
    check('다른 사이트에서는 쓸 수 없음', cross.status() === 403, cross.status());

    await context.clearCookies(); await page.goto(at + 'none'); await page.evaluate(() => localStorage.clear());
    const before = calls.length;
    await page.goto(at + '?test=1'); await page.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 2, null, { timeout: 60000 });
    await page.waitForTimeout(4000);
    check('테스트 모드는 백업도 복원도 하지 않음', calls.length === before, calls.slice(before));
    check('오류 없음', !errors.length, errors);
  } catch (e) { check('실행', false, e.message); }
  await browser.close(); server.close();
  process.exit(failed ? 1 : 0);
})();
