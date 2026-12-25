/* The table of Point Battle: the same casino as Russian Blackjack (casinoTable.js, casinoStage.js) with a midnight-blue felt, printed
   PLAYER / TIE / BANKER places and real 3D cards. It only shows things: rules, points and the order of a round stay in index.html.
   Units and axes are those of casinoTable.js (y 0.70 = playing surface, the dealer sits at -z). */
(function (root) {
  'use strict';

  const Stage = root.ChibieonCasinoStage;
  const DEALER_Y = 0.12;
  const COLORS = { player: '#3f8fe0', banker: '#e0444f', tie: '#36b07a' };
  const HOUSE_CHIP = { value: 1, label: '♛', face: '#c8782a', spot: '#fff1d6', ink: '#fff4dc' }; // no number: the bet is a pick, not an amount
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (k) => 1 - Math.pow(1 - k, 3), swing = (k) => k * k * (3 - 2 * k);

  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
  function roundRect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }

  // ---------- card pictures ----------
  const CW = 320, CH = 448, INK = { red: '#c62636', black: '#1b2127' };
  const L = 0.29, R = 0.71, M = 0.5, PIPS = { // x, y of every pip, in parts of the card
    2: [[M, .2], [M, .8]], 3: [[M, .2], [M, .5], [M, .8]], 4: [[L, .2], [R, .2], [L, .8], [R, .8]],
    5: [[L, .2], [R, .2], [M, .5], [L, .8], [R, .8]], 6: [[L, .2], [R, .2], [L, .5], [R, .5], [L, .8], [R, .8]],
    7: [[L, .2], [R, .2], [M, .35], [L, .5], [R, .5], [L, .8], [R, .8]],
    8: [[L, .2], [R, .2], [M, .35], [L, .5], [R, .5], [M, .65], [L, .8], [R, .8]],
    9: [[L, .2], [R, .2], [L, .4], [R, .4], [M, .5], [L, .6], [R, .6], [L, .8], [R, .8]],
    10: [[L, .2], [R, .2], [M, .3], [L, .4], [R, .4], [L, .6], [R, .6], [M, .7], [L, .8], [R, .8]]
  };
  // `bare` = without the corner numbers: at a real squeeze the fingers cover them, so only the pips tell.
  function drawFace(card, bare) {
    const [c, x] = canvas(CW, CH), ink = card.red ? INK.red : INK.black, suit = card.symbol + '\uFE0E';
    const g = x.createLinearGradient(0, 0, CW, CH); g.addColorStop(0, '#fffefa'); g.addColorStop(1, '#f3eee0');
    x.fillStyle = g; x.fillRect(0, 0, CW, CH);
    x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
    const put = (text, px, py, size, down) => { x.save(); x.translate(px, py); if (down) x.rotate(Math.PI); x.font = size; x.fillText(text, 0, 0); x.restore(); };
    const pips = PIPS[card.label];
    if (bare) {
      if (pips) pips.forEach(([a, b]) => put(suit, a * CW, b * CH, '92px Georgia, serif', b > 0.5));
      else if (card.label === 'A') put(suit, CW / 2, CH / 2, '190px Georgia, serif');
      else { // court card: the frame shows first, like the "paint" of a real one
        x.strokeStyle = ink; x.lineWidth = 5; x.strokeRect(46, 40, CW - 92, CH - 80); x.lineWidth = 2; x.strokeRect(56, 50, CW - 112, CH - 100);
        put('♛\uFE0E', CW / 2, CH * 0.36, '120px Georgia, serif'); put(suit, CW / 2, CH * 0.66, '110px Georgia, serif');
      }
      return c;
    }
    // Lying on the felt a card is seen from a low angle, so the number has to be big.
    const wide = card.label.length > 1;
    put(card.label, CW * 0.5, CH * 0.3, `900 ${wide ? 196 : 220}px Inter, "Arial Black", Arial, sans-serif`);
    put(suit, CW * 0.5, CH * 0.73, '200px Georgia, serif');
    x.strokeStyle = 'rgba(90,76,46,.28)'; x.lineWidth = 4; roundRect(x, 9, 9, CW - 18, CH - 18, 24); x.stroke();
    return c;
  }
  function drawBack() {
    const [c, x] = canvas(CW, CH);
    x.fillStyle = '#fbf7ec'; x.fillRect(0, 0, CW, CH);
    x.save(); roundRect(x, 20, 20, CW - 40, CH - 40, 18); x.clip();
    const g = x.createRadialGradient(CW / 2, CH / 2, 20, CW / 2, CH / 2, CH * 0.6); g.addColorStop(0, '#2b5c93'); g.addColorStop(1, '#0d2547'); x.fillStyle = g; x.fillRect(0, 0, CW, CH);
    x.strokeStyle = 'rgba(226,238,255,.2)'; x.lineWidth = 2.5;
    for (let i = -CH; i < CW + CH; i += 26) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + CH, CH); x.moveTo(i, CH); x.lineTo(i + CH, 0); x.stroke(); }
    x.restore();
    x.strokeStyle = 'rgba(238,244,255,.75)'; x.lineWidth = 4; roundRect(x, 34, 34, CW - 68, CH - 68, 12); x.stroke();
    x.fillStyle = '#143359'; x.beginPath(); x.ellipse(CW / 2, CH / 2, 84, 84, 0, 0, 6.3); x.fill(); x.stroke();
    x.fillStyle = '#eef4ff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '92px Georgia, serif'; x.fillText('♛\uFE0E', CW / 2, CH / 2 - 4);
    return c;
  }

  function create(THREE, options) {
    const host = options.host, canvasOf = (c) => { const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; };
    const stage = Stage.open(THREE, host, { environment: options.environment, eye: [0, 7.5, 6.7], look: [0, 1.0, -0.4] });
    const { scene, camera, renderer } = stage;
    const motion = { mood: 'idle', moodTime: 0, focus: 'player', focusTime: 0, dealPulse: 0, look: 0 };
    const clone = options.cloneDealer(), actor = Stage.dealer(THREE, clone, motion, DEALER_Y);
    scene.add(clone.root);

    let table = null, TOP = 0.7, size = null, glow = {}, clock = 0, tick = 0, busy = 0, dead = false;
    let view = null, target = null, jobs = [], squeeze = null, bet = null, payout = null;
    const hands = { p: [], b: [] };
    const backMap = canvasOf(drawBack());
    const paperOf = (map, side) => new THREE.MeshStandardMaterial({ map, side, roughness: 0.9, envMapIntensity: 0.1, color: 0x4c4c4c, emissive: 0x5a5a5a, emissiveMap: map });
    const backMat = paperOf(backMap, THREE.FrontSide);

    // ---------- the layout follows the shape of the free part of the screen ----------
    function measure(aspect) {
      const W = Math.round(clamp(1.34 * aspect / 0.85, 1.34, 2.5) * 10) / 10, k = clamp(W / 1.34, 1, 1.5);
      return { W, cardW: 0.5 * k, cardH: 0.7 * k, handX: W * 0.485, handZ: -0.27 + (k - 1) * 0.12, handW: W * 0.88, handD: 0.7 * k + 0.2, spotX: W * 0.6, spotZ: 0.8 + (k - 1) * 0.5, spotW: W * 0.54, spotD: 0.56, gap: 0.56 * k };
    }
    function printFelt(x) {
      const s = size, box = (cx, cz, w, d, color, fill) => { roundRect(x, (cx - w / 2) * 100, (cz - d / 2) * 100, w * 100, d * 100, 9); x.fillStyle = fill; x.fill(); x.strokeStyle = color; x.lineWidth = 1.6; x.stroke(); };
      const word = (text, cx, cz, px, color) => { x.font = `800 ${px}px Inter, "Helvetica Neue", Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = color; x.fillText(text, cx * 100, cz * 100); };
      [[-1, 'rgba(126,186,255,.8)', 'rgba(40,110,200,.26)'], [1, 'rgba(255,150,150,.8)', 'rgba(190,40,56,.26)']].forEach(([k, line, fill]) => box(k * s.handX, s.handZ, s.handW, s.handD, line, fill));
      [['PLAYER', '1 : 1', -s.spotX, '#a9d2ff', 'rgba(40,110,200,.34)'], ['TIE', '4 : 1', 0, '#a4efc8', 'rgba(30,140,90,.34)'], ['BANKER', '0.95 : 1', s.spotX, '#ffb9b9', 'rgba(190,40,56,.34)']].forEach(([name, pay, cx, ink, fill]) => {
        box(cx, s.spotZ, s.spotW, s.spotD, ink, fill);
        word(name, cx, s.spotZ - s.spotD * 0.29, Math.min(15, s.spotW * 19), ink); word(pay, cx, s.spotZ + s.spotD * 0.33, 9, 'rgba(240,246,255,.8)');
      });
    }
    function glowMesh(cx, cz, w, d, color) {
      const [c, x] = canvas(256, 160); x.shadowColor = '#fff'; x.shadowBlur = 16; x.strokeStyle = '#fff'; x.lineWidth = 9; roundRect(x, 20, 20, 216, 120, 20); x.stroke(); x.shadowBlur = 0; x.fillStyle = 'rgba(255,255,255,.34)'; x.fill();
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.13, d * 1.2), new THREE.MeshBasicMaterial({ map: canvasOf(c), color: new THREE.Color(color).convertSRGBToLinear(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(cx, TOP + 0.006, cz); m.frustumCulled = false; table.add(m);
      return { mesh: m, want: 0, blink: false };
    }
    function buildTable(aspect) {
      if (table) { [bet, payout].forEach((s) => s && scene.remove(s)); scene.remove(table); Stage.dispose(table); }
      size = measure(aspect);
      table = root.ChibieonCasinoTable.create(THREE, {
        halfWidth: size.W, depth: 4.1, chipRadius: 0.135, eye: camera.position, house: HOUSE_CHIP, print: printFelt, floor: '#1d0c13', wallScale: size.W > 1.9 ? 2 : 1.25, aside: { scale: clamp(size.W * 0.44, 0.58, 0.72), z: 0.42 },
        felt: { base: '#14365f', lamp: 'rgba(70,132,196,.55)', mid: 'rgba(24,68,120,.3)', edge: 'rgba(2,10,28,.66)', fibre: '196,222,255', line: null, deck: '#143359', words: null }
      });
      TOP = table.userData.top; scene.add(table);
      const s = size;
      glow = { p: glowMesh(-s.handX, s.handZ, s.handW, s.handD, COLORS.player), b: glowMesh(s.handX, s.handZ, s.handW, s.handD, COLORS.banker),
        player: glowMesh(-s.spotX, s.spotZ, s.spotW, s.spotD, COLORS.player), tie: glowMesh(0, s.spotZ, s.spotW, s.spotD, COLORS.tie), banker: glowMesh(s.spotX, s.spotZ, s.spotW, s.spotD, COLORS.banker) };
      const chips = (n, name) => { const g = table.userData.stack(4, n); g.name = name; g.visible = false; scene.add(g); return g; };
      const was = bet && bet.userData.pick; bet = chips(3, 'bc-bet'); payout = chips(12, 'bc-payout');
      if (was) { bet.userData.pick = was; bet.visible = true; bet.position.copy(spotAt(was)); setGlow(was, 0.5); }
      ['p', 'b'].forEach((side) => hands[side].forEach((c, i) => { c.root.scale.setScalar(size.cardW); place(c, seat(side, i)); }));
    }
    const spotAt = (pick) => new THREE.Vector3(pick === 'player' ? -size.spotX : pick === 'banker' ? size.spotX : 0, TOP + 0.004, size.spotZ + 0.12);
    const seat = (side, i) => new THREE.Vector3((side === 'p' ? -1 : 1) * size.handX + (i ? 0.5 : -0.5) * size.gap, TOP + 0.008 + i * 0.004, size.handZ);
    function setGlow(id, want, blink) { if (glow[id]) { glow[id].want = want; glow[id].blink = !!blink; } }

    // ---------- small timeline: every movement is a job { delay, time, step(k), end } ----------
    function job(delay, time, step, end) { const j = { delay, time, step, end, t: 0 }; jobs.push(j); return j; }
    function runJobs(dt) {
      const next = []; // an end() may start the next movement, so it runs after the list is settled
      jobs = jobs.filter((j) => {
        j.t += dt; if (j.t < j.delay) return true;
        const k = clamp((j.t - j.delay) / j.time, 0, 1); j.step(k); busy = 0.25;
        if (k < 1) return true;
        if (j.end) next.push(j.end); return false;
      });
      next.forEach((end) => end());
    }
    function slide(obj, to, delay, time, lift, end) {
      let from = null; const goal = to.clone();
      return job(delay, time, (k) => { if (!from) { from = obj.position.clone(); obj.visible = true; } const e = ease(k); obj.position.lerpVectors(from, goal, e); obj.position.y += Math.sin(e * Math.PI) * (lift || 0); }, end);
    }

    // ---------- cards: a bendable sheet, back on +y, picture on -y; 1 unit wide, scaled to the table ----------
    const NX = 14, NZ = 30, H = 1.4, CORNER = 0.085;
    function sheet() {
      const rows = [], pos = [], uv = [], uvFace = [], idx = [];
      for (let i = 0; i <= NZ; i++) rows.push(-H / 2 * Math.cos(Math.PI * i / NZ) * 0.35 + (i / NZ - 0.5) * H * 0.65); // denser at both ends, for the round corners
      rows.forEach((z) => {
        const over = Math.max(0, Math.abs(z) - (H / 2 - CORNER)), half = 0.5 - CORNER + Math.sqrt(Math.max(0, CORNER * CORNER - over * over));
        for (let j = 0; j <= NX; j++) { const x = (j / NX - 0.5) * 2 * half; pos.push(x, 0, z); uv.push(x + 0.5, 0.5 - z / H); uvFace.push(0.5 - x, 0.5 - z / H); }
      });
      for (let i = 0; i < NZ; i++) for (let j = 0; j < NX; j++) { const a = i * (NX + 1) + j, b = a + NX + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      const back = new THREE.BufferGeometry(); back.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); back.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); back.setIndex(idx); back.computeVertexNormals();
      const front = new THREE.BufferGeometry(); front.setAttribute('position', back.attributes.position); front.setAttribute('normal', back.attributes.normal); front.setAttribute('uv', new THREE.Float32BufferAttribute(uvFace, 2)); front.setIndex(idx);
      return { back, front, flat: Float32Array.from(pos) };
    }
    function makeCard(card) {
      const g = sheet(), group = new THREE.Group(), inner = new THREE.Group(), faceMat = paperOf(canvasOf(drawFace(card)), THREE.BackSide);
      const back = new THREE.Mesh(g.back, backMat), front = new THREE.Mesh(g.front, faceMat);
      [back, front].forEach((m) => { m.frustumCulled = false; m.castShadow = m === back; inner.add(m); });
      group.add(inner); group.scale.setScalar(size.cardW); scene.add(group);
      return { root: group, inner, geo: g, faceMat, card, map: faceMat.map, bareMap: null, open: false, tilt: (Math.random() - 0.5) * 0.07 };
    }
    function dropCard(c) { scene.remove(c.root); c.geo.back.dispose(); c.geo.front.dispose(); c.map.dispose(); if (c.bareMap) c.bareMap.dispose(); c.faceMat.dispose(); }
    function place(c, at) { c.root.position.copy(at); c.root.rotation.set(0, c.tilt, 0); c.inner.rotation.z = c.open ? Math.PI : 0; }

    // The part of the sheet past the line at `amount` from the finger's edge rolls up and over, towards the viewer.
    function bend(c, amount, lean) {
      const p = c.geo.back.attributes.position, flat = c.geo.flat, dx = -Math.sin(lean), dz = -Math.cos(lean), r = 0.13;
      const from = -(Math.abs(dx) * 0.5 + Math.abs(dz) * H / 2);
      for (let i = 0; i < p.count; i++) {
        const x = flat[i * 3], z = flat[i * 3 + 2], q = x * dx + z * dz - from, past = amount - q;
        if (past <= 0) { p.setXYZ(i, x, 0, z); continue; }
        const a = past / r, along = a < Math.PI ? amount - r * Math.sin(a) : amount + past - Math.PI * r, up = a < Math.PI ? r * (1 - Math.cos(a)) : 2 * r;
        p.setXYZ(i, x + dx * (along - q), up, z + dz * (along - q));
      }
      p.needsUpdate = true; c.geo.back.computeVertexNormals(); c.geo.front.attributes.normal.needsUpdate = true;
    }

    // ---------- what index.html calls ----------
    function clear(sweep) {
      const all = hands.p.concat(hands.b); hands.p = []; hands.b = []; squeeze = null;
      jobs = jobs.filter((j) => j.keep);
      if (!sweep) { all.forEach(dropCard); [bet, payout].forEach((s) => { if (s) { s.visible = false; s.userData.pick = null; } }); Object.keys(glow).forEach((id) => setGlow(id, 0)); return; }
      setGlow('p', 0); setGlow('b', 0);
      const u = table.userData, tray = new THREE.Vector3(-u.sideX, TOP + 0.16, u.back + u.asideZ);
      all.forEach((c, i) => { slide(c.root, tray, i * 0.05, 0.4, 0.16, () => dropCard(c)).keep = true; });
      if (all.length) options.sound('slide');
    }
    // One card from the shoe to its place, face down.
    function deal(side, i, card) {
      const c = makeCard(card), to = seat(side, i), u = table.userData, from = new THREE.Vector3(u.sideX - 0.12, TOP + 0.1, u.back + u.asideZ + 0.3);
      hands[side][i] = c; place(c, from); const spin = c.tilt + (side === 'p' ? 2.6 : 1.4);
      job(0, 0.42, (k) => { const e = ease(k); c.root.position.lerpVectors(from, to, e); c.root.position.y += Math.sin(e * Math.PI) * 0.1; c.root.rotation.y = spin + (c.tilt - spin) * e; });
      motion.dealPulse = 0.42; motion.look = side === 'p' ? -0.16 : 0.16; options.sound('slide');
    }
    function flip(side, i) {
      const c = hands[side][i]; if (!c || c.open) return;
      c.open = true; const y = c.root.position.y;
      job(0, 0.36, (k) => { const e = swing(k); c.inner.rotation.z = Math.PI * e; c.root.position.y = y + Math.sin(e * Math.PI) * size.cardW * 0.55; }, () => { c.root.position.y = y; options.sound('snap'); });
      motion.look = side === 'p' ? -0.2 : 0.2; motion.dealPulse = Math.max(motion.dealPulse, 0.3);
    }
    // The last card comes to the hand, back towards the viewer.
    const heldPose = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), scale: 1 };
    const heldWidth = (f) => Math.min(f.width * 0.4, f.height * 0.36, 210);
    function aimHand() {
      const f = options.free(), box = host.getBoundingClientRect(), w = heldWidth(f); // px width of the card in the hand
      const px = f.left - box.left + f.width / 2, py = f.bottom - box.top - w * 0.66 - 34; // just above the hint line
      const v = view || target, W = host.clientWidth, HH = host.clientHeight, dist = 5.4;
      camera.updateMatrixWorld();
      const dir = new THREE.Vector3(px / W * 2 - 1, 1 - py / HH * 2, 0.5).unproject(camera).sub(camera.position).normalize();
      heldPose.pos.copy(camera.position).addScaledVector(dir, dist);
      const depth = dist * dir.dot(camera.getWorldDirection(new THREE.Vector3()));
      heldPose.scale = w * 2 * depth * Math.tan(camera.fov * Math.PI / 360) / (HH * v.zoom);
      heldPose.quat.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2 - 0.3));
    }
    function hold(side, i) {
      const c = hands[side][i]; if (!c) return;
      c.bareMap = canvasOf(drawFace(c.card, true)); c.faceMat.map = c.faceMat.emissiveMap = c.bareMap;
      squeeze = { c, side, i, amount: 0, want: 0, lean: 0, wantLean: 0, up: 0, state: 'held' };
      const p0 = c.root.position.clone(), q0 = c.root.quaternion.clone(), s0 = size.cardW;
      squeeze.from = { p0, q0, s0 };
      motion.look = 0; motion.mood = 'peek'; motion.moodTime = 1.05; Stage.face(clone, 'watch'); options.sound('slide');
    }
    // progress 0..1, lean -1..1 from the finger
    function peel(progress, lean) { if (squeeze && squeeze.state === 'held') { squeeze.want = clamp(progress, 0, 1); squeeze.wantLean = clamp(lean || 0, -1, 1) * 0.5; } }
    function release(end) {
      if (!squeeze || squeeze.state !== 'held') return;
      const s = squeeze, c = s.c, seatAt = seat(s.side, s.i), quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, c.tilt, 0));
      s.state = 'turn'; c.open = true; const amount = s.amount;
      job(0, 0.3, (k) => { const e = swing(k); bend(c, amount * (1 - e), s.lean); c.inner.rotation.z = Math.PI * e; if (k >= 0.5 && c.faceMat.map !== c.map) c.faceMat.map = c.faceMat.emissiveMap = c.map; }, () => {
        options.sound('snap'); const p = c.root.position.clone(), q = c.root.quaternion.clone(), z = c.root.scale.x;
        s.state = 'back';
        job(0.28, 0.34, (k) => { const e = ease(k); c.root.position.lerpVectors(p, seatAt, e); THREE.Quaternion.slerp(q, quat, c.root.quaternion, e); c.root.scale.setScalar(z + (size.cardW - z) * e); }, () => { place(c, seatAt); squeeze = null; options.sound('slap'); if (end) end(); });
      });
    }
    function updateSqueeze(dt) {
      if (!squeeze || squeeze.state !== 'held') return;
      const s = squeeze, c = s.c; busy = 0.25;
      s.up = Math.min(1, s.up + dt / 0.38); const e = ease(s.up);
      aimHand();
      c.root.position.lerpVectors(s.from.p0, heldPose.pos, e); THREE.Quaternion.slerp(s.from.q0, heldPose.quat, c.root.quaternion, e);
      c.root.scale.setScalar(s.from.s0 + (heldPose.scale - s.from.s0) * e);
      const k = 1 - Math.exp(-16 * dt), lift = s.up >= 1 ? 0.05 + Math.sin(clock * 2.6) * 0.018 : 0; // the corner breathes a little: it can be lifted
      s.amount += (Math.max(lift, s.want) * H * 0.85 - s.amount) * k; s.lean += (s.wantLean - s.lean) * k;
      bend(c, s.amount, s.lean);
    }
    function setBet(pick) {
      if (!bet) return;
      ['player', 'banker', 'tie'].forEach((id) => setGlow(id, id === pick ? 0.5 : 0));
      if (!pick) { bet.visible = false; bet.userData.pick = null; return; }
      if (bet.userData.pick === pick) return;
      if (!bet.userData.pick) bet.position.set(0, TOP + 0.3, size.spotZ + 1.3); // from your side of the table
      bet.userData.pick = pick; slide(bet, spotAt(pick), 0, 0.34, 0.25, () => options.sound('chips'));
      motion.focus = 'chips'; motion.focusTime = 0.8;
    }
    // hit: the dealer pays beside the bet and both go to you. push: the bet comes back. miss: the dealer takes it.
    function settle(result, pick, outcome) {
      const side = result === 'win' ? 'p' : result === 'lose' ? 'b' : null, spot = result === 'win' ? 'player' : result === 'lose' ? 'banker' : 'tie';
      if (side) setGlow(side, 0.9, true); else { setGlow('p', 0.6, true); setGlow('b', 0.6, true); }
      ['player', 'banker', 'tie'].forEach((id) => setGlow(id, id === spot ? 0.95 : 0, id === spot));
      motion.look = side === 'p' ? -0.18 : side === 'b' ? 0.18 : 0; motion.focus = 'chips';
      motion.mood = outcome === 'hit' ? 'cheer' : outcome === 'push' ? 'watch' : 'disappointed'; motion.moodTime = 2.4; Stage.face(clone, motion.mood);
      if (!bet || !bet.userData.pick) return;
      const tray = new THREE.Vector3(0, TOP + 0.1, table.userData.back + 0.34), you = new THREE.Vector3(0, TOP + 0.02, size.spotZ + 1.7);
      const away = (s) => () => { s.visible = false; s.userData.pick = null; };
      if (outcome === 'hit') {
        payout.userData.mesh.count = pick === 'tie' ? 12 : 3; payout.visible = false; payout.position.copy(tray);
        const beside = spotAt(pick); beside.x += pick === 'banker' ? -0.28 : 0.28;
        motion.dealPulse = 0.5; slide(payout, beside, 0.35, 0.45, 0.2, () => options.sound('chips'));
        slide(payout, you.clone().setX(0.16), 1.45, 0.42, 0.1, away(payout)); slide(bet, you.clone().setX(-0.16), 1.45, 0.42, 0.1, away(bet));
      } else if (outcome === 'push') slide(bet, you, 1.3, 0.42, 0.1, away(bet));
      else slide(bet, tray, 0.7, 0.5, 0.12, () => { away(bet)(); options.sound('chips'); });
    }

    // ---------- framing: the dealer's head, both hands and the bets always fit the free part of the screen ----------
    function project(v) { const q = v.clone().project(camera); return [(q.x + 1) / 2 * host.clientWidth, (1 - q.y) / 2 * host.clientHeight]; }
    function frame() {
      if (dead || !host.isConnected || !host.clientWidth) return;
      const w = host.clientWidth, h = host.clientHeight, box = host.getBoundingClientRect(), f = options.free(), aspect = f.width / Math.max(1, f.height);
      camera.clearViewOffset(); camera.aspect = w / h; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      renderer.setSize(w, h, false);
      if (!table || Math.abs(measure(aspect).W - size.W) > 0.12) buildTable(aspect);
      const s = size, pts = [actor.headSpan.top];
      [-1, 1].forEach((k) => pts.push(new THREE.Vector3(k * (s.handX + s.handW / 2 + 0.05), TOP, s.handZ), new THREE.Vector3(k * (s.spotX + s.spotW / 2 + 0.05), TOP, s.spotZ + s.spotD / 2 + 0.06)));
      const q = pts.map(project), x0 = Math.min(...q.map((p) => p[0])), x1 = Math.max(...q.map((p) => p[0])), y0 = Math.min(...q.map((p) => p[1])), y1 = Math.max(...q.map((p) => p[1]));
      const zoom = Math.min(f.width / (x1 - x0), f.height / (y1 - y0));
      target = { zoom, x: (x0 + x1) / 2 - (f.left - box.left + f.width / 2) / zoom, y: y1 - (f.top - box.top + f.height) / zoom };
      view = Object.assign({}, target); // no easing: it only changes when the screen does
      camera.setViewOffset(w, h, view.x, view.y, w / view.zoom, h / view.zoom);
      options.placed({ p: project(new THREE.Vector3(-s.handX, TOP, s.handZ + s.handD / 2)), b: project(new THREE.Vector3(s.handX, TOP, s.handZ + s.handD / 2)) });
      busy = 0.25;
    }
    function pickAt(clientX, clientY) {
      const box = host.getBoundingClientRect(), ray = new THREE.Raycaster(), hit = new THREE.Vector3(), s = size;
      ray.setFromCamera({ x: (clientX - box.left) / box.width * 2 - 1, y: 1 - (clientY - box.top) / box.height * 2 }, camera);
      if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP), hit) || Math.abs(hit.z - s.spotZ) > s.spotD / 2 + 0.06) return null;
      return [['player', -s.spotX], ['tie', 0], ['banker', s.spotX]].filter((q) => Math.abs(hit.x - q[1]) <= s.spotW / 2 + 0.02).map((q) => q[0])[0] || null;
    }

    function update(dt) {
      if (dead) return;
      clock += dt; busy = Math.max(0, busy - dt);
      runJobs(dt); updateSqueeze(dt); actor.update(Math.min(dt, 0.06), clock); table.userData.update(dt);
      Object.keys(glow).forEach((id) => { const g = glow[id], want = g.blink ? g.want * (0.62 + 0.38 * Math.sin(clock * 9)) : g.want, m = g.mesh.material; m.opacity += (want - m.opacity) * (1 - Math.exp(-14 * dt)); g.mesh.visible = m.opacity > 0.01; });
      renderer.shadowMap.needsUpdate = tick++ % (busy > 0 ? 2 : 6) === 0;
      renderer.render(scene, camera);
    }
    function dispose() {
      if (dead) return;
      dead = true; if (watcher) watcher.disconnect();
      jobs = []; hands.p.concat(hands.b).forEach(dropCard); hands.p = []; hands.b = [];
      actor.dispose(); if (table) Stage.dispose(table); backMap.dispose(); backMat.dispose();
      [bet, payout].forEach((s) => s && Stage.dispose(s));
      renderer.dispose(); if (renderer.domElement.parentNode) renderer.domElement.remove(); scene.clear();
    }

    const watcher = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(frame) : null;
    if (watcher) [host].concat(options.watch || []).forEach((el) => watcher.observe(el));
    frame();
    return { deal, flip, hold, peel, release, setBet, settle, clear, update, frame, pickAt, dispose,
      mood(name, time) { motion.mood = name; motion.moodTime = time || 1.4; motion.look = 0; Stage.face(clone, name); },
      cardWidth: () => heldWidth(options.free()),
      debug: () => ({ cards: { p: hands.p.map((c) => ({ label: c.card.label, open: c.open })), b: hands.b.map((c) => ({ label: c.card.label, open: c.open })) }, held: !!squeeze, bet: bet && bet.visible ? bet.userData.pick : null,
        moving: jobs.length, halfWidth: size.W, dealer: { costume: clone.costumeId || null, texture: clone.textureMode || null }, meshes: table.userData.tableMeshCount }) };
  }

  root.ChibieonPointBattleTable = Object.freeze({ create });
})(window);
