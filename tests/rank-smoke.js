#!/usr/bin/env node
// Guard for the mini-game world ranking: api/rank.js against an in-memory Upstash stand-in, then the real result
// cards in the browser with /api/rank routed to that same handler (name entry, TOP 10, best-score keep, errors).
// Usage: node tests/rank-smoke.js   (exit 1 on failure)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
let failed = 0;
const check = (name, ok, info) => { console.log(`${ok ? '✅' : '❌'} ${name}${ok ? '' : ` — ${JSON.stringify(info)}`}`); if (!ok) failed++; };

// ---- in-memory Upstash REST (/pipeline) ----
const { z, h, kv, of, run, fetch: fakeFetch } = require('./fake-upstash.js'), zs = (k) => of(z, k);
global.fetch = fakeFetch;
const { nameKey } = require('../api/_names.js');
const handler = require(path.join(ROOT, 'api/rank.js'));
async function call(method, data, ip = '1.1.1.1', host = 'chibion.vercel.app') {
  let status = 0, body = null;
  const res = { setHeader() {}, status(s) { status = s; return this; }, json(b) { body = b; return this; } };
  await handler({ method, query: method === 'GET' ? data : {}, body: method === 'POST' ? { pin: '1234', agree: true, ...data } : undefined, headers: { 'x-forwarded-for': ip, host } }, res);
  return { status, body };
}
const dev = (i) => `device${String(i).padStart(12, '0')}`;

