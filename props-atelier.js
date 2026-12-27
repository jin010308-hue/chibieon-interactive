// Props redesigned 12-25 (user: cleaner and more refined, "your own way"). Loaded before the main script of index.html and called from
// its catalogue, so accMat, V3, srgbColor … exist when a builder runs. Sizes, grip points and userData match what the item actions and
// the face-cover checks rely on. `p` is the chosen colour (PROP_COLORS); the first colour of each prop is the default.
const PROP_COLORS = {
  hat: [{ sw: '#e8575e', band: '#e8575e' }, { sw: '#2f6fb8', band: '#2f6fb8' }, { sw: '#3b3a44', band: '#3b3a44' }, { sw: '#7cc4b0', band: '#7cc4b0' }],
  glasses: [{ sw: '#d9a93f', rim: '#d9a441', metal: 0.8 }, { sw: '#26262c', rim: '#1c1c21', metal: 0.1 }, { sw: '#e08a9c', rim: '#e08a9c', metal: 0.55 }, { sw: '#4aa7a0', rim: '#2f8f88', metal: 0.1 }],
  sunglasses: [{ sw: '#1c1c22', rim: '#17171c', a: '#0c0d12', b: '#4a5162' }, { sw: '#c9506a', rim: '#7a2036', a: '#4b1230', b: '#ff8fa0' }, { sw: '#2f7fd0', rim: '#f4f4f6', a: '#133a7a', b: '#6fe0ea' }, { sw: '#d9a93f', rim: '#5a3a20', a: '#4a2a10', b: '#ffc85a' }],
  scarf: [{ sw: '#d9233a', a: '#d9233a', b: '#fff4e2' }, { sw: '#2f5b9a', a: '#2f5b9a', b: '#fff4e2' }, { sw: '#3f8f6a', a: '#3f8f6a', b: '#f6d98a' }, { sw: '#f0a8bc', a: '#f0a8bc', b: '#ffffff' }],
  wings: [{ sw: '#fffaf0' }, { sw: '#ffc4d6', wash: '#ffb3cb' }, { sw: '#a9d3ff', wash: '#9ccaff' }, { sw: '#3a3642', wash: '#4a4456' }, { sw: '#ffd76a', wash: '#ffd05a' }],
  camera: [{ sw: '#7a4a2e', skin: '#7a4a2e' }, { sw: '#23252b', skin: '#23252b' }, { sw: '#8fd0c0', skin: '#7cc4b0' }, { sw: '#f0a0b4', skin: '#ee93aa' }],
  magnifier: [{ sw: '#7a4326', wood: '#7a4326', gem: '#d8343a' }, { sw: '#24344f', wood: '#24344f', gem: '#3fb0e8' }, { sw: '#2d5a45', wood: '#2d5a45', gem: '#ffcf5a' }],
  clover: [{ sw: '#46a86a', a: '#3fa066', b: '#8ccf5a', rib: '#ffcf5a' }, { sw: '#e8c14a', a: '#e2b237', b: '#ffdf7a', rib: '#d8343a' }, { sw: '#f08fae', a: '#ee86a6', b: '#ffc0d0', rib: '#ffffff' }],
  gift: [{ sw: '#6fb6e6', paper: '#6fb6e6', dot: '#ffffff', rib: '#e8414f' }, { sw: '#e8414f', paper: '#d8343f', dot: '#ffd98a', rib: '#ffd35c' }, { sw: '#b79af0', paper: '#b79af0', dot: '#ffffff', rib: '#ffd35c' }, { sw: '#2d7d5c', paper: '#2d7d5c', dot: '#f7e8c0', rib: '#e8414f' }],
  net: [{ sw: '#d8b26a', pole: '#d2a760', bag: '#fffaf0', grip: '#3c7fb8' }, { sw: '#f08fae', pole: '#ffd9e2', bag: '#ffd3e2', grip: '#e2607f' }, { sw: '#7fd0bd', pole: '#d2a760', bag: '#c9f2e8', grip: '#2f9a84' }],
  hammer: [{ sw: '#e8414f', a: '#e8414f', b: '#ffd23f' }, { sw: '#3f8fe8', a: '#3f8fe8', b: '#ffffff' }, { sw: '#ff8fb8', a: '#ff7fae', b: '#fff0a8' }, { sw: '#58c98a', a: '#3fb878', b: '#ffe27a' }],
  sword: [{ sw: '#3fc8ff', glow: '#3fc8ff', gem: '#7fe3ff' }, { sw: '#ff4a55', glow: '#ff3f4c', gem: '#ff8f96' }, { sw: '#57e07a', glow: '#46e06c', gem: '#a0f7b4' }, { sw: '#b06bff', glow: '#a85cff', gem: '#d6b0ff' }],
  fan: [{ sw: '#8fdcc9', a: '#8fdcc9', b: '#ff9fb8' }, { sw: '#ffb3c6', a: '#ffb3c6', b: '#ff6f91' }, { sw: '#ffd86f', a: '#ffd86f', b: '#ff9f43' }, { sw: '#a9b8f7', a: '#a9b8f7', b: '#6f7ff0' }],
  tumbler2_3: [{ sw: '#f7eedc' }, { sw: '#f4b8c6', body: '#f4b8c6' }, { sw: '#9fc9b8', body: '#9fc9b8' }, { sw: '#8fb0dc', body: '#8fb0dc' }, { sw: '#33353d', body: '#33353d' }],
  bike: [{ sw: '#d8232a', a: '#d8232a' }, { sw: '#5fbfae', a: '#4fb5a2' }, { sw: '#f2b632', a: '#f2b632' }, { sw: '#3c62c4', a: '#3c62c4' }],
  moto: [{ sw: '#2f6fe0', a: '#2f6fe0', b: '#fff4dc' }, { sw: '#e8505a', a: '#e2404c', b: '#fff4dc' }, { sw: '#8fd6c4', a: '#7fccb8', b: '#ffffff' }, { sw: '#2a2b31', a: '#26272d', b: '#e2b247' }],
  // animal hats: the finished hat with one hue shifted (tint) or everything washed with a light colour (wash)
  zh_rat: [{ sw: '#9aa0ac' }, { sw: '#f4e3d0', wash: '#ffe2c4' }, { sw: '#a9c4f0', wash: '#a9c8ff' }],
  zh_ox: [{ sw: '#8a5a3c' }, { sw: '#e9d6be', wash: '#ffffff', lift: 1.5 }, { sw: '#5a4038', wash: '#8f8078' }],
  zh_tiger: [{ sw: '#f29a2e' }, { sw: '#f6f3ee', tint: { from: 0.09, to: 0.09, width: 0.09, sat: 0.08, val: 1.06 } }, { sw: '#f28fb0', tint: { from: 0.09, to: 0.95, width: 0.09, sat: 0.6 } }],
  zh_rabbit: [{ sw: '#ffffff' }, { sw: '#ffd0dc', wash: '#ffc6d6' }, { sw: '#c9a27e', wash: '#d9b08a' }],
  zh_dragon: [{ sw: '#3fa06a' }, { sw: '#3f7fd8', tint: { from: 0.4, to: 0.6, width: 0.16 } }, { sw: '#d8463a', tint: { from: 0.4, to: 0.01, width: 0.16 } }],
  zh_snake: [{ sw: '#7fb04a' }, { sw: '#a07fe0', tint: { from: 0.28, to: 0.73, width: 0.16 } }, { sw: '#4fb5c4', tint: { from: 0.28, to: 0.51, width: 0.16 } }],
  zh_horse: [{ sw: '#a5683c' }, { sw: '#efe6da', tint: { from: 0.07, to: 0.09, width: 0.08, sat: 0.18, val: 1.5 } }, { sw: '#4a4350', wash: '#77727f' }],
  zh_sheep: [{ sw: '#fff6e6' }, { sw: '#ffd3e0', wash: '#ffc9d9' }, { sw: '#bfe3ff', wash: '#b8dcff' }],
  zh_monkey: [{ sw: '#9a6238' }, { sw: '#e2a94a', tint: { from: 0.07, to: 0.11, width: 0.07, val: 1.35 } }, { sw: '#6a6f7c', tint: { from: 0.07, to: 0.62, width: 0.07, sat: 0.3 } }],
  zh_rooster: [{ sw: '#fff3dc' }, { sw: '#ffd76a', wash: '#ffd880' }, { sw: '#c98a5a', wash: '#dba377' }],
  zh_dog: [{ sw: '#d9a066' }, { sw: '#fdf6ea', tint: { from: 0.09, to: 0.1, width: 0.09, sat: 0.15, val: 1.25 } }, { sw: '#5a4a48', wash: '#87797a' }],
  zh_pig: [{ sw: '#ffb3c0' }, { sw: '#ffe0b8', tint: { from: 0.97, to: 0.09, width: 0.12 } }, { sw: '#b9c0d0', tint: { from: 0.97, to: 0.6, width: 0.12, sat: 0.5 } }]
};

