/* Sparks, confetti, flying coins, combo slam and screen shake: one canvas, awake only while something flies.
   Shared by the main page (game-effects.js, Russian Blackjack) and Chibion Pang (pang.html). shakeTarget() = the element that trembles,
   strength = how far (1 = up to 15 px). */
window.GfxCore = (shakeTarget, strength) => {
  'use strict';
  const reach = 15 * (strength || 1);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
    const s = calm ? 0 : trauma * trauma * reach, t = performance.now() / 1000;
    const tf = s > 0.05 ? `translate(${(Math.sin(t * 71) * s).toFixed(1)}px, ${(Math.sin(t * 97 + 2) * s).toFixed(1)}px)` : '';
    const target = shakeTarget(); if (target) target.style.transform = tf;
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
  function shake(v, top = 1) { trauma = Math.max(trauma, Math.min(top, trauma + v)); wake(); } // quick hits add up, never past top
  function bad() { edge.classList.add('bad'); requestAnimationFrame(() => requestAnimationFrame(() => edge.classList.remove('bad'))); shake(0.6); }
  function combo(v) { slam.innerHTML = `<i>${v}</i>COMBO`; slam.classList.remove('go'); void slam.offsetWidth; slam.classList.add('go'); shake(Math.min(0.75, 0.3 + v * 0.05)); }
  return { calm, edge, slam, burst, rain, shake, bad, combo, step: advance, get flying() { return parts.length; } };
};
