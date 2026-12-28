// The four props given for coming back (user 12-28: "출석 체크 보상"): alarm clock (7th stamp), pinwheel (14th), laurel crown (21st), trophy (28th).
// `attend` = the number of attendance stamps that opens the prop; no level does (accessoryItemUnlocked in index.html). Everything is
// modelled here, no brand and no known object. Loaded before the main script like showtime-wardrobe.js; the moves are in play-moves.js.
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
  const add = (d) => { const build = d.build; d.build = (p) => { const g = build(p); ticks[d.id] = g.userData.tick; return g; }; list.push(Object.assign({ lazy: true, section: 'attend' }, d)); };

  // ---------- 7: the clock shows the real time ----------
  add({ id: 'a_clock', name: '따르릉 알람시계', icon: '⏰', slot: 'hand', grip: 'two', arms: { l: { z: -0.12, x: -0.85 }, r: { z: 0.12, x: -0.85 } }, attend: 7, speech: '따르릉~ 만날 시간이에요! ⏰',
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

  // ---------- 14: four corners of one square paper, folded to the middle ----------
  add({ id: 'a_pinwheel', name: '살랑살랑 바람개비', icon: '🎏', slot: 'hand', grip: 'one', holdHand: 'r', mount: 'arm', arms: HOLD, attend: 14, speech: '바람이 불면 빙그르르~ 살랑살랑! 🍃',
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

  // ---------- 21: laurel ----------
  add({ id: 'a_laurel', name: '반짝 월계관', icon: '🌿', slot: 'head', attend: 21, speech: '꾸준함은 아무도 못 이겨요! 🌿',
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

  // ---------- 28: trophy ----------
  add({ id: 'a_trophy', name: '출석왕 트로피', icon: '🏆', slot: 'hand', grip: 'one', holdHand: 'r', mount: 'arm', arms: HOLD, attend: 28, speech: '스물여덟 번이나 만났어요! 이 트로피는 우리 거예요 🏆',
    colors: [{ sw: '#ffcf4a', a: '#ffca3f', b: '#5b3fd0' }, { sw: '#ffb7a6', a: '#ffb3a0', b: '#8f2f4f' }, { sw: '#d5dcec', a: '#d8dfee', b: '#2f3a68' }],
    build(p) {
      const gold = metal(p.a, 0.16), wood = gloss(p.b, 0.3), o = new THREE.Group();
      o.add(lathe([[0.001, 0], [0.125, 0], [0.13, 0.012], [0.118, 0.075], [0.105, 0.085], [0.001, 0.085]], 48, wood), lathe([[0.001, 0.085], [0.088, 0.085], [0.09, 0.1], [0.05, 0.118], [0.026, 0.15], [0.022, 0.19], [0.04, 0.205], [0.022, 0.222], [0.03, 0.245], [0.09, 0.275], [0.145, 0.335], [0.168, 0.41], [0.175, 0.5], [0.186, 0.507], [0.184, 0.518], [0.168, 0.518], [0.16, 0.41], [0.13, 0.335], [0.07, 0.29], [0.001, 0.28]], 64, gold));
      [-1, 1].forEach((s) => o.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(s * 0.168, 0.47), V(s * 0.235, 0.485), V(s * 0.262, 0.43), V(s * 0.235, 0.36), V(s * 0.18, 0.325), V(s * 0.128, 0.32)]), 40, 0.0135, 12), gold)));
      o.add(mesh(star(0.068, 0.016), accMat('#ffffff', 0.22, 0, { envMapIntensity: 0.9 }), [0, 0.42, 0.172], [-0.1, 0, 0]));
      o.add(mesh(new THREE.BoxGeometry(0.1, 0.036, 0.01), gold, [0, 0.043, 0.122], [-0.17, 0, 0]));
      o.position.set(0.115, 0.045, 0.05); return held(group(o), V(0.42, 1, 0.12)); // on the end of the hand: nearer in, the cup cut into the chip ring
    } });

  let T = 0;
  function frame(dt) { T += dt; list.forEach((d) => { if (d.group && d.group.visible && d.built && ticks[d.id]) ticks[d.id](T); }); }
  return { list, frame };
})();