(async () => {
  // ---- API ----
  delete process.env.KV_REST_API_URL; delete process.env.UPSTASH_REDIS_REST_URL;
  const none = await call('GET', { game: 'pop60' });
  check('API: 저장소 미연결이면 503 no-store', none.status === 503 && none.body.reason === 'no-store', none);
  process.env.KV_REST_API_URL = 'https://fake.upstash.io'; process.env.KV_REST_API_TOKEN = 'tok';
  for (let i = 1; i <= 12; i++) await call('POST', { game: 'hoop60', score: i * 100, name: `선수${i}`, device: dev(i) }, `10.0.0.${i}`);
  const top = await call('GET', { game: 'hoop60', device: dev(1) });
  check('API: TOP 10만, 높은 점수 순, 11위 밖 내 순위·최고 기록', top.status === 200 && top.body.top.length === 10 && top.body.top[0].score === 1200 &&
    top.body.top[9].score === 300 && top.body.rank === 12 && top.body.best === 100 && !top.body.top.some((e) => e.me), top.body);
  const lower = await call('POST', { game: 'hoop60', score: 50, name: '새이름', device: dev(12) }, '10.0.1.1');
  check('API: 기기당 한 줄, 낮은 점수는 최고 기록 유지 · 함께 보낸 새 이름은 무시(15일)', lower.body.best === 1200 && lower.body.rank === 1 && lower.body.top[0].name === '선수12' && lower.body.top[0].me, lower.body);
  // A device or browser is one account (user 12-27): one line each with its best, in every game
  const oneLine = [];
  for (const game of Object.keys(handler.GAMES)) {
    const ns = 'test', who = (i) => dev(5000 + i), post = (i, score, name) => call('POST', { game, score, name, device: who(i), ns }, '6.6.6.6');
    await post(1, 500, '메타몽'); const taken = await post(2, 900, '메타몽'); await post(2, 900, '메타몽2');
    const low = await post(1, 400, '메타몽'), higher = await post(1, 1000, '메타몽');
    oneLine.push([game, taken.body.why === (oneLine.length ? undefined : 'taken'), low.body.best === 500 && low.body.rank === 2, higher.body.best === 1000 && higher.body.rank === 1,
      JSON.stringify(higher.body.top.map((e) => [e.score, e.me])) === '[[1000,true],[900,false]]']);
    z.delete(`rk2:${ns}:${game}`); h.delete(`rkn2:${ns}:${game}`);
  }
  check('API: 9개 보드 모두 기기(브라우저)당 최고 기록 한 줄, 같은 닉네임은 두 기기가 못 씀, 다음 게임부터는 자기 이름 자동', oneLine.length === 9 && oneLine.every((r) => r.slice(1).every(Boolean)), oneLine);
  const bad = await Promise.all([
    call('POST', { game: 'chess', score: 10, name: 'a', device: dev(1) }), call('POST', { game: 'cup2', score: 99999999, name: 'a', device: dev(1) }),
    call('POST', { game: 'cup2', score: 0, name: 'a', device: dev(1) }), call('POST', { game: 'cup2', score: 10.5, name: 'a', device: dev(1) }),
    call('POST', { game: 'cup2', score: 100, name: '', device: dev(3001) }), call('POST', { game: 'cup2', score: 100, name: '열한글자이름입니다요오', device: dev(3001) }),
    call('POST', { game: 'cup2', score: 100, name: '시 발', device: dev(3001) }), call('POST', { game: 'cup2', score: 100, name: 'ok', device: 'x' })]);
  check('API: 없는 게임·상한 초과·0점·소수·빈 이름·11자·욕설·잘못된 기기 거부',
    JSON.stringify(bad.map((r) => r.body.reason)) === '["game","score","score","score","name","name","name","device"]', bad.map((r) => r.body));
  const xss = await call('POST', { game: 'cup2', score: 300, name: '"치비"`', device: dev(3001) });
  check('API: 이름의 따옴표 제거', xss.body.top[0].name === '치비', xss.body.top[0]);
  // "(나)" is the page's own mark: nobody may write it, and the server alone says whose line it is (user 12-28)
  const why = [];
  for (const name of ['메타몽(나)', '메타몽（나）', '메타몽[나]', '메타몽㈏', 'f.u.c.k', '']) { const r = await call('POST', { game: 'link', score: 9000, name, device: dev(90), ns: 'test' }); why.push([r.status, r.body.reason, r.body.why].join()); }
  check('API: 괄호·비속어 이름은 이유와 함께 거부, 점수도 저장 안 함', JSON.stringify(why) === JSON.stringify([...Array(4).fill('400,name,bracket'), '400,name,word', '400,name,length']) && zs('rk2:test:link').size === 0, why);
  [['메타몽(나)', 500], ['씨발', 400], ['치비팬', 300]].forEach(([name, score], i) => { run(['ZADD', 'rk2:test:link', 'GT', String(score), dev(91 + i)]); run(['HSET', 'rkn2:test:link', dev(91 + i), name]); run(['HSET', 'rko1:test', nameKey(name), dev(91 + i)]); });
  const old = await call('GET', { game: 'link', ns: 'test', device: dev(93), me: dev(91) });
  check('API: 예전 이름은 점수를 지키고 표시만 정리 · "나"는 한 줄 · 다른 기기 ID는 안 나감', JSON.stringify(old.body.top) === '[{"name":"메타몽나","score":500,"me":false},{"name":"***","score":400,"me":false},{"name":"치비팬","score":300,"me":true}]' &&
    h.get('rkn2:test:link').get(dev(92)) === '씨발' && !/device0/.test(JSON.stringify(old.body)), old.body);
  z.delete('rk2:test:link'); h.delete('rkn2:test:link');
  let last = null; const mine = []; for (let i = 0; i < 21; i++) { last = await call('POST', { game: 'cup2', score: 100 + i, name: 'spam', device: dev(50) }, '9.9.9.9'); mine.push(last.status); }
  check('API: 한 기기가 같은 게임에 10분 20회 초과 시 429', mine.slice(0, 20).every((s) => s === 200) && last.status === 429 && last.body.reason === 'rate', last);
  // a store's Wi-Fi is one address for everybody: a full floor of guests get in easily, a script over 600 posts does not
  const guests = []; for (let i = 0; i < 600; i++) guests.push((await call('POST', { game: 'link', score: 100, name: `손님${i}`, device: dev(1000 + i) }, '9.9.9.8')).status);
  last = await call('POST', { game: 'link', score: 100, name: '손님600', device: dev(2000) }, '9.9.9.8');
  check('API: 같은 와이파이(IP)의 손님 600명까지 등록 · 그 이상은 429', guests.every((s) => s === 200) && last.status === 429, last);
  const otherGameAfterLimit = await call('POST', { game: 'pang2', score: 100, name: '팡손님', device: dev(51), ns: 'live' }, '9.9.9.9');
  check('API: 다른 게임의 등록 제한은 Pang 등록을 막지 않음', otherGameAfterLimit.status === 200 && otherGameAfterLimit.body.ok, otherGameAfterLimit);
  await call('POST', { game: 'pop60', score: 500, name: '테스터', device: dev(60), ns: 'test' }, '8.8.8.1');
  const live = await call('GET', { game: 'pop60' }), test = await call('GET', { game: 'pop60', ns: 'test' });
  check('API: ?test=1 점수는 테스트 보드에만', live.body.top.length === 0 && test.body.top.length === 1, { live: live.body, test: test.body });
  // The test server never touches the live boards, whatever the page asks for (user 12-27)
  const leaks = [];
  for (const [env, host] of [['preview', 'some-deploy.vercel.app'], ['preview', 'chibion.vercel.app'], ['development', 'localhost:3000'], [undefined, 'chibion-test.vercel.app']]) {
    if (env) process.env.VERCEL_ENV = env; else delete process.env.VERCEL_ENV;
    for (const game of Object.keys(handler.GAMES)) for (const ns of ['live', undefined, 'test']) {
      const who = dev(7000), before = JSON.stringify([...zs(`rk2:live:${game}`)]);
      const sent = await call('POST', { game, score: 777, name: '분리', device: who, ns }, '7.7.7.7', host), read = await call('GET', { game, device: who, ns }, '7.7.7.7', host);
      if (sent.body.ns !== 'test' || read.body.ns !== 'test' || read.body.best !== 777 || JSON.stringify([...zs(`rk2:live:${game}`)]) !== before) leaks.push([env, host, game, ns]);
      z.delete(`rk2:test:${game}`); h.delete(`rkn2:test:${game}`); kv.clear();
    }
  }
  process.env.VERCEL_ENV = 'production';
  const prodLive = await call('GET', { game: 'hoop60', ns: 'live' }), prodTest = await call('GET', { game: 'hoop60', ns: 'test' });
  delete process.env.VERCEL_ENV;
  check('API: 테스트 서버는 9개 보드 모두 본 랭킹을 읽지도 쓰지도 않음 · 본 서버는 그대로', !leaks.length && prodLive.body.ns === 'live' && prodLive.body.top[0].score === 1200 && prodTest.body.ns === 'test', { leaks, prodLive, prodTest });
  // Reset (user 12-27): records in the old keys are neither shown nor overwritten
  zs('rk:live:card16t').set(dev(8000), 150000000); zs('rk:test:card16t').set(dev(8000), 150000000);
  process.env.VERCEL_ENV = 'production';
  const oldLive = await call('GET', { game: 'card16t', device: dev(8000) }), oldTest = await call('GET', { game: 'card16t', device: dev(8000), ns: 'test' });
  delete process.env.VERCEL_ENV;
  check('API: 초기화 전 기록은 두 랭킹에 안 보이고 저장소에는 남음', [oldLive, oldTest].every((x) => x.body.top.length === 0 && x.body.best === null) && zs('rk:live:card16t').size === 1, { oldLive: oldLive.body, oldTest: oldTest.body });
  const pangHigh = await call('POST', { game: 'pang2', score: 20000000, name: '팡테스터', device: dev(70), ns: 'test' }, '8.8.8.8');
  await call('POST', { game: 'pang2', score: 1200, name: '팡테스터', device: dev(70), ns: 'test' }, '8.8.8.8');
  await call('POST', { game: 'pang2', score: 2600, name: '다른기기', device: dev(71), ns: 'test' }, '8.8.8.8');
  const pangTooHigh = await call('POST', { game: 'pang2', score: 20000001, name: '초과점수', device: dev(72), ns: 'test' }, '8.8.8.8');
  check('API: Pang 2,000만점까지 등록 가능 · 초과는 비정상 점수로 차단',
    pangHigh.status === 200 && pangHigh.body.ok && pangTooHigh.status === 400 && pangTooHigh.body.reason === 'score',
    { accepted: pangHigh.body, rejected: pangTooHigh.body });
  const pangTest = await call('GET', { game: 'pang2', device: dev(70), ns: 'test' });
  const pangLive = await call('GET', { game: 'pang2', device: dev(70), ns: 'live' });
  check('API: Pang TOP 10 등록 · 기기별 최고 점수 유지 · 같은 IP의 별도 기기는 별도 항목 · test/live 분리',
    pangTest.status === 200 && pangTest.body.top.length === 2 && pangTest.body.best === 20000000 &&
    pangTest.body.rank === 1 && pangTest.body.top[0].score === 20000000 && pangTest.body.top[0].me && pangTest.body.top[0].name === '팡테스터' &&
    // the live board holds only the 100 points posted by the rate-limit check above
    pangLive.body.top.length === 1 && pangLive.body.top[0].score === 100, { pangTest: pangTest.body, pangLive: pangLive.body });

  // ---- browser: real result cards ----
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent((req.url || '/').split('?')[0]);
    const f = path.join(ROOT, p === '/' ? 'index.html' : p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch();
  try {
    const page = await (await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })).newPage();
    const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    let storeOn = true;
    await page.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
    await page.route(/tailwindcss|fonts\.googleapis/, (r) => r.fulfill({ body: '', contentType: 'text/plain' }));
    await page.route('**/api/rank**', async (route) => {
      const req = route.request(), u = new URL(req.url());
      if (!storeOn) delete process.env.KV_REST_API_URL; else process.env.KV_REST_API_URL = 'https://fake.upstash.io';
      const out = await call(req.method(), req.method() === 'GET' ? Object.fromEntries(u.searchParams) : JSON.parse(req.postData() || '{}'), '7.7.7.7');
      route.fulfill({ status: out.status, contentType: 'application/json', body: JSON.stringify(out.body) });
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
    // hoop: end a game with 777 points -> board shows 10 seeded entries, enter a name, rank 6
    await page.evaluate(() => { hpStart(); document.getElementById('mini-start-begin').click(); HP.score = 777; HP.bestCombo = 1; HP.time = 0.01; hoopFrame(0.05); });
    await page.waitForFunction(() => document.querySelector('[data-rk="hoop"] .rk-list li b'), null, { timeout: 10000 });
    const b1 = await page.evaluate(() => ({ items: document.querySelectorAll('[data-rk="hoop"] .rk-list li').length, form: !!document.querySelector('[data-rk="hoop"] .rk-form input') }));
    const refuse = async (rk) => { // brackets vanish while typing; a bad word is refused, the board and the form stay
      const box = `[data-rk="${rk}"]`, o = {};
      await page.fill(`${box} .rk-form input`, ''); await page.type(`${box} .rk-form input`, '메타몽(나)[]（）');
      o.typed = await page.evaluate((b) => [document.querySelector(`${b} .rk-form input`).value, document.querySelector(`${b} .rk-msg`).textContent], box);
      await page.fill(`${box} .rk-form input`, '시1발'); await page.fill(`${box} [name=pin]`, '1234'); await page.check(`${box} [name=agree]`); await page.click(`${box} .rk-form button`);
      await page.waitForFunction((b) => /쓸 수 없는 말/.test(document.querySelector(`${b} .rk-msg`).textContent), box, { timeout: 10000 }).catch(() => {});
      o.word = await page.evaluate((b) => [document.querySelector(`${b} .rk-msg`).textContent, document.querySelectorAll(`${b} .rk-list li b`).length > 0, !document.querySelector(`${b} .rk-form button`).disabled, JSON.parse(localStorage.getItem('chibion-rank-v1')).name], box);
      o.ok = o.typed[0] === '메타몽나' && /괄호/.test(o.typed[1]) && /쓸 수 없는 말/.test(o.word[0]) && o.word[1] && o.word[2] && o.word[3] !== '시1발';
      return o;
    };
    const no1 = await refuse('hoop');
    check('화면: 괄호는 입력되지 않고, 비속어는 안내 후 다시 적을 수 있음 (순위표 유지, 이름 기억 안 함)', no1.ok, no1);
    const needs = []; // digits and consent first, each with its own hint; letters never get into the digits
    await page.fill('[data-rk="hoop"] [name=nick]', '선수3'); const press = async () => { await page.click('[data-rk="hoop"] .rk-form button'); needs.push(await page.textContent('[data-rk="hoop"] .rk-msg')); };
    await page.fill('[data-rk="hoop"] [name=pin]', ''); await page.uncheck('[data-rk="hoop"] [name=agree]'); await press();
    await page.type('[data-rk="hoop"] [name=pin]', '1a2b3c4'); needs.push(await page.inputValue('[data-rk="hoop"] [name=pin]')); await press();
    await page.check('[data-rk="hoop"] [name=agree]'); await press();
    await page.waitForFunction(() => /다른 사람이 쓰는/.test(document.querySelector('[data-rk="hoop"] .rk-msg').textContent), null, { timeout: 10000 }).catch(() => {});
    needs.push(await page.textContent('[data-rk="hoop"] .rk-msg'));
    check('화면: 뒷자리·동의가 없으면 안내, 이미 있는 닉네임은 거절되고 적은 내용은 그대로', /숫자 4개/.test(needs[0]) && needs[1] === '1234' && /동의/.test(needs[2]) && /이미 다른 사람/.test(needs[4]) && (await page.inputValue('[data-rk="hoop"] [name=pin]')) === '1234', needs);
    if (process.argv[2]) await page.locator('[data-rk="hoop"]').screenshot({ path: `${process.argv[2]}-taken.png` });
    await page.fill('[data-rk="hoop"] [name=nick]', '치비팬');
    await page.click('[data-rk="hoop"] .rk-form button');
    await page.waitForFunction(() => !document.querySelector('[data-rk="hoop"] .rk-form'), null, { timeout: 10000 });
    const b2 = await page.evaluate(() => ({ me: (document.querySelector('[data-rk="hoop"] li.me') || {}).textContent, msg: document.querySelector('[data-rk="hoop"] .rk-msg').textContent,
      saved: JSON.parse(localStorage.getItem('chibion-rank-v1')), prog: JSON.parse(localStorage.getItem('chibion-progress-v1') || '{}') }));
    check('화면: 농구 끝 → TOP 10 표시 + 이름 입력칸', b1.items === 10 && b1.form, b1);
    check('화면: 이름 등록 → 내 줄 강조, "등록 완료! 현재 6위", 이름 기억, 진행 저장 형식 그대로',
      /치비팬 \(나\)777/.test(b2.me || '') && /6위/.test(b2.msg) && b2.saved.name === '치비팬' && Object.keys(b2.saved).join() === 'device,name' && !('rank' in b2.prog) && (b2.prog.format === undefined || b2.prog.format === 'chibion-progress'), b2);
    // a second game with a lower score: no form, the best stays; a higher one can be registered again
    const again = await page.evaluate(async () => {
      const wait = () => new Promise((r) => setTimeout(r, 500)), q = (s) => document.querySelector(`[data-rk="hoop"] ${s}`), o = {};
      const end = async (n) => { hpStart(); document.getElementById('mini-start-begin').click(); HP.score = n; HP.time = 0.01; hoopFrame(0.05); await wait(); };
      await end(500); o.low = [!!q('.rk-form'), q('.rk-msg').textContent, q('li.me b').textContent];
      await end(850); o.high = [!!q('.rk-form'), q('li.me b').textContent]; q('.rk-form').requestSubmit(); await wait();
      o.after = [q('li.me b').textContent, document.querySelectorAll('[data-rk="hoop"] li.me').length, q('.rk-msg').textContent];
      return o;
    });
    check('화면: 낮은 점수는 등록칸 없이 "반영하지 않았어요", 신기록은 등록하면 내 한 줄이 갱신', !again.low[0] && /반영하지 않았어요.*777/.test(again.low[1]) && /777/.test(again.low[2]) &&
      again.high[0] && /850/.test(again.after[0]) && again.after[1] === 1 && /등록 완료/.test(again.after[2]), again);
    // every game hooks its own board
    const boards = await page.evaluate(async () => {
      const wait = () => new Promise((r) => setTimeout(r, 400)); const out = {};
      const start = (fn) => { fn(); document.getElementById('mini-start-begin').click(); };
      hpExit(); start(lpStart); LP.phase = 'play'; LP.score = 120; lpEnd(); await wait(); out.pop = RANK_UI.game; lpExit();
      start(csStart); CS.score = 300; csSummary(); await wait(); out.cup = RANK_UI.game; out.cupFmt = rankFmt('cup2', 7 * 100000 + 2800); csExit();
      start(() => cfStart(16)); CF.score = 900; CF.time = 45 - 31.25; cfEnd(true); await wait(); out.card = RANK_UI.game; out.cardFmt = [rankFmt('card16t', cfRankScore(true, 31.25, 1500)), rankFmt('card16t', cfRankScore(false, null, 820))];
      out.cardOrder = cfRankScore(true, 20, 100) > cfRankScore(true, 21, 3000) && cfRankScore(true, 44.9, 0) > cfRankScore(false, null, 9999) && cfRankScore(true, 20, 200) > cfRankScore(true, 20, 100); cfExit();
      start(bcStart); BC.score = 450; bcEnd(); for (let i = 0; i < 25 && !document.querySelector('[data-rk="duel"] .rk-go'); i++) await wait(); out.duel = RANK_UI.game; out.prefill = document.querySelector('[data-rk="duel"] .rk-go bdi').textContent + document.querySelectorAll('[data-rk="duel"] input').length; bcExit();
      start(llStart); LL.score = 2400; llEnd(false); await wait(); out.link = RANK_UI.game; llExit();
      return out;
    });
    check('랭킹 표시: 컵 = 도달 라운드·칩, 카드 = 점수·끝낸 시간 / 시간 초과', boards.cupFmt === '7라운드 · 2,800칩' && JSON.stringify(boards.cardFmt) === '["1,500점 · 31.25초","820점 · 시간 초과"]', boards);
    check('카드 순위: 빨리 끝낸 사람이 위(점수 무관), 클리어 > 시간 초과, 같은 시간이면 점수', boards.cardOrder, boards);
    delete boards.cupFmt; delete boards.cardFmt; delete boards.cardOrder;
    check('화면: 기존 6개 게임 모두 결과 창에 랭킹 (카드는 16장 시간 보드), 닉네임은 저절로 (다시 적는 칸 없음)', JSON.stringify(boards) === '{"pop":"pop60","cup":"cup2","card":"card16t","duel":"duel","prefill":"치비팬0","link":"link"}', boards);
    storeOn = false;
    await page.evaluate(() => { hpStart(); document.getElementById('mini-start-begin').click(); HP.score = 10; HP.time = 0.01; hoopFrame(0.05); });
    await page.waitForFunction(() => /준비/.test(document.querySelector('[data-rk="hoop"] .rk-msg').textContent), null, { timeout: 10000 }).catch(() => {});
    const off = await page.evaluate(() => ({ msg: document.querySelector('[data-rk="hoop"] .rk-msg').textContent, replay: !!document.getElementById('hp-replay') }));
    check('화면: 저장소 미연결이면 "랭킹 서버 준비 중" 안내, 게임 결과는 그대로', /준비/.test(off.msg) && off.replay, off);
    const closes = await page.evaluate(() => {   // exit button next to replay on every result card (user 12-16)
      const o = {};
      const go = (start, end, id, on) => { start(); document.getElementById('mini-start-begin').click(); end(); const b = document.getElementById(id), r = b.previousElementSibling;
        const nextTo = r && /replay/.test(r.id) && Math.abs(b.getBoundingClientRect().top - r.getBoundingClientRect().top) < 4;
        b.click(); return nextTo && !on() && getComputedStyle(document.getElementById('top-controls')).visibility === 'visible'; };
      o.pop = go(() => lpStart(), () => { LP.phase = 'play'; lpEnd(); }, 'lp-close', () => LP.on);
      o.cup = go(() => csStart(), () => csSummary(), 'cs-close', () => CS.on);
      o.card = go(() => cfStart(12), () => cfEnd(false), 'cf-close', () => CF.on);
      o.duel = go(() => bcStart(), () => bcEnd(), 'bc-close', () => BC.on);
      o.hoop = go(() => hpStart(), () => { HP.time = 0.01; hoopFrame(0.05); }, 'hp-close', () => HP.on);
      o.link = go(() => llStart(), () => llEnd(false), 'll-close', () => LL.on);
      return o;
    });
    check('결과 창: 6개 게임 모두 다시 하기 옆 나가기 → 게임 닫고 원래 화면', Object.values(closes).every(Boolean) && Object.keys(closes).length === 6, closes);
    // ---- Chibion Pang: same shared world ranking UI; no separate device-history leaderboard ----
    storeOn = true;
    await page.evaluate(() => {
      localStorage.setItem('chibion_pang_best_v1', '999999999'); // old scoring rule: must not show up as the best
      localStorage.setItem('chibion_pang_best_v2', '4321');
      // Legacy Pang-only local TOP 5 data may remain in storage, but it must never be rendered.
      localStorage.setItem('chibion_pang_ranking_v1', JSON.stringify([{ score: 4000, maxStreak: 2 }]));
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/pang.html?test=1`);
    const pangErrors = []; page.on('pageerror', (e) => pangErrors.push(e.message));
    await page.waitForSelector('#startBtn', { timeout: 10000 });
    await page.waitForTimeout(1200);
    const pangWaiting = await page.evaluate(() => ({
      time: document.getElementById('timerDisplay').textContent,
      best: document.getElementById('bestScoreDisplay').textContent,
      game: window.__CHIBION_PANG_TEST__ && window.__CHIBION_PANG_TEST__.state(),
      rank: JSON.parse(localStorage.getItem('chibion-rank-v1') || 'null')
    }));
    check('Pang: 시작 버튼 전 60초 타이머 정지 + 공통 월드 랭킹 기기 ID 유지',
      pangWaiting.time === '01:00' && pangWaiting.best === '4,321' && pangWaiting.game &&
      !pangWaiting.game.started && !pangWaiting.game.timerRunning && pangWaiting.rank &&
      pangWaiting.rank.name === '치비팬' && pangWaiting.rank.device === b2.saved.device, pangWaiting);
    await page.click('#startBtn');
    await page.waitForFunction(() => document.getElementById('timerDisplay').textContent !== '01:00', null, { timeout: 3000 });
    const pangStarted = await page.evaluate(() => window.__CHIBION_PANG_TEST__.state());
    check('Pang: 시작하기를 누른 뒤에만 60초 카운트다운 작동', pangStarted.started && pangStarted.timerRunning && pangStarted.timeLeft < 60, pangStarted);
    // Tiles are 8 Chibion faces (Color Studio color + material presets), not the old 7 SVG chips.
    await page.waitForFunction(() => [...document.querySelectorAll('#boardGrid .chip-face')].every((i) => i.complete), null, { timeout: 10000 }).catch(() => {});
    const pangTiles = await page.evaluate(() => {
      const imgs = [...document.querySelectorAll('#boardGrid .chip-face')];
      return { svg: document.querySelectorAll('#boardGrid svg.chip-svg').length, imgs: imgs.length,
        kinds: [...new Set(imgs.map((i) => i.dataset.kind))].sort().join(''), broken: imgs.filter((i) => !i.naturalWidth).length,
        files: [...new Set(imgs.map((i) => i.getAttribute('src')))].length };
    });
    check('Pang: 타일 = 치비언 얼굴 8종(색+재질 프리셋) 이미지, 깨진 이미지 0', pangTiles.svg === 0 && pangTiles.kinds === '01234567' &&
      pangTiles.files === 8 && pangTiles.broken === 0 && pangTiles.imgs >= 70, pangTiles);
    const pangFinished = await page.evaluate(() => window.__CHIBION_PANG_TEST__.finish(20000000, 4));
    await page.waitForSelector('[data-rk="pang"] .rk-form input', { timeout: 10000 });
    const pangBeforeSubmit = await page.evaluate(() => {
      const rank = document.querySelector('[data-rk="pang"]');
      return {
        form: !!rank?.querySelector('.rk-form input'),
        name: rank?.querySelector('[name=nick]')?.value,
        commonMarkup: !!rank?.querySelector('.rk-title') && !!rank?.querySelector('.rk-list') && !!rank?.querySelector('.rk-msg'),
        noDeviceLeaderboard: !document.querySelector('#rankingList') && !document.querySelector('[data-rk="pang"] .pang-rk-list') &&
          !document.body.innerText.includes('이 기기의 기록'),
        best: document.getElementById('bestScoreDisplay').textContent
      };
    });
    check('Pang: 다른 여섯 게임과 동일한 공통 랭킹 UI · 이름 입력 · 기기별 랭킹 목록 미표시',
      pangFinished && pangBeforeSubmit.form && pangBeforeSubmit.name === '치비팬' && pangBeforeSubmit.commonMarkup &&
      pangBeforeSubmit.noDeviceLeaderboard && pangBeforeSubmit.best === '20,000,000', { pangFinished, pangBeforeSubmit });
    const no2 = await refuse('pang');
    check('Pang: 괄호는 입력되지 않고, 비속어는 안내 후 다시 적을 수 있음', no2.ok, no2);
    await page.fill('[data-rk="pang"] [name=nick]', '팡팬'); // the test boards know no name of this device yet; digits and consent are still there
    await page.click('[data-rk="pang"] .rk-form button');
    await page.waitForSelector('[data-rk="pang"] .rk-list li.me', { timeout: 10000 });
    const pangRegistered = await page.evaluate(() => ({
      rows: document.querySelectorAll('[data-rk="pang"] .rk-list li').length,
      me: document.querySelector('[data-rk="pang"] .rk-list li.me')?.textContent || '',
      msg: document.querySelector('[data-rk="pang"] .rk-msg')?.textContent || '',
      localName: JSON.parse(localStorage.getItem('chibion-rank-v1') || 'null')?.name,
      localBest: localStorage.getItem('chibion_pang_best_v2'),
      noDeviceLeaderboard: !document.querySelector('#rankingList') && !document.querySelector('[data-rk="pang"] .pang-rk-list')
    }));
    check('Pang: 공통 TOP 10 등록 · 내 순위 강조 · 닉네임 공통 저장 · 기기 기록 UI 없음',
      pangRegistered.rows === 3 && /팡팬 \(나\)20,000,000점/.test(pangRegistered.me) && /등록 완료/.test(pangRegistered.msg) &&
      pangRegistered.localName === '팡팬' && pangRegistered.localBest === '20000000' && pangRegistered.noDeviceLeaderboard, pangRegistered);
    await page.reload();
    const pangAfterReload = await page.evaluate(() => ({
      best: document.getElementById('bestScoreDisplay').textContent,
      rankName: JSON.parse(localStorage.getItem('chibion-rank-v1') || 'null')?.name,
      noDeviceLeaderboard: !document.querySelector('#rankingList') && !document.querySelector('[data-rk="pang"] .pang-rk-list')
    }));
    check('Pang: 새로고침 후에도 개인 최고 점수와 공통 닉네임 유지 · 기기 랭킹 목록 미표시',
      pangAfterReload.best === '20,000,000' && pangAfterReload.rankName === '팡팬' && pangAfterReload.noDeviceLeaderboard,
      pangAfterReload);
    // Scoring adopted from similar games (user 12-24): a capped flat speed bonus instead of x1.25 per pop without a limit.
    const pangRules = await page.evaluate(() => { const r = window.__CHIBION_PANG_TEST__.rules;
      return { speed: [0, 1, 2, 3, 9, 10, 11, 500].map(r.speedBonus), pop: [r.popScore(3, 50, 1, 0), r.popScore(3, 50, 8, 0), r.popScore(3, 50, 40, 1000)] }; });
    check('Pang: 스피드 보너스 +200부터 +100씩, 최대 +1,000 · 콤보 배수 최대 ×8',
      JSON.stringify(pangRules) === '{"speed":[0,0,200,300,900,1000,1000,1000],"pop":[150,1200,2200]}', pangRules);
    const pangExits = await page.evaluate(() => [...document.querySelectorAll('[data-pang-exit]')].map((a) => [a.closest('[id]').id, a.getAttribute('href')]));
    check('Pang: 시작 창과 결과 창에 나가기', pangExits.length === 2 && pangExits.every((e) => e[1].startsWith('./')), pangExits);
    check('Pang 페이지 JS 오류 없음', pangErrors.length === 0, pangErrors);

    check('페이지 JS 오류 없음', errors.length === 0, errors);
  } finally {
    await browser.close(); server.close();
  }
  console.log(failed ? `❌ ${failed} failed` : '✅ rank guard passed');
  process.exitCode = failed ? 1 : 0;
})().catch((e) => { console.error(e); process.exitCode = 1; });
