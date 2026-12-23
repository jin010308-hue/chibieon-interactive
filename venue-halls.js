// DRAGON / LOTTE / COEX backgrounds, modelled from the user's venue photos (2026-12-23).
//
// Units inside this file are real metres, y = 0 is the floor; index.html scales the group by SCALE.
// Everything is unlit (baked vertex colours, matcaps, canvas textures) so the room never relights the character
// and costs no extra lights. Furniture is instanced. Both carpets are redrawn from the real repeat of the photo:
// the floor was unprojected with the photo's own vanishing point, the repeat was measured (LOTTE 3.6 m,
// COEX 2.11 x 1.98 m half-drop) and the ribbons were traced as strokes. Old approach: random ribbons/spirals, rejected.
// The polished walkway of LOTTE is a mirrored copy of the room under a see-through tile (no extra render pass).
(function () {
  'use strict';
  const SCALE = 1.2;

  function makeKit(THREE) {
    const K = {};
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const lin = (h) => new THREE.Color(h).convertSRGBToLinear();
    const M4 = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(V(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(sx, sy, sz));
    const rng = (seed) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
    const tex = (w, h, draw, repeat) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
      if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    };
    const flat = (o) => new THREE.MeshBasicMaterial(Object.assign({ fog: false, toneMapped: false }, o));
    // Matcap painted from vertical bands (y: top -> bottom of the sphere) plus optional highlights.
    const matcap = (stops, spots = [], o = {}) => new THREE.MeshMatcapMaterial(Object.assign({ toneMapped: false, vertexColors: true, matcap: tex(128, 128, (x, W, H) => {
      const g = x.createLinearGradient(0, 0, W * 0.12, H); stops.forEach(([c, p]) => g.addColorStop(p, c));
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      spots.forEach(([cx, cy, r, c]) => { const s = x.createRadialGradient(cx * W, cy * H, 0, cx * W, cy * H, r * W); s.addColorStop(0, c); s.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = s; x.fillRect(0, 0, W, H); });
    }) }, o));

    // ---- geometry: one indexed buffer with position / normal / uv / baked colour ----
    class Bag {
      constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
      // shade: 'auto' = simple top light + floor occlusion, number = flat multiplier, function(pos, normal) = multiplier
      add(geo, m, color = 0xffffff, shade = 1) {
        const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, C = geo.attributes.color, base = this.p.length / 3;
        const c = lin(color), v = V(), n = V(), nm = m ? new THREE.Matrix3().getNormalMatrix(m) : null, flip = m && m.determinant() < 0;
        for (let k = 0; k < P.count; k++) {
          v.fromBufferAttribute(P, k); n.fromBufferAttribute(N, k); if (m) { v.applyMatrix4(m); n.applyMatrix3(nm).normalize(); }
          const s = typeof shade === 'function' ? shade(v, n) : shade === 'auto' ? (0.7 + 0.3 * Math.max(0, n.y) - 0.3 * Math.max(0, -n.y) + 0.06 * n.z + 0.04 * n.x) * (0.62 + 0.38 * Math.min(1, Math.max(0, v.y) / 0.6)) : shade;
          this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.u.push(U ? U.getX(k) : 0, U ? U.getY(k) : 0);
          this.c.push(c.r * s * (C ? C.getX(k) : 1), c.g * s * (C ? C.getY(k) : 1), c.b * s * (C ? C.getZ(k) : 1));
        }
        const I = geo.index, cnt = I ? I.count : P.count;
        for (let k = 0; k < cnt; k += 3) {
          const a = base + (I ? I.getX(k) : k), b = base + (I ? I.getX(k + 1) : k + 1), d = base + (I ? I.getX(k + 2) : k + 2);
          if (flip) this.i.push(a, d, b); else this.i.push(a, b, d);
        }
        return this;
      }
      geo() {
        const g = new THREE.BufferGeometry(), f = (a, s) => new THREE.Float32BufferAttribute(a, s);
        g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('color', f(this.c, 3));
        g.setIndex(this.i); return g;
      }
    }
    // Parametric sheet; normals come from the surface, side = +1 / -1 picks the visible side.
    const sheet = (nu, nv, fn, uv) => {
      const g = new THREE.BufferGeometry(), p = [], u = [], idx = [];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = fn(i / nu, j / nv); p.push(a[0], a[1], a[2]); const t = uv ? uv(i / nu, j / nv) : [i / nu, j / nv]; u.push(t[0], t[1]); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
    };
    // Upholstered panel: mid surface fn(u,v) (u,v in -1..1) inflated by t with rounded edges.
    const pad = (nu, nv, fn, t, bag, m, color, shade) => {
      const eps = 1e-3, ed = (a) => Math.sin(a * Math.PI / 2); // denser rows near the rounded edge
      const side = (s) => sheet(nu, nv, (a, b) => {
        const u = ed(a * 2 - 1), v = ed(b * 2 - 1), F = (p, q) => fn(p * (1 - 0.11 * Math.pow(Math.abs(q), 8)), q * (1 - 0.09 * Math.pow(Math.abs(p), 8))), q = F(u, v), qu = F(u * 0.98 + eps, v * 0.98), qv = F(u * 0.98, v * 0.98 + eps), q0 = F(u * 0.98, v * 0.98); // corners pulled in: round, not pointed
        const n = V(qu[0] - q0[0], qu[1] - q0[1], qu[2] - q0[2]).cross(V(qv[0] - q0[0], qv[1] - q0[1], qv[2] - q0[2])).normalize();
        const k = s * t * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 7)), 0.5) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v), 7)), 0.5);
        return [q[0] + n.x * k, q[1] + n.y * k, q[2] + n.z * k];
      });
      const f = side(1), b = side(-1), ix = b.index.array; for (let i = 0; i < ix.length; i += 3) { const q = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = q; } b.computeVertexNormals();
      bag.add(f, m, color, shade); bag.add(b, m, color, shade);
    };
    const cyl = (r0, r1, h, seg = 12, open = false) => new THREE.CylinderGeometry(r0, r1, h, seg, 1, open);
    const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
    // One draw call per part
    const inst = (g, geo, mat, mats, cols) => {
      const im = new THREE.InstancedMesh(geo, mat, mats.length); mats.forEach((m, i) => { im.setMatrixAt(i, m); if (cols) im.setColorAt(i, cols[i]); });
      im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; g.add(im); return im;
    };
    const mesh = (g, geo, mat) => { const m = new THREE.Mesh(geo, mat); g.add(m); return m; };
    // Smooth path through [x, z] points -> evenly spaced points with the normal that faces the room (left of travel)
    const path = (pts, closed, n) => {
      const cv = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, 0, z)), closed, 'centripetal'), out = [];
      cv.arcLengthDivisions = 400;
      for (let i = 0; i <= n; i++) { const p = cv.getPointAt(i / n), t = cv.getTangentAt(i / n); out.push({ x: p.x, z: p.z, nx: t.z, nz: -t.x, s: i / n * cv.getLength() }); }
      out.length2 = cv.getLength(); return out;
    };
    // Vertical wall strip along a path, facing the normal; o = offset along the normal
    const strip = (P, y0, y1, o = 0, i0 = 0, i1 = P.length - 1, rows = 1, uvs = 1) => sheet(i1 - i0, rows, (a, b) => { const q = P[Math.round(i0 + a * (i1 - i0))]; return [q.x + q.nx * o, y0 + (y1 - y0) * b, q.z + q.nz * o]; },
      (a, b) => [P[Math.round(i0 + a * (i1 - i0))].s * uvs, b]);
    // Horizontal strip along a path between offsets o0 and o1 (faces up when up = true)
    const shelf = (P, y, o0, o1, up, i0 = 0, i1 = P.length - 1) => { const [a0, a1] = up ? [o1, o0] : [o0, o1];
      return sheet(i1 - i0, 1, (a, b) => { const q = P[Math.round(i0 + a * (i1 - i0))], o = a0 + (a1 - a0) * b; return [q.x + q.nx * o, y, q.z + q.nz * o]; }); };
    // Ribbon lying on a horizontal plane along [x, z] points; faces down (ceiling) unless up
    const tape = (pts, w, y, up, closed = false, n = 48) => { const P = path(pts, closed, n); return shelf(P, y, -w / 2, w / 2, up); };

    // ---- variable-width strokes on a repeating canvas (both carpets) ----
    const cat = (a, b, c, d, t) => 0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    const sample = (pts, per) => { const out = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
      for (let k = 0; k < per; k++) { const t = k / per; out.push([cat(a[0], b[0], c[0], d[0], t), cat(a[1], b[1], c[1], d[1], t), Math.max(0, cat(a[2], b[2], c[2], d[2], t))]); } } out.push(pts[pts.length - 1]); return out; };
    const brush = (x, S, sx, sy, off, wmul, color) => { // S: samples in pattern units; off = sideways offset as part of the width
      const L = [], R = [];
      for (let i = 0; i < S.length; i++) { const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)], dx = (b[0] - a[0]) * sx, dy = (b[1] - a[1]) * sy, l = Math.hypot(dx, dy) || 1, w = S[i][2] * sx;
        const nx = -dy / l, ny = dx / l, cx = S[i][0] * sx + nx * w * off, cy = S[i][1] * sy + ny * w * off, h = w * wmul / 2; L.push([cx + nx * h, cy + ny * h]); R.push([cx - nx * h, cy - ny * h]); }
      x.fillStyle = color; x.beginPath(); L.concat(R.reverse()).forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill();
    };
    // Wool pile: fine speckle + soft mottling, so that a plain field does not look like paint
    const pile = (x, W, H, seed, n, a) => { const r = rng(seed); for (let i = 0; i < n; i++) { x.fillStyle = r() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 1.7})`; x.fillRect(r() * W, r() * H, 1.4, 2.6); }
      for (let i = 0; i < 70; i++) { const cx = r() * W, cy = r() * H, q = 40 + r() * 120; for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { if (cx + ox < -q || cx + ox > W + q || cy + oy < -q || cy + oy > H + q) continue; const g = x.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, q); g.addColorStop(0, i % 2 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.035)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx + ox - q, cy + oy - q, 2 * q, 2 * q); } } };

    const glowTex = tex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.25, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
    const shadowTex = tex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(0.55, 'rgba(0,0,0,0.42)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.clearRect(0, 0, 64, 64); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
    const add = (o) => flat(Object.assign({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }, o));
    // Soft contact shadows under furniture: [x, z, width, depth, ry]
    K.shadows = (g, list, y = 0.006, opacity = 0.75) => { const q = new THREE.PlaneGeometry(1, 1); q.rotateX(-Math.PI / 2);
      const im = inst(g, q, flat({ map: shadowTex, transparent: true, depthWrite: false, opacity }), list.map(([x, z, w, d, ry]) => M4(x, y, z, ry || 0, 0, 0, w, 1, d))); im.renderOrder = 1; return im; };
    // Recessed downlights: bright disc + halo on the ceiling: [x, y, z, r]
    K.spots = (g, list, color = 0xfff4dc, halo = 0xffd9a0, hs = 5, ho = 0.6) => { const d = new THREE.CircleGeometry(1, 10); d.rotateX(Math.PI / 2); inst(g, d, flat({ color: lin(color) }), list.map(([x, y, z, r]) => M4(x, y - 0.012, z, 0, 0, 0, r)));
      const q = new THREE.PlaneGeometry(1, 1); q.rotateX(Math.PI / 2); inst(g, q, add({ color: lin(halo), opacity: ho }), list.map(([x, y, z, r]) => M4(x, y - 0.02, z, 0, 0, 0, r * 2 * hs))).renderOrder = 2; };
    // Black dome cameras
    K.cams = (g, list) => { const b = new Bag(); b.add(cyl(0.085, 0.085, 0.05, 10), M4(0, -0.025, 0), 0xd8d2c8); const s = new THREE.SphereGeometry(0.07, 10, 5, 0, 7, Math.PI / 2, Math.PI / 2); b.add(s, M4(0, -0.05, 0), 0x16120f); b.add(new THREE.SphereGeometry(0.014, 5, 4), M4(0.03, -0.1, 0.03), 0xffffff);
      inst(g, b.geo(), flat({ vertexColors: true }), list.map(([x, y, z]) => M4(x, y, z))); };

    // ---- gaming tables ----
    // shape 'D' = blackjack (players on +z half-ellipse, dealer on the straight side); 'O' = round-ended long table
    const outline = (o, k = 0, n = 40) => { const p = []; const { A, B } = o;
      if (o.shape === 'O') for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = 0.62; p.push([Math.sign(c) * Math.pow(Math.abs(c), e) * (A - k), Math.sign(s) * Math.pow(Math.abs(s), 0.9) * (B - k)]); }
      else { const D = 0.34; for (let i = 0; i <= n - 6; i++) { const t = i / (n - 6) * Math.PI; p.push([Math.cos(t) * (A - k), Math.sin(t) * (B - k)]); } p.push([-(A - k), -D * 0.6]); p.push([-(A - k) + 0.12, -(D - k)]); p.push([0, -(D - k)]); p.push([(A - k) - 0.12, -(D - k)]); p.push([(A - k), -D * 0.6]); }
      return p; };
    K.feltTex = (o) => tex(1024, 512, (x, W, H) => {
      const P = (a, b) => [W / 2 + a / o.A * W / 2, (o.shape === 'O' ? H / 2 + b / o.B * H / 2 : (b + 0.34) / (o.B + 0.34) * H)];
      x.fillStyle = o.felt; x.fillRect(0, 0, W, H); pile(x, W, H, 5, 9000, 0.035);
      const ell = (a, b, t0, t1, w, c) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); for (let i = 0; i <= 60; i++) { const t = t0 + (t1 - t0) * i / 60, q = P(Math.cos(t) * a, Math.sin(t) * b); i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); } x.stroke(); };
      if (o.shape === 'O') { // baccarat style lanes, numbered seats
        const c = 'rgba(255,255,255,0.8)', full = Math.PI * 2; ell(o.A * 0.8, o.B * 0.7, 0, full, 3, c); ell(o.A * 0.66, o.B * 0.52, 0, full, 4, o.accent); ell(o.A * 0.55, o.B * 0.38, 0, full, 3, c); ell(o.A * 0.45, o.B * 0.26, 0, full, 2, o.accent);
        x.lineWidth = 2; x.strokeStyle = c; for (let i = 0; i < 20; i++) { const t = i / 20 * full, a = P(Math.cos(t) * o.A * 0.55, Math.sin(t) * o.B * 0.38), b = P(Math.cos(t) * o.A * 0.8, Math.sin(t) * o.B * 0.7); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); }
      } else { const c = 'rgba(255,255,255,0.85)', T = [0.04, Math.PI - 0.04];
        if (o.band) { ell(o.A - 0.1, o.B - 0.1, 0, Math.PI, 46, o.band); }
        ell(o.A * 0.52, o.B * 0.42, T[0], T[1], 30, o.accent); ell(o.A * 0.58, o.B * 0.47, T[0], T[1], 3, c); ell(o.A * 0.46, o.B * 0.36, T[0], T[1], 3, c);
        for (let i = 0; i < 7; i++) { const t = Math.PI * (0.13 + i * 0.1233), q = P(Math.cos(t) * o.A * 0.72, Math.sin(t) * o.B * 0.66); x.lineWidth = 4; x.strokeStyle = c; x.beginPath(); x.ellipse(q[0], q[1], 30, 24, 0, 0, 7); x.stroke();
          if (i % 2) { x.save(); x.translate(q[0], q[1]); x.rotate(t - Math.PI / 2); x.fillStyle = '#fbfaf5'; x.fillRect(-17, -20, 22, 32); x.fillStyle = '#efeee8'; x.fillRect(-3, -15, 22, 32); x.fillStyle = i % 4 === 1 ? '#c22033' : '#222'; x.fillRect(2, -10, 6, 8); x.restore(); } } }
    });
    const CHIPS = [0xc02232, 0x1d7a45, 0x17171a, 0x2c55b8, 0xe9ddc4, 0x6b2f94, 0xd9a520];
    // returns { rim, felt, body, metal } geometries
    K.table = (o) => {
      const top = 0.78, rim = new Bag(), body = new Bag(), metal = new Bag(), o0 = outline(o, 0.02), N = o0.length, r = o.pad || 0.075;
      const curve = new THREE.CatmullRomCurve3(o0.map(([a, b]) => V(a, 0, b)), true, 'centripetal');
      const tube = new THREE.TubeGeometry(curve, 56, r, 8, true); rim.add(tube, M4(0, top - 0.005, 0, 0, 0, 0, 1, 0.72, 1), o.rim, (v, n) => 0.75 + 0.3 * n.y);
      const slab = new THREE.Shape(outline(o, 0.05).map(([a, b]) => new THREE.Vector2(a, -b))), sg = new THREE.ExtrudeGeometry(slab, { depth: 0.1, bevelEnabled: false }); sg.rotateX(-Math.PI / 2); body.add(sg, M4(0, top - 0.13, 0), o.wood, 'auto');
      const fs = new THREE.ShapeGeometry(new THREE.Shape(outline(o, r * 0.9).map(([a, b]) => new THREE.Vector2(a, -b)))); fs.rotateX(-Math.PI / 2); fs.translate(0, top + 0.012, 0);
      { const p = fs.attributes.position, u = fs.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / o.A / 2 + 0.5, o.shape === 'O' ? 0.5 - p.getZ(i) / o.B / 2 : 1 - (p.getZ(i) + 0.34) / (o.B + 0.34)); }
      // pedestal cabinet, foot rail, dealer tray with chip rows, card shoe
      const cab = (k, y0, y1, c, bag, s) => { const cz = o.shape === 'O' ? 0 : 0.14, sh = new THREE.Shape(outline({ shape: 'O', A: o.A * k, B: o.B * (o.shape === 'O' ? k : k * 0.6) }, 0, 24).map(([a, b]) => new THREE.Vector2(a, -b))), g = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false }); g.rotateX(-Math.PI / 2); bag.add(g, M4(0, y0, cz), c, s); };
      cab(0.5, 0.05, top - 0.12, o.wood, body, 'auto'); cab(0.53, 0, 0.09, o.plinth || 0x15100c, body, 0.8); if (o.metalBase) cab(0.52, 0.09, 0.42, 0xffffff, metal, 1);
      const rail = new THREE.TorusGeometry(1, 0.02, 6, 32); metal.add(rail, M4(0, 0.2, o.shape === 'O' ? 0 : 0.14, 0, Math.PI / 2, 0, o.A * 0.66, o.B * (o.shape === 'O' ? 0.7 : 0.5), 1));
      const tz = o.shape === 'O' ? -o.B + 0.3 : -0.2; body.add(box(0.74, 0.03, 0.2), M4(0, top + 0.02, tz), 0x17130f, 1);
      for (let i = 0; i < 9; i++) body.add(new THREE.CylinderGeometry(0.026, 0.026, 0.17, 6, 1, true, 0, Math.PI * 2), M4(-0.3 + i * 0.075, top + 0.034, tz, 0, Math.PI / 2, 0), CHIPS[i % 7], (v, n) => 0.75 + 0.35 * n.y);
      body.add(box(0.15, 0.11, 0.24), M4(o.A * 0.62, top + 0.06, tz + 0.05, -0.3), 0x2a1712, 'auto'); body.add(box(0.12, 0.07, 0.14), M4(-o.A * 0.62, top + 0.05, tz + 0.03, 0.3), 0x1c1c20, 1);
      return { rim: rim.geo(), felt: fs, body: body.geo(), metal: metal.geo() };
    };
    // where the players sit: [x, z, ry] in table space (chair faces +z in its own space)
    K.seats = (o, n, back = 0.52) => { const s = []; for (let i = 0; i < n; i++) { let t = o.shape === 'O' ? -0.62 + (Math.PI + 1.24) * (i + 0.5) / n : Math.PI * (0.1 + 0.8 * (n > 1 ? i / (n - 1) : 0.5)); const x = Math.cos(t) * (o.A + back), z = Math.sin(t) * (o.B + back); s.push([x, z, Math.atan2(-Math.cos(t) * (o.B + 0.2), -Math.sin(t) * (o.A + 0.1))]); } return s; };

    // ---- slot machine: body, glossy trim, lit faces from an atlas (4 columns) ----
    K.slotTex = () => tex(1024, 1024, (x, W, H) => {
      const pal = [['#ff2f6d', '#ffd34d', '#5a0f3c'], ['#23b4ff', '#d9f4ff', '#0a1f6b'], ['#ff8a1f', '#fff07a', '#6b1505'], ['#9a4dff', '#ff8df0', '#1c0b57']], cw = W / 4;
      pal.forEach(([a, b, d], i) => { const X = i * cw, r = rng(31 + i * 7);
        // topper 0-0.22, upper screen 0.22-0.56, main screen 0.56-0.86, deck 0.86-1
        let g = x.createLinearGradient(0, 0, 0, H * 0.22); g.addColorStop(0, b); g.addColorStop(1, a); x.fillStyle = g; x.fillRect(X, 0, cw, H * 0.22);
        x.fillStyle = 'rgba(255,255,255,0.9)'; for (let k = 0; k < 14; k++) { const t = k / 14 * 6.28; x.beginPath(); x.ellipse(X + cw / 2 + Math.cos(t) * cw * 0.3, H * 0.11 + Math.sin(t) * H * 0.07, 9, 9, 0, 0, 7); x.fill(); }
        x.fillStyle = d; x.beginPath(); x.ellipse(X + cw / 2, H * 0.11, cw * 0.22, H * 0.05, 0, 0, 7); x.fill(); x.fillStyle = b; for (let k = 0; k < 3; k++) { x.save(); x.translate(X + cw / 2 + (k - 1) * 34, H * 0.11); x.rotate(0.785); x.fillRect(-10, -10, 20, 20); x.restore(); }
        g = x.createLinearGradient(0, H * 0.22, 0, H * 0.56); g.addColorStop(0, d); g.addColorStop(0.5, a); g.addColorStop(1, d); x.fillStyle = g; x.fillRect(X, H * 0.22, cw, H * 0.34);
        for (let k = 0; k < 26; k++) { x.fillStyle = k % 3 ? b : '#fff'; x.globalAlpha = 0.35 + r() * 0.6; const s = 5 + r() * 26; x.beginPath(); x.arc(X + r() * cw, H * (0.24 + r() * 0.3), s / 2, 0, 7); x.fill(); } x.globalAlpha = 1;
        x.fillStyle = '#0c0a18'; x.fillRect(X, H * 0.56, cw, H * 0.3); const sw = cw / 5.6; for (let q = 0; q < 5; q++) { x.fillStyle = '#f4f0ff'; x.fillRect(X + cw * 0.05 + q * sw, H * 0.585, sw - 7, H * 0.22); for (let k = 0; k < 3; k++) { x.fillStyle = ['#d8202f', '#1f8f4d', '#e8a51c', '#2856c9', '#8a35c0'][Math.floor(r() * 5)]; x.beginPath(); const px = X + cw * 0.05 + (q + 0.42) * sw, py = H * (0.62 + k * 0.073); r() < 0.5 ? x.arc(px, py, 14, 0, 7) : x.rect(px - 13, py - 11, 26, 22); x.fill(); } }
        x.fillStyle = b; x.fillRect(X + cw * 0.05, H * 0.82, cw * 0.88, 10);
        g = x.createLinearGradient(0, H * 0.86, 0, H); g.addColorStop(0, '#2a2f55'); g.addColorStop(1, '#0d0f22'); x.fillStyle = g; x.fillRect(X, H * 0.86, cw, H * 0.14); for (let k = 0; k < 6; k++) { x.fillStyle = k === 5 ? '#ff4040' : '#bfe4ff'; x.beginPath(); x.ellipse(X + cw * (0.14 + k * 0.145), H * 0.93, 13, 9, 0, 0, 7); x.fill(); } });
    });
    // cabinets are merged; list: [x, z, ry, variant, y]
    K.slots = (g, list, map) => { const b = new Bag(), s = new Bag(), hl = [];
      list.forEach(([x, z, ry, v, y0 = 0]) => { const m = M4(x, y0, z, ry), at = (n) => m.clone().multiply(n);
        b.add(box(0.7, 0.72, 0.62), at(M4(0, 0.36, 0)), 0x191722, 'auto'); b.add(box(0.7, 1.35, 0.4), at(M4(0, 1.36, -0.11)), 0x1d1a28, 'auto'); b.add(box(0.76, 0.05, 0.36), at(M4(0, 0.76, 0.22, 0, 0.12)), 0xa9adc0, 1);
        b.add(box(0.035, 1.3, 0.05), at(M4(-0.345, 1.4, 0.1)), 0xd9dcf0, 1); b.add(box(0.035, 1.3, 0.05), at(M4(0.345, 1.4, 0.1)), 0xd9dcf0, 1);
        const face = (w, h, m1, v0, v1) => { const q = new THREE.PlaneGeometry(w, h), u = q.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (v + 0.02 + u.getX(i) * 0.96) / 4, v0 + (v1 - v0) * u.getY(i)); s.add(q, at(m1)); };
        face(0.62, 0.62, M4(0, 1.73, 0.095), 0.44, 0.78); face(0.62, 0.52, M4(0, 1.1, 0.1, 0, -0.06), 0.14, 0.44); face(0.68, 0.3, M4(0, 0.79, 0.22, 0, -1.4), 0, 0.14); face(0.5, 0.3, M4(0, 0.4, 0.312), 0.44, 0.78);
        // round lit topper
        const c = new THREE.CircleGeometry(0.24, 16), cu = c.attributes.uv; for (let i = 0; i < cu.count; i++) cu.setXY(i, (v + 0.12 + cu.getX(i) * 0.76) / 4, 0.79 + cu.getY(i) * 0.2); s.add(c, at(M4(0, 2.2, 0.02))); b.add(cyl(0.25, 0.25, 0.1, 16), at(M4(0, 2.2, -0.04, 0, Math.PI / 2)), 0xcfa95a, 1);
        hl.push(at(M4(0, 1.5, 0.5, 0, 0, 0, 1.5, 2.2, 1))); });
      mesh(g, b.geo(), flat({ vertexColors: true })); mesh(g, s.geo(), flat({ map, color: 0xcccccc })); inst(g, new THREE.PlaneGeometry(1, 1), add({ color: lin(0x5a3a80), opacity: 0.35 }), hl).renderOrder = 2; };

    // rope posts: list of polylines [[x, z], ...]
    K.ropes = (g, lines, metalMat) => { const post = new Bag(), rope = new Bag(), ms = [];
      post.add(cyl(0.15, 0.17, 0.03, 18), M4(0, 0.015, 0)); post.add(cyl(0.05, 0.13, 0.05, 16), M4(0, 0.055, 0)); post.add(cyl(0.024, 0.024, 0.86, 10), M4(0, 0.5, 0)); post.add(cyl(0.036, 0.036, 0.05, 10), M4(0, 0.84, 0)); post.add(new THREE.SphereGeometry(0.045, 12, 8), M4(0, 0.965, 0));
      lines.forEach((L) => L.forEach(([x, z], i) => { ms.push(M4(x, 0, z)); if (!i) return; const [px, pz] = L[i - 1], c = new THREE.QuadraticBezierCurve3(V(px, 0.84, pz), V((x + px) / 2, 0.22, (z + pz) / 2), V(x, 0.84, z)); rope.add(new THREE.TubeGeometry(c, 14, 0.021, 6), null, 0x7c0f22, (v, n) => 0.75 + 0.4 * n.y); }));
      inst(g, post.geo(), metalMat, ms); mesh(g, rope.geo(), flat({ vertexColors: true })); };
    // leafy plant: arching fronds of real leaves
    K.plants = (g, list, pot = 0x3a2a1e) => { const b = new Bag(), r = rng(91); b.add(cyl(0.26, 0.2, 0.5, 14), M4(0, 0.25, 0), pot, 'auto'); b.add(cyl(0.23, 0.23, 0.02, 14), M4(0, 0.5, 0), 0x20140c);
      const leaf = sheet(1, 3, (u, v) => [(u - 0.5) * 0.062 * Math.sin(Math.PI * (0.1 + v * 0.88)), v * 0.34, -v * v * 0.1]);
      for (let i = 0; i < 17; i++) { const a = r() * 6.28, lean = 0.12 + r() * 0.75, L = 0.75 + r() * 0.7; for (let k = 2; k < 8; k++) { const t = k / 8, h = 0.5 + L * t * Math.cos(lean * t), d = L * t * Math.sin(lean * t); for (const s of [-1, 1]) b.add(leaf, M4(Math.sin(a) * d, h, Math.cos(a) * d, a + s * 1.15, 0.5 + r() * 0.5, 0, 0.8 + r() * 0.4), [0x2f6a2b, 0x3f8436, 0x245422, 0x57993f][Math.floor(r() * 4)], 0.65 + 0.45 * t); } }
      inst(g, b.geo(), flat({ vertexColors: true, side: THREE.DoubleSide }), list.map(([x, z, s = 1, y = 0]) => M4(x, y, z, x * 3 + z, 0, 0, s))); };
    // A low camera ends up behind chairs and tables. Every frame, drop the pieces that stand between it and the face.
    // sets: [{ at: [Matrix4], r: radius in metres, meshes: [InstancedMesh sharing that order] }]
    K.clearView = (g, sets) => {
      const cam = V(), none = new THREE.Matrix4().makeScale(0, 0, 0), FACE = 1.56, TOP = 1.45;
      const items = sets.map((s) => ({ ...s, off: s.at.map(() => false) }));
      return (camera) => {
        g.worldToLocal(cam.copy(camera.position));
        const L2 = cam.x * cam.x + cam.z * cam.z || 1;
        items.forEach((s) => { let dirty = false;
          s.at.forEach((m, i) => { const e = m.elements, t = Math.max(0, Math.min(1, (e[12] * cam.x + e[14] * cam.z) / L2)), d = Math.hypot(e[12] - cam.x * t, e[14] - cam.z * t);
            // height of the sight line at its lowest point over this piece; normal views pass above everything
            const y = FACE + (cam.y - FACE) * Math.min(1, t + s.r / Math.sqrt(L2)), off = y < TOP && t > 0.05 && d < s.r;
            if (off !== s.off[i]) { s.off[i] = off; dirty = true; s.meshes.forEach((q) => q.setMatrixAt(i, off ? none : m)); } });
          if (dirty) s.meshes.forEach((q) => { q.instanceMatrix.needsUpdate = true; }); });
      };
    };
    // dealer monitors: black screen backs on poles [x, z, ry, h, lit]
    K.monitors = (g, list, map) => { const b = new Bag(), s = new Bag(); list.forEach(([x, z, ry, h = 1.45]) => { const m = M4(x, 0, z, ry), at = (n) => m.clone().multiply(n);
      b.add(cyl(0.022, 0.022, h - 0.75, 8), at(M4(0, 0.75 + (h - 0.75) / 2, 0)), 0x19191c, 1); b.add(box(0.56, 0.37, 0.035), at(M4(0, h, 0.03)), 0x141416, 'auto'); b.add(box(0.2, 0.16, 0.04), at(M4(0, h - 0.04, -0.005)), 0x222226, 1); s.add(new THREE.PlaneGeometry(0.52, 0.33), at(M4(0, h, 0.049))); });
      mesh(g, b.geo(), flat({ vertexColors: true })); mesh(g, s.geo(), flat({ map })); };
    K.screenTex = (a, b, seed) => tex(256, 160, (x, W, H) => { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, W, H); const r = rng(seed); x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(18, 14, 150, 13); for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { x.fillStyle = `rgba(190,225,255,${0.35 + r() * 0.5})`; x.fillRect(18 + j * 118, 44 + i * 17, 40 + r() * 60, 7); } });
    return Object.assign(K, { THREE, V, lin, M4, rng, tex, flat, matcap, Bag, sheet, pad, cyl, box, inst, mesh, path, strip, shelf, tape, sample, brush, pile, add });
  }

  // ==========================================================================
  // LOTTE
  // ==========================================================================
  // Ribbons of the LOTTE carpet, traced from the unprojected photo. [x, y, width] in metres; repeat 5.4 x 3.6 m.
  // The photo shows about 60 % of a repeat (furniture hides the rest); strokes marked (*) fill the hidden part.
  const LOTTE_REPEAT = [5.4, 3.6];
  const LOTTE_RIBBONS = [
    ['b', [[2.5, 3.0, 0], [2.8, 3.1, 0.1], [3.1, 3.17, 0.11], [3.33, 3.35, 0.12], [3.47, 3.6, 0.1], [3.56, 4.0, 0.07], [3.54, 4.6, 0.08], [3.6, 4.97, 0.11], [3.78, 5.2, 0.17], [4.0, 5.42, 0.18], [4.18, 5.5, 0.16], [4.42, 5.45, 0.09], [4.7, 5.42, 0]]],
    ['b', [[2.6, 3.52, 0], [2.95, 3.42, 0.1], [3.3, 3.2, 0.1], [3.6, 3.0, 0.08], [3.76, 2.82, 0.08], [3.85, 2.58, 0.09], [3.97, 2.36, 0.1], [4.06, 2.12, 0.09], [4.15, 1.9, 0]]],
    ['b', [[4.0, 0.62, 0], [4.07, 0.32, 0.08], [4.23, 0.1, 0.11], [4.48, 0, 0.11], [4.83, -0.03, 0.08], [5.15, 0.12, 0]]],
    ['b', [[4.6, 1.99, 0], [4.83, 2.1, 0.1], [4.98, 2.28, 0.14], [5.2, 2.34, 0.14], [5.5, 2.32, 0.11], [5.9, 2.5, 0.12], [6.22, 2.9, 0.1], [6.4, 3.35, 0]]], // (*)
    ['b', [[0.62, 0.8, 0], [0.7, 0.58, 0.08], [0.9, 0.43, 0.11], [1.15, 0.38, 0.11], [1.5, 0.46, 0.09], [1.8, 0.75, 0]]],
    ['b', [[0.2, 0.28, 0], [0.2, 0.6, 0.1], [0.17, 1.0, 0.1], [0.25, 1.5, 0.12], [0.5, 1.98, 0.11], [0.9, 2.28, 0.14], [1.3, 2.25, 0.1], [1.62, 2.05, 0]]], // (*)
    ['r', [[4.18, 1.88, 0], [4.11, 1.7, 0.05], [4.0, 1.45, 0.13], [3.88, 1.1, 0.2], [3.87, 0.75, 0.2], [3.95, 0.35, 0.17], [4.08, 0.06, 0.12], [4.25, -0.13, 0.11], [4.48, -0.22, 0.13], [4.8, -0.35, 0.12], [5.1, -0.55, 0]]],
    ['r', [[2.3, 2.66, 0], [2.55, 2.75, 0.13], [2.8, 2.88, 0.1], [3.0, 2.74, 0.1], [3.2, 2.52, 0.09], [3.45, 2.55, 0.12], [3.65, 2.78, 0.13], [3.85, 2.83, 0.14], [4.05, 2.68, 0.12], [4.18, 2.4, 0.08], [4.28, 2.2, 0.1], [4.58, 2.08, 0.17], [4.86, 2.08, 0.12], [5.08, 2.15, 0.17], [5.2, 2.35, 0.11], [5.14, 2.68, 0.12], [5.05, 2.95, 0]]],
    ['r', [[1.9, 0.18, 0], [1.5, 0.02, 0.1], [1.1, 0.1, 0.12], [0.85, 0.25, 0.14], [0.65, 0.45, 0.18], [0.55, 0.75, 0.2], [0.53, 1.12, 0.18], [0.63, 1.5, 0.15], [0.85, 1.85, 0.12], [1.15, 2.12, 0.1], [1.38, 2.48, 0.08], [1.34, 2.95, 0]]],
    ['w', [[3.43, 1.06, 0.03], [3.3, 1.26, 0.08], [3.05, 1.47, 0.11], [2.6, 1.55, 0.2], [2.2, 1.51, 0.15], [1.98, 1.62, 0.13], [1.93, 1.87, 0.13], [2.0, 2.1, 0.13], [2.12, 2.36, 0.09]]],
    ['y', [[5.62, 2.5, 0.2], [5.42, 2.68, 0.2], [5.2, 2.83, 0.2], [4.98, 2.98, 0.2], [4.68, 3.1, 0.2], [4.38, 3.18, 0.2], [4.08, 3.36, 0.17], [3.78, 3.58, 0.17], [3.6, 3.9, 0.18], [3.45, 4.12, 0.2], [3.0, 4.28, 0.17], [2.6, 4.4, 0.18], [2.2, 4.55, 0.17], [1.85, 4.74, 0.15], [1.7, 5.0, 0.13], [1.65, 5.35, 0.15], [1.7, 5.64, 0.15], [1.95, 5.9, 0.15], [2.2, 6.0, 0.17], [2.6, 6.17, 0.21], [2.85, 6.22, 0.17], [3.02, 6.14, 0]]],
    ['y', [[5.62, 2.5, 0.2], [5.95, 2.25, 0.16], [6.15, 1.9, 0.1], [6.2, 1.6, 0]]], // (*)
    ['y', [[2.98, 2.52, 0], [3.25, 2.34, 0.1], [3.45, 2.3, 0.1], [3.6, 2.45, 0.08], [3.75, 2.54, 0.07], [3.9, 2.42, 0.06], [4.02, 2.38, 0]]],
    ['y', [[5.15, 1.95, 0], [5.02, 1.62, 0.17], [5.0, 1.38, 0.17], [5.12, 1.0, 0.14], [5.3, 0.7, 0.18], [5.55, 0.53, 0.2], [5.8, 0.32, 0.2], [5.98, 0.08, 0.17], [6.25, -0.07, 0.15], [6.65, -0.18, 0.12], [7.15, -0.55, 0]]],
    ['y', [[4.13, 2.27, 0], [4.23, 2.06, 0.1], [4.48, 1.92, 0.17], [4.78, 1.91, 0.22], [5.08, 1.95, 0.22], [5.5, 2.06, 0.18], [5.9, 2.3, 0.1], [6.2, 2.55, 0]]],
    ['w', [[2.3, 2.5, 0], [2.55, 2.7, 0.12], [2.75, 2.71, 0.21], [3.0, 2.45, 0.22], [3.2, 2.14, 0.2], [3.4, 1.98, 0.2], [3.6, 2.03, 0.17], [3.8, 2.14, 0.17], [3.95, 2.3, 0.18], [4.1, 2.38, 0.17], [4.27, 2.33, 0.05]]],
    ['w', [[4.27, 2.33, 0.05], [4.5, 2.36, 0.11], [4.8, 2.42, 0.2], [5.08, 2.42, 0.13], [5.4, 2.38, 0]]],
    ['w', [[4.41, 3.48, 0], [4.63, 3.52, 0.11], [4.98, 3.56, 0.13], [5.3, 3.6, 0.15], [5.65, 3.52, 0.11], [6.05, 3.3, 0]]],
    ['w', [[0.2, 2.95, 0], [0.45, 2.78, 0.15], [0.8, 2.86, 0.2], [1.15, 3.1, 0.17], [1.45, 3.15, 0.16], [1.75, 2.95, 0.1], [1.95, 2.72, 0]]], // (*)
    ['y', [[0.75, 3.3, 0], [1.0, 3.32, 0.12], [1.3, 3.38, 0.16], [1.7, 3.33, 0.15], [2.05, 3.1, 0.1], [2.3, 2.95, 0]]] // (*)
  ];
  const LOTTE_COLORS = { y: '#f4c92c', w: '#fbf7ee', r: '#cf2f3f', b: '#6670ab' };

  function buildLotte(THREE, opt) {
    const K = opt.kit, { V, lin, M4, rng, tex, flat, matcap, Bag, sheet, pad, cyl, box, inst, mesh, path, strip, shelf, tape, sample, brush, pile, add } = K;
    const g = new THREE.Group(), H = 4.7, B0 = 2.95, B1 = 4.5;
    const mirror = new THREE.Group(); mirror.scale.y = -1; g.add(mirror); // seen through the polished tiles only
    const rnd = rng(77), vc = flat({ vertexColors: true });
    const both = (m) => { const c = m.isInstancedMesh ? m.clone() : new THREE.Mesh(m.geometry, m.material); c.frustumCulled = false; c.renderOrder = m.renderOrder; mirror.add(c); return m; };

    const gold = matcap([['#fff6d2', 0], ['#e9c25e', 0.3], ['#a8741d', 0.55], ['#5a3608', 0.72], ['#d8a840', 1]], [[0.34, 0.28, 0.2, 'rgba(255,255,240,0.95)']]);
    const goldLeaf = matcap([['#f6cf62', 0], ['#d9a42c', 0.45], ['#a8700f', 1]], [[0.5, 0.35, 0.5, 'rgba(255,226,120,0.45)']]);
    const mirrorGold = matcap([['#fffdf4', 0], ['#fbf2dc', 0.3], ['#d9c49c', 0.41], ['#b59a68', 0.47], ['#f7e3a8', 0.5], ['#ffcf3a', 0.56], ['#c98a14', 0.62], ['#80551f', 0.72], ['#b7976a', 0.86], ['#efe1c2', 1]]);
    const cream = matcap([['#fffdf6', 0], ['#fbf1dc', 0.55], ['#cbb48c', 1]]);
    const leather = matcap([['#ffeccb', 0], ['#e6c897', 0.25], ['#cda874', 0.5], ['#a07a4a', 0.78], ['#6d4c2a', 1]], [[0.3, 0.36, 0.26, 'rgba(255,250,232,0.75)'], [0.66, 0.5, 0.2, 'rgba(255,238,205,0.35)'], [0.95, 0.5, 0.3, 'rgba(90,58,28,0.5)']]);

    // ---- carpet ----
    const carpet = tex(2048, 1024, (x, W, Hh) => {
      x.fillStyle = '#7a2d56'; x.fillRect(0, 0, W, Hh);
      const sx = W / LOTTE_REPEAT[0], sy = Hh / LOTTE_REPEAT[1];
      LOTTE_RIBBONS.forEach(([c, pts]) => { const S = sample(pts, 14).map(([a, b, w]) => [a, b, w * 1.0]);
        for (let i = -1; i <= 1; i++) for (let j = -2; j <= 1; j++) { const Q = S.map(([a, b, w]) => [a + i * LOTTE_REPEAT[0], b + j * LOTTE_REPEAT[1], w]); if (Q.every((q) => q[0] < -0.2 || q[0] > LOTTE_REPEAT[0] + 0.2 || q[1] < -0.2 || q[1] > LOTTE_REPEAT[1] + 0.2)) continue;
          brush(x, Q, sx, sy, 0, 1.16, 'rgba(46,12,34,0.45)'); brush(x, Q, sx, sy, 0, 1, LOTTE_COLORS[c]); } });
      pile(x, W, Hh, 11, 60000, 0.05);
    }, true);
    const AW = 0.935; // half width of the walkway: two 0.93 x 0.61 m tiles, as measured
    // floor light: warm pools, darker toward the walls
    const floorLight = (x, z) => 0.86 + 0.16 * Math.exp(-((x) ** 2 + (z + 4) ** 2) / 60) - 0.22 * Math.min(1, Math.max(0, Math.hypot(x, z + 1) - 9) / 6);
    const fb = new Bag(), quadFloor = (x0, x1, z0, z1, n, m) => { const s = sheet(n, m, (a, b) => [x0 + (x1 - x0) * a, 0, z1 + (z0 - z1) * b]); const p = s.attributes.position, u = s.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) + 1.67) / LOTTE_REPEAT[0], -(p.getZ(i) + 0.4) / LOTTE_REPEAT[1]); fb.add(s, null, 0xffffff, (v) => floorLight(v.x, v.z)); };
    const ZE = -13, ZS = 13.6;
    quadFloor(-16, -AW, ZE - 3, ZS, 10, 20); quadFloor(AW, 16, ZE - 3, ZS, 10, 20);
    mesh(g, fb.geo(), flat({ map: carpet, vertexColors: true }));
    // polished black-brown tiles: see-through over the mirrored room
    const tileTex = tex(512, 512, (x, W, Hh) => { const r = rng(9); x.fillStyle = '#21150c'; x.fillRect(0, 0, W, Hh);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { x.fillStyle = `rgba(${r() < 0.5 ? '120,84,50' : '10,6,4'},${0.1 + r() * 0.14})`; x.fillRect(i * W / 2, j * Hh / 3, W / 2, Hh / 3); }
      for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(190,150,100,${r() * 0.12})`; x.fillRect(r() * W, r() * Hh, 2, 1); }
      x.fillStyle = 'rgba(206,182,146,0.75)'; for (let i = 0; i < 2; i++) x.fillRect(i * W / 2 - 1.5, 0, 3, Hh); x.fillRect(W - 1.5, 0, 2, Hh); for (let j = 0; j < 3; j++) x.fillRect(0, j * Hh / 3 - 2, W, 4); }, true);
    const tg = sheet(1, 1, (a, b) => [-AW + 2 * AW * a, 0, ZS + (ZE - ZS) * b], (a, b) => [a, b * (ZS - ZE) / 1.83]);
    const tile = mesh(g, tg, flat({ map: tileTex, transparent: true, opacity: 0.63 })); tile.renderOrder = 0;
    const eb = new Bag(); for (const s of [-1, 1]) eb.add(box(0.022, 0.012, ZS - ZE), M4(s * AW, 0.004, (ZS + ZE) / 2), 0xe8d3a4, 1); mesh(g, eb.geo(), vc);

    // ---- room outline (photo: bar wall on the left, raised slot floor behind). Wider than the photo so that the 360° camera stays inside.
    const PL = path([[-7.6, -13.9], [-3.5, -14.3], [0, -14.1], [4, -14.4], [7.8, -13.8], [9.4, -10.6], [10.9, -7.2], [11.9, -3], [11.5, 1.2], [12, 5], [10.4, 9.6], [6.4, 12.3], [0, 12.9], [-6, 12.4], [-10.4, 9.6], [-12, 5], [-11.4, 1], [-10.9, -2.6], [-9.3, -6], [-8.9, -9.4], [-7.9, -12.2]].reverse(), true, 300);
    const near = (x, z) => { let k = 0, d = 1e9; PL.forEach((p, i) => { const q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < d) { d = q; k = i; } }); return k; };

    // ---- ceiling: warm white, curved light lines, gold recess with the glowing dome ----
    // The recess is an oval, longer along the walkway (unprojected photo: 7.7 x 10.6 m).
    const D1 = { x: 0.05, z: -4.0, s: 1, sx: 0.9, sz: 1.23 }, D2 = { x: 0.05, z: 7.0, s: 0.66, sx: 0.95, sz: 1.1 }; // D2 = our own second dome behind the photo's camera
    const LINES = [
      [[-3.2, 5.2], [-4.05, 3.43], [-4.71, 2.38], [-5.3, 0.9], [-5.89, -1.68], [-6.1, -4.15], [-5.6, -6.4], [-4.55, -8.5], [-2.7, -10.05], [-0.3, -10.6], [1.94, -10.1], [3.7, -9], [5.2, -7.2], [6.1, -4.4], [5.7, -1], [4.6, 2.2], [3.1, 5.2]],
      [[-2.2, 4.4], [-3.27, 3.01], [-3.7, 2.1], [-4.4, 1.1], [-5.4, 0.2], [-6.6, -0.35], [-8.4, -0.7]],
      [[-6.9, -9], [-4.82, -8.75], [-3.02, -9.24], [-1.45, -10.33], [-0.53, -11.94], [-0.3, -13.6]],
      [[-3.6, -12.4], [-0.04, -12.85], [1.79, -12.93], [4, -12.7], [6.4, -11.5]],
      [[4.4, -13.2], [4.5, -11.7], [5, -10.2], [6.6, -8.7], [8.8, -8.2]],
      [[2.2, 4.4], [3.5, 3], [4.4, 1.2], [5.8, 0.1], [8.6, -0.5]],
      [[-9.8, 3.8], [-6.4, 4.6], [-4.4, 6.6], [-3.6, 9], [-1.6, 10.7], [1.6, 10.8], [3.9, 9], [4.7, 6.6], [6.6, 4.6], [9.8, 3.8]]
    ];
    const CX = 16, ceilTex = tex(1024, 1024, (x, W) => { const P = (a) => (a / (2 * CX) + 0.5) * W, k = W / (2 * CX);
      x.fillStyle = '#eedcc0'; x.fillRect(0, 0, W, W);
      let q = x.createRadialGradient(P(-7), P(1), 0, P(-7), P(1), 9 * k); q.addColorStop(0, 'rgba(255,214,150,0.55)'); q.addColorStop(1, 'rgba(255,214,150,0)'); x.fillStyle = q; x.fillRect(0, 0, W, W);
      for (const d of [D1, D2]) { q = x.createRadialGradient(P(d.x), P(d.z), 4.2 * d.s * k, P(d.x), P(d.z), 7.2 * d.s * k); q.addColorStop(0, 'rgba(226,188,120,0.55)'); q.addColorStop(1, 'rgba(240,220,190,0)'); x.fillStyle = q; x.fillRect(0, 0, W, W); }
      x.lineCap = 'round'; for (const [w, a] of [[0.95, 0.12], [0.6, 0.2], [0.34, 0.35]]) { x.strokeStyle = `rgba(255,252,240,${a})`; x.lineWidth = w * k; LINES.forEach((L) => { const S = sample(L.map(([a0, b0]) => [a0, b0, 1]), 8); x.beginPath(); S.forEach(([a0, b0], i) => (i ? x.lineTo(P(a0), P(b0)) : x.moveTo(P(a0), P(b0)))); x.stroke(); }); }
    });
    const cs = new THREE.Shape(PL.map((p) => new THREE.Vector2(p.x, p.z)));
    [D1, D2].forEach((d) => { const h = new THREE.Path(); h.absellipse(d.x, d.z, 4.3 * d.s * d.sx, 4.3 * d.s * d.sz, 0, Math.PI * 2, true); cs.holes.push(h); });
    const cg = new THREE.ShapeGeometry(cs, 48); cg.rotateX(Math.PI / 2); { const p = cg.attributes.position, u = cg.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / (2 * CX) + 0.5, 0.5 - p.getZ(i) / (2 * CX)); cg.translate(0, H, 0); }
    both(mesh(g, cg, flat({ map: ceilTex, side: THREE.DoubleSide })));
    const lb = new Bag(); LINES.forEach((L) => lb.add(tape(L, 0.13, H - 0.006, false, false, 70), null, 0xffffff, 1)); both(mesh(g, lb.geo(), flat({ vertexColors: true, side: THREE.DoubleSide })));

    // dome assembly: gold recess wall, floating white ring with a cove behind it, ribbed gold bowl
    const leafTex = tex(1024, 512, (x, W, Hh) => { const r = rng(21); x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, Hh); // brushed gold leaf squares
      for (let i = 0; i < 26; i++) for (let j = 0; j < 6; j++) { x.fillStyle = `rgba(${r() < 0.5 ? '120,70,10' : '255,240,170'},${r() * 0.07})`; x.fillRect(i * W / 26 + r() * 9, j * Hh / 6 + r() * 9, W / 26, Hh / 6); }
      for (let i = 0; i < 5200; i++) { x.strokeStyle = `rgba(${r() < 0.6 ? '110,62,6' : '255,246,190'},${0.04 + r() * 0.09})`; x.lineWidth = 0.7 + r() * 1.6; const a = r() * W, b = r() * Hh, t = 0.5 + r() * 0.8, l = 8 + r() * 34; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(t) * l, b + Math.sin(t) * l * 0.6); x.stroke(); } }, true);
    const goldWall = flat({ map: leafTex, vertexColors: true, side: THREE.DoubleSide }), domeGroup = new THREE.Group(), NS = 96;
    { const wall = new Bag(), white = new Bag(), glow = new Bag(), rib = new Bag(), T = (u) => u * Math.PI * 2;
      const rev = (prof, nv) => sheet(NS, nv, (u, v) => { const [r, y] = prof(v); return [Math.cos(T(u)) * r, y, Math.sin(T(u)) * r]; }, (u, v) => [u * 6, v]);
      const grad = (stops) => { const c = stops.map(([p, h]) => [p, lin(h)]); return (t) => { let i = 0; while (i < c.length - 2 && t > c[i + 1][0]) i++; const k = Math.min(1, Math.max(0, (t - c[i][0]) / (c[i + 1][0] - c[i][0]))); return c[i][1].clone().lerp(c[i + 1][1], k); }; };
      const paint = (geo, fn) => { const p = geo.attributes.position, a = []; for (let i = 0; i < p.count; i++) { const c = fn(p.getX(i), p.getY(i), p.getZ(i)); a.push(c.r, c.g, c.b); } geo.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); return geo; };
      // recess wall: darker gold at the rim, burning bright where the cove light hits it
      const wg = grad([[0, 0xa86f14], [0.35, 0xcb962c], [0.7, 0xeabf55], [1, 0xfff0ae]]);
      wall.add(paint(rev((v) => [4.3 - 0.42 * v, H + 1.15 * v], 6), (x, y, z) => { const a = Math.atan2(z, x); return wg((y - H) / 1.15).multiplyScalar(0.9 + 0.12 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 7)); }));
      white.add(rev((v) => [4.36 - 0.06 * v, H - 0.02 + 0.03 * v], 1), null, 0x9a6d1e, 1); // rim bead
      glow.add(rev((v) => [3.9 - 1.6 * v, H + 1.16], 1), null, 0xfff3c4, 1);                                     // lit cavity above the ring
      const ringY = 5.5, rg = grad([[0, 0xfff4d6], [0.12, 0xe6d2b4], [0.6, 0xd6bf9f], [1, 0xf6dfa6]]);
      white.add(paint(rev((v) => [2.97 - 0.94 * v, ringY], 6), (x, y, z) => rg((2.97 - Math.hypot(x, z)) / 0.94)));
      white.add(rev((v) => [2.97, ringY + 0.16 * v], 1), null, 0xfff6dc, 1); glow.add(rev((v) => [2.03 + 0.05 * v, ringY + 0.1 * v], 1), null, 0xfffbe6, 1);
      const R = 2.08, DH = 1.35, y0 = ringY + 0.1, dg = grad([[0, 0xffffe0], [0.1, 0xffef7a], [0.28, 0xf3c62f], [0.6, 0xe6b021], [0.86, 0xf6cf45], [1, 0xffee9a]]);
      wall.add(paint(rev((v) => { const t = v * Math.PI / 2 * 0.86; return [R * Math.cos(t), y0 + DH * Math.sin(t)]; }, 12), (x, y) => dg((y - y0) / DH)));
      const topR = R * Math.cos(Math.PI / 2 * 0.86), topY = y0 + DH * Math.sin(Math.PI / 2 * 0.86); const oc = new THREE.CircleGeometry(topR, 32); oc.rotateX(Math.PI / 2); glow.add(oc, M4(0, topY, 0), 0xfffbe0, 1);
      const at = (t, a) => V(Math.cos(a) * (R - 0.02) * Math.cos(t), y0 + (DH - 0.02) * Math.sin(t), Math.sin(a) * (R - 0.02) * Math.cos(t)), bulbs = [];
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; rib.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.3, 0.6, 0.95, 1.33].map((t) => at(t, a))), 10, 0.011, 4), null, 0xfff2a0, 1); [0.33, 0.62, 0.92].forEach((t) => bulbs.push([at(t, a), 0.024])); }
      [0.33, 0.62, 0.92, 1.3].forEach((t) => { const tr = new THREE.TorusGeometry((R - 0.02) * Math.cos(t), 0.011, 4, 48); rib.add(tr, M4(0, y0 + (DH - 0.02) * Math.sin(t), 0, 0, Math.PI / 2), 0xfff2a0, 1); });
      const bs = new THREE.SphereGeometry(1, 6, 4); bulbs.forEach(([p, r]) => rib.add(bs, M4(p.x, p.y, p.z, 0, 0, 0, r), 0xffffff, 1));
      const two = flat({ vertexColors: true, side: THREE.DoubleSide });
      const parts = [[wall.geo(), goldWall], [white.geo(), two], [glow.geo(), two], [rib.geo(), vc]];
      [D1, D2].forEach((d) => { const q = new THREE.Group(); parts.forEach(([a, m]) => q.add(new THREE.Mesh(a, m))); q.position.set(d.x, H * (1 - d.s), d.z); q.scale.set(d.s * d.sx, d.s, d.s * d.sz); domeGroup.add(q); });
      g.add(domeGroup); mirror.add(domeGroup.clone());
      { const q = new THREE.PlaneGeometry(1, 1); q.rotateX(Math.PI / 2); inst(g, q, add({ color: lin(0xffc23a), opacity: 0.5 }), [D1, D2].map((d) => M4(d.x, H + 0.78 * d.s, d.z, 0, 0, 0, 6.2 * d.s * d.sx, 1, 6.2 * d.s * d.sz))).renderOrder = 2; } // bloom of the bowl
      // small accent lights on the recess wall
      const acc = []; [D1, D2].forEach((d) => { for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + 0.2; acc.push([d.x + Math.cos(a) * 4.1 * d.s * d.sx, H + 0.45 * d.s, d.z + Math.sin(a) * 4.1 * d.s * d.sz, 0.05]); } }); K.spots(g, acc, 0xfffbe8, 0xffc860, 4); }

    // downlights, air diffusers and cameras scattered between the lines (never inside a dome)
    { const sp = [], cam = [], dif = new Bag(), rr = rng(5); let tries = 0;
      while (sp.length < 150 && tries++ < 4000) { const x = (rr() - 0.5) * 22, z = -13.4 + rr() * 26; if (Math.hypot(x, z + 0.5) > 11 && Math.abs(x) > 6) continue; if ([D1, D2].some((d) => Math.hypot((x - d.x) / d.sx, (z - d.z) / d.sz) < 4.65 * d.s)) continue; if (sp.some((q) => Math.hypot(q[0] - x, q[2] - z) < 0.75)) continue; sp.push([x, H, z, 0.042]); if (sp.length % 4 === 0) cam.push([x + 0.42, H, z + 0.2]); if (sp.length % 6 === 0) for (const r of [0.07, 0.13, 0.19]) dif.add(new THREE.TorusGeometry(r, 0.016, 4, 20), M4(x - 0.4, H - 0.012, z - 0.3, 0, Math.PI / 2), 0xb29a7c, 1); }
      K.spots(g, sp, 0xfffaf0, 0xffe2b0, 3.2, 0.35); K.cams(g, cam); mesh(g, dif.geo(), vc); mirror.add(...g.children.slice(-5, -3).map((m) => { const c = m.clone(); return c; })); }

    // ---- wavy relief band: bronze trims, lit cream backing, grid of teardrop petals ----
    { const tr = new Bag(), n = PL.length - 1, bz = (y0, y1) => (v) => 0.75 + 0.45 * (v.y - y0) / (y1 - y0);
      tr.add(strip(PL, B1, H, 0.05), null, 0x5b4022, bz(B1, H)); tr.add(shelf(PL, B1, 0, 0.05, false), null, 0x3a2814, 1);
      tr.add(strip(PL, B0 - 0.24, B0, 0.05, 0, n, 1), null, 0x8a6a3c, bz(B0 - 0.24, B0)); tr.add(shelf(PL, B0, 0, 0.05, true), null, 0xe9cf96, 1);
      tr.add(strip(PL, B0, B1, 0, 0, n, 4), null, 0xfff3d6, (v) => 0.78 + 0.22 * Math.pow((v.y - B0) / (B1 - B0), 1.5));
      // soffit behind the lower trim and the recessed wall below it
      tr.add(shelf(PL, B0 - 0.24, 0.05, -1.3, false), null, 0xf6ecdc, 1);
      both(mesh(g, tr.geo(), flat({ vertexColors: true, side: THREE.DoubleSide })));
      // petal: teardrop with its tip in the cell corner, domed like the mirror pieces in the photo
      const petal = (() => { const b = new Bag(), N = 11, out = [], c = 0.565, r = 0.4; out.push([0.04, 0.04]); for (let i = 0; i <= N; i++) { const ang = Math.PI / 4 - (Math.PI / 2 + 0.42) + i / N * (Math.PI + 0.84); out.push([c + Math.cos(ang) * r, c + Math.sin(ang) * r]); }
        const m = out.length, q = (k, h) => (i) => { const o = out[i % m]; return [0.5 + (o[0] - 0.5) * k + (1 - k) * 0.04, 0.5 + (o[1] - 0.5) * k + (1 - k) * 0.04, h]; }, rings = [q(1, 0.035), q(0.72, 0.075), q(0.02, 0.092)];
        b.add(sheet(m, 2, (u, v) => rings[Math.round(v * 2)](Math.round(u * m)))); return b.geo(); })();
      const plate = (() => { const b = new Bag(); b.add(sheet(3, 3, (u, v) => [0.03 + u * 0.94, 0.03 + v * 0.94, 0.012 + 0.03 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI) + 0.03 * (u - 0.5) * (v - 0.2)])); return b.geo(); })();
      const mg = [], mc = [], cg2 = [], pg = [], gridB = new Bag(), L = PL.length2, CH = (B1 - B0) / 2, cols = Math.round(L / CH), cw = L / cols, r = rng(123);
      const at = (s) => { const f = (((s / L) % 1) + 1) % 1 * n, i = Math.floor(f), t = f - i, a = PL[i], b = PL[Math.min(n, i + 1)]; return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, nx: a.nx + (b.nx - a.nx) * t, nz: a.nz + (b.nz - a.nz) * t }; };
      const cell = (s, y, w, h, corner, kind) => { const p = at(s + w / 2), ry = Math.atan2(p.nx, p.nz); const base = M4(p.x + p.nx * 0.012, y + h / 2, p.z + p.nz * 0.012, ry), inner = new THREE.Matrix4().makeRotationZ(corner * Math.PI / 2).multiply(M4(-0.5, -0.5, 0)), sc = new THREE.Matrix4().makeScale(corner % 2 ? w : w, h, Math.min(w, h) * 1.05);
        const tilt = M4(0, 0, 0, (r() - 0.5) * 0.36, (r() - 0.5) * 0.7); const m = base.clone().multiply(tilt).multiply(sc).multiply(inner);
        if (kind === 0) { mg.push(m); } else if (kind === 1) { pg.push(base.clone().multiply(tilt).multiply(sc).multiply(M4(-0.5, -0.5, 0))); cg2.push(m); } else mc.push(m);
        gridB.add(new THREE.PlaneGeometry(0.014, h), M4(at(s).x + at(s).nx * 0.022, y + h / 2, at(s).z + at(s).nz * 0.022, ry), 0xc79a45, 1); gridB.add(new THREE.PlaneGeometry(w, 0.014), base.clone().multiply(M4(0, -h / 2, 0.01)), 0xc79a45, 1); };
      for (let i = 0; i < cols; i++) for (let j = 0; j < 2; j++) { const s = i * cw, y = B0 + j * CH, q = r();
        // petals of neighbouring big cells meet tip to tip like the four-leaf flowers of the photo
        if (q < 0.42) cell(s, y, cw, CH, (i % 2 ? (j ? 0 : 3) : (j ? 1 : 2)), r() < 0.62 ? 0 : 1);
        else if (q < 0.86) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { if (r() < 0.16) { for (let a2 = 0; a2 < 2; a2++) for (let b2 = 0; b2 < 2; b2++) cell(s + (a + a2 / 2) * cw / 2, y + (b + b2 / 2) * CH / 2, cw / 4, CH / 4, a2 ? (b2 ? 0 : 3) : (b2 ? 1 : 2), 0); } else cell(s + a * cw / 2, y + b * CH / 2, cw / 2, CH / 2, a ? (b ? 0 : 3) : (b ? 1 : 2), r() < 0.7 ? 0 : 1); }
        else { cell(s, y, cw / 2, CH, r() < 0.5 ? 1 : 2, r() < 0.5 ? 0 : 1); cell(s + cw / 2, y, cw / 2, CH, r() < 0.5 ? 0 : 3, r() < 0.5 ? 1 : 0); } }
      const tint = [0xffffff, 0xfff4dc, 0xf6e2b4, 0xffe08a, 0xc79f62, 0xe9d2a0].map(lin), tints = (a) => a.map(() => tint[Math.floor(r() * tint.length)]);
      inst(g, petal, mirrorGold, mg, tints(mg)); inst(g, petal, cream, cg2); inst(g, plate, mirrorGold, pg, tints(pg));
      // only the stretch that can show up in the walkway is mirrored (both ends of the aisle)
      const ends = (a) => a.filter((m) => Math.abs(m.elements[12]) < 5.5), mir = (geo, a) => { const e = ends(a); inst(mirror, geo, mirrorGold, e, tints(e)); }; mir(petal, mg); mir(plate, pg); inst(mirror, petal, cream, ends(cg2)); mesh(g, gridB.geo(), vc);
      // light wash along the top of the band
      const washT = tex(8, 64, (x) => { const q = x.createLinearGradient(0, 0, 0, 64); q.addColorStop(0, '#ffe9a8'); q.addColorStop(0.25, '#8a6a30'); q.addColorStop(1, '#000'); x.fillStyle = q; x.fillRect(0, 0, 8, 64); });
      mesh(g, strip(PL, B1 - 0.6, B1, 0.13), add({ map: washT, side: THREE.DoubleSide, opacity: 0.55 })).renderOrder = 2; }

    // ---- lower walls: cream stone panels with joints, bronze reveal, skirting. Open at the back (raised floor). ----
    { const W0 = near(-7.6, -13.9), W1 = near(7.8, -13.8), n = PL.length - 1, wb = new Bag(), seg = (a, b) => { wb.add(strip(PL, 0, B0 - 0.24, -1.3, a, b, 3, 1 / 2.2), null, 0xffffff, (v) => 0.66 + 0.27 * Math.min(1, v.y / 1.6)); };
      const back = [Math.min(W0, W1), Math.max(W0, W1)]; if (back[1] - back[0] < n / 2) { seg(0, back[0]); seg(back[1], n); } else seg(back[0], back[1]);
      const wt = tex(512, 512, (x, W, Hh) => { x.fillStyle = '#f1e4cd'; x.fillRect(0, 0, W, Hh); const r = rng(4); for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,250,238' : '190,160,120'},${r() * 0.1})`; x.fillRect(0, r() * Hh, W, 2 + r() * 12); } x.fillStyle = '#8f7450'; x.fillRect(0, 0, 3, Hh); x.fillStyle = '#b9924e'; x.fillRect(0, Hh * 0.3, W, 7); x.fillStyle = '#6d4c22'; x.fillRect(0, Hh * 0.3 + 7, W, 5); x.fillStyle = '#4a3320'; x.fillRect(0, Hh - 18, W, 18); }, true);
      wt.wrapT = THREE.ClampToEdgeWrapping; both(mesh(g, wb.geo(), flat({ map: wt, vertexColors: true, side: THREE.DoubleSide }))); }

    const onWall = (k, off = -1.28) => { const p = PL[k]; return M4(p.x + p.nx * off, 0, p.z + p.nz * off, Math.atan2(p.nx, p.nz)); };
    const wallBag = new Bag(), wallGlow = new Bag();
    // ---- bar (left wall): black mirror fascia with hammered gold, violet light line, white rounded shelves, bottles, counter ----
    { const m = onWall(near(-9.3, -6), -0.55), at = (n) => m.clone().multiply(n), W = 7.2, b = new Bag(), glowB = new Bag();
      b.add(box(W, B0 - 0.24, 0.05), at(M4(0, (B0 - 0.24) / 2, -0.55)), 0x15100c, 1); b.add(box(0.5, B0 - 0.26, 0.7), at(M4(-W / 2, (B0 - 0.26) / 2, -0.2)), 0x1a130d, 'auto'); b.add(box(0.5, B0 - 0.26, 0.7), at(M4(W / 2, (B0 - 0.26) / 2, -0.2)), 0x1a130d, 'auto');
      const ham = tex(1024, 128, (x, w, h) => { const r = rng(14); x.fillStyle = '#1d130a'; x.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { const px = w * 0.2 + r() * w * 0.62, py = r() * h, q = x.createLinearGradient(px, py - 12, px, py + 12); q.addColorStop(0, 'rgba(20,12,4,0.9)'); q.addColorStop(0.45, 'rgba(214,168,72,0.9)'); q.addColorStop(0.6, 'rgba(255,240,180,0.95)'); q.addColorStop(1, 'rgba(50,30,10,0.85)'); x.fillStyle = q; x.beginPath(); x.ellipse(px, py, 10 + r() * 26, 4 + r() * 11, r() * 0.8 - 0.4, 0, 7); x.fill(); }
        x.font = '900 74px Inter, Arial, sans-serif'; x.textBaseline = 'middle'; x.shadowColor = '#fff'; x.shadowBlur = 16; x.fillStyle = '#fff'; x.fillText('BAR', 34, h * 0.52); });
      const f = new Bag(); f.add(new THREE.PlaneGeometry(W + 0.5, 0.72), at(M4(0, 2.33, 0.16))); mesh(g, f.geo(), flat({ map: ham }));
      b.add(box(W + 0.5, 0.05, 0.3), at(M4(0, 1.95, 0.02)), 0x120c08, 1); glowB.add(box(W, 0.03, 0.04), at(M4(0, 1.93, 0.17)), 0xa676ff, 1);
      b.add(box(W - 0.6, 1.0, 0.02), at(M4(0, 1.42, -0.5)), 0x5a4a66, 1);
      const rr = (w, h, r) => { const s = new THREE.Shape(), a = w / 2, c = h / 2; s.moveTo(-a + r, -c); s.lineTo(a - r, -c); s.quadraticCurveTo(a, -c, a, -c + r); s.lineTo(a, c - r); s.quadraticCurveTo(a, c, a - r, c); s.lineTo(-a + r, c); s.quadraticCurveTo(-a, c, -a, c - r); s.lineTo(-a, -c + r); s.quadraticCurveTo(-a, -c, -a + r, -c); return s; };
      const bottle = new Bag(); bottle.add(cyl(0.036, 0.036, 0.15, 8), M4(0, 0.075, 0), 0xffffff, 1); bottle.add(cyl(0.013, 0.034, 0.05, 8), M4(0, 0.175, 0), 0xffffff, 1); bottle.add(cyl(0.013, 0.013, 0.07, 6), M4(0, 0.23, 0), 0x3a2010, 1); const bg = bottle.geo(), bm = [], bc = [];
      for (let q = 0; q < 2; q++) for (let i = 0; i < 4; i++) { const cx = -2.35 + i * 1.57, cy = 1.68 - q * 0.44, s = rr(1.5, 0.38, 0.09); s.holes.push(new THREE.Path(rr(1.4, 0.28, 0.07).getPoints(6))); const e = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false, curveSegments: 5 }); b.add(e, at(M4(cx, cy, -0.48)), 0x2a2028, 1); glowB.add(box(1.42, 0.3, 0.01), at(M4(cx, cy, -0.475)), 0xf4ecff, (v) => 0.8 + 0.2 * Math.min(1, Math.max(0, (v.y - cy) / 0.14 + 0.5)));
        for (let k = 0; k < 9; k++) { bm.push(at(M4(cx - 0.58 + k * 0.145, cy - 0.14, -0.36, 0, 0, 0, 0.92))); bc.push(lin([0xb4561c, 0xd98a2a, 0x7a2f14, 0xe2b04a, 0x2f5a34][Math.floor(rnd() * 5)])); } }
      inst(g, bg, flat({ vertexColors: true }), bm, bc);
      b.add(box(W - 0.4, 1.02, 0.5), at(M4(0, 0.51, 0.75)), 0x2a1b12, 'auto'); b.add(box(W - 0.2, 0.06, 0.64), at(M4(0, 1.05, 0.75)), 0xf3ead9, 1); glowB.add(box(W - 0.4, 0.03, 0.02), at(M4(0, 0.98, 1.02)), 0xb78bff, 1);
      for (let i = 0; i < 7; i++) { const X = -2.7 + i * 0.9; b.add(cyl(0.17, 0.15, 0.09, 12), at(M4(X, 0.74, 1.4)), 0xb8925e, 'auto'); b.add(cyl(0.022, 0.022, 0.7, 6), at(M4(X, 0.36, 1.4)), 0xd0a44c, 1); b.add(cyl(0.17, 0.19, 0.03, 12), at(M4(X, 0.015, 1.4)), 0xd0a44c, 0.8); }
      both(mesh(g, b.geo(), vc)); both(mesh(g, glowB.geo(), vc)); inst(g, new THREE.PlaneGeometry(1, 1), add({ color: lin(0x7a4fd0), opacity: 0.3 }), [at(M4(0, 1.45, 0.2, 0, 0, 0, W * 1.3, 2.4, 1))]).renderOrder = 2; }

    // glass doors + framed panels along the other walls (interpretation; the photo shows only the left door)
    { const door = (k, w, lit) => { const m = onWall(k, -1.2), at = (n) => m.clone().multiply(n); wallBag.add(box(w + 0.3, 2.45, 0.08), at(M4(0, 1.22, 0)), 0x4a3524, 1); const N = Math.round(w / 0.95); for (let i = 0; i < N; i++) { const X = -w / 2 + (i + 0.5) * w / N; wallGlow.add(new THREE.PlaneGeometry(w / N - 0.09, 2.2), at(M4(X, 1.16, 0.045)), lit, (v) => 0.72 + 0.28 * Math.min(1, v.y / 2)); wallBag.add(cyl(0.018, 0.018, 0.8, 6), at(M4(X + (i % 2 ? -1 : 1) * (w / N / 2 - 0.12), 1.15, 0.1)), 0xe6c273, 1); } };
      door(near(-11.6, 2.4), 2.8, 0xdfe6e4); door(near(0, 12.9), 5.6, 0xe9e2cf); door(near(11.6, 2), 2.8, 0xf4e2b8);
      // gold fins with warm light between the doors
      for (const [x, z] of [[-11.6, 6.6], [-8.4, 11.2], [8.4, 11.2], [11.6, 6.6], [11.9, -2.6]]) { const m = onWall(near(x, z), -1.22), at = (n) => m.clone().multiply(n); wallGlow.add(new THREE.PlaneGeometry(2.1, 2.3), at(M4(0, 1.3, 0.01)), 0xffe2a0, (v) => 0.6 + 0.4 * Math.abs(v.y - 1.3) / 1.2); for (let i = 0; i < 10; i++) wallBag.add(box(0.07, 2.4, 0.12), at(M4(-1 + i * 0.222, 1.3, 0.07)), 0xc79c4e, (v) => 0.55 + 0.45 * Math.abs(v.y - 1.3) / 1.2); } }
    both(mesh(g, wallBag.geo(), vc)); both(mesh(g, wallGlow.geo(), flat({ vertexColors: true })));

    // ---- back: stairs, frosted glass walls, raised slot floor under a dark oval ceiling ----
    const FL = 1.02;
    { const b = new Bag(), sx0 = -2.1, sx1 = 1.9, N = 6; for (let i = 0; i < N; i++) { b.add(box(sx1 - sx0, FL / N * (i + 1), 0.34), M4((sx0 + sx1) / 2, FL / N * (i + 1) / 2, -13.0 - i * 0.34), 0xf3e7d2, (v, n) => (n.y > 0.5 ? 1 : 0.8)); b.add(box(sx1 - sx0, 0.012, 0.03), M4((sx0 + sx1) / 2, FL / N * (i + 1) + 0.004, -12.86 - i * 0.34), 0xd0a860, 1); }
      const glassT = tex(256, 128, (x, W, Hh) => { const q = x.createLinearGradient(0, 0, 0, Hh); q.addColorStop(0, '#e9e2d6'); q.addColorStop(0.5, '#cfc8bd'); q.addColorStop(1, '#efe6d6'); x.fillStyle = q; x.fillRect(0, 0, W, Hh); const r = rng(8); for (let i = 0; i < 26; i++) { const a = r() * W, w = 8 + r() * 30, k = x.createLinearGradient(a, 0, a + w, 0), c = ['255,255,255', '190,170,235', '255,226,160', '150,130,120'][i % 4]; k.addColorStop(0, `rgba(${c},0)`); k.addColorStop(0.5, `rgba(${c},0.16)`); k.addColorStop(1, `rgba(${c},0)`); x.fillStyle = k; x.fillRect(a, 0, w, Hh); } x.fillStyle = 'rgba(120,110,100,0.7)'; x.fillRect(0, 0, 2, Hh); });
      const gb = new Bag(); for (const [a, c] of [[-8.6, sx0], [sx1, 9]]) { const w = c - a, n = Math.round(w / 1.4); for (let i = 0; i < n; i++) gb.add(new THREE.PlaneGeometry(w / n - 0.02, 0.98), M4(a + (i + 0.5) * w / n, FL + 0.42, -13.05)); b.add(box(w, FL, 0.1), M4((a + c) / 2, FL / 2, -13.12), 0xe9dcc6, 'auto'); b.add(box(w, 0.04, 0.07), M4((a + c) / 2, FL + 0.93, -13.05), 0xf6efe2, 1); }
      for (const X of [sx0, sx1]) { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0, 0.95); s.lineTo(2.1, FL + 0.93); s.lineTo(2.1, 0); const e = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }); b.add(e, M4(X + 0.025, 0, -12.8, Math.PI / 2), 0xe4dccf, 'auto'); }
      both(mesh(g, gb.geo(), flat({ map: glassT, side: THREE.DoubleSide })));
      // raised floor (same carpet), dark ceiling with stars, back wall
      const rf = sheet(6, 4, (u, v) => [-13 + 26 * u, FL, -13.1 - 9.4 * v]); { const p = rf.attributes.position, u = rf.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 5.4, -p.getZ(i) / 3.6); } const rfb = new Bag(); rfb.add(rf, null, 0xffffff, 0.8); mesh(g, rfb.geo(), flat({ map: carpet, vertexColors: true }));
      b.add(sheet(1, 1, (u, v) => [-13 + 26 * u, B0 - 0.24 + 0.6, -22.6 + 7.9 * v]), null, 0xf1e5d2, 1); const ov = new THREE.CircleGeometry(1, 40); ov.rotateX(Math.PI / 2); b.add(ov, M4(1.2, B0 + 0.34, -18, 0, 0, 0, 6.2, 1, 2.9), 0x141019, 1); b.add(new THREE.TorusGeometry(1, 0.02, 5, 48), M4(1.2, B0 + 0.33, -18, 0, Math.PI / 2, 0, 6.2, 2.9, 1), 0xc9a15a, 1);
      b.add(sheet(1, 1, (u, v) => [-13 + 26 * u, FL + 2.7 * v, -22.4]), null, 0x6d5644, (v) => 0.55 + 0.25 * v.y / 3); for (const s of [-1, 1]) b.add(box(0.1, 3.4, 9), M4(s * 12, 1.7, -18), 0xe8d9c0, 0.8);
      both(mesh(g, b.geo(), flat({ vertexColors: true, side: THREE.DoubleSide })));
      const st = []; for (let i = 0; i < 46; i++) { const a = rnd() * 6.28, q = Math.sqrt(rnd()) * 0.92; st.push([1.2 + Math.cos(a) * q * 6.2, B0 + 0.33, -18 + Math.sin(a) * q * 2.9, 0.026]); } for (let i = 0; i < 12; i++) st.push([-9 + i * 1.7, B0 + 0.35, -15.0 - (i % 2) * 0.3, 0.04]); K.spots(g, st, 0xffffff, 0xc8a0ff, 5); }
    { const s = []; for (let i = 0; i < 4; i++) s.push([-5.6 + i * 0.78, -14.6, 0.12, i % 4 === 1 ? 2 : i % 4, FL]); for (let i = 0; i < 12; i++) s.push([-9.6 + i * 0.8, -21.7, 0, (i * 3) % 4, FL]); for (let i = 0; i < 9; i++) s.push([3.2 + i * 0.8, -21.7, 0, (i * 3 + 1) % 4, FL]); for (let i = 0; i < 5; i++) s.push([-1.6 + i * 0.78, -18.2, 0, i % 4, FL]); for (let i = 0; i < 5; i++) s.push([4.4 + i * 0.78, -17.2, 0, (i + 2) % 4, FL]);
      // slot rows along the front half (interpretation)
      for (const [a, b, n] of [[[-7.4, 11.9], [-4, 12.7], 5], [[4, 12.7], [7.4, 11.9], 5]]) for (let i = 0; i < n; i++) { const t = i / (n - 1), x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; s.push([x, z, Math.PI - 0.03 * x, (i * 3) % 4]); }
      K.slots(g, s, K.slotTex()); }

    // ---- furniture ----
    const DT = { shape: 'D', A: 1.28, B: 1.0, felt: '#2fae96', accent: '#e8d070', rim: 0x5a3a26, wood: 0x3a2417, pad: 0.085 }, OT = { shape: 'O', A: 1.62, B: 0.86, felt: '#2fb59a', accent: '#f0d878', rim: 0x5a3a26, wood: 0x3a2417, pad: 0.085 };
    // [x, z, ry, type]: columns measured from the photo; z > 0 ones in front are ours except the first two
    const TABLES = [[-2.85, 2.7, 0.7, 'D'], [-3.0, -1.3, 1.25, 'D'], [-2.9, -4.9, 1.45, 'D'], [-2.9, -8.4, 1.5, 'D'], [-6.4, 2.2, 0.9, 'D'], [-6.4, -1.9, 1.3, 'D'], [-6.1, -5.8, 1.45, 'D'], [-5.9, -9.8, 1.5, 'D'], [4.5, 2.2, -1.75, 'O'], [3.4, -2.2, -1.57, 'O'], [3.3, -6.3, -1.57, 'O'], [3.4, -10.2, -1.5, 'D'], [7.9, -0.4, -1.4, 'D'], [7.1, -4.2, -1.45, 'D'], [6.7, -8.3, -1.5, 'D'], [6.3, 6.6, -2.2, 'D'], [-5.1, 6.4, 2.2, 'D'], [8.9, 3.6, -1.7, 'D'], [-8.8, 6.6, 1.9, 'D']];
    const tm = { D: [], O: [] }, seats = [], shadows = [], mons = [], nearSeat = [];
    TABLES.forEach(([x, z, ry, t]) => { const o = t === 'D' ? DT : OT, m = M4(x, 0, z, ry); tm[t].push(m); shadows.push([x, z, o.A * 3.1, o.B * 3.4, ry]);
      K.seats(o, t === 'D' ? 5 : 7).forEach(([a, b, r2]) => { const c = m.clone().multiply(M4(a, 0, b, r2 + (rnd() - 0.5) * 0.4)); seats.push(c); const e = c.elements; shadows.push([e[12], e[14], 0.95, 0.95, 0]); if (Math.abs(e[12]) < 3.6) nearSeat.push(c); });
      const p = V(o.A * 0.75, 0, t === 'D' ? -0.42 : -o.B - 0.1).applyMatrix4(m); mons.push([p.x, p.z, ry, 1.4]); });
    const clear = []; for (const t of ['D', 'O']) { const o = t === 'D' ? DT : OT, G = K.table(o), fm = flat({ map: K.feltTex(o) }), rimM = matcap([['#ffe9cc', 0], ['#c9a27a', 0.25], ['#8c6446', 0.6], ['#4a3020', 1]], [[0.35, 0.25, 0.2, 'rgba(255,240,220,0.6)']]); const ms = [inst(g, G.rim, rimM, tm[t]), inst(g, G.felt, fm, tm[t]), inst(g, G.body, vc, tm[t]), inst(g, G.metal, gold, tm[t])]; both(ms[0]); both(ms[2]); clear.push({ at: tm[t], r: o.A + 0.35, meshes: ms }); }
    // champagne leather chair: tall shell that flares to the top, nail heads down both edges, gold button, gold five-star base
    const lea = new Bag(), met = new Bag();
    { const bw = (v) => 0.232 + 0.055 * (v + 1) / 2 + 0.012 * v * v, by = (u, v) => 0.5 + 0.36 * (v + 1) + 0.025 * u * u * (v > 0 ? v : 0), bz = (u, v) => -0.21 - 0.055 * (v + 1) - 0.03 * (v + 1) * (v + 1) * 0.5 + 0.075 * u * u;
      const fn = (u, v) => [u * bw(v), by(u, v), bz(u, v)]; pad(7, 7, fn, 0.045, lea, null, 0xffffff, (v) => 0.82 + 0.18 * Math.min(1, (v.y - 0.45) / 0.5));
      pad(6, 5, (u, v) => [u * 0.245, 0.5 + 0.012 * (1 - u * u), 0.03 - v * 0.24], 0.065, lea, null, 0xffffff, (v) => (v.y < 0.49 ? 0.6 : 0.94));
      const nail = (() => { const q = new THREE.BufferGeometry(), a = 0.0105; q.setAttribute('position', new THREE.Float32BufferAttribute([a, 0, 0, 0, a, 0, -a, 0, 0, 0, -a, 0, 0, 0, -0.007], 3)); q.setIndex([0, 4, 1, 1, 4, 2, 2, 4, 3, 3, 4, 0]); q.computeVertexNormals(); return q; })(); // four-sided stud
      for (const s of [-1, 1]) for (let i = 0; i < 15; i++) { const v = -0.8 + i * 0.112, p = fn(s * 0.86 * (1 - 0.11 * Math.pow(Math.abs(v), 8)), v); met.add(nail, M4(p[0], p[1], p[2] - 0.05), 0xfff0d0, 1); }
      for (let i = 1; i < 8; i++) { const p = fn(-0.76 + i * 0.19, 0.86); met.add(nail, M4(p[0], p[1], p[2] - 0.046), 0xfff0d0, 1); }
      const q = fn(0, 0.62); met.add(new THREE.TorusGeometry(0.021, 0.007, 4, 9), M4(q[0], q[1], q[2] - 0.05, 0, 0.17), 0xffffff, 1);
      met.add(cyl(0.03, 0.03, 0.34, 6, true), M4(0, 0.27, 0.02)); met.add(cyl(0.05, 0.06, 0.12, 8, true), M4(0, 0.14, 0.02)); met.add(cyl(0.1, 0.06, 0.03, 8, true), M4(0, 0.425, 0.02));
      for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 0.3, m = M4(0, 0, 0.02, a); met.add(box(0.045, 0.028, 0.29), m.clone().multiply(M4(0, 0.085, 0.155, 0, 0.16))); met.add(cyl(0.028, 0.028, 0.035, 6), m.clone().multiply(M4(0, 0.03, 0.29, 0, 0, Math.PI / 2)), 0x9a7a40, 1); } }
    const leaG = lea.geo(), metG = met.geo(); clear.push({ at: seats, r: 0.75, meshes: [inst(g, leaG, leather, seats), inst(g, metG, gold, seats)] });
    [[leaG, leather], [metG, gold]].forEach(([a, m]) => { const im = inst(mirror, a, m, nearSeat); return im; });
    K.shadows(g, shadows, 0.008, 0.6); K.monitors(g, mons, K.screenTex('#1a4fb0', '#0b1c4a', 3));
    K.ropes(g, [[[-4.75, 4.6], [-3.3, 5.2], [-1.75, 4.9]], [[1.5, -11.6], [2.9, -12.2], [4.6, -12.2]], [[-1.5, -11.6], [-3, -12.2], [-4.6, -12.2]]], gold);
    K.plants(g, [[2.9, -14.2, 1.1, FL], [6.8, -14.5, 1.2, FL], [-7.4, -14.6, 1, FL], [-3.6, 12.6, 1.15], [3.6, 12.6, 1.15], [-12, 4.6, 1.1], [12, 4.2, 1.1]]);
    g.userData.update = K.clearView(g, clear);
    // the photo camera stands 8.5 m from the pedestal and sees the aisle 19.5° to the right of straight ahead
    g.rotation.y = -THREE.MathUtils.degToRad(19.5);
    return g;
  }

  // ==========================================================================
  // COEX
  // ==========================================================================
  // One motif of the COEX carpet; repeats at (1, 0) and (0.5, 1). x in units of 2.11 m, y in units of 1.976 m, width in x units.
  const COEX_CELL = [2.11, 1.976];
  const COEX_RIBBONS = [
    [[0.02, 1.0, 0], [0.08, 1.06, 0.05], [0.15, 1.05, 0.08], [0.21, 1.02, 0.05], [0.25, 0.96, 0.02]],
    [[0.15, 0.44, 0], [0.19, 0.5, 0.04], [0.22, 0.6, 0.05], [0.245, 0.72, 0.052], [0.24, 0.83, 0.056], [0.205, 0.925, 0.066], [0.15, 0.945, 0.066], [0.1, 0.87, 0.056], [0.07, 0.74, 0.047], [0.05, 0.6, 0.047], [0.035, 0.46, 0.05], [0.015, 0.32, 0.057], [-0.03, 0.2, 0.075], [-0.085, 0.105, 0.095], [-0.16, 0.055, 0.1], [-0.23, 0.095, 0.072], [-0.285, 0.2, 0.05], [-0.312, 0.32, 0.045], [-0.3, 0.45, 0.05], [-0.26, 0.56, 0.06], [-0.2, 0.65, 0.045], [-0.17, 0.71, 0]],
    [[0.2, 1.08, 0.02], [0.245, 0.98, 0.03], [0.285, 0.86, 0.032], [0.335, 0.74, 0.036], [0.4, 0.62, 0.05], [0.47, 0.548, 0.078], [0.555, 0.532, 0.092], [0.64, 0.575, 0.08], [0.7, 0.68, 0.055], [0.722, 0.78, 0.05], [0.7, 0.875, 0.055], [0.63, 0.9, 0.052], [0.52, 0.872, 0.057], [0.42, 0.88, 0.062], [0.345, 0.93, 0.055], [0.3, 0.985, 0.03], [0.27, 1.03, 0]],
    [[1.05, 0.74, 0], [1.015, 0.64, 0.04], [0.97, 0.555, 0.06], [0.915, 0.525, 0.072], [0.865, 0.575, 0.066], [0.843, 0.69, 0.05], [0.862, 0.82, 0.05], [0.91, 0.93, 0.05], [0.98, 1.005, 0.045], [1.07, 1.045, 0.02]],
    [[0.42, 1.02, 0], [0.48, 1.06, 0.045], [0.55, 1.19, 0.047], [0.625, 1.315, 0.042], [0.7, 1.425, 0.05], [0.78, 1.5, 0.05], [0.85, 1.525, 0.058], [0.9, 1.475, 0.052], [0.905, 1.39, 0.045], [0.87, 1.275, 0.045], [0.8, 1.165, 0.045], [0.715, 1.065, 0.047], [0.615, 0.995, 0.042], [0.51, 0.945, 0.038], [0.41, 0.93, 0.02], [0.35, 0.94, 0]],
    [[0.545, 1.31, 0], [0.585, 1.36, 0.04], [0.65, 1.43, 0.05], [0.725, 1.52, 0.045], [0.8, 1.568, 0.03], [0.88, 1.56, 0.02], [0.94, 1.5, 0]],
    [[0.93, 1.56, 0.02], [0.948, 1.42, 0.036], [0.98, 1.275, 0.052], [1.045, 1.165, 0.062], [1.12, 1.1, 0.07], [1.19, 1.06, 0.07], [1.24, 0.98, 0.03], [1.27, 0.9, 0]],
    [[0.065, 1.55, 0.03], [0.08, 1.42, 0.04], [0.11, 1.285, 0.042], [0.155, 1.17, 0.037], [0.2, 1.085, 0.03], [0.245, 1.01, 0.02]],
    [[0.72, 0.8, 0], [0.735, 0.93, 0.036], [0.755, 1.05, 0.036], [0.82, 1.16, 0.04], [0.9, 1.2, 0.048], [1.0, 1.15, 0.045], [1.08, 1.08, 0.04], [1.13, 1.04, 0]],
    [[0.72, 0.74, 0], [0.765, 0.77, 0.055], [0.815, 0.755, 0.045], [0.85, 0.7, 0]],
    [[0.69, 0.655, 0], [0.75, 0.68, 0.035], [0.81, 0.715, 0.03], [0.85, 0.74, 0]]
  ];
  const COEX_VIOLET = [[0.33, 0.86, 0.09, 0.12, 0.5], [0.52, 0.75, 0.05, 0.14, 0.4], [0.63, 0.72, 0.03, 0.13, 0.35], [0.93, 0.7, 0.045, 0.16, 0.05], [0.97, 0.88, 0.035, 0.1, -0.2], [0.68, 1.25, 0.055, 0.2, 0.5], [0.76, 1.38, 0.05, 0.12, 0.5], [0.05, 1.34, 0.06, 0.16, -0.25], [0.14, 1.36, 0.03, 0.17, -0.1], [0.83, 1.03, 0.06, 0.14, 0.3], [0.13, 0.78, 0.045, 0.1, 0.1], [0.17, 0.62, 0.04, 0.16, 0.2], [0.33, 0.43, 0.05, 0.1, 0], [0.24, 1.42, 0.04, 0.14, 0], [0.44, 1.42, 0.04, 0.15, 0.1], [0.36, 1.52, 0.07, 0.05, 0], [0.32, 0.66, 0.05, 0.09, 0.4]];

  function buildCoex(THREE, opt) {
    const K = opt.kit, { V, lin, M4, rng, tex, flat, matcap, Bag, sheet, pad, cyl, box, inst, mesh, path, strip, shelf, tape, sample, brush, pile, add } = K;
    const g = new THREE.Group(), H = 5.6, X1 = 13, Z0 = -30, Z1 = 13, rnd = rng(33), vc = flat({ vertexColors: true }), vc2 = flat({ vertexColors: true, side: THREE.DoubleSide });
    const chrome = matcap([['#ffffff', 0], ['#cfd3dc', 0.3], ['#6d707c', 0.52], ['#2c2d36', 0.66], ['#b9bcc8', 1]], [[0.35, 0.25, 0.18, 'rgba(255,255,255,0.95)']]);
    const brass = matcap([['#fff4d6', 0], ['#dcb66a', 0.3], ['#8f6426', 0.56], ['#4a2f0e', 0.72], ['#c99a4a', 1]], [[0.34, 0.26, 0.2, 'rgba(255,255,240,0.9)']]);
    const creamL = matcap([['#fffaf0', 0], ['#efe3cc', 0.35], ['#d3c1a3', 0.65], ['#8d7a62', 1]], [[0.36, 0.28, 0.25, 'rgba(255,255,250,0.5)']]);

    // ---- carpet ----
    const carpet = tex(1024, 2048, (x, W, Hh) => {
      const sx = W, sy = Hh / 2; x.fillStyle = '#2f1b2c'; x.fillRect(0, 0, W, Hh);
      const each = (fn) => { for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) fn(i + (j & 1 ? 0.5 : 0), j); };
      const Y = (b) => 2 - b; // canvas top = far end
      // two-tone ground: soft violet fields with dark strands running through them, as in the photo
      const rv = rng(17), strands = []; for (let i = 0; i < 26; i++) strands.push([rv(), rv(), 0.12 + rv() * 0.25, 0.15 + rv() * 0.5, 0.008 + rv() * 0.02]);
      each((a, b) => COEX_VIOLET.forEach(([cx, cy, rx, ry, r]) => { x.save(); x.translate((cx + a) * sx, Y(cy + b) * sy); x.rotate(r); x.scale(rx * sx * 1.55, ry * sy * 1.45); const q = x.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, '#472575'); q.addColorStop(0.6, 'rgba(68,36,114,0.95)'); q.addColorStop(1, 'rgba(60,30,100,0)'); x.fillStyle = q; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore(); }));
      each((a, b) => strands.forEach(([cx, cy, dx, dy, w], i) => { const S = sample([[cx + a, cy + b, 0], [cx + dx * 0.2 + a, cy + dy * 0.4 + b, w], [cx + dx * 0.6 + a, cy + dy * 0.8 + b, w], [cx + dx + a, cy + dy + b, 0]], 8).map(([p, q, t]) => [p, Y(q), t]); brush(x, S, sx, sy, 0, 1, i % 3 ? 'rgba(36,16,40,0.7)' : 'rgba(92,48,150,0.55)'); }));
      each((a, b) => COEX_RIBBONS.forEach((R) => { const S = sample(R, 12).map(([p, q, w]) => [p + a, Y(q + b), w * 1.16]); if (S.every((q) => q[0] < -0.1 || q[0] > 1.1 || q[1] < -0.1 || q[1] > 2.1)) return;
        brush(x, S, sx, sy, 0, 1.26, '#2a1620'); }));
      each((a, b) => COEX_RIBBONS.forEach((R) => { const S = sample(R, 12).map(([p, q, w]) => [p + a, Y(q + b), w * 1.16]); if (S.every((q) => q[0] < -0.1 || q[0] > 1.1 || q[1] < -0.1 || q[1] > 2.1)) return;
        // gold ribbon with the darker, thin woven lines that run along it in the photo
        brush(x, S, sx, sy, 0, 1, '#c0932f'); brush(x, S, sx, sy, -0.1, 0.4, '#c79a36'); brush(x, S, sx, sy, 0.27, 0.055, '#4a2a1c'); brush(x, S, sx, sy, 0.38, 0.035, '#4a2a1c'); brush(x, S, sx, sy, -0.36, 0.045, '#5a3320'); brush(x, S, sx, sy, 0.12, 0.05, '#b06f2c'); }));
      pile(x, W, Hh, 3, 60000, 0.055);
    }, true);
    const fb = new Bag(), fl = sheet(16, 26, (a, b) => [-X1 + 2 * X1 * a, 0, Z1 + (Z0 - Z1) * b]); { const p = fl.attributes.position, u = fl.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / COEX_CELL[0], -p.getZ(i) / (2 * COEX_CELL[1])); }
    fb.add(fl, null, 0xffffff, (v) => 0.92 + 0.18 * Math.exp(-v.x * v.x / 14) - 0.2 * Math.max(0, Math.abs(v.x) - 7) / 6); mesh(g, fb.geo(), flat({ map: carpet, vertexColors: true }));

    // ---- ceiling: dark slab washed with blue-violet light ----
    const slab = tex(512, 1024, (x, W, Hh) => { x.fillStyle = '#12101f'; x.fillRect(0, 0, W, Hh); const P = (a) => (a / (2 * X1) + 0.5) * W, Q = (z) => (z - Z0) / (Z1 - Z0) * Hh, r = rng(6);
      for (let k = 0; k < 5; k++) for (const s of [-1, 1]) { const cz = 6 - k * 9; for (const [cx, dz, rx, c] of [[4.6, 0, 60, '84,92,255'], [8.4, -3, 80, '44,60,214'], [11.4, 2, 70, '58,72,230'], [2.6, 3, 40, '150,130,255']]) { const px = P(s * cx), py = Q(cz + dz), q = x.createRadialGradient(px, py, 0, px, py, rx); q.addColorStop(0, `rgba(${c},0.62)`); q.addColorStop(1, `rgba(${c},0)`); x.fillStyle = q; x.fillRect(px - rx, py - rx, 2 * rx, 2 * rx); } }
      x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 2; for (let i = 0; i < 40; i++) { const y = r() * Hh; x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); } });
    const sg = sheet(1, 1, (a, b) => [-X1 + 2 * X1 * a, H + 0.5, Z0 + (Z1 - Z0) * b], (a, b) => [a, 1 - b]); mesh(g, sg, flat({ map: slab, side: THREE.DoubleSide }));

    // perforated panel with real thickness: rows of staggered short slots, stepped ends. rows = half widths in cells.
    const CELL = 0.44, TH = 0.07;
    const lattice = (rows) => { const b = new Bag(), q = (ax, az, bx, bz) => b.add(sheet(1, 1, (u, v) => [ax + (bx - ax) * u, 0, az + (bz - az) * v]), null, 0xffffff, 1), wall = (ax, az, bx, bz, s) => b.add(sheet(1, 1, (u, v) => [ax + (bx - ax) * u, TH * v, az + (bz - az) * v * 0 + (bz - az) * u]), null, s, 1);
      rows.forEach((hw, j) => { const z0 = (j - rows.length / 2) * CELL, z1 = z0 + CELL, long = j % 3 === 1; let i = -hw;
        while (i < hw) { const wide = long && Math.abs(i) < hw - 2 && i + 3 <= hw ? 3 : 1, x0 = i * CELL, x1 = (i + wide) * CELL, m = 0.115, hx0 = x0 + m, hx1 = x1 - m, hz0 = z0 + (long ? 0.14 : m), hz1 = z1 - (long ? 0.14 : m), hole = wide === 3 || (j + i) % 2 === 0 || j % 3 === 2;
          if (!hole) q(x0, z0, x1, z1); else { q(x0, z0, x1, hz0); q(x0, hz1, x1, z1); q(x0, hz0, hx0, hz1); q(hx1, hz0, x1, hz1); wall(hx0, hz0, hx1, hz0, 0x9d95d8); wall(hx1, hz1, hx0, hz1, 0x6f66a8); wall(hx0, hz1, hx0, hz0, 0x857cc0); wall(hx1, hz0, hx1, hz1, 0x857cc0); }
          i += wide; }
        const X = hw * CELL; for (const s of [-1, 1]) wall(s * X, z0, s * X, z1, 0xfaf6ff);
        for (const [k, z] of [[j - 1, z0], [j + 1, z1]]) { const o = rows[k] === undefined ? 0 : rows[k]; if (o < hw) { if (o === 0) wall(-X, z, X, z, 0xfaf6ff); else for (const s of [-1, 1]) wall(s * o * CELL, z, s * X, z, 0xfaf6ff); } } });
      return b.geo(); };
    // central runner: starts narrow and widens in steps, like the near end in the photo
    const cRows = []; for (let j = 0; j < 20; j++) cRows.push(j < 2 ? 4 : j < 4 ? 6 : j > 17 ? 4 : j > 15 ? 6 : 8);
    const sRows = []; for (let j = 0; j < 14; j++) sRows.push(j < 2 || j > 11 ? 4 : j % 5 === 2 ? 6 : 5);
    const panelMat = flat({ vertexColors: true, side: THREE.DoubleSide });
    const cM = [], cC = [], sM = [], sC = [];
    for (let k = 0; k < 5; k++) { cM.push(M4(0, 4.95, 8.2 - k * 9)); cC.push(lin(0x938a9f)); for (const s of [-1, 1]) { sM.push(M4(s * 9.6, 5.12, 4.2 - k * 9, 0, 0, 0, 1.05)); sC.push(lin(0x857b96)); } }
    inst(g, lattice(cRows), panelMat, cM, cC); inst(g, lattice(sRows), panelMat, sM, sC);

    // folded wing panels: beige sheets running outward from the centre, light washing over them from the gaps
    { const wing = new Bag(), lit = new Bag(), quad = (a, b, c, d) => sheet(6, 8, (u, v) => { const L = (p, q, t) => p + (q - p) * t, f = (i) => L(L(a[i], b[i], u), L(d[i], c[i], u), v); return [f(0), f(1), f(2)]; });
      for (let k = 0; k < 5; k++) for (const s of [-1, 1]) { const z = 6.6 - k * 9, P = (x, y, dz) => [s * x, y, z + dz];
        // main beige panel, its glowing inner neighbour, and the thick inner edge
        const A = P(3.1, 4.86, 0), B = P(5.6, 5.05, 0), C = P(9.4, 4.75, -8.2), D = P(6.0, 4.72, -7.2);
        wing.add(quad(A, B, C, D), null, 0xc2b4a0, (v) => 0.6 + 0.4 * Math.exp(-Math.pow((Math.abs(v.x) - 3.1 - (z - v.z) * 0.42) / 1.1, 2)));
        const A2 = P(1.95, 5.25, 0.2), D2 = P(4.5, 5.2, -7.4); lit.add(quad(A2, P(3.0, 5.2, 0.1), P(5.9, 5.05, -7.2), D2), null, 0xc9c2ff, (v) => { const t = (Math.abs(v.x) - 1.95 - (z - v.z) * 0.36) / 1.2; return 0.55 + 0.6 * Math.max(0, Math.min(1, t)); });
        const thick = (a, b, h, c) => lit.add(sheet(8, 1, (u, v) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + h * v, a[2] + (b[2] - a[2]) * u]), null, c, 1); thick(A, D, 0.12, 0xf4f0ff); thick(B, C, 0.12, 0x8f8cff); thick(A, B, 0.12, 0xe8dfd0); thick(D, C, 0.12, 0xe8dfd0);
        // luminous wall panel between wing and canopy (blue-white bars in the side photo)
        for (let q = 0; q < 2; q++) lit.add(box(0.05, 0.24, 5.4), M4(s * (X1 - 0.1), 3.95 + q * 0.42, z - 3.6), q ? 0x6f86ff : 0xcfd8ff, 1); }
      mesh(g, wing.geo(), vc2); mesh(g, lit.geo(), vc2);
      const gl = []; for (let k = 0; k < 5; k++) for (const s of [-1, 1]) { gl.push(M4(s * 3.6, 4.84, 3 - k * 9, s * 0.38, Math.PI / 2, 0, 2.6, 9, 1)); gl.push(M4(s * 8.6, 4.9, 2.6 - k * 9, s * 0.38, Math.PI / 2, 0, 3, 9, 1)); }
      inst(g, new THREE.PlaneGeometry(1, 1), add({ color: lin(0x5a50e0), side: THREE.DoubleSide, opacity: 0.75 }), gl).renderOrder = 2; }

    // ---- canopies: pagoda-like lattice roofs over the tables ----
    const CAN = { x0: 1.75, x1: 10.4, d: 3.4 }, bays = [-6.2, -14.6, -23], front = [9.6];
    const canopy = (() => { const cream = new Bag(), warm = new Bag(), dark = new Bag(), { x0, x1, d } = CAN;
      // rim height: raised at the aisle corners, a knee, then flat toward the wall (photo 1)
      const rimY = (x) => (x < 4.6 ? 3.62 - (x - x0) * 0.17 : 3.135), cx = (x0 + x1) / 2, ridge = 4.0, in0 = 2.7; // ridge line from x0+in0 to x1-in0 at z = 0
      const roof = (x, z) => { const t = Math.min((x - x0) / in0, (x1 - x) / in0, (d - Math.abs(z)) / d); return rimY(x) + (ridge - rimY(x)) * (1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 1.5)); };
      const bar = (a, b, w, h, c, bag, s) => { const A = V(...a), B = V(...b), L = A.distanceTo(B), m = new THREE.Matrix4().lookAt(A, B, V(0, 1, 0)); m.setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); bag.add(box(w, h, L), m, c, s); };
      const sh = (v, n) => (n.y < -0.5 ? 0.92 : n.y > 0.5 ? 0.6 : 0.74);
      // thick pale rim
      const rim = [[x0, -d], [x0, d]], knee = 4.6; for (const z of [-d, d]) { bar([x0, rimY(x0), z], [knee, rimY(knee), z], 0.2, 0.2, 0xcfc3b4, cream, (v, n) => (n.y < -0.5 ? 0.72 : 1)); bar([knee, rimY(knee), z], [x1, rimY(x1), z], 0.2, 0.2, 0xcfc3b4, cream, (v, n) => (n.y < -0.5 ? 0.72 : 1)); } for (const x of [x0, x1]) bar([x, rimY(x), -d - 0.1], [x, rimY(x), d + 0.1], 0.2, 0.2, 0xcfc3b4, cream, (v, n) => (n.y < -0.5 ? 0.72 : 1));
      // slats: along x on the two long slopes, along z on the two hips
      const SP = 0.2; for (const s of [-1, 1]) for (let q = SP; q < d; q += SP) { const z = s * (d - q), t = q / d, a = x0 + in0 * t, b = x1 - in0 * t, n = 3; for (let i = 0; i < n; i++) { const p = a + (b - a) * i / n, r = a + (b - a) * (i + 1) / n; bar([p, roof(p, z), z], [r, roof(r, z), z], 0.065, 0.07, 0xd9bd8e, cream, sh); } }
      for (const e of [0, 1]) for (let q = SP; q < in0; q += SP) { const x = e ? x1 - q : x0 + q, h = d * (1 - q / in0); bar([x, roof(x, h), -h], [x, roof(x, 0), 0], 0.065, 0.07, 0xd9bd8e, cream, sh); bar([x, roof(x, 0), 0], [x, roof(x, h), h], 0.065, 0.07, 0xd9bd8e, cream, sh); }
      // hip and cross beams
      for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { const f = (t) => [x0 + in0 * t, roof(x0 + in0 * t, s * d * (1 - t)) - 0.08, s * d * (1 - t)], f2 = (t) => [x1 - in0 * t, roof(x1 - in0 * t, s * d * (1 - t)) - 0.08, s * d * (1 - t)]; bar(f(i / 4), f((i + 1) / 4), 0.11, 0.12, 0xa98a5e, cream, sh); bar(f2(i / 4), f2((i + 1) / 4), 0.11, 0.12, 0xa98a5e, cream, sh); }
        for (const x of [4.9, 6.1, 7.3]) for (let i = 0; i < 3; i++) { const z = (t) => s * d * (1 - t * 0.98); bar([x, roof(x, z(i / 3)) - 0.09, z(i / 3)], [x, roof(x, z((i + 1) / 3)) - 0.09, z((i + 1) / 3)], 0.09, 0.12, 0xa98a5e, cream, sh); } }
      // lit surface behind the slats and the ribbed tile side on top
      const rs = sheet(24, 20, (u, v) => { const x = x0 + (x1 - x0) * u, z = -d + 2 * d * v; return [x, roof(x, z) + 0.09, z]; }); warm.add(rs, null, 0xffe9bd, (v) => 0.5 + 0.5 * Math.exp(-Math.pow((v.x - cx) / 3.2, 2) - Math.pow(v.z / 2.1, 2)));
      const top = sheet(46, 14, (u, v) => { const x = x0 + (x1 - x0) * u, z = -d + 2 * d * (1 - v); return [x, roof(x, z) + 0.15 + (Math.round(u * 46) % 2) * 0.05, z]; }); dark.add(top, null, 0x8f8690, (v, n) => 0.45 + 0.4 * n.y);
      // dark ring beam with downlights, hanging inside the roof; warm lit coffer in it
      const bx0 = 3.5, bx1 = 9.3, bz = 1.85, by0 = 2.62, by1 = 3.02; for (const s of [-1, 1]) { dark.add(box(bx1 - bx0, by1 - by0, 0.42), M4((bx0 + bx1) / 2, (by0 + by1) / 2, s * bz), 0x50403f, (v, n) => (n.y < -0.5 ? 0.42 : 0.8)); dark.add(box(0.42, by1 - by0, 2 * bz), M4(s < 0 ? bx0 : bx1, (by0 + by1) / 2, 0), 0x50403f, (v, n) => (n.y < -0.5 ? 0.42 : 0.8)); }
      for (let i = 0; i < 22; i++) bar([bx0 + 0.3 + i * 0.25, 3.12, -bz], [bx0 + 0.3 + i * 0.25, 3.12, bz], 0.05, 0.08, 0xc9a878, cream, sh); for (const z of [-0.7, 0.7]) bar([bx0, 3.03, z], [bx1, 3.03, z], 0.1, 0.1, 0x8a6a48, cream, sh);
      const sp = []; for (let i = 0; i < 7; i++) for (const s of [-1, 1]) sp.push([bx0 + 0.2 + i * 0.9, by0, s * bz]); for (const z of [-0.9, 0, 0.9]) { sp.push([bx0, by0, z]); sp.push([bx1, by0, z]); }
      return { cream: cream.geo(), warm: warm.geo(), dark: dark.geo(), sp }; })();
    const canG = []; // each canopy is its own group so that it can step aside when the camera rises above it
    const canMat = { cream: vc, warm: flat({ vertexColors: true }), dark: vc }; canMat.cream = flat({ vertexColors: true, side: THREE.DoubleSide }); canMat.warm = flat({ vertexColors: true }); canMat.dark = flat({ vertexColors: true });
    const canSpots = canopy.sp;
    bays.concat(front).forEach((z) => [-1, 1].forEach((s) => { const q = new THREE.Group(); q.position.set(0, 0, z); q.scale.x = s; for (const k of ['cream', 'warm', 'dark']) mesh(q, canopy[k], canMat[k]); K.spots(q, canSpots.map(([a, b, c]) => [a, b, c, 0.045]), 0xfff6e0, 0xffc880, 6, 0.9); K.cams(q, [[4.4, 2.62, 1.75], [6.8, 2.62, 1.75], [3.5, 2.62, 0.4]]); g.add(q); q.userData.canopy = true; canG.push(q); }));

    // downlights and hanging projector housings along the centre line
    { const sp = []; for (let z = 11; z > -29; z -= 2.2) sp.push([0, 4.93, z, 0.06]); for (let z = 10; z > -29; z -= 3) for (const s of [-1, 1]) sp.push([s * 2.9, 4.94, z, 0.035]); K.spots(g, sp, 0xffffff, 0xfff0d8, 7); K.cams(g, [[0.5, 4.95, 4.4], [-0.5, 4.95, -4.6], [0.5, 4.95, -9.4], [-0.6, 4.95, -14]]);
      const b = new Bag(); for (const z of [-3.4, -21]) { b.add(box(0.5, 0.34, 0.6), M4(0, 4.72, z), 0xbdb6c6, 'auto'); b.add(cyl(0.02, 0.02, 0.4, 6), M4(0, 5.0, z), 0x888899, 1); b.add(cyl(0.11, 0.11, 0.06, 12), M4(0, 4.7, z + 0.32, 0, Math.PI / 2), 0x20202a, 1); } mesh(g, b.geo(), vc); }

    // ---- fluted gold and cream columns, flaring under a disc cap ----
    const colG = (() => { const b = new Bag(), N = 30; for (let i = 0; i < N; i++) { const a = i / N * 6.283, col = i % 2 ? 0xe9dabd : 0xbd9650; b.add(sheet(2, 6, (u, v) => { const r = 0.5 + 0.2 * v * v + (Math.sin(u * Math.PI) * 0.05), t = a + (u - 0.5) * 6.283 / N; return [Math.sin(t) * r, 3.1 * v, Math.cos(t) * r]; }), null, col, (v) => 0.62 + 0.45 * Math.pow(1 - v.y / 3.1, 2) + 0.12 * v.y / 3.1); }
      for (const [r, y, h] of [[0.95, 3.12, 0.07], [0.82, 3.24, 0.1], [1.12, 3.36, 0.08]]) b.add(cyl(r, r - 0.06, h, 28), M4(0, y, 0), 0xe8dcc6, (v, n) => (n.y < -0.5 ? 0.7 : 1)); b.add(cyl(0.6, 0.62, 0.1, 24), M4(0, 0.05, 0), 0x2b2022, 1); b.add(cyl(0.45, 0.45, 2.6, 16), M4(0, 4.7, 0), 0xcfc4c0, 0.8); return b.geo(); })();
    const cols = []; for (const z of [6.4, -1.6, -10.4, -18.8, -27]) for (const s of [-1, 1]) cols.push(M4(s * 11.4, 0, z)); inst(g, colG, vc, cols);

    // ---- walls ----
    { const b = new Bag(), fret = tex(512, 512, (x, W) => { x.fillStyle = '#0d5a4a'; x.fillRect(0, 0, W, W); const c = W / 4; x.lineWidth = 7; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const cx = (i + 0.5) * c, cy = (j + 0.5) * c; x.strokeStyle = '#7ff0cd'; x.beginPath(); for (let k = 0; k <= 64; k++) { const t = k / 64 * 6.283, r = c * (0.3 + 0.14 * Math.cos(4 * t)); k ? x.lineTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r) : x.moveTo(cx + r, cy); } x.stroke(); x.strokeStyle = '#c9ffee'; x.beginPath(); x.arc(cx, cy, c * 0.13, 0, 7); x.stroke(); x.strokeStyle = '#49c8a4'; x.beginPath(); x.moveTo(cx - c / 2, cy); x.lineTo(cx, cy - c / 2); x.lineTo(cx + c / 2, cy); x.lineTo(cx, cy + c / 2); x.closePath(); x.stroke(); } }, true);
      const fretR = tex(512, 512, (x, W) => { x.drawImage(fret.image, 0, 0); x.globalCompositeOperation = 'color'; x.fillStyle = '#ff2a20'; x.fillRect(0, 0, W, W); }, true);
      const wallTex = tex(1024, 512, (x, W, Hh) => { x.fillStyle = '#b49a80'; x.fillRect(0, 0, W, Hh); const r = rng(12); for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) { const c = 150 + r() * 46; x.fillStyle = `rgb(${c + 14},${c - 8},${c - 34})`; x.fillRect(i * W / 8 + 1, j * Hh / 5 + 1, W / 8 - 2, Hh / 5 - 2); x.strokeStyle = 'rgba(90,60,40,0.25)'; for (let k = 0; k < 5; k++) { x.beginPath(); let px = i * W / 8 + r() * W / 8, py = j * Hh / 5; x.moveTo(px, py); for (let q = 0; q < 6; q++) { px += (r() - 0.5) * 30; py += Hh / 30; x.lineTo(px, py); } x.stroke(); } } }, true);
      const wl = new Bag(), side = (s) => wl.add(sheet(20, 4, (u, v) => { const z = Z0 + (Z1 - Z0) * (s > 0 ? 1 - u : u); return [s * -X1, (H + 0.5) * v, z]; }, (u, v) => [u * 9, v]), null, 0xffffff, (v) => (v.y > 3.2 ? 0.1 : 0.4 + 0.4 * v.y / 3.2)); side(1); side(-1);
      wl.add(sheet(10, 4, (u, v) => [X1 - 2 * X1 * u, (H + 0.5) * v, Z1], (u, v) => [u * 5, v]), null, 0xffffff, (v) => (v.y > 3.2 ? 0.1 : 0.4 + 0.4 * v.y / 3.2)); wl.add(sheet(10, 4, (u, v) => [-X1 + 2 * X1 * u, (H + 0.5) * v, Z0], (u, v) => [u * 5, v]), null, 0x8a7da0, 0.7); mesh(g, wl.geo(), flat({ map: wallTex, vertexColors: true, side: THREE.DoubleSide }));
      // green fretwork screens with info displays (left), red ones (right), lit cream niches between
      const fg = new Bag(), fr = new Bag(), scr = new Bag(), panel = (bag, s, z, w, y0, y1) => { const q = new THREE.PlaneGeometry(w, y1 - y0), u = q.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * w / 1.1, u.getY(i) * (y1 - y0) / 1.1); bag.add(q, M4(s * (X1 - 0.16), (y0 + y1) / 2, z, -s * Math.PI / 2)); };
      const bay = (s, z, bag, screens) => { b.add(box(0.12, 2.9, 3.5), M4(s * (X1 - 0.08), 1.45, z), 0x2c211c, 1); if (screens) { panel(bag, s, z, 3.2, 1.95, 2.65); panel(bag, s, z, 3.2, 0.55, 1.1); for (const q of [-0.82, 0.82]) { scr.add(new THREE.PlaneGeometry(1.5, 0.78), M4(s * (X1 - 0.18), 1.52, z + q, -s * Math.PI / 2)); } } else panel(bag, s, z, 3.2, 0.5, 2.65); };
      bay(-1, 2.4, fg, true); bay(-1, -5.8, fg, false); bay(-1, -14.6, fg, true); bay(-1, -23, fg, false); bay(1, 2.4, fg, false); bay(1, -5.8, fr, false); bay(1, -14.6, fr, false); bay(1, -23, fg, true); bay(-1, 9.8, fg, false); bay(1, 9.8, fr, false);
      for (const s of [-1, 1]) for (const z of [-3.4, -8.4, -12.4, -16.9, 4.7, 8]) { b.add(box(0.06, 2.6, 0.9), M4(s * (X1 - 0.06), 1.5, z), 0xffeccc, (v) => 0.72 + 0.28 * Math.min(1, v.y / 2.4)); for (let i = 0; i < 4; i++) b.add(box(0.08, 2.7, 0.05), M4(s * (X1 - 0.12), 1.5, z - 0.62 - i * 0.12), i % 2 ? 0xe9dcc4 : 0xa9834a, 1); }
      // large light-box picture on the left (abstract art instead of the advertisement in the photo)
      const art = tex(256, 256, (x, W) => { const q = x.createLinearGradient(0, 0, W, W); q.addColorStop(0, '#0e1c3c'); q.addColorStop(0.5, '#2c62a8'); q.addColorStop(1, '#0a1026'); x.fillStyle = q; x.fillRect(0, 0, W, W); const r = rng(44); for (let i = 0; i < 34; i++) { const a = r() * W, c = r() * W, R = 8 + r() * 46, k = x.createRadialGradient(a, c, 0, a, c, R); k.addColorStop(0, `rgba(230,244,255,${0.25 + r() * 0.5})`); k.addColorStop(1, 'rgba(160,200,255,0)'); x.fillStyle = k; x.fillRect(a - R, c - R, 2 * R, 2 * R); } });
      const ab = new Bag(); b.add(box(0.2, 2.35, 2.1), M4(-X1 + 1.9, 1.3, -5.6, 0.5), 0x15100e, 1); ab.add(new THREE.PlaneGeometry(1.9, 2.15), M4(-X1 + 1.9, 1.3, -5.6, 0.5 + Math.PI / 2).multiply(M4(0, 0, 0.11))); mesh(g, ab.geo(), flat({ map: art }));
      // far end and behind the camera: glowing lounge front (interpretation)
      for (const [z, f] of [[Z0 + 0.1, 0], [Z1 - 0.1, Math.PI]]) { const m = M4(0, 0, z, f), at = (n) => m.clone().multiply(n); b.add(box(9, 3, 0.1), at(M4(0, 1.5, 0)), 0x2a1d26, 1); for (let i = 0; i < 7; i++) b.add(box(0.9, 2.5, 0.05), at(M4(-3.6 + i * 1.2, 1.3, 0.08)), i % 2 ? 0xd9b878 : 0x4a3f8c, (v) => 0.35 + 0.5 * v.y / 2.6); b.add(box(9.2, 0.14, 0.2), at(M4(0, 2.95, 0.1)), 0xe5d3a6, 1); }
      mesh(g, b.geo(), vc); mesh(g, fg.geo(), flat({ map: fret })); mesh(g, fr.geo(), flat({ map: fretR })); mesh(g, scr.geo(), flat({ map: K.screenTex('#0c3f9e', '#061436', 9) })); }

    // ---- furniture ----
    const BJ = { shape: 'D', A: 1.32, B: 1.05, felt: '#1f8f8c', accent: '#d8936a', band: '#d9a27c', rim: 0xb79e6e, wood: 0x3a1f16, pad: 0.085, metalBase: true }, RL = { shape: 'O', A: 1.7, B: 0.78, felt: '#2050a8', accent: '#e05048', rim: 0xe6d6b4, wood: 0xf0e8da, pad: 0.07, plinth: 0x9a8f86 };
    const TABLES = [[-4.3, -3.4, 0.35, 'D'], [4.3, -3.4, -0.35, 'D'], [-7.9, -4.6, 0.5, 'D'], [7.9, -4.6, -0.5, 'D'], [-4.1, -7.9, 0.4, 'D'], [4.1, -7.9, -0.4, 'D'], [-7.7, -9, 0.6, 'D'], [7.7, -9, -0.6, 'D'], [-4.2, -13, 0.4, 'D'], [4.2, -13, -0.4, 'D'], [-7.6, -14.4, 0.5, 'D'], [-4.2, -17.6, 0.4, 'D'], [4.2, -17.6, -0.4, 'D'], [-4.2, -22, 0.4, 'D'], [4.2, -22, -0.4, 'D'], [-5.2, 2.6, 1.35, 'O'], [5.2, 2.6, -1.35, 'O'], [-8.7, 6.7, 2.2, 'D'], [8.7, 6.7, -2.2, 'D'], [-4.5, 10.3, 2.7, 'D'], [4.5, 10.3, -2.7, 'D']];
    const tm = { D: [], O: [] }, seats = [], shadows = [], mons = []; TABLES.forEach(([x, z, ry, t]) => { const o = t === 'D' ? BJ : RL, m = M4(x, 0, z, ry); tm[t].push(m); shadows.push([x, z, o.A * 3.1, o.B * 3.4, ry]); K.seats(o, t === 'D' ? 5 : 5).forEach(([a, b, r2]) => { const c = m.clone().multiply(M4(a, 0, b, r2 + (rnd() - 0.5) * 0.5)); seats.push(c); shadows.push([c.elements[12], c.elements[14], 0.95, 0.95, 0]); }); const p = V(-o.A * 0.8, 0, t === 'D' ? -0.42 : -o.B - 0.1).applyMatrix4(m); mons.push([p.x, p.z, ry, 1.35]); });
    const clear = []; for (const t of ['D', 'O']) { const o = t === 'D' ? BJ : RL, G = K.table(o); clear.push({ at: tm[t], r: o.A + 0.35, meshes: [inst(g, G.rim, brass, tm[t]), inst(g, G.felt, flat({ map: K.feltTex(o) }), tm[t]), inst(g, G.body, vc, tm[t]), inst(g, G.metal, chrome, tm[t])] }); }
    // cream chair: lower back whose top corners flare outward, centre seam, chrome star base
    const lea = new Bag(), met = new Bag();
    { const bw = (v) => 0.2 + 0.03 * v + 0.055 * Math.pow(Math.max(0, v), 3), fn = (u, v) => [u * bw(v), 0.52 + 0.27 * (v + 1) + 0.035 * u * u * Math.max(0, v), -0.2 - 0.05 * (v + 1) + 0.06 * u * u - 0.05 * Math.max(0, v) * v]; pad(7, 6, fn, 0.045, lea, null, 0xffffff, (v) => 0.84 + 0.16 * Math.min(1, (v.y - 0.45) / 0.4));
      pad(6, 5, (u, v) => [u * 0.24, 0.5 + 0.012 * (1 - u * u), 0.03 - v * 0.235], 0.06, lea, null, 0xffffff, (v) => (v.y < 0.49 ? 0.6 : 0.95));
      lea.add(sheet(1, 6, (a, b) => { const p = fn(0, -0.78 + b * 0.95); return [p[0] + (0.5 - a) * 0.006, p[1], p[2] - 0.0465]; }), null, 0x9a8468, 1); // centre seam
      met.add(cyl(0.03, 0.03, 0.34, 6, true), M4(0, 0.27, 0.02), 0x8a8a92); met.add(cyl(0.045, 0.055, 0.12, 8, true), M4(0, 0.14, 0.02), 0x77777f); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 0.3, m = M4(0, 0, 0.02, a); met.add(box(0.045, 0.026, 0.29), m.clone().multiply(M4(0, 0.085, 0.155, 0, 0.16))); met.add(cyl(0.028, 0.028, 0.035, 6), m.clone().multiply(M4(0, 0.03, 0.29, 0, 0, Math.PI / 2)), 0x33333a, 1); } }
    // slots: banks on the right side and far end, one more bank behind the camera
    { const s = []; for (let i = 0; i < 7; i++) { s.push([7 + i * 0.78, -14.3, 0, i % 4]); s.push([7 + i * 0.78, -14.95, Math.PI, (i + 2) % 4]); } for (let i = 0; i < 9; i++) for (const q of [-1, 1]) s.push([q * (2.4 + i * 0.8), -26.6, 0, (i * 3 + (q > 0 ? 1 : 0)) % 4]); for (let i = 0; i < 6; i++) for (const q of [-1, 1]) s.push([q * 11.9, -17 - i * 0.8, -q * Math.PI / 2, (i * 3) % 4]);
      for (let i = 0; i < 5; i++) for (const q of [-1, 1]) s.push([q * (6 + i * 0.8), 12.4, Math.PI, (i * 3 + 1) % 4]); K.slots(g, s, K.slotTex()); for (let i = 0; i < 7; i++) { seats.push(M4(7 + i * 0.78, 0, -13.3, Math.PI)); shadows.push([7 + i * 0.78, -13.3, 0.9, 0.9, 0]); } }
    clear.push({ at: seats, r: 0.75, meshes: [inst(g, lea.geo(), creamL, seats), inst(g, met.geo(), chrome, seats)] }); K.shadows(g, shadows, 0.008, 0.62); K.monitors(g, mons, K.screenTex('#e6d2b0', '#7a4a2a', 5));
    K.ropes(g, [[[2.1, -1.5], [2.0, -3.2], [2.05, -5.0]], [[-2.1, -1.5], [-2.0, -3.2]], [[-2.4, -10.2], [-2.3, -11.8]], [[2.4, -10.2], [2.3, -11.8]], [[-3, 7.8], [-3, 9.2]], [[3, 7.8], [3, 9.2]]], brass);
    K.plants(g, [[-11.2, -3.4, 1.25], [11.2, -3.4, 1.25], [10.4, -7.4, 1], [-10.6, 4, 1.2], [10.6, 4, 1.2], [-3.4, 12.3, 1.1], [3.4, 12.3, 1.1], [-2.2, -27.6, 1.2], [2.2, -27.6, 1.2]]);
    // The camera may orbit through the canopies when it looks down: hide the ones it is above or inside of.
    const p = V(), step = K.clearView(g, clear); g.userData.update = (camera) => { step(camera); p.copy(camera.position); g.worldToLocal(p); canG.forEach((c) => { const dz = Math.abs(p.z - c.position.z), sx = Math.sign(c.scale.x) * p.x; c.visible = !(p.y > 2.45 && dz < CAN.d + 1.4 && sx > CAN.x0 - 1.6); }); };
    return g;
  }

  // ==========================================================================
  // DRAGON (Seoul Dragon City)
  // ==========================================================================
  // Measured in the user's photo (camera 3.36 m high, ring centre 7.73 m ahead of it): ring opening radius 5.3 m, LED drum
  // radius 3.95 m, lens radius 1.82 m at 4.6 m, ceiling 5.7 m. The black ceiling ribs are one circle (radius 16 m,
  // 10.3 m off centre, fitted to 29 ribs tracked in the photo) repeated every 7.2 degrees and mirrored.
  // Gold carpet islands in hall metres; the edge facing the red walkway is traced, the outer edge is ours.
  const DRAGON_ISLANDS = [
    [[-1.41, -5.54], [-1.24, -6.18], [-1.09, -6.66], [-1.37, -7.13], [-1.74, -7.45], [-2.15, -8], [-2.6, -8.87], [-2.95, -10.47], [-2.85, -11.97], [-2.5, -13.37], [-1.9, -14.8], [-1.3, -16.3], [-1.1, -18.5], [-1.4, -22.5], [-8, -23], [-13, -18], [-10.4, -13], [-9, -9.8], [-9.2, -6.6], [-7.6, -4.1], [-4.4, -3.1], [-2.2, -3.9]],
    [[1.23, -5.54], [1.17, -6], [1.12, -6.45], [1.22, -6.68], [1.49, -6.95], [1.95, -7.18], [2.7, -7.7], [3.4, -8.77], [3.75, -10.37], [3.85, -11.77], [3.93, -13.37], [3.65, -15], [2.9, -16.4], [2.2, -18], [2, -22.5], [8.5, -23], [12.5, -18], [9.6, -14.4], [10, -10.6], [9.4, -6.8], [7.6, -4.1], [4.4, -3.1], [2.1, -3.9]],
    [[-3.6, 3.4], [-5.6, 1.6], [-9, 1.2], [-12, 3], [-12, 7.6], [-8.6, 10.4], [-5, 9.4], [-3.8, 6.6]],
    [[3.6, 3.4], [5.6, 1.6], [9, 1.2], [12, 3], [12, 7.6], [8.6, 10.4], [5, 9.4], [3.8, 6.6]],
  ];
  function buildDragon(THREE, { kit }) {
    const K = kit, { V, lin, M4, rng, tex, flat, matcap, Bag, sheet, pad, cyl, box, inst, mesh, path, strip, shelf, pile, add } = K;
    const g = new THREE.Group(), H = 5.7, LOW = 3.36, CX = 0.1, CZ = -10.5, rnd = rng(77);
    const vc = flat({ vertexColors: true }), vc2 = flat({ vertexColors: true, side: THREE.DoubleSide });
    const gold = matcap([['#fff2c4', 0], ['#e9b852', 0.3], ['#9a6420', 0.62], ['#f0c878', 0.86], ['#6a4214', 1]], [[0.34, 0.26, 0.2, 'rgba(255,255,240,0.95)']]);

    // ---- carpet: red with white lines, brown islands with gold lines; one sharp sheet around the pedestal, one for the rest ----
    const net = window.ChibionDragonNet.split(';').map((l) => { const n = l.split(' ').map(Number), p = []; let x = 0, z = 0; for (let i = 0; i < n.length; i += 2) { x += n[i]; z += n[i + 1]; p.push([x / 100, z / 100]); } return p; });
    const carpet = (x0, z0, size, px, seed) => tex(px, px, (x, W, Hh) => {
      const k = W / size, X = (a) => (a - x0) * k, Z = (a) => (a - z0) * k;
      const lines = (color, w) => { x.strokeStyle = color; x.lineWidth = Math.max(1.7, w * k); x.lineJoin = 'round'; x.beginPath();
        net.forEach((p) => { x.moveTo(X(p[0][0]), Z(p[0][1])); for (let i = 1; i < p.length - 1; i++) x.quadraticCurveTo(X(p[i][0]), Z(p[i][1]), X((p[i][0] + p[i + 1][0]) / 2), Z((p[i][1] + p[i + 1][1]) / 2)); const e = p[p.length - 1]; x.lineTo(X(e[0]), Z(e[1])); }); x.stroke(); };
      x.fillStyle = '#b20a22'; x.fillRect(0, 0, W, Hh); pile(x, W, Hh, seed, 14000, 0.05); lines('#dcd3d6', 0.034);
      x.save(); x.beginPath();
      DRAGON_ISLANDS.forEach((I) => { const S = path(I, true, 140); S.forEach((q, i) => (i ? x.lineTo(X(q.x), Z(q.z)) : x.moveTo(X(q.x), Z(q.z)))); x.closePath(); });
      x.clip(); x.fillStyle = '#2f1c11'; x.fillRect(0, 0, W, Hh); pile(x, W, Hh, seed + 1, 14000, 0.05); lines('#dc951d', 0.03); x.restore();
      // pools of light under the ring, dimmer toward the walls
      const v = x.createRadialGradient(X(CX), Z(CZ + 4), 5 * k, X(CX), Z(CZ + 4), 19 * k); v.addColorStop(0, 'rgba(20,0,10,0)'); v.addColorStop(1, 'rgba(20,0,14,0.5)'); x.fillStyle = v; x.fillRect(0, 0, W, Hh);
    });
    { const quad = (x0, z0, s, y) => { const q = new THREE.PlaneGeometry(s, s); q.rotateX(-Math.PI / 2); q.translate(x0 + s / 2, y, z0 + s / 2); return q; };
      mesh(g, quad(-18, -23.5, 36, 0), flat({ map: carpet(-18, -23.5, 36, 2048, 3) })); mesh(g, quad(-7, -10.6, 14, 0.004), flat({ map: carpet(-7, -10.6, 14, 2048, 5) })); }

    // ---- room outline: upper wall stands on the glass line, the floor goes on under it ----
    const PL = path([[-10.6, -9.2], [-8.7, -12], [-5.1, -15.3], [0, -16.2], [5.2, -16.2], [9.6, -15.3], [11.7, -12.6], [12.2, -9], [12.5, -3], [12.2, 3.4], [9.6, 8.8], [4.4, 11.7], [-4.4, 11.7], [-9.6, 8.8], [-12.2, 3.4], [-12.2, -3]].reverse(), true, 200);
    const OUT = path([[-15.2, -9], [-13, -15], [-7, -20.4], [0, -21.8], [8, -21.4], [14, -17.6], [16.6, -11], [16.4, -4], [15.4, 3.4], [11.2, 10.4], [4.6, 13], [-4.6, 13], [-11.2, 10.4], [-15.4, 3.4], [-15.6, -4]].reverse(), true, 160);
    const sgn = PL[0].nx * -PL[0].x + PL[0].nz * (-2 - PL[0].z) > 0 ? 1 : -1; // normals must face the room
    const S = (P, y0, y1, o, rows, uvs) => { const q = strip(P, y0, y1, o * sgn, 0, P.length - 1, rows, uvs); return q; };
    const near = (P, x, z) => { let b = 0, m = 1e9; P.forEach((q, i) => { const d = Math.hypot(q.x - x, q.z - z); if (d < m) { m = d; b = i; } }); return b; };
    { // upper wall: pale lilac plaster, cones of light from below the ceiling, grey speaker slots in pairs
      const w = tex(1024, 512, (x, W, Hh) => { const q = x.createLinearGradient(0, 0, 0, Hh); q.addColorStop(0, '#a99ca3'); q.addColorStop(0.4, '#c9bfc4'); q.addColorStop(1, '#b3a8ae'); x.fillStyle = q; x.fillRect(0, 0, W, Hh);
        for (const c of [W * 0.25, W * 0.75]) for (let i = 0; i < 16; i++) { const t = (i + 1) / 16, wd = 118 * t, top = Hh * (0.36 - 0.05 * t), bot = Hh * (0.5 + 0.34 * t); // nested soft parabolas
          const s = x.createLinearGradient(0, top, 0, bot); s.addColorStop(0, 'rgba(255,250,238,0.17)'); s.addColorStop(0.35, 'rgba(255,248,236,0.07)'); s.addColorStop(1, 'rgba(255,245,230,0)'); x.fillStyle = s; x.beginPath(); x.moveTo(c - wd, bot); x.quadraticCurveTo(c - wd * 0.55, top - 10 * t, c, top - 10 * t); x.quadraticCurveTo(c + wd * 0.55, top - 10 * t, c + wd, bot); x.fill(); }
        x.fillStyle = '#6d656b'; for (const c of [W * 0.44, W * 0.56]) { x.fillRect(c - 9, Hh * 0.36, 18, Hh * 0.24); x.fillStyle = '#8d858b'; x.fillRect(c - 3, Hh * 0.37, 3, Hh * 0.22); x.fillStyle = '#6d656b'; } }, true);
      const wall = S(PL, LOW, H, 0, 1, Math.round(PL.length2 / 3.9) / PL.length2); mesh(g, wall, flat({ map: w, side: THREE.DoubleSide }));
      const b = new Bag(); b.add(S(PL, LOW - 0.02, LOW + 0.05, 0.03, 1), null, 0x2a2226, 1); b.add(S(PL, H - 0.07, H, 0.04, 1), null, 0x1a1412, 1);
      // low dark ceiling of the outer zone, between the glass line and the outer wall
      const n = 160; b.add(sheet(n, 1, (a, t) => { const i = Math.round(a * 200), p = PL[i], q = OUT[Math.min(160, Math.round(a * 160))]; return [p.x + (q.x - p.x) * t, LOW, p.z + (q.z - p.z) * t]; }), null, 0x4a3c38, 1);
      mesh(g, b.geo(), vc2);
      // outer wall: warm slats with lit niches and doors
      const o = tex(1024, 512, (x, W, Hh) => { x.fillStyle = '#5a4740'; x.fillRect(0, 0, W, Hh); const r = rng(9); for (let i = 0; i < 64; i++) { const c = ['#7a655a', '#6b574d', '#8a7466', '#4c3b35'][Math.floor(r() * 4)]; x.fillStyle = c; x.fillRect(i * 16 + 1, 0, 13, Hh); x.fillStyle = 'rgba(0,0,0,0.45)'; x.fillRect(i * 16 + 13, 0, 3, Hh); }
        const q = x.createLinearGradient(0, 0, 0, Hh); q.addColorStop(0, 'rgba(255,226,180,0.4)'); q.addColorStop(0.35, 'rgba(255,220,170,0.06)'); q.addColorStop(1, 'rgba(0,0,0,0.55)'); x.fillStyle = q; x.fillRect(0, 0, W, Hh);
        x.fillStyle = '#d9c6a6'; x.fillRect(150, 150, 120, 362); x.fillStyle = '#b89c74'; x.fillRect(207, 150, 5, 362); x.fillStyle = '#16203c'; x.fillRect(560, 130, 220, 130); const s = x.createLinearGradient(560, 130, 780, 260); s.addColorStop(0, '#2c6fd0'); s.addColorStop(0.6, '#7ec3f5'); s.addColorStop(1, '#1b3a86'); x.fillStyle = s; x.fillRect(568, 138, 204, 114); }, true);
      mesh(g, S(OUT, 0, LOW, 0, 1, Math.round(OUT.length2 / 7) / OUT.length2), flat({ map: o, side: THREE.DoubleSide, color: 0xb4aab0 }));
      // smoked glass hanging from the wall edge
      const gl = tex(256, 128, (x, W, Hh) => { const q = x.createLinearGradient(0, 0, W, Hh); q.addColorStop(0, 'rgba(150,150,165,0.55)'); q.addColorStop(0.5, 'rgba(70,62,72,0.5)'); q.addColorStop(1, 'rgba(120,112,125,0.55)'); x.clearRect(0, 0, W, Hh); x.fillStyle = q; x.fillRect(0, 0, W, Hh); x.fillStyle = 'rgba(225,225,235,0.8)'; x.fillRect(0, 0, 3, Hh); x.fillRect(0, Hh - 3, W, 3); }, true);
      mesh(g, S(PL, 2.3, LOW, 0, 1, Math.round(PL.length2 / 1.3) / PL.length2), flat({ map: gl, transparent: true, side: THREE.DoubleSide, depthWrite: false })).renderOrder = 1;
      // two curved LED bands
      const led = (a, bb, map, rep) => { let i0 = near(PL, a[0], a[1]), i1 = near(PL, bb[0], bb[1]); if (i1 < i0) [i0, i1] = [i1, i0]; const q = strip(PL, LOW + 0.03, 4.12, 0.12 * sgn, i0, i1), u = q.attributes.uv, s0 = PL[i0].s, s1 = PL[i1].s; for (let i = 0; i < u.count; i++) u.setX(i, (u.getX(i) - s0) / (s1 - s0) * rep); return [q, map]; };
      const left = tex(2048, 128, (x, W, Hh) => { x.fillStyle = '#05050c'; x.fillRect(0, 0, W, Hh); const r = rng(21); for (let i = 0; i < 420; i++) { x.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.8})`; x.fillRect(r() * W, r() * Hh, 1.8, 1.8); }
        const ball = (cx, cy, q, a, b) => { const z = x.createRadialGradient(cx - q * 0.35, cy - q * 0.4, q * 0.05, cx, cy, q); z.addColorStop(0, '#fff'); z.addColorStop(0.25, a); z.addColorStop(1, b); x.fillStyle = z; x.beginPath(); x.arc(cx, cy, q, 0, 7); x.fill(); };
        ball(90, 50, 62, '#4f86ff', '#0a1a66'); ball(1620, 70, 34, '#5aa0ff', '#0d2a80'); for (let i = 0; i < 120; i++) { const c = [['#ff5a8a', '#8a0f3a'], ['#ffb03a', '#a04a08'], ['#c04dff', '#3f0d80'], ['#ff3f3f', '#7a0a12'], ['#ffe07a', '#b0700a']][Math.floor(r() * 5)]; ball(i < 80 ? 760 + r() * 760 : r() * W, 10 + r() * 108, 9 + r() * 26, c[0], c[1]); }
        x.save(); x.translate(380, 66); x.rotate(-0.25); const q = x.createLinearGradient(-150, 0, 150, 0); q.addColorStop(0, 'rgba(255,160,90,0)'); q.addColorStop(0.7, '#ffb26a'); q.addColorStop(1, '#fff'); x.fillStyle = q; x.fillRect(-150, -5, 300, 10); x.restore(); });
      const right = tex(2048, 128, (x, W, Hh) => { x.fillStyle = '#060509'; x.fillRect(0, 0, W, Hh); const r = rng(33); for (let i = 0; i < 60; i++) { x.fillStyle = ['#c0285a', '#e0762a', '#6a2ab0', '#d8b03a'][i % 4]; x.globalAlpha = 0.55; x.beginPath(); x.arc(r() * W, r() * Hh, 6 + r() * 20, 0, 7); x.fill(); } x.globalAlpha = 1;
        x.fillStyle = 'rgba(6,5,9,0.62)'; x.fillRect(0, 0, W, Hh); x.fillStyle = '#fff'; x.font = 'bold 74px "Inter","Noto Sans KR",sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText('서울드래곤시티점   Jackpot History   ★   SEVEN LUCK   ★', W / 2, Hh / 2 + 4, W - 60); }, true);
      for (const [q, m] of [led([-11.9, -4.4], [-5.1, -15.3], left, 1), led([9.6, -15.3], [12.5, -1.4], right, 1.5)]) { const u = q.attributes.uv; // read left to right from inside
        const p = q.attributes.position, a = Math.atan2(p.getX(0), -p.getZ(0)), b2 = Math.atan2(p.getX(5), -p.getZ(5)); const top = Math.max(...u.array.filter((_, i) => i % 2 === 0)); if (b2 < a) for (let i = 0; i < u.count; i++) u.setX(i, top - u.getX(i)); mesh(g, q, flat({ map: m, side: THREE.DoubleSide })); } }

    // ---- ceiling: wood panels with a round opening, crossing black ribs, hanging track spots ----
    { const wood = tex(1024, 1024, (x, W, Hh) => { const r = rng(17), n = 8; for (let j = 0; j < n * 2; j++) for (let i = 0; i < n; i++) { const X = ((i + (j % 2) * 0.5) * W / n) % W, Y = j * Hh / n / 2, t = r(); for (const ox of [0, -W]) { x.fillStyle = `rgb(${136 + t * 18 | 0},${100 + t * 14 | 0},${84 + t * 12 | 0})`; x.fillRect(X + ox, Y, W / n, Hh / n / 2); x.fillStyle = 'rgba(40,22,16,0.32)'; x.fillRect(X + ox, Y, 2, Hh / n / 2); } x.fillStyle = 'rgba(40,22,16,0.3)'; x.fillRect(0, Y, W, 2); }
        for (let i = 0; i < 5200; i++) { x.fillStyle = r() < 0.5 ? 'rgba(60,34,24,0.16)' : 'rgba(230,190,160,0.1)'; x.fillRect(r() * W, r() * Hh, 20 + r() * 90, 1.2); } }, true);
      const sh = new THREE.Shape(PL.map((p) => new THREE.Vector2(p.x, p.z))), h = new THREE.Path(); h.absarc(CX, CZ, 5.36, 0, Math.PI * 2, true); sh.holes.push(h);
      const c = new THREE.ShapeGeometry(sh, 64), p = c.attributes.position, u = c.attributes.uv; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Z = p.getY(i); p.setXYZ(i, X, H, Z); u.setXY(i, X / 4.8, Z / 4.8); } mesh(g, c, flat({ map: wood, side: THREE.DoubleSide, color: 0xd8cfd2 }));
      const rib = new Bag(), N = 40, R = 16, D = 10.3, w = 0.045, y0 = H - 0.05; const ring = (r, y) => (a) => [Math.cos(a) * r, y, D + Math.sin(a) * r];
      // long arm outward from the point nearest the lamp, short arm back across the middle; the part beyond the wall is outside the room and never seen
      const face = (A, B, c0) => rib.add(sheet(N, 1, (a, t) => (t ? B : A)(-Math.PI / 2 - 0.5 + a * 2.25)), null, c0, 1); face(ring(R - w, y0), ring(R + w, y0), 0x17120f); face(ring(R - w, y0), ring(R - w, H), 0x2c221c); face(ring(R + w, y0), ring(R + w, H), 0x221a16);
      // nested on the near and far side, so they cross left and right of the lamp and once in the middle, as in the photo
      const ms = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < 12; i++) ms.push(M4(CX, 0, CZ).multiply(new THREE.Matrix4().makeScale(sx, 1, sz)).multiply(M4(0, 0, 0, -(i * 7.2 + 2) * Math.PI / 180))); const NR = ms.length; inst(g, rib.geo(), vc2, ms);
      // spots hang from the ribs; white dome cameras and air vents sit between them
      const inR = (x, z) => { let k = 0; for (let i = 0, j = PL.length - 2; i < PL.length - 1; j = i++) { const a = PL[i], b = PL[j]; if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) k = !k; } return k; };
      const sp = [], tips = [], cams = [], vents = new Bag(); for (let i = 0; i < NR; i++) for (const a of [-1.75, -1.3, -1.17, -1.04, -0.9, -0.75]) { const v = V(Math.cos(a) * R, 0, D + Math.sin(a) * R).applyMatrix4(ms[i]); if (inR(v.x * 1.03, v.z * 1.03) && Math.hypot(v.x - CX, v.z - CZ) > 5.7 && rnd() < 0.4) { sp.push(M4(v.x, y0, v.z)); tips.push([v.x, y0 - 0.17, v.z, 0.026]); } }
      const t = new Bag(); t.add(cyl(0.012, 0.012, 0.08, 5), M4(0, -0.03, 0), 0x121010, 1); t.add(cyl(0.032, 0.032, 0.12, 8), M4(0, -0.11, 0), 0x1c1918, 1); inst(g, t.geo(), vc, sp); K.spots(g, tips, 0xffffff, 0xfff0d8, 4, 0.55);
      for (let k = 0; k < 900 && cams.length < 46; k++) { const x = (rnd() - 0.5) * 23, z = -15.5 + rnd() * 26; if (!inR(x * 1.06, z * 1.06) || Math.hypot(x - CX, z - CZ) < 6.1 || cams.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.3)) continue; cams.push([x, z]); if (cams.length % 3 === 0) for (const r of [0.1, 0.17, 0.24]) vents.add(new THREE.TorusGeometry(r, 0.014, 4, 20), M4(x + 0.6, H - 0.01, z, 0, Math.PI / 2), 0xb59a80, 1); }
      const cam = new Bag(); cam.add(cyl(0.085, 0.085, 0.07, 12), M4(0, -0.035, 0), 0xf0ecec, 'auto'); cam.add(new THREE.SphereGeometry(0.075, 12, 6, 0, 7, Math.PI / 2, Math.PI / 2), M4(0, -0.07, 0), 0x26242a, 1); cam.add(cyl(0.079, 0.079, 0.025, 12, true), M4(0, -0.075, 0), 0xffffff, 1); inst(g, cam.geo(), vc, cams.map(([x, z]) => M4(x, H, z, 0, 0, 0, 1.35))); mesh(g, vents.geo(), vc); }

    // ---- the ring lamp ----
    const lamp = new THREE.Group(); lamp.position.set(CX, 0, CZ); g.add(lamp);
    { const b = new Bag(), SEG = 96, tube = (r, y0, y1, cols, bag = b) => { // open cylinder with a vertical colour ramp (bottom -> top)
        const q = sheet(SEG, cols.length - 1, (a, t) => [Math.cos(a * 6.28318530718) * r, y0 + (y1 - y0) * t, Math.sin(a * 6.28318530718) * r]), C = []; cols.forEach((c0) => { const c = lin(c0); for (let i = 0; i <= SEG; i++) C.push(c.r, c.g, c.b); }); q.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); bag.add(q, null, 0xffffff, 1); };
      const flatRing = (r0, r1, y, c) => { const q = new THREE.RingGeometry(r0, r1, SEG); q.rotateX(Math.PI / 2); b.add(q, M4(0, y, 0), c, 1); };
      const LIT = [0x4e311c, 0x7c5430, 0xa87a4a, 0xffefd2, 0xffffff, 0xd8ab72, 0x4a3020];
      flatRing(5.3, 5.48, H - 0.16, 0x120e0c); tube(5.48, H - 0.16, H, [0x120e0c, 0x1c1613]); tube(5.3, H - 0.16, H + 0.5, [0x120e0c, 0x2a1d14]); flatRing(0.1, 5.35, H + 0.5, 0x1a110b);
      // each fin is lit from above, so its upper part burns out and the lower edge stays bronze
      const fin = (r, y, h) => { tube(r, y, y + h, LIT); tube(r - 0.035, y, y + h, LIT); flatRing(r - 0.035, r, y, 0x5a3a20); };
      for (let i = 0; i < 5; i++) fin(5.18 - i * 0.235, 5.53 - i * 0.03, 0.27);
      flatRing(3.9, 4.12, 5.5, 0x0e0b0a); fin(4.02, 4.76, 0.1);
      for (let i = 0; i < 9; i++) fin(3.84 - i * 0.205, 4.84 + i * 0.022, 0.17); flatRing(1.8, 3.95, 5.2, 0x2a1a10);
      tube(1.86, 4.6, 4.68, [0x8a6238, 0xd8ab6c]); flatRing(1.7, 1.86, 4.6, 0x6a4a2c); flatRing(1.0, 1.9, 5.22, 0x120e0c);
      mesh(lamp, b.geo(), vc2);
      const star = (x, cx, cy, R0, c) => { x.save(); x.translate(cx, cy); x.rotate(-0.12); x.strokeStyle = c; x.lineWidth = R0 * 0.17; x.lineJoin = 'round'; x.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 4 / 5; x.lineTo(Math.cos(a) * R0, Math.sin(a) * R0); } x.closePath(); x.stroke(); x.restore(); };
      const band = (r, y0, y1, map, rep) => { const q = sheet(SEG, 1, (a, t) => [Math.sin(a * 6.28318530718) * r, y0 + (y1 - y0) * t, Math.cos(a * 6.28318530718) * r], (a, t) => [a * rep + 0.5, t]); map.wrapS = THREE.RepeatWrapping; mesh(lamp, q, flat({ map, side: THREE.FrontSide })); };
      band(3.95, 4.84, 5.5, tex(2048, 218, (x, W, Hh) => { const q = x.createLinearGradient(0, 0, 0, Hh); q.addColorStop(0, '#04050c'); q.addColorStop(0.6, '#0a1024'); q.addColorStop(1, '#0d1734'); x.fillStyle = q; x.fillRect(0, 0, W, Hh); x.font = '600 132px "Inter","Helvetica Neue",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#59b4ff'; x.shadowBlur = 26; x.fillStyle = '#fff'; for (let i = 0; i < 2; i++) x.fillText('Fortune Smiles On You!', W / 2, Hh / 2 + 6, W * 0.5); }), 4);
      band(1.8, 4.68, 5.2, tex(1024, 186, (x, W, Hh) => { x.fillStyle = '#060913'; x.fillRect(0, 0, W, Hh); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'italic 600 104px "Snell Roundhand","Segoe Script","Brush Script MT",cursive'; x.shadowColor = '#7cc8ff'; x.shadowBlur = 16; x.fillStyle = '#fff'; for (let i = 0; i < 2; i++) { x.fillText('Seven', W * 0.31, Hh * 0.55, W * 0.24); x.fillText('Luck', W * 0.69, Hh * 0.55, W * 0.2); } x.shadowColor = '#ff7a2a'; star(x, W * 0.505, Hh * 0.52, 66, '#ff8a2a'); x.shadowBlur = 0; star(x, W * 0.505, Hh * 0.52, 64, '#f2452a'); }), 4);
      const sea = tex(512, 512, (x, W, Hh) => { const q = x.createLinearGradient(0, 0, W, Hh * 0.4); q.addColorStop(0, '#2a3fd0'); q.addColorStop(0.35, '#e04aa8'); q.addColorStop(0.65, '#8f5cff'); q.addColorStop(1, '#2fb8f0'); x.fillStyle = q; x.fillRect(0, 0, W, Hh); const r = rng(41); for (let i = 0; i < 240; i++) { const y = r() * Hh, X = r() * W, l = 40 + r() * 170; x.strokeStyle = ['rgba(255,255,255,0.28)', 'rgba(255,150,210,0.4)', 'rgba(70,90,255,0.38)', 'rgba(20,20,90,0.3)'][i % 4]; x.lineWidth = 2 + r() * 7; x.beginPath(); x.moveTo(X, y); x.bezierCurveTo(X + l * 0.3, y - 26, X + l * 0.6, y + 26, X + l, y - 6); x.stroke(); } });
      const d = new THREE.CircleGeometry(1.71, 64); d.rotateX(Math.PI / 2); d.translate(0, 4.605, 0); mesh(lamp, d, flat({ map: sea })); }
    { const gl = new THREE.PlaneGeometry(1, 1); gl.rotateX(Math.PI / 2); const q = inst(lamp, gl, add({ color: lin(0xffc27a), opacity: 0.2 }), [M4(0, 4.55, 0, 0, 0, 0, 13)]); q.renderOrder = 3; }

    // ---- furniture ----
    const clear = [], shadows = [], P2 = (x, Z) => [x, -2.77 - Z]; // photo frame -> hall
    // roulette: long green table, wheel under a clear dome at the left end
    const RT = []; [[-3.2, 3.6, -0.06, 1], [3.15, 3.6, 0.06, 1], [-6.5, 5.1, 0.1, 1], [6.5, 5.0, -0.1, 1], [-6.9, 7.2, 0.2, 1], [6.9, 7.0, -0.15, 1]].forEach(([x, Z, ry]) => { const [a, z] = P2(x, Z); RT.push(M4(a, 0, z, ry)); }); RT.push(M4(-7.4, 0, 4.3, 1.2), M4(7.4, 0, 4.3, -1.2 + Math.PI));
    { const body = new Bag(), rim = new Bag(), met = new Bag(), A = 1.24, B = 0.57, y = 0.8;
      body.add(box(2 * A - 0.34, 0.66, 2 * B - 0.36), M4(0, 0.35, 0), 0x2a1512, 'auto'); body.add(box(2 * A - 0.28, 0.06, 2 * B - 0.3), M4(0, 0.03, 0), 0x120b0a, 1);
      const ol = new THREE.Shape(); { const r = 0.2, X = A, Z = B; ol.moveTo(-X + r, -Z); ol.lineTo(X - r, -Z); ol.quadraticCurveTo(X, -Z, X, -Z + r); ol.lineTo(X, Z - r); ol.quadraticCurveTo(X, Z, X - r, Z); ol.lineTo(-X + r, Z); ol.quadraticCurveTo(-X, Z, -X, Z - r); ol.lineTo(-X, -Z + r); ol.quadraticCurveTo(-X, -Z, -X + r, -Z); }
      const top = new THREE.ExtrudeGeometry(ol, { depth: 0.1, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.04, bevelSegments: 3, curveSegments: 6 }); top.rotateX(Math.PI / 2); rim.add(top, M4(0, y - 0.01, 0), 0x2b2524, (v, n) => 0.7 + 0.7 * Math.max(0, n.y));
      const felt = new THREE.PlaneGeometry(2 * A - 0.12, 2 * B - 0.12); felt.rotateX(-Math.PI / 2); felt.translate(0, y + 0.036, 0);
      const ft = tex(1024, 480, (x, W, Hh) => { x.fillStyle = '#e8e4da'; x.fillRect(0, 0, W, Hh); x.fillStyle = '#0d6a3c'; x.fillRect(16, 16, W - 32, Hh - 32); pile(x, W, Hh, 8, 7000, 0.04); const x0 = 400, cw = 40, y0 = 120, ch = 58; x.strokeStyle = '#fff'; x.lineWidth = 3; const red = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
        x.font = 'bold 25px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) { const n = i * 3 + 3 - j; x.fillStyle = red.includes(n) ? '#c4202c' : '#17171a'; x.fillRect(x0 + i * cw + 3, y0 + j * ch + 4, cw - 6, ch - 8); x.strokeRect(x0 + i * cw, y0 + j * ch, cw, ch); x.fillStyle = '#fff'; x.fillText(n, x0 + (i + 0.5) * cw, y0 + (j + 0.5) * ch); }
        x.strokeRect(x0 - 46, y0, 46, ch * 3); x.fillText('0', x0 - 23, y0 + ch * 1.5); for (let i = 0; i < 3; i++) { x.strokeRect(x0 + i * cw * 4, y0 + ch * 3, cw * 4, 44); x.fillText(['1st 12', '2nd 12', '3rd 12'][i], x0 + (i + 0.5) * cw * 4, y0 + ch * 3 + 23); } for (let i = 0; i < 6; i++) x.strokeRect(x0 + i * cw * 2, y0 + ch * 3 + 44, cw * 2, 44); });
      // wheel: wooden bowl, red/black pockets, gold cone
      const WX = -A + 0.5; rim.add(new THREE.TorusGeometry(0.36, 0.045, 8, 28), M4(WX, y + 0.09, 0, 0, Math.PI / 2), 0x8a4a24, (v, n) => 0.6 + 0.8 * Math.max(0, n.y)); body.add(cyl(0.4, 0.36, 0.1, 24, true), M4(WX, y + 0.05, 0), 0x3a1c10, 'auto'); body.add(new THREE.RingGeometry(0.24, 0.35, 28).rotateX(-Math.PI / 2), M4(WX, y + 0.075, 0), 0x6b3418, 1);
      for (let i = 0; i < 36; i++) body.add(new THREE.RingGeometry(0.15, 0.25, 1, 1, i / 36 * 6.28318, 6.28318 / 36).rotateX(-Math.PI / 2), M4(WX, y + 0.08, 0), i ? (i % 2 ? 0xc4202c : 0x141416) : 0x1f9a4a, 1); met.add(new THREE.ConeGeometry(0.15, 0.09, 16), M4(WX, y + 0.12, 0)); met.add(cyl(0.012, 0.02, 0.1, 6), M4(WX, y + 0.19, 0)); met.add(new THREE.SphereGeometry(0.022, 8, 6), M4(WX, y + 0.25, 0));
      const CH = [0xc02232, 0x2c55b8, 0xe9ddc4, 0xd9a520, 0x6b2f94, 0x1d7a45, 0x3aa0c8]; for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) body.add(cyl(0.022, 0.022, 0.05 + ((i * 3 + j) % 4) * 0.015, 8), M4(-0.36 + j * 0.05, y + 0.07, -0.32 + i * 0.062), CH[i], (v, n) => 0.8 + 0.3 * n.y);
      const guard = new Bag(); guard.add(new THREE.SphereGeometry(0.4, 18, 8, 0, 6.2832, 0, Math.PI / 2), M4(WX, y + 0.1, 0, 0, 0, 0, 1, 0.8, 1)); guard.add(cyl(0.56, 0.56, 0.3, 24, true), M4(WX + 0.02, y + 0.15, 0));
      const glow = new THREE.TorusGeometry(0.56, 0.007, 5, 40); glow.rotateX(Math.PI / 2); glow.translate(WX + 0.02, y + 0.3, 0);
      const ms = [inst(g, body.geo(), vc, RT), inst(g, rim.geo(), vc, RT), inst(g, felt, flat({ map: ft }), RT), inst(g, met.geo(), gold, RT), inst(g, guard.geo(), flat({ color: 0xcfe6ee, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }), RT), inst(g, glow, flat({ color: lin(0x66ffb0) }), RT)]; ms[4].renderOrder = 3; clear.push({ at: RT, r: 1.6, meshes: ms }); }
    // half-round card tables: green ones near the walkway, more of them out under the glass
    const DT = { shape: 'D', A: 1.22, B: 0.98, felt: '#12804c', accent: '#d9b25a', rim: 0x2e2a2c, wood: 0x2a1614, pad: 0.075 };
    const DL = [[-3.4, 6.0, 0.25, 1], [3.5, 6.1, -0.2, 1], [-4.2, 7.9, 0.35, 1], [4.7, 8.1, -0.3, 1], [-4.3, 10.4, 0.3, 0], [5.3, 10.6, -0.3, 0], [-7.4, 9.9, 0.4, 0], [8.0, 9.6, -0.4, 0], [-3.9, 12.9, 0.2, 0], [4.9, 13.2, -0.2, 0], [-7.1, 12.7, 0.4, 0], [-3.4, 15.6, 0.1, 0], [3.6, 15.8, -0.1, 0], [6.9, 15.8, -0.2, 0], [-6.7, 15.6, 0.2, 0], [0.3, 17, 0, 0], [-10.8, 8.4, 0.9, 0], [-10.9, 11.4, 0.7, 0], [-10.3, 4.6, 0.9, 1], [10.4, 5.2, -0.9, 1]].map(([x, Z, ry, red]) => [...P2(x, Z), ry, red]);
    DL.push([-6.2, 7.8, 2.5, 1], [6.2, 7.8, -2.5, 1], [-10.2, 1.6, 1.5, 0], [10.2, 1.6, -1.5, 0]);
    const TM = DL.map(([x, z, ry]) => M4(x, 0, z, ry)); { const G = K.table(DT), ms = [inst(g, G.rim, matcap([['#b9b4b6', 0], ['#4a4446', 0.3], ['#262224', 0.7], ['#121012', 1]], [[0.35, 0.25, 0.18, 'rgba(255,255,255,0.6)']]), TM), inst(g, G.felt, flat({ map: K.feltTex(DT) }), TM), inst(g, G.body, vc, TM), inst(g, G.metal, gold, TM)]; ms[0].material.side = ms[2].material.side = THREE.DoubleSide; clear.push({ at: TM, r: 1.55, meshes: ms }); }
    const red = [], blue = [], mons = []; const seat = (m, to, x, z, ry) => { const c = m.clone().multiply(M4(x, 0, z, ry + (rnd() - 0.5) * 0.3)), e = c.elements, q = V();
      // no chair inside a neighbouring table or on another chair
      if (RT.concat(TM).some((t) => { q.set(e[12], 0, e[14]).applyMatrix4(t.clone().invert()); return t !== m && Math.abs(q.x) < 1.5 && q.z > -0.85 && q.z < 1.25; }) || red.concat(blue).some((o) => Math.hypot(o.elements[12] - e[12], o.elements[14] - e[14]) < 0.5)) return;
      to.push(c); shadows.push([e[12], e[14], 0.8, 0.8, 0]); };
    RT.forEach((m, i) => { const e = m.elements, ry = Math.atan2(e[8], e[0]); shadows.push([e[12], e[14], 3.6, 2.1, ry]); [[-0.3, 0.95, Math.PI], [0.3, 0.97, Math.PI], [0.9, 0.95, Math.PI], [1.66, 0.28, -Math.PI / 2], [1.66, -0.3, -Math.PI / 2], [0.45, -0.98, 0], [1.02, -0.98, 0]].forEach(([a, b, r]) => seat(m, red, a, b, r)); const p = V(-0.85, 0, -0.95).applyMatrix4(m); mons.push([p.x, p.z, ry + (e[12] < 0 ? 0.35 : -0.35)]); });
    TM.forEach((m, i) => { const [x, z, ry, r] = DL[i]; shadows.push([x, z, 3.7, 3.2, ry]); K.seats(DT, r ? 5 : 6, 0.46).forEach(([a, b, q]) => seat(m, r ? red : blue, a, b, q)); if (i % 3 === 0) { const p = V(-1.35, 0, -0.5).applyMatrix4(m); mons.push([p.x, p.z, ry]); } });
    // banquet chair: round-topped red back, square gold legs
    { const c = new Bag(), f = new Bag(), bw = (v) => 0.21 * Math.sqrt(Math.max(0.05, 1 - Math.pow(Math.max(0, v), 3) * 0.62));
      pad(7, 9, (u, v) => [u * bw(v), 0.7 + 0.25 * v + 0.0 * u, -0.2 - 0.04 * (v + 1) + 0.03 * u * u], 0.036, c, null, 0xffffff, (v) => 0.7 + 0.3 * Math.min(1, (v.y - 0.4) / 0.4)); pad(5, 5, (u, v) => [u * 0.22, 0.46 + 0.012 * (1 - u * u), 0.02 - v * 0.22], 0.05, c, null, 0xffffff, (v) => (v.y < 0.45 ? 0.55 : 0.95));
      for (const s of [-1, 1]) { f.add(cyl(0.012, 0.011, 0.44, 6), M4(s * 0.19, 0.22, 0.2, 0, -0.05)); f.add(cyl(0.012, 0.011, 0.5, 6), M4(s * 0.18, 0.24, -0.22, 0, 0.1)); f.add(cyl(0.009, 0.009, 0.4, 5), M4(s * 0.185, 0.2, -0.01, 0, Math.PI / 2)); } f.add(cyl(0.009, 0.009, 0.37, 5), M4(0, 0.2, 0.2, 0, 0, Math.PI / 2)); f.add(cyl(0.009, 0.009, 0.37, 5), M4(0, 0.2, -0.22, 0, 0, Math.PI / 2));
      const cloth = matcap([['#e2525a', 0], ['#c02a38', 0.35], ['#8f1526', 0.7], ['#560a16', 1]], [[0.38, 0.28, 0.3, 'rgba(255,170,160,0.35)']]); clear.push({ at: red, r: 0.75, meshes: [inst(g, c.geo(), cloth, red), inst(g, f.geo(), gold, red)] });
      const d = new Bag(), m = new Bag(); pad(6, 6, (u, v) => [u * (0.24 + 0.02 * v), 0.66 + 0.26 * v, -0.2 - 0.035 * (v + 1) + 0.09 * u * u], 0.05, d, null, 0xffffff, (v) => 0.72 + 0.28 * Math.min(1, (v.y - 0.4) / 0.4)); pad(5, 5, (u, v) => [u * 0.25, 0.47, 0.03 - v * 0.24], 0.06, d, null, 0xffffff, (v) => (v.y < 0.46 ? 0.6 : 0.95));
      m.add(cyl(0.028, 0.028, 0.34, 6, true), M4(0, 0.26, 0.02)); for (let i = 0; i < 5; i++) m.add(box(0.04, 0.025, 0.27), M4(0, 0, 0.02, i / 5 * 6.283).multiply(M4(0, 0.06, 0.14, 0, 0.12)));
      const navy = matcap([['#5f86ad', 0], ['#2f5880', 0.35], ['#1b3553', 0.7], ['#0c1a2c', 1]], [[0.38, 0.28, 0.3, 'rgba(190,215,240,0.35)']]), chrome = matcap([['#fff', 0], ['#8a8f9a', 0.4], ['#2c2e36', 0.65], ['#b8bcc6', 1]]); clear.push({ at: blue, r: 0.75, meshes: [inst(g, d.geo(), navy, blue), inst(g, m.geo(), chrome, blue)] }); }
    // portrait result screens on black posts
    { const st = tex(256, 416, (x, W, Hh) => { const q = x.createLinearGradient(0, 0, 0, Hh); q.addColorStop(0, '#1a2a78'); q.addColorStop(0.5, '#5a1f78'); q.addColorStop(1, '#c01a48'); x.fillStyle = q; x.fillRect(0, 0, W, Hh); const r = rng(6); x.fillStyle = '#fff'; x.fillRect(18, 16, 120, 20); x.fillStyle = '#ffd84a'; x.fillRect(150, 16, 84, 20); for (let j = 0; j < 9; j++) for (let i = 0; i < 6; i++) { x.fillStyle = ['#e03040', '#17171c', '#e03040', '#17171c', '#1f9a4a'][Math.floor(r() * 4.3)]; x.fillRect(18 + i * 37, 54 + j * 25, 32, 20); x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(28 + i * 37, 60 + j * 25, 12, 8); }
        x.lineWidth = 12; for (let i = 0; i < 18; i++) { x.strokeStyle = i % 2 ? '#e03040' : '#101014'; x.beginPath(); x.arc(W / 2, 348, 44, i / 18 * 6.283, (i + 1) / 18 * 6.283); x.stroke(); } x.fillStyle = '#e9c25a'; x.beginPath(); x.arc(W / 2, 348, 24, 0, 7); x.fill(); });
      const at = mons.map(([x, z, ry]) => M4(x, 0, z, ry)), b = new Bag(), y = 1.42; b.add(cyl(0.03, 0.03, 1.0, 8), M4(0, 0.5, -0.02), 0x18161a, 1); b.add(cyl(0.2, 0.22, 0.03, 14), M4(0, 0.015, -0.02), 0x18161a, 1); b.add(box(0.5, 0.82, 0.06), M4(0, y, 0), 0x101014, 'auto'); const p = new THREE.PlaneGeometry(0.45, 0.76); p.translate(0, y, 0.032); clear.push({ at, r: 0.7, meshes: [inst(g, b.geo(), vc, at), inst(g, p, flat({ map: st }), at)] }); }
    // planters: long octagon boxes of dark brick with broad leaves, either side of the narrow part of the walkway
    { const oct = (a, b, c) => { const s = new THREE.Shape(); [[-a + c, -b], [a - c, -b], [a, -b + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
      const brick = tex(512, 256, (x, W, Hh) => { x.fillStyle = '#1d1412'; x.fillRect(0, 0, W, Hh); const r = rng(12); for (let j = 0; j < 8; j++) for (let i = -1; i < 7; i++) { const t = r(), X = i * 80 + (j % 2) * 40; x.fillStyle = `rgb(${62 + t * 34 | 0},${46 + t * 26 | 0},${42 + t * 24 | 0})`; x.fillRect(X + 2, j * 32 + 2, 76, 28); } }, true);
      const b = new THREE.ExtrudeGeometry(oct(1.4, 0.8, 0.5), { depth: 0.58, bevelEnabled: false }); b.rotateX(-Math.PI / 2); const cap = new Bag(), sh2 = oct(1.45, 0.85, 0.52); sh2.holes.push(oct(1.3, 0.7, 0.46)); const cg = new THREE.ExtrudeGeometry(sh2, { depth: 0.05, bevelEnabled: false }); cg.rotateX(-Math.PI / 2); cap.add(cg, M4(0, 0.57, 0), 0x4a3833, 'auto'); const so = new THREE.ShapeGeometry(oct(1.32, 0.72, 0.46)); so.rotateX(-Math.PI / 2); cap.add(so, M4(0, 0.54, 0), 0x1d130e, 1);
      const leaf = sheet(4, 6, (u, v) => { const s = (u - 0.5) * 2, w = 0.082 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + v * 0.94)), 0.75); return [s * w, 0.02 + Math.abs(s) * 0.02 + 0.09 * Math.sin(v * 2.2), v * 0.34 - 0.0]; }), lv = new Bag(), r = rng(58), G = [0x2f7a34, 0x4c9a3e, 0x226029, 0x6fb352, 0x3a8a3a];
      for (let i = 0; i < 90; i++) { const X = (r() * 2 - 1) * 1.15, Z = (r() * 2 - 1) * 0.55, h = 0.62 + r() * 0.62 * (1 - 0.3 * Math.abs(X)), a = r() * 6.283; lv.add(cyl(0.006, 0.008, h - 0.5, 4, true), M4(X, 0.5 + (h - 0.5) / 2, Z), 0x3f6b2c, 0.8); for (let k = 0; k < 4; k++) lv.add(leaf, M4(X, h - k * 0.12, Z, a + k * 2.2, 0.15 + r() * 0.5 - 0.35, 0, 0.75 + r() * 0.55), G[Math.floor(r() * 5)], (v) => 0.5 + 0.5 * Math.min(1, Math.max(0, (v.y - 0.55) / 0.55))); }
      const at = [M4(-3.45, 0, -4.05, 0.1), M4(3.45, 0, -4.05, -0.1)]; shadows.push([-3.45, -4.05, 4, 2.6, 0.1], [3.45, -4.05, 4, 2.6, -0.1]); { const u = b.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 1.05, u.getY(i) / 0.58); }
      clear.push({ at, r: 1.75, meshes: [inst(g, b, flat({ map: brick }), at), inst(g, cap.geo(), vc, at), inst(g, lv.geo(), vc2, at)] }); }
    // stage under the ring with three navy banners and a black counter
    { const b = new Bag(), z = -13.2; b.add(cyl(2.0, 2.05, 0.34, 8), M4(0.1, 0.17, z, 0.39), 0x17131a, 'auto'); b.add(cyl(1.95, 1.95, 0.02, 8), M4(0.1, 0.35, z, 0.39), 0x3c2f3c, 1); b.add(box(1.25, 0.85, 0.8), M4(2.5, 0.425, z + 0.7, 0.05), 0x141216, 'auto'); b.add(box(1.32, 0.04, 0.86), M4(2.5, 0.87, z + 0.7, 0.05), 0x3a343c, 1); mesh(g, b.geo(), vc); shadows.push([0.1, z, 5.4, 5.2, 0], [2.5, z + 0.7, 2.2, 1.8, 0]);
      const bn = tex(256, 448, (x, W, Hh) => { const q = x.createLinearGradient(0, 0, 0, Hh); q.addColorStop(0, '#0d1c3a'); q.addColorStop(1, '#122a52'); x.fillStyle = q; x.fillRect(0, 0, W, Hh); x.strokeStyle = '#d9a94a'; x.lineWidth = 5; x.strokeRect(9, 9, W - 18, Hh - 18); x.fillStyle = '#e6c070'; x.textAlign = 'center'; x.font = 'bold 62px "Inter",sans-serif'; x.fillText('LUCKY', W / 2, 150, W - 44); for (let i = 0; i < 7; i++) x.fillRect(48 + (i % 3) * 8, 210 + i * 26, W - 96 - (i % 3) * 16, 8); x.fillStyle = '#c8962e'; x.fillRect(30, 396, W - 60, 24); });
      const q = new Bag(), f = new Bag(); for (let i = 0; i < 3; i++) { const m = M4(-0.72 + i * 0.86, 1.02, z + 2.12 - Math.abs(i - 1) * 0.1, (i - 1) * 0.16); f.add(new THREE.PlaneGeometry(0.8, 1.36), m.clone().multiply(M4(0, 0, 0.022))); q.add(box(0.84, 1.42, 0.04), m, 0x8a6a34, 'auto'); q.add(box(0.7, 0.3, 0.3), m.clone().multiply(M4(0, -0.86, 0)), 0x1a161c, 'auto'); } mesh(g, q.geo(), vc); mesh(g, f.geo(), flat({ map: bn })); }
    // slot bank out on the right, a second one along the front wall (ours)
    { const s = []; for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) { s.push([9.4 + i * 0.8, -13.2 - j * 2.5, 0, (i * 3 + j) % 4]); s.push([9.4 + i * 0.8, -13.75 - j * 2.5, Math.PI, (i + j + 2) % 4]); } for (let i = 0; i < 7; i++) s.push([-2.4 + i * 0.8, 11.9, Math.PI, (i * 3 + 1) % 4]); for (let i = 0; i < 5; i++) for (const q of [-1, 1]) s.push([q * 14.4, -2 + i * 0.8, -q * Math.PI / 2, (i * 3 + 2) % 4]); K.slots(g, s, K.slotTex()); }
    K.plants(g, [[9, -18.6, 1.2], [-7.4, -17.6, 1.2], [-4.8, -18.6, 1.1], [4.6, -19, 1.2], [-13, -3, 1.2], [13.2, -6.2, 1.2], [-4.4, 11.6, 1.1], [4.4, 11.6, 1.1]]);
    K.ropes(g, [[[-4.7, -10.3], [-6.2, -10.5], [-7.6, -10.2]], [[5.2, -10.7], [6.6, -10.9], [8, -10.4]]], gold);
    K.shadows(g, shadows, 0.01, 0.62);
    // The camera can rise into the lamp when it looks down from the back: hide the lamp while it is that close.
    const p = V(), step = K.clearView(g, clear); g.userData.update = (camera) => { step(camera); g.worldToLocal(p.copy(camera.position)); lamp.visible = !(p.y > 4.2 && Math.hypot(p.x - CX, p.z - CZ) < 6.6); };
    return g;
  }

  let kit = null;
  window.ChibionHalls = {
    SCALE,
    // height of the ceiling above the floor and the radius the camera must stay in, in scene units
    BOUNDS: { casino: { ceil: 5.7 * SCALE, r: 12.6 }, lotte: { ceil: 4.7 * SCALE, r: 12.6 }, coex: { ceil: 4.9 * SCALE, r: 12.6 } },
    build(id, THREE, floorY) {
      kit = kit || makeKit(THREE);
      const g = ({ lotte: buildLotte, coex: buildCoex, casino: buildDragon })[id](THREE, { kit });
      { // Dark box around the whole hall: at zoom level 1 the page showed through a floor strip in DRAGON and a wall gap in COEX.
        const b = new THREE.Box3().setFromObject(g), size = b.getSize(new THREE.Vector3()), box = new THREE.BoxGeometry(size.x + 0.4, size.y + 0.2, size.z + 0.4);
        const back = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: ({ lotte: 0x2a1c18, coex: 0x2a2028, casino: 0x2a0c10 })[id], side: THREE.BackSide }));
        b.getCenter(back.position); back.name = 'backdrop'; g.add(back);
      }
      g.name = id + 'Hall'; g.scale.setScalar(SCALE); g.position.y = floorY;
      g.traverse((o) => { o.castShadow = false; o.receiveShadow = false; if (o.isMesh) o.raycast = () => {}; });
      return g;
    }
  };
})();
