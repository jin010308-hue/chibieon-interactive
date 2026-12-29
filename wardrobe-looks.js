// Definitions of the crew, season and travel costumes (tools in wardrobe.js). `colors`: the choices of the colour picker, the first one
// is the default; build() reads the chosen one as c.pal. Loaded before the main script of index.html, build() runs later.
const WARDROBE_LOOKS = (() => {
  'use strict';
  const W = WARDROBE, { on, place, cord, patch, button, buttons, sleeves, fitted, hanbokSleeve, full, band, soft, petalFlower, peony, leaf, cloud, allOver, dragonBadge, goldBand, shoes, trousers, pleated, jeogori, goreum, norigae, sway, clothMat, gold, silver, mesh, group, mix, GOLD, IVORY, INK } = W;
  const PI = Math.PI, TAU = PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const art = (hex, fn) => (g, side, T) => { PT.fill(g, T, hex); fn(g, side, T); };
  // knit cuffs and waist bands: fine vertical ribs
  const ribs = (g, y, h, a, b, n = 0.022) => { band(g, y, h, a); g.fillStyle = b; for (let x = -1; x < 1; x += n) g.fillRect(x, y, n * 0.42, h); };
  const seam = (g, pts, hex, w = 0.0035) => { g.save(); g.setLineDash([0.012, 0.008]); PT.line(g, pts, w, hex, 'butt'); g.restore(); };
  // a print that runs all the way round: draw() covers one girth (x from -2c to 2c, c = the pinned seam of `wrap`), and the back
  // picture takes up exactly where the front one ends (without it both halves mirror each other at the side seam)
  const around = (g, side, c, draw) => [-1, 0, 1].forEach((k) => { g.save(); if (side === 'back') { g.translate(2 * c, 0); g.scale(-1, 1); } g.translate(k * 4 * c, 0); draw(); g.restore(); });
  // hem of an open vest as one raised cord from edge to edge (old: a front and a back piece that both stopped short of the sides)
  const hemCord = (c, y, r, mat, open) => {
    const sdf = c.lastSdf(), pts = [];
    for (let i = 0; i <= 120; i++) {
      const a = i / 120 * TAU, sx = Math.sin(a), cz = Math.cos(a); if (cz > 0 && Math.abs(sx) * 0.3 < open) continue;
      let lo = null, hi = 0.75; for (let q = 0.75; q > 0.1; q -= 0.01) { if (sdf(sx * q, y, 0.04 + cz * q) < 0) { lo = q; break; } hi = q; } if (lo === null) continue;
      for (let k = 0; k < 10; k++) { const m = (lo + hi) / 2; if (sdf(sx * m, y, 0.04 + cz * m) < 0) lo = m; else hi = m; } pts.push(V(sx * lo, y, 0.04 + cz * lo));
    }
    if (pts.length > 3) c.body(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, r, 8), mat));
  };
  const pocketSquare = (sdf, x, y, hex) => { const g = new THREE.Group(), m = clothMat(hex, 'satin', { side: THREE.DoubleSide }); [-0.35, 0, 0.35].forEach((r, i) => { const s = mesh(new THREE.ConeGeometry(0.017, 0.045, 4), m, [(i - 1) * 0.013, 0.014, 0], [0, PI / 4, -r], [1, 1, 0.3]); g.add(s); }); return place(g, on(sdf, x, y), 0.005); };

  // ---------- crew ----------
  const dealer = { id: 'dealer', name: '딜러', icon: '🃏', group: 'crew', speech: '세븐럭 카지노에 오신 걸 환영해요! 🃏',
    colors: [{ sw: '#8a1c2b' }, { sw: '#1f3b73', vest: '#1f3b73', edge: '#e2b247', back: ['#12264d', '#24427a'] }, { sw: '#14603f', vest: '#14603f', edge: '#e2b247', back: ['#0c3d28', '#1a6b48'] }, { sw: '#26262c', vest: '#26262c', edge: '#e2b247', back: ['#17171b', '#34343c'] }],
    build(c) {
      const p = c.pal;
      trousers('#1b1b20', 'twill', { art: (g, side) => { if (side === 'side') PT.line(g, [[0.04, 0], [0.04, 0.6]], 0.03, '#2f2f38', 'butt'); } })(c);
      c.body(shoes({ main: '#141418', sole: '#33333b', kind: 'satin', h: 0.08 }));
      c.cloth('cotton');
      c.body(partTop('#ffffff', { yb: 0.33, paint: art('#fafaf7', (g, side) => { if (side === 'front') { PT.line(g, [[0, 0.53], [0, 0.82]], 0.014, '#ecece6', 'butt'); [-1, 1].forEach((s) => [0.03, 0.045, 0.06].forEach((x) => PT.line(g, [[s * x, 0.55], [s * x, 0.85]], 0.0025, '#dededa', 'butt'))); } }) }));
      const shirt = c.lastSdf(); c.cloth(null);
      c.sleeves(dealerSleeveDetails(dealerSleeves()));
      c.body(dealerCollar(shirt, accMat('#fbfbf8', 0.7, 0)));
      [0.69, 0.6].forEach((y) => c.body(ball(0.009, '#e9e6dc', [0, y, (frontZ(shirt, 0, y, 0.8, 0.02) || 0.24) + 0.004], [1, 1, 0.5], 0.35, 0.1)));
      c.cloth('silk'); c.body(dealerVest(p.vest, p.back)); const vest = c.lastSdf(); c.cloth(null);
      c.body(dealerVestTrim(p.edge || '#d9a93f'));
      c.body(dealerNamePlate(vest));
      // watch chain from the button to the pocket, and a small chip pin
      const G = gold(), a = dealerOnVest(0.012, 0.47), b = dealerOnVest(-0.2, 0.4);
      if (a && b) for (let i = 0; i <= 16; i++) { const k = i / 16, q = dealerOnVest(a.p.x + (b.p.x - a.p.x) * k, a.p.y + (b.p.y - a.p.y) * k - 0.05 * Math.sin(k * PI)); if (q) c.body(place(mesh(new THREE.TorusGeometry(0.0072, 0.0024, 6, 12), G), q, 0.006, i * 1.3)); }
      const pin = group(mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.008, 28), accMat('#f7f3e8', 0.35), null, [PI / 2, 0, 0]), mesh(new THREE.CylinderGeometry(0.0145, 0.0145, 0.0105, 24), G, null, [PI / 2, 0, 0]));
      for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; pin.add(mesh(new THREE.BoxGeometry(0.0085, 0.009, 0.0095), accMat('#c9343a', 0.4), [Math.cos(q) * 0.02, Math.sin(q) * 0.02, 0], [0, 0, q])); }
      c.body(place(pin, dealerOnVest(-0.2, 0.63), 0.005));
      c.body(dealerBowTie(frontZ(shirt, 0, 0.775, 0.8, 0.02) || 0.24, 0.775));
    } };

  // ---------- season ----------
  const royal = (red) => ({ id: red ? 'royal_red' : 'royal_blue', name: red ? '곤룡포(홍)' : '곤룡포(청)', icon: red ? '👑' : '💙', group: 'season',
    speech: red ? '어험~ 과인이 납시었다! 👑' : '세자 저하 행차요~ 💙',
    colors: red ? [{ sw: '#b8202f', col: '#b8202f', tone: '#cf3b47' }, { sw: '#e0a51c', col: '#d99a1a', tone: '#ecb545' }, { sw: '#5b2a7d', col: '#5b2a7d', tone: '#7643a0' }]
      : [{ sw: '#1f4a9c', col: '#1f4a9c', tone: '#3565bd' }, { sw: '#1c2030', col: '#1f2436', tone: '#363d57' }, { sw: '#1d6f66', col: '#1d6f66', tone: '#328d82' }],
    build(c) {
      const { col, tone } = c.pal, dark = mix(col, '#000000', 0.38);
      c.body(shoes({ main: '#1d1a1c', sole: '#ffffff', kind: 'satin', h: 0.1, trim: '#3a3438' }));
      c.cloth('silk');
      c.body(partTop(col, { wrap: [[0, 0.51]], yb: 0.06, flare: { y0: 0.5, r0: 0.34, k: 0.2 }, paint: art(col, (g, side, T) => {
        allOver(T, 0.17, 0.115, (x, y, i, j) => cloud(g, x, y, 0.062, tone, 0.0052, (i + j) % 2 ? 1 : -1));
        PT.hem(g, 0.03, 0.085, dark); if (side !== 'side') { g.save(); for (let i = -8; i < 9; i++) for (let k = 3; k > 0; k--) PT.circle(g, i * 0.085, 0.055, 0.0145 * k, [null, dark, GOLD, '#5fb7a6'][k]); g.restore(); }
        PT.hem(g, 0.112, 0.007, GOLD);
        if (side === 'front') { PT.line(g, [[0.16, 0.95], [0.085, 0.84], [-0.02, 0.78]], 0.06, dark, 'butt'); PT.line(g, [[-0.17, 0.95], [-0.1, 0.84], [0.06, 0.755], [0.13, 0.735]], 0.065, dark, 'butt'); PT.line(g, [[-0.155, 0.95], [-0.075, 0.862], [0.0, 0.83]], 0.03, '#ffffff', 'butt'); PT.line(g, [[0.15, 0.95], [0.085, 0.872], [0.0, 0.83]], 0.03, '#ffffff', 'butt'); }
        if (side === 'back') { PT.line(g, [[-0.18, 0.9], [0, 0.915], [0.18, 0.9]], 0.06, dark); PT.line(g, [[-0.16, 0.935], [0.16, 0.935]], 0.02, '#ffffff'); }
      }) }));
      const S = c.lastSdf();
      c.body(cord(S, [[-0.13, 0.86], [-0.075, 0.803], [0.06, 0.723], [0.13, 0.702]], 0.004, gold()));
      const badge = (x, y, r, dir = 1) => c.body(patch(S, x - r, x + r, y - r, y + r, (g) => dragonBadge(g, x, y, r, dark), { dir, px: 640, metal: 0.42, rough: 0.42, bump: 0.008 }));
      badge(0, 0.335, 0.15); badge(0, 0.68, 0.15, -1); [-1, 1].forEach((s) => badge(s * 0.27, 0.69, 0.078));
      c.sleeves(fitted((g) => { full(g, col); for (let j = 0; j < 5; j++) for (let i = -3; i < 4; i++) cloud(g, (i + (j % 2) * 0.5) / 6, 0.05 - j * 0.085, 0.05, tone, 0.005, i % 2 ? 1 : -1); band(g, -0.4, 0.145, dark); band(g, -0.4, 0.106, GOLD); }, { ...hanbokSleeve(0.055, 0.06), more: (q) => q.ring(-0.253, 0.005, gold(), 0.001) }));
      // jade belt: red leather, gold frames, polished jade plaques
      const y = 0.525; c.body(partBelt('#7c1a20', y, { rx: 0.42, rz: 0.32, tube: 0.03, fit: S }));
      const J = accMat('#8fd3b6', 0.12, 0.05, { envMapIntensity: 0.9 }), G = gold();
      [1, -1].forEach((d) => [-0.27, -0.14, 0, 0.14, 0.27].forEach((x, i) => { const w = i === 2 ? 0.043 : 0.03, q = on((a, b, z) => S(a, b, z) - 0.034, x, y, d); if (q) { q.n.y = 0; q.n.normalize(); } c.body(place(group(mesh(new THREE.BoxGeometry(w * 2, 0.054, 0.018), G), mesh(new THREE.BoxGeometry(w * 2 - 0.018, 0.037, 0.026), J)), q, 0.006)); }));
      c.head(W.royalCap('#0a090c', red ? '#c9343a' : '#2f7fd0'), 'head');
    } });

  const saek = ['#e4574f', '#f6c343', '#5bb974', '#4a8fe0', '#f28cb5', '#ffffff'];
  const hanbok_boy = { id: 'hanbok_boy', name: '색동 한복', icon: '🎎', group: 'season', speech: '설빔 입었어요~ 세배 받으세요! 🎎',
    colors: [{ sw: '#24407c', vest: '#24407c', pants: '#7fa8dc', trim: '#f2c84b' }, { sw: '#c03a4a', vest: '#c03a4a', pants: '#5f7fc0', trim: '#f2c84b' }, { sw: '#2d7d5c', vest: '#2d7d5c', pants: '#e8b7c4', trim: '#f2c84b' }],
    build(c) {
      const p = c.pal, dk = mix(p.vest, '#000000', 0.3);
      trousers(p.pants, 'silk', { wrap: [[0, 0.52]], puff: 0.045, cuff: mix(p.pants, '#1d3a78', 0.5), plain: true, art: (g, s, T) => allOver(T, 0.13, 0.1, (x, y) => PT.circle(g, x, y, 0.008, mix(p.pants, '#ffffff', 0.4))) })(c);
      c.body(shoes({ main: '#2a2d3d', sole: '#ffffff', toe: '#c9343a', kind: 'silk', h: 0.08 }));
      jeogori(c, { top: IVORY, git: '#c9343a', rim: '#ffffff', bow: null, art: (g, s, T) => allOver(T, 0.12, 0.1, (x, y) => petalFlower(g, x, y, 0.014, { a: '#f3e6c8', b: '#efdcb4', core: '#f3e6c8' })),
        sleeve: (g) => { full(g, IVORY); saek.forEach((h, i) => { const y = -0.02 - i * 0.045; band(g, y - 0.045, 0.045, h); band(g, y - 0.0022, 0.0044, i === 5 ? '#e4d9c4' : mix(h, '#ffffff', 0.45)); }); for (let i = -4; i < 5; i++) petalFlower(g, i * 0.125, -0.268, 0.016, { a: '#e4574f', b: '#f28cb5' }); band(g, -0.4, 0.104, '#ffffff'); }, fit: { cuff: [0.022, 0.016, 0.02] } });
      // 배자: a padded silk vest with gold-leaf borders, white fur edge and jade buttons
      c.cloth('silk');
      const inner = c.lastSdf(), vw = (y) => 0.055 + Math.max(0, y - 0.42) * 0.42;
      const sdf = (x, y, z) => { let d = Math.max(inner(x, y, z) - 0.028, torsoSdf(x, y, z) - 0.075, 0.31 - y, y - 0.86); if (z > 0.02) d = Math.max(d, (vw(y) - Math.abs(x)) * Math.min(1, (z - 0.02) / 0.05)); return d; };
      c.body(paintedSDF(sdf, { min: [-0.62, 0.27, -0.5], max: [0.62, 0.9, 0.56] }, [84, 58, 72], art(p.vest, (g, side, T) => { allOver(T, 0.17, 0.13, (x, y) => { petalFlower(g, x, y, 0.028, { a: mix(p.vest, '#ffffff', 0.26), b: mix(p.vest, '#ffffff', 0.12), core: p.trim }); }); goldBand(g, T, 0.32, 0.075, p.trim, 0.102); }), { zc: 0.05, wrap: [[0, 0.51]] }));
      const fur = accMat('#fffdf6', 0.95), pts = (s) => { const o = []; for (let i = 0; i <= 8; i++) { const y = 0.33 + i / 8 * 0.5; o.push([s * (vw(y) + 0.014), y]); } return o; };
      [-1, 1].forEach((s) => { c.body(cord(sdf, pts(s), 0.015, fur)); [0.62, 0.52].forEach((y) => c.body(place(button('#7fc9a8', 0.017, 0.1), on(sdf, s * (vw(y) + 0.045), y), 0.005))); });
      hemCord(c, 0.322, 0.013, fur, 0.06);
      const q = V(0.0, 0.5, 0); void q; void dk;
    } };

  const flowerJeogori = (a, b) => (g, x, y, r) => { peony(g, x, y, r, a, b); leaf(g, x + r * 0.7, y - r * 0.5, r * 0.9, -0.7, '#6fae84'); leaf(g, x - r * 0.7, y - r * 0.5, r * 0.9, PI + 0.7, '#6fae84'); };
  const hanbok_girl = { id: 'hanbok_girl', name: '분홍 치마 한복', icon: '🌸', group: 'season', speech: '한복 입으니까 공주님 같죠? 🌸',
    colors: [{ sw: '#e2557f', skirt: '#e2557f', top: '#fff0ee', git: '#a51f4d', sl: '#fbd3dc', tail: '#a51f4d' }, { sw: '#7a5ac0', skirt: '#7a5ac0', top: '#f6f0ff', git: '#4b2f8e', sl: '#dccdf6', tail: '#e2557f' }, { sw: '#2f8f86', skirt: '#2f8f86', top: '#fff6e2', git: '#d2503f', sl: '#ffe2ae', tail: '#d2503f' }],
    build(c) {
      const p = c.pal, dk = mix(p.skirt, '#000000', 0.2);
      c.cloth('silk'); c.body(shoes({ main: p.sl, sole: '#ffffff', toe: p.skirt, kind: 'silk', h: 0.08, curl: p.skirt }));
      c.body(pleated({ k: 0.335, wrap: [[0.155, 0.66], [0.24, 0.6], [0.36, 0.6], [0.42, 0.48]], paint: art(p.skirt, (g, side, T) => { g.fillStyle = soft(g, 0, 0.02, 0, 0.66, [[0, dk], [0.35, p.skirt], [1, mix(p.skirt, '#ffffff', 0.3)]]); g.fillRect(T.x0, 0, T.x1 - T.x0, 0.7); goldBand(g, T, 0.052, 0.1, undefined, 0.12); allOver(T, 0.24, 0.15, (x, y) => { if (y > 0.2 && y < 0.52) petalFlower(g, x, y, 0.026, { a: mix(p.skirt, '#ffffff', 0.62), b: mix(p.skirt, '#ffffff', 0.3) }); }); }) }));
      const skirt = c.lastSdf(), fl = flowerJeogori(p.git, mix(p.git, '#ffffff', 0.6));
      jeogori(c, { wrap: [[0, 0.45]], top: p.top, git: p.git, yb: 0.56, flare: JEOGORI_OVER_CHIMA, bow: p.tail, bowLen: 0.36, art: (g, side, T) => { allOver(T, 0.1, 0.085, (x, y) => petalFlower(g, x, y, 0.012, { a: mix(p.top, p.skirt, 0.18), b: mix(p.top, p.skirt, 0.1), core: mix(p.top, p.skirt, 0.18) })); if (side === 'front') { fl(g, -0.22, 0.66, 0.036); fl(g, 0.24, 0.72, 0.03); } if (side === 'back') fl(g, 0, 0.7, 0.05); PT.hem(g, 0.55, 0.02, p.git); PT.hem(g, 0.573, 0.004, GOLD); },
        sleeve: (g) => { full(g, p.sl); for (let i = -3; i < 4; i++) for (let j = 0; j < 4; j++) petalFlower(g, (i + (j % 2) * 0.5) / 6, 0.03 - j * 0.07, 0.016, { a: '#ffffff', b: mix(p.sl, '#ffffff', 0.5) }); band(g, -0.31, 0.075, p.git); band(g, -0.235, 0.0055, GOLD); for (let i = -4; i < 5; i++) petalFlower(g, i * 0.125, -0.272, 0.02, { a: '#ffd9a0', b: GOLD }); }, fit: { cuff: [0.075, 0.02, 0.028] } });
      const n = norigae(skirt, -0.13, 0.5, p.skirt); c.body(n); if (n.userData.hang) sway(c, n.userData.hang, n.userData.hang.rotation.x);
      const h = W.hairpin(mix(p.skirt, '#ffffff', 0.25), '#fff0ee', p.git); c.head(h, 'flower'); sway(c, h.userData.drop, 0, 0.12, 2.6);
    } };

  const chuseok = { id: 'chuseok', name: '추석 한복', icon: '🌕', group: 'season', speech: '풍성한 한가위 보내세요~ 🌕',
    colors: [{ sw: '#27376e', coat: '#27376e', pants: '#c9cede', sl: IVORY, pouch: '#b3342f' }, { sw: '#7a3b2a', coat: '#7a3b2a', pants: '#e8dcc2', sl: '#fff6e2', pouch: '#2d7d5c' }, { sw: '#3c5a48', coat: '#3c5a48', pants: '#ded5c0', sl: IVORY, pouch: '#7a5ac0' }],
    build(c) {
      const p = c.pal, tone = mix(p.coat, '#ffffff', 0.16), dk = mix(p.coat, '#000000', 0.3);
      trousers(p.pants, 'silk', { puff: 0.045, under: [0.3, 0.036], cuff: mix(p.pants, p.coat, 0.6), plain: true })(c);
      c.body(shoes({ main: p.coat, sole: '#ffffff', toe: '#f2c84b', kind: 'silk', h: 0.08 }));
      c.cloth('silk');
      const harvest = (g, side, T) => { // harvest-moon night: tone clouds above, silver grass and gold moons at the hem
        allOver(T, 0.2, 0.12, (x, y, i, j) => cloud(g, x, y, 0.05, tone, 0.005, (i + j) % 2 ? 1 : -1)); PT.hem(g, 0.28, 0.04, dk); PT.hem(g, 0.319, 0.005, GOLD);
        for (let i = -9; i < 10; i++) { const x = i * 0.072 + 0.02; PT.curve(g, [[x, 0.32], [x + 0.008, 0.37], [x + 0.034, 0.405 + (i % 3) * 0.012]], 0.004, '#d9c48c'); for (let k = 0; k < 4; k++) PT.circle(g, x + 0.02 + k * 0.005, 0.384 + k * 0.009 + (i % 3) * 0.012, 0.005, '#f2dfa6'); }
      };
      c.body(partTop(p.coat, { wrap: [[0, 0.5]], yb: 0.3, th: 0.05, paint: art(p.coat, (g, side, T) => { harvest(g, side, T); if (side === 'front') { PT.poly(g, [[-0.15, 0.95], [0.15, 0.95], [0.004, 0.64], [-0.004, 0.64]], IVORY); PT.line(g, [[-0.155, 0.95], [0, 0.64], [0, 0.3]], 0.02, dk, 'butt'); PT.line(g, [[0.155, 0.95], [0, 0.64]], 0.02, dk, 'butt'); PT.line(g, [[-0.06, 0.95], [0.012, 0.72]], 0.02, '#ffffff', 'butt'); PT.line(g, [[0.06, 0.95], [0.01, 0.8]], 0.02, '#ffffff', 'butt'); } }) }));
      const S = c.lastSdf(), G = gold(); c.body(cord(S, [[-0.13, 0.9], [-0.065, 0.775], [0, 0.64], [0.0, 0.5], [0.0, 0.33]], 0.0045, G)); c.body(cord(S, [[0.13, 0.9], [0.065, 0.775], [0.006, 0.65]], 0.0045, G));
      [0.57, 0.47].forEach((y) => { const b = group(mesh(new THREE.SphereGeometry(0.026, 22, 14), accMat('#e8932c', 0.12, 0.05, { envMapIntensity: 0.9 }), null, null, [1, 1, 0.55]), mesh(new THREE.TorusGeometry(0.027, 0.006, 8, 28), G)); c.body(place(b, on(S, 0.0, y), 0.008)); });
      // full moon with the rice-pounding rabbit on the back
      c.body(patch(S, -0.17, 0.17, 0.42, 0.76, (g) => { const y = 0.59; PT.circle(g, 0, y, 0.158, '#d9a93f'); PT.circle(g, 0, y, 0.15, '#ffe9ac'); PT.circle(g, -0.05, y + 0.06, 0.028, '#f7d98a'); PT.circle(g, 0.075, y + 0.075, 0.018, '#f7d98a'); const r = '#ffffff', o = '#c98f33'; [[0.008, o], [0, r]].forEach(([e, h]) => { PT.ellipse(g, -0.045, y - 0.035, 0.04 + e, 0.055 + e, h, -0.15); PT.circle(g, -0.025, y + 0.035, 0.034 + e, h); PT.ellipse(g, -0.047, y + 0.09, 0.012 + e, 0.036 + e, h, 0.25); PT.ellipse(g, -0.018, y + 0.095, 0.012 + e, 0.036 + e, h, -0.05); PT.line(g, [[-0.02, y - 0.02], [0.035, y + 0.015]], 0.022 + e * 2, h); }); PT.circle(g, -0.012, y + 0.04, 0.006, '#3b2418'); PT.circle(g, -0.03, y + 0.024, 0.008, '#ffb9c4'); PT.line(g, [[0.045, y + 0.06], [0.045, y - 0.03]], 0.018, '#9a5f33'); PT.line(g, [[0.045, y - 0.03], [0.045, y - 0.055]], 0.03, '#7a4522'); PT.poly(g, [[0.0, y - 0.05], [0.09, y - 0.05], [0.075, y - 0.105], [0.015, y - 0.105]], '#9a5f33'); PT.ellipse(g, 0.045, y - 0.05, 0.045, 0.012, '#fff7ea'); }, { dir: -1, px: 560, metal: 0.15, rough: 0.5 }));
      c.sleeves(fitted((g) => { full(g, p.sl); for (let i = -3; i < 4; i++) for (let j = 0; j < 4; j++) cloud(g, (i + (j % 2) * 0.5) / 6, 0.03 - j * 0.075, 0.042, mix(p.sl, '#d9b56a', 0.4), 0.004, i % 2 ? 1 : -1); band(g, -0.4, 0.15, p.coat); band(g, -0.25, 0.0055, GOLD); }, hanbokSleeve(0.06)));
      c.hand('L', { z: -0.48, x: 0.06 }, W.pouch(p.pouch, '#f7c7a0'), V(0, 1, 0), V(0, 0, 1), false);
    } };

  const songpyeon = { id: 'songpyeon', name: '송편 한복', icon: '🍡', group: 'season', speech: '냠냠~ 송편 너무 맛있어요! 🍡', get arms() { return SONGPYEON_ARMS; },
    colors: [{ sw: '#b7a2ea', top: '#c9b8f2', git: '#7a5fc4', pants: '#6a7cc0', cake: '#f6a9c6' }, { sw: '#a9cf8a', top: '#cfe6b4', git: '#4f8a55', pants: '#e6d7ae', cake: '#ffffff' }, { sw: '#f6b48e', top: '#ffd9bf', git: '#d2603f', pants: '#8fb7a4', cake: '#a9cf8a' }],
    build(c) {
      const p = c.pal, cakes = ['#ffffff', '#f7b3c9', '#b5d79a', '#f7e08e'];
      const cake = (g, x, y, r, hex, a = 0) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(r, r); [[1.12, mix(p.git, '#ffffff', 0.25)], [1, hex]].forEach(([k, h]) => { g.fillStyle = h; g.beginPath(); g.moveTo(-k, -0.3); g.bezierCurveTo(-k, 0.95 * k, k, 0.95 * k, k, -0.3); g.bezierCurveTo(0.5, -0.62 * k, -0.5, -0.62 * k, -k, -0.3); g.fill(); }); PT.curve(g, [[-0.62, 0.12], [0, 0.5], [0.62, 0.12]], 0.09, mix(p.git, '#ffffff', 0.55)); g.restore(); };
      const pine = (g, x, y, s, a) => { for (let i = -3; i < 4; i++) PT.line(g, [[x, y], [x + Math.cos(a + i * 0.2) * s, y + Math.sin(a + i * 0.2) * s]], 0.0035, '#5c9b63'); };
      trousers(p.pants, 'silk', { puff: 0.045, under: [0.34, 0.026], cuff: mix(p.pants, '#26306a', 0.45), plain: true })(c);
      c.body(shoes({ main: '#fbf7ff', sole: '#ffffff', toe: p.git, kind: 'silk', h: 0.08 }));
      jeogori(c, { wrap: [[0, 0.475]], top: p.top, git: p.git, hem: mix(p.top, p.git, 0.45), bow: p.git, fit: { fit: 0.014, cuff: [0.062, 0.012, 0.018], hang: SONGPYEON_ARMS },
        art: (g, side, T) => allOver(T, 0.19, 0.12, (x, y, i, j) => { pine(g, x + 0.075, y + 0.02, 0.035, 0.9 + i); cake(g, x, y, 0.026, cakes[(((i + j * 2) % 4) + 4) % 4], 0.3 * Math.sin(i * 7 + j)); }),
        sleeve: (g) => { full(g, p.top); for (let i = -3; i < 4; i++) for (let j = 0; j < 4; j++) cake(g, (i + (j % 2) * 0.5) / 6, 0.03 - j * 0.075, 0.02, cakes[((i + 6) % 6 + j) % 4], (i + 6) % 6); band(g, -0.31, 0.062, '#ffffff'); band(g, -0.248, 0.005, GOLD); }, rim: '#ffffff' });
      c.hand('R', SONGPYEON_ARMS.r, W.songpyeon(p.cake), V(0, 1, 0), V(0, 0, 1));
      const table = propSongpyeonTable(); table.scale.setScalar(1.35); table.position.set(0.46, 0, 0.44); table.rotation.y = -0.5; c.floor(table);
    } };

  const liberation = { id: 'liberation', name: '광복절 한복', icon: '🇰🇷', group: 'season', speech: '대한독립 만세! 기억하겠습니다 🇰🇷', arms: { l: null, r: { z: 0.85, x: -0.45 } },
    colors: [{ sw: '#2a2b33', vest: '#2a2b33' }, { sw: '#8b8f98', vest: '#8b8f98' }, { sw: '#25407a', vest: '#25407a' }],
    build(c) {
      const p = c.pal, lt = '#fbfaf5';
      trousers('#f7f5ee', 'ramie', { puff: 0.045, under: [0.32, 0.05], cuff: '#dcd9cd', plain: true })(c);
      c.body(shoes({ main: '#fdfcf8', sole: '#d8d4c6', toe: p.vest, kind: 'ramie', h: 0.08 }));
      jeogori(c, { kind: 'ramie', top: lt, git: '#ece8da', bow: null, sleeve: (g) => { full(g, lt); band(g, -0.4, 0.14, '#ece8da'); }, fit: { cuff: [0.05, 0.018, 0.022] } });
      // 조끼: a dark waistcoat over white ramie, and the rose of Sharon on the chest
      c.cloth('twill'); const inner = c.lastSdf(), vw = (y) => Math.max(0, y - 0.52) * 0.5;
      const sdf = (x, y, z) => { let d = Math.max(inner(x, y, z) - 0.022, torsoSdf(x, y, z) - 0.068, 0.32 - y, y - 0.86); if (z > 0.02) d = Math.max(d, ((y > 0.52 ? vw(y) : -1) - Math.abs(x)) * Math.min(1, (z - 0.02) / 0.05)); return d; };
      c.body(paintedSDF(sdf, { min: [-0.62, 0.28, -0.5], max: [0.62, 0.9, 0.56] }, [84, 58, 72], art(p.vest, (g, side) => { if (side === 'front') { PT.line(g, [[0, 0.3], [0, 0.52]], 0.005, mix(p.vest, '#000000', 0.5), 'butt'); [-1, 1].forEach((s) => { PT.line(g, [[s * 0.13, 0.42], [s * 0.26, 0.425]], 0.02, mix(p.vest, '#ffffff', 0.12), 'butt'); }); } PT.hem(g, 0.32, 0.012, mix(p.vest, '#ffffff', 0.15)); }), { zc: 0.05 }));
      { const e = accMat(mix(p.vest, '#ffffff', 0.12), 0.7), q = []; for (let i = 0; i <= 14; i++) { const t = i / 7 - 1, y = 0.525 + 0.32 * Math.abs(t); q.push([Math.sign(t || 1) * (vw(y) + 0.008), y]); } c.body(cord(sdf, q, 0.0055, e, 1, 0.4, 60)); } // bound neckline
      c.body(buttons(sdf, [[0, 0.49], [0, 0.42], [0, 0.355]], '#d5dae0', 0.015, 0.85));
      c.body(patch(sdf, -0.285, -0.135, 0.565, 0.715, (g) => { leaf(g, -0.18, 0.61, 0.045, -0.9, '#3f8a55'); leaf(g, -0.24, 0.61, 0.045, PI + 0.9, '#3f8a55'); petalFlower(g, -0.21, 0.645, 0.056, { a: '#ffd3e2', b: '#c2185b', core: '#ffe27a', notch: false }); }, { px: 256, bump: 0.006 }));
      const flag = propFlagPole();
      c.hand('R', { z: 0.85, x: -0.45 }, flag, V(0.22, 1, 0.32), V(-0.35, 0, 1));
      c.onUpdate((t) => waveUpdate(flag.userData.wave, t));
    } };

  // ---------- travel ----------
  const t_seoul = { id: 't_seoul', name: '서울 여행자', icon: '🧳', group: 'travel', speech: '서울 여행 출발~! 🧳', arms: { l: { z: -0.75, x: 0.0 }, r: { z: 2.3, x: -0.25 } },
    colors: [{ sw: '#24407c', body: '#24407c', sl: '#f6efdd', cap: '#24407c', bag: '#c9343a' }, { sw: '#2d6b4f', body: '#2d6b4f', sl: '#f6efdd', cap: '#2d6b4f', bag: '#e8a33c' }, { sw: '#e8829b', body: '#e8829b', sl: '#ffffff', cap: '#e8829b', bag: '#5a7fd0' }],
    build(c) {
      const p = c.pal, dk = mix(p.body, '#000000', 0.28);
      trousers('#5d7fae', 'denim', { cuff: '#89a6cc', art: (g, side) => { if (side === 'front') [-1, 1].forEach((s) => { g.fillStyle = soft(g, 0, 0.08, 0, 0.42, [[0, 'rgba(255,255,255,0)'], [0.5, 'rgba(255,255,255,.22)'], [1, 'rgba(255,255,255,0)']]); g.fillRect(s * 0.18 - 0.05, 0.08, 0.1, 0.34); }); if (side === 'side') seam(g, [[0.04, 0], [0.04, 0.6]], '#e8b060'); } })(c);
      c.body(shoes({ main: '#ffffff', sole: '#ffffff', toe: '#f1efe8', lace: '#ffffff', line: p.body, h: 0.092 }));
      c.cloth('knit');
      c.body(partTop(p.body, { wrap: true, yb: 0.31, th: 0.046, paint: art(p.body, (g, side) => {
        ribs(g, 0.29, 0.07, p.sl, mix(p.sl, '#000000', 0.12)); band(g, 0.318, 0.012, p.body);
        if (side === 'front') { PT.line(g, [[0, 0.36], [0, 0.95]], 0.02, dk, 'butt'); [-1, 1].forEach((s) => PT.line(g, [[s * 0.16, 0.5], [s * 0.22, 0.41]], 0.016, p.sl, 'round')); PT.line(g, [[-0.15, 0.93], [0, 0.835], [0.15, 0.93]], 0.055, p.sl); PT.line(g, [[-0.15, 0.93], [0, 0.835], [0.15, 0.93]], 0.012, p.body); }
        if (side === 'back') PT.line(g, [[-0.16, 0.9], [0, 0.91], [0.16, 0.9]], 0.05, p.sl);
      }) }));
      const S = c.lastSdf();
      c.body(buttons(S, [[0, 0.76], [0, 0.42]], '#ffffff', 0.016, 0.1));
      c.body(patch(S, 0.045, 0.215, 0.6, 0.77, (g) => { g.save(); g.scale(1, -1); g.font = '900 0.128px "Inter", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 0.026; g.strokeStyle = p.sl; g.strokeText('S', 0.129, -0.69); g.fillStyle = p.bag; g.fillText('S', 0.129, -0.69); g.restore(); }, { px: 256, bump: 0.012, rough: 0.95 }));
      c.sleeves(sleeves((g) => { full(g, p.sl); ribs(g, -0.31, 0.06, p.body, dk, 0.03); band(g, -0.295, 0.012, p.sl); [-0.1, -0.13].forEach((y) => band(g, y, 0.014, p.body)); }, { flare: 0.06, kind: 'cotton', rim: p.body }));
      c.head(headCap(p.cap, 'SEOUL'), 'head');
      c.cloth(null); c.body(W.daypack(p.bag, S));
      const cam = buildCamera(); cam.scale.setScalar(0.5); cam.position.set(0, 0.5, (frontZ(S, 0, 0.5) || 0.33) + 0.045); c.body(cam); c.body(partNeckStrap('#4a3222', [0, 0.545, cam.position.z + 0.005]));
      const sc = W.trunk(p.bag); sc.position.set(-0.66, 0, 0.06); c.body(sc, 'hand');
    } };

  const t_blossom = { id: 't_blossom', name: '벚꽃 한복', icon: '💮', group: 'travel', speech: '벚꽃 보러 왔어요~ 💮', get arms() { return BLOSSOM_ARMS; },
    colors: [{ sw: '#f9b9c8', a: '#f59db4', b: '#fff2f2', top: '#fffaf2', git: '#7cc4b0', sl: '#d9f0e6', petal: '#ffffff' }, { sw: '#b9c8f4', a: '#8fa6e6', b: '#f1f4ff', top: '#fffaf6', git: '#f08fae', sl: '#e2e9ff', petal: '#ffe3ec' }, { sw: '#ffe0a6', a: '#f7b45f', b: '#fff6e0', top: '#fffdf6', git: '#e2686f', sl: '#ffe9c8', petal: '#ffffff' }],
    build(c) {
      const p = c.pal, blossom = (g, x, y, r, rot) => petalFlower(g, x, y, r, { a: p.petal, b: mix(p.a, '#ffffff', 0.35), core: '#e2607f', rot });
      c.body(shoes({ main: mix(p.a, '#ffffff', 0.4), sole: '#ffffff', toe: '#ffffff', kind: 'silk', h: 0.08 })); c.cloth('silk');
      c.body(pleated({ k: 0.345, n: 22, paint: (g, side, T) => {
        g.fillStyle = soft(g, 0, 0.02, 0, 0.66, [[0, p.a], [0.45, mix(p.a, p.b, 0.6)], [1, p.b]]); g.fillRect(T.x0 - 1, T.y0 - 1, 4, 3);
        const bough = (x, s) => { PT.curve(g, [[x, 0.02], [x + s * 0.05, 0.15], [x + s * 0.02, 0.27], [x + s * 0.14, 0.4]], 0.012, '#9a6a58'); PT.curve(g, [[x + s * 0.04, 0.17], [x + s * 0.12, 0.22], [x + s * 0.18, 0.21]], 0.007, '#9a6a58'); [[0.05, 0.14, 0.04], [0.02, 0.27, 0.045], [0.14, 0.4, 0.04], [0.17, 0.21, 0.036], [0.09, 0.33, 0.03], [-0.03, 0.2, 0.026]].forEach(([a, b, r], i) => blossom(g, x + s * a, b, r, i)); };
        [-0.42, -0.02, 0.3, 0.62, -0.64].forEach((x, i) => bough(x, i % 2 ? -1 : 1)); for (let i = 0; i < 26; i++) { const x = ((i * 0.618) % 1 - 0.5) * 1.2, y = 0.06 + ((i * 0.37) % 1) * 0.52; PT.ellipse(g, x, y, 0.011, 0.007, p.petal, i); } PT.hem(g, 0.0, 0.034, mix(p.a, '#c2395e', 0.35)); PT.hem(g, 0.034, 0.005, GOLD);
      } }));
      const skirt = c.lastSdf();
      jeogori(c, { wrap: true, top: p.top, git: p.git, yb: 0.56, flare: JEOGORI_OVER_CHIMA, bow: p.git, bowLen: 0.36, round: true, pose: BLOSSOM_ARMS, sleeveFlare: 0.25,
        art: (g, side) => { if (side === 'side') return; PT.curve(g, [[0.36, 0.56], [0.24, 0.64], [0.2, 0.74], [0.27, 0.82]], 0.008, '#9a6a58'); [[0.24, 0.64, 0.032], [0.2, 0.73, 0.027], [0.3, 0.6, 0.024]].forEach(([a, b, r], i) => blossom(g, a, b, r, i)); },
        sleeve: (g) => { full(g, p.top); g.fillStyle = soft(g, 0, -0.31, 0, 0.0, [[0, p.sl], [1, p.top]]); g.fillRect(-1, -0.31, 3, 0.31); for (let i = 0; i < 12; i++) for (const k of [-1, 0, 1]) blossom(g, ((i * 0.618) % 1) - 0.5 + k, -0.23 + ((i * 0.37) % 1) * 0.22, 0.02 + (i % 3) * 0.005, i); band(g, -0.31, 0.035, p.git); }, rim: p.git });
      const n = norigae(skirt, -0.13, 0.5, p.git, '#ffb9cb'); c.body(n); if (n.userData.hang) sway(c, n.userData.hang, n.userData.hang.rotation.x);
      const h = W.hairpin(mix(p.a, '#ffffff', 0.5), '#ffffff', p.git); c.head(h, 'flower'); sway(c, h.userData.drop, 0, 0.12, 2.6);
      // petals drifting down around the skirt
      const pm = accMat('#ffd3df', 0.6, 0, { side: THREE.DoubleSide }), pg = new THREE.CircleGeometry(0.024, 10), fall = []; for (let i = 0; i < 9; i++) { const m = mesh(pg, pm, null, null, [1, 0.7, 1]); fall.push(m); c.body(m); }
      c.onUpdate((t) => fall.forEach((m, i) => { const k = (t * 0.16 + i / 9) % 1, a = i * 2.4 + t * 0.35, r = 0.78 + 0.14 * Math.sin(i * 5); m.position.set(Math.sin(a) * r, 1.5 - k * 1.46, Math.cos(a) * r * 0.75); m.rotation.set(t * 1.7 + i, t * 1.3 + i * 2, t); const s = Math.min(1, k * 8, (1 - k) * 8); m.scale.set(s, s * 0.7, s); }));
    } };

  const t_seonbi = { id: 't_seonbi', name: '선비', icon: '🎩', group: 'travel', speech: '어서 오시게, 한양 구경 시켜드리리다 🎩', arms: { l: null, r: { z: 1.3, x: -0.7 } },
    colors: [{ sw: '#bcd9d6', robe: '#d3e8e4', edge: '#26375f', fan: '#ffffff' }, { sw: '#26375f', robe: '#2b4175', edge: '#f1e7d0', fan: '#fff6e2' }, { sw: '#efe3c8', robe: '#f6eedb', edge: '#5b3a2c', fan: '#ffffff' }],
    build(c) {
      const p = c.pal, tone = mix(p.robe, p.edge, 0.14);
      trousers('#f6f0e2', 'ramie', { puff: 0, cuff: '#d6c9ab', plain: true })(c); // slim: puffed legs came through both sides of the robe
      c.body(shoes({ main: '#1d1b20', sole: '#ffffff', kind: 'satin', h: 0.085, toe: '#2c2a31' }));
      jeogori(c, { wrap: [[0, 0.51]], kind: 'ramie', top: p.robe, git: p.edge, yb: 0.12, flare: { y0: 0.5, r0: 0.34, k: 0.2 }, bow: p.edge, bowLen: 0.3, hem: p.edge,
        art: (g, side, T) => { allOver(T, 0.17, 0.115, (x, y, i, j) => cloud(g, x, y, 0.045, tone, 0.004, (i + j) % 2 ? 1 : -1)); if (side === 'front') PT.line(g, [[0.075, 0.6], [0.1, 0.12]], 0.024, p.edge, 'butt'); if (side === 'back') { PT.line(g, [[0, 0.12], [0, 0.45]], 0.006, tone, 'butt'); } },
        sleeve: (g) => { full(g, p.robe); for (let i = -3; i < 4; i++) for (let j = 0; j < 4; j++) cloud(g, (i + (j % 2) * 0.5) / 6, 0.03 - j * 0.075, 0.04, tone, 0.004, i % 2 ? 1 : -1); band(g, -0.4, 0.136, p.edge); }, fit: { puff: 0.06, cuff: [0.046, 0.024, 0.03] } });
      const S = c.lastSdf(); // 세조대: a slim silk cord belt with two tassels
      c.body(partBelt('#b3342f', 0.485, { tube: 0.0125, fit: S }));
      [[-0.09, 0], [-0.055, 0.5]].forEach(([x, k]) => { const a = on(S, x, 0.485), b = on(S, x - 0.01, 0.3 - k * 0.04); if (!a || !b) return; c.body(accRod(a.p.addScaledVector(a.n, 0.014), b.p.clone().addScaledVector(b.n, 0.02), 0.0065, accMat('#b3342f', 0.6))); c.body(mesh(new THREE.CylinderGeometry(0.007, 0.021, 0.085, 14), accMat('#b3342f', 0.75), [b.p.x + b.n.x * 0.024, b.p.y - 0.045, b.p.z + b.n.z * 0.03], [-0.12, 0, 0])); });
      const fan = W.foldFan((x, w, h) => { x.fillStyle = p.fan; x.fillRect(0, 0, w, h); const q = x.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(120,160,170,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(38,55,95,.8)'; x.beginPath(); x.moveTo(0, h * 0.8); [[0.15, 0.45], [0.27, 0.66], [0.42, 0.28], [0.58, 0.6], [0.72, 0.42], [0.86, 0.68], [1, 0.52]].forEach(([a, b]) => x.lineTo(a * w, b * h)); x.lineTo(w, h * 0.8); x.fill(); x.fillStyle = 'rgba(38,55,95,.28)'; x.beginPath(); x.moveTo(0, h * 0.95); x.quadraticCurveTo(w * 0.3, h * 0.55, w * 0.62, h * 0.8); x.quadraticCurveTo(w * 0.85, h * 0.6, w, h * 0.95); x.fill(); x.fillStyle = '#d8463a'; x.beginPath(); x.arc(w * 0.76, h * 0.2, 46, 0, TAU); x.fill(); });
      c.hand('R', { z: 1.3, x: -0.7 }, fan, V(0.95, 1, 0.16), V(0, 0, 1)); c.onUpdate((t) => { fan.rotation.y = Math.sin(t * 5) * 0.24; });
      c.head(W.gat(), 'head');
    } };

  const t_kpop = { id: 't_kpop', name: 'K-팝 아이돌', icon: '🎤', group: 'travel', speech: '오늘 무대 찢었다! 🎤✨', arms: { l: { z: -0.15, x: -2.05 }, r: { z: 0.35, x: -0.3 } },
    colors: [{ sw: '#b3202c' }, { sw: '#2f56c4', tint: { from: 0.98, to: 0.61 } }, { sw: '#8a3fd0', tint: { from: 0.98, to: 0.76 } }],
    build(c) {
      const glow = c.pal.sw === '#b3202c' ? '#ff4f6d' : c.pal.sw === '#2f56c4' ? '#4f9bff' : '#b96bff';
      trousers('#121215', 'satin', { art: (g, side) => { if (side === 'side') PT.line(g, [[0.04, 0], [0.04, 0.6]], 0.02, '#c9ced6', 'butt'); } })(c);
      c.body(shoes({ main: '#121215', sole: '#f4f5f8', toe: '#24242a', lace: '#d5dae0', line: glow, kind: 'satin', h: 0.098 }));
      c.cloth('cotton');
      c.body(partTop('#141416', { wrap: true, yb: 0.4, th: 0.04, paint: art('#141417', (g, side, T) => {
        for (let i = 0; i < 210; i++) { const x = ((i * 0.618) % 1 - 0.5) * 1.24, y = 0.4 + ((i * 0.7548) % 1) * 0.55; PT.circle(g, x, y, 0.0022 + (i % 3) * 0.0012, i % 5 ? '#4a4c56' : '#d9dde6'); }
        if (side === 'front') { PT.line(g, [[0.012, 0.42], [0.012, 0.8]], 0.024, '#1f1f24', 'butt'); PT.line(g, [[0.16, 0.66], [0.27, 0.66]], 0.012, '#33333b', 'butt'); PT.line(g, [[0.16, 0.66], [0.16, 0.58], [0.27, 0.58], [0.27, 0.66]], 0.005, '#33333b'); }
        if (side === 'back') T.text('CHIBI:ON', 0, 0.63, 0.085, '#d9dde6', { mirror: true });
      }) }));
      const shirt = c.lastSdf(); c.body(buttons(shirt, [[0.012, 0.74], [0.012, 0.65], [0.012, 0.56], [0.012, 0.47]], '#d5dae0', 0.0115, 0.9));
      c.sleeves(sleeves((g) => { full(g, '#141417'); for (let i = 0; i < 90; i++) PT.circle(g, ((i * 0.618) % 1) - 0.5, -0.15 + ((i * 0.7548) % 1) * 0.24, 0.003, i % 4 ? '#4a4c56' : '#d9dde6'); band(g, -0.155, 0.02, '#26262c'); band(g, -0.132, 0.004, '#d5dae0'); }, { y1: -0.155, flare: 0.12, rim: '#26262c' }));
      const cm = accMat('#1f1f24', 0.4, 0.1, { side: THREE.DoubleSide });
      [-1, 1].forEach((s) => { const pts = []; for (let i = 0; i <= 10; i++) { const k = i / 10, x = s * (0.035 + 0.15 * k), y = 0.8 - 0.12 * k; pts.push(V(x, y, (frontZ(shirt, x, y, 0.8, 0.02) || 0.26) + 0.01)); } c.body(ribbonStrip(pts, 0.065, cm)); });
      // two silver chains across the chest, with a small star
      const chain = (pts, n) => { const q = new THREE.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0))), m = silver(); for (let i = 0; i <= n; i++) { const a = q.getPoint(i / n), o = on(shirt, a.x, a.y); if (o) c.body(place(mesh(new THREE.TorusGeometry(0.0082, 0.0028, 6, 12), m), o, 0.008, i % 2 ? 0.9 : 0.2)); } };
      chain([[-0.13, 0.8], [-0.07, 0.68], [0.02, 0.63], [0.1, 0.69], [0.14, 0.8]], 26); chain([[0.18, 0.62], [0.1, 0.545], [0.02, 0.535]], 14);
      const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 + PI / 2, r = i % 2 ? 0.0125 : 0.028; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } st.closePath(); c.body(place(mesh(new THREE.ExtrudeGeometry(st, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2 }), silver()), on(shirt, 0.02, 0.608), 0.008));
      c.cloth('twill'); c.body(kpopTartanWrap()); const wrap = c.lastSdf(); c.cloth(null);
      const bz = frontZ(wrap, -0.05, 0.487, 0.8, 0.02) || 0.32, buckle = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 6, 4), silver()); buckle.rotation.z = PI / 4; buckle.scale.set(1.25, 0.9, 1); buckle.position.set(-0.05, 0.487, bz + 0.008); c.body(buckle);
      [0.1, 0.17, 0.24].forEach((x) => c.body(ball(0.008, '#d6dade', [x, 0.487, (frontZ(wrap, x, 0.487, 0.8, 0.02) || 0.3) + 0.004], [1, 1, 0.5], 0.25, 0.9)));
      const L = new THREE.Group(), R = new THREE.Group(); [L, R].forEach((g) => g.add(chainBracelet(-0.275))); c.sleeves({ L, R });
      const mc = W.mic(glow); mc.traverse((o) => { if (o.material && o.material.emissiveIntensity > 0.5 && o.material.emissive.r + o.material.emissive.b > 0.1) { o.userData.keepHue = true; c.onUpdate((t) => { o.material.emissiveIntensity = 0.55 + 0.35 * Math.sin(t * 6); }); } });
      c.hand('L', { z: -0.15, x: -2.05 }, mc, V(0.3, 1, 0.4), V(0, 0, 1));
      c.onEquip(() => { const hp = getHeadScreenPos(); spawnParticles(['🎵', '🎶', '✨'], hp.x, hp.y + 60, 8); });
    } };

  const t_soccer = { id: 't_soccer', name: '축구 대표팀', icon: '⚽', group: 'travel', speech: '대~한민국! 짝짝짝 짝짝! ⚽', arms: { l: { z: -0.3, x: -1.35 }, r: { z: 0.3, x: -1.35 } },
    colors: [{ sw: '#d61f33', a: '#d61f33', b: '#ee4455', shorts: '#16171c', line: '#ffffff' }, { sw: '#ffffff', a: '#f8f8f6', b: '#e6e9ef', shorts: '#f8f8f6', line: '#d61f33' }, { sw: '#17181e', a: '#17181e', b: '#2b2d38', shorts: '#17181e', line: '#e2b247' }],
    build(c) {
      const p = c.pal;
      trousers(p.shorts, 'satin', { yb: 0.2, plain: true, art: (g, side) => { if (side === 'side') { PT.line(g, [[0.0, 0.1], [0.05, 0.6]], 0.05, p.a === p.shorts ? p.line : p.a, 'butt'); PT.line(g, [[0.035, 0.1], [0.085, 0.6]], 0.01, p.line, 'butt'); } PT.hem(g, 0.18, 0.032, p.line); } })(c);
      c.cloth('knit'); c.body(partSocks(p.a, 0.035, 0.2, { band: p.line }));
      c.body(shoes({ main: p.line, sole: '#22232a', toe: p.a, lace: '#ffffff', kind: 'satin', h: 0.088 })); c.cloth('satin');
      c.body(partTop(p.a, { wrap: [[0, 0.455]], yb: 0.32, paint: art(p.a, (g, side, T) => {
        for (let j = 0; j < 9; j++) for (let i = -9; i < 10; i++) { const x = i * 0.13 + (j % 2) * 0.065, y = 0.3 + j * 0.08; g.fillStyle = p.b; g.beginPath(); g.moveTo(x - 0.065, y); g.quadraticCurveTo(x, y + 0.05, x + 0.065, y + 0.02); g.quadraticCurveTo(x, y + 0.02, x - 0.065, y); g.fill(); } // tiger stripes, tone on tone
        PT.hem(g, 0.3, 0.036, p.line);
        if (side === 'front') { PT.line(g, [[-0.14, 0.95], [0, 0.8], [0.14, 0.95]], 0.034, p.line); T.text('7', -0.16, 0.655, 0.085, p.line); }
        if (side === 'back') { PT.line(g, [[-0.16, 0.91], [0.16, 0.91]], 0.03, p.line); T.text('KOREA', 0, 0.765, 0.075, p.line, { mirror: true, weight: '900' }); T.text('7', 0, 0.57, 0.25, p.line, { mirror: true, weight: '900' }); }
      }) }));
      const S = c.lastSdf();
      c.body(patch(S, 0.09, 0.23, 0.59, 0.73, (g) => { const s = (k, h) => { g.fillStyle = h; g.beginPath(); g.moveTo(0.16 - 0.055 * k, 0.66 + 0.052 * k); g.lineTo(0.16 + 0.055 * k, 0.66 + 0.052 * k); g.quadraticCurveTo(0.16 + 0.055 * k, 0.66 - 0.04 * k, 0.16, 0.66 - 0.066 * k); g.quadraticCurveTo(0.16 - 0.055 * k, 0.66 - 0.04 * k, 0.16 - 0.055 * k, 0.66 + 0.052 * k); g.fill(); }; s(1, GOLD); s(0.86, '#ffffff'); crestPatch(g, 0.16, 0.668, 0.045); PT.line(g, [[0.135, 0.618], [0.185, 0.618]], 0.008, GOLD); }, { px: 256, bump: 0.008 }));
      c.sleeves(sleeves((g, s) => { full(g, p.a); band(g, -0.12, 0.022, p.line); if (s.left) { band(g, -0.09, 0.045, '#f2c84b'); g.save(); g.translate(0.25, -0.068); g.scale(s.left ? -1 / 2.6 : 1 / 2.6, -1); g.font = '900 0.05px "Inter", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#17181e'; g.fillText('C', 0, 0); g.restore(); } }, { y1: -0.12, kind: 'satin', rim: p.line }));
      c.cloth(null); const b = W.football('#1c2f66', '#d61f33'); b.position.set(0.48, 0.15, 0.30); c.floor(b); c.onUpdate((t) => { b.rotation.set(Math.sin(t * 0.8) * 0.25, 0, Math.cos(t * 0.8) * 0.25); });
      const banner = heldFlag(0.8, 0.52, propFlagTex()); banner.position.set(0, 0.7, 0.4); c.body(banner, 'hand'); c.onUpdate((t) => heldFlagUpdate(banner, t));
    } };

  const t_taekwondo = { id: 't_taekwondo', name: '태권도', icon: '🥋', group: 'travel', speech: '태권! 얍! 🥋', arms: { l: { z: -0.35, x: -1.3 }, r: { z: 0.35, x: -0.7 } },
    colors: [{ sw: '#17171c', belt: '#17171c', trim: '#17171c' }, { sw: '#c9242f', belt: '#c9242f', trim: '#c9242f' }, { sw: '#2456b8', belt: '#2456b8', trim: '#2456b8' }],
    build(c) {
      const p = c.pal, w = '#fbfbf9';
      trousers(w, 'ramie', { puff: 0.03, plain: true, art: (g, side) => { if (side === 'side') [0.02, 0.05].forEach((x) => PT.line(g, [[x, 0], [x, 0.6]], 0.011, p.trim, 'butt')); } })(c);
      c.cloth('ramie');
      c.body(partTop(w, { yb: 0.26, th: 0.045, flare: { y0: 0.42, r0: 0.37, k: 0.3 }, paint: art(w, (g, side, T) => {
        if (side === 'front') { PT.line(g, [[0.16, 0.95], [0.02, 0.6]], 0.062, p.trim, 'butt'); PT.line(g, [[-0.16, 0.95], [0.1, 0.4]], 0.068, p.trim, 'butt'); seam(g, [[-0.185, 0.95], [0.075, 0.4]], '#d9d9d4'); }
        if (side === 'back') { PT.line(g, [[-0.16, 0.9], [0, 0.915], [0.16, 0.9]], 0.06, p.trim); T.text('태권도', 0, 0.68, 0.125, p.trim, { mirror: true }); T.text('TAEKWONDO', 0, 0.575, 0.05, p.trim, { mirror: true, weight: '900' }); }
        PT.hem(g, 0.25, 0.018, '#e9e9e4');
      }) }));
      const S = c.lastSdf();
      c.body(patch(S, -0.3, -0.16, 0.6, 0.74, (g) => { PT.circle(g, -0.23, 0.67, 0.064, p.trim); crestPatch(g, -0.23, 0.67, 0.058); g.save(); g.translate(-0.23, 0.67); for (let i = 0; i < 24; i++) { g.rotate(TAU / 24); g.fillStyle = p.trim; g.fillRect(0.046, -0.002, 0.007, 0.004); } g.restore(); }, { px: 256 }));
      c.sleeves(sleeves((g) => { full(g, w); [0.22, 0.28].forEach((x) => { g.fillStyle = p.trim; g.fillRect(x - 0.011, -0.31, 0.022, 0.5); }); band(g, -0.31, 0.03, '#efefea'); }, { flare: 0.1, kind: 'ramie', rim: '#efefea' }));
      // belt: flat tube, square knot, two ends with gold embroidery
      c.body(partBelt(p.belt, 0.415, { tube: 0.034, fit: S })); const q = on((x, y, z) => S(x, y, z) - 0.02, 0.0, 0.415), M = clothMat(p.belt, 'twill'), G = accMat('#e2b247', 0.45, 0.4);
      if (q) { const k = group(mesh(new THREE.BoxGeometry(0.075, 0.062, 0.05), M), mesh(new THREE.TorusGeometry(0.034, 0.017, 10, 24), M, [0, 0, 0.018], null, [1.1, 0.8, 1])); c.body(place(k, q, 0.014));
        [[0.055, 0.24, 0.2], [-0.05, -0.22, 0.17]].forEach(([x, r, L]) => { const e = new THREE.Group(); e.position.set(x * 0.35, 0.395, q.p.z + 0.03); e.rotation.set(-0.2, 0, r); e.add(mesh(new THREE.BoxGeometry(0.054, L, 0.018), M, [0, -L / 2, 0])); [0.028, 0.046, 0.064].forEach((y) => e.add(mesh(new THREE.BoxGeometry(0.0555, 0.007, 0.0195), G, [0, -L + y, 0]))); c.body(e); }); }
    } };

  const t_suit = { id: 't_suit', name: '블랙 수트', icon: '🕺', group: 'travel', speech: '오빤~ 스타일! 🕺😎', arms: { l: { z: 0.4, x: -1.2 }, r: { z: -0.35, x: -1.0 } },
    colors: [{ sw: '#1a1a20', a: '#1c1c22', lap: '#0c0c10', sq: '#ffffff' }, { sw: '#f4f1ea', a: '#f6f3ec', lap: '#1a1a20', sq: '#c9242f', pants: '#1a1a20' }, { sw: '#7a1830', a: '#7a1830', lap: '#17171c', sq: '#f2c84b', pants: '#17171c' }, { sw: '#1f3b8c', a: '#1f3b8c', lap: '#0f1a3c', sq: '#ffffff', pants: '#14214d' }],
    build(c) {
      const p = c.pal, dk = mix(p.a, '#000000', 0.35);
      trousers(p.pants || '#17171c', 'twill', { art: (g, side) => { if (side === 'side') PT.line(g, [[0.04, 0], [0.04, 0.6]], 0.026, '#33343d', 'butt'); } })(c);
      c.body(shoes({ main: '#101014', sole: '#2b2b32', toe: '#1d1d24', lace: '#2b2b32', kind: 'satin', h: 0.082 }));
      c.cloth('twill');
      c.body(partTop(p.a, { yb: 0.27, th: 0.046, paint: art(p.a, (g, side) => {
        if (side === 'front') { PT.poly(g, [[-0.14, 0.96], [0.14, 0.96], [0, 0.5]], '#ffffff'); [-1, 1].forEach((s) => [0.022, 0.038, 0.054].forEach((x) => PT.line(g, [[s * x, 0.55], [s * x, 0.92]], 0.0024, '#dcdcd8', 'butt'))); PT.line(g, [[0, 0.5], [0.012, 0.26]], 0.005, dk, 'butt'); [-1, 1].forEach((s) => PT.line(g, [[s * 0.15, 0.4], [s * 0.27, 0.405]], 0.018, p.lap, 'butt')); }
        if (side === 'back') PT.line(g, [[0, 0.26], [0, 0.9]], 0.004, dk, 'butt');
      }) }));
      const S = c.lastSdf(), sat = clothMat(p.lap, 'satin', { side: THREE.DoubleSide });
      // satin shawl lapels: real bands that stand off the jacket
      [-1, 1].forEach((s) => { const pts = [], wd = [[0.155, 0.9], [0.17, 0.82], [0.155, 0.73], [0.11, 0.63], [0.055, 0.55], [0.012, 0.495]]; const q = new THREE.CatmullRomCurve3(wd.map(([x, y]) => V(s * x, y, 0))); for (let i = 0; i <= 22; i++) { const a = q.getPoint(i / 22), o = on(S, a.x, a.y); if (o) pts.push(o.p.addScaledVector(o.n, 0.011)); } const strip = ribbonStrip(pts, 0.075, sat, (v) => on(S, v.x, v.y) ? on(S, v.x, v.y).n : V(0, 0, 1)); c.body(strip); });
      c.body(buttons(S, [[0.006, 0.455], [0.01, 0.375]], p.a === '#1c1c22' ? '#e2b247' : '#d5dae0', 0.017, 0.85));
      c.body(pocketSquare(S, 0.245, 0.665, p.sq)); const z = frontZ(S, 0, 0.79) || 0.27; c.body(dealerBowTie(z - 0.004, 0.785));
      c.sleeves(fitted((g) => { full(g, p.a); band(g, -0.4, 0.121, '#ffffff'); [-0.25, -0.225, -0.2].forEach((y) => PT.ellipse(g, 0.36, y, 0.012, 0.008, '#d5dae0')); }, { puff: 0.008, cuff: [0.031, -0.004, -0.004], round: 0.006, kind: 'twill' }));
      c.eyes(buildGlasses(true));
    } };

  const t_hanyang = { id: 't_hanyang', name: '한양 여행객', icon: '🗺️', group: 'travel', speech: '지도 따라 경복궁 가는 길~ 🗺️', arms: { l: { z: -0.55, x: -1.0 }, r: { z: 0.55, x: -1.0 } },
    colors: [{ sw: '#2c3f78', robe: '#2c3f78', git: '#f6eedb', bow: '#c9343a', fe: '#e8575e' }, { sw: '#5d3a7c', robe: '#5d3a7c', git: '#f6eedb', bow: '#e2a53c', fe: '#e2a53c' }, { sw: '#2f6e57', robe: '#2f6e57', git: '#f6eedb', bow: '#e8829b', fe: '#e8829b' }],
    build(c) {
      const p = c.pal, tone = mix(p.robe, '#ffffff', 0.15), dk = mix(p.robe, '#000000', 0.35);
      c.body(shoes({ main: '#26262c', sole: '#ffffff', toe: p.bow, kind: 'satin', h: 0.088 }));
      jeogori(c, { wrap: [[0.3, 0.56], [0.42, 0.48]], top: p.robe, git: p.git, bow: p.bow, bowLen: 0.3, yb: 0.06, flare: { y0: 0.5, r0: 0.34, k: 0.18 }, fit: {},
        art: (g, side, T) => { allOver(T, 0.16, 0.11, (x, y) => { petalFlower(g, x, y, 0.02, { n: 4, a: tone, b: tone, core: p.robe, notch: false }); }); PT.hem(g, 0.04, 0.12, dk); // palace roofs along the hem
          if (side !== 'side') for (let i = -5; i < 6; i++) { const x = i * 0.16; g.fillStyle = GOLD; g.beginPath(); g.moveTo(x - 0.066, 0.108); g.quadraticCurveTo(x - 0.036, 0.112, x - 0.03, 0.136); g.lineTo(x + 0.03, 0.136); g.quadraticCurveTo(x + 0.036, 0.112, x + 0.066, 0.108); g.closePath(); g.fill(); [-0.03, 0, 0.03].forEach((d) => PT.line(g, [[x + d, 0.108], [x + d, 0.076]], 0.007, GOLD, 'butt')); }
          PT.hem(g, 0.066, 0.006, GOLD); PT.hem(g, 0.158, 0.006, GOLD); },
        sleeve: (g) => { full(g, p.robe); for (let i = -3; i < 4; i++) for (let j = 0; j < 4; j++) petalFlower(g, (i + (j % 2) * 0.5) / 6, 0.03 - j * 0.07, 0.016, { n: 4, a: tone, b: tone, core: p.robe, notch: false }); band(g, -0.31, 0.055, p.git); band(g, -0.255, 0.005, GOLD); }, rim: p.git });
      const S = c.lastSdf(); c.body(partBelt(p.bow, 0.475, { tube: 0.017, fit: S })); // sash and a crossbody satchel
      c.cloth('twill'); const bagM = clothMat('#b57b45', 'twill'), q = on(S, -0.29, 0.36); if (q) { const b = group(mesh(new THREE.BoxGeometry(0.15, 0.115, 0.06), bagM), mesh(new THREE.BoxGeometry(0.156, 0.065, 0.068), clothMat('#8c5a30', 'twill'), [0, 0.03, 0.002]), mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 0.012, 16), gold(), [0, 0.006, 0.037], [PI / 2, 0, 0])); c.body(place(b, q, 0.034)); }
      c.body(cord(S, [[-0.27, 0.42], [-0.12, 0.56], [0.08, 0.7], [0.22, 0.81]], 0.0105, accMat('#8c5a30', 0.6), 1, 0.8)); c.body(cord(S, [[0.27, 0.42], [0.12, 0.56], [-0.08, 0.7], [-0.22, 0.81]].map(([x, y]) => [-x, y]), 0.0105, accMat('#8c5a30', 0.6), -1, 0.8)); c.cloth(null);
      c.head(W.gat({ hex: '#26262e', bead: p.bow, bead2: '#f6eedb', feather: p.fe }), 'head');
      c.hand('R', { z: 0.55, x: -1.0 }, W.tourMap(), V(0, 1, 0), V(0, 0, 1)); c.hand('L', { z: -0.55, x: -1.0 }, propCameraSmall(0.55), V(0, 1, 0), V(0, 0, 1));
    } };

  const t_busan = { id: 't_busan', name: '부산 바캉스', icon: '🌺', group: 'travel', speech: 'BUSAN LOVE~ 바다 최고! 🌊', arms: { l: { z: -1.7, x: -0.35 }, r: null },
    colors: [{ sw: '#1f8fc4', a: '#1c7fbd', b: '#7fd6e0', fl: '#ff6f7f', sh: '#fff3da', band: '#1c7fbd' }, { sw: '#ff8a5c', a: '#f0663f', b: '#ffd07a', fl: '#ffffff', sh: '#fff8ea', band: '#f0663f' }, { sw: '#2f9a72', a: '#1f7f5f', b: '#b5e08a', fl: '#ffd24a', sh: '#fff3da', band: '#1f7f5f' }],
    build(c) {
      const p = c.pal, hib = (g, x, y, r, rot) => { petalFlower(g, x, y, r, { a: mix(p.fl, '#ffffff', 0.35), b: p.fl, core: '#ffe27a', rot }); PT.line(g, [[x, y], [x + Math.cos(rot) * r * 0.7, y + Math.sin(rot) * r * 0.7]], r * 0.09, '#ffe27a'); };
      const palm = (g, x, y, s, a) => { for (let i = -3; i < 4; i++) { const q = a + i * 0.34; g.save(); g.translate(x, y); g.rotate(q); g.fillStyle = i % 2 ? mix(p.a, '#0d4a3c', 0.55) : mix(p.a, '#0f6b4f', 0.45); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 0.5, s * 0.16, s, 0); g.quadraticCurveTo(s * 0.5, -s * 0.1, 0, 0); g.fill(); g.restore(); } };
      trousers(p.sh, 'ramie', { wrap: [[0, 0.45]], yb: 0.19, plain: true, art: (g, side, T) => { for (let j = 0; j < 3; j++) for (let i = -9; i < 10; i++) { const x = i * 0.1 + (j % 2) * 0.05, y = 0.215 + j * 0.03; g.strokeStyle = mix(p.a, p.sh, 0.25 + j * 0.25); g.lineWidth = 0.007; g.beginPath(); g.arc(x, y, 0.05, 0.35, PI - 0.35); g.stroke(); } PT.hem(g, 0.17, 0.034, p.a); } })(c);
      c.body(shoes({ main: '#c98a52', sole: '#f3dfba', toe: '#b2733e', kind: 'twill', h: 0.062 }));
      c.cloth('silk');
      const print = (g, w) => { for (let i = 0; i < w * 26; i++) palm(g, ((i * 0.618) % 1 - 0.5) * w, 0.3 + ((i * 0.7548) % 1) * 0.66, 0.085 + (i % 3) * 0.02, i * 1.9); for (let i = 0; i < w * 17; i++) hib(g, ((i * 0.7548) % 1 - 0.5) * w, 0.33 + ((i * 0.5698) % 1) * 0.6, 0.042 + (i % 3) * 0.008, i); };
      c.body(partTop(p.a, { wrap: [[0, 0.49]], yb: 0.3, flare: { y0: 0.5, r0: 0.35, k: 0.13 }, paint: art(p.a, (g, side, T) => { g.fillStyle = soft(g, 0, 0.28, 0, 0.95, [[0, p.b], [0.55, mix(p.a, p.b, 0.35)], [1, p.a]]); g.fillRect(T.x0 - 1, 0, 4, 1); around(g, side, 0.49, () => print(g, 1.96)); if (side === 'front') { PT.poly(g, [[-0.13, 0.96], [0.13, 0.96], [0, 0.72]], '#ffffff'); PT.line(g, [[0, 0.72], [0, 0.28]], 0.02, mix(p.a, '#000000', 0.12), 'butt'); } }) }));
      const S = c.lastSdf(), cm = clothMat(p.a, 'silk', { side: THREE.DoubleSide });
      [-1, 1].forEach((s) => { const pts = []; const q = new THREE.CatmullRomCurve3([[0.13, 0.9], [0.115, 0.82], [0.05, 0.735], [0.008, 0.7]].map(([x, y]) => V(s * x, y, 0))); for (let i = 0; i <= 16; i++) { const a = q.getPoint(i / 16), o = on(S, a.x, a.y); if (o) pts.push(o.p.addScaledVector(o.n, 0.01)); } c.body(ribbonStrip(pts, 0.066, cm, (v) => (on(S, v.x, v.y) || { n: V(0, 0, 1) }).n)); });
      c.body(buttons(S, [[0, 0.62], [0, 0.53], [0, 0.44], [0, 0.35]], '#fff3da', 0.014, 0.05));
      c.sleeves(sleeves((g) => { full(g, p.a); for (const k of [-1, 0, 1]) for (let i = 0; i < 12; i++) palm(g, ((i * 0.618) % 1) - 0.5 + k, -0.1 + ((i * 0.7548) % 1) * 0.18, 0.07, i * 2); for (const k of [-1, 0, 1]) for (let i = 0; i < 8; i++) hib(g, ((i * 0.7548) % 1) - 0.5 + k, -0.09 + ((i * 0.5698) % 1) * 0.15, 0.026, i); band(g, -0.13, 0.014, p.b); }, { y1: -0.13, flare: 0.22, kind: 'silk', rim: p.b }));
      c.cloth(null); c.head(headStrawHat(p.band), 'head');
      const b = W.gull(); b.scale.setScalar(1.05); b.position.set(0.5, 0.875, 0.14); b.rotation.y = 0.3; c.body(b); c.gull = b;
      c.onUpdate((t) => { const k = Math.max(0, Math.sin(t * 0.9)) ** 8, f = Math.sin(t * 22) * k; b.userData.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (k * 0.9 + f * 0.5); }); b.rotation.x = Math.sin(t * 1.7) * 0.05; });
      c.hand('L', { z: -1.7, x: -0.35 }, propGimbal(), GIMBAL_UP, V(0, 0, 1));
    } };

  const t_vlog = { id: 't_vlog', name: '여행 브이로거', icon: '🎬', group: 'travel', speech: '구독, 좋아요 부탁해요~ 🎬', arms: { l: { z: -1.7, x: -0.35 }, r: { z: 0.6, x: -1.1 } },
    colors: [{ sw: '#fff1d6', a: '#fdf3df', b: '#7fcbb2', pants: '#5b77a8', bag: '#33343c' }, { sw: '#b9a6f0', a: '#cbbcf6', b: '#ffcf5c', pants: '#3f4766', bag: '#f6f1e4' }, { sw: '#9ed3f0', a: '#b5def5', b: '#ff8f9f', pants: '#f3e9d2', bag: '#3d5f8f' }],
    build(c) {
      const p = c.pal, dk = mix(p.a, '#6a5a48', 0.22);
      trousers(p.pants, 'denim', { yb: 0.17, cuff: mix(p.pants, '#ffffff', 0.35), art: (g, side) => { if (side === 'front') [-1, 1].forEach((s) => { PT.line(g, [[s * 0.1, 0.46], [s * 0.24, 0.36]], 0.005, mix(p.pants, '#000000', 0.3)); seam(g, [[s * 0.11, 0.47], [s * 0.25, 0.37]], '#f0c27a'); }); if (side === 'side') seam(g, [[0.04, 0], [0.04, 0.6]], '#f0c27a'); } })(c);
      c.cloth('knit'); c.body(partSocks('#ffffff', 0.035, 0.18, { band: p.b })); c.body(shoes({ main: p.b, sole: '#ffffff', toe: '#ffffff', lace: '#ffffff', line: mix(p.b, '#000000', 0.2), h: 0.095 }));
      c.cloth('knit');
      c.body(partTop(p.a, { wrap: true, yb: 0.3, th: 0.05, paint: art(p.a, (g, side, T) => {
        ribs(g, 0.28, 0.06, dk, mix(dk, '#000000', 0.1));
        if (side === 'front') { PT.poly(g, [[-0.17, 0.35], [0.17, 0.35], [0.12, 0.48], [-0.12, 0.48]], mix(p.a, dk, 0.45)); seam(g, [[-0.17, 0.35], [-0.12, 0.48], [0.12, 0.48], [0.17, 0.35]], '#ffffff'); }
        if (side === 'back') T.text('ON AIR', 0, 0.62, 0.1, p.b, { mirror: true, weight: '900' });
      }) }));
      const S = c.lastSdf();
      c.body(patch(S, -0.15, 0.15, 0.5, 0.74, (g) => { const rr = (x, y, w, h, r, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill(); }; rr(-0.12, 0.545, 0.24, 0.15, 0.035, '#33343c'); rr(-0.045, 0.69, 0.07, 0.03, 0.01, '#33343c'); PT.circle(g, 0, 0.62, 0.056, '#ffffff'); PT.circle(g, 0, 0.62, 0.044, p.b); PT.circle(g, 0, 0.62, 0.026, '#33343c'); PT.circle(g, 0.012, 0.633, 0.009, '#ffffff'); PT.circle(g, 0.088, 0.665, 0.012, '#ff5a6e'); }, { px: 360, bump: 0.01, rough: 0.9 }));
      // hood lying on the back and two drawstrings
      c.body(cord(S, [[-0.2, 0.86], [-0.17, 0.77], [-0.09, 0.71], [0, 0.69], [0.09, 0.71], [0.17, 0.77], [0.2, 0.86]], 0.034, clothMat(p.a, 'knit'), -1, 0.2)); c.body(cord(S, [[-0.17, 0.84], [-0.08, 0.785], [0, 0.77], [0.08, 0.785], [0.17, 0.84]], 0.024, clothMat(dk, 'knit'), 1, 0.2));
      [-1, 1].forEach((s) => { c.body(cord(S, [[s * 0.05, 0.775], [s * 0.056, 0.735], [s * 0.05, 0.7]], 0.0075, accMat('#ffffff', 0.7), 1, 1.6)); });
      c.sleeves(sleeves((g) => { full(g, p.a); ribs(g, -0.31, 0.055, dk, mix(dk, '#000000', 0.1), 0.03); band(g, -0.1, 0.02, p.b); band(g, -0.14, 0.02, p.b); }, { flare: 0.1, kind: 'knit', rim: dk }));
      const up = (a, b, v) => { const q = Math.min(1, Math.max(0, (v - a) / (b - a))); return q * q * (3 - 2 * q); };
      c.cloth(null); c.body(W.daypack(p.bag, (x, y, z) => S(x, y, z) - 0.036 * up(0.64, 0.74, y) * up(0, 0.1, -z))); // the straps run over the hood that lies on the back
      const g = buildGlasses(true); g.position.set(0, 0.60, 0.24); g.rotation.x = -0.85; c.head(g, 'eyes');
      c.onUpdate(() => { const h = accEquipped.head && accessoryWins('head') && ACC_BY_ID[accEquipped.head]; g.visible = !(h && h.hideEars); });
      c.hand('L', { z: -1.7, x: -0.35 }, propGimbal(), GIMBAL_UP, V(0, 0, 1)); c.hand('R', { z: 0.6, x: -1.1 }, W.icedCoffee(p.b), V(0, 1, 0), V(0, 0, 1));
    } };

  const t_runner = { id: 't_runner', name: '러너', icon: '🏃', group: 'travel', speech: '한강 러닝 10km 완주 도전! 🏃💦', hideEars: true,
    arms: (t) => ({ l: { z: -0.35, x: -0.5 - Math.sin(t * 7) * 0.7 }, r: { z: 0.35, x: -0.5 + Math.sin(t * 7) * 0.7 } }),
    colors: [{ sw: '#2ecc9a', a: '#18b98c', b: '#d6fff0', sh: '#1a2b52' }, { sw: '#ff6a55', a: '#ff5a4a', b: '#fff0d8', sh: '#2b2440' }, { sw: '#4f7dff', a: '#3b66ef', b: '#e2f0ff', sh: '#16181f' }],
    build(c) {
      const p = c.pal;
      trousers(p.sh, 'satin', { yb: 0.21, plain: true, art: (g, side) => { if (side === 'side') { PT.poly(g, [[-0.05, 0.1], [0.12, 0.1], [0.07, 0.5], [0.02, 0.5]], p.a); PT.line(g, [[0.14, 0.1], [0.085, 0.5]], 0.008, '#ffffff', 'butt'); } PT.hem(g, 0.2, 0.012, '#dfe5ee'); } })(c);
      c.cloth('knit'); c.body(partSocks('#ffffff', 0.035, 0.15, { band: p.a })); c.body(shoes({ main: p.a, sole: '#ffffff', toe: mix(p.a, '#ffffff', 0.25), lace: '#ffffff', line: p.sh, h: 0.095 })); c.cloth('satin');
      c.body(partTop(p.b, { wrap: [[0, 0.49]], yb: 0.32, paint: art('#ffffff', (g, side, T) => {
        g.fillStyle = soft(g, 0, 0.32, 0, 0.92, [[0, p.a], [0.4, mix(p.a, p.b, 0.6)], [0.75, '#ffffff'], [1, '#ffffff']]); g.fillRect(T.x0 - 1, 0, 4, 1); around(g, side, 0.49, () => { for (let i = -14; i < 14; i++) PT.line(g, [[i * 0.07 - 0.1, 0.3], [i * 0.07 + 0.18, 0.95]], 0.006, 'rgba(255,255,255,.55)', 'butt'); });
        PT.hem(g, 0.31, 0.02, p.sh); if (side === 'front') PT.line(g, [[-0.15, 0.95], [0, 0.835], [0.15, 0.95]], 0.026, p.sh); if (side === 'back') T.text('RUN CREW', 0, 0.62, 0.09, p.sh, { mirror: true, weight: '900' });
      }) }));
      c.cloth(null); c.body(raceBib(c.lastSdf(), '2027')); c.head(headRunCap('#ffffff', p.a), 'head'); c.head(W.shield(p.a, '#ffd35c'), 'head');
      // sport watch on the left wrist and a sweat band on the right
      const w = armR(-0.27) + 0.006, L = group(mesh(new THREE.TorusGeometry(w, 0.013, 8, 36), accMat(p.sh, 0.5), [0, -0.27, 0], [PI / 2, 0, 0], [1, 0.9, 1.5]), mesh(new THREE.BoxGeometry(0.02, 0.056, 0.056), accMat('#15171d', 0.15, 0.3), [-w - 0.008, -0.27, 0]), mesh(new THREE.BoxGeometry(0.004, 0.04, 0.04), accMat(p.a, 0.3, 0, { emissive: srgbColor(p.a), emissiveIntensity: 0.6 }), [-w - 0.019, -0.27, 0])), R = group(mesh(new THREE.TorusGeometry(w + 0.004, 0.021, 10, 36), clothMat('#ffffff', 'knit'), [0, -0.27, 0], [PI / 2, 0, 0], [1, 0.9, 1.35]), mesh(new THREE.TorusGeometry(w + 0.017, 0.0095, 8, 36), clothMat(p.a, 'knit'), [0, -0.27, 0], [PI / 2, 0, 0], [1, 0.9, 1]));
      c.sleeves({ L, R });
      const drops = []; for (let i = 0; i < 3; i++) { const d = ball(0.028, '#7fd3ff', [0, 0, 0], [0.8, 1.2, 0.6], 0.1, 0.3); drops.push(d); c.head(d); }
      c.onUpdate((t) => drops.forEach((d, i) => { const k = (t * 0.7 + i / 3) % 1; d.position.set((i - 1) * 0.55, 0.30 - k * 0.3, 0.35); d.scale.setScalar(k < 0.9 ? 1 : (1 - k) * 10); }));
    } };

  const t_fisher = { id: 't_fisher', name: '부산 어부', icon: '🐟', group: 'travel', speech: '자갈치 시장 대어 낚았어요! 🐟', hideBangs: true, arms: { l: { z: -1.5, x: -0.5 }, r: { z: 0.55, x: -0.15 } },
    colors: [{ sw: '#f2b632', bib: '#f4b62c', dk: '#cf8f12', st: '#2b4c8a', boots: '#2b4c8a' }, { sw: '#24407c', bib: '#24407c', dk: '#172b57', st: '#2b4c8a', boots: '#f2c230' }, { sw: '#e2563f', bib: '#e2563f', dk: '#b23a27', st: '#28303f', boots: '#28303f' }],
    build(c) {
      const p = c.pal; c.cloth('knit');
      c.body(partTop('#ffffff', { wrap: true, yb: 0.5, paint: art('#fdfcf7', (g) => { for (let y = 0.49; y < 0.96; y += 0.055) PT.hem(g, y, 0.022, p.st); }) }));
      c.sleeves(sleeves((g) => { full(g, '#fdfcf7'); for (let y = -0.27; y < 0.1; y += 0.055) band(g, y, 0.022, p.st); band(g, -0.31, 0.035, p.st); }, { flare: 0.04, kind: 'knit', rim: p.st }));
      const shirt = c.lastSdf(); c.cloth('satin');
      // dungarees: the sides sweep in a curve from the waistband up to the bib (they were cut square, with jagged corners)
      const edge = (x, y) => { const v = Math.min(1, Math.max(0, (y - 0.5) / 0.2)), half = 0.178 + 0.34 * Math.pow(1 - v, 3.2); return y < 0.5 ? y - 0.7 : Math.max(y - 0.7, (Math.abs(x) - half) * 0.62, y > 0.64 ? Math.hypot(Math.max(0, Math.abs(x) - 0.143), Math.max(0, y - 0.665)) - 0.035 : -1); };
      const ov = (x, y, z) => Math.max(torsoSdf(x, y, z) - 0.052, edge(x, y), 0.03 - y);
      c.body(paintedSDF(ov, { min: [-0.56, 0.0, -0.45], max: [0.56, 0.76, 0.5] }, [108, 92, 76], art(p.bib, (g, side) => { if (side === 'front') PT.line(g, [[0, 0.44], [0, 0.04]], 0.006, p.dk, 'butt'); if (side === 'side') seam(g, [[0.04, 0], [0.04, 0.5]], p.dk, 0.005); PT.hem(g, 0.47, 0.012, p.dk); }), { zc: 0.04 }));
      const S = c.lastSdf();
      c.body(patch(S, -0.13, 0.13, 0.475, 0.665, (g) => { const w = '#ffffff'; g.fillStyle = p.dk; g.beginPath(); g.moveTo(-0.115, 0.655); g.lineTo(0.115, 0.655); g.lineTo(0.115, 0.52); g.quadraticCurveTo(0.115, 0.485, 0.08, 0.485); g.lineTo(-0.08, 0.485); g.quadraticCurveTo(-0.115, 0.485, -0.115, 0.52); g.fill(); seam(g, [[-0.103, 0.64], [-0.103, 0.5], [0.103, 0.5], [0.103, 0.64]], w); PT.line(g, [[-0.115, 0.65], [0.115, 0.65]], 0.012, mix(p.dk, '#000000', 0.2), 'butt'); PT.line(g, [[0, 0.615], [0, 0.52]], 0.009, w); g.strokeStyle = w; g.lineWidth = 0.009; g.beginPath(); g.arc(0, 0.558, 0.044, PI * 1.05, PI * 1.95); g.stroke(); PT.line(g, [[-0.026, 0.6], [0.026, 0.6]], 0.009, w); PT.ring(g, 0, 0.624, 0.0095, 0.006, w); }, { px: 384, bump: 0.008 }));
      const wear = (x, y, z) => Math.min(torsoSdf(x, y, z), shirt(x, y, z), ov(x, y, z)), chrome = accMat('#dfe3e8', 0.22, 0.85);
      [-1, 1].forEach((s) => { // flat braces: buttoned on the bib, a slide buckle above it, over the shoulders to the back of the bib
        const b = W.strap(wear, { at: (u) => s * (0.132 + 0.062 * Math.sin(Math.min(1, u / 0.45) * PI / 2) - (u > 0.45 ? 0.092 * Math.pow((u - 0.45) / 0.55, 1.5) : 0)), a0: 0.1, a1: PI - 0.12, w: 0.062, t: 0.014, zc: 0.03, mat: clothMat(mix(p.bib, p.dk, 0.35), 'twill'), stitch: p.dk }); c.body(b);
        b.userData.pin(W.buckle(0.074, 0.044, chrome, 0.0055), 0.13, 0.003); [0.035, 0.965].forEach((u) => { const k = mesh(new THREE.CylinderGeometry(0.0185, 0.0205, 0.011, 24), chrome), h = new THREE.Group(), d = mesh(new THREE.TorusGeometry(0.012, 0.002, 6, 20), accMat('#9aa1aa', 0.35, 0.8), [0, 0, 0.0065]); k.rotation.x = PI / 2; h.add(k, d); b.userData.pin(h, u, 0.004); });
      });
      const boots = shoes({ main: p.boots, sole: '#f3f3ef', toe: mix(p.boots, '#ffffff', 0.2), kind: 'satin', h: 0.115 }); c.body(boots); c.cloth(null);
      [-1, 1].forEach((s) => { c.body(mesh(new THREE.CylinderGeometry(0.168, 0.16, 0.13, 32, 1, true), clothMat(p.boots, 'satin', { side: THREE.DoubleSide }), [s * 0.185, 0.115, 0.03], null, [1, 1, 1.02])); c.body(mesh(new THREE.TorusGeometry(0.169, 0.0115, 8, 36), accMat('#f3f3ef', 0.4), [s * 0.185, 0.18, 0.03], [PI / 2, 0, 0], [1, 1.02, 1])); });
      c.head(headBand('#ffffff', '부산'), 'head');
      const f = W.seabream(1.05); c.hand('L', { z: -1.5, x: -0.5 }, f, V(0, 1, 0), V(0, 0, 1)); c.onUpdate((t) => { const k = Math.max(0, Math.sin(t * 0.8)) ** 6; f.rotation.z = Math.sin(t * 17) * 0.13 * k + Math.sin(t * 1.6) * 0.04; });
      const pail = W.pail('부산'); pail.name = 'pail'; c.hand('R', { z: 0.55, x: -0.15 }, pail, V(0, 1, 0), V(0, 0, 1));
    } };

  return [dealer, royal(true), royal(false), hanbok_boy, hanbok_girl, chuseok, songpyeon, liberation, t_seoul, t_blossom, t_seonbi, t_kpop, t_soccer, t_taekwondo, t_suit, t_hanyang, t_busan, t_vlog, t_runner, t_fisher];
})();
