// New costumes and props of the "꿈꾸는 하루" set (user 12-25: more fun content, no copyright problem at all). Every shape, print and
// tune here is made for this app; the themes are plain everyday ones (baker, bee, astronaut, strawberry) and copy no known character.
// Loaded before the main script like wardrobe-looks.js: build() runs when an item is worn. Moves and touch play: fun-play.js.
const FUN_COSTUMES = (() => {
  'use strict';
  const W = WARDROBE, { on, place, cord, patch, buttons, sleeves, full, band, petalFlower, leaf, shoes, trousers, clothMat, gold, silver, mesh, group, mix, rounded, INK } = W;
  const PI = Math.PI, TAU = PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const art = (hex, fn) => (g, side, T) => { PT.fill(g, T, hex); if (fn) fn(g, side, T); };
  const lathe = (pts, n, mat) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), mat);
  const lit = (hex, k = 0.8) => accMat(hex, 0.35, 0, { emissive: srgbColor(hex), emissiveIntensity: k });
  // a hat that sits on the crown of the chip ring and leaves the ring itself in view
  const perch = (o, x = 0, tilt = 0) => { const g = group(o); g.position.set(x, 0.845 - x * x * 0.6, -0.02); g.rotation.set(0.02, 0, tilt - x * 1.15); return g; };

  // ---------- 🧁 pastry chef ----------
  const f_chef = { id: 'f_chef', name: '파티시에', icon: '🧁', group: 'dream', speech: '갓 구운 행복 나왔습니다~ 🧁', arms: { l: { z: -0.35, x: -1.15 }, r: null },
    colors: [{ sw: '#ff8fae', a: '#ff7f9f', b: '#ffe3ea', c: '#ffb7c9' }, { sw: '#6fcbb0', a: '#46b596', b: '#dcf6ee', c: '#9fe3cd' }, { sw: '#8a5a3c', a: '#7a4b2f', b: '#f3e2cf', c: '#b98a62' }],
    build(c) {
      const p = c.pal;
      trousers('#fbfaf6', 'twill', { art: (g, side, T) => { g.fillStyle = mix(p.a, '#ffffff', 0.25); const s = 0.042; for (let i = -16; i < 17; i++) for (let j = 0; j < 14; j++) if ((i + j) % 2) g.fillRect(i * s, j * s, s, s); } })(c);
      c.body(shoes({ main: '#fbfaf6', sole: p.a, trim: p.a, kind: 'satin', h: 0.09 }));
      c.cloth('twill');
      c.body(partTop('#ffffff', { yb: 0.35, th: 0.042, flare: { y0: 0.55, r0: 0.33, k: 0.12 }, paint: art('#fffefb', (g, side) => {
        if (side === 'front') { PT.line(g, [[0.13, 0.95], [0.12, 0.33]], 0.0045, '#d9d5cc', 'butt'); PT.line(g, [[0.1385, 0.95], [0.1285, 0.33]], 0.003, p.a, 'butt'); }
        PT.hem(g, 0.335, 0.026, p.a);
      }) }));
      const S = c.lastSdf();
      c.sleeves(sleeves((g) => { full(g, '#fffefb'); band(g, -0.31, 0.07, p.a); band(g, -0.232, 0.006, p.a); }, { flare: 0.1, kind: 'twill', rim: p.a }));
      c.cloth(null);
      c.body(buttons(S, [[-0.075, 0.73], [0.085, 0.73], [-0.075, 0.64], [0.085, 0.64]], p.a, 0.0165, 0.1));
      // half apron with a scalloped hem, a pocket and a heart
      c.cloth('cotton');
      const base = (x, y, z) => smin(torsoSdf(x, y, z) - 0.042, Math.max((Math.hypot(x, (z - 0.04) / 0.92) - 0.33 - Math.max(0, 0.55 - y) * 0.12) * 0.9, y - 0.55), 0.08); // the jacket without its lower edge
      const ap = (x, y, z) => Math.max(base(x, y, z) - 0.024, y - 0.53, 0.185 + 0.022 * Math.abs(Math.cos(x * 22)) - y, 0.06 - z, Math.abs(x) - 0.33);
      c.body(paintedSDF(ap, { min: [-0.4, 0.12, 0.0], max: [0.4, 0.58, 0.56] }, [90, 56, 50], art(p.b, (g, side) => {
        for (let i = -8; i < 9; i++) PT.line(g, [[i * 0.05, 0], [i * 0.05, 0.6]], 0.014, mix(p.b, p.c, 0.5), 'butt');
        if (side === 'front') { PT.hem(g, 0.485, 0.05, p.a); for (let i = -9; i < 10; i++) PT.circle(g, i * 0.1428 / 1 + 0, 0.232, 0.016, '#ffffff'); }
      }), { zc: -1 }));
      const A = (x, y, z) => base(x, y, z) - 0.024;
      c.body(patch(A, -0.11, 0.11, 0.245, 0.445, (g) => { g.translate(0, 0.045); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-0.098, 0.385); g.lineTo(0.098, 0.385); g.lineTo(0.098, 0.27); g.quadraticCurveTo(0.098, 0.212, 0.03, 0.212); g.lineTo(-0.03, 0.212); g.quadraticCurveTo(-0.098, 0.212, -0.098, 0.27); g.fill();
        PT.line(g, [[-0.098, 0.372], [0.098, 0.372]], 0.022, p.a, 'butt'); g.fillStyle = p.a; g.beginPath(); g.moveTo(0, 0.245); g.bezierCurveTo(-0.075, 0.29, -0.035, 0.345, 0, 0.312); g.bezierCurveTo(0.035, 0.345, 0.075, 0.29, 0, 0.245); g.fill(); }, { px: 384, bump: 0.008 }));
      c.cloth(null);
      const bow = PROP_KIT.bow(clothMat(p.a, 'cotton'), 1.9), bz = on((x, y, z) => S(x, y, z) - 0.03, 0, 0.5, -1); bow.position.copy(bz.p).add(V(0, 0, -0.01)); bow.rotation.y = PI; c.body(bow);
      c.body(partBelt(p.a, 0.507, { tube: 0.021, fit: S }));
      // neckerchief
      const nk = clothMat(p.a, 'silk'); [[-0.105, 0.845], [-0.055, 0.81], [0.055, 0.81], [0.105, 0.845]].forEach(([x, y], i) => c.body(place(mesh(new THREE.SphereGeometry(1, 20, 14), nk, null, null, [0.062, 0.03, 0.03]), on(S, x, y), 0.006, (i < 2 ? -1 : 1) * 0.55)));
      const knot = group(mesh(new THREE.SphereGeometry(0.03, 18, 12), nk)); [-1, 1].forEach((s) => { const t = mesh(new THREE.ConeGeometry(0.036, 0.1, 18), nk, [s * 0.03, -0.055, 0], [0, 0, s * 0.45], [1, 1, 0.45]); knot.add(t); }); c.body(place(knot, on(S, 0, 0.795), 0.016));
      // toque: gathered cloud on a band
      const cloth = clothMat('#fffefb', 'cotton', { side: THREE.DoubleSide }), puff = new THREE.SphereGeometry(1, 64, 32), P = puff.attributes.position;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(z, x), low = Math.max(0, 0.35 - y), k = 1 + 0.045 * Math.sin(a * 11) * Math.min(1, low * 1.6) + 0.03 * Math.sin(a * 3 + 1); P.setXYZ(i, x * k, y, z * k); }
      puff.computeVertexNormals();
      const hat = group(lathe([[0.215, -0.03], [0.222, 0.0], [0.222, 0.13], [0.215, 0.145]], 48, cloth), mesh(puff, cloth, [0, 0.24, 0], [0, 0, -0.09], [0.31, 0.175, 0.29]), mesh(new THREE.CylinderGeometry(0.2245, 0.2245, 0.034, 48, 1, true), clothMat(p.a, 'satin', { side: THREE.DoubleSide }), [0, 0.018, 0]));
      c.head(perch(hat, 0.06, 0.02), 'head');
      // cupcake on the left hand
      const cup = group(lathe([[0.001, 0], [0.07, 0], [0.098, 0.1], [0.093, 0.1], [0.066, 0.006]], 40, accMat(p.a, 0.7, 0, { side: THREE.DoubleSide, flatShading: true })), mesh(new THREE.SphereGeometry(0.095, 28, 14, 0, TAU, 0, PI / 2), accMat('#d99a57', 0.8), [0, 0.09, 0], null, [1, 0.5, 1]));
      const cream = accMat('#fffaf2', 0.45); for (let i = 0; i < 46; i++) { const k = i / 45, a = k * TAU * 3.1, r = 0.075 * (1 - k * 0.92); cup.add(mesh(new THREE.SphereGeometry(0.031 * (1 - k * 0.35), 12, 9), cream, [Math.cos(a) * r, 0.128 + k * 0.1, Math.sin(a) * r])); }
      cup.add(mesh(new THREE.SphereGeometry(0.028, 18, 14), accMat('#e2304a', 0.14, 0.02, { envMapIntensity: 0.9 }), [0, 0.262, 0]), accRod(V(0, 0.285, 0), V(0.018, 0.325, 0), 0.0032, accMat('#5a8a3c', 0.6), 6));
      ['#ff7f9f', '#ffd35c', '#6fc3f0', '#8fd88a'].forEach((h, i) => { for (let j = 0; j < 3; j++) { const a = i * 1.57 + j * 2.1, k = 0.15 + j * 0.2; cup.add(mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.022, 8), accMat(h, 0.4), [Math.cos(a) * 0.102 * (1 - k * 0.7), 0.14 + k * 0.1, Math.sin(a) * 0.102 * (1 - k * 0.7)], [a, 0, a * 2])); } });
      cup.scale.setScalar(1.15); cup.position.y = 0.02; const g = group(cup); g.name = 'cupcake';
      c.hand('L', { z: -0.35, x: -1.15 }, g, V(0, 1, 0), V(0, 0, 1));
    } };

  // ---------- 🐝 honey bee ----------
  const f_bee = { id: 'f_bee', name: '꿀벌', icon: '🐝', group: 'dream', speech: '붕붕~ 꿀 배달 왔어요! 🍯', arms: { l: null, r: { z: 0.55, x: -0.75 } },
    colors: [{ sw: '#ffc93c', a: '#ffc93c', d: '#4a2d1d', f: '#fff6dd' }, { sw: '#ff9dbb', a: '#ff9dbb', d: '#7a2f4c', f: '#fff0f5' }, { sw: '#8fcdf5', a: '#8fcdf5', d: '#27486e', f: '#f2faff' }],
    build(c) {
      const p = c.pal, stripes = (g) => { for (const y of [0.13, 0.33, 0.53]) { g.fillStyle = p.d; g.beginPath(); g.moveTo(-1, y); for (let x = -1; x <= 1.001; x += 0.05) g.lineTo(x, y + 0.012 * Math.cos(x * 7)); g.lineTo(1, y + 0.1); for (let x = 1; x >= -1.001; x -= 0.05) g.lineTo(x, y + 0.1 + 0.012 * Math.cos(x * 7)); g.fill(); } };
      c.body(shoes({ main: p.d, sole: mix(p.d, '#000000', 0.3), kind: 'plush', h: 0.1 }));
      c.cloth('plush');
      // plump suit: body and legs in one, a little rounder than the figure
      const sdf = (x, y, z) => { const e = (Math.hypot(x / 0.405, (y - 0.46) / 0.42, (z - 0.03) / 0.35) - 1) * 0.35; return Math.max(smin(torsoSdf(x, y, z) - 0.034, e, 0.1), 0.05 - y, y - 0.92); };
      c.body(paintedSDF(sdf, { min: [-0.56, 0, -0.48], max: [0.56, 0.96, 0.52] }, [66, 60, 58], art(p.a, (g, side) => { stripes(g); if (side === 'front') { PT.ellipse(g, 0, 0.45, 0.17, 0.2, p.f); } }), { zc: 0.03 }));
      const S = c.lastSdf();
      c.sleeves(sleeves((g) => { full(g, p.a); band(g, -0.31, 0.06, p.d); band(g, -0.16, 0.07, p.d); }, { flare: 0.05, kind: 'plush', rim: p.f, tube: 0.02 }));
      // fluffy collar, kept under the ring
      const fl = clothMat(p.f, 'plush'); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, r = 0.225 + (i % 2) * 0.02; c.body(mesh(new THREE.SphereGeometry(0.056, 16, 12), fl, [Math.sin(a) * r * 1.13, 0.795 + (i % 2) * 0.018, 0.03 + Math.cos(a) * r], [i, i * 2, 0], [1, 0.92, 1])); }
      c.body(place(PROP_KIT.bow(clothMat(p.d, 'cotton'), 0.95, false), on(S, 0, 0.715), 0.035));
      c.cloth(null);
      // glassy wings, two pairs, that hum
      const wing = (w, h) => { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(w * 0.1, h * 0.75, w * 0.75, h * 1.15, w, h * 0.55); s.bezierCurveTo(w * 1.12, h * 0.1, w * 0.45, -h * 0.12, 0, 0); return s; };
      const film = new THREE.MeshPhysicalMaterial({ color: srgbColor('#e9f8ff'), roughness: 0.12, metalness: 0, transparent: true, opacity: 0.55, side: THREE.DoubleSide, envMapIntensity: 1.1, depthWrite: false, clearcoat: 1 });
      const wings = []; [-1, 1].forEach((k) => { const w = new THREE.Group(); [[0.6, 0.33, -0.02, 1], [0.42, 0.24, -0.62, 0.98]].forEach(([a, b, r, z]) => { const s = wing(a, b), one = new THREE.Group(); one.add(mesh(new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false, curveSegments: 24 }), film)); one.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(s.getPoints(30).slice(0, -1).map((q) => V(q.x, q.y, 0.003)), true), 90, 0.0075, 6, true), accMat(mix(p.d, '#ffffff', 0.35), 0.4))); [[0.72, 0.5], [0.6, 0.78]].forEach(([u, v]) => one.add(accRod(V(0.03, 0.02, 0.003), V(a * u, b * v, 0.003), 0.0035, accMat(mix(p.d, '#ffffff', 0.45), 0.4), 5))); one.rotation.z = r; one.position.z = (1 - z) * -1; w.add(one); });
        w.scale.x = k; w.position.set(k * 0.05, 0.57, -0.36); w.userData.side = k; c.body(w, 'back'); wings.push(w); });
      c.onUpdate((t) => { const b = f_bee.buzz || 0; wings.forEach((w) => { w.rotation.y = w.userData.side * (0.42 + (0.05 + 0.42 * b) * Math.sin(t * (5 + 62 * b))); }); feel.forEach((f, i) => { f.rotation.z = (i ? -1 : 1) * 0.0 + Math.sin(t * 2.3 + i) * 0.07; f.rotation.x = Math.sin(t * 1.7 + i * 2) * 0.05; }); });
      // antennae on the ring
      const feel = [-1, 1].map((k) => { const f = group(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, -0.02, 0), V(k * 0.02, 0.12, 0.01), V(k * 0.1, 0.23, 0.04), V(k * 0.17, 0.25, 0.08)]), 24, 0.0145, 10), clothMat(p.d, 'plush')), mesh(new THREE.SphereGeometry(0.052, 22, 16), clothMat(p.a, 'plush'), [k * 0.185, 0.252, 0.088])); f.position.set(k * 0.2, 0.83, 0.02); return f; }); c.head(group(...feel), 'head');
      // honey dipper with a slow golden drop
      const wood = accMat('#c98a4b', 0.6), honey = new THREE.MeshPhysicalMaterial({ color: srgbColor('#f5a51d'), roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.86, envMapIntensity: 1.1 }), d = group(accRod(V(0, -0.14, 0), V(0, 0.2, 0), 0.0155, wood, 14), mesh(new THREE.SphereGeometry(0.02, 14, 10), wood, [0, -0.145, 0]));
      for (let i = 0; i < 6; i++) { const r = [0.05, 0.072, 0.08, 0.078, 0.066, 0.045][i]; d.add(mesh(new THREE.CylinderGeometry(r, r, 0.0165, 30), wood, [0, 0.205 + i * 0.027, 0])); }
      d.add(mesh(new THREE.SphereGeometry(0.071, 26, 18), honey, [0, 0.285, 0], null, [1.06, 1.12, 1.06])); const drop = mesh(new THREE.SphereGeometry(0.02, 16, 12), honey, [0.05, 0.2, 0.05], null, [1, 1.4, 1]); d.add(drop);
      c.onUpdate((t) => { const k = (t * 0.33) % 1; drop.position.y = 0.235 - k * k * 0.16; drop.scale.set(1 - k * 0.35, 1.2 + k * 1.1, 1 - k * 0.35); });
      d.scale.setScalar(1.1); c.hand('R', { z: 0.55, x: -0.75 }, d, V(0.32, 1, 0.25), V(0, 0, 1));
    } };

  // ---------- 🚀 astronaut ----------
  const f_astro = { id: 'f_astro', name: '우주비행사', icon: '🚀', group: 'dream', speech: '여기는 치비언, 달에 무사히 도착했다! 🚀',
    colors: [{ sw: '#ff8a3c', a: '#ff7f2e', b: '#2f6fe0' }, { sw: '#4f8df5', a: '#3f7ff0', b: '#ffb32e' }, { sw: '#ff7fae', a: '#ff6f9f', b: '#7c5cf0' }],
    build(c) {
      const p = c.pal, white = '#f7f8fb', shade = '#d5dae4';
      c.body(shoes({ main: white, sole: p.a, trim: p.a, kind: 'satin', h: 0.12 }));
      c.cloth('satin');
      // padded suit: soft rolls at the waist and knees
      const sdf = (x, y, z) => { const roll = 0.011 * Math.sin(y * 62) * (y < 0.56 ? 1 : 0); let d = torsoSdf(x, y, z) - 0.062 - roll; const l = Math.min(sdRoundCone(x, y, z, -0.19, 0.12, 0.045, -0.18, 0.32, 0.04, 0.178, 0.19), sdRoundCone(x, y, z, 0.19, 0.12, 0.045, 0.18, 0.32, 0.04, 0.178, 0.19)) - roll; d = smin(d, l, 0.05); return Math.max(d, 0.05 - y, y - 0.9); };
      c.body(paintedSDF(sdf, { min: [-0.6, 0, -0.44], max: [0.6, 0.95, 0.52] }, [72, 66, 56], art(white, (g, side) => {
        PT.hem(g, 0.53, 0.034, p.a); if (side === 'side') PT.line(g, [[0.04, 0], [0.04, 0.95]], 0.05, p.a, 'butt'); if (side === 'front') { PT.line(g, [[0, 0.1], [0, 0.5]], 0.004, shade, 'butt'); [-1, 1].forEach((s) => { PT.line(g, [[s * 0.11, 0.22], [s * 0.25, 0.22]], 0.013, shade); }); }
        if (side === 'back') PT.hem(g, 0.62, 0.012, shade);
      }), { zc: 0.045 }));
      const S = c.lastSdf();
      c.sleeves(sleeves((g) => { full(g, white); for (let i = 0; i < 6; i++) band(g, -0.24 + i * 0.05, 0.007, shade); band(g, -0.31, 0.05, p.a); band(g, -0.03, 0.03, p.b); }, { flare: 0.16, kind: 'satin', rim: p.a, tube: 0.022 }));
      c.cloth(null);
      // helmet collar under the ring
      const m = accMat('#e6eaf1', 0.22, 0.65, { envMapIntensity: 0.9 }); c.body(mesh(new THREE.TorusGeometry(0.265, 0.034, 14, 60), m, [0, 0.835, 0.025], [PI / 2, 0, 0], [1.1, 0.98, 1])); c.body(mesh(new THREE.TorusGeometry(0.268, 0.012, 10, 60), lit(p.a, 0.35), [0, 0.803, 0.025], [PI / 2, 0, 0], [1.13, 1.01, 1]));
      // chest console: lamps, dial and a tiny heartbeat screen
      const box = group(mesh(rounded(0.27, 0.165, 0.07, 0.035, 0.014), accMat('#ffffff', 0.4))), lamps = ['#ff5d5d', '#ffd23f', '#4fd88a'].map((h, i) => { const l = mesh(new THREE.SphereGeometry(0.0145, 16, 12), lit(h), [0.045 + i * 0.034, 0.036, 0.038]); box.add(l); return l; });
      const cv = document.createElement('canvas'); cv.width = 160; cv.height = 96; const x = cv.getContext('2d'); x.fillStyle = '#10243f'; x.fillRect(0, 0, 160, 96); x.strokeStyle = '#6ff0c8'; x.lineWidth = 6; x.lineJoin = 'round'; x.beginPath(); [[0, 54], [44, 54], [58, 22], [76, 82], [92, 40], [104, 54], [160, 54]].forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke();
      const st = new THREE.CanvasTexture(cv); st.encoding = THREE.sRGBEncoding; box.add(mesh(new THREE.PlaneGeometry(0.118, 0.07), new THREE.MeshStandardMaterial({ map: st, emissiveMap: st, emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.25 }), [-0.055, 0.02, 0.0362]));
      box.add(mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.018, 26), accMat(p.a, 0.4), [0.052, -0.026, 0.042], [PI / 2, 0, 0]), mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.02, 20), accMat(p.b, 0.4), [0.104, -0.026, 0.042], [PI / 2, 0, 0]), mesh(rounded(0.1, 0.02, 0.012, 0.009, 0.003), accMat(p.b, 0.4), [-0.055, -0.045, 0.038]));
      const q = on(S, 0, 0.655); c.body(place(box, q, 0.022));
      [-1, 1].forEach((s) => c.body(curveTube([[s * 0.13, 0.62, 0.35], [s * 0.24, 0.58, 0.36], [s * 0.35, 0.64, 0.22], [s * 0.34, 0.68, -0.06], [s * 0.2, 0.64, -0.3]], 0.0165, accMat(p.b, 0.45), 50)));
      // ringed-planet patch
      c.body(patch(S, 0.1, 0.26, 0.38, 0.5, (g) => { PT.circle(g, 0.18, 0.44, 0.052, p.b); PT.circle(g, 0.18, 0.44, 0.03, '#ffd35c'); g.strokeStyle = '#ffffff'; g.lineWidth = 0.008; g.beginPath(); g.ellipse(0.18, 0.44, 0.046, 0.014, 0.35, 0, TAU); g.stroke(); }, { px: 256 }));
      // life-support pack with two little jets
      const pack = group(mesh(rounded(0.4, 0.4, 0.17, 0.07, 0.03), accMat(white, 0.45), [0, 0.61, -0.4]), mesh(rounded(0.24, 0.1, 0.03, 0.03, 0.01), accMat(p.a, 0.45), [0, 0.7, -0.49])), fires = [];
      [-1, 1].forEach((s) => { pack.add(mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.3, 28), accMat('#e6eaf1', 0.3, 0.4), [s * 0.235, 0.61, -0.4]), mesh(new THREE.SphereGeometry(0.062, 24, 14, 0, TAU, 0, PI / 2), accMat(p.a, 0.4), [s * 0.235, 0.76, -0.4]), mesh(new THREE.CylinderGeometry(0.036, 0.055, 0.06, 24, 1, true), accMat('#7d8594', 0.35, 0.6, { side: THREE.DoubleSide }), [s * 0.235, 0.43, -0.4]));
        const f = group(mesh(new THREE.ConeGeometry(0.042, 0.22, 20), new THREE.MeshBasicMaterial({ color: srgbColor('#ff9a2e'), transparent: true, opacity: 0.85, toneMapped: false }), [0, -0.11, 0], [PI, 0, 0]), mesh(new THREE.ConeGeometry(0.023, 0.13, 16), new THREE.MeshBasicMaterial({ color: srgbColor('#fff2a8'), toneMapped: false }), [0, -0.066, 0], [PI, 0, 0])); f.position.set(s * 0.235, 0.4, -0.4); f.scale.setScalar(0.001); fires.push(f); pack.add(f); });
      c.body(pack, 'back');
      // antenna on the ring, and a small moon with a chip moonlet that circles the head
      const ant = group(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.03, 26), accMat(p.a, 0.4)), accRod(V(0, 0, 0), V(0, 0.2, 0), 0.0095, m, 10)), tip = mesh(new THREE.SphereGeometry(0.036, 20, 14), lit('#ff5d5d'), [0, 0.225, 0]); ant.add(tip); c.head(perch(ant, 0.2, 0.1), 'head');
      const moon = group(mesh(new THREE.SphereGeometry(0.082, 30, 22), accMat('#ffe08a', 0.7)), mesh(new THREE.TorusGeometry(0.128, 0.013, 8, 44), accMat(p.b, 0.4), null, [PI / 2 - 0.35, 0.2, 0], [1, 1, 0.5])); [[0.4, 0.5], [-0.5, 0.1], [0.1, -0.6]].forEach(([a, b], i) => moon.add(mesh(new THREE.SphereGeometry(0.02 - i * 0.003, 12, 8), accMat('#eec25e', 0.8), [Math.sin(a) * 0.075, Math.sin(b) * 0.07, Math.cos(a) * Math.cos(b) * 0.075], null, [1, 1, 0.5]))); c.head(moon, 'head');
      c.onUpdate((t) => { lamps.forEach((l, i) => { l.material.emissiveIntensity = Math.sin(t * 3 + i * 2.1) > 0.2 ? 1.1 : 0.15; }); tip.material.emissiveIntensity = 0.3 + 0.8 * Math.max(0, Math.sin(t * 4)); const a = t * 0.8; moon.position.set(Math.cos(a) * 1.04, 0.5 + Math.sin(a) * 0.56, Math.sin(a) * 0.75 - 0.1); // in front it passes over the ring, never the face
        moon.rotation.y = t * 1.3;
        const j = f_astro.jet || 0; fires.forEach((f, i) => { const k = j * (0.85 + 0.3 * Math.sin(t * 47 + i * 2)); f.visible = j > 0.01; f.scale.set(Math.max(0.001, j), Math.max(0.001, k), Math.max(0.001, j)); }); });
    } };

  // ---------- 🍓 strawberry ----------
  const f_berry = { id: 'f_berry', name: '딸기', icon: '🍓', group: 'dream', speech: '제철 딸기 치비언이에요~ 새콤달콤! 🍓', arms: { l: { z: -0.95, x: 0.02 }, r: { z: 0.95, x: 0.02 } },
    colors: [{ sw: '#e8344a', a: '#e8344a', s: '#ffd97a', g: '#5aa845' }, { sw: '#fff0e4', a: '#fff0e6', s: '#f0566e', g: '#7dbb5e' }, { sw: '#ff9ab5', a: '#ff94b2', s: '#fff3c4', g: '#63b07a' }],
    build(c) {
      const p = c.pal, G = clothMat(p.g, 'plush', { side: THREE.DoubleSide }), light = p.a === '#fff0e6';
      c.body(shoes({ main: p.g, sole: mix(p.g, '#000000', 0.25), kind: 'plush', h: 0.1 }));
      c.cloth('plush'); c.body(partSocks('#ffffff', 0.03, 0.2, { band: p.g }));
      // the berry: broad shoulders, round tip, open for the legs
      const R = (y) => { const u = (y - 0.1) / 0.72; return 0.3 + 0.135 * Math.sin(Math.min(1, Math.max(0, u * 1.02)) * 2.35); };
      const sdf = (x, y, z) => { const r = Math.hypot(x / 1.02, (z - 0.03) / 0.9), low = Math.max(0, 0.2 - y) * 0.9, hi = Math.max(0, y - 0.7) * 1.1; return Math.max(smin((r - R(y) + low * low * 6 + hi * hi * 4) * 0.8, torsoSdf(x, y, z) - 0.04, 0.05), 0.12 - y, y - 0.86); };
      c.body(paintedSDF(sdf, { min: [-0.56, 0.08, -0.48], max: [0.56, 0.9, 0.54] }, [76, 60, 70], (g, side, T) => { const k = g.createLinearGradient(0, 0.1, 0, 0.9); k.addColorStop(0, mix(p.a, '#7a0018', light ? 0.03 : 0.2)); k.addColorStop(0.5, p.a); k.addColorStop(1, mix(p.a, '#ffffff', 0.2)); g.fillStyle = k; g.fillRect(-1, 0, 2, 1); }, { zc: 0.03 }));
      const S = c.lastSdf();
      // seeds sit in small dimples
      const seed = accMat(p.s, 0.35), dent = accMat(mix(p.a, '#8a0a1c', light ? 0.12 : 0.35), 0.8), sg = new THREE.SphereGeometry(1, 14, 10);
      [0.2, 0.31, 0.42, 0.53, 0.64].forEach((y, j) => { const n = [9, 11, 12, 12, 11][j]; for (let i = 0; i < n; i++) { const a = (i + (j % 2) * 0.5) / n * TAU; let lo = 0.05, hi = 0.8; for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (S(Math.sin(a) * m, y, 0.03 + Math.cos(a) * m) < 0) lo = m; else hi = m; }
        const e = 0.004, X = Math.sin(a) * lo, Z = 0.03 + Math.cos(a) * lo, q = { p: V(X, y, Z), n: V(S(X + e, y, Z) - S(X - e, y, Z), S(X, y + e, Z) - S(X, y - e, Z), S(X, y, Z + e) - S(X, y, Z - e)).normalize() }; c.body(place(group(mesh(sg, dent, [0, 0, -0.004], null, [0.0195, 0.0265, 0.007]), mesh(sg, seed, [0, 0.001, 0.0035], null, [0.0115, 0.0185, 0.009])), q, 0.0)); } });
      c.sleeves(sleeves((g) => { full(g, '#ffffff'); for (let i = -7; i < 8; i++) for (let j = 0; j < 7; j++) PT.circle(g, i * 0.085 + (j % 2) * 0.042, 0.06 - j * 0.058, 0.011, light ? p.s : p.a); band(g, -0.31, 0.045, p.g); }, { flare: 0.08, kind: 'cotton', rim: p.g }));
      c.cloth(null);
      // leaves: a collar on the shoulders and a crown on the ring
      const L = new THREE.Shape(); L.moveTo(0, 0); L.bezierCurveTo(0.075, 0.03, 0.09, 0.14, 0, 0.27); L.bezierCurveTo(-0.09, 0.14, -0.075, 0.03, 0, 0);
      const lg = (droop) => { const g = new THREE.ExtrudeGeometry(L, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.009, bevelSegments: 3, curveSegments: 16 }), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), x = P.getX(i); P.setZ(i, P.getZ(i) + droop * y * y * 2.2 + Math.abs(x) * 0.22); } g.computeVertexNormals(); return g; };
      // the collar follows the berry's own surface from just under the chip ring down to the chest; the tips lift a little
      const collar = (a) => { const NT = 18, NF = 14, pos = [], idx = []; for (let j = 0; j <= NT; j++) { const t = j / NT, y = 0.835 - 0.27 * t, w = 0.108 * Math.pow(Math.sin(PI * Math.min(1, 0.22 + t * 0.78)), 0.8) + 0.002; for (let i = 0; i <= NF; i++) { const f = i / NF * TAU, x = Math.cos(f) * w, b = a + x / 0.42; let lo = 0.05, hi = 0.8; for (let k = 0; k < 16; k++) { const m = (lo + hi) / 2; if (S(Math.sin(b) * m, y, 0.03 + Math.cos(b) * m) < 0) lo = m; else hi = m; }
        const r = lo + 0.014 + Math.sin(f) * 0.011 + 0.05 * t * t * t - Math.exp(-x * x / 0.0002) * 0.006 * (Math.sin(f) > 0 ? 1 : 0); pos.push(Math.sin(b) * r, y, 0.03 + Math.cos(b) * r); if (j < NT && i < NF) { const q = j * (NF + 1) + i; idx.push(q, q + NF + 1, q + 1, q + 1, q + NF + 1, q + NF + 2); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
      for (let i = 0; i < 9; i++) if (i !== 2 && i !== 7) c.body(new THREE.Mesh(collar(i / 9 * TAU), G)); // none under the sleeves
      const lb = lg(0.4);
      const top = new THREE.Group(); for (let i = 0; i < 6; i++) { const h = group(mesh(lb, G, [0, 0, 0.03], [PI / 2 - 0.78, 0, 0], [1.12, 0.95, 1])); h.rotation.y = i / 6 * TAU + 0.3; h.position.y = 0.045; top.add(h); }
      top.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0.02, 0), V(0.0, 0.14, 0), V(0.05, 0.24, 0)]), 20, 0.021, 10), clothMat(mix(p.g, '#ffffff', 0.12), 'plush')), mesh(new THREE.SphereGeometry(0.023, 14, 10), clothMat(mix(p.g, '#ffffff', 0.12), 'plush'), [0.052, 0.242, 0]));
      const fl = new THREE.Group(), pm = clothMat('#ffffff', 'satin', { side: THREE.DoubleSide }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; fl.add(mesh(sg, pm, [Math.cos(a) * 0.048, Math.sin(a) * 0.048, 0], [0, 0, a], [0.042, 0.036, 0.013])); } fl.add(mesh(sg, accMat('#ffc93c', 0.6), [0, 0, 0.012], null, [0.027, 0.027, 0.018])); fl.position.set(-0.15, 0.1, 0.13); fl.rotation.set(-0.35, -0.4, 0); top.add(fl);
      c.head(perch(top), 'head'); c.onUpdate((t) => { top.rotation.z = Math.sin(t * 1.8) * 0.05; });
    } };

  void cord; void petalFlower; void leaf; void gold; void silver; void INK;
  return [f_chef, f_bee, f_astro, f_berry];
})();

