/* Mini-game effects (user 12-25): sparks, coins into the score box, combo, shake, late timer, and a stage behind Chibion in
   three games. It only watches the score texts and draws on top: rules, scores and timing stay in index.html.
   Chibion Pang and Russian Blackjack call the same effects from their own code. Particles: effects-core.js, styles: candy-ui.css. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);

  // ---------- 1. Particles, shake, combo slam: effects-core.js ----------
  const CORE = window.GfxCore(() => $($('rbj-game').classList.contains('open') ? 'rbj-dealer-view' : $('baccarat').classList.contains('open') ? 'bc-view' : 'canvas-container'));
  const { calm, burst, rain, shake, bad, edge } = CORE;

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
      if (v >= 3 && (v < 6 || v % 5 === 0)) CORE.combo(v);
      if (v) again(box, 'gfx-pop');
    });
    if (time) watch(time, (v) => time.parentElement.classList.toggle('gfx-late', v > 0 && v <= 10));
    new MutationObserver(() => { if (!$(id).classList.contains('open')) { combo = 0; edge.style.opacity = 0; } }).observe($(id), { attributes: true, attributeFilter: ['class'] });
    const result = $(`${key}-result`);
    if (result) { let open = false; new MutationObserver(() => { const now = result.classList.contains('open'); if (now && !open) rain(); open = now; }).observe(result, { attributes: true, attributeFilter: ['class'] }); }
  });
  const float = window.lpFloat;
  window.lpFloat = function (text, x, y, cls) { float(text, x, y, cls); if (cls === 'lp-bad') bad(); else { burst(x, y + 14, cls === 'lp-gold' ? 2 + Math.min(2, combo * 0.2) : 1, scoreBox()); shake(cls === 'lp-gold' ? 0.42 : 0.28, LP.fever ? 0.5 : 0.8); /* fever hits come so fast that they added up to the full 15 px */ } };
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

  // ---------- 3. Stage behind Chibion in the games that stood in the empty studio ----------
  const STAGE_GAMES = ['card-flip', 'hoop', 'lucky-link']; // Point Battle has its own table (pointBattleTable.js)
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

  window.GameEffects = { burst, shake, rain, bad, step: CORE.step, get flying() { return CORE.flying; }, stage };
})();
