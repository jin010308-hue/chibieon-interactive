/* Moves behind the 상호작용 button for costumes and for the props that had none (user 12-25: "추가하고 싶은 기능이나 상호작용…
   적극적으로 반영해줘"). Loaded after new-emotes.js. A move is a hidden emote with `keep: true`: whatever is held or worn stays in place.
   pose/body work as in new-emotes.js; end() puts back every prop a move has touched and also runs when the move is cut short.
   PLAY_MOVES maps a costume or prop id to its move. Models are made on first use. */
const PLAY_MOVES = {}, PLAY_KIT = {}; // PLAY_KIT: the helpers below, for costume-moves.js
(() => {
  'use strict';
  const PI = Math.PI, TAU = PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const clamp01 = (v) => Math.min(1, Math.max(0, v)), smooth = (a, b, t) => { const x = clamp01((t - a) / (b - a)); return x * x * (3 - 2 * x); };
  const hill = (a, b, c, d, t) => smooth(a, b, t) * (1 - smooth(c, d, t));
  const once = (t, at, key, fn) => { const em = state.emote; if (em && t >= at && !em[key]) { em[key] = true; fn(); } };
  const puff = (list, n, dx = 0, dy = 0) => { const h = getHeadScreenPos(0.1); spawnParticles(list, h.x + dx, h.y + dy, n); };
  const tone = (list) => list.forEach(([f, at, d = 0.12, type = 'triangle', g = 0.06, to]) => SoundFX.playTone(f, to || f, d, type, g, at));
  const { mesh, tube, mix, gold } = PROP_KIT, ball = new THREE.SphereGeometry(1, 24, 16);
  const glow = (hex, o = 1) => new THREE.MeshBasicMaterial({ color: srgbColor(hex), transparent: true, opacity: o, toneMapped: false, depthWrite: o >= 1 });
  const lazy = {};
  // What a move sets down in front of Chibion stands further out while Chibion rides something: [x, y, z] per ride.
  const AHEAD = {
    cards: { p_duck: [0, 0.08, 0.36] }, decree: { p_duck: [0, 0.06, 0.4], bike: [0, 0, 0.14], moto: [0, 0, 0.1] },
    pin: { p_cloudride: [0.34, 0, 0.16], p_ufo: [0.3, 0, 0.16], p_duck: [0.26, 0, 0.12] },
    crystal: { p_cloudride: [0, 0, 0.18], p_duck: [0, 0, 0.5], moto: [0, 0, 0.36], bike: [0, 0, 0.32] },
    decks: { p_duck: [0, 0, 0.36], moto: [0, 0, 0.22], bike: [0, 0, 0.14] }, pot: { p_duck: [0, 0, 0.36], moto: [0, 0, 0.22], bike: [0, 0, 0.16] },
    tape: { p_ufo: [0, 0, 0.5], p_duck: [0, 0, 0.45], moto: [0, 0, 0.3], bike: [0, 0, 0.24] }, dolphins: { p_ufo: [0, 0, 0.36] }
  };
  function model(key, parent, build) { // built once, hidden with the other emote props
    if (!lazy[key]) { const g = lazy[key] = build(), at = new THREE.Group(); g.name = 'move_' + key; g.visible = false; g.traverse((m) => { if (m.isMesh && !m.material.transparent) m.castShadow = true; }); at.add(g); parent.add(at); ALL_PROPS.push(g); }
    const far = AHEAD[key] && AHEAD[key][accEquipped.ride]; lazy[key].parent.position.set(...(far || [0, 0, 0]));
    lazy[key].visible = true; return lazy[key];
  }
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; };
  const poly = (n, R, r) => { const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = PI / 2 + i * PI / n, q = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return s; };

  // The hand prop of the costume (or a held prop) keeps its direction in the room while its arm moves.
  const rArm = (x, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, 0, z));
  function level(side, twist) {
    const em = state.emote, k = 'level' + side; if (!em) return;
    if (!em[k]) {
      const held = side === 'R' && heldAccessory(), cos = COS.active, pose = held ? held.arms.r : cos && cos.arms && (typeof cos.arms === 'function' ? cos.arms(COS.t) : cos.arms)[side.toLowerCase()];
      const g = held ? held.group : cos && cos.parts && (cos.parts['arm' + side].children.map((c) => c.children[0]).find((c) => c && c.isGroup && cos.slotGroups.some((s) => s.group === c.parent && s.slot === 'hand')));
      if (!g || !pose) return;
      em[k] = { g, base: g.quaternion.clone(), room: rArm(pose.x, pose.z).multiply(g.quaternion) }; (em.undo = em.undo || []).push(() => g.quaternion.copy(em[k].base));
    }
    const a = side === 'L' ? leftArmPivot : rightArmPivot, q = rArm(a.rotation.x, a.rotation.z).invert(); if (twist) q.multiply(twist);
    em[k].g.quaternion.copy(q.multiply(em[k].room));
  }
  const undo = (fn) => { const em = state.emote; if (em && !em.kept) { em.kept = true; (em.undo = em.undo || []).push(fn); } };
  const acc = (id) => ACC_BY_ID[id].group;

  function move(ids, def) {
    const id = 'move_' + [].concat(ids)[0];
    EMOTES.push(Object.assign({ id, hidden: true, keep: true, own: [].concat(ids), affection: 4, symbols: null, name: '' }, def, { end(em) { (em.undo || []).forEach((f) => f()); } }));
    [].concat(ids).forEach((k) => { PLAY_MOVES[k] = { id, icon: def.icon }; });
  }
  const happy = { eyes: 'happy', mouth: 'open' }, wink = { eyes: 'wink', mouth: 'open' }, calm = { eyes: 'happy', mouth: 'w' };

  Object.assign(PLAY_KIT, { move, model, once, undo, puff, tone, glow, canvasTex, hill, smooth, clamp01, V, ball, happy, wink, calm });

  // ================= costumes =================
  move('dealer', { icon: '🃏', duration: 3.4, face: wink, sfx: 'pop', speech: '촤르륵~ 카드는 이렇게 펼치는 거예요! 🃏',
    pose(p, t) {
      const g = model('cards', characterRoot, () => {
        const G = new THREE.Group(), geo = WARDROBE.rounded(0.15, 0.215, 0.008, 0.016, 0.001), back = new THREE.PlaneGeometry(0.134, 0.199);
        const suits = ['♠', '♥', '♣', '♦', '♠', '♥', '★'], ranks = ['A', 'K', 'Q', 'J', '10', '9', ''];
        suits.forEach((s, i) => { const c = new THREE.Group(), red = s === '♥' || s === '♦'; c.add(mesh(geo, accMat('#ffffff', 0.35))); c.children[0].geometry.center();
          c.add(mesh(back, accMat('#ffffff', 0.4, 0, { map: canvasTex(134, 199, (x) => { x.fillStyle = '#fffdf8'; x.fillRect(0, 0, 134, 199); x.fillStyle = s === '★' ? '#e0a020' : red ? '#d8233a' : '#1c1c24'; x.textAlign = 'center'; x.font = 'bold 84px serif'; x.fillText(s, 67, 132); x.font = 'bold 34px Georgia,serif'; x.fillText(ranks[i], 24, 38); }) }), [0, 0, 0.0062])); G.add(c); });
        return G; });
      const out = 1 - smooth(2.75, 3.15, t);
      p.arms = { lz: -0.3 - 0.25 * smooth(0.3, 0.9, t) * out, rz: 0.3 + 0.25 * smooth(0.3, 0.9, t) * out, lx: -1.25, rx: -1.25 }; p.headX = 0.07; p.headZ = Math.sin(t * 3) * 0.05;
      g.children.forEach((c, i) => { const go = smooth(0.35 + i * 0.09, 0.95 + i * 0.09, t), fan = smooth(1.45, 1.85, t) * out, u = (i - 3) / 3, x = 0.42 - 0.84 * go; c.visible = t > 0.2 && t < 3.15;
        c.position.set(x * (1 - fan) + u * 0.36 * fan, 0.6 + Math.sin(go * PI) * 0.09 * (1 - fan) + fan * (0.1 - u * u * 0.09), 0.66 + i * 0.011 + fan * 0.03); c.rotation.set(-0.25 * (1 - fan), (1 - fan) * go * (1 - go) * 9, -u * 0.52 * fan); c.scale.setScalar(Math.max(0.01, smooth(0.2, 0.35, t) * out)); });
      once(t, 0.4, 'a', () => tone(Array.from({ length: 9 }, (_, i) => [900 + i * 90, i * 0.07, 0.04, 'square', 0.025]))); once(t, 1.6, 'b', () => { SoundFX.chipSpin(); puff(['♠️', '♥️', '♣️', '♦️', '✨'], 8); });
    } });

  move(['royal_red', 'royal_blue'], { icon: '📜', duration: 3.8, face: { eyes: 'normal', mouth: 'open' }, sfx: 'fanfare', speech: '어명이오~! 모두 행복할지어다! 📜',
    pose(p, t) {
      const g = model('decree', characterRoot, () => { const G = new THREE.Group(), paper = new THREE.PlaneGeometry(0.62, 0.5, 1, 14); paper.translate(0, -0.25, 0);
        const m = mesh(paper, accMat('#ffffff', 0.85, 0, { side: THREE.DoubleSide, map: canvasTex(372, 300, (x) => { x.fillStyle = '#fbf1d2'; x.fillRect(0, 0, 372, 300); x.strokeStyle = '#c9992f'; x.lineWidth = 7; x.strokeRect(14, 14, 344, 272); x.fillStyle = '#2a1a12'; x.textAlign = 'center'; x.font = 'bold 118px "Noto Serif KR","Noto Sans KR",serif'; x.fillText('행운', 178, 184); x.fillStyle = '#c4282e'; x.fillRect(296, 212, 44, 44); }) })); G.add(m);
        const rod = () => { const r = new THREE.Group(); r.add(mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.68, 18), accMat('#a3262b', 0.35), null, [0, 0, PI / 2])); [-1, 1].forEach((s) => r.add(mesh(ball, gold(), [s * 0.36, 0, 0], null, [0.038, 0.038, 0.038]))); return r; }; G.add(rod(), rod()); return G; });
      const k = smooth(0.35, 1.0, t) * (1 - smooth(3.2, 3.6, t)), pop = smooth(0, 0.25, t) * (1 - smooth(3.55, 3.75, t)); g.position.set(0, 0.76, 0.68); g.scale.setScalar(Math.max(0.01, pop)); g.children[0].scale.y = Math.max(0.02, k); g.children[2].position.y = -0.5 * k; g.children[0].rotation.x = g.children[2].rotation.x = 0;
      p.arms = { lz: -0.12, rz: 0.12, lx: -1.45, rx: -1.45 }; p.headX = 0.05; p.rotX = -0.04; once(t, 1.0, 'a', () => puff(['👑', '✨', '🎊'], 7));
    } });

  move('hanbok_boy', { icon: '🙇', duration: 3.6, face: calm, sfx: 'purr', speech: '새해 복 많이 받으세요~ 🧧',
    pose(p, t) { const k = hill(0.5, 1.2, 2.0, 2.7, t); p.arms = { lz: 0.42, rz: -0.42, lx: -1.25, rx: -1.25 }; p.rotX = 0.62 * k; p.headX = 0.18 * k; p.offZ = -0.12 * k; p.squashY = 1 - 0.07 * k; p.tail = 1; once(t, 2.7, 'a', () => { SoundFX.fanfare(); puff(['🧧', '💰', '✨', '💛'], 9); }); } });

  move('hanbok_girl', { icon: '💃', duration: 3.4, face: happy, sfx: 'chipSpin', speech: '빙그르르~ 치마가 꽃처럼 피어요! 🌸', symbols: { emojis: ['🌸', '✨'], every: 0.3, count: 1 },
    pose(p, t) { p.arms = { lz: -0.95, rz: 0.95, lx: -0.15, rx: -0.15 }; p.rootY = Math.abs(Math.sin(t * 4)) * 0.03; p.headZ = Math.sin(t * 3) * 0.08; }, body(r, t) { r.rotation.y += TAU * 2 * smooth(0.3, 2.9, t); } });

  move('chuseok', { icon: '🌕', duration: 4.4, face: { eyes: 'closed', mouth: 'w' }, sfx: 'purr', speech: '보름달님, 모두 행복하게 해주세요… 🌕',
    pose(p, t) {
      const g = model('moon', turntableGroup, () => { const G = new THREE.Group(), T = canvasTex(256, 256, (x) => { const q = x.createRadialGradient(110, 100, 10, 128, 128, 126); q.addColorStop(0, '#fffbe0'); q.addColorStop(0.8, '#ffe48a'); q.addColorStop(1, '#ffc94a'); x.fillStyle = q; x.beginPath(); x.arc(128, 128, 126, 0, TAU); x.fill(); x.fillStyle = 'rgba(222,160,60,.28)'; [[90, 90, 20], [160, 76, 13], [168, 150, 26], [98, 170, 15], [58, 134, 11]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); }); });
        G.add(mesh(new THREE.CircleGeometry(0.62, 48), new THREE.MeshBasicMaterial({ map: T, transparent: true, toneMapped: false, side: THREE.DoubleSide }))); G.add(mesh(new THREE.CircleGeometry(0.95, 48), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, map: canvasTex(128, 128, (x) => { const q = x.createRadialGradient(64, 64, 34, 64, 64, 64); q.addColorStop(0, 'rgba(255,226,130,.6)'); q.addColorStop(1, 'rgba(255,226,130,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); }) }), [0, 0, -0.02])); return G; });
      const up = smooth(0, 1.7, t), out = 1 - smooth(3.9, 4.3, t); g.position.set(-0.75, 0.7 + 1.75 * up, -1.15); g.scale.setScalar(Math.max(0.01, (0.55 + 0.45 * up) * out)); p.arms = { lz: 0.42, rz: -0.42, lx: -1.5, rx: -1.5 }; p.headX = 0.08; p.rotZ = Math.sin(t * 1.8) * 0.02;
      once(t, 1.6, 'a', () => { tone([[660, 0], [880, 0.14], [1320, 0.28, 0.4]]); puff(['✨', '🌾', '💛'], 6); }); once(t, 3.0, 'b', () => setFace(happy, 2));
    } });

  move('songpyeon', { icon: '😋', duration: 3.2, face: calm, sfx: 'cheekPop', speech: '오물오물… 꿀이 톡! 터졌어요 🍯',
    pose(p, t) { const chew = Math.sin(t * 13) * hill(0.2, 0.5, 2.4, 2.7, t); state.cheekSwell = 0.75 + 0.5 * chew; p.headX = 0.05 + chew * 0.04; p.headZ = chew * 0.05; p.squashY = 1 + chew * 0.008; for (let i = 0; i < 5; i++) once(t, 0.4 + i * 0.42, 'c' + i, () => tone([[320 + i * 30, 0, 0.06, 'sine', 0.05, 220]])); once(t, 2.5, 'a', () => { setFace(happy, 1.4); SoundFX.surprise(); puff(['🍯', '🌙', '💛'], 7); }); } });

  move('liberation', { icon: '🙌', duration: 3.6, face: happy, sfx: 'surprise', speech: '대한독립 만세! 만세! 만세! 🇰🇷', symbols: { emojis: ['🇰🇷', '✨'], every: 0.5, count: 1 },
    pose(p, t) { const u = t < 3.2 ? Math.max(0, Math.sin((t - 0.1) * PI / 0.52)) : 0, k = Math.pow(u, 0.6) * smooth(0, 0.2, t); p.arms = { lz: -0.6 - 1.55 * k, rz: 0.85 + 0.95 * k, lx: -0.2, rx: -0.45 }; p.rootY = 0.16 * k; p.headX = -0.06 * k; level('R'); for (let i = 0; i < 3; i++) once(t, 0.2 + i * 1.04, 'm' + i, () => tone([[523, 0, 0.14], [784, 0.1, 0.26]])); } });

  const burst = [];
  move('mens_yukata', { icon: '🎆', duration: 4.2, face: { eyes: 'surprised', mouth: 'open' }, sfx: 'pop', speech: '와~ 불꽃놀이다! 펑! 🎆',
    pose(p, t) {
      model('fireworks', turntableGroup, () => { const G = new THREE.Group(); [['#ff5a7a', -0.95, 2.45], ['#ffd23f', 0.95, 2.6], ['#58c7f3', 0, 2.95], ['#b388ff', -0.5, 2.85], ['#7ed957', 0.65, 2.3]].forEach(([c, x, y], i) => { const b = new THREE.Group(); b.position.set(x, y, -1.0); const M = glow(c, 1); M.transparent = true; for (let j = 0; j < 34; j++) { const u = Math.acos(1 - 2 * (j + 0.5) / 34), a = j * 2.39996, d = V(Math.sin(u) * Math.cos(a), Math.cos(u), Math.sin(u) * Math.sin(a) * 0.6), m = mesh(ball, M, null, null, [0.02, 0.02, 0.02]); m.userData.d = d; b.add(m); } b.userData.at = 0.3 + i * 0.62; burst.push(b); G.add(b); }); return G; });
      burst.forEach((b, i) => { const q = t - b.userData.at, k = clamp01(q / 1.1); b.visible = q > 0 && k < 1; if (!b.visible) return; const r = 0.62 * (1 - Math.pow(1 - k, 3)); b.children.forEach((m) => { m.position.copy(m.userData.d).multiplyScalar(r); m.position.y -= 0.28 * k * k; m.scale.setScalar(0.024 * (1 - k * 0.7)); }); b.children[0].material.opacity = 1 - k * k; once(t, b.userData.at, 'f' + i, () => tone([[260 - i * 20, 0, 0.25, 'triangle', 0.09, 50], [1600 + i * 120, 0.08, 0.2, 'sine', 0.02, 700]])); });
      p.arms = { lz: -1.0 - Math.sin(t * 6) * 0.1, rz: 1.0 + Math.sin(t * 6) * 0.1, lx: -0.2, rx: -0.2 }; p.headX = -0.14 * hill(0.1, 0.5, 3.6, 4.1, t); p.rootY = Math.abs(Math.sin(t * 5)) * 0.03; once(t, 1.4, 'h', () => setFace(happy, 3));
    } });

  move('furisode_kimono', { icon: '☂️', duration: 4.0, face: calm, sfx: 'purr', speech: '종이 양산이 빙글빙글~ 꽃비가 내려요 🌸', symbols: { emojis: ['🌸'], every: 0.35, count: 1 },
    pose(p, t) {
      const g = model('parasol', characterRoot, () => { const G = new THREE.Group(), T = canvasTex(512, 512, (x) => { x.translate(256, 256); x.fillStyle = '#f7a8c0'; x.beginPath(); x.arc(0, 0, 256, 0, TAU); x.fill(); x.fillStyle = '#fff6ee'; x.beginPath(); x.arc(0, 0, 186, 0, TAU); x.arc(0, 0, 120, 0, TAU, true); x.fill(); for (let i = 0; i < 8; i++) { x.save(); x.rotate(i / 8 * TAU); x.translate(0, -154); for (let j = 0; j < 5; j++) { x.rotate(TAU / 5); x.fillStyle = '#ee7fa2'; x.beginPath(); x.ellipse(0, -14, 9, 14, 0, 0, TAU); x.fill(); } x.fillStyle = '#ffd35c'; x.beginPath(); x.arc(0, 0, 6, 0, TAU); x.fill(); x.restore(); } x.strokeStyle = 'rgba(150,70,60,.55)'; x.lineWidth = 3; for (let i = 0; i < 24; i++) { x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(i / 24 * TAU) * 256, Math.sin(i / 24 * TAU) * 256); x.stroke(); } });
        const geo = new THREE.CircleGeometry(1.42, 48), P = geo.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, -0.34 * (1 - Math.hypot(P.getX(i), P.getY(i)) / 1.42)); geo.computeVertexNormals(); const spin = new THREE.Group(); spin.add(mesh(geo, accMat('#ffffff', 0.8, 0, { map: T, side: THREE.DoubleSide })), mesh(new THREE.TorusGeometry(1.42, 0.014, 8, 72), gold())); G.add(spin); return G; });
      const k = smooth(0.05, 0.7, t) * (1 - smooth(3.5, 3.9, t)); g.position.set(0.12, 1.5, -1.02); g.rotation.set(-0.12, 0, -0.1); g.scale.set(Math.max(0.01, k), Math.max(0.01, k), 1); g.children[0].rotation.z = t * 1.3; p.headZ = Math.sin(t * 1.9) * 0.1; p.rotY = Math.sin(t * 1.4) * 0.16;
    } });

  move('ref_qipao', { icon: '🏮', duration: 4.2, face: happy, sfx: 'purr', speech: '소원을 담아서, 등불아 날아라~ 🏮',
    pose(p, t) {
      const g = model('lanterns', turntableGroup, () => { const G = new THREE.Group(); [-1, 1, 0].forEach(() => { const l = new THREE.Group(), body = mesh(ball, accMat('#e2323a', 0.6, 0, { emissive: srgbColor('#ff5a1a'), emissiveIntensity: 0.75 }), null, null, [0.2, 0.17, 0.2]); l.add(body); for (let i = 0; i < 6; i++) l.add(mesh(new THREE.TorusGeometry(0.2, 0.004, 6, 40), gold(), null, [0, i * PI / 6, 0], [1.005, 0.855, 1])); [-1, 1].forEach((s) => l.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 24), gold(), [0, s * 0.165, 0]))); l.add(mesh(new THREE.CylinderGeometry(0.008, 0.03, 0.17, 12), accMat('#e0b04a', 0.7), [0, -0.27, 0])); G.add(l); }); return G; });
      g.children.forEach((l, i) => { const q = Math.max(0, t - i * 0.35), x = [-1.12, 1.12, 0.05][i], z = [0.35, 0.3, -1.05][i]; l.position.set(x + Math.sin(t * 1.6 + i) * 0.06, 0.55 + q * q * 0.16 + (i === 2 ? 0.9 : 0), z); l.rotation.set(0, t * 0.5, Math.sin(t * 2 + i) * 0.07); l.scale.setScalar(Math.max(0.01, smooth(0, 0.5, q) * (1 - smooth(3.6, 4.1, t)))); });
      p.arms = { lz: -1.0 - 0.6 * smooth(0.4, 2, t), rz: 1.0 + 0.6 * smooth(0.4, 2, t), lx: -0.35, rx: -0.35 }; p.headX = -0.12 * smooth(0.6, 2, t); once(t, 0.6, 'a', () => tone([[523, 0, 0.3, 'sine'], [659, 0.25, 0.3, 'sine'], [784, 0.5, 0.3, 'sine'], [1047, 0.75, 0.6, 'sine']]));
    } });

  move('ref_hanfu', { icon: '🦋', duration: 4.2, face: calm, sfx: 'purr', speech: '소매를 펼치니 나비가 찾아왔어요 🦋',
    pose(p, t) {
      const g = model('butterflies', turntableGroup, () => { const G = new THREE.Group(), w = new THREE.Shape(); w.moveTo(0, 0); w.bezierCurveTo(0.03, 0.12, 0.15, 0.14, 0.14, 0.05); w.bezierCurveTo(0.14, 0.01, 0.07, 0, 0.05, -0.01); w.bezierCurveTo(0.11, -0.03, 0.09, -0.11, 0.045, -0.09); w.bezierCurveTo(0.015, -0.075, 0, -0.03, 0, 0); const geo = new THREE.ShapeGeometry(w, 14); ['#5fc8e8', '#ffb3d1', '#ffd86a', '#b9a2ff', '#8fe0b0'].forEach((c) => { const b = new THREE.Group(), M = accMat(c, 0.45, 0, { side: THREE.DoubleSide, emissive: srgbColor(c), emissiveIntensity: 0.25 }); [1, -1].forEach((s) => { const q = new THREE.Group(); q.add(mesh(geo, M, null, null, [s, 1, 1])); b.add(q); }); b.add(mesh(ball, accMat('#3a2f3f', 0.5), null, null, [0.009, 0.055, 0.009])); b.scale.setScalar(1.15); G.add(b); }); return G; });
      const io = hill(0, 0.7, 3.5, 4.1, t); g.children.forEach((b, i) => { const a = t * (0.9 + i * 0.07) + i * 1.26, r = 1.22 + (1 - io) * 1.2; const low = smooth(0.1, 0.65, Math.cos(a)); b.position.set(Math.sin(a) * r, (0.75 + i * 0.3) * (1 - low) + 0.42 * low + Math.sin(t * 2.3 + i) * 0.1, Math.cos(a) * r); /* passes in front below the face */ b.rotation.set(0.5, a + PI / 2, 0); const f = Math.sin(t * 17 + i) * 0.85; b.children[0].rotation.y = -f; b.children[1].rotation.y = f; b.scale.setScalar(Math.max(0.01, 1.15 * io)); });
      const s = Math.sin(t * 1.9); p.arms = { lz: -1.0 - s * 0.35, rz: 1.0 - s * 0.35, lx: -0.35, rx: -0.35 }; p.rotZ = s * 0.06; p.headZ = -s * 0.08; p.offX = s * 0.06;
    } });

  move('t_seoul', { icon: '📍', duration: 3.4, face: wink, sfx: 'pop', speech: '여기가 바로 핫플! 인증 완료~ 📍',
    pose(p, t) {
      const g = model('pin', turntableGroup, () => { const G = new THREE.Group(), M = accMat('#ff4b55', 0.22, 0.05, { envMapIntensity: 0.9 }); G.add(new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0], [0.03, 0.06], [0.1, 0.2], [0.17, 0.34], [0.19, 0.45], [0.17, 0.55], [0.11, 0.62], [0.001, 0.645]].map(([x, y]) => new THREE.Vector2(x, y)), 36), M), mesh(ball, accMat('#ffffff', 0.3), [0, 0.45, 0.115], null, [0.1, 0.1, 0.09])); return G; });
      const f = t - 0.25, y = f < 0.4 ? 1.9 * (1 - Math.pow(f / 0.4, 2)) : Math.abs(Math.sin((f - 0.4) * 8)) * 0.3 * Math.exp(-4 * (f - 0.4)); g.position.set(0.82, Math.max(0, y) + 0.02, 0.3); g.rotation.y = t * 2; g.visible = f > 0; g.scale.setScalar(Math.max(0.01, 1 - smooth(3.0, 3.3, t)));
      p.rootY = Math.max(0, Math.sin((t - 0.6) * 6)) * 0.12 * hill(0.5, 0.7, 2.2, 2.6, t); p.arms = { lx: 0, lz: -0.75 }; once(t, 0.65, 'a', () => { tone([[880, 0, 0.08], [1320, 0.09, 0.22]]); puff(['📍', '✨', '🇰🇷'], 6); });
    } });

  const swirl = [];
  move('t_blossom', { icon: '🌸', duration: 4.0, face: happy, sfx: 'chipSpin', speech: '꽃바람이 불어요~ 휘리릭! 🌸',
    pose(p, t) {
      model('swirl', turntableGroup, () => { const G = new THREE.Group(), s = new THREE.Shape(); s.moveTo(0, -0.05); s.bezierCurveTo(0.055, -0.02, 0.05, 0.05, 0.012, 0.055); s.lineTo(0, 0.04); s.lineTo(-0.012, 0.055); s.bezierCurveTo(-0.05, 0.05, -0.055, -0.02, 0, -0.05); const geo = new THREE.ShapeGeometry(s, 8), M = ['#ffb7cd', '#ffd9e4', '#ff94b4'].map((c) => accMat(c, 0.6, 0, { side: THREE.DoubleSide })); for (let i = 0; i < 48; i++) { const m = mesh(geo, M[i % 3]); swirl.push(m); G.add(m); } return G; });
      const io = hill(0.1, 0.8, 3.2, 3.9, t); swirl.forEach((m, i) => { const k = (t * 0.32 + i / 48) % 1, a = k * TAU * 1.6 + i * 2.4 + t * 1.6, r = 1.05 + 0.3 * k; m.position.set(Math.sin(a) * r, 0.1 + k * 2.6, Math.cos(a) * r); m.rotation.set(t * 3 + i, t * 2 + i, i); m.scale.setScalar(Math.max(0.01, 1.25 * io * Math.sin(k * PI))); });
      p.headZ = Math.sin(t * 2.4) * 0.1; p.rootY = Math.abs(Math.sin(t * 2.4)) * 0.04;
    }, body(r, t) { r.rotation.y += TAU * smooth(0.5, 2.4, t); } });

  move('t_seonbi', { icon: '🪭', duration: 4.0, face: calm, sfx: 'purr', speech: '얼쑤~ 부채춤 한 자락 추어 보세! 🪭', symbols: { emojis: ['🎶'], every: 0.7, count: 1 },
    pose(p, t) { const s = Math.sin(t * 2.2), io = hill(0, 0.4, 3.4, 3.9, t); p.arms = { lz: -0.55 - 0.45 * (0.5 - s * 0.5) * io, rz: 1.3 - 0.35 * (0.5 - s * 0.5) * io, lx: -0.2, rx: -0.7 }; p.offX = s * 0.1 * io; p.rotZ = -s * 0.08 * io; p.headZ = s * 0.1 * io; p.rotY = s * 0.25 * io; p.rootY = Math.abs(Math.cos(t * 2.2)) * 0.035 * io; for (let i = 0; i < 5; i++) once(t, 0.2 + i * 0.71, 'd' + i, () => tone([[i % 2 ? 160 : 110, 0, 0.16, 'sine', 0.13, 60], [330 + [0, 60, 110, 60, 0][i], 0.02, 0.4, 'triangle', 0.04]])); } });

  const beams = [];
  move('t_kpop', { icon: '🕺', duration: 4.4, face: wink, speech: '뮤직 큐! 오늘 센터는 저예요~ 🎤', symbols: { emojis: ['🎵', '⭐', '💜'], every: 0.45, count: 1 },
    pose(p, t) {
      model('beams', turntableGroup, () => { const G = new THREE.Group(); ['#ff4fa0', '#4fb8ff', '#ffd23f', '#8f6bff'].forEach((c, i) => { const geo = new THREE.CylinderGeometry(0.03, 0.42, 3.6, 28, 1, true); geo.translate(0, -1.8, 0); const m = mesh(geo, new THREE.MeshBasicMaterial({ color: srgbColor(c), transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false }), [[-1.5, 3.6, -1], [1.5, 3.6, -1], [-0.6, 3.7, -1.3], [0.6, 3.7, -1.3]][i]); m.userData.i = i; beams.push(m); G.add(m); }); return G; });
      const io = hill(0, 0.35, 3.9, 4.3, t), b = t * TAU / 1.0, s = Math.sin(b), h = Math.abs(Math.sin(b)); beams.forEach((m, i) => { m.rotation.z = (i % 2 ? -1 : 1) * (0.42 + 0.22 * Math.sin(t * 2.4 + i)); m.rotation.x = -0.2 + 0.12 * Math.sin(t * 3 + i * 2); m.material.opacity = 0.24 * io * (0.65 + 0.35 * Math.sin(b * 2 + i)); });
      p.arms = { rz: 0.35 + io * (1.0 + 0.75 * s), rx: -0.3 }; p.offX = s * 0.12 * io; p.rotZ = -s * 0.1 * io; p.headZ = s * 0.12 * io; p.rootY = h * 0.06 * io; p.squashY = 1 - 0.03 * (1 - h) * io; p.tail = 1;
      for (let i = 0; i < 8; i++) once(t, 0.1 + i * 0.5, 'k' + i, () => tone([[120, 0, 0.14, 'sine', 0.16, 45], [[440, 554, 659, 880, 659, 554, 740, 880][i], 0, 0.2, 'sawtooth', 0.022], [[440, 554, 659, 880, 659, 554, 740, 880][i] * 1.5, 0.25, 0.14, 'square', 0.014]]));
    }, body(r, t) { r.rotation.y += TAU * smooth(2.5, 3.1, t); } });

  move('t_soccer', { icon: '⚽', duration: 4.2, face: happy, sfx: 'boing', speech: '통! 통! 통! 헤딩 저글링이에요 ⚽',
    pose(p, t) {
      const b = COS.active && COS.active.parts && COS.active.parts.floor.children[0]; if (!b) return; const home = state.emote.home || (state.emote.home = b.position.clone()); undo(() => b.position.copy(home));
      const top = 2.42, T = 0.62, a = 0.55, n = Math.floor((t - a) / T); // up on to the ring, four headers, and back to its place
      if (t < a) { const k = clamp01(t / a); b.position.set(home.x * (1 - k), home.y + (top - home.y) * k + Math.sin(k * PI) * 0.5, home.z * (1 - k) + 0.55 * Math.sin(k * PI)); }
      else if (n < 4) { const u = (t - a) / T - n; b.position.set(0.05 * Math.sin(n * 2), top + 1.5 * u * (1 - u), 0); once(t, a + n * T, 'n' + n, () => { SoundFX.boing(); puff(['⭐'], 1); }); p.rootY = 0.07 * Math.max(0, 1 - Math.min(u, 1 - u) * 6); p.headX = -0.05; }
      else { const k = clamp01((t - a - 4 * T) / 0.75), f = Math.max(0, t - a - 4 * T - 0.75); b.position.set(home.x * k + Math.sin(k * PI) * 0.75, top + (home.y - top) * k * k + (f ? Math.abs(Math.sin(f * 9)) * 0.14 * Math.exp(-5 * f) : 0), home.z * k); }
      once(t, 3.3, 'z', () => puff(['🎉', '⚽', '👏'], 7));
    } });

  move('t_taekwondo', { icon: '🥋', duration: 3.2, face: { eyes: 'normal', mouth: 'w', brows: 'angry' }, speech: '기합 넣고… 얍!! 🥋',
    pose(p, t) {
      const g = model('board', characterRoot, () => { const G = new THREE.Group(), T = canvasTex(128, 256, (x) => { x.fillStyle = '#e2b679'; x.fillRect(0, 0, 128, 256); x.strokeStyle = 'rgba(150,95,40,.4)'; x.lineWidth = 3; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(8 + i * 14, 0); x.bezierCurveTo(16 + i * 14, 80, i * 14, 170, 10 + i * 14, 256); x.stroke(); } }); [-1, 1].forEach((s) => { const h = new THREE.Group(); h.add(mesh(new THREE.BoxGeometry(0.255, 0.5, 0.035), accMat('#ffffff', 0.7, 0, { map: T }), [s * 0.1275, 0, 0])); G.add(h); }); return G; });
      const hit = 1.05, q = t - hit, k = clamp01(q * 6); g.position.set(0.1, 0.72, 1.12); g.scale.setScalar(Math.max(0.01, smooth(0, 0.25, t) * (1 - smooth(2.5, 2.8, t))));
      g.children.forEach((h, i) => { const s = i ? 1 : -1, f = Math.max(0, q); h.position.set(s * (0.32 * k + 0.35 * f), 0.5 * f * k - 2.1 * f * f, 0.25 * k); h.position.y = Math.max(-0.66, h.position.y); h.rotation.set(-f * 3 * (h.position.y > -0.65 ? 1 : 0), s * 0.7 * k, -s * f * 4 * (h.position.y > -0.65 ? 1 : 0.2)); });
      const wind = hill(0.35, 0.8, 0.95, 1.04, t), punch = smooth(0.98, hit, t) * (1 - smooth(1.7, 2.3, t)); p.arms = { lz: -0.35, lx: -1.3 + 0.7 * punch, rz: 0.35 - 0.33 * punch, rx: -0.7 + 0.75 * wind - 0.85 * punch }; p.rotY = 0.28 * wind - 0.26 * punch; p.offZ = 0.14 * punch - 0.06 * wind; p.rotX = 0.08 * punch;
      once(t, hit, 'a', () => { tone([[240, 0, 0.12, 'square', 0.09, 70], [1500, 0, 0.05, 'sawtooth', 0.05, 300], [90, 0.02, 0.2, 'sine', 0.16, 45]]); setFace({ eyes: 'squish', mouth: 'open', brows: 'angry' }, 0.8); puff(['💥', '🪵', '⭐'], 8, 0, 130); }); once(t, 1.95, 'b', () => { setFace(happy, 1.4); showSpeech('격파 성공! 태권! 🥋', 1500); });
    } });

  const spots = [];
  move('t_suit', { icon: '🪩', duration: 4.4, face: { eyes: 'flat', mouth: 'w' }, speech: '조명 켜주세요~ 댄스 타임! 🪩', symbols: { emojis: ['🎶', '✨'], every: 0.5, count: 1 },
    pose(p, t) {
      const g = model('disco', turntableGroup, () => { const G = new THREE.Group(), s = new THREE.Group(), M = accMat('#eef2f8', 0.08, 0.95, { envMapIntensity: 1.6, flatShading: true }); s.add(mesh(new THREE.SphereGeometry(0.26, 18, 12), M)); s.add(mesh(new THREE.TorusGeometry(0.262, 0.012, 8, 40), gold(), null, [PI / 2, 0, 0])); G.add(s, mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.4, 8), accMat('#9aa2ad', 0.4, 0.6), [0, 0.95, 0])); ['#ff5a9a', '#5ad1ff', '#ffe45a', '#9b7bff', '#6dffb0'].forEach((c, i) => { for (let j = 0; j < 5; j++) { const d = mesh(new THREE.CircleGeometry(0.07, 18), glow(c, 0.75), null, [-PI / 2, 0, 0]); d.userData.a = i * 1.257 + j * 0.9; d.userData.r = 0.5 + j * 0.14; spots.push(d); } }); return G; }); // light dots lie on the pedestal
      const dots = model('discoDots', turntableGroup, () => { const G = new THREE.Group(); spots.forEach((d) => G.add(d)); return G; });
      const io = hill(0.05, 0.6, 3.9, 4.3, t); g.position.set(-0.98, 4.0 - 1.45 * io, -0.35); g.children[0].rotation.y = t * 1.6; spots.forEach((d) => { const a = d.userData.a + t * 1.1; d.position.set(Math.sin(a) * d.userData.r, 0.012, Math.cos(a) * d.userData.r); d.material.opacity = 0.7 * io; }); dots.visible = io > 0.02;
      const b = t * TAU / 1.0, s = Math.sin(b), h = Math.abs(Math.sin(b)); p.arms = { lz: 0.4 - io * (1.3 + 1.0 * Math.max(0, s)), rz: -0.35 + io * (1.3 + 1.0 * Math.max(0, -s)), lx: -1.2 + 0.85 * io, rx: -1.0 + 0.65 * io }; p.offX = s * 0.14 * io; p.rotZ = -s * 0.11 * io; p.headZ = s * 0.1 * io; p.rootY = h * 0.09 * io;
      for (let i = 0; i < 8; i++) once(t, 0.1 + i * 0.5, 'k' + i, () => tone([[110, 0, 0.13, 'sine', 0.17, 45], [[220, 220, 262, 294, 330, 294, 262, 220][i], 0.24, 0.16, 'sawtooth', 0.03]]));
    }, body(r, t) { r.rotation.y += TAU * smooth(2.55, 3.05, t); } });

  move('t_hanyang', { icon: '📸', duration: 3.8, face: { eyes: 'surprised', mouth: 'w' }, sfx: 'pop', speech: '두리번두리번… 앗, 경치가 끝내줘요! 📸',
    pose(p, t) { const look = hill(0.1, 0.4, 1.0, 1.2, t) - hill(1.0, 1.35, 1.8, 2.0, t); p.headY = 0.38 * look; p.rotY = 0.22 * look; const k = hill(2.0, 2.3, 2.9, 3.3, t); p.arms = { lz: -0.55 + 0.3 * k, lx: -1.0 - 0.3 * k }; p.rootY = 0; level('L'); once(t, 2.1, 'f', () => setFace(wink, 1.6)); once(t, 2.5, 'a', () => { tone([[1500, 0, 0.05, 'square', 0.06, 900], [900, 0.06, 0.08, 'square', 0.05, 500]]); shutterFlashEl.classList.add('flash'); requestAnimationFrame(() => requestAnimationFrame(() => shutterFlashEl.classList.remove('flash'))); puff(['📸', '🏯', '✨'], 7); }); } });

  const drops = [];
  move('t_busan', { icon: '🏄', duration: 4.4, face: happy, sfx: 'boing', speech: '파도 온다~ 서핑 고고! 🏄',
    pose(p, t) {
      const g = model('surf', turntableGroup, () => { const G = new THREE.Group(), T = canvasTex(256, 64, (x) => { x.fillStyle = '#ffd35c'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#ff6f7d'; x.fillRect(0, 18, 256, 8); x.fillRect(0, 38, 256, 8); x.fillStyle = '#fff'; x.fillRect(0, 28, 256, 8); }); const board = new THREE.Group(), geo = new THREE.SphereGeometry(1, 40, 20), U = geo.attributes.uv, P = geo.attributes.position; for (let i = 0; i < U.count; i++) U.setXY(i, P.getX(i) * 0.5 + 0.5, P.getZ(i) * 0.5 + 0.5); board.add(mesh(geo, accMat('#ffffff', 0.2, 0, { map: T, envMapIntensity: 0.9 }), null, null, [1.0, 0.045, 0.34])); G.add(board);
        const wave = new THREE.Group(), W = accMat('#3fb8e8', 0.12, 0.05, { transparent: true, opacity: 0.86, envMapIntensity: 1 }); for (let i = 0; i < 9; i++) { const u = (i - 4) / 4; wave.add(mesh(ball, W, [u * 1.05, 0.02 + 0.1 * Math.cos(u * 1.5), -0.02 - 0.32 * (1 - u * u)], null, [0.24, 0.13 + 0.11 * (1 - Math.abs(u)), 0.2])); } for (let i = 0; i < 12; i++) wave.add(mesh(ball, accMat('#ffffff', 0.7), [-1.15 + i * 0.21, 0.16 + 0.1 * Math.cos((i - 5.5) / 3.7), -0.22 - 0.2 * (1 - Math.pow((i - 5.5) / 5.5, 2))], null, [0.09, 0.07, 0.08])); G.add(wave);
        for (let i = 0; i < 18; i++) { const d = mesh(ball, W, null, null, [0.03, 0.04, 0.03]); drops.push(d); G.add(d); } return G; });
      const io = hill(0.05, 0.5, 3.8, 4.3, t), s = Math.sin(t * 2.7); g.scale.setScalar(Math.max(0.01, io)); g.position.y = 0.02; const lift = (0.2 + 0.07 * Math.sin(t * 4)) * io, [board, wave] = g.children; board.position.set(s * 0.1, lift, 0.02); board.rotation.set(0, 0.12, -s * 0.1); wave.position.set(0, 0.02 + Math.sin(t * 4) * 0.02, -0.36); wave.children.forEach((m, i) => { m.position.y += Math.sin(t * 7 + i * 1.7) * 0.0016; });
      drops.forEach((d, i) => { const k = (t * 1.3 + i / 18) % 1, a = i * 2.4; d.position.set(Math.cos(a) * (0.9 + 0.35 * k), 0.12 + 1.3 * k * (1 - k), Math.sin(a) * 0.45 * (1 + k)); });
      p.arms = { rz: 1.3 + s * 0.25, rx: -0.1 }; p.rootY = lift + 0.03 * io; p.offX = s * 0.1 * io; p.rotZ = -s * 0.1 * io; p.rotY = -0.25 * io; p.headZ = s * 0.08 * io; once(t, 0.4, 'a', () => tone([[180, 0, 0.9, 'sawtooth', 0.02, 700], [700, 0.9, 0.9, 'sawtooth', 0.016, 200]])); once(t, 1.6, 'b', () => puff(['🌊', '💦', '🐬'], 7));
    } });

  move('t_vlog', { icon: '🎬', duration: 4.0, face: wink, sfx: 'pop', speech: '구독이랑 좋아요, 알림 설정까지~ 🔔',
    pose(p, t) { p.headZ = Math.sin(t * 3) * 0.08; p.rootY = Math.abs(Math.sin(t * 5)) * 0.03; [['👍', 0.5], ['❤️', 1.1], ['🔔', 1.7], ['⭐', 2.3]].forEach(([e, at], i) => once(t, at, 'v' + i, () => { tone([[660 + i * 130, 0, 0.09], [990 + i * 130, 0.08, 0.14]]); puff([e], 5, (i % 2 ? 60 : -60)); })); once(t, 2.8, 'h', () => setFace(happy, 1.6)); },
    body(r, t) { r.rotation.y += TAU * smooth(0.6, 2.7, t); } });

  move('t_runner', { icon: '🏁', duration: 3.8, face: { eyes: 'squish', mouth: 'open', brows: 'angry' }, speech: '마지막 스퍼트! 으라차차~ 🏁',
    pose(p, t) {
      const g = model('tape', turntableGroup, () => { const G = new THREE.Group(), T = canvasTex(256, 32, (x) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#1d1d24' : '#ffffff'; x.fillRect(i * 16, j * 16, 16, 16); } }); [-1, 1].forEach((s) => { const h = new THREE.Group(), geo = new THREE.PlaneGeometry(0.75, 0.13, 12, 1); geo.translate(-s * 0.375, 0, 0); h.position.x = s * 0.76; h.add(mesh(geo, accMat('#ffffff', 0.6, 0, { map: T, side: THREE.DoubleSide }))); G.add(h, mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.95, 14), accMat('#ff5a4a', 0.4), [s * 0.78, 0.475, 0]), mesh(ball, gold(), [s * 0.78, 0.97, 0], null, [0.045, 0.045, 0.045])); }); return G; });
      const hit = 1.75, near = smooth(0.2, hit, t), q = Math.max(0, t - hit), k = clamp01(q * 3); g.position.set(0, 0, 1.5 - 0.88 * near); g.scale.setScalar(Math.max(0.01, smooth(0, 0.3, t) * (1 - smooth(3.2, 3.6, t)))); [g.children[0], g.children[3]].forEach((h, i) => { h.position.y = 0.62 - 0.12 * k; h.rotation.set(0, (i ? 1 : -1) * (1.15 * k + 0.25 * Math.sin(q * 9) * Math.exp(-2 * q) * k), (i ? -1 : 1) * 0.5 * k * k); });
      const run = 1 - smooth(hit, hit + 0.3, t), w = Math.sin(t * 19); if (run > 0.02) { p.arms = { lz: -0.35, rz: 0.35, lx: -0.5 - w * 1.0, rx: -0.5 + w * 1.0 }; p.rootY = Math.abs(w) * 0.09 * run; } else { p.arms = { lz: -2.0, rz: 2.0, lx: -0.2, rx: -0.2 }; p.rootY = Math.abs(Math.sin(q * 7)) * 0.1; } p.rotX = 0.16 * run; p.offZ = 0.08 * near * run;
      for (let i = 0; i < 6; i++) once(t, 0.1 + i * 0.27, 's' + i, () => { tone([[140, 0, 0.07, 'sine', 0.1, 70]]); if (i % 2) puff(['💨'], 1, 60, 200); }); once(t, hit, 'a', () => { SoundFX.fanfare(); setFace(happy, 2.2); showSpeech('골인! 완주했어요~ 🏅', 1800); puff(['🎉', '🏅', '🎊', '✨'], 12); });
    } });

  move('t_fisher', { icon: '🎣', duration: 3.8, face: { eyes: 'surprised', mouth: 'open' }, sfx: 'boing', speech: '어이쿠! 물고기가 뛰어올랐어요! 🐟',
    pose(p, t) {
      const g = model('jumpfish', turntableGroup, () => { const G = new THREE.Group(); [1.0, 0.8, 0.65].forEach((s) => { const f = new THREE.Group(), b = WARDROBE.seabream(s); f.add(b); G.add(f); }); return G; });
      g.children.forEach((f, i) => { const k = clamp01((t - 0.2 - i * 0.55) / 1.25), d = i % 2 ? -1 : 1; f.visible = k > 0 && k < 1; f.position.set(d * (-1.25 + 2.5 * k), 0.1 + 2.6 * k * (1 - k), 0.95 + i * 0.05); f.rotation.set(0, d > 0 ? 0 : PI, 0.95 - 1.9 * k + PI / 2); once(t, 0.2 + i * 0.55, 'j' + i, () => { tone([[300 + i * 80, 0, 0.22, 'sine', 0.09, 900], [900, 0.2, 0.3, 'sine', 0.04, 250]]); puff(['💦', '🐟'], 4, d * -90, 160); }); });
      p.rootY = Math.abs(Math.sin(t * 6)) * 0.05; p.headY = 0.25 * Math.sin(t * 2.6); once(t, 2.2, 'h', () => { setFace(happy, 1.8); showSpeech('오늘은 만선이에요! 🎉', 1500); });
    } });

  // ================= props =================
  const luck = [];
  move('clover', { icon: '🍀', duration: 3.4, face: { eyes: 'closed', mouth: 'w' }, sfx: 'purr', speech: '행운아 모여라~ 수리수리 치비언! 🍀',
    pose(p, t) {
      model('luck', turntableGroup, () => { const G = new THREE.Group(), M = ['#3fa066', '#8ccf5a', '#ffcf4a'].map((c) => accMat(c, 0.35, 0.05)); for (let i = 0; i < 18; i++) { const c = new THREE.Group(); for (let j = 0; j < 4; j++) c.add(mesh(ball, M[i % 3], [Math.cos(j * PI / 2) * 0.045, Math.sin(j * PI / 2) * 0.045, 0], null, [0.044, 0.044, 0.014])); luck.push(c); G.add(c); } return G; });
      const u = acc('clover').userData; undo(() => u.heads.forEach((h, i) => { h.scale.setScalar(u.headRest[i].s); h.rotation.z = u.headRest[i].r; }));
      const io = hill(0, 0.4, 2.8, 3.3, t); u.heads.forEach((h, i) => { h.scale.setScalar(u.headRest[i].s * (1 + 0.14 * io * Math.sin(t * 8 + i * 2))); h.rotation.z = u.headRest[i].r + smooth(0.9, 2.4, t) * TAU * (i ? -1 : 1); });
      luck.forEach((c, i) => { const k = clamp01((t - 0.8 - (i % 6) * 0.09) / 2.1), a = i * 2.4 + k * 3; c.visible = k > 0 && k < 1; const s = i % 2 ? 1 : -1; c.position.set(s * (0.98 + 0.3 * Math.sqrt(k) + 0.1 * Math.sin(a)), 0.5 + 2.1 * k, 0.3 * Math.cos(a)); /* beside the face, never over it */ c.rotation.set(t * 2 + i, t * 3 + i, 0); c.scale.setScalar(Math.max(0.01, 1.5 * Math.sin(k * PI))); });
      p.headZ = Math.sin(t * 4) * 0.06; once(t, 0.8, 'a', () => { setFace(happy, 2.8); tone([[659, 0], [784, 0.1], [988, 0.2], [1319, 0.3, 0.4]]); puff(['🍀', '✨', '💚'], 8); });
    } });

  const wind = [];
  move('fan', { icon: '💨', duration: 3.4, face: { eyes: 'squish', mouth: 'open' }, speech: '터보 모드! 아아아아~ 시원해요! 🌀',
    pose(p, t) {
      model('wind', turntableGroup, () => { const G = new THREE.Group(), M = glow('#dff8ff', 0.75); for (let i = 0; i < 10; i++) { const g = tube([[0.5, 0, 0], [0.2, 0.035, 0], [-0.15, -0.03, 0], [-0.5, 0.02, 0]], 0.0085, M, 24); wind.push(g); G.add(g); } return G; });
      const f = acc('fan'), io = hill(0.1, 0.5, 2.7, 3.2, t); f.userData.blades.rotation.z -= 0.9 * io; wind.forEach((m, i) => { const k = (t * 1.9 + i * 0.37) % 1; m.position.set(1.15 - 2.3 * k, 1.0 + (i * 0.618 % 1) * 1.1, 0.72 + (i % 3) * 0.1); m.scale.set(0.7 + 0.5 * Math.sin(k * PI), 1, 1); m.visible = io > 0.3 && k > 0.03; }); if (wind[0]) wind[0].material.opacity = 0.75 * io;
      const w = Math.sin(t * 34) * 0.012 * io; p.arms = { rz: FAN_POSE.z + 0.18 * io, rx: FAN_POSE.x - 0.25 * io }; p.headZ = 0.12 * io + w; p.rotZ = 0.05 * io + w; p.headY = -0.18 * io; once(t, 0.25, 'a', () => tone([[180, 0, 2.6, 'sawtooth', 0.018, 260], [420, 0.1, 2.4, 'triangle', 0.016, 560]])); once(t, 1.4, 'b', () => puff(['❄️', '💨', '🧊'], 7)); once(t, 2.8, 'h', () => setFace(calm, 1.2));
    } });

  move('tumbler2_3', { icon: '🥤', duration: 3.2, face: { eyes: 'closed', mouth: 'w' }, speech: '쪼오옥~ 캬! 수분 충전 완료! 🥤',
    pose(p, t) { const k = hill(0.15, 0.7, 2.0, 2.5, t); p.arms = { rz: TUMBLER_POSE.z + (0.18 - TUMBLER_POSE.z) * k, rx: TUMBLER_POSE.x + (-1.62 - TUMBLER_POSE.x) * k }; level('R', null); p.headX = 0.1 * k; p.headY = 0.12 * k; state.cheekSwell = Math.max(state.cheekSwell, 0.8 * k * (0.6 + 0.4 * Math.sin(t * 16))); for (let i = 0; i < 4; i++) once(t, 0.8 + i * 0.28, 'g' + i, () => tone([[260 + i * 40, 0, 0.12, 'sine', 0.07, 420 + i * 40]])); once(t, 2.25, 'a', () => { setFace(happy, 1.4); SoundFX.surprise(); puff(['💧', '🧊', '✨'], 7); }); } });

  move('hat', { icon: '👒', duration: 2.8, face: wink, sfx: 'pop', speech: '여행길에서 만나 반가워요~ 👒',
    pose(p, t) { const h = acc('hat'), r0 = state.emote.rest || (state.emote.rest = { p: h.position.clone(), r: h.rotation.clone() }); undo(() => { h.position.copy(r0.p); h.rotation.copy(r0.r); }); const k = hill(0.3, 0.7, 1.3, 1.7, t), b = t > 1.7 ? Math.exp(-6 * (t - 1.7)) * Math.sin((t - 1.7) * 22) : 0; h.position.set(r0.p.x, r0.p.y + 0.3 * k + 0.03 * Math.abs(b), r0.p.z + 0.05 * k); h.rotation.set(r0.r.x + 0.3 * k, r0.r.y, r0.r.z + 0.12 * k + 0.07 * b); const bow = hill(0.25, 0.75, 1.3, 1.8, t); p.rotX = 0.2 * bow; p.headX = 0.1 * bow; p.arms = { lz: -0.5 * bow - 0.48 * (1 - bow), lx: -0.6 * bow }; once(t, 1.7, 'a', () => { tone([[500, 0, 0.09, 'sine', 0.08, 240]]); puff(['🌼', '☀️', '✨'], 6); }); } });

  function eyewear(id, icon, speech, last) {
    move(id, { icon, duration: 3.0, face: { eyes: 'normal', mouth: 'w' }, sfx: 'pop', speech,
      pose(p, t) {
        const g = acc(id), base = g.userData.eyewearBase; undo(() => { g.position.y = base.y; g.userData.slip = 0; g.rotation.z = 0; });
        const star = model('gleam', headModelGroup, () => { const G = new THREE.Group(); G.add(mesh(new THREE.ShapeGeometry(poly(4, 0.17, 0.028)), glow('#ffffff', 1))); return G; });
        const slip = hill(0.2, 0.9, 1.45, 1.6, t), over = t > 1.6 ? Math.exp(-9 * (t - 1.6)) * Math.sin((t - 1.6) * 26) : 0; g.position.y = base.y - 0.095 * slip + 0.03 * over; g.userData.slip = 0.05 * slip; p.headX = 0.12 * slip - 0.05 * smooth(1.5, 1.7, t); p.headZ = 0.06 * smooth(1.6, 1.9, t);
        const s = hill(1.65, 1.85, 2.1, 2.5, t); star.visible = s > 0.01; star.position.set(EYE_X + 0.1, base.y + 0.09, g.position.z + 0.06); star.rotation.z = t * 1.6; star.scale.setScalar(Math.max(0.01, s)); p.arms = { rz: 0.55 - 0.5 * hill(1.2, 1.5, 1.7, 2.1, t), rx: -1.9 * hill(1.1, 1.45, 1.7, 2.2, t) };
        once(t, 1.0, 'w', () => setFace(last === 'cool' ? wink : { eyes: 'surprised', mouth: 'w' }, 0.55)); once(t, 1.55, 'a', () => { tone([[1400, 0, 0.06, 'sine', 0.06], [2100, 0.06, 0.3, 'sine', 0.05]]); setFace(last === 'cool' ? { eyes: 'flat', mouth: 'w' } : happy, 1.7); puff(['✨', icon], 5); });
      } });
  }
  eyewear('glasses', '🤓', '척! 이래 봬도 계산은 제가 잘해요 🤓', 'smart'); eyewear('sunglasses', '😎', '스윽… 저 알아보시겠어요? 😎', 'cool');

  const flakes = [];
  move('scarf', { icon: '❄️', duration: 3.6, face: calm, sfx: 'purr', speech: '첫눈이다! 목도리 덕분에 안 추워요 ❄️',
    pose(p, t) {
      model('snow', turntableGroup, () => { const G = new THREE.Group(), M = accMat('#ffffff', 0.6, 0, { emissive: srgbColor('#dff1ff'), emissiveIntensity: 0.4 }), bar = new THREE.BoxGeometry(0.012, 0.11, 0.01); for (let i = 0; i < 34; i++) { const f = new THREE.Group(); for (let j = 0; j < 3; j++) f.add(mesh(bar, M, null, [0, 0, j * PI / 3])); flakes.push(f); G.add(f); } return G; });
      const u = acc('scarf').userData; undo(() => u.ends.forEach((e, i) => e.rotation.copy(u.endRest[i]))); const io = hill(0, 0.4, 3.0, 3.5, t); u.ends.forEach((e, i) => { e.rotation.x = u.endRest[i].x - (0.22 + 0.12 * Math.sin(t * 6 + i)) * io; e.rotation.z = u.endRest[i].z + Math.sin(t * 5 + i) * 0.13 * io; });
      flakes.forEach((f, i) => { const k = (t * 0.3 + i * 0.618) % 1, a = i * 2.4, r = 0.75 + (i % 5) * 0.16; f.position.set(Math.sin(a) * r + Math.sin(t * 1.5 + i) * 0.08, 2.75 - 2.7 * k, Math.cos(a) * r); f.rotation.set(t + i, t * 0.8, i); f.scale.setScalar(Math.max(0.01, io * Math.sin(k * PI) * (0.7 + (i % 3) * 0.3))); });
      p.arms = { lz: 0.3, rz: -0.3, lx: -1.25, rx: -1.25 }; p.rotZ = Math.sin(t * 24) * 0.006 * io; p.headZ = Math.sin(t * 2.2) * 0.09; p.squashY = 0.985;
    } });

  move('wings', { icon: '🕊️', duration: 4.2, face: happy, sfx: 'surprise', speech: '푸드덕~ 하늘을 날고 있어요! 🕊️', symbols: { emojis: ['🪶', '✨'], every: 0.5, count: 1 },
    pose(p, t) { const w = ACC_BY_ID.wings.group.children[0]; if (!w) return; undo(() => { w.userData.beat = 0; }); const io = hill(0.15, 0.6, 3.3, 3.9, t); w.userData.beat = io; p.rootY = io * (0.42 + 0.07 * Math.sin(t * 8.5)); p.rotX = 0.05 * io; p.arms = { lz: -1.25 - 0.12 * Math.sin(t * 8.5), rz: 1.25 + 0.12 * Math.sin(t * 8.5), lx: -0.1, rx: -0.1 }; p.offX = Math.sin(t * 1.7) * 0.1 * io; p.rotZ = -Math.sin(t * 1.7) * 0.06 * io; p.tail = 1; for (let i = 0; i < 9; i++) once(t, 0.25 + i * 0.37, 'f' + i, () => tone([[210, 0, 0.16, 'triangle', 0.05, 90]])); } });

  move('bike', { icon: '🔔', duration: 2.8, face: happy, speech: '따르릉! 비켜나세요~ 점프! 🔔',
    pose(p, t) { const u = clamp01((t - 1.0) / 0.7), j = 4 * u * (1 - u), land = t > 1.7 ? Math.exp(-7 * (t - 1.7)) * Math.sin((t - 1.7) * 20) : 0; p.rootY = 0.34 * j; p.rotX = -0.16 * hill(0.9, 1.1, 1.3, 1.6, t) + 0.05 * hill(1.35, 1.6, 1.65, 1.8, t); p.squashY = 1 - 0.05 * hill(0.7, 0.95, 0.98, 1.05, t) - 0.05 * land; [0, 0.28].forEach((d, i) => once(t, 0.1 + d, 'r' + i, () => tone([[2093, 0, 0.35, 'sine', 0.06], [2637, 0.05, 0.4, 'sine', 0.045]]))); once(t, 1.0, 'j', () => SoundFX.boing()); once(t, 1.7, 'a', () => { tone([[120, 0, 0.14, 'sine', 0.14, 50]]); puff(['💨', '⭐', '🔔'], 6, 0, 200); }); } });

  move('moto', { icon: '🔥', duration: 3.2, face: { eyes: 'normal', mouth: 'open', brows: 'angry' }, speech: '부아아앙~ 앞바퀴 들기! 🔥',
    pose(p, t) { const rev = hill(0.1, 0.4, 0.8, 1.0, t), up = hill(0.95, 1.3, 2.0, 2.4, t); p.rotX = -0.36 * up; p.offZ = -0.1 * up; p.offY = 0.3 * 0.36 * up * 0.6; p.rotZ = Math.sin(t * 60) * 0.006 * (rev + up); p.headX = 0.1 * up; motoWheels.forEach((w) => { w.rotation.x += 0.35 * (rev + up); }); once(t, 0.1, 'a', () => tone([[70, 0, 0.7, 'sawtooth', 0.07, 210], [70, 0.85, 1.4, 'sawtooth', 0.08, 330], [330, 2.2, 0.5, 'sawtooth', 0.05, 60]])); once(t, 0.5, 'b', () => puff(['💨'], 5, 90, 220)); once(t, 1.2, 'c', () => { puff(['💨', '🔥', '⭐'], 9, 60, 200); setFace(happy, 1.8); }); } });

  // one move per animal hat: its call, its sound, its way of moving
  const hop = (p, t, w, h) => { p.rootY = Math.abs(Math.sin(t * w)) * h; };
  const CALLS = {
    rat: ['🧀', '찍찍! 치즈 냄새가 나요~ 🧀', [[1800, 0, 0.06], [2100, 0.12, 0.06], [1800, 0.5, 0.06], [2200, 0.62, 0.08]], (p, t) => { p.headY = Math.sin(t * 9) * 0.12; p.headX = 0.08 + Math.sin(t * 22) * 0.02; p.arms = { lz: 0.25, rz: -0.25, lx: -1.3, rx: -1.3 }; }],
    ox: ['🌾', '음메~ 듬직하게 밀고 갑니다! 🌾', [[150, 0, 0.9, 'sawtooth', 0.05, 120], [170, 1.1, 0.7, 'sawtooth', 0.05, 125]], (p, t) => { const k = hill(0.7, 1.0, 1.2, 1.6, t); p.rotX = 0.24 * k; p.offZ = 0.2 * k - 0.08 * hill(0.3, 0.6, 0.7, 0.9, t); p.headX = 0.15 * k; }],
    tiger: ['🐾', '어흥! 무섭죠? 히히 🐯', [[110, 0, 0.9, 'sawtooth', 0.1, 240], [240, 0.7, 0.6, 'sawtooth', 0.08, 70]], (p, t) => { const k = hill(0.2, 0.5, 1.6, 2.1, t); p.arms = { lz: -0.9 - 0.5 * k, rz: 0.9 + 0.5 * k, lx: -0.9 * k, rx: -0.9 * k }; p.rotX = 0.1 * k; p.offZ = 0.08 * k; p.rotZ = Math.sin(t * 40) * 0.008 * k; }],
    rabbit: ['🥕', '깡충깡충! 당근 주세요~ 🥕', [[700, 0.1, 0.12, 'sine', 0.08, 1100], [700, 0.75, 0.12, 'sine', 0.08, 1100], [700, 1.4, 0.12, 'sine', 0.08, 1200]], (p, t) => { hop(p, t, 4.8, 0.3); p.squashY = 1 + 0.05 * Math.sin(t * 9.6); p.arms = { lz: 0.1, rz: -0.1, lx: -1.0, rx: -1.0 }; }],
    dragon: ['🔥', '크아앙~ 여의주를 찾아서! 🐉', [[90, 0, 1.1, 'sawtooth', 0.09, 300], [500, 0.9, 0.7, 'triangle', 0.05, 1500]], (p, t) => { const s = Math.sin(t * 3); p.rotZ = s * 0.12; p.offX = s * 0.12; p.rootY = 0.16 * hill(0.2, 0.7, 2.0, 2.5, t) + 0.03 * Math.sin(t * 6); p.arms = { lz: -1.2, rz: 1.2, lx: -0.3, rx: -0.3 }; }],
    snake: ['✨', '스르륵… 샤샤샥~ 🐍', [[3000, 0, 0.5, 'sawtooth', 0.012, 2200], [3000, 0.8, 0.5, 'sawtooth', 0.012, 2200]], (p, t) => { const s = Math.sin(t * 4.2); p.offX = s * 0.13; p.rotZ = -Math.cos(t * 4.2) * 0.1; p.headZ = s * 0.14; p.arms = { lz: -0.2, rz: 0.2, lx: 0.1, rx: 0.1 }; }],
    horse: ['🐎', '히히힝~ 달려볼까요? 🐎', [[900, 0, 0.7, 'sawtooth', 0.035, 420], [220, 0.8, 0.06, 'square', 0.05], [180, 0.95, 0.06, 'square', 0.05], [220, 1.2, 0.06, 'square', 0.05], [180, 1.35, 0.06, 'square', 0.05]], (p, t) => { hop(p, t, 8, 0.09); p.rotX = 0.08 * Math.sin(t * 8); p.arms = { lz: -0.2, rz: 0.2, lx: -1.1 + 0.25 * Math.sin(t * 8), rx: -1.1 - 0.25 * Math.sin(t * 8) }; }],
    sheep: ['☁️', '메에에~ 몽실몽실해요 🐑', [[420, 0, 0.12, 'triangle', 0.07], [380, 0.13, 0.12, 'triangle', 0.07], [420, 0.26, 0.12, 'triangle', 0.07], [370, 0.39, 0.3, 'triangle', 0.07]], (p, t) => { p.squashY = 1 + Math.sin(t * 8) * 0.03; p.squashXZ = 1 - Math.sin(t * 8) * 0.025; p.headZ = Math.sin(t * 4) * 0.12; }],
    monkey: ['🍌', '우끼끼! 바나나 최고~ 🍌', [[600, 0, 0.09, 'square', 0.04, 900], [600, 0.2, 0.09, 'square', 0.04, 900], [700, 0.4, 0.09, 'square', 0.04, 1000], [600, 1.0, 0.09, 'square', 0.04, 900], [700, 1.2, 0.09, 'square', 0.04, 1000]], (p, t) => { const s = Math.sin(t * 7); p.arms = { lz: -1.3 - 0.75 * Math.max(0, s), rz: 1.3 + 0.75 * Math.max(0, -s), lx: -0.15, rx: -0.15 }; p.rotZ = s * 0.1; hop(p, t, 7, 0.07); }],
    rooster: ['🌅', '꼬끼오~! 아침이에요! 🐓', [[520, 0, 0.14, 'sawtooth', 0.045], [700, 0.18, 0.12, 'sawtooth', 0.045], [880, 0.34, 0.5, 'sawtooth', 0.05, 980], [980, 0.86, 0.5, 'sawtooth', 0.04, 420]], (p, t) => { const k = hill(0.2, 0.45, 1.2, 1.6, t); p.headX = -0.22 * k; p.rotX = -0.05 * k; const f = Math.sin(t * 16) * 0.25 * k; p.arms = { lz: -1.0 - f, rz: 1.0 + f, lx: 0.1, rx: 0.1 }; p.rootY = 0.06 * k; }],
    dog: ['🦴', '멍멍! 산책 가요, 산책! 🦴', [[420, 0, 0.1, 'sawtooth', 0.07, 240], [440, 0.24, 0.1, 'sawtooth', 0.07, 250], [420, 1.0, 0.1, 'sawtooth', 0.07, 240]], (p, t) => { state.tailWagBoost = 1; hop(p, t, 6, 0.08); p.headZ = 0.16 * Math.sin(t * 3); p.arms = { lz: 0.05, rz: -0.05, lx: -1.2 + 0.15 * Math.sin(t * 12), rx: -1.2 - 0.15 * Math.sin(t * 12) }; p.tail = 1; }],
    pig: ['💰', '꿀꿀~ 복 들어와요! 💰', [[180, 0, 0.14, 'sawtooth', 0.06, 130], [190, 0.2, 0.14, 'sawtooth', 0.06, 130], [180, 0.9, 0.14, 'sawtooth', 0.06, 130], [200, 1.1, 0.2, 'sawtooth', 0.06, 130]], (p, t) => { const s = Math.sin(t * 5); p.rotZ = s * 0.12; p.offX = s * 0.07; p.squashXZ = 1.03; p.headX = 0.05; p.arms = { lz: -0.8 - s * 0.2, rz: 0.8 - s * 0.2, lx: -0.2, rx: -0.2 }; }]
  };
  Object.entries(CALLS).forEach(([k, [icon, speech, notes, pose]]) => move('zh_' + k, { icon, duration: 2.8, face: happy, speech, symbols: { emojis: [icon, '✨'], every: 0.45, count: 1 }, pose(p, t) { const out = 1 - smooth(2.3, 2.75, t), q = { ...p }; pose(p, t); Object.keys(p).forEach((n) => { if (typeof p[n] === 'number' && typeof q[n] === 'number') p[n] = q[n] + (p[n] - q[n]) * out; }); if (p.rootY !== null) p.rootY *= out; once(t, 0.05, 'c', () => tone(notes)); } }));
  // ================= attendance gifts (attendance-gifts.js) =================
  const gift = (id) => acc(id).children[0]; // lazy props: the model sits inside the group
  move('a_clock', { icon: '🔔', duration: 3.4, face: calm, speech: '따르르르릉! 잠꾸러기 여러분, 일어나요! ⏰',
    pose(p, t) {
      const g = gift('a_clock'); undo(() => { g.userData.ring = 0; }); const io = hill(0.3, 0.4, 2.3, 2.45, t); g.userData.ring = io;
      p.offX = Math.sin(t * 52) * 0.012 * io; p.rootY = Math.abs(Math.sin(t * 13)) * 0.05 * io; p.headZ = Math.sin(t * 40) * 0.025 * io; p.squashY = 1 - 0.05 * hill(2.4, 2.5, 2.55, 2.8, t);
      once(t, 0.3, 'r', () => { setFace({ eyes: 'surprised', mouth: 'open' }, 1.1); tone(Array.from({ length: 24 }, (_, i) => [i % 2 ? 2350 : 1980, i * 0.083, 0.07, 'triangle', 0.045])); puff(['⏰', '💢', '🎵'], 7); });
      once(t, 1.4, 'w', () => setFace({ eyes: 'squish', mouth: 'open' }, 1.0)); once(t, 2.45, 's', () => { setFace(happy, 1.4); SoundFX.pop(); puff(['☀️', '✨'], 6); });
    } });
  move('a_pinwheel', { icon: '🍃', duration: 3.8, face: { eyes: 'closed', mouth: 'w' }, speech: '스으읍… 후우우~! 돌아라 돌아! 🍃',
    pose(p, t) {
      const g = gift('a_pinwheel'); undo(() => { g.userData.blow = 0; }); const io = hill(0.75, 1.05, 1.9, 3.5, t), air = hill(0.05, 0.6, 0.7, 0.9, t), out = 1 - smooth(3.3, 3.7, t); g.userData.blow = io;
      p.headY = 0.42 * hill(0.1, 0.5, 2.2, 2.7, t); p.headX = -0.09 * air + 0.07 * hill(0.75, 0.95, 1.9, 2.2, t); state.cheekSwell = Math.max(state.cheekSwell, 1.1 * air); p.squashY = 1 + 0.03 * air - 0.02 * io; p.headZ = Math.sin(t * 5) * 0.07 * smooth(2.4, 2.8, t) * out;
      once(t, 0.75, 'b', () => { setFace({ eyes: 'squish', mouth: 'open' }, 1.4); tone([[900, 0, 1.2, 'sawtooth', 0.012, 350], [520, 0.05, 1.1, 'triangle', 0.02, 300]]); puff(['🍃', '💨'], 7, 80, 120); });
      once(t, 2.25, 'h', () => { setFace(happy, 1.5); tone([[784, 0], [988, 0.12], [1175, 0.24], [1568, 0.36, 0.3]]); puff(['🍃', '🌸', '✨'], 6, 60, 60); });
    } });
  const goldLeaf = [];
  move('a_laurel', { icon: '🌿', duration: 3.4, face: calm, speech: '에헴! 꾸준히 만나러 와 준 덕분이에요 🌿',
    pose(p, t) {
      model('laurelfall', turntableGroup, () => { const G = new THREE.Group(), s = new THREE.Shape(); s.moveTo(0, -0.06); s.quadraticCurveTo(0.045, 0, 0, 0.07); s.quadraticCurveTo(-0.045, 0, 0, -0.06); const geo = new THREE.ShapeGeometry(s, 10), M = ['#f2c14e', '#ffe08a', '#7cc487'].map((c) => accMat(c, 0.35, 0.2, { side: THREE.DoubleSide })); for (let i = 0; i < 20; i++) { const m = new THREE.Mesh(geo, M[i % 3]); goldLeaf.push(m); G.add(m); } return G; });
      const io = hill(0.1, 0.5, 2.9, 3.3, t); goldLeaf.forEach((m, i) => { const k = (t * 0.42 + i * 0.618) % 1, a = i * 2.4, r = 1.0 + (i % 4) * 0.08; m.position.set((i % 2 ? r : -r) + Math.sin(t * 2.4 + i) * 0.09, 2.65 - 2.5 * k, Math.cos(a) * 0.4); /* beside the face, never over it */ m.rotation.set(t * 2.2 + i, t * 1.6 + i * 2, Math.sin(t * 2 + i)); m.scale.setScalar(Math.max(0.01, io * Math.sin(k * PI) * 1.2)); m.visible = io > 0.02; });
      p.headX = -0.1 * hill(0.2, 0.6, 1.5, 1.9, t); p.squashY = 1 + 0.035 * hill(0.2, 0.6, 1.5, 1.9, t); p.arms = { lz: -0.55, rz: 0.55, lx: 0.25 * io, rx: 0.25 * io }; p.headZ = Math.sin(t * 3) * 0.06 * smooth(1.8, 2.1, t) * io; p.tail = 1;
      once(t, 0.2, 'f', () => tone([[523, 0, 0.18], [659, 0.16, 0.18], [784, 0.32, 0.18], [1047, 0.48, 0.5, 'triangle', 0.07]])); once(t, 1.8, 'h', () => { setFace(happy, 1.5); puff(['🌿', '✨', '👏'], 7); });
    } });
  const paper = [];
  move('a_trophy', { icon: '🎉', duration: 3.8, face: happy, speech: '이렇게 많이 만났어요! 만세~! 🏆',
    pose(p, t) {
      model('trophypaper', turntableGroup, () => { const G = new THREE.Group(), geo = new THREE.PlaneGeometry(0.055, 0.085), M = ['#8f7bff', '#ff8fb4', '#ffd24a', '#5fc9a8', '#6fb7ff'].map((c) => accMat(c, 0.5, 0, { side: THREE.DoubleSide })); for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(geo, M[i % 5]); paper.push(m); G.add(m); } return G; });
      paper.forEach((m, i) => { const k = clamp01((t - 0.75 - (i % 5) * 0.05) / 2.6), a = i * 2.4, r = 0.95 + 0.55 * ((i * 0.618) % 1); m.visible = k > 0 && k < 1; m.position.set((i % 2 ? r : -r) * Math.min(1, 0.7 + k * 3), 1.1 + 1.9 * Math.min(1, k * 4) - 2.2 * Math.max(0, k - 0.2), Math.cos(a) * 0.42); m.rotation.set(t * 5 + i, t * 3.4 + i * 2, i); m.scale.setScalar(k > 0.85 ? Math.max(0.01, (1 - k) / 0.15) : 1); });
      const up = hill(0.45, 0.75, 2.9, 3.4, t); p.rootY = up * Math.abs(Math.sin((t - 0.45) * 6.2)) * 0.2; p.arms = { lz: -0.5 - 0.95 * up, lx: 0, rz: 1.15 + 0.08 * up, rx: -0.25 }; p.squashY = 1 - 0.06 * hill(0.15, 0.4, 0.42, 0.55, t); p.tail = 1; p.headZ = Math.sin(t * 6.2) * 0.05 * up;
      once(t, 0.5, 'f', () => SoundFX.fanfare()); once(t, 0.75, 'c', () => { tone([[180, 0, 0.12, 'square', 0.05, 60]]); puff(['🎉', '⭐', '🏆'], 9); });
    } });

  // the twelve gifts of the 30-day board (attendance-gifts.js, attendance-wardrobe.js)
  move('a_moon', { icon: '😪', duration: 4.4, face: { eyes: 'closed', mouth: 'w' }, sfx: 'purr', speech: '달님 베개… 폭신폭신… 음냐음냐… 🌙',
    pose(p, t) {
      const g = gift('a_moon'); undo(() => { g.userData.doze = 0; }); const io = hill(0.3, 0.9, 3.0, 3.25, t), nod = Math.max(0, Math.sin((t - 0.6) * 2.4)); g.userData.doze = io;
      p.headX = (0.1 + 0.12 * nod) * io; p.headZ = 0.13 * io; p.rotZ = Math.sin(t * 1.6) * 0.035 * io; p.squashY = 1 - 0.025 * io + 0.015 * Math.sin(t * 2.4) * io; p.rootY = 0.12 * Math.sin(PI * clamp01((t - 3.2) / 0.42));
      once(t, 0.5, 'l', () => tone([[523, 0, 0.35, 'sine', 0.05], [440, 0.4, 0.35, 'sine', 0.05], [392, 0.8, 0.6, 'sine', 0.05]])); once(t, 3.2, 'w', () => { setFace({ eyes: 'surprised', mouth: 'open' }, 0.6); tone([[660, 0, 0.08], [990, 0.09, 0.16]]); puff(['❗', '⭐'], 5); }); once(t, 3.75, 'h', () => setFace(happy, 1.2));
    } });
  move('a_water', { icon: '🌱', duration: 4.0, face: calm, speech: '쪼르르르~ 무럭무럭 자라라! 🌷',
    pose(p, t) {
      const g = gift('a_water'); undo(() => { g.userData.pour = 0; }); const io = hill(0.25, 0.7, 2.7, 3.1, t); g.userData.pour = io;
      p.rotZ = -0.07 * io; p.headZ = -0.1 * io; p.headY = 0.3 * io; p.rootY = Math.abs(Math.sin(t * 7)) * 0.07 * hill(3.0, 3.15, 3.7, 3.95, t); p.tail = 1;
      once(t, 0.6, 'w', () => tone(Array.from({ length: 14 }, (_, i) => [1250 + ((i * 5) % 7) * 110, i * 0.14, 0.07, 'sine', 0.035, 760]))); [1.2, 1.9, 2.6].forEach((at, i) => once(t, at, 'g' + i, () => puff([['🌱'], ['🌿', '🌱'], ['🌷', '🌼']][i], 3 + i, 110, 190))); once(t, 3.0, 'h', () => { setFace(happy, 1.1); tone([[784, 0], [988, 0.1], [1319, 0.2, 0.25]]); });
    } });
  move('a_boat', { icon: '⛵', duration: 4.2, face: happy, speech: '바람 좋고~ 종이배, 출항! ⛵',
    pose(p, t) {
      const g = gift('a_boat'); undo(() => { g.userData.sail = 0; }); const io = hill(0.2, 0.7, 3.5, 4.1, t), s = Math.sin(t * 2.3); g.userData.sail = io;
      p.rotZ = -s * 0.085 * io; p.headZ = s * 0.06 * io; p.offX = s * 0.07 * io; p.rootY = (0.5 + 0.5 * Math.sin(t * 4.6)) * 0.055 * io; p.tail = 1;
      once(t, 0.25, 'h', () => tone([[262, 0, 0.5, 'sawtooth', 0.03], [330, 0.04, 0.5, 'sawtooth', 0.025]])); [1.0, 2.0, 3.0].forEach((at, i) => once(t, at, 's' + i, () => { tone([[420, 0, 0.55, 'sine', 0.03, 200]]); puff(['💧', '🫧'], 4, i % 2 ? 70 : -70, 170); }));
    } });
  move('a_scope', { icon: '🔭', duration: 4.2, face: { eyes: 'wink', mouth: 'w' }, speech: '저~기 멀리… 앗, 반짝이는 게 보여요! 🌟',
    pose(p, t) {
      const g = gift('a_scope'); undo(() => { g.userData.pull = 0; }); const io = hill(0.2, 0.55, 3.5, 3.95, t), look = Math.sin((t - 0.6) * 2.2) * hill(0.6, 0.9, 2.2, 2.5, t); g.userData.pull = io;
      p.headY = 0.36 * look; p.rotY = 0.2 * look; p.headX = -0.09 * io; p.headZ = -0.06 * io; p.rootY = 0.13 * Math.max(0, Math.sin((t - 2.5) * 7)) * hill(2.45, 2.55, 3.4, 3.7, t);
      once(t, 0.2, 'c', () => tone([[500, 0, 0.05, 'square', 0.04], [700, 0.1, 0.05, 'square', 0.04], [950, 0.2, 0.06, 'square', 0.04]])); once(t, 2.5, 'f', () => { setFace({ eyes: 'surprised', mouth: 'open' }, 0.7); tone([[1047, 0, 0.1], [1319, 0.1, 0.1], [1568, 0.2, 0.1], [2093, 0.3, 0.3]]); puff(['🌟', '✨', '⭐'], 8, 90, -20); }); once(t, 3.2, 'h', () => setFace(happy, 1.0));
    } });
  move('a_palette', { icon: '🎨', duration: 4.2, face: { eyes: 'closed', mouth: 'w' }, speech: '빨강에 노랑을 섞으면… 짠! 주황이에요 🎨',
    pose(p, t) {
      const g = gift('a_palette'); undo(() => { g.userData.mixing = 0; }); const io = hill(0.2, 0.7, 2.9, 3.4, t); g.userData.mixing = io;
      p.headZ = Math.sin(t * 3) * 0.08 * io; p.headX = 0.09 * io; p.headY = 0.2 * io; p.squashY = 1 + Math.sin(t * 6) * 0.012 * io; p.rootY = 0.11 * Math.sin(PI * clamp01((t - 3.0) / 0.45)); p.tail = 1;
      once(t, 0.6, 'm', () => tone([523, 587, 659, 784, 880, 988, 1175].map((f, i) => [f, i * 0.32, 0.16, 'triangle', 0.045]))); [[1.0, '🔴'], [1.7, '🟡'], [2.4, '🟠']].forEach(([at, e]) => once(t, at, e, () => puff([e], 3, 70, 70))); once(t, 3.0, 'h', () => { setFace(happy, 1.2); puff(['🌈', '✨', '🎨'], 7); });
    } });
  move('a_cake', { icon: '🕯️', duration: 4.6, face: { eyes: 'closed', mouth: 'w' }, speech: '소원을 빌고… 후우~! 서른 날 축하해요 🎂',
    pose(p, t) {
      const g = gift('a_cake'); undo(() => { g.userData.out = 0; }); const air = hill(0.5, 1.15, 1.3, 1.5, t), blow = hill(1.35, 1.5, 1.9, 2.2, t); g.userData.out = hill(1.45, 1.75, 4.0, 4.5, t);
      p.headX = -0.1 * air + 0.1 * blow; state.cheekSwell = Math.max(state.cheekSwell, 1.1 * air); p.squashY = 1 + 0.03 * air - 0.025 * blow; const up = hill(2.4, 2.55, 3.9, 4.3, t); p.rootY = Math.abs(Math.sin((t - 2.4) * 6)) * 0.09 * up; p.headZ = Math.sin(t * 6) * 0.05 * up; p.tail = 1;
      once(t, 1.4, 'b', () => { setFace({ eyes: 'squish', mouth: 'open' }, 0.8); tone([[900, 0, 0.6, 'sawtooth', 0.012, 380], [520, 0.03, 0.55, 'triangle', 0.02, 300]]); puff(['💨'], 3, 0, 110); }); once(t, 2.35, 'h', () => { setFace(happy, 1.9); SoundFX.fanfare(); puff(['🎂', '🎉', '✨', '🎈'], 10); });
    } });
  const worn = (id, name) => (COS.active && COS.active.id === id ? headModelGroup.getObjectByName(name) : null); // a moving part of the hat
  move('a_pajama', { icon: '🥱', duration: 4.6, face: { eyes: 'closed', mouth: 'open' }, speech: '하아아암~ 5분만 더 잘래요… 쿨쿨 😴',
    pose(p, t) {
      const y = hill(0.1, 0.7, 1.3, 1.8, t), z = hill(1.8, 2.3, 3.5, 3.7, t);
      p.headX = -0.14 * y + (0.13 + 0.06 * Math.sin(t * 3)) * z; p.headZ = 0.16 * z; p.squashY = 1 + 0.05 * y - 0.03 * z; p.squashXZ = 1 - 0.02 * y + 0.015 * z; p.rotZ = Math.sin(t * 1.8) * 0.05 * z; p.arms = { lz: -0.45 - 0.75 * y, rz: 0.45 + 0.75 * y, lx: -0.15, rx: -0.15 }; p.rootY = 0.1 * Math.sin(PI * clamp01((t - 3.65) / 0.4));
      once(t, 0.15, 'y', () => tone([[330, 0, 0.9, 'triangle', 0.05, 520], [500, 0.9, 0.6, 'triangle', 0.04, 260]])); once(t, 1.9, 's', () => setFace({ eyes: 'closed', mouth: 'w' }, 1.7)); [2.1, 2.7, 3.3].forEach((at, i) => once(t, at, 'z' + i, () => puff(['💤'], 1, 80, -40))); once(t, 3.65, 'w', () => { setFace(happy, 1.2); SoundFX.pop(); puff(['☀️', '⭐'], 5); });
    } });
  move('a_garden', { icon: '🌼', duration: 4.6, face: calm, speech: '햇볕 듬뿍, 사랑 듬뿍~ 피어라 꽃! 🌼',
    pose(p, t) {
      const a = worn('a_garden', 'gardenSprout'), b = worn('a_garden', 'gardenBloom'), up = hill(0.4, 1.5, 4.0, 4.5, t), open = smooth(1.5, 1.95, t) * (1 - smooth(3.9, 4.25, t)), pop = open * (1 + 0.22 * Math.sin(PI * clamp01((t - 1.55) / 0.5)));
      if (a && b) { undo(() => { a.scale.setScalar(1); b.visible = false; }); a.scale.set(1 + 0.25 * up, 1 + 0.75 * up, 1 + 0.25 * up); b.visible = pop > 0.01; b.scale.set(1.5 * pop + 0.001, 1.08 * pop + 0.001, 1.5 * pop + 0.001); b.rotation.z = Math.sin(t * 3) * 0.2; }
      const down = hill(0.1, 0.4, 0.9, 1.5, t); p.squashY = 1 - 0.07 * down + 0.03 * hill(1.4, 1.6, 1.8, 2.2, t); p.squashXZ = 1 + 0.035 * down; p.headZ = Math.sin(t * 3) * 0.08 * hill(1.8, 2.1, 4.0, 4.4, t); p.rootY = 0.12 * Math.sin(PI * clamp01((t - 1.5) / 0.45)); p.tail = 1;
      once(t, 0.4, 'g', () => tone([[260, 0, 1.0, 'triangle', 0.05, 780]])); once(t, 1.55, 'b', () => { setFace(happy, 2.4); tone([[784, 0], [988, 0.1], [1175, 0.2], [1568, 0.3, 0.3]]); puff(['🌼', '🌸', '🍀', '✨'], 9); });
    } });
  move('a_rain', { icon: '💦', duration: 4.4, face: happy, speech: '첨벙첨벙! 웅덩이는 내 거예요, 개굴! 🐸',
    pose(p, t) {
      const T = 0.8, n = Math.floor((t - 0.35) / T), u = (t - 0.35) / T - n, on = t > 0.35 && n < 4, jump = on ? Math.sin(PI * clamp01(u / 0.72)) : 0;
      if (!accEquipped.ride) { // a ride keeps the feet off the floor
        const G = model('puddle', turntableGroup, () => { const g = new THREE.Group(), w = new THREE.MeshPhysicalMaterial({ color: srgbColor('#5db4ee'), transparent: true, opacity: 0.78, roughness: 0.06, clearcoat: 1, depthWrite: false }), s = new THREE.Shape(); for (let i = 0; i <= 72; i++) { const a = i / 72 * TAU, r = 0.72 + 0.045 * Math.sin(a * 3 + 0.5) + 0.03 * Math.sin(a * 5); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r * 0.82); } const pool = mesh(new THREE.ShapeGeometry(s), w); pool.rotation.x = -PI / 2; pool.position.set(0, 0.008, 0.05); g.add(pool); g.userData.rings = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.008, 8, 60), glow('#ffffff', 0.7)); m.rotation.x = PI / 2; m.position.set(0, 0.014, 0.05); g.add(m); return m; }); g.userData.drops = Array.from({ length: 22 }, () => { const m = mesh(ball, new THREE.MeshPhysicalMaterial({ color: srgbColor('#6fc0f2'), transparent: true, opacity: 0.88, roughness: 0.05, clearcoat: 1 })); g.add(m); return m; }); return g; });
        const io = Math.max(0.001, hill(0, 0.35, 3.9, 4.35, t)); G.scale.set(io, 1, io); const land = on || n === 4 ? (u < 0.72 && n > 0 ? u + 0.28 : u >= 0.72 ? u - 0.72 : 9) : 9; // time since the last landing, in jumps
        G.userData.rings.forEach((m, i) => { const q = clamp01(land * 1.5 - i * 0.25); m.visible = q > 0 && q < 1; m.scale.setScalar(0.7 + q * 1.6); m.material.opacity = 0.7 * (1 - q); });
        G.userData.drops.forEach((m, i) => { const q = land * 1.25, a = i * 2.4, r = 0.42 + q * (0.22 + 0.16 * ((i * 0.618) % 1)); m.visible = q > 0 && q < 1; m.position.set(Math.cos(a) * r, 0.02 + (1.1 + 0.6 * ((i * 0.37) % 1)) * q * (1 - q), Math.sin(a) * r + 0.05); m.scale.setScalar(0.021 * (0.6 + ((i * 0.53) % 1)) * Math.sqrt(Math.max(0, 1 - q))); });
      }
      p.rootY = 0.2 * jump; p.squashY = 1 + 0.03 * jump - (on && u > 0.72 ? 0.08 * Math.sin(PI * (u - 0.72) / 0.28) : 0); p.headZ = 0.06 * (n % 2 ? 1 : -1) * jump; p.arms = { lz: -0.5 - 0.55 * jump, rz: 0.5 + 0.55 * jump, lx: -0.1, rx: -0.1 }; p.tail = 1;
      for (let i = 0; i < 4; i++) once(t, 0.35 + (i + 0.72) * T, 'j' + i, () => { tone([[300 + i * 40, 0, 0.16, 'triangle', 0.07, 110], [1500, 0.02, 0.08, 'sine', 0.03, 500]]); puff(['💦', i === 3 ? '🐸' : '💧'], 4, 0, 200); }); once(t, 0.1, 'c', () => tone([[210, 0, 0.09, 'sawtooth', 0.045, 260], [230, 0.14, 0.14, 'sawtooth', 0.045, 180]]));
    } });
  move('a_pirate', { icon: '🦜', duration: 4.6, face: wink, speech: '보물이다~! 앵무새 부선장, 날아라! 🦜',
    pose(p, t) {
      const b = worn('a_pirate', 'pirateBird'), io = hill(0.5, 0.95, 3.5, 4.2, t); if (b) { undo(() => { b.userData.fly = 0; }); b.userData.fly = io; }
      const s = Math.sin(t * 3.2); p.rotZ = s * 0.08 * io; p.offX = s * 0.05 * io; p.headZ = -s * 0.07 * io; p.headX = -0.09 * io; p.rootY = Math.abs(Math.cos(t * 3.2)) * 0.05 * io; p.arms = { lz: -0.55 - 0.25 * io, rz: 0.6 + 0.9 * io, lx: 0.15 * io, rx: -0.25 }; p.tail = 1;
      once(t, 0.2, 'h', () => tone([[392, 0, 0.12, 'square', 0.035], [392, 0.15, 0.12, 'square', 0.035], [523, 0.3, 0.3, 'square', 0.04]])); once(t, 0.7, 'b', () => { tone([[1700, 0, 0.09, 'sawtooth', 0.025, 2300], [1900, 0.16, 0.12, 'sawtooth', 0.025, 1300]]); puff(['🪶'], 4, 60, -80); }); [1.6, 2.2, 2.8].forEach((at, i) => once(t, at, 'c' + i, () => { tone([[1319, 0, 0.06], [1760, 0.06, 0.14]]); puff(['🪙', '💎'], 4, i % 2 ? 90 : -90, 60); })); once(t, 2.0, 'f', () => setFace(happy, 2.2));
    } });
  move('a_painter', { icon: '💖', duration: 5.0, face: calm, speech: '무지개 물감으로 크~게 하트를 그렸어요 💖',
    pose(p, t) {
      const G = model('paintheart', turntableGroup, () => { // drawn behind the body, wider than the chip ring, one stroke from top to top
        const g = new THREE.Group(), pts = [], N = 240, M = 10, H = ['#f0444f', '#ff9a2e', '#ffdf4a', '#55c06c', '#45a4ec', '#8a66e0', '#ff7fb4'].map(srgbColor); for (let i = 0; i < 90; i++) { const a = i / 90 * TAU; pts.push(V(0.088 * 16 * Math.sin(a) ** 3, 1.74 + 0.096 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)), -0.62)); }
        const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'centripetal'), N, 0.055, M, true), C = [], c = new THREE.Color(); for (let i = 0; i <= N; i++) { const q = i / N * 6.999, k = Math.floor(q); c.copy(H[k]).lerp(H[(k + 1) % 7], smooth(0.55, 1, q - k)); for (let j = 0; j <= M; j++) C.push(c.r, c.g, c.b); } geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); const m = new THREE.Mesh(geo, accMat('#ffffff', 0.32, 0, { vertexColors: true })); m.name = 'stroke'; g.add(m); g.userData = { m, total: geo.index.count, step: M * 6 }; return g; });
      const k = smooth(0.35, 2.9, t), { m, total, step } = G.userData; m.geometry.setDrawRange(0, Math.floor(total * k / step) * step); G.scale.setScalar(Math.max(0.001, 1 - smooth(4.4, 4.9, t))); G.position.y = 1.74 * (1 - G.scale.x);
      const io = hill(0.3, 0.6, 2.8, 3.1, t), a = k * TAU; p.headY = 0.24 * Math.sin(a) * io; p.headX = -0.08 * Math.cos(a) * io; p.offX = 0.06 * Math.sin(a) * io; p.arms = { lz: -0.5, rz: 0.75 + 0.55 * Math.sin(a) * io, lx: 0, rx: -0.3 }; p.rootY = 0.13 * Math.sin(PI * clamp01((t - 3.0) / 0.45)); p.tail = 1;
      once(t, 0.35, 's', () => tone([523, 587, 659, 698, 784, 880, 988].map((f, i) => [f, i * 0.36, 0.2, 'triangle', 0.045]))); once(t, 3.0, 'h', () => { setFace(happy, 1.8); tone([[1047, 0, 0.12], [1319, 0.1, 0.12], [1568, 0.2, 0.35]]); puff(['💖', '🎨', '✨'], 9); });
    } });
  const kingStar = [];
  move('a_king', { icon: '✨', duration: 5.0, face: calm, speech: '에헴! 서른 날의 별을 모두에게 나눠 드려요~ 🌟',
    pose(p, t) {
      model('kingstars', turntableGroup, () => { const G = new THREE.Group(), geo = new THREE.ExtrudeGeometry(poly(5, 0.05, 0.025), { depth: 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 2 }), M = ['#ffd24a', '#fff0b0', '#ff9dbd', '#9fd4ff'].map((h) => accMat(h, 0.25, 0.2, { emissive: srgbColor(h), emissiveIntensity: 0.25 })); for (let i = 0; i < 30; i++) { const m = new THREE.Mesh(geo, M[i % 4]); kingStar.push(m); G.add(m); } return G; }); // thirty stars, one for each day
      kingStar.forEach((m, i) => { const k = clamp01((t - 1.1 - i * 0.045) / 2.3), a = i * 2.4, r = 0.98 + 0.4 * ((i * 0.618) % 1); m.visible = k > 0 && k < 1; m.position.set((i % 2 ? r : -r) * Math.min(1, 0.35 + k * 3), 2.75 + 0.35 * Math.sin(Math.min(1, k * 3) * PI) - 2.65 * k * k, Math.cos(a) * 0.4 - 0.05); m.rotation.set(Math.sin(t * 2 + i) * 0.4, t * 3 + i, i); m.scale.setScalar(k > 0.85 ? Math.max(0.01, (1 - k) / 0.15) : Math.min(1, k * 8)); });
      const c = worn('a_king', 'kingCrown'); if (c) { undo(() => { c.position.y = CHIP_RING.outer; c.rotation.y = 0; }); c.position.y = CHIP_RING.outer + 0.3 * hill(0.5, 1.0, 2.3, 2.8, t) + (t > 2.8 ? 0.03 * Math.abs(Math.sin((t - 2.8) * 12)) * (1 - smooth(2.8, 3.3, t)) : 0); c.rotation.y = TAU * 2 * smooth(0.7, 2.5, t); }
      const io = hill(0.3, 0.7, 4.3, 4.8, t); p.headX = -0.09 * io; p.squashY = 1 + 0.025 * io; p.arms = { lz: -0.5 - 0.6 * io, rz: 0.5 + 0.6 * io, lx: -0.05, rx: -0.05 }; p.rotZ = Math.sin(t * 2) * 0.04 * io; p.tail = 1;
      once(t, 0.4, 'f', () => SoundFX.fanfare()); once(t, 1.2, 's', () => { setFace(happy, 3); tone([[1047, 0, 0.14], [1319, 0.12, 0.14], [1568, 0.24, 0.14], [2093, 0.36, 0.4]]); puff(['👑', '🌟', '✨'], 9); });
    } });

  // ================= 쇼타임 set (2026-12-26): one move for each new costume or prop =================
  // A costume moves its body and head only, so its arms and what it wears stay as they are. A prop moves itself (turns, sways or bobs
  // around its own place) and a ride or swim ring bobs with the body. Every move fades out at its end and undo() puts the prop back
  // where it was, so an interrupted move leaves nothing behind.
  const SHOW = {
    n_magic: ['🎩', 'body'], n_slot: ['🎰', 'body'], n_cloud: ['🌈', 'body'], n_snail: ['🐌', 'body'],
    n_cactus: ['🌵', 'body'], n_sandwich: ['🥪', 'body'], p_key: ['🗝️', 'turn'], p_glasswing: ['🦋', 'sway'], p_lei: ['🌺', 'sway'],
    p_propeller: ['🚁', 'turn'], p_nest: ['🐣', 'bob'], p_tiara: ['👑', 'turn'], p_heartglass: ['😍', 'bob'], p_starglass: ['🤩', 'sway'],
    p_rose: ['🌹', 'sway'], p_umbrella: ['☔', 'bob'], p_candy: ['🍭', 'sway'], p_cloudride: ['☁️', 'ride'], p_duck: ['🦆', 'ride'],
    p_ufo: ['🛸', 'ride']
  };
  Object.entries(SHOW).forEach(([id, [icon, kind]], i) => {
    const D = 2.8, notes = [[660 + 37 * i, 0, 0.1], [880 + 37 * i, 0.15, 0.1], [1320 + 37 * i, 0.3, 0.22, 'triangle', 0.05, 1100 + 37 * i]];
    move(id, { icon, duration: D, face: happy, speech: () => (COS_BY_ID[id] || ACC_BY_ID[id]).speech, /* the item's own line, already translated */ symbols: { emojis: [icon, '✨'], every: 0.45, count: 1 }, pose(p, t) {
      const out = 1 - smooth(D - 0.5, D - 0.15, t), k = smooth(0.1, 0.5, t) * out, w = Math.sin(t * 4 + i);
      once(t, 0.05, 'c', () => tone(notes)); once(t, 0.6, 'p', () => puff([icon, '✨'], 6));
      if (kind === 'body') { p.headZ = w * 0.07 * k; p.rootY = Math.abs(Math.sin(t * 5)) * 0.03 * k; p.squashY = 1 + 0.02 * Math.sin(t * 8) * k; return; }
      if (kind === 'ride') { p.rootY = Math.abs(Math.sin(t * 4)) * 0.035 * k; p.headZ = w * 0.05 * k; return; }
      const g = acc(id), r0 = state.emote.rest || (state.emote.rest = { p: g.position.clone(), r: g.rotation.clone() });
      undo(() => { g.position.copy(r0.p); g.rotation.copy(r0.r); });
      if (kind === 'turn') g.rotation.y = r0.r.y + w * 0.5 * k;
      if (kind === 'sway') g.rotation.z = r0.r.z + w * 0.12 * k;
      if (kind === 'bob') g.position.y = r0.p.y + Math.abs(Math.sin(t * 5)) * 0.015 * k;
      p.headZ = w * 0.05 * k;
    } });
  });
  void mix;
  updateItemActionButton();
})();
