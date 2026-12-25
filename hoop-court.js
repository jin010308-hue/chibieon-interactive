/* The court of Golden Ball Hoop: arena with a cheering chip crowd, hardwood in perspective, glass board on a ceiling rail, rope net.
   Drawing only: the ball, scoring and timing stay in index.html (HP, hpStep ...). The still parts are painted once.
   Old court: a purple gradient with two light cones, a flat board outline and chip stacks (user 12-25: "더 세련되고 예쁘게"). */
window.HoopCourt = (() => {
  'use strict';
  const W = HP_W, H = HP_H, FLOOR = 432, TAU = Math.PI * 2;                       // FLOOR = where the boards begin
  let still = null, stillDpr = 0, fans = null, cheer = 0, wasNet = 0, land = 0, wasFly = false, flash = 0;
  const paint = (w, h, dpr, fn) => { const c = document.createElement('canvas'); c.width = w * dpr; c.height = h * dpr; const x = c.getContext('2d'); x.scale(dpr, dpr); fn(x); return c; };
  const round = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  const seeded = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const depth = (v) => FLOOR + Math.pow(v, 1.7) * (H - FLOOR);                     // v 0 = far edge of the floor, 1 = near edge
  const spread = (y) => 0.62 + (y - FLOOR) / (H - FLOOR) * 0.62;                   // how wide the floor is drawn at y

  function drawStill(c) {
    const r = seeded(4242);
    let g = c.createLinearGradient(0, 0, 0, FLOOR); g.addColorStop(0, '#150d2b'); g.addColorStop(0.45, '#33184a'); g.addColorStop(0.8, '#5a2150'); g.addColorStop(1, '#7a2b4f');
    c.fillStyle = g; c.fillRect(0, 0, W, FLOOR);
    for (let i = 0; i < 46; i++) { const x = r() * W, y = 40 + r() * 210, s = 2 + r() * 7; c.fillStyle = `hsla(${r() > 0.3 ? 42 : 320}, 95%, 76%, ${0.05 + r() * 0.13})`; c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill(); } // far lamps
    [0, 1, 2].forEach((i) => { c.fillStyle = `rgba(20, 8, 34, ${0.34 - i * 0.07})`; c.fillRect(0, 236 + i * 52, W, 7); });                    // stand steps
    // roof truss that carries the board
    c.strokeStyle = '#6d5a8c'; c.lineWidth = 3; [16, 40].forEach((y) => { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); });
    c.lineWidth = 1.6; c.beginPath(); for (let x = -12; x < W + 24; x += 24) { c.moveTo(x, 40); c.lineTo(x + 12, 16); c.lineTo(x + 24, 40); } c.stroke();
    c.fillStyle = 'rgba(255, 255, 255, .18)'; c.fillRect(0, 14.5, W, 1.2); c.fillRect(0, 38.5, W, 1.2);
    [70, 170, 310, 410].forEach((x) => { c.fillStyle = '#251a3c'; round(c, x - 11, 40, 22, 12, 4); c.fill(); const q = c.createRadialGradient(x, 53, 0, x, 53, 26); q.addColorStop(0, 'rgba(255, 246, 214, .95)'); q.addColorStop(0.3, 'rgba(255, 226, 150, .4)'); q.addColorStop(1, 'rgba(255, 210, 120, 0)'); c.fillStyle = q; c.fillRect(x - 26, 40, 52, 40); });
    // hardwood: boards run toward the vanishing point, each with its own tone
    c.save(); c.beginPath(); c.rect(0, FLOOR, W, H - FLOOR); c.clip();
    const n = 26, at = (k, y) => W / 2 + (k / n - 0.5) * W * 1.75 * spread(y);
    for (let k = 0; k < n; k++) for (let j = 0; j < 5; j++) {
      const y0 = depth(Math.max(0, (j - (k % 2) * 0.5) / 4.5)), y1 = depth(Math.min(1, (j + 1 - (k % 2) * 0.5) / 4.5)), t = r();
      c.fillStyle = `hsl(${29 + t * 5}, ${56 + t * 12}%, ${50 + t * 11}%)`; c.beginPath(); c.moveTo(at(k, y0), y0); c.lineTo(at(k + 1, y0), y0); c.lineTo(at(k + 1, y1) + 0.6, y1 + 0.6); c.lineTo(at(k, y1), y1 + 0.6); c.fill();
    }
    c.strokeStyle = 'rgba(94, 46, 14, .3)'; c.lineWidth = 0.8; for (let k = 0; k <= n; k++) { c.beginPath(); c.moveTo(at(k, FLOOR), FLOOR); c.lineTo(at(k, H), H); c.stroke(); }
    // painted key and lines
    const yA = depth(0.03), yB = depth(0.74), kx = (s, y) => W / 2 + s * 122 * spread(y);
    g = c.createLinearGradient(0, yA, 0, yB); g.addColorStop(0, 'rgba(150, 24, 58, .82)'); g.addColorStop(1, 'rgba(196, 40, 74, .86)');
    c.fillStyle = g; c.beginPath(); c.moveTo(kx(-1, yA), yA); c.lineTo(kx(1, yA), yA); c.lineTo(kx(1, yB), yB); c.lineTo(kx(-1, yB), yB); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255, 246, 226, .92)'; c.lineWidth = 3.4; c.stroke(); c.lineWidth = 3; c.beginPath(); c.ellipse(W / 2, yB, 92, 25, 0, 0, TAU); c.stroke();
    c.beginPath(); c.ellipse(W / 2, depth(0.06), 236, 146, 0, 0.08, Math.PI - 0.08); c.stroke(); c.beginPath(); c.moveTo(0, FLOOR + 3); c.lineTo(W, FLOOR + 3); c.stroke();
    // varnish: the lamps and the stands mirrored
    g = c.createLinearGradient(0, FLOOR, 0, H); g.addColorStop(0, 'rgba(70, 20, 60, .55)'); g.addColorStop(0.35, 'rgba(120, 40, 60, .12)'); g.addColorStop(1, 'rgba(40, 14, 20, .34)'); c.fillStyle = g; c.fillRect(0, FLOOR, W, H - FLOOR);
    [70, 170, 310, 410].forEach((x) => { const q = c.createLinearGradient(0, FLOOR, 0, H - 20); q.addColorStop(0, 'rgba(255, 240, 200, .34)'); q.addColorStop(1, 'rgba(255, 240, 200, 0)'); c.fillStyle = q; c.beginPath(); c.moveTo(x - 9, FLOOR); c.lineTo(x + 9, FLOOR); c.lineTo(x + (x - W / 2) * 0.3 + 26, H); c.lineTo(x + (x - W / 2) * 0.3 - 26, H); c.fill(); });
    c.restore();
  }
  // The crowd: chips with ears. Three rows, darker the further back.
  function makeFans(dpr) {
    const r = seeded(77), cols = ['#e8455a', '#ffb52e', '#4fb3e8', '#7bc96a', '#b28bff', '#ff8fb8', '#f2ead8'];
    const looks = cols.map((col) => paint(44, 44, dpr, (c) => {
      c.translate(22, 23); c.fillStyle = col; c.beginPath(); c.arc(0, 0, 18, 0, TAU); c.fill(); c.fillStyle = 'rgba(255, 255, 255, .85)'; for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(0, 0, 18, i * TAU / 8 - 0.15, i * TAU / 8 + 0.15); c.arc(0, 0, 13.5, i * TAU / 8 + 0.15, i * TAU / 8 - 0.15, true); c.fill(); }
      c.fillStyle = '#ffd978'; [-1, 1].forEach((s) => { c.beginPath(); c.arc(s * 8.5, -8.5, 4.6, 0, TAU); c.fill(); }); c.beginPath(); c.arc(0, 0, 12.4, 0, TAU); c.fill();
      c.fillStyle = '#4a2410'; [-1, 1].forEach((s) => { c.beginPath(); c.arc(s * 4.6, -1, 1.5, 0, TAU); c.fill(); }); c.strokeStyle = '#4a2410'; c.lineWidth = 1.3; c.beginPath(); c.arc(-2, 2.6, 2, 0.2, Math.PI - 0.2); c.stroke(); c.beginPath(); c.arc(2, 2.6, 2, 0.2, Math.PI - 0.2); c.stroke();
    }));
    const out = []; [[258, 0.66, 15, 0.42], [312, 0.8, 13, 0.62], [372, 0.98, 11, 0.86]].forEach(([y, s, n, a], row) => { for (let i = 0; i < n; i++) out.push({ x: (i + 0.5 + (row % 2) * 0.25) * W / n + (r() - 0.5) * 8, y: y + (r() - 0.5) * 6, s, a, look: looks[Math.floor(r() * looks.length)], ph: r() * TAU, sp: 0.8 + r() * 0.7 }); });
    return out;
  }

  function board(c, x, hot, y) {
    c.fillStyle = '#2b2142'; round(c, x - 26, 8, 52, 38, 7); c.fill(); c.fillStyle = '#8d7bb0'; [-15, 15].forEach((s) => { c.beginPath(); c.arc(x + s, 17, 5, 0, TAU); c.fill(); }); // carriage on the rail
    c.strokeStyle = '#4b3d6b'; c.lineWidth = 6; [-24, 24].forEach((s) => { c.beginPath(); c.moveTo(x + s * 0.6, 44); c.lineTo(x + s, y - 84); c.stroke(); });
    c.fillStyle = '#1b1329'; round(c, x - 25, y - 113, 50, 23, 5); c.fill(); c.strokeStyle = '#d9b15c'; c.lineWidth = 1.5; c.stroke();                         // shot clock
    c.fillStyle = HP.time <= 10 ? '#ff5468' : '#ffcf5a'; c.font = '900 16px "Courier New", monospace'; c.fillText(String(Math.ceil(Math.max(0, HP.time))).padStart(2, '0'), x, y - 96);
    const bx = x - 74, by = y - 88, bw = 148, bh = 84;
    if (hot || flash > 0) { c.save(); c.shadowColor = hot ? '#ff7a2e' : '#ffe07a'; c.shadowBlur = 26 + 10 * Math.sin(HP.clock * 9); c.strokeStyle = hot ? '#ff9a3d' : '#ffe07a'; c.lineWidth = 5; round(c, bx, by, bw, bh, 9); c.stroke(); c.restore(); }
    const g = c.createLinearGradient(bx, by, bx + bw, by + bh); g.addColorStop(0, 'rgba(226, 244, 255, .46)'); g.addColorStop(0.45, 'rgba(178, 212, 240, .2)'); g.addColorStop(1, 'rgba(214, 234, 255, .36)');
    c.fillStyle = g; round(c, bx, by, bw, bh, 8); c.fill();
    c.save(); c.clip(); c.fillStyle = 'rgba(255, 255, 255, .26)'; [[18, 22], [50, 9]].forEach(([o, w]) => { c.beginPath(); c.moveTo(bx + o + 34, by); c.lineTo(bx + o + 34 + w, by); c.lineTo(bx + o + w - 14, by + bh); c.lineTo(bx + o - 14, by + bh); c.fill(); }); c.restore(); // glass glints
    c.strokeStyle = '#fdfaf2'; c.lineWidth = 4; round(c, bx, by, bw, bh, 8); c.stroke(); c.fillStyle = '#c8283c'; round(c, bx - 2, by + bh - 6, bw + 4, 9, 4); c.fill();       // frame, padded foot
    c.strokeStyle = hot ? '#ffb13d' : '#c8283c'; c.lineWidth = 3.4; c.strokeRect(x - 27, y - 52, 54, 37);
    if (late()) { c.save(); c.shadowColor = '#ff2038'; c.shadowBlur = 22; c.strokeStyle = '#ff3347'; c.lineWidth = 5; round(c, bx + 5, by + 5, bw - 10, bh - 14, 5); c.stroke(); c.restore(); }   // red buzzer light in the glass
    c.fillStyle = 'rgba(255, 255, 255, .92)'; c.font = '900 13px Arial, sans-serif'; c.fillText('CHIBION', x, by + 21);
    c.fillStyle = '#8d2414'; c.fillRect(x - 11, y - 12, 22, 9 + HP.rimY); c.fillStyle = '#d6482a'; c.fillRect(x - 11, y - 12, 22, 3);                                   // rim plate
  }

  function rim(c, x, y, front, hot) {
    const a = front ? 0 : Math.PI, z = front ? Math.PI : TAU, base = hot ? '#ff3d6e' : '#f0562b';
    c.lineCap = 'round'; c.strokeStyle = front ? (hot ? '#a81545' : '#a1300f') : '#7d240c'; c.lineWidth = 7; c.beginPath(); c.ellipse(x, y, HP_RIM_HALF, 9, 0, a, z); c.stroke();
    c.strokeStyle = front ? base : '#b53d1b'; c.lineWidth = 4.4; c.beginPath(); c.ellipse(x, y - 0.8, HP_RIM_HALF, 9, 0, a, z); c.stroke();
    if (front) { c.strokeStyle = 'rgba(255, 236, 200, .85)'; c.lineWidth = 1.3; c.beginPath(); c.ellipse(x, y - 1.8, HP_RIM_HALF, 9, 0, 0.5, 1.7); c.stroke(); }
    c.lineCap = 'butt';
  }

  // Rope net: diamonds between two rings of cords; the back half lies behind the ball, the front half over it.
  function net(c, x, y, front) {
    const n = HP.net, L = 50 + n * 12, N = 7, F = 4, kick = Math.sin(HP.clock * 24);
    const pt = (k, f) => { const a = Math.PI * k / N, half = HP_RIM_HALF * (1 - 0.46 * Math.pow(f, 0.75)) * (1 + 0.42 * n * Math.sin(f * 2.6)), dir = front ? 1 : -1; return [x - Math.cos(a) * half + kick * 5 * n * f, y + 1 + dir * Math.sin(a) * 9 * (1 - 0.5 * f) + L * f + (f === 1 ? (k % 2) * -4 : 0)]; };
    c.strokeStyle = front ? 'rgba(255, 253, 246, .95)' : 'rgba(214, 200, 226, .5)'; c.lineWidth = front ? 2 : 1.5; c.lineJoin = 'round'; c.beginPath();
    for (let j = 0; j < F; j++) for (let k = 0; k <= N; k++) { const o = j % 2 ? 0.5 : 0, p = pt(Math.min(N, k + o), j / F); [-0.5, 0.5].forEach((d) => { const q = k + o + d; if (q < 0 || q > N) return; const e = pt(q, (j + 1) / F); c.moveTo(p[0], p[1]); c.lineTo(e[0], e[1]); }); }
    c.stroke();
    if (front) { c.fillStyle = 'rgba(255, 255, 255, .9)'; for (let j = 1; j < F; j++) for (let k = 0; k <= N; k++) { const p = pt(Math.min(N, k + (j % 2 ? 0.5 : 0)), j / F); c.beginPath(); c.arc(p[0], p[1], 1.5, 0, TAU); c.fill(); } }
  }

  function ball(c, b) {
    const R = HP_BALL_R, sq = b.fly ? 1 : 1 - 0.13 * land;
    c.save(); c.translate(b.x, b.y + R * (1 - sq)); c.scale(1 / Math.sqrt(sq), sq);
    c.save(); c.shadowColor = 'rgba(255, 196, 70, .7)'; c.shadowBlur = b.fly ? 20 : 11; const g = c.createRadialGradient(-6, -7, 2, 0, 0, R * 1.05); g.addColorStop(0, '#fff6c9'); g.addColorStop(0.35, '#ffd65c'); g.addColorStop(0.78, '#eda11f'); g.addColorStop(1, '#a65c08'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill(); c.restore();
    c.save(); c.beginPath(); c.arc(0, 0, R - 0.4, 0, TAU); c.clip(); c.rotate(b.rot);
    c.fillStyle = 'rgba(140, 76, 6, .2)'; for (let i = 0; i < 60; i++) { const a = i * 2.4, q = Math.sqrt(i / 60) * R; c.beginPath(); c.arc(Math.cos(a) * q, Math.sin(a) * q, 0.65, 0, TAU); c.fill(); }   // pebbled leather
    c.strokeStyle = 'rgba(92, 42, 2, .82)'; c.lineWidth = 1.7; c.beginPath(); c.moveTo(-R, 0); c.quadraticCurveTo(0, 3, R, 0); c.moveTo(0, -R); c.quadraticCurveTo(3, 0, 0, R); c.stroke();
    c.beginPath(); c.arc(-R * 1.12, 0, R * 0.95, -0.8, 0.8); c.stroke(); c.beginPath(); c.arc(R * 1.12, 0, R * 0.95, Math.PI - 0.8, Math.PI + 0.8); c.stroke(); c.restore();
    c.fillStyle = 'rgba(255, 255, 255, .75)'; c.beginPath(); c.ellipse(-6.5, -8.5, 5, 2.8, -0.6, 0, TAU); c.fill(); c.restore();
  }

  function aim(c, b) {
    const v = hpDragVelocity(), d = HP.drag;
    if (v) for (let s = 1; s <= 13; s++) {                                         // dotted path, the dots run toward the hoop
      const t = (s - 1 + (HP.clock * 3) % 1) * 0.06 + 0.03, x = b.x + v.vx * t, y = b.y + v.vy * t + 0.5 * HP_G * t * t; if (y > H) break;
      c.fillStyle = `rgba(255, 255, 255, ${0.95 - s * 0.06})`; c.beginPath(); c.arc(x, y, Math.max(1.8, 5.6 - s * 0.3), 0, TAU); c.fill(); c.strokeStyle = `rgba(214, 60, 40, ${0.8 - s * 0.055})`; c.lineWidth = 1.4; c.stroke();
    }
    if (!d) return;
    const dx = d.cx - d.sx, dy = d.cy - d.sy, pull = Math.hypot(dx, dy), k = Math.min(1, pull / 175), hue = 130 - 130 * k, col = `hsl(${hue}, 95%, 58%)`;
    if (pull > 4) {
      const ux = dx / pull, uy = dy / pull, m = Math.min(pull, 175), hx = d.sx + ux * m, hy = d.sy + uy * m;
      const g = c.createLinearGradient(d.sx, d.sy, hx, hy); g.addColorStop(0, `hsla(${hue}, 95%, 60%, .75)`); g.addColorStop(1, `hsla(${hue}, 95%, 60%, .12)`); c.fillStyle = g; c.beginPath(); c.moveTo(d.sx - uy * 17, d.sy + ux * 17); c.lineTo(hx, hy); c.lineTo(d.sx + uy * 17, d.sy - ux * 17); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(hx, hy, 7.5, 0, TAU); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(hx, hy, 5, 0, TAU); c.fill();
    }
    c.lineCap = 'round'; c.strokeStyle = 'rgba(30, 10, 30, .5)'; c.lineWidth = 7; c.beginPath(); c.arc(b.x, b.y, HP_BALL_R + 11, 0, TAU); c.stroke();
    c.strokeStyle = col; c.lineWidth = 5; c.beginPath(); c.arc(b.x, b.y, HP_BALL_R + 11, -Math.PI / 2, -Math.PI / 2 + TAU * k); c.stroke(); c.lineCap = 'butt';
  }

  const late = () => HP.phase === 'buzzer' || HP.phase === 'end' && HP.buzzer > 0;            // the buzzer sounded with a ball in the air
  let last = 0;
  function draw() {
    const c = HP.ctx; if (!c || !HP.ball) return;
    if (!still || stillDpr !== HP.dpr) { stillDpr = HP.dpr; still = paint(W, H, HP.dpr, drawStill); fans = makeFans(HP.dpr); }
    const dt = Math.min(0.1, Math.max(0, HP.clock - last)); last = HP.clock;
    if (HP.net > wasNet + 0.3) { cheer = 1.5; flash = 0.6; } wasNet = HP.net; cheer = Math.max(0, cheer - dt); flash = Math.max(0, flash - dt);
    const b = HP.ball, hot = HP.combo >= 3, x = HP.hoopX, ry = HP_HOOP_Y + HP.rimY; if (wasFly && !b.fly) land = 1; wasFly = b.fly; land = Math.max(0, land - dt * 3.5);
    c.setTransform(HP.dpr, 0, 0, HP.dpr, 0, 0); c.textAlign = 'center'; c.drawImage(still, 0, 0, W, H);
    const lively = cheer > 0 ? 13 : hot ? 6 : 2.2, pace = cheer > 0 ? 11 : hot ? 7 : 2.4;
    fans.forEach((f) => { const up = Math.abs(Math.sin(HP.clock * pace * f.sp + f.ph)) * lively * f.s, z = 44 * f.s; c.globalAlpha = f.a; c.drawImage(f.look, f.x - z / 2, f.y - z / 2 - up, z, z); }); c.globalAlpha = 1;
    // LED ribbon in front of the crowd
    const lg = c.createLinearGradient(0, 396, 0, FLOOR); lg.addColorStop(0, hot ? '#8a1230' : '#2a1748'); lg.addColorStop(1, hot ? '#d6420f' : '#160b2c'); c.fillStyle = lg; c.fillRect(0, 396, W, FLOOR - 396); c.fillStyle = hot ? '#ffcf5a' : '#d9b15c'; c.fillRect(0, 395, W, 2.5); c.fillRect(0, FLOOR - 2, W, 2.5);
    c.save(); c.beginPath(); c.rect(0, 397, W, FLOOR - 399); c.clip(); c.font = '900 17px Arial, sans-serif'; c.fillStyle = hot ? '#fff3c4' : cheer > 0 ? '#ffe07a' : '#e9c4ff'; c.textAlign = 'left';
    const line = late() ? (HP.buzzer ? 'BUZZER BEATER!  +300   ★   ' : 'LAST SHOT   ●   ') : hot ? 'HOT GOLDEN ZONE  x1.5   ★   ' : cheer > 0 ? 'NICE SHOT!   ★   ' : 'GOLDEN BALL HOOP   ♦   SEVEN LUCK ARENA   ♦   ', len = c.measureText(line).width, off = (HP.clock * (hot ? 120 : 46)) % len; for (let q = -off; q < W; q += len) c.fillText(line, q, 420); c.restore(); c.textAlign = 'center';
    // spotlights follow the hoop
    c.globalCompositeOperation = 'lighter'; [[70, 0.9], [410, 0.9]].forEach(([sx], i) => { const ex = x + Math.sin(HP.clock * 0.8 + i * 2) * 16, g = c.createLinearGradient(sx, 50, ex, FLOOR + 60), k = hot ? 0.2 : 0.11; g.addColorStop(0, `rgba(255, 226, 150, ${k + 0.12})`); g.addColorStop(1, 'rgba(255, 200, 120, 0)'); c.fillStyle = g; c.beginPath(); c.moveTo(sx - 7, 52); c.lineTo(sx + 7, 52); c.lineTo(ex + 80, FLOOR + 60); c.lineTo(ex - 80, FLOOR + 60); c.fill(); }); c.globalCompositeOperation = 'source-over';
    c.fillStyle = 'rgba(30, 6, 20, .26)'; c.beginPath(); c.ellipse(x, depth(0.12), 62, 7, 0, 0, TAU); c.fill();                                                  // board's shadow on the floor
    board(c, x, hot, HP_HOOP_Y); rim(c, x, ry, false, hot); net(c, x, ry, false);
    const high = Math.max(0, Math.min(1, (HP_START.y - b.y) / 380)), sy = HP_START.y + HP_BALL_R + 3 - high * 62; c.fillStyle = `rgba(40, 14, 8, ${0.42 - high * 0.26})`; c.beginPath(); c.ellipse(b.x, sy, HP_BALL_R * (1.05 - high * 0.4), 5.2 - high * 2, 0, 0, TAU); c.fill();
    c.globalCompositeOperation = 'lighter'; HP.trail.forEach((t) => { c.fillStyle = `rgba(255, ${hot ? 120 : 186}, ${hot ? 50 : 76}, ${Math.max(0, t.a) * 0.62})`; c.beginPath(); c.arc(t.x, t.y, t.r, 0, TAU); c.fill(); }); c.globalCompositeOperation = 'source-over';
    aim(c, b); ball(c, b); net(c, x, ry, true); rim(c, x, ry, true, hot);
    HP.parts.forEach((p, i) => { c.globalAlpha = Math.max(0, p.life / 0.8); c.fillStyle = ['#ffe07a', '#ff7a5c', '#fff6d8'][i % 3]; c.save(); c.translate(p.x, p.y); c.rotate(p.life * 9 + i); c.fillRect(-p.size, -p.size * 0.55, p.size * 2, p.size * 1.1); c.restore(); }); c.globalAlpha = 1;
    HP.texts.forEach((t) => { const k = 1 - t.life, s = k < 0.12 ? 0.5 + k / 0.12 * 0.75 : 1.25 - Math.min(0.25, (k - 0.12) * 2), word = ChibiSettings.t(t.text); c.save(); c.globalAlpha = Math.min(1, t.life * 2.4); c.translate(Math.max(110, Math.min(W - 110, t.x)), Math.max(70, t.y)); c.scale(s, s); c.font = 'italic 900 27px Arial, sans-serif'; c.lineJoin = 'round'; c.lineWidth = 8; c.strokeStyle = '#7a1230'; c.strokeText(word, 0, 0, W - 40); const g = c.createLinearGradient(0, -20, 0, 4); g.addColorStop(0, '#fff8d8'); g.addColorStop(1, '#ffc23d'); c.fillStyle = g; c.fillText(word, 0, 0, W - 40); c.restore(); });
    if (HP.phase === 'play' && !b.fly && !HP.drag) {
      const p = (HP.clock * 0.9) % 1; c.strokeStyle = `rgba(255, 255, 255, ${0.75 * (1 - p)})`; c.lineWidth = 2.5; c.beginPath(); c.arc(b.x, b.y, HP_BALL_R + 4 + p * 17, 0, TAU); c.stroke();
      const hint = ChibiSettings.t('공을 당겼다 놓거나, 공이 꼭대기에 닿을 곳을 톡!'); c.font = '800 14.5px Arial, sans-serif'; const w = Math.min(W - 24, c.measureText(hint).width + 28); c.fillStyle = 'rgba(36, 12, 34, .74)'; round(c, W / 2 - w / 2, H - 31, w, 24, 12); c.fill(); c.fillStyle = '#fff3d6'; c.fillText(hint, W / 2, H - 14, W - 40);
    }
  }
  return { draw };
})();
