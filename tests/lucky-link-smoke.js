#!/usr/bin/env node
// Guard for the Chibion Lucky Link mini-game (user spec 12-17): deal (12 types x 4, a pair always exists), the
// 2-turn path rule, gold path then removal, combo multipliers and the 4 s window, miss reset, auto-shuffle on a
// dead board, hint / shuffle / restart, time-out and clear (time bonus, onGameEnd payload), exit and mutual exits.
// Usage: node tests/lucky-link-smoke.js [screenshot.jpg]   (exit 1 on failure)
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
    const page = await (await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })).newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
    await page.route(/tailwindcss|fonts\.googleapis/, (r) => r.fulfill({ body: '', contentType: 'text/plain' }));
    await page.goto(`http://127.0.0.1:${server.address().port}/?test=1`);
    await page.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
    const turntable0 = await page.evaluate(() => state.turntableActive);

    // Open from the picker.
    await page.click('#btn-group-play'); await page.click('#btn-games');
    await page.click('#game-picker .gp-item[data-game="link"]');
    await page.click('#mini-start-begin');
    const deal = await page.evaluate(() => {
      const tiles = [...document.querySelectorAll('#ll-board .ll-tile')], counts = {};
      for (let r = 1; r <= 6; r++) for (let c = 1; c <= 8; c++) counts[LL.board[r][c]] = (counts[LL.board[r][c]] || 0) + 1;
      const ring = [...LL.board[0], ...LL.board[7], ...LL.board.map((row) => row[0]), ...LL.board.map((row) => row[9])].every((v) => v === null);
      return { open: document.getElementById('lucky-link').classList.contains('open'), lpOn: document.body.classList.contains('lp-on'),
        tiles: tiles.length, svgs: tiles.filter((t) => t.querySelector('svg, .ll-face')).length, types: Object.keys(counts).length,
        four: Object.values(counts).every((n) => n === 4), ring, pair: !!llFindAnyPair(LL.board),
        left: document.getElementById('ll-left').textContent, time: document.getElementById('ll-time').textContent };
    });
    check('🎮 → 럭키 링크: 48패(12종 × 4), 바깥 테두리는 빈칸, 처음부터 짝이 있음', deal.open && deal.lpOn && deal.tiles === 48 && deal.svgs === 48 &&
      deal.types === 12 && deal.four && deal.ring && deal.pair, deal);
    check('HUD: 24쌍 (48패), 120초', deal.left === '24쌍 (48패)' && deal.time === '120', deal);

    // Solver on hand-made boards.
    const solver = await page.evaluate(() => {
      const B = (cells) => { const b = llEmptyBoard(); cells.forEach(([r, c, t]) => { b[r][c] = t; }); return b; };
      const P = (r, c) => ({ r, c }), turns = (p) => p ? p.length - 2 : -1;
      const straight = llFindPath(B([[2, 2, 'x'], [2, 5, 'x']]), P(2, 2), P(2, 5));
      const blockedStraight = B([[2, 2, 'x'], [2, 3, 'y'], [2, 5, 'x'], [1, 2, 'y'], [3, 2, 'y'], [1, 5, 'y'], [3, 5, 'y']]);
      const one = llFindPath(B([[2, 2, 'x'], [4, 5, 'x']]), P(2, 2), P(4, 5));
      // Two top-row tiles walled in below and between: only the outer ring connects them.
      const ringB = B([[1, 2, 'x'], [1, 3, 'y'], [1, 5, 'x'], [2, 2, 'y'], [2, 5, 'y']]);
      const ring = llFindPath(ringB, P(1, 2), P(1, 5));
      // Checkerboard A B / B A in the middle: no pair can connect.
      const dead = B([[3, 4, 'A'], [3, 5, 'B'], [4, 4, 'B'], [4, 5, 'A']]);
      return { straight: turns(straight), blocked: llFindPath(blockedStraight, P(2, 2), P(2, 5)), one: turns(one), ring: turns(ring),
        ringRow: ring && ring[1].r, dead: llFindAnyPair(dead), diff: llFindPath(B([[2, 2, 'x'], [2, 3, 'y']]), P(2, 2), P(2, 3)) };
    });
    check('경로 규칙: 직선 0번, ㄱ자 1번, 테두리 돌아 2번 꺾기', solver.straight === 0 && solver.one === 1 && solver.ring === 2 && solver.ringRow === 0, solver);
    check('경로 규칙: 막힌 길·3번 꺾어야 하는 길·다른 패는 null', solver.blocked === null && solver.dead === null && solver.diff === null, solver);

    // Combo: 6 quick pairs -> 100, 120, 150, 180, 200, 200.
    const combo = await page.evaluate(() => {
      const b = llEmptyBoard(), ids = ['spade', 'heart', 'club', 'diamond', 'star', 'dice'];
      ids.forEach((t, i) => { b[i + 1][1] = t; b[i + 1][2] = t; });
      b[6][5] = 'crown'; b[6][6] = 'crown';      // spare pair so the board is not cleared
      LL.board = b; LL.combo = 0; LL.score = 0; LL.lastMatch = -99; LL.sel = null; llPaint();
      const gains = [];
      for (let r = 1; r <= 6; r++) { const s0 = LL.score; llTap({ r, c: 1 }); llTap({ r, c: 2 }); gains.push(LL.score - s0); }
      return { gains, badge: document.getElementById('ll-combo').textContent, poly: document.querySelector('#ll-path polyline') !== null };
    });
    check('콤보 배수: 100 → 120 → 150 → 180 → 200 (최대 ×2.0)', combo.gains.join(',') === '100,120,150,180,200,200' && combo.badge === '×2.0', combo);
    check('짝 맞추면 금색 경로선 표시', combo.poly, combo);
    await page.waitForFunction(() => !document.querySelector('#ll-path polyline') && document.querySelectorAll('#ll-board .ll-tile.gone').length >= 12, null, { timeout: 15000 });
    check('경로선이 잠깐 뒤 사라지고 맞춘 패가 빠짐', true);
    await page.evaluate(() => { LL.lastMatch = LL.clock - 4.5; });
    await page.waitForFunction(() => LL.combo === 0, null, { timeout: 10000 });
    check('4초 안에 다음 짝이 없으면 콤보 초기화', true);

    // Miss resets the combo.
    const miss = await page.evaluate(() => {
      LL.board = llEmptyBoard(); Object.assign(LL.board[1], { 1: 'joker', 2: 'joker', 4: 'chip' }); LL.board[3][4] = 'chip'; LL.board[3][1] = 'star'; LL.board[3][2] = 'star';
      LL.sel = null; LL.combo = 0; LL.lastMatch = -99; llPaint();
      llTap({ r: 1, c: 1 }); llTap({ r: 1, c: 2 });
      const after1 = LL.combo;
      const sel = llTap({ r: 1, c: 4 }), res = llTap({ r: 3, c: 1 });
      return { after1, sel, res, combo: LL.combo };
    });
    check('다른 패를 고르면 실패음 + 콤보 0', miss.after1 === 1 && miss.sel === 'select' && miss.res === 'miss' && miss.combo === 0, miss);

    // Dead board after a match -> auto-shuffle + toast.
    await page.waitForFunction(() => LL.fx.length === 0, null, { timeout: 10000 });
    const dead = await page.evaluate(() => {
      LL.board = llEmptyBoard();
      [[3, 4, 'A'], [3, 5, 'B'], [4, 4, 'B'], [4, 5, 'A'], [1, 1, 'crown'], [1, 2, 'crown']].forEach(([r, c, t]) => { LL.board[r][c] = t; });
      LL.board = LL.board.map((row) => row.map((v) => v === 'A' ? 'heart' : v === 'B' ? 'spade' : v));
      LL.sel = null; llPaint(); toastTextEl.textContent = '';
      return llTap({ r: 1, c: 1 }) + '/' + llTap({ r: 1, c: 2 });
    });
    await page.waitForFunction(() => LL.fx.length === 0, null, { timeout: 10000 });
    const shuffled = await page.evaluate(() => ({ pair: !!llFindAnyPair(LL.board), tiles: llTilesOf(LL.board).length, toast: toastTextEl.textContent }));
    check('짝이 없어지면 자동 셔플 + 안내', dead === 'select/match' && shuffled.pair && shuffled.tiles === 4 && /자동으로 섞었어요/.test(shuffled.toast), { dead, shuffled });

    // Hint / shuffle / warning.
    const tools = await page.evaluate(() => {
      llStart(); document.getElementById('mini-start-begin').click();
      const pair = llHint(), lit = document.querySelectorAll('#ll-board .ll-tile.hint').length;
      const valid = !!(pair && llFindPath(LL.board, pair.a, pair.b));
      const types = llTilesOf(LL.board).map((p) => LL.board[p.r][p.c]).sort().join();
      llTap(llTilesOf(LL.board)[0]);
      document.getElementById('ll-shuffle').click();
      const kept = llTilesOf(LL.board).map((p) => LL.board[p.r][p.c]).sort().join() === types;
      LL.time = 15; llHud();
      const warn = document.getElementById('ll-time-box').classList.contains('ll-warn');
      return { lit, valid, phase: LL.phase, kept, sel: LL.sel, hint: LL.hint, warn, pair: !!llFindAnyPair(LL.board) };
    });
    check('힌트: 이을 수 있는 두 패에 금색 테두리, 게임은 계속', tools.lit === 2 && tools.valid && tools.phase === 'play', tools);
    check('셔플: 남은 패 종류 그대로, 선택·힌트 해제, 짝 존재', tools.kept && tools.sel === null && tools.hint === null && tools.pair, tools);
    check('20초 이하 TIME 경고 깜빡임', tools.warn, tools);

    // Hint / shuffle cost (user 12-17): -50 / -100, combo ends, same lit hint not charged twice, floor 0, auto-shuffle free.
    const cost = await page.evaluate(() => {
      llStart(); document.getElementById('mini-start-begin').click(); LL.score = 1000; LL.combo = 4; LL.lastMatch = LL.clock;
      llHint(); const h1 = { score: LL.score, combo: LL.combo }; llHint(); const h2 = LL.score;
      LL.combo = 3; document.getElementById('ll-shuffle').click(); const s1 = { score: LL.score, combo: LL.combo };
      LL.score = 30; llHint(); const floor = LL.score;
      LL.score = 500; LL.board = llEmptyBoard(); [[3, 4, 'heart'], [3, 5, 'spade'], [4, 4, 'spade'], [4, 5, 'heart']].forEach(([r, c, t]) => { LL.board[r][c] = t; });
      LL.hint = null; llEnsureMoves(); const auto = LL.score;
      return { h1, h2, s1, floor, auto, label: document.getElementById('ll-hint').textContent + '/' + document.getElementById('ll-shuffle').textContent };
    });
    check('힌트 -50·셔플 -100, 콤보 끊김, 켜진 힌트 재차감 없음, 0점 아래로 안 내려감, 자동 셔플은 무료', cost.h1.score === 950 && cost.h1.combo === 0 &&
      cost.h2 === 950 && cost.s1.score === 850 && cost.s1.combo === 0 && cost.floor === 0 && cost.auto === 500 && /-50/.test(cost.label) && /-100/.test(cost.label), cost);

    // Restart.
    const restart = await page.evaluate(() => {
      LL.score = 777; LL.combo = 3; LL.time = 50; LL.board[1][1] = null;
      // asks once more during a scored game (second tap restarts)
      document.getElementById('ll-restart').click(); document.getElementById('ll-restart').click(); document.getElementById('mini-start-begin').click();
      return { score: LL.score, combo: LL.combo, time: LL.time, left: llPairsLeft(), phase: LL.phase };
    });
    check('다시하기: 판·점수·콤보·120초 초기화', restart.score === 0 && restart.combo === 0 && restart.time === 120 && restart.left === 24 && restart.phase === 'play', restart);

    // Time out -> end overlay + onGameEnd.
    const timeout = await page.evaluate(() => { window.__ge = []; window.onGameEnd = (p) => window.__ge.push(p); LL.time = 0.01; return true; });
    await page.waitForFunction(() => LL.phase === 'end', null, { timeout: 10000 });
    const tEnd = await page.evaluate(() => ({ open: document.getElementById('ll-result').classList.contains('open'), ge: window.__ge[0],
      pairs: document.getElementById('ll-respairs').textContent, rk: document.querySelector('[data-rk="link"] .rk-title') !== null,
      btns: !!document.getElementById('ll-replay') && !!document.getElementById('ll-close') }));
    check('시간 종료: 결과 창 + onGameEnd({score, cleared:false, remainingPairs:24}) + 랭킹 칸', timeout && tEnd.open && tEnd.ge && tEnd.ge.cleared === false &&
      tEnd.ge.remainingPairs === 24 && tEnd.ge.score === 0 && tEnd.pairs === '24' && tEnd.rk && tEnd.btns, tEnd);

    // Clear -> time bonus.
    await page.evaluate(() => {
      document.getElementById('ll-replay').click(); document.getElementById('mini-start-begin').click();
      window.__ge = [];
      LL.board = llEmptyBoard(); LL.board[2][3] = 'bok'; LL.board[5][6] = 'bok'; LL.time = 60.4; llPaint();
      llTap({ r: 2, c: 3 }); llTap({ r: 5, c: 6 });
    });
    await page.waitForFunction(() => LL.phase === 'end', null, { timeout: 10000 });
    const clear = await page.evaluate(() => ({ score: LL.score, bonus: LL.bonus, ge: window.__ge[0], title: document.getElementById('ll-title').textContent,
      bonusText: document.getElementById('ll-bonus').textContent }));
    check('올클리어: 남은 61초 × 20 = 1,220 보너스, onGameEnd cleared:true', clear.bonus === 1220 && clear.score === 1320 && clear.ge && clear.ge.cleared === true &&
      clear.ge.remainingPairs === 0 && clear.ge.score === 1320 && /1,220/.test(clear.bonusText), clear);
    if (shot) {
      await page.evaluate(() => { llStart(); document.getElementById('mini-start-begin').click(); llHint(); });
      await page.waitForTimeout(1500);
      await page.screenshot({ path: shot, type: 'jpeg', quality: 80 });
    }

    // Exit + mutual exits.
    const exit = await page.evaluate((t0) => {
      llStart(); document.getElementById('mini-start-begin').click(); llTap(llTilesOf(LL.board)[0]);
      document.getElementById('ll-exit').click();
      const a = { on: LL.on, open: document.getElementById('lucky-link').classList.contains('open'), lpOn: document.body.classList.contains('lp-on'),
        turntable: state.turntableActive === t0, fx: LL.fx.length };
      llStart(); document.getElementById('mini-start-begin').click(); cfStart(12); document.getElementById('mini-start-begin').click();
      const b = { ll: LL.on, cf: CF.on };
      llStart(); document.getElementById('mini-start-begin').click();
      const c = { ll: LL.on, cf: CF.on };
      cfExit(); llExit();
      return { a, b, c };
    }, turntable0);
    check('✕ 나가기: 화면 닫힘, 원래 화면·회전 복원, 예약 효과 없음', !exit.a.on && !exit.a.open && !exit.a.lpOn && exit.a.turntable && exit.a.fx === 0, exit);
    check('다른 게임과 동시에 열리지 않음', !exit.b.ll && exit.b.cf && exit.c.ll && !exit.c.cf, exit);
    check('JS 오류 없음', errors.length === 0, errors);
  } finally {
    await browser.close(); server.close();
  }
  if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
  console.log('\nall passed');
})();
