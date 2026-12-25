/* The first 13 emotes, refined (user 12-25: "기존 감정표현들도 다듬을 게 있으면 세련되고 깔끔하게"). Loaded after new-emotes.js.
   Names, lines, sounds and lengths stay in index.html; this file gives each one a start, a peak and an ending instead of one
   loop, and better models. The old poses in index.html are replaced at load. */
(() => {
  'use strict';
  const { clamp01, smooth, spring, mesh, prop, face, once, puff, glossy, sphere, heartGeo } = window.EMOTE_KIT;
  const satin = { roughness: 0.38, envMapIntensity: 0.32 }; // `glossy` washed red and gold out to pink under the studio light
  const TAU = Math.PI * 2, hop = (t, at, len, h) => { const u = (t - at) / len; return u > 0 && u < 1 ? Math.sin(u * Math.PI) * h : 0; };
  const refine = (id, change) => Object.assign(EMOTES.find((e) => e.id === id), change);
  const empty = (g) => { while (g.children.length) g.remove(g.children[0]); };

  // ---- models ----
  // pom-poms: glossy strands in red and gold with a handle (they were yellow balls like popcorn)
  { const strand = new THREE.ConeGeometry(0.0105, 0.15, 5); strand.translate(0, 0.075, 0);
    const mats = [propMat('#e8203f', satin), propMat('#ffc21f', satin), propMat('#e8203f', satin)], grip = propMat('#fff6df', { roughness: 0.4 }), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), N = 110;
    [propPompomL, propPompomR].forEach((g) => {
      empty(g); mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.1, 12), grip, g, [0, 0.05, 0]);
      mats.forEach((mat, k) => { const inst = new THREE.InstancedMesh(strand, mat, N); inst.frustumCulled = false;
        for (let i = 0; i < N; i++) { const j = i * 3 + k, y = 1 - 2 * (j + 0.5) / (N * 3), a = j * 2.399963, r = Math.sqrt(1 - y * y), s = 0.86 + ((j * 0.618) % 1) * 0.26; d.set(Math.cos(a) * r, y, Math.sin(a) * r); m4.compose(d.clone().multiplyScalar(0.012), q.setFromUnitVectors(up, d), one.clone().multiplyScalar(s)); inst.setMatrixAt(i, m4); }
        inst.castShadow = true; g.add(inst); });
    }); }

  // the wall of 빼꼼 becomes a casino curtain with folds, a gold hem and a rail
  { const W = 1.25, H = 2.9, geo = new THREE.PlaneGeometry(W, H, 90, 24), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), low = 0.5 - y / H; p.setZ(i, Math.sin((x / W + 0.5) * TAU * 6) * (0.026 + 0.026 * low) + Math.sin(x * 9 + 1) * 0.012 * low); p.setX(i, x * (0.95 + 0.05 * low)); }
    geo.computeVertexNormals(); propWall.geometry.dispose(); propWall.geometry = geo; propWall.material = propMat('#c22740', { roughness: 0.62, side: THREE.DoubleSide });
    const gold = propMat('#f0c152', { roughness: 0.25, metalness: 0.55, envMapIntensity: 0.9 }), hem = new THREE.PlaneGeometry(W, 0.09, 90, 1), hp = hem.attributes.position;
    for (let i = 0; i < hp.count; i++) { const x = hp.getX(i); hp.setZ(i, Math.sin((x / W + 0.5) * TAU * 6) * 0.052 + Math.sin(x * 9 + 1) * 0.012 + 0.006); } hem.computeVertexNormals();
    const hemMat = gold.clone(); hemMat.side = THREE.DoubleSide; mesh(hem, hemMat, propWall, [0, -H / 2 + 0.12, 0]);
    const rail = mesh(new THREE.CylinderGeometry(0.028, 0.028, W + 0.12, 16), gold, propWall, [0, H / 2, 0]); rail.rotation.z = Math.PI / 2; [-1, 1].forEach((s) => mesh(sphere, gold, propWall, [s * (W / 2 + 0.08), H / 2, 0], [0.055, 0.055, 0.055])); castAll(propWall); }

  propHeart.material = propMat('#ee1c44', Object.assign({ emissive: srgbColor('#ff1f3d'), emissiveIntensity: 0.1 }, satin));
  const littleHearts = prop(characterRoot), littleMesh = [0, 1, 2, 3, 4, 5].map((i) => mesh(heartGeo, propMat(i % 2 ? '#ff5f92' : '#f02a5c', satin), littleHearts));

  const drop = new THREE.LatheGeometry(Array.from({ length: 17 }, (_, i) => { const u = i / 16; return new THREE.Vector2(Math.sin(u * Math.PI) * (1 - u * 0.62) * 0.95, u * 2.3 - 0.9); }), 20);
  const tear = propMat('#8fd2ff', Object.assign({ emissive: srgbColor('#4aa8ff'), emissiveIntensity: 0.22 }, glossy)); propTears.forEach((m) => { m.geometry = drop; m.material = tear; });
  const fountain = prop(faceFeatures), fountainMesh = Array.from({ length: 12 }, (_, i) => { const m = mesh(drop, tear, fountain); m.userData.eye = getFaceSurfacePoint((i % 2 ? 1 : -1) * 0.2, -0.05, 0.03).pos; return m; });

  const bolts = prop(headModelGroup), boltMesh = [];
  { const s = new THREE.Shape(); [[0.03, 0.2], [-0.1, -0.02], [-0.015, -0.02], [-0.05, -0.2], [0.1, 0.05], [0.015, 0.05], [0.09, 0.2]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 3 }); g.center(); const m = propMat('#ffd338', Object.assign({ emissive: srgbColor('#ffae00'), emissiveIntensity: 0.25 }, satin)); [-0.62, 0, 0.62].forEach((a) => { const b = mesh(g, m, bolts); b.userData.a = a; boltMesh.push(b); }); }

  const question = prop(headModelGroup), questionHook = new THREE.Group();
  { const pts = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * 0.95 - i / 14 * Math.PI * 1.32; pts.push(new THREE.Vector3(Math.cos(a) * 0.12, 0.13 + Math.sin(a) * 0.12, 0)); } pts.push(new THREE.Vector3(0.005, -0.03, 0), new THREE.Vector3(0, -0.08, 0));
    const m = propMat('#f2432f', satin); mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.036, 14), m, questionHook); [pts[0], pts[pts.length - 1]].forEach((p) => mesh(sphere, m, questionHook, p.toArray(), [0.036, 0.036, 0.036])); mesh(sphere, m, questionHook, [0, -0.18, 0], [0.045, 0.045, 0.045]); question.add(questionHook); }

  // the soul: a small see-through Chibion ghost with a tail that leads back to the mouth
  const soul = prop(headModelGroup), ghost = new THREE.Group();
  { const m = propMat('#f4f8ff', { roughness: 0.3, transparent: true, opacity: 0.86, emissive: srgbColor('#a9c8ff'), emissiveIntensity: 0.3 }), ink = propMat('#3c4664', { roughness: 0.5 }), blush = propMat('#ffb3c6', { roughness: 0.8 });
    const body = new THREE.LatheGeometry([[0, -0.36], [0.02, -0.33], [0.05, -0.27], [0.1, -0.18], [0.16, -0.07], [0.195, 0.05], [0.19, 0.14], [0.15, 0.22], [0.08, 0.27], [0, 0.285]].map(([x, y]) => new THREE.Vector2(x, y)), 32), p = body.attributes.position;
    for (let i = 0; i < p.count; i++) { const low = Math.max(0, -p.getY(i) - 0.05); p.setX(i, p.getX(i) + Math.sin(low * 16) * low * 0.42); } body.computeVertexNormals(); mesh(body, m, ghost);
    [-1, 1].forEach((s) => { mesh(sphere, m, ghost, [s * 0.14, 0.235, 0], [0.062, 0.062, 0.045]); mesh(sphere, m, ghost, [s * 0.2, 0.0, 0.05], [0.06, 0.035, 0.035]); mesh(sphere, ink, ghost, [s * 0.066, 0.115, 0.172], [0.015, 0.021, 0.01]); mesh(sphere, blush, ghost, [s * 0.108, 0.07, 0.152], [0.026, 0.016, 0.01]); });
    mesh(sphere, ink, ghost, [0, 0.062, 0.186], [0.016, 0.02, 0.01]); soul.add(ghost); }

  const steam = prop(headModelGroup), steamMesh = Array.from({ length: 12 }, (_, i) => { const m = mesh(sphere, propMat('#ffffff', { roughness: 0.95, transparent: true, opacity: 0.9 }), steam); m.userData.side = i % 2 ? 1 : -1; return m; });
  const smoke = prop(propCake.parent), smokeMesh = [0, 1, 2, 3].map(() => mesh(sphere, propMat('#e9edf5', { roughness: 1, transparent: true, opacity: 0.8 }), smoke));
  [littleHearts, fountain, bolts, question].forEach(castAll);

  // ---- poses ----
  const greetOld = EMOTES.find((e) => e.id === 'hello').pose;
  refine('hello', { pose(p, t, T) { greetOld(p, t, T); p.rootY = hop(t, 0.12, 0.38, 0.13) + hop(t, 0.52, 0.28, 0.05); const land = Math.exp(-9 * Math.abs(t - 0.52)) + Math.exp(-9 * Math.abs(t - 0.82)) * 0.5; p.squashY = 1 - 0.05 * land; p.squashXZ = 1 + 0.03 * land;
    face(p, t, [[0, { eyes: 'happy', mouth: 'open' }], [1.9, { eyes: 'wink', mouth: 'open' }], [2.6, { eyes: 'happy', mouth: 'w' }]]); once(t, 1.9, 'wink', () => puff(['✨'], 2)); } });

  refine('cheer', { pose(p, t) { // left, right, left, right, then a big jump with both up
    const beat = Math.floor(t / 0.4), u = (t % 0.4) / 0.4, k = Math.sin(Math.min(1, u * 1.5) * Math.PI), left = beat % 2 === 0, both = t > 1.6, w = Math.sin(t * 26) * 0.12;
    p.arms = both ? { lz: -1.95 + w, rz: 1.95 + w, lx: -0.5, rx: -0.5 } : { lz: left ? -0.75 - 1.5 * k : -0.75, rz: left ? 0.75 : 0.75 + 1.5 * k, lx: -0.55, rx: -0.55 };
    p.rootY = both ? hop(t, 1.68, 0.5, 0.34) + hop(t, 2.3, 0.4, 0.17) : k * 0.05; p.rotZ = both ? 0 : (left ? 1 : -1) * 0.09 * k; p.headZ = both ? 0 : (left ? 1 : -1) * 0.07 * k;
    p.squashY = 1 + (both ? p.rootY * 0.16 : -0.03 * (1 - k)); p.squashXZ = 1 - (both ? p.rootY * 0.09 : -0.015 * (1 - k)); p.tail = 1; once(t, 1.75, 'top', () => puff(['⭐', '✨', '💛'], 6)); } });

  refine('bow', { pose(p, t) { // one deep bow that waits at the bottom, then a small nod
    const down = smooth(0.25, 0.75, t) * (1 - smooth(1.55, 2.1, t)), nod = hop(t, 2.25, 0.5, 1); p.rotX = 0.42 * down + 0.08 * nod; p.headX = 0.14 * down + 0.13 * nod; p.offZ = -0.12 * down; p.rootY = 0; p.squashY = 1 - 0.03 * down;
    p.arms = { lz: 0.24, rz: -0.24, lx: -0.62, rx: -0.62 }; p.tail = nod; face(p, t, [[0, { eyes: 'happy', mouth: 'w' }], [0.35, { eyes: 'closed', mouth: 'w' }], [1.75, { eyes: 'happy', mouth: 'open' }]]); once(t, 1.8, 'up', () => puff(['💛', '✨'], 3)); } });

  refine('hurry', { pose(p, t) { // runs right, runs back, skids to a stop and pants
    const run = t < 2.05, dir = t < 1.0 ? 1 : -1, s = Math.sin(t * 24), pant = Math.sin((t - 2.05) * 15);
    if (run) { p.rotY = dir > 0 ? 0.8 : -0.62; p.rotX = 0.16; p.offX = dir * 0.26; p.rotZ = -dir * 0.05; p.rootY = Math.abs(s) * 0.1; p.squashY = 1 + (Math.abs(s) - 0.5) * 0.07; p.squashXZ = 1 - (Math.abs(s) - 0.5) * 0.04; p.arms = { lz: -0.5, rz: 0.5, lx: s * 1.05, rx: -s * 1.05 }; }
    else { p.rootY = 0; p.rotX = 0.13; p.headX = 0.08 + pant * 0.04; p.squashY = 0.965 + pant * 0.028; p.squashXZ = 1.02 - pant * 0.016; p.arms = { lz: 0.12, rz: -0.12, lx: -0.5, rx: -0.5 }; }
    p.tail = 1; face(p, t, [[0, { eyes: 'squish', mouth: 'open' }], [2.05, { eyes: 'normal', mouth: 'open', brows: 'sad' }]]); once(t, 1.0, 'turn', () => puff(['💨'], 3)); once(t, 2.05, 'stop', () => puff(['💨', '💦'], 5)); } });

  refine('love', { props: [propHeart, littleHearts], pose(p, t) { // the heart grows, beats twice like a real one, then sends small hearts around
    const b = (t % 0.85) / 0.85, beat = t < 0.5 ? 0 : Math.exp(-14 * b) * 0.17 + Math.exp(-14 * Math.abs(b - 0.24)) * 0.1; propHeart.scale.setScalar(1.25 * Math.max(0.05, spring(t * 1.3)) * (1 + beat)); propHeart.rotation.y = Math.sin(t * 2.4) * 0.16;
    p.arms = { lz: 0.18, rz: -0.18, lx: -1.05, rx: -1.05 }; p.headZ = Math.sin(t * 2.4) * 0.15; p.rotZ = Math.sin(t * 2.4) * 0.045; p.rootY = beat * 0.16; p.squashY = 1 + beat * 0.12; p.tail = 1;
    const out = spring((t - 1.3) * 0.8) * (1 - smooth(2.95, 3.35, t)); littleMesh.forEach((m, i) => { const a = i / 6 * TAU + t * 1.3, k = Math.max(0.001, out); m.position.set(Math.cos(a) * 1.0 * k, 1.05 + Math.sin(a * 2) * 0.12 + (i % 2) * 0.22, Math.sin(a) * 0.8 * k); m.rotation.y = Math.sin(t * 3 + i) * 0.5; m.scale.setScalar(k * 0.42); });
    face(p, t, [[0, { eyes: 'happy', mouth: 'open' }], [1.3, { eyes: 'wink', mouth: 'open' }], [2.1, { eyes: 'happy', mouth: 'w' }]]); } });

  refine('shock', { props: [bolts], pose(p, t, T) { // jumps, freezes stiff, then slowly breathes again
    const pop = spring((t - 0.12) * 1.3), stiff = smooth(0.1, 0.25, t) * (1 - smooth(2.1, 2.5, t)), off = smooth(2.3, 2.75, t); p.rootY = hop(t, 0.08, 0.36, 0.24); p.rotZ = Math.sin(T * 52) * 0.02 * stiff * Math.exp(-0.7 * t); p.offZ = -0.16 * stiff; p.headX = -0.09 * stiff + 0.14 * off;
    p.squashY = 1 + 0.07 * stiff - 0.05 * off; p.squashXZ = 1 - 0.04 * stiff + 0.025 * off; p.arms = off > 0.5 ? { lz: -0.12, rz: 0.12, lx: 0.1, rx: 0.1 } : { lz: -1.05, rz: 1.05, lx: -0.45, rx: -0.45 };
    boltMesh.forEach((m, i) => { const k = Math.max(0.001, spring((t - 0.12 - i * 0.07) * 1.3) * (1 - off)), a = m.userData.a, flick = Math.sin(t * 30 + i * 2) > -0.35 ? 1 : 0.86; m.position.set(Math.sin(a) * 1.08, Math.cos(a) * 1.13 - (1 - k) * 0.2, 0.1); m.rotation.z = -a * 0.8; m.scale.setScalar(k * flick * 1.05); });
    face(p, t, [[0, { eyes: 'surprised', mouth: 'open', tint: 'pale' }], [2.35, { eyes: 'normal', mouth: 'frown', brows: 'sad' }]]); } });

  refine('curious', { props: [question], pose(p, t) { // to one side, then the other, then "아!"
    const a = smooth(0, 0.4, t) - 2 * smooth(1.05, 1.45, t) + smooth(2.2, 2.45, t), got = t > 2.3; p.headZ = 0.3 * a; p.rotZ = 0.07 * a; p.headY = -0.12 * a; p.rootY = got ? hop(t, 2.3, 0.35, 0.1) : 0;
    p.arms = got ? { lz: -1.3, rz: 1.3, lx: -0.3, rx: -0.3 } : { lz: 0.25, rz: ARM_BASE_ANGLE, lx: -1.55, rx: 0.06 };
    const k = Math.max(0.001, spring((t - 0.25) * 1.1) * (1 - smooth(2.25, 2.4, t))); questionHook.position.set(-0.55 * a, 1.24 + Math.sin(t * 5) * 0.03, 0.12); questionHook.rotation.set(0, Math.sin(t * 3) * 0.35, -0.22 * a); questionHook.scale.setScalar(k * 1.25);
    face(p, t, [[0, { eyes: 'normal', mouth: 'w' }], [2.3, { eyes: 'happy', mouth: 'open' }]]); once(t, 2.3, 'got', () => { SoundFX.boing(); puff(['💡', '✨'], 3); }); } });

  const mouthAt = getFaceSurfacePoint(0, -0.17, 0.02).pos;
  refine('soul', { props: [soul], symbols: null, pose(p, t, T) { // the soul slips out of the mouth, floats up, and is swallowed back
    const out = smooth(0.35, 1.5, t) * (1 - smooth(2.75, 3.1, t)), back = t > 3.05, k = Math.max(0.001, smooth(0.3, 0.8, t) * (1 - smooth(2.95, 3.12, t)));
    ghost.position.set(mouthAt.x + Math.sin(t * 2.6) * 0.13 * out + 0.52 * out, mouthAt.y + 1.18 * out, mouthAt.z + 0.24 * Math.sin(out * Math.PI) + 0.02); ghost.rotation.set(0, Math.sin(t * 2) * 0.3, -0.12 + Math.sin(t * 2.6) * 0.16); ghost.scale.setScalar(k * (0.5 + 0.85 * out));
    p.rotZ = back ? 0 : Math.sin(T * 1.6) * 0.05; p.headX = back ? 0 : 0.13 * out; p.headZ = back ? 0 : -0.1 * out; p.squashY = 1 - 0.05 * out; p.squashXZ = 1 + 0.025 * out; p.rootY = back ? hop(t, 3.05, 0.4, 0.16) : 0; p.arms = back ? { lz: -1, rz: 1, lx: -0.2, rx: -0.2 } : { lz: -0.18, rz: 0.18, lx: 0.12, rx: 0.12 };
    face(p, t, [[0, { eyes: 'blank', mouth: 'open' }], [3.05, { eyes: 'surprised', mouth: 'open' }]]); once(t, 3.05, 'back', () => { SoundFX.pop(); puff(['❗', '✨'], 3); }); } });

  refine('peek', { pose(p, t, T) { // peeks, hides, peeks again and waves
    const out = smooth(0.25, 0.55, t) * (1 - smooth(1.15, 1.3, t)) + smooth(1.6, 1.95, t), open = 0.12 + 0.88 * smooth(0, 0.22, t) * (1 - smooth(3.15, 3.38, t)), wave = smooth(1.95, 2.15, t); propWall.scale.x = open; propWall.position.x = -0.43 - 0.625 * (1 - open); propWall.rotation.y = Math.sin(T * 1.8) * 0.015;
    p.offX = -0.52 + 0.28 * out; p.rotZ = -0.06 - 0.28 * out + Math.sin(T * 2.2) * 0.025; p.headZ = -0.12 * out; p.arms = { lz: -0.3, rz: 1.25 + wave * (0.55 + Math.sin(t * 15) * 0.32), lx: -0.6, rx: -0.9 + wave * 0.5 };
    face(p, t, [[0, { eyes: 'normal', mouth: 'w' }], [1.15, { eyes: 'surprised', mouth: 'w' }], [1.95, { eyes: 'happy', mouth: 'open' }]]); once(t, 1.95, 'hi', () => { SoundFX.boing(); puff(['💛', '✨'], 3); }); } });

  refine('party', { props: [propCake, smoke], pose(p, t) { // deep breath, blows the candle out, confetti
    const inhale = smooth(0.9, 1.55, t) * (1 - smooth(1.6, 1.75, t)), blow = smooth(1.6, 1.75, t) * (1 - smooth(1.95, 2.15, t)), done = t > 1.8, f = done ? 0.001 : 1 - blow * 0.6; p.arms = { lz: 0.2, rz: -0.2, lx: -0.9, rx: -0.9 };
    flame.scale.set(f, f * (1 + Math.sin(t * 30) * 0.15), f); flame.rotation.x = blow * 0.8; p.headX = -0.13 * inhale + 0.2 * blow; p.squashY = 1 + 0.05 * inhale - 0.03 * blow; p.squashXZ = 1 + 0.02 * inhale; p.rootY = done ? Math.abs(Math.sin((t - 2.1) * 6)) * 0.09 * smooth(2.1, 2.2, t) : Math.abs(Math.sin(t * 5)) * 0.03 * (1 - inhale); p.headZ = done ? Math.sin(t * 6) * 0.08 : 0; p.tail = 1;
    smokeMesh.forEach((m, i) => { const u = (t - 1.8 - i * 0.12) / 0.9, on = u > 0 && u < 1; m.visible = on; if (on) { m.position.set(Math.sin(u * 5 + i) * 0.04, propCake.position.y + 0.47 + u * 0.34, propCake.position.z + 0.02); m.scale.setScalar(0.022 + u * 0.05); m.material.opacity = 0.75 * (1 - u); } });
    face(p, t, [[0, { eyes: 'happy', mouth: 'open' }], [0.95, { eyes: 'closed', mouth: 'open' }], [1.95, { eyes: 'happy', mouth: 'open' }]]);
    once(t, 1.95, 'boom', () => { SoundFX.chipSpin(); puff(['🎉', '🎊', '🎈', '✨'], 9); if (window.GameEffects) { const h = getHeadScreenPos(-0.1); GameEffects.burst(h.x, h.y, 2.4); } }); } });

  refine('cry', { props: [...propTears, fountain], pose(p, t, T) { // sobs with tears in arcs, wipes them, a brave smile
    const calm = smooth(2.5, 2.8, t), sob = Math.pow(Math.max(0, Math.sin(t * 9.5)), 2) * (1 - calm); p.headX = 0.15 - 0.2 * sob * 0.5 - 0.12 * calm; p.squashY = 1 - 0.035 * sob; p.squashXZ = 1 + 0.02 * sob; p.rootY = 0; p.rotZ = Math.sin(T * 9) * 0.012 * (1 - calm);
    p.arms = calm > 0.5 ? { lz: 0.12 + Math.sin(t * 14) * 0.12, rz: -0.12 - Math.sin(t * 14) * 0.12, lx: -1.85, rx: -1.85 } : { lz: 0.3, rz: -0.3, lx: -1.25, rx: -1.25 };
    propTears.forEach((m, i) => { const ph = (t * 0.85 + i * 0.45) % 1, at = getFaceSurfacePoint(m.userData.side * 0.2, -0.1 - ph * 0.2, 0.016), s = Math.sin(ph * Math.PI) * (1 - calm); m.position.copy(at.pos); m.scale.set(0.038 * s + 0.001, 0.042 * s + 0.001, 0.024 * s + 0.001); });
    fountainMesh.forEach((m, i) => { const u = (t * 1.25 + Math.floor(i / 2) / 6) % 1, s = i % 2 ? 1 : -1, k = calm < 0.5 && t > 0.3 ? Math.sin(Math.min(1, u * 1.4) * Math.PI / 2) * (1 - smooth(0.85, 1, u)) : 0; m.position.set(m.userData.eye.x + s * u * 0.62, m.userData.eye.y + 0.75 * u - 1.45 * u * u, m.userData.eye.z + 0.06 + u * 0.16); m.rotation.z = -s * (Math.atan2(0.62, 0.75 - 2.9 * u)); m.scale.setScalar(0.052 * k + 0.0005); });
    face(p, t, [[0, { eyes: 'squish', mouth: 'frown', brows: 'sad' }], [2.55, { eyes: 'closed', mouth: 'w', brows: 'sad' }], [3.1, { eyes: 'happy', mouth: 'w', brows: 'sad' }]]); } });

  refine('excited', { pose(p, t) { // side steps with a pointing arm, then a jump with a full turn
    const spin = t > 1.75, s = Math.sin(t * 7.2), side = s > 0 ? 1 : -1, k = Math.pow(Math.abs(s), 0.6);
    if (!spin) { p.offX = side * 0.13 * k; p.rotZ = -side * 0.11 * k; p.headZ = side * 0.12 * k; p.rootY = Math.abs(Math.cos(t * 7.2)) * 0.07; p.arms = side > 0 ? { lz: 0.1, rz: 0.6 + 1.55 * k, lx: -0.7, rx: -0.3 } : { lz: -0.6 - 1.55 * k, rz: -0.1, lx: -0.3, rx: -0.7 }; }
    else { p.rootY = hop(t, 1.85, 0.62, 0.42); p.arms = { lz: -2.1, rz: 2.1, lx: -0.2, rx: -0.2 }; const land = t > 2.47 ? Math.exp(-7 * (t - 2.47)) * Math.cos((t - 2.47) * 18) : 0; p.squashY = 1 - 0.1 * land; p.squashXZ = 1 + 0.06 * land; }
    p.tail = 1; face(p, t, [[0, { eyes: 'happy', mouth: 'open' }], [1.75, { eyes: 'squish', mouth: 'open' }], [2.47, { eyes: 'wink', mouth: 'open' }]]); once(t, 2.47, 'land', () => { SoundFX.boing(); puff(['✨', '⭐', '🎵'], 6); }); },
    body(root, t) { root.rotation.y += smooth(1.85, 2.45, t) * TAU; } });

  refine('angry', { props: [steam], pose(p, t, T) { // swells, stamps, lets the steam out, then "흥!" and looks away
    const full = smooth(0.1, 1.5, t) * (1 - smooth(2.25, 2.45, t)), hmph = smooth(2.3, 2.6, t), stamp = t > 0.5 && t < 1.7 ? Math.pow(Math.abs(Math.sin((t - 0.5) * 7.8)), 0.7) : 0; p.rotZ = Math.sin(T * 40) * 0.011 * full + (t < 1.7 ? Math.sin((t - 0.5) * 7.8) * 0.045 * Math.min(1, stamp) : 0); p.rootY = stamp * 0.045;
    p.squashY = 1 - 0.05 * full; p.squashXZ = 1 + 0.055 * full; p.headX = 0.07 * full - 0.13 * hmph; p.headY = 0.42 * hmph; p.rotY = 0.16 * hmph; p.arms = hmph > 0.4 ? { lz: 0.3, rz: -0.3, lx: -0.95, rx: -0.95 } : { lz: -0.62, rz: 0.62, lx: 0.12, rx: 0.12 };
    steamMesh.forEach((m, i) => { const u = (t * 1.5 + Math.floor(i / 2) / 6) % 1, s = m.userData.side, k = smooth(0.7, 1.1, t) * (1 - smooth(2.3, 2.6, t)); m.position.set(s * (0.86 + u * 0.42), 0.62 + u * 0.42 + u * u * 0.18, 0.1); m.scale.setScalar(Math.max(0.0005, (0.035 + u * 0.1) * k)); m.material.opacity = 0.92 * (1 - u * u); });
    face(p, t, [[0, { eyes: 'flat', mouth: 'frown', brows: 'angry', tint: 'angry' }], [2.3, { eyes: 'closed', mouth: 'frown', brows: 'angry' }]]); once(t, 2.3, 'hmph', () => { SoundFX.pop(); puff(['💨'], 3); }); } });
})();
