#!/usr/bin/env node
// Recovery code (user 12-28): records follow a player to another browser without a login, and nothing is ever lost on the way.
// Runs the real api/carry.js, api/rank.js and api/backup.js against an in-memory Upstash stand-in, with two browsers as two phones.
// Usage: node tests/carry-smoke.js [folder for pictures]   (exit 1 on failure)
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..'), OUT = process.argv[2];
const M = require('../record-merge.js'), P = 'chibion-progress-v1';
let failed = 0;
const check = (name, ok, info) => { console.log(`${ok ? '✅' : '❌'} ${name}${ok ? '' : ` — ${JSON.stringify(info)}`}`); if (!ok) failed++; };

// ---- in-memory Upstash ----
const z = new Map(), h = new Map(), kv = new Map(), of = (m, k) => { if (!m.has(k)) m.set(k, new Map()); return m.get(k); };
const sorted = (k) => [...of(z, k).entries()].sort((a, b) => b[1] - a[1]);
let beforeSwap = null, down = false;
function run([cmd, ...a]) {
  switch (cmd) {
    case 'GET': return kv.has(a[0]) ? String(kv.get(a[0])) : null;
    case 'SET': if (a[2] === 'NX' && kv.has(a[0])) return null; kv.set(a[0], a[1]); return 'OK';
    case 'EVAL': { if (beforeSwap) { const f = beforeSwap; beforeSwap = null; f(a[2]); } if (kv.get(a[2]) !== a[3]) return 0; kv.set(a[2], a[4]); return 1; }
    case 'INCR': { const v = Number(kv.get(a[0]) || 0) + 1; kv.set(a[0], v); return v; }
    case 'EXPIRE': return 1;
    case 'ECHO': return a[0];
    case 'ZADD': { const m = of(z, a[0]), cur = m.get(a[3]); if (cur === undefined || Number(a[2]) > cur) m.set(a[3], Number(a[2])); return 1; }
    case 'ZREM': return of(z, a[0]).delete(a[1]) ? 1 : 0;
    case 'ZRANGE': return sorted(a[0]).slice(0, 10).flatMap(([m, s]) => [m, String(s)]);
    case 'ZREVRANK': { const i = sorted(a[0]).findIndex(([m]) => m === a[1]); return i < 0 ? null : i; }
    case 'ZSCORE': { const v = of(z, a[0]).get(a[1]); return v === undefined ? null : String(v); }
    case 'HSET': of(h, a[0]).set(a[1], a[2]); return 1;
    case 'HDEL': return of(h, a[0]).delete(a[1]) ? 1 : 0;
    case 'HMGET': return a.slice(1).map((f) => (of(h, a[0]).has(f) ? of(h, a[0]).get(f) : null));
    default: throw new Error(`unknown ${cmd}`);
  }
}
process.env.KV_REST_API_URL = 'https://fake.upstash.io'; process.env.KV_REST_API_TOKEN = 'tok'; delete process.env.VERCEL_ENV;
global.fetch = async (url, opt) => { if (down) throw new Error('down'); const cmds = JSON.parse(opt.body); return { ok: true, json: async () => cmds.map((c) => { try { return { result: run(c) }; } catch (e) { return { error: e.message }; } }) }; };
const carry = require('../api/carry.js'), rank = require('../api/rank.js'), backup = require('../api/backup.js');
async function call(handler, body, { ip = '1.1.1.1', host = 'chibion.vercel.app', origin, method = 'POST' } = {}) {
  let status = 0, out = null; const res = { setHeader() {}, status(s) { status = s; return this; }, json(b) { out = b; return this; } };
  await handler({ method, body, query: body, headers: { 'x-forwarded-for': ip, host, ...(origin ? { origin } : {}) } }, res); return { status, ...out };
}
const save = (p, more = {}) => ({ [P]: JSON.stringify({ format: 'chibion-progress', version: 1, unlockPlan: 2, legacyLevel: 0, keptOpen: { 'game:pang': false }, savedAt: '2026-12-28T00:00:00Z', ...p }), ...more });
const id = (c) => c.repeat(20), me = (c, name = '') => ({ 'chibion-rank-v1': JSON.stringify({ device: id(c), name }) });
const prog = (d) => JSON.parse(d[P]);

