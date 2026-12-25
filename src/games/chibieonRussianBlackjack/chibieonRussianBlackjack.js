(function (root) {
  'use strict';

  const Engine = root.ChibieonRussianBlackjackEngine;
  const Heartbeat = root.ChibieonHeartbeatAudio;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const $ = (id) => document.getElementById(id);

  let active = false;
  let bridge = null;
  let game = null;
  let dealer = null;
  let dealerScene = null;
  let dealerCamera = null;
  let dealerRenderer = null;
  let dealerHead = null;   // top and bottom of the head in table space
  let dealerView = null;   // { zoom, x, y } drawn now, easing to dealerTarget
  let dealerTarget = null;
  let resizeObserver = null;
  let heartbeat = null;
  let listeners = [];
  let pointer = null;
  let squeeze = null;
  let elapsed = 0;
  let shadowTick = 0;
  let dealerMotion = { mood: 'idle', moodTime: 0, focus: 'player', focusTime: 0, dealPulse: 0 };
  let tableWorld = null;
  let sweatDrop = null;
  let dealerArmBase = null;
  let tableSceneReport = null;
  let match = null;
  const MATCH_START_STACK = 1000;
  const MATCH_MIN_BET = 50;
  const MATCH_BET_STEP = 50;
  const DEALER_Y = 0.12; // the legs are behind the table, the hands at its edge



  function on(target, type, handler, options) {
    target.addEventListener(type, handler, options);
    listeners.push(() => target.removeEventListener(type, handler, options));
  }

  // Sparks, coins and shake of the other mini-games (game-effects.js); the game works without them.
  function fx(from, power, to) {
    const E = root.GameEffects, el = typeof from === 'string' ? document.querySelector(from) : from;
    if (!E || !el) return;
    const r = el.getBoundingClientRect(); if (!r.width) return;
    E.burst(r.left + r.width / 2, r.top + r.height / 2, power, to ? document.querySelector(to) : null);
    E.shake(0.12 + power * 0.1);
  }

  function fmtTime(value) {
    const n = Math.max(0, Math.ceil(value));
    return String(n).padStart(2, '0');
  }

  function makeCardFace(card) {
    const red = card.color === 'red' ? ' is-red' : '';
    return '<span class="rbj-card-corner' + red + '">' + card.rank + '<b>' + card.suit + '</b></span>' +
      '<span class="rbj-card-center' + red + '">' + card.suit + '</span>' +
      '<span class="rbj-card-corner rbj-card-corner-bottom' + red + '">' + card.rank + '<b>' + card.suit + '</b></span>';
  }

  function cardHtml(card, hidden, side, index, isSelectable) {
    // Tiny per-card variations keep the hand from looking like a row of floating UI buttons.
    const tilt = ((index % 3) - 1) * (side === 'dealer' ? 1.15 : 1.55);
    const lift = (index % 2) * 0.8;
    const physicalStyle = '--card-tilt:' + tilt.toFixed(2) + 'deg;--card-lift:' + lift.toFixed(2) + 'px';
    if (hidden) {
      const p = squeeze && squeeze.side === side ? squeeze.progress : 0;
      const progressStyle = '--peel:' + p.toFixed(3) + ';' + physicalStyle;
      return '<div class="rbj-card rbj-hole ' + (side === 'player' ? 'rbj-hole-player' : 'rbj-hole-dealer') +
        '" data-rbj-hole="' + side + '" data-rbj-card-index="' + index + '" style="' + progressStyle + '" role="button" tabindex="' +
        (side === 'player' ? '0' : '-1') + '" aria-label="' + (side === 'player' ? '내 비공개 카드 쪼기' : '딜러 비공개 카드') + '">' +
        '<div class="rbj-card-front">' + makeCardFace(card) + '</div>' +
        '<div class="rbj-card-cover"><span class="rbj-card-logo">CHIBION</span><b>♛</b><small>LUCKY TABLE</small></div>' +
        (side === 'player' ? '<span class="rbj-peel-hint">쪼기</span>' : '') + '</div>';
    }
    const selected = game && game.phase === 'swap-select' && side === 'player' && game.selectedSwap === index;
    const clickAttr = isSelectable ? ' data-rbj-player-card="' + index + '" role="button" tabindex="0"' : '';
    return '<div class="rbj-card rbj-face-card' + (card.color === 'red' ? ' is-red' : '') +
      (selected ? ' is-selected' : '') + (isSelectable ? ' can-swap' : '') + '"' + clickAttr +
      ' data-rbj-card-index="' + index + '" style="' + physicalStyle + '"' +
      ' aria-label="' + card.rank + card.suit + '">' + makeCardFace(card) + '</div>';
  }

  function renderCards() {
    if (!game) return;
    const dealerHidden = !game.dealerHoleRevealed && game.dealer.length >= 2;
    $('rbj-dealer-cards').innerHTML = game.dealer.map((card, i) => {
      const hidden = i === 1 && dealerHidden;
      return cardHtml(card, hidden, 'dealer', i, false);
    }).join('');
    $('rbj-player-cards').innerHTML = game.player.map((card, i) => {
      const hidden = i === 1 && !game.playerHoleRevealed;
      const selectable = game.phase === 'swap-select' && !hidden;
      return cardHtml(card, hidden, 'player', i, selectable);
    }).join('');
    const playerScore = game.player.length && game.playerHoleRevealed ? Engine.scoreHand(game.player).total : '—';
    const dealerScore = game.dealer.length
      ? (game.dealerHoleRevealed ? Engine.scoreHand(game.dealer).total + '점' : Engine.scoreHand([game.dealer[0]]).total + '점 + ?')
      : '—';
    $('rbj-player-total').textContent = typeof playerScore === 'number' ? playerScore + '점' : playerScore;
    $('rbj-dealer-total').textContent = dealerScore;
    $('rbj-bet-value').textContent = (game.bet || 0).toLocaleString('ko-KR');
    $('rbj-pot-value').textContent = (game.bet || 0).toLocaleString('ko-KR');
    const stack = match ? match.bankroll : MATCH_START_STACK;
    const stackNode = $('rbj-stack-value');
    if (stackNode) stackNode.textContent = stack.toLocaleString('ko-KR');
    const seriesNode = $('rbj-series-round');
    if (seriesNode) seriesNode.textContent = 'GKL · ROUND ' + (match ? Math.min(match.round + (game.phase === 'betting' ? 1 : 0), 5) : 1) + '/5';
    if (tableWorld) tableWorld.userData.setBet(game.bet || 0);
  }

  function setMessage(text, tone) {
    const el = $('rbj-message');
    el.textContent = text;
    el.dataset.tone = tone || '';
  }

  function mood(name, duration) {
    dealerMotion.mood = name || 'idle';
    dealerMotion.moodTime = duration || 1.4;
    if (dealer && dealer.setFace) {
      const faces = {
        idle: ['normal', 'w', 'normal'],
        peek: ['normal', 'w', 'sad'],
        deal: ['normal', 'w', 'normal'],
        watch: ['normal', 'w', 'normal'],
        tease: ['happy', 'smile', 'angry'],
        fluster: ['surprised', 'open', 'sad'],
        cheer: ['happy', 'smile', 'normal'],
        disappointed: ['closed', 'frown', 'sad'],
        thinking: ['normal', 'w', 'sad']
      };
      const f = faces[dealerMotion.mood] || faces.idle;
      dealer.setFace(f[0], f[1], f[2]);
    }
    const reaction = $('rbj-dealer-reaction');
    const texts = {
      idle: '당신의 눈빛을 읽고 있어요.',
      peek: '카드를 살짝 들여다보는 중이에요…',
      deal: '카드를 나눠 드릴게요.',
      watch: '흠… 좋은 패인가요?',
      tease: '과감하네요. 감당할 수 있겠어요?',
      fluster: '잠깐, 그 카드를 바꾸겠다고요?!',
      cheer: '오늘은 제가 이겼네요! ✨',
      disappointed: '아쉽지만… 다음 판은 다를 거예요.',
      thinking: '17이 될 때까지 한 장 더…'
    };
    reaction.textContent = texts[dealerMotion.mood] || texts.idle;
    reaction.dataset.mood = dealerMotion.mood;
  }

  function focus(name) {
    dealerMotion.focus = name || 'player';
    dealerMotion.focusTime = 0.85;
  }

  function renderActions() {
    if (!game) return;
    const actions = $('rbj-actions');
    let html = '';
    if (game.phase === 'betting') {
      const bankroll = match ? match.bankroll : MATCH_START_STACK;
      const bet = Math.max(MATCH_MIN_BET, Math.min(bankroll, game.bet || 100));
      const presets = [50, 100, 200, 500].filter((value) => value <= bankroll);
      if (bankroll >= MATCH_MIN_BET && !presets.includes(bankroll)) presets.push(bankroll);
      html = '<div class="rbj-bet-panel">' +
        '<div class="rbj-bet-head"><span>ROUND ' + (match.round + 1) + ' / 5</span><b>보유 ' + bankroll.toLocaleString('ko-KR') + ' 칩</b></div>' +
        '<div class="rbj-bet-presets">' + presets.map((value) =>
          '<button type="button" class="rbj-bet-preset' + (bet === value ? ' active' : '') + '" data-rbj-action="set-bet" data-rbj-bet="' + value + '">' + value.toLocaleString('ko-KR') + '</button>'
        ).join('') +
        '<button type="button" class="rbj-bet-preset rbj-bet-max' + (bet === bankroll ? ' active' : '') + '" data-rbj-action="bet-max">ALL IN</button></div>' +
        '<div class="rbj-bet-adjust"><button type="button" data-rbj-action="bet-minus" aria-label="베팅 50칩 감소">−50</button>' +
        '<strong><small>선택한 베팅</small><b>' + bet.toLocaleString('ko-KR') + ' <i>CHIPS</i></b></strong>' +
        '<button type="button" data-rbj-action="bet-plus" aria-label="베팅 50칩 증가">+50</button></div>' +
        '<button type="button" class="rbj-action rbj-primary rbj-bet-confirm" data-rbj-action="bet-confirm">베팅 확정 · ' + bet.toLocaleString('ko-KR') + ' 칩</button>' +
        '<p class="rbj-action-note">한 매치 최대 5판 · 베팅 칩은 이 게임 안에서만 사용돼요.</p></div>';
    } else if (game.phase === 'squeeze') {
      html = '<button type="button" class="rbj-action rbj-primary" data-rbj-action="quick-reveal">⚡ 빠르게 공개</button>' +
        '<p class="rbj-action-note">내 비공개 카드를 드래그하거나 길게 눌러 모서리부터 열어보세요.</p>';
    } else if (game.phase === 'player') {
      html = '<button type="button" class="rbj-action rbj-primary" data-rbj-action="hit">HIT <small>한 장 더 받기</small></button>' +
        '<button type="button" class="rbj-action rbj-secondary" data-rbj-action="stand">STAND <small>여기서 멈추기</small></button>';
    } else if (game.phase === 'final-choice') {
      const canDouble = !!match && match.bankroll >= game.bet;
      html = '<div class="rbj-final-title">마지막 심리전 · 선택은 한 번뿐</div>' +
        '<button type="button" class="rbj-action rbj-primary" data-rbj-action="double" ' + (canDouble ? '' : 'disabled') + '>✦ DOUBLE UP <small>' +
        (canDouble ? '추가 ' + game.bet.toLocaleString('ko-KR') + '칩 · 판돈 2배 + 한 장 · 비기면 져요' : '추가 베팅 칩 부족') + '</small></button>' +
        '<button type="button" class="rbj-action rbj-danger" data-rbj-action="swap">⇄ 강제 교환 <small>내 카드 한 장과 딜러 비공개 카드 교환</small></button>' +
        // It used to happen only when the 8 seconds ran out, and nothing said so.
        '<button type="button" class="rbj-action rbj-secondary rbj-keep" data-rbj-action="keep">✓ 그대로 승부 <small>지금 패로 대결 · 시간이 끝나도 같아요</small></button>';
    } else if (game.phase === 'swap-select') {
      html = '<div class="rbj-final-title">교환할 내 카드를 선택하세요.</div>' +
        '<button type="button" class="rbj-action rbj-secondary" data-rbj-action="cancel-swap">취소</button>';
    } else if (game.phase === 'dealer') {
      html = '<div class="rbj-thinking"><span class="rbj-thinking-dot"></span> 딜러가 패를 계산하고 있어요…</div>';
    } else if (game.phase === 'result' || game.phase === 'match-result') {
      html = '<div class="rbj-thinking">라운드 정산 완료</div>';
    } else {
      html = '<div class="rbj-thinking">게임 준비 중</div>';
    }
    actions.innerHTML = html;
    $('rbj-timer').classList.toggle('is-urgent', game.phase === 'player' && game.timeLeft <= 7);
    $('rbj-phase-label').textContent = ({
      betting: 'PLACE YOUR BET',
      squeeze: 'YOUR CARD · SQUEEZE',
      player: 'YOUR TURN',
      'final-choice': 'FINAL MOVE',
      'swap-select': 'CHOOSE A CARD',
      dealer: 'DEALER TURN',
      result: 'SHOWDOWN',
      'match-result': 'MATCH COMPLETE'
    })[game.phase] || 'RUSSIAN BLACKJACK';
  }

  function renderStatus() {
    if (!game) return;
    if (game.phase === 'betting') setMessage('이번 판 베팅을 선택하세요. 매치 ' + (match.round + 1) + '/5 · 보유 ' + match.bankroll.toLocaleString('ko-KR') + '칩', 'gold');
    else if (game.phase === 'squeeze') setMessage('먼저 내 비공개 카드를 쪼아 확인하세요.', 'gold');
    else if (game.phase === 'player') setMessage('Hit으로 한 장 더 받거나 Stand로 멈추세요.', '');
    else if (game.phase === 'final-choice') setMessage('더블 업, 강제 교환, 그대로 승부 중 하나를 고르세요.', 'red');
    else if (game.phase === 'swap-select') setMessage('교환할 카드 한 장을 눌러주세요.', 'red');
    else if (game.phase === 'dealer' && game.burned) setMessage('뽑은 카드가 21점을 넘어 버렸어요. 원래 패로 대결합니다.', 'red');
    else if (game.phase === 'dealer') setMessage('딜러가 17점 이상이 될 때까지 카드를 받습니다.', '');
    else if (game.phase === 'result') setMessage('라운드 ' + match.round + '/5 정산 완료 · 보유 칩 ' + match.bankroll.toLocaleString('ko-KR'), 'gold');
    else if (game.phase === 'match-result') setMessage('5판 매치 종료 · 월드 랭킹에 최종 칩을 등록하세요.', 'gold');
    renderClock();
  }

  // Every frame and every phase change use this one: the frame loop had its own copy without the betting case ("TIME 00").
  function renderClock() {
    const between = game.phase === 'betting' || game.phase === 'result' || game.phase === 'match-result';
    $('rbj-clock').textContent = between
      ? (match.round + (game.phase === 'betting' ? 1 : 0)) + '/5'
      : fmtTime(game.phase === 'final-choice' || game.phase === 'swap-select' ? game.choiceLeft : game.timeLeft);
    $('rbj-timer-label').textContent = between ? 'ROUND' : game.phase === 'final-choice' || game.phase === 'swap-select' ? 'FINAL' : 'TIME';
  }

  function render() {
    if (!game) return;
    $('rbj-game').dataset.phase = game.phase;
    renderCards();
    renderActions();
    renderStatus();
  }

  // A phone held upright shows about 40% of the width a desktop does. One wide table left only flat green there,
  // so the table is built as wide as the view: the curved rail is in sight on every screen.
  function tableWidth(aspect) { return aspect < 0.56 ? 1.12 : aspect < 0.75 ? 1.5 : aspect < 1.25 ? 2.3 : 3.35; }

  function buildTable(THREE, halfWidth) {
    if (tableWorld) { disposeTable(); }
    tableWorld = root.ChibieonCasinoTable.create(THREE, { halfWidth, depth: halfWidth < 2 ? 4.3 : 4.6, chipRadius: halfWidth < 2 ? 0.13 : 0.15, eye: dealerCamera.position });
    dealerScene.add(tableWorld);
  }

  function createDealerRenderer(THREE) {
    const host = $('rbj-dealer-view');
    if (!host) return;
    const width = Math.max(1, host.clientWidth || host.parentElement.clientWidth);
    const height = Math.max(1, host.clientHeight || host.parentElement.clientHeight);
    dealerScene = new THREE.Scene();
    dealerScene.environment = bridge.environment || null;
    dealerCamera = new THREE.PerspectiveCamera(36, width / height, 0.1, 45);
    // Seated player POV: dealer occupies the upper third, the felt table fills the foreground.
    // Looking down at about 35 degrees; at the old 16 degrees the felt was a thin strip and the cards seemed to stand on it.
    dealerCamera.position.set(0, 6.7, 7.3);
    dealerCamera.lookAt(0, 1.1, -0.35);
    dealerRenderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'low-power'
    });
    if (root.ChibiDevice) root.ChibiDevice.guardCanvas(dealerRenderer.domElement, function () {}); // the reload saves by itself
    dealerRenderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 1.5));
    dealerRenderer.setSize(width, height, false);
    dealerRenderer.outputEncoding = THREE.sRGBEncoding;
    dealerRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    dealerRenderer.toneMappingExposure = 0.98;
    dealerRenderer.setClearColor(0x000000, 0);
    dealerRenderer.shadowMap.enabled = true;
    dealerRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
    dealerRenderer.shadowMap.autoUpdate = false; // the dealer only sways: a new shadow every 6th frame looks the same
    host.replaceChildren(dealerRenderer.domElement);

    dealerScene.add(new THREE.HemisphereLight(0xfff1d2, 0x10261e, 1.35));
    const key = new THREE.DirectionalLight(0xffedc3, 2.25);
    key.position.set(-2.2, 7.2, 2.6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -4.6, right: 4.6, top: 4.6, bottom: -4.6, near: 1, far: 16 });
    key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 5;
    dealerScene.add(key);
    const fill = new THREE.DirectionalLight(0x9fcaff, 0.72);
    fill.position.set(3.4, 2.8, 0.2);
    dealerScene.add(fill);
    const rim = new THREE.PointLight(0xffc85a, 1.05, 10);
    rim.position.set(0, 3.2, -3.4);
    dealerScene.add(rim);
    const warm = new THREE.PointLight(0x42d7a1, 0.55, 9);
    warm.position.set(-3.8, 2.8, 2.4);
    dealerScene.add(warm);

    buildTable(THREE, tableWidth(width / height));

    dealer = bridge.cloneDealer ? bridge.cloneDealer() : null;
    if (dealer && dealer.root) {
      dealer.root.name = 'rbj-dealer-chibion';
      dealer.root.position.set(0, DEALER_Y, -2.2);
      dealer.root.scale.setScalar(0.94);
      dealer.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      dealerScene.add(dealer.root);
      if (dealer.head) {
        dealer.root.updateMatrixWorld(true);
        const headBox = new THREE.Box3().setFromObject(dealer.head), z = (headBox.min.z + headBox.max.z) / 2;
        dealerHead = { top: new THREE.Vector3(0, headBox.max.y, z), bottom: new THREE.Vector3(0, headBox.min.y, z) };
      }
      const sweatMaterial = new THREE.MeshStandardMaterial({
        color: '#83dcff', emissive: '#2b89c4', emissiveIntensity: 0.32, roughness: 0.22
      });
      sweatDrop = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 10), sweatMaterial);
      sweatDrop.name = 'rbj-dealer-sweat';
      sweatDrop.scale.set(0.68, 1.35, 0.42);
      sweatDrop.position.set(0.48, 0.34, 0.17);
      sweatDrop.visible = false;
      if (dealer.head) dealer.head.add(sweatDrop);
      dealerArmBase = {
        left: dealer.leftArm ? dealer.leftArm.rotation.clone() : null,
        right: dealer.rightArm ? dealer.rightArm.rotation.clone() : null
      };
    }

    if (typeof ResizeObserver !== 'undefined') {
      // the table for its size; the lines around the face because they move with the phase and the language
      resizeObserver = new ResizeObserver(frameDealer);
      [host, host.parentElement, $('rbj-dealer-reaction'), $('rbj-dealer-cards')].forEach((el) => { if (el) resizeObserver.observe(el); });
    } else {
      on(root, 'resize', frameDealer);
    }
    dealerView = null;
    frameDealer();
    tableSceneReport = {
      cameraFov: dealerCamera.fov,
      cameraPosition: dealerCamera.position.toArray(),
      cameraTarget: [0, 1.1, -0.35],
      tableMeshCount: tableWorld.userData.tableMeshCount,
      hasFelt: tableWorld.userData.hasFelt,
      hasLeatherRail: tableWorld.userData.hasLeatherRail,
      hasWoodApron: tableWorld.userData.hasWoodApron,
      hasCardShoe: tableWorld.userData.hasCardShoe,
      hasDiscardTray: tableWorld.userData.hasDiscardTray,
      hasDealerChipRack: tableWorld.userData.hasDealerChipRack,
      hasPlayerBetStacks: Array.isArray(tableWorld.userData.betStacks) && tableWorld.userData.betStacks.length >= 3
    };
  }

  function startMatch() {
    match = {
      round: 0,
      maxRounds: 5,
      startingStack: MATCH_START_STACK,
      bankroll: MATCH_START_STACK,
      selectedBet: 100,
      totalWagered: 0,
      totalReturned: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      totalAffection: 0,
      totalExp: 0,
      finished: false,
      rankSubmitted: false
    };
    $('rbj-ranking').style.display = 'none';
    $('rbj-ranking').innerHTML = '';
    $('rbj-new-match').style.display = 'none';
    $('rbj-next-round').style.display = 'block';
    openBetting();
  }

  function matchDecided() {
    return !!match && (match.round >= match.maxRounds || match.bankroll < MATCH_MIN_BET);
  }

  function openBetting() {
    if (!match || match.finished) return;
    if (matchDecided()) {
      finishMatch();
      return;
    }
    $('rbj-result').classList.remove('open');
    squeeze = null;
    game = {
      deck: [], player: [], dealer: [],
      bet: Math.min(match.selectedBet || 100, match.bankroll),
      phase: 'betting',
      timeLeft: 0,
      choiceLeft: 0,
      dealerTimer: 0,
      playerHoleRevealed: false,
      dealerHoleRevealed: false,
      selectedSwap: -1,
      doubleUsed: false,
      swapUsed: false,
      playerBust: false,
      dealerBust: false,
      result: null,
      roundPoints: 0
    };
    $('rbj-result').classList.remove('open');
    render();
  }

  function setBet(value) {
    if (!game || game.phase !== 'betting' || !match) return;
    const next = Math.floor(Number(value) / MATCH_BET_STEP) * MATCH_BET_STEP;
    game.bet = clamp(Number.isFinite(next) ? next : MATCH_MIN_BET, MATCH_MIN_BET, match.bankroll);
    match.selectedBet = game.bet;
    renderActions();
    renderStatus();
    $('rbj-bet-value').textContent = game.bet.toLocaleString('ko-KR');
    $('rbj-pot-value').textContent = game.bet.toLocaleString('ko-KR');
  }

  function confirmBet() {
    if (!game || game.phase !== 'betting' || !match || match.finished) return;
    const bet = Math.floor(Number(game.bet) / MATCH_BET_STEP) * MATCH_BET_STEP;
    if (bet < MATCH_MIN_BET || bet > match.bankroll) {
      setMessage('보유 칩 범위 안에서 50칩 단위로 베팅해 주세요.', 'red');
      return;
    }
    match.bankroll -= bet;
    match.totalWagered += bet;
    match.round += 1;
    match.selectedBet = bet;
    fx('.rbj-bet-confirm', 1, '#rbj-pot-value');
    startRound(bet);
  }

  function startRound(betAmount) {
    const round = Engine.createRound();
    const bet = Math.floor(Number(betAmount) || round.bet);
    game = {
      deck: round.deck,
      player: round.player,
      dealer: round.dealer,
      bet,
      phase: 'squeeze',
      timeLeft: 30,
      choiceLeft: 8,
      dealerTimer: 0,
      playerHoleRevealed: false,
      dealerHoleRevealed: false,
      selectedSwap: -1,
      doubleUsed: false,
      swapUsed: false,
      playerBust: false,
      dealerBust: false,
      result: null,
      roundPoints: 0,
      roundNumber: match ? match.round : 1
    };
    squeeze = null;
    $('rbj-result').classList.remove('open');
    $('rbj-dealer-total').textContent = Engine.scoreHand([game.dealer[0]]).total + '점 + ?';
    mood('peek', 1.05);
    dealerMotion.dealPulse = 0.55;
    focus('player');
    heartbeat.setIntensity(0.26);
    heartbeat.start();
    render();
  }

  function revealPlayerHole() {
    if (!active || !game || game.phase !== 'squeeze') return;
    squeeze = null;
    game.playerHoleRevealed = true;
    game.phase = 'player';
    game.timeLeft = 30;
    mood('watch', 1.3);
    focus('player');
    heartbeat.setIntensity(0.42);
    render();
    fx('#rbj-player-cards .rbj-card:last-child', 1);
    if (Engine.scoreHand(game.player).total >= 21) stand();
  }

  function hit() {
    if (!active || !game || game.phase !== 'player') return;
    game.player.push(Engine.drawCard(game.deck));
    const score = Engine.scoreHand(game.player);
    mood(score.total >= 20 ? 'fluster' : 'watch', 1.0);
    focus('player');
    dealerMotion.dealPulse = 0.45;
    heartbeat.setIntensity(clamp((score.total - 10) / 15, 0.35, 0.78));
    render();
    fx('#rbj-player-cards .rbj-card:last-child', score.bust ? 1 : score.total === 21 ? 2.5 : 1);
    if (score.bust) {
      game.playerBust = true;
      beginShowdown(true);
    } else if (score.total === 21 || game.player.length >= 7) {
      stand();
    }
  }

  function stand() {
    if (!active || !game || game.phase !== 'player') return;
    game.phase = 'final-choice';
    game.choiceLeft = 8;
    mood('watch', 1.1); // 'thinking' says the dealer is drawing, which only comes after this choice
    focus('chips');
    heartbeat.setIntensity(0.67);
    render();
  }

  function doubleUp() {
    if (!active || !game || game.phase !== 'final-choice' || game.doubleUsed || !match) return;
    const additionalBet = game.bet;
    if (match.bankroll < additionalBet) {
      setMessage('더블 업에 필요한 추가 칩이 부족해요. 강제 교환이나 그대로 승부를 선택해 주세요.', 'red');
      renderActions();
      return;
    }
    match.bankroll -= additionalBet;
    match.totalWagered += additionalBet;
    game.bet = Engine.doubleBet(game.bet);
    game.doubleUsed = true;
    game.burned = Engine.doubleDraw(game.player, game.deck).burned;
    mood('tease', 1.8);
    focus('chips');
    dealerMotion.dealPulse = 0.7;
    heartbeat.setIntensity(0.96);
    render();
    fx('#rbj-pot-value', 2);
    beginShowdown(false);
  }

  function keepHand() {
    if (!active || !game || game.phase !== 'final-choice') return;
    beginShowdown(false);
  }

  function startSwap() {
    if (!active || !game || game.phase !== 'final-choice' || game.swapUsed) return;
    game.phase = 'swap-select';
    game.selectedSwap = -1;
    mood('fluster', 1.6);
    focus('player');
    heartbeat.setIntensity(1);
    setMessage('딜러의 비공개 카드와 맞바꿀 내 카드를 선택하세요.', 'red');
    render();
  }

  function selectSwap(index) {
    if (!game || game.phase !== 'swap-select') return;
    try {
      Engine.exchangeWithDealerHole(game.player, game.dealer, index);
      game.swapUsed = true;
      game.selectedSwap = index;
      // The swap can give the player a bust hand; detect it immediately instead of
      // letting the dealer draw as though the player were still alive.
      game.playerBust = Engine.scoreHand(game.player).bust;
      mood(game.playerBust ? 'disappointed' : 'fluster', 1.5);
      setMessage(game.playerBust
        ? '교환한 카드로 21점을 넘었어요. 딜러의 패를 공개합니다.'
        : '카드가 교환됐어요. 딜러의 뒷면에 무엇이 있을까요?', 'red');
      renderCards();
      beginShowdown(game.playerBust);
    } catch (error) {
      setMessage(error.message, 'red');
    }
  }

  function beginShowdown(playerAlreadyBust) {
    if (!game) return;
    squeeze = null;
    game.phase = 'dealer';
    game.dealerHoleRevealed = false;
    game.dealerTimer = playerAlreadyBust ? 0.45 : 0.65;
    game.playerBust = game.playerBust || playerAlreadyBust;
    mood('thinking', 1.1);
    heartbeat.setIntensity(1);
    render();
  }

  function dealerTurn(dt) {
    if (game.playerBust) {
      game.dealerHoleRevealed = true;
      finishRound();
      return;
    }
    game.dealerTimer -= dt;
    if (game.dealerTimer > 0) return;
    if (Engine.dealerShouldHit(game.dealer) && game.dealer.length < 10) {
      game.dealer.push(Engine.drawCard(game.deck));
      const total = Engine.scoreHand(game.dealer);
      game.dealerTimer = 0.62;
      mood('deal', 0.6);
      focus('player');
      dealerMotion.dealPulse = 0.45;
      heartbeat.setIntensity(total.total >= 17 ? 0.72 : 0.9);
      renderCards();
      return;
    }
    game.dealerHoleRevealed = true;
    game.dealerBust = Engine.scoreHand(game.dealer).bust;
    finishRound();
  }

  function finishMatch() {
    if (!match || match.finished) return;
    match.finished = true;
    if (!game) game = { player: [], dealer: [], bet: 0, phase: 'match-result', timeLeft: 0, choiceLeft: 0 };
    game.phase = 'match-result';
    heartbeat.setIntensity(0.24);
    heartbeat.stop();
    renderActions();
    renderStatus();
    const net = match.bankroll - match.startingStack;
    $('rbj-result-title').textContent = '🏆 ' + match.round + '판 매치 종료!';
    $('rbj-result-text').textContent =
      match.round + '판 완료 · ' + match.wins + '승 ' + match.draws + '무 ' + match.losses + '패' +
      ' · 총 베팅 ' + match.totalWagered.toLocaleString('ko-KR') + '칩' +
      ' · 순손익 ' + (net > 0 ? '+' : '') + net.toLocaleString('ko-KR') + '칩';
    $('rbj-result-gain').textContent = match.totalAffection > 0 ? '친밀도 +' + match.totalAffection + '%' : '';
    $('rbj-result-label-chips').textContent = '최종 보유 칩';
    $('rbj-result-label-aff').textContent = '매치 전적';
    $('rbj-result-label-exp').textContent = '총 베팅';
    $('rbj-result-chips').textContent = match.bankroll.toLocaleString('ko-KR') + ' 칩';
    $('rbj-result-aff').textContent = match.wins + '승 ' + match.draws + '무 ' + match.losses + '패';
    $('rbj-result-exp').textContent = match.totalWagered.toLocaleString('ko-KR') + ' 칩';
    $('rbj-next-round').style.display = 'none';
    $('rbj-new-match').style.display = 'block';
    $('rbj-ranking').style.display = 'block';
    $('rbj-result').classList.add('open');
    if (net > 0 && root.GameEffects) { root.GameEffects.rain(); fx('#rbj-result-chips', 3); }
    if (!match.rankSubmitted && bridge && typeof bridge.onMatchComplete === 'function') {
      match.rankSubmitted = true;
      bridge.onMatchComplete({
        game: 'blackjack5',
        roundsPlayed: match.round,
        maxRounds: match.maxRounds,
        finalStack: match.bankroll,
        startingStack: match.startingStack,
        totalWagered: match.totalWagered,
        totalReturned: match.totalReturned,
        netProfit: net,
        wins: match.wins,
        draws: match.draws,
        losses: match.losses,
        rankingScore: match.bankroll + 1
      });
    }
  }

  function finishRound() {
    if (!game || game.phase === 'result' || game.phase === 'match-result' || !match) return;
    game.dealerHoleRevealed = true;
    game.phase = 'result';
    const settled = Engine.settle(game.player, game.dealer, game.doubleUsed);
    game.result = settled.result;
    game.playerBust = settled.player.bust;
    game.dealerBust = settled.dealer.bust;
    const wager = game.bet;
    game.roundPoints = game.result === 'win' ? wager * 2 : game.result === 'draw' ? wager : 0;
    game.rewardCoins = Math.floor(game.roundPoints / 25);
    game.rewardExp = game.result === 'win' ? 12 + (game.doubleUsed ? 8 : 0) : game.result === 'draw' ? 5 : 2;
    // gauge percent, at most 10 a round (5 rounds = 50, the same limit as the other mini-games)
    game.affection = game.roundPoints > 0 ? Math.min(10, Math.floor(game.roundPoints / 100) + (game.result === 'win' ? 5 : 2)) : 0;

    match.totalReturned += game.roundPoints;
    match.bankroll += game.roundPoints;
    match.totalAffection += game.affection;
    match.totalExp += game.rewardExp;
    if (game.result === 'win') match.wins++;
    else if (game.result === 'draw') match.draws++;
    else match.losses++;

    if (game.result === 'win') mood('cheer', 3.0);
    else if (game.result === 'lose') mood('disappointed', 3.0);
    else mood('thinking', 2.0);

    heartbeat.setIntensity(0.24);
    heartbeat.stop();
    renderCards();
    renderActions();
    renderStatus();

    const resultTitle = game.result === 'win' ? '치비언을 이겼어요!' : game.result === 'lose' ? '딜러 치비언의 승리!' : '무승부 · PUSH';
    $('rbj-result-title').textContent = 'ROUND ' + match.round + ' / 5 · ' + resultTitle;
    $('rbj-result-text').textContent =
      '나 ' + settled.player.total + '점 · 딜러 ' + settled.dealer.total + '점' +
      (settled.player.bust ? ' · 플레이어 버스트' : '') +
      (settled.dealer.bust ? ' · 딜러 버스트' : '') +
      (game.doubleUsed ? ' · 더블 업 적용' : '') +
      (game.doubleUsed && settled.player.total === settled.dealer.total ? ' · 비겨서 딜러 승리' : '') +
      (game.swapUsed ? ' · 강제 교환 적용' : '') +
      ' · 판돈 ' + wager.toLocaleString('ko-KR') + '칩';
    // A line of its own: glued to the sentence above, no translation pattern matched and the whole text stayed Korean.
    $('rbj-result-gain').textContent = game.affection > 0 ? '친밀도 +' + game.affection + '%' : '';
    $('rbj-result-label-chips').textContent = '이번 판 반환';
    $('rbj-result-label-aff').textContent = '현재 보유';
    $('rbj-result-label-exp').textContent = '매치 전적';
    $('rbj-result-chips').textContent = '+' + game.roundPoints.toLocaleString('ko-KR') + ' 칩 반환';
    $('rbj-result-aff').textContent = match.bankroll.toLocaleString('ko-KR') + ' 칩';
    $('rbj-result-exp').textContent = match.wins + '승 ' + match.draws + '무 ' + match.losses + '패';
    $('rbj-new-match').style.display = 'none';
    // The last round shows its own result too; the match result used to replace it in the same instant.
    $('rbj-next-round').textContent = matchDecided() ? '매치 결과 보기' : '다음 판 베팅';
    $('rbj-next-round').style.display = 'block';
    $('rbj-result').classList.add('open');
    if (root.GameEffects) { if (game.result === 'win') { root.GameEffects.rain(); fx('#rbj-result-chips', 3); } else if (game.result === 'lose') root.GameEffects.bad(); }

    if (bridge && typeof bridge.onComplete === 'function') {
      bridge.onComplete({
        game: 'russian-blackjack',
        result: game.result,
        score: game.roundPoints,
        rewardCoins: game.rewardCoins,
        rewardExp: game.rewardExp,
        affectionGain: game.affection,
        coinGain: game.rewardCoins,
        bet: game.bet,
        doubleUp: game.doubleUsed,
        forcedSwap: game.swapUsed,
        playerTotal: settled.player.total,
        dealerTotal: settled.dealer.total,
        round: match.round,
        roundsRemaining: Math.max(0, match.maxRounds - match.round),
        bankAfterRound: match.bankroll
      });
    }

    focus(game.result === 'win' ? 'player' : 'chips');
  }

  function cancelSwap() {
    if (!game || game.phase !== 'swap-select') return;
    game.phase = 'final-choice';
    game.selectedSwap = -1;
    mood('thinking', 1.0);
    render();
  }

  function handleAction(action, value) {
    if (!game) return;
    if (action === 'set-bet') setBet(Number(value));
    else if (action === 'bet-minus') setBet(game.bet - MATCH_BET_STEP);
    else if (action === 'bet-plus') setBet(game.bet + MATCH_BET_STEP);
    else if (action === 'bet-max' && match) setBet(match.bankroll);
    else if (action === 'bet-confirm') confirmBet();
    else if (action === 'next-round' && game.phase === 'result') openBetting(); // after the last round this opens the match result
    else if (action === 'new-match' && game.phase === 'match-result') startMatch();
    else if (action === 'quick-reveal') revealPlayerHole();
    else if (action === 'hit') hit();
    else if (action === 'stand') stand();
    else if (action === 'double') doubleUp();
    else if (action === 'swap') startSwap();
    else if (action === 'cancel-swap') cancelSwap();
    else if (action === 'replay') openBetting();
    else if (action === 'keep') keepHand();
    // Leaving from the last round's result still shows the match result once, or its ranking entry would be lost.
    else if (action === 'exit') { if (matchDecided() && game.phase === 'result') finishMatch(); else shutdown(); }
    else if (action === 'rules') $('rbj-rules-modal').classList.add('open');
    else if (action === 'rules-close') $('rbj-rules-modal').classList.remove('open');
    else if (action === 'heart') {
      const next = !heartbeat.isEnabled();
      heartbeat.setEnabled(next);
      $('rbj-heart-toggle').classList.toggle('is-off', !next);
      $('rbj-heart-toggle').textContent = next ? '♥ 심장 박동 ON' : '♡ 심장 박동 OFF';
      if (next && game && game.phase !== 'result' && game.phase !== 'match-result' && game.phase !== 'betting') heartbeat.start();
    }
  }

  function bindUI() {
    const panel = $('rbj-game');
    on(panel, 'click', function (event) {
      const action = event.target.closest('[data-rbj-action]');
      if (action) {
        handleAction(action.dataset.rbjAction, action.dataset.rbjBet);
        return;
      }
      const card = event.target.closest('[data-rbj-player-card]');
      if (card) {
        selectSwap(Number(card.dataset.rbjPlayerCard));
        return;
      }
    });

    on(panel, 'pointerdown', function (event) {
      const hole = event.target.closest('[data-rbj-hole="player"]');
      if (!hole || !game || game.phase !== 'squeeze') return;
      event.preventDefault();
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, started: elapsed };
      squeeze = { side: 'player', progress: 0 };
      try { hole.setPointerCapture(event.pointerId); } catch (error) { /* pointer capture is optional */ }
    });
    on(panel, 'pointermove', function (event) {
      if (!pointer || event.pointerId !== pointer.id || !squeeze) return;
      const dx = Math.max(0, event.clientX - pointer.x);
      const dy = Math.max(0, event.clientY - pointer.y);
      squeeze.progress = clamp(dx / 125 + dy / 160 + (elapsed - pointer.started) * 0.30, 0, 1);
      const card = panel.querySelector('[data-rbj-hole="player"]');
      if (card) card.style.setProperty('--peel', squeeze.progress.toFixed(3));
      $('rbj-squeeze-meter').style.width = (squeeze.progress * 100).toFixed(0) + '%';
      if (squeeze.progress >= 0.78) {
        pointer = null;
        revealPlayerHole();
      }
    });
    const endPointer = function (event) {
      if (!pointer || (event && event.pointerId !== pointer.id)) return;
      const progress = squeeze ? squeeze.progress : 0;
      pointer = null;
      if (progress >= 0.38) revealPlayerHole();
      else {
        squeeze = null;
        $('rbj-squeeze-meter').style.width = '0%';
        renderCards();
      }
    };
    on(panel, 'pointerup', endPointer);
    on(panel, 'pointercancel', endPointer);
    on(panel, 'keydown', function (event) {
      if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('[data-rbj-hole="player"]')) {
        event.preventDefault();
        revealPlayerHole();
      }
    });
    on(panel, 'click', function (event) {
      if (event.target.id === 'rbj-rules-modal' || event.target.id === 'rbj-rules-close') {
        $('rbj-rules-modal').classList.remove('open');
      }
    });
  }

  // Keep Chibion's head in the free space between the dealer title and the comment line. The camera used to be fixed while
  // the labels sat at percentages of the table, so on short screens the comment covered the mouth.
  function frameDealer() {
    const host = $('rbj-dealer-view');
    if (!dealerRenderer || !dealerCamera || !host || !host.isConnected) return;
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    dealerCamera.clearViewOffset();
    dealerCamera.aspect = w / h;
    dealerCamera.updateProjectionMatrix();
    dealerRenderer.setSize(w, h, false);
    if (tableWorld && tableWorld.userData.halfWidth !== tableWidth(w / h)) { buildTable(bridge.THREE, tableWidth(w / h)); if (game) tableWorld.userData.setBet(game.bet || 0); }
    if (!dealerHead) return;
    dealerCamera.updateMatrixWorld();
    const y = (v) => (1 - dealerHead[v].clone().project(dealerCamera).y) / 2 * h;
    const x = (1 + dealerHead.top.clone().project(dealerCamera).x) / 2 * w;
    const box = host.getBoundingClientRect(), title = document.querySelector('.rbj-dealer-title').getBoundingClientRect();
    const from = title.bottom - box.top + 4, to = $('rbj-dealer-reaction').getBoundingClientRect().top - box.top - 4;
    const top = y('top'), bottom = y('bottom');
    const zoom = clamp((to - from) / (bottom - top), 0.3, 1.25);
    const zone = $('rbj-dealer-reaction').parentElement.getBoundingClientRect(); // half the table on a phone held sideways
    dealerTarget = { zoom, x: x - (zone.left - box.left + zone.width / 2) / zoom, y: (top + bottom) / 2 - (from + to) / 2 / zoom };
    if (!dealerView) dealerView = Object.assign({}, dealerTarget);
    placeOnFelt(w, h, box);
    applyDealerView();
  }
  // The cards and the bet label are page elements. Find the felt under each one, so the printed boxes and the 3D chips lie there.
  function placeOnFelt(w, h, box) {
    if (!tableWorld) return;
    const THREE = bridge.THREE, t = dealerTarget, u = tableWorld.userData, ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -u.top), hit = new THREE.Vector3();
    dealerCamera.setViewOffset(w, h, t.x, t.y, w / t.zoom, h / t.zoom);
    const at = (px, py) => { ray.setFromCamera({ x: (px - box.left) / w * 2 - 1, y: 1 - (py - box.top) / h * 2 }, dealerCamera); return ray.ray.intersectPlane(plane, hit) ? hit.clone() : null; };
    ['rbj-dealer-cards', 'rbj-player-cards'].forEach((id, i) => {
      const cards = Array.from($(id).children).map((c) => c.getBoundingClientRect()), r = $(id).getBoundingClientRect();
      if (!cards.length || r.height < 20) { u.placeHand(i, 0, 0, 0, 0); return; }
      const left = Math.min(...cards.map((c) => c.left)) - 14, right = Math.max(...cards.map((c) => c.right)) + 14, top = Math.min(...cards.map((c) => c.top)) - 9, bottom = Math.max(...cards.map((c) => c.bottom)) + 9;
      const mid = (left + right) / 2, a = at(mid, top), b = at(mid, bottom), l = at(left, (top + bottom) / 2), q = at(right, (top + bottom) / 2);
      if (!a || !b || !l || !q) return;
      const back = Math.max(a.z, -1.42), x = (l.x + q.x) / 2; // never past the dealer's edge, nor off the felt when the phone lies sideways
      u.placeHand(i, x, (back + b.z) / 2, Math.abs(x) < u.halfWidth * 0.6 ? q.x - l.x : 0, b.z - back);
    });
    const pot = document.querySelector('.rbj-pot').getBoundingClientRect();
    if (pot.width) { const c = at(pot.left + pot.width / 2, pot.top + pot.height * 0.62), r = at(pot.right, pot.top + pot.height * 0.62); if (c && r) u.placeBet(c.x, c.z, r.x - c.x + (u.halfWidth < 2 ? 0.18 : 0.24)); }
  }
  function applyDealerView() {
    const w = dealerRenderer.domElement.clientWidth || 1, h = dealerRenderer.domElement.clientHeight || 1, v = dealerView;
    dealerCamera.setViewOffset(w, h, v.x, v.y, w / v.zoom, h / v.zoom);
  }

  function updateDealer(dt) {
    if (!dealer || !dealer.root) return;
    const rootGroup = dealer.root;
    const t = elapsed;
    const breath = Math.sin(t * 2.0) * 0.018;
    rootGroup.position.y = DEALER_Y + breath;
    rootGroup.rotation.y = Math.sin(t * 0.64) * 0.035;
    rootGroup.rotation.z = Math.sin(t * 1.3) * 0.012;
    if (dealer.head) {
      const peekPulse = dealerMotion.mood === 'peek' && dealerMotion.moodTime > 0
        ? Math.sin((1 - dealerMotion.moodTime / 1.05) * Math.PI) : 0;
      dealer.head.rotation.x = Math.sin(t * 1.8) * 0.022 + (dealerMotion.focus === 'chips' ? 0.035 : -0.008) + peekPulse * 0.085;
      dealer.head.rotation.y = Math.sin(t * 0.75) * 0.045 + (dealerMotion.focus === 'player' ? -0.02 : 0.025) + peekPulse * 0.035;
    }
    if (dealerMotion.moodTime > 0) dealerMotion.moodTime = Math.max(0, dealerMotion.moodTime - dt);
    if (dealerMotion.focusTime > 0) dealerMotion.focusTime = Math.max(0, dealerMotion.focusTime - dt);
    if (dealerMotion.dealPulse > 0) {
      dealerMotion.dealPulse = Math.max(0, dealerMotion.dealPulse - dt);
      rootGroup.rotation.x = Math.sin(dealerMotion.dealPulse * 18) * 0.045;
    } else rootGroup.rotation.x = 0;

    // A small forward reach on each deal, then relaxed hands resting behind the rail.
    const deal = dealerMotion.dealPulse > 0 ? Math.sin(Math.min(1, dealerMotion.dealPulse / 0.7) * Math.PI) : 0;
    if (dealer.leftArm && dealerArmBase && dealerArmBase.left) {
      dealer.leftArm.rotation.x = dealerArmBase.left.x - deal * 0.42;
      dealer.leftArm.rotation.z = dealerArmBase.left.z + deal * 0.08;
    }
    if (dealer.rightArm && dealerArmBase && dealerArmBase.right) {
      dealer.rightArm.rotation.x = dealerArmBase.right.x - deal * 0.42;
      dealer.rightArm.rotation.z = dealerArmBase.right.z - deal * 0.08;
    }
    if (sweatDrop) {
      const tense = dealerMotion.mood === 'fluster' || dealerMotion.mood === 'tease' || dealerMotion.mood === 'thinking';
      sweatDrop.visible = tense && dealerMotion.moodTime > 0;
      sweatDrop.position.y = 0.34 + Math.sin(t * 5.4) * 0.035;
      sweatDrop.position.x = 0.48 + Math.sin(t * 3.1) * 0.025;
    }
    if (dealerView && dealerTarget) {
      const k = 1 - Math.exp(-9 * dt);
      ['zoom', 'x', 'y'].forEach((key) => { dealerView[key] += (dealerTarget[key] - dealerView[key]) * k; });
      applyDealerView();
    }
    if (tableWorld) tableWorld.userData.update(dt);
    if (dealerRenderer) dealerRenderer.shadowMap.needsUpdate = shadowTick++ % 6 === 0;
    if (dealerRenderer && dealerScene && dealerCamera) dealerRenderer.render(dealerScene, dealerCamera);
  }

  function update(dt, time) {
    if (!active || !game) return;
    const delta = clamp(Number(dt) || 0, 0, 0.25); // real time, so the countdown is right on slow phones too
    elapsed += delta;
    updateDealer(Math.min(delta, 0.06));

    if (squeeze && pointer && game.phase === 'squeeze') {
      squeeze.progress = clamp(squeeze.progress + delta * 0.29, 0, 1);
      const card = $('rbj-game').querySelector('[data-rbj-hole="player"]');
      if (card) card.style.setProperty('--peel', squeeze.progress.toFixed(3));
      $('rbj-squeeze-meter').style.width = (squeeze.progress * 100).toFixed(0) + '%';
      if (squeeze.progress >= 0.78) {
        pointer = null;
        revealPlayerHole();
      }
    }

    if (game.phase === 'player') {
      game.timeLeft = Math.max(0, game.timeLeft - delta);
      if (game.timeLeft <= 0) stand();
    } else if (game.phase === 'final-choice') {
      game.choiceLeft = Math.max(0, game.choiceLeft - delta);
      if (game.choiceLeft <= 0) beginShowdown(false);
    } else if (game.phase === 'dealer') {
      dealerTurn(delta);
    }

    if (heartbeat && heartbeat.isRunning() && game.phase !== 'result') {
      const remaining = game.phase === 'player' ? game.timeLeft / 30 : game.phase === 'final-choice' ? game.choiceLeft / 8 : 0.25;
      const base = game.phase === 'final-choice' || game.phase === 'dealer' ? 0.82 : 0.38;
      heartbeat.setIntensity(clamp(base + (1 - remaining) * 0.18, 0.2, 1));
    }

    renderClock();
  }

  function mount(config) {
    if (active) shutdown();
    if (!config || !config.THREE || !config.cloneDealer) throw new Error('Russian Blackjack requires the live Chibieon appearance bridge.');
    bridge = config;
    active = true;
    elapsed = 0;
    dealerMotion = { mood: 'idle', moodTime: 0, focus: 'player', focusTime: 0, dealPulse: 0 };
    $('rbj-game').classList.add('open');
    document.body.classList.add('lp-on');
    heartbeat = Heartbeat.create();
    bindUI();
    try {
      createDealerRenderer(config.THREE);
      startMatch();
    } catch (error) {
      shutdown();
      throw error;
    }
    $('rbj-heart-toggle').classList.toggle('is-off', false);
  }

  function disposeTable() {
    if (!tableWorld) return;
    const disposedGeometries = new Set();
    const disposedMaterials = new Set();
    const disposedTextures = new Set();
    tableWorld.traverse((object) => {
      if (object.geometry && !disposedGeometries.has(object.geometry)) {
        disposedGeometries.add(object.geometry);
        object.geometry.dispose();
      }
      const materials = Array.isArray(object.material) ? object.material : (object.material ? [object.material] : []);
      materials.forEach((material) => {
        if (disposedMaterials.has(material)) return;
        disposedMaterials.add(material);
        ['map','bumpMap','alphaMap','roughnessMap','normalMap','metalnessMap','emissiveMap'].forEach((key) => {
          const texture = material[key];
          if (texture && !disposedTextures.has(texture)) { disposedTextures.add(texture); texture.dispose(); }
        });
        material.dispose();
      });
    });
    if (tableWorld.parent) tableWorld.parent.remove(tableWorld);
    tableWorld = null;
  }

  function shutdown() {
    if (!active && !dealerRenderer) return;
    const exitBridge = bridge;
    active = false;
    pointer = null;
    squeeze = null;
    if (heartbeat) heartbeat.dispose();
    heartbeat = null;
    listeners.splice(0).forEach((remove) => { try { remove(); } catch (error) { /* ignore cleanup errors */ } });
    if (resizeObserver) resizeObserver.disconnect();
    resizeObserver = null;
    if (dealerRenderer) {
      try { dealerRenderer.dispose(); } catch (error) { /* renderer teardown is best effort */ }
      const canvas = dealerRenderer.domElement;
      if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
    }
    disposeTable();
    if (sweatDrop) {
      if (sweatDrop.geometry) sweatDrop.geometry.dispose();
      const materials = Array.isArray(sweatDrop.material) ? sweatDrop.material : [sweatDrop.material];
      materials.forEach((material) => material && material.dispose());
    }
    if (dealerScene) dealerScene.clear();
    dealerRenderer = null;
    dealerScene = null;
    dealerCamera = null;
    dealerHead = null;
    dealerView = null;
    dealerTarget = null;
    dealer = null;
    tableWorld = null;
    sweatDrop = null;
    dealerArmBase = null;
    tableSceneReport = null;
    game = null;
    bridge = null;
    $('rbj-game').classList.remove('open');
    $('rbj-result').classList.remove('open');
    $('rbj-rules-modal').classList.remove('open');
    document.body.classList.remove('lp-on');
    if (exitBridge && typeof exitBridge.onExit === 'function') {
      try { exitBridge.onExit(); } catch (error) { /* never leave the main app locked by cleanup */ }
    }
  }

  root.ChibieonRussianBlackjack = Object.freeze({
    mount,
    update,
    exit: shutdown,
    isActive: function () { return active; },
    debug: function () { return game ? {
      phase: game.phase,
      match: match ? { round: match.round, maxRounds: match.maxRounds, bankroll: match.bankroll, startingStack: match.startingStack, totalWagered: match.totalWagered, wins: match.wins, draws: match.draws, losses: match.losses, finished: match.finished, rankingScore: match.bankroll + 1 } : null,
      player: game.player.map((c) => c.rank + c.suit),
      dealer: game.dealer.map((c) => c.rank + c.suit),
      playerScore: Engine.scoreHand(game.player),
      dealerScore: Engine.scoreHand(game.dealer),
      bet: game.bet,
      doubleUsed: game.doubleUsed,
      burned: !!game.burned,
      swapUsed: game.swapUsed,
      playerHoleRevealed: game.playerHoleRevealed,
      dealerHoleRevealed: game.dealerHoleRevealed,
      dealerAppearance: dealer ? { costume: dealer.costumeId || null, texture: dealer.textureMode || null } : null,
      scene: tableSceneReport ? Object.assign({}, tableSceneReport) : null
    } : null; }
  });
})(window);
