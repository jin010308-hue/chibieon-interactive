/* The 3D casino table of Russian Blackjack and Point Battle (options.felt, options.print and options.house make the second one): half-oval felt, wood track, padded leather rail, dealer's chip tray, shoe,
   discard holder, live bet stacks and a blurred casino hall behind.
   Old table: flat ShapeGeometry layers at almost the same height with colours that three.js r128 read as linear, so wood and
   leather came out pink and grey, nothing had a shadow, and a phone saw only a flat green rectangle.
   Units: y 0.70 = playing surface. The dealer's side is straight (z = BACK), the player's side is the curve. */
(function (root) {
  'use strict';

  const TOP = 0.70, BACK = -1.55;
  const CHIP_VALUES = [
    { value: 1000, face: '#2a2622', spot: '#e2b757', ink: '#f3d48a' },
    { value: 500, face: '#5b2f86', spot: '#f1e3c4', ink: '#f7eacb' },
    { value: 100, face: '#17191d', spot: '#efe6d3', ink: '#f7eacb' },
    { value: 50, face: '#b3202e', spot: '#f6ecd8', ink: '#fff2d6' }
  ];

  function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }

  function create(THREE, options) {
    const F = Object.assign({ base: '#0c5a3d', lamp: 'rgba(66,160,104,.62)', mid: 'rgba(24,104,68,.28)', edge: 'rgba(0,22,14,.62)', fibre: '190,255,214', line: 'rgba(236,205,132,.82)', deck: '#0f3f33',
      words: { slim: 'CHIBION   RUSSIAN   BLACKJACK', wide: 'CHIBION  RUSSIAN  BLACKJACK', small: 'DEALER STANDS ON 17  ·  SWAP OR DOUBLE ON THE LAST MOVE' } }, options.felt);
    const W = options.halfWidth, D = options.depth || 4.5, slim = W < 2 ? 0.55 : 1; // slim: thinner rail on a phone, so it fits beside the felt
    const group = new THREE.Group();
    group.name = 'rbj-table-world';
    const col = (hex) => new THREE.Color(hex).convertSRGBToLinear();
    const tex = (c, repeat) => {
      const t = new THREE.CanvasTexture(c);
      t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
      if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
      return t;
    };
    const mat = (hex, roughness, metalness, more) => new THREE.MeshStandardMaterial(Object.assign({ color: col(hex), roughness, metalness: metalness || 0, envMapIntensity: 0.55 }, more));

    // ---------- the shared outline: player's edge, left back corner to right back corner ----------
    const N = 72;
    function edge(grow) {
      const out = [];
      for (let i = 0; i <= N; i++) {
        const a = Math.PI * i / N, c = Math.cos(a), s = Math.sin(a);
        // a slightly squared oval: a true ellipse pinches the seats at both ends
        const px = -Math.sign(c) * Math.pow(Math.abs(c), 0.86) * (W + grow), pz = BACK + Math.pow(s, 0.86) * (D + grow);
        out.push([px, pz]);
      }
      return out;
    }
    const base = edge(0), dist = [0];
    for (let i = 1; i <= N; i++) dist.push(dist[i - 1] + Math.hypot(base[i][0] - base[i - 1][0], base[i][1] - base[i - 1][1]));

    // Sweeps a cross-section [[outward, height], ...] along the player's edge; u follows the length, v the section.
    function sweep(profile, material, name, uScale) {
      const pos = [], uv = [], idx = [], P = profile.length;
      const rings = profile.map((q) => edge(q[0] * slim));
      for (let i = 0; i <= N; i++) for (let j = 0; j < P; j++) {
        pos.push(rings[j][i][0], TOP + profile[j][1], rings[j][i][1]);
        uv.push(dist[i] / uScale, j / (P - 1));
      }
      for (let i = 0; i < N; i++) for (let j = 0; j < P - 1; j++) {
        const a = i * P + j, b = a + P;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
      [0, N].forEach((i) => { // closed ends, so the rail does not look like a cut hose
        const at = pos.length / 3;
        for (let j = 0; j < P; j++) { const q = (i * P + j) * 3; pos.push(pos[q], pos[q + 1], pos[q + 2]); uv.push(0.02, j / (P - 1)); }
        for (let j = 1; j < P - 1; j++) idx.push(...(i ? [at, at + j, at + j + 1] : [at, at + j + 1, at + j]));
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, material);
      m.name = name; m.castShadow = true; m.receiveShadow = true;
      group.add(m);
      return m;
    }
    const arcSection = (from, to, rise, y, steps) => {
      const out = [];
      for (let i = 0; i <= steps; i++) { const a = Math.PI * i / steps; out.push([from + (to - from) * (1 - Math.cos(a)) / 2, y + Math.pow(Math.sin(a), 0.8) * rise]); }
      return out;
    };

    // ---------- felt ----------
    function feltTexture() {
      const S = 2048, [c, x] = canvas(S, S), r = rng(918273), PX = S / (2 * W), PZ = S / D;
      const X = (v) => (v + W) * PX, Z = (v) => (v - BACK) * PZ;
      x.fillStyle = F.base; x.fillRect(0, 0, S, S);
      const pool = x.createRadialGradient(S / 2, S * 0.46, S * 0.05, S / 2, S * 0.46, S * 0.72); // the lamp over the table
      pool.addColorStop(0, F.lamp); pool.addColorStop(0.5, F.mid); pool.addColorStop(1, F.edge);
      x.fillStyle = pool; x.fillRect(0, 0, S, S);
      for (let i = 0; i < 42000; i++) { // short wool fibres in every direction, not square noise
        const px = r() * S, py = r() * S, a = r() * Math.PI, l = 2 + r() * 6;
        x.strokeStyle = r() > 0.5 ? 'rgba(' + F.fibre + ',' + (0.02 + r() * 0.05) + ')' : 'rgba(0,18,10,' + (0.03 + r() * 0.08) + ')';
        x.lineWidth = 0.7 + r() * 0.8;
        x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
      }
      const gold = F.line, cream = 'rgba(248,238,212,.80)';
      const curve = (k, zShift) => { // same curve as the player's edge, k times smaller
        x.beginPath();
        for (let i = 6; i <= N - 6; i++) { const q = base[i], px = X(q[0] * k), pz = Z(BACK + zShift + (q[1] - BACK) * k); if (i === 6) x.moveTo(px, pz); else x.lineTo(px, pz); }
        x.stroke();
      };
      if (gold) { x.strokeStyle = gold; x.lineWidth = 7; curve(0.93, 0); x.lineWidth = 2.5; curve(0.905, 0); }
      // The words follow the table's curve in a band between the two hands. Only rules this game really has are printed.
      const band = (text, size, k, colour, spread) => {
        x.font = '700 ' + size + 'px Georgia, "Times New Roman", serif'; x.fillStyle = colour; x.textAlign = 'center'; x.textBaseline = 'middle';
        const at = (t) => { const f = Math.max(0, Math.min(N, t)), i = Math.min(N - 1, Math.floor(f)), u = f - i, a = base[i], b = base[i + 1];
          return [X((a[0] + (b[0] - a[0]) * u) * k), Z(BACK + ((a[1] - BACK) + (b[1] - a[1]) * u) * k)]; };
        // measure along the curve in texture pixels so letters keep their spacing on every table width
        const pts = []; let len = 0; for (let i = 0; i <= N * 4; i++) { const q = at(i / 4); if (i) len += Math.hypot((q[0] - pts[i - 1][0]) / PX, (q[1] - pts[i - 1][1]) / PZ); pts.push([q[0], q[1], len]); }
        const chars = [...text], unit = PZ, widths = chars.map((ch) => x.measureText(ch).width / unit * spread), total = widths.reduce((p, q) => p + q, 0);
        let s = len / 2 - total / 2;
        chars.forEach((ch, n) => {
          const want = s + widths[n] / 2; s += widths[n];
          let i = 1; while (i < pts.length - 1 && pts[i][2] < want) i++;
          const p = pts[i - 1], q = pts[i], u = (want - p[2]) / ((q[2] - p[2]) || 1);
          x.save(); x.translate(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u);
          x.scale(PX / PZ, 1); // the texture is stretched to the table, the letters must not be
          x.rotate(Math.atan2((q[1] - p[1]) / PZ, (q[0] - p[0]) / PX)); x.fillText(ch, 0, 0); x.restore();
        });
      };
      if (options.print) { x.save(); x.translate(X(0), Z(0)); x.scale(PX / 100, PZ / 100); options.print(x); x.restore(); } // drawn in hundredths of a table unit
      if (!F.words) return tex(c);
      if (W < 2) band(F.words.slim, 84, 0.82, gold, 1.1);
      else { band(F.words.wide, 118, 0.70, gold, 1.12); band(F.words.small, 54, 0.795, cream, 1.10); }
      return tex(c);
    }
    function weaveBump() {
      const [c, x] = canvas(256, 256), r = rng(4411), d = x.createImageData(256, 256);
      for (let i = 0; i < 65536; i++) { const v = 118 + r() * 90 + ((i % 256 + (i >> 8)) % 4 < 2 ? 14 : 0); d.data.set([v, v, v, 255], i * 4); }
      x.putImageData(d, 0, 0); const t = tex(c, true); t.encoding = THREE.LinearEncoding; t.repeat.set(14, 14); return t;
    }
    const shape = new THREE.Shape(); edge(0.04).forEach((p, i) => (i ? shape.lineTo(p[0], -p[1]) : shape.moveTo(p[0], -p[1]))); shape.closePath();
    const feltGeo = new THREE.ShapeGeometry(shape); feltGeo.rotateX(-Math.PI / 2);
    { const p = feltGeo.attributes.position, u = feltGeo.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) + W) / (2 * W), 1 - (p.getZ(i) - BACK) / D); }
    const felt = new THREE.Mesh(feltGeo, new THREE.MeshStandardMaterial({ color: new THREE.Color(0.42, 0.42, 0.42), map: feltTexture(), bumpMap: weaveBump(), bumpScale: 0.004, roughness: 1, envMapIntensity: 0.12 }));
    felt.name = 'rbj-felt-tabletop'; felt.position.y = TOP; felt.receiveShadow = true; group.add(felt);

    // ---------- wood, brass and leather ----------
    function woodTexture() {
      const [c, x] = canvas(1024, 256), r = rng(77123);
      x.fillStyle = '#5a2d17'; x.fillRect(0, 0, 1024, 256);
      for (let i = 0; i < 230; i++) {
        const y = r() * 256, amp = 2 + r() * 8, f = 1 + Math.floor(r() * 3), ph = r() * 6.28;
        x.strokeStyle = r() > 0.55 ? 'rgba(170,98,48,' + (0.08 + r() * 0.2) + ')' : 'rgba(34,13,5,' + (0.1 + r() * 0.28) + ')';
        x.lineWidth = 0.6 + r() * 2.4; x.beginPath();
        for (let px = 0; px <= 1024; px += 16) { const py = y + Math.sin(px / 1024 * Math.PI * 2 * f + ph) * amp; if (px) x.lineTo(px, py); else x.moveTo(px, py); }
        x.stroke();
      }
      return tex(c, true);
    }
    function leatherTextures() {
      const [c, x] = canvas(512, 256), [b, y] = canvas(512, 256), r = rng(5519);
      x.fillStyle = '#3a1512'; x.fillRect(0, 0, 512, 256); y.fillStyle = '#909090'; y.fillRect(0, 0, 512, 256);
      for (let i = 0; i < 5200; i++) {
        const px = r() * 512, py = r() * 256, s = 1.4 + r() * 3;
        x.fillStyle = 'rgba(' + (r() > 0.5 ? '122,54,44' : '14,4,3') + ',' + (0.05 + r() * 0.12) + ')'; x.beginPath(); x.ellipse(px, py, s, s * 0.75, r() * 3, 0, 6.3); x.fill();
        y.strokeStyle = 'rgba(30,30,30,.35)'; y.lineWidth = 0.8; y.beginPath(); y.ellipse(px, py, s, s * 0.75, r() * 3, 0, 6.3); y.stroke();
      }
      [44, 212].forEach((v) => { // two seams with thread
        x.fillStyle = 'rgba(8,2,2,.55)'; x.fillRect(0, v - 3, 512, 6); y.fillStyle = '#303030'; y.fillRect(0, v - 3, 512, 6);
        for (let i = 0; i < 32; i++) { x.fillStyle = '#d8b06a'; x.fillRect(i * 16 + 3, v - 1.6, 10, 3.2); y.fillStyle = '#c8c8c8'; y.fillRect(i * 16 + 3, v - 1.6, 10, 3.2); }
      });
      const bump = tex(b, true); bump.encoding = THREE.LinearEncoding;
      return [tex(c, true), bump];
    }
    const woodMap = woodTexture(), [leatherMap, leatherBump] = leatherTextures();
    const wood = new THREE.MeshStandardMaterial({ map: woodMap, roughness: 0.3, metalness: 0, envMapIntensity: 0.6, side: THREE.DoubleSide });
    const leather = new THREE.MeshStandardMaterial({ map: leatherMap, bumpMap: leatherBump, bumpScale: 0.012, roughness: 0.5, envMapIntensity: 0.6, side: THREE.DoubleSide });
    const brass = mat('#c9983f', 0.26, 0.9, { envMapIntensity: 1.1, side: THREE.DoubleSide });
    const steel = mat('#8f979c', 0.3, 0.85, { envMapIntensity: 0.9 });
    const dark = mat('#15171b', 0.42, 0.2);

    sweep(arcSection(-0.015, 0.035, 0.03, 0, 6), brass, 'rbj-brass-rail', 1);
    sweep([[0.03, -0.02], [0.03, 0.022], [0.05, 0.034], [0.27, 0.034], [0.3, 0.02], [0.3, -0.05]], wood, 'rbj-wood-inlay', 2.6);
    sweep(arcSection(0.28, 0.33, 0.045, 0.01, 6), brass, 'rbj-brass-outer', 1);
    sweep(arcSection(0.31, 0.86, 0.2, -0.03, 14), leather, 'rbj-padded-rail', 0.9);
    sweep([[0.84, -0.02], [0.82, -0.12], [0.74, -0.2], [0.72, -0.62], [0.6, -0.7]], wood, 'rbj-wood-apron', 2.6);

    const box = (name, p, s, m, parent, ry, rx) => {
      const q = new THREE.Mesh(new THREE.BoxGeometry(s[0], s[1], s[2]), m); q.name = name; q.position.set(p[0], p[1], p[2]);
      if (ry) q.rotation.y = ry; if (rx) q.rotation.x = rx;
      q.castShadow = q.receiveShadow = true; (parent || group).add(q); return q;
    };
    box('rbj-dealer-edge', [0, TOP - 0.06, BACK - 0.13], [2 * W + 0.62, 0.17, 0.27], wood);
    box('rbj-dealer-edge-brass', [0, TOP + 0.012, BACK + 0.005], [2 * W + 0.05, 0.03, 0.03], brass);

    // ---------- chips ----------
    const chipFace = (v) => {
      const [c, x] = canvas(256, 256); x.translate(128, 128);
      x.fillStyle = v.face; x.beginPath(); x.arc(0, 0, 128, 0, 6.3); x.fill();
      x.fillStyle = v.spot; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(0, 0, 128, i * Math.PI / 3 - 0.17, i * Math.PI / 3 + 0.17); x.arc(0, 0, 96, i * Math.PI / 3 + 0.17, i * Math.PI / 3 - 0.17, true); x.fill(); }
      x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 3; x.beginPath(); x.arc(0, 0, 92, 0, 6.3); x.stroke();
      x.strokeStyle = v.ink; x.lineWidth = 3; x.beginPath(); x.arc(0, 0, 78, 0, 6.3); x.stroke();
      x.fillStyle = v.ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 ' + (v.value > 999 ? 54 : 66) + 'px Georgia, serif'; x.fillText(v.label || v.value, 0, 4);
      return tex(c);
    };
    const chipSide = (v) => { const [c, x] = canvas(384, 16); x.fillStyle = v.face; x.fillRect(0, 0, 384, 16); x.fillStyle = v.spot; for (let i = 0; i < 6; i++) x.fillRect(i * 64 + 21, 0, 21, 16); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 0, 384, 2); x.fillRect(0, 14, 384, 2); return tex(c); };
    const CHIP_R = options.chipRadius || 0.15, CHIP_H = 0.04;
    const chipGeo = new THREE.CylinderGeometry(CHIP_R, CHIP_R, CHIP_H, 36);
    const kinds = (options.house ? CHIP_VALUES.concat(options.house) : CHIP_VALUES).map((v) => {
      const face = new THREE.MeshStandardMaterial({ map: chipFace(v), roughness: 0.5, envMapIntensity: 0.5 });
      return { value: v.value, mats: [new THREE.MeshStandardMaterial({ map: chipSide(v), roughness: 0.55, envMapIntensity: 0.5 }), face, face] };
    });
    const dummy = new THREE.Object3D();
    const stack = (kind, max) => {
      const g = new THREE.Group(), im = new THREE.InstancedMesh(chipGeo, kinds[kind].mats, max), r = rng(31 + kind * 97);
      for (let i = 0; i < max; i++) { // real stacks are never perfectly straight
        dummy.position.set((r() - 0.5) * 0.014, CHIP_H * (i + 0.5), (r() - 0.5) * 0.014); dummy.rotation.set(0, r() * 6.28, 0); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
      }
      im.castShadow = im.receiveShadow = true; im.count = max; g.add(im); g.userData = { mesh: im, value: kinds[kind].value, drop: 0 }; return g;
    };

    // The bet: one stack for each chip value, placed by the page on the spot between the two hands.
    const bet = new THREE.Group(); bet.name = 'rbj-bet-spot'; bet.position.set(0, TOP + 0.002, 1.1); group.add(bet);
    const betStacks = CHIP_VALUES.map((v, i) => { const s = stack(i, 12); s.position.set([-0.95, -0.6, 0.6, 0.95][i], 0, 0); s.visible = false; bet.add(s); return s; });
    let shownBet = -1;
    function setBet(amount) {
      if (amount === shownBet) return;
      let rest = Math.max(0, Math.round(amount || 0)); const grew = amount > shownBet && shownBet >= 0; shownBet = amount;
      const used = [];
      betStacks.forEach((s) => {
        const n = Math.min(12, Math.floor(rest / s.userData.value)); rest -= n * s.userData.value;
        if (grew && n > (s.visible ? s.userData.mesh.count : 0)) s.userData.drop = 1;
        s.userData.mesh.count = Math.max(1, n); s.visible = n > 0; if (n) used.push(s);
      });
      const gap = 2.35 * CHIP_R; // stacks sit left and right of the printed amount
      used.forEach((s, i) => { const side = i % 2 ? 1 : -1, k = Math.floor(i / 2); s.position.x = side * (betGap + k * gap); });
    }
    let betGap = 0.62;
    function placeBet(x, z, gap) { bet.position.x = x; bet.position.z = z; if (Math.abs(gap - betGap) > 0.01) { betGap = gap; const keep = shownBet; shownBet = -1; setBet(keep); } }

    // ---------- the dealer's things ----------
    const tray = new THREE.Group(); tray.name = 'rbj-dealer-chip-rack'; tray.position.set(0, TOP, BACK + 0.34); group.add(tray);
    const TW = Math.min(2.1, W * 0.92), lanes = Math.max(6, Math.round(TW / 0.25)), laneW = TW / lanes;
    box('rbj-chip-rack-base', [0, 0.02, 0], [TW + 0.1, 0.05, 0.56], steel, tray);
    [-1, 1].forEach((s) => { box('rbj-chip-rack-side', [s * (TW / 2 + 0.05), 0.06, 0], [0.03, 0.1, 0.58], brass, tray); box('rbj-chip-rack-lip', [0, 0.05, s * 0.285], [TW + 0.13, 0.08, 0.025], brass, tray); });
    const small = new THREE.CylinderGeometry(laneW * 0.44, laneW * 0.44, 0.034, 28);
    for (let i = 0; i < lanes; i++) { // chips on their edge in lanes, like a real float
      const k = [3, 2, 1, 0, 1, 2, 3, 2][i % 8], n = 14 - (i * 5) % 6, im = new THREE.InstancedMesh(small, kinds[k].mats, n);
      for (let j = 0; j < n; j++) { dummy.position.set((i + 0.5) * laneW - TW / 2, 0.07, -0.25 + j * 0.0352); dummy.rotation.set(Math.PI / 2 + 0.05, 0, 0); dummy.updateMatrix(); im.setMatrixAt(j, dummy.matrix); }
      im.castShadow = true; im.receiveShadow = true; tray.add(im);
    }
    const sideX = Math.min(W * (W < 2 ? 0.86 : 0.74), 2.7), things = options.aside ? options.aside.scale : W < 1.3 ? 0.72 : W < 2 ? 0.85 : 1, asideZ = options.aside ? options.aside.z : 0.62, wide = W > 2.6;
    const shoe = new THREE.Group(); shoe.name = 'rbj-card-shoe'; shoe.position.set(sideX, TOP, BACK + asideZ); shoe.rotation.y = -0.42; shoe.scale.setScalar(things); group.add(shoe);
    const smoked = new THREE.MeshStandardMaterial({ color: col('#20262c'), roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.62, envMapIntensity: 1.2 });
    box('rbj-shoe-base', [0, 0.03, 0], [0.56, 0.06, 0.96], dark, shoe);
    [-1, 1].forEach((s) => box('rbj-shoe-wall', [s * 0.255, 0.2, -0.08], [0.035, 0.32, 0.8], smoked, shoe));
    box('rbj-shoe-back', [0, 0.23, -0.46], [0.54, 0.4, 0.035], smoked, shoe);
    const paper = mat('#b9ae98', 0.8), cardBack = mat(F.deck, 0.6);
    box('rbj-shoe-cards', [0, 0.2, -0.12], [0.43, 0.27, 0.56], paper, shoe, 0, -0.18);
    box('rbj-shoe-face', [0, 0.16, 0.36], [0.54, 0.035, 0.42], dark, shoe, 0, 0.62);
    box('rbj-shoe-card-slot', [0, 0.115, 0.5], [0.4, 0.012, 0.24], cardBack, shoe, 0, 0.3);
    const discard = new THREE.Group(); discard.name = 'rbj-discard-tray'; discard.position.set(-sideX, TOP, BACK + asideZ - 0.02); discard.rotation.y = 0.36; discard.scale.setScalar(things); group.add(discard);
    const ruby = new THREE.MeshStandardMaterial({ color: col('#a3162a'), roughness: 0.14, transparent: true, opacity: 0.6, envMapIntensity: 1.2 });
    box('rbj-discard-base', [0, 0.02, 0], [0.6, 0.04, 0.76], dark, discard);
    [-1, 1].forEach((s) => box('rbj-discard-wall', [s * 0.27, 0.19, -0.05], [0.03, 0.34, 0.6], ruby, discard));
    box('rbj-discard-back', [0, 0.19, -0.34], [0.56, 0.34, 0.03], ruby, discard);
    for (let i = 0; i < 5; i++) box('rbj-discard-card', [0.01 * ((i * 7) % 3 - 1), 0.055 + i * 0.024, 0.01], [0.42, 0.022, 0.6], i % 2 ? paper : cardBack, discard, 0.02 * ((i * 5) % 3 - 1));
    if (wide && !options.aside) { // stacked side bank and two cup holders only where there is room
      [[0, -0.36], [1, -0.02], [3, 0.32]].forEach(([k, dx], i) => { const s = stack(k, 8 - i * 2); s.position.set(-sideX + 0.1 + dx, TOP, BACK + 1.42 + Math.abs(dx) * 0.3); group.add(s); });
    }
    const cup = new THREE.TorusGeometry(0.1 * slim, 0.018 * slim, 10, 32), cupIn = new THREE.CircleGeometry(0.095 * slim, 28), ringAt = edge(0.165 * slim);
    [12, 22, N - 22, N - 12].forEach((i) => {
      const t = new THREE.Mesh(cup, brass); t.name = 'rbj-cup-holder'; t.rotation.x = Math.PI / 2; t.position.set(ringAt[i][0], TOP + 0.036, ringAt[i][1]); t.castShadow = true; group.add(t);
      const q = new THREE.Mesh(cupIn, dark); q.rotation.x = -Math.PI / 2; q.position.set(ringAt[i][0], TOP + 0.038, ringAt[i][1]); group.add(q);
    });

    // ---------- printed boxes that the page moves under the two hands ----------
    const boxPrint = () => {
      const [c, x] = canvas(512, 320); x.strokeStyle = 'rgba(240,212,146,.85)'; x.lineWidth = 7;
      const rr = (a, b, w, h, r) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); };
      rr(8, 8, 496, 304, 40); x.stroke(); x.lineWidth = 2.5; rr(22, 22, 468, 276, 30); x.stroke(); x.fillStyle = 'rgba(0,20,12,.16)'; x.fill(); return tex(c);
    };
    const printMat = new THREE.MeshBasicMaterial({ map: boxPrint(), transparent: true, depthWrite: false, opacity: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
    const hands = [0, 1].map((i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), printMat); m.name = 'rbj-felt-markings'; m.rotation.x = -Math.PI / 2; m.position.set(0, TOP + 0.004, i ? 1.9 : 0); m.visible = false; group.add(m); return m; });
    function placeHand(i, x, z, w, d) { const m = hands[i]; m.visible = w > 0; if (m.visible) { m.position.x = x; m.position.z = z; m.scale.set(w, d, 1); } }

    // ---------- the hall behind, out of focus ----------
    function hall() {
      const [c, x] = canvas(1024, 768), r = rng(20261); // no ctx.filter: Safari has none
      const g = x.createLinearGradient(0, 0, 0, 768); g.addColorStop(0, '#0d0a12'); g.addColorStop(0.3, '#2c1620'); g.addColorStop(0.5, '#4a2028'); g.addColorStop(0.56, '#260f16'); g.addColorStop(1, '#1b0a10');
      x.fillStyle = g; x.fillRect(0, 0, 1024, 768);
      const glow = (px, py, rx, ry, colour) => { x.save(); x.translate(px, py); x.scale(rx, ry); const q = x.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, colour); q.addColorStop(0.45, colour); q.addColorStop(1, colour.replace(/[\d.]+\)$/, '0)')); x.fillStyle = q; x.fillRect(-1, -1, 2, 2); x.restore(); };
      for (let i = 0; i < 9; i++) glow(30 + i * 120, 250, 15, 210, 'rgba(208,152,78,.30)');                                      // gilt columns
      for (let i = 0; i < 34; i++) { const px = i * 31 + r() * 8; glow(px, 372, 15, 40, ['rgba(214,64,92,.30)', 'rgba(236,170,78,.34)', 'rgba(96,142,214,.26)', 'rgba(160,96,206,.26)'][i % 4]); glow(px, 356, 8, 13, 'rgba(255,232,190,.42)'); } // far machines
      for (let i = 0; i < 40; i++) glow(r() * 1024, 470 + r() * 280, 60 + r() * 60, 12 + r() * 12, 'rgba(150,58,52,.12)');          // patterned carpet
      for (let i = 0; i < 90; i++) { // round out-of-focus lamps
        const px = r() * 1024, py = 40 + Math.pow(r(), 1.2) * 290, s = 4 + r() * 12, h = r() > 0.2 ? 34 + r() * 12 : [345, 205, 280][Math.floor(r() * 3)];
        x.fillStyle = 'hsla(' + h + ',90%,72%,' + (0.12 + r() * 0.24) + ')'; x.beginPath(); x.arc(px, py, s, 0, 6.3); x.fill();
        x.strokeStyle = 'hsla(' + h + ',95%,84%,.22)'; x.lineWidth = 1; x.stroke();
      }
      return tex(c);
    }
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(22 * (options.wallScale || 1), 16.5 * (options.wallScale || 1)), new THREE.MeshBasicMaterial({ map: hall(), toneMapped: false }));
    wall.name = 'rbj-casino-backdrop'; wall.position.set(0, options.wallY || 0.6, -7); wall.lookAt(options.eye || new THREE.Vector3(0, 4, 9)); group.add(wall);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.MeshBasicMaterial({ color: options.floor ? col(options.floor) : '#1b0a10', toneMapped: false }));
    floor.name = 'rbj-floor'; floor.rotation.x = -Math.PI / 2; floor.position.set(0, -2.2, 0); group.add(floor);

    let count = 0; group.traverse((o) => { if (o.isMesh) { count++; o.frustumCulled = false; } });
    group.userData = { tableMeshCount: count, hasFelt: true, hasLeatherRail: true, hasWoodApron: true, hasCardShoe: true, hasDiscardTray: true, hasDealerChipRack: true, betStacks,
      halfWidth: W, top: TOP, back: BACK, sideX, asideZ, chipHeight: CHIP_H, stack, setBet, placeBet, placeHand,
      update(dt) { // new chips fall onto their stack
        betStacks.forEach((s) => { const u = s.userData; if (u.drop > 0) { u.drop = Math.max(0, u.drop - dt * 3.4); s.position.y = u.drop * u.drop * 0.55; } });
      } };
    return group;
  }

  root.ChibieonCasinoTable = Object.freeze({ create, TOP });
})(window);
