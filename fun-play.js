/* Play for the costumes and props of fun-wardrobe.js (user 12-25: "추가하면 재밌을 컨텐츠"). Loaded after play-moves.js.
   FunPlay.frame(dt) runs with the props every frame; press/drag get a finger before Chibion's own touch reactions, so soap bubbles
   can be popped, the xylophone played (sliding too) and the duckling poked. The moves behind the 상호작용 button are hidden emotes
   with `keep`, like those of play-moves.js. All models, tunes and texts are our own. */
window.FunPlay = (() => {
  'use strict';
  const PI = Math.PI, TAU = PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const clamp01 = (v) => Math.min(1, Math.max(0, v)), smooth = (a, b, t) => { const x = clamp01((t - a) / (b - a)); return x * x * (3 - 2 * x); };
  const hill = (a, b, c, d, t) => smooth(a, b, t) * (1 - smooth(c, d, t)), rnd = (a, b) => a + Math.random() * (b - a);
  const { mesh, mix } = PROP_KIT, sph = new THREE.SphereGeometry(1, 24, 16);
  const worn = (id) => { const d = ACC_BY_ID[id]; return accEquipped[d.slot] === id && accessoryWins(d.slot) && d.group.visible && d.group.parent.visible ? d.group : null; };
  const once = (t, at, key, fn) => { const em = state.emote; if (em && t >= at && !em[key]) { em[key] = true; fn(); } };
  const puff = (list, n) => { const h = getHeadScreenPos(0.1); spawnParticles(list, h.x, h.y, n); };
  const moving = (id) => (state.emote && state.emote.def.id === 'move_' + id ? state.emote.t : -1);
  let T = 0;

  // ---------- soap bubbles ----------
  const air = new THREE.Group(), pool = []; turntableGroup.add(air);
  const BUBBLES_MAX = 34, POP = { n: 0, at: 0 };
  const _a = V(), _b = V(), _q = new THREE.Quaternion();
  function blow(from, big, push) {
    let b = pool.find((x) => !x.visible);
    if (!b) { if (pool.length >= BUBBLES_MAX) return; b = new THREE.Mesh(sph, FUN_PROPS.filmMaterial(1)); b.renderOrder = 4; air.add(b); pool.push(b); }
    b.visible = true; b.position.copy(from);
    b.userData = { r: big ? rnd(0.07, 0.17) : rnd(0.045, 0.1), t: 0, life: rnd(5, 9), pop: -1, seed: rnd(0, 9), v: V(rnd(-0.12, 0.2) + push.x, rnd(0.1, 0.25) + push.y, rnd(0, 0.18) + push.z) };
  }
  function popBubble(b, x, y) {
    b.userData.pop = 0; POP.n = T - POP.at < 1.4 ? POP.n + 1 : 0; POP.at = T;
    const f = 620 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, POP.n)] / 12); // a run of pops climbs the scale
    SoundFX.playTone(f, f * 1.9, 0.07, 'sine', 0.09); spawnParticles(['💧', '✨'], x, y, 2); addTouchAffection(5, x, y);
    if (POP.n === 7) { showSpeech('연속으로 톡톡톡! 비눗방울 명사수예요! 🫧', 2200); setFace({ eyes: 'happy', mouth: 'open' }, 1.8); }
  }
  let nextBubble = 0.4;
  function bubbleFrame(dt) {
    const wand = worn('bubbles'), m = moving('bubbles');
    if (wand && !state.clayMode) {
      nextBubble -= dt;
      if (nextBubble <= 0) {
        const hard = m > 0.7 && m < 2.7, few = pool.filter((b) => b.visible).length < 9;
        nextBubble = hard ? 0.09 : rnd(0.8, 1.5);
        if (hard || few) { wand.localToWorld(_a.copy(wand.userData.loop)); turntableGroup.worldToLocal(_a); blow(_a, hard, hard ? V(rnd(-1.5, 0.75), rnd(-0.1, 0.75), rnd(0.15, 0.6)) : V(0, 0, 0)); }
      }
    }
    for (const b of pool) {
      if (!b.visible) continue;
      const u = b.userData; u.t += dt;
      if (u.pop >= 0) { u.pop += dt / 0.14; b.scale.setScalar(u.r * (1 + 0.45 * u.pop)); b.material.uniforms.uA.value = Math.max(0, 1 - u.pop); if (u.pop >= 1) b.visible = false; continue; }
      const slow = Math.exp(-1.1 * dt); u.v.x = u.v.x * slow + Math.sin(T * 0.8 + u.seed) * 0.05 * dt; u.v.z *= slow; u.v.y += (0.17 - u.v.y) * (1 - slow);
      b.position.addScaledVector(u.v, dt); b.position.x += Math.sin(T * 1.7 + u.seed * 3) * 0.05 * dt;
      // the head is solid: bubbles roll off its front instead of vanishing inside it
      const dx = b.position.x, dy = b.position.y - HEAD_BASE_Y, dz = b.position.z; if (Math.hypot(dx, dy) < 0.85 && Math.abs(dz) < 0.6) b.position.z += (dz < -0.2 ? -1 : 1) * dt * 0.9;
      const g = Math.min(1, u.t * 4), w = Math.sin(T * 5 + u.seed * 7) * 0.05 * (1 + 2 * Math.exp(-2 * u.t)); b.scale.set(u.r * g * (1 + w), u.r * g * (1 - w), u.r * g);
      b.material.uniforms.uA.value = 1; if (u.t > u.life || b.position.y > 3.4 || (!wand && u.t > 1)) u.pop = 0;
    }
  }

  // ---------- balloons ----------
  const rArm = new THREE.Euler();
  function balloonFrame() {
    const g = worn('balloons'); if (!g) return;
    const lift = moving('balloons'), pull = lift >= 0 ? hill(0.2, 0.9, 3.0, 3.7, lift) : 0;
    g.quaternion.setFromEuler(rArm.set(rightArmPivot.rotation.x, 0, rightArmPivot.rotation.z)).invert(); // strings stay upright whatever the arm does
    g.userData.list.forEach((b) => {
      const u = b.userData, s = T * 1.1 + u.wait; b.position.set(u.base.x + Math.sin(s) * 0.045 - pull * 0.12, u.base.y + Math.sin(s * 1.6) * 0.025 + pull * 0.08, u.base.z + Math.cos(s * 0.9) * 0.035);
      b.rotation.set(Math.cos(s) * 0.05, 0, -u.base.x * 0.16 + Math.sin(s) * 0.07);
      string(u.line, _a.set(0, 0, 0), _b.set(0, -u.r * 1.3, 0).applyEuler(b.rotation).add(b.position), 0.1 * (1 - pull));
    });
  }
  // a thin string with a little slack, redrawn every frame
  function string(line, p, q, slack) {
    const N = 12, K = 5, R = 0.0055; let P = line.geometry.attributes.position;
    if (!P) {
      const idx = []; for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const a = i * K + k, b = i * K + (k + 1) % K; idx.push(a, b, a + K, b, b + K, a + K); }
      const n = new Float32Array((N + 1) * K * 3); for (let i = 0; i <= N; i++) for (let k = 0; k < K; k++) { n[(i * K + k) * 3] = Math.cos(k / K * TAU); n[(i * K + k) * 3 + 2] = Math.sin(k / K * TAU); }
      line.geometry.setAttribute('position', P = new THREE.BufferAttribute(new Float32Array((N + 1) * K * 3), 3)); line.geometry.setAttribute('normal', new THREE.BufferAttribute(n, 3)); line.geometry.setIndex(idx); line.frustumCulled = false; line.castShadow = false;
    }
    for (let i = 0; i <= N; i++) { const u = i / N, bow = Math.sin(u * PI) * slack, x = p.x + (q.x - p.x) * u * (0.55 + 0.45 * u) + bow * 0.25, y = p.y + (q.y - p.y) * u, z = p.z + (q.z - p.z) * u; for (let k = 0; k < K; k++) P.setXYZ(i * K + k, x + Math.cos(k / K * TAU) * R, y, z + Math.sin(k / K * TAU) * R); }
    P.needsUpdate = true;
  }

  // ---------- xylophone ----------
  const STICK = [0, 1].map((k) => ({ x: k ? 5 : 2, to: k ? 5 : 2, hit: 1 })), _t = V(), _h = V();
  // our own two little tunes: [bar 0..7, time in beats]
  const TUNES = [[[0, 0], [2, 1], [4, 2], [2, 3], [5, 4], [4, 5], [2, 6], [3, 8], [5, 9], [7, 10], [5, 11], [6, 12], [4, 13], [7, 14]], [[7, 0], [5, 1], [4, 2], [2, 3], [3, 4], [4, 5], [5, 6], [4, 8], [2, 9], [1, 10], [3, 11], [2, 12], [0, 13], [0, 14]]];
  let tune = 0;
  function strike(i, quiet) {
    const g = ACC_BY_ID.xylophone.group, f = FUN_PROPS.NOTES[i], k = i < 4 ? 0 : 1, s = STICK[Math.abs(STICK[0].to - i) < Math.abs(STICK[1].to - i) - (k ? 0 : 1) ? 0 : 1];
    s.to = i; s.hit = 0; g.userData.bars[i].userData.hit = 1;
    SoundFX.playTone(f, f, 0.42, 'sine', quiet ? 0.09 : 0.12); SoundFX.playTone(f * 4, f * 4, 0.07, 'triangle', 0.028);
  }
  function xyloFrame(dt) {
    const g = worn('xylophone'); if (!g) return;
    const { bars, mallets, stand } = g.userData;
    bars.forEach((b) => { const u = b.userData; u.hit = Math.max(0, u.hit - dt * 3.2); b.position.y = 0.042 - Math.sin(u.hit * 9) * 0.008 * u.hit; u.m.emissiveIntensity = 0.06 + 0.75 * u.hit; });
    characterRoot.updateMatrixWorld();
    STICK.forEach((s, k) => {
      s.x += (s.to - s.x) * (1 - Math.exp(-26 * dt)); s.hit = Math.min(1, s.hit + dt * 5.5);
      const up = s.hit < 0.16 ? 0.02 : 0.03 + 0.11 * Math.sin(clamp01((s.hit - 0.16) / 0.84) * PI * 0.62); // down on the bar, then back up
      _t.set(-0.36 + s.x * 0.103, 0.075 + up, 0.05).applyEuler(stand.rotation).add(stand.position);
      const arm = k ? rightArmPivot : leftArmPivot, m = mallets[k]; characterRoot.worldToLocal(arm.localToWorld(_h.copy(accArmGroup.position))); g.worldToLocal(characterRoot.localToWorld(_h));
      const d = _h.distanceTo(_t); m.position.copy(_h); m.quaternion.setFromUnitVectors(_a.set(0, -1, 0), _b.copy(_t).sub(_h).normalize()); m.scale.set(1, Math.max(0.6, Math.min(1.7, d / 0.29)), 1);
    });
  }

  // ---------- duckling: lives on the pedestal, not on the body ----------
  const PAL_HOME = { x: -0.6, z: 0.43 }, PAL = { hop: 0, spin: 0, act: null, t: 0, wait: 3, quack: 0, x: PAL_HOME.x, z: PAL_HOME.z, dir: 0.45 };
  const quack = (n = 2) => { PAL.quack = 0.18 * n; for (let i = 0; i < n; i++) { SoundFX.playTone(560, 400, 0.09, 'sawtooth', 0.035, i * 0.17); SoundFX.playTone(1050, 760, 0.08, 'triangle', 0.03, i * 0.17); } };
  const DUCK_LINES = ['꽥꽥! 아기 오리가 인사하네요 🐥', '꽥! 간지럽대요~ 히히', '아기 오리가 신나서 폴짝 뛰었어요!', '꽥꽥~ 같이 놀자고 하는 것 같아요!'];
  function duckFrame(dt) {
    const g = worn('duckling'); if (!g) return;
    const u = g.userData, m = moving('duckling'), walk = m >= 0; PAL.t += dt; PAL.quack = Math.max(0, PAL.quack - dt); PAL.hop = Math.max(0, PAL.hop - dt / 0.5); PAL.spin = Math.max(0, PAL.spin - dt / 0.6);
    let step = 0, dir = PAL.dir, headY = Math.sin(T * 0.8) * 0.25, headX = Math.sin(T * 1.6) * 0.04, flap = 0;
    if (walk) { // once around Chibion
      const k = smooth(0.25, 4.6, m), a0 = Math.atan2(PAL_HOME.x, PAL_HOME.z), a = a0 - TAU * k, R = Math.hypot(PAL_HOME.x, PAL_HOME.z); PAL.x = Math.sin(a) * R; PAL.z = Math.cos(a) * R;
      dir = a - PI / 2; step = hill(0.2, 0.4, 4.4, 4.7, m); headY = 0; flap = step * 0.35; if (m > 4.6) dir = PAL.dir + TAU * Math.round((a - PAL.dir) / TAU);
    } else {
      PAL.x += (PAL_HOME.x - PAL.x) * (1 - Math.exp(-8 * dt)); PAL.z += (PAL_HOME.z - PAL.z) * (1 - Math.exp(-8 * dt));
      PAL.wait -= dt; if (PAL.wait <= 0) { PAL.act = ['peck', 'flap', 'look'][Math.floor(Math.random() * 3)]; PAL.t = 0; PAL.wait = rnd(4, 7); }
      if (PAL.act === 'peck' && PAL.t < 1.3) headX = 0.95 * Math.abs(Math.sin(PAL.t / 1.3 * PI * 3)) * hill(0, 0.2, 1.0, 1.3, PAL.t);
      if (PAL.act === 'flap' && PAL.t < 0.9) flap = hill(0, 0.15, 0.65, 0.9, PAL.t);
      if (PAL.act === 'look' && PAL.t < 1.8) { headX = -0.45 * hill(0, 0.4, 1.3, 1.8, PAL.t); headY = 0.75 * hill(0, 0.4, 1.3, 1.8, PAL.t); } // looks up at Chibion
    }
    const hop = Math.sin(PAL.hop * PI) * 0.2, w = T * 13; if (PAL.hop > 0) flap = Math.max(flap, 0.9);
    g.position.set(PAL.x, hop, PAL.z); g.rotation.y = dir + TAU * smooth(0, 1, PAL.spin);
    u.body.rotation.z = Math.sin(w) * 0.13 * step; u.body.position.y = Math.abs(Math.cos(w)) * 0.012 * step + Math.sin(T * 2.6) * 0.0025; u.feet.forEach((f, i) => { const s = Math.sin(w + i * PI); f.position.z = s * 0.045 * step; f.position.y = Math.max(0, Math.cos(w + i * PI)) * 0.03 * step; });
    u.wings.forEach((x, i) => { x.rotation.z = (i ? 1 : -1) * (0.08 + flap * (0.65 + 0.55 * Math.sin(T * 34))); }); u.tail.rotation.y = Math.sin(T * (step || PAL.act === 'flap' ? 16 : 3)) * 0.2;
    u.head.rotation.set(headX, headY, 0); u.low.rotation.x = 0.2 + (PAL.quack > 0 ? 0.42 * Math.abs(Math.sin(PAL.quack * 17)) : 0);
  }

  // ---------- fingers ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), touchBox = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.16, 0.5), new THREE.MeshBasicMaterial()), duckBall = new THREE.Mesh(sph, touchBox.material);
  let drag = null, lastBar = -1;
  function hitAt(x, y) {
    const r = renderer.domElement.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); ray.setFromCamera(ndc, camera);
    const list = []; pool.forEach((b) => { if (b.visible && b.userData.pop < 0) list.push(b); });
    const xy = worn('xylophone'), duck = worn('duckling');
    if (xy) { touchBox.matrixWorld.copy(xy.userData.stand.matrixWorld); list.push(touchBox); }
    if (duck) { duckBall.matrixWorld.copy(duck.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(0, 0.17, 0)).scale(_a.set(0.2, 0.22, 0.2)); list.push(duckBall); }
    if (!list.length) return null;
    const h = ray.intersectObjects(list, false)[0]; if (!h) return null;
    const own = ray.intersectObjects(interactiveMeshes, false)[0]; if (own && own.distance < h.distance) return null;
    if (h.object === touchBox) { const p = xy.userData.stand.worldToLocal(h.point.clone()); return { kind: 'bar', i: Math.max(0, Math.min(7, Math.round((p.x + 0.36) / 0.103))) }; }
    return h.object === duckBall ? { kind: 'duck' } : { kind: 'bubble', b: h.object };
  }
  function act(h, x, y) {
    if (h.kind === 'bubble') popBubble(h.b, x, y);
    else if (h.kind === 'bar') { if (h.i !== lastBar) { lastBar = h.i; strike(h.i); addTouchAffection(4, x, y); if (state.expression === 'normal') setFace({ eyes: 'happy', mouth: 'w' }, 1.4); if (Math.random() < 0.4) spawnParticles(['🎵', '🎶'], x, y - 20, 1); } }
    else if (h.kind === 'duck' && drag !== 'duck') { PAL.hop = 1; PAL.spin = Math.random() < 0.4 ? 1 : 0; quack(); showSpeech(pickRandom(DUCK_LINES), 2000); spawnParticles(['💛', '🐥'], x, y - 24, 3); addTouchAffection(18, x, y); }
  }
  function press(x, y) {
    drag = null; const b = busy(); if (b) return b;
    if (AR.mode && !turntableGroup.visible) return false;
    const h = hitAt(x, y); if (!h) return false;
    lastBar = -1; act(h, x, y); drag = h.kind; return true;
  }
  function slide(x, y) { if (busy() || !drag || drag === 'duck') return; const h = hitAt(x, y); if (h && h.kind === drag) act(h, x, y); else if (!h) lastBar = -1; }

  // ---------- moves ----------
  const lazy = {};
  function model(key, build) { if (!lazy[key]) { const g = lazy[key] = build(); g.visible = false; g.traverse((m) => { if (m.isMesh) m.castShadow = true; }); turntableGroup.add(g); ALL_PROPS.push(g); } lazy[key].visible = true; return lazy[key]; }
  function move(id, icon, def) {
    EMOTES.push(Object.assign({ id: 'move_' + id, name: '', icon, hidden: true, keep: true, own: [id], affection: 4, symbols: null }, def));
    PLAY_MOVES[id] = { id: 'move_' + id, icon };
  }
  const happy = { eyes: 'happy', mouth: 'open' }, calm = { eyes: 'happy', mouth: 'w' }, wow = { eyes: 'surprised', mouth: 'open' };

  move('bubbles', '🫧', { duration: 3.6, face: { eyes: 'closed', mouth: 'open' }, speech: '후우우~~ 왕창 불어 볼게요! 톡톡 터뜨려요! 🫧',
    pose(p, t) { const k = hill(0.1, 0.6, 2.7, 3.2, t); p.arms = { rz: 0.55 - 0.45 * k, rx: -1.1 - 0.45 * k }; p.headX = 0.08 * k; p.headZ = Math.sin(t * 3) * 0.04; p.squashY = 1 + 0.03 * hill(0, 0.5, 0.7, 1.0, t);
      once(t, 0.7, 'a', () => { SoundFX.playTone(300, 520, 1.6, 'sine', 0.05); state.cheekSwell = 1; }); once(t, 2.8, 'b', () => setFace(happy, 1.2)); } });

  move('balloons', '🎈', { duration: 4.2, face: wow, sfx: 'pop', speech: '어, 어…? 몸이 떠올라요~! 🎈',
    pose(p, t) { const k = hill(0.4, 1.5, 2.6, 3.6, t); p.arms = { rz: 1.0 + 0.35 * k, rx: -0.3, lz: -0.5 - 0.35 * k + Math.sin(t * 9) * 0.12 * k, lx: 0.06 }; p.rootY = 0.42 * k + Math.sin(t * 3) * 0.03 * k; p.rotZ = -0.09 * k + Math.sin(t * 2.4) * 0.05 * k; p.squashY = 1 + 0.035 * k - 0.05 * hill(3.55, 3.68, 3.75, 3.95, t); p.tail = k > 0.2 ? 1 : 0;
      once(t, 0.4, 'a', () => SoundFX.playTone(260, 720, 1.2, 'sine', 0.06)); once(t, 1.6, 'b', () => setFace(happy, 3)); once(t, 2.7, 'c', () => SoundFX.playTone(700, 300, 0.9, 'sine', 0.05)); once(t, 3.6, 'd', () => { SoundFX.boing(); puff(['☁️', '🎈'], 4); }); } });

  move('xylophone', '🎶', { duration: 5.4, face: calm, speech: '제가 만든 노래예요. 들어 보세요~ 🎶', symbols: { emojis: ['🎵', '🎶'], every: 0.55, count: 1 },
    pose(p, t) { const em = state.emote, N = TUNES[tune % 2], beat = 0.3; em.i = em.i || 0; while (em.i < N.length && t >= 0.4 + N[em.i][1] * beat) strike(N[em.i++][0], true); p.headZ = Math.sin(t * PI / beat / 2) * 0.09; p.rotZ = -Math.sin(t * PI / beat / 2) * 0.03; p.rootY = Math.abs(Math.sin(t * PI / beat / 2)) * 0.018;
      once(t, 4.8, 'z', () => { setFace(happy, 1); puff(['👏', '✨'], 5); }); }, end() { tune++; } });

  move('duckling', '🐥', { duration: 5.0, face: calm, speech: '아기 오리야, 한 바퀴 산책하자! 꽥꽥~ 🐥',
    pose(p, t) { const a = Math.atan2(PAL.x, PAL.z), front = Math.cos(a) > -0.2; p.headY = front ? a * 0.32 : 0; p.headX = front ? 0.1 : 0; p.arms = { lz: -0.75 - Math.sin(t * 6) * 0.15, rz: 0.75 + Math.sin(t * 6) * 0.15 }; p.rootY = Math.abs(Math.sin(t * 6)) * 0.02; for (let i = 0; i < 4; i++) once(t, 0.3 + i * 1.15, 'q' + i, () => quack(i === 3 ? 3 : 1)); once(t, 4.5, 'z', () => { PAL.hop = 1; setFace(happy, 1); puff(['💛', '🐥'], 4); }); } });

  move('f_bee', '🐝', { duration: 4.4, face: happy, speech: '부웅~ 꽃밭 순찰 다녀올게요! 🐝', symbols: { emojis: ['🌼', '🌸'], every: 0.5, count: 1 },
    pose(p, t) { const k = hill(0.15, 0.8, 3.5, 4.2, t), a = (t - 0.5) * 2.1; COS_BY_ID.f_bee.buzz = k; p.rootY = 0.3 * k + Math.sin(t * 7) * 0.02 * k; p.offX = Math.sin(a) * 0.26 * k; p.offZ = Math.sin(a * 2) * 0.12 * k; p.rotZ = -Math.cos(a) * 0.13 * k; p.rotY = Math.cos(a) * 0.4 * k; p.arms = { lz: -0.8 }; p.tail = 1;
      once(t, 0.15, 'a', () => { SoundFX.playTone(170, 235, 1.6, 'sawtooth', 0.022); SoundFX.playTone(235, 190, 1.9, 'sawtooth', 0.02, 1.6); }); }, end() { COS_BY_ID.f_bee.buzz = 0; } });

  move('f_astro', '🚀', { duration: 5.2, face: { eyes: 'normal', mouth: 'w' }, speech: '3, 2, 1… 발사! 🚀',
    pose(p, t) { const up = smooth(1.2, 2.1, t) * (1 - smooth(3.7, 4.8, t)), shake = hill(0.5, 0.9, 1.3, 1.9, t); COS_BY_ID.f_astro.jet = Math.max(hill(0.6, 1.1, 2.0, 2.5, t), 0.55 * hill(3.6, 3.9, 4.6, 4.85, t));
      p.rootY = 0.62 * up + Math.sin(t * 2.2) * 0.03 * up; p.offX = Math.sin(t * 70) * 0.008 * shake; p.squashY = 1 - 0.07 * hill(0.3, 1.0, 1.15, 1.35, t) + 0.05 * hill(1.15, 1.3, 1.6, 2.0, t) - 0.05 * hill(4.7, 4.82, 4.9, 5.1, t); const fl = hill(1.9, 2.4, 3.5, 3.9, t); p.rotZ = Math.sin((t - 1.9) * 1.7) * 0.2 * fl; p.headZ = -Math.sin((t - 1.9) * 1.7) * 0.12 * fl; p.arms = { lz: -0.48 - 0.7 * fl - Math.sin(t * 2) * 0.12 * fl, rz: 0.48 + 0.7 * fl + Math.sin(t * 2.3) * 0.12 * fl, lx: 0.06, rx: 0.06 };
      [0, 1, 2].forEach((i) => once(t, 0.1 + i * 0.32, 'n' + i, () => SoundFX.playTone(520, 520, 0.09, 'square', 0.03))); once(t, 1.15, 'go', () => { SoundFX.playTone(90, 320, 1.1, 'sawtooth', 0.05); SoundFX.playTone(1040, 1040, 0.25, 'square', 0.03); }); once(t, 2.0, 'w', () => { setFace(happy, 2.4); puff(['⭐', '🪐', '✨'], 7); showSpeech('와아~ 우주에서는 몸이 둥둥 떠요! 🪐', 2200); }); once(t, 4.75, 'l', () => SoundFX.boing()); }, end() { COS_BY_ID.f_astro.jet = 0; } });

  // a cake that stacks itself
  move('f_chef', '🎂', { duration: 4.4, face: calm, speech: '반죽하고, 굽고, 쌓으면… 🎂',
    pose(p, t) {
      const g = model('cake', () => { const G = new THREE.Group(), cream = accMat('#fffaf0', 0.45), soft = { envMapIntensity: 0.55 };
        [[0.225, 0.15, '#ffb3c6'], [0.165, 0.13, '#fff1c9'], [0.11, 0.11, '#bfe8d4']].forEach(([r, h, c], i) => { const L = new THREE.Group(), pts = [[0.001, 0], [r - 0.012, 0], [r, 0.012], [r, h - 0.03], [r - 0.028, h], [0.001, h]].map((q) => new THREE.Vector2(...q)); L.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 44), accMat(c, 0.5, 0, soft)));
          const n = 9 - i * 2; for (let k = 0; k < n; k++) { const a = k / n * TAU, l = 0.03 + ((k * 7) % 5) * 0.009; L.add(mesh(sph, cream, [Math.sin(a) * (r - 0.004), h - 0.016 - l * 0.5, Math.cos(a) * (r - 0.004)], null, [0.03 * (1 - i * 0.12), l, 0.018])); } L.add(mesh(new THREE.TorusGeometry(r - 0.022, 0.022, 12, 40), cream, [0, h - 0.006, 0], [PI / 2, 0, 0]));
          for (let k = 0; k < 12 - i * 3; k++) { const a = k / (12 - i * 3) * TAU + 0.2; L.add(mesh(sph, accMat(['#ff6f91', '#ffd166', '#5bc0eb', '#9b7cf0'][k % 4], 0.3), [Math.sin(a) * (r + 0.001), 0.028, Math.cos(a) * (r + 0.001)], null, [0.0125, 0.0125, 0.0125])); } L.userData.y = [0, 0.15, 0.28][i]; G.add(L); });
        const B = berry(0.052); B.userData.y = 0.4; G.add(B); const plate = mesh(new THREE.CylinderGeometry(0.27, 0.24, 0.02, 48), accMat('#ffffff', 0.2, 0.05), [0, 0.01, 0]); G.add(plate); G.position.set(0.56, 0.002, 0.46); return G; });
      const out = 1 - smooth(4.05, 4.35, t); g.scale.setScalar(Math.max(0.01, smooth(0.15, 0.4, t) * out));
      g.children.slice(0, 4).forEach((L, i) => { const q = t - 0.45 - i * 0.5, f = clamp01(q / 0.26), b = q - 0.26; L.visible = q > 0; L.position.y = 0.02 + L.userData.y + (1 - f * f) * 0.8; const s = b > 0 ? Math.sin(b * 20) * 0.16 * Math.exp(-7 * b) : 0; L.scale.set(1 + s, 1 - s, 1 + s); once(t, 0.71 + i * 0.5, 'k' + i, () => { const f0 = [330, 415, 494, 660][i]; SoundFX.playTone(f0 * 0.6, f0, 0.12, 'triangle', 0.1); }); });
      const da = t > 2.3 ? smooth(2.3, 2.6, t) : 0; p.arms = { lz: -0.4 - 0.75 * da + (1 - da) * Math.sin(t * 12) * 0.18, lx: -0.7 * (1 - da), rz: 0.4 + 0.75 * da - (1 - da) * Math.sin(t * 12) * 0.18, rx: -0.7 * (1 - da) }; p.headY = 0.16 * (1 - da); p.rootY = da * Math.abs(Math.sin((t - 2.3) * 7)) * 0.07 * (1 - smooth(3.4, 3.8, t));
      once(t, 2.3, 'a', () => { setFace(happy, 2.2); showSpeech('짠! 3단 딸기 케이크 완성이에요~ 🍓', 2000); tone3(); puff(['✨', '🍓', '💗'], 7); });
    } });
  const tone3 = () => [523, 659, 784, 1047].forEach((f, i) => SoundFX.playTone(f, f, 0.16, 'triangle', 0.07, i * 0.08));

  // strawberry shower
  function berry(r) {
    const g = new THREE.Group(), pts = []; for (let i = 0; i <= 18; i++) { const u = i / 18, y = -1.25 + u * 2.15; pts.push(new THREE.Vector2(Math.max(0.001, Math.pow(Math.sin(PI * Math.pow(u, 0.72)), 0.72)) * 0.95, y)); }
    g.add(mesh(new THREE.LatheGeometry(pts, 26), accMat('#ee3048', 0.28, 0, { envMapIntensity: 0.7 }), null, null, [r, r, r]));
    for (let i = 0; i < 26; i++) { const u = 0.2 + 0.62 * (i / 26), a = i * 2.4, R = Math.pow(Math.sin(PI * Math.pow(u, 0.72)), 0.72) * 0.96; g.add(mesh(sph, berry.seed, [Math.sin(a) * R * r, (-1.25 + u * 2.15) * r, Math.cos(a) * R * r], null, [0.055 * r, 0.09 * r, 0.055 * r])); }
    for (let i = 0; i < 6; i++) { const l = mesh(sph, berry.leaf, [0, 0, 0.42 * r], [0.25, 0, 0], [0.2 * r, 0.05 * r, 0.46 * r]), h = new THREE.Group(); h.add(l); h.rotation.y = i / 6 * TAU; h.position.y = 0.88 * r; g.add(h); }
    g.add(mesh(new THREE.CylinderGeometry(0.06 * r, 0.08 * r, 0.45 * r, 8), berry.leaf, [0, 1.12 * r, 0])); return g;
  }
  berry.seed = accMat('#ffe08a', 0.4); berry.leaf = accMat('#58b34b', 0.5);
  move('f_berry', '🍓', { duration: 4.4, face: happy, sfx: 'chipSpin', speech: '딸기 비가 내려요~ 새콤달콤 풍년이에요! 🍓', symbols: { emojis: ['🍓', '💗'], every: 0.6, count: 1 },
    pose(p, t) {
      const g = model('berries', () => { const G = new THREE.Group(); for (let i = 0; i < 13; i++) { const b = berry(0.062 + (i % 3) * 0.012), a = i * 2.4 + 0.5; b.userData = { x: Math.sin(a) * (0.66 + (i % 2) * 0.12), z: Math.cos(a) * (0.66 + (i % 2) * 0.12), at: 0.1 + i * 0.16, s: i }; G.add(b); } return G; });
      const out = 1 - smooth(3.9, 4.3, t);
      g.children.forEach((b) => { const u = b.userData, q = t - u.at, r = 0.08; b.visible = q > 0; let y; if (q < 0.62) y = 2.9 * (1 - (q / 0.62) ** 2); else { const v = q - 0.62; y = v < 0.4 ? 0.36 * Math.sin(v / 0.4 * PI) : v < 0.62 ? 0.1 * Math.sin((v - 0.4) / 0.22 * PI) : 0; } b.position.set(u.x, y + r, u.z); b.rotation.set(q < 1.24 ? q * 5 + u.s : 6.2 + u.s, u.s, 0.4); b.scale.setScalar(Math.max(0.01, out)); if (u.s % 3 === 0) once(t, u.at + 0.62, 'b' + u.s, () => SoundFX.playTone(420 + u.s * 40, 260 + u.s * 30, 0.08, 'sine', 0.06)); });
      p.arms = { lz: -1.05 - Math.sin(t * 7) * 0.15, rz: 1.05 + Math.sin(t * 7) * 0.15, lx: -0.2, rx: -0.2 }; p.rootY = Math.abs(Math.sin(t * 5)) * 0.06; p.headZ = Math.sin(t * 5) * 0.08; p.tail = 1;
    }, body(r, t) { r.rotation.y += TAU * smooth(1.4, 2.6, t); } });

  // ---------- every frame ----------
  const hooks = []; // snack time and the photo booth step here too
  let busy = () => false;
  function frame(dt) {
    T += dt; FUN_PROPS.FILM_TIME.value = T;
    bubbleFrame(dt); balloonFrame(); xyloFrame(dt); duckFrame(dt);
    air.visible = accBodyGroup.visible;
    hooks.forEach((f) => f(dt, T));
  }
  void _q; void mix;
  updateItemActionButton();
  return { frame, press, slide, hooks, berry, setBusy(f) { busy = f; }, pool, PAL, strike };
})();