// ---------- props: bubble wand, balloons, toy xylophone, duckling ----------
Object.assign(PROP_COLORS, {
  bubbles: [{ sw: '#ff8fb8', a: '#ff7fae', b: '#ffe27a' }, { sw: '#5fb8f0', a: '#4aa9ea', b: '#ffffff' }, { sw: '#9b7cf0', a: '#8b6cf0', b: '#9ff0d8' }],
  balloons: [{ sw: '#ff6b7a', set: ['#ff5d70', '#ffc93c', '#4fb3f0', '#7ddb8a', '#b48cff'] }, { sw: '#ffc4d6', set: ['#ffb3cb', '#ffe0ea', '#ffffff', '#ff8fb0', '#f7c7ff'] }, { sw: '#d9a93f', set: ['#f2c14a', '#fff2cc', '#26262c', '#f2c14a', '#ffffff'] }],
  xylophone: [{ sw: '#c98a4b', wood: '#c98a4b' }, { sw: '#ffffff', wood: '#fdfbf5' }, { sw: '#ff9dbb', wood: '#ff9dbb' }],
  duckling: [{ sw: '#ffd84a', a: '#ffd84a', s: '#e8344a' }, { sw: '#ffffff', a: '#fffdf6', s: '#4a90e2' }, { sw: '#ffb3c8', a: '#ffb3c8', s: '#ffffff' }, { sw: '#5a4a48', a: '#6a5852', s: '#ffd35c' }]
});
const FUN_PROPS = (() => {
  'use strict';
  const PI = Math.PI, TAU = PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z), K = PROP_KIT, { mesh, mix, tube, gold } = K, add = (g, ...o) => { o.forEach((x) => g.add(x)); return g; };
  const pal = (id, p) => p || PROP_COLORS[id][0];
  const WAND_POSE = { z: 0.55, x: -1.1 }, BALLOON_POSE = { z: 1.0, x: -0.3 };
  // soap film: thin-film colours from the view angle, drifting with uTime
  const FILM_TIME = { value: 0 };
  function filmMaterial(alpha = 1) {
    return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: FILM_TIME, uA: { value: alpha } },
      vertexShader: 'varying vec3 vN; varying vec3 vE; varying vec3 vP; void main() { vP = position; vN = normalize(normalMatrix * normal); vec4 m = modelViewMatrix * vec4(position, 1.0); vE = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
      fragmentShader: 'uniform float uTime; uniform float uA; varying vec3 vN; varying vec3 vE; varying vec3 vP; void main() { float f = 1.0 - abs(dot(normalize(vN), vE)); float s = f * 5.5 + vP.y * 3.0 + sin(vP.x * 4.0 + uTime * 0.9) * 0.6 + uTime * 0.25; vec3 c = 0.5 + 0.5 * cos(s + vec3(0.0, 2.1, 4.2)); vec3 h = normalize(vE + vec3(-0.45, 0.8, 0.5)); float g = pow(max(dot(normalize(vN), h), 0.0), 90.0); gl_FragColor = vec4(mix(c, vec3(1.0), 0.35) + g, (0.10 + 0.72 * f * f + g) * uA); }' });
  }
  function bubbles(p0) {
    const p = pal('bubbles', p0), g = new THREE.Group(), a = accMat(p.a, 0.32), b = accMat(p.b, 0.35);
    add(g, accRod(V(0, -0.13, 0), V(0, 0.2, 0), 0.02, a, 16), mesh(new THREE.SphereGeometry(0.027, 18, 12), b, [0, -0.135, 0]), mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.022, 22), b, [0, 0.12, 0]), mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.014, 22), b, [0, 0.16, 0]));
    // heart-shaped loop with a film in it
    const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(-0.2, 0.12, -0.13, 0.28, 0, 0.19); s.bezierCurveTo(0.13, 0.28, 0.2, 0.12, 0, 0);
    const pts = s.getSpacedPoints(60).slice(0, -1).map((q) => V(q.x, q.y + 0.2, 0));
    add(g, new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 110, 0.0165, 10, true), a), mesh(new THREE.ShapeGeometry(s, 24), filmMaterial(0.9), [0, 0.2, 0]));
    g.userData.loop = V(0, 0.32, 0); g.quaternion.copy(handQuat(WAND_POSE, V(0.55, 1, 0.35), V(-0.35, 0.1, 0.9))); g.scale.setScalar(1.35); return g;
  }
  function balloons(p0) {
    const p = pal('balloons', p0), g = new THREE.Group(), list = [], str = accMat('#fff6e6', 0.7), at = [[0.33, 1.72, -0.1], [0.62, 1.5, 0.1], [0.44, 1.38, -0.34], [0.72, 1.86, -0.22], [0.5, 2.12, -0.14]];
    const body = new THREE.SphereGeometry(1, 36, 26), P = body.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y < 0) { const k = 1 - 0.26 * y * y; P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); P.setY(i, y * 1.16); } } body.computeVertexNormals();
    at.forEach(([x, y, z], i) => {
      const h = p.set[i], m = new THREE.MeshPhysicalMaterial({ color: srgbColor(h), roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true, opacity: 0.93, envMapIntensity: 0.75, emissive: srgbColor(h), emissiveIntensity: 0.12 });
      const b = new THREE.Group(), r = 0.2 + (i % 3) * 0.018; b.add(mesh(body, m, null, null, [r, r * 1.08, r]), mesh(new THREE.ConeGeometry(0.03, 0.045, 14), m, [0, -r * 1.27, 0]), mesh(new THREE.TorusGeometry(0.016, 0.007, 8, 18), m, [0, -r * 1.27 + 0.018, 0], [PI / 2, 0, 0]));
      if (i === 0 || i === 3) { const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'); q.lineCap = 'round'; q.strokeStyle = q.fillStyle = h === '#26262c' ? '#ffffff' : '#4a2a1a'; q.lineWidth = 7; [[42, 54], [86, 54]].forEach(([u, v]) => { q.beginPath(); q.arc(u, v, 7, 0, TAU); q.fill(); }); q.beginPath(); q.arc(64, 62, 22, 0.35, PI - 0.35); q.stroke(); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; const f = mesh(new THREE.SphereGeometry(1, 20, 16, PI / 2 - 0.62, 1.24, PI / 2 - 0.58, 1.16), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }), null, null, [r * 1.012, r * 1.095, r * 1.012]); b.add(f); }
      const line = new THREE.Mesh(new THREE.BufferGeometry(), str); b.userData = { base: V(x, y, z), r, line, wait: i * 1.3 }; b.position.set(x, y, z); g.add(b, line); list.push(b);
    });
    g.add(mesh(new THREE.SphereGeometry(0.03, 16, 12), accMat(p.set[1], 0.4)));
    g.userData.list = list; g.quaternion.copy(handQuat(BALLOON_POSE, V(0, 1, 0), V(0, 0, 1))); return g;
  }
  const NOTES = [523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77, 1046.5], BAR = ['#ff5d5d', '#ff9a3c', '#ffd23f', '#6fd06a', '#3fc1b0', '#4a9bf0', '#7c6cf0', '#e06cc8'];
  function xylophone(p0) {
    const p = pal('xylophone', p0), g = new THREE.Group(), S = new THREE.Group(), wood = accMat(p.wood, 0.5), dark = accMat(mix(p.wood, '#5a3010', p.wood === '#fdfbf5' ? 0.12 : 0.28), 0.55), bars = [];
    // trapezoid frame, eight bars, long to short from the player's left (viewer's left too, so the scale rises to the right)
    [[-1, 0.17], [1, 0.17]].forEach(([s]) => { const r = tube([[-0.44, 0, s * 0.135], [0.44, 0, s * 0.085]], 0.024, wood, 8); S.add(r); });
    [[-0.44, 0.135], [0.44, 0.085]].forEach(([x, z]) => S.add(tube([[x, 0, -z], [x, 0, z]], 0.024, wood, 6), mesh(new THREE.SphereGeometry(0.031, 18, 12), dark, [x, 0, -z]), mesh(new THREE.SphereGeometry(0.031, 18, 12), dark, [x, 0, z])));
    [[-0.36, 0.13], [0.36, 0.09]].forEach(([x, z]) => [-1, 1].forEach((s) => S.add(accRod(V(x, -0.01, s * z), V(x * 1.08, -0.42, s * (z + 0.05)), 0.019, wood, 12), mesh(new THREE.SphereGeometry(0.026, 14, 10), dark, [x * 1.08, -0.42, s * (z + 0.05)]))));
    NOTES.forEach((f, i) => { const L = 0.42 - i * 0.026, b = new THREE.Group(), geo = WARDROBE.rounded(0.084, L, 0.026, 0.026, 0.007), m = accMat(BAR[i], 0.28, 0.12, { emissive: srgbColor(BAR[i]), emissiveIntensity: 0.06, envMapIntensity: 0.7 }); const bar = mesh(geo, m, null, [-PI / 2, 0, 0]); b.add(bar); [-1, 1].forEach((s) => b.add(mesh(new THREE.SphereGeometry(0.0085, 10, 8), accMat('#ffffff', 0.25, 0.6), [0, 0.016, s * L * 0.36]))); b.position.set(-0.36 + i * 0.103, 0.042, 0); b.userData = { i, hit: 0, m }; S.add(b); bars.push(b); });
    S.position.set(0, 0.43, 0.72); S.rotation.x = 0.16; g.add(S);
    // mallets follow the hands (fun-play.js moves them every frame)
    const mallets = [-1, 1].map((s) => { const m = new THREE.Group(); m.add(accRod(V(0, 0.05, 0), V(0, -0.27, 0), 0.0115, wood, 10), mesh(new THREE.SphereGeometry(0.037, 20, 14), accMat(s < 0 ? '#ff5d70' : '#4a9bf0', 0.5), [0, -0.29, 0])); g.add(m); return m; });
    g.userData = { bars, mallets, stand: S, tilt: 0.16 }; return g;
  }
  function duckling(p0) {
    const p = pal('duckling', p0), g = new THREE.Group(), body = new THREE.Group(), fluff = WARDROBE_KIT.weave(accMat(p.a, 0.8), 'plush'), pale = WARDROBE_KIT.weave(accMat(mix(p.a, '#ffffff', 0.45), 0.85), 'plush'), beak = accMat('#ff9a2e', 0.4), eye = accMat('#1c1410', 0.12, 0, { envMapIntensity: 1 }), sph = new THREE.SphereGeometry(1, 30, 22);
    const feet = [-1, 1].map((s) => { const f = new THREE.Group(); f.add(mesh(sph, beak, [0, 0.013, 0.03], null, [0.04, 0.014, 0.055])); [-0.5, 0, 0.5].forEach((a) => f.add(mesh(sph, beak, [Math.sin(a) * 0.052, 0.012, 0.03 + Math.cos(a) * 0.044], null, [0.014, 0.011, 0.019]))); f.position.set(s * 0.056, 0, 0); g.add(f); return f; });
    body.add(mesh(sph, fluff, [0, 0.125, -0.005], null, [0.13, 0.112, 0.145]), mesh(sph, pale, [0, 0.112, 0.05], null, [0.092, 0.084, 0.102]));
    const tail = mesh(new THREE.ConeGeometry(0.05, 0.11, 20), fluff, [0, 0.175, -0.145], [-0.95, 0, 0], [1, 1, 0.6]); body.add(tail);
    const wings = [-1, 1].map((s) => { const w = new THREE.Group(); w.add(mesh(sph, fluff, [s * 0.012, -0.045, -0.02], [0.25, 0, 0], [0.024, 0.062, 0.082])); w.position.set(s * 0.118, 0.165, 0.005); body.add(w); return w; });
    const head = new THREE.Group(); head.position.set(0, 0.215, 0.045); head.add(mesh(sph, fluff, [0, 0.07, 0], null, [0.108, 0.1, 0.1]));
    [-1, 1].forEach((s) => { head.add(mesh(sph, eye, [s * 0.044, 0.082, 0.087], null, [0.0125, 0.0155, 0.009]), mesh(sph, accMat('#ffffff', 0.2), [s * 0.041, 0.089, 0.0955], null, [0.0042, 0.0042, 0.003]), mesh(sph, accMat('#ff9f9f', 0.8), [s * 0.068, 0.055, 0.075], [0, s * 0.7, 0], [0.018, 0.0125, 0.006])); });
    const up = mesh(sph, beak, [0, 0.058, 0.115], [0.1, 0, 0], [0.034, 0.0135, 0.034]), low = mesh(sph, accMat('#f07f1a', 0.45), [0, 0.046, 0.108], [0.2, 0, 0], [0.026, 0.0095, 0.026]); head.add(up, low);
    [[-0.3, 0.05], [0, 0.065], [0.32, 0.048]].forEach(([a, l]) => head.add(mesh(new THREE.ConeGeometry(0.0095, l, 10), fluff, [Math.sin(a) * 0.03, 0.165 + l * 0.3, 0], [0.15, 0, -a * 1.5]))); body.add(head);
    // chip-striped scarf
    const c = document.createElement('canvas'); c.width = 256; c.height = 16; const x = c.getContext('2d'); for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? p.s : mix(p.s, p.s === '#ffffff' ? '#ff6f95' : '#ffffff', 0.92); x.fillRect(i * 16, 0, 16, 16); } const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    const sm = WARDROBE_KIT.weave(accMat('#ffffff', 0.8, 0, { map: t }), 'knit'); body.add(mesh(new THREE.TorusGeometry(0.078, 0.024, 12, 40), sm, [0, 0.218, 0.03], [PI / 2 - 0.12, 0, 0], [1, 1, 0.85]), mesh(WARDROBE.rounded(0.042, 0.085, 0.016, 0.012, 0.004), WARDROBE_KIT.weave(accMat(p.s, 0.8), 'knit'), [0.05, 0.17, 0.115], [-0.35, 0.3, 0.2]));
    g.add(body); g.userData = { body, head, low, wings, feet, tail }; g.scale.setScalar(1.32); return g;
  }
  void gold;
  return { WAND_POSE, BALLOON_POSE, NOTES, FILM_TIME, filmMaterial, list: [
    { id: 'bubbles', name: '비눗방울', icon: '🫧', slot: 'hand', grip: 'one', holdHand: 'r', build: bubbles, mount: 'arm', speech: '후우~ 비눗방울을 톡톡 터뜨려 보세요! 🫧', arms: { l: null, r: WAND_POSE } },
    { id: 'balloons', name: '풍선 다발', icon: '🎈', slot: 'hand', grip: 'one', holdHand: 'r', build: balloons, mount: 'arm', speech: '풍선이 두둥실~ 놓치지 않게 꼭! 🎈', arms: { l: null, r: BALLOON_POSE } },
    { id: 'xylophone', name: '실로폰', icon: '🎶', slot: 'hand', grip: 'two', build: xylophone, speech: '건반을 톡톡 눌러 같이 연주해요! 🎶', arms: { l: { z: 0.12, x: -1.02 }, r: { z: -0.12, x: -1.02 } } },
    { id: 'duckling', name: '아기 오리', icon: '🐥', slot: 'pal', build: duckling, speech: '새 친구 아기 오리예요. 톡 건드려 보세요! 🐥' }
  ] };
})();
