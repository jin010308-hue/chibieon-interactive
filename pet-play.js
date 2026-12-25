/* Pets on the pedestal and the Cowardly Lion's two friends (user 12-25: more pets; the lion's friends join in; a pet never overlaps).
   Loaded after fun-play.js. A pet has its own idle habits, an answer to a finger and one move behind the 상호작용 button.
   Where it stands is measured, not fixed: SPOT looks at what the costume, vehicle and props put on the pedestal and takes the first
   free place; with no free ring for a lap the pet runs along the front and back again. Models: pets.js. */
window.PetPlay = (() => {
  'use strict';
  const PI = Math.PI, TAU = PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z), { worn, moving, move, model, once, puff, clamp01, smooth, hill, rnd, sph } = FunPlay.kit, { mesh } = PROP_KIT;
  const happy = { eyes: 'happy', mouth: 'open' }, calm = { eyes: 'happy', mouth: 'w' }, tone = (...a) => SoundFX.playTone(...a);
  const ease = (rate, dt) => 1 - Math.exp(-rate * dt), near = (a, b) => b + ((a - b + PI) % TAU + TAU) % TAU - PI; // a, turned to within half a turn of b
  const _v = V(0, 0, 0), _m = new THREE.Matrix4();
  let T = 0;

  // ---------- a free place on the pedestal ----------
  const NEED = 0.2, HOMES = [[-0.82, 0.6], [0.82, 0.6], [-0.58, 0.85], [0.58, 0.85], [-0.4, 0.98], [0.4, 0.98], [-0.2, 1.03], [0.2, 1.03], [0, 1.05]];
  const SPOT = { x: -0.82, z: 0.6, a: 0, span: [0, 0], full: true, key: '', wait: 0, clear: 9 };
  function solids() { // points of everything low on the pedestal except Chibion's own body and the pets
    const pts = [], roots = [cosFloor, cosBody, cosTail].filter((g) => g.visible); ['ride', 'hand', 'back'].forEach((s) => { const g = accEquipped[s] && worn(accEquipped[s]); if (g) roots.push(g); });
    const inv = new THREE.Matrix4().copy(turntableGroup.matrixWorld).invert(), list = [];
    roots.forEach((r) => r.traverseVisible((o) => { if (o.isMesh && o.geometry.attributes.position) list.push(o); }));
    let n = 0; list.forEach((o) => { n += o.geometry.attributes.position.count; });
    const skip = Math.max(1, Math.ceil(n / 40000));
    list.forEach((o) => { const P = o.geometry.attributes.position, k = Math.max(1, Math.min(skip, Math.floor(P.count / 24))); _m.multiplyMatrices(inv, o.matrixWorld); for (let i = 0; i < P.count; i += k) { _v.fromBufferAttribute(P, i).applyMatrix4(_m); if (_v.y > 0.03 && _v.y < 0.52 && Math.hypot(_v.x, _v.z) > 0.3) pts.push(_v.x, _v.z); } });
    return pts;
  }
  function findSpot() {
    turntableGroup.updateMatrixWorld(true); const pts = solids(), room = (x, z) => { let d = 9; for (let i = 0; i < pts.length; i += 2) d = Math.min(d, Math.hypot(pts[i] - x, pts[i + 1] - z)); return d; };
    // between the lion's friends, where it hides neither of them; elsewhere the first free place counts
    const homes = COS.active && COS.active.id === 'ref_lion' ? [[-0.08, 1.02], ...HOMES] : HOMES; let best = null; for (const [x, z] of homes) { const c = room(x, z); if (!best || c > best.c) best = { x, z, c }; if (c >= NEED) { best = { x, z, c }; break; } }
    SPOT.x = best.x; SPOT.z = best.z; SPOT.clear = best.c; SPOT.a = Math.atan2(best.x, best.z); SPOT.r = Math.hypot(best.x, best.z);
    const open = (a) => room(Math.sin(a) * SPOT.r, Math.cos(a) * SPOT.r) >= NEED - 0.015;
    SPOT.full = true; for (let i = 0; i < 24 && SPOT.full; i++) SPOT.full = open(i / 24 * TAU);
    SPOT.span = [1, -1].map((d) => { let q = 0; while (q < 1.5 && open(SPOT.a + d * (q + 0.08))) q += 0.08; return d * q; }); // to the right and to the left along the front
  }
  function watchSpot(dt, id) { // looks again when something on the pedestal changes, and once more after entrances have ended
    const key = [id, COS.active && COS.active.id, cosFloor.visible, accEquipped.ride, accEquipped.hand, accEquipped.back].join(); if (key !== SPOT.key) { SPOT.key = key; SPOT.wait = 2.2; findSpot(); return; }
    if (SPOT.wait > 0 && (SPOT.wait -= dt) <= 0) findSpot();
  }
  // k 0..1: a lap round Chibion, or along the front and back when friends stand in the way
  const route = (k, r = SPOT.r) => { const w = Math.sin(TAU * k), a = SPOT.full ? SPOT.a - TAU * k : SPOT.a + Math.abs(w) * SPOT.span[w > 0 ? 0 : 1]; return [Math.sin(a) * r, Math.cos(a) * r]; };

  // ---------- one pet at a time ----------
  const P = { id: null, x: 0, y: 0, z: 0, dir: 0, step: 0, poke: 9, n: 0, act: null, t: 0, wait: 3, walk: false };
  const inward = () => -SPOT.x * 0.75, spotOf = (g, y = 0.3) => { _v.set(0, y, 0); g.localToWorld(_v).project(camera); const r = renderer.domElement.getBoundingClientRect(); return [r.left + (_v.x + 1) / 2 * r.width, r.top + (1 - _v.y) / 2 * r.height]; };
  const fromHead = (g, v) => { g.userData.head.updateWorldMatrix(true, false); return turntableGroup.worldToLocal(g.userData.head.localToWorld(v)); };
  const sparkle = (list, n = 3) => { const g = P.id && worn(P.id); if (g) spawnParticles(list, ...spotOf(g), n); };
  function follow(k, dt, r) { const p = route(k, r), q = route(Math.min(1, k + 0.012), r), b = route(Math.max(0, k - 0.012), r); P.x = p[0]; P.z = p[1]; const dx = q[0] - b[0], dz = q[1] - b[1]; if (Math.hypot(dx, dz) > 0.004) P.dir = near(P.dir, Math.atan2(dx, dz)) + (Math.atan2(dx, dz) - near(P.dir, Math.atan2(dx, dz))) * ease(16, dt); P.walk = true; }
  function home(dt) { const k = ease(7, dt), h = inward(); P.x += (SPOT.x - P.x) * k; P.z += (SPOT.z - P.z) * k; P.y += -P.y * k; P.dir = near(P.dir, h); P.dir += (h - P.dir) * k; }
  function idle(dt, acts, lo = 4, hi = 7) { P.t += dt; P.wait -= dt; if (P.wait <= 0) { P.act = acts[Math.floor(Math.random() * acts.length)]; P.t = 0; P.wait = rnd(lo, hi); } return (name, a, b, c, d) => (P.act === name ? hill(a, b, c, d, P.t) : 0); }
  const blink = (u, shut) => { const b = (T * 0.31 + 0.2) % 1 < 0.035; u.eye.forEach((e) => { e.open.visible = !(shut || b); e.shut.visible = shut || b; }); };
  const wag = (list, amp, speed, lag, base = 0) => list.forEach((j, i) => { j.rotation.z = (i ? 0 : base) + Math.sin(T * speed - i * lag) * amp; });
  const SNORT = { cat: () => { tone(620, 940, 0.12, 'triangle', 0.05); tone(940, 560, 0.24, 'triangle', 0.05, 0.12); }, purr: () => { for (let i = 0; i < 7; i++) tone(62, 54, 0.09, 'sawtooth', 0.03, i * 0.1); }, bark: (n = 2) => { for (let i = 0; i < n; i++) { tone(430, 210, 0.09, 'sawtooth', 0.045, i * 0.2); tone(760, 420, 0.06, 'square', 0.014, i * 0.2); } },
    squeak: () => { tone(1250, 1700, 0.07, 'sine', 0.05); tone(1500, 1900, 0.06, 'sine', 0.04, 0.1); }, sniff: () => { for (let i = 0; i < 3; i++) tone(1900, 1400, 0.035, 'triangle', 0.03, i * 0.09); }, honk: () => { tone(380, 470, 0.13, 'square', 0.022); tone(470, 330, 0.17, 'square', 0.022, 0.15); }, puff: () => { tone(200, 620, 0.22, 'sawtooth', 0.03); tone(880, 1320, 0.2, 'sine', 0.05, 0.12); }, quack: (n = 2) => { P.quack = 0.18 * n; for (let i = 0; i < n; i++) { tone(560, 400, 0.09, 'sawtooth', 0.035, i * 0.17); tone(1050, 760, 0.08, 'triangle', 0.03, i * 0.17); } } };

  const PETS = {
    duckling: { emoji: ['💛', '🐥'], poke() { P.spin = Math.random() < 0.4 ? 1 : 0; SNORT.quack(); }, lines: ['꽥꽥! 아기 오리가 인사하네요 🐥', '꽥! 간지럽대요~ 히히', '아기 오리가 신나서 폴짝 뛰었어요!', '꽥꽥~ 같이 놀자고 하는 것 같아요!'],
      frame(u, dt, m) {
        P.quack = Math.max(0, (P.quack || 0) - dt); let step = 0, headY = Math.sin(T * 0.8) * 0.25, headX = Math.sin(T * 1.6) * 0.04, flap = 0;
        if (m >= 0) { follow(smooth(0.25, 4.6, m), dt); step = hill(0.2, 0.4, 4.4, 4.7, m); headY = 0; flap = step * 0.35; }
        else { home(dt); const h = idle(dt, ['peck', 'flap', 'look']); headX += 0.95 * Math.abs(Math.sin(P.t / 1.3 * PI * 3)) * h('peck', 0, 0.2, 1.0, 1.3); flap = h('flap', 0, 0.15, 0.65, 0.9); const l = h('look', 0, 0.4, 1.3, 1.8); headX -= 0.45 * l; headY += 0.75 * l; }
        const hop = clamp01(P.poke / 0.5), w = T * 13; P.y = Math.sin(hop * PI) * 0.2; if (hop < 1) flap = Math.max(flap, 0.9); P.turn = P.spin ? TAU * smooth(0, 0.6, P.poke) : 0;
        u.body.rotation.z = Math.sin(w) * 0.13 * step; u.body.position.y = Math.abs(Math.cos(w)) * 0.012 * step + Math.sin(T * 2.6) * 0.0025; u.feet.forEach((f, i) => { const s = Math.sin(w + i * PI); f.position.z = s * 0.045 * step; f.position.y = Math.max(0, Math.cos(w + i * PI)) * 0.03 * step; });
        u.wings.forEach((x, i) => { x.rotation.z = (i ? 1 : -1) * (0.08 + flap * (0.65 + 0.55 * Math.sin(T * 34))); }); u.tail.rotation.y = Math.sin(T * (step || flap ? 16 : 3)) * 0.2;
        blink(u, hop < 1); u.head.rotation.set(headX, headY, 0); u.low.rotation.x = 0.2 + (P.quack > 0 ? 0.42 * Math.abs(Math.sin(P.quack * 17)) : 0);
      } },

    kitten: { emoji: ['💛', '🐾'], poke() { if (P.n % 3 === 2) SNORT.purr(); else SNORT.cat(); }, lines: ['야옹~ 살살 쓰다듬어 달래요 🐱', '골골골… 기분이 좋은가 봐요!', '흥! 하면서도 꼬리는 살랑살랑이에요', '냐앙~ 한 번 더 만져 달라는데요?'],
      frame(u, dt, m) {
        home(dt); const h = idle(dt, ['wash', 'look', 'nap'], 4, 7), wash = h('wash', 0, 0.35, 2.4, 2.8), look = h('look', 0, 0.4, 1.5, 2.0), nap = h('nap', 0, 0.6, 2.8, 3.3), love = hill(0, 0.18, 1.0, 1.5, P.poke);
        let hx = 0.03 + Math.sin(T * 1.5) * 0.03 + 0.22 * wash + 0.3 * nap - 0.42 * look, hy = Math.sin(T * 0.6) * 0.3 * (1 - wash) * (1 - nap) - 0.25 * wash + 0.5 * look, hz = 0.12 * wash + Math.sin(P.poke * 7) * 0.2 * love, up = 0, lift = [0, 0];
        if (wash) lift[0] = wash * (1.9 + Math.sin(T * 9) * 0.22);
        if (m >= 0) { // the butterfly: watch, swipe, leap, and it lands on the nose
          const b = CATCH.at(m), jump = hill(2.0, 2.18, 2.22, 2.5, m); up = jump * 0.34; const dx = b.x - P.x, dz = b.z - P.z; hy = m < 3.0 ? Math.max(-0.9, Math.min(0.9, near(Math.atan2(dx, dz) - P.dir, 0))) : 0; hx = m < 3.0 ? -0.5 : 0.12 * hill(3, 3.2, 4.2, 4.5, m); hz = 0;
          lift = [hill(0.9, 1.05, 1.15, 1.35, m) * 2.3 + jump * 2.4, hill(1.4, 1.55, 1.65, 1.85, m) * 2.3 + jump * 2.4]; }
        P.y = up; u.body.rotation.x = -0.16 * clamp01(up * 6); u.head.rotation.set(hx, hy, hz); u.paws.forEach((p, i) => { p.rotation.x = -lift[i]; });
        u.body.scale.set(1 + 0.012 * Math.sin(T * 2.2), 1 - 0.07 * love + 0.01 * Math.sin(T * 2.2), 1); u.ears.forEach((e, i) => { e.rotation.z = (i ? -1 : 1) * (0.36 + 0.25 * love + 0.2 * Math.max(0, Math.sin(T * 0.9 + i) - 0.93) * 10); });
        wag(u.tail, 0.17 + 0.1 * love, m >= 0 ? 7 : 1.9, 0.55, 0.05); blink(u, love > 0.3 || nap > 0.4 || (m > 3.1 && m < 4.3 && Math.sin(m * 3) > 0.6));
      } },

    puppy: { emoji: ['💛', '🦴'], poke() { SNORT.bark(P.n % 2 ? 1 : 2); }, lines: ['멍멍! 반갑다고 폴짝폴짝이에요 🐶', '꼬리가 안 보일 만큼 흔들려요!', '헥헥~ 더 놀아 달래요!', '멍! 간식 냄새가 난대요 킁킁'],
      frame(u, dt, m) {
        let run = 0, hx = Math.sin(T * 1.8) * 0.04, hy = Math.sin(T * 0.7) * 0.25, hz = 0, bow = 0;
        if (m >= 0) { const k = (0.5 * smooth(0.95, 2.1, m) + 0.5 * smooth(2.45, 3.7, m)) * (SPOT.full ? 1 : 0.5); if (m > 0.9 && m < 3.75) follow(k, dt); else home(dt); run = Math.max(hill(0.9, 1.05, 1.95, 2.15, m), hill(2.4, 2.55, 3.55, 3.75, m)); hy = m < 0.95 ? 0.35 : 0; hx = m < 0.95 ? -0.35 : hill(2.05, 2.2, 2.3, 2.5, m) * 0.7; bow = hill(0.1, 0.3, 0.7, 0.95, m); }
        else { home(dt); const h = idle(dt, ['tilt', 'sniff', 'bow', 'tilt']); hz = 0.36 * h('tilt', 0, 0.25, 1.6, 1.9); hx += (0.6 + 0.08 * Math.sin(T * 14)) * h('sniff', 0, 0.3, 1.5, 1.8); bow = h('bow', 0, 0.25, 1.2, 1.5); hx -= 0.35 * bow + 0.25 * h('tilt', 0, 0.25, 1.6, 1.9); }
        const j = P.poke < 1.1 ? Math.abs(Math.sin(P.poke / 1.1 * TAU)) * (1 - P.poke / 1.6) : 0, w = T * 17; P.y = j * 0.17 + Math.abs(Math.sin(w * 0.5)) * 0.05 * run;
        u.body.rotation.set(0.22 * bow - 0.1 * j + Math.sin(w) * 0.09 * run, 0, 0); u.body.position.y = -0.035 * bow; u.legs.forEach((l, i) => { const back = i > 1; l.rotation.x = Math.sin(w + (back ? PI * 0.8 : 0) + (i % 2) * 0.5) * 0.85 * run - (back ? -0.2 : 0.75) * bow + (back ? 0.5 : -0.5) * j; });
        u.head.rotation.set(hx - 0.2 * j, hy, hz); u.ears.forEach((e, i) => { e.rotation.z = (i ? 1 : -1) * (0.24 + 0.6 * Math.max(j, run * (0.5 + 0.4 * Math.sin(w)))); }); wag(u.tail, 0.3 + 0.12 * (j > 0 || bow > 0), 17, 0.35);
        u.tongue.scale.y = 1 + 0.25 * Math.sin(T * 9); blink(u, j > 0.25);
      } },

    bunny: { emoji: ['💗', '🥕'], poke() { SNORT.squeak(); P.spin = P.n % 2; }, lines: ['깡충! 기분이 좋으면 이렇게 뛴대요 🐰', '귀는 살살 만져 달래요~', '당근은 나눠 줄 수 없대요. 냠냠!', '토끼가 폴짝, 한 바퀴 돌았어요!'],
      frame(u, dt, m) {
        let air = 0, eat = 0, hx = 0, hy = Math.sin(T * 0.7) * 0.22, perk = 0;
        if (m >= 0) { const N = 6, q = clamp01((m - 0.35) / 4.0) * N, i = Math.min(N - 1, Math.floor(q)), f = q - i, g = smooth(0.12, 0.88, f); if (m > 0.3 && m < 4.45) follow((i + g) / N, dt); else home(dt); air = q > 0 && q < N ? Math.sin(clamp01((f - 0.12) / 0.76) * PI) : 0; hy = 0; perk = 0.5; if (P.hopN !== i && q > 0 && q < N) { P.hopN = i; tone(420 + i * 60, 640 + i * 60, 0.09, 'sine', 0.05); } }
        else { P.hopN = -1; home(dt); const h = idle(dt, ['eat', 'eat', 'listen']); eat = h('eat', 0, 0.3, 2.6, 3.0); perk = h('listen', 0, 0.3, 1.8, 2.2); hx = 0.12 * eat - 0.2 * perk; hy = hy * (1 - eat) + 0.6 * perk * Math.sin(P.t * 2.4); }
        if (P.poke < 0.62) { air = Math.max(air, Math.sin(P.poke / 0.62 * PI) * 1.25); P.turn = P.spin ? TAU * smooth(0.05, 0.55, P.poke) : 0; } else P.turn = 0;
        P.y = air * 0.2; const land = P.poke > 0.6 ? 0.12 * Math.exp(-7 * (P.poke - 0.6)) * Math.cos((P.poke - 0.6) * 18) : 0; u.body.scale.set(1 + land - 0.05 * air, 1 - land + 0.07 * air, 1); u.body.rotation.x = -0.1 * air; u.feet.forEach((f) => { f.rotation.x = 0.55 * air; });
        u.head.rotation.set(hx + (eat ? Math.sin(T * 22) * 0.025 * eat : 0), hy, 0); u.food.position.y = 0.165 + 0.018 * eat + Math.sin(T * 22) * 0.003 * eat; u.food.visible = m < 0; u.paws.forEach((p) => { p.rotation.x = -0.2 * eat + 0.7 * air; });
        u.ears.forEach((e, i) => { const s = i ? -1 : 1; e.base.rotation.set(-0.1 - 0.55 * air + 0.05 * Math.sin(T * 2 + i), 0, s * (0.16 - 0.1 * perk)); e.tip.rotation.set(0.12 - 0.5 * air, 0, i && !perk && !air ? -0.55 - 0.05 * Math.sin(T * 1.3) : 0); }); blink(u, eat > 0.6 && Math.sin(P.t * 2) > 0.2);
      } },

    hedgehog: { emoji: ['✨', '🌰'], poke() { SNORT.sniff(); P.curl = 1.9; }, lines: ['앗, 동그랗게 말았어요! 부끄럼쟁이 🦔', '킁킁… 이제 안심했나 봐요', '가시는 하나도 안 아파요. 말랑말랑!', '데굴~ 밤송이인 줄 알았죠?'],
      frame(u, dt, m) {
        P.curl = Math.max(0, (P.curl || 0) - dt); let ball = P.curl > 0 ? hill(0, 0.16, 1.5, 1.9, 1.9 - P.curl) : 0, roll = 0, hx = 0, hy = Math.sin(T * 0.8) * 0.12, step = 0;
        if (P.curl > 0) roll = Math.sin((1.9 - P.curl) * 6.5) * 0.45 * ball;
        if (m >= 0) { const k = smooth(0.55, 3.9, m); ball = hill(0.15, 0.5, 3.8, 4.15, m); if (m > 0.5 && m < 3.95) { follow(k, dt); roll = (SPOT.full ? TAU * SPOT.r : 2 * (SPOT.span[0] - SPOT.span[1]) * SPOT.r) * k / 0.19; } else home(dt); hy = m > 4.1 ? Math.sin(m * 9) * 0.25 : 0; }
        else { home(dt); const h = idle(dt, ['sniff', 'shake', 'peek']); const s = h('sniff', 0, 0.3, 1.6, 1.9); hx = 0.14 * s + Math.sin(T * 16) * 0.03 * s; hy += Math.sin(P.t * 2) * 0.22 * s; hx -= 0.3 * h('peek', 0, 0.4, 1.6, 2.0); P.shake = h('shake', 0, 0.1, 0.5, 0.7); }
        u.roll.position.y = 0.142 + 0.03 * ball + Math.sin(T * 2.4) * 0.002; u.roll.rotation.set(roll, 0, Math.sin(T * 40) * 0.09 * (P.shake || 0)); if (m >= 0 && ball > 0.5) P.y = Math.abs(Math.sin(m * 7)) * 0.025; else P.y *= 1 - ease(10, dt);
        const f = 1 - ball; u.face.scale.set(0.6 + 0.4 * f, 0.6 + 0.4 * f, 0.15 + 0.85 * f); u.face.position.z = 0.075 - 0.06 * ball; u.face.rotation.set(hx, hy, 0); u.face.visible = f > 0.02; u.hide.scale.setScalar(Math.max(0.01, ball)); u.hide.visible = ball > 0.02;
        u.feet.forEach((o) => { o.scale.setScalar(Math.max(0.01, f)); }); blink(u, P.curl > 0);
      } },

    penguin: { emoji: ['❄️', '💙'], poke() { SNORT.honk(); P.spin = P.n % 2; }, lines: ['뒤뚱뒤뚱~ 파닥파닥! 날고 싶은가 봐요 🐧', '꾸왁! 털모자가 마음에 든대요', '아기 펭귄이 배로 콩! 안 아프대요', '꾸우~ 시원한 게 좋대요!'],
      frame(u, dt, m) {
        let slide = 0, step = 0, flap = 0, hx = Math.sin(T * 1.4) * 0.03, hy = Math.sin(T * 0.7) * 0.3;
        if (m >= 0) { slide = hill(0.75, 1.05, 3.6, 3.95, m); step = hill(0.1, 0.25, 0.7, 0.85, m); if (m > 0.8 && m < 3.75) follow(smooth(0.85, 3.7, m), dt); else home(dt); hy = 0; flap = slide * 0.8 + step; }
        else { home(dt); const h = idle(dt, ['waddle', 'flap', 'look']); step = h('waddle', 0, 0.2, 1.4, 1.7); flap = h('flap', 0, 0.15, 0.9, 1.1); const l = h('look', 0, 0.4, 1.4, 1.9); hx -= 0.4 * l; hy += 0.4 * l; }
        if (P.poke < 1.5) { if (P.spin) slide = Math.max(slide, hill(0.05, 0.3, 0.95, 1.4, P.poke)); flap = Math.max(flap, 1 - P.poke / 1.5); }
        const w = T * 9; P.y = P.poke < 0.4 && !P.spin ? Math.sin(P.poke / 0.4 * PI) * 0.1 : 0; u.body.rotation.set(1.42 * slide, 0, Math.sin(w) * 0.17 * step + Math.sin(T * 5) * 0.06 * slide); u.body.position.set(0, 0.092 * slide + Math.abs(Math.cos(w)) * 0.01 * step, -0.1 * slide);
        u.feet.forEach((f, i) => { const s = Math.sin(w + i * PI); f.position.y = Math.max(0, s) * 0.035 * step + 0.05 * slide; f.position.z = 0.02 - 0.15 * slide; f.rotation.x = 1.5 * slide; });
        u.head.rotation.set(hx - 1.15 * slide, hy, 0); u.wings.forEach((x, i) => { x.rotation.z = (i ? 1 : -1) * (0.22 + flap * (0.55 + 0.4 * Math.sin(T * 26)) + 0.4 * slide); }); blink(u, slide > 0.5);
      } },

    dragon: { emoji: ['💗', '✨'], poke() { SNORT.puff(); P.spin = 1; HEARTS.go(3); }, lines: ['하트 뿜뿜! 뜨겁지 않아요 🐲', '빙글~ 공중제비 성공!', '꼬마 용이 콧김을 훙~ 뿜었어요', '언젠가 커다란 용이 될 거래요!'],
      frame(u, dt, m) {
        let hover = 0.17 + Math.sin(T * 2.1) * 0.035, hx = Math.sin(T * 1.2) * 0.05, hy = Math.sin(T * 0.7) * 0.3, lean = 0, beat = 11;
        if (m >= 0) { const k = smooth(0.2, 3.6, m), up = hill(0.2, 1.4, 2.5, 3.7, m), r = SPOT.r + ((lionOn() ? 1.45 : 1.24) - SPOT.r) * smooth(0.1, 0.45, up); // clears the head on the way up
          if (m < 3.65) { const a = SPOT.a - TAU * k; P.dir = near(P.dir, a - PI / 2); P.dir += (a - PI / 2 - P.dir) * ease(12, dt); P.x = Math.sin(a) * r; P.z = Math.cos(a) * r; P.walk = true; } else home(dt); P.y = 0; hover += 1.45 * up; lean = 0.35 * up; hy = 0; beat = 20; }
        else { home(dt); const h = idle(dt, ['puff', 'look', 'nod']); hx += 0.2 * h('nod', 0, 0.2, 1.4, 1.7) * Math.sin(P.t * 9); const l = h('look', 0, 0.4, 1.4, 1.9); hx -= 0.35 * l; hy += 0.5 * l; if (P.act === 'puff' && P.t > 0.5 && !P.puffed) { P.puffed = true; HEARTS.go(1); } if (P.t < 0.4) P.puffed = false; }
        if (P.poke < 0.8) { lean -= TAU * smooth(0, 0.7, P.poke); hover += Math.sin(P.poke / 0.8 * PI) * 0.26; beat = 22; }
        u.body.position.y = hover; u.body.rotation.set(lean, 0, Math.sin(T * 2.1) * 0.05); u.wings.forEach((w, i) => { const s = i ? 1 : -1; w.rotation.set(0, -s * (0.35 + 0.55 * Math.sin(T * beat)), s * 0.1); });
        u.head.rotation.set(hx - lean * 0.6 * (m >= 0), hy, 0); u.legs.forEach((l, i) => { l.rotation.x = 0.35 + Math.sin(T * 3 + i) * 0.15; }); u.arms.forEach((l, i) => { l.rotation.x = Math.sin(T * 2.4 + i) * 0.2; }); u.tail.forEach((j, i) => { j.rotation.set(i ? 0.16 : 0, 0, Math.sin(T * 2.6 - i * 0.5) * 0.16); }); blink(u, P.poke < 0.9);
      } }
  };

  // little hearts out of the dragon's mouth
  const HEARTS = { list: [], go(n) { this.left = (this.left || 0) + n; this.at = 0; }, frame(dt) {
    const g = worn('dragon'); if (g && this.left > 0 && (this.at -= dt) <= 0) { this.at = 0.13; this.left--; let h = this.list.find((q) => !q.visible); if (!h) { h = new THREE.Mesh(g.userData.heart, new THREE.MeshStandardMaterial({ color: srgbColor('#ff6f91'), roughness: 0.35, emissive: srgbColor('#ff6f91'), emissiveIntensity: 0.35, transparent: true })); turntableGroup.add(h); this.list.push(h); } h.geometry = g.userData.heart; h.visible = true; h.userData.t = 0; fromHead(g, h.position.set(0, 0.05, 0.16)); h.userData.v = V(Math.sin(P.dir) * 0.55 + rnd(-0.12, 0.12), 0.18, Math.cos(P.dir) * 0.55 + rnd(-0.12, 0.12)); }
    this.list.forEach((h) => { if (!h.visible) return; const u = h.userData; u.t += dt; const s = Math.exp(-1.6 * dt); u.v.x *= s; u.v.z *= s; u.v.y += 0.35 * dt; h.position.addScaledVector(u.v, dt); h.rotation.set(0, Math.sin(u.t * 4) * 0.4, Math.sin(u.t * 5) * 0.2); h.scale.setScalar(0.5 + 0.75 * smooth(0, 0.5, u.t)); h.material.opacity = 1 - smooth(0.9, 1.5, u.t); if (u.t > 1.5 || !accPalGroup.visible) h.visible = false; }); } };

  // the kitten's butterfly
  const CATCH = { at(m) { const g = worn('kitten'), n = V(P.x, 0.42, P.z + 0.1); if (g) fromHead(g, n.set(0, 0.085, 0.142)); const k = smooth(2.7, 3.15, m), out = smooth(4.3, 5.1, m), q = V(P.x + Math.sin(m * 2.6) * 0.27, 0.78 + Math.sin(m * 4.1) * 0.07 + hill(1.9, 2.15, 2.3, 2.6, m) * 0.28, P.z + 0.08 + Math.cos(m * 2.1) * 0.1).lerp(n, k); q.y += out * 1.2; q.x += out * 0.3 * Math.sign(P.x || -1); return q; } };
  move('kitten', '🦋', { duration: 5.2, face: calm, speech: '쉿! 나비가 왔어요. 잡을 수 있을까요? 🦋',
    pose(p, t) {
      const g = model('petfly', () => { const G = new THREE.Group(), s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.02, 0.09, 0.1, 0.1, 0.1, 0.045); s.bezierCurveTo(0.1, 0.015, 0.06, 0, 0.045, -0.004); s.bezierCurveTo(0.085, -0.02, 0.07, -0.075, 0.035, -0.06); s.bezierCurveTo(0.012, -0.05, 0.004, -0.02, 0, 0);
        const geo = new THREE.ExtrudeGeometry(s, { depth: 0.003, bevelEnabled: false, curveSegments: 14 }), wm = accMat('#7cc4ff', 0.45, 0, { side: THREE.DoubleSide, emissive: srgbColor('#5aa9f0'), emissiveIntensity: 0.25 }); G.userData.w = [-1, 1].map((d) => { const w = new THREE.Group(); w.add(mesh(geo, wm, null, null, [d, 1, 1]), mesh(sph, accMat('#ffffff', 0.5), [d * 0.068, 0.05, 0.003], null, [0.011, 0.011, 0.003]), mesh(sph, accMat('#ffe27a', 0.5), [d * 0.042, -0.035, 0.003], null, [0.009, 0.009, 0.003])); G.add(w); return w; }); G.add(mesh(sph, accMat('#4a3a48', 0.6), null, null, [0.0075, 0.038, 0.0075])); return G; });
      const b = CATCH.at(t), rest = hill(3.1, 3.2, 4.25, 4.35, t); g.position.copy(b); g.rotation.set(-0.55 + 0.35 * rest, P.dir * rest, Math.sin(t * 3) * 0.25 * (1 - rest)); g.scale.setScalar(smooth(0, 0.25, t) * (1 - smooth(4.8, 5.1, t)) * (1 - 0.2 * rest) + 0.001); g.userData.w.forEach((w, i) => { w.rotation.y = (i ? -1 : 1) * (0.55 + 0.6 * Math.sin(T * (rest > 0.5 ? 5 : 30))); });
      look(p, 0.32); p.arms = { lz: -0.7 - 0.25 * hill(2, 2.2, 2.6, 2.9, t), rz: 0.7 + 0.25 * hill(2, 2.2, 2.6, 2.9, t) };
      once(t, 1.0, 'a', () => tone(700, 900, 0.06, 'sine', 0.04)); once(t, 2.0, 'b', () => { SNORT.cat(); setFace({ eyes: 'surprised', mouth: 'open' }, 1.1); }); once(t, 3.15, 'c', () => { SNORT.squeak(); setFace(happy, 1.6); showSpeech('나비가 코에 앉았어요! 움직이지 마~ 🐱', 1900); sparkle(['💛', '✨'], 4); });
    } });
  function look(p, k = 0.32) { const a = Math.atan2(P.x, P.z), front = Math.cos(a) > -0.2; p.headY = front ? a * k : 0; p.headX = front ? 0.1 : 0; }

  move('duckling', '🐥', { duration: 5.0, face: calm, speech: '아기 오리야, 한 바퀴 산책하자! 꽥꽥~ 🐥',
    pose(p, t) { look(p); p.arms = { lz: -0.75 - Math.sin(t * 6) * 0.15, rz: 0.75 + Math.sin(t * 6) * 0.15 }; p.rootY = Math.abs(Math.sin(t * 6)) * 0.02; for (let i = 0; i < 4; i++) once(t, 0.3 + i * 1.15, 'q' + i, () => SNORT.quack(i === 3 ? 3 : 1)); once(t, 4.5, 'z', () => { P.poke = 0; P.spin = 0; setFace(happy, 1); puff(['💛', '🐥'], 4); }); } });

  // fetch: the ball flies to the far point of the route and comes back in the puppy's mouth
  move('puppy', '🎾', { duration: 4.8, face: happy, speech: '자, 던진다~ 물어 와! 🎾',
    pose(p, t) {
      const g = model('petball', () => { const G = new THREE.Group(); G.add(mesh(sph, accMat('#ff5d70', 0.4), null, null, [0.055, 0.055, 0.055]), mesh(new THREE.TorusGeometry(0.0545, 0.006, 8, 36), accMat('#ffffff', 0.4)), mesh(new THREE.TorusGeometry(0.0545, 0.006, 8, 36), accMat('#ffd23f', 0.4), null, [PI / 2, 0, 0])); return G; });
      const a = route(SPOT.full ? 0.5 : 0.25), from = V(0.62 * Math.sign(-SPOT.x || 1), 1.0, 0.35), k = clamp01((t - 0.55) / 0.75), pet = worn('puppy');
      if (t < 0.55) { rightArmPivot.updateWorldMatrix(true, false); turntableGroup.worldToLocal(rightArmPivot.localToWorld(from.copy(accArmGroup.position))); state.emote.from = from.clone(); g.position.copy(from); g.position.z += 0.08; }
      else if (t < 2.2 || !pet) { g.position.copy(state.emote.from || from).lerp(V(a[0], 0.055, a[1]), k); g.position.y += Math.sin(k * PI) * 0.45 + Math.abs(Math.sin(clamp01((t - 1.3) / 0.6) * PI * 2)) * 0.1 * (1 - clamp01((t - 1.3) / 0.6)); }
      else if (t < 4.0) { fromHead(pet, g.position.set(0, 0.022, 0.175)); } else { const q = clamp01((t - 4.0) / 0.35), d = P.dir; g.position.set(P.x + Math.sin(d) * (0.26 + 0.06 * q), 0.055 + 0.19 * (1 - q * q), P.z + Math.cos(d) * (0.26 + 0.06 * q)); }
      g.rotation.x = t < 2.2 ? t * 9 : 0; g.scale.setScalar(smooth(0, 0.15, t) * (1 - smooth(4.55, 4.78, t)) + 0.001);
      look(p); const th = hill(0.1, 0.35, 0.45, 0.75, t); p.arms = { rz: 0.5 + 1.0 * th, rx: -0.2 - 1.0 * th + 0.9 * hill(0.45, 0.6, 0.7, 1.0, t), lz: -0.55 - 0.7 * smooth(3.7, 3.9, t) }; p.rootY = Math.abs(Math.sin((t - 3.8) * 8)) * 0.05 * hill(3.8, 3.9, 4.5, 4.7, t);
      once(t, 0.5, 'a', () => tone(320, 760, 0.22, 'sine', 0.06)); once(t, 0.75, 'b', () => SNORT.bark(1)); once(t, 1.3, 'c', () => tone(300, 180, 0.08, 'sine', 0.07)); once(t, 3.9, 'd', () => { SNORT.bark(2); setFace(happy, 1); showSpeech('잘했어, 최고야! 멍멍~ 🐶', 1500); sparkle(['💛', '🦴'], 4); });
    } });

  move('bunny', '🐰', { duration: 4.8, face: happy, speech: '토끼야, 누가 더 높이 뛰나 볼까? 깡충! 🐰',
    pose(p, t) { const q = clamp01((t - 0.35) / 4.0) * 6, f = q % 1, a = q > 0 && q < 6 ? Math.sin(clamp01((f - 0.12) / 0.76) * PI) : 0; p.rootY = a * 0.13; p.squashY = 1 + 0.05 * a - 0.045 * hill(0.88, 0.94, 0.97, 1, f) * (q > 0 && q < 6); look(p, 0.25); p.arms = { lz: -0.35, rz: 0.35, lx: -0.9 - 0.2 * a, rx: -0.9 - 0.2 * a }; p.tail = 1; once(t, 4.4, 'z', () => { P.poke = 0; P.spin = 1; SNORT.squeak(); puff(['💗', '🥕'], 4); }); } });

  move('hedgehog', '🌰', { duration: 5.0, face: calm, speech: '데굴데굴~ 고슴도치 공이 굴러가요! 🦔',
    pose(p, t) { look(p); p.headZ = Math.sin(t * 4) * 0.05; p.arms = { lz: -0.65 - 0.3 * Math.sin(t * 5), rz: 0.65 + 0.3 * Math.sin(t * 5) }; once(t, 0.4, 'a', () => { for (let i = 0; i < 9; i++) tone(180 + (i % 3) * 30, 140, 0.12, 'triangle', 0.045, i * 0.37); }); once(t, 4.1, 'b', () => { setFace(happy, 1.1); SNORT.sniff(); showSpeech('어질어질… 그래도 한 번 더! 🌰', 1500); sparkle(['💫', '⭐'], 4); }); } });

  move('penguin', '🛷', { duration: 4.8, face: happy, speech: '배 깔고 출발~ 슈우웅! 🐧',
    pose(p, t) { look(p); const k = hill(0.8, 1.2, 3.4, 3.8, t); p.arms = { lz: -0.5 - 0.75 * k, rz: 0.5 + 0.75 * k }; p.rotZ = Math.sin(t * 2.2) * 0.05 * k; once(t, 0.1, 'w', () => { [0, 0.16, 0.32, 0.48].forEach((d) => tone(300, 240, 0.06, 'triangle', 0.05, d)); }); once(t, 0.85, 'a', () => tone(900, 300, 1.6, 'sine', 0.035)); [1.3, 1.9, 2.5, 3.1].forEach((q) => once(t, q, 's' + q, () => sparkle(['❄️', '✨'], 2))); once(t, 3.95, 'b', () => { SNORT.honk(); setFace(happy, 0.9); puff(['❄️', '💙'], 4); }); } });

  move('dragon', '🐲', { duration: 5.2, face: { eyes: 'surprised', mouth: 'open' }, speech: '날아올라라, 꼬마 용! 하트를 부탁해~ 🐲',
    pose(p, t) { const a = Math.atan2(P.x, P.z), up = hill(0.2, 1.4, 2.5, 3.7, t); p.headY = Math.cos(a) > -0.2 ? a * 0.35 : 0; p.headX = -0.14 * up; p.arms = { lz: -0.6 - 0.8 * up, rz: 0.6 + 0.8 * up }; p.rootY = 0.03 * Math.abs(Math.sin(t * 5)) * up; [0.2, 0.9, 1.6, 2.3, 3.0].forEach((q) => once(t, q, 'w' + q, () => tone(150, 260, 0.2, 'triangle', 0.045))); once(t, 1.2, 'f', () => setFace(happy, 3.6)); once(t, 3.8, 'h', () => { HEARTS.go(7); SNORT.puff(); showSpeech('와아~ 하트가 쏟아져요! 💗', 1500); puff(['💗', '✨'], 5); }); } });

  // ---------- the Cowardly Lion's friends ----------
  // welded models, the head by itself (fuseFriend): the head (tin man 668, scarecrow 920 px up) turns, the rest leans, hops and creaks as one piece, like a toy
  const PALS = { lion_tinman: { side: -1, head: 668, at: 9, n: 0, emoji: ['❤️', '🔩'], lines: ['끼이익~ 기름 한 방울만 주세요!', '콩닥콩닥! 가슴이 따뜻해졌어요', '철컥철컥, 제 춤 솜씨 어때요?'], hit() { [0, 0.13, 0.26].forEach((d, i) => tone(1500 - i * 180, 1150 - i * 120, 0.09, 'triangle', 0.045, d)); tone(240, 200, 0.12, 'square', 0.02, 0.3); } },
    lion_scarecrow: { side: 1, head: 920, at: 9, n: 0, emoji: ['🌾', '💡'], lines: ['바스락! 간지러워서 지푸라기가 날려요', '좋은 생각이 떠올랐어요! 같이 놀아요', '흐물흐물~ 저는 넘어져도 안 아파요'], hit() { for (let i = 0; i < 5; i++) tone(2600 + (i % 2) * 500, 1900, 0.03, 'triangle', 0.03, i * 0.06); tone(520, 780, 0.14, 'sine', 0.05, 0.3); } } };
  const lionOn = () => !!(COS.active && COS.active.id === 'ref_lion' && COS.active.parts && cosFloor.visible);
  function friend(name) { const f = PALS[name]; if (!lionOn()) return null; const root = COS.active.parts.floor; if (f.root !== root) { f.root = root; f.g = root.getObjectByName(name); f.hd = f.g && f.g.children.find((c) => c.isGroup && Math.abs(c.position.y - f.head) < 1); f.base = f.g && { p: f.g.position.clone(), r: f.g.rotation.y, s: f.g.scale.x, h: f.hd && f.hd.rotation.clone(), hy: f.head }; } return f.g ? f : null; }
  function friendsFrame(dt) {
    if (!lionOn()) return; const m = moving('ref_lion'), em = state.emote && m < 0, pet = P.id && worn(P.id);
    Object.keys(PALS).forEach((name, i) => {
      const f = friend(name); if (!f) return; f.at += dt; const b = f.base, tin = i === 0, s = f.side; let y = 0, lean = 0, nod = 0, turn = 0, sq = 1, spin = 0, bob = Math.sin(T * 1.7 + i * 2) * (tin ? 0.006 : 0.022);
      // looks at the pet when there is one, otherwise now and then up at the lion
      const want = pet && (P.walk || P.poke < 1.6) ? Math.max(-0.75, Math.min(0.75, near(Math.atan2(P.x - b.p.x, P.z - b.p.z) - b.r, 0))) : Math.sin(T * 0.45 + i * 2.2) > 0.72 ? -s * 0.6 : 0; f.turn = (f.turn || 0) + (want - (f.turn || 0)) * ease(5, dt);
      if (tin) f.turn = Math.round(f.turn * 40) / 40; // tin turns in little clicks
      if (f.at < 1.5) { const k = 1 - smooth(0.9, 1.5, f.at); if (tin) { y = Math.abs(Math.sin(f.at * 9)) * 0.075 * k; lean = Math.sign(Math.sin(f.at * 9)) * 0.09 * k; nod = Math.sin(f.at * 30) * 0.05 * k; } else { sq = 1 - 0.1 * hill(0, 0.18, 0.4, 0.75, f.at) + 0.05 * hill(0.5, 0.7, 0.8, 1.1, f.at); lean = Math.sin(f.at * 10) * 0.2 * k; nod = 0.16 * hill(0, 0.2, 0.5, 0.9, f.at); y = hill(0.55, 0.75, 0.8, 1.05, f.at) * 0.12; } }
      else if (m >= 0) { // one, two, three, courage!
        const q = m - 0.3 - i * 0.12, beat = Math.max(0, q) * PI / 0.42, on = hill(0.3, 0.5, 3.0, 3.2, m); y = Math.abs(Math.sin(beat)) * 0.07 * on; lean = Math.sin(beat) * (tin ? 0.08 : 0.2) * on; turn = Math.sin(beat / 2) * 0.35 * on; const up = clamp01((m - 3.4 - i * 0.08) / 0.62); y += Math.sin(up * PI) * 0.27; spin = -s * TAU * smooth(0, 1, up); sq = 1 - 0.1 * hill(3.2, 3.36, 3.4, 3.5, m) - 0.1 * hill(4.0, 4.08, 4.12, 4.3, m); nod = -0.18 * hill(3.3, 3.5, 4.6, 4.9, m); }
      else if (em) { y = Math.abs(Math.sin(T * 5 + i)) * 0.022; lean = Math.sin(T * 5 + i) * (tin ? 0.035 : 0.07); }
      else if (P.id && P.poke < 1.2 && pet) nod = 0.16 * Math.sin(P.poke * 8);
      f.g.position.y = b.p.y + y; f.g.rotation.set(0, b.r + turn + spin, lean + bob); f.g.scale.set(b.s * (2 - sq), b.s * sq, b.s * (2 - sq)); if (f.hd) f.hd.rotation.set(b.h.x + nod, b.h.y + f.turn, b.h.z + (tin ? 0 : Math.sin(T * 1.3) * 0.05));
    });
  }
  move('ref_lion', '🦁', { duration: 5.2, face: calm, speech: '우리 셋이 함께라면 무섭지 않아! 하나, 둘… 🦁',
    pose(p, t) { const on = hill(0.3, 0.5, 3.0, 3.2, t), b = Math.max(0, t - 0.3) * PI / 0.42, up = clamp01((t - 3.4) / 0.62); p.rotZ = Math.sin(b) * 0.05 * on; p.headZ = Math.sin(b) * 0.06 * on; p.rootY = Math.abs(Math.sin(b)) * 0.035 * on + Math.sin(up * PI) * 0.2; p.squashY = 1 - 0.06 * hill(3.2, 3.36, 3.4, 3.5, t); const r = hill(3.2, 3.5, 4.5, 4.9, t); p.arms = { lz: -0.5 - 0.35 * r, rz: 0.5 + 0.35 * r }; p.headX = -0.1 * r; p.tail = 1;
      for (let i = 0; i < 6; i++) once(t, 0.3 + i * 0.42, 'b' + i, () => { const f = [262, 330, 392, 330, 392, 523][i]; tone(f, f, 0.14, 'triangle', 0.08); if (P.id && i % 2 === 1) P.poke = 0; });
      once(t, 3.4, 'r', () => { setFace(happy, 1.7); tone(150, 330, 0.5, 'sawtooth', 0.05); tone(300, 160, 0.5, 'sawtooth', 0.03, 0.4); showSpeech('용기 백 배! 어흥~! 🦁', 1700); puff(['🦁', '⭐', '❤️'], 8); Object.keys(PALS).forEach((n) => { const f = friend(n); if (f) spawnParticles(f.emoji, ...spotOf(f.g, f.head), 3); }); }); } });

  // ---------- fingers ----------
  const invisible = new THREE.MeshBasicMaterial(), petBall = new THREE.Mesh(sph, invisible), friendBalls = Object.keys(PALS).map(() => new THREE.Mesh(sph, invisible));
  FunPlay.targets.push(() => {
    const out = [], g = P.id && worn(P.id);
    if (g) { petBall.matrixWorld.copy(g.matrixWorld).multiply(_m.makeTranslation(0, 0.19 + (P.id === 'dragon' ? g.userData.body.position.y : 0), 0)).scale(_v.set(0.19, 0.23, 0.2)); out.push({ proxy: petBall, act(x, y) { const d = PETS[P.id]; if (state.emote && state.emote.def.id === 'move_' + P.id) return; P.poke = 0; P.n++; d.poke(); showSpeech(pickRandom(d.lines), 2000); spawnParticles(d.emoji, x, y - 24, 3); addTouchAffection(18, x, y); } }); }
    Object.keys(PALS).forEach((name, i) => { const f = friend(name); if (!f) return; const h = i ? 1120 : 900; friendBalls[i].matrixWorld.copy(f.g.matrixWorld).multiply(_m.makeTranslation(0, h * 0.5, 0)).scale(_v.set(h * 0.3, h * 0.55, h * 0.27)); out.push({ proxy: friendBalls[i], act(x, y) { if (moving('ref_lion') >= 0) return; f.at = 0; f.hit(); showSpeech(f.lines[f.n++ % f.lines.length], 2000); spawnParticles(f.emoji, x, y - 24, 3); addTouchAffection(18, x, y); } }); });
    return out;
  });

  FunPlay.hooks.push((dt, time) => {
    T = time; const id = accEquipped.pal || null, g = id && worn(id);
    if (g) {
      watchSpot(dt, id);
      if (P.id !== id) { Object.assign(P, { id, x: SPOT.x, y: 0, z: SPOT.z, dir: inward(), poke: 9, act: null, t: 0, wait: 2.5, turn: 0, spin: 0, curl: 0 }); HEARTS.left = 0; }
      P.poke += dt; P.walk = false; if (id !== 'duckling' && id !== 'bunny') P.turn = 0; PETS[id].frame(g.userData, dt, moving(id)); g.position.set(P.x, P.y, P.z); g.rotation.y = P.dir + (P.turn || 0);
    } else P.id = null;
    HEARTS.frame(dt); friendsFrame(dt);
  });
  updateItemActionButton();
  return { P, SPOT, PALS, findSpot, route };
})();
