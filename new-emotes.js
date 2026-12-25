/* Ten more emotes (user 12-25: "감정표현도 좀 더 추가해줘. 귀엽고 신선한 걸로"). Loaded after the main script of index.html and
   uses its helpers (EMOTES, propMat, setFace, getFaceSurfacePoint ...). pose() works like the first 13; body(root, t) may turn the
   whole figure directly, for moves the smoothed pose cannot follow, and must end where it began. */
(() => {
  'use strict';
  const clamp01 = (v) => Math.min(1, Math.max(0, v)), smooth = (a, b, t) => { const x = clamp01((t - a) / (b - a)); return x * x * (3 - 2 * x); };
  const spring = (x) => (x <= 0 ? 0 : 1 - Math.exp(-6 * x) * Math.cos(15 * x)); // overshoots once, then settles on 1
  const mesh = (geo, mat, parent, pos, scale) => { const m = new THREE.Mesh(geo, mat); if (pos) m.position.set(...pos); if (scale) m.scale.set(...scale); parent.add(m); return m; };
  const prop = (parent) => { const g = new THREE.Group(); g.visible = false; parent.add(g); ALL_PROPS.push(g); return g; };
  const face = (p, t, stages) => { // [from second, face]: sets each face once
    let now = 0; stages.forEach((s, i) => { if (t >= s[0]) now = i; });
    if (state.emote && state.emote.faceStage !== now) { state.emote.faceStage = now; setFace(stages[now][1], 9); }
  };
  const once = (t, at, key, fn) => { const em = state.emote; if (em && t >= at && !em[key]) { em[key] = true; fn(); } };
  const puff = (list, n) => { const h = getHeadScreenPos(0.1); spawnParticles(list, h.x, h.y, n); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const glossy = { roughness: 0.18, envMapIntensity: 0.9 };
  const sphere = new THREE.SphereGeometry(1, 28, 20);

  // ---- props ----
  const petals = prop(headModelGroup), petalMesh = [];
  { const pink = propMat('#ff9dbf', { roughness: 0.55 }), light = propMat('#ffd0de', { roughness: 0.55 });
    [[14, 0.98, 0.26, light, -0.30], [14, 0.90, 0.25, pink, -0.22]].forEach(([n, r, w, mat, z], ring) => { for (let i = 0; i < n; i++) { const a = (i + ring * 0.5) / n * Math.PI * 2, g = new THREE.Group(); g.rotation.z = a; petals.add(g); const m = mesh(sphere, mat, g, [0, r, z]); m.userData = { size: [w * 0.72, w, 0.05], r, wait: i / n * 0.5 + ring * 0.12 }; petalMesh.push(m); } }); }

  const puddle = prop(turntableGroup);
  { const mat = propMat('#f6c04c', glossy), r = [0.92, 0.3, 0.24, 0.27, 0.2], at = [[0, 0], [0.82, 0.2], [-0.78, 0.36], [0.3, 0.8], [-0.34, -0.74]]; at.forEach(([x, z], i) => mesh(sphere, mat, puddle, [x, 0.012, z], [r[i], 0.028, r[i] * 0.9])); }

  const heartGeo = new THREE.ExtrudeGeometry(heartShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 4, curveSegments: 14 }); heartGeo.center();
  const kisses = prop(characterRoot), kissMat = propMat('#ff4f86', glossy), kissHearts = [0, 1, 2].map(() => mesh(heartGeo, kissMat, kisses));

  const gift = prop(turntableGroup), giftLid = new THREE.Group();
  { const wall = propMat('#ff7d9c', { roughness: 0.6 }), rib = propMat('#fff3d6', { roughness: 0.4 }), W = 1.56, H = 1.08, T = 0.06, box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    [[0, W / 2, W, T], [0, -W / 2, W, T], [W / 2, 0, T, W], [-W / 2, 0, T, W]].forEach(([x, z, w, d]) => { mesh(box(w + T, H, d + (w === T ? 0 : 0)), wall, gift, [x, H / 2, z]); mesh(box(w === T ? T + 0.03 : 0.24, H + 0.004, d === T ? T + 0.03 : 0.24), rib, gift, [x, H / 2, z]); });
    mesh(box(W + 0.18, 0.17, W + 0.18), wall, giftLid); mesh(box(W + 0.2, 0.176, 0.24), rib, giftLid); mesh(box(0.24, 0.178, W + 0.2), rib, giftLid);
    [-1, 1].forEach((s) => { const loop = mesh(new THREE.TorusGeometry(0.17, 0.05, 12, 30), rib, giftLid, [s * 0.17, 0.2, 0], [1, 0.72, 1.5]); loop.rotation.z = s * 0.35; }); mesh(sphere, rib, giftLid, [0, 0.15, 0], [0.09, 0.08, 0.1]); gift.add(giftLid); gift.userData.top = H + 0.06; }

  const cloud = prop(characterRoot), drops = [], arcs = new THREE.Group(), puffs = new THREE.Group();
  { const grey = propMat('#c9d3e2', { roughness: 0.95 }), water = propMat('#6fbcff', glossy); [[0, 0, 0.3], [0.32, -0.05, 0.23], [-0.33, -0.05, 0.24], [0.16, 0.13, 0.25], [-0.15, 0.11, 0.22]].forEach(([x, y, r]) => mesh(sphere, grey, puffs, [x, y, 0], [r, r * 0.86, r * 0.8]));
    for (let i = 0; i < 14; i++) drops.push(mesh(sphere, water, cloud, [((i * 0.618) % 1 - 0.5) * 0.9, 0, 0.35 + (i % 3) * 0.16], [0.018, 0.05, 0.018]));
    ['#ff6b7a', '#ffab4a', '#ffe15a', '#69d08b', '#5cb4ff', '#a98bff'].forEach((c, i) => mesh(new THREE.TorusGeometry(1.36 - i * 0.075, 0.04, 10, 48, Math.PI), propMat(c, { roughness: 0.5 }), arcs));
    arcs.position.set(0, 1.5, -0.62); cloud.add(puffs, arcs); }

  const stars = prop(headModelGroup), starMesh = [];
  { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? 0.05 : 0.11; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 3 }); g.center(); const m = propMat('#ffd84a', Object.assign({ emissive: srgbColor('#ffb300'), emissiveIntensity: 0.35 }, glossy)); for (let i = 0; i < 5; i++) starMesh.push(mesh(g, m, stars)); }

  const gum = prop(faceFeatures), gumBall = mesh(sphere, propMat('#ff8fc0', Object.assign({ transparent: true, opacity: 0.86 }, glossy)), gum), gumBits = [];
  { const at = getFaceSurfacePoint(0, -0.17, 0); gum.position.copy(at.pos); for (let i = 0; i < 6; i++) { const q = getFaceSurfacePoint(Math.cos(i * 1.05) * 0.13, -0.17 + Math.sin(i * 1.05) * 0.075, 0.004); gumBits.push(mesh(sphere, propMat('#ff8fc0', glossy), gum, q.pos.clone().sub(at.pos).toArray(), [0.034, 0.028, 0.012])); } }

  const snot = prop(faceFeatures), snotBall = mesh(sphere, propMat('#bfe6ff', Object.assign({ transparent: true, opacity: 0.72 }, glossy)), snot);
  { snot.position.copy(getFaceSurfacePoint(0.055, -0.085, 0.01).pos); }

  [petals, puddle, kisses, gift, cloud, stars, gum, snot].forEach((g) => castAll(g)); [gumBall, snotBall].forEach((m) => { m.castShadow = false; }); arcs.traverse((m) => { m.castShadow = false; });

  EMOTES.push(
    { id: 'flower', name: '꽃받침', icon: '🌸', duration: 3.8, face: { eyes: 'happy', mouth: 'w' }, sfx: 'purr', props: [petals], mood: 'love',
      speech: '꽃이 피었습니다~ 저예요! 🌸', symbols: { emojis: ['🌸', '✨'], every: 0.6, count: 1 },
      pose(p, t) {
        const out = 1 - smooth(3.3, 3.75, t);
        petalMesh.forEach((m) => { const k = Math.max(0.001, spring(t - 0.15 - m.userData.wait) * out); m.scale.set(m.userData.size[0] * k, m.userData.size[1] * k, m.userData.size[2]); m.position.y = m.userData.r - 0.3 * (1 - Math.min(1, k)); });
        petals.rotation.z = t * 0.25;
        p.arms = { lz: 0.3, rz: -0.3, lx: -1.5, rx: -1.5 }; p.headZ = Math.sin(t * 2.6) * 0.13; p.headX = -0.06; p.rootY = Math.abs(Math.sin(t * 2.6)) * 0.03; p.tail = 1;
      } },
    { id: 'roll', name: '데굴데굴', icon: '🪙', duration: 3.0, face: { eyes: 'happy', mouth: 'open' }, sfx: 'chipSpin',
      speech: '칩이니까 데굴데굴~! 🪙', symbols: { emojis: ['🪙', '✨'], every: 0.4, count: 1 },
      pose(p, t) { const w = Math.sin(t * 18) * 0.12; p.arms = { lz: -1.5 + w, rz: 1.5 + w, lx: -0.1, rx: -0.1 }; p.rootY = 0; p.tail = 1; },
      body(root, t) { // one turn each way around the middle of the body, lifted so the ring never cuts the pedestal
        const a = (smooth(0.35, 1.35, t) - smooth(1.55, 2.55, t)) * Math.PI * 2, lift = 0.62 * (1 - Math.cos(a)) / 2, cy = 1.15;
        root.rotation.z -= a; root.position.x += -Math.sin(a) * cy + (smooth(0.35, 1.35, t) - smooth(1.55, 2.55, t)) * 0.35; root.position.y += cy - Math.cos(a) * cy + lift;
      } },
    { id: 'melt', name: '녹는 중', icon: '🍦', duration: 3.8, face: { eyes: 'flat', mouth: 'w', brows: 'sad' }, sfx: 'sigh', props: [puddle],
      speech: '더워요... 녹아내려요... 🫠', symbols: { emojis: ['💧'], every: 0.8, count: 1 },
      pose(p, t, T) {
        const k = smooth(0.2, 1.9, t) * (1 - smooth(2.95, 3.08, t)), back = t > 3 ? Math.exp(-7 * (t - 3)) * Math.sin((t - 3) * 24) : 0;
        p.squashY = 1 - 0.42 * k + Math.sin(T * 5) * 0.014 * k + back * 0.22; p.squashXZ = 1 + 0.24 * k - back * 0.12;
        puddle.scale.set(0.02 + k * 1.15, 1, 0.02 + k * 1.05); p.headX = 0.12 * k; p.headZ = 0.16 * k; p.arms = { lz: -0.5 * k - 0.1, rz: 0.5 * k + 0.1, lx: 0.1, rx: 0.1 };
        face(p, t, [[0, { eyes: 'flat', mouth: 'w', brows: 'sad' }], [3.0, { eyes: 'surprised', mouth: 'open' }]]); once(t, 3.0, 'back', () => SoundFX.boing());
      } },
    { id: 'kiss', name: '뽀뽀 쪽', icon: '😘', duration: 3.4, face: { eyes: 'normal', mouth: 'w' }, sfx: 'pop', props: [kisses], mood: 'love',
      speech: '받아요~ 쪽! 😘', symbols: { emojis: ['💋', '💗'], every: 0.7, count: 1 },
      pose(p, t) {
        const near = smooth(0.1, 0.5, t) * (1 - smooth(0.75, 1.0, t)), out = smooth(0.75, 1.05, t) * (1 - smooth(2.8, 3.3, t));
        p.arms = { lz: -0.5 - out * 0.7, rz: -0.28 * near + 0.45 * out + 0.2, lx: -0.1, rx: -1.75 * near - 1.35 * out }; p.headX = -0.05 + near * 0.08; p.headZ = out * 0.12; p.rotY = out * -0.12;
        face(p, t, [[0, { eyes: 'closed', mouth: 'w' }], [0.8, { eyes: 'wink', mouth: 'open' }]]);
        kissHearts.forEach((m, i) => { const u = (t - 0.85 - i * 0.38) / 1.5, on = u > 0 && u < 1; m.visible = on; if (on) { m.position.set((i - 1) * 0.38 * u + Math.sin(u * 7 + i) * 0.07, 1.42 + u * 0.35, 0.62 + u * 1.5); m.scale.setScalar(Math.min(1, u * 5) * (0.5 + u * 1.0) * (1 - smooth(0.82, 1, u))); m.rotation.z = Math.sin(u * 9) * 0.25; } });
      } },
    { id: 'surprisebox', name: '깜짝상자', icon: '🎁', duration: 3.9, face: { eyes: 'closed', mouth: 'w' }, sfx: 'pop', props: [gift], mood: 'party',
      speech: '짜잔~! 선물은 바로 저예요! 🎁', symbols: null,
      pose(p, t) {
        const open = 1.35, up = spring((t - open) * 0.95), shut = t < open;
        if (shut) { p.squashY = 0.36; p.squashXZ = 0.72; p.rootY = 0.04; } else { p.squashY = 0.36 + 0.64 * up; p.squashXZ = 0.72 + 0.28 * Math.min(1.04, up); p.rootY = 0.36 * up; }
        const end = smooth(3.55, 3.88, t); p.rootY *= 1 - end;
        const s = smooth(0, 0.16, t) * (1 - end); gift.scale.set(s || 0.001, s || 0.001, s || 0.001); gift.rotation.z = shut && t > 0.45 ? Math.sin(t * 34) * 0.035 : 0;
        const f = Math.max(0, t - open); giftLid.position.set(f * 1.15, gift.userData.top + f * 5.2 - f * f * 7.5, -f * 0.7); giftLid.rotation.z = -f * 5; giftLid.visible = f < 0.95;
        p.arms = shut ? { lz: -0.1, rz: 0.1, lx: 0, rx: 0 } : { lz: -2.05 + Math.sin(t * 13) * 0.18, rz: 2.05 + Math.sin(t * 13) * 0.18, lx: -0.2, rx: -0.2 };
        face(p, t, [[0, { eyes: 'closed', mouth: 'w' }], [open, { eyes: 'happy', mouth: 'open' }]]);
        once(t, open, 'pop', () => { SoundFX.fanfare(); puff(['🎉', '🎊', '💛', '✨'], 9); if (window.GameEffects) { const h = getHeadScreenPos(-0.2); GameEffects.burst(h.x, h.y, 2.6); } });
      } },
    { id: 'raincloud', name: '비 온 뒤', icon: '🌈', duration: 4.4, face: { eyes: 'normal', mouth: 'frown', brows: 'sad' }, sfx: 'sigh', props: [cloud],
      speech: '비가 와도 곧 무지개가 떠요! 🌈', symbols: null,
      pose(p, t, T) {
        const sun = smooth(2.1, 2.7, t), come = spring(t * 1.1), end = 1 - smooth(4.0, 4.35, t);
        puffs.position.set(sun * 1.6, 2.86 + Math.sin(T * 3) * 0.03, 0.15); puffs.scale.setScalar(Math.max(0.001, come * (1 - sun)));
        drops.forEach((m, i) => { const u = (t * 1.5 + i * 0.37) % 1; m.visible = t > 0.4 && t < 2.2; m.position.y = 2.7 - u * 1.9; });
        arcs.visible = sun > 0; arcs.scale.setScalar(Math.max(0.001, spring((t - 2.2) * 0.9) * end));
        p.headX = 0.13 * (1 - sun) - 0.05 * sun; p.rotZ = Math.sin(T * (sun ? 5 : 9)) * (sun ? 0.05 : 0.012); p.arms = sun < 0.5 ? { lz: 0.25, rz: -0.25, lx: -0.9, rx: -0.9 } : { lz: -1.7, rz: 1.7, lx: -0.15, rx: -0.15 }; p.rootY = sun * Math.abs(Math.sin(t * 5)) * 0.06; p.tail = sun;
        face(p, t, [[0, { eyes: 'normal', mouth: 'frown', brows: 'sad' }], [2.3, { eyes: 'happy', mouth: 'open' }]]); once(t, 2.3, 'sun', () => { SoundFX.fanfare(); puff(['✨', '☀️'], 5); });
      } },
    { id: 'dizzy', name: '어질어질', icon: '💫', duration: 3.8, face: { eyes: 'happy', mouth: 'open' }, sfx: 'chipSpin', props: [stars],
      speech: '빙글빙글... 별이 보여요... 💫', symbols: null,
      pose(p, t, T) {
        const d = smooth(1.35, 1.6, t) * (1 - smooth(3.3, 3.7, t)); p.arms = t < 1.4 ? { lz: -1.45, rz: 1.45, lx: 0, rx: 0 } : { lz: -0.5 - Math.sin(T * 4) * 0.2, rz: 0.5 - Math.sin(T * 4) * 0.2, lx: -0.2, rx: -0.2 };
        p.rotZ = Math.sin(T * 4) * 0.13 * d; p.rotX = Math.cos(T * 4) * 0.07 * d; p.headZ = Math.sin(T * 4 + 0.7) * 0.17 * d; p.rootY = 0;
        starMesh.forEach((m, i) => { const a = T * 3.6 + i / 5 * Math.PI * 2; m.position.set(Math.cos(a) * 0.92, 0.93 + Math.sin(a * 2) * 0.05, Math.sin(a) * 0.55); m.rotation.y = -a * 1.5; m.scale.setScalar(Math.max(0.001, d * 1.15)); });
        face(p, t, [[0, { eyes: 'happy', mouth: 'open' }], [1.4, { eyes: 'squish', mouth: 'open' }]]);
      },
      body(root, t) { root.rotation.y += smooth(0.1, 1.45, t) * Math.PI * 6; } },
    { id: 'sneeze', name: '에취', icon: '🤧', duration: 3.4, face: { eyes: 'closed', mouth: 'open' }, sfx: 'pop',
      speech: '에... 에... 에취!! 🤧', symbols: null,
      pose(p, t) {
        const wind = smooth(0.1, 1.45, t) * (t < 1.55 ? 1 : 0), jerk = t < 1.55 ? Math.pow(Math.sin(clamp01(t / 1.45) * Math.PI * 3), 2) * 0.35 : 0, hit = t < 1.55 ? 0 : Math.exp(-4 * (t - 1.55));
        p.headX = -0.24 * wind + 0.08 * jerk + 0.5 * hit; p.rotX = -0.14 * wind + 0.3 * hit; p.offZ = -0.22 * hit; p.squashY = 1 + 0.06 * wind - 0.16 * hit; p.squashXZ = 1 - 0.03 * wind + 0.08 * hit; p.rootY = 0;
        p.arms = t < 1.55 ? { lz: -0.35, rz: 0.35, lx: -0.5, rx: -0.5 } : { lz: 0.2 * (1 - hit) - 1.2 * hit, rz: -0.2 * (1 - hit) + 1.2 * hit, lx: -1.1 + hit, rx: -1.1 + hit };
        face(p, t, [[0, { eyes: 'closed', mouth: 'open' }], [1.55, { eyes: 'squish', mouth: 'open' }], [2.35, { eyes: 'normal', mouth: 'w', brows: 'sad' }]]);
        once(t, 1.55, 'choo', () => { SoundFX.surprise(); puff(['💨', '💨', '💦', '✨'], 8); if (window.GameEffects) GameEffects.shake(0.45); });
      } },
    { id: 'gum', name: '풍선껌', icon: '🫧', duration: 3.9, face: { eyes: 'normal', mouth: 'w' }, sfx: 'pop', props: [gum],
      speech: '후우우... 터질 것 같아요! 🫧', symbols: null,
      pose(p, t, T) {
        const u = smooth(0.3, 2.35, t), popped = t > 2.45, r = 0.035 + 0.3 * u * (1 + Math.sin(T * 7) * 0.03); gumBall.visible = !popped; gumBall.scale.setScalar(r); gumBall.position.set(0, -0.02 * u, r * 0.94 + 0.01);
        gumBits.forEach((m) => { m.visible = popped && t < 3.6; });
        p.headX = -0.1 * u * (popped ? 0 : 1); p.arms = popped ? { lz: -0.9, rz: 0.9, lx: -0.2, rx: -0.2 } : { lz: 0.12, rz: -0.12, lx: -0.55, rx: -0.55 }; p.squashY = popped ? 1 : 1 + 0.03 * u; p.rotZ = popped ? 0 : Math.sin(T * 3) * 0.03;
        face(p, t, [[0, { eyes: 'normal', mouth: 'open' }], [1.5, { eyes: 'squish', mouth: 'open' }], [2.45, { eyes: 'surprised', mouth: 'open' }], [3.1, { eyes: 'happy', mouth: 'open' }]]);
        once(t, 2.45, 'pop', () => { SoundFX.pop(); puff(['💥', '🫧', '✨'], 6); });
      } },
    { id: 'sleep', name: '쿨쿨', icon: '😴', duration: 4.4, face: { eyes: 'closed', mouth: 'w' }, sfx: 'sigh', props: [snot],
      speech: '드르렁... 쿨... 앗, 안 잤어요! 😴', symbols: { emojis: ['💤'], every: 0.8, count: 1 },
      pose(p, t) {
        const awake = t > 3.2, br = (1 - Math.cos(t * Math.PI * 2 / 1.3)) / 2, r = 0.03 + br * 0.105 + smooth(2.3, 3.2, t) * 0.05; snotBall.visible = !awake; snotBall.scale.setScalar(r); snotBall.position.set(r * 0.35, -r * 0.45, r * 0.85);
        const nod = awake ? 0 : smooth(0, 0.6, t) * (0.12 + 0.14 * smooth(1.6, 3.1, t)) + br * 0.05; p.headX = nod; p.headZ = awake ? 0 : 0.17 * smooth(0, 0.8, t); p.rotX = nod * 0.35; p.squashY = 1 + br * 0.02; p.squashXZ = 1 - br * 0.012;
        const jump = awake ? Math.max(0, Math.sin((t - 3.2) * 10)) * Math.exp(-3 * (t - 3.2)) : 0; p.rootY = jump * 0.22; p.arms = awake ? { lz: -1.1, rz: 1.1, lx: -0.2, rx: -0.2 } : { lz: 0.24, rz: -0.24, lx: -0.6, rx: -0.6 };
        face(p, t, [[0, { eyes: 'closed', mouth: 'w' }], [3.2, { eyes: 'surprised', mouth: 'open' }], [3.9, { eyes: 'happy', mouth: 'w' }]]);
        once(t, 3.2, 'up', () => { SoundFX.surprise(); puff(['❗', '💦'], 3); });
      } }
  );
  window.EMOTE_KIT = { clamp01, smooth, spring, mesh, prop, face, once, puff, glossy, sphere, heartGeo }; // for classic-emotes.js
  renderEmoteGrid();
})();
