/* Mini-game effects (user 12-25): sparks, coins into the score box, combo, shake, late timer, and a stage behind Chibion in
   four games. It only watches the score texts and draws on top: rules, scores and timing stay in index.html.
   Not covered: Chibion Pang (own page) and Russian Blackjack (own screen). Styles: candy-ui.css. */
(() => {
  'use strict';
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (id) => document.getElementById(id);

  // ---------- 1. Particles: one canvas, awake only while something flies ----------
  const cv = document.createElement('canvas'); cv.id = 'gfx'; cv.setAttribute('aria-hidden', 'true');
  const edge = document.createElement('div'); edge.id = 'gfx-edge';
  const slam = document.createElement('div'); slam.id = 'gfx-combo'; slam.setAttribute('aria-hidden', 'true');
  document.body.append(edge, slam, cv);
  const cx = cv.getContext('2d'); let parts = [], raf = 0, last = 0, trauma = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const COLORS = ['#ffd257', '#ff5c7a', '#7be3ff', '#b28bff', '#7ff0a8', '#fff3c4'];
  function wake() {
    if (raf) return;
    const d = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = innerWidth * d; cv.height = innerHeight * d; cx.setTransform(d, 0, 0, d, 0, 0);
    last = performance.now(); raf = requestAnimationFrame(tick);
  }
  function tick(now) { raf = 0; advance(Math.min(0.05, Math.max(0, (now - last) / 1000))); last = now; if (parts.length || trauma > 0) raf = requestAnimationFrame(tick); }
  function advance(dt) {
    cx.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter((p) => (p.t += dt) < p.life);
    parts.forEach((p) => {
      if (p.t < 0) return;
      const u = p.t / p.life; cx.save();
      if (p.kind === 'ring') {
        cx.globalAlpha = (1 - u) * 0.9; cx.strokeStyle = p.color; cx.lineWidth = 9 * (1 - u) + 1; cx.beginPath(); cx.arc(p.x, p.y, p.r * (1 - Math.pow(1 - u, 3)), 0, 7); cx.stroke();
      } else if (p.kind === 'flash') {
        const g = cx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r); g.addColorStop(0, `rgba(255, 246, 210, ${(1 - u) * 0.95})`); g.addColorStop(1, 'rgba(255, 190, 80, 0)'); cx.fillStyle = g; cx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      } else if (p.kind === 'coin') {                                          // out of the hit, then a curve into the score box
        const e = u * u * (3 - 2 * u), a = 1 - e, x = a * a * p.x + 2 * a * e * p.mx + e * e * p.tx, y = a * a * p.y + 2 * a * e * p.my + e * e * p.ty, w = Math.abs(Math.cos(p.t * p.spin));
        cx.translate(x, y); cx.fillStyle = '#b8791a'; cx.beginPath(); cx.ellipse(0, 1.5, 8 * w + 1.5, 8.5, 0, 0, 7); cx.fill();
        cx.fillStyle = '#ffd85e'; cx.beginPath(); cx.ellipse(0, 0, 8 * w + 1, 8, 0, 0, 7); cx.fill(); cx.fillStyle = '#fff3b8'; cx.beginPath(); cx.ellipse(-1, -1.5, 4 * w, 4, 0, 0, 7); cx.fill();
      } else {
        p.vy += p.g * dt; p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        cx.globalAlpha = Math.min(1, (1 - u) * 2); cx.fillStyle = cx.strokeStyle = p.color;
        if (p.kind === 'spark') { cx.globalCompositeOperation = 'lighter'; cx.lineWidth = p.size; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045); cx.stroke(); }
        else { cx.translate(p.x, p.y); cx.rotate(p.t * p.spin); cx.scale(1, Math.cos(p.t * p.spin * 1.7)); cx.fillRect(-p.size, -p.size * 0.6, p.size * 2, p.size * 1.2); }
      }
      cx.restore();
    });
    trauma = Math.max(0, trauma - dt * 2.2);                                    // shake grows with the square, so small hits barely move
    const s = calm ? 0 : trauma * trauma * 15, t = performance.now() / 1000;
    const tf = s > 0.05 ? `translate(${(Math.sin(t * 71) * s).toFixed(1)}px, ${(Math.sin(t * 97 + 2) * s).toFixed(1)}px)` : '';
    $('canvas-container').style.transform = tf;
  }
  function burst(x, y, power = 1, to = null) {
    if (calm) return;
    const add = (o) => parts.push(Object.assign({ t: 0, x, y, g: 0, drag: 0, spin: rnd(5, 12) }, o));
    add({ kind: 'flash', life: 0.2, r: 50 + 34 * power }); add({ kind: 'ring', life: 0.45, r: 46 + 34 * power, color: '#ffe39a' });
    for (let i = 0; i < 9 + 7 * power; i++) { const a = rnd(0, 6.28), v = rnd(170, 330 + 90 * power); add({ kind: 'spark', life: rnd(0.3, 0.6), vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 2.6, g: 320, size: rnd(1.8, 3.4), color: Math.random() < 0.7 ? '#ffcf5a' : '#ff8a5c' }); }
    if (power >= 2) for (let i = 0; i < 10 * power; i++) { const a = rnd(-2.7, -0.4), v = rnd(220, 520); add({ kind: 'paper', life: rnd(0.9, 1.6), vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 1.6, g: 620, size: rnd(3, 5.5), color: COLORS[i % 6] }); }
    if (to) { const r = to.getBoundingClientRect(); for (let i = 0; i < Math.min(8, 2 + 2 * power); i++) add({ kind: 'coin', t: -i * 0.045, life: rnd(0.5, 0.66), mx: x + rnd(-120, 120), my: y + rnd(-20, 110), tx: r.left + r.width / 2, ty: r.top + r.height / 2 }); }
    wake();
  }
  function rain() { if (calm) return; for (let i = 0; i < 90; i++) parts.push({ kind: 'paper', t: -rnd(0, 0.9), life: rnd(1.8, 3), x: rnd(0, innerWidth), y: -14, vx: rnd(-40, 40), vy: rnd(120, 260), g: 90, drag: 0.4, spin: rnd(4, 10), size: rnd(3.5, 6.5), color: COLORS[i % 6] }); wake(); }
  function shake(v) { trauma = Math.min(1, trauma + v); wake(); }
  function bad() { edge.classList.add('bad'); requestAnimationFrame(() => requestAnimationFrame(() => edge.classList.remove('bad'))); shake(0.6); }

  // ---------- 2. Watch the games: score, combo, time and the floating "+100" ----------
  const GAMES = [['lucky-pop', 'lp', 'lp-combo'], ['cup-shuffle', 'cs', 'cs-streak'], ['card-flip', 'cf', 'cf-combo'], ['baccarat', 'bc', 'bc-streak'], ['hoop', 'hp', 'hp-combo'], ['lucky-link', 'll', 'll-combo']];
  let heat = 0, combo = 0;
  const live = () => GAMES.find(([id]) => $(id).classList.contains('open'));
  const scoreBox = () => { const g = live(); return g && $(`${g[1]}-score`); };
  const num = (el) => parseInt(el.textContent.replace(/[^\d-]/g, ''), 10) || 0;
  const again = (el, cls) => { el.classList.remove('gfx-pop', 'gfx-drop'); void el.offsetWidth; el.classList.add(cls); };
  const watch = (el, fn) => { if (!el) return; let was = num(el); new MutationObserver(() => { const v = num(el); if (v !== was) { const old = was; was = v; fn(v, old); } }).observe(el, { childList: true, characterData: true, subtree: true }); };
  GAMES.forEach(([id, key, comboId]) => {
    const score = $(`${key}-score`), box = $(comboId), time = $(`${key}-time`);
    watch(score, (v, old) => { if (v) again(score, v > old ? 'gfx-pop' : 'gfx-drop'); });
    watch(box, (v) => {
      combo = v; box.parentElement.classList.toggle('gfx-hot', v >= 3); edge.style.opacity = $(id).classList.contains('open') && v >= 3 ? Math.min(0.85, 0.25 + v * 0.06) : 0;
      if (v >= 3 && (v < 6 || v % 5 === 0)) { slam.innerHTML = `<i>${v}</i>COMBO`; slam.classList.remove('go'); void slam.offsetWidth; slam.classList.add('go'); shake(Math.min(0.75, 0.3 + v * 0.05)); }
      if (v) again(box, 'gfx-pop');
    });
    if (time) watch(time, (v) => time.parentElement.classList.toggle('gfx-late', v > 0 && v <= 10));
    new MutationObserver(() => { if (!$(id).classList.contains('open')) { combo = 0; edge.style.opacity = 0; } }).observe($(id), { attributes: true, attributeFilter: ['class'] });
    const result = $(`${key}-result`);
    if (result) { let open = false; new MutationObserver(() => { const now = result.classList.contains('open'); if (now && !open) rain(); open = now; }).observe(result, { attributes: true, attributeFilter: ['class'] }); }
  });
  const float = window.lpFloat;
  window.lpFloat = function (text, x, y, cls) { float(text, x, y, cls); if (cls === 'lp-bad') bad(); else { burst(x, y + 14, cls === 'lp-gold' ? 2 + Math.min(2, combo * 0.2) : 1, scoreBox()); shake(cls === 'lp-gold' ? 0.42 : 0.28); } };
  const goal = window.hpGoal;
  window.hpGoal = function () { const was = HP.score; goal(); if (HP.score > was) { const r = $('hp-court').getBoundingClientRect(); burst(r.left + HP.hoopX / HP_W * r.width, r.top + (HP_HOOP_Y + 14) / HP_H * r.height, HP.ball.rim ? 2 : 3, scoreBox()); shake(HP.ball.rim ? 0.4 : 0.55); } };
  const deal = window.cfRender;
  window.cfRender = function () { deal(); [...$('cf-grid').children].forEach((c, i) => { c.style.setProperty('--i', i); c.style.setProperty('--c', i % 4); }); };
  const tiles = window.llBuildTiles;
  window.llBuildTiles = function () { tiles(); LL.tiles.forEach((t, i) => { t.style.setProperty('--i', i); t.classList.add('gfx-in'); }); };
  // dressing: a small burst on Chibion, so a pick on the sheet is felt on the figure
  ['costume-grid', 'accessory-grid', 'texture-grid', 'color-studio-grid'].forEach((id) => $(id).addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.classList.contains('locked') || !document.body.classList.contains('dress-open')) return;
    const v = new THREE.Vector3(0, id === 'accessory-grid' ? 1.9 : 0.75, 0.6).project(camera); burst((v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, 1.4);
  }));

  // ---------- 3. Stage behind Chibion in the four games that stood in the empty studio ----------
  const STAGE_GAMES = ['card-flip', 'baccarat', 'hoop', 'lucky-link'];
  const uni = { t: { value: 0 }, heat: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, c: { value: new THREE.Vector2(0.5, 0.7) } };
  const stage = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: uni, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: `precision highp float; varying vec2 v; uniform float t, heat; uniform vec2 res, c;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      void main() {
        vec2 p = (v - c) * vec2(res.x / res.y, 1.0); float r = length(p), a = atan(p.y, p.x);
        vec3 col = mix(vec3(.10, .02, .14), vec3(.34, .05, .17), smoothstep(.0, 1.0, v.y)); 
        float ray = smoothstep(.35, .75, .5 + .5 * sin(a * 11.0 + t * .22)) * .75 + smoothstep(.55, .95, .5 + .5 * sin(a * 7.0 - t * .31)) * .5;
        vec3 glow = mix(vec3(1.0, .70, .28), vec3(1.0, .38, .18), heat);
        col += glow * ray * exp(-r * 2.2) * (.3 + .6 * heat);
        col += glow * exp(-r * r * 9.0) * (.42 + .22 * sin(t * (1.6 + heat * 6.0)) * (.3 + heat));
        for (int k = 0; k < 3; k++) { float f = float(k), n = 3.5 + f * 2.0; vec2 q = v * vec2(res.x / res.y, 1.0) * n + vec2(f * 3.1, -t * (.05 + .03 * f) * (1.0 + heat * 2.0)); vec2 g = floor(q); float h = hash(g + f);
          float d = length(fract(q) - .5 - .28 * vec2(sin(h * 40.0 + t * .4), cos(h * 60.0 + t * .3))), s = .05 + .13 * fract(h * 7.0);
          col += mix(vec3(1.0, .78, .38), vec3(1.0, .35, .5), step(.6, fract(h * 13.0))) * step(.55, h) * smoothstep(s, s * .72, d) * (.13 + .12 * sin(t * 1.3 + h * 30.0)); }
        gl_FragColor = vec4(col * (1.0 - .35 * smoothstep(.5, 1.1, r)), 1.0);
      }` }));
  stage.frustumCulled = false; stage.renderOrder = -1000; stage.visible = false; scene.add(stage);
  const head = new THREE.Vector3(), start = performance.now();
  stage.onBeforeRender = () => {
    const now = (performance.now() - start) / 1000; heat += (Math.min(1, combo / 6) - heat) * 0.06;
    uni.t.value = calm ? 0 : now; uni.heat.value = heat; uni.res.value.set(innerWidth, innerHeight);
    head.set(0, 1.7, 0).project(camera); uni.c.value.set((head.x + 1) / 2, (head.y + 1) / 2);
  };
  const syncStage = () => { stage.visible = STAGE_GAMES.some((id) => $(id).classList.contains('open')); };
  STAGE_GAMES.forEach((id) => new MutationObserver(syncStage).observe($(id), { attributes: true, attributeFilter: ['class'] }));

  window.GameEffects = { burst, shake, rain, step: advance, get flying() { return parts.length; }, stage };
})();
