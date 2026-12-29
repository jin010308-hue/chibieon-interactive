// The props given for coming back (user 12-28). `attend` = the number of attendance stamps that opens the prop; no level does
// (accessoryItemUnlocked in index.html). Board of 30 (user 12-29): the 3rd place of each row of five gives a prop, the 5th a costume of the
// same story (attendance-wardrobe.js): moon pillow, watering can, paper boat, spyglass, palette, cake. The four props of the first
// version (clock, pinwheel, laurel, trophy) have no `attend`: they open by level since 12-29 (user), see level-plan.js. Everything is modelled here, no brand and no known object. Loaded before the main script like showtime-wardrobe.js; the moves are in play-moves.js.
const ATTEND_GIFTS = (() => {
  'use strict';
  const PI = Math.PI, TAU = PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const mesh = (...a) => PROP_KIT.mesh(...a), group = (...o) => { const g = new THREE.Group(); o.forEach((x) => g.add(x)); return g; };
  const ball = (r, w = 28, h = 20) => new THREE.SphereGeometry(r, w, h);
  const lathe = (pts, n, mat) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), mat);
  const metal = (hex, r = 0.22) => accMat(hex, r, 0.75, { envMapIntensity: 0.95 });
  const gloss = (hex, r = 0.25) => accMat(hex, r, 0, { envMapIntensity: 0.8 });
  const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; };
  const starShape = (r, k = 0.48) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + PI / 2, q = i % 2 ? r * k : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return s; };
  const star = (r, d = 0.012) => { const g = new THREE.ExtrudeGeometry(starShape(r), { depth: d, bevelEnabled: true, bevelThickness: d * 0.6, bevelSize: r * 0.08, bevelSegments: 3 }); g.translate(0, 0, -d / 2); return g; };
  const UP = { z: 1.15, x: -0.25 }, HOLD = { l: null, r: UP };            // the raised hand of the umbrella and the candy floss
  const held = (g, up = V(0.35, 1, 0.12)) => { g.quaternion.copy(handQuat(UP, up, V(0, 0, 1))); return g; };
  const list = [], ticks = {};
  const add = (d) => { const build = d.build; d.build = (p) => { const g = build(p); ticks[d.id] = g.userData.tick; return g; }; list.push(Object.assign({ lazy: true, section: d.attend ? 'attend' : undefined }, d)); };

  // ---------- the clock shows the real time ----------
  add({ id: 'a_clock', name: '따르릉 알람시계', icon: '⏰', slot: 'hand', grip: 'two', arms: { l: { z: -0.12, x: -0.85 }, r: { z: 0.12, x: -0.85 } }, speech: '따르릉~ 만날 시간이에요! ⏰',
    colors: [{ sw: '#8f7bff', a: '#8a74f7', b: '#ffd24a' }, { sw: '#ff8fb4', a: '#ff8db3', b: '#f4f6fb' }, { sw: '#4cc9a8', a: '#48c6a5', b: '#ffb457' }],
    build(p) {
      const body = gloss(p.a), trim = metal(p.b), dark = accMat('#2f2650', 0.4), o = new THREE.Group(), R = 0.205;
      const shell = lathe([[0.001, -0.07], [0.13, -0.07], [0.18, -0.055], [R, -0.015], [R, 0.045], [R - 0.012, 0.062], [R - 0.03, 0.066]], 56, body); shell.rotation.x = PI / 2; o.add(shell);
      o.add(mesh(new THREE.TorusGeometry(R - 0.018, 0.015, 14, 60), trim, [0, 0, 0.064]));
      const face = tex(384, 384, (x) => {
        x.fillStyle = '#fffdf6'; x.fillRect(0, 0, 384, 384); x.translate(192, 192); x.fillStyle = '#2f2650'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 50px system-ui, sans-serif';
        for (let i = 1; i <= 12; i++) { const a = i / 12 * TAU, s = Math.sin(a), c = -Math.cos(a); if (i % 3 === 0) x.fillText(String(i), s * 138, c * 138 + 3); else { x.beginPath(); x.arc(s * 142, c * 142, 7, 0, TAU); x.fill(); } }
        x.fillStyle = '#ffb3c8'; [-1, 1].forEach((s) => { x.beginPath(); x.ellipse(s * 72, 42, 19, 12, 0, 0, TAU); x.fill(); });      // a small face under the hands
        x.strokeStyle = '#2f2650'; x.lineWidth = 7; x.lineCap = 'round'; x.beginPath(); x.arc(-13, 42, 13, 0, PI); x.stroke(); x.beginPath(); x.arc(13, 42, 13, 0, PI); x.stroke();
      });
      o.add(mesh(new THREE.CircleGeometry(R - 0.026, 56), accMat('#ffffff', 0.55, 0, { map: face }), [0, 0, 0.0665]));
      const hand = (len, w, z) => { const s = new THREE.Shape(); s.absellipse(0, len / 2 - 0.012, w, len / 2, 0, TAU); return mesh(new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false, curveSegments: 12 }), dark, [0, 0, z]); };
      const hour = hand(0.095, 0.011, 0.07), minute = hand(0.14, 0.008, 0.076), second = mesh(new THREE.BoxGeometry(0.004, 0.15, 0.003), accMat('#ff4d74', 0.4), null); second.geometry.translate(0, 0.052, 0); second.position.z = 0.083;
      o.add(hour, minute, second, mesh(ball(0.015, 16, 12), accMat('#ff4d74', 0.3), [0, 0, 0.083], null, [1, 1, 0.5]));
      const bells = [-1, 1].map((s) => { // two domes leaning outward, a stem and a knob each
        const b = group(lathe([[0.001, 0.012], [0.08, 0.004], [0.088, 0], [0.084, 0.016], [0.066, 0.05], [0.035, 0.072], [0.001, 0.078]], 36, trim), mesh(ball(0.015, 16, 12), body, [0, 0.082, 0]), mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.07, 12), trim, [0, -0.02, 0]));
        b.position.set(s * 0.118, 0.19, 0); b.rotation.z = -s * 0.52; o.add(b); return b; });
      const hammer = group(mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 10), trim, [0, 0.045, 0]), mesh(ball(0.02, 18, 14), body, [0, 0.09, 0], null, [1.25, 1, 1])); hammer.position.set(0, 0.195, 0); o.add(hammer);
      o.add(mesh(new THREE.TorusGeometry(0.115, 0.0095, 10, 40, PI), trim, [0, 0.235, 0], null, [1.05, 0.86, 1]));
      [-1, 1].forEach((s) => o.add(mesh(new THREE.CylinderGeometry(0.017, 0.012, 0.09, 16), trim, [s * 0.115, -0.195, 0], [0, 0, s * 0.5]), mesh(ball(0.02, 16, 12), body, [s * 0.137, -0.235, 0])));
      o.position.y = 0.2; const g = group(o); g.scale.setScalar(0.92); g.position.set(0, 0.35, 0.5); g.userData.ring = 0; // before the belly, held in both hands: above one hand it cut into the chip ring
      g.userData.tick = (t) => {
        const d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000, m = d.getMinutes() + s / 60, h = d.getHours() % 12 + m / 60, q = g.userData.ring; // the player's own clock, as on the phone
        hour.rotation.z = -h / 12 * TAU; minute.rotation.z = -m / 60 * TAU; second.rotation.z = -Math.floor(s) / 60 * TAU;
        hammer.rotation.z = Math.sin(t * 70) * 0.5 * q; o.rotation.z = Math.sin(t * 52) * 0.075 * q; o.position.y = 0.2 + Math.abs(Math.sin(t * 26)) * 0.018 * q; bells.forEach((b, i) => { b.position.y = 0.19 + Math.abs(Math.sin(t * 70 + i * PI / 2)) * 0.008 * q; });
      };
      return g;
    } });

  // ---------- four corners of one square paper, folded to the middle ----------
  add({ id: 'a_pinwheel', name: '살랑살랑 바람개비', icon: '🎏', slot: 'hand', grip: 'one', holdHand: 'r', mount: 'arm', arms: HOLD, speech: '바람이 불면 빙그르르~ 살랑살랑! 🍃',
    colors: [{ sw: '#6fb7ff', c: ['#5aa9ff', '#ffd23f', '#ff7fa8', '#58cf9b'] }, { sw: '#ffb3d4', c: ['#ffa3c8', '#ffffff', '#c3aef9', '#fff0a0'] }, { sw: '#8f7bff', c: ['#7a63f2', '#b9aff0', '#7a63f2', '#b9aff0'] }],
    build(p) {
      const R = 0.27, N = 18, wheel = new THREE.Group();
      for (let k = 0; k < 4; k++) {
        const a = k * PI / 2 + PI / 4, A = V(Math.cos(a) * R, Math.sin(a) * R), B = V(Math.cos(a + PI / 2) * R, Math.sin(a + PI / 2) * R), P = [], I = [], at = [];
        for (let i = 0; i <= N; i++) { at.push(P.length / 3); for (let j = 0; j <= N - i; j++) { // u along the flat edge, v = how far round the fold: v = 1 is the corner pinned to the middle
          const u = j / N, v = i / N, side = 1.75 * v * (1 - v) + 0.0, up = 0.115 * Math.sin(PI * Math.pow(v, 0.82)) + 0.022 * v; P.push(A.x * u + B.x * side, A.y * u + B.y * side, up); } }
        for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) { const q = at[i] + j, w = at[i + 1] + j; I.push(q, q + 1, w); if (j < N - i - 1) I.push(q + 1, w + 1, w); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
        const front = accMat(p.c[k], 0.5, 0, { side: THREE.FrontSide, envMapIntensity: 0.5 }), back = accMat(PROP_KIT.mix(p.c[k], '#ffffff', 0.45), 0.5, 0, { side: THREE.BackSide, envMapIntensity: 0.5 });
        wheel.add(new THREE.Mesh(g, front), new THREE.Mesh(g, back));
      }
      wheel.add(mesh(ball(0.027), gloss('#ffd24a'), [0, 0, 0.045], null, [1, 1, 0.7])); wheel.position.set(0, 0.62, 0.05);
      const stripes = tex(64, 256, (x) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 256); x.fillStyle = p.c[0]; for (let i = -2; i < 9; i++) { x.beginPath(); x.moveTo(0, i * 36); x.lineTo(64, i * 36 + 36); x.lineTo(64, i * 36 + 52); x.lineTo(0, i * 36 + 16); x.fill(); } });
      const g = held(group(lathe([[0.001, -0.2], [0.015, -0.195], [0.015, 0.645], [0.001, 0.655]], 24, accMat('#ffffff', 0.55, 0, { map: stripes })), mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 12), gloss('#ffd24a'), [0, 0.62, 0.03], [PI / 2, 0, 0]), wheel), V(0.75, 1, 0.14));
      let was = null; g.userData.blow = 0; // 0 = a breeze, 1 = blown on
      g.userData.tick = (t) => { const dt = was === null ? 0 : Math.min(0.1, Math.max(0, t - was)); was = t; wheel.rotation.z -= dt * (1.5 + 0.8 * Math.sin(t * 0.9) + 19 * g.userData.blow); };
      return g;
    } });

  // ---------- laurel ----------
  add({ id: 'a_laurel', name: '반짝 월계관', icon: '🌿', slot: 'head', speech: '꾸준함은 아무도 못 이겨요! 🌿',
    colors: [{ sw: '#f2c14e', a: '#f0bd45', b: '#c98f1f', c: '#ffffff' }, { sw: '#5fb36a', a: '#62b86d', b: '#2f7f45', c: '#ff6f8f' }, { sw: '#cdd3e6', a: '#d3d9ea', b: '#97a0bd', c: '#8f7bff' }],
    build(p) {
      const shiny = p.sw !== '#5fb36a', A = srgbColor(p.a), B = srgbColor(p.b), leafMat = accMat('#ffffff', shiny ? 0.26 : 0.45, shiny ? 0.65 : 0, { vertexColors: true, side: THREE.DoubleSide, envMapIntensity: shiny ? 0.95 : 0.5 }), stem = shiny ? metal(p.b, 0.3) : accMat(p.b, 0.5);
      const at = (a) => V(Math.sin(a) * 0.315, 0.04, Math.cos(a) * 0.215), P = [], C = [], I = [], c = new THREE.Color(), x = V(), y = V(), z = V(), q = V();
      const leaf = (o, d, n, l, w) => { const base = P.length / 3, nu = 4, nv = 10; y.copy(d).normalize(); x.crossVectors(y, n).normalize(); z.crossVectors(x, y).normalize();
        for (let j = 0; j <= nv; j++) { const t = j / nv, half = w * Math.pow(Math.sin(PI * Math.pow(t, 0.8)), 0.8); for (let i = 0; i <= nu; i++) { const s = i / nu * 2 - 1; q.copy(o).addScaledVector(y, t * l).addScaledVector(x, s * half).addScaledVector(z, Math.abs(s) * half * 0.42 + t * t * l * 0.16); P.push(q.x, q.y, q.z); c.copy(B).lerp(A, 0.25 + 0.75 * Math.min(1, Math.abs(s) * 1.4 + t * 0.25)); C.push(c.r, c.g, c.b); } }
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i; I.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); } };
      const wreath = new THREE.Group(), free = new THREE.Group();
      [-1, 1].forEach((s) => { // one branch from the back to the front on each side, with a gap over the forehead
        wreath.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => at(s * (PI - i / 12 * (PI - 0.3))))), 60, 0.012, 9), stem));
        for (let i = 0; i < 9; i++) { const a = s * (PI - 0.1 - i / 8 * (PI - 0.56)), o = at(a), out = V(Math.sin(a), 0, Math.cos(a) * 0.9).normalize(), along = V(-s * Math.cos(a), 0, s * Math.sin(a) * 0.7).normalize(), l = 0.2 - 0.045 * (i / 8);
          leaf(o, along.clone().multiplyScalar(0.62).addScaledVector(out, 0.34).add(V(0, 0.8, 0)), out, l, 0.043); // outer row, facing out
          leaf(o.clone().addScaledVector(out, -0.02), along.clone().multiplyScalar(0.95).addScaledVector(out, -0.12).add(V(0, 0.5, 0)), out, l * 0.85, 0.036);
          if (i % 2) free.add(mesh(ball(0.0185, 16, 12), gloss(p.c, 0.15), [o.x + out.x * 0.026, o.y + 0.012, o.z + out.z * 0.026])); }
      });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); wreath.add(new THREE.Mesh(g, leafMat), free);
      const o = seatOnRing(wreath, { droop: 0.6, stiff: 0.2 }); return o;
    } });

  // ---------- trophy ----------
  add({ id: 'a_trophy', name: '트로피', icon: '🏆', slot: 'hand', grip: 'one', holdHand: 'r', mount: 'arm', arms: HOLD, speech: '이렇게 많이 만났어요! 이 트로피는 우리 거예요 🏆',
    colors: [{ sw: '#ffcf4a', a: '#ffca3f', b: '#5b3fd0' }, { sw: '#ffb7a6', a: '#ffb3a0', b: '#8f2f4f' }, { sw: '#d5dcec', a: '#d8dfee', b: '#2f3a68' }],
    build(p) {
      const gold = metal(p.a, 0.16), wood = gloss(p.b, 0.3), o = new THREE.Group();
      o.add(lathe([[0.001, 0], [0.125, 0], [0.13, 0.012], [0.118, 0.075], [0.105, 0.085], [0.001, 0.085]], 48, wood), lathe([[0.001, 0.085], [0.088, 0.085], [0.09, 0.1], [0.05, 0.118], [0.026, 0.15], [0.022, 0.19], [0.04, 0.205], [0.022, 0.222], [0.03, 0.245], [0.09, 0.275], [0.145, 0.335], [0.168, 0.41], [0.175, 0.5], [0.186, 0.507], [0.184, 0.518], [0.168, 0.518], [0.16, 0.41], [0.13, 0.335], [0.07, 0.29], [0.001, 0.28]], 64, gold));
      [-1, 1].forEach((s) => o.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(s * 0.168, 0.47), V(s * 0.235, 0.485), V(s * 0.262, 0.43), V(s * 0.235, 0.36), V(s * 0.18, 0.325), V(s * 0.128, 0.32)]), 40, 0.0135, 12), gold)));
      o.add(mesh(star(0.068, 0.016), accMat('#ffffff', 0.22, 0, { envMapIntensity: 0.9 }), [0, 0.42, 0.172], [-0.1, 0, 0]));
      o.add(mesh(new THREE.BoxGeometry(0.1, 0.036, 0.01), gold, [0, 0.043, 0.122], [-0.17, 0, 0]));
      o.position.set(0.115, 0.045, 0.05); return held(group(o), V(0.42, 1, 0.12)); // on the end of the hand: nearer in, the cup cut into the chip ring
    } });

  // ================= first board: one prop in each row of five =================
  const { S, K } = { S: PET_SCULPT, K: SHOWTIME.kit }, BOTH = { l: { z: -0.12, x: -0.85 }, r: { z: 0.12, x: -0.85 } };
  const tube = (pts, r, mat, n = 40, m = 12) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, m), mat);
  const mix = PROP_KIT.mix, front = (g, y, z) => { g.position.set(0, y, z); return g; };

  // ---------- 3: a crescent cushion, asleep ----------
  add({ id: 'a_moon', name: '새근새근 달님 베개', icon: '🌙', slot: 'hand', grip: 'two', arms: BOTH, attend: 3, speech: '폭신폭신… 안고 있으면 솔솔 잠이 와요 🌙',
    colors: [{ sw: '#c9bcff', a: '#cfc3ff', b: '#8f7be0', c: '#ff8fb4' }, { sw: '#ffd964', a: '#ffdc6e', b: '#f0a63c', c: '#7f6cf0' }, { sw: '#ffb9cf', a: '#ffc3d6', b: '#ec7fa2', c: '#5fc4c0' }],
    build(p) {
      const { E, U } = S, o = new THREE.Group(), disc = (x, y, z) => Math.hypot(Math.hypot(x, y) / 0.255, z / 0.115) - 1, bite = (x, y) => 0.205 - Math.hypot(x - 0.135, y - 0.05);
      const f = (x, y, z) => { const a = disc(x, y, z) * 0.105, b = bite(x, y), h = Math.max(0.045 - Math.abs(a - b), 0) / 0.045; return Math.max(a, b) + h * h * 0.045 / 4; }; // the inner edge is as round as a stuffed one
      o.add(S.part({ f, hex: p.a, cell: 0.0085, crease: 0.03, deep: 0.2, fur: { n: 3600, wide: 0.0075, lift: 0.4, at: () => 0.013 } }));
      const seam = Array.from({ length: 41 }, (_, i) => { const a = 1.42 + i / 40 * 4.12; return V(Math.cos(a) * 0.2555, Math.sin(a) * 0.2555, 0); }); o.add(tube(seam, 0.0048, accMat(p.b, 0.7), 90, 7)); // piping round the outside
      const face = new THREE.Group(); K.sleepy(face, 1.0, 0, 0, '#5a3a2c', 0.045); face.position.set(-0.128, -0.018, 0.1); face.rotation.set(0.03, -0.22, 0.08); o.add(face);
      const bow = PROP_KIT.bow(WARDROBE.clothMat(p.c, 'satin'), 0.62, false); bow.position.set(-0.03, -0.215, 0.085); bow.rotation.set(0.35, 0, 0.1); o.add(bow);
      const patchM = WARDROBE.clothMat(p.c, 'cotton'); [[-0.07, 0.165, 0.032], [0.085, -0.19, 0.022]].forEach(([x, y, r], i) => { const z = 0.115 * Math.sqrt(Math.max(0, 1 - (x * x + y * y) / 0.065)), q = mesh(star(r, 0.006), patchM, [x, y, z + 0.008], [-y * 1.4, x * 1.6, i * 0.5]); o.add(q); }); // two sewn-on stars
      const drop = new THREE.Group(); drop.add(mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.12, 6), accMat(p.b, 0.6), [0, -0.06, 0]), mesh(star(0.045, 0.016), WARDROBE.clothMat(p.c, 'plush'), [0, -0.158, 0])); drop.position.set(0.062, 0.236, 0.0); o.add(drop); // hangs from the upper tip
      const z3 = [0, 1, 2].map((i) => { const s = new THREE.Shape(); [[-1, 1], [1, 1], [1, 0.62], [-0.25, -0.6], [1, -0.6], [1, -1], [-1, -1], [-1, -0.62], [0.25, 0.6], [-1, 0.6]].forEach(([x, y], k) => s[k ? 'lineTo' : 'moveTo'](x * 0.02, y * 0.022)); s.closePath(); const m = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.005, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2 }), accMat(p.c, 0.4, 0, { transparent: true })); m.visible = false; o.add(m); return m; });
      const g = front(group(o), 0.468, 0.5); g.scale.setScalar(1.16); g.userData.doze = 0;
      g.userData.tick = (t) => { const d = g.userData.doze; o.rotation.z = Math.sin(t * 0.9) * 0.045; o.scale.set(1 - 0.012 * Math.sin(t * 1.7), 1 + 0.018 * Math.sin(t * 1.7), 1 + 0.03 * Math.sin(t * 1.7)); drop.rotation.z = Math.sin(t * 1.6) * 0.22 - o.rotation.z; z3.forEach((m, i) => { const k = (t * 0.32 + i / 3) % 1; m.visible = d > 0.02; m.position.set(-0.2 - k * 0.16 + Math.sin(k * 7) * 0.02, 0.06 + k * 0.17, 0.13); m.scale.setScalar(0.7 + k * 0.8); m.material.opacity = d * Math.sin(k * PI); }); };
      void E; void U; return g;
    } });

  // ---------- 8: watering can ----------
  add({ id: 'a_water', name: '퐁퐁 물뿌리개', icon: '🪴', slot: 'hand', grip: 'one', holdHand: 'r', mount: 'arm', arms: HOLD, attend: 8, speech: '쑥쑥 자라라~ 물 줄 시간이에요! 💧',
    colors: [{ sw: '#6cc7c0', a: '#66c5bd', b: '#ffd25c', c: '#ffffff' }, { sw: '#ff9db8', a: '#ff9ab6', b: '#fff0b8', c: '#ffffff' }, { sw: '#8fa8f5', a: '#8ba5f4', b: '#ffb36b', c: '#ffffff' }],
    build(p) {
      const tin = gloss(p.a, 0.3), trim = metal(p.b, 0.25), o = new THREE.Group(); tin.side = THREE.DoubleSide;
      o.add(K.lathe([[0.001, 0], [0.118, 0], [0.126, 0.008], [0.126, 0.02], [0.12, 0.028], [0.108, 0.19], [0.11, 0.2], [0.104, 0.204], [0.1, 0.19], [0.112, 0.03], [0.001, 0.026]], 56, tin));
      [[0.1235, 0.02], [0.1105, 0.2]].forEach(([r, y]) => o.add(mesh(new THREE.TorusGeometry(r, 0.0065, 10, 56), trim, [0, y, 0], [PI / 2, 0, 0])));
      o.add(mesh(new THREE.CylinderGeometry(0.1015, 0.1015, 0.004, 40), K.glass('#8fdcff', 0.85), [0, 0.165, 0])); // water inside
      const hood = mesh(new THREE.SphereGeometry(0.106, 40, 16, 0, PI, 0, PI / 2), tin, [0, 0.2, 0], [0, PI / 2, 0], [1, 0.42, 1]); o.add(hood); // half lid on the spout side
      o.add(tube([V(0.095, 0.05, 0), V(0.15, 0.075, 0), V(0.195, 0.155, 0), V(0.235, 0.232, 0)], 0.0185, tin, 40, 16));
      const rose = group(K.lathe([[0.001, 0.034], [0.044, 0.028], [0.05, 0.018], [0.047, 0.006], [0.02, -0.03], [0.018, -0.04]].reverse(), 36, tin), mesh(new THREE.TorusGeometry(0.048, 0.005, 8, 36), trim, [0, 0.02, 0], [PI / 2, 0, 0])); rose.children[0].material.side = THREE.DoubleSide;
      const dark = accMat(mix(p.a, '#20303a', 0.7), 0.6); for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 0.0112 * Math.sqrt(i); rose.add(mesh(new THREE.SphereGeometry(0.0038, 8, 6), dark, [Math.cos(a) * r, 0.0335 - r * r * 3, Math.sin(a) * r])); } rose.position.set(0.248, 0.262, 0); rose.rotation.z = -0.62; o.add(rose);
      o.add(tube([V(-0.105, 0.19, 0), V(-0.115, 0.27, 0), V(-0.05, 0.335, 0), V(0.03, 0.335, 0), V(0.075, 0.275, 0), V(0.078, 0.232, 0)], 0.0135, trim, 50, 12)); // the handle it hangs from
      o.add(tube([V(-0.108, 0.185, 0), V(-0.178, 0.175, 0), V(-0.18, 0.09, 0), V(-0.118, 0.05, 0)], 0.0115, trim, 36, 12));
      const flower = (x, y, k, hex) => { const q = new THREE.Group(), pet = new THREE.SphereGeometry(1, 18, 12), M = gloss(p.c, 0.4); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; q.add(mesh(pet, M, [Math.sin(a) * 0.021, Math.cos(a) * 0.021, 0], [0, 0, -a], [0.0125, 0.0175, 0.005])); } q.add(mesh(pet, gloss(hex, 0.4), [0, 0, 0.003], null, [0.0115, 0.0115, 0.006])); const a = x / 0.115, r = 0.1195 - (y - 0.028) * 0.075; q.position.set(Math.sin(a) * r, y, Math.cos(a) * r); q.rotation.y = a; q.scale.setScalar(k); o.add(q); };
      flower(-0.012, 0.105, 1.5, p.b); flower(0.078, 0.145, 0.9, p.b); flower(-0.088, 0.148, 0.85, p.b); flower(0.072, 0.062, 0.7, p.b);
      const drops = [], dg = new THREE.Group(), dm = K.glass('#3fa9f0', 0.95), geo = K.lathe([[0.001, -0.012], [0.008, -0.009], [0.0105, -0.001], [0.006, 0.012], [0.001, 0.024]], 14, dm).geometry; for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(geo, dm); m.visible = false; dg.add(m); drops.push(m); }
      const can = group(o); o.position.y = -0.335; can.position.set(0.02, 0, 0.0); const g = held(group(can, dg), V(0.12, 1, 0.05)); g.userData.pour = 0;
      g.userData.tick = (t) => { const k = g.userData.pour; can.rotation.z = -0.95 * k + Math.sin(t * 1.5) * 0.035 * (1 - k); const c = Math.cos(can.rotation.z), s = Math.sin(can.rotation.z), x0 = 0.02 + 0.265 * c + 0.05 * s, y0 = 0.265 * s - 0.05 * c; drops.forEach((m, i) => { const q = (t * 1.5 + i * 0.618) % 1, sp = ((i * 0.37) % 1 - 0.5); m.visible = k > 0.55; m.position.set(x0 + 0.04 + q * (0.13 + sp * 0.12), y0 - 0.02 + q * 0.06 - q * q * 0.5, sp * 0.1 * (0.6 + q)); m.scale.setScalar(k * (0.75 + 0.5 * ((i * 0.53) % 1)) * (q > 0.86 ? (1 - q) / 0.14 : 1) + 0.001); }); };
      return g;
    } });

  // ---------- 13: folded paper boat with a small passenger ----------
  add({ id: 'a_boat', name: '둥실둥실 종이배', icon: '⛵', slot: 'hand', grip: 'two', arms: BOTH, attend: 13, speech: '물웅덩이를 건너 어디로 가 볼까요? ⛵',
    colors: [{ sw: '#ffffff', a: '#ffffff', b: '#5aa9ff', c: '#ff6f8e' }, { sw: '#ffd9e6', a: '#fff0f5', b: '#f58fb2', c: '#7f6cf0' }, { sw: '#cdeee0', a: '#effbf5', b: '#4fbf98', c: '#ff9f4a' }],
    build(p) {
      const o = new THREE.Group(), paper = (kind) => accMat('#ffffff', 0.78, 0, { side: THREE.DoubleSide, flatShading: true, map: tex(256, 256, (x) => { x.fillStyle = p.a; x.fillRect(0, 0, 256, 256); if (kind) { x.fillStyle = p.b; x.fillRect(0, 26, 256, 26); x.globalAlpha = 0.45; x.fillRect(0, 62, 256, 8); x.globalAlpha = 1; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(22 + i * 42, 118, 8, 0, TAU); x.fill(); } } else { x.strokeStyle = p.b; x.globalAlpha = 0.5; x.lineWidth = 5; for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(0, i * 42); x.lineTo(256, i * 42); x.stroke(); } x.globalAlpha = 1; } }) });
      // a sheet given by its four corners (bilinear), bulged: a paper panel with real thickness from two skins
      const sheet = (A, B, C, D, bulge, mat, n = 14) => { const P = [], U = [], I = [], a = V(), b = V(); [0, 1].forEach((k) => { for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = i / n, v = j / n; a.lerpVectors(A, B, u); b.lerpVectors(D, C, u); a.lerp(b, v); const w = Math.sin(u * PI) * bulge * (0.55 + 0.45 * v); P.push(a.x, a.y, a.z + w - k * 0.004 * Math.sign(bulge || 1)); U.push(u, v); } }); const N = (n + 1) * (n + 1); [0, 1].forEach((k) => { for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = k * N + j * (n + 1) + i; I.push(q, q + 1, q + n + 2, q, q + n + 2, q + n + 1); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const M = mat.clone(); M.flatShading = false; return new THREE.Mesh(g, M); };
      const hull = paper(true), sail = paper(false), bow = V(-0.29, 0.135, 0), stern = V(0.29, 0.135, 0), kl = V(-0.135, -0.075, 0), kr = V(0.135, -0.075, 0);
      [1, -1].forEach((s) => { o.add(sheet(V(-0.135, -0.075, s * 0.012), V(0.135, -0.075, s * 0.012), V(0.29, 0.135, s * 0.004), V(-0.29, 0.135, s * 0.004), s * 0.085, hull)); }); void bow; void stern; void kl; void kr;
      o.add(mesh(new THREE.BoxGeometry(0.2, 0.006, 0.05), accMat(p.a, 0.8), [0, -0.055, 0]));
      const tri = new THREE.Shape(); tri.moveTo(-0.13, 0); tri.lineTo(0.13, 0); tri.lineTo(0, 0.235); tri.closePath(); const tg = new THREE.ExtrudeGeometry(tri, { depth: 0.004, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 1 }), TU = tg.attributes.uv, TP = tg.attributes.position; for (let i = 0; i < TP.count; i++) TU.setXY(i, TP.getX(i) / 0.26 + 0.5, TP.getY(i) / 0.235);
      [1, -1].forEach((s) => o.add(mesh(tg, sail, [0, 0.03, s * 0.022], [-s * 0.085, 0, 0]))); // the folded peak: two sheets that meet at the tip
      o.add(mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.13, 8), accMat('#c98f56', 0.7), [0, 0.3, 0])); const fl = new THREE.Shape(); fl.moveTo(0, 0); fl.lineTo(0.1, 0.028); fl.lineTo(0, 0.058); const flag = mesh(new THREE.ExtrudeGeometry(fl, { depth: 0.003, bevelEnabled: false }), accMat(p.c, 0.6, 0, { side: THREE.DoubleSide }), [0.003, 0.304, 0]); o.add(flag);
      const { E, U } = S, duck = new THREE.Group(); duck.add(S.part({ f: U(0.018, E(0, 0, 0, 0.052, 0.042, 0.045), E(0.02, 0.062, 0, 0.037, 0.035, 0.035), E(-0.052, 0.014, 0, 0.022, 0.016, 0.022)), hex: '#ffd84a', cell: 0.0055, crease: 0.02, deep: 0.2, mat: S.coatMat(0.45) }), mesh(ball(1), gloss('#ff9436', 0.4), [0.058, 0.056, 0], [0, 0, -0.1], [0.017, 0.0075, 0.015])); [-1, 1].forEach((s) => duck.add(mesh(ball(0.0058, 12, 8), gloss('#241a1e', 0.1), [0.044, 0.072, s * 0.022]))); duck.position.set(0.135, 0.145, 0.0); duck.scale.setScalar(0.92); duck.rotation.y = -0.45; o.add(duck);
      const water = group(...[0, 1, 2].map((i) => mesh(new THREE.TorusGeometry(0.17 + i * 0.075, 0.01 - i * 0.002, 10, 60), K.glass(['#7cc9ff', '#9ad8ff', '#c4e9ff'][i], 0.75), null, [PI / 2, 0, 0], [1, 0.62, 1]))); water.position.y = -0.055; water.visible = false; o.add(water);
      const g = front(group(o), 0.43, 0.53); g.userData.sail = 0;
      g.userData.tick = (t) => { const k = g.userData.sail; o.rotation.z = Math.sin(t * 1.7) * (0.045 + 0.13 * k); o.rotation.y = Math.sin(t * 0.8) * 0.08 + 0.12 * k * Math.sin(t * 2); o.position.y = Math.sin(t * 2.1) * (0.008 + 0.02 * k); flag.rotation.y = Math.sin(t * 5) * 0.35; duck.position.y = 0.145 + Math.abs(Math.sin(t * 3.4)) * 0.012 * (1 + k); water.visible = k > 0.02; water.children.forEach((w, i) => { const q = (t * 0.7 + i / 3) % 1; w.scale.set((0.8 + q * 0.5) * 1, (0.8 + q * 0.5) * 0.62, 1); w.material.opacity = k * 0.75 * (1 - q); }); };
      return g;
    } });

  // ---------- 18: spyglass in three pulls ----------
  add({ id: 'a_scope', name: '반짝 황금 망원경', icon: '🔭', slot: 'hand', grip: 'one', holdHand: 'r', mount: 'arm', arms: HOLD, attend: 18, speech: '저 멀리 보물섬이 보여요! 🔭',
    colors: [{ sw: '#e9b544', a: '#e8b340', b: '#7a4326' }, { sw: '#d98a72', a: '#dd9079', b: '#2f4a6e' }, { sw: '#cdd6e4', a: '#cfd8e6', b: '#4a3a8c' }],
    build(p) {
      const brass = metal(p.a, 0.2), hide = WARDROBE.clothMat(p.b, 'twill'), o = new THREE.Group(); brass.side = THREE.DoubleSide;
      const rings = (r, ys, par) => ys.forEach((y) => par.add(mesh(new THREE.TorusGeometry(r, 0.0062, 10, 44), brass, [0, y, 0], [PI / 2, 0, 0])));
      const main = group(K.lathe([[0.0755, 0.16], [0.0755, -0.09], [0.079, -0.1]].reverse(), 44, hide), K.lathe([[0.068, 0.2], [0.086, 0.21], [0.092, 0.24], [0.094, 0.3], [0.099, 0.31], [0.098, 0.322], [0.09, 0.322], [0.084, 0.3], [0.08, 0.24]], 48, brass), K.lathe([[0.076, 0.155], [0.0805, 0.16], [0.0805, 0.2], [0.072, 0.21]], 44, brass), K.lathe([[0.056, -0.118], [0.078, -0.118], [0.081, -0.11], [0.081, -0.085], [0.076, -0.08]], 44, brass)); rings(0.0765, [-0.02, 0.09], main);
      for (let i = 0; i < 16; i++) main.add(mesh(ball(0.0045, 8, 6), brass, [Math.cos(i / 16 * TAU) * 0.0815, 0.18, Math.sin(i / 16 * TAU) * 0.0815]));
      main.add(mesh(ball(1, 36, 18), K.glass('#a9dcff', 0.72), [0, 0.298, 0], null, [0.084, 0.022, 0.084]), mesh(new THREE.CircleGeometry(0.082, 40), accMat('#1b2c4f', 0.25), [0, 0.285, 0], [-PI / 2, 0, 0]));
      const glint = mesh(star(0.05, 0.004), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }), [0.03, 0.34, 0.03], [-PI / 2 + 0.6, 0, 0]); main.add(glint);
      const mid = group(K.lathe([[0.056, 0.0], [0.056, 0.17]], 40, brass), K.lathe([[0.043, 0.0], [0.0605, 0.0], [0.063, 0.007], [0.063, 0.022], [0.056, 0.028]], 40, brass)), eye = group(K.lathe([[0.0425, 0.0], [0.0425, 0.17]], 36, brass), K.lathe([[0.001, 0.01], [0.03, 0.004], [0.05, 0.0], [0.056, 0.006], [0.055, 0.03], [0.0425, 0.045]], 40, accMat(mix(p.b, '#101014', 0.45), 0.45)));
      o.add(main, mid, eye); const g = held(group(o), V(0.95, 0.8, 0.42)); g.userData.pull = 0;
      g.userData.tick = (t) => { const k = g.userData.pull; mid.position.y = -0.155 - 0.05 * k; eye.position.y = mid.position.y - 0.03 - 0.085 * k; main.position.y = 0.05 * k; const q = Math.max(0, Math.sin(t * 1.3)) ** 14; glint.material.opacity = Math.min(1, q + k * (0.5 + 0.5 * Math.sin(t * 7))); glint.scale.setScalar(0.5 + 0.7 * q + 0.7 * k); glint.rotation.z = t; };
      return g;
    } });

  // ---------- 23: painter's palette ----------
  add({ id: 'a_palette', name: '알록달록 팔레트', icon: '🎨', slot: 'hand', grip: 'one', holdHand: 'r', mount: 'arm', arms: HOLD, attend: 23, speech: '오늘 하루는 어떤 색으로 칠할까요? 🎨',
    colors: [{ sw: '#d9a066', a: '#dba46c', b: '#b5763e' }, { sw: '#ffffff', a: '#fbf7f0', b: '#d9cfc0' }, { sw: '#7d5236', a: '#8a5b3d', b: '#5f3a24' }],
    build(p) {
      const s = new THREE.Shape(), o = new THREE.Group(); s.moveTo(-0.2, 0.0); s.bezierCurveTo(-0.215, 0.13, -0.09, 0.2, 0.05, 0.185); s.bezierCurveTo(0.2, 0.17, 0.26, 0.05, 0.225, -0.05); s.bezierCurveTo(0.19, -0.145, 0.08, -0.17, 0.02, -0.13); s.bezierCurveTo(-0.03, -0.095, -0.05, -0.12, -0.1, -0.135); s.bezierCurveTo(-0.16, -0.145, -0.195, -0.08, -0.2, 0.0);
      const h = new THREE.Path(); h.absellipse(-0.118, -0.035, 0.036, 0.03, 0, TAU, true, 0.3); s.holes.push(h);
      const wood = tex(512, 512, (x) => { x.fillStyle = p.a; x.fillRect(0, 0, 512, 512); x.strokeStyle = p.b; for (let i = 0; i < 46; i++) { x.globalAlpha = 0.12 + ((i * 0.37) % 1) * 0.25; x.lineWidth = 1 + (i % 4); x.beginPath(); for (let k = 0; k <= 16; k++) { const X = k * 32, Y = i * 11.5 + Math.sin(k * 0.55 + i * 0.32) * 9; x[k ? 'lineTo' : 'moveTo'](X, Y); } x.stroke(); } x.globalAlpha = 1; }), geo = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelSize: 0.007, bevelThickness: 0.006, bevelSegments: 4, curveSegments: 28 }), Q = geo.attributes.position, W = geo.attributes.uv; for (let i = 0; i < Q.count; i++) W.setXY(i, Q.getX(i) / 0.5 + 0.5, Q.getY(i) / 0.5 + 0.5);
      o.add(mesh(geo, accMat('#ffffff', 0.42, 0, { map: wood, envMapIntensity: 0.5 })));
      const HUES = ['#f0444f', '#ff9a3a', '#ffd93f', '#4fbf6a', '#3f9be8', '#7f5fe0', '#ff8fb8']; const dabs = HUES.map((hex, i) => { const a = 2.25 - i * 0.57, x = 0.055 + Math.cos(a) * 0.135, y = 0.022 + Math.sin(a) * 0.118, r = 0.027 + 0.004 * Math.sin(i * 2.1), f = S.U(0.012, S.E(0, 0, 0, r, r * 0.9, 0.013), S.E(r * 0.62 * Math.cos(i * 1.7), r * 0.62 * Math.sin(i * 1.7), 0, r * 0.52, r * 0.5, 0.01), S.E(-r * 0.5, r * 0.45, 0, r * 0.45, r * 0.42, 0.009), S.E(r * 0.1, r * 0.05, 0.008, r * 0.3, r * 0.28, 0.012)), m = S.part({ f, hex, cell: 0.0045, crease: 0.004, deep: 0.05, mat: S.coatMat(0.14, { envMapIntensity: 0.95 }) }); m.position.set(x, y, 0.022); o.add(m); return m; });
      o.add(mesh(ball(1, 26, 14), accMat('#ffffff', 0.2), [0.085, 0.03, 0.0205], null, [0.036, 0.024, 0.0045])); // a white dab in the middle
      const brush = (tip, len, w) => { const q = group(K.lathe([[0.001, -len], [0.0065, -len + 0.01], [0.0115, -len * 0.45], [0.0085, 0]], 18, gloss(tip, 0.3)), K.lathe([[0.0092, -0.004], [0.0105, 0.004], [0.0125, 0.045], [0.0115, 0.05]], 18, metal('#d8dde6', 0.25))); q.add(K.lathe([[0.0115, 0.046], [w, 0.066], [w * 0.92, 0.088], [w * 0.45, 0.112], [0.001, 0.13]], 20, accMat('#8a5a36', 0.85)), K.lathe([[w * 0.97, 0.078], [w * 0.99, 0.086], [w * 0.53, 0.112], [0.001, 0.1325]], 20, gloss(tip, 0.18))); return q; };
      const b1 = brush('#f0444f', 0.26, 0.0165), b2 = brush('#3f9be8', 0.22, 0.0125); b1.position.set(0.02, 0.2, -0.016); b1.rotation.set(0, 0, 0.32); b2.position.set(0.112, 0.19, -0.018); b2.rotation.set(0, 0, -0.12); // tucked behind the board, tips above its edge
      const pal = group(o); o.position.set(0.125, 0.045, 0.02); const g = held(group(pal), V(0.1, 1, -0.32)); g.userData.mixing = 0;
      // b1 comes round to the front and stirs the dabs while the move plays
      pal.add(group(b2)); pal.children[1].position.copy(o.position); o.add(b1); const rest = { p: b1.position.clone(), r: b1.rotation.clone() }, to = V();
      g.userData.tick = (t) => { const k = g.userData.mixing, i = Math.floor(t * 2.2) % 7, d = dabs[i].position; to.set(d.x + Math.cos(t * 12) * 0.012, d.y + Math.sin(t * 12) * 0.012, 0.05).add(V(-0.05, 0.1, 0.075)); b1.position.lerpVectors(rest.p, to, k); b1.position.y += Math.sin(k * PI) * 0.12; b1.rotation.set(rest.r.x + (2.2 - rest.r.x) * k * 0.95, 0, rest.r.z + (0.45 - rest.r.z) * k + Math.sin(t * 12) * 0.05 * k); dabs.forEach((m, j) => m.scale.setScalar(1 + (j === i ? 0.14 * k * Math.abs(Math.sin(t * 12)) : 0))); pal.rotation.z = Math.sin(t * 1.2) * 0.03; };
      return g;
    } });

  // ---------- 28: the cake for the thirtieth day ----------
  add({ id: 'a_cake', name: '서른 날 축하 케이크', icon: '🎂', slot: 'hand', grip: 'two', arms: { l: { z: 0.06, x: -0.72 }, r: { z: -0.06, x: -0.72 } }, attend: 28, speech: '이틀만 더 오면 서른 날! 미리 축하해요 🎂',
    colors: [{ sw: '#ffc4d6', a: '#ffd0de', b: '#ffffff', c: '#f0506e', d: '#ffd45c' }, { sw: '#c8b8ff', a: '#cfc0ff', b: '#fffaf0', c: '#7f5fe0', d: '#ffd45c' }, { sw: '#8a5a3c', a: '#8f5f40', b: '#fff2dc', c: '#f0506e', d: '#ffd45c' }],
    build(p) {
      const o = new THREE.Group(), cream = accMat(p.b, 0.5, 0, { envMapIntensity: 0.5 }), sponge = accMat(p.a, 0.62), plate = gloss('#ffffff', 0.18);
      o.add(K.lathe([[0.001, 0], [0.12, 0], [0.13, 0.006], [0.205, 0.022], [0.225, 0.034], [0.222, 0.04], [0.2, 0.032], [0.001, 0.026]], 64, plate), mesh(new THREE.TorusGeometry(0.2235, 0.004, 8, 64), metal(p.d), [0, 0.037, 0], [PI / 2, 0, 0]));
      // a tier: rounded cake, an icing cap that runs down in drips, cream pearls round the foot
      const tier = (y, r, h, n, ph) => {
        o.add(K.lathe([[0.001, y], [r - 0.008, y], [r, y + 0.01], [r, y + h - 0.018], [r - 0.016, y + h], [0.001, y + h]], 60, sponge));
        const N = 132, P = [], I = [], hang = (a) => 0.026 + 0.034 * Math.pow(0.5 + 0.5 * Math.cos(a * n + Math.sin(a * 3 + ph) * 0.8), 3) * (0.65 + 0.35 * Math.sin(a * 5 + ph)), prof = 9;
        for (let i = 0; i <= N; i++) { const a = i / N * TAU, d = hang(a), row = [[0.001, h + 0.013], [r * 0.6, h + 0.0135], [r - 0.012, h + 0.011], [r + 0.002, h + 0.001], [r + 0.008, h - 0.012], [r + 0.0085, h - d * 0.6], [r + 0.0095, h - d * 0.85], [r + 0.007, h - d], [r - 0.002, h - d - 0.003]]; row.forEach(([q, v]) => P.push(Math.sin(a) * q, y + v, Math.cos(a) * q)); if (i < N) for (let j = 0; j < prof - 1; j++) { const k = i * prof + j; I.push(k, k + 1, k + prof, k + 1, k + prof + 1, k + prof); } }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const m = cream.clone(); m.side = THREE.DoubleSide; m.roughness = 0.28; o.add(new THREE.Mesh(g, m));
        const c = Math.round(TAU * r / 0.031), pearl = new THREE.InstancedMesh(ball(0.0165, 14, 10), cream, c), M = new THREE.Matrix4(); for (let i = 0; i < c; i++) { const a = i / c * TAU; M.makeTranslation(Math.sin(a) * (r + 0.004), y + 0.012, Math.cos(a) * (r + 0.004)); pearl.setMatrixAt(i, M); } o.add(pearl);
      };
      tier(0.03, 0.178, 0.125, 9, 0); tier(0.168, 0.112, 0.092, 7, 1.4);
      const red = gloss(p.c, 0.18), stem = accMat('#5c9a48', 0.6); for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU, x = Math.sin(a) * 0.145, z = Math.cos(a) * 0.145; o.add(mesh(ball(0.0185, 18, 14), red, [x, 0.186, z]), mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.026, 6), stem, [x + 0.004, 0.21, z], [0, 0, -0.3])); }
      const SP = ['#ff8fb4', '#ffd24a', '#6fc8ff', '#8fdc9a', '#b59cff']; for (let i = 0; i < 44; i++) { const low = i < 28, a = i * 2.4, r = low ? 0.1795 : 0.1135, y = low ? 0.052 + ((i * 0.618) % 1) * 0.045 : 0.192 + ((i * 0.618) % 1) * 0.025; o.add(mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.014, 7), accMat(SP[i % 5], 0.4), [Math.sin(a) * r, y, Math.cos(a) * r], [i * 1.3, a, i])); }
      // candles in the shape of 3 and 0
      const wax = gloss(p.c, 0.3), three = tube([V(-0.027, 0.074), V(-0.005, 0.09), V(0.024, 0.077), V(0.018, 0.053), V(-0.006, 0.046), V(0.02, 0.038), V(0.027, 0.013), V(-0.002, -0.004), V(-0.028, 0.01)], 0.0095, wax, 60, 12), zero = mesh(new THREE.TorusGeometry(0.033, 0.0095, 12, 40), wax, [0, 0.043, 0], null, [0.82, 1.38, 1]); [-0.027, -0.028].forEach((x, i) => three.add(mesh(ball(0.0095, 12, 8), wax, [x, i ? 0.01 : 0.074, 0])));
      const flames = []; [[three, -0.042], [zero, 0.042]].forEach(([c, x]) => { const q = group(c); q.position.set(x, 0.283, 0.012); q.add(mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.018, 6), accMat('#3a2a20', 0.9), [0, 0.101, 0])); const f = K.lathe([[0.001, -0.004], [0.0085, 0.004], [0.0105, 0.013], [0.006, 0.028], [0.001, 0.042]], 18, new THREE.MeshBasicMaterial({ color: srgbColor('#ffb52e'), transparent: true, opacity: 0.95, toneMapped: false })), core = K.lathe([[0.001, 0], [0.0045, 0.005], [0.005, 0.011], [0.001, 0.024]], 14, new THREE.MeshBasicMaterial({ color: srgbColor('#fff6c4'), toneMapped: false })); const fl = group(f, core); core.position.z = 0.006; fl.position.y = 0.112; q.add(fl); flames.push(fl); o.add(q); });
      const smoke = [0, 1, 2, 3].map((i) => { const m = mesh(ball(0.011, 12, 8), new THREE.MeshBasicMaterial({ color: srgbColor('#cfc9dc'), transparent: true, opacity: 0, depthWrite: false })); o.add(m); return m; });
      const g = front(group(o), 0.36, 0.545); g.userData.out = 0;
      g.userData.tick = (t) => { const k = g.userData.out; flames.forEach((f, i) => { f.scale.set(1 + Math.sin(t * 17 + i) * 0.08, 1 + Math.sin(t * 13 + i * 2) * 0.14, 1); f.scale.multiplyScalar(Math.max(0.001, 1 - k)); f.rotation.z = Math.sin(t * 9 + i) * 0.09; f.visible = k < 0.98; }); smoke.forEach((m, i) => { const q = (t * 0.55 + i * 0.25) % 1; m.visible = k > 0.5; m.position.set((i % 2 ? 0.042 : -0.042) + Math.sin(q * 6 + i) * 0.014, 0.4 + q * 0.11, 0.012); m.scale.setScalar(0.6 + q); m.material.opacity = 0.5 * k * (1 - q); }); };
      return g;
    } });

  let T = 0;
  function frame(dt) { T += dt; list.forEach((d) => { if (d.group && d.group.visible && d.built && ticks[d.id]) ticks[d.id](T); }); }
  return { list, frame };
})();
