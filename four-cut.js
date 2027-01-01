/* 네 컷 사진관: four photos in a row with a pose each, on one framed sheet (user 12-25: "추가하면 재밌을 컨텐츠"). Loaded after
   snack-time.js. The outfit the user chose is in every cut. The frame can still be changed afterwards: a shot keeps Chibion on a
   transparent background, so the booth backdrop belongs to the frame. Frames, names and drawings are our own; saving and sharing
   go through the same photo window as the camera (JPEG). */
window.FourCut = (() => {
  'use strict';
  const PI = Math.PI, TAU = PI * 2, clamp01 = (v) => Math.min(1, Math.max(0, v)), smooth = (a, b, t) => { const x = clamp01((t - a) / (b - a)); return x * x * (3 - 2 * x); };
  const ASPECT = 0.8, happy = { eyes: 'happy', mouth: 'open' };

  // ---------- poses: `at` = the moment the shutter clicks ----------
  const pose = (id, face, fn, body) => EMOTES.push({ id: 'cut_' + id, name: '', icon: '', hidden: true, keep: true, own: [], duration: 2.4, affection: 2, symbols: null, face, pose: fn, body, speech: '' });
  pose('smile', happy, (p, t) => { p.headZ = 0.12 * smooth(0, 0.5, t); p.arms = { lz: -0.9, rz: 0.9, lx: -0.25, rx: -0.25 }; });
  pose('wink', { eyes: 'wink', mouth: 'open' }, (p, t) => { const k = smooth(0, 0.5, t); p.headZ = -0.17 * k; p.rotZ = 0.05 * k; p.arms = { rz: 1.75 * k + 0.4 * (1 - k), rx: -0.45, lz: -0.75, lx: 0.06 }; });
  pose('jump', happy, (p, t) => { const k = clamp01((t - 0.9) / 0.9); p.rootY = 0.24 * Math.sin(PI * k); p.squashY = 1 + 0.05 * Math.sin(PI * k) - 0.06 * smooth(0.5, 0.85, t) * (1 - smooth(0.85, 1, t)); p.arms = { lz: -1.5, rz: 1.5, lx: -0.2, rx: -0.2 }; p.tail = 1; });
  pose('shy', { eyes: 'closed', mouth: 'w' }, (p, t) => { state.cheekSwell = 1.2; p.headZ = 0.1 * smooth(0, 0.5, t); p.headX = 0.08; p.arms = { lz: 0.35, rz: -0.35, lx: -1.75, rx: -1.75 }; });
  pose('back', { eyes: 'wink', mouth: 'open' }, (p, t) => { const k = smooth(0, 0.7, t); p.headY = 0.42 * k; p.headZ = 0.06 * k; p.arms = { lz: -1.0, rz: 1.0 }; p.tail = 1; }, (r, t) => { r.rotation.y -= 1.05 * smooth(0, 0.7, t) * (1 - smooth(2.0, 2.4, t)); });
  pose('surprise', { eyes: 'surprised', mouth: 'open' }, (p, t) => { const k = smooth(0.5, 0.7, t); p.rootY = 0.08 * k; p.headX = -0.07 * k; p.squashY = 1 + 0.04 * k; p.arms = { lz: -1.3 * k - 0.3, rz: 1.3 * k + 0.3, lx: -0.5, rx: -0.5 }; });
  const POSES = [
    { id: 'cut_smile', at: 1.2, icon: '😄', name: '활짝' }, { id: 'cut_wink', at: 1.2, icon: '😉', name: '윙크' }, { id: 'cut_jump', at: 1.35, icon: '🙌', name: '점프' }, { id: 'cut_shy', at: 1.2, icon: '☺️', name: '부끄' },
    { id: 'cut_back', at: 1.3, icon: '😏', name: '뒤태' }, { id: 'cut_surprise', at: 1.1, icon: '😮', name: '깜짝' }
  ];
  // Every emote of the emote menu is a pose as well, in the same order and with the same locks (user: "해금된 모든 감정표현 다 쓸 수
  // 있게"; old: a hand-written list held 4 of 23). The list comes from EMOTES, so a new emote appears here by itself.
  // SHOT = the second at which it reads best as a still; an emote without a line is caught halfway.
  const SHOT = { hello: 0.8, bow: 0.7, cheer: 1.93, love: 1.7, excited: 1.1, curious: 1.15, flower: 2.0, kiss: 1.2, shock: 0.9, cry: 1.0, angry: 1.4, sleep: 2.4, sneeze: 1.7, party: 0.7, peek: 2.6, dizzy: 2.4, gum: 2.0, hurry: 0.45, roll: 0.6, melt: 2.2, surprisebox: 2.2, raincloud: 3.2, soul: 2.0 };
  // these reach above the head (a jump, a rainbow, a curtain rail): the picture steps back a little for them, in world units
  const ROOM = { cut_jump: 0.3, cut_surprise: 0.1, cheer: 0.4, curious: 0.55, roll: 0.4, flower: 0.15, shock: 0.25, peek: 0.45, surprisebox: 0.45, raincloud: 0.35, dizzy: 0.15, soul: 0.15 };
  const emotePoses = () => LevelPlan.inOrder('emote', EMOTES.filter((d) => !d.hidden)).map((d) => ({ id: d.id, at: Math.min(3.3, SHOT[d.id] || d.duration / 2), icon: d.icon, name: d.name, emote: true }));
  const canPose = (p) => !p.emote || isOpen('emote', p.id);
  // what is worn or held gets a pose too: its own move, caught in the middle
  function itemPose() { const m = playableMoves().find((x) => x.move), e = m && EMOTES.find((d) => d.id === m.move); if (!e) return null;
    let best = e.duration * 0.5; if (e.body) { let least = 9; for (let t = e.duration * 0.3; t < e.duration * 0.8; t += 0.05) { const o = new THREE.Object3D(); e.body(o, t); const off = Math.abs(Math.sin(o.rotation.y / 2)) + Math.abs(t - best) * 0.02; if (off < least) { least = off; best = t; } } } // a turning move is caught facing the camera
    return { id: e.id, at: Math.min(3.3, best), icon: '✨', name: '내 소품' }; }
  const allPoses = () => { const it = itemPose(); return [...(it ? [it] : []), ...POSES, ...emotePoses()]; };

  // ---------- frames: everything is drawn here ----------
  const heart = (x, r) => { x.beginPath(); x.moveTo(0, r * 0.9); x.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.8, -r * 1.1, 0, -r * 0.35); x.bezierCurveTo(r * 0.8, -r * 1.1, r * 1.5, -r * 0.1, 0, r * 0.9); x.fill(); };
  const star = (x, r, n = 5, q = 0.48) => { x.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -PI / 2 + i * PI / n, R = i % 2 ? r * q : r; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * R, Math.sin(a) * R); } x.closePath(); x.fill(); };
  const at = (x, px, py, rot, fn) => { x.save(); x.translate(px, py); x.rotate(rot); fn(); x.restore(); };
  const chip = (x, r, a, b) => { x.fillStyle = a; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); x.fillStyle = b; for (let i = 0; i < 8; i++) { x.beginPath(); x.arc(0, 0, r, i * PI / 4 - 0.2, i * PI / 4 + 0.2); x.arc(0, 0, r * 0.68, i * PI / 4 + 0.2, i * PI / 4 - 0.2, true); x.fill(); } x.fillStyle = '#fffaf0'; x.beginPath(); x.arc(0, 0, r * 0.55, 0, TAU); x.fill(); x.fillStyle = b; heart(x, r * 0.26); };
  const strawberry = (x, r) => { x.fillStyle = '#f0425c'; x.beginPath(); x.moveTo(0, r); x.bezierCurveTo(-r * 1.25, r * 0.1, -r * 0.95, -r * 0.75, 0, -r * 0.55); x.bezierCurveTo(r * 0.95, -r * 0.75, r * 1.25, r * 0.1, 0, r); x.fill(); x.fillStyle = '#ffe9a8'; [[-0.35, -0.12], [0.3, -0.15], [0, 0.18], [-0.2, 0.45], [0.24, 0.4]].forEach(([a, b]) => { x.beginPath(); x.ellipse(a * r, b * r, r * 0.055, r * 0.09, 0, 0, TAU); x.fill(); }); x.fillStyle = '#5cb85c'; for (let i = 0; i < 5; i++) { x.save(); x.translate(0, -r * 0.55); x.rotate(-1.2 + i * 0.6); x.beginPath(); x.ellipse(0, -r * 0.24, r * 0.12, r * 0.3, 0, 0, TAU); x.fill(); x.restore(); } };
  const cloud = (x, r) => { x.beginPath(); [[-0.7, 0.1, 0.42], [-0.2, -0.18, 0.55], [0.38, -0.08, 0.46], [0.8, 0.14, 0.34]].forEach(([a, b, q]) => { x.moveTo(a * r + q * r, b * r); x.arc(a * r, b * r, q * r, 0, TAU); }); x.rect(-0.75 * r, 0.05 * r, 1.55 * r, 0.42 * r); x.fill(); };
  const daisy = (x, r, c = '#ffffff') => { x.fillStyle = c; for (let i = 0; i < 6; i++) { x.save(); x.rotate(i * PI / 3); x.beginPath(); x.ellipse(0, -r * 0.6, r * 0.3, r * 0.45, 0, 0, TAU); x.fill(); x.restore(); } x.fillStyle = '#ffc93c'; x.beginPath(); x.arc(0, 0, r * 0.32, 0, TAU); x.fill(); };
  const RND = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const spots = (seed, n, fn) => { const q = RND(seed); for (let i = 0; i < n; i++) fn(q() * 1200, q() * 1600, q(), i); };
  const FRAMES = [
    { id: 'cream', name: '크림', back: ['#fff3dc', '#ffd9b0'], ink: '#7a4a24', paint(x) { x.fillStyle = '#fff6e4'; x.fillRect(0, 0, 1200, 1600); x.fillStyle = '#ffe3b8'; for (let i = 0; i < 20; i++) for (let j = 0; j < 27; j++) { x.beginPath(); x.arc(30 + i * 60 + (j % 2) * 30, 30 + j * 60, 7, 0, TAU); x.fill(); } }, deco(x) { at(x, 72, 74, -0.2, () => chip(x, 62, '#ffc247', '#ef3d56')); at(x, 1126, 1392, 0.3, () => chip(x, 70, '#ffc247', '#ef3d56')); x.fillStyle = '#ff8fa8'; at(x, 1120, 76, 0.3, () => heart(x, 40)); at(x, 76, 1386, -0.3, () => heart(x, 36)); } },
    { id: 'chip', name: '빨간 칩', back: ['#ffe38a', '#ffb62e'], ink: '#fff6df', paint(x) { x.fillStyle = '#e8304a'; x.fillRect(0, 0, 1200, 1600); x.fillStyle = '#ffc93c'; for (let i = 0; i < 8; i++) { x.fillRect(i * 160 + 25, 0, 70, 30); x.fillRect(i * 160 + 25, 1570, 70, 30); } for (let i = 0; i < 10; i++) { x.fillRect(0, i * 166 + 30, 30, 74); x.fillRect(1170, i * 166 + 30, 30, 74); } }, deco(x) { x.fillStyle = '#ffd95e'; at(x, 600, 736, 0, () => star(x, 58)); at(x, 86, 1400, -0.3, () => star(x, 36)); at(x, 1118, 84, 0.3, () => star(x, 40)); } },
    { id: 'berry', name: '딸기밭', back: ['#ffeef3', '#ffc2d3'], ink: '#b32a4c', paint(x) { x.fillStyle = '#ffd3df'; x.fillRect(0, 0, 1200, 1600); x.fillStyle = '#ffe4ec'; for (let i = 0; i < 30; i++) x.fillRect(i * 80, 0, 40, 1600); }, deco(x) { [[70, 84, -0.3, 58], [1134, 730, 0.35, 54], [82, 1392, 0.2, 60]].forEach(([a, b, c, r]) => at(x, a, b, c, () => strawberry(x, r))); [[1118, 82, 50], [600, 742, 46], [1120, 1404, 54]].forEach(([a, b, r]) => at(x, a, b, 0.2, () => daisy(x, r))); } },
    { id: 'night', name: '별밤', back: ['#5a67b8', '#ffc3a8'], ink: '#fff3c4', paint(x) { const g = x.createLinearGradient(0, 0, 0, 1600); g.addColorStop(0, '#1d2256'); g.addColorStop(1, '#4b3f8f'); x.fillStyle = g; x.fillRect(0, 0, 1200, 1600); spots(77, 130, (a, b, r) => { x.fillStyle = `rgba(255, 244, 200, ${0.35 + r * 0.6})`; x.beginPath(); x.arc(a, b, 1.5 + r * 3.5, 0, TAU); x.fill(); }); }, deco(x) { x.fillStyle = '#ffe27a'; at(x, 1112, 94, 0.4, () => { x.beginPath(); x.arc(0, 0, 60, 0.5, TAU - 1.1); x.arc(20, -16, 48, TAU - 1.15, 0.45, true); x.fill(); }); [[78, 88, 44], [600, 738, 40], [94, 1398, 34], [1120, 1390, 46]].forEach(([a, b, r], i) => at(x, a, b, i * 0.3, () => star(x, r))); } },
    { id: 'sky', name: '구름', back: ['#d9f1ff', '#fff6e8'], ink: '#2b6a9b', paint(x) { const g = x.createLinearGradient(0, 0, 0, 1600); g.addColorStop(0, '#8fd0f7'); g.addColorStop(1, '#d8f1ff'); x.fillStyle = g; x.fillRect(0, 0, 1200, 1600); x.fillStyle = 'rgba(255,255,255,.75)'; spots(12, 14, (a, b, r) => at(x, a, b, 0, () => cloud(x, 50 + r * 70))); }, deco(x) { x.fillStyle = '#ffffff'; at(x, 96, 92, 0, () => cloud(x, 84)); at(x, 1100, 1394, 0, () => cloud(x, 92)); at(x, 600, 752, 0, () => cloud(x, 70)); ['#ff7a8a', '#ffc247', '#7ed08a'].forEach((c, i) => { x.strokeStyle = c; x.lineWidth = 13; x.beginPath(); x.arc(1112, 122, 76 - i * 15, PI, TAU); x.stroke(); }); } },
    { id: 'check', name: '민트 체크', back: ['#fffbe8', '#ffe7a3'], ink: '#1f6b58', paint(x) { for (let i = 0; i < 16; i++) for (let j = 0; j < 22; j++) { x.fillStyle = (i + j) % 2 ? '#f4fffa' : '#a8e6d1'; x.fillRect(i * 75, j * 75, 75, 75); } }, deco(x) { [[78, 80, '#ffffff'], [1122, 1396, '#ffd3e0'], [600, 738, '#fff1b8']].forEach(([a, b, c]) => at(x, a, b, 0.3, () => daisy(x, 60, c))); x.fillStyle = '#ff8fa8'; at(x, 1122, 80, 0.25, () => heart(x, 42)); at(x, 80, 1398, -0.25, () => heart(x, 42)); } }
  ];
  const CELL = { x: 50, y: 50, w: 536, h: 670, gap: 28 };
  const HAND = () => getComputedStyle(document.documentElement).getPropertyValue('--f-hand') || 'sans-serif'; // the date, written by hand
  const back = (f) => `linear-gradient(180deg, ${f.back[0]}, ${f.back[1]})`;
  function compose(frame, shots) {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 1600; const x = c.getContext('2d'); frame.paint(x);
    const box = (px, py, w, h, r) => { x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r); x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath(); };
    for (let i = 0; i < 4; i++) {
      const px = CELL.x + (i % 2) * (CELL.w + CELL.gap), py = CELL.y + (i >> 1) * (CELL.h + CELL.gap);
      x.fillStyle = '#ffffff'; box(px - 9, py - 9, CELL.w + 18, CELL.h + 18, 36); x.fill(); x.save(); box(px, py, CELL.w, CELL.h, 28); x.clip();
      const g = x.createLinearGradient(0, py, 0, py + CELL.h); g.addColorStop(0, frame.back[0]); g.addColorStop(1, frame.back[1]); x.fillStyle = g; x.fillRect(px, py, CELL.w, CELL.h); if (shots[i]) x.drawImage(shots[i], px, py, CELL.w, CELL.h); x.restore();
    }
    frame.deco(x); const d = new Date(); x.fillStyle = frame.ink; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '64px "Jua", sans-serif'; x.fillText(ChibiSettings.t('치비언 네 컷'), 600, 1486); x.font = `38px ${HAND()}`; x.fillText(`${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`, 600, 1546);
    return c;
  }

  // ---------- state and screen ----------
  const C = { on: false, room: 0, head: 0, browse: 0, step: 'setup', frame: FRAMES[0], booth: true, shots: [], plan: [], t: 0, last: 0, posed: false };
  const root = document.createElement('section'); root.id = 'four-cut'; root.className = 'play-screen'; root.setAttribute('aria-label', '네 컷 사진관');
  root.innerHTML = `<div class="fc-view" aria-hidden="true"><i></i><b class="fc-count"></b></div><div class="fc-flash"></div><div class="ps-top"><p class="ps-hint" aria-live="polite"><small>네 컷 사진관</small><b></b></p><button type="button" class="ps-close" aria-label="네 컷 사진관 닫기">✕</button></div>
    <div class="ps-tray"><div class="fc-setup"><p class="ps-title"><b>프레임 고르기</b><label class="fc-booth"><input type="checkbox" checked> 사진관 배경</label></p><div class="fc-frames"></div><button type="button" class="ps-btn fc-start">📸 네 장 찍기</button></div>
    <div class="fc-shoot"><p class="ps-title"><b>다음 포즈</b><span class="ps-count"></span></p><div class="fc-poses"></div></div></div>
    <div class="fc-result"><img class="fc-sheet" alt="네 컷 사진"><div class="fc-frames"></div><div class="f-btns"><button type="button" class="ps-btn plain fc-again">다시 찍기</button><button type="button" class="ps-btn fc-save">저장 · 공유</button></div></div>`;
  document.body.appendChild(root);
  const $ = (q) => root.querySelector(q), tray = $('.ps-tray'), view = $('.fc-view'), count = $('.fc-count'), hint = $('.ps-hint b'), thumbs = {};
  function drawFrames() {
    root.querySelectorAll('.fc-frames').forEach((box) => { box.replaceChildren(...FRAMES.map((f) => { if (!thumbs[f.id]) { const s = document.createElement('canvas'); s.width = 120; s.height = 160; s.getContext('2d').drawImage(compose(f, []), 0, 0, 120, 160); thumbs[f.id] = s.toDataURL('image/jpeg', 0.85); }
      const b = document.createElement('button'); b.type = 'button'; b.dataset.frame = f.id; b.className = f === C.frame ? 'on' : ''; b.innerHTML = `<img alt="" src="${thumbs[f.id]}"><span></span>`; const open = isOpen('frame', f.id); b.lastElementChild.textContent = open ? f.name : `🔒 Lv.${lockLevel('frame', f.id)}`; b.classList.toggle('locked', !open); return b; })); });
  }
  function drawPoses() { const next = C.plan[C.shots.length]; $('.fc-poses').replaceChildren(...allPoses().map((p) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.pose = p.id; b.className = next && next.id === p.id ? 'on' : ''; b.innerHTML = '<i></i><span></span>'; b.firstElementChild.textContent = p.icon; const open = canPose(p); b.lastElementChild.textContent = open ? p.name : `🔒 Lv.${lockLevel('emote', p.id)}`; b.classList.toggle('locked', !open); return b; })); const on = $('.fc-poses .on'); if (on) on.parentElement.scrollTo({ left: on.offsetLeft - on.parentElement.offsetLeft - 80, behavior: 'smooth' }); $('.ps-count').textContent = `${Math.min(4, C.shots.length + 1)}/4`; }
  // the part of the screen that goes into a cut
  function area() {
    const w = innerWidth, h = innerHeight, side = tray.offsetLeft > 0, right = side ? tray.offsetLeft - 8 : w, top = 70, bottom = side ? h - 8 : h - tray.offsetHeight - 10, H = Math.min(bottom - top, (right - 20) / ASPECT), W = H * ASPECT; return { x: (right - W) / 2, y: (top + bottom) / 2 - H / 2, w: W, h: H };
  }
  // no pedestal in the booth: a soft dark patch keeps the feet on the ground (the light's own shadow falls far to one side)
  const contact = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(70,40,16,.55)'); g.addColorStop(0.55, 'rgba(70,40,16,.3)'); g.addColorStop(1, 'rgba(70,40,16,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); m.rotation.x = -PI / 2; m.position.y = -0.255; m.visible = false; m.raycast = () => {}; scene.add(m); return m;
  })();
  function ground() { contact.visible = C.on; if (!C.on) return; const up = clamp01(characterRoot.position.y / 0.5); contact.material.opacity = 1 - 0.6 * up; contact.scale.set(1.15 - 0.3 * up, 0.8 - 0.2 * up, 1); }
  // The picture holds the figure from the feet to whatever is highest on the head (a tall hat was cut off; a plain head needs no empty sky).
  const _box = new THREE.Box3();
  function headTop() {
    let top = 0; characterRoot.updateMatrixWorld(true);
    (function scan(o) { if (!o.visible) return; if (o.isMesh) { const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); top = Math.max(top, _box.copy(g.boundingBox).applyMatrix4(o.matrixWorld).max.y); } o.children.forEach(scan); })(characterRoot);
    return top - characterRoot.position.y;
  }
  function fit() { DRESS.fit = { top: LP_FLOOR_Y + Math.min(3.5, Math.max(2.4, C.head)) + 0.2 + C.room, bottom: LP_FLOOR_Y - 0.24, aspect: ASPECT }; }
  function layout() { if (!C.on) return; dressFrame(); const a = area(); Object.assign(view.style, { left: `${a.x}px`, top: `${a.y}px`, width: `${a.w}px`, height: `${a.h}px` }); }
  function backdrop() { BG.off = C.on && C.booth; container.style.background = C.on && C.booth ? back(C.frame) : ''; }
  function setStep(s) {
    C.step = s; root.dataset.step = s; count.textContent = '';
    hint.textContent = { setup: '프레임을 고르고 찍기를 눌러요', shoot: '포즈를 고르고, 끌어서 돌려요', result: '완성! 친밀도 +40' }[s]; requestAnimationFrame(layout);
  }
  function start() { // four different poses; what is worn always gets its turn
    const it = itemPose(), pool = allPoses().filter((p) => (!it || p.id !== it.id) && canPose(p)).sort(() => Math.random() - 0.5); C.plan = pool.slice(0, 4); if (it) C.plan[Math.floor(Math.random() * 3) + 1] = it; if (!C.plan.some((p) => p.id === 'cut_smile')) C.plan[0] = POSES[0]; // a plain smile keeps every prop in the picture
    C.shots = []; C.t = 3.4; C.last = 0; C.browse = 0; C.posed = false; stopEmote(); setStep('shoot'); drawPoses();
  }
  function shutter() {
    const a = area(), g = renderer.domElement, k = g.width / innerWidth, s = document.createElement('canvas'); s.width = Math.round(Math.min(CELL.w * 1.4, a.w * k)); s.height = Math.round(s.width / ASPECT);
    renderer.render(scene, camera); s.getContext('2d').drawImage(g, a.x * k, a.y * k, a.w * k, a.h * k, 0, 0, s.width, s.height); // same task as the draw: the buffer is still there
    C.shots.push(s); root.classList.remove('flash'); void root.offsetWidth; root.classList.add('flash'); SoundFX.playTone(1500, 700, 0.05, 'square', 0.07); SoundFX.playTone(500, 240, 0.08, 'triangle', 0.09, 0.06);
  }
  function showResult() { stopEmote(); setStep('result'); const h = { x: innerWidth / 2, y: innerHeight * 0.4 }; $('.fc-sheet').src = compose(C.frame, C.shots).toDataURL('image/jpeg', 0.9); SoundFX.fanfare(); addAffection(40 / AFFECTION_RATE, h.x, h.y); spawnParticles(['✨', '🎉', '💛'], h.x, h.y, 8); }
  const rewind = () => { C.t = Math.max(C.t, 3.4); C.last = 0; if (C.posed) { C.posed = false; stopEmote(); } count.textContent = ''; }; // time to get into the new pose
  function frame(dt) {
    ground();
    if (!C.on) return;
    const p = C.plan[C.shots.length], room = C.step === 'shoot' ? ROOM[p.id] || 0 : C.step === 'done' ? C.room : 0;
    if (Math.abs(room - C.room) > 0.001) { C.room += (room - C.room) * (1 - Math.exp(-6 * dt)); fit(); dressFrame(); }
    if (C.step !== 'shoot') return;
    if (performance.now() < C.browse) { rewind(); return; } // no countdown while the long pose list is being looked through
    C.t -= dt;
    if (!C.posed && C.t <= p.at) { C.posed = true; startEmote(p.id); }
    const n = Math.ceil(C.t); if (n !== C.last && n > 0 && n < 4) { C.last = n; count.textContent = n; count.classList.remove('go'); void count.offsetWidth; count.classList.add('go'); SoundFX.playTone(n === 1 ? 880 : 660, n === 1 ? 880 : 660, 0.09, 'sine', 0.08); }
    if (C.t <= 0) { shutter(); count.textContent = ''; C.last = 0; C.posed = false; C.t = 3.6; if (C.shots.length === 4) { C.t = 1e9; C.end = 0.7; C.step = 'done'; setTimeout(() => { if (C.on && C.step === 'done') showResult(); }, 700); } else drawPoses(); }
  }
  root.addEventListener('click', (e) => {
    const f = e.target.closest('[data-frame]'), q = e.target.closest('[data-pose]');
    if (f && !isOpen('frame', f.dataset.frame)) { SoundFX.locked(); showToast('🔒', `친밀도 Lv.${lockLevel('frame', f.dataset.frame)}이 되면 '${FRAMES.find((x) => x.id === f.dataset.frame).name}' 프레임을 쓸 수 있어요!`); return; }
    if (f) { C.frame = FRAMES.find((x) => x.id === f.dataset.frame); drawFrames(); backdrop(); SoundFX.pop(); if (C.step === 'result') $('.fc-sheet').src = compose(C.frame, C.shots).toDataURL('image/jpeg', 0.9); }
    const w = q && C.step === 'shoot' && allPoses().find((x) => x.id === q.dataset.pose);
    if (w && !canPose(w)) { SoundFX.locked(); showToast('🔒', `친밀도 Lv.${lockLevel('emote', w.id)}이 되면 '${w.name}' 감정표현을 볼 수 있어요!`); return; }
    if (w) { C.plan[C.shots.length] = w; C.browse = 0; rewind(); SoundFX.pop(); drawPoses(); }
  });
  { const list = $('.fc-poses'), look = () => { C.browse = performance.now() + 1500; }; // the list's own scrolling (to the next pose) does not count
    ['pointerdown', 'wheel'].forEach((n) => list.addEventListener(n, look, { passive: true })); list.addEventListener('scroll', () => { if (performance.now() < C.browse) look(); }, { passive: true }); }
  $('.fc-booth input').addEventListener('change', (e) => { C.booth = e.target.checked; backdrop(); });
  $('.fc-start').addEventListener('click', start); $('.fc-again').addEventListener('click', () => { setStep('setup'); C.shots = []; });
  $('.fc-save').addEventListener('click', () => showPhoto(compose(C.frame, C.shots), 'chibion-4cut'));
  function open() {
    if (C.on) return;
    if (!isOpen('place', 'fourcut')) { SoundFX.locked(); showToast('🔒', `친밀도 Lv.${lockLevel('place', 'fourcut')}이 되면 네 컷 사진관이 열려요!`); return; }
    closeMenuPanels(); if (state.clayMode) exitClayMode(); if (BUBBLE.on) exitBubbleMode(); stopEmote();
    C.on = true; document.body.classList.add('play-on', 'fc-on'); root.classList.add('open'); if (document.fonts && document.fonts.load) { document.fonts.load('64px "Jua"', '치비언 네 컷'); document.fonts.load(`38px ${HAND()}`, '2027.01'); } drawFrames(); resetViewFull(); DRESS.host = tray; DRESS.top = 74; C.head = headTop(); fit(); dressSync(true); backdrop(); setStep('setup'); layout();
  }
  function close() { if (!C.on) return; C.on = false; C.step = 'setup'; C.shots = []; stopEmote(); root.classList.remove('open', 'flash'); document.body.classList.remove('play-on', 'fc-on'); DRESS.host = null; DRESS.fit = null; C.room = 0; dressSync(false); backdrop(); }
  $('.ps-close').addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && C.on && !document.getElementById('photo-modal').classList.contains('open')) close(); });
  window.addEventListener('resize', () => requestAnimationFrame(layout));
  document.getElementById('btn-fourcut').addEventListener('click', open);
  FunPlay.hooks.push(frame);
  return { C, POSES, FRAMES, allPoses, open, close, start, compose, area, shutter };
})();
FunPlay.setBusy(() => ((SnackTime.S.on && SnackTime.busy) || (FourCut.C.on && FourCut.C.step !== 'setup') ? 'orbit' : false));
