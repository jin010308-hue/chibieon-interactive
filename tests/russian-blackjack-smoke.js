#!/usr/bin/env node
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const THREE_LOCAL = path.join(ROOT, 'node_modules/three/build/three.min.js');
const failures = [];
const rankApi = require(path.join(ROOT, 'api/rank.js'));
function check(name, ok, detail = '') { console.log((ok ? '✅ ' : '❌ ') + name + (detail ? ' — ' + detail : '')); if (!ok) failures.push(name); }
check('러시안 블랙잭 5판 매치의 랭킹 API 허용 및 최종칩 점수 범위', rankApi.GAMES.blackjack5 === 100000001, JSON.stringify(rankApi.GAMES.blackjack5));
const mime = { '.html':'text/html; charset=utf-8', '.js':'application/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8' };
function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const requestPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const file = path.resolve(ROOT, requestPath === '/' ? 'index.html' : '.' + requestPath);
      if (!file.startsWith(ROOT + path.sep) && file !== path.join(ROOT, 'index.html')) { res.writeHead(403); return res.end(); }
      fs.readFile(file, (error, data) => { if (error) { res.writeHead(404); return res.end('Not found'); }
        res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' }); res.end(data); });
    }).listen(0, '127.0.0.1', () => resolve(server));
  });
}
// The six bet buttons never change (user 12-27). The old fifth button held the whole stack, the same as ALL IN.
// Results are fixed so the stack goes 1,000 -> 700 -> 1,400 -> 300 -> 100.
async function sixBetButtons(browser, url) {
  const context = await browser.newContext({ locale:'ko-KR', viewport:{ width:390, height:844 }, hasTouch:true });
  const page = await context.newPage();
  await page.route('**/three.min.js', (route) => route.fulfill({ body:fs.readFileSync(THREE_LOCAL), contentType:'application/javascript' }));
  await page.route('**/api/rank*', (route) => route.fulfill({ status:200, contentType:'application/json', body:'{"ok":true,"top":[],"rank":null,"best":null}' }));
  await page.route('**/russianBlackjackEngine.js*', (route) => route.fulfill({ contentType:'application/javascript',
    body:fs.readFileSync(path.join(ROOT, 'src/games/chibieonRussianBlackjack/russianBlackjackEngine.js'), 'utf8') +
      ';(() => { const e = window.ChibieonRussianBlackjackEngine; const plan = ["lose", "win", "lose", "lose"];' +
      'window.ChibieonRussianBlackjackEngine = Object.assign({}, e, { settle: (...a) => Object.assign({}, e.settle(...a), { result: plan.shift() || "draw" }) }); })();' }));
  await page.goto(url, { waitUntil:'load' });
  await page.waitForFunction(() => typeof renderer !== 'undefined' && renderer.info.render.frame > 5, null, { timeout:20000 });
  await page.locator('#btn-games').evaluate((b) => b.click());
  await page.locator('#game-picker [data-game="russian-blackjack"]').click();
  await page.waitForFunction(() => document.getElementById('mini-start-gate').classList.contains('open'));
  await page.locator('#mini-start-begin').click();
  await page.waitForFunction(() => document.querySelectorAll('.rbj-bet-preset').length > 0, null, { timeout:15000 });
  const read = () => page.evaluate(() => {
    const all = [...document.querySelectorAll('.rbj-bet-preset')];
    return { labels:all.map((b) => b.textContent).join('|'), off:all.filter((b) => b.disabled).map((b) => b.textContent).join('|'),
      lit:all.filter((b) => b.classList.contains('active')).map((b) => b.textContent).join('|'),
      bet:window.ChibieonRussianBlackjack.debug().bet, bankroll:window.ChibieonRussianBlackjack.debug().match.bankroll };
  });
  const press = async (n) => { await page.locator('.rbj-bet-preset').nth(n).click(); return read(); };
  const shot = async (name) => { if (process.env.RBJ_SHOTS) { await page.waitForTimeout(700); await page.screenshot({ path:path.join(process.env.RBJ_SHOTS, name + '.jpg'), type:'jpeg', quality:88 }); } };
  const SIX = '50|100|200|500|1,000|ALL IN';
  const lines = [];
  const round = async () => {
    await page.locator('[data-rbj-action="bet-confirm"]').click();
    await page.locator('[data-rbj-action="quick-reveal"]').click();
    if (await page.evaluate(() => window.ChibieonRussianBlackjack.debug().phase) === 'player') await page.locator('[data-rbj-action="stand"]').click();
    await page.evaluate(() => { const b = document.querySelector('[data-rbj-action="keep"]'); if (b) b.click(); });
    await page.waitForFunction(() => document.getElementById('rbj-result').classList.contains('open'), null, { timeout:90000 });
    lines.push(await page.locator('#rbj-dealer-reaction').textContent());
    await page.locator('#rbj-next-round').click();
  };

  const start = await read(), fifth = await press(4), sixth = await press(5);
  check('베팅 버튼은 항상 50·100·200·500·1,000·ALL IN 6개', start.labels === SIX && start.off === '', JSON.stringify(start));
  check('1,000칩에서 1,000과 ALL IN은 누른 쪽만 켜짐', fifth.lit === '1,000' && fifth.bet === 1000 && sixth.lit === 'ALL IN' && sixth.bet === 1000, JSON.stringify([fifth, sixth]));
  for (const [width, height] of [[320, 568], [360, 740], [390, 844], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(500);
    const fit = await page.evaluate(() => {
      const r = [...document.querySelectorAll('.rbj-bet-preset')].map((b) => b.getBoundingClientRect());
      return { row:r.every((x) => Math.abs(x.top - r[0].top) < 8), inside:r[0].left >= 0 && r[5].right <= innerWidth,
        apart:r.every((x, i) => !i || x.left >= r[i - 1].right), size:Math.round(Math.min(...r.map((x) => x.width))),
        text:[...document.querySelectorAll('.rbj-bet-preset')].every((b) => b.scrollWidth <= b.clientWidth + 1) };
    });
    check('베팅 버튼 6개가 한 줄에 들어감 ' + width + 'x' + height, fit.row && fit.inside && fit.apart && fit.text && fit.size >= 36, JSON.stringify(fit));
    await shot('fit-' + width);
  }
  await page.setViewportSize({ width:390, height:844 });
  await press(2); await page.locator('[data-rbj-action="bet-plus"]').click(); await page.locator('[data-rbj-action="bet-plus"]').click();
  await round();
  const less = await read(); await shot('stack-700');
  check('700칩이면 1,000은 이름 그대로 비활성', less.bankroll === 700 && less.labels === SIX && less.off === '1,000', JSON.stringify(less));
  const all = await press(5);
  check('700칩에서 ALL IN은 700칩', all.bet === 700 && all.lit === 'ALL IN', JSON.stringify(all));
  await round();
  const more = await read(), thousand = await press(4), whole = await press(5); await shot('stack-1400');
  check('1,400칩이면 1,000은 1,000칩, ALL IN은 1,400칩', more.bankroll === 1400 && more.labels === SIX && more.off === ''
    && thousand.bet === 1000 && thousand.lit === '1,000' && whole.bet === 1400 && whole.lit === 'ALL IN', JSON.stringify([more, thousand, whole]));
  await press(4); for (let i = 0; i < 2; i++) await page.locator('[data-rbj-action="bet-plus"]').click();
  await round();
  const three = await read(); await shot('stack-300');
  check('300칩이면 500과 1,000이 비활성', three.bankroll === 300 && three.labels === SIX && three.off === '500|1,000', JSON.stringify(three));
  await press(2);
  await round();
  const one = await read(); await shot('stack-100');
  check('100칩이면 200, 500, 1,000이 비활성', one.bankroll === 100 && one.labels === SIX && one.off === '200|500|1,000', JSON.stringify(one));
  check('플레이어가 이기면 딜러가 축하하고, 지면 위로함', lines[1].includes('당신의 승리') && [0, 2, 3].every((i) => lines[i].includes('아쉽지만')), JSON.stringify(lines));
  await context.close();
}
(async () => {
  if (!fs.existsSync(THREE_LOCAL)) throw new Error('Three.js dependency is missing; run npm install first.');
  const server = await serve();
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const context = await browser.newContext({ locale: 'ko-KR', viewport: { width:390, height:844 }, hasTouch:true });
    const page = await context.newPage();
    const errors = [];
    const consoleErrors = [];
    const rankPosts = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
    await page.route('**/three.min.js', (route) => route.fulfill({ body:fs.readFileSync(THREE_LOCAL), contentType:'application/javascript' }));
    await page.route('**/api/rank*', async (route) => {
      if (route.request().method() === 'POST') {
        const payload = route.request().postDataJSON();
        rankPosts.push(payload);
        return route.fulfill({ status:200, contentType:'application/json', body:JSON.stringify({
          ok:true, top:[{name:payload.name,score:payload.score,me:true}], rank:1, best:payload.score, me:{name:payload.name,days:15}
        })});
      }
      return route.fulfill({ status:200, contentType:'application/json', body:JSON.stringify({
        ok:true, top:[], rank:null, best:null, me:null
      })});
    });
    const url = 'http://127.0.0.1:' + server.address().port + '/?test=1';
    await page.goto(url, { waitUntil:'load' });
    await page.waitForFunction(() => typeof state !== 'undefined' && typeof renderer !== 'undefined' && renderer.info.render.frame > 5, null, { timeout:20000 });
    await page.locator('#btn-games').evaluate((b) => b.click()); // without the styling CDN the 3D canvas lies over the menu and a real tap waits for ever
    await page.locator('#game-picker [data-game="russian-blackjack"]').click();
    await page.waitForFunction(() => document.getElementById('mini-start-gate').classList.contains('open'));
    check('러시안 블랙잭이 미니게임 선택창에 등록됨', await page.locator('#game-picker').evaluate((el) => !el.classList.contains('open')));
    await page.evaluate(() => {
      window.__rbjStartButtonClicked = false;
      document.getElementById('mini-start-begin').addEventListener('click', () => { window.__rbjStartButtonClicked = true; });
    });
    await page.locator('#mini-start-begin').click();
    const entered = await page.waitForFunction(() => document.getElementById('rbj-game').classList.contains('open'),
      null, { timeout:9000 }).then(() => true).catch(() => false);
    if (!entered) {
      const diagnostic = await page.evaluate(() => ({
        gameClass: document.getElementById('rbj-game')?.className,
        gateClass: document.getElementById('mini-start-gate')?.className,
        buttonClicked: window.__rbjStartButtonClicked,
        actionPending: typeof MINI_START_ACTION !== 'undefined' && !!MINI_START_ACTION,
        arMode: typeof AR !== 'undefined' ? AR.mode : 'missing',
        clayMode: typeof state !== 'undefined' ? state.clayMode : 'missing',
        bubbleOn: typeof BUBBLE !== 'undefined' ? BUBBLE.on : 'missing',
        hasGameModule: !!window.ChibieonRussianBlackjack,
        gameActive: !!(window.ChibieonRussianBlackjack && window.ChibieonRussianBlackjack.isActive()),
        gameDebug: window.ChibieonRussianBlackjack && window.ChibieonRussianBlackjack.debug()
      }));
      console.error('Russian Blackjack entry diagnostic: ' + JSON.stringify({ diagnostic, pageErrors: errors, consoleErrors }));
      throw new Error('Russian Blackjack did not enter the game screen.');
    }
    const mounted = await page.evaluate(() => {
      const debug = window.ChibieonRussianBlackjack.debug();
      const host = document.getElementById('rbj-dealer-view').getBoundingClientRect();
      const table = document.querySelector('#rbj-game .rbj-table').getBoundingClientRect();
      return {
        canvas:!!document.querySelector('#rbj-dealer-view canvas'),
        active:window.ChibieonRussianBlackjack.isActive(),
        phase:debug.phase,
        scene:debug.scene,
        dealerAppearance:debug.dealerAppearance,
        hostBox:{x:host.x,y:host.y,width:host.width,height:host.height},
        tableBox:{x:table.x,y:table.y,width:table.width,height:table.height},
        fullBleed:Math.abs(host.width-table.width)<=5 && Math.abs(host.height-table.height)<=5
      };
    });
    check('1인칭 블랙잭 화면과 딜러 3D 캔버스 마운트', mounted.canvas && mounted.active && mounted.phase === 'betting', JSON.stringify(mounted));
    check('시점 카메라 FOV 및 풀블리드 테이블 프레이밍', mounted.scene && mounted.scene.cameraFov === 36 && mounted.fullBleed, JSON.stringify({fov:mounted.scene && mounted.scene.cameraFov,fullBleed:mounted.fullBleed}));
    check('3D 펠트·패딩 레일·목재 프레임·카드 슈·딜러 칩 랙·플레이어 베팅 칩 구성',
      mounted.scene && mounted.scene.tableMeshCount > 35 && mounted.scene.hasFelt && mounted.scene.hasLeatherRail
        && mounted.scene.hasWoodApron && mounted.scene.hasCardShoe && mounted.scene.hasDiscardTray
        && mounted.scene.hasDealerChipRack && mounted.scene.hasPlayerBetStacks,
      JSON.stringify(mounted.scene));
    check('딜러 외형은 기본 질감 + Dealer 코스튬으로 고정',
      mounted.dealerAppearance && mounted.dealerAppearance.costume === 'dealer'
        && mounted.dealerAppearance.texture === 'clay', JSON.stringify(mounted.dealerAppearance));
    const initialMatch = await page.evaluate(() => window.ChibieonRussianBlackjack.debug().match);
    check('매치 시작 시 1,000칩·최대 5판 초기화',
      initialMatch && initialMatch.round === 0 && initialMatch.maxRounds === 5 && initialMatch.bankroll === 1000,
      JSON.stringify(initialMatch));
    await page.locator('[data-rbj-action="bet-plus"]').click();
    check('베팅 금액을 50칩 단위로 조절', await page.locator('#rbj-bet-value').textContent() === '150');
    await page.locator('[data-rbj-action="bet-confirm"]').click();
    const firstBet = await page.evaluate(() => window.ChibieonRussianBlackjack.debug());
    check('베팅 확정 시 판돈 차감 후 첫 라운드 시작',
      firstBet.phase === 'squeeze' && firstBet.bet === 150 && firstBet.match.round === 1
        && firstBet.match.bankroll === 850 && firstBet.match.totalWagered === 150,
      JSON.stringify({phase:firstBet.phase,bet:firstBet.bet,match:firstBet.match}));

    const cardSurface = await page.evaluate(() => {
      const card = document.querySelector('#rbj-player-cards .rbj-card');
      const hand = document.getElementById('rbj-player-cards');
      const zone = document.querySelector('.rbj-player-zone');
      if (!card || !hand || !zone) return null;
      const style = getComputedStyle(card);
      const zoneStyle = getComputedStyle(zone);
      const rect = card.getBoundingClientRect();
      return {
        transform: style.transform,
        boxShadow: style.boxShadow,
        edgeBorder: style.border,
        handPerspective: getComputedStyle(hand).transform,
        playerZoneBackground: zoneStyle.backgroundColor,
        width: rect.width,
        height: rect.height,
        hasPhysicalTilt: style.transform !== 'none' && style.transform.includes('matrix'),
        hasContactShadows: style.boxShadow.split(',').length >= 4,
        hasTableTransparency: zoneStyle.backgroundColor === 'rgba(0, 0, 0, 0)'
      };
    });
    check('카드가 펠트 위에 놓인 듯한 원근·두께·접촉 그림자 적용',
      !!cardSurface && cardSurface.hasPhysicalTilt && cardSurface.hasContactShadows
        && cardSurface.hasTableTransparency, JSON.stringify(cardSurface));
    check('정식 게임 타이틀 표시', await page.locator('#rbj-game .rbj-header h1').textContent() === '치비언 러시안 블랙잭');
    await page.locator('[data-rbj-action="rules"]').click();
    check('룰 모달 열기', await page.locator('#rbj-rules-modal').evaluate((el) => el.classList.contains('open')));
    await page.locator('[data-rbj-action="rules-close"]').click();
    await page.locator('#rbj-heart-toggle').click();
    check('심장 박동 ON/OFF 토글 동작', await page.locator('#rbj-heart-toggle').evaluate((el) => el.classList.contains('is-off')));
    await page.locator('[data-rbj-action="quick-reveal"]').click();
    const afterReveal = await page.evaluate(() => window.ChibieonRussianBlackjack.debug().phase);
    check('비공개 카드 빠른 공개 후 플레이어 턴 또는 21 자동 스탠드', afterReveal === 'player' || afterReveal === 'final-choice', afterReveal);
    if (afterReveal === 'player') await page.locator('[data-rbj-action="stand"]').click();
    check('Stand 후 더블 업/강제 교환 최종 선택 단계', await page.evaluate(() => window.ChibieonRussianBlackjack.debug().phase === 'final-choice'));
    await page.locator('[data-rbj-action="double"]').click();
    const afterDouble = await page.evaluate(() => window.ChibieonRussianBlackjack.debug());
    check('더블 업을 선택하면 추가 베팅 차감 + 판돈 2배 + 카드 한 장',
      afterDouble.bet===300 && afterDouble.player.length===(afterDouble.burned?2:3) && afterDouble.doubleUsed
        && afterDouble.match.totalWagered===300 && afterDouble.match.bankroll===700
        && (afterDouble.phase==='dealer' || (afterDouble.phase==='result' && afterDouble.dealerHoleRevealed)),
      JSON.stringify(afterDouble));
    await page.waitForFunction(() => document.getElementById('rbj-result').classList.contains('open'), null, { timeout:90000 });
    const showdown = await page.evaluate(() => ({ phase:window.ChibieonRussianBlackjack.debug().phase, dealerHoleRevealed:window.ChibieonRussianBlackjack.debug().dealerHoleRevealed }));
    check('딜러 17+ 자동 진행 후 쇼다운·비공개 카드 공개', showdown.phase==='result' && showdown.dealerHoleRevealed, JSON.stringify(showdown));
    await page.locator('[data-rbj-action="next-round"]').click();
    await page.locator('[data-rbj-action="set-bet"][data-rbj-bet="100"]').click();
    await page.locator('[data-rbj-action="bet-confirm"]').click();
    await page.locator('[data-rbj-action="quick-reveal"]').click();
    const secondPhase = await page.evaluate(() => window.ChibieonRussianBlackjack.debug().phase);
    if (secondPhase === 'player') await page.locator('[data-rbj-action="stand"]').click();
    check('두 번째 판도 자동 21 처리 또는 Stand 이후 최종 선택 단계',
      await page.evaluate(() => window.ChibieonRussianBlackjack.debug().phase === 'final-choice'));
    await page.locator('[data-rbj-action="swap"]').click();
    check('강제 교환 단계에서 내 카드 선택 가능', await page.evaluate(() => window.ChibieonRussianBlackjack.debug().phase==='swap-select') && await page.locator('[data-rbj-player-card="0"]').count()===1);
    // read the phase in the same tick as the tap: on a slow machine the dealer's turn was over before a second call got there
    check('강제 교환 이후 딜러 진행 단계', await page.evaluate(() => {
      document.querySelector('[data-rbj-player-card="0"]').click();
      return window.ChibieonRussianBlackjack.debug().phase === 'dealer';
    }));
    const swapShowdown = await page.waitForFunction(() => document.getElementById('rbj-result').classList.contains('open'),
      null, { timeout:90000 }).then(() => true).catch(() => false);
    if (!swapShowdown) {
      const swapDiagnostic = await page.evaluate(() => ({
        game: window.ChibieonRussianBlackjack.debug(),
        resultClass: document.getElementById('rbj-result')?.className
      }));
      console.error('Russian Blackjack swap showdown diagnostic: ' + JSON.stringify({ swapDiagnostic, pageErrors: errors, consoleErrors }));
      throw new Error('Russian Blackjack did not finish the forced-swap showdown.');
    }
    check('두 번째 라운드 종료 후 매치가 2/5로 유지', await page.evaluate(() => {
      const d = window.ChibieonRussianBlackjack.debug();
      return d.match.round === 2 && !d.match.finished;
    }));
    // Play rounds 3–5 with minimum 50-chip bets to verify the hard five-round cap.
    for (let round = 3; round <= 5; round++) {
      await page.locator('#rbj-next-round').click();
      await page.locator('[data-rbj-action="set-bet"][data-rbj-bet="50"]').click();
      await page.locator('[data-rbj-action="bet-confirm"]').click();
      await page.locator('[data-rbj-action="quick-reveal"]').click();
      let phase = await page.evaluate(() => window.ChibieonRussianBlackjack.debug().phase);
      if (phase === 'player') {
        await page.locator('[data-rbj-action="stand"]').click();
        phase = await page.evaluate(() => window.ChibieonRussianBlackjack.debug().phase);
      }
      if (phase !== 'final-choice') {
        await page.waitForFunction(() => ['final-choice','dealer','result','match-result'].includes(window.ChibieonRussianBlackjack.debug().phase), null, {timeout:5000});
        phase = await page.evaluate(() => window.ChibieonRussianBlackjack.debug().phase);
      }
      if (phase === 'final-choice') {
        await page.locator('[data-rbj-action="swap"]').click();
        await page.locator('[data-rbj-player-card="0"]').click();
      }
      await page.waitForFunction(() => document.getElementById('rbj-result').classList.contains('open'), null, {timeout:25000});
    }
    // the last round shows its own result first; the match result opens from its button
    check('마지막 판도 그 판의 결과를 먼저 보여 주고 매치 결과 보기로 넘어감', await page.evaluate(() =>
      window.ChibieonRussianBlackjack.debug().phase === 'result' && document.getElementById('rbj-next-round').textContent.trim() === '매치 결과 보기'));
    await page.locator('#rbj-next-round').click();
    await page.waitForFunction(() => {
      const d = window.ChibieonRussianBlackjack.debug();
      return d && d.phase === 'match-result' && d.match.finished && d.match.round === 5
        && document.querySelector('#rbj-ranking .rk-form');
    }, null, {timeout:10000});
    const finalMatch = await page.evaluate(() => window.ChibieonRussianBlackjack.debug().match);
    check('5판 종료 시 매치 확정 및 최종 칩 기반 랭킹 입력창 표시',
      finalMatch.round === 5 && finalMatch.finished && finalMatch.rankingScore === finalMatch.bankroll + 1,
      JSON.stringify(finalMatch));
    await page.locator('#rbj-ranking [name=nick]').fill('LuckyTest'); await page.locator('#rbj-ranking [name=pin]').fill('1234'); await page.locator('#rbj-ranking [name=agree]').check();
    await page.locator('#rbj-ranking .rk-form button').click();
    await page.waitForFunction(() => document.querySelector('#rbj-ranking .rk-form') === null
      && document.querySelector('#rbj-ranking .rk-msg')?.textContent.includes('등록 완료'));
    check('블랙잭 전용 랭킹 API에 최종 보유 칩과 test namespace 전송',
      rankPosts.length === 1 && rankPosts[0].game === 'blackjack5'
        && rankPosts[0].ns === 'test' && rankPosts[0].score === finalMatch.bankroll + 1
        && rankPosts[0].name === 'LuckyTest',
      JSON.stringify(rankPosts));
    await page.locator('#rbj-result [data-rbj-action="exit"]').click();
    await page.waitForFunction(() => !document.getElementById('rbj-game').classList.contains('open'));
    const cleaned = await page.evaluate(() => ({ active:window.ChibieonRussianBlackjack.isActive(), bodyLocked:document.body.classList.contains('lp-on'), canvas:!!document.querySelector('#rbj-dealer-view canvas') }));
    check('나가기 → 미니게임 선택 화면 (사용자 요청 12-27)', await page.locator('#game-picker').evaluate((el) => el.classList.contains('open')));
    check('종료 시 게임 오버레이·3D 렌더러·본문 잠금 정상 정리', !cleaned.active && !cleaned.bodyLocked && !cleaned.canvas, JSON.stringify(cleaned));
    check('게임 플레이 중 페이지 JavaScript 오류 없음', errors.length===0, errors.join(' | '));
    await context.close();
    await sixBetButtons(browser, url);
  } finally { await browser.close(); server.close(); }
  if (failures.length) { console.error('❌ Russian Blackjack browser regression failed: ' + failures.length); process.exit(1); }
  console.log('✅ Russian Blackjack browser regression passed');
})().catch((error) => { console.error(error); process.exit(1); });
