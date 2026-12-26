/* 간식 시간: feed Chibion by hand (user 12-25: "추가하면 재밌을 컨텐츠"). Loaded after fun-play.js.
   Drag a snack to the mouth (or tap it): three real bites, then a reaction of its own. Being hungry or late is never punished and
   nothing runs out: the reasons to come back are the snack Chibion feels like now, the collection and one fortune cookie a day.
   Tasted snacks and today's fortune are saved in SNACK_LOG (index.html). Every snack is modelled here; none copies a brand. */
window.SnackTime = (() => {
  'use strict';
  const PI = Math.PI, TAU = PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const clamp01 = (v) => Math.min(1, Math.max(0, v)), smooth = (a, b, t) => { const x = clamp01((t - a) / (b - a)); return x * x * (3 - 2 * x); };
  const hill = (a, b, c, d, t) => smooth(a, b, t) * (1 - smooth(c, d, t)), rnd = (a, b) => a + Math.random() * (b - a);
  const { mesh, tube } = PROP_KIT, sph = new THREE.SphereGeometry(1, 26, 18), tone = (...a) => SoundFX.playTone(...a);
  const add = (g, ...o) => { o.forEach((x) => g.add(x)); return g; }, G = (...o) => add(new THREE.Group(), ...o);
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; };
  const extrude = (shape, depth, bevel, seg = 5) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: seg, curveSegments: 28 }); g.translate(0, 0, -depth / 2); return g; };
  const soft = { envMapIntensity: 0.55 };

  // ---------- models: about 0.4 high, the edge that goes into the mouth is at y = top ----------
  const berry = (r) => FunPlay.berry(r);
  function fishBread(skin, line) { // a fish-shaped bread
    const s = new THREE.Shape(); s.moveTo(-0.2, 0.0); s.bezierCurveTo(-0.2, 0.12, -0.08, 0.15, 0.02, 0.125); s.bezierCurveTo(0.09, 0.105, 0.115, 0.06, 0.135, 0.045); s.bezierCurveTo(0.17, 0.12, 0.235, 0.135, 0.24, 0.1); s.bezierCurveTo(0.225, 0.05, 0.205, 0.02, 0.205, 0); s.bezierCurveTo(0.205, -0.02, 0.225, -0.05, 0.24, -0.1); s.bezierCurveTo(0.235, -0.135, 0.17, -0.12, 0.135, -0.045); s.bezierCurveTo(0.115, -0.06, 0.09, -0.105, 0.02, -0.125); s.bezierCurveTo(-0.08, -0.15, -0.2, -0.12, -0.2, 0);
    const g = G(new THREE.Mesh(extrude(s, 0.05, 0.03, 7), skin)), z = 0.056, arc = (x, y, r, a, b, R = 0.0062) => { const p = []; for (let i = 0; i <= 10; i++) { const u = a + (b - a) * i / 10; p.push([x + Math.cos(u) * r, y + Math.sin(u) * r, z]); } return tube(p, R, line, 7); };
    [[-0.045, 0.045], [-0.045, -0.045], [0.02, 0], [0.02, 0.078], [0.02, -0.078], [0.083, 0.04], [0.083, -0.04]].forEach(([x, y]) => g.add(arc(x - 0.02, y, 0.043, -1.15, 1.15)));
    add(g, arc(-0.17, 0, 0.085, -1.0, 1.0, 0.008), mesh(new THREE.TorusGeometry(0.021, 0.0065, 8, 22), line, [-0.133, 0.043, z]), mesh(sph, line, [-0.133, 0.043, z], null, [0.0095, 0.0095, 0.006]));
    [-0.4, 0, 0.4].forEach((a) => g.add(tube([[0.165, a * 0.1, z], [0.222, a * 0.2, z]], 0.0058, line, 4))); const T = G(g); g.rotation.z = -PI / 2 - 0.12; return T;
  }
  const MODELS = {
    bungeo: () => fishBread(accMat('#dd9340', 0.62, 0, soft), accMat('#a85c1e', 0.7)),
    gold: () => fishBread(PROP_KIT.gold(0.2), accMat('#b07a14', 0.35, 0.8, { envMapIntensity: 1 })),
    samgak: () => {
      const tri = (k) => { const s = new THREE.Shape(), P = [[0, 0.19], [-0.2, -0.15], [0.2, -0.15]].map(([x, y]) => new THREE.Vector2(x * k, y * k)), r = 0.065; P.forEach((p, i) => { const a = P[(i + 2) % 3], b = P[(i + 1) % 3], A = p.clone().add(a.clone().sub(p).normalize().multiplyScalar(r)), B = p.clone().add(b.clone().sub(p).normalize().multiplyScalar(r)); i ? s.lineTo(A.x, A.y) : s.moveTo(A.x, A.y); s.quadraticCurveTo(p.x, p.y, B.x, B.y); }); return s; };
      const rice = accMat('#fffdf6', 0.75), g = G(new THREE.Mesh(extrude(tri(1), 0.085, 0.03), rice));
      for (let i = 0; i < 70; i++) { const u = Math.random(), y = 0.14 - 0.27 * Math.sqrt(u), w = 0.03 + (0.15 - y) * 0.52; g.add(mesh(sph, rice, [rnd(-w, w), y, 0.071 * (i % 2 ? 1 : -1)], [0, 0, rnd(0, PI)], [0.0155, 0.0085, 0.0075])); }
      const nori = accMat('#20362a', 0.62, 0, { envMapIntensity: 0.5 }), n = new THREE.Shape(); n.moveTo(-0.085, -0.165); n.lineTo(0.085, -0.165); n.lineTo(0.085, 0.0); n.quadraticCurveTo(0, 0.02, -0.085, 0.0); n.closePath(); g.add(new THREE.Mesh(extrude(n, 0.15, 0.006, 2), nori)); return g;
    },
    daifuku: () => { const skin = accMat('#fff6f3', 0.55, 0, soft), g = G(mesh(sph, skin, null, null, [0.185, 0.15, 0.17])); const b = berry(0.1); b.position.set(0, 0.125, 0.05); b.rotation.x = 0.35; g.add(b, mesh(new THREE.TorusGeometry(0.088, 0.026, 12, 36), accMat('#5b2a26', 0.7), [0, 0.107, 0.035], [PI / 2 + 0.35, 0, 0]), mesh(new THREE.TorusGeometry(0.114, 0.022, 12, 40), skin, [0, 0.1, 0.03], [PI / 2 + 0.35, 0, 0])); for (let i = 0; i < 26; i++) { const a = rnd(0, TAU), y = rnd(-0.8, 0.45), c = Math.sqrt(1 - y * y); g.add(mesh(sph, accMat('#ffffff', 0.9), [Math.cos(a) * c * 0.185, y * 0.15, Math.sin(a) * c * 0.17], null, [0.005, 0.005, 0.005])); } return g; },
    melon: () => {
      const wedge = (R, r0) => { const s = new THREE.Shape(), a0 = -PI / 2 - 0.62, a1 = -PI / 2 + 0.62; if (r0) { s.absarc(0, 0, R, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true); } else { s.moveTo(0, 0); s.lineTo(Math.cos(a0) * R, Math.sin(a0) * R); s.absarc(0, 0, R, a0, a1, false); s.lineTo(0, 0); } return s; };
      const g = G(new THREE.Mesh(extrude(wedge(0.325), 0.07, 0.012, 4), accMat('#ff4d5e', 0.42, 0, soft)), new THREE.Mesh(extrude(wedge(0.352, 0.325), 0.07, 0.012, 3), accMat('#f4f7d8', 0.6)), new THREE.Mesh(extrude(wedge(0.385, 0.352), 0.07, 0.012, 3), accMat('#2f9e4f', 0.45)));
      [[-0.06, -0.2], [0.06, -0.21], [0, -0.13], [-0.115, -0.265], [0.115, -0.27], [0.005, -0.275]].forEach(([x, y]) => [-1, 1].forEach((s) => g.add(mesh(sph, accMat('#2a1512', 0.25), [x, y, s * 0.048], [0, 0, -x * 2], [0.011, 0.019, 0.006])))); const T = G(g); g.position.y = 0.2; return T;
    },
    cone: () => {
      const waffle = canvasTex(256, 128, (x) => { x.fillStyle = '#e2a558'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#b9762e'; x.lineWidth = 5; for (let i = -8; i < 24; i++) { x.beginPath(); x.moveTo(i * 21.33, 0); x.lineTo(i * 21.33 + 64, 128); x.moveTo(i * 21.33, 0); x.lineTo(i * 21.33 - 64, 128); x.stroke(); } });
      const g = G(mesh(new THREE.CylinderGeometry(0.1, 0.014, 0.3, 40), accMat('#ffffff', 0.65, 0, { map: waffle }), [0, -0.15, 0])), scoop = (c, y, r) => { const m = accMat(c, 0.42, 0, soft); g.add(mesh(sph, m, [0, y, 0], null, [r, r * 0.95, r])); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.add(mesh(sph, m, [Math.cos(a) * r * 0.86, y - r * 0.52, Math.sin(a) * r * 0.86], null, [r * 0.3, r * (0.24 + (i * 5 % 3) * 0.07), r * 0.3])); } };
      scoop('#ff9fc0', 0.07, 0.118); scoop('#bdeedd', 0.225, 0.1); g.add(mesh(sph, accMat('#e2263c', 0.18, 0, { envMapIntensity: 0.9 }), [0.01, 0.34, 0.02], null, [0.034, 0.034, 0.034]), tube([[0.01, 0.365, 0.02], [0.03, 0.4, 0.02], [0.055, 0.42, 0.015]], 0.0045, accMat('#5f8a3a', 0.6), 8));
      for (let i = 0; i < 16; i++) { const a = i * 2.4, u = 0.25 + (i % 4) * 0.2, c = Math.sqrt(1 - u * u); g.add(mesh(sph, accMat(['#ffd23f', '#5bc0eb', '#ff5d8f', '#8f6bff'][i % 4], 0.35), [Math.cos(a) * c * 0.101, 0.225 + u * 0.096, Math.sin(a) * c * 0.101], [a, 0, a], [0.0055, 0.0125, 0.0055])); } const T = G(g); g.position.y = -0.06; g.scale.setScalar(0.92); return T;
    },
    goguma: () => {
      const L = (k, y0, y1, bump) => { const p = []; for (let i = 0; i <= 26; i++) { const u = y0 + (y1 - y0) * i / 26; p.push(new THREE.Vector2(Math.max(0.001, Math.pow(Math.max(0, 1 - u * u), 0.55) * 0.098 * k * (1 + bump * Math.sin(u * 9) * 0.05)), u * 0.215)); } return new THREE.LatheGeometry(p, 34); };
      const peel = accMat('#8b2f56', 0.72, 0, { side: THREE.DoubleSide }), flesh = accMat('#ffc93f', 0.5, 0, soft), g = G(new THREE.Mesh(L(1, -1, 0.12, 1), peel), new THREE.Mesh(L(0.93, -0.97, 0.98, 0.6), flesh));
      for (let i = 0; i < 6; i++) { const s = new THREE.Shape(); s.moveTo(-0.045, 0); s.quadraticCurveTo(-0.03, 0.06, 0, 0.09); s.quadraticCurveTo(0.03, 0.06, 0.045, 0); s.closePath(); const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 10), peel), h = G(m); m.position.z = 0.096; m.rotation.x = 0.85; m.position.y = 0.02; h.rotation.y = i / 6 * TAU; g.add(h); }
      for (let i = 0; i < 9; i++) { const a = i * 2.4; g.add(mesh(sph, accMat('#64203f', 0.8), [Math.cos(a) * 0.09, -0.03 - i * 0.012, Math.sin(a) * 0.09], [0, -a, 0], [0.004, 0.004, 0.016])); } const T = G(g); g.rotation.z = -0.16; g.scale.setScalar(1.05); return T;
    },
    lemon: () => {
      const face = canvasTex(256, 256, (x) => { x.translate(128, 128); x.fillStyle = '#fffbe0'; x.beginPath(); x.arc(0, 0, 128, 0, TAU); x.fill(); for (let i = 0; i < 9; i++) { x.save(); x.rotate(i / 9 * TAU); const q = x.createLinearGradient(0, 0, 0, -108); q.addColorStop(0, '#fff29a'); q.addColorStop(1, '#ffd91f'); x.fillStyle = q; x.beginPath(); x.moveTo(0, -12); x.lineTo(-31, -88); x.quadraticCurveTo(-30, -108, 0, -110); x.quadraticCurveTo(30, -108, 31, -88); x.closePath(); x.fill(); x.fillStyle = 'rgba(255,255,255,.55)'; for (let k = 0; k < 5; k++) { x.beginPath(); x.ellipse(-12 + (k * 7) % 24, -44 - k * 11, 1.8, 6, 0, 0, TAU); x.fill(); } x.restore(); } });
      const g = G(mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.055, 56, 1, true), accMat('#ffd000', 0.45, 0, soft), null, [PI / 2, 0, 0]), mesh(new THREE.TorusGeometry(0.183, 0.0125, 10, 60), accMat('#ffd000', 0.45, 0, soft), [0, 0, 0.026]), mesh(new THREE.TorusGeometry(0.183, 0.0125, 10, 60), accMat('#ffd000', 0.45, 0, soft), [0, 0, -0.026])); const m = accMat('#ffffff', 0.3, 0, { map: face, envMapIntensity: 0.5 });
      g.add(mesh(new THREE.CircleGeometry(0.182, 48), m, [0, 0, 0.0275]), mesh(new THREE.CircleGeometry(0.182, 48), m, [0, 0, -0.0275], [0, PI, 0])); return g;
    },
    chili: () => { const c = new THREE.CatmullRomCurve3([V(-0.09, -0.21, 0), V(-0.045, -0.1, 0), V(0.0, 0.02, 0), V(0.01, 0.13, 0)]), N = 44, geo = new THREE.TubeGeometry(c, N, 1, 22), P = geo.attributes.position; for (let i = 0; i <= N; i++) { const u = i / N, r = 0.066 * Math.pow(Math.sin(PI * Math.min(0.94, 0.02 + u * 0.72)), 0.8), q = c.getPointAt(u); for (let k = 0; k <= 22; k++) { const j = i * 23 + k; P.setXYZ(j, q.x + (P.getX(j) - q.x) * r, q.y + (P.getY(j) - q.y) * r, q.z + (P.getZ(j) - q.z) * r); } } geo.computeVertexNormals();
      const green = accMat('#3f9b45', 0.5), g = G(new THREE.Mesh(geo, accMat('#e3202c', 0.16, 0, { envMapIntensity: 0.95 })), mesh(sph, green, [0.01, 0.135, 0], null, [0.06, 0.03, 0.06]), tube([[0.01, 0.15, 0], [0.012, 0.2, 0], [0.045, 0.245, 0]], 0.0125, green, 10)); const T = G(g); g.rotation.z = PI + 0.05; g.position.set(0.02, -0.03, 0); return T; },
    cookie: () => { // a wafer disc folded once and bent over its fold, with a paper slip
      const N = 40, M = 14, wafer = accMat('#e7ab55', 0.5, 0, soft), g = new THREE.Group();
      [-1, 1].forEach((side) => { const pos = [], idx = []; for (let i = 0; i <= N; i++) { const u = -1 + 2 * i / N, bend = u * 1.18, w = Math.sqrt(Math.max(0, 1 - u * u)); for (let k = 0; k <= M; k++) { const v = k / M, r = 0.072 + v * w * 0.15, puff = Math.sin(PI * Math.min(1, v * 0.86 + 0.02)) * 0.062 * Math.pow(w, 0.6) * (1 - 0.25 * Math.exp(-u * u / 0.02)); pos.push(Math.sin(bend) * r * 1.15, Math.cos(bend) * r - 0.07, side * (puff + 0.004)); if (i < N && k < M) { const q = i * (M + 1) + k; idx.push(...(side < 0 ? [q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1] : [q, q + M + 1, q + 1, q + 1, q + M + 1, q + M + 2])); } } } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, wafer)); });
      const rim = []; for (let i = 0; i <= 30; i++) { const u = -0.985 + 1.97 * i / 30, w = Math.sqrt(1 - u * u), r = 0.072 + w * 0.15; rim.push([Math.sin(u * 1.18) * r * 1.15, Math.cos(u * 1.18) * r - 0.07, 0]); } g.add(tube(rim, 0.019, accMat('#c98436', 0.55, 0, soft), 60));
      g.add(mesh(new THREE.BoxGeometry(0.2, 0.04, 0.003), accMat('#fffdf5', 0.8, 0, { map: canvasTex(128, 26, (x) => { x.fillStyle = '#fffdf5'; x.fillRect(0, 0, 128, 26); x.fillStyle = '#d8596b'; for (let i = 0; i < 9; i++) x.fillRect(12 + i * 12, 10, 8, 6); }) }), [0.12, -0.075, 0.02], [0, 0, -0.42])); return g; }
  };

  // ---------- the menu: what each one does ----------
  const SNACKS = [
    { id: 'bungeo', name: '붕어빵', top: 0.24, fill: '#5d2b22', crumbs: '#dd9340', hint: '겨울 길거리에서 파는, 물고기 닮은 빵이 먹고 싶어요', eat: '머리부터 먹을까, 꼬리부터 먹을까…', line: '호호~ 팥이 꼬리까지 꽉 찼어요! 😋' },
    { id: 'samgak', name: '삼각김밥', top: 0.17, fill: '#fff8ea', crumbs: '#ffffff', hint: '세모난 밥을 한입 가득 먹고 싶어요', eat: '바삭한 김부터 와앙!', line: '우물우물… 앗, 볼에 밥풀이 붙었네요?' },
    { id: 'daifuku', name: '딸기 찹쌀떡', top: 0.2, fill: '#6b2f2c', crumbs: '#ffffff', hint: '쭈욱 늘어나는 쫀득한 게 당겨요', eat: '말랑말랑~ 제 볼이랑 닮았죠?', line: '쭈우우욱~! 볼까지 쫀득해졌어요!' },
    { id: 'melon', name: '수박', top: 0.19, fill: '#ff5a68', crumbs: '#ff4d5e', hint: '여름 과일! 씨 멀리 뱉기 자신 있어요', eat: '와삭! 시원하다~ 🍉', line: '퉤! 퉤! 퉤! 씨 멀리 뱉기 챔피언이에요!' },
    { id: 'cone', name: '아이스크림', top: 0.27, fill: '#ffe3ec', crumbs: '#ffb9d0', hint: '머리가 띵해질 만큼 차가운 게 먹고 싶어요', eat: '녹기 전에 얼른 냠냠!', line: '으아… 머리가 띵~~ 해요! 🥶' },
    { id: 'goguma', name: '군고구마', top: 0.21, fill: '#ffcf52', crumbs: '#ffc93f', hint: '껍질 까서 호호 불어 먹는 노란 간식이요', eat: '앗 뜨뜨! 호~ 호~', line: '앗 뜨거! 호호 불어 먹어야겠어요~' },
    { id: 'lemon', name: '레몬', top: 0.18, fill: '#fff3a0', crumbs: '#ffe34d', hint: '눈이 번쩍! 엄청 새콤한 걸로 주세요', eat: '레몬쯤이야, 하나도 안 시… ', line: '으으으~~ 셔어어!! 🍋' },
    { id: 'chili', name: '고추', top: 0.2, fill: '#ffd8a0', crumbs: '#e3202c', hint: '오늘은 화끈하게 매운맛에 도전할래요', eat: '하나도 안 매워 보이는데요?', line: '으아아악 불이야~!! 🔥 물, 물!' },
    { id: 'cookie', name: '포춘쿠키', top: 0.13, fill: '#f7d493', crumbs: '#e7ab55', hint: '오늘의 운세가 궁금해요', eat: '오늘은 어떤 말이 나올까요?', line: '바삭! 안에 쪽지가 있어요!' },
    { id: 'gold', name: '황금 붕어빵', top: 0.24, fill: '#ffe9a6', crumbs: '#ffd24a', hint: '', eat: '이, 이것은… 전설의 황금 붕어빵?!', line: '온몸에서 빛이 나요! 최고의 맛이에요! 🌟' }
  ];
  const BY_ID = Object.fromEntries(SNACKS.map((s) => [s.id, s])), BASIC = SNACKS.slice(0, 9);
  // our own lines; no luck in games, money or winning is promised
  const FORTUNES = ['오늘 먼저 건넨 인사가 좋은 하루를 데려와요.', '잃어버린 줄 알았던 물건이 가까운 곳에서 기다려요.', '천천히 걸으면 평소에 못 본 예쁜 것이 보여요.', '오래 미뤄 둔 일, 딱 5분만 해 보면 술술 풀려요.', '오늘의 간식은 나눠 먹을수록 맛있어져요.', '누군가 당신 덕분에 웃고 있어요.', '물 한 잔과 기지개가 오늘의 비밀 무기예요.', '오랜만에 생각난 친구에게 연락해 보세요.', '작은 실수는 내일의 재미있는 이야기가 돼요.', '하늘을 한 번 올려다보면 기분이 가벼워져요.', '오늘 고른 색이 당신을 더 빛나게 해요.', '서두르지 않아도 괜찮아요. 이미 잘하고 있어요.', '좋아하는 노래가 오늘의 힌트를 알려 줄 거예요.', '따뜻한 말 한마디가 돌고 돌아 당신에게 와요.'];

  // ---------- bites: the eaten part is cut out in the shader, the hollow inside shows the filling ----------
  const NB = 12, built = {};
  function build(id) {
    if (built[id]) return built[id];
    const def = BY_ID[id], g = MODELS[id](), U = { uBite: { value: Array.from({ length: NB }, () => new THREE.Vector4(0, 0, 0, 0)) }, uInv: { value: new THREE.Matrix4() }, uFill: { value: new THREE.Color(def.fill) } }, seen = new Map();
    g.traverse((o) => {
      if (!o.isMesh) return; let m = seen.get(o.material);
      if (!m) { m = o.material.clone(); m.side = THREE.DoubleSide; m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
          sh.vertexShader = 'uniform mat4 uInv; varying vec3 vSnack;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSnack = (uInv * modelMatrix * vec4(transformed, 1.0)).xyz;');
          sh.fragmentShader = `uniform vec4 uBite[${NB}]; uniform vec3 uFill; varying vec3 vSnack;\n` + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n for (int i = 0; i < ${NB}; i++) { if (distance(vSnack, uBite[i].xyz) < uBite[i].w) discard; }`)
            .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if (!gl_FrontFacing) gl_FragColor = vec4(uFill * (0.86 + 0.14 * sin(vSnack.x * 90.0) * sin(vSnack.y * 70.0)), 1.0);'); }; m.customProgramCacheKey = () => 'snack'; seen.set(o.material, m); }
      o.material = m; o.castShadow = false;
    });
    const root = G(g); root.userData = { U, n: 0, def }; return built[id] = root;
  }
  function bite(root, n) { // three little scoops side by side look like teeth marks
    const { U, def } = root.userData, at = [[-0.09, -0.015], [0.085, -0.05], [-0.01, -0.165]][n], r = [0.092, 0.095, 0.115][n];
    for (let k = 0; k < 4; k++) { const v = U.uBite.value[n * 4 + k], u = (k - 1.5) / 1.5; v.set(at[0] + u * 0.088, def.top + at[1] + 0.012 + u * u * 0.03, 0, r * (k % 2 ? 1 : 0.9)); }
  }
  const whole = (root) => root.userData.U.uBite.value.forEach((v) => v.set(0, 0, 0, 0));

  // ---------- small particles ----------
  const fx = new THREE.Group(), parts = [], mats = {}; turntableGroup.add(fx);
  const cone = new THREE.ConeGeometry(1, 2, 14);
  function emit(kind, at, v, o = {}) {
    const M = mats[kind] || (mats[kind] = ({ steam: () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false }), seed: () => accMat('#2a1512', 0.3), fire: () => new THREE.MeshBasicMaterial({ color: srgbColor('#ff7a1a'), transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }), core: () => new THREE.MeshBasicMaterial({ color: srgbColor('#ffe066'), transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }), snow: () => new THREE.MeshBasicMaterial({ color: srgbColor('#e8f8ff'), toneMapped: false }), spark: () => new THREE.MeshBasicMaterial({ color: srgbColor('#ffd84a'), toneMapped: false }) }[kind] || (() => accMat(kind, 0.6)))());
    let p = parts.find((x) => !x.visible); if (!p) { if (parts.length > 90) return; p = new THREE.Mesh(sph, M); fx.add(p); parts.push(p); }
    p.material = kind === 'steam' ? (p.steam = p.steam || M.clone()) : M; p.geometry = o.cone ? cone : sph; p.visible = true; p.position.copy(at); p.rotation.set(o.rx || 0, 0, 0); p.userData = { v, t: 0, life: o.life || 0.8, s: o.s || 0.02, g: o.g ?? 3, grow: o.grow || 0, kind, floor: !!o.floor }; p.scale.setScalar(p.userData.s);
  }
  function stepParts(dt) {
    parts.forEach((p) => { if (!p.visible) return; const u = p.userData; u.t += dt; if (u.t > u.life) { p.visible = false; return; } u.v.y -= u.g * dt; p.position.addScaledVector(u.v, dt); if (u.floor && p.position.y < 0.02 && Math.hypot(p.position.x, p.position.z) < 0.92) { p.position.y = 0.02; u.v.y = Math.abs(u.v.y) * 0.4; u.v.x *= 0.7; u.v.z *= 0.7; } const k = u.t / u.life; p.scale.setScalar(u.s * (1 + u.grow * k) * (u.kind === 'steam' ? 1 : 1 - k * k * k)); if (u.kind === 'steam') p.material.opacity = 0.32 * Math.sin(PI * Math.min(1, k + 0.12)); });
  }

  // ---------- state ----------
  const S = { on: false, phase: 'idle', id: null, t: 0, item: null, from: V(), drag: null, near: false, craving: null, mouth: null, bites: 0 };
  const stage = new THREE.Group(); turntableGroup.add(stage);
  const grain = mesh(sph, accMat('#ffffff', 0.7), null, [0, 0, 0.5], [0.032, 0.018, 0.016]); grain.visible = false; faceFeatures.add(grain);
  const _p = V(), _m = V(), _d = V(), _ray = new THREE.Raycaster(), _n = new THREE.Vector2();
  function mouthAt(out) { // in turntable space, follows the head
    if (!S.mouth) { headModelGroup.updateMatrixWorld(true); const b = new THREE.Box3(), c = V(); mouthOpenGroup.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); } }); b.getCenter(c); c.z = b.max.z; S.mouth = headModelGroup.worldToLocal(c); }
    headModelGroup.updateWorldMatrix(true, false); return turntableGroup.worldToLocal(headModelGroup.localToWorld(out.copy(S.mouth)));
  }
  const POSE = { id: 'snack_time', name: '', icon: '', hidden: true, duration: 1e9, face: {}, symbols: null, own: [],
    pose(p) {
      const it = S.item, t = S.t; if (!it) return;
      if (S.phase === 'drag' || S.phase === 'fly') { mouthAt(_m); _d.copy(it.position).sub(_m); p.headY = Math.max(-0.4, Math.min(0.4, _d.x * 0.42)); p.headX = Math.max(-0.12, Math.min(0.2, -_d.y * 0.22)); p.arms = { lz: -0.55 - 0.5 * (S.near ? 1 : 0), rz: 0.55 + 0.5 * (S.near ? 1 : 0), lx: -0.4, rx: -0.4 }; p.tail = 1; p.rootY = S.near ? Math.abs(Math.sin(FT * 9)) * 0.03 : 0; }
      else if (S.phase === 'eat') { const c = chew(t); p.arms = { lz: 0.36, rz: -0.36, lx: -1.5 - c * 0.05, rx: -1.5 + c * 0.05 }; p.headX = 0.05 + c * 0.035; p.headZ = Math.sin(t * 4) * 0.03; p.squashY = 1 + c * 0.008; }
      else if (S.phase === 'react') REACT[S.id].pose(p, t);
    } };
  let FT = 0;
  const BITE_AT = [0.55, 1.4, 2.25], GONE = 2.95, REACT_AT = 3.7;
  const chew = (t) => (t > BITE_AT[0] + 0.1 && t < REACT_AT ? Math.sin(t * 15) : 0);
  const active = () => state.emote && state.emote.def === POSE;

  function pick(id, x, y) { // a snack leaves the tray
    if (S.phase === 'react' && S.t > 1.2) finish(); if (S.phase !== 'idle') return false;
    stopEmote(); if (ITEM_ACT.id) resetItemAction();
    S.id = id; S.item = build(id); whole(S.item); S.item.visible = true; S.item.scale.setScalar(1); stage.add(S.item); S.bites = 0; S.near = false; S.t = 0;
    state.emote = { def: POSE, t: 0, symbolTimer: 1e9 }; setFace({ eyes: 'normal', mouth: 'w' }, 1e6);
    follow(x, y); S.item.position.copy(_p); S.phase = 'drag'; SoundFX.pop(); root.classList.add('busy'); return true;
  }
  // finger -> the plane just in front of the mouth, facing the camera
  function follow(x, y) {
    const r = renderer.domElement.getBoundingClientRect(); _n.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); camera.updateMatrixWorld(); _ray.setFromCamera(_n, camera);
    mouthAt(_m); _m.z += 0.28; turntableGroup.localToWorld(_m); camera.getWorldDirection(_d); const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(_d, _m); if (_ray.ray.intersectPlane(pl, _p)) turntableGroup.worldToLocal(_p);
  }
  function drop() { // let go: near the head it is eaten, elsewhere it flies back to the tray
    if (S.phase !== 'drag') return;
    S.from.copy(S.item.position); S.t = 0; if (S.near) { S.phase = 'eat'; showSpeech(BY_ID[S.id].eat, 2400); } else { S.phase = 'back'; }
  }
  function finish() {
    if (S.item) { S.item.visible = false; stage.remove(S.item); } S.item = null; S.phase = 'idle'; grain.visible = false; root.classList.remove('busy');
    if (active()) stopEmote(); else setExpression('normal', 0, false);
    state.cheekSwell = 0;
  }
  function crunch(n) { [0, 0.05, 0.1].forEach((d, i) => tone(190 - i * 30 + n * 14, 80, 0.05, 'square', 0.045, d)); tone(900, 300, 0.04, 'triangle', 0.05); }
  function tasted() {
    const def = BY_ID[S.id], first = !SNACK_LOG.tasted[S.id], want = S.craving === S.id, h = getHeadScreenPos(0.2), before = goldOpen(); SNACK_LOG.tasted[S.id] = (SNACK_LOG.tasted[S.id] || 0) + 1;
    const gain = want ? 25 : 10; addAffection(gain / AFFECTION_RATE, h.x, h.y); showSpeech(def.line, 2600);
    if (want) { showToast('💛', `딱 먹고 싶던 거예요! 친밀도 +${gain}`, 2600); spawnParticles(['💛', '💗', '✨'], h.x, h.y, 9); nextCraving(); } else showToast('😋', first ? `새로운 맛 발견: ${def.name}! 친밀도 +${gain}` : `냠냠! 친밀도 +${gain}`, 2200);
    if (!before && goldOpen()) setTimeout(() => { if (S.on) { SoundFX.fanfare(); showToast('🌟', '모든 맛을 찾았어요! 황금 붕어빵이 나타났어요', 3600); } }, 2700);
    renderTray(); saveProgress(); if (first && window.CollectionBook) CollectionBook.got('snack:' + S.id);
  }

  // ---------- reactions ----------
  const step = (key, at, fn) => { if (S.t >= at && !S.done[key]) { S.done[key] = true; fn(); } };
  const every = (key, gap, dt, fn) => { S.done[key] = (S.done[key] || 0) - dt; if (S.done[key] <= 0) { S.done[key] = gap; fn(); } };
  const out = () => mouthAt(V()).add(V(0, 0, 0.05)), steam = (n = 1) => { for (let i = 0; i < n; i++) emit('steam', out().add(V(rnd(-0.03, 0.03), 0, 0)), V(rnd(-0.15, 0.15), rnd(0.12, 0.3), rnd(0.25, 0.5)), { s: rnd(0.035, 0.06), life: 1.1, g: -0.15, grow: 1.6 }); };
  const happy = { eyes: 'happy', mouth: 'open' };
  const REACT = {
    bungeo: { len: 2.6, pose(p, t) { p.headZ = Math.sin(t * 5) * 0.09; p.rootY = Math.abs(Math.sin(t * 5)) * 0.04; p.arms = { lz: -0.9 - Math.sin(t * 10) * 0.2, rz: 0.9 + Math.sin(t * 10) * 0.2, lx: -0.2, rx: -0.2 }; p.tail = 1; }, fx(t, dt) { step('f', 0, () => { setFace(happy, 9); [392, 494, 587].forEach((f, i) => tone(f, f, 0.14, 'triangle', 0.07, i * 0.1)); }); if (t < 1.6) every('s', 0.12, dt, () => steam()); } },
    samgak: { len: 3.2, pose(p, t) { state.cheekSwell = t < 1.7 ? 1.2 + 0.3 * Math.sin(t * 13) : 0; p.headY = t > 0.9 && t < 1.7 ? -0.22 : 0; p.headZ = Math.sin(t * 3) * 0.06; p.arms = { lz: -0.5, rz: 0.5 + 0.7 * hill(0.7, 1.0, 1.6, 2.0, t), rx: -1.1 * hill(0.7, 1.0, 1.6, 2.0, t), lx: 0 }; p.rootY = t > 1.9 ? Math.abs(Math.sin((t - 1.9) * 6)) * 0.05 : 0; },
      fx(t) { step('g', 0, () => { const q = getFaceSurfacePoint(0.17, -0.2, 0.01); grain.position.copy(q.pos); grain.visible = true; grain.scale.set(0.032, 0.018, 0.016); setFace({ eyes: 'normal', mouth: 'w' }, 9); }); step('l', 1.75, () => { grain.visible = false; SoundFX.cheekPop(); setFace({ eyes: 'wink', mouth: 'open' }, 9); showSpeech('밥풀까지 날름! 한 톨도 안 남겼어요~ 🍙', 1800); }); } },
    daifuku: { len: 2.8, pose(p, t) { const w = Math.exp(-1.6 * t) * Math.sin(t * 11); p.squashY = 1 + 0.16 * w; p.squashXZ = 1 - 0.1 * w; p.headZ = Math.sin(t * 4) * 0.07; p.arms = { lz: -0.85, rz: 0.85, lx: -0.3, rx: -0.3 }; state.cheekSwell = 1.3; }, fx() { step('f', 0, () => { setFace({ eyes: 'happy', mouth: 'w' }, 9); tone(220, 620, 0.35, 'sine', 0.11); tone(620, 330, 0.3, 'sine', 0.09, 0.35); }); } },
    melon: { len: 2.9, pose(p, t) { const k = [0.25, 0.75, 1.25, 1.75].reduce((s, a) => s + hill(a - 0.16, a - 0.02, a + 0.02, a + 0.16, t), 0); p.headX = -0.13 * (1 - k) * hill(0, 0.2, 1.9, 2.1, t) + 0.14 * k; p.headY = t < 2 ? Math.sin(t * 2.2) * 0.3 : 0; p.arms = { lz: -0.7, rz: 0.7 }; p.rootY = t > 2.05 ? Math.abs(Math.sin((t - 2.05) * 8)) * 0.07 : 0; },
      fx(t) { step('f', 0, () => setFace({ eyes: 'squish', mouth: 'open' }, 9)); [0.25, 0.75, 1.25, 1.75].forEach((a, i) => step('s' + i, a, () => { const m = out(), y = Math.sin(a * 2.2) * 0.45; for (let k = 0; k < 2; k++) emit('seed', m, V(y + rnd(-0.2, 0.2), rnd(0.7, 1.3), rnd(1.3, 2.1)), { s: 0.018, life: 1.6, g: 5, floor: true }); tone(500 + i * 90, 180, 0.07, 'triangle', 0.12); })); step('h', 2.05, () => { setFace(happy, 9); SoundFX.cheekPop(); }); } },
    cone: { len: 3.3, pose(p, t) { const k = hill(0, 0.15, 2.1, 2.5, t); p.offX = Math.sin(t * 55) * 0.014 * k; p.headZ = Math.sin(t * 48) * 0.022 * k; p.headX = 0.12 * k; p.squashY = 1 - 0.035 * k; p.arms = { lz: -1.25 + 0.75 * (1 - k), rz: 1.25 - 0.75 * (1 - k), lx: -0.9 * k, rx: -0.9 * k }; },
      fx(t, dt) { step('f', 0, () => { setFace({ eyes: 'squish', mouth: 'w', brows: 'sad', tint: 'cold' }, 9); [1568, 1397, 1760, 1568].forEach((f, i) => tone(f, f, 0.12, 'sine', 0.05, i * 0.07)); }); if (t < 2.0) every('s', 0.08, dt, () => { const a = rnd(0, TAU); emit('snow', V(Math.cos(a) * rnd(0.5, 1), rnd(2.2, 2.7), 0.45 + Math.sin(a) * 0.4), V(rnd(-0.1, 0.1), -0.35, 0), { s: rnd(0.012, 0.024), life: 1.6, g: 0.3 }); }); step('h', 2.3, () => { setFace(happy, 9); showSpeech('휴~ 그래도 한 입만 더…! 🍦', 1500); }); } },
    goguma: { len: 3.0, pose(p, t) { const k = hill(0, 0.1, 1.5, 1.9, t); p.rootY = Math.abs(Math.sin(t * 11)) * 0.07 * k; p.headX = -0.05 * k + 0.1 * hill(1.7, 1.9, 2.3, 2.6, t); p.arms = { lz: -1.0 - Math.sin(t * 24) * 0.3 * k, rz: 1.0 + Math.sin(t * 24) * 0.3 * k, lx: -0.5, rx: -0.5 }; }, fx(t, dt) { step('f', 0, () => { setFace({ eyes: 'surprised', mouth: 'open' }, 9); tone(420, 900, 0.18, 'triangle', 0.1); }); if (t < 2.2) every('s', 0.06, dt, () => steam()); step('b', 1.6, () => { setFace({ eyes: 'closed', mouth: 'open' }, 9); tone(700, 420, 0.5, 'sine', 0.04); }); step('h', 2.3, () => { setFace(happy, 9); showSpeech('호호~ 꿀처럼 달아요! 🍠', 1500); }); } },
    lemon: { len: 3.0, pose(p, t) { const k = hill(0, 0.12, 1.7, 2.1, t); p.headZ = Math.sin(t * 34) * 0.055 * k; p.squashY = 1 - 0.09 * k + Math.sin(t * 34) * 0.012 * k; p.squashXZ = 1 + 0.045 * k; p.arms = { lz: -0.25 - 0.4 * (1 - k), rz: 0.25 + 0.4 * (1 - k), lx: -1.0 * k, rx: -1.0 * k }; p.rootY = 0.16 * hill(0, 0.08, 0.1, 0.25, t); }, fx(t) { step('f', 0, () => { setFace({ eyes: 'squish', mouth: 'frown', brows: 'sad', tint: 'sour' }, 9); tone(900, 1800, 0.3, 'sawtooth', 0.035); tone(1800, 700, 0.4, 'sawtooth', 0.03, 0.3); const h = getHeadScreenPos(0.1); spawnParticles(['⚡', '🍋', '💦'], h.x, h.y, 7); }); step('h', 2.05, () => { setFace({ eyes: 'wink', mouth: 'open' }, 9); showSpeech('…근데 자꾸 생각나는 맛이에요!', 1500); }); } },
    chili: { len: 3.8, pose(p, t) { const k = hill(0.5, 0.7, 2.5, 2.9, t); p.squashY = 1 + 0.05 * hill(0, 0.4, 0.45, 0.6, t); p.offX = Math.sin(t * 9) * 0.16 * k; p.rootY = Math.abs(Math.sin(t * 13)) * 0.09 * k; p.headX = -0.13 * k; p.arms = { lz: -1.2 - Math.sin(t * 22) * 0.35 * k + 0.6 * (1 - k), rz: 1.2 + Math.sin(t * 22) * 0.35 * k - 0.6 * (1 - k), lx: -0.2, rx: -0.2 }; p.tail = k > 0.3 ? 1 : 0; },
      fx(t, dt) { step('f', 0, () => { setFace({ eyes: 'surprised', mouth: 'w', tint: 'angry' }, 9); tone(200, 900, 0.55, 'sawtooth', 0.05); }); step('b', 0.55, () => { setFace({ eyes: 'squish', mouth: 'open', brows: 'angry', tint: 'angry' }, 9); tone(140, 70, 1.8, 'sawtooth', 0.05); }); if (t > 0.55 && t < 2.5) every('s', 0.028, dt, () => { const m = out(), hot = Math.random() < 0.4; emit(hot ? 'core' : 'fire', m, V(rnd(-0.22, 0.22), rnd(-0.05, 0.25), rnd(1.1, 1.7)), { s: hot ? 0.035 : 0.055, life: 0.45, g: -1.2, grow: 1.3 }); }); step('w', 2.6, () => { setFace({ eyes: 'closed', mouth: 'w' }, 9); steam(6); tone(600, 200, 0.7, 'sine', 0.05); }); step('h', 3.0, () => { setFace(happy, 9); showSpeech('휴… 매운맛 도전 성공! 😤', 1500); }); } },
    cookie: { len: 2.2, pose(p, t) { p.arms = { lz: -1.0, rz: 1.0, lx: -0.6, rx: -0.6 }; p.rootY = Math.abs(Math.sin(t * 6)) * 0.05; p.headZ = Math.sin(t * 5) * 0.06; }, fx() { step('f', 0, () => { setFace(happy, 9); tone(2000, 900, 0.04, 'square', 0.05); }); step('c', 0.8, openFortune); } },
    gold: { len: 4.0, pose(p, t) { const k = hill(0.2, 1.0, 2.8, 3.6, t); p.rootY = 0.3 * k + Math.sin(t * 5) * 0.02 * k; p.arms = { lz: -1.45, rz: 1.45, lx: -0.2, rx: -0.2 }; p.headX = -0.06 * k; p.tail = 1; spin = TAU * 2 * smooth(0.4, 3.2, t); }, fx(t, dt) { step('f', 0, () => { setFace(happy, 9); SoundFX.fanfare(); const h = getHeadScreenPos(0.2); if (window.GameEffects && GameEffects.burst) { try { GameEffects.burst(h.x, h.y + 60, 1.2); } catch (e) { /* effects are optional */ } } }); if (t < 3) every('s', 0.03, dt, () => { const a = rnd(0, TAU), r = rnd(0.7, 1.1); emit('spark', V(Math.cos(a) * r, rnd(0.1, 0.6), Math.sin(a) * r), V(0, rnd(0.9, 1.6), 0), { s: rnd(0.012, 0.026), life: 1.4, g: 0.2 }); }); } }
  };
  let spin = 0;
  POSE.body = (r) => { if (S.phase === 'react' && S.id === 'gold') r.rotation.y += spin; };

  function frame(dt) {
    FT += dt; stepParts(dt); if (!S.on) return;
    if (accFaceGroup.visible) accFaceGroup.visible = false; // masks are lifted while eating
    if (S.phase === 'idle') return;
    if (!active()) { finish(); return; } // another reaction took over
    const it = S.item; S.t += dt; it.updateWorldMatrix(true, false); it.userData.U.uInv.value.copy(it.matrixWorld).invert();
    const def = BY_ID[S.id]; mouthAt(_m);
    if (S.phase === 'drag') {
      follow(S.drag.x, S.drag.y - (S.drag.touch ? 46 : 0)); it.position.lerp(_p, 1 - Math.exp(-24 * dt)); it.rotation.z = Math.sin(FT * 6) * 0.06; it.rotation.y = Math.sin(FT * 2) * 0.25;
      const near = Math.hypot(it.position.x - _m.x, it.position.y + def.top * 0.5 - _m.y) < 0.62;
      if (near !== S.near) { S.near = near; setFace(near ? { eyes: 'happy', mouth: 'open' } : { eyes: 'normal', mouth: 'w' }, 1e6); if (near) tone(520, 780, 0.12, 'sine', 0.06); }
      if (S.auto) { S.auto += dt; const k = smooth(0, 0.45, S.auto - 0.001); S.drag.x = S.a0.x + (S.a1.x - S.a0.x) * k; S.drag.y = S.a0.y + (S.a1.y - S.a0.y) * k; if (S.auto > 0.6) { S.auto = 0; S.near = true; drop(); } }
    } else if (S.phase === 'back') { const k = smooth(0, 0.3, S.t); it.scale.setScalar(1 - k * 0.98); it.position.y = S.from.y - k * 0.9; if (S.t > 0.32) finish(); }
    else if (S.phase === 'eat') {
      const t = S.t, k = smooth(0, 0.35, t), dip = BITE_AT.reduce((s, a) => s + hill(a - 0.22, a - 0.02, a + 0.02, a + 0.2, t), 0), gone = smooth(GONE - 0.25, GONE, t);
      _d.set(_m.x + 0.0, _m.y - def.top - 0.045 + dip * 0.05 + (S.bites > 2 ? 0.1 : 0) * smooth(BITE_AT[2], GONE - 0.2, t), _m.z + 0.13 - dip * 0.055); it.position.lerpVectors(S.from, _d, k); it.rotation.set(-0.12, 0, Math.sin(t * 3) * 0.04 * (1 - gone)); it.scale.setScalar(Math.max(0.001, 1 - gone)); if (gone > 0) it.position.lerp(_m, gone);
      if (S.id === 'daifuku' && S.bites) { const s = 0.28 * BITE_AT.reduce((q, a) => q + hill(a + 0.02, a + 0.25, a + 0.3, a + 0.42, t), 0); it.scale.y *= 1 + s; it.position.y -= s * 0.12; }
      BITE_AT.forEach((a, i) => { step('o' + i, a - 0.24, () => setFace({ eyes: i ? 'happy' : 'normal', mouth: 'open' }, 1e6)); step('b' + i, a, () => { bite(it, i); S.bites++; crunch(i); for (let q = 0; q < 6; q++) emit(def.crumbs, V(_m.x + rnd(-0.08, 0.08), _m.y - 0.05, _m.z + 0.12), V(rnd(-0.5, 0.5), rnd(0.1, 0.8), rnd(0.1, 0.6)), { s: rnd(0.008, 0.017), life: 0.9, g: 4.5, floor: true }); }); step('c' + i, a + 0.12, () => setFace({ eyes: 'happy', mouth: 'w' }, 1e6)); });
      if (t > BITE_AT[0] + 0.12) state.cheekSwell = 0.7 + 0.45 * Math.sin(t * 15);
      step('g', GONE, () => { it.visible = false; tone(300, 520, 0.09, 'sine', 0.1); });
      if (t >= REACT_AT) { S.phase = 'react'; S.t = 0; S.done = {}; state.cheekSwell = 0; tasted(); }
    } else if (S.phase === 'react') { const R = REACT[S.id]; R.fx(S.t, dt); if (S.t >= R.len) finish(); }
  }

  // ---------- screen ----------
  const root = document.createElement('section'); root.id = 'snack-time'; root.className = 'play-screen'; root.setAttribute('aria-label', '간식 시간');
  root.innerHTML = `<div class="ps-top"><p class="ps-hint" aria-live="polite"><small>지금 먹고 싶은 간식은?</small><b></b></p><button type="button" class="ps-close" aria-label="간식 시간 닫기">✕</button></div>
    <div class="ps-tray"><p class="ps-title"><b>간식 시간</b><span class="ps-count"></span></p><p class="ps-help">간식을 끌어서 입에 가져다주세요. 눌러도 돼요.</p><div class="snack-grid"></div></div>
    <div class="ps-card" role="dialog" aria-label="오늘의 쪽지"><div class="fortune"><small>오늘의 쪽지</small><p class="f-line"></p><p class="f-item"></p><div class="f-btns"><button type="button" class="ps-btn f-wear">입어 보기</button><button type="button" class="ps-btn plain f-ok">좋아요</button></div></div></div>`;
  document.body.appendChild(root);
  const $ = (q) => root.querySelector(q), tray = $('.ps-tray'), grid = $('.snack-grid'), icons = {};
  const goldOpen = () => BASIC.every((s) => SNACK_LOG.tasted[s.id]);
  function drawIcons() { // pictures of the real models, drawn once
    if (icons.gold) return; const Z = 168, rt = new THREE.WebGLRenderTarget(Z, Z, { encoding: THREE.sRGBEncoding }), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 10), light = new THREE.DirectionalLight(0xffffff, 1.5); sc.environment = scene.environment; light.position.set(-1, 2, 3); sc.add(light, new THREE.AmbientLight(0xffffff, 0.75)); cam.position.set(0, 0.03, 1.5); cam.lookAt(0, 0.015, 0);
    const col = renderer.getClearColor(new THREE.Color()).clone(), al = renderer.getClearAlpha(), px = new Uint8Array(Z * Z * 4); renderer.setClearColor(0x000000, 0);
    SNACKS.forEach((s) => { const m = build(s.id), par = m.parent; m.position.set(0, 0, 0); m.rotation.set(0.05, -0.3, 0); m.scale.setScalar(1); m.visible = true; whole(m); sc.add(m); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam); renderer.readRenderTargetPixels(rt, 0, 0, Z, Z, px); icons[s.id] = pixelsToCanvas(px, Z, Z).toDataURL('image/png'); sc.remove(m); m.rotation.set(0, 0, 0); if (par) par.add(m); });
    renderer.setRenderTarget(null); renderer.setClearColor(col, al); rt.dispose();
  }
  function nextCraving() { const list = BASIC.filter((s) => isOpen('snack', s.id) && s.id !== S.craving && s.id !== S.id), fresh = list.filter((s) => !SNACK_LOG.tasted[s.id]); S.craving = pickRandom(fresh.length && Math.random() < 0.6 ? fresh : list).id; $('.ps-hint b').textContent = BY_ID[S.craving].hint; $('.ps-hint').classList.remove('new'); void root.offsetWidth; $('.ps-hint').classList.add('new'); }
  function renderTray() {
    const n = BASIC.filter((s) => SNACK_LOG.tasted[s.id]).length; $('.ps-count').textContent = `맛본 간식 ${n}/9`;
    grid.replaceChildren(...LevelPlan.inOrder('snack', SNACKS).map((s) => { const b = document.createElement('button'), shut = !isOpen('snack', s.id), locked = shut || (s.id === 'gold' && !goldOpen()); b.type = 'button'; b.dataset.snack = s.id; b.className = `snack${SNACK_LOG.tasted[s.id] ? ' done' : ''}${locked ? ' locked' : ''}`; b.innerHTML = `<img alt="" draggable="false" src="${icons[s.id]}"><span></span>`; b.lastElementChild.textContent = shut ? `🔒 Lv.${lockLevel('snack', s.id)}` : locked ? '???' : s.name; return b; }));
  }
  // drag from the tray, or a plain tap: the snack flies over by itself
  let press = null;
  grid.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.snack'); if (!b || press) return; e.preventDefault();
    if (b.classList.contains('locked')) { const id = b.dataset.snack; SoundFX.locked(); showToast('🔒', isOpen('snack', id) ? '9가지 맛을 모두 찾으면 열려요!' : `친밀도 Lv.${lockLevel('snack', id)}이 되면 '${BY_ID[id].name}'을(를) 먹을 수 있어요!`); return; }
    if (S.phase !== 'idle' && !(S.phase === 'react' && S.t > 1.2)) return;
    press = { id: b.dataset.snack, x: e.clientX, y: e.clientY, p: e.pointerId, t: performance.now(), far: false }; S.drag = { x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse' }; S.auto = 0; S.done = {}; if (!pick(press.id, e.clientX, e.clientY)) press = null;
  });
  window.addEventListener('pointermove', (e) => { if (!press || e.pointerId !== press.p) return; if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 12) press.far = true; S.drag.x = e.clientX; S.drag.y = e.clientY; });
  const up = (e) => {
    if (!press || e.pointerId !== press.p) return; const tap = !press.far && e.type === 'pointerup'; press = null; if (S.phase !== 'drag') return;
    if (tap) { turntableGroup.localToWorld(mouthAt(_m)); _m.y -= 0.12; _m.project(camera); S.a0 = { x: S.drag.x, y: S.drag.y }; S.a1 = { x: (_m.x + 1) / 2 * innerWidth, y: (1 - _m.y) / 2 * innerHeight + (S.drag.touch ? 46 : 0) }; S.auto = 0.001; } else drop();
  };
  window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  grid.addEventListener('keydown', (e) => { const b = e.target.closest('.snack'); if (!b || (e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); const r = b.getBoundingClientRect(), o = { pointerId: -1, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerType: 'mouse', bubbles: true }; b.dispatchEvent(new PointerEvent('pointerdown', o)); b.dispatchEvent(new PointerEvent('pointerup', o)); });

  // ---------- fortune cookie: one a day; the same day shows the same slip ----------
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  function wearables() { return [...ACCESSORIES.filter((d) => !d.mask && d.slot !== 'mask' && accessoryItemUnlocked(d)), ...COSTUMES.filter((d) => costumeUnlocked(d))]; }
  function openFortune() {
    let f = SNACK_LOG.fortune; if (!f || f.day !== today()) { const w = wearables(), last = f ? f.line : -1; let line; do line = Math.floor(Math.random() * FORTUNES.length); while (line === last); f = SNACK_LOG.fortune = { day: today(), line, item: w.length ? pickRandom(w).id : null }; saveProgress(); }
    const item = f.item && (ACC_BY_ID[f.item] || COS_BY_ID[f.item]); $('.f-line').textContent = FORTUNES[f.line]; $('.f-item').hidden = $('.f-wear').hidden = !item; if (item) $('.f-item').innerHTML = '<span>오늘의 행운 아이템</span><b></b>', $('.f-item b').textContent = item.name;
    root.classList.add('card'); document.body.classList.add('card-on'); [784, 988, 1175].forEach((n, i) => tone(n, n, 0.2, 'sine', 0.07, i * 0.09));
  }
  $('.f-ok').addEventListener('click', () => { root.classList.remove('card'); document.body.classList.remove('card-on'); });
  $('.f-wear').addEventListener('click', () => { const id = SNACK_LOG.fortune.item; close(); if (COS_BY_ID[id]) { if (!COS.active || COS.active.id !== id) setCostume(id); } else if (accEquipped[ACC_BY_ID[id].slot] !== id) equipAccessory(id); });

  function open() {
    if (S.on) return; closeMenuPanels(); if (state.clayMode) exitClayMode(); if (BUBBLE.on) exitBubbleMode(); stopEmote(); drawIcons();
    S.on = true; S.phase = 'idle'; document.body.classList.add('play-on'); root.classList.add('open'); accFaceGroup.visible = false; renderTray(); if (!S.craving) nextCraving(); resetViewFull(); DRESS.host = tray; DRESS.top = innerHeight > 600 ? 122 : 74; dressSync(true); dressFrame();
    showSpeech('간식 시간이다! 뭐 줄래요? 😋', 2400);
  }
  function close() { if (!S.on) return; press = null; if (S.phase !== 'idle') finish(); S.on = false; root.classList.remove('open', 'card'); document.body.classList.remove('play-on', 'card-on'); accFaceGroup.visible = true; DRESS.host = null; dressSync(false); }
  $('.ps-close').addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.on) close(); });
  document.getElementById('btn-snack').addEventListener('click', open);
  FACE_PALETTES.cold = { dark: '#6fa9dc', light: '#cfeaff' }; FACE_PALETTES.sour = { dark: '#c9cf2e', light: '#f4f79a' };
  FunPlay.hooks.push(frame);
  return { S, SNACKS, open, close, build, bite, whole, REACT, get busy() { return S.phase !== 'idle'; } };
})();
FunPlay.setBusy(() => (SnackTime.S.on && SnackTime.busy ? 'orbit' : false));