const calls = {}, sentBy = (n) => calls[n] || []; // requests of each phone
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'), p = decodeURIComponent(u.pathname), api = { '/api/carry': carry, '/api/rank': rank, '/api/backup': backup }[p];
  if (api) {
    let body = ''; req.on('data', (c) => { body += c; });
    return req.on('end', () => {
      req.body = body ? JSON.parse(body) : undefined; req.query = Object.fromEntries(u.searchParams); if (p === '/api/carry') { const n = req.headers['x-phone'] || '2'; (calls[n] = calls[n] || []).push(req.body); } // a beacon carries no such header: only phone 2 leaves a page here
      res.status = (s) => { res.statusCode = s; return res; }; res.json = (b) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(b)); return res; };
      api(req, res);
    });
  }
  const f = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (p === '/blank') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<!doctype html>'); }
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});

(async () => {
  // ---- joining two records ----
  const A = save({ level: 12, affection: 40, luckyPopBest: 50, storeStamps: { coex: '2026-12-20' }, book: { 'cos:dealer': '2026-12-21', 'acc:hat': '2026-12-25' }, snacks: { tasted: { cookie: 3 }, fortune: { day: '2026-12-20', line: 1 } }, costumeId: 'dealer', badgeName: '가', keptOpen: { 'game:pang': true, 'game:duel': false }, future: 1 }, { ...me('a', '가'), chibion_pang_best_v2: '900' });
  const B = save({ level: 3, affection: 90, luckyPopBest: 80, storeStamps: { coex: '2026-12-24', lotte: '2026-12-23' }, book: { 'acc:hat': '2026-12-22' }, snacks: { tasted: { cookie: 1, cone: 2 }, fortune: { day: '2026-12-27', line: 4 } }, costumeId: 't_seoul', badgeName: '나' }, { ...me('b', '나'), chibion_pang_best_v2: '1200' });
  const ab = M.merge(A, B), p = prog(ab), ba = prog(M.merge(B, A));
  check('합치기: 높은 레벨·점수, 스탬프·도감·간식·해금은 양쪽 모두', p.level === 12 && p.affection === 40 && p.luckyPopBest === 80 && ab.chibion_pang_best_v2 === '1200' &&
    JSON.stringify(p.storeStamps) === '{"coex":"2026-12-20","lotte":"2026-12-23"}' && p.book['acc:hat'] === '2026-12-22' && p.book['cos:dealer'] && p.snacks.tasted.cookie === 3 && p.snacks.tasted.cone === 2 && p.snacks.fortune.line === 4 && p.keptOpen['game:pang'] === true && p.future === 1, p);
  const earned = (x) => M.mark({ [P]: JSON.stringify(x) });
  check('합치기: 순서를 바꿔도, 두 번 해도 같은 기록', earned(p) === earned(ba) && M.mark(M.merge(ab, B)) === M.mark(ab) && M.mark(M.merge(ab, A)) === M.mark(ab), [p, ba]);
  check('합치기: 옷차림은 앞선 기록의 것, 평소 저장에서는 저장하는 기기의 것', p.costumeId === 'dealer' && prog(M.merge(A, B, 'b')).costumeId === 't_seoul' && prog(M.merge(A, B, 'b')).level === 12);
  const old = prog(M.merge({ [P]: '{"format":"chibion-progress","version":1,"level":7,"affection":1}' }, B));
  check('합치기: 해금표 이전의 기록도 그때 연 것을 지킴', old.legacyLevel === 7 && old.unlockPlan === 2 && old.level === 7, old);
  check('합치기: 깨진 기록은 무시', prog(M.merge({ [P]: '{oops' }, B)).level === 3 && prog(M.merge(A, { [P]: 'null' })).level === 12);

  // ---- the server ----
  const made = await call(carry, { do: 'new', data: A }), code = made.code;
  check('서버: 코드 발급', made.ok && M.validCode(code), made);
  check('서버: 저장소에 코드가 그대로 남지 않음', ![...kv.keys()].some((k) => k.includes(code)));
  let typos = 0; for (let i = 0; i < 12; i++) for (const c of '23456789ABCDEFGHJKLMNPQRSTUVWXYZ') if (c !== code[i] && M.validCode(code.slice(0, i) + c + code.slice(i + 1))) typos++;
  check('코드: 한 글자 오타는 모두 휴대폰에서 걸러짐', typos === 0, typos);
  await call(rank, { game: 'hoop60', score: 500, name: '가', device: id('a') }); await call(rank, { game: 'hoop60', score: 700, name: '나', device: id('b') });
  await call(rank, { game: 'link', score: 90, name: '가', device: id('a') }); await call(rank, { game: 'link', score: 40, name: '나', device: id('b') }); await call(rank, { game: 'pop60', score: 30, name: '나', device: id('b') });
  const peek = await call(carry, { do: 'peek', code: M.showCode(code).toLowerCase() });
  check('서버: 합치기 전에 코드의 기록을 보여 줌 (소문자·줄표 허용)', peek.ok && peek.summary.level === 12 && peek.summary.stamps === 1 && peek.summary.book === 2 && Object.keys(peek).join() === 'status,ok,summary', peek);
  const joined = await call(carry, { do: 'join', code, data: B });
  const lines = async (game) => (await call(rank, { game, device: id('a') }, { method: 'GET' })).top.map((e) => [e.name, e.score, e.me]);
  check('랭킹: 두 기기가 한 줄, 높은 점수, 코드의 기기 번호로', JSON.stringify([await lines('hoop60'), await lines('link'), await lines('pop60')]) === '[[["나",700,true]],[["가",90,true]],[["나",30,true]]]' && M.rankOf(joined.data).device === id('a'), [await lines('hoop60'), await lines('link')]);
  const lower = await call(carry, { do: 'save', code, data: save({ level: 1, affection: 0 }) });
  check('서버: 낮은 기록을 보내도 저장된 기록은 줄지 않음', prog(lower.data).level === 12 && Object.keys(prog(lower.data).storeStamps).length === 2, lower);
  beforeSwap = (key) => { const o = JSON.parse(kv.get(key)); o.data = M.merge(o.data, save({ level: 1, storeStamps: { dragon: '2026-12-28' } }), 'b'); kv.set(key, JSON.stringify(o)); };
  const race = await call(carry, { do: 'save', code, data: save({ level: 13, affection: 2 }) });
  check('서버: 두 기기가 동시에 저장해도 둘 다 남음', prog(race.data).level === 13 && prog(race.data).storeStamps.dragon === '2026-12-28', race);
  check('서버: 테스트 주소에서는 본 서버의 코드를 찾을 수 없음', (await call(carry, { do: 'peek', code }, { host: 'chibion-test.vercel.app' })).status === 404);
  check('서버: 다른 사이트·빈 기록·너무 큰 기록 거부', (await call(carry, { do: 'peek', code }, { origin: 'https://example.com' })).status === 403 && (await call(carry, { do: 'new', data: {} })).status === 400 && (await call(carry, { do: 'new', data: save({ badgeName: 'x'.repeat(70000) }) })).status === 413);
  const wrong = []; for (let i = 0; i < 21; i++) wrong.push((await call(carry, { do: i % 2 ? 'peek' : 'save', code: M.makeCode([i, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9]), data: B }, { ip: '6.6.6.6' })).status);
  check('서버: 틀린 코드 20번이면 막히고, 막힌 뒤에는 맞는 코드도 알려 주지 않음', wrong.slice(0, 20).every((s) => s === 404) && wrong[20] === 429 && (await call(carry, { do: 'peek', code }, { ip: '6.6.6.6' })).status === 429 && (await call(carry, { do: 'peek', code }, { ip: '6.6.6.7' })).ok, wrong);

  // ---- two phones ----
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const at = `http://localhost:${server.address().port}/`, browser = await chromium.launch(), errors = [];
  try {
    const phone = async (n, records, locale = 'ko-KR') => {
      const context = await browser.newContext({ locale, viewport: { width: 390, height: 844 }, extraHTTPHeaders: { 'x-phone': n }, permissions: ['clipboard-read', 'clipboard-write'] });
      await context.route(/fonts\.googleapis/, (r) => r.fulfill({ body: '', contentType: 'text/css' }));
      const page = await context.newPage(); page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(at + 'blank'); await page.evaluate((o) => Object.entries(o).forEach(([k, v]) => localStorage.setItem(k, v)), records);
      return page;
    };
    const ready = (page) => page.waitForFunction(() => typeof state !== 'undefined' && window.CarryPanel && renderer.info.render.frame > 2, null, { timeout: 90000 });
    const click = (page, text) => page.evaluate((t) => { const b = [...document.querySelectorAll('#carry-modal button')].find((x) => x.textContent === t); if (!b) throw new Error('no button ' + t); b.click(); }, text);
    const shot = async (page, name) => { if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 88 }); } };
    const title = (page, text) => page.waitForFunction((t) => (document.getElementById('carry-title') || {}).textContent === t && document.getElementById('carry-modal').classList.contains('open'), text, { timeout: 60000 }).catch(async (e) => { throw new Error(`no window "${text}", but: ${await page.evaluate(() => document.getElementById('carry-modal').textContent)}`); });

    const typed = async (mine) => {
    // typing the code by hand, in English
    const three = await phone('3', {}, 'en-US'); await three.goto(at); await ready(three);
    await three.evaluate(() => { CarryPanel.show(); }); await title(three, '🔑 Move my records'); await click(three, 'Enter a code from another device'); await title(three, '🔑 Enter a recovery code');
    await three.fill('.carry-input', ''); await three.type('.carry-input', (mine.slice(0, 11) + (mine[11] === 'A' ? 'B' : 'A')).toLowerCase()); await click(three, 'Find my records');
    const before = sentBy('3').length;
    check('직접 입력: 오타는 서버에 묻지 않고 알려 줌', /check the code/.test(await three.textContent('.carry-msg')) && sentBy('3').length === before, await three.textContent('.carry-msg'));
    await shot(three, '8-typo-en');
    await three.fill('.carry-input', ''); await three.type('.carry-input', mine.toLowerCase()); check('직접 입력: 네 글자씩 줄표가 들어감', (await three.inputValue('.carry-input')) === M.showCode(mine), await three.inputValue('.carry-input'));
    await click(three, 'Find my records'); await title(three, '🔑 Combine the records?'); await click(three, 'Cancel');
    check('취소하면 연결되지 않음', await three.evaluate(() => !RecordCarry.link().code && state.level === 1));
    };
    const testMode = async (mine) => {
    // test mode: Lv.99 stays out of every record
    const four = await phone('4', save({ level: 4, affection: 1 }, { 'chibion-carry-v1': JSON.stringify({ code: mine }) }));
    await four.goto(at + '?test=1'); await ready(four); await four.waitForTimeout(4000); await four.evaluate(() => { CarryPanel.show(); }); await shot(four, '9-test-mode');
    check('테스트 모드(Lv.99): 서버로 아무것도 보내지 않고 안내만', !sentBy('4').length && await four.evaluate(() => state.level === 99 && !window.RecordCarry && /Lv\.99/.test(document.getElementById('carry-modal').textContent)), sentBy('4'));
    };
    const one = await phone('1', save({ level: 11, affection: 30, storeStamps: { coex: '2026-12-20' }, costumeId: 'dealer', badgeName: '하나', badgeVisible: true, luckyPopBest: 60 }, { chibion_pang_best_v2: '5000' }));
    await one.goto(at); await ready(one); await one.waitForTimeout(3000);
    check('권유 창: 만지기 전에는 뜨지 않음', !(await one.evaluate(() => document.getElementById('carry-modal').classList.contains('open'))));
    await one.mouse.click(195, 420);
    await title(one, '🔑 여기까지 모은 기록, 지켜 둘까요?'); await shot(one, '1-offer');
    check('권유 창: Lv.10 이상이면 스스로 한 번 뜸', true);
    await click(one, '나중에'); await one.goto(at); await ready(one); await one.mouse.click(195, 420); await one.waitForTimeout(11000);
    check('권유 창: 다시 뜨지 않음', !(await one.evaluate(() => document.getElementById('carry-modal').classList.contains('open'))));
    await one.evaluate(() => { toggleSoundPanel(true); }); await one.waitForTimeout(700); await shot(one, '2-settings');
    await one.evaluate(() => document.getElementById('btn-carry').click()); await title(one, '🔑 기록 옮기기'); await shot(one, '3-start');
    await click(one, '복구 코드 만들기'); await title(one, '🔑 내 복구 코드'); await one.waitForFunction(() => document.querySelector('.carry-qr').width > 200); await one.waitForTimeout(500); await shot(one, '4-code');
    const mine = await one.evaluate(() => RecordCarry.link().code);
    check('첫 기기: 코드가 만들어지고 화면에 보임', M.validCode(mine) && (await one.textContent('.carry-code')) === M.showCode(mine), mine);
    const [file] = await Promise.all([one.waitForEvent('download'), click(one, '이미지로 저장')]);
    const jpg = fs.readFileSync(await file.path()); if (OUT) fs.writeFileSync(path.join(OUT, '5-saved-image.jpg'), jpg);
    check('코드 이미지: JPEG로 저장', jpg[0] === 0xff && jpg[1] === 0xd8 && file.suggestedFilename().endsWith('.jpg'), file.suggestedFilename());
    await click(one, '코드 복사'); await one.waitForTimeout(300);
    check('코드 복사', (await one.evaluate(() => navigator.clipboard.readText())) === M.showCode(mine));
    await click(one, '닫기');

    // the hand-typed code and test mode run beside the two phones
    const others = Promise.all([typed(mine), testMode(mine)]);
    // the second phone scans the QR; it has a few things of its own
    const two = await phone('2', save({ level: 2, affection: 10, storeStamps: { lotte: '2026-12-27' }, luckyPopBest: 99 }));
    const target = await one.evaluate((c) => RecordCarry.linkFor(c), mine);
    await two.goto(target); await ready(two);
    check('QR 주소: 코드가 주소창에서 바로 사라짐', (await two.evaluate(() => location.href)) === at, target);
    await title(two, '🔑 기록을 합칠까요?'); await shot(two, '6-join');
    check('합치기 전에는 아무것도 바뀌지 않음', await two.evaluate(() => state.level === 2 && !RecordCarry.link().code));
    await Promise.all([two.waitForEvent('load'), click(two, '합치고 이어서 하기')]); await ready(two);
    const after = await two.evaluate(() => [state.level, Math.floor(state.affection), Object.keys(STORE_STAMPS).sort().join(), COS.active && COS.active.id, badgeName, state.luckyPopBest, localStorage.getItem('chibion_pang_best_v2'), rankMe().device]);
    const oneId = await one.evaluate(() => rankMe().device);
    check('새 기기: 레벨·스탬프·코스튬·이름표·점수·랭킹 번호가 이어짐', JSON.stringify(after) === JSON.stringify([11, 30, 'coex,lotte', 'dealer', '하나', 99, '5000', oneId]), [after, oneId]);
    await two.waitForTimeout(1500); await shot(two, '7-joined');

    // both go on; each one gets the other's progress without losing its own look
    await two.evaluate(async () => { state.level = 14; state.affection = 5; saveProgress(); await RecordCarry.sync(); });
    await one.evaluate(async () => { setCostume('t_seoul'); state.luckyPopBest = 200; saveProgress(); for (let i = 0; i < 4; i++) { await RecordCarry.sync(); if (RecordCarry.status.state === 'ok') break; } }); // drawing an outfit in software can outlast one try
    const back = await one.evaluate(() => [state.level, RecordCarry.status.state, Object.keys(STORE_STAMPS).length, COS.active.id, JSON.parse(localStorage.getItem('chibion-progress-v1')).costumeId]);
    check('두 기기: 다른 기기의 레벨·스탬프를 받고 옷차림은 그대로', back[0] === 14 && back[2] === 2 && back[3] === 't_seoul' && back[4] === 't_seoul', back);
    await two.evaluate(async () => { document.dispatchEvent(new Event('visibilitychange')); state.affection = 6; saveProgress(); await RecordCarry.sync(); });
    check('두 기기: 점수도 서로 전해짐', (await two.evaluate(() => state.luckyPopBest)) === 200);

    // no network: nothing is lost, and it says so
    down = true; await two.evaluate(async () => { state.level = 15; saveProgress(); await RecordCarry.sync(); });
    check('서버가 안 될 때: 기기의 기록은 그대로, 상태를 알림', await two.evaluate(() => state.level === 15 && RecordCarry.status.state === 'offline' && JSON.parse(localStorage.getItem('chibion-progress-v1')).level === 15));
    down = false; await two.evaluate(() => RecordCarry.sync());
    check('다시 연결되면 저장됨', (await call(carry, { do: 'peek', code: mine }, { ip: '7.7.7.7', host: 'localhost' })).summary.level === 15);

    // Pang is its own page: its best score is saved from there, and leaving hands it over
    await two.goto(at + 'pang.html'); await two.waitForFunction(() => window.RecordCarry && RecordCarry.status.state === 'ok', null, { timeout: 30000 });
    await two.evaluate(() => localStorage.setItem('chibion_pang_best_v2', '8800')); await two.goto(at + 'blank'); for (let i = 0; i < 40 && sentBy('2').slice(-1)[0].data.chibion_pang_best_v2 !== '8800'; i++) await two.waitForTimeout(200); // a beacon
    check('팡에서 나갈 때도 저장됨', sentBy('2').slice(-1)[0].do === 'save' && sentBy('2').slice(-1)[0].data.chibion_pang_best_v2 === '8800', sentBy('2').slice(-1));

    // Safari's clean-up: the cookie backup brings the code back too
    await two.goto(at); await ready(two); await two.evaluate(() => { saveProgress(); return ChibiBackup.backUp(); }); await two.goto(at + 'blank'); await two.evaluate(() => localStorage.clear()); await two.goto(at); await ready(two);
    check('브라우저가 기록을 지워도 코드 연결까지 돌아옴', (await two.evaluate(() => RecordCarry.link().code)) === mine);

    await others;
    check('어떤 요청에도 Lv.99가 없음', !Object.values(calls).flat().some((c) => c.data && c.data[P] && prog(c.data).level === 99));
    check('오류 없음', !errors.length, errors);
  } catch (e) { check('실행', false, e.stack); }
  await browser.close(); server.close(); process.exit(failed ? 1 : 0);
})();
