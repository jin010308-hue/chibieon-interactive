#!/usr/bin/env node
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const THREE_LOCAL = path.join(ROOT, 'node_modules/three/build/three.min.js');
const failures = [];
function check(name, ok, detail = '') { console.log((ok ? '✅ ' : '❌ ') + name + (detail ? ' — ' + detail : '')); if (!ok) failures.push(name); }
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
(async () => {
  if (!fs.existsSync(THREE_LOCAL)) throw new Error('Three.js dependency is missing; run npm install first.');
  const server = await serve();
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const context = await browser.newContext({ viewport: { width:390, height:844 }, hasTouch:true });
    const page = await context.newPage();
    const errors = [];
    const consoleErrors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
    await page.route('**/three.min.js', (route) => route.fulfill({ body:fs.readFileSync(THREE_LOCAL), contentType:'application/javascript' }));
    const url = 'http://127.0.0.1:' + server.address().port + '/?test=1';
    await page.goto(url, { waitUntil:'load' });
    await page.waitForFunction(() => typeof state !== 'undefined' && typeof renderer !== 'undefined' && renderer.info.render.frame > 5, null, { timeout:20000 });
    await page.locator('#btn-games').click();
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
      const table = document.querySelector('.rbj-table').getBoundingClientRect();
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
    check('1인칭 블랙잭 화면과 딜러 3D 캔버스 마운트', mounted.canvas && mounted.active && mounted.phase === 'squeeze', JSON.stringify(mounted));
    check('시점 카메라 FOV 및 풀블리드 테이블 프레이밍', mounted.scene && mounted.scene.cameraFov === 36 && mounted.fullBleed, JSON.stringify({fov:mounted.scene && mounted.scene.cameraFov,fullBleed:mounted.fullBleed}));
    check('3D 펠트·패딩 레일·목재 프레임·카드 슈·딜러 칩 랙·플레이어 베팅 칩 구성',
      mounted.scene && mounted.scene.tableMeshCount > 35 && mounted.scene.hasFelt && mounted.scene.hasLeatherRail
        && mounted.scene.hasWoodApron && mounted.scene.hasCardShoe && mounted.scene.hasDiscardTray
        && mounted.scene.hasDealerChipRack && mounted.scene.hasPlayerBetStacks,
      JSON.stringify(mounted.scene));
    check('딜러 외형은 기본 질감 + Dealer 코스튬으로 고정',
      mounted.dealerAppearance && mounted.dealerAppearance.costume === 'dealer'
        && mounted.dealerAppearance.texture === 'clay', JSON.stringify(mounted.dealerAppearance));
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
    check('정식 게임 타이틀 표시', await page.locator('.rbj-header h1').textContent() === '치비언 러시안 블랙잭');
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
    check('더블 업을 선택하면 판돈 2배 + 카드 한 장 (딜러가 이미 쇼다운을 마친 상태 포함)',
      afterDouble.bet===200 && afterDouble.player.length===3 && afterDouble.doubleUsed
        && (afterDouble.phase==='dealer' || (afterDouble.phase==='result' && afterDouble.dealerHoleRevealed)),
      JSON.stringify(afterDouble));
    await page.waitForFunction(() => document.getElementById('rbj-result').classList.contains('open'), null, { timeout:12000 });
    const showdown = await page.evaluate(() => ({ phase:window.ChibieonRussianBlackjack.debug().phase, dealerHoleRevealed:window.ChibieonRussianBlackjack.debug().dealerHoleRevealed }));
    check('딜러 17+ 자동 진행 후 쇼다운·비공개 카드 공개', showdown.phase==='result' && showdown.dealerHoleRevealed, JSON.stringify(showdown));
    await page.locator('[data-rbj-action="replay"]').click();
    await page.locator('[data-rbj-action="quick-reveal"]').click();
    const secondPhase = await page.evaluate(() => window.ChibieonRussianBlackjack.debug().phase);
    if (secondPhase === 'player') await page.locator('[data-rbj-action="stand"]').click();
    check('두 번째 판도 자동 21 처리 또는 Stand 이후 최종 선택 단계',
      await page.evaluate(() => window.ChibieonRussianBlackjack.debug().phase === 'final-choice'));
    await page.locator('[data-rbj-action="swap"]').click();
    check('강제 교환 단계에서 내 카드 선택 가능', await page.evaluate(() => window.ChibieonRussianBlackjack.debug().phase==='swap-select') && await page.locator('[data-rbj-player-card="0"]').count()===1);
    await page.locator('[data-rbj-player-card="0"]').click();
    check('강제 교환 이후 딜러 진행 단계', await page.evaluate(() => window.ChibieonRussianBlackjack.debug().phase==='dealer'));
    const swapShowdown = await page.waitForFunction(() => document.getElementById('rbj-result').classList.contains('open'),
      null, { timeout:25000 }).then(() => true).catch(() => false);
    if (!swapShowdown) {
      const swapDiagnostic = await page.evaluate(() => ({
        game: window.ChibieonRussianBlackjack.debug(),
        resultClass: document.getElementById('rbj-result')?.className
      }));
      console.error('Russian Blackjack swap showdown diagnostic: ' + JSON.stringify({ swapDiagnostic, pageErrors: errors, consoleErrors }));
      throw new Error('Russian Blackjack did not finish the forced-swap showdown.');
    }
    await page.locator('#rbj-result [data-rbj-action="exit"]').click();
    await page.waitForFunction(() => !document.getElementById('rbj-game').classList.contains('open'));
    const cleaned = await page.evaluate(() => ({ active:window.ChibieonRussianBlackjack.isActive(), bodyLocked:document.body.classList.contains('lp-on'), canvas:!!document.querySelector('#rbj-dealer-view canvas') }));
    check('종료 시 게임 오버레이·3D 렌더러·본문 잠금 정상 정리', !cleaned.active && !cleaned.bodyLocked && !cleaned.canvas, JSON.stringify(cleaned));
    check('게임 플레이 중 페이지 JavaScript 오류 없음', errors.length===0, errors.join(' | '));
    await context.close();
  } finally { await browser.close(); server.close(); }
  if (failures.length) { console.error('❌ Russian Blackjack browser regression failed: ' + failures.length); process.exit(1); }
  console.log('✅ Russian Blackjack browser regression passed');
})().catch((error) => { console.error(error); process.exit(1); });
