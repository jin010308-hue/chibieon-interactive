/* The court of Golden Ball Hoop, over the whole screen: a full arena of 3D Chibion fans, hardwood in perspective, glass board, rope net.
   Drawing only: the ball, scoring and timing stay in index.html (HP, hpStep, hpFit ...). The still parts are painted once per screen size.
   Units: the game world is HP_W wide; HP.view says how much of the arena around it this screen shows (s = px per unit).
   Fans: assets/hoop/crowd.webp = 14 looks x 3 poses rendered from the real 3D model (tests/visual/hoop-crowd).
   Old court: a 380 px card under a live 3D dealer Chibion, with flat chips as the crowd (user 12-26: fill the screen like Pang, no dealer, better crowd). */
window.HoopCourt = (() => {
  'use strict';
  const W = HP_W, FLOOR = 484, FASCIA = 442, TAU = Math.PI * 2;                    // FLOOR = where the boards begin, FASCIA = LED ribbon in front of the stands
  const LOOKS = 14, CELL = 168, WATCH = 0, CHEER = 1, SHOCK = 2;
  const sheet = new Image(); let sheetOk = false; sheet.onload = () => { sheetOk = true; rows = null; };
  let still = null, key = '', rows = null, L = 0, R = W, T = 0, B = 800;           // L R T B = the part of the arena on screen, in units
  let cheer = 0, gloom = 0, wasMiss = 0, wasNet = 0, land = 0, wasFly = false, flash = 0, flashes = [], paper = [];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let face = 'sans-serif', plain = 'sans-serif'; // the court's letters and the plain ones, per language (type.css). Old: Arial, so Korean shouts came in whatever font the phone had
  ChibiSettings.onChange(() => { const v = getComputedStyle(document.documentElement); face = v.getPropertyValue('--f-sport') || face; plain = v.getPropertyValue('--f-ui') || plain; key = ''; });
  const paint = (w, h, k, fn) => { const c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); const x = c.getContext('2d'); x.scale(k, k); fn(x); return c; };
  const round = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  const seeded = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const depth = (v) => FLOOR + Math.pow(v, 1.7) * (B - FLOOR);                     // v 0 = far edge of the floor, 1 = near edge
  const spread = (y) => 0.62 + (y - FLOOR) / 316 * 0.62;                           // how wide the floor is drawn at y

  // Stands from front to back: y = where the row sits, z = size of a fan, dim = how dark (the light is on the court)
  const TIERS = [[452, 92, 0.1], [398, 80, 0.24], [350, 70, 0.36], [308, 61, 0.46], [271, 53, 0.54], [239, 46, 0.61], [212, 40, 0.66],
    [128, 40, 0.6], [101, 36, 0.66], [77, 32, 0.71], [56, 29, 0.75], [37, 26, 0.79]];
  const DECK = 7, RING = 134, ROOF = 8;                                            // upper deck starts at this tier · its LED ring · where the roof begins

  function drawStill(c) {
    const r = seeded(4242), w = R - L;
    let g = c.createLinearGradient(0, T, 0, FLOOR); g.addColorStop(0, '#0d0820'); g.addColorStop(0.5, '#241038'); g.addColorStop(1, '#3d1740'); c.fillStyle = g; c.fillRect(L, T, w, B - T);
    // roof: trusses in perspective with lamps
    if (T < ROOF) for (let k = 0; k < 7; k++) {
      const y = ROOF - 12 - k * k * 9 - k * 16, n = 24 + k * 7, th = 9 + k * 3; if (y < T - 30) break;
      c.strokeStyle = `rgba(132, 112, 176, ${0.32 + k * 0.07})`; c.lineWidth = 1.2 + k * 0.3; c.beginPath(); c.moveTo(L, y); c.lineTo(R, y); c.moveTo(L, y - th); c.lineTo(R, y - th); for (let x = W / 2 - Math.ceil((W / 2 - L) / n) * n; x < R; x += n) { c.moveTo(x, y); c.lineTo(x + n / 2, y - th); c.lineTo(x + n, y); } c.stroke();
      if (k % 2) for (let x = W / 2 - Math.ceil((W / 2 - L) / (n * 3)) * n * 3; x < R; x += n * 3) { const q = c.createRadialGradient(x, y + 4, 0, x, y + 4, 16 + k * 5); q.addColorStop(0, 'rgba(255, 248, 224, .95)'); q.addColorStop(0.25, 'rgba(255, 226, 150, .38)'); q.addColorStop(1, 'rgba(255, 210, 120, 0)'); c.fillStyle = q; c.fillRect(x - 45, y - 42, 90, 92); }
    }
    // steps and seats of every tier, back to front
    for (let i = TIERS.length - 1; i >= 0; i--) {
      const [y, z, dim] = TIERS[i], h = z * 0.66, v = 1 - dim;
      c.fillStyle = `rgb(${40 + 34 * v}, ${14 + 12 * v}, ${46 + 22 * v})`; c.fillRect(L, y - h, w, h + 40);
      const seat = z * 0.8; for (let x = W / 2 - Math.ceil((W / 2 - L) / seat) * seat - seat / 2; x < R + seat; x += seat) { c.fillStyle = `rgb(${78 + 92 * v}, ${16 + 14 * v}, ${40 + 26 * v})`; round(c, x + 2, y - h * 0.86, seat - 4, h, z * 0.14); c.fill(); c.fillStyle = `rgba(255, 210, 150, ${0.1 + 0.16 * v})`; c.fillRect(x + z * 0.14, y - h * 0.84, seat - z * 0.28, 1.4); }
      c.fillStyle = 'rgba(12, 4, 20, .5)'; c.fillRect(L, y - 3, w, 4);
    }
    // concrete ring between the two decks, with lit doorways
    g = c.createLinearGradient(0, RING, 0, RING + 44); g.addColorStop(0, '#2c1944'); g.addColorStop(1, '#170b28'); c.fillStyle = g; c.fillRect(L, RING, w, 44);
    for (let x = W / 2 - Math.ceil((W / 2 - L) / 96) * 96 + 48; x < R + 20; x += 96) { const q = c.createLinearGradient(0, RING + 18, 0, RING + 44); q.addColorStop(0, 'rgba(255, 226, 160, .85)'); q.addColorStop(1, 'rgba(255, 170, 90, .35)'); c.fillStyle = q; round(c, x - 11, RING + 20, 22, 26, 4); c.fill(); }
    // hardwood: boards run toward the vanishing point, each with its own tone
    c.save(); c.beginPath(); c.rect(L, FLOOR, w, B - FLOOR); c.clip();
    const half = Math.ceil(Math.max(W / 2 - L, 240) / 18) + 2, at = (k, y) => W / 2 + k * 32 * spread(y);
    for (let k = -half; k < half; k++) for (let j = 0; j < 5; j++) {
      const o = (Math.abs(k) % 2) * 0.5, y0 = depth(Math.max(0, (j - o) / 4.5)), y1 = depth(Math.min(1, (j + 1 - o) / 4.5)), t = r();
      c.fillStyle = `hsl(${29 + t * 5}, ${56 + t * 12}%, ${50 + t * 11}%)`; c.beginPath(); c.moveTo(at(k, y0), y0); c.lineTo(at(k + 1, y0), y0); c.lineTo(at(k + 1, y1) + 0.6, y1 + 0.6); c.lineTo(at(k, y1), y1 + 0.6); c.fill();
    }
    c.strokeStyle = 'rgba(94, 46, 14, .3)'; c.lineWidth = 0.8; for (let k = -half; k <= half; k++) { c.beginPath(); c.moveTo(at(k, FLOOR), FLOOR); c.lineTo(at(k, B), B); c.stroke(); }
    // painted key and lines (fixed to the ball's spot, not to the screen's lower edge)
    const yA = FLOOR + 5, yB = 648, kx = (s, y) => W / 2 + s * 124 * spread(y);
    g = c.createLinearGradient(0, yA, 0, yB); g.addColorStop(0, 'rgba(150, 24, 58, .82)'); g.addColorStop(1, 'rgba(196, 40, 74, .88)');
    c.fillStyle = g; c.beginPath(); c.moveTo(kx(-1, yA), yA); c.lineTo(kx(1, yA), yA); c.lineTo(kx(1, yB), yB); c.lineTo(kx(-1, yB), yB); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255, 246, 226, .92)'; c.lineWidth = 3.6; c.stroke(); c.lineWidth = 3.2; c.beginPath(); c.ellipse(W / 2, yB, 100, 32, 0, 0, TAU); c.stroke();
    c.beginPath(); c.ellipse(W / 2, FLOOR + 8, 262, 226, 0, 0.04, Math.PI - 0.04); c.stroke(); c.beginPath(); c.moveTo(L, FLOOR + 3); c.lineTo(R, FLOOR + 3); c.stroke();
    c.fillStyle = 'rgba(255, 246, 226, .5)'; c.textAlign = 'center'; c.save(); c.translate(W / 2, 575); c.scale(1, 0.5); c.font = '900 34px Arial, sans-serif'; c.fillText('CHIBI:ON', 0, 0); c.restore();
    // varnish: the lamps and the stands mirrored
    g = c.createLinearGradient(0, FLOOR, 0, B); g.addColorStop(0, 'rgba(70, 20, 60, .5)'); g.addColorStop(0.35, 'rgba(120, 40, 60, .1)'); g.addColorStop(1, 'rgba(40, 14, 20, .3)'); c.fillStyle = g; c.fillRect(L, FLOOR, w, B - FLOOR);
    [70, 170, 310, 410].forEach((x) => { const q = c.createLinearGradient(0, FLOOR, 0, B - 20); q.addColorStop(0, 'rgba(255, 240, 200, .3)'); q.addColorStop(1, 'rgba(255, 240, 200, 0)'); c.fillStyle = q; c.beginPath(); c.moveTo(x - 9, FLOOR); c.lineTo(x + 9, FLOOR); c.lineTo(x + (x - W / 2) * 0.4 + 28, B); c.lineTo(x + (x - W / 2) * 0.4 - 28, B); c.fill(); });
    c.restore();
  }

  // One picture per tier: the 14 looks in 3 poses at the exact size of that tier, already dimmed, so a frame only copies pixels.
  function makeRows(k) {
    const r = seeded(77), out = [];
    TIERS.forEach(([y, z, dim], i) => {
      if (y < T) return;
      const px = Math.max(8, Math.round(z * 1.36 * k)), look = document.createElement('canvas'); look.width = px * 3; look.height = px * LOOKS;
      const c = look.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(sheet, 0, 0, px * 3, px * LOOKS);
      c.globalCompositeOperation = 'source-atop'; c.fillStyle = `rgba(26, 8, 40, ${dim})`; c.fillRect(0, 0, look.width, look.height);
      const step = z * 0.86, fans = []; let last = -1;
      for (let x = W / 2 - Math.ceil((W / 2 - L) / step) * step + (i % 2) * step / 2; x < R + step; x += step) {
        let id; do id = Math.floor(r() * LOOKS); while (id === last); last = id;
        if (r() < 0.05) continue;                                                  // an empty seat here and there
        const q = r(); fans.push({ x: x + (r() - 0.5) * z * 0.1, id, ph: r() * TAU, sp: 0.8 + r() * 0.6, late: r() * 0.22, hold: q < 0.3 ? 'stick' : q < 0.4 && i < 4 ? 'sign' : '', hue: [48, 330, 190, 268, 130][Math.floor(r() * 5)], word: ['GO!', 'MVP', '777', '♥', 'CHIBI:ON'][Math.floor(r() * 5)] });
      }
      out.push({ i, y, z, px, look, fans, dim });
    });
    return out.reverse();                                                          // back rows first
  }

  function stands(c, k, mood) {
    const t = HP.clock, b = HP.ball, up = mood === 'cheer', wave = L - 200 + ((t % 11) / 3.2) * (R - L + 400);       // every 11 s a Mexican wave runs through the stands
    rows.forEach((row) => {
      const { i, y, z, px, look } = row, size = z * 1.36, far = i > 4;
      row.fans.forEach((f) => {
        const near = Math.max(0, 1 - Math.abs(f.x - wave) / 80), beat = Math.sin(t * (mood === 'hot' ? 7 : 2) * f.sp + f.ph);
        let pose = WATCH, lift = Math.max(0, beat) * (mood === 'hot' ? 7 : 1.6), lean = 0;
        if (up && cheer < 1.7 - f.late) { pose = CHEER; lift = Math.abs(Math.sin(t * 10 * f.sp + f.ph)) * 17; }
        else if (mood === 'late') { pose = f.late > 0.11 ? SHOCK : WATCH; lift = 7 + Math.abs(beat) * 2; }           // everyone stands up while the last ball flies
        else if (mood === 'gloom') { pose = SHOCK; lift = -5 * Math.min(1, gloom * 2); }
        else if (mood === 'hot') pose = f.late > 0.08 ? CHEER : WATCH;
        else if (near > 0.25) { pose = CHEER; lift = near * 15; }
        if (calm) lift = 0;
        if (!far && b.fly) lean = (b.x - f.x) / 480 * 0.16;                                                          // heads follow the ball
        const x = f.x, top = y - size * 0.9 - lift * z / 80;
        if (lean || (up && !far)) { c.save(); c.translate(x, y); c.rotate(lean + (up ? Math.sin(t * 9 + f.ph) * 0.07 : 0)); c.drawImage(look, pose * px, f.id * px, px, px, -size / 2, top - y, size, size); c.restore(); }
        else c.drawImage(look, pose * px, f.id * px, px, px, x - size / 2, top, size, size);
        if (f.hold === 'stick') {                                                                                    // light stick, swung faster when it gets loud
          const a = Math.sin(t * (up || mood === 'hot' ? 8 : 2.2) + f.ph) * 0.5, sx = x + size * 0.36, sy = y - size * 0.24 - lift * z / 80, e = size * (up || mood === 'hot' ? 0.5 : 0.36), ex = sx + Math.sin(a) * e, ey = sy - Math.cos(a) * e;
          c.lineCap = 'round'; c.strokeStyle = `hsla(${f.hue}, 100%, 62%, .28)`; c.lineWidth = z * 0.2; c.beginPath(); c.moveTo((sx + ex) / 2, (sy + ey) / 2); c.lineTo(ex, ey); c.stroke();
          c.strokeStyle = `hsl(${f.hue}, 100%, ${80 - row.dim * 20}%)`; c.lineWidth = z * 0.075; c.beginPath(); c.moveTo((sx * 2 + ex) / 3, (sy * 2 + ey) / 3); c.lineTo(ex, ey); c.stroke(); c.lineCap = 'butt';
        } else if (f.hold === 'sign') {
          const w = z * (f.word.length > 3 ? 1.02 : 0.74), h = z * 0.36, a = Math.sin(t * (up ? 9 : 1.6) + f.ph) * (up ? 0.16 : 0.05);
          c.save(); c.translate(x, y - size * 0.86 - lift * z / 80 - (up ? z * 0.12 : 0)); c.rotate(a); c.fillStyle = `hsl(${f.hue}, 85%, ${88 - row.dim * 45}%)`; round(c, -w / 2, -h / 2, w, h, z * 0.06); c.fill(); c.strokeStyle = `hsl(${f.hue}, 75%, ${48 - row.dim * 20}%)`; c.lineWidth = z * 0.03; c.stroke();
          c.fillStyle = `hsl(${f.hue}, 85%, ${32 - row.dim * 12}%)`; c.font = `${z * (f.word.length > 3 ? 0.21 : 0.29)}px ${face}`; c.textBaseline = 'middle'; c.fillText(f.word, 0, z * 0.015); c.textBaseline = 'alphabetic'; c.restore();
        }
      });
    });
    // phone cameras in the dark
    if (!calm && Math.random() < (up || mood === 'late' ? 0.5 : 0.035)) { const row = rows[Math.floor(Math.random() * rows.length)], f = row.fans[Math.floor(Math.random() * row.fans.length)]; if (f) flashes.push({ x: f.x, y: row.y - row.z * 0.4, z: row.z, life: 1 }); }
  }

  function ribbon(c, y, h, hot, text, speed, size) {                                // LED band around the whole bowl
    const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, hot ? '#8a1230' : '#2a1748'); g.addColorStop(1, hot ? '#d6420f' : '#160b2c'); c.fillStyle = g; c.fillRect(L, y, R - L, h);
    c.fillStyle = hot ? '#ffcf5a' : '#d9b15c'; c.fillRect(L, y - 1.5, R - L, 2.5); c.fillRect(L, y + h - 1.5, R - L, 2.5);
    c.save(); c.beginPath(); c.rect(L, y + 1, R - L, h - 2); c.clip(); c.font = `${size}px ${face}`; c.fillStyle = hot ? '#fff3c4' : cheer > 0 ? '#ffe07a' : '#e9c4ff'; c.textAlign = 'left';
    const len = c.measureText(text).width, off = (((HP.clock * speed) % len) + len) % len; for (let q = L - off; q < R; q += len) c.fillText(text, q, y + h / 2 + size * 0.36); c.restore(); c.textAlign = 'center';
  }

  function board(c, x, hot, y) {
    const rail = Math.max(T - 60, -46);                                             // the board hangs from a rail under the roof
    c.fillStyle = '#5b4a80'; c.fillRect(L, rail - 5, R - L, 7); c.fillStyle = 'rgba(255, 255, 255, .22)'; c.fillRect(L, rail - 5, R - L, 1.5); c.fillStyle = '#2b2142'; round(c, x - 30, rail - 12, 60, 24, 7); c.fill();
    c.strokeStyle = '#4b3d6b'; c.lineWidth = 6; [-24, 24].forEach((s) => { c.beginPath(); c.moveTo(x + s * 0.8, rail + 6); c.lineTo(x + s, y - 84); c.stroke(); });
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
    c.fillStyle = 'rgba(255, 255, 255, .92)'; c.font = `14px ${face}`; c.fillText('CHIBION', x, by + 21);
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
    if (v) for (let s = 1; s <= 16; s++) {                                         // dotted path, the dots run toward the hoop
      const t = (s - 1 + (HP.clock * 3) % 1) * 0.045 + 0.03, x = b.x + v.vx * t, y = b.y + v.vy * t + 0.5 * HP_G * t * t; if (y > B) break;
      c.fillStyle = `rgba(255, 255, 255, ${0.95 - s * 0.05})`; c.beginPath(); c.arc(x, y, Math.max(1.8, 5.6 - s * 0.3), 0, TAU); c.fill(); c.strokeStyle = `rgba(214, 60, 40, ${0.8 - s * 0.045})`; c.lineWidth = 1.4; c.stroke();
    }
    if (!d) return;
    const dx = d.cx - d.sx, dy = d.cy - d.sy, pull = Math.hypot(dx, dy), k = Math.min(1, pull / HP_PULL_MAX), hue = 130 - 130 * k, col = `hsl(${hue}, 95%, 58%)`;
    if (pull > 4) {
      const ux = dx / pull, uy = dy / pull, m = Math.min(pull, HP_PULL_MAX), hx = d.sx + ux * m, hy = d.sy + uy * m;
      const g = c.createLinearGradient(d.sx, d.sy, hx, hy); g.addColorStop(0, `hsla(${hue}, 95%, 60%, .75)`); g.addColorStop(1, `hsla(${hue}, 95%, 60%, .12)`); c.fillStyle = g; c.beginPath(); c.moveTo(d.sx - uy * 17, d.sy + ux * 17); c.lineTo(hx, hy); c.lineTo(d.sx + uy * 17, d.sy - ux * 17); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(hx, hy, 7.5, 0, TAU); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(hx, hy, 5, 0, TAU); c.fill();
    }
    c.lineCap = 'round'; c.strokeStyle = 'rgba(30, 10, 30, .5)'; c.lineWidth = 7; c.beginPath(); c.arc(b.x, b.y, HP_BALL_R + 11, 0, TAU); c.stroke();
    c.strokeStyle = col; c.lineWidth = 5; c.beginPath(); c.arc(b.x, b.y, HP_BALL_R + 11, -Math.PI / 2, -Math.PI / 2 + TAU * k); c.stroke(); c.lineCap = 'butt';
  }

  const late = () => HP.phase === 'buzzer' || HP.phase === 'end' && HP.buzzer > 0;            // the buzzer sounded with a ball in the air
  let last = 0;
  function draw() {
    const c = HP.ctx, V = HP.view; if (!c || !HP.ball || !V) return;
    const k = V.s * HP.dpr, now = [V.w, V.h, V.s, V.ox, V.oy, HP.dpr].join();
    if (key !== now) { key = now; rows = null; L = -V.ox; R = V.w / V.s - V.ox; T = -V.oy; B = V.h / V.s - V.oy; still = paint(R - L, B - T, k, (x) => { x.translate(-L, -T); drawStill(x); }); }
    if (!sheet.src) load();
    if (!rows && sheetOk) rows = makeRows(k);
    const dt = Math.min(0.1, Math.max(0, HP.clock - last)); last = HP.clock;
    const over = late(), b = HP.ball, hot = HP.combo >= 3, x = HP.hoopX, ry = HP_HOOP_Y + HP.rimY;
    if (HP.net > wasNet + 0.3) { cheer = over ? 3 : 1.7; flash = 0.6; if (hot || over) party(over ? 90 : 36); } wasNet = HP.net; cheer = Math.max(0, cheer - dt); flash = Math.max(0, flash - dt);
    if (HP.misses > wasMiss) gloom = 1.1; wasMiss = HP.misses; gloom = Math.max(0, gloom - dt);
    if (wasFly && !b.fly) land = 1; wasFly = b.fly; land = Math.max(0, land - dt * 3.5);
    const mood = cheer > 0 ? 'cheer' : HP.phase === 'buzzer' ? 'late' : gloom > 0 ? 'gloom' : hot ? 'hot' : 'watch';
    c.setTransform(k, 0, 0, k, V.ox * k, V.oy * k); c.textAlign = 'center'; c.drawImage(still, L, T, still.width / k, still.height / k);
    if (rows) stands(c, k, mood);
    if (T < RING + 18) ribbon(c, RING, 15, hot || over, over ? 'BUZZER BEATER   ★   ' : 'CHIBI:ON   ♠   ♥   ♦   ♣   ', -30, 10);
    // the hoop stays easy to read: a soft shade behind the board, then the light on it
    let g = c.createRadialGradient(x, 150, 20, x, 150, 170); g.addColorStop(0, 'rgba(16, 5, 30, .62)'); g.addColorStop(0.6, 'rgba(16, 5, 30, .34)'); g.addColorStop(1, 'rgba(16, 5, 30, 0)'); c.fillStyle = g; c.fillRect(x - 170, -20, 340, 340);
    ribbon(c, FASCIA, FLOOR - FASCIA, hot || over, over ? (HP.buzzer ? 'BUZZER BEATER!  +300   ★   ' : 'LAST SHOT   ●   ') : hot ? 'HOT GOLDEN ZONE  x1.5   ★   ' : cheer > 0 ? 'NICE SHOT!   ★   ' : 'GOLDEN BALL HOOP   ♦   SEVEN LUCK ARENA   ♦   ', hot ? 120 : 46, 21);
    c.globalCompositeOperation = 'lighter'; [[40, 0], [440, 1]].forEach(([sx, i]) => { const y0 = Math.max(T, -40), ex = x + Math.sin(HP.clock * 0.8 + i * 2) * 16, q = c.createLinearGradient(sx, y0, ex, FLOOR + 60), p = hot ? 0.12 : 0.05; q.addColorStop(0, `rgba(255, 226, 150, ${p + 0.1})`); q.addColorStop(1, 'rgba(255, 200, 120, 0)'); c.fillStyle = q; c.beginPath(); c.moveTo(sx - 7, y0); c.lineTo(sx + 7, y0); c.lineTo(ex + 90, FLOOR + 60); c.lineTo(ex - 90, FLOOR + 60); c.fill(); });
    flashes = flashes.filter((f) => (f.life -= dt * 5) > 0); flashes.forEach((f) => { const q = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.z * 0.6); q.addColorStop(0, `rgba(255, 255, 255, ${f.life})`); q.addColorStop(0.25, `rgba(220, 235, 255, ${f.life * 0.4})`); q.addColorStop(1, 'rgba(200, 220, 255, 0)'); c.fillStyle = q; c.fillRect(f.x - f.z, f.y - f.z, f.z * 2, f.z * 2); });
    c.globalCompositeOperation = 'source-over';
    if (L < -4) [[2, 12], [W - 14, 12]].forEach(([wx, ww]) => { c.fillStyle = 'rgba(190, 224, 255, .16)'; c.fillRect(wx, T, ww, B - T); c.fillStyle = 'rgba(255, 224, 150, .7)'; c.fillRect(wx < 99 ? wx + ww - 1.5 : wx, T, 1.5, B - T); });   // wide screens: the glass the ball bounces off
    c.fillStyle = 'rgba(30, 6, 20, .26)'; c.beginPath(); c.ellipse(x, FLOOR + 16, 62, 7, 0, 0, TAU); c.fill();                                                      // board's shadow on the floor
    board(c, x, hot, HP_HOOP_Y); rim(c, x, ry, false, hot); net(c, x, ry, false);
    const high = Math.max(0, Math.min(1, (HP_START.y - b.y) / 480)), sy = HP_START.y + HP_BALL_R + 3 - high * 100; c.fillStyle = `rgba(40, 14, 8, ${0.42 - high * 0.26})`; c.beginPath(); c.ellipse(b.x, sy, HP_BALL_R * (1.05 - high * 0.4), 5.2 - high * 2, 0, 0, TAU); c.fill();
    c.globalCompositeOperation = 'lighter'; HP.trail.forEach((t) => { c.fillStyle = `rgba(255, ${hot ? 120 : 186}, ${hot ? 50 : 76}, ${Math.max(0, t.a) * 0.62})`; c.beginPath(); c.arc(t.x, t.y, t.r, 0, TAU); c.fill(); }); c.globalCompositeOperation = 'source-over';
    aim(c, b); ball(c, b); net(c, x, ry, true); rim(c, x, ry, true, hot);
    HP.parts.forEach((p, i) => { c.globalAlpha = Math.max(0, p.life / 0.8); c.fillStyle = ['#ffe07a', '#ff7a5c', '#fff6d8'][i % 3]; c.save(); c.translate(p.x, p.y); c.rotate(p.life * 9 + i); c.fillRect(-p.size, -p.size * 0.55, p.size * 2, p.size * 1.1); c.restore(); }); c.globalAlpha = 1;
    paper = paper.filter((p) => (p.y += p.v * dt) < B + 10); paper.forEach((p) => { p.x += Math.sin(HP.clock * 3 + p.ph) * 26 * dt; c.save(); c.translate(p.x, p.y); c.rotate(p.ph + HP.clock * p.sp); c.scale(1, Math.cos(HP.clock * p.sp * 2 + p.ph)); c.fillStyle = p.col; c.fillRect(-4, -2.5, 8, 5); c.restore(); });
    HP.texts.forEach((t) => { const k = 1 - t.life, s = k < 0.12 ? 0.5 + k / 0.12 * 0.75 : 1.25 - Math.min(0.25, (k - 0.12) * 2), word = ChibiSettings.t(t.text); c.save(); c.globalAlpha = Math.min(1, t.life * 2.4); c.translate(Math.max(110, Math.min(W - 110, t.x)), Math.max(70, t.y)); c.scale(s, s); c.font = `30px ${face}`; c.lineJoin = 'round'; c.lineWidth = 8; c.strokeStyle = '#7a1230'; c.strokeText(word, 0, 0, W - 40); const g = c.createLinearGradient(0, -20, 0, 4); g.addColorStop(0, '#fff8d8'); g.addColorStop(1, '#ffc23d'); c.fillStyle = g; c.fillText(word, 0, 0, W - 40); c.restore(); });
    if (HP.phase === 'play' && !b.fly && !HP.drag) {
      const p = (HP.clock * 0.9) % 1; c.strokeStyle = `rgba(255, 255, 255, ${0.75 * (1 - p)})`; c.lineWidth = 2.5; c.beginPath(); c.arc(b.x, b.y, HP_BALL_R + 4 + p * 17, 0, TAU); c.stroke();
      const hint = ChibiSettings.t('공을 당겼다 놓거나, 공이 꼭대기에 닿을 곳을 톡!'); c.font = `700 14.5px ${plain}`; const w = Math.min(W - 24, c.measureText(hint).width + 28); c.fillStyle = 'rgba(36, 12, 34, .74)'; round(c, W / 2 - w / 2, 694, w, 26, 13); c.fill(); c.fillStyle = '#fff3d6'; c.fillText(hint, W / 2, 712, W - 40);
    }
  }
  function party(n) { if (calm) return; for (let i = 0; i < n; i++) paper.push({ x: L + Math.random() * (R - L), y: T - Math.random() * 260, v: 150 + Math.random() * 130, ph: Math.random() * TAU, sp: 2 + Math.random() * 4, col: ['#ffd34d', '#ff5d73', '#6fd0ff', '#b48cff', '#fff6d8'][i % 5] }); }
  function load() { if (!sheet.src) sheet.src = 'assets/hoop/crowd.webp'; }
  function reset() { cheer = gloom = flash = wasMiss = wasNet = last = 0; flashes = []; paper = []; }
  // Screen sized pictures of several MB: given back when the game is left
  function free() { still = rows = null; key = ''; }
  return { draw, load, reset, free, get ready() { return !!rows; }, get fans() { return rows ? rows.reduce((n, r) => n + r.fans.length, 0) : 0; } };
})();
