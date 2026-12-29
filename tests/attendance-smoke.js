#!/usr/bin/env node
// Attendance (user 12-28): one stamp a day by the server's Korean date, every stamp pays once, a board of 30 with a prop on the 3rd and a costume on the 5th of each row, nothing is ever lost.
// Usage: node tests/attendance-smoke.js [folder for pictures]   (exit 1 on failure)
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..'), OUT = process.argv[2], P = 'chibion-progress-v1';
const M = require('../record-merge.js'), today = require('../api/today.js');
let failed = 0;
const check = (name, ok, info) => { console.log(`${ok ? '✅' : '❌'} ${name}${ok ? '' : ` — ${JSON.stringify(info)}`}`); if (!ok) failed++; };
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
let day = '2026-12-31', down = false; // what the stand-in for api/today.js says
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]), json = (o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (p === '/api/today') { if (down) return req.socket.destroy(); return json({ ok: true, day, left: 5 * 3600000 }); }
  if (p.startsWith('/api/')) return json({ ok: true, data: null });
  const f = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
const bits = (n, from = 1) => { let v = 0; for (let i = 0; i < n; i++) v |= 1 << (from - 1 + i); return v; };
const save = (p) => JSON.stringify({ format: 'chibion-progress', version: 1, unlockPlan: 2, legacyLevel: 0, level: 5, affection: 10, ...p });

(async () => {
  // ---- the server's date, whatever the machine's time zone ----
  const real = Date.now, ask = (iso, method = 'GET') => { let s = 0, b = null; const res = { setHeader() {}, status(x) { s = x; return this; }, json(x) { b = x; return this; } }; Date.now = () => Date.parse(iso); today({ method }, res); Date.now = real; return { s, ...b }; };
  const a = ask('2026-12-31T14:59:59Z'), b = ask('2026-12-31T15:00:00Z');
  check('서버 날짜: 한국 시간 자정에 바뀜', a.day === '2026-12-31' && a.left === 1000 && b.day === '2027-01-01' && b.left === 86400000 && ask('2026-12-31T15:00:00Z', 'POST').s === 405, [a, b]);
  // ---- joining two devices ----
  const J = (x, y) => JSON.parse(M.merge({ [P]: save(x) }, { [P]: save(y) })[P]);
  const m = J({ attend: { '2026-12': 0b111 }, affection: 60 }, { attend: { '2026-12': 0b1110, '2027-01': 1 }, affection: 60 });
  check('두 기기 합치기: 같은 날은 하루, 친밀도도 한 번만', M.attendDays(m.attend) === 5 && m.affection === 60 && m.level === 5, m);
  check('합치기: 출석 전 기록·망가진 값도 안전', M.attendDays(J({}, { attend: { '2026-12': 7 } }).attend) === 3 && M.attendDays(J({ attend: { x: 5, '2026-13': 1, '2026-12': -4, '2026-11': 1.5 } }, {}).attend) === 0 && M.attendDays({ '2026-12': 2 ** 31 - 1 }) === 31);

  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const at = `http://127.0.0.1:${server.address().port}/`, browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  const phone = (s, o = {}) => browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 }, ...o }).then(async (c) => { if (s) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [P, s]); return c; });
  const up = (p) => p.waitForFunction(() => window.Attendance && renderer.info.render.frame > 3 && progressStorageReady, null, { timeout: 90000 });
  const open = async (c, q = '') => { const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(at + q); await up(p); return p; };
  const popped = (p, ms = 9000) => p.waitForFunction(() => document.querySelector('#attend-modal.open #btn-attend-claim:not(:disabled)'), null, { timeout: ms }).then(() => true, () => false);
  const stamp = async (p) => { await p.click('#btn-attend-claim'); await p.waitForFunction(() => document.querySelector('#attend-modal .at-gift.lit') || (/^오늘은 받았어요/.test((document.getElementById('btn-attend-claim') || {}).textContent || '')), null, { timeout: 20000 }); };
  const saved = (p) => p.evaluate((k) => { saveProgress(); return JSON.parse(localStorage.getItem(k)); }, P);
  const points = (p) => p.evaluate(() => { let n = state.affection / 100 * LevelPlan.need(state.level); for (let l = 1; l < state.level; l++) n += LevelPlan.need(l); return Math.round(n); });
  const shot = (p, name) => (OUT ? p.screenshot({ path: path.join(OUT, name + '.png') }) : null);

  await Promise.all([
    (async () => { // a returning player, six stamps so far
      const c = await phone(save({ attend: { '2026-12': bits(5, 3) } })), p = await open(c);
      check('돌아온 손님: 도장판이 저절로 한 번 열림', await popped(p));
      await shot(p, '1-board'); const was = await points(p); await stamp(p); const got = await points(p), s = await saved(p);
      check('여섯 번째 도장: 친밀도 +50, 기록 저장', got - was === 50 && s.attend['2026-12'] === (bits(5, 3) | (1 << 30)) >>> 0, [was, got, s.attend]);
      await shot(p, '2-stamped'); await p.evaluate(() => document.getElementById('btn-attend-claim').click()); await p.evaluate(() => Attendance.close());
      await p.reload(); await up(p); await p.waitForTimeout(4500);
      const again = await p.evaluate(() => [document.querySelector('#attend-modal.open') !== null, document.getElementById('btn-attend-now').hidden, attendCount()]);
      check('같은 날 새로고침: 창도 버튼도 다시 나오지 않고 두 번 받지 않음', !again[0] && again[1] && again[2] === 6 && await points(p) === got, again);
      // the phone's clock is turned three days forward: the server still says the same day
      const c2 = await phone(JSON.stringify(s)); await c2.addInitScript(() => { const R = Date.now; Date.now = () => R() + 3 * 86400000; }); const q = await open(c2); await q.waitForTimeout(3500); await q.evaluate(() => Attendance.show()); await q.waitForTimeout(600);
      check('휴대폰 시계를 3일 앞당겨도 도장이 늘지 않음', await q.evaluate(() => document.getElementById('btn-attend-claim').disabled && attendCount() === 6)); await c2.close();
      // the 3rd is a prop, the 5th a costume
      const c3 = await phone(JSON.stringify({ ...s, attend: { '2026-12': bits(2, 3) } })), g = await open(c3); await popped(g);
      const lock = await g.evaluate(() => accessoryItemUnlocked(ACC_BY_ID.a_moon)); await stamp(g); await g.waitForTimeout(700); await shot(g, '3-gift');
      await g.click('#attend-modal .secret-main'); await g.waitForTimeout(500); const worn = await g.evaluate(() => [accEquipped.hand, 'acc:a_moon' in BOOK, accessoryItemUnlocked(ACC_BY_ID.a_water)]);
      check('세 번째: 달님 베개가 열리고 바로 쓰고 도감에 남음, 다음 선물은 아직', !lock && worn[0] === 'a_moon' && worn[1] && !worn[2], [lock, worn]);
      await g.reload(); await up(g); check('새로고침 뒤에도 달님 베개를 들고 있음', await g.evaluate(() => accEquipped.hand) === 'a_moon'); await c3.close();
      const c4 = await phone(JSON.stringify({ ...s, attend: { '2026-12': bits(4, 3) } })), k = await open(c4); await popped(k);
      const shut = await k.evaluate(() => { setCostume('a_pajama'); return !COS.active; }); await stamp(k); await k.waitForTimeout(700); await shot(k, '3-costume'); await k.click('#attend-modal .secret-main'); await k.waitForTimeout(500);
      const suit = await k.evaluate(() => [COS.active && COS.active.id, 'cos:a_pajama' in BOOK, costumeUnlocked(COSTUMES.find((d) => d.id === 'a_garden'))]); await k.reload(); await up(k);
      check('다섯 번째: 파자마가 열리고 바로 입고, 새로고침 뒤에도 입고 있음', suit[0] === 'a_pajama' && suit[1] && !suit[2] && await k.evaluate(() => COS.active && COS.active.id) === 'a_pajama', [shut, suit]); await c4.close(); await c.close();
    })(),
    (async () => { // a new player, then two tabs, then no network
      const c = await phone(null), p = await open(c); await p.waitForTimeout(4000);
      check('처음 온 손님: 만지기 전에는 창이 뜨지 않고 상태창에 버튼만', await p.evaluate(() => !document.querySelector('#attend-modal.open') && !document.getElementById('btn-attend-now').hidden)); await shot(p, '4-first-visit');
      // the button arrives after the greeting was placed: the bubble must move under it (old: it lay on the button for the whole greeting)
      const lies = await p.evaluate(async () => { const wait = (t) => new Promise((r) => setTimeout(r, t)), b = document.getElementById('btn-attend-now'), s = document.getElementById('speech-bubble'); b.hidden = true; await wait(300); showSpeech('안녕하세요!\n반가워요!', 5000); await wait(400); const before = s.getBoundingClientRect().top; b.hidden = false; await wait(700); const x = b.getBoundingClientRect(), y = s.getBoundingClientRect(); b.hidden = false; return [y.top >= x.bottom, Math.round(before), Math.round(y.top), Math.round(x.bottom)]; });
      check('인사 말풍선이 출석 버튼을 가리지 않음', lies[0], lies);
      const t = await open(c); await t.evaluate(() => Attendance.show()); await popped(t);
      check('손님 화면에는 선물 전부 보기가 없음', await t.evaluate(() => !document.querySelector('.at-all-open'))); await stamp(t); await t.waitForTimeout(400);
      const n = await p.evaluate(() => [attendCount(), document.getElementById('btn-attend-now').hidden]);
      check('두 탭: 한쪽에서 찍으면 다른 쪽도 찍힌 것으로 앎', n[0] === 1 && n[1], n);
      await p.evaluate(() => { Attendance.show(); }); await p.waitForTimeout(300); check('두 탭: 다른 쪽에서 또 받을 수 없음', await p.evaluate(() => document.getElementById('btn-attend-claim').disabled)); await c.close();
    })(),
    (async () => { // the 30th, then the second board; test mode
      const c = await phone(null), p = await open(c, '?test=1'); await p.waitForTimeout(3500);
      check('테스트 모드: 저절로 뜨지 않고 놀기 메뉴에 있음', await p.evaluate(() => !document.querySelector('#attend-modal.open') && !!document.querySelector('#menu-group-play #btn-attend')));
      await p.click('#btn-group-play'); await shot(p, '5-menu'); await p.click('#btn-attend');
      const pays = await p.evaluate(() => Array.from({ length: 60 }, (_, i) => { const r = Attendance.reward(i + 1); return (r.gift ? r.gift.id + ':' : '') + r.points; }));
      const want = '3 a_moon,5 a_pajama,8 a_water,10 a_garden,13 a_boat,15 a_rain,18 a_scope,20 a_pirate,23 a_palette,25 a_painter,28 a_cake,30 a_king';
      check('보상표: 한 줄에 셋째는 소품, 다섯째는 코스튬, 둘째 판에는 선물 대신 점수', pays.map((x, i) => (x.includes(':') ? `${i + 1} ${x.split(':')[0]}` : '')).filter(Boolean).join() === want && pays[0] === '50' && pays[4] === 'a_pajama:120' && pays[32] === '150' && pays[34] === '300' && pays[57] === '150' && pays[42] === '150' && pays[30] === '50', pays);
      const grid = await p.evaluate(() => { const l = [...document.querySelectorAll('.at-board li')], top = l[0].offsetTop; return [l.length, l.filter((e) => e.offsetTop === top).length, l.filter((e) => e.classList.contains('big')).map((e) => l.indexOf(e) + 1).join()]; });
      check('도장판 30칸, 5칸씩 6줄', grid[0] === 30 && grid[1] === 5 && grid[2] === '3,5,8,10,13,15,18,20,23,25,28,30', grid);
      await p.evaluate(() => { const d = new Date(Date.now() + 9 * 3600000 - 40 * 86400000); for (let i = 0; i < 29; i++) { const k = new Date(+d + i * 86400000).toISOString(); ATTEND[k.slice(0, 7)] = (ATTEND[k.slice(0, 7)] || 0) | (1 << (+k.slice(8, 10) - 1)); } Attendance.close(); Attendance.show(); });
      await stamp(p); await p.waitForTimeout(700); await shot(p, '6-king'); await p.click('text=도장판 보기'); await shot(p, '7-full'); await p.click('.at-test');
      const lap = await p.evaluate(() => [document.querySelectorAll('.at-board .done').length, document.querySelector('#attend-modal .secret-sub').textContent, document.getElementById('btn-attend-claim').disabled]);
      check('30칸을 채운 다음 날: 빈 둘째 판이 열림', lap[0] === 0 && lap[1].startsWith('2번째 도장판') && !lap[2], lap); await shot(p, '8-second');
      const stamps = await p.evaluate(() => attendCount()); await p.click('.at-all-open');
      const all = await p.evaluate(async () => { const i = [...document.querySelectorAll('.at-all img')]; await Promise.all(i.map((x) => x.decode().catch(() => {}))); return [i.length, i.filter((x) => x.naturalWidth > 0).length]; }); await shot(p, '10-all-gifts');
      await p.click('.at-all [data-gift="a_moon"]'); await p.click('.at-back'); await p.click('.at-all [data-gift="a_king"]'); await p.click('#attend-modal .secret-main'); await p.waitForTimeout(500);
      const tried = await p.evaluate(() => [COS.active && COS.active.id, attendCount()]);
      check('테스트 모드: 도장 없이 선물 12개를 모두 보고 바로 입음', all[0] === 12 && all[1] === 12 && tried[0] === 'a_king' && tried[1] === stamps, [all, stamps, tried]);
      check('테스트 모드는 아무것도 저장하지 않음', await p.evaluate((k) => localStorage.getItem(k) === null, P)); await c.close();
    })()
  ]);
  { // no network
    down = true; const c = await phone(save({ attend: { '2026-12': 6 } })), p = await open(c); await p.waitForTimeout(3000); await p.evaluate(() => Attendance.show()); await p.waitForTimeout(1200);
    const o = await p.evaluate(() => [document.getElementById('btn-attend-claim').textContent, document.querySelector('#attend-modal .carry-msg').textContent, attendCount()]); await shot(p, '9-offline');
    check('인터넷이 없으면 받지 못한다고 알리고 기록은 그대로', o[0] === '다시 확인하기' && o[1].includes('인터넷에 연결되면') && o[2] === 2, o);
    down = false; await p.click('#btn-attend-claim'); check('다시 연결되면 그 자리에서 찍을 수 있음', await popped(p)); await c.close();
  }
  check('페이지 오류 없음', !errs.length, errs);
  await browser.close(); server.close(); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
