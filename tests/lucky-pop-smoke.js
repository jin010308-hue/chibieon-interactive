#!/usr/bin/env node
// Guard for the Lucky Pop mini-game (test page only): scoring, combo tiers, trap clamp + combo reset,
// fever speed, end modal + saved best score, and a clean exit back to the normal view.
// Usage: node tests/lucky-pop-smoke.js [screenshotPrefix]   (exit 1 on failure)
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

    const before = await page.evaluate(() => ({ btn: getComputedStyle(document.getElementById('btn-games')).display !== 'none',
      turntable: state.turntableActive, bg: BG.mode, level: state.level }));
    check('테스트 페이지에 🎮 게임 버튼 표시 + 기본 레벨 99', before.btn && before.level === 99, before);
    const equippedLook = await page.evaluate(() => {
      const alternateTheme = COLOR_THEMES.find((t) => t.id !== 'original');
      if (alternateTheme) applyColorTheme(alternateTheme.id, true);
      setTexture('terrazzo', { silent: true });
      equipAccessory('kf94Mask');
      const outfit = COSTUMES[0];
      if (outfit) setCostume(outfit.id);
      return { theme: state.activeThemeId, texture: TEXTURE.mode, mask: accEquipped.face,
        costume: COS.active && COS.active.id, baseSnapshot: !!LP_BASE_CHARACTER_TEMPLATE };
    });
    check('두더지 고정 외형 회귀 조건: 다른 컬러·테라조·마스크·코스튬을 먼저 장착', equippedLook.baseSnapshot &&
      equippedLook.theme !== 'original' && equippedLook.texture === 'terrazzo' && equippedLook.mask === 'kf94Mask' && !!equippedLook.costume, equippedLook);

    // Leaving a game lands on the picker (user 12-27), so the menu is only needed from the lobby
    const toPicker = async () => { if (await page.evaluate(() => document.getElementById('game-picker').classList.contains('open'))) return; await page.click('#btn-group-play'); await page.click('#btn-games'); };
    await page.click('#btn-group-play'); await page.click('#btn-games');
    const picker = await page.evaluate(() => {
      const grid = document.querySelector('#game-picker .gp-grid'), cells = [...grid.children];
      const rects = cells.map((el) => { const r = el.getBoundingClientRect(); return { w: r.width, h: r.height }; });
      return { open: document.getElementById('game-picker').classList.contains('open'),
        items: [...document.querySelectorAll('#game-picker .gp-item')].map((b) => b.dataset.game).join(','),
        columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length, tiles: cells.length,
        square: rects.every((r) => Math.abs(r.w - r.h) <= 2), rects,
        blurbs: grid.querySelectorAll('small').length };
    });
    // User 12-21: tiles show icon + name only (no short description line).
    check('🎮 → 3×3 정사각형 모바일 타일(8개 게임 + 1개 준비 중, 설명 없음)', picker.open &&
      picker.items === 'pop,cup,card,link,hoop,pang,duel,russian-blackjack' &&
      picker.columns === 3 && picker.tiles === 9 && picker.square && picker.blurbs === 0, picker);
    await page.click('#game-picker .gp-item[data-game="pop"]');
    const beforeStart = await page.evaluate(() => ({ phase: LP.phase, time: LP.time, gate: document.getElementById('mini-start-gate').classList.contains('open'), targets: LP.targets.length }));
    await page.waitForTimeout(1200);
    const stillWaiting = await page.evaluate(() => ({ phase: LP.phase, time: LP.time, targets: LP.targets.length }));
    check('럭키 팝: 시작 버튼 전에는 60초·타깃 생성·카운트다운 모두 정지',
      beforeStart.phase === 'wait' && beforeStart.time === 60 && beforeStart.gate && beforeStart.targets === 0 &&
      stillWaiting.phase === 'wait' && stillWaiting.time === 60 && stillWaiting.targets === 0, { beforeStart, stillWaiting });
    await page.click('#mini-start-begin');
    const started = await page.evaluate(() => ({ time: LP.time, on: LP.on, phase: LP.phase, slots: LP.slots.length, stage: LP.stage.visible,
      overlay: document.getElementById('lucky-pop').classList.contains('open'),
      uiHidden: getComputedStyle(document.getElementById('top-controls')).visibility === 'hidden' }));
    check('럭키 팝: 1분(60초)', started.time === 60, started.time);
    check('게임 화면 열림: 9칸 무대 · 오버레이 · 기존 버튼 숨김', started.on && started.phase === 'ready' && started.slots === 9 && started.stage && started.overlay && started.uiHidden, started);

    const advanced = await page.evaluate(() => {
      LP.ready = 0.01; luckyPopFrame(0.05); // deterministic first frame after the Start tap
      for (let i = 0; i < 40 && LP.targets.filter((t) => !t.hit).length < 2; i++) luckyPopFrame(0.05);
      return { phase: LP.phase, targets: LP.targets.filter((t) => !t.hit).length, time: LP.time };
    });
    check('럭키 팝: 시작 버튼 후에만 카운트다운 → 플레이·타깃 생성', advanced.phase === 'play' && advanced.targets >= 2 && advanced.time < 60, advanced);
    const pools = await page.evaluate(() => {
      const liveMaterials = new Set(), liveGeometries = new Set(), maskGeometries = new Set(), costumeGeometries = new Set();
      characterRoot.traverse((o) => {
        if (!o.isMesh) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => { if (m) liveMaterials.add(m); });
        if (o.geometry) liveGeometries.add(o.geometry);
      });
      ACC_BY_ID.kf94Mask.group.traverse((o) => { if (o.isMesh && o.geometry) maskGeometries.add(o.geometry); });
      if (COS.active) Object.values(COS.active.parts).forEach((g) => g.traverse((o) => { if (o.isMesh && o.geometry) costumeGeometries.add(o.geometry); }));
      const moleMaterials = new Set(), moleGeometries = new Set();
      let moleMeshCount = 0;
      LP.pool.lucky[0].obj.traverse((o) => {
        if (!o.isMesh) return;
        moleMeshCount++;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => { if (m) moleMaterials.add(m); });
        if (o.geometry) moleGeometries.add(o.geometry);
      });
      return { minis: LP.pool.lucky.length, coins: LP.pool.bonus.length, bombs: LP.pool.trap.length,
        miniMeshes: moleMeshCount, sharesLiveMaterial: [...moleMaterials].some((m) => liveMaterials.has(m)),
        sharesLiveGeometry: [...moleGeometries].some((g) => liveGeometries.has(g)),
        includesMaskGeometry: [...moleGeometries].some((g) => maskGeometries.has(g)),
        includesCostumeGeometry: [...moleGeometries].some((g) => costumeGeometries.has(g)),
        sharesBaseMaterial: (() => { let same = false; LP_BASE_CHARACTER_TEMPLATE.traverse((o) => {
          if (!o.isMesh) return; const mats = Array.isArray(o.material) ? o.material : [o.material];
          if (mats.some((m) => moleMaterials.has(m))) same = true;
        }); return same; })()
      };
    });
    check('3D 타깃: 미니 치비언 5 · 코인 5 · 폭탄 5 (종류별 동시 여러 개), 미니는 보이는 메시만(≤60)', pools.minis === 5 && pools.coins === 5 && pools.bombs === 5 && pools.miniMeshes > 10 && pools.miniMeshes <= 60, pools);
    check('럭키 팝 두더지 외형 고정: 메인 캐릭터의 실시간 테마·질감 재질/지오메트리 미공유, 장착 마스크·코스튬 미포함, 기본형 템플릿 재질 사용',
      !pools.sharesLiveMaterial && !pools.sharesLiveGeometry && !pools.includesMaskGeometry && !pools.includesCostumeGeometry && pools.sharesBaseMaterial, pools);
    if (shot) { await page.waitForTimeout(250); await page.screenshot({ path: `${shot}-play.jpg`, type: 'jpeg', quality: 80 }); }

    // Real tap on a visible target goes through hit-testing (not just lpHit).
    const tapped = await page.evaluate(() => {
      const t = LP.targets.find((x) => !x.hit && x.age > 0.2) || LP.targets[0];
      const s = lpScreenOf(lpTargetCenter(t)), out = { x: s.x, y: s.y, type: t.type, score0: LP.score };
      // tap in the same tick: the targets run on real time, so on a slow machine they were gone before a second call arrived
      const el = document.elementFromPoint(s.x, s.y);
      out.inGame = !!(el && el.closest('#lucky-pop'));
      if (el) el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: s.x, clientY: s.y, pointerId: 1, isPrimary: true }));
      return out;
    });
    const afterTap = await page.evaluate(() => ({ score: LP.score, combo: LP.combo, hammer: LP.hammer.visible }));
    check('실제 탭으로 타깃 판정 + 뿅망치 휘두름', tapped.inGame && afterTap.hammer && (tapped.type === 'trap' ? afterTap.combo === 0 : afterTap.score > tapped.score0), { tapped, afterTap });

    const logic = await page.evaluate(() => {
      const mk = (type) => ({ type, hit: false, out: 0, slot: LP.slots[0], obj: new THREE.Group(), item: { busy: true } });
      LP.score = 0; LP.combo = 0; LP.maxCombo = 0;
      const gains = []; for (let i = 0; i < 16; i++) gains.push(lpHit(mk('lucky'), 10, 10));
      const tiers = [lpMultiplier(0), lpMultiplier(4), lpMultiplier(5), lpMultiplier(9), lpMultiplier(10), lpMultiplier(15), lpMultiplier(40)];
      const bonus = lpHit(mk('bonus'), 10, 10);                   // combo 17 -> 2.0x
      const comboBeforeTrap = LP.combo;
      LP.score = 100; const trap = lpHit(mk('trap'), 10, 10);
      return { gains, tiers, bonus, comboBeforeTrap, trap, scoreAfterTrap: LP.score, comboAfterTrap: LP.combo, maxCombo: LP.maxCombo };
    });
    check('점수: 일반 100 → 5연속부터 120, 10연속 150, 15연속 200', logic.gains[0] === 100 && logic.gains[3] === 100 && logic.gains[4] === 120 && logic.gains[9] === 150 && logic.gains[14] === 200, logic.gains);
    check('콤보 배율 1.0/1.0/1.2/1.2/1.5/2.0/2.0', JSON.stringify(logic.tiers) === '[1,1,1.2,1.2,1.5,2,2]', logic.tiers);
    check('보너스 250 × 2.0 = 500', logic.bonus === 500, logic.bonus);
    check('함정: -150, 점수 0 아래로 안 내려감, 콤보 0', logic.trap === -150 && logic.scoreAfterTrap === 0 && logic.comboAfterTrap === 0 && logic.maxCombo === 17, logic);

    const fever = await page.evaluate(() => {
      const base = lpSpeed(); LP.time = 5.01; luckyPopFrame(0.05);   // Advance one deterministic game frame; wall-clock waits are throttled in headless Chromium.
      return { base, fever: LP.fever, speed: lpSpeed(), cls: document.getElementById('lucky-pop').classList.contains('lp-fever') };
    });
    check('기본 속도 1.5배, 마지막 5초 피버는 그 위에 1.3배(=1.95) + 조명', fever.fever && Math.abs(fever.speed - 1.95) < 1e-9 && fever.base === 1.5 && fever.cls, fever);
    if (shot) await page.screenshot({ path: `${shot}-fever.jpg`, type: 'jpeg', quality: 80 });

    const ended = await page.evaluate(() => {
      LP.score = 4321; LP.maxCombo = 12; LP.time = 0.01;
      luckyPopFrame(0.05); // advance the final frame directly; headless RAF is intentionally throttled
      return { phase: LP.phase, modal: document.getElementById('lp-result').classList.contains('open'),
        final: document.getElementById('lp-final').textContent, combo: document.getElementById('lp-maxcombo').textContent, best: state.luckyPopBest };
    });
    check('60초 끝 → 결과 창(점수·최대 콤보·최고 점수)', ended.phase === 'end' && ended.modal && ended.final === '4,321' && ended.combo === '12' && ended.best === 4321, ended);
    if (shot) await page.screenshot({ path: `${shot}-result.jpg`, type: 'jpeg', quality: 80 });

    const stand = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done([pedestalGroup.visible, turntableGroup.position.y, LP_FLOOR_Y])))));
    const inGame = await stand();
    check('게임 중 단상 숨김 · 치비언이 게임 바닥에 섬 (구덩이를 뚫던 단상)', !inGame[0] && inGame[1] === inGame[2], inGame);
    await page.evaluate(() => document.getElementById('lp-close').click());
    const exited = await page.evaluate(() => ({ on: LP.on, stage: LP.stage.visible, overlay: document.getElementById('lucky-pop').classList.contains('open'),
      turntable: state.turntableActive, bg: BG.mode, ui: getComputedStyle(document.getElementById('top-controls')).visibility }));
    check('나가기: 무대·오버레이 닫힘, 회전·배경·버튼 원래대로', !exited.on && !exited.stage && !exited.overlay && exited.turntable === before.turntable && exited.bg === before.bg && exited.ui === 'visible', exited);
    const after = await stand();
    check('나가면 단상과 치비언 높이 원래대로', after[0] && after[1] === 0, after);

    // ---- Golden Cup Shuffle ----
    await toPicker(); await page.click('#game-picker .gp-item[data-game="cup"]'); await page.click('#mini-start-begin');
    const cs = await page.evaluate(() => {
      const step = (sec) => { for (let i = 0; i < sec / 0.05; i++) cupShuffleFrame(0.05); };
      const out = { on: CS.on, overlay: document.getElementById('cup-shuffle').classList.contains('open'), picker: document.getElementById('game-picker').classList.contains('open') };
      out.specs = [1, 2, 3, 4, 5].map((r) => { const s = csShuffleSpec(r); return [s.swaps, +(s.swaps * s.swapDur + s.feints * s.feintDur).toFixed(2), s.feints]; });
      out.speedUp = csShuffleSpec(1).swapDur / csShuffleSpec(2).swapDur;
      step(0.95); out.p1 = CS.phase; out.lockReveal = csPick(0);              // REVEAL: input locked
      step(1.25); out.p2 = CS.phase; out.lockShuffle = csPick(0);             // SHUFFLE: input locked
      step(6); out.p3 = CS.phase;
      // Slot tracking: the chip's slot follows every swap, so the cup under it is the one revealed.
      const truth = CS.chipSlotIndex; out.right = csPick(truth); out.score = CS.score; out.streak = CS.correctStreak;
      out.twice = csPick(truth);                                              // locked once picked
      step(2.2); out.round = CS.currentRound;
      step(0.95 + 1.25 + 6); const wrong = (CS.chipSlotIndex + 1) % 3; out.wrong = csPick(wrong); out.streak2 = CS.correctStreak;
      CS.currentRound = 5; step(2.2); out.p4 = CS.phase;
      out.modal = document.getElementById('cs-result').classList.contains('open'); out.final = document.getElementById('cs-final').textContent;
      document.getElementById('cs-close').click();
      out.closed = !CS.on && !CS.stage.visible && getComputedStyle(document.getElementById('top-controls')).visibility === 'visible';
      return out;
    });
    check('컵 셔플: 🎮에서 열림 · 고르기 창 닫힘', cs.on && cs.overlay && !cs.picker, cs);
    check('컵 셔플: 라운드마다 섞기 횟수·속도 1.5배, 3라운드부터 페인트, 2.5~4.0초',
      JSON.stringify(cs.specs.map((x) => x[0])) === '[5,8,11,17,25]' && Math.abs(cs.speedUp - 1.5) < 1e-9 && cs.specs.every((x) => x[1] >= 2.5 && x[1] <= 4.0) && cs.specs[4][1] === 4 && cs.specs[1][2] === 0 && cs.specs[2][2] === 1, cs.specs);
    check('컵 셔플: REVEAL·SHUFFLE 중 선택 잠금 → SELECT에서만', cs.p1 === 'REVEAL' && cs.lockReveal === null && cs.p2 === 'SHUFFLE' && cs.lockShuffle === null && cs.p3 === 'SELECT', cs);
    check('컵 셔플: 정답 +100×라운드 · 연속, 한 번 고르면 잠금, 다음 라운드', cs.right === true && cs.score === 100 && cs.streak === 1 && cs.twice === null && cs.round === 2, cs);
    check('컵 셔플: 오답 → 연속 0, 5라운드 후 결과 창 · 나가기 복구', cs.wrong === false && cs.streak2 === 0 && cs.p4 === 'SUMMARY' && cs.modal && cs.final === '1 / 5' && cs.closed, cs);
    const csb = await page.evaluate(() => {            // bonus rounds (user 12-16)
      const step = (sec) => { for (let i = 0; i < sec / 0.05; i++) cupShuffleFrame(0.05); };
      const toSelect = () => { for (let i = 0; i < 400 && CS.phase !== 'SELECT'; i++) cupShuffleFrame(0.05); };
      const o = {}; csStart(); document.getElementById('mini-start-begin').click();
      Object.assign(CS, { currentRound: 5, correctCount: 4, results: [true, true, true, true], phase: 'IDLE', t: 0 });   // 1-4 right, now round 5
      toSelect(); csPick(CS.chipSlotIndex); step(2.2); o.r6 = [CS.currentRound, CS.phase, document.getElementById('cs-round').textContent];
      toSelect(); o.spec6 = +(csShuffleSpec(5).swapDur / csShuffleSpec(6).swapDur).toFixed(6); csPick(CS.chipSlotIndex); step(2.2); o.r7 = CS.currentRound;
      toSelect(); csPick((CS.chipSlotIndex + 1) % 3); step(2.2);
      o.end = [CS.phase, document.getElementById('cs-final').textContent, RANK_UI.game, rankFmt('cup2', 7 * 100000 + CS.score)];
      csStart(); document.getElementById('mini-start-begin').click(); Object.assign(CS, { currentRound: 5, correctCount: 3, phase: 'IDLE', t: 0 }); /* one miss in 1-4 */ toSelect(); csPick(CS.chipSlotIndex); step(2.2);
      o.not5 = CS.phase; csExit();
      return o;
    });
    check('컵 셔플 보너스: 5/5면 6라운드(속도 계속 1.5배) → 맞히면 7 → 틀리면 끝, "7라운드 도달", 랭킹은 라운드·칩',
      JSON.stringify(csb.r6) === '[6,"IDLE","6★"]' && csb.spec6 === 1.5 && csb.r7 === 7 && csb.end[0] === 'SUMMARY' && csb.end[1] === '7라운드 도달!' && csb.end[2] === 'cup2'
      && /^7라운드 · /.test(csb.end[3]) && csb.not5 === 'SUMMARY', csb);

    // ---- Lucky Card Flip ----
    await toPicker(); await page.click('#game-picker .gp-item[data-game="card"]'); await page.click('#mini-start-begin');
    const cf = await page.evaluate(() => {
      const out = { on: CF.on, cards: document.querySelectorAll('#cf-grid .cf-card').length, time: CF.time };
      const em = document.querySelector('#cf-grid .cf-back .cf-emblem');
      out.emblem = !!em && getComputedStyle(em).backgroundImage.startsWith('url("data:image/png') && em.getBoundingClientRect().width > 20;
      const pairs = {}; CF.deck.forEach((c, i) => { (pairs[c.rank] = pairs[c.rank] || []).push(i); });
      const P = Object.values(pairs);
      out.ranks = P.every((p) => p.length === 2) && P.length === 6;
      const settle = () => { CF.wait = 0; cardFlipFrame(0); };
      out.first = cfFlip(P[0][0]); out.m1 = cfFlip(P[0][1]); out.locked = cfFlip(P[1][0]); settle();
      out.s1 = CF.score;
      out.miss = (cfFlip(P[1][0]), cfFlip(P[2][0])); settle(); out.s2 = CF.score; out.c2 = CF.combo;
      out.backDown = !CF.deck[P[1][0]].open && !cfCardEl(P[1][0]).classList.contains('flipped');
      CF.score = 0; settle();
      out.floor = (cfFlip(P[1][0]), cfFlip(P[2][0]), CF.score); settle();
      const gains = []; let prev = CF.score;
      P.slice(1).forEach((p) => { cfFlip(p[0]); cfFlip(p[1]); gains.push(CF.score - prev); prev = CF.score; settle(); });
      out.gains = gains; out.hand = CF_HANDS[CF.bestHand]; out.phase = CF.phase;
      out.modal = document.getElementById('cf-result').classList.contains('open');
      out.left = Math.ceil(CF.time); out.final = CF.score; out.aff = CF.affection;
      cfStart(16); document.getElementById('mini-start-begin').click(); out.c16 = document.querySelectorAll('#cf-grid .cf-card').length; out.t16 = CF.time;
      CF.time = 0.01; cardFlipFrame(0.05); out.timeout = CF.phase; out.timeoutTitle = document.getElementById('cf-title').textContent;
      document.getElementById('cf-replay').click(); document.getElementById('mini-start-begin').click(); out.replay = CF.phase === 'play' && CF.count === 16;
      cfExit(); out.closed = !CF.on && getComputedStyle(document.getElementById('top-controls')).visibility === 'visible';
      return out;
    });
    check('카드 뒷면: 뿅망치와 같은 치비언 얼굴 문양', cf.emblem, cf.emblem);
    check('카드 플립: 🎮에서 열림, 12장(6쌍)·35초', cf.on && cf.cards === 12 && cf.ranks && cf.time > 34 && cf.time <= 35, cf);
    check('카드 플립: 매칭 +120, 두 장 열린 동안 잠금', cf.first === 'open' && cf.m1 === 'match' && cf.locked === null && cf.s1 === 120, cf);
    check('카드 플립: 오답 -20 · 콤보 0 · 카드 다시 덮임, 점수 0 아래로 안 내려감', cf.miss === 'miss' && cf.s2 === 100 && cf.c2 === 0 && cf.backDown && cf.floor === 0, cf);
    check('카드 플립: 콤보 가산 120/180/210/240/270(+시간 보너스) · 로열 플러시', JSON.stringify(cf.gains) === '[120,180,210,240,270]'
      && cf.final === 1020 + cf.left * 15 && cf.hand === 'ROYAL FLUSH' && cf.phase === 'end' && cf.modal, cf);
    check('카드 플립: 친밀도 = 10점당 1 + 올클리어 25 (최대 250)', cf.aff === Math.min(250, Math.floor(cf.final / 10) + 25), cf);
    check('카드 플립: 16장·45초, 시간 종료 → 결과, 다시 하기·나가기', cf.c16 === 16 && cf.t16 === 45 && cf.timeout === 'end' && cf.timeoutTitle === '시간 종료!' && cf.replay && cf.closed, cf);

    // ---- Point Duel (simplified baccarat) ----
    await toPicker(); await page.click('#game-picker .gp-item[data-game="duel"]'); await page.click('#mini-start-begin');
    const bc = await page.evaluate(() => {
      const out = { on: BC.on, overlay: document.getElementById('baccarat').classList.contains('open') };
      out.table = { full: document.getElementById('bc-view').clientHeight === document.getElementById('bc-table').clientHeight, canvas: !!document.querySelector('#bc-view canvas'), ...BC.table.debug() };
      const pt = (x, y) => bcPoint({ label: x }, { label: y });
      out.points = [pt('7', '8'), pt('9', '6'), pt('A', '9'), pt('K', 'Q'), pt('10', '5'), pt('2', '3')];
      const rounds = [{ p: ['7', '8'], b: ['2', '2'] }, { p: ['9', 'K'], b: ['3', '4'] }, { p: ['5', '5'], b: ['K', '10'] },
        { p: ['5', '5'], b: ['9', '9'] }, { p: ['J', '4'], b: ['2', '2'] }];
      rounds[2] = { p: ['4', '4'], b: ['5', '3'] };                          // tie: 8 vs 8
      rounds[3] = { p: ['2', '2'], b: ['9', '9'] };                          // loss: 4 vs 8
      const run = () => { for (let i = 0; i < 80 && BC.phase !== 'ready' && BC.phase !== 'summary'; i++) { if (BC.phase === 'squeeze') bcOpenLast(); bcFrame(0.25); } };
      let payload = null; window.onBattleComplete = (x) => { payload = x; };
      out.rows = [];
      out.noPick = bcDraw(rounds[0]);                                         // no bet yet -> locked
      out.drawLockedNoPick = document.getElementById('bc-draw').disabled;
      const picks = ['player', 'banker', 'tie', 'banker', 'player'];
      rounds.forEach((r, i) => {
        const dealt = bcDraw(r, picks[i]);
        if (i === 0) {
          out.lockedDuring = bcDraw(r); out.drawDisabled = document.getElementById('bc-draw').disabled;
          for (let n = 0; n < 40 && BC.phase === 'reveal'; n++) bcFrame(0.25);
          const d = BC.table.debug(); out.held = [BC.phase, d.held, d.cards.p.map((c) => c.open), d.cards.b.map((c) => c.open), document.getElementById('bc-ppt').textContent, document.getElementById('bc-bpt').textContent];
          for (let n = 0; n < 60; n++) bcFrame(0.25); out.waits = BC.phase;      // no clock: the last card waits for the finger
          const box = document.getElementById('bc-free').getBoundingClientRect(), x = box.left + box.width / 2, y = box.bottom - 60, t = document.getElementById('bc-table');
          const send = (type, dy) => t.dispatchEvent(new PointerEvent(type, { pointerId: 7, clientX: x, clientY: y - dy, bubbles: true }));
          send('pointerdown', 0); send('pointermove', BC.table.cardWidth() * 0.5); send('pointerup', BC.table.cardWidth() * 0.5); out.peek = BC.phase;   // a peek closes again
          send('pointerdown', 0); send('pointermove', BC.table.cardWidth() * 1.2); out.pushed = BC.phase;
          BC.table.update = () => {};   // the rest is about rules: hundreds of software-drawn frames in one go cost the page its graphics
        }
        run(); out.rows.push([dealt.pp, dealt.bp, dealt.result, dealt.bet, dealt.gain, BC.streak]);
      });
      out.score = BC.score; out.wins = BC.wins; out.hits = BC.hits; out.maxStreak = BC.maxStreak; out.phase = BC.phase; out.aff = BC.affection; out.payload = payload;
      out.modal = document.getElementById('bc-result').classList.contains('open'); out.final = document.getElementById('bc-final').textContent;
      document.getElementById('bc-replay').click(); document.getElementById('mini-start-begin').click(); out.replay = BC.phase === 'ready' && BC.round === 1 && BC.score === 500;
      bcExit(); out.closed = !BC.on && !BC.table && !document.querySelector('#bc-view canvas') && getComputedStyle(document.getElementById('top-controls')).visibility === 'visible';
      return out;
    });
    check('포인트 배틀: 화면을 채운 3D 테이블, 딜러 유니폼', bc.table.full && bc.table.canvas && bc.table.dealer.costume === 'dealer' && bc.table.dealer.texture === 'clay', bc.table);
    check('포인트 배틀: 세 장은 딜러가, 건 쪽의 마지막 장은 내가 연다 · 그때까지의 점수만 보임', JSON.stringify(bc.held) === '["squeeze",true,[true,false],[true,true],"플레이어 7점","뱅커 4점"]' && bc.waits === 'squeeze', [bc.held, bc.waits]);
    check('포인트 배틀: 살짝 밀면 다시 덮이고, 끝까지 밀면 열림', bc.peek === 'squeeze' && bc.pushed === 'open', [bc.peek, bc.pushed]);
    check('포인트 배틀: 🎮에서 열림 · 카드 점수(A=1, 10/J/Q/K=0, 합의 일의 자리)', bc.on && bc.overlay && JSON.stringify(bc.points) === '[5,5,0,0,5,5]', bc);
    check('포인트 배틀: 베팅 전·뽑는 동안 잠금 · 500점으로 시작',
      bc.noPick === null && bc.drawLockedNoPick && bc.lockedDuring === null && bc.drawDisabled, bc);
    check('포인트 배틀: 베팅 적중 +100·+95·+400(연속 적중 ×25), 빗나가면 -100, 타이면 플레이어·뱅커 베팅 무승부',
      JSON.stringify(bc.rows) === '[[5,4,"win",100,125,1],[9,7,"win",0,-100,0],[8,8,"tie",400,425,1],[4,8,"lose",95,145,2],[4,4,"tie",0,0,2]]' && bc.hits === 3, bc.rows);
    check('포인트 배틀: 5라운드 후 정산(3번 이상 적중하면 친밀도 +25) · onBattleComplete · 다시 하기 · 나가기',
      bc.score === 1095 && bc.wins === 2 && bc.phase === 'summary' && bc.aff === 134 && bc.modal && bc.payload && bc.payload.score === 1095
      && bc.payload.maxCombo === 2 && bc.payload.affectionGain === 134 && bc.payload.coinGain === 43 && bc.replay && bc.closed, bc);
    const bcb = await page.evaluate(() => {            // bonus rounds (user 12-16)
      const run = () => { for (let i = 0; i < 80 && BC.phase !== 'ready' && BC.phase !== 'summary'; i++) { if (BC.phase === 'squeeze') bcOpenLast(); bcFrame(0.25); } };
      const win = { p: ['9', 'K'], b: ['2', '2'] }, o = { rounds: [] };
      bcStart(); BC.table.update = () => {}; document.getElementById('mini-start-begin').click();
      for (let i = 0; i < 7; i++) { bcDraw(win, 'player'); run(); o.rounds.push([BC.round, BC.phase]); }
      o.hud = document.getElementById('bc-round').textContent;
      bcDraw(win, 'banker'); run(); o.end = [BC.phase, BC.round, document.getElementById('bc-hits').textContent];
      bcStart(); document.getElementById('mini-start-begin').click(); const tie = { p: ['4', '4'], b: ['5', '3'] };
      for (let i = 0; i < 4; i++) { bcDraw(win, 'player'); run(); }
      bcDraw(tie, 'player'); run(); o.push = [BC.phase, BC.round];
      bcExit(); return o;
    });
    check('포인트 배틀 보너스: 5번 모두 적중 → 6·7·8…라운드 계속, 빗나가면 끝, 타이 무승부는 적중 아님',
      JSON.stringify(bcb.rounds.map((r) => r[0])) === '[2,3,4,5,6,7,8]' && bcb.hud === '8★' && JSON.stringify(bcb.end) === '["summary",8,"7/8"]' && JSON.stringify(bcb.push) === '["summary",5]', bcb);

    // ---- Golden Ball Hoop ----
    await toPicker(); await page.click('#game-picker .gp-item[data-game="hoop"]'); await page.click('#mini-start-begin');
    const hp = await page.evaluate(() => {
      const out = { on: HP.on, overlay: document.getElementById('hoop').classList.contains('open'), time: HP.time };
      out.pts = [hpGoalPoints(true, 1), hpGoalPoints(false, 1), hpGoalPoints(true, 2), hpGoalPoints(true, 3), hpGoalPoints(false, 3)];
      let netMax = 0; const land = () => { for (let i = 0; i < 2000 && HP.ball.fly; i++) { hpStep(1 / 120); netMax = Math.max(netMax, HP.net); } };
      const swish = () => { const ok = hpShoot(hpAimFor(HP.hoopX, HP_HOOP_Y - 120)); const again = hpShoot(hpAimFor(HP.hoopX, HP_HOOP_Y - 120)); land(); return [ok, again]; };
      { // motion extras: spin, trail, rim spring on a rim hit, net wave on a goal (user 12-16)
        hpShoot(hpAimFor(HP.hoopX + 30, HP_HOOP_Y - 120)); for (let i = 0; i < 6; i++) hoopFrame(1 / 30);
        out.fx = { spin: HP.ball.spin !== 0, rot: HP.ball.rot !== 0, trail: HP.trail.length };
        let rimMax = 0; for (let i = 0; i < 2000 && HP.ball.fly; i++) { hpStep(1 / 120); rimMax = Math.max(rimMax, Math.abs(HP.rimY)); }
        out.fx.rimHit = HP.ball.rim || rimMax > 0; out.fx.rimMax = rimMax;
        for (let i = 0; i < 400; i++) hpStep(1 / 120); out.fx.rimRest = Math.abs(HP.rimY) < 0.05;
        Object.assign(HP, { score: 0, combo: 0, bestCombo: 0, misses: 0, net: 0 }); hpResetBall(); HP.trail = [];
      }
      out.s1 = swish(); out.r1 = [HP.score, HP.combo]; out.net = netMax > 0.9;
      swish(); out.r2 = [HP.score, HP.combo];
      swish(); out.r3 = [HP.score, HP.combo, document.getElementById('hp-zone').dataset.zone];
      hpShoot({ vx: -40, vy: -300 }); land(); out.miss = [HP.score, HP.combo, HP.misses];
      const x0 = HP.hoopX; for (let i = 0; i < 60; i++) hpStep(1 / 60); out.still = HP.hoopX === x0;
      HP.time = HP_SEC - 15.1; for (let i = 0; i < 60; i++) hpStep(1 / 60); out.moved = HP.hoopX !== x0;
      let payload = null; window.onHoopComplete = (x) => { payload = x; };
      HP.time = 0.01; hoopFrame(0.05);
      out.phase = HP.phase; out.aff = HP.affection; out.payload = payload; out.modal = document.getElementById('hp-result').classList.contains('open');
      document.getElementById('hp-replay').click(); document.getElementById('mini-start-begin').click(); out.replay = HP.phase === 'play' && HP.score === 0 && HP.time === HP_SEC;
      { // buzzer beater: in the air at 0 s = live; goal = normal points + 300; miss, held ball and an already scored ball add nothing
        const open = () => document.getElementById('hp-result').classList.contains('open'), again = () => { hpExit(); hpStart(); document.getElementById('mini-start-begin').click(); };
        const run = () => { let n = 0; while (HP.phase === 'buzzer' && n++ < 2000) hoopFrame(1 / 60); return n / 60; };
        const row = () => !document.getElementById('hp-buzzer').hidden;
        const good = () => {   // lead the sliding hoop: be over it when the ball comes back down to the rim
          const v = hpAimFor(HP.hoopX, HP_HOOP_Y - 120), fall = -v.vy / HP_G + Math.sqrt(240 / HP_G), slide = hpMoving() ? HP.hoopV || HP_HOOP_SPEED : 0;
          return { vx: (HP.hoopX + slide * fall - HP.ball.x) / fall, vy: v.vy };
        };
        HP.time = 0.5; hpShoot(good()); for (let i = 0; i < 40; i++) hoopFrame(1 / 60);
        const b = { mid: [HP.phase, HP.score, open(), HP.time], relock: hpShoot(good()) }; b.wait = run();
        b.hit = [HP.phase, HP.score, HP.buzzer, HP.affection, payload.score, payload.buzzerBonus, document.getElementById('hp-final').textContent, row(), open()];
        again(); HP.combo = 2; HP.time = 0.5; hpShoot(good()); for (let i = 0; i < 40; i++) hoopFrame(1 / 60); run(); b.hot = HP.score;
        again(); b.reset = [HP.buzzer, HP.time]; HP.time = 0.2; hpShoot({ vx: -40, vy: -300 }); for (let i = 0; i < 15; i++) hoopFrame(1 / 60); b.missLive = HP.phase; run(); b.miss = [HP.phase, HP.score, HP.buzzer, row(), open()];
        again(); HP.time = 0.02; HP.drag = { sx: HP.ball.x, sy: HP.ball.y, cx: HP.ball.x, cy: HP.ball.y + 150 }; hoopFrame(0.05); b.held = [HP.phase, HP.score, HP.drag];
        again(); hpShoot(good()); while (!HP.ball.scored) hpStep(1 / 120); HP.time = 0.005; hoopFrame(0.02); b.scoredBefore = [HP.phase, HP.score, HP.buzzer];
        again(); HP.time = 1.2; hpShoot(good()); hoopFrame(0.25); while (HP.phase === 'play') hoopFrame(0.25); while (HP.phase === 'buzzer') hoopFrame(0.25); b.slow = [HP.score, HP.buzzer];   // 4 fps
        out.buzz = b;
      }
      hpExit(); out.closed = !HP.on && getComputedStyle(document.getElementById('top-controls')).visibility === 'visible';
      return out;
    });
    check('농구 모션: 회전·골드 트레일, 림 반동 후 원위치, 골인 시 네트 출렁임', hp.fx.spin && hp.fx.rot && hp.fx.trail > 3 && hp.fx.rimMax > 0 && hp.fx.rimMax <= 7 && hp.fx.rimRest && hp.net, hp.fx);
    check('농구: 🎮에서 열림, 60초', hp.on && hp.overlay && hp.time > 59 && hp.time <= 60, hp);
    check('농구: 점수 일반 100 · 스위시 160 · 연속 골 ×30(2번째부터) · 3연속부터 1.5배', JSON.stringify(hp.pts) === '[160,100,220,375,285]', hp.pts);
    check('농구: 실제 궤적 스위시 3연속 160 → 380 → 755 + HOT GOLDEN, 날아가는 중 재발사 잠금',
      hp.s1[0] === true && hp.s1[1] === false && JSON.stringify(hp.r1) === '[160,1]' && JSON.stringify(hp.r2) === '[380,2]' && JSON.stringify(hp.r3) === '[755,3,"hot"]', hp);
    check('농구: 빗나가면 연속 골 0, 15초 전엔 골대 고정 → 15초 지나면 이동', JSON.stringify(hp.miss) === '[755,0,1]' && hp.still && hp.moved, hp);
    const bz = hp.buzz;
    check('농구 버저비터: 0초에 떠 있는 공은 결과 창 전에 기다림, 새 슛은 잠김', JSON.stringify(bz.mid) === '["buzzer",0,false,0]' && bz.relock === false && bz.wait < 4, bz);
    check('농구 버저비터: 골 점수 + 300이 결과·친밀도·콜백에 반영, 3연속이면 1.5배 골 + 300', JSON.stringify(bz.hit) === '["end",460,300,23,460,300,"460",true,true]' && bz.hot === 675, bz);
    check('농구 버저비터: 빗나감·당기던 공·이미 들어간 공은 보너스 없음, 다시 하면 초기화', JSON.stringify(bz.reset) === '[0,60]' && bz.missLive === 'buzzer' && JSON.stringify(bz.miss) === '["end",0,0,false,true]' &&
      JSON.stringify(bz.held) === '["end",0,null]' && JSON.stringify(bz.scoredBefore) === '["end",160,0]' && JSON.stringify(bz.slow) === '[460,300]', bz);
    check('농구: 끝 → 결과 창, 친밀도 = 100점당 1% + 3연속 +5%, onHoopComplete · 다시 하기 · 나가기',
      hp.phase === 'end' && hp.modal && hp.aff === 62 && hp.payload && hp.payload.score === 755 && hp.payload.bestCombo === 3 && hp.payload.affectionGain === 62 && hp.payload.coinGain === 30 && hp.replay && hp.closed, hp);

    // Full-screen court (user 12-26): on every screen the canvas covers all of it, board and ball are clear of the HUD, a thumb has room to
    // pull far enough for the rim, a tap lands where the finger is, and the 3D scene behind it rests.
    const fits = [];
    await page.evaluate(() => { hpStart(); document.getElementById('mini-start-begin').click(); });
    for (const [w, h] of [[390, 844], [360, 640], [375, 553], [412, 915], [844, 390], [667, 375], [820, 1180], [1280, 800]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForFunction(([a, b]) => HP.view.w === a && HP.view.h === b && HoopCourt.ready && !/[1-9]/.test(document.getElementById('hp-court-wrap').style.transform.replace(/3d/, '')), [w, h], { timeout: 20000 });
      fits.push(await page.evaluate(() => {
        const r = document.getElementById('hp-court').getBoundingClientRect(), hud = document.getElementById('hp-hud').getBoundingClientRect(), v = HP.view;
        const board = [hpToScreen(95 - 74, HP_HOOP_Y - 88), hpToScreen(HP_W - 95 + 74, HP_HOOP_Y - 88)], ball = hpToScreen(HP.ball.x, HP.ball.y);
        const need = Math.sqrt(2 * HP_G * (HP_START.y - HP_HOOP_Y + 40)) / HP_PULL * v.s;                 // px of pull that lifts the ball over the rim
        const p = hpPointer({ clientX: ball.x, clientY: ball.y }), f = renderer.info.render.frame;
        return { size: [innerWidth, innerHeight], full: r.left === 0 && r.top === 0 && r.width === innerWidth && r.height === innerHeight,
          board: board.every((q) => q.y > hud.bottom || q.x > hud.right) && board[0].x >= 0 && board[1].x <= innerWidth, pull: innerHeight - ball.y - need, tap: Math.hypot(p.x - HP.ball.x, p.y - HP.ball.y) < 0.01,
          fans: HoopCourt.fans, frame: f };
      }));
    }
    const rest = await page.evaluate(async () => { const f = renderer.info.render.frame, c = HP.clock; while (HP.clock < c + 0.5) await new Promise(requestAnimationFrame); const o = { still: renderer.info.render.frame === f, dealer: MINI_DEALER.on }; hpExit(); return o; });
    await page.setViewportSize({ width: 390, height: 844 });
    check('농구 전체 화면: 8가지 화면 크기에서 꽉 차고, 백보드·공이 보이고, 당길 자리가 충분', fits.every((f) => f.full && f.board && f.pull > 8 && f.tap && f.fans > 60), fits);
    check('농구: 딜러 없음, 뒤의 3D 화면은 쉼', rest.still && !rest.dealer, rest);

    // ?test=1 never writes progress (by design), so check the saved field on the normal URL.
    const base = `http://127.0.0.1:${server.address().port}/`;
    await page.goto(base);
    await page.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
    const saved = await page.evaluate(() => { state.luckyPopBest = 4321; saveProgress();
      const raw = JSON.parse(localStorage.getItem('chibion-progress-v1') || '{}');
      return { best: raw.luckyPopBest, format: raw.format, version: raw.version, btn: getComputedStyle(document.getElementById('btn-games')).display }; });
    await page.reload();
    await page.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
    const reloaded = await page.evaluate(() => state.luckyPopBest);
    check('일반 주소: 최고 점수 저장(새 필드만, format/version 그대로) → 새로고침 후 유지', saved.best === 4321 && saved.format === 'chibion-progress' && saved.version === 1 && reloaded === 4321, { saved, reloaded });
    check('일반 주소(본 서버)에도 🎮 게임 버튼 보임 (사용자 결정 12-16 공개)', saved.btn !== 'none', saved.btn);
    check('페이지 JS 오류 없음', errors.length === 0, errors);
  } finally {
    await browser.close(); server.close();
  }
  console.log(failed ? `❌ ${failed} failed` : '✅ lucky pop guard passed');
  process.exitCode = failed ? 1 : 0;
})().catch((e) => { console.error(e); server.close(); process.exitCode = 1; });
