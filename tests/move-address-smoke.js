#!/usr/bin/env node
// Address change (user 12-26): the old address sends visitors to the new one with their records.
// Both addresses are answered from this folder. Usage: node tests/move-address-smoke.js   (exit 1 on failure)
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript' };
const OLD = 'https://chibieon-interactive.vercel.app', NEW = 'https://chibion.vercel.app', COPY = 'https://chibion-interactive.vercel.app';
let failed = 0;
const check = (name, ok, info) => { console.log(`${ok ? '✅' : '❌'} ${name}${ok ? '' : ` — ${JSON.stringify(info)}`}`); if (!ok) failed++; };
const sent = [];
async function serve(route) {
  const u = new URL(route.request().url());
  if (u.origin !== OLD && u.origin !== COPY && u.origin !== NEW && u.origin !== 'https://other.example') {
    if (/three\.min\.js/.test(u.pathname)) return route.fulfill({ path: path.join(ROOT, 'node_modules/three/build/three.min.js'), contentType: 'application/javascript' });
    return route.fulfill({ body: '', contentType: 'text/plain' });
  }
  sent.push(u.href);
  if (u.pathname.startsWith('/api/')) return route.fulfill({ json: { ok: true, data: null } });
  if (u.pathname === '/blank') return route.fulfill({ body: '<!doctype html><title>blank</title>', contentType: 'text/html' });
  let f = path.join(ROOT, u.pathname === '/' ? 'index.html' : u.pathname);
  if (!path.extname(f) && fs.existsSync(f + '.html')) f += '.html';
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return route.fulfill({ status: 404, body: '' });
  return route.fulfill({ path: f, contentType: TYPES[path.extname(f)] || 'application/octet-stream' });
}
const save = (level, extra) => JSON.stringify({ format: 'chibion-progress', version: 1, level, affection: 42, badgeName: '치비언', ...extra });
(async () => {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } });
    await context.route('**/*', serve);
    const page = await context.newPage();
    const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    const set = async (origin, items) => { await page.goto(origin + '/blank'); await page.evaluate((o) => { localStorage.clear(); Object.entries(o).forEach(([k, v]) => localStorage.setItem(k, v)); }, items); };
    const ready = () => page.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 2, null, { timeout: 60000 });
    const level = () => page.evaluate(() => (JSON.parse(localStorage.getItem('chibion-progress-v1') || '{}')).level);

    await set(NEW, {});
    await set(OLD, { 'chibion-progress-v1': save(27), chibion_pang_best_v2: '9876', 'chibion-rank-v1': '{"device":"abcdefabcdefabcdef12","name":"이름"}', 'slw.stamps': '1,2' });
    await page.goto(OLD + '/'); await page.waitForURL(NEW + '/'); await ready();
    check('옛 주소를 열면 새 주소로 가고 주소에 기록이 남지 않음', page.url() === NEW + '/', page.url());
    check('레벨과 친밀도가 화면에 이어짐', await page.evaluate(() => state.level === 27 && Math.floor(state.affection) === 42), await page.evaluate(() => [state.level, state.affection]));
    check('이름표(한글)·팡 기록·랭킹 기기·워크 스탬프도 이어짐', await page.evaluate(() => badgeName === '치비언' && localStorage.getItem('chibion_pang_best_v2') === '9876' && /abcdefabcdefabcdef12/.test(localStorage.getItem('chibion-rank-v1')) && localStorage.getItem('slw.stamps') === '1,2'));
    check('기록이 서버로 보낸 주소에 들어가지 않음', !sent.some((u) => /move=/.test(u)), sent.filter((u) => /move=/.test(u)));

    await set(NEW, { 'chibion-progress-v1': save(30) }); await page.goto(OLD + '/pang'); await page.waitForURL(NEW + '/pang');
    check('새 주소의 기록이 더 많으면 덮지 않음 (팡으로 들어와도 같은 화면)', await level() === 30, await level());
    await set(NEW, {}); await page.goto(OLD + '/walk'); await page.waitForURL(NEW + '/walk');
    check('워크로 들어와도 이어짐', await level() === 27, await level());
    await set(COPY, { 'chibion-progress-v1': save(33) }); await page.goto(COPY + '/'); await page.waitForURL(NEW + '/'); await ready();
    check('12-11 사본 주소에서도 기록과 함께 옴', await page.evaluate(() => state.level) === 33, await page.evaluate(() => state.level));
    await page.goto(OLD + '/qr'); await page.waitForURL(NEW + '/qr');
    check('QR 페이지도 새 주소로 감', true);
    await page.goto(OLD + '/?test=1'); await page.waitForURL(NEW + '/?test=1');
    check('테스트 모드는 기록 없이 이동', !page.url().includes('move='), page.url());

    await set(NEW, {}); await set(OLD, {});
    await page.goto(OLD + '/'); await page.waitForURL(NEW + '/'); await ready();
    check('처음 온 손님은 처음부터 시작', await page.evaluate(() => state.level) === 1, await page.evaluate(() => state.level));

    const forged = NEW + '/pang#move=' + Buffer.from(JSON.stringify({ 'chibion-progress-v1': save(999) })).toString('base64url');
    await set(NEW, { 'chibion-progress-v1': save(12) }); await page.goto('https://other.example/blank');
    await page.evaluate((u) => { location.href = u; }, forged); await page.waitForURL(NEW + '/pang');
    check('다른 사이트가 만든 링크는 무시', await level() === 12, await level());
    await page.goto(NEW + '/blank'); await page.goto(NEW + '/pang#move=%%%'); await page.waitForURL(NEW + '/pang');
    check('깨진 링크도 기록을 건드리지 않음', await level() === 12, await level());
    check('오류 없음', !errors.length, errors);
  } catch (e) { check('실행', false, e.message); }
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
