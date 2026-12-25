/* Pedestal designs (user 12-26: "단상도 여러 가지 디자인 시도해볼래?"). Loaded after fun-play.js. Every design is our own drawing and
   modelling, built when it is picked and freed when another one is.
   The rules all of them keep: standing surface at y = 0 and flat out to where pets and friends stand (r 1.3), foot at y = -0.26 on the
   floor, no wider than r 1.5 so that both ends show on a phone, few draw calls. The first one, `classic`, is the metal stand of index.html. */
window.Stages = (() => {
  'use strict';
  const PI = Math.PI, TAU = PI * 2, FOOT = -0.26, clamp01 = (v) => Math.min(1, Math.max(0, v)), smooth = (a, b, t) => { const x = clamp01((t - a) / (b - a)); return x * x * (3 - 2 * x); };
  const RND = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const col = (hex) => srgbColor(hex), polar = (a, r, y = 0) => new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r); // a = 0 is the front
  // surfaces that face up take the key light and the whole sky: dim keeps their colours as drawn (old: 1, everything went pale)
  const std = ({ dim = 0.66, ...o }) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, envMapIntensity: 0.62, ...o }); m.color.setScalar(dim); return m; };

  // ---------- modelling ----------
  // corners [r, y, rounding] -> a smooth outline from the middle of the top, outwards and down
  function outline(corners, n = 6) {
    const out = []; corners.forEach(([r, y, q], i) => { const a = corners[i - 1], b = corners[i + 1]; if (!q || !a || !b) { out.push([r, y]); return; }
      const la = Math.hypot(a[0] - r, a[1] - y), lb = Math.hypot(b[0] - r, b[1] - y), ka = Math.min(q, la * 0.49) / la, kb = Math.min(q, lb * 0.49) / lb, p = [r + (a[0] - r) * ka, y + (a[1] - y) * ka], s = [r + (b[0] - r) * kb, y + (b[1] - y) * kb];
      for (let j = 0; j <= n; j++) { const t = j / n, u = 1 - t; out.push([u * u * p[0] + 2 * u * t * r + t * t * s[0], u * u * p[1] + 2 * u * t * y + t * t * s[1]]); } });
    return out;
  }
  // turns an outline (or one outline per angle) round the middle; color: hex, or (a, r, y, row) => THREE.Color
  function turned(shape, { seg = 96, from = 0, to = TAU, color = '#ffffff', disc = 0 } = {}) {
    const P = [], N = [], C = [], U = [], I = [], fn = typeof shape === 'function', flat = typeof color === 'string' ? col(color) : null, rows = (fn ? shape(from) : shape).length;
    for (let i = 0; i <= seg; i++) {
      const a = from + (to - from) * i / seg, line = fn ? shape(a) : shape, s = Math.sin(a), c = Math.cos(a);
      line.forEach(([r, y], j) => {
        P.push(s * r, y, c * r); (flat || color(a, r, y, j)).toArray(C, C.length); U.push(disc ? 0.5 + s * r / disc / 2 : i / seg, disc ? 0.5 - c * r / disc / 2 : j / (rows - 1));
        const p = line[Math.max(0, j - 1)], q = line[Math.min(rows - 1, j + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; N.push(s * (p[1] - q[1]) / l, (q[0] - p[0]) / l, c * (p[1] - q[1]) / l);
        if (i < seg && j < rows - 1) { const k = i * rows + j; I.push(k, k + 1, k + rows, k + 1, k + rows + 1, k + rows); }
      });
    }
    const g = geo(P, N, C, U, I); if (fn) weld(g, rows, seg, Math.abs(to - from - TAU) < 1e-6); return g;
  }
  function geo(P, N, C, U, I) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (N) g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); if (!N) g.computeVertexNormals(); return g; }
  function weld(g, rows, seg, round) { g.computeVertexNormals(); if (!round) return; const N = g.attributes.normal, e = seg * rows; for (let j = 0; j < rows; j++) { const x = N.getX(j) + N.getX(e + j), y = N.getY(j) + N.getY(e + j), z = N.getZ(j) + N.getZ(e + j), l = Math.hypot(x, y, z) || 1; N.setXYZ(j, x / l, y / l, z / l); N.setXYZ(e + j, x / l, y / l, z / l); } }
  function merge(list) { const P = [], N = [], C = [], U = [], I = []; let n = 0; list.forEach((g) => { const c = g.attributes.position.count; [[P, 'position'], [N, 'normal'], [C, 'color'], [U, 'uv']].forEach(([to, k]) => { const a = g.attributes[k].array; for (let i = 0; i < a.length; i++) to.push(a[i]); }); const x = g.index.array; for (let i = 0; i < x.length; i++) I.push(x[i] + n); n += c; g.dispose(); }); return geo(P, N, C, U, I); }
  function tint(g, hex) { const c = col(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (!g.index) { const ix = []; for (let i = 0; i < n; i++) ix.push(i); g.setIndex(ix); } return g; }
  const body = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
  const slab = (g, m) => { const o = body(g, m); o.castShadow = false; return o; };
  // many copies in one draw call; each: { p, q | dir + spin, s }
  const UP = new THREE.Vector3(0, 1, 0);
  function many(g, m, list, shadow) { const o = new THREE.InstancedMesh(g, m, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), w = new THREE.Quaternion(), s = new THREE.Vector3(); list.forEach((t, i) => { q.setFromUnitVectors(UP, t.dir || UP); w.setFromAxisAngle(UP, t.spin || 0); q.multiply(w); s.set(t.s, t.sy || t.s, t.s); M.compose(t.p, q, s); o.setMatrixAt(i, M); if (t.c) o.setColorAt(i, col(t.c)); }); o.castShadow = !!shadow; o.receiveShadow = true; o.frustumCulled = false; return o; }
  // a lobed edge that runs down unevenly (icing, turf): how far it reaches at angle a
  function runs(seed, n, short, long) { const q = RND(seed), L = []; for (let i = 0; i < n; i++) L.push([(i + (q() - 0.5) * 0.5) / n * TAU, TAU / n * (0.36 + q() * 0.2), short + (long - short) * q()]); return (a) => { let d = 0; for (const [c, w, l] of L) { const x = Math.abs(((a - c + PI) % TAU + TAU) % TAU - PI) / w; if (x < 1) d = Math.max(d, l * Math.pow(1 - x * x, 0.7)); } return d; }; }

  // ---------- pictures ----------
  function picture(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; }
  // the standing surface seen from above, drawn in metres: x to the right, y towards the front
  const floorPicture = (R, draw, px = 1024) => picture(px, px, (x) => { x.scale(px / 2 / R, px / 2 / R); x.translate(R, R); draw(x); });
  const floorDisc = (R, y, map, o) => slab(turned([[0, y], [R, y]], { disc: R, seg: 96 }), std({ map, dim: 0.5, ...o }));
  const heart = (x, r) => { x.beginPath(); x.moveTo(0, r * 0.95); x.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.8, -r * 1.1, 0, -r * 0.35); x.bezierCurveTo(r * 0.8, -r * 1.1, r * 1.5, -r * 0.1, 0, r * 0.95); x.fill(); };
  const suit = { heart, spade(x, r) { x.save(); x.scale(1, -1); heart(x, r * 0.92); x.restore(); x.beginPath(); x.moveTo(0, r * 0.1); x.lineTo(r * 0.34, r); x.lineTo(-r * 0.34, r); x.fill(); }, diamond(x, r) { x.beginPath(); x.moveTo(0, -r); x.lineTo(r * 0.72, 0); x.lineTo(0, r); x.lineTo(-r * 0.72, 0); x.fill(); }, club(x, r) { [[0, -0.42], [-0.46, 0.2], [0.46, 0.2]].forEach(([a, b]) => { x.beginPath(); x.arc(a * r, b * r, r * 0.44, 0, TAU); x.fill(); }); x.beginPath(); x.moveTo(0, -r * 0.1); x.lineTo(r * 0.32, r); x.lineTo(-r * 0.32, r); x.fill(); } };

  // the nameplate: a thick rounded plate bent round the stand
  function plate({ r, y, h = 0.135, arc = 0.64, back, ink, line, depth = 0.022, lean = 0, glow = 0, round = 0.5 }) {
    const W = arc * r, draw = (x, w, H) => { x.fillStyle = back; x.fillRect(0, 0, w, H); if (line) { x.strokeStyle = line; x.lineWidth = 7; const m = 17, q = (H - 2 * m) * round; x.beginPath(); x.moveTo(m + q, m); x.arcTo(w - m, m, w - m, H - m, q); x.arcTo(w - m, H - m, m, H - m, q); x.arcTo(m, H - m, m, m, q); x.arcTo(m, m, w - m, m, q); x.closePath(); x.stroke(); }
      x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '96px "Jua", "Inter", sans-serif'; x.fillText('GKL 마스코트 치비언', w / 2, H / 2 + 5, w * 0.86); };
    const map = picture(1024, Math.round(1024 * h / W), draw), P = [], U = [], C = [], I = [], cols = 48, rows = [[1, 0], [1, 0.55], [0.965, 0.88], [0.9, 1], [-0.9, 1], [-0.965, 0.88], [-1, 0.55], [-1, 0]], q = h * round;
    for (let i = 0; i <= cols; i++) { const u = 0.5 - 0.5 * Math.cos(i / cols * PI), e = Math.min(u, 1 - u) * W, k = e >= q ? 1 : (h / 2 - q + Math.sqrt(Math.max(0, q * q - (q - e) * (q - e)))) / (h / 2), end = smooth(0, 0.02, e);
      rows.forEach(([v, d]) => { const yy = v * k * h / 2, a = (u - 0.5) * arc, R = r + depth * d * end - yy * lean; P.push(Math.sin(a) * R, y + yy, Math.cos(a) * R); U.push(u, 0.5 + yy / h); C.push(1, 1, 1); }); }
    const n = rows.length; for (let i = 0; i < cols; i++) for (let j = 0; j < n - 1; j++) { const k = i * n + j; I.push(k, k + 1, k + n, k + 1, k + n + 1, k + n); }
    const m = std({ map, roughness: 0.42, ...(glow ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow } : {}) }), o = body(geo(P, null, C, U, I), m);
    o.castShadow = false; o.userData.redraw = () => { const c = map.image, x = c.getContext('2d'); draw(x, c.width, c.height); map.needsUpdate = true; }; return o;
  }

  const theme = () => COLOR_THEMES.find((t) => t.id === state.activeThemeId) || COLOR_THEMES[0];

  // ---------- the designs ----------
  const DESIGNS = [
    { id: 'classic', name: '기본 은색' },

    // the app's own thick button, big enough to stand on; it goes down a little when Chibion lands
    { id: 'candy', name: '캔디 버튼', build(g) {
      const cap = new THREE.Group(); g.add(cap);
      g.add(body(turned(outline([[1.3, -0.17], [1.47, -0.17, 0.03], [1.5, -0.215, 0.04], [1.48, FOOT, 0.02], [1.2, FOOT]]), { color: '#b8323a' }), std({ roughness: 0.38 })));
      const shade = (a, r, y) => col('#ff6b5e').lerp(col('#f2454b'), smooth(-0.03, -0.2, y));
      cap.add(body(turned(outline([[1.2, -0.018, 0], [1.22, 0.004, 0.02], [1.45, 0.004, 0.1], [1.47, -0.2, 0.03], [1.3, -0.2]], 10), { color: shade }), std({ roughness: 0.22, envMapIntensity: 0.95 })));
      cap.add(floorDisc(1.235, 0, floorPicture(1.235, (x) => { const k = x.createRadialGradient(0, 0, 0.2, 0, 0, 1.235); k.addColorStop(0, '#fffaf0'); k.addColorStop(1, '#ffe9cb'); x.fillStyle = k; x.fillRect(-2, -2, 4, 4);
        x.fillStyle = '#ff9c86'; for (let i = 0; i < 24; i++) { x.save(); x.rotate(i / 24 * TAU); x.translate(0, 1.08); if (i % 2) { x.beginPath(); x.arc(0, 0, 0.024, 0, TAU); x.fill(); } else heart(x, 0.045); x.restore(); } }), { roughness: 0.34 }));
      cap.add(plate({ r: 1.462, y: -0.105, back: '#fff6e6', ink: '#a02a34', line: '#ffb7a4', lean: 0.1 }));
      let sink = 0, was = 0; return { frame(dt) { const y = characterRoot.position.y; if (was > 0.05 && y < 0.02) sink = 1; was = y; sink = Math.max(0, sink - dt * 3.2); cap.position.y = 0; cap.scale.y = 1 - 0.1 * Math.sin(sink * PI); } };
    } },

    // a casino chip lying down, in the colours of Chibion's own ring
    { id: 'chip', name: '카지노 칩', themed: true, build(g) {
      const T = theme(), W = TAU / 16, parts = [], side = outline([[1.1, 0, 0], [1.485, 0, 0.045], [1.485, FOOT, 0.03], [1.2, FOOT]]);
      for (let i = 0; i < 16; i++) parts.push(turned(side, { from: (i - 0.5) * W, to: (i + 0.5) * W, seg: 8, color: i % 2 ? T.baseHex : T.stripeHex }));
      g.add(body(merge(parts), std({ roughness: 0.42 })));
      g.add(floorDisc(1.13, 0.003, floorPicture(1.13, (x) => { x.fillStyle = '#fff6e4'; x.fillRect(-2, -2, 4, 4); x.strokeStyle = T.stripeHex; x.lineWidth = 0.022; x.beginPath(); x.arc(0, 0, 1.075, 0, TAU); x.stroke(); x.lineWidth = 0.01; x.beginPath(); x.arc(0, 0, 0.8, 0, TAU); x.stroke();
        for (let i = 0; i < 16; i++) { x.save(); x.rotate(i / 16 * TAU); x.translate(0, 0.94); x.fillStyle = i % 2 ? '#4a3a33' : T.stripeHex; suit[['heart', 'spade', 'diamond', 'club'][i % 4]](x, 0.072); x.restore(); } }), { roughness: 0.46 }));
      // short inlays on the edge between the stripes, as on a real chip
      const dots = []; for (let i = 0; i < 16; i++) if (i % 2) [-0.3, 0, 0.3].forEach((d) => dots.push({ p: polar((i + d) * W, 1.484, -0.13), dir: polar((i + d) * W, 1), s: 1, sy: 0.5 }));
      g.add(many(tint(new THREE.SphereGeometry(0.02, 10, 6), '#fff6e4'), std({ roughness: 0.4 }), dots));
      g.add(plate({ r: 1.482, y: -0.13, arc: 0.62, back: '#fff6e4', ink: '#4a2a1c', line: T.stripeHex }));
    } },

    // a roulette wheel: real European order, a ball that now and then runs round the track
    { id: 'roulette', name: '룰렛', build(g) {
      const ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26], n = ORDER.length, R = 1.33;
      g.add(body(turned(outline([[1.32, -0.004], [1.4, -0.004, 0.02], [1.42, 0.034, 0.02], [1.47, 0.036, 0.03], [1.49, -0.03, 0.05], [1.4, -0.14, 0.06], [1.42, -0.2, 0.03], [1.49, -0.225, 0.02], [1.49, FOOT, 0.01], [1.2, FOOT]]), { color: (a, r, y) => col('#7a3018').lerp(col('#5a1f10'), smooth(0, -0.2, y)) }), std({ roughness: 0.26, envMapIntensity: 0.9 })));
      g.add(floorDisc(R, 0, floorPicture(R, (x) => {
        x.fillStyle = '#8a3b1d'; x.fillRect(-2, -2, 4, 4);
        for (let i = 0; i < 37; i++) { x.save(); x.rotate(i / n * TAU); x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 0.94, PI / 2 - PI / n, PI / 2 + PI / n); x.closePath(); x.fillStyle = i % 2 ? '#a24a26' : '#92401f'; x.fill(); x.restore(); }
        const q = RND(5); x.lineWidth = 0.003; for (let i = 0; i < 260; i++) { const a = q() * TAU, r = 0.1 + q() * 0.8, w = 0.05 + q() * 0.16; x.strokeStyle = `rgba(60,18,6,${0.08 + q() * 0.14})`; x.beginPath(); x.arc(0, 0, r, a, a + w); x.stroke(); }
        ORDER.forEach((v, i) => { x.save(); x.rotate(i / n * TAU); x.beginPath(); x.arc(0, 0, R, PI / 2 - PI / n, PI / 2 + PI / n); x.arc(0, 0, 0.98, PI / 2 + PI / n, PI / 2 - PI / n, true); x.closePath(); x.fillStyle = v === 0 ? '#1d8a4e' : i % 2 ? '#d5293b' : '#241d20'; x.fill(); x.strokeStyle = '#efe6d8'; x.lineWidth = 0.011; x.stroke(); x.translate(0, 1.215); x.scale(0.01, 0.01); x.fillStyle = '#ffffff'; x.font = '11.500px "Jua", "Inter", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(v), 0, 0); x.restore(); });
        x.strokeStyle = '#efe6d8'; x.lineWidth = 0.02; [0.98, 1.31].forEach((r) => { x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); });
      }, 2048), { roughness: 0.32 }));
      const ball = body(new THREE.SphereGeometry(0.036, 20, 14), new THREE.MeshStandardMaterial({ color: col('#fffaf2'), roughness: 0.18 })); g.add(ball);
      g.add(plate({ r: 1.448, y: -0.115, arc: 0.62, h: 0.125, back: '#fff4e0', ink: '#5a1f10', line: '#c98a5c', depth: 0.03 }));
      let t = 0, from = 0.42, a = 0.42, to = a; const place = (r) => ball.position.copy(polar(a, r, 0.036)); place(1.36);
      return { frame(dt) { t += dt; if (t > 14) { t = 0; from = a % TAU; to = from + TAU * 3 + Math.random() * TAU; } if (to > from) { const k = clamp01(t / 5); a = from + (to - from) * (1 - Math.pow(1 - k, 2.6)); ball.rotation.y = a; } place(1.36); } };
    } },

    // a round stage with a ring of light bulbs that run
    { id: 'bulbs', name: '무대 전구', build(g) {
      g.add(body(turned(outline([[1.3, 0, 0], [1.44, 0, 0.022], [1.44, -0.045, 0.02], [1.41, -0.052, 0.008], [1.41, -0.205, 0.008], [1.49, -0.212, 0.02], [1.49, FOOT, 0.015], [1.2, FOOT]]), { color: (a, r, y) => col(y > -0.05 || y < -0.208 ? '#fff1dc' : '#c4283a') }), std({ roughness: 0.36 })));
      g.add(floorDisc(1.36, 0.002, floorPicture(1.36, (x) => { const q = RND(21), w = 0.17; for (let i = -8; i < 8; i++) { let z = -1.5 - q() * 0.6; while (z < 1.5) { const l = 0.7 + q() * 0.5, k = Math.floor(q() * 14); x.fillStyle = `rgb(${222 + k},${170 + k},${112 + k})`; x.fillRect(i * w, z, w, l); x.strokeStyle = 'rgba(120,66,26,.5)'; x.lineWidth = 0.007; x.strokeRect(i * w, z, w, l); x.strokeStyle = 'rgba(140,84,40,.16)'; x.lineWidth = 0.004; for (let j = 0; j < 4; j++) { const u = i * w + w * (0.15 + 0.7 * q()); x.beginPath(); x.moveTo(u, z); x.bezierCurveTo(u + 0.02, z + l * 0.3, u - 0.02, z + l * 0.6, u, z + l); x.stroke(); } z += l; } }
        x.fillStyle = 'rgba(196,40,58,.92)'; x.save(); x.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, r = i % 2 ? 0.36 : 0.8; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.lineJoin = 'round'; x.lineWidth = 0.07; x.strokeStyle = 'rgba(196,40,58,1)'; x.stroke(); x.fill(); x.restore(); }), { roughness: 0.38 }));
      const N = 32, spots = []; for (let i = 0; i < N; i++) { const a = (i + 0.5) / N * TAU; if (Math.min(a, TAU - a) > 0.36) spots.push(a); }
      g.add(many(tint(new THREE.CylinderGeometry(0.047, 0.05, 0.006, 18), '#fff1dc'), std({ roughness: 0.4 }), spots.map((a) => ({ p: polar(a, 1.417, -0.128), dir: polar(a, 1), s: 1 }))));
      const lamps = many(new THREE.SphereGeometry(0.042, 16, 12), new THREE.MeshBasicMaterial(), spots.map((a) => ({ p: polar(a, 1.434, -0.128), s: 1, c: '#fff0b8' }))); g.add(lamps);
      const halo = picture(64, 64, (x) => { const k = x.createRadialGradient(32, 32, 2, 32, 32, 32); k.addColorStop(0, 'rgba(255,214,120,.9)'); k.addColorStop(0.4, 'rgba(255,170,70,.32)'); k.addColorStop(1, 'rgba(255,150,60,0)'); x.fillStyle = k; x.fillRect(0, 0, 64, 64); });
      const q = new THREE.PlaneGeometry(0.2, 0.2); q.rotateX(-PI / 2); const glow = many(q, new THREE.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), spots.map((a) => ({ p: polar(a, 1.452, -0.128), dir: polar(a, 1), s: 1, c: '#ffffff' }))); glow.receiveShadow = false; g.add(glow);
      g.add(plate({ r: 1.412, y: -0.128, arc: 0.64, h: 0.128, back: '#fff6d6', ink: '#a51f31', line: '#ffc46b', glow: 0.28, depth: 0.03 }));
      const on = [col('#fff3c4'), col('#ffffff')], off = [col('#e9a24c'), col('#3a2210')]; let t = 0, last = -1;
      const show = (k) => { spots.forEach((_, i) => { const s = (i + k) % 3 === 0 ? off : on; lamps.setColorAt(i, s[0]); glow.setColorAt(i, s[1]); }); lamps.instanceColor.needsUpdate = glow.instanceColor.needsUpdate = true; }; show(0);
      return { frame(dt) { t += dt; const k = Math.floor(t / 0.45); if (k !== last) { last = k; show(k % 3); } } };
    } },

    // a strawberry cream cake; the berries stand behind Chibion so that nothing hides the feet
    { id: 'cake', name: '딸기 케이크', build(g) {
      const q = RND(31);
      g.add(body(turned(outline([[1.2, -0.01, 0], [1.42, -0.01, 0.05], [1.43, FOOT, 0.01], [1.2, FOOT]]), { color: (a, r, y) => col('#fff3df').lerp(col('#f6dcb8'), smooth(-0.15, -0.26, y)) }), std({ roughness: 0.62 })));
      const run = runs(9, 30, 0.012, 0.085), ice = (a) => { const e = -0.075 - run(a); return [[0, 0], [1.2, 0], [1.36, 0], [1.41, -0.006], [1.438, -0.026], [1.449, -0.055], [1.452, e * 0.5 - 0.03], [1.455, e + 0.012], [1.451, e - 0.002], [1.44, e - 0.01], [1.425, e - 0.008]]; };
      g.add(body(turned(ice, { seg: 420, color: '#ff9db4' }), std({ roughness: 0.2, envMapIntensity: 0.9 })));
      const swirl = (() => { const line = [[0.055, 0], [0.062, 0.012], [0.058, 0.026], [0.047, 0.04], [0.034, 0.053], [0.02, 0.066], [0.008, 0.078], [0, 0.084]].reverse(); return turned((a) => line.map(([r, y]) => [r * (1 + 0.16 * Math.cos(6 * (a + y * 22))), y]), { seg: 30, color: '#fffaf0' }); })(), cream = std({ roughness: 0.55 });
      const foot = [], N = 72; for (let i = 0; i < N; i++) { const a = i / N * TAU; foot.push({ p: polar(a, 1.442, FOOT), s: 0.92, spin: i }); } g.add(many(swirl, cream, foot, false));
      const back = [], berries = []; for (let i = 0; i < 17; i++) { const a = PI + (i - 8) * 0.19; if (i % 2) back.push({ p: polar(a, 1.33, -0.002), s: 1.3, spin: i }); else berries.push({ p: polar(a, 1.33, 0.066), s: 0.95 + q() * 0.12, spin: q() * 6, dir: new THREE.Vector3((q() - 0.5) * 0.3, 1, (q() - 0.5) * 0.3).normalize() }); }
      g.add(many(swirl, cream, back, true));
      const berry = (() => { const line = [[0, 0.07], [0.03, 0.066], [0.052, 0.05], [0.06, 0.028], [0.056, 0.0], [0.043, -0.03], [0.026, -0.054], [0.01, -0.066], [0, -0.068]], list = [turned(line, { seg: 18, color: (a, r, y) => col('#e8283f').lerp(col('#ff6a5a'), smooth(0.03, 0.07, y)) })];
        for (let j = 0; j < 5; j++) for (let i = 0; i < 8; i++) { const a = (i + (j % 2) * 0.5) / 8 * TAU, y = 0.04 - j * 0.02, r = [0.0565, 0.0595, 0.0565, 0.0475, 0.0355][j], s = tint(new THREE.SphereGeometry(0.0042, 5, 4), '#ffe08a'); s.scale(0.8, 1.4, 0.8); const p = polar(a, r, y); s.translate(p.x, p.y, p.z); list.push(s); }
        for (let i = 0; i < 6; i++) { const l = tint(new THREE.SphereGeometry(0.02, 6, 4), '#4fae4c'); l.scale(0.5, 0.16, 1.25); l.translate(0, 0, 0.026); l.rotateX(0.28); l.rotateY(i / 6 * TAU); l.translate(0, 0.074, 0); list.push(l); } return merge(list); })();
      g.add(many(berry, std({ roughness: 0.3 }), berries, true));
      const S = []; const cs = ['#ffffff', '#ffd25e', '#7fd1c1', '#8fb8ff']; for (let i = 0; i < 80; i++) { const a = q() * TAU, r = 0.75 + q() * 0.55; S.push({ p: polar(a, r, 0.004), dir: polar(q() * TAU, 1), s: 1, c: cs[i % 4] }); } g.add(many(new THREE.CylinderGeometry(0.0065, 0.0065, 0.04, 6), new THREE.MeshStandardMaterial({ roughness: 0.4 }), S));
      g.add(plate({ r: 1.452, y: -0.115, arc: 0.62, h: 0.125, back: '#6b3a26', ink: '#fff3df', line: '#8d5238', depth: 0.03 }));
    } },

    // one soft cloud: round tufts joined without a seam
    { id: 'cloud', name: '뭉게구름', build(g) {
      const q = RND(12), T = []; for (let i = 0; i < 15; i++) { const a = (i + (q() - 0.5) * 0.35) / 15 * TAU, big = i % 2; T.push([Math.sin(a) * (1.29 - big * 0.03), -0.1 - big * 0.012, Math.cos(a) * (1.29 - big * 0.03), big ? 0.2 : 0.155]); }
      for (let i = 0; i < 22; i++) { const a = (i + 0.3 + (q() - 0.5) * 0.4) / 22 * TAU; T.push([Math.sin(a) * 1.36, -0.185, Math.cos(a) * 1.36, 0.095 + q() * 0.03]); }
      const field = (x, y, z) => { let d = Math.max(Math.hypot(x, z) - 1.26, Math.abs(y + 0.13) - 0.13); for (const [a, b, c, r] of T) { const k = Math.hypot(x - a, y - b, z - c) - r; if (k < d + 0.06) d = smin(d, k, 0.055); } return -smin(-d, 0.075 * smooth(1.16, 1.3, Math.hypot(x, z)) - y, 0.03); }; // pressed flat to stand on, only the outer tufts swell above it
      const seg = 200, rows = 26, P = [], N = [], C = [], U = [], I = [], hi = col('#ffffff'), lo = col('#8fb4ea'), pink = col('#ffd3df'), c = new THREE.Color(), e = 0.004;
      for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, s = Math.sin(a), k = Math.cos(a); for (let j = 0; j <= rows; j++) {
        let r, y; if (j === 0) { r = 0; y = -0.0075; } else { const f = PI * 0.5 - (j - 1) / (rows - 1) * PI * 0.93, dr = Math.cos(f), dy = Math.sin(f); let t = 0; for (let m = 0; m < 34; m++) { const d = field(s * (1.12 + dr * t), -0.12 + dy * t, k * (1.12 + dr * t)); if (d > -0.0006) break; t -= d * 0.9; } r = 1.12 + dr * t; y = Math.max(FOOT, -0.12 + dy * t); }
        const x = s * r, z = k * r; P.push(x, y, z); let nx = 0, ny = 1, nz = 0; if (j > 1) { nx = field(x + e, y, z) - field(x - e, y, z); ny = field(x, y + e, z) - field(x, y - e, z); nz = field(x, y, z + e) - field(x, y, z - e); const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; } N.push(nx, ny, nz);
        c.copy(hi).lerp(pink, 0.55 * smooth(-0.02, -0.12, y)).lerp(lo, 0.85 * smooth(-0.1, -0.25, y)).toArray(C, C.length); U.push(0, 0); if (i < seg && j < rows) { const v = i * (rows + 1) + j; I.push(v, v + 1, v + rows + 1, v + 1, v + rows + 2, v + rows + 1); } } }
      const m = std({ roughness: 0.95, dim: 0.74 }); g.add(body(geo(P, N, C, U, I), m)); g.position.y = 0.0075;
      const star = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 + PI / 2, r = i % 2 ? 0.03 : 0.058; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const x = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3 }); x.rotateX(PI / 2); return tint(x, '#ffd86a'); })();
      const stars = [0.62, 1.15, 1.75, 2.45, 3.3, 4.0, 4.75, 5.3, 5.72].map((a, i) => ({ p: polar(a, 1.475, -0.1 - (i % 3) * 0.03), dir: polar(a, 1), spin: PI / 2 + i, s: 0.8 + (i % 2) * 0.35 })); // on the front of the tufts
      g.add(many(star, std({ roughness: 0.35 }), stars));
      g.add(plate({ r: 1.475, y: -0.125, arc: 0.6, h: 0.125, back: '#8cc4f4', ink: '#ffffff', line: '#c9e5ff', depth: 0.03 }));
    } },

    // a small lawn with flowers at the back
    { id: 'garden', name: '꽃동산', build(g) {
      const q = RND(77), edge = runs(4, 44, 0.02, 0.075), G1 = col('#7ccb52'), G2 = col('#58ad3c'), c = new THREE.Color();
      const soil = (a, r, y) => c.copy(col('#a8703f')).lerp(col('#7c4d28'), clamp01(0.5 + 0.5 * Math.sin(y * 95 + Math.sin(a * 9) * 1.3))).clone();
      g.add(body(turned(outline([[1.2, -0.02, 0], [1.41, -0.02, 0.05], [1.43, -0.17, 0.05], [1.38, FOOT, 0.03], [1.1, FOOT]], 8), { seg: 144, color: soil }), std({ roughness: 0.95 })));
      const turf = (a) => { const e = -0.06 - edge(a); return [[0, 0], [0.7, 0], [1.2, 0], [1.35, 0], [1.41, -0.008], [1.445, -0.03], [1.456, -0.058], [1.458, e * 0.5 - 0.034], [1.452, e], [1.43, e - 0.008]]; };
      g.add(body(turned(turf, { seg: 420, color: (a, r, y) => c.copy(G1).lerp(G2, clamp01(smooth(-0.02, -0.12, y) + 0.22 * Math.sin(a * 5 + r * 7) * Math.sin(r * 11 - a * 3))).clone() }), std({ roughness: 0.9 })));
      const blade = geo([-0.5, 0, 0, 0.5, 0, 0, -0.3, 0.6, 0.06, 0.3, 0.6, 0.06, 0, 1, 0.2], [0, 0.6, 0.8, 0, 0.6, 0.8, 0, 0.7, 0.7, 0, 0.7, 0.7, 0, 0.8, 0.6], [0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 1.1, 1.1, 1.1], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 1, 2, 2, 1, 3, 2, 3, 4]); blade.scale(0.013, 1, 0.05);
      const B = [], greens = ['#7fd055', '#64ba42', '#97dc62', '#53a838']; for (let i = 0; i < 1500; i++) { const a = q() * TAU, rim = i % 3, r = rim ? 1.27 + q() * 0.17 : 0.5 + Math.sqrt(q()) * 0.85; B.push({ p: polar(a, r, r > 1.4 ? -0.014 : -0.002), dir: new THREE.Vector3((q() - 0.5) * 0.5 + Math.sin(a) * 0.35 * rim, 1.1, (q() - 0.5) * 0.5 + Math.cos(a) * 0.35 * rim).normalize(), spin: q() * TAU, s: 1, sy: rim ? 0.04 + q() * 0.035 : 0.018 + q() * 0.016, c: greens[i % 4] }); }
      g.add(many(blade, std({ roughness: 0.8, side: THREE.DoubleSide }), B));
      const stem = () => { const s = tint(new THREE.CylinderGeometry(0.0045, 0.006, 0.12, 6), '#4a9a35'); s.translate(0, 0.06, 0); return s; };
      const daisy = (petal, eye) => { const L = [stem()]; for (let i = 0; i < 9; i++) { const p = tint(new THREE.SphereGeometry(0.024, 7, 5), petal); p.scale(0.52, 0.2, 1.05); p.translate(0, 0, 0.032); p.rotateX(-0.12); p.rotateY(i / 9 * TAU); p.translate(0, 0.122, 0); L.push(p); } const e = tint(new THREE.SphereGeometry(0.019, 10, 7), eye); e.scale(1, 0.62, 1); e.translate(0, 0.126, 0); L.push(e); return merge(L); };
      const tulip = () => { const L = [stem()], line = [[0.012, 0.062], [0.026, 0.052], [0.031, 0.03], [0.026, 0.01], [0, 0]]; const cup = turned((a) => line.map(([r, y], j) => [r * (1 + 0.05 * Math.cos(3 * a)), y + (j < 2 ? 0.012 * Math.cos(3 * a) : 0)]), { seg: 24, color: (a, r, y) => col('#ff5f74').lerp(col('#ffa38f'), smooth(0.03, 0.065, y)) }); cup.translate(0, 0.115, 0); L.push(cup); [0.6, 3.6].forEach((a) => { const l = tint(new THREE.SphereGeometry(0.03, 6, 6), '#5db043'); l.scale(0.32, 1.5, 0.14); l.translate(0, 0.04, 0.014); l.rotateX(0.3); l.rotateY(a); L.push(l); }); return merge(L); };
      const kinds = [[], [], []]; for (let i = 0; i < 34; i++) { const a = PI + (i / 33 - 0.5) * 4.0 + (q() - 0.5) * 0.08; kinds[i % 3].push({ p: polar(a, 1.3 + q() * 0.1, -0.006), dir: new THREE.Vector3((q() - 0.5) * 0.4, 1, (q() - 0.5) * 0.4 + 0.25).normalize(), spin: q() * 6, s: 0.8 + q() * 0.45 }); }
      [[0.62, 0], [-0.7, 1], [0.95, 1], [-1.0, 0], [-0.55, 0]].forEach(([a, k]) => kinds[k].push({ p: polar(a, 1.38, -0.004), dir: polar(a, 0.3, 1).normalize(), spin: a, s: 0.5 }));
      const petal = std({ roughness: 0.6, side: THREE.DoubleSide }); [daisy('#ffffff', '#ffc83a'), daisy('#ffc1d6', '#fff0a8'), tulip()].forEach((f, i) => g.add(many(f, petal, kinds[i], true)));
      const stones = []; for (let i = 0; i < 26; i++) stones.push({ p: polar(q() * TAU, 1.412, -0.19 + q() * 0.03), s: 0.6 + q() * 0.8, sy: 0.5 + q() * 0.3, c: ['#d9cbb6', '#c4b29a', '#e8dccb'][i % 3] }); g.add(many(new THREE.SphereGeometry(0.03, 9, 7), new THREE.MeshStandardMaterial({ roughness: 0.85 }), stones));
      g.add(plate({ r: 1.448, y: -0.14, arc: 0.62, h: 0.125, back: '#fff4dc', ink: '#5b3a1c', line: '#d9b98a', depth: 0.035 }));
    } },

    // black lacquer with mother-of-pearl, like a Korean 자개 table; the shell changes colour as the camera moves
    { id: 'najeon', name: '자개 소반', build(g) {
      const pearl = (map, mask) => { const m = std({ map, dim: 1, roughness: 0.3, envMapIntensity: 0.3, emissive: 0x000000, emissiveMap: mask }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `
          float shell = texture2D( emissiveMap, vUv ).r, turn = dot( normalize( vViewPosition ), normal );
          vec3 hue = 0.5 + 0.5 * cos( 6.2832 * ( vUv.x * 5.0 + sin( vUv.y * 23.0 ) * 0.22 + turn * 2.2 ) + vec3( 0.0, 2.1, 4.2 ) );
          vec3 nacre = mix( vec3( 0.62, 0.68, 0.66 ), hue, 0.5 );
          diffuseColor.rgb = mix( diffuseColor.rgb, nacre, shell ); totalEmissiveRadiance = nacre * shell * 0.05;`); }; return m; };
      const petals = (x, r, n, w, off = 0) => { for (let i = 0; i < n; i++) { x.save(); x.rotate((i + off) / n * TAU); x.beginPath(); x.moveTo(0, r * 0.16); x.bezierCurveTo(w, r * 0.45, w, r * 0.95, 0, r); x.bezierCurveTo(-w, r * 0.95, -w, r * 0.45, 0, r * 0.16); x.fill(); x.restore(); } };
      const flower = (x, r) => { x.fillStyle = '#fff'; petals(x, r, 8, r * 0.24); x.fillStyle = '#000'; petals(x, r * 0.62, 8, r * 0.17, 0.5); x.fillStyle = '#fff'; petals(x, r * 0.55, 8, r * 0.13, 0.5); x.beginPath(); x.arc(0, 0, r * 0.13, 0, TAU); x.fill(); };
      const leaf = (x, l) => { x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(l * 0.5, -l * 0.34, l, 0); x.quadraticCurveTo(l * 0.5, l * 0.34, 0, 0); x.fill(); };
      const top = (x) => { x.fillStyle = '#000'; x.fillRect(-2, -2, 4, 4); x.strokeStyle = x.fillStyle = '#fff'; x.lineWidth = 0.012; [1.345, 1.2, 0.72].forEach((r) => { x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); });
        for (let i = 0; i < 72; i++) { x.save(); x.rotate(i / 72 * TAU); x.translate(0, 1.272); x.beginPath(); x.moveTo(-0.042, 0.042); x.lineTo(0, -0.042); x.lineTo(0.042, 0.042); x.lineTo(0, 0.012); x.fill(); x.restore(); } // border of shell chips
        x.lineCap = 'round'; for (let i = 0; i < 8; i++) { x.save(); x.rotate(i / 8 * TAU); x.save(); x.translate(0, 0.96); flower(x, i % 2 ? 0.125 : 0.165); x.restore(); x.lineWidth = 0.013; x.beginPath(); for (let k = 0; k <= 20; k++) { const a = PI / 2 + 0.17 + k / 20 * 0.45, r = 0.96 + 0.085 * Math.sin(k / 20 * TAU); x[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } x.stroke();
          [[0.26, 1.03, 1.0], [0.36, 0.97, -2.3], [0.45, 0.86, -0.9], [0.52, 0.89, 1.7]].forEach(([a, r, t]) => { x.save(); x.rotate(a); x.translate(0, r); x.rotate(t); leaf(x, 0.095); x.restore(); }); x.restore(); }
        flowerRing(x); };
      const flowerRing = (x) => { for (let i = 0; i < 24; i++) { x.save(); x.rotate(i / 24 * TAU); x.translate(0, 0.655); x.beginPath(); x.arc(0, 0, 0.016, 0, TAU); x.fill(); x.restore(); } };
      const black = '#17100f', wall = (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = 5; [10, h - 10].forEach((y) => { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); }); const n = 24; for (let i = 0; i <= n; i++) { x.save(); x.translate(i / n * w, h / 2); if (i % 2) { x.rotate(PI / 4); x.fillRect(-13, -13, 26, 26); x.fillStyle = '#000'; x.fillRect(-6, -6, 12, 12); } else { x.scale(1, 1); flower(x, 32); } x.restore(); x.fillStyle = '#fff'; [-1, 1].forEach((d) => { x.save(); x.translate((i + 0.5 + d * 0.13) / n * w, h / 2); x.scale(d, 1); leaf(x, 20); x.restore(); }); } };
      const plain = (hex) => picture(4, 4, (x) => { x.fillStyle = hex; x.fillRect(0, 0, 4, 4); }), lacquer = std({ roughness: 0.24, envMapIntensity: 0.4 });
      g.add(body(turned(outline([[1.37, 0, 0], [1.46, 0, 0.03], [1.46, -0.05, 0.03], [1.4, -0.06, 0.01], [1.4, -0.065]]), { color: '#241614' }), lacquer));
      g.add(floorDisc(1.38, 0.001, plain(black), {})); const disc = g.children[g.children.length - 1]; disc.material.map.dispose(); disc.material.dispose(); disc.material = pearl(plain(black), floorPicture(1.38, top, 2048));
      g.add(body(turned([[1.4, -0.06], [1.4, -0.19]], { seg: 128 }), pearl(plain(black), picture(2048, 128, wall))));
      g.add(body(turned(outline([[1.4, -0.185], [1.41, -0.19, 0.01], [1.47, -0.205, 0.03], [1.49, FOOT, 0.015], [1.2, FOOT]]), { color: '#241614' }), lacquer));
      g.add(plate({ r: 1.405, y: -0.125, arc: 0.62, h: 0.115, back: '#1c1211', ink: '#f3efe6', line: '#8fb9b4', depth: 0.026 }));
    } }
  ];

  // ---------- choosing one ----------
  const S = { id: 'classic', group: null, live: null, theme: '' }, classic = pedestalGroup.children.slice();
  function free(g) { const seen = new Set(), drop = (r) => { if (r && !seen.has(r)) { seen.add(r); r.dispose(); } }; g.traverse((o) => { if (!o.isMesh) return; drop(o.geometry); ['map', 'emissiveMap'].forEach((k) => drop(o.material[k])); drop(o.material); if (o.isInstancedMesh) o.dispose(); }); }
  function set(id) {
    const d = DESIGNS.find((x) => x.id === id) || DESIGNS[0]; if (S.group) { pedestalGroup.remove(S.group); free(S.group); } S.id = d.id; S.group = S.live = null; S.theme = state.activeThemeId; classic.forEach((o) => { o.visible = !d.build; });
    if (d.build) { S.group = new THREE.Group(); S.group.name = 'stage-' + d.id; S.live = d.build(S.group) || null; S.group.traverse((o) => { if (o.isMesh) o.raycast = () => {}; }); pedestalGroup.add(S.group); }
    return d.id;
  }
  FunPlay.hooks.push((dt) => { if (!S.group || !pedestalGroup.visible) return; const d = DESIGNS.find((x) => x.id === S.id); if (d.themed && S.theme !== state.activeThemeId) { set(S.id); return; } if (S.live) S.live.frame(dt); });
  if (document.fonts && document.fonts.load) document.fonts.load('96px "Jua"', '치비언').then(() => { if (S.group) set(S.id); }).catch(() => {}); // texts drawn before the font came

  // The picker, under the backgrounds (user 12-26: on production too). ?stage=chip opens with one, without saving it.
  {
    const box = document.createElement('div'); box.id = 'stage-pick'; box.className = 'col-span-2'; box.innerHTML = '<p class="stage-title font-cute text-amber-950">단상</p><div class="stage-grid"></div>';
    const grid = box.lastElementChild, mark = () => grid.querySelectorAll('button').forEach((b) => { const on = b.dataset.stage === S.id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    DESIGNS.forEach((d) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.stage = d.id; b.innerHTML = `<img alt="" loading="lazy" src="assets/stages/${d.id}.jpg"><span></span>`; b.lastElementChild.textContent = d.name; b.addEventListener('click', () => { stagePicked = set(d.id); mark(); SoundFX.pop(); saveProgress(); }); grid.appendChild(b); });
    const css = document.createElement('style'); css.textContent = `#stage-pick { grid-column: 1 / -1; margin-top: 6px; } #stage-pick .stage-title { display: block !important; font-size: 15px; margin: 2px 2px 6px; } #stage-pick .stage-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
      #stage-pick button { padding: 4px 4px 6px; border-radius: 16px; background: #fff; border: 2px solid #ffe0b0; box-shadow: 0 3px 0 #f0c98f; color: #6b3d18; font: 700 12px/1.2 inherit; font-size: 12px; font-weight: 700; } #stage-pick button.on { border-color: #ff7d4f; box-shadow: 0 3px 0 #e05a2c; } #stage-pick button:active { transform: translateY(2px); box-shadow: 0 1px 0 #f0c98f; }
      #stage-pick img { width: 100%; aspect-ratio: 3 / 2; object-fit: cover; border-radius: 12px; display: block; margin-bottom: 4px; } body:not(.dress-open) #bg-panel { max-height: calc(100vh - var(--menu-bottom, 80px) - 90px); display: flex; flex-direction: column; } body:not(.dress-open) #bg-panel > div:last-child { overflow-y: auto; min-height: 0; padding-bottom: 4px; }`; document.head.appendChild(css);
    document.querySelector('#bg-panel > div:last-child').appendChild(box);
    const q = new URLSearchParams(location.search).get('stage'); if (q || stagePicked !== 'classic') set(q || stagePicked); mark();
  }
  return { DESIGNS, S, set };
})();
