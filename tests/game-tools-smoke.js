#!/usr/bin/env node
// Guard for the buttons every mini-game shares (user 12-27: "like Pang"): restart, sound, vibration, and leaving to the mini-game picker.
// All seven games of index.html through their real buttons, then Pang, which is a page of its own.
// Usage: node tests/game-tools-smoke.js   (exit 1 on failure)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent((req.url || '/').split('?')[0]), f = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
let failed = 0;
const check = (name, ok, info) => { console.log(`${ok ? '✅' : '❌'} ${name}${ok ? '' : ` — ${JSON.stringify(info)}`}`); if (!ok) failed++; };
// tile, id prefix, how a run that has something to lose looks, and how the page tells that it is fresh again
const GAMES = [
  ['pop', 'lp', 'LP.phase = "play"; LP.score = 900', 'LP.score === 0 && LP.phase === "wait"'],
  ['cup', 'cs', 'CS.results = [true]; CS.score = 100; CS.phase = "SELECT"', 'CS.score === 0 && CS.phase === "WAIT"'],
  ['card', 'cf', 'CF.phase = "play"; CF.score = 120; CF.matched = 1', 'CF.score === 0 && CF.phase === "wait"'],
  ['link', 'll', 'LL.phase = "play"; LL.score = 100', 'LL.score === 0 && LL.phase === "wait"'],
  ['hoop', 'hp', 'HP.phase = "play"; HP.score = 160', 'HP.score === 0 && HP.phase === "wait"'],
  ['duel', 'bc', 'BC.round = 3; BC.score = 300', 'BC.score === BC_START && BC.round === 1'],
  ['russian-blackjack', 'rbj', 'document.querySelector("[data-rbj-action=bet-confirm]").click()',
    'ChibieonRussianBlackjack.debug().match.round === 0 && ChibieonRussianBlackjack.debug().match.bankroll === 1000 && ChibieonRussianBlackjack.debug().phase === "betting"']
];
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push((e.stack || e.message).split('\n').slice(0, 3).join(' ')));
    await ctx.addInitScript(() => { window.__vib = 0; navigator.vibrate = () => { window.__vib++; return true; }; });
    await ctx.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
    await ctx.route(/tailwindcss|fonts\.googleapis/, (r) => r.fulfill({ body: '', contentType: 'text/plain' }));
    await ctx.route('**/api/**', (r) => r.fulfill({ status: 503, body: '{}' }));
    const up = async () => {
      await page.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 2, null, { timeout: 60000 });
      await page.evaluate(() => { // no drawing: only the flow is looked at
        renderer.setAnimationLoop(null);
        window.__paid = []; window.__rank = 0;
        const pay = payGameReward, rank = rankShow; payGameReward = (n) => { window.__paid.push(n); return pay(n); }; rankShow = (...a) => { window.__rank++; return rank(...a); };
        window.press = (id) => document.getElementById(id).click();
        window.picker = () => document.getElementById('game-picker').classList.contains('open');
        window.tile = (g) => { if (!picker()) openGamePicker(); document.querySelector(`#game-picker [data-game="${g}"]`).click(); };
        window.quiet = () => !document.body.classList.contains('lp-on') && !gameOpen();
      });
    };
    // settings saved before this feature have no vibration field: it must count as on
    await ctx.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('test:chibion-settings-v1', JSON.stringify({ lang: 'ko', volume: 40, lastVolume: 40, walk6: true })); } });
    await page.goto(`${base}/?test=1`); await up();
    check('예전 설정(진동 항목 없음) = 진동 켜짐, 음량 그대로', await page.evaluate(() => ChibiSettings.vibration === true && ChibiSettings.volume === 40));

    for (const [tile, id, lose, fresh] of GAMES) {
      const r = await page.evaluate(([tile, id, lose, fresh]) => {
        const o = {}, run = (code) => (0, eval)(code), paid = window.__paid.length, rank = window.__rank;
        window.tile(tile); press('mini-start-cancel'); o.cancel = picker() && quiet();
        window.tile(tile); press('mini-start-begin');
        o.buttons = ['restart', 'sound', 'vibration'].every((k) => document.getElementById(`${id}-${k}`)) && document.querySelectorAll(`.game-tools[data-tools="${id}"] button`).length === 3;
        // sound and vibration: one tap off, one tap back
        press(`${id}-sound`); o.mute = ChibiSettings.volume === 0 && !SoundFX.enabled && document.getElementById(`${id}-sound`).getAttribute('aria-pressed') === 'false';
        press(`${id}-sound`); o.loud = ChibiSettings.volume === 40 && SoundFX.enabled;
        press(`${id}-vibration`); const v = window.__vib; Haptic.play('good'); o.still = window.__vib === v && !ChibiSettings.vibration;
        press(`${id}-vibration`); o.buzz = window.__vib > v && ChibiSettings.vibration;
        // restart: asks once when a run would be lost, pays and records nothing
        run(lose); press(`${id}-restart`); o.asks = document.getElementById(`${id}-restart`).classList.contains('sure') && !run(fresh);
        press(`${id}-restart`); o.fresh = !!run(fresh) && !document.getElementById(`${id}-restart`).classList.contains('sure');
        o.free = window.__paid.length === paid && window.__rank === rank;
        if (document.getElementById('mini-start-gate').classList.contains('open')) press('mini-start-begin');
        const out = document.getElementById(`${id}-exit`) || document.querySelector('#rbj-game .rbj-header [data-rbj-action="exit"]');
        out.click(); o.exit = picker() && quiet(); closeGamePicker();
        return o;
      }, [tile, id, lose, fresh]);
      check(`${tile}: 시작 카드 나가기·✕ → 게임 선택, 다시하기(두 번), 소리·진동 전환`, Object.values(r).every(Boolean), r);
    }

    const r = await page.evaluate(() => {
      const o = {};
      // result cards: 나가기 goes to the picker, 애교 still goes to Chibion
      for (const [start, end, id] of [[lpStart, lpEnd, 'lp'], [csStart, csSummary, 'cs'], [() => cfStart(12), () => cfEnd(false), 'cf'], [llStart, () => llEnd(false), 'll'], [hpStart, hpEnd, 'hp'], [bcStart, bcEnd, 'bc']]) {
        start(); press('mini-start-begin'); end();
        // the card has its own 다시 하기: the round buttons must not lie over it (user 12-29)
        const clear = id === 'bc' || getComputedStyle(document.querySelector(`.game-tools[data-tools="${id}"]`)).visibility === 'hidden';
        press(`${id}-close`); o[id] = clear && picker() && quiet(); closeGamePicker();
      }
      llStart(); press('mini-start-begin'); llEnd(false); press('ll-aegyo'); o.aegyo = !picker() && quiet();
      cfStart(12); lpStart(); o.swap = LP.on && !CF.on && !picker(); lpExit(); // one game replacing another does not flash the picker
      return o;
    });
    check('결과 화면 나가기 → 게임 선택, 애교 → 치비언 화면', Object.values(r).every(Boolean), r);

    // Blackjack: the match result, with its ranking entry, cannot be skipped by a restart either
    const b = await page.evaluate(() => {
      const G = window.ChibieonRussianBlackjack, o = {}, n = window.__rank, act = (a) => document.querySelector(`#rbj-game [data-rbj-action="${a}"]`).click();
      rbjPrepare(); press('mini-start-begin');
      for (let i = 0; i < 5 && !G.debug().match.finished; i++) {
        act('bet-minus'); act('bet-confirm'); act('quick-reveal');
        if (G.debug().phase === 'player') act('stand');
        if (G.debug().phase === 'final-choice') act('keep');
        for (let k = 0; k < 200 && G.debug().phase !== 'result'; k++) G.update(0.2);
        if (i < 4) act('next-round');
      }
      o.before = G.debug().phase === 'result' && window.__rank === n; press('rbj-restart'); if (G.debug().phase === 'result') press('rbj-restart');
      o.recorded = G.debug().phase === 'match-result' && window.__rank === n + 1; act('new-match'); o.again = G.debug().phase === 'betting' && G.debug().match.round === 0;
      G.leave(); o.out = picker(); closeGamePicker(); return o;
    });
    check('블랙잭 5판 뒤 다시하기 = 매치 결과와 랭킹을 먼저 보여 줌', Object.values(b).every(Boolean), b);

    // the phone's back button
    await page.evaluate(() => { cfStart(12); press('mini-start-begin'); });
    await page.waitForFunction(() => history.state && history.state.chibionGame, null, { timeout: 20000 });
    await page.goBack().catch(() => {}); await page.waitForTimeout(400);
    const back = await page.evaluate(() => [picker(), quiet(), location.search]);
    check('휴대폰 뒤로가기도 게임 선택으로', back[0] && back[1] && back[2] === '?test=1', back);

    // Pang shares both switches and comes back to the picker, once
    await page.evaluate(() => { closeGamePicker(); ChibiSettings.setVibration(false); });
    await page.goto(`${base}/pang.html?test=1`);
    const pang = () => page.evaluate(() => [document.getElementById('hapticLabel').textContent, ChibiSettings.vibration, ChibiSettings.volume]);
    const p1 = await pang(); await page.evaluate(() => { document.getElementById('hapticToggleBtn').click(); document.getElementById('soundToggleBtn').click(); }); const p2 = await pang();
    check('치비언 팡도 같은 진동·소리 설정을 씀', p1[0] === '진동 OFF' && !p1[1] && p2[0] === '진동 ON' && p2[1] && p2[2] === 0, [p1, p2]);
    await page.evaluate(() => document.querySelector('#readyModal [data-pang-exit]').click());
    await page.waitForURL(`${base}/?test=1`); await up();
    const p3 = await page.evaluate(() => [picker(), ChibiSettings.vibration, ChibiSettings.volume, document.getElementById('btn-vibration').textContent]);
    check('치비언 팡 나가기 → 게임 선택, 설정 유지', p3[0] && p3[1] && p3[2] === 0 && p3[3].includes('ON'), p3);
    await page.reload(); await up();
    check('새로고침하면 게임 선택이 다시 열리지 않음', await page.evaluate(() => !picker()));
    check('페이지 오류 없음', errors.length === 0, errors);
  } finally { await browser.close(); server.close(); }
  if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
  console.log('\ngame tools guard passed');
})().catch((e) => { console.error(e); process.exit(1); });
