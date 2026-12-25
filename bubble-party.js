/* Bubble wrap finale (user 12-26: "a special effect when all of them are popped").
   hush: the camera glides back to the front · wave: the flat bubbles fill up again from feet to crown, gold, one note per step ·
   burst: the wrap flies off as soap bubbles, confetti, two jumps, the chip ring spins · then Chibion stands unwrapped.
   Soap bubbles can be popped too. Leaving the mode or '원래대로' ends it at once. Loaded after the main script. */
window.BubbleParty = (() => {
  'use strict';
  const HUSH = 0.55, WAVE = 1.7, BURST = HUSH + WAVE + 0.25, END = BURST + 6.5, FLYERS = 230; // 230: every fifth or sixth one, a phone draws them all without a stall
  const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760];
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const banner = document.createElement('div'); banner.id = 'bubble-party'; banner.setAttribute('role', 'status');
  const title = document.createElement('b'), sub = document.createElement('span'); banner.append(title, sub); document.body.append(banner);
  const gold = new THREE.Color(1, 0.8, 0.3), tint = new THREE.Color(), pos = new THREE.Vector3(), nor = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), mx = new THREE.Matrix4();
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vC;
      void main() {
        vec4 p = vec4(position, 1.0); vC = vec3(1.0);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vC = instanceColor;
        #endif
        vec4 mv = modelViewMatrix * p; vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv;
      }`,
    // soap film: clear middle, rainbow towards the edge, two window reflections
    fragmentShader: `varying vec3 vN; varying vec3 vV; varying vec3 vC;
      void main() {
        vec3 n = normalize(vN), v = normalize(vV); float ndv = clamp(dot(n, v), 0.0, 1.0), rim = pow(1.0 - ndv, 1.6);
        vec3 film = 0.55 + 0.45 * cos(6.2832 * (vC * 0.6 + vec3(0.0, 0.33, 0.67) + ndv * 1.3 + n.y * 0.25));
        float s1 = pow(max(dot(n, normalize(vec3(-0.45, 0.6, 0.65))), 0.0), 60.0), s2 = pow(max(dot(n, normalize(vec3(0.5, -0.5, 0.7))), 0.0), 40.0) * 0.5;
        gl_FragColor = vec4(mix(film, vec3(1.0), clamp(s1 + s2, 0.0, 1.0)), clamp(0.12 + rim * 0.85 + s1 + s2, 0.0, 0.95));
      }`
  });
  mat.userData.noStyle = true;
  const geo = new THREE.SphereGeometry(1, 14, 10);
  let on = false, t = 0, note = -1, burst = false, second = false, list = [], fly = null, flyers = [], popAt = 0;

  function place(s, i, k, color) {
    s.inst.setMatrixAt(i, bubbleMatrix(s, i, false).scale(sc.set(k, k, k))); if (color) s.inst.setColorAt(i, color);
  }
  function flush() { BUBBLE.sets.forEach((s) => { s.inst.instanceMatrix.needsUpdate = true; s.inst.instanceColor.needsUpdate = true; }); }
  function bare() { BUBBLE.sets.forEach((s) => { for (let i = 0; i < s.count; i++) place(s, i, 0, BUBBLE_FULL); }); flush(); }
  function toFront() {
    resetView();
    const front = VIEW_HOME.theta + turntableGroup.rotation.y, turn = Math.PI * 2;
    state.targetTheta = front + Math.round((state.camTheta - front) / turn) * turn; // the short way round, however far the finger turned it
  }
  function say() {
    title.textContent = '전부 터뜨렸다!'; sub.textContent = `뽁뽁이 ${BUBBLE.total}개 완벽 클리어 🏆`;
    const bar = document.getElementById('bubble-toolbar').getBoundingClientRect();
    banner.style.bottom = `${Math.max(12, innerHeight - bar.top + 14)}px`; banner.classList.remove('go'); void banner.offsetWidth; banner.classList.add('go');
  }
  function start() {
    if (on || !BUBBLE.on) return;
    on = true; t = 0; note = -1; burst = second = false; list = []; BUBBLE.drag = null; state.pointerDown = false;
    document.documentElement.classList.add('bubble-all');
    turntableGroup.updateMatrixWorld(true);
    let lo = Infinity, hi = -Infinity;
    BUBBLE.sets.forEach((s) => { for (let i = 0; i < s.count; i++) { pos.set(s.p[i * 3], s.p[i * 3 + 1], s.p[i * 3 + 2]).applyMatrix4(s.mesh.matrixWorld); lo = Math.min(lo, pos.y); hi = Math.max(hi, pos.y); list.push({ s, i, y: pos.y }); } });
    list.forEach((b) => { b.at = HUSH + (b.y - lo) / (hi - lo) * (WAVE - 0.3); });
    toFront(); speechBubbleEl.classList.remove('visible'); setFace({ eyes: 'surprised', mouth: 'w' }, HUSH + WAVE + 0.4);
    if (calm.matches) t = BURST; // no wave, no flight: the banner, the fanfare and the happy face stay
  }
  function blast() {
    burst = true; bare(); say(); SoundFX.bubbleBurst(); Haptic.play('goal');
    setFace({ eyes: 'happy', mouth: 'open' }, 5); state.tailWagBoost = 1.2;
    if (calm.matches) return;
    state.jumpTimer = 0.85; state.maneSpinTarget += Math.PI * 4;
    pos.set(0, 1.5, 0).project(camera); const x = (pos.x + 1) / 2 * innerWidth, y = (1 - pos.y) / 2 * innerHeight;
    if (window.GameEffects) { GameEffects.burst(x, y, 4); GameEffects.rain(); }
    // every nth bubble of the wrap takes off from where it sat
    const step = Math.max(1, list.length / FLYERS); turntableGroup.updateMatrixWorld(true); flyers = [];
    for (let k = 0; k < list.length; k += step) {
      const { s, i } = list[Math.floor(k)];
      const p = new THREE.Vector3(s.p[i * 3], s.p[i * 3 + 1], s.p[i * 3 + 2]).applyMatrix4(s.mesh.matrixWorld);
      nor.set(s.n[i * 3], s.n[i * 3 + 1], s.n[i * 3 + 2]).transformDirection(s.mesh.matrixWorld);
      const v = 1.6 + Math.random() * 2.6;
      flyers.push({ p, v: new THREE.Vector3(nor.x * v, nor.y * v * 0.7 + 0.5, nor.z * v), r: BUBBLE_R * (1.1 + Math.pow(Math.random(), 3) * 3.2), life: 2 + Math.random() * 4, a: Math.random() * 6.28, t: 0 });
    }
    fly = new THREE.InstancedMesh(geo, mat, flyers.length); fly.frustumCulled = false; fly.renderOrder = 3; fly.userData.isBubble = true; fly.raycast = () => {};
    flyers.forEach((f, i) => { fly.setColorAt(i, tint.setRGB(Math.random(), Math.random(), Math.random())); }); drawFlyers(); scene.add(fly);
  }
  function drawFlyers() {
    flyers.forEach((f, i) => {
      const left = f.life - f.t, k = left <= 0 ? 0 : f.r * Math.min(1, 0.45 + f.t * 1.6) * (left < 0.09 ? 1 + (0.09 - left) * 5 : 1), w = 1 + Math.sin(f.t * 7 + f.a) * 0.06;
      fly.setMatrixAt(i, mx.compose(f.p, q, sc.set(k * w, k / w, k)));
    });
    fly.instanceMatrix.needsUpdate = true;
  }
  function popFlyer(f, loud) {
    f.t = f.life; const now = performance.now();
    if (loud || now - popAt > 160) { popAt = now; SoundFX.bubblePop(); }
  }
  function frame(rawDt) {
    if (!on) return;
    const dt = Math.min(rawDt, 0.1); t += dt;
    if (!burst) {
      if (t < BURST) {
        const n = Math.floor((t - HUSH) / WAVE * NOTES.length);
        if (n > note && n < NOTES.length) { note = n; SoundFX.playTone(NOTES[n], NOTES[n], 0.2, 'triangle', 0.1); SoundFX.bubblePop(); }
        const shiver = t > HUSH + WAVE ? 1 + Math.sin(t * 60) * 0.07 : 1;
        list.forEach((b) => {
          const a = t - b.at; if (a < 0) return;
          const k = a < 0.12 ? 0.3 + a / 0.12 * 1.35 : 1 + 0.65 * Math.exp(-(a - 0.12) * 9), g = Math.max(0.25, Math.exp(-a * 1.6)); // stays a little gold until the burst
          place(b.s, b.i, k * shiver, tint.copy(BUBBLE_FULL).lerp(gold, g));
        });
        flush();
        return;
      }
      blast();
    }
    if (!second && t > BURST + 1.05) {
      second = true; SoundFX.fanfare();
      if (!calm.matches) { state.jumpTimer = 0.85; if (window.GameEffects) { GameEffects.burst(innerWidth * 0.22, innerHeight * 0.34, 2); GameEffects.burst(innerWidth * 0.78, innerHeight * 0.34, 2); } }
    }
    if (fly) {
      flyers.forEach((f) => {
        if (f.t >= f.life) return;
        f.t += dt; const drag = Math.exp(-2.1 * dt);
        f.v.x *= drag; f.v.z *= drag; f.v.y = f.v.y * drag + 0.55 * dt; // air stops the throw, then they rise
        f.p.addScaledVector(f.v, dt); f.p.x += Math.sin(f.t * 1.7 + f.a) * 0.12 * dt;
        if (f.p.y < 0.05) f.p.y = 0.05;
        if (f.t >= f.life) popFlyer(f, false);
      });
      drawFlyers();
    }
    if (t > END) { stop(); showSpeech("'원래대로'를 누르면 새 뽁뽁이로 다시 포장해 줘요! 🫧", 3600); }
  }
  // A tap on a soap bubble pops it
  function tap(x, y) {
    if (!fly) return false;
    let best = null, bd = Infinity;
    const rect = renderer.domElement.getBoundingClientRect(), perUnit = rect.height * camera.zoom / (2 * Math.tan(camera.fov * Math.PI / 360));
    flyers.forEach((f) => {
      if (f.t >= f.life) return;
      const far = pos.copy(f.p).distanceTo(camera.position); pos.project(camera);
      const d = Math.hypot(rect.left + (pos.x + 1) / 2 * rect.width - x, rect.top + (1 - pos.y) / 2 * rect.height - y);
      if (d < Math.max(20, f.r * perUnit / far) && d < bd) { bd = d; best = f; }
    });
    if (best) popFlyer(best, true);
    return !!best;
  }
  function stop() {
    if (!on) return;
    on = false; banner.classList.remove('go');
    if (BUBBLE.popped === BUBBLE.total) bare();
    if (fly) { scene.remove(fly); fly.dispose(); fly = null; } flyers = []; list = [];
  }
  // The wrap is new again: the pulse on '원래대로' goes
  function renew() { stop(); document.documentElement.classList.remove('bubble-all'); }

  // Test address only: 1262 presses are too many to look at the finale, so this leaves five on the belly
  if (TEST_MODE) {
    const b = document.createElement('button'); b.type = 'button'; b.id = 'btn-bubble-few'; b.textContent = '🧪 5개만 남기기';
    b.className = 'clay-seg rounded-xl px-2 py-1 text-[11px] font-bold';
    document.getElementById('bubble-count').parentElement.append(b);
    b.addEventListener('click', () => {
      resetBubbles(); toFront(); turntableGroup.updateMatrixWorld(true);
      const all = [], belly = new THREE.Vector3(0, 0.75, 1).applyQuaternion(turntableGroup.quaternion);
      BUBBLE.sets.forEach((s) => { for (let i = 0; i < s.count; i++) all.push({ s, i, d: pos.set(s.p[i * 3], s.p[i * 3 + 1], s.p[i * 3 + 2]).applyMatrix4(s.mesh.matrixWorld).distanceTo(belly) }); });
      all.sort((a, c) => a.d - c.d).slice(5).forEach((o) => popBubble(o.s, o.i));
    });
  }
  return { start, frame, stop, renew, tap, get on() { return on; }, get time() { return t; }, get flying() { return flyers.filter((f) => f.t < f.life).length; }, BURST, END };
})();
