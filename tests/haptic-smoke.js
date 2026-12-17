#!/usr/bin/env node
// Guard for mini-game vibration (user 12-17): which pattern each game event sends to navigator.vibrate.
// Lucky Pop Chibion = coin, bomb differs; cup pick short; Card Flip / Point Duel / Lucky Link: hit and miss differ; Hoop goal.
// navigator.vibrate is stubbed before the page loads, so this also runs where the device has no vibrator.
// Usage: node tests/haptic-smoke.js   (exit 1 on failure)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const shot = process.argv[2];
const server = http.createServer((req, res) => {
  const p = decodeURIComponent((req.url || '/').split('?')[0]);
  const f = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
let failed = 0;
const check = (name, ok, info) => { console.log(`${ok ? '✅' : '❌'} ${name}${ok ? '' : ` — ${JSON.stringify(info)}`}`); if (!ok) failed++; };
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch();
  try {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })).newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => { window.__vib = []; navigator.vibrate = (p) => { window.__vib.push(JSON.stringify(p)); return true; }; });
    await page.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
    await page.route(/tailwindcss|fonts\.googleapis/, (r) => r.fulfill({ body: '', contentType: 'text/plain' }));
    await page.goto(`http://127.0.0.1:${server.address().port}/?test=1`);
    await page.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
    const r = await page.evaluate(() => {
      const out = {}, last = () => window.__vib[window.__vib.length - 1], take = (fn) => { const n = window.__vib.length; fn(); return window.__vib.length > n ? last() : null; };
      // Lucky Pop
      lpStart(); LP.phase = 'play';
      const fake = (type) => ({ type, hit: false, obj: { userData: {} } });
      out.popChibion = take(() => lpHit(fake('lucky'), 100, 100));
      out.popCoin = take(() => lpHit(fake('bonus'), 100, 100));
      out.popBomb = take(() => lpHit(fake('trap'), 100, 100));
      lpExit();
      // Cup Shuffle: picking a cup
      csStart(); CS.phase = 'SELECT';
      out.cup = take(() => csPick(0));
      csExit();
      // Card Flip
      cfStart(12);
      const d = CF.deck, i = 0, j = d.findIndex((c, k) => k !== i && c.rank === d[i].rank), m = d.findIndex((c) => c.rank !== d[i].rank);
      cfFlip(i); out.cardHit = take(() => cfFlip(j)); cfSettle();
      const n = d.findIndex((c, k) => !c.matched && k !== m && c.rank !== d[m].rank);
      cfFlip(m); out.cardMiss = take(() => cfFlip(n)); cfSettle();
      cfExit();
      // Point Duel: judged by the bet
      bcStart();
      BC.cur = { pp: 8, bp: 2, pick: 'player' }; out.duelHit = take(() => bcResolve());
      BC.cur = { pp: 8, bp: 2, pick: 'banker' }; out.duelMiss = take(() => bcResolve());
      bcExit();
      // Hoop: goal
      hpStart(); HP.ball = Object.assign(HP.ball || {}, { scored: false, rim: false });
      out.goal = take(() => hpGoal());
      hpExit();
      // Lucky Link
      llStart(); LL.board = llEmptyBoard();
      [[1, 1, 'heart'], [1, 2, 'heart'], [3, 1, 'star'], [3, 3, 'dice'], [5, 5, 'crown'], [5, 6, 'crown']].forEach(([a, b, t]) => { LL.board[a][b] = t; }); llPaint();
      llTap({ r: 1, c: 1 }); out.linkHit = take(() => llTap({ r: 1, c: 2 }));
      llTap({ r: 3, c: 1 }); out.linkMiss = take(() => llTap({ r: 3, c: 3 }));
      llExit();
      out.log = Haptic.log.slice(-12).join(',');
      return out;
    });
    const all = ['popChibion', 'popCoin', 'popBomb', 'cup', 'cardHit', 'cardMiss', 'duelHit', 'duelMiss', 'goal', 'linkHit', 'linkMiss'];
    check('모든 진동 이벤트가 navigator.vibrate 호출', all.every((k) => r[k]), r);
    check('럭키 팝: 치비언 = 코인 진동, 폭탄은 다른 진동', r.popChibion === r.popCoin && r.popBomb !== r.popChibion, r);
    check('컵 셔플: 컵 고르면 짧은 진동 (50ms 이하 한 번)', /^\[\d+\]$/.test(r.cup || '') && JSON.parse(r.cup)[0] <= 50, r);
    check('카드 플립 / 포인트 배틀 / 럭키 링크: 맞음과 틀림이 다른 진동', r.cardHit !== r.cardMiss && r.duelHit !== r.duelMiss && r.linkHit !== r.linkMiss, r);
    check('농구: 골인 진동', !!r.goal, r);
    check('JS 오류 없음', errors.length === 0, errors);
  } finally {
    await browser.close(); server.close();
  }
  if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
  console.log('\nhaptic guard passed');
})();