const PROP_KIT = (() => {
  'use strict';
  const PI = Math.PI, TAU = PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const mesh = (geo, mat, pos, rot, scale) => { const m = new THREE.Mesh(geo, mat); if (pos) m.position.set(...pos); if (rot) m.rotation.set(...rot); if (scale) m.scale.set(...scale); return m; };
  const add = (g, ...o) => { o.forEach((x) => g.add(x)); return g; };
  const gold = (r = 0.28) => accMat('#e0b04a', r, 0.78, { envMapIntensity: 0.9 }), silver = (r = 0.24) => accMat('#d5dae0', r, 0.88, { envMapIntensity: 0.9 });
  const mix = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
  const tex = (w, h, draw, repeat) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t; };
  const lathe = (pts, n, mat) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), mat);
  const cloth = (hex, kind, extra) => WARDROBE_KIT.weave(accMat(hex, 0.8, 0, extra), kind);
  const tube = (pts, r, mat, n = 40, closed = false) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => V(...q)), closed), n, r, 9, closed), mat);
  // satin bow: two full loops, a knot and two notched tails
  function bow(mat, s = 1, tails = true) {
    const g = new THREE.Group(), loop = new THREE.Shape(); loop.moveTo(0, 0); loop.bezierCurveTo(0.04, 0.075, 0.13, 0.085, 0.135, 0.03); loop.bezierCurveTo(0.14, -0.03, 0.05, -0.045, 0, 0);
    const geo = new THREE.ExtrudeGeometry(loop, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelSegments: 4, curveSegments: 14 }); geo.translate(0, 0, -0.011);
    [-1, 1].forEach((k) => g.add(mesh(geo, mat, null, [0, -k * 0.25, k * 0.12], [k, 1, 1])));
    if (tails) { const t = new THREE.Shape(); t.moveTo(-0.018, 0); t.lineTo(0.018, 0); t.lineTo(0.034, -0.13); t.lineTo(0.006, -0.108); t.lineTo(-0.022, -0.13); t.closePath(); const tg = new THREE.ExtrudeGeometry(t, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 2 }); [-1, 1].forEach((k) => g.add(mesh(tg, mat, [k * 0.012, -0.01, -0.006], [0.1, 0, k * 0.36]))); }
    g.add(mesh(new THREE.SphereGeometry(0.03, 18, 12), mat, [0, 0, 0.01], null, [0.9, 1.05, 0.8])); g.scale.setScalar(s); return g;
  }
  function daisy(petal, r, core = '#ffcf4a') { const g = new THREE.Group(), m = accMat(petal, 0.6), s = new THREE.SphereGeometry(1, 14, 10); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.add(mesh(s, m, [Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, 0], [0, 0, a], [r * 0.4, r * 0.2, r * 0.1])); } g.add(mesh(s, accMat(core, 0.6), [0, 0, r * 0.08], null, [r * 0.27, r * 0.27, r * 0.16])); return g; }

  // ---------- 👒 straw hat: braided straw, soft wavy brim, ribbon with a bow and daisies ----------
  function hat(p) {
    const g = new THREE.Group(), straw = tex(512, 128, (x, w, h) => { x.fillStyle = '#e9c589'; x.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) for (let i = 0; i < 32; i++) { x.fillStyle = (i + j) % 2 ? '#d9ae6b' : '#f5dca6'; x.save(); x.translate(i * 16 + 8, j * 16 + 8); x.rotate((j % 2 ? 1 : -1) * 0.55); x.beginPath(); x.ellipse(0, 0, 8.5, 4.6, 0, 0, TAU); x.fill(); x.restore(); } x.fillStyle = 'rgba(120,76,28,.28)'; for (let j = 0; j < 8; j++) x.fillRect(0, j * 16, w, 1.6); });
    const t2 = straw.clone(); t2.needsUpdate = true; [straw, t2].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; }); straw.repeat.set(7, 1.6); t2.repeat.set(4, 1.5);
    const mk = (t) => accMat('#ffffff', 0.82, 0, { map: t, bumpMap: t, bumpScale: 0.006, side: THREE.DoubleSide });
    // the profile keeps the old contact with the chip ring; only the outer edge waves, and only upward
    const brim = lathe([[0.30, 0.012], [0.50, 0.000], [0.62, -0.006], [0.69, 0.010], [0.716, 0.030], [0.70, 0.042], [0.62, 0.018], [0.50, 0.026], [0.30, 0.040]], 96, mk(straw)), P = brim.geometry.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x, z), k = Math.max(0, (r - 0.55) / 0.16); P.setY(i, P.getY(i) + k * k * (0.02 + 0.018 * Math.sin(Math.atan2(x, z) * 3 + 0.6))); } brim.geometry.computeVertexNormals(); brim.name = 'straw_brim'; g.add(brim);
    g.add(lathe([[0.335, 0.0], [0.346, 0.10], [0.337, 0.19], [0.305, 0.26], [0.225, 0.309], [0.12, 0.318], [0.001, 0.308]], 64, mk(t2)));
    const sat = cloth(p.band || '#e8575e', 'satin', { side: THREE.DoubleSide }); g.add(mesh(new THREE.CylinderGeometry(0.3505, 0.3535, 0.085, 64, 1, true), sat, [0, 0.07, 0]));
    [0.112, 0.028].forEach((y) => g.add(mesh(new THREE.TorusGeometry(0.352, 0.0035, 6, 72), accMat('#ffffff', 0.6), [0, y, 0], [PI / 2, 0, 0])));
    const b = bow(sat, 1.0); b.position.set(0.26, 0.085, 0.25); b.rotation.y = 0.82; b.children.slice(2, 4).forEach((t) => { t.rotation.x = -1.2; }); g.add(b); // its tails lie on the brim (old: they hung through it)
    [[0.36, 0.1, 0.105, 0.055, 1.3], [0.115, 0.095, 0.345, 0.05, 0.3]].forEach(([x, y, z, r, a]) => { const d = daisy('#ffffff', r); d.position.set(x, y, z); d.rotation.y = a; g.add(d); });
    // The ring's top goes up inside the crown and the brim bends down along the ring (old: a level brim lying on top, 10 cm of air at both sides).
    g.position.set(0, -0.022, 0); return seatOnRing(g, { droop: 0.45, roll: -0.05 });
  }

  // ---------- 👓 glasses: slim round frames with nose pads and a light streak ----------
  function glasses(p) {
    const g = new THREE.Group(), m = accMat(p.rim || '#d9a441', 0.24, p.metal === undefined ? 0.8 : p.metal, { envMapIntensity: 1 });
    const streak = tex(128, 128, (x) => { x.clearRect(0, 0, 128, 128); x.fillStyle = 'rgba(214,240,255,.20)'; x.fillRect(0, 0, 128, 128); x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.moveTo(28, 66); x.lineTo(60, 18); x.lineTo(74, 18); x.lineTo(40, 72); x.fill(); x.fillStyle = 'rgba(255,255,255,.4)'; x.beginPath(); x.moveTo(50, 74); x.lineTo(84, 22); x.lineTo(90, 22); x.lineTo(57, 78); x.fill(); });
    [-1, 1].forEach((s) => {
      const cx = s * EYE_X, e = new THREE.Group(); e.position.set(cx, 0, 0); e.rotation.y = s * 0.2;
      e.add(mesh(new THREE.TorusGeometry(0.118, 0.0115, 14, 64), m), mesh(new THREE.TorusGeometry(0.106, 0.0035, 8, 56), m, [0, 0, 0.004]), mesh(new THREE.CircleGeometry(0.112, 48), accMat('#ffffff', 0.05, 0, { map: streak, transparent: true, depthWrite: false }), [0, 0, -0.002]));
      e.add(mesh(new THREE.BoxGeometry(0.02, 0.026, 0.016), m, [s * 0.124, 0.022, -0.006]), mesh(new THREE.SphereGeometry(1, 12, 8), accMat('#ffffff', 0.2, 0, { transparent: true, opacity: 0.7 }), [-s * 0.108, -0.03, -0.018], null, [0.008, 0.016, 0.008])); g.add(e);
      g.add(accRod(V(s * (EYE_X + 0.125), 0.02, -0.02), V(s * 0.40, 0.05, -0.30), 0.0095, m, 10));
    });
    g.add(tube([[-0.072, 0.012, 0.008], [-0.04, 0.045, 0.02], [0, 0.055, 0.024], [0.04, 0.045, 0.02], [0.072, 0.012, 0.008]], 0.0095, m, 24));
    g.position.set(0, EYE_Y, 0.465); g.userData.eyewearBase = { y: EYE_Y, z: 0.465 }; return g;
  }
  // ---------- 🕶️ sunglasses: lifted corners, domed gradient lenses, gold rivets ----------
  function sunglasses(p) {
    const g = new THREE.Group(), frame = accMat(p.rim || '#17171c', 0.16, 0.12, { envMapIntensity: 0.9 }), G = gold();
    const shape = (k) => { const s = new THREE.Shape(); s.moveTo(-0.128 * k, 0.05 * k); s.quadraticCurveTo(-0.122 * k, 0.09 * k, -0.07 * k, 0.093 * k); s.lineTo(0.09 * k, 0.106 * k); s.quadraticCurveTo(0.15 * k, 0.112 * k, 0.146 * k, 0.066 * k); s.bezierCurveTo(0.138 * k, -0.045 * k, 0.09 * k, -0.105 * k, 0.005 * k, -0.105 * k); s.bezierCurveTo(-0.075 * k, -0.105 * k, -0.122 * k, -0.045 * k, -0.128 * k, 0.05 * k); return s; };
    const lensTex = tex(128, 128, (x) => { const q = x.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, p.a || '#0c0d12'); q.addColorStop(1, p.b || '#4a5162'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.moveTo(24, 74); x.lineTo(56, 22); x.lineTo(70, 22); x.lineTo(36, 80); x.fill(); x.fillStyle = 'rgba(255,255,255,.28)'; x.beginPath(); x.moveTo(46, 84); x.lineTo(82, 26); x.lineTo(87, 26); x.lineTo(53, 87); x.fill(); });
    const rim = shape(1.0); rim.holes.push(shape(0.84)); const rimGeo = new THREE.ExtrudeGeometry(rim, { depth: 0.014, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 4, curveSegments: 20 });
    const lens = new THREE.ShapeGeometry(shape(0.88), 24), P = lens.attributes.position, uv = lens.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, 0.5 + P.getX(i) / 0.3, 0.5 + P.getY(i) / 0.24);
    const lm = accMat('#ffffff', 0.06, 0.1, { map: lensTex, side: THREE.DoubleSide, envMapIntensity: 0.9 });
    [-1, 1].forEach((s) => { const e = new THREE.Group(); e.position.set(s * EYE_X, 0, -0.008); e.rotation.y = s * 0.18; const f = new THREE.Group(); f.scale.x = s; f.add(new THREE.Mesh(rimGeo, frame)); const l = mesh(lens, lm, [0, 0, 0.012]); f.add(l); e.add(f, mesh(new THREE.SphereGeometry(0.0085, 12, 8), G, [s * 0.128, 0.078, 0.024], null, [1.5, 0.8, 0.6])); g.add(e); g.add(accRod(V(s * (EYE_X + 0.132), 0.055, -0.022), V(s * 0.40, 0.06, -0.30), 0.0135, frame, 10)); });
    g.add(tube([[-0.07, 0.035, 0.012], [-0.035, 0.057, 0.024], [0, 0.062, 0.028], [0.035, 0.057, 0.024], [0.07, 0.035, 0.012]], 0.0115, frame, 20));
    g.position.set(0, EYE_Y, 0.465); g.userData.eyewearBase = { y: EYE_Y, z: 0.465 }; return g;
  }

  // ---------- 🧣 scarf: chunky ribbed knit that sits below the chip ring (the old one hid behind it), two swinging ends ----------
  function scarf(p) {
    const g = new THREE.Group(), a = p.a || '#d9233a', b = p.b || '#fff4e2', y = 0.7, Y = (cz) => 0.775 - 0.085 * Math.pow(Math.max(0, cz), 1.6) - 0.02 * Math.max(0, -cz); // high at the shoulders, hanging in front
    const at = (t) => { const sx = Math.sin(t), cz = Math.cos(t), y = Y(cz); let lo = 0.02, hi = 0.8; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (torsoSdf(sx * m, y, 0.04 + cz * m) < 0.045) lo = m; else hi = m; } return V(sx * lo, y, 0.04 + cz * lo); };
    const N = 120, M = 18, pos = [], uv = [], idx = [], c = []; for (let i = 0; i < N; i++) c.push(at(i / N * TAU));
    for (let i = 0; i <= N; i++) { const o = c[i % N], d = c[(i + 1) % N].clone().sub(c[(i + N - 1) % N]).normalize(), n = V(d.z, 0, -d.x).normalize(), up = V(0, 1, 0); if (n.dot(V(o.x, 0, o.z - 0.04)) < 0) n.negate(); for (let j = 0; j <= M; j++) { const q = j / M * TAU, r = 0.058 * (1 + 0.05 * Math.cos(q * 5 + i / N * TAU * 6)); const v = o.clone().addScaledVector(n, Math.cos(q) * r * 0.86).addScaledVector(up, Math.sin(q) * r); pos.push(v.x, v.y, v.z); uv.push(i / N, j / M); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const k = i * (M + 1) + j; idx.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const stitches = (x, w, h, cols) => { cols.forEach(([x0, x1, hex]) => { x.fillStyle = hex; x.fillRect(x0 * w, 0, (x1 - x0) * w + 1, h); }); x.lineWidth = 2; for (let i = 0; i < w; i += 9) for (let j = 0; j < h; j += 9) { x.strokeStyle = 'rgba(0,0,0,.13)'; x.beginPath(); x.moveTo(i, j); x.lineTo(i + 4.5, j + 6); x.lineTo(i + 9, j); x.stroke(); } };
    const ringT = tex(1080, 126, (x, w, h) => { const s = []; for (let i = 0; i < 12; i++) s.push([i / 12, (i + 0.62) / 12, a], [(i + 0.62) / 12, (i + 1) / 12, b]); stitches(x, w, h, s); });
    const mk = (t) => WARDROBE_KIT.weave(accMat('#ffffff', 0.95, 0, { map: t, side: THREE.DoubleSide }), 'knit'); g.add(new THREE.Mesh(geo, mk(ringT)));
    const endT = tex(126, 324, (x, w, h) => { x.save(); x.rotate(PI / 2); x.translate(0, -w); stitches(x, h, w, [[0, 0.1, a], [0.1, 0.19, b], [0.19, 0.5, a], [0.5, 0.58, b], [0.58, 0.63, a], [0.63, 0.71, b], [0.71, 0.9, a], [0.9, 1, b]]); x.restore(); });
    const ends = [[-0.1, 0.36, 0.12], [0.02, 0.29, -0.16]].map(([x, L, r], k) => { const e = new THREE.Group(), z = (frontZ(torsoSdf, x, y) || 0.24) + 0.085 + k * 0.012; e.position.set(x, y - 0.02, z); e.rotation.set(-0.16, 0, r); const q = new THREE.BoxGeometry(0.125, L, 0.042, 6, 12, 2), Q = q.attributes.position; for (let i = 0; i < Q.count; i++) { const v = Q.getX(i) / 0.0625; Q.setZ(i, Q.getZ(i) * (1 - 0.3 * v * v) + 0.007 * Math.sin(Q.getY(i) * 20)); Q.setX(i, Q.getX(i) * (0.86 + 0.14 * (0.5 - Q.getY(i) / L))); } q.computeVertexNormals(); e.add(mesh(q, mk(endT), [0, -L / 2, 0])); for (let i = 0; i < 7; i++) e.add(mesh(new THREE.CylinderGeometry(0.0085, 0.0065, 0.062, 7), cloth(i % 2 ? a : b, 'knit'), [-0.053 + i * 0.0177, -L - 0.026, 0], [0, 0, (i - 3) * 0.03])); g.add(e); return e; });
    g.add(mesh(new THREE.SphereGeometry(1, 22, 16), mk(ringT), [-0.045, y - 0.012, (frontZ(torsoSdf, -0.045, y) || 0.24) + 0.095], [0, 0, 0.3], [0.078, 0.062, 0.052]));
    const knot = g.children[g.children.length - 1], rest = Float32Array.from(pos);
    g.userData.ends = ends; g.userData.endRest = ends.map((e) => e.rotation.clone());
    // Lies on whatever is worn: the ring moves outward per direction until its middle clears the cloth (old: fitted to the bare body
    // only, so it was half sunk in a space suit, a coat or the pumpkin leaves). `body` = the visible costume body, or null.
    const B = 72, bin = (x, z) => Math.floor(((Math.atan2(x, z - 0.04) / TAU) + 1) * B) % B, ringR = new Float32Array(B), moved = [knot, ...ends], home = moved.map((o) => o.position.clone());
    for (let k = 0; k < B; k++) { const o = c[Math.floor((k + 0.5) / B * N)]; ringR[k] = Math.hypot(o.x, o.z - 0.04); }
    // `bulky`: bread, a ball, a machine: the scarf goes round the whole of it (old: the parts farther out than a pack swallowed it)
    g.userData.fit = (body, cape, bulky) => {
      const out = new Float32Array(B), over = new Float32Array(B).fill(9), v = V(), inv = new THREE.Matrix4();
      if (body) {
        g.updateWorldMatrix(true, false); body.updateWorldMatrix(true, true); inv.copy(g.matrixWorld).invert();
        const m = new THREE.Matrix4();
        body.traverseVisible((o) => {
          if (!o.isMesh || !o.geometry.attributes.position) return;
          const Q = o.geometry.attributes.position; m.multiplyMatrices(inv, o.matrixWorld);
          for (let i = 0; i < Q.count; i++) {
            v.fromBufferAttribute(Q, i).applyMatrix4(m); if (v.y < 0.62 || v.y > 0.84) continue;
            if (bulky) { const r = Math.hypot(v.x, v.z - 0.04); if (Math.abs(v.y - Y((v.z - 0.04) / r)) < 0.07) { const k = bin(v.x, v.z); out[k] = Math.max(out[k], Math.min(0.3, r - ringR[k] + 0.03)); } continue; }
            const r = Math.hypot(v.x, v.z - 0.04), k = bin(v.x, v.z); if (Math.abs(v.y - Y((v.z - 0.04) / r)) > 0.045) continue;
            const d = r - ringR[k] + 0.02; if (cape && d > 0.085) over[k] = Math.min(over[k], d); // a cape or shawl falls over the scarf
            else if (d < 0.11) out[k] = Math.max(out[k], Math.min(d, 0.075)); // farther out = a pack: not what it lies on
          }
        });
      }
      const wide = out.map((_, k) => Math.max(...[-2, -1, 0, 1, 2].map((j) => out[(k + j + B) % B]))), push = wide.map((_, k) => { let s = 0; for (let j = -3; j <= 3; j++) s += wide[(k + j + B) % B]; return Math.max(0, Math.min(s / 7, over[k] - 0.085, over[(k + 1) % B] - 0.07, over[(k + B - 1) % B] - 0.07)); });
      const at = (x, z) => { const q = ((Math.atan2(x, z - 0.04) / TAU + 1) * B - 0.5 + B) % B, i = Math.floor(q); return push[i] + (push[(i + 1) % B] - push[i]) * (q - i); };
      const G = geo.attributes.position;
      for (let i = 0; i < G.count; i++) { const x = rest[i * 3], z = rest[i * 3 + 2], r = Math.hypot(x, z - 0.04), d = at(x, z); G.setXYZ(i, x + x / r * d, rest[i * 3 + 1], z + (z - 0.04) / r * d); }
      G.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
      moved.forEach((o, i) => { o.position.copy(home[i]); o.position.z += at(home[i].x, home[i].z); });
      g.userData.push = push;
    };
    return g;
  }

  // ---------- 📷 camera: leather and chrome rangefinder with a coated lens ----------
  function camera(p) {
    const g = new THREE.Group(), chrome = silver(0.3), black = accMat('#17181c', 0.3, 0.25), leather = tex(256, 128, (x) => { x.fillStyle = p.skin || '#7a4a2e'; x.fillRect(0, 0, 256, 128); for (let i = 0; i < 900; i++) { x.fillStyle = i % 2 ? 'rgba(0,0,0,.14)' : 'rgba(255,255,255,.09)'; x.beginPath(); x.arc((i * 97.3) % 256, (i * 57.7) % 128, 1.8, 0, TAU); x.fill(); } });
    add(g, mesh(WARDROBE.rounded(0.40, 0.15, 0.15, 0.05, 0.014), accMat('#ffffff', 0.62, 0, { map: leather, bumpMap: leather, bumpScale: 0.003 }), [0, -0.022, 0]), mesh(WARDROBE.rounded(0.402, 0.075, 0.152, 0.03, 0.012), chrome, [0, 0.082, 0]), mesh(WARDROBE.rounded(0.402, 0.028, 0.152, 0.012, 0.008), chrome, [0, -0.094, 0]), mesh(WARDROBE.rounded(0.13, 0.062, 0.12, 0.022, 0.01), chrome, [0, 0.139, 0]));
    // leather keeps its picture scale on the extruded shape
    { const P = g.children[0].geometry.attributes.position, U = g.children[0].geometry.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, 0.5 + P.getX(i) / 0.42, 0.5 + P.getY(i) / 0.21); }
    add(g, mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.026, 20), accMat('#e33b3b', 0.3), [0.13, 0.134, 0.01]), mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.02, 28), chrome, [-0.135, 0.13, 0]), mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.026, 24), black, [-0.135, 0.133, 0]));
    [[0.09, 0.088, black, 0.098], [0.094, 0.018, chrome, 0.078], [0.084, 0.03, chrome, 0.142], [0.08, 0.03, black, 0.162]].forEach(([r, h, m, z]) => g.add(mesh(new THREE.CylinderGeometry(r, r * 1.02, h, 40), m, [0, -0.012, z], [PI / 2, 0, 0]))); g.add(mesh(new THREE.TorusGeometry(0.07, 0.0085, 10, 40), chrome, [0, -0.012, 0.177]));
    const glass = tex(128, 128, (x) => { const q = x.createRadialGradient(52, 48, 4, 64, 64, 64); [[0, '#cfe8ff'], [0.18, '#5f7fe0'], [0.5, '#24306e'], [0.8, '#5a2a78'], [1, '#0d0f1e']].forEach(([k, c]) => q.addColorStop(k, c)); x.fillStyle = q; x.fillRect(0, 0, 128, 128); x.fillStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.ellipse(44, 40, 13, 8, -0.7, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,190,230,.55)'; x.beginPath(); x.arc(86, 88, 6, 0, TAU); x.fill(); });
    const lens = new THREE.SphereGeometry(0.105, 32, 12, 0, TAU, 0, 0.68), LP = lens.attributes.position, LU = lens.attributes.uv; for (let i = 0; i < LP.count; i++) LU.setXY(i, 0.5 + LP.getX(i) / 0.136, 0.5 - LP.getZ(i) / 0.136); g.add(mesh(lens, accMat('#ffffff', 0.04, 0.1, { map: glass, envMapIntensity: 1 }), [0, -0.012, 0.094], [PI / 2, 0, 0]));
    add(g, mesh(WARDROBE.rounded(0.066, 0.036, 0.016, 0.01, 0.004), accMat('#f8f4e4', 0.15, 0), [-0.13, 0.083, 0.078]), mesh(WARDROBE.rounded(0.05, 0.028, 0.012, 0.008, 0.003), accMat('#26365c', 0.08, 0.2), [0.12, 0.083, 0.078]), mesh(new THREE.CircleGeometry(0.0095, 16), accMat('#e33b3b', 0.4), [0, 0.139, 0.0605]));
    [-1, 1].forEach((s) => g.add(mesh(new THREE.TorusGeometry(0.014, 0.004, 8, 18), chrome, [s * 0.21, 0.075, 0], [0, PI / 2, 0])));
    const glow = mesh(new THREE.CircleGeometry(0.09, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, toneMapped: false, depthWrite: false }), [-0.13, 0.083, 0.094]); g.add(glow); g.userData.glow = glow;
    g.position.set(0, 0.64, 0.47); g.rotation.x = -0.08; g.userData.basePos = g.position.clone(); g.userData.baseRotX = g.rotation.x; return g;
  }

  // ---------- 🔍 magnifier: turned wood handle, engraved brass rim, thick lens ----------
  function magnifier(p) {
    const g = new THREE.Group(), B = gold(), wood = accMat(p.wood || '#7a4326', 0.28, 0.05, { envMapIntensity: 0.7 });
    g.add(lathe([[0.001, -0.142], [0.024, -0.138], [0.034, -0.115], [0.026, -0.09], [0.03, -0.03], [0.036, 0.05], [0.03, 0.13], [0.025, 0.22], [0.031, 0.27], [0.03, 0.3]], 28, wood)); [-0.09, 0.1, 0.24].forEach((y) => g.add(mesh(new THREE.TorusGeometry(y === 0.1 ? 0.034 : 0.027, 0.0055, 8, 28), B, [0, y, 0], [PI / 2, 0, 0])));
    g.add(lathe([[0.03, 0.29], [0.04, 0.3], [0.034, 0.32], [0.026, 0.345], [0.03, 0.362], [0.001, 0.366]], 24, B)); const c = V(0, 0.495, 0);
    g.add(mesh(new THREE.TorusGeometry(0.13, 0.02, 16, 64), B, c.toArray()), mesh(new THREE.TorusGeometry(0.111, 0.006, 8, 56), accMat('#8a6420', 0.35, 0.7), c.toArray()));
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; g.add(mesh(new THREE.SphereGeometry(0.0062, 8, 6), B, [Math.cos(a) * 0.13, c.y + Math.sin(a) * 0.13, 0.0205])); }
    g.add(mesh(new THREE.SphereGeometry(0.017, 18, 12), accMat(p.gem || '#d8343a', 0.08, 0.1), [0, 0.345, 0.03], null, [1, 1, 0.6]));
    const lens = mesh(new THREE.SphereGeometry(0.114, 36, 18), accMat('#e4f5ff', 0.03, 0.1, { transparent: true, opacity: 0.24, envMapIntensity: 1, depthWrite: false }), c.toArray(), null, [1, 1, 0.2]); lens.name = 'magnifier_lens'; g.add(lens); g.add(mesh(new THREE.RingGeometry(0.076, 0.092, 24, 1, 2.1, 0.95), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }), [0, c.y, 0.026]), mesh(new THREE.CircleGeometry(0.009, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }), [-0.028, c.y + 0.085, 0.026]));
    g.quaternion.copy(handQuat(MAGNIFIER_POSE, V(0.42, 1, 0.12), V(-0.1, 0, 1))); g.scale.setScalar(1.25); alignHandPropGrip(g, V(0, 0.08, 0)); g.userData.baseQ = g.quaternion.clone(); g.userData.baseScale = 1.25; return g;
  }

  // ---------- 🍀 clover: plump four-leaf heads with pale marks and dew, tied with a ribbon ----------
  function clover(p) {
    const g = new THREE.Group(), stem = accMat(mix(p.a || '#3fa066', '#2f5a28', 0.35), 0.55), s = new THREE.Shape(); s.moveTo(0, 0.004); s.bezierCurveTo(-0.012, 0.03, -0.074, 0.05, -0.072, 0.1); s.bezierCurveTo(-0.07, 0.142, -0.022, 0.146, 0, 0.104); s.bezierCurveTo(0.022, 0.146, 0.07, 0.142, 0.072, 0.1); s.bezierCurveTo(0.074, 0.05, 0.012, 0.03, 0, 0.004);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelSize: 0.009, bevelThickness: 0.011, bevelSegments: 5, curveSegments: 16 }), P = geo.attributes.position, U = geo.attributes.uv; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); P.setZ(i, P.getZ(i) + 0.5 * Math.abs(x) * 0.35 + y * y * 0.6); U.setXY(i, 0.5 + x / 0.2, y / 0.17); } geo.computeVertexNormals();
    const heads = [], head = (at, hex, k, tilt) => { const h = new THREE.Group(), t = tex(128, 128, (x) => { const q = x.createLinearGradient(0, 128, 0, 0); q.addColorStop(0, mix(hex, '#0d3d22', 0.22)); q.addColorStop(0.45, hex); q.addColorStop(1, mix(hex, '#ffffff', 0.16)); x.fillStyle = q; x.fillRect(0, 0, 128, 128); x.strokeStyle = mix(hex, '#ffffff', 0.6); x.lineWidth = 6; x.globalAlpha = 0.4; x.beginPath(); x.moveTo(38, 74); x.lineTo(64, 58); x.lineTo(90, 74); x.stroke(); x.globalAlpha = 0.3; x.lineWidth = 3; x.beginPath(); x.moveTo(64, 128); x.lineTo(64, 26); x.stroke(); }), m = accMat('#ffffff', 0.38, 0, { map: t, envMapIntensity: 0.6 }); for (let i = 0; i < 4; i++) h.add(mesh(geo, m, null, [0, 0, i * PI / 2 + PI / 4])); h.add(mesh(new THREE.SphereGeometry(0.014, 12, 8), accMat(mix(hex, '#ffffff', 0.4), 0.5), [0, 0, 0.014])); [[0.05, 0.085], [-0.09, 0.03], [0.02, -0.1]].forEach(([x, y], i) => h.add(mesh(new THREE.SphereGeometry(0.0095 + i * 0.002, 12, 8), accMat('#ffffff', 0.03, 0, { transparent: true, opacity: 0.72 }), [x, y, 0.038]))); h.position.copy(at); h.scale.setScalar(k); h.rotation.set(tilt, 0, 0.3); g.add(h); heads.push(h); };
    const base = V(0.02, 0.40, 0.42), A = V(0.55, 1.08, 0.54), B = V(0.66, 0.9, 0.47); [[base, V(0.24, 0.76, 0.52), A, 0.0145], [base.clone().add(V(0.03, 0, 0)), V(0.36, 0.66, 0.48), B, 0.0125]].forEach(([a, b, c, r]) => g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, b, c), 28, r, 8), stem)));
    head(A, p.a || '#3fa066', 1.25, -0.15); head(B, p.b || '#8ccf5a', 1.0, -0.1);
    const w = bow(cloth(p.rib || '#ffcf5a', 'satin', { side: THREE.DoubleSide }), 0.8); w.position.set(0.085, 0.5, 0.485); w.rotation.set(-0.1, 0.15, -0.5); g.add(w);
    const lady = add(new THREE.Group(), mesh(new THREE.SphereGeometry(0.026, 18, 12), accMat('#e2363f', 0.18, 0), null, null, [1, 1.1, 0.7]), mesh(new THREE.SphereGeometry(0.014, 12, 8), accMat('#1c1c20', 0.3), [0, 0.028, 0.002])); [[-0.011, 0.006], [0.011, 0.006], [-0.009, -0.012], [0.009, -0.012]].forEach(([x, y]) => lady.add(mesh(new THREE.SphereGeometry(0.005, 8, 6), accMat('#1c1c20', 0.3), [x, y, 0.0165], null, [1, 1, 0.5]))); lady.position.set(0.395, 0.82, 0.548); lady.rotation.z = -0.6; g.add(lady);
    g.userData.heads = heads; g.userData.headRest = heads.map((h) => ({ s: h.scale.x, r: h.rotation.z })); g.userData.lady = lady; return g;
  }

  // ---------- 🎁 gift: rounded box, foil-dot paper, satin ribbon and a tag (body + lid, so it can still burst open) ----------
  function gift(p) {
    const g = new THREE.Group(), paper = tex(256, 256, (x) => { x.fillStyle = p.paper || '#6fb6e6'; x.fillRect(0, 0, 256, 256); for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) { const a = i * 42 + (j % 2) * 21, b = j * 43 + 20; x.fillStyle = p.dot || '#ffffff'; if ((i + j) % 2) { x.beginPath(); x.arc(a, b, 7, 0, TAU); x.fill(); } else { x.save(); x.translate(a, b); for (let k = 0; k < 4; k++) { x.rotate(PI / 2); x.beginPath(); x.ellipse(0, -7, 4.6, 7.5, 0, 0, TAU); x.fill(); } x.restore(); } } }, [2.6, 2.6]);
    const box = (w, h, d, map) => { const q = WARDROBE.rounded(w, h, d, 0.03, 0.016); if (map) { const P = q.attributes.position, N = q.attributes.normal, U = q.attributes.uv; for (let i = 0; i < P.count; i++) { const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i)); U.setXY(i, (ax > az && ax > ay ? P.getZ(i) : P.getX(i)) + 0.5, (ay > az && ay > ax ? P.getZ(i) : P.getY(i)) + 0.5); } } return q; };
    const pm = accMat('#ffffff', 0.42, 0, { map: paper, envMapIntensity: 0.6 }), rib = cloth(p.rib || '#e8414f', 'satin', { side: THREE.DoubleSide }), edge = gold();
    const body = add(new THREE.Group(), mesh(box(0.40, 0.30, 0.30, true), pm), mesh(box(0.072, 0.306, 0.306), rib), mesh(box(0.406, 0.306, 0.072), rib)); g.add(body);
    const lid = new THREE.Group(); lid.position.y = 0.16; add(lid, mesh(box(0.436, 0.066, 0.336, true), pm), mesh(box(0.072, 0.072, 0.342), rib), mesh(box(0.442, 0.072, 0.072), rib));
    const b = bow(rib, 1.0, false); b.position.y = 0.07; const b2 = bow(rib, 0.78, false); b2.position.y = 0.075; b2.rotation.y = PI / 2; add(lid, b, b2); [-1, 1].forEach((s) => lid.add(mesh(new THREE.BoxGeometry(0.036, 0.004, 0.12), rib, [s * 0.05, 0.042, 0.09], [0.12, s * 0.5, 0]))); g.add(lid);
    const tag = add(new THREE.Group(), mesh(WARDROBE.rounded(0.07, 0.095, 0.01, 0.014, 0.003), accMat('#fff8e8', 0.6), [0, -0.05, 0]), mesh(new THREE.TorusGeometry(0.007, 0.0025, 6, 14), edge, [0, -0.012, 0.006])); const hs = new THREE.Shape(); hs.moveTo(0, -0.016); hs.bezierCurveTo(-0.03, 0.004, -0.016, 0.026, 0, 0.011); hs.bezierCurveTo(0.016, 0.026, 0.03, 0.004, 0, -0.016); tag.add(mesh(new THREE.ShapeGeometry(hs, 10), accMat('#e8414f', 0.5, 0, { side: THREE.DoubleSide }), [0, -0.058, 0.0065])); tag.position.set(0.07, 0.125, 0.158); tag.rotation.z = 0.22; body.add(tag);
    const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, r = i % 2 ? 0.06 : 0.13; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const sg = new THREE.ExtrudeGeometry(st, { depth: 0.03, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 4 }); sg.center();
    const star = new THREE.Mesh(sg, accMat('#ffd23f', 0.22, 0.3, { emissive: srgbColor('#ffb300'), emissiveIntensity: 0.45 })); star.visible = false; g.add(star);
    const confetti = [], cols = ['#ff5a7a', '#ffd23f', '#58c7f3', '#7ed957', '#b388ff', '#ff9f43'], cg = [new THREE.PlaneGeometry(0.07, 0.04), new THREE.CircleGeometry(0.026, 12)]; for (let i = 0; i < 42; i++) { const m = new THREE.Mesh(cg[i % 2], accMat(cols[i % cols.length], 0.4, 0.05, { side: THREE.DoubleSide })); m.visible = false; m.userData.vel = V(0, 0, 0); m.userData.spin = V(0, 0, 0); g.add(m); confetti.push(m); }
    g.position.set(0, 0.52, 0.47); Object.assign(g.userData, { body, lid, star, confetti, lidBase: lid.position.clone(), lidVel: V(0, 0, 0), basePos: g.position.clone() }); return g;
  }

  // ---------- finishing touches for the props whose shape the user had already settled ----------
  const finish = {
    net(g, p) { [0.24, 0.46, 0.68, 0.9].forEach((y) => g.add(mesh(new THREE.TorusGeometry(0.0205, 0.0042, 8, 20), accMat(mix(p.pole, '#5a3a18', 0.4), 0.5), [0, y, 0], [PI / 2, 0, 0]))); [0.1, -0.13].forEach((y) => g.add(mesh(new THREE.TorusGeometry(0.027, 0.0048, 8, 22), gold(), [0, y, 0], [PI / 2, 0, 0]))); for (let i = 0; i < 5; i++) g.add(mesh(new THREE.TorusGeometry(0.0268, 0.003, 6, 20), accMat(mix(p.grip, '#000000', 0.25), 0.7), [0, -0.09 + i * 0.038, 0], [PI / 2 + 0.25, 0, 0])); const b = bow(cloth(p.grip, 'satin', { side: THREE.DoubleSide }), 0.62); b.position.set(0, 1.11, 0.03); g.add(b); },
    hammer(g, p) { const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, r = i % 2 ? 0.012 : 0.026; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const sg = new THREE.ExtrudeGeometry(star, { depth: 0.004, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2 }), m = accMat('#fff4dc', 0.3); const h = g.children.find((o) => o.isGroup); if (h) [-1, 1].forEach((s) => [0, 1, 2, 3, 4].forEach((i) => { const a = i / 5 * TAU + 0.3, q = mesh(sg, m, [s * 0.127, Math.sin(a) * 0.111, Math.cos(a) * 0.111], [-a, 0, 0]); h.add(q); })); g.add(mesh(new THREE.TorusGeometry(0.031, 0.006, 8, 24), gold(), [0, 0.09, 0], [PI / 2, 0, 0])); void p; },
    sword(g, p) { const G = gold(), M = silver(0.18), glow = new THREE.MeshBasicMaterial({ color: srgbColor(p.glow), toneMapped: false }); g.add(lathe([[0.041, 0.13], [0.052, 0.142], [0.05, 0.16], [0.036, 0.176], [0.03, 0.19]], 28, M)); [-1, 1].forEach((s) => { g.add(tube([[s * 0.05, 0.145, 0], [s * 0.1, 0.15, 0], [s * 0.125, 0.185, 0], [s * 0.118, 0.225, 0]], 0.0105, G, 24), mesh(new THREE.SphereGeometry(0.014, 14, 10), G, [s * 0.117, 0.233, 0])); }); g.add(mesh(new THREE.TorusGeometry(0.04, 0.005, 8, 28), glow, [0, 0.185, 0], [PI / 2, 0, 0]), mesh(new THREE.TorusGeometry(0.0335, 0.0042, 8, 24), glow, [0, 0.104, 0], [PI / 2, 0, 0]), mesh(new THREE.OctahedronGeometry(0.02), glow, [0, -0.172, 0], null, [1, 1.3, 1])); },
    fan(g, p) { const h = g.children.find((o) => o.isGroup), m = accMat(p.a, 0.42), inn = accMat(p.b, 0.5); if (!h) return; [-1, 1].forEach((s) => h.add(mesh(new THREE.SphereGeometry(0.043, 22, 16), m, [s * 0.112, 0.132, -0.004], null, [1, 1, 0.6]), mesh(new THREE.SphereGeometry(0.026, 18, 12), inn, [s * 0.112, 0.132, 0.014], null, [1, 1, 0.5]))); /* bear ears */ [[-0.013, 0.004], [0.013, 0.004]].forEach(([x, y]) => h.add(mesh(new THREE.SphereGeometry(0.005, 10, 8), accMat('#3a2a2a', 0.2), [x, y, 0.09]))); g.add(tube([[0, -0.145, 0], [0.03, -0.185, 0.005], [0.045, -0.23, 0], [0.018, -0.25, 0], [0.002, -0.2, 0], [0, -0.15, 0]], 0.0045, inn, 30)); const lamp = [0.068, 0.045, 0.022].map((y) => mesh(new THREE.SphereGeometry(0.0055, 8, 6), new THREE.MeshBasicMaterial({ color: srgbColor('#c8ffe9'), toneMapped: false }), [0, y, 0.031])); add(g, ...lamp); },
    tumbler(g, p) { const v = g.children[0], c = new THREE.Group(), leaf = accMat('#5fb87f', 0.35); for (let i = 0; i < 4; i++) c.add(mesh(new THREE.SphereGeometry(1, 16, 12), leaf, [Math.cos(i * PI / 2 + 0.785) * 0.03, Math.sin(i * PI / 2 + 0.785) * 0.03, 0], null, [0.03, 0.03, 0.013])); c.add(mesh(new THREE.SphereGeometry(0.012, 12, 8), gold(), [0, 0, 0.011])); c.position.set(0.055, 0.915, 0.026); c.name = 'tumbler_straw_topper'; v.add(c); /* clover clip on the straw, no lettering */ if (!p.body) return; g.traverse((o) => { if (o.name === 'tumbler_body' || o.name === 'tumbler_narrow_base' || o.name === 'tumbler_handle') o.material.color.copy(srgbColor(p.body)); }); },
    bike(g, p) { const paint = accMat(p.a, 0.3, 0.3), C = silver(), cream = accMat('#fff4dc', 0.45); [[-0.52, 0.5], [0.55, 0.35]].forEach(([z, a]) => { const f = new THREE.Mesh(new THREE.TorusGeometry(0.272, 0.02, 8, 34, PI * 0.72), paint); f.rotation.set(0, PI / 2, 0); f.rotation.order = 'YXZ'; f.position.set(0, 0.255, z); f.rotateZ(a); f.scale.z = 1.9; g.add(f); }); g.add(mesh(new THREE.CylinderGeometry(0.036, 0.026, 0.055, 24), C, [0, 0.665, 0.5], [PI / 2, 0, 0]), mesh(new THREE.CircleGeometry(0.031, 22), new THREE.MeshBasicMaterial({ color: srgbColor('#fff4b8'), toneMapped: false }), [0, 0.665, 0.528])); g.add(mesh(new THREE.SphereGeometry(0.026, 20, 12, 0, TAU, 0, PI / 2), gold(), [0.13, 0.795, 0.445]), mesh(new THREE.SphereGeometry(0.03, 14, 10), new THREE.MeshBasicMaterial({ color: srgbColor('#ff4a4a'), toneMapped: false }), [0, 0.45, -0.63], null, [1.2, 0.8, 0.5])); g.add(mesh(new THREE.BoxGeometry(0.016, 0.052, 0.4), cream, [0.046, 0.253, -0.28], [0.01, 0, 0])); [[-0.06, 0.7, 0.62, '#ffffff'], [0.05, 0.712, 0.66, '#ffb3c6'], [0.0, 0.725, 0.585, '#fff0a8'], [0.1, 0.695, 0.6, '#ffffff'], [-0.1, 0.69, 0.665, '#ffb3c6']].forEach(([x, y, z, c]) => { const d = daisy(c, 0.05); d.position.set(x, y, z); d.rotation.set(-0.7, x * 2, 0); g.add(d); }); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.add(mesh(new THREE.SphereGeometry(0.024, 10, 8), accMat('#5f9e52', 0.7), [Math.cos(a) * 0.1, 0.675, 0.62 + Math.sin(a) * 0.075])); } [0.575, 0.63, 0.682].forEach((y, i) => g.add(mesh(new THREE.TorusGeometry(0.118 + i * 0.007, 0.0075, 8, 40), accMat('#9a6a34', 0.7), [0, y, 0.62], [PI / 2, 0, 0], [1.15, 0.85, 1]))); },
    moto(g, p) { const C = silver(0.18), cream = accMat(p.b, 0.4); g.add(mesh(new THREE.TorusGeometry(0.064, 0.0085, 10, 36), C, [0, 0.71, 0.534]), mesh(new THREE.TorusGeometry(0.05, 0.006, 8, 32), C, [0, 0.5, 0.578], [-0.25, 0, 0])); g.add(tube([[-0.19, 0.4, 0.5], [-0.16, 0.66, 0.47], [0, 0.75, 0.45], [0.16, 0.66, 0.47], [0.19, 0.4, 0.5]], 0.0085, C, 40)); [-1, 1].forEach((s) => { g.add(tube([[s * 0.196, 0.42, -0.66], [s * 0.212, 0.395, -0.4], [s * 0.196, 0.36, -0.12]], 0.0075, C, 24), mesh(new THREE.SphereGeometry(0.02, 14, 10), new THREE.MeshBasicMaterial({ color: srgbColor('#ffb347'), toneMapped: false }), [s * 0.13, 0.62, 0.53], null, [1, 0.8, 0.7]), mesh(new THREE.SphereGeometry(0.02, 14, 10), new THREE.MeshBasicMaterial({ color: srgbColor('#ffb347'), toneMapped: false }), [s * 0.115, 0.46, -0.68], null, [1, 0.8, 0.7])); }); g.add(mesh(WARDROBE.rounded(0.12, 0.066, 0.012, 0.012, 0.003), cream, [0, 0.355, -0.735], [0.2, 0, 0])); for (let i = 0; i < 4; i++) g.add(mesh(new THREE.BoxGeometry(0.32, 0.006, 0.014), accMat('#6a7079', 0.6), [0, 0.308, -0.02 + i * 0.075])); }
  };
  // wings: the settled feathers, washed toward the tips, and able to beat (both sides fold back around the shoulder)
  finish.wings = (g, p) => {
    const flap = g.userData.flap = { value: 0.05 }, tip = srgbColor(p.wash || '#ffe9c2'), full = p.wash ? 0.92 : 0.4;
    g.traverse((o) => {
      if (!o.material) return;
      const C = o.geometry.attributes.color, P = o.geometry.attributes.position;
      if (C) for (let i = 0; i < C.count; i++) { const k = full * Math.min(1, Math.max(p.wash ? 0.3 : 0, (Math.abs(P.getX(i)) - 0.3) / 0.75)); C.setXYZ(i, C.getX(i) * (1 + (tip.r - 1) * k), C.getY(i) * (1 + (tip.g - 1) * k), C.getZ(i) * (1 + (tip.b - 1) * k)); }
      else if (p.wash) o.material.color.lerp(tip, 0.6);
      o.material.onBeforeCompile = (sh) => { sh.uniforms.uFlap = flap; sh.vertexShader = 'uniform float uFlap;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        { float s = sign(transformed.x), r = max(abs(transformed.x) - 0.2, 0.0), a = uFlap * (0.6 + 0.4 * r); transformed.x = s * (min(abs(transformed.x), 0.2) + r * cos(a)); transformed.z -= r * sin(a); }`); };
      o.material.customProgramCacheKey = () => 'wing-flap';
      o.frustumCulled = false;
    });
  };
  // a colour choice on a finished model: tint shifts one hue, wash multiplies the light cloth (eyes and other dark parts stay)
  function recolor(root, { tint, wash, lift = 1 }) {
    if (tint) WARDROBE_KIT.each(root, (m) => WARDROBE_KIT.tint(m, tint));
    else if (wash && !root.userData.flap) { const c = srgbColor(wash); WARDROBE_KIT.each(root, (m) => { const l = m.color.r + m.color.g + m.color.b; if (l > 0.5) { m.color.multiply(c); if (lift !== 1 && (m.map || m.userData.coat)) m.color.multiplyScalar(lift); } }); }
  }
  // animal hats: soft light around the face, and two guardian bells at the lower corners
  function hoodShade(ctx, side, spec) {
    if (spec.polar || spec.name === '양' /* plain by user decision */ || (side !== 'front' && side !== 'back')) return;
    const q = ctx.createRadialGradient(0, 0, 0.44, 0, 0, 0.86); q.addColorStop(0, 'rgba(255,255,255,.26)'); q.addColorStop(0.55, 'rgba(255,255,255,.06)'); q.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = q; ctx.beginPath(); ctx.arc(0, 0, 0.86, 0, TAU); ctx.fill();
  }
  function hoodTrim(g) {
    WARDROBE_KIT.weave(g.children[0].material, 'plush');
    const G = gold(0.3), z = 0.247; // bells only: gold piping along the front edge was removed on the user's word (12-25, "거슬리는데")
    [-1, 1].forEach((s) => { const b = new THREE.Group(); b.position.set(s * 0.68, -0.035, z + 0.02); add(b, mesh(new THREE.SphereGeometry(0.046, 22, 16), G, [0, -0.045, 0]), mesh(new THREE.TorusGeometry(0.047, 0.006, 8, 28), G, [0, -0.045, 0], [PI / 2, 0, 0]), mesh(new THREE.BoxGeometry(0.05, 0.008, 0.012), accMat('#3a2412', 0.6), [0, -0.068, 0.036]), mesh(new THREE.SphereGeometry(0.0095, 10, 8), accMat('#3a2412', 0.6), [0, -0.062, 0.04])); b.traverse((o) => { o.userData.keepHue = true; }); g.add(b); });
  }
  return { recolor, hoodShade, hoodTrim, hat, glasses, sunglasses, scarf, camera, magnifier, clover, gift, finish, bow, daisy, tube, mesh, mix, gold, silver };
})();

// builders the catalogue and the costumes call
const PROP_P = (id, p) => p || (PROP_COLORS[id] || [{}])[0];
function buildHat(p) { return PROP_KIT.hat(PROP_P('hat', p)); }
function buildGlasses(sun, p) { return sun ? PROP_KIT.sunglasses(PROP_P('sunglasses', p)) : PROP_KIT.glasses(PROP_P('glasses', p)); }
function buildScarf(p) { return PROP_KIT.scarf(PROP_P('scarf', p)); }
function buildCamera(p) { return PROP_KIT.camera(PROP_P('camera', p)); }
function buildMagnifier(p) { return PROP_KIT.magnifier(PROP_P('magnifier', p)); }
function buildClover(p) { return PROP_KIT.clover(PROP_P('clover', p)); }
function buildGift(p) { return PROP_KIT.gift(PROP_P('gift', p)); }
