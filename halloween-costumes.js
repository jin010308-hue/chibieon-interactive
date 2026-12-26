// Halloween costumes modelled from the user's five photos (Dracula, Frankenstein's monster, jack-o'-lantern, zombie, witch).
// Loaded after reference-costumes.js and before the main script; nothing runs until a costume is built.
// Numbers are photo pixels: `photo()` turns a pixel into app units with the chip ring (radius 0.85) as the ruler.
// The photos show the front only; sides and backs are interpretation.
// `look` changes the character's own body (skin, ears, hidden face parts) and is undone by COS_LOOK in index.html.
const HALLOWEEN_COSTUMES = (() => {
  'use strict';
  const { PI, ZC, clamp01, sm01, mix, profile, restArms, seeded, columnSdf, surfaceOf, metal, gridGeo, mesh, weldSeam, tube, sphere, lathe, pinTo, armGroups, fuse, blob, limb, at, add, leather, plate, roundRect, armAt, skinOf, bandage } = REFERENCE_COSTUMES.kit;
  const LIST = [], HEAD_Y = 1.64;
  // photo pixel → app units. cx, cy, r = chip ring in the photo
  const photo = (cx, cy, r) => { const u = r / 0.85; return { u, x: (X) => (X - cx) / u, y: (Y) => HEAD_Y - (Y - cy) / u, hy: (Y) => (cy - Y) / u, p: (X, Y) => [(X - cx) / u, HEAD_Y - (Y - cy) / u], h: (X, Y) => [(X - cx) / u, (cy - Y) / u] }; };
  // crop helper: pixels read off an enlarged crop (origin ox, oy, zoom k)
  const crop = (P, ox, oy, k) => ({ x: (X) => P.x(X / k + ox), y: (Y) => P.y(Y / k + oy), p: (X, Y) => P.p(X / k + ox, Y / k + oy), h: (X, Y) => P.h(X / k + ox, Y / k + oy), s: (d) => d / k / P.u });
  const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
  const lerpPts = (pts) => (x) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) return mix(pts[i - 1][1], pts[i][1], (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0])); return pts[pts.length - 1][1]; };
  // hand-rubbed vinyl: nearly flat colour, faint clouds and dents (the photos' toy finish)
  const vinyl = (hex, { rough = 0.62, k = 0.07, bump = 0.003, seed = 5, dark = '#000000', light = '#ffffff', extra = {} } = {}) => leather(hex, { dark, light, k, rough, bump, grain: 420, seed, extra });
  const plain = (hex, rough = 0.6, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: srgbColor(hex), roughness: rough, metalness: 0, envMapIntensity: 0.35 }, extra));
  // object-space uv for meshes without a natural one
  const posUV = (geo, s = 1.1) => { const P = geo.attributes.position, uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { uv[i * 2] = (P.getX(i) + P.getZ(i) * 0.7) * s + 0.5; uv[i * 2 + 1] = (P.getY(i) + P.getZ(i) * 0.4) * s; } geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo; };
  // surface-nets mesh of an SDF at a given cell size
  function solid(sdf, min, max, cell, mat) {
    const g = buildSDFMesh(sdf, { min, max }, min.map((v, i) => Math.max(6, Math.round((max[i] - v) / cell))), '#ffffff', '#ffffff', () => 1);
    g.deleteAttribute('color'); return mesh(posUV(g), mat);
  }
  // same, in the character's own shaded skin (follows the look's skin tone)
  function skinSolid(sdf, min, max, cell, skin, shade) {
    const g = buildSDFMesh(sdf, { min, max }, min.map((v, i) => Math.max(6, Math.round((max[i] - v) / cell))), skin.dark, skin.light, shade);
    return mesh(posUV(g), matFace);
  }
  const NORMAL_SKIN = { dark: '#efb43a', light: '#ffdb74' };
  const torsoShade = (x, y, z, nx, ny, nz) => 0.35 + ny * 0.32 + nz * 0.22 + (y / 1.05) * 0.18;

  // ---------- sheet with thickness ----------
  // P(u, v) = middle of the cloth; du × dv points to the outer side. Closed rounded edges; own material inside.
  // `flex()` re-reads P (capes that make room for a raised arm).
  function sheet(P, nu, nv, t, outer, inner = null, { flip = false, closedU = false, uvS = 1.1 } = {}) {
    const E = 3, W = nu + 1, sg = flip ? -1 : 1, Q = [], N = [], T = V3(), B = V3();
    const sample = () => {
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) Q[j * W + i] = P(i / nu, j / nv);
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const l = closedU && i === 0 ? nu - 1 : Math.max(0, i - 1), r = closedU && i === nu ? 1 : Math.min(nu, i + 1);
        T.subVectors(Q[j * W + r], Q[j * W + l]); B.subVectors(Q[Math.min(nv, j + 1) * W + i], Q[Math.max(0, j - 1) * W + i]);
        const n = V3().crossVectors(T, B); N[j * W + i] = n.lengthSq() > 1e-16 ? n.normalize().multiplyScalar(sg) : V3(0, 1, 0);
      }
    };
    const split = (k, n, open) => { if (!open) return [Math.min(n, Math.max(0, k)), 0, 0]; const i = k - E; return i < 0 ? [0, -1, -i / E] : i > n ? [n, 1, (i - n) / E] : [i, 0, 0]; };
    const rowsU = closedU ? nu : nu + 2 * E, rowsV = nv + 2 * E, half = t / 2;
    const shape = (u, v) => {
      const [i, su, ku] = split(Math.round(u * rowsU), nu, !closedU), [j, sv, kv] = split(Math.round(v * rowsV), nv, true);
      const q = Q[j * W + i], n = N[j * W + i], k = Math.max(ku, kv); if (!k) return q.clone().addScaledVector(n, half);
      const a = k * PI, d = V3(); // edge: half circle from the outer face to the inner face
      if (su) d.addScaledVector(V3().subVectors(q, Q[j * W + i - su]).normalize(), su ? ku : 0);
      if (sv) d.addScaledVector(V3().subVectors(q, Q[(j - sv) * W + i]).normalize(), kv);
      if (d.lengthSq() > 1e-12) d.normalize();
      return q.clone().addScaledVector(d, Math.sin(a) * half).addScaledVector(n, Math.cos(a) * half);
    };
    const inside = (u, v) => { const o = Math.round(v * nv) * W + Math.round(u * nu); return Q[o].clone().addScaledVector(N[o], -half * 0.98); };
    const turn = (g) => { const I = g.index.array; for (let k = 0; k < I.length; k += 3) { const a = I[k]; I[k] = I[k + 1]; I[k + 1] = a; } return g; };
    sample();
    const oG = gridGeo(rowsU, rowsV, shape), iG = gridGeo(nu, nv, inside); if (flip) turn(oG); else turn(iG);
    oG.computeVertexNormals(); iG.computeVertexNormals(); posUV(oG, uvS); posUV(iG, uvS);
    const g = new THREE.Group(), o = mesh(oG, outer), n = mesh(iG, inner || outer); g.add(o, n);
    if (closedU) { weldSeam(o, rowsU); weldSeam(n, nu); }
    g.userData.flex = () => {
      sample();
      [[oG, rowsU, rowsV, shape], [iG, nu, nv, inside]].forEach(([G, a, b, f]) => { const A = G.attributes.position; for (let j = 0, k = 0; j <= b; j++) for (let i = 0; i <= a; i++, k++) { const p = f(i / a, j / b); A.setXYZ(k, p.x, p.y, p.z); } A.needsUpdate = true; G.computeVertexNormals(); });
    };
    return g;
  }
  // cloth around the body: S = surfaceOf(...), angles aL → aR, rows y0(a) → y1(a)
  function wrap(S, { aL = -PI, aR = PI, y0, y1, lift = 0.01, t = 0.02, nu = 120, nv = 18, mat, inner = null, closed = false, uvS }) {
    const f = (v) => (typeof v === 'function' ? v : () => v), L = f(aL), R = f(aR), Y0 = f(y0), Y1 = f(y1), LF = f(lift);
    return sheet((u, v) => { const a0 = mix(L(v), R(v), u), y = mix(Y0(a0), Y1(a0), v), a = mix(L(v), R(v), u); return S.p(a, y, LF(a, y)); }, nu, nv, t, mat, inner, { closedU: closed, uvS });
  }
  // ---------- pillow cut from a front outline ----------
  // signed distance table of a closed outline (− inside)
  function outlineField(L, H = 0.004, M = 0.05) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; L.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    x0 -= M; y0 -= M; x1 += M; y1 += M; const NX = Math.ceil((x1 - x0) / H) + 1, NY = Math.ceil((y1 - y0) / H) + 1, g = new Float32Array(NX * NY), n = L.length;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const x = x0 + i * H, y = y0 + j * H; let best = 1e9, ins = false;
      for (let k = 0, m = n - 1; k < n; m = k++) { const ax = L[m][0], ay = L[m][1], bx = L[k][0], by = L[k][1], ex = bx - ax, ey = by - ay, t = clamp01(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)), dx = x - ax - ex * t, dy = y - ay - ey * t, d = dx * dx + dy * dy; if (d < best) best = d; if ((ay > y) !== (by > y) && x < ax + (y - ay) / (by - ay) * ex) ins = !ins; }
      g[j * NX + i] = (ins ? -1 : 1) * Math.sqrt(best);
    }
    const f = (x, y) => { const X = Math.min(NX - 1.001, Math.max(0, (x - x0) / H)), Y = Math.min(NY - 1.001, Math.max(0, (y - y0) / H)), i = X | 0, j = Y | 0, u = X - i, v = Y - j, o = j * NX + i; return (g[o] * (1 - u) + g[o + 1] * u) * (1 - v) + (g[o + NX] * (1 - u) + g[o + NX + 1] * u) * v + Math.max(0, x0 - x, x - x0 - (NX - 1) * H, y0 - y, y - y0 - (NY - 1) * H); };
    return Object.assign(f, { box: [x0 + M, y0 + M, x1 - M, y1 - M] });
  }
  // closed Catmull-Rom through the points; points marked [x, y, 1] stay sharp corners
  function curve(P, per = 6) {
    const n = P.length, o = [];
    for (let i = 0; i < n; i++) { const b = P[i], c = P[(i + 1) % n], a = b[2] ? b : P[(i + n - 1) % n], d = c[2] ? c : P[(i + 2) % n]; for (let k = 0; k < per; k++) { const t = k / per, t2 = t * t, t3 = t2 * t; o.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } }
    return o;
  }
  // cushion on the base surface z = base(x, y): thickness T, extra height D in the middle, edge radius rho, `carve` = grooves
  function puff(outline, mat, { T = 0.03, D = 0.02, rho = 0.02, back = 0.03, dome = 0.12, cell = 0.01, base = () => 0, carve = null, H = 0.004, field = null, keep = false } = {}) {
    const d2 = field || outlineField(outline, H), [x0, y0, x1, y1] = d2.box, m = cell * 2;
    let z0 = 1e9, z1 = -1e9; for (let j = 0; j <= 14; j++) for (let i = 0; i <= 14; i++) { const x = mix(x0, x1, i / 14), y = mix(y0, y1, j / 14); if (d2(x, y) > cell * 2) continue; const z = base(x, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const sdf = (x, y, z) => {
      const d = d2(x, y); if (d > 0.05) return d; const b = base(x, y), s = clamp01(-d / dome), top = b + T + D * s * s * (3 - 2 * s) - (carve ? carve(x, y, d) : 0);
      const qa = d + rho, qb = z - top + rho; return Math.max(Math.hypot(Math.max(qa, 0), Math.max(qb, 0)) + Math.min(Math.max(qa, qb), 0) - rho, b - back - z);
    };
    const o = solid(sdf, [x0 - m, y0 - m, z0 - back - m], [x1 + m, y1 + m, z1 + T + D + m], cell, mat); if (keep) o.userData.sdf = sdf; return o;
  }
  // leaf: rays from (cx, cy) to the outline, so the silhouette is exact; veins are pressed into the front
  function leafPatch(outline, [cx, cy], mat, { T = 0.014, D = 0.012, rho = 0.012, base = () => 0, carve = null, rays = 22 } = {}) {
    const M = outline.length, F = rays, geo = gridGeo(M, F + 4, (u, v) => {
      const o = outline[Math.round(u * M) % M], j = Math.round(v * (F + 4)), t = j <= F ? 1 - (1 - j / F) ** 1.35 : (F + 4 - j) / 4, x = cx + (o[0] - cx) * t, y = cy + (o[1] - cy) * t, d = (1 - t) * Math.hypot(o[0] - cx, o[1] - cy), b = base(x, y);
      if (j > F) return V3(x, y, b - T * 0.45 * Math.sqrt(clamp01(1 - (1 - Math.min(1, d / rho)) ** 2)));
      return V3(x, y, b + T * 0.55 * Math.sqrt(clamp01(1 - (1 - Math.min(1, d / rho)) ** 2)) + D * sm01(d / 0.07) - (carve ? carve(x, y) * sm01(d / 0.012) : 0));
    }); const I = geo.index.array;
    let A = 0; for (let i = 0; i < M; i++) { const p = outline[i], q = outline[(i + 1) % M]; A += p[0] * q[1] - q[0] * p[1]; }
    if (A > 0) for (let k = 0; k < I.length; k += 3) { const a = I[k]; I[k] = I[k + 1]; I[k + 1] = a; }
    geo.computeVertexNormals(); return weldSeam(mesh(posUV(geo), mat), M);
  }
  // groove along a polyline: 1 on the line → 0 at distance w
  const groove = (pts, w) => (x, y) => { let b = 1e9; for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], ex = pts[i][0] - ax, ey = pts[i][1] - ay, t = clamp01(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)); b = Math.min(b, (x - ax - ex * t) ** 2 + (y - ay - ey * t) ** 2); } const d = Math.sqrt(b) / w; return d < 1 ? (1 - d * d) ** 2 : 0; };
  const line = (pts, per = 8) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => V3(x, y, 0)), false, 'centripetal'); return c.getPoints((pts.length - 1) * per).map((p) => [p.x, p.y]); };

  // rounded sole plate, y 0 … h
  const slabGeo = (w, l, h, round = 2.5, b = 0.006) => { const P = [[0, 0], [1 - b / w, 0], [1, b], [1, h - b], [1 - b / w, h], [0, h]]; return posUV(gridGeo(56, 5, (u, v) => { const [k, y] = P[Math.round(v * 5)], a = -u * PI * 2, C = Math.cos(a), Q = Math.sin(a); return V3(Math.sign(C) * Math.pow(Math.abs(C), 2 / round) * w * k, y, Math.sign(Q) * Math.pow(Math.abs(Q), 2 / round) * l * k); })); };

  // ---------- face and body surface ----------
  const onFace = (x, y, off = 0) => getFaceSurfacePoint(x, y, off).pos;
  const faceTube = (pts, r, mat, off = 0.004, seg = 24) => limb(pts.map(([x, y, k = 1]) => [...onFace(x, y, off).toArray(), r * k]), mat, { seg, rad: 10 });
  const faceBase = (x, y) => { const q = 1 - (x * x + y * y) / (FACE_R * FACE_R); return FACE_CZ + FACE_RZ * Math.sqrt(Math.max(0.0004, q)); };
  // stitched scar: line + cross threads. place(x, y, off) → point
  function scar(place, a, b, n, len, r, mat, { lineR = r * 0.7, bend = 0, threadR = r } = {}) {
    const g = new THREE.Group(), dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L, P = (t, s) => { const o = bend * Math.sin(t * PI) + s; return place(a[0] + dx * t + nx * o, a[1] + dy * t + ny * o, s ? r * 0.35 : 0).toArray(); };
    g.add(limb([0, 0.25, 0.5, 0.75, 1].map((t, i) => [...P(t, 0), lineR * [0.35, 1, 1, 1, 0.35][i]]), mat, { seg: 18, rad: 7 }));
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, h = len / 2; g.add(limb([[...P(t - 0.02, -h), threadR * 0.8], [...P(t, 0.0001), threadR * 1.05], [...P(t + 0.02, h), threadR * 0.8]], mat, { seg: 8, rad: 7 })); }
    return g;
  }
  // cloth patch sewn on a surface S: centre (a, y), size w × h, turned by rot, wavy border + stitches [side 0..3, position −1..1]
  function sewnPatch(S, a, y, w, h, rot, mat, thread, { t = 0.014, lift = 0.012, stitches = [], tl = 0.045, tr = 0.0058, seed = 3, rag = 0.05, skew = 0 } = {}) {
    const g = new THREE.Group(), rnd = seeded(seed * 91), wob = Array.from({ length: 24 }, () => (rnd() - 0.5) * 2), c = Math.cos(rot), s = Math.sin(rot);
    const P = (X, Y, o) => { const X2 = X + Y * skew, x = X2 * c - Y * s, q = X2 * s + Y * c; return S.p(a + x / S.r(a, y), y + q, o); };
    const W = (k, i) => 1 + rag * (Math.sin(k * 5 + i * 2.3) * 0.6 + wob[Math.min(23, Math.round((k + 1) * 5) + i * 3)] * 0.6);
    g.add(sheet((u, v) => { const X = u * 2 - 1, Y = v * 2 - 1; return P(X * w / 2 * mix(1, W(Y, X > 0 ? 0 : 1), Math.abs(X)), Y * h / 2 * mix(1, W(X, Y > 0 ? 2 : 3), Math.abs(Y)), lift + 0.004 * (1 - X * X) * (1 - Y * Y)); }, 14, 14, t, mat));
    stitches.forEach(([side, k]) => { const o = side % 2 ? [0, side === 1 ? -1 : 1] : [side ? -1 : 1, 0], q = o[0] ? [o[0] * w / 2, k * h / 2] : [k * w / 2, o[1] * h / 2], e = (d, z) => P(q[0] + o[0] * d, q[1] + o[1] * d, z).toArray(); g.add(limb([[...e(-tl * 0.5, lift + t * 0.6), tr * 0.8], [...e(0, lift + t * 0.6 + tr * 0.8), tr], [...e(tl * 0.5, lift * 0.4 + tr * 0.6), tr * 0.8]], thread, { seg: 8, rad: 7 })); });
    return g;
  }
  // sleeve around the arm axis: radius profile r(y), hem y0(angle), angle 0 = front
  const sleeve = (r, y0, y1, mat, { t = 0.018, nu = 72, nv = 14, zs = 0.92, inner = null } = {}) => { const Y0 = typeof y0 === 'function' ? y0 : () => y0; return sheet((u, v) => { const a = u * PI * 2, y = mix(Y0(a), y1, v), R = r(y); return V3(Math.sin(a) * R, y, Math.cos(a) * R * zs); }, nu, nv, t, mat, inner, { closedU: true }); };
  // closed shoulder so the sleeve top never looks open
  const shoulder = (r, y, mat, zs = 0.92) => { const m = lathe([[r, y], [r * 0.97, y + 0.03], [r * 0.80, y + 0.062], [r * 0.45, y + 0.082], [0.001, y + 0.088]], mat, 40); m.scale.z = zs; return m; };
  // torn edge: teeth of random width and depth around the full circle
  function torn(n, base, amp, seed, { min = 0.35 } = {}) {
    const rnd = seeded(seed), k = []; let s = 0; const w = Array.from({ length: n * 2 }, () => 0.6 + rnd() * 0.8), W = w.reduce((a, b) => a + b, 0);
    w.forEach((q, i) => { k.push([s / W * PI * 2, base + (i % 2 ? -1 : 1) * amp * (min + (1 - min) * rnd()) * 0.5]); s += q; }); k.push([PI * 2, k[0][1]]);
    const f = lerpPts(k); return (a) => f(((a % (PI * 2)) + PI * 2) % (PI * 2));
  }
  // Hands stay Chibion's own round mitten on every costume (user decision): no thumbs, fingers or photo-style hands.
  // paws: rounded foot with toe creases around the leg end
  function paws(skin, { toes = 2, depth = 0.016, w = 0.156, l = 0.172, h = 0.112, z = 0.052 } = {}) {
    const g = new THREE.Group();
    [-1, 1].forEach((s) => {
      const cx = s * 0.174, xs = toes === 2 ? [-0.044, 0.044] : [0];
      const f = (x, y, Z) => {
        const X = x - cx, e = (Math.pow(Math.pow(Math.abs(X / w), 2.5) + Math.pow(Math.abs((y - 0.012) / h), 2.3) + Math.pow(Math.abs((Z - z) / l), 2.4), 1 / 2.4) - 1) * 0.10;
        const crease = Z > 0.08 ? depth * sm01((Z - 0.12) / 0.07) * sm01((0.105 - y) / 0.04) * xs.reduce((q, t) => q + Math.exp(-(((X - t) / 0.0085) ** 2)), 0) : 0;
        return smax(smin(e + crease, torsoSdf(x, y, Z) - 0.003 + 0.009 * sm01((y - 0.105) / 0.045), 0.03), 0.004 - y, 0.012);
      };
      g.add(skinSolid((x, y, Z) => Math.max(f(x, y, Z), y - 0.155, 0.006 - s * x), [cx - 0.18, -0.02, -0.17], [cx + 0.18, 0.17, 0.25], 0.0088, skin, torsoShade));
    });
    return g;
  }
  // swirl forelock of the photos: outline traced from the photo, carved strands
  function swirlHair(deep = 0.017) {
    const HAIR = photo(512, 348, 244), HC = crop(HAIR, 420, 160, 4), L = curve([[370, 60], [480, 75], [590, 130], [655, 205], [667, 265], [655, 320], [620, 370], [603, 393], [620, 420], [655, 437], [667, 454], [650, 480], [590, 515], [500, 545], [400, 557], [300, 545], [200, 500], [125, 430], [85, 350], [72, 280], [82, 215], [120, 150], [190, 100], [270, 70]].map((q) => HC.h(...q)).reverse(), 8), a = groove(line([[0.145, 0.565], [0.105, 0.50], [0.098, 0.42], [0.135, 0.345], [0.200, 0.285], [0.240, 0.268]]), 0.075), b = groove(line([[-0.200, 0.470], [-0.180, 0.385], [-0.120, 0.312], [-0.030, 0.262], [0.075, 0.236]]), 0.060), c = groove(line([[0.205, 0.530], [0.185, 0.455], [0.190, 0.385], [0.215, 0.335]]), 0.045);
    return puff(L, null, { keep: true, T: FORELOCK.T, D: FORELOCK.D + 0.006, rho: FORELOCK.rho, back: FORELOCK.back, dome: 0.2, cell: 0.0072, base: forelockBaseZ, carve: (x, y, d) => deep * a(x, y) * sm01(-d / 0.03) + deep * 0.36 * b(x, y) * sm01(-d / 0.03) + deep * 0.5 * c(x, y) * sm01(-d / 0.03), H: 0.0035 });
  }
  // Costume hair that takes the TEXTURE but not the color theme: its shape and colours go onto the character's own forelock mesh
  // (COS_HAIR in index.html), so fur, bricks, glass, yarn … treat it like the default forelock. Old approach: a separate mesh
  // with its own vinyl material, which stayed plain in every texture.
  function wearHair(c, m, dark, light, look = {}) {
    const g = m.geometry, N = g.attributes.normal, D = srgbColor(dark), W = srgbColor(light), a = new Float32Array(N.count * 3), q = new THREE.Color();
    for (let i = 0; i < N.count; i++) { q.copy(D).lerp(W, clamp01(0.3 + N.getY(i) * 0.34 + N.getZ(i) * 0.12)); a.set([q.r, q.g, q.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); c.hair({ geo: g, sdf: m.userData.sdf, dark, light, ...look });
  }
  // fang under the mouth line
  const fang = (x, y, len, w, mat) => { const g = blob((X, Y, Z) => { const k = clamp01((y - Y) / len), hw = w * Math.sqrt(Math.max(0.0001, 1 - k * k * 0.98)); return Math.max((Math.hypot(X - x, (Z) / 0.8) - hw) * 0.8, Y - y, y - len - Y); }, [x, y - len * 0.35, 0], mat, { nu: 18, nv: 14, max: 0.12 }); const p = onFace(x, y - len * 0.4, 0.004); g.position.z = p.z; return g; };
  // costume-made expression parts replace the character's own set k while keeping its timing
  const own = (g) => g.children.slice();
  const follow = (pairs) => () => pairs.forEach(([mine, sets]) => { mine.visible = [].concat(sets).some((s) => s.visible); });

  // the photo's chip ring where it differs from the character's (segment seams, chips and dents). Only for the plain material:
  // every other texture owns the ring (geometry, uv, shader), so there the normal ring stays.
  function customRing({ deep = false, relief, segs = 512, rough = 0.62, tint = null, seams = false }) {
    // seams: vertices gather at the segment borders so a narrow groove stays crisp with fewer triangles
    const ANG = []; if (seams) { for (let k = 0; k < 16; k++) { const m = (k + 0.5) / 16 * PI * 2; for (let j = 0; j < 7; j++) ANG.push(m - PI / 8 + 0.045 + (PI / 8 - 0.09) * j / 7); for (let j = 0; j < 14; j++) ANG.push(m - 0.045 + 0.09 * j / 14); } ANG.push(ANG[0] + PI * 2); segs = ANG.length - 1; }
    const { inner, outer, depth, bevel } = CHIP_RING, halfD = depth / 2, prof = [];
    const arc = (cr, cz, a0, a1) => { for (let k = 0; k <= 5; k++) { const a = mix(a0, a1, k / 5); prof.push([cr + Math.cos(a) * bevel, cz + Math.sin(a) * bevel, Math.cos(a), Math.sin(a)]); } };
    arc(inner + bevel, halfD - bevel, PI, PI / 2);
    { const rs = Array.from({ length: 19 }, (_, k) => mix(inner + bevel, outer - bevel, (k + 1) / 20)); if (seams) { const q = mix(inner, outer, 1 - CHIP_STRIPE_DEPTH); for (let i = rs.length - 1; i >= 0; i--) if (Math.abs(rs[i] - q) < 0.022) rs.splice(i, 1); for (let k = -6; k <= 6; k++) rs.push(q + k * 0.0034); rs.sort((a, b) => a - b); } rs.forEach((r) => prof.push([r, halfD, 0, 1])); }
    arc(outer - bevel, halfD - bevel, PI / 2, 0); for (let k = 1; k < 9; k++) prof.push([outer, mix(halfD - bevel, -halfD + bevel, k / 9), 1, 0]);
    arc(outer - bevel, -halfD + bevel, 0, -PI / 2); prof.push([(inner + outer) / 2, -halfD, 0, -1]); arc(inner + bevel, -halfD + bevel, -PI / 2, -PI); prof.push(prof[0]);
    const n = prof.length - 1, geo = gridGeo(segs, n, (u, v) => { const a = seams ? ANG[Math.round(u * segs)] : u * PI * 2, [r, z, nr, nz] = prof[Math.round(v * n)], [d, dr] = relief(a, r, z, nz); const R = r - nr * d - (dr || 0), Z = z - nz * d; return V3(Math.cos(a) * R, Math.sin(a) * R, Z); }, (u, v) => { const r = prof[Math.round(v * n)][0]; return [seams ? ANG[Math.round(u * segs)] / (PI * 2) : u, clamp01((r - inner) / (outer - inner))]; });
    { const I = geo.index.array; for (let k = 0; k < I.length; k += 3) { const t = I[k]; I[k] = I[k + 1]; I[k + 1] = t; } }
    geo.computeVertexNormals(); const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: rough, metalness: 0, envMapIntensity: 0.3 }), m = weldSeam(mesh(geo, mat), segs);
    m.position.copy(maneRing.position); m.rotation.x = maneRing.rotation.x; m.name = 'hw_ring'; let key = '';
    const paint = () => {
      const th = COLOR_THEMES.find((q) => q.id === state.activeThemeId) || COLOR_THEMES[0]; if (key === th.id) return; key = th.id; if (mat.map) mat.map.dispose();
      const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const x = c.getContext('2d'); x.fillStyle = th.baseHex; x.fillRect(0, 0, 2048, 512); x.fillStyle = th.stripeHex; const D = deep ? 512 : 512 * CHIP_STRIPE_DEPTH;
      for (let k = 0; k <= 8; k++) x.fillRect(k * 256 - 64, 0, 128, D);
      if (tint) tint(x, 2048, 512); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; mat.map = t; mat.needsUpdate = true;
    };
    return { mesh: m, on: () => TEXTURE.mode === 'clay', update: () => { m.visible = TEXTURE.mode === 'clay'; if (m.visible) { paint(); m.rotation.z = maneRing.rotation.z; } } };
  }

  // ---------- living surfaces ----------
  // `glsl` defines vec3 sfx(vec3 p, vec3 n) = displacement in object space. Normals follow through the displacement's
  // gradient, the shadow gets the same motion. Every map entry of `u` is a shared { value } uniform.
  function alive(m, key, glsl, u) {
    const patch = (mat, normals) => {
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, u);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + glsl).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += sfx(position, normal);');
        if (normals) sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
{ vec3 d0 = sfx(position, normal); const float e = 0.012;
  vec3 jx = sfx(position + vec3(e, 0.0, 0.0), normal) - d0, jy = sfx(position + vec3(0.0, e, 0.0), normal) - d0, jz = sfx(position + vec3(0.0, 0.0, e), normal) - d0;
  objectNormal = normalize(objectNormal - vec3(dot(jx, objectNormal), dot(jy, objectNormal), dot(jz, objectNormal)) / e); }`);
      };
      mat.customProgramCacheKey = () => 'secret-' + key + (normals ? '' : '-depth');
    };
    patch(m.material, true);
    if (m.castShadow) { m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); patch(m.customDepthMaterial, false); }
    m.frustumCulled = false; m.userData.keep = true; return m;
  }
  // ---------- cape ----------
  // One closed cloth; the tail comes out from under it and lifts its lower edge. (Old: two halves with a round hole for the tail,
  // rejected by the user.) keys: [v, side x, back depth, y] for back → side, edge: [v, x, y, z] = front edge that lies over the
  // shoulder and arm; both take the side (−1 / +1 = character's x). rest = arm angles above which a side folds back behind the arm.
  // drape: the arms hang under the cloth (Dracula). It lies on a slightly raised arm and folds back only for a real wave. (Old: it folded
  // half back while petting, and the sleeve and hand came through the shoulder.)
  function tailCape(c, { name, keys, edge, rest, fold = 0.02, hem = () => 0, zc = 0.03, t = 0.020, outer, inner, nu = 128, nv = 44, top = 0.72, drape = false }) {
    const side = [-1, 1].map((s) => { const K = keys(s), E = edge(s); return { x: lerpSm(K.map((k) => [k[0], k[1]])), e: [1, 2, 3].map((i) => lerpSm(E.map((k) => [k[0], k[i]]))) }; }), K0 = keys(1), RZ = lerpSm(K0.map((k) => [k[0], k[2]])), Y = lerpSm(K0.map((k) => [k[0], k[3]])), raise = [0, 0];
    const ARM = [leftArmPivot, rightArmPivot].map((p) => ({ o: p.position, d: V3(), h: V3(), z: -9, x: 0 })), e3 = V3(), u3 = V3(), reach = 0.41;
    // keep the cloth outside the arm (a capsule, thicker towards the hand) and let it hang down straight from the hand
    const over = (p, i, v) => { const f = sm01((v - 0.02) / 0.16); // the neckline stays put, under the collar and ring
      const { o, d, h } = ARM[i], l = Math.min(reach, Math.max(0, e3.subVectors(p, o).dot(d))), out = (need) => {
          const q = e3.length(), k = 0.03; if (q > need + k) return; const w = (k - Math.abs(need - q)) / k, to = Math.max(need, q) + (w > 0 ? w * w * k * 0.25 : 0);
          // leave the arm away from the body, also where the point already lies on the arm's inner side
          u3.set(p.x, 0, p.z - zc).normalize(); u3.y = 0.5; u3.addScaledVector(d, -u3.dot(d)).normalize(); u3.multiplyScalar(0.12).add(e3).normalize();
          const m = e3.dot(u3), g = -m + Math.sqrt(Math.max(0, m * m + to * to - q * q)); if (g > 0) p.addScaledVector(u3, g * f);
        };
      e3.addScaledVector(d, -l); out(mix(0.145, 0.198, sm01(l / 0.2)));
      if (p.y < h.y && raise[i] < 1) { e3.set(p.x - h.x, 0, p.z - h.z); out(0.198 * (1 - 0.35 * clamp01((h.y - p.y) / 0.35)) * (1 - raise[i])); }
      return p;
    };
    const aim = (i, pivot) => { const q = ARM[i], s = i * 2 - 1, z = Math.max(0.5, s * pivot.rotation.z), x = pivot.rotation.x; if (Math.abs(z - q.z) < 0.015 && Math.abs(x - q.x) < 0.015) return false; q.z = z; q.x = x; q.d.set(0, -1, 0).applyEuler(new THREE.Euler(x, 0, s * z)); q.h.copy(q.o).addScaledVector(q.d, reach); return true; };
    if (drape) { aim(0, leftArmPivot); aim(1, rightArmPivot); }
    const m = sheet((u, v) => { const p = shape(u, v); return drape ? over(p, u < 0.5 ? 0 : 1, v) : p; }, nu, nv, t, outer.clone(), inner.clone()); m.name = name;
    function shape(u, v) {
      const U = u * 2 - 1, i = U < 0 ? 0 : 1, s = i * 2 - 1, q0 = Math.abs(U), R = raise[i] * sm01((v - 0.03) / 0.15), a = mix(PI, 1.05, R) * (0.72 * q0 + 0.28 * q0 * q0 * q0); // columns are denser at the tail
      const rx = side[i].x(v), near = sm01(a / 0.8), w = fold * v * (0.75 + 0.25 * v) * mix(Math.sin(s * a * 6.2 + 0.6), Math.sin(a * 6.2 + 0.6), near), y = Y(v) + mix(hem(s * a, v), hem(a, v), near); // no crease at the back centre
      if (a <= PI / 2) return V3(s * Math.sin(a) * (rx + w), y, zc - Math.cos(a) * (RZ(v) + w) - R * 0.05 * sm01((a - 0.5) / 0.5));
      const q = a - PI / 2, [ex, ey, ez] = side[i].e.map((f) => f(v));
      return V3(s * (ex + (rx + w * Math.cos(q) - ex) * Math.cos(q)), mix(y, ey, sm01(q / (PI / 2))), zc + (ez - zc) * Math.sin(q));
    }
    // The lift runs on the GPU so it can follow a fast wag every frame. uLift = the point of the hem that lies on the tail stem,
    // uCape = axis z, height where the lift starts, height and radius of the resting hem at the back centre.
    const LIFT = { value: V3() }, CAPE = { value: new THREE.Vector4(zc, top, Y(1) + hem(0, 1), RZ(1) + fold * 0.2) };
    const tailAt = () => { LIFT.value.set(0, 0.076, -0.262).applyQuaternion(tailPivot.quaternion).add(tailPivot.position); }; tailAt();
    m.children.forEach((q) => { alive(q, 'cape-lift', `uniform vec3 uLift; uniform vec4 uCape;
vec3 sfx(vec3 p, vec3 n) {
  vec2 q = vec2(p.x, uCape.x - p.z), l = vec2(uLift.x, uCape.x - uLift.z); float r = max(length(q), 1e-4), a = atan(q.x, q.y), ac = atan(l.x, l.y);
  float s = abs(a - ac) * 0.37, k = pow(1.0 - smoothstep(0.052, 0.285, s), 1.25) * (1.0 - smoothstep(1.2, 1.5, abs(a)));
  float h = (uCape.y - p.y) / (uCape.y - uCape.z), t = max(h, 0.0), e = 0.75 * (1.0 - pow(max(1.0 - t, 0.0), 2.2)) + 0.25 * t; // rows bunch up towards the hem
  float dy = k * (uCape.y - (uCape.y - uLift.y) * e - min(p.y, uCape.y));
  float m = min(t, 1.05); m *= m;
  float dr = k * m * (length(l) - uCape.w) + m * (0.050 * exp(-pow((s - 0.150) / 0.050, 2.0)) - 0.022 * exp(-pow((s - 0.255) / 0.040, 2.0)) + 0.022 * exp(-pow((s - 0.345) / 0.045, 2.0)));
  return vec3(q.x / r * dr, dy, -q.y / r * dr); }`, { uLift: LIFT, uCape: CAPE }); q.onBeforeRender = tailAt; });
    const fold01 = [0, 0], back = [false, false]; let last = COS.t;
    const swingOver = (i, pivot, dt) => { const s = i * 2 - 1, z = Math.max(s * pivot.rotation.z, Math.abs(pivot.rotation.x) * 0.9); back[i] = z > (back[i] ? 0.80 : 0.88); fold01[i] = clamp01(fold01[i] + (back[i] ? dt : -dt) / 0.18); const k = sm01(fold01[i]), n = k !== raise[i]; raise[i] = k; return aim(i, pivot) || n; };
    const swing = (i, pivot) => { const s = i * 2 - 1, k = sm01((Math.max(s * pivot.rotation.z, Math.abs(pivot.rotation.x) * 0.9) - rest[i]) / 0.40), n = Math.abs(k - raise[i]); if (n < 0.012 && (k > 0 && k < 1 || n === 0)) return false; raise[i] = k; return true; };
    c.body(m); c.afterArms(() => { tailAt(); const dt = Math.min(0.1, Math.max(0, COS.t - last)), f = drape ? swingOver : swing; last = COS.t; const l = f(0, leftArmPivot, dt), r = f(1, rightArmPivot, dt); if (l || r) m.userData.flex(); });
    return m;
  }
  const lerpSm = (pts) => { const xs = pts.map((p) => p[0]), c = new THREE.CatmullRomCurve3(pts.map((p) => V3(p[0], p[1], 0)), false, 'centripetal').getPoints(120); return (v) => { if (v <= xs[0]) return pts[0][1]; if (v >= xs[xs.length - 1]) return pts[pts.length - 1][1]; let i = 1; while (i < c.length - 1 && c[i].x < v) i++; const a = c[i - 1], b = c[i]; return mix(a.y, b.y, clamp01((v - a.x) / (b.x - a.x || 1))); }; };
  // five-pointed / four-pointed star outline
  const star = (n, R, r, rot = 0) => Array.from({ length: n * 2 }, (_, i) => { const a = rot + i * PI / n, q = i % 2 ? r : R; return [Math.sin(a) * q, Math.cos(a) * q, i % 2 ? 0 : 0]; });

  // ==================== 드라큘라 ====================
  {
    const F = photo(512, 348, 244), C = crop(F, 270, 500, 3), SKIN = { dark: '#f3c564', light: '#ffe698' };
    LIST.push({
      id: 'dracula', name: '드라큘라', icon: '🧛', group: 'halloween', speech: '오늘 밤은 유난히 달이 붉군요… 크르릉! 🧛',
      disposeOnUnequip: true, armMax: 1.42, arms: restArms({ z: -0.45, x: 0.04 }, { z: 0.45, x: 0.04 }),
      look: { skin: SKIN, limb: '#ffe494', cheek: '#f0a3a0', earInner: '#f3bb7c', hides: () => own(browsNormal) },
      build(c) {
        const black = vinyl('#2b2b2e', { rough: 0.58, light: '#5a5a60', seed: 11 }), red = vinyl('#8f1620', { rough: 0.62, dark: '#3a0508', light: '#c8323c', k: 0.14, seed: 12 }), white = vinyl('#f1efee', { rough: 0.7, dark: '#c9c4c4', k: 0.10, seed: 13 }), silk = vinyl('#c4202f', { rough: 0.42, dark: '#8c1220', light: '#f0606a', k: 0.10, seed: 14 });
        const body = new THREE.Group(); body.name = 'dracula_body';
        // shirt and waistcoat
        const S0 = surfaceOf((x, y, z) => torsoSdf(x, y, z, false) - 0.006, 0.30, 0.88), S = surfaceOf(columnSdf({ a: (y) => 0.337, b: (y) => 0.252 - 0.115 * sm01((y - 0.52) / 0.36), pad: 0.016, k: 0.03, n: 2.2 }), 0.28, 0.88);
        body.add(wrap(S0, { aL: -0.95, aR: 0.95, y0: 0.47, y1: 0.84, lift: 0.004, t: 0.012, nu: 40, nv: 12, mat: white }));
        body.add(wrap(S0, { aL: -0.10, aR: 0.10, y0: 0.47, y1: 0.84, lift: 0.011, t: 0.008, nu: 6, nv: 12, mat: white }));
        { const b = lathe([[0.001, 0.009], [0.012, 0.008], [0.0165, 0.003], [0.0165, -0.004]], white, 20); b.rotation.x = PI / 2; const h = new THREE.Group(); h.add(b); pinTo(h, S0, 0, C.y(435) + 0.026, 0.020); body.add(h); }
        // hem: straight at the sides, two points in front, notch in the middle
        const xs = [[-0.60, 0.440], [-0.335, 0.428], [-0.111, 0.330], [-0.004, 0.396], [0.111, 0.330], [0.335, 0.428], [0.60, 0.440]], hemX = lerpPts(xs), hem = (a) => (Math.abs(a) > 1.45 ? 0.434 : hemX(Math.sin(a) * S.r(a, 0.36)));
        const vee = (a) => (Math.abs(a) > 1.3 ? 0.86 : Math.min(0.86, 0.562 + Math.abs(Math.sin(a) * S.r(a, 0.6)) * 1.05)), open = S.at(-0.026, 0.45);
        body.add(wrap(S, { aL: -PI, aR: open + 0.10, y0: hem, y1: vee, lift: 0.002, t: 0.020, nu: 96, nv: 20, mat: black }), wrap(S, { aL: open, aR: PI, y0: hem, y1: vee, lift: 0.010, t: 0.020, nu: 96, nv: 20, mat: black }));
        [532, 595].forEach((Y) => { const b = lathe([[0.001, 0.013], [0.010, 0.012], [0.0175, 0.008], [0.021, 0.001], [0.021, -0.006]], black, 24), h = new THREE.Group(); b.rotation.x = PI / 2; h.add(b); pinTo(h, S, S.at(0.014, C.y(Y)), C.y(Y) + 0.026, 0.021); body.add(h); });
        // bow tie: two cushions and a knot; its top edge stays under the ring
        const bow = new THREE.Group(), hy = profile([[0, 0.034], [0.06, 0.056], [0.13, 0.082], [0.185, 0.086], [0.21, 0.080]]), hz = profile([[0, 0.030], [0.08, 0.050], [0.16, 0.052], [0.21, 0.036]]);
        const wing = (x, y, z) => { const X = Math.abs(x), Y = y - 0.004 * Math.cos(X * 16), a = hy(X), b = hz(X), e = (Math.pow(Math.pow(Math.abs(Y / a), 2.7) + Math.pow(Math.abs(z / b), 2.3), 1 / 2.5) - 1) * Math.min(a, b) * 0.86, cr = z > 0 ? 0.007 * sm01((0.12 - X) / 0.09) * (Math.exp(-(((Y - 0.012) / 0.007) ** 2)) + Math.exp(-(((Y + 0.016) / 0.007) ** 2))) : 0; return smax(e + cr, X - 0.197 + 0.05 * (1 - Math.abs(Y) / 0.09) * 0.18, 0.030); };
        bow.add(solid(wing, [-0.22, -0.11, -0.07], [0.22, 0.11, 0.075], 0.0072, silk));
        bow.add(blob((x, y, z) => (Math.pow(Math.pow(Math.abs(x / 0.044), 3) + Math.pow(Math.abs(y / 0.052), 3.2) + Math.pow(Math.abs((z - 0.012) / 0.058), 2.6), 1 / 3) - 1) * 0.04 + (z > 0 ? 0.004 * (Math.exp(-(((x - 0.014) / 0.005) ** 2)) + Math.exp(-(((x + 0.016) / 0.005) ** 2))) : 0), [0, 0, 0.01], silk, { nu: 40, nv: 26, max: 0.12 }));
        bow.position.set(-0.002, 0.744, 0.268); bow.rotation.x = -0.10; bow.name = 'dracula_bow'; c.body(bow, 'neck'); // gives way to a scarf
        fuse(body); c.body(body);
        // cape and standing collar
        const keys = [[0, 0.20, 0.15, 0.775], [0.12, 0.345, 0.20, 0.805], [0.22, 0.462, 0.245, 0.785], [0.34, 0.562, 0.285, 0.705], [0.52, 0.632, 0.335, 0.525], [0.7, 0.676, 0.385, 0.370], [0.86, 0.707, 0.420, 0.245], [1, 0.728, 0.450, 0.140]];
        const edge = [[0, 0.185, 0.722, 0.205], [0.12, 0.32, 0.722, 0.236], [0.24, 0.460, 0.676, 0.222], [0.36, 0.562, 0.598, 0.165], [0.52, 0.618, 0.470, 0.115], [0.7, 0.655, 0.330, 0.095], [0.86, 0.685, 0.210, 0.090], [1, 0.706, 0.112, 0.085]];
        const wave = (a, v) => sm01((v - 0.6) / 0.4) * 0.026 * Math.cos(a * 5.4 - 0.5) * (1 - sm01((a - 1.2) / 0.3));
        tailCape(c, { name: 'dracula_cape', keys: () => keys, edge: () => edge, drape: true, hem: wave, t: 0.028, outer: black, inner: red });
        const T = [[0, 1.075, -0.425], [0.27, 1.085, -0.405], [0.48, 1.075, -0.330], [0.645, 1.035, -0.190], [0.756, 0.935, -0.020]], B = [[0, 0.752, -0.120], [0.12, 0.752, -0.105], [0.19, 0.752, -0.045], [0.225, 0.766, 0.080], [0.190, 0.768, 0.225]];
        const crv = (K) => new THREE.CatmullRomCurve3(K.slice().reverse().map(([x, y, z]) => V3(-x, y, z)).concat(K.slice(1).map((k) => V3(...k))), false, 'centripetal'), tc = crv(T), bc = crv(B);
        const collar = sheet((u, v) => { const a = bc.getPoint(u), b = tc.getPoint(u), k = Math.abs(u * 2 - 1), m = V3(mix(a.x, b.x, 0.55), mix(a.y, b.y, mix(0.03, 0.42, k ** 3)), mix(a.z, b.z, mix(0.92, 0.45, k ** 4))); return a.multiplyScalar((1 - v) ** 2).addScaledVector(m, 2 * v * (1 - v)).addScaledVector(b, v * v); }, 72, 18, 0.030, black, red, { flip: true }); collar.name = 'dracula_collar'; c.body(collar);
        // white short sleeves with a turned-up cuff
        const arms = armGroups(); ['L', 'R'].forEach((k) => { arms[k].add(sleeve((y) => mix(0.154, 0.112, sm01((y + 0.2) / 0.20)), -0.205, 0.0, white), sleeve((y) => 0.160 + (y < -0.2 ? 0.002 : 0), -0.215, -0.150, white, { t: 0.016, nv: 5 })); fuse(arms[k]); }); c.sleeves(arms);
        // head: slicked forelock and fangs
        wearHair(c, swirlHair(), '#1a1618', '#38313a');
        const fangs = new THREE.Group(), ivory = plain('#fbfaf6', 0.35); [-1, 1].forEach((s) => fangs.add(fang(s * 0.103, -0.205, 0.056, 0.0225, ivory))); fangs.name = 'dracula_fangs'; c.head(fangs); c.onUpdate(follow([[fangs, [mouthWGroup, mouthSmileGroup]]]));
      }
    });
  }
  // ==================== 프랑켄슈타인의 괴물 ====================
  {
    const F = photo(512, 368, 240), B = crop(F, 320, 560, 4), H = crop(F, 335, 200, 4), SKIN = { dark: '#5cb394', light: '#a0dfc8' };
    LIST.push({
      id: 'frankenstein', name: '프랑켄슈타인의 괴물', icon: '🧟‍♂️', group: 'halloween', speech: '으어… 무섭지 않아요… 친구 해 줄래요? ⚡',
      disposeOnUnequip: true, armMax: 1.42, arms: restArms({ z: -0.52, x: 0.04 }, { z: 0.52, x: 0.04 }),
      look: { skin: SKIN, limb: '#98d9c1', cheek: '#f2a0a4', earInner: '#5fb498', hides: () => own(browsNormal) },
      build(c) {
        const UP = 0.022, coatM = vinyl('#33343a', { rough: 0.56, light: '#666a78', k: 0.12, bump: 0.003, seed: 21 }), shirtM = vinyl('#5a5352', { rough: 0.66, light: '#8a8180', k: 0.14, bump: 0.008, seed: 22 }), pantsM = vinyl('#35353a', { rough: 0.64, light: '#5e5e66', k: 0.12, bump: 0.003, seed: 23 }), bootM = vinyl('#303138', { rough: 0.46, light: '#646874', k: 0.10, bump: 0.002, seed: 24 }), patchM = vinyl('#6b5f59', { rough: 0.78, light: '#94867e', k: 0.16, bump: 0.008, seed: 25 }), thread = plain('#1b1a1c', 0.7), steel = metal('#74787c', 0.40);
        const body = new THREE.Group(); body.name = 'franken_body';
        // torn shirt
        const S0 = surfaceOf(columnSdf({ a: () => 0.338, b: (y) => 0.236 - 0.125 * sm01((y - 0.52) / 0.36), pad: 0.010, k: 0.03, n: 2.2 }), 0.26, 0.90);
        const top = lerpPts([[605, 215], [640, 235], [662, 283], [702, 266], [742, 270], [768, 326], [800, 264], [838, 262], [868, 274], [900, 232], [930, 210]].map((p) => { const q = B.p(...p); return [q[0], q[1] + UP]; }));
        const low = lerpPts([[560, 640], [600, 640], [638, 664], [677, 606], [738, 678], [800, 656], [820, 628], [858, 652], [890, 624], [925, 658], [980, 640]].map((p) => { const q = B.p(...p); return [q[0], q[1] + UP]; }));
        const X0 = (a, y) => Math.sin(a) * S0.r(a, y);
        body.add(wrap(S0, { aL: -0.95, aR: 0.95, y0: (a) => low(X0(a, 0.41)), y1: (a) => (Math.abs(a) > 0.75 ? 0.80 : top(X0(a, 0.75))), lift: 0.006, t: 0.018, nu: 150, nv: 18, mat: shirtM }));
        { const g = new THREE.Group(), pl = (x, y, o) => S0.p(S0.at(x, y), y, 0.0135 + o); // crease and mended tear
          g.add(limb([[755, 490], [800, 474], [850, 436], [888, 384]].map((p, i) => { const q = B.p(...p); return [...pl(q[0], q[1] + UP, 0).toArray(), [0.0015, 0.007, 0.0075, 0.0015][i]]; }), shirtM, { seg: 20, rad: 8 }));
          g.add(scar(pl, [B.x(620), B.y(362) + UP], [B.x(706), B.y(406) + UP], 3, 0.026, 0.0034, thread, { bend: -0.004 }), scar(pl, [B.x(622), B.y(420) + UP], [B.x(700), B.y(408) + UP], 2, 0.022, 0.0030, thread)); body.add(g); }
        // trousers with ragged ends
        const hemL = torn(9, 0.178, 0.070, 31), hemR = torn(9, 0.180, 0.066, 45);
        const pants = (x, y, z) => { const s = x < 0 ? -1 : 1, a = Math.atan2(x - s * 0.176, z - 0.042), h = (s < 0 ? hemL : hemR)(a); return smax(smax(torsoSdf(x, y, z, false) - 0.022, (h - y) * 0.62, 0.012), y - 0.52, 0.01); };
        body.add(solid(pants, [-0.39, 0.12, -0.24], [0.39, 0.54, 0.31], 0.0102, pantsM));
        { const S1 = surfaceOf((x, y, z) => torsoSdf(x, y, z, false) - 0.022, 0.30, 0.52, 96, 14); body.add(tube([[0, 0.345], [0, 0.39], [0.001, 0.43], [0, 0.47]].map(([x, y]) => S1.p(S1.at(x, y), y, 0.0005)), 0.0028, thread, 16, 6), tube([[0.030, 0.47], [0.030, 0.42], [0.024, 0.378], [0.004, 0.36]].map(([x, y]) => S1.p(S1.at(x, y), y, 0.0005)), 0.0022, thread, 20, 6)); }
        // boots: round toe, ankle shaft, welted sole
        [-1, 1].forEach((s) => {
          const cx = s * 0.203, toe = (x, y, z) => (Math.pow(Math.pow(Math.abs((x - cx) / 0.150), 2.4) + Math.pow(Math.abs((y - 0.03) / 0.142), 2.2) + Math.pow(Math.abs((z - 0.075) / 0.198), 2.3), 1 / 2.3) - 1) * 0.12;
          const shaft = (x, y, z) => Math.min(Math.max(torsoSdf(x, y, z, false) - 0.010, y - 0.26, -0.004 - s * x), Math.hypot((x - s * 0.180) / 1.0, (z - 0.036) / 1.0) - 0.164 - 0.012 * sm01((y - 0.12) / 0.10) + Math.max(0, y - 0.29) * 4);
          body.add(solid((x, y, z) => smax(smin(toe(x, y, z), shaft(x, y, z), 0.045), 0.03 - y, 0.008), [cx - 0.19, 0.0, -0.17], [cx + 0.19, 0.31, 0.29], 0.0125, bootM));
          const so = mesh(slabGeo(0.160, 0.210, 0.052), bootM); so.position.set(cx, 0, 0.075); body.add(so);
          body.add(tube(Array.from({ length: 28 }, (_, i) => { const a = i / 28 * PI * 2, C = Math.cos(a), Q = Math.sin(a); return [cx + Math.sign(C) * Math.pow(Math.abs(C), 0.80) * 0.157, 0.055, 0.075 + Math.sign(Q) * Math.pow(Math.abs(Q), 0.80) * 0.206]; }), 0.0085, bootM, 90, 8, true));
        });
        // coat: two fronts around to the back, vent for the tail
        const S = surfaceOf(columnSdf({ a: (y) => 0.352 + 0.045 * sm01((0.72 - y) / 0.42), b: (y) => 0.262 - 0.112 * sm01((y - 0.50) / 0.38), bb: (y) => 0.262 - 0.11 * sm01((y - 0.52) / 0.36) + 0.03 * sm01((0.5 - y) / 0.2), pad: 0.020, k: 0.03, n: 2.25 }), 0.20, 0.90);
        const HL = [[325, 752], [345, 755], [362, 742], [378, 770], [396, 756], [430, 780], [472, 722], [545, 803], [575, 780], [606, 610]], HR = [[935, 610], [968, 790], [990, 798], [1064, 720], [1092, 748], [1158, 776], [1172, 740], [1196, 756], [1214, 752]];
        const front = (pts) => pts.map((p) => { const q = B.p(...p); return [S.at(Math.max(-0.392, Math.min(0.392, q[0])), 0.30), q[1] + UP]; }), fl = front(HL), fr = front(HR), back = torn(22, 0.292, 0.085, 52);
        const hem = (a) => { const f = a < 0 ? fl : fr, lo = f[0][0], hi = f[f.length - 1][0]; return a >= lo && a <= hi ? lerpPts(f)(a) : back(a); };
        const edge = (s) => { const f = lerpPts([[0.24, 0.192], [0.40, 0.146], [0.56, 0.136], [0.80, 0.146]]); return (v) => { const y = mix(0.27, 0.86, v); return s * S.at(f(y), Math.min(0.88, y)); }; };
        const eL = edge(-1), eR = edge(1), vent = (v) => { const y = mix(0.27, 0.86, v); return 0.30 * Math.sqrt(Math.max(0, 1 - ((y - 0.40) / 0.13) ** 2)); };
        const coat = (L, R) => sheet((u, v) => { const a = mix(L(v), R(v), u), y = mix(hem(a), 0.86, v); return S.p(a, y, 0.004 + 0.006 * Math.sin(a * 9) * sm01((0.5 - y) / 0.2)); }, 150, 22, 0.024, coatM);
        body.add(coat((v) => -PI + vent(v), eL), coat(eR, (v) => PI - vent(v)));
        // lapels
        const zf = (x, y) => { const a = S.at(x, Math.min(0.88, Math.max(0.21, y))); return S.p(a, Math.min(0.88, Math.max(0.21, y)), 0.012).z; };
        [[[[596, 205], [462, 165], [474, 222], [536, 238], [480, 292], [596, 478], [612, 440], [614, 300]]], [[[934, 205], [1080, 165], [1068, 222], [1000, 238], [1060, 292], [946, 478], [934, 440], [932, 300]]]].forEach(([q]) => body.add(puff(q.map((p) => { const [x, y] = B.p(...p); return [x, y + UP]; }), coatM, { T: 0.017, D: 0.004, rho: 0.009, back: 0.02, dome: 0.04, cell: 0.0082, base: zf })));
        // buttons, button holes, patches
        [540, 650].forEach((Y) => { const b = lathe([[0.001, 0.012], [0.012, 0.011], [0.019, 0.006], [0.0215, -0.002], [0.0215, -0.008]], bootM, 24), h = new THREE.Group(); b.rotation.x = PI / 2; h.add(b); const y = B.y(Y) + UP; pinTo(h, S, S.at(B.x(548), y), y, 0.017); body.add(h); });
        [[968, 1000, 540, 535], [980, 1014, 652, 645]].forEach(([a, b, y0, y1]) => body.add(limb([[a, y0, 0.0022], [(a + b) / 2, (y0 + y1) / 2, 0.0040], [b, y1, 0.0022]].map(([X, Y, r]) => { const [x, y] = B.p(X, Y); return [...S.p(S.at(x, y + UP), y + UP, 0.0165).toArray(), r]; }), thread, { seg: 10, rad: 7 })));
        const put = (s, X, Y, w, h, rot, o) => { const [x, y] = B.p(X, Y); body.add(sewnPatch(S, S.at(x, y + UP), y + UP, w, h, rot, patchM, thread, o)); };
        put(0, 418, 556, 0.098, 0.125, -0.10, { lift: 0.018, seed: 4, stitches: [[0, -0.7], [0, 0], [0, 0.6], [3, -0.2], [3, 0.45], [2, -0.4], [2, 0.3]].map(([a, b]) => [a === 3 ? 3 : a, b]), tl: 0.040 });
        put(1, 1112, 508, 0.098, 0.135, 0.16, { lift: 0.018, seed: 8, stitches: [[0, -0.55], [0, 0.35], [1, -0.35], [1, 0.4], [2, -0.3], [2, 0.5]], tl: 0.040 });
        { const S1 = surfaceOf((x, y, z) => torsoSdf(x, y, z, false) - 0.024, 0.18, 0.40, 144, 16), [x, y] = B.p(1048, 822); body.add(sewnPatch(S1, S1.at(x, y + 0.02), y + 0.02, 0.066, 0.044, 0.22, patchM, thread, { lift: 0.004, t: 0.010, seed: 12, rag: 0.16, stitches: [[0, -0.5], [0, 0.1], [0, 0.7], [1, 0], [2, -0.4], [2, 0.3], [3, 0]], tl: 0.022, tr: 0.0034 })); }
        // neck bolts: hexagonal head, collar, threaded shaft; they leave the shoulders under the ring
        [-1, 1].forEach((s) => { const g = new THREE.Group(), hx = new THREE.CylinderGeometry(0.084, 0.084, 0.066, 6), hd = mesh(hx, steel); hd.rotation.y = 0.25; g.add(hd);
          g.add(lathe([[0.001, 0.040], [0.060, 0.040], [0.074, 0.033], [0.074, 0.028]], steel, 36), lathe([[0.001, -0.040], [0.066, -0.040], [0.076, -0.033], [0.076, -0.028]].reverse(), steel, 36));
          const th = [[0.030, -0.04]]; for (let i = 0; i < 8; i++) { const y = -0.048 - i * 0.0155; th.push([0.036, y], [0.0445, y - 0.006], [0.0445, y - 0.0095]); } th.push([0.038, -0.178], [0.038, -0.34]); g.add(lathe(th.reverse(), steel, 30));
          g.rotation.z = -s * PI / 2; g.position.set(s * 0.565, 0.868, -0.01); g.name = 'franken_bolt'; body.add(g); });
        fuse(body); c.body(body);
        // sleeves with torn cuffs and one sewn patch each
        const arms = armGroups(); ['L', 'R'].forEach((k) => { const s = k === 'L' ? -1 : 1, g = arms[k], r = (y) => mix(0.166, 0.116, sm01((y + 0.27) / 0.30)), h = torn(9, -0.235, 0.085, 60 + s); g.add(sleeve(r, (a) => h(a), 0.02, coatM, { nu: 130, t: 0.020 }), shoulder(0.119, 0.018, coatM));
          const SA = { r: (a, y) => r(y), p: (a, y, o = 0) => V3(Math.sin(a) * (r(y) + o), y, Math.cos(a) * (r(y) + o) * 0.92) };
          g.add(sewnPatch(SA, s * 0.92, -0.075, 0.068, 0.100, s * 0.12, patchM, thread, { lift: 0.011, t: 0.012, seed: 70 + s, rag: 0.12, stitches: [[0, 0], [2, 0.1], [3, -0.55], [3, 0], [3, 0.6], [1, -0.4], [1, 0.4]], tl: 0.032, tr: 0.0045 }));
          fuse(g); }); c.sleeves(arms);
        // hair: jagged fringe, side locks behind the ears
        const O = [[112, 700], [98, 640], [104, 560], [130, 440], [175, 330], [250, 210], [350, 125], [480, 72], [620, 50], [720, 48], [820, 52], [950, 80], [1070, 135], [1170, 220], [1250, 340], [1300, 460], [1318, 560], [1322, 640], [1305, 702]], Z = [[1290, 640], [1262, 540], [1236, 470], [1180, 434], [1070, 326], [1020, 392], [885, 285], [806, 356], [705, 282], [595, 382], [510, 298], [392, 400], [336, 334], [234, 438], [186, 478], [166, 545], [130, 640]];
        const oc = line(O, 5).map((q) => H.h(...q)), zc = Z.map((q) => H.h(...q));
        const jag = groove([[336, 334], [345, 270]].map((q) => H.h(...q)), 0.03), jag2 = groove([[510, 298], [505, 235]].map((q) => H.h(...q)), 0.035), jag3 = groove([[705, 282], [712, 225]].map((q) => H.h(...q)), 0.035), jag4 = groove([[885, 285], [890, 230]].map((q) => H.h(...q)), 0.035), jag5 = groove([[1070, 326], [1068, 268]].map((q) => H.h(...q)), 0.03);
        wearHair(c, puff(oc.concat(zc), null, { keep: true, T: 0.040, D: 0.030, rho: 0.030, back: 0.05, dome: 0.12, cell: 0.0095, base: forelockBaseZ, carve: (x, y) => 0.009 * (jag(x, y) + jag2(x, y) + jag3(x, y) + jag4(x, y) + jag5(x, y)) }), '#201f22', '#403e44');
        // forehead seam, thin brows
        const face = new THREE.Group(), seamM = plain('#4f9f86', 0.8), Fh = (x, y, o) => onFace(x, y, 0.001 + o); face.name = 'franken_seam';
        face.add(faceTube(line([[176, 556], [260, 512], [400, 462], [560, 440], [700, 434], [860, 440], [1000, 466], [1120, 500], [1244, 556]], 4).map((q) => H.h(...q)), 0.0042, seamM, 0.0008, 60));
        [[296, 502, 1], [490, 452, 1], [870, 440, 1], [1102, 486, 1], [224, 532, 0], [604, 440, 0], [688, 434, 0], [976, 455, 0], [1183, 518, 0]].forEach(([X, Y, x]) => { const [a, b] = H.h(X, Y), k = x ? [[-0.031, 0.030, 0.031, -0.030], [-0.026, -0.034, 0.024, 0.034]] : [[-0.001, 0.031, 0.002, -0.031]]; k.forEach(([p, q, r, t], i) => face.add(faceTube([[a + p, b + q, 0.8], [a + (p + r) / 2, b + (q + t) / 2, 1.05], [a + r, b + t, 0.8]], x ? 0.0078 : 0.0062, thread, 0.004 + i * 0.006, 10))); });
        fuse(face); c.head(face);
        const brows = new THREE.Group(); [[[400, 592], [450, 575], [532, 568]], [[880, 568], [950, 575], [1014, 592]]].forEach((b) => brows.add(faceTube(b.map((q) => H.h(...q)), 0.0125, matDarkBrown, 0.006, 16))); brows.name = 'hw_brows'; c.head(brows); c.onUpdate(follow([[brows, browsNormal]])); void Fh;
      }
    });
  }
  // ==================== 잭오랜턴 ====================
  {
    const F = photo(512, 363, 240), J = crop(F, 335, 150, 4), B = crop(F, 320, 560, 4), SKIN = { dark: '#efc063', light: '#ffe494' };
    LIST.push({
      id: 'jackolantern', name: '잭오랜턴', icon: '🎃', group: 'halloween', speech: '트릭 오어 트릿! 사탕 안 주면 간지럽힐 거예요~ 🎃',
      disposeOnUnequip: true, armMax: 1.42, arms: restArms({ z: -0.62, x: 0.04 }, { z: 0.62, x: 0.04 }),
      look: { skin: SKIN, limb: '#ffe293', cheek: '#f0a3a0', earInner: '#ee9d92', hides: () => [...(TEXTURE.mode === 'clay' ? [faceMesh] : []), leftCheek, rightCheek, faceFeatures, ...(TEXTURE.mode === 'clay' ? [maneRing] : [])] },
      build(c) {
        // carved openings in head coordinates. Each set answers one of the character's own expressions
        const mir = (p) => p.map(([x, y, k]) => [-x, y, k]).reverse();
        const cut = (pts, per = 6) => curve(pts.map(([X, Y, k]) => [...J.h(X, Y), k]), per);
        const EL = cut([[432, 768], [500, 830], [545, 960], [540, 986], [430, 992], [306, 978], [302, 962], [352, 850]]);
        const cx = J.h(432, 900), blobOf = (rx, ry, n = 20) => Array.from({ length: n }, (_, i) => { const a = i / n * PI * 2; return [cx[0] + Math.cos(a) * rx, cx[1] + Math.sin(a) * ry]; });
        const band = (pts, w) => { const L = line(pts, 6), A = [], Q = []; L.forEach((p, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w, ny = (b[0] - a[0]) / l * w, k = 0.55 + 0.45 * Math.sin(Math.min(1, i / (L.length - 1) * 1.0) * PI); A.push([p[0] + nx * k, p[1] + ny * k]); Q.push([p[0] - nx * k, p[1] - ny * k]); }); return A.concat(Q.reverse()); };
        const at2 = (dx, dy) => [cx[0] + dx, cx[1] + dy];
        const EYES = {
          normal: [EL, mir(EL)], happy: [band([at2(-0.085, -0.030), at2(-0.045, 0.030), at2(0, 0.045), at2(0.045, 0.030), at2(0.085, -0.030)], 0.026)], closed: [band([at2(-0.085, 0.010), at2(-0.04, -0.030), at2(0, -0.038), at2(0.04, -0.030), at2(0.085, 0.010)], 0.022)],
          flat: [band([at2(-0.088, -0.02), at2(0, -0.026), at2(0.088, -0.02)], 0.020)], blank: [blobOf(0.032, 0.034)], surprised: [blobOf(0.074, 0.086)], squish: [band([at2(-0.075, 0.055), at2(0.0, 0.020), at2(0.060, -0.008), at2(0.0, -0.036), at2(-0.075, -0.066)], 0.021)]
        };
        ['happy', 'closed', 'flat', 'blank', 'surprised', 'squish'].forEach((k) => EYES[k].push(mir(EYES[k][0])));
        EYES.wink = [EYES.squish[0], EYES.normal[1]];
        const GRIN = curve([[428, 1086, 1], [520, 1118], [545, 1180], [590, 1206], [614, 1196], [634, 1152], [706, 1140], [782, 1152], [806, 1196], [834, 1206], [876, 1180], [900, 1118], [984, 1086, 1], [960, 1160], [900, 1230], [810, 1280], [706, 1296], [606, 1280], [516, 1230], [452, 1160]].map(([X, Y, k]) => [...J.h(X, Y), k]), 6);
        const mc = J.h(706, 1190), MOUTHS = { w: GRIN, smile: GRIN.map(([x, y]) => [x * 1.04, mc[1] + (y - mc[1]) * (y < mc[1] ? 1.28 : 1.0)]), open: Array.from({ length: 24 }, (_, i) => { const a = i / 24 * PI * 2; return [Math.cos(a) * 0.082, mc[1] - 0.02 + Math.sin(a) * 0.074]; }), frown: band([[-0.16, mc[1] - 0.075], [-0.09, mc[1] - 0.012], [0, mc[1] + 0.008], [0.09, mc[1] - 0.012], [0.16, mc[1] - 0.075]], 0.026) };
        // pumpkin head: outline radius per direction, grooves along the meridians
        const OUT = lerpSm([[-1.5708, 0.534], [-1.1, 0.543], [-0.6, 0.562], [0, 0.566], [0.5, 0.550], [0.9, 0.528], [1.2, 0.502], [1.5708, 0.482]]), GROOVES = [0.40, 0.86, 1.30];
        const headZ = (x, y) => {
          const r = Math.hypot(x, y), a = Math.asin(Math.max(-1, Math.min(1, y / (r || 1)))), q = r / OUT(a), z = 0.285 + 0.185 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.min(1, q), 2.6)));
          const w = 0.578 * Math.sqrt(Math.max(0.03, 1 - Math.pow(Math.min(0.985, Math.abs(y + 0.03) / 0.60), 2.6))), ph = Math.asin(Math.max(-1, Math.min(1, x / w))); let g = 0;
          GROOVES.forEach((k) => { const d = Math.abs(Math.abs(ph) - k) / 0.085; g += Math.exp(-d * d * 1.3) * 0.6 + Math.exp(-Math.pow(d / 0.38, 2)) * 0.4; }); return z - 0.024 * Math.min(1.1, g);
        };
        const rind = vinyl('#d9620d', { rough: 0.56, dark: '#9c3a08', light: '#f59233', k: 0.14, seed: 31 }), green = vinyl('#417a2f', { rough: 0.58, dark: '#1c4416', light: '#6a9a48', k: 0.18, seed: 32 }), dark = plain('#4a2a1c', 0.6);
        // ---- body ----
        const body = new THREE.Group(); body.name = 'jack_body';
        const A = lerpSm([[0.19, 0.12], [0.215, 0.25], [0.28, 0.360], [0.38, 0.424], [0.47, 0.440], [0.58, 0.418], [0.68, 0.360], [0.78, 0.290], [0.86, 0.25]]), RIB = [0.42, 0.98, 1.54, 2.06, 2.60, PI];
        const bodyR = (a, y, g = 1) => { const w = A(y), d = w * (Math.cos(a) > 0 ? 0.80 : 0.74), m = 1 / Math.sqrt((Math.sin(a) / w) ** 2 + (Math.cos(a) / d) ** 2), b = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); let k = 0; RIB.forEach((q) => { k = Math.max(k, Math.exp(-Math.pow(Math.abs(b - q) / 0.10, 1.25))); }); return m * (1 - 0.075 * k * g); };
        const drop = (a) => { const b = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); let k = 0; RIB.forEach((q) => { k = Math.max(k, Math.exp(-(((b - q) / 0.11) ** 2))); }); return 0.022 * k + 0.030 * (1 - Math.cos(b)) * 0.5; };
        const BP = (a, y, o = 0) => { const r = bodyR(a, y) + o; return V3(Math.sin(a) * r, y + drop(a) * (1 - sm01((y - 0.2) / 0.25)), ZC + Math.cos(a) * r); };
        const suit = mesh(gridGeo(220, 44, (u, v) => { const a = u * PI * 2, t = v < 0.10 ? 0 : (v - 0.10) / 0.90, y = mix(0.197, 0.86, 0.5 - 0.5 * Math.cos(Math.pow(t, 0.9) * PI) * 1.0); if (v < 0.10) { const k = v / 0.10, p = BP(a, 0.197); return V3(p.x * k, p.y + 0.02 * (1 - k), ZC + (p.z - ZC) * k); } return BP(a, y); }, (u, v) => [u * 3, v * 1.2]), rind); weldSeam(suit, 220); body.add(suit);
        [0.42, 0.98].forEach((q) => [-1, 1].forEach((s) => body.add(limb(Array.from({ length: 13 }, (_, i) => { const y = mix(0.206, 0.74, i / 12), k = s * q; return [...BP(k, y, 0.0015).toArray(), 0.0105 * mix(0.55, 1, Math.sin(Math.min(1, i / 9 + 0.12) * PI / 2))]; }), dark, { seg: 40, rad: 10, flat: 0.7 }))));
        body.add(limb(Array.from({ length: 9 }, (_, i) => [...BP(PI, mix(0.55, 0.78, i / 8), 0.001).toArray(), 0.009]), dark, { seg: 20, rad: 8 }), ...[1.54, 2.06, 2.60].flatMap((q) => [-1, 1].map((s) => limb(Array.from({ length: 13 }, (_, i) => [...BP(s * q, mix(0.206, 0.76, i / 12), 0.0015).toArray(), 0.0095 * mix(0.55, 1, Math.sin(Math.min(1, i / 9 + 0.12) * PI / 2))]), dark, { seg: 32, rad: 8, flat: 0.7 }))));
        // leaf collar, veins pressed in
        const LF = [[768, 436, 1], [806, 392], [832, 352], [848, 318], [885, 332], [918, 326, 1], [926, 262], [915, 200], [880, 172], [768, 160], [655, 172], [620, 200], [612, 262], [622, 328, 1], [655, 332], [682, 318], [704, 352], [730, 392]].map(([X, Y, k]) => [(X - 768) / 4 / F.u, (170 - Y) / 4 / F.u, k]);
        const leafOut = curve(LF, 7), veinL = [[[0, -0.01], [0, -0.22]], [[0, -0.05], [0.055, -0.085], [0.105, -0.135]], [[0, -0.05], [-0.055, -0.085], [-0.105, -0.135]], [[0, -0.125], [0.03, -0.155], [0.047, -0.185]], [[0, -0.125], [-0.03, -0.155], [-0.047, -0.185]]].map((l) => groove(line(l), 0.0085));
        const leafG = leafPatch(leafOut, [0, -0.115], green, { base: (x, y) => -3.0 * Math.max(0, -y - 0.10) ** 2 - 1.5 * x * x, carve: (x, y) => 0.0085 * Math.max(...veinL.map((f) => f(x, y))) }).geometry;
        const ring = (a, y, tilt, s, out, roll = 0) => { const g = mesh(leafG, green), o = new THREE.Group(), r = new THREE.Group(); g.scale.set(s, s, 1); g.rotation.z = roll; r.add(g); r.rotation.x = tilt; o.add(r); o.position.set(Math.sin(a) * out * 1.12, y, ZC + Math.cos(a) * out); o.rotation.y = a; body.add(o); };
        ring(0, 0.842, -0.42, 1.04, 0.268); ring(PI, 0.80, -0.46, 1.06, 0.215); [[0.70, 0.835, -0.55, 1.06, 0.236, 0.10], [1.38, 0.880, -1.16, 1.08, 0.25, 0], [2.02, 0.848, -0.98, 1.06, 0.22, 0], [2.62, 0.815, -0.60, 1.06, 0.195, 0]].forEach(([a, y, t, k, o, r]) => { ring(a, y, t, k, o, r); ring(-a, y, t, k, o, -r); });
        fuse(body); c.body(body); const feet = paws(SKIN); feet.name = 'hw_paws'; c.body(feet);
        // ---- pumpkin head: height field over a disc; carved shapes sink in and glow ----
        const N = 176, head = new THREE.Group(); head.name = 'jack_head';
        const disc = (u, v) => { const a = u * 2 - 1, b = v * 2 - 1; if (!a && !b) return [0, 0]; let r, t; if (Math.abs(a) > Math.abs(b)) { r = a; t = PI / 4 * b / a; } else { r = b; t = PI / 2 - PI / 4 * a / b; } return [r * Math.cos(t), r * Math.sin(t)]; };
        const xy = new Float32Array((N + 1) * (N + 1) * 2), Z0 = new Float32Array((N + 1) * (N + 1));
        const glowC = document.createElement('canvas'); glowC.width = glowC.height = 1024; const gx = glowC.getContext('2d'), glowT = new THREE.CanvasTexture(glowC); glowT.encoding = THREE.sRGBEncoding; glowT.anisotropy = 4;
        const face = rind.clone(); face.emissive = new THREE.Color(1, 1, 1); face.emissiveMap = glowT; const skinC = document.createElement('canvas'); skinC.width = skinC.height = 1024; const sx = skinC.getContext('2d'), skinT = new THREE.CanvasTexture(skinC); skinT.encoding = THREE.sRGBEncoding; skinT.anisotropy = 4; const rindImg = face.map.image; face.map = skinT; face.color.copy(rind.color); face.side = THREE.FrontSide;
        const geo = gridGeo(N, N, (u, v) => { const [p, q] = disc(u, v), l = Math.hypot(p, q) || 1, R = OUT(Math.asin(Math.max(-1, Math.min(1, q / l)))), i = Math.round(v * N) * (N + 1) + Math.round(u * N), x = p * R, y = q * R; xy[i * 2] = x; xy[i * 2 + 1] = y; const z = (p || q) && l > 0.9999 ? 0.215 : headZ(x, y); Z0[i] = z; return V3(x, y, z); }, (u, v) => { const [p, q] = disc(u, v), l = Math.hypot(p, q) || 1, R = OUT(Math.asin(Math.max(-1, Math.min(1, q / l)))); return [p * R / 1.3 + 0.5, q * R / 1.3 + 0.5]; });
        const pump = mesh(geo, face); head.add(pump);
        // openings: depth 0.035, wall 0.02; fields are cached per outline
        const fields = new Map(), field = (o) => { if (!fields.has(o)) fields.set(o, outlineField(o, 0.005, 0.04)); return fields.get(o); };
        const carveFace = (eyes, mouth) => {
          const list = [...eyes, mouth], fs = list.map(field), P = geo.attributes.position;
          for (let i = 0; i < Z0.length; i++) { const x = xy[i * 2], y = xy[i * 2 + 1]; let d = 9; for (const f of fs) { const b = f.box; if (x < b[0] - 0.03 || x > b[2] + 0.03 || y < b[1] - 0.03 || y > b[3] + 0.03) continue; d = Math.min(d, f(x, y)); } P.setZ(i, Z0[i] - (d < 0.004 ? 0.046 * sm01((0.004 - d) / 0.022) : 0)); }
          P.needsUpdate = true; geo.computeVertexNormals();
          gx.fillStyle = '#000'; gx.fillRect(0, 0, 1024, 1024); sx.drawImage(rindImg, 0, 0, 1024, 1024); { const g = sx.createRadialGradient(512, 512, 250, 512, 512, 455); g.addColorStop(0, 'rgba(120,40,0,0)'); g.addColorStop(1, 'rgba(120,40,0,.42)'); sx.fillStyle = g; sx.fillRect(0, 0, 1024, 1024); } const T = ([x, y]) => [(x / 1.3 + 0.5) * 1024, (0.5 - y / 1.3) * 1024];
          list.forEach((o, i) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const Q = o.map(T); Q.forEach(([a, b]) => { x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); });
            const path = () => { gx.beginPath(); Q.forEach((p, k) => (k ? gx.lineTo(...p) : gx.moveTo(...p))); gx.closePath(); };
            sx.beginPath(); Q.forEach((p, k) => (k ? sx.lineTo(...p) : sx.moveTo(...p))); sx.closePath(); sx.fillStyle = '#4a1c04'; sx.fill(); sx.filter = 'blur(3px)'; sx.strokeStyle = '#b9560f'; sx.lineWidth = 16; sx.stroke(); sx.filter = 'none'; path(); gx.fillStyle = '#c8560c'; gx.fill(); gx.save(); path(); gx.clip();
            const w = Math.min(x1 - x0, y1 - y0) > 60 ? 22 : 10, g = gx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#ff9612'); g.addColorStop(0.55, '#ffb234'); g.addColorStop(1, '#ffe28a'); gx.fillStyle = g; path(); gx.fill();
            // the wall of the opening stays orange: wide towards the outside and the bottom, like the photo
            gx.lineJoin = 'round'; gx.filter = 'blur(6px)'; gx.strokeStyle = '#c4590e'; gx.lineWidth = w; path(); gx.stroke(); gx.filter = 'none'; gx.restore(); void i; });
          glowT.needsUpdate = skinT.needsUpdate = true;
        };
        // Every other texture lives on the character's own face mesh, so there the face wears this pumpkin and the texture does the rest.
        // The openings stay lit: a mask of the same canvas lies on the rind. Bricks cannot show a mask, they read the glow as colour.
        const flat = new THREE.BufferGeometry(), rimN = 160, nP = Z0.length, FP = new Float32Array((nP + (rimN + 1) * 2) * 3), FI = Array.from(geo.index.array);
        for (let i = 0; i < nP; i++) { FP[i * 3] = xy[i * 2]; FP[i * 3 + 1] = xy[i * 2 + 1]; FP[i * 3 + 2] = Z0[i]; }
        for (let i = 0; i <= rimN; i++) { const a = i / rimN * PI * 2, R = OUT(Math.asin(Math.sin(a))); for (let j = 0; j < 2; j++) FP.set([Math.cos(a) * R, Math.sin(a) * R, j ? 0.215 : 0.03], (nP + i * 2 + j) * 3); if (i < rimN) { const k = nP + i * 2; FI.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
        flat.setAttribute('position', new THREE.BufferAttribute(FP, 3)); flat.setIndex(FI); flat.computeVertexNormals(); posUV(flat);
        const RIND = Float32Array.from({ length: FP.length }), FN = flat.attributes.normal, cD = srgbColor('#9c3a08'), cL = srgbColor('#ff9a3c'), cq = new THREE.Color();
        for (let i = 0; i < FN.count; i++) { cq.copy(cD).lerp(cL, clamp01(0.28 + FN.getY(i) * 0.24 + FN.getZ(i) * 0.36)); RIND.set([cq.r, cq.g, cq.b], i * 3); }
        flat.setAttribute('color', new THREE.BufferAttribute(RIND.slice(), 3));
        const litM = new THREE.MeshStandardMaterial({ map: skinT, emissive: 0xffffff, emissiveMap: glowT, alphaMap: glowT, transparent: true, alphaTest: 0.05, roughness: 0.56, envMapIntensity: 0.3 }), lit = mesh(geo.clone(), litM);
        litM.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\ndiffuseColor.a = smoothstep(0.06, 0.24, diffuseColor.a);'); }; litM.customProgramCacheKey = () => 'jack-glow'; litM.userData.noStyle = true; lit.renderOrder = 40;
        { const P = lit.geometry.attributes.position; for (let i = 0; i < nP; i++) P.setZ(i, Z0[i]); }
        lit.castShadow = false; lit.name = 'jack_glow'; head.add(lit); let litKey = '';
        const paintBricks = (list) => { const k = TEXTURE.mode === 'brick' ? shown : ''; if (k === litKey) return; litKey = k; const C = flat.attributes.color, fs = k ? list().map(field) : [], g = srgbColor('#ffb030'); C.array.set(RIND);
          for (let i = 0; i < nP; i++) { const x = xy[i * 2], y = xy[i * 2 + 1]; if (fs.some((f) => x > f.box[0] && x < f.box[2] && y > f.box[1] && y < f.box[3] && f(x, y) < 0)) C.setXYZ(i, g.r, g.g, g.b); } C.needsUpdate = true; flat.attributes.position.needsUpdate = true; };
        c.wear({ mesh: faceMesh, own: flat, geo: () => (TEXTURE.mode === 'clay' ? null : flat) });
        c.face({ part: 'face', light: '#f08a35', sheen: '#ffc58a', stitches: 21, chips: ['#7a2f08', '#ffd9a8', '#c4590e', '#fff1dc', '#5b7a34'], space: '#3a1405', nebula: ['#d9620d', '#a8400a', '#f59233', '#6a2408'], metal: '#e8862e' });
        let shown = ''; const pick = (sets) => Object.keys(sets).find((k) => sets[k].visible);
        c.onUpdate((t) => {
          let e = pick(EYE_SETS) || 'normal'; const m = pick(MOUTH_SETS) || 'w'; if (e === 'normal' && eyeLeftNormal.scale.y < 0.5) e = 'flat';
          if (e + m !== shown) { shown = e + m; carveFace(EYES[e] || EYES.normal, MOUTHS[m] || MOUTHS.w); }
          // candle: slow flicker; redder when angry, bluish when pale
          const mood = browsAngry.visible ? [1, 0.55, 0.35] : e === 'blank' ? [0.75, 0.95, 1.25] : [1, 1, 1], k = 1.16 + 0.07 * Math.sin(t * 5.3) * Math.sin(t * 2.1) + 0.03 * Math.sin(t * 11); face.emissive.setRGB(k * mood[0], k * mood[1], k * mood[2]);
          const own = TEXTURE.mode === 'clay', brick = TEXTURE.mode === 'brick', raise = TEXTURE.mode === 'fur' ? 0.021 : brick ? 0.016 : 0;
          pump.visible = side.visible = own; lit.visible = !own && !brick; litM.emissive.copy(face.emissive); lit.position.z = raise + 0.003; extra.position.z = raise; paintBricks(() => [...(EYES[e] || EYES.normal), MOUTHS[m] || MOUTHS.w]);
          const s = leftCheek.scale.x; chk.forEach((q) => { q.scale.set(s, s, 1); q.position.z = q.userData.z + raise; }); nose.visible = true;
        });
        carveFace(EYES.normal, GRIN); shown = 'normalw';
        // nose, mouth crease, cheeks
        const nz = (X, Y, o) => { const [x, y] = J.h(X, Y); return V3(x, y, headZ(x, y) + o); }, extra = new THREE.Group(), brown = plain('#6e3f28', 0.42);
        const nose = puff(curve([[708, 978], [770, 995], [768, 1022], [735, 1055], [708, 1062], [680, 1055], [648, 1022], [644, 995]].map((q) => J.h(...q)), 6), brown, { T: 0.016, D: 0.016, rho: 0.013, back: 0.02, dome: 0.04, cell: 0.0062, base: headZ }); extra.add(nose);
        extra.add(limb([[706, 1062], [707, 1100], [706, 1142]].map(([X, Y]) => [...nz(X, Y, 0.0005).toArray(), 0.0036]), plain('#9c4a12', 0.7), { seg: 10, rad: 7 })); head.add(extra);
        const pink = plain('#e58f9f', 0.62), chk = [[297, 1114], [1118, 1114]].map(([X, Y]) => { const [x, y] = J.h(X, Y), z = headZ(x, y), m = mesh(gridGeo(40, 8, (u, v) => { const a = u * PI * 2, p = x + Math.cos(a) * 0.082 * v, q = y + Math.sin(a) * 0.092 * v; return V3(p - x, q - y, headZ(p, q) - z + 0.007 * (1 - v ** 6) + 0.0025); }), pink); m.geometry.index.array.reverse(); m.geometry.computeVertexNormals(); weldSeam(m, 40); m.position.set(x, y, z); m.userData.z = z; head.add(m); return m; });
        // side wall down to the ring
        const side = (() => { const m = mesh(gridGeo(160, 3, (u, v) => { const a = u * PI * 2, R = OUT(Math.asin(Math.sin(a))); return V3(Math.cos(a) * R, Math.sin(a) * R, mix(0.06, 0.225, v)); }), rind); return m; })(); head.add(side);
        c.head(head);
        // forelock in pumpkin colour, worn on the character's forelock so it follows the texture
        wearHair(c, puff(curve([[700, 334], [790, 350], [858, 420], [905, 520], [958, 572, 1], [935, 605], [880, 615], [815, 598], [832, 650], [826, 676, 1], [770, 684], [690, 662], [625, 610], [617, 646], [606, 655, 1], [555, 632], [515, 575], [495, 490], [510, 410], [580, 350]].map(([X, Y, k]) => [...J.h(X, Y), k]).reverse(), 7), null, { keep: true, T: 0.040, D: 0.034, rho: 0.034, back: 0.03, dome: 0.10, cell: 0.0072, base: (x, y) => headZ(0, Math.min(0.40, y)) - 0.10 * x * x, carve: (() => { const a = groove(line([[588, 480], [598, 560], [614, 625]].map((q) => J.h(...q))), 0.026), b = groove(line([[770, 440], [785, 530], [812, 600]].map((q) => J.h(...q))), 0.030); return (x, y) => 0.016 * a(x, y) + 0.018 * b(x, y); })() }), '#a4440c', '#f79a3e', { sheen: '#ffc58a', chips: ['#7a2f08', '#ffd9a8', '#c4590e', '#fff1dc', '#5b7a34'], space: '#3a1405', nebula: ['#d9620d', '#a8400a', '#f59233', '#6a2408'], metal: '#c96a1c' });
        // stem with a curl and a leaf
        const stem = new THREE.Group(), sg = green; stem.name = 'jack_stem';
        const SP = [[724, 335, 0.080, 0.30], [716, 290, 0.055, 0.30], [722, 215, 0.040, 0.31], [752, 140, 0.033, 0.32], [805, 92, 0.029, 0.33], [862, 92, 0.026, 0.335], [905, 130, 0.0235, 0.335], [910, 185, 0.0205, 0.335], [878, 220, 0.0175, 0.340], [845, 208, 0.0150, 0.345], [842, 175, 0.0125, 0.350], [866, 160, 0.0100, 0.352], [884, 178, 0.0070, 0.352]];
        const st = limb(SP.map(([X, Y, r, z]) => [...J.h(X, Y), z, r]), sg, { seg: 120, rad: 28 }); { const P = st.geometry.attributes.position, Nn = st.geometry.attributes.normal, W = 29; for (let i = 0; i < P.count; i++) { const row = (i / W) | 0, k = clamp01(1 - row / 78), g = Math.pow(0.5 + 0.5 * Math.cos((i % W) / 28 * PI * 2 * 6), 2); P.setXYZ(i, P.getX(i) - Nn.getX(i) * 0.012 * g * k, P.getY(i) - Nn.getY(i) * 0.012 * g * k, P.getZ(i) - Nn.getZ(i) * 0.012 * g * k); } st.geometry.computeVertexNormals(); weldSeam(st, 28); } stem.add(st);
        stem.add(limb([[925, 175], [962, 192], [990, 192], [1006, 164]].map(([X, Y], i) => [...J.h(X, Y), 0.335, [0.0135, 0.0125, 0.010, 0.0075][i]]), sg, { seg: 24, rad: 12 }));
        const L2 = [[600, 300, 1], [612, 250], [590, 185], [548, 150], [518, 142, 1], [500, 168], [465, 155], [410, 152], [348, 170, 1], [362, 212], [418, 262], [388, 292, 1], [420, 325], [490, 352, 1], [545, 335]].map(([X, Y, k]) => [...J.h(X, Y), k]), v2 = [[[600, 300], [540, 245], [455, 200], [385, 185]], [[555, 258], [560, 220], [552, 185]], [[530, 240], [480, 240], [440, 262]], [[575, 280], [530, 285], [490, 310]]].map((l) => groove(line(l.map((q) => J.h(...q))), 0.0085));
        const leaf = leafPatch(curve(L2, 5), J.h(488, 250), green, { base: (x, y) => 0.345 - 0.5 * (y - 0.50) ** 2 + 0.10 * (x + 0.10), carve: (x, y) => 0.0085 * Math.max(...v2.map((f) => f(x, y))) }); stem.add(leaf); fuse(stem); c.head(stem, 'head');
        // ring with a pressed seam around every segment (photo), plain material only
        const ringM = customRing({ seams: true, relief: (a, r, z, nz) => { const k = a / (PI * 2) * 8, d = Math.abs(k - Math.round(k)) - 0.25, yv = (r - CHIP_RING.inner) / (CHIP_RING.outer - CHIP_RING.inner), e1 = Math.abs(d) * PI * 2 / 8 * r, e2 = (yv - (1 - CHIP_STRIPE_DEPTH)) * (CHIP_RING.outer - CHIP_RING.inner); let q = 9; if (yv > 1 - CHIP_STRIPE_DEPTH) q = e1; if (d < 0) q = Math.min(q, Math.abs(e2)); else if (yv <= 1 - CHIP_STRIPE_DEPTH) q = Math.min(q, Math.hypot(e1, e2)); return [q < 0.02 ? 0.013 * Math.exp(-((q / 0.0075) ** 2)) : 0]; } });
        c.head(ringM.mesh); c.onUpdate(ringM.update);
      }
    });
  }
  // ==================== 좀비 ====================
  {
    const F = photo(512, 369, 240), Q = crop(F, 260, 120, 1.648), Z = crop(F, 295, 560, 3.5), UP = 0.022, SKIN = { dark: '#7f9583', light: '#bccdbb' };
    LIST.push({
      id: 'zombie', name: '좀비', icon: '🧟', group: 'halloween', speech: '그어어… 간식… 간식 주세요… 🧟',
      disposeOnUnequip: true, armMax: 1.42, arms: restArms({ z: -0.74, x: -1.56 }, { z: 0.74, x: -1.56 }),
      look: { skin: SKIN, limb: '#b3c5b3', cheek: '#dd9a9a', earInner: '#f0a272', hides: () => [...own(browsNormal), ...own(eyesNormal), leftCheek, rightCheek, ...(TEXTURE.mode === 'clay' ? [maneRing] : [])] },
      build(c) {
        const navy = vinyl('#263b4a', { rough: 0.6, dark: '#142029', light: '#4f7084', k: 0.16, bump: 0.007, seed: 41 }), green = vinyl('#53756c', { rough: 0.7, light: '#86a79a', k: 0.14, bump: 0.006, seed: 42 }), gauze = vinyl('#d3c4b2', { rough: 0.85, dark: '#a58e7a', light: '#efe6d8', k: 0.18, bump: 0.008, seed: 43 }), thread = plain('#6b4f58', 0.7), dark = plain('#2b1d18', 0.38);
        const body = new THREE.Group(); body.name = 'zombie_body';
        // ---- torn shirt: a shell with real holes ----
        const PT = (l) => l.map(([X, Y]) => { const q = Z.p(X, Y); return [q[0], q[1] + UP]; });
        const col = columnSdf({ a: (y) => 0.346 + 0.046 * sm01((0.70 - y) / 0.36), b: (y) => 0.262 - 0.115 * sm01((y - 0.50) / 0.38), bb: (y) => 0.260 - 0.110 * sm01((y - 0.52) / 0.36), pad: 0.012, k: 0.03, n: 2.25 });
        const hemF = lerpPts(PT([[380, 600], [400, 585], [440, 520], [480, 595], [545, 525], [610, 612], [660, 580], [708, 625], [770, 570], [800, 580], [860, 540], [920, 580], [985, 475], [1030, 545], [1080, 595], [1110, 560], [1140, 585], [1160, 540]])), hemB = torn(17, 0.372, 0.075, 44), neck = lerpPts(PT([[560, 150], [600, 165], [650, 240], [690, 210], [755, 270], [800, 210], [850, 215], [900, 165], [940, 150]]));
        const hole = outlineField(PT([[520, 355], [575, 395], [610, 390], [640, 480], [590, 460], [545, 475], [530, 420], [505, 400]]), 0.004, 0.05), tailR = (x, y) => Math.hypot(x / 1.0, (y - 0.40) / 1.25) - 0.062;
        const shirt = (x, y, z) => {
          const s = col(x, y, z); if (s > 0.03 || s < -0.05) return s > 0 ? s : -s - 0.021;
          let d = smax(s, -(s + 0.021), 0.010); const h = z > 0.03 ? hemF(x) : mix(hemB(Math.atan2(x, z)), hemF(x), sm01((z + 0.02) / 0.05)); d = smax(d, (h - y) * 0.62, 0.008);
          if (z > 0) { d = smax(d, (y - neck(x)) * 0.6, 0.008); d = smax(d, -hole(x, y), 0.008); } else d = smax(d, -tailR(x, y), 0.01);
          return Math.max(d, y - 0.868);
        };
        body.add(solid(shirt, [-0.42, 0.30, -0.32], [0.42, 0.88, 0.32], 0.0092, navy));
        const S = surfaceOf(col, 0.30, 0.86), T0 = surfaceOf((x, y, z) => torsoSdf(x, y, z, false), 0.12, 0.46, 160, 26);
        { const [x, y] = PT([[933, 340]])[0]; body.add(sewnPatch(S, S.at(x, y), y, 0.128, 0.130, 0.26, green, thread, { lift: 0.006, t: 0.012, seed: 9, rag: 0.05, stitches: [[0, -0.45], [0, 0.45], [1, -0.45], [1, 0.45], [2, -0.45], [2, 0.45], [3, -0.45], [3, 0.45]], tl: 0.046, tr: 0.0062 })); }
        [[[540, 245], [572, 215]], [[552, 262], [580, 238]]].forEach((l) => { const p = PT(l); body.add(limb([[...p[0], 0.0015], [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2, 0.0042], [...p[1], 0.0015]].map(([x, y, r]) => [...S.p(S.at(x, y), y, 0.0005).toArray(), r]), plain('#1a2933', 0.7), { seg: 10, rad: 6 })); });
        // ---- bandages: waist and leg ----
        body.add(wrap(T0, { aL: -0.25, aR: 2.4, y0: (a) => 0.337 + 0.020 * Math.sin(a * 0.9), y1: (a) => 0.392 + 0.020 * Math.sin(a * 0.9), lift: 0.004, t: 0.010, nu: 70, nv: 6, mat: gauze }));
        const legR = (a, y) => { let r = 0.05; const s = Math.sin(a), k = Math.cos(a); for (let i = 0; i < 40; i++) { const d = torsoSdf(0.178 + s * r, y, 0.040 + k * r, false); if (d > -0.0008 || 0.178 + s * r < 0.012) break; r += Math.max(0.0015, -d * 0.8); } return r; };
        const legBand = (y, h, tilt, ph, lift) => sheet((u, v) => { const a = u * PI * 2, Y = y + tilt * Math.sin(a + ph) + (v - 0.5) * h, r = legR(a, Y) + lift; return V3(Math.max(0.006, 0.178 + Math.sin(a) * r), Y, 0.040 + Math.cos(a) * r); }, 84, 6, 0.011, gauze, null, { closedU: true });
        body.add(legBand(0.196, 0.066, 0.020, 0.2, 0.006), legBand(0.170, 0.056, -0.014, 0.4, 0.013));
        const onT = (x, y, o) => T0.p(T0.at(x, y), y, o + 0.001);
        { const p = PT([[952, 722], [1078, 655]]); body.add(scar(onT, p[0], p[1], 3, 0.046, 0.0052, thread)); }
        const purple = plain('#a596b4', 0.75);
        { const L = PT([[478, 700], [505, 712], [508, 700], [530, 722], [560, 728], [548, 752], [556, 775], [535, 765], [532, 792], [512, 762], [490, 768], [496, 738], [476, 728]]); body.add(leafPatch(curve(L.map(([x, y]) => [x, y, 1]), 4), PT([[518, 744]])[0], purple, { T: 0.004, D: 0, rho: 0.006, rays: 5, base: (x, y) => onT(x, y, 0.001).z })); }
        fuse(body); c.body(body); const feet = paws(SKIN); feet.name = 'hw_paws'; c.body(feet);
        // ---- short sleeves, gauze on one wrist ----
        const arms = armGroups(); ['L', 'R'].forEach((k) => {
          const s = k === 'L' ? -1 : 1, g = arms[k], h = torn(8, -0.165, 0.055, 80 + s); g.add(sleeve((y) => mix(0.176, 0.128, sm01((y + 0.20) / 0.22)), (a) => h(a), 0.02, navy, { nu: 120, t: 0.020 }), shoulder(0.130, 0.018, navy));
          if (s > 0) { const w = (y, H, t, r) => sheet((u, v) => { const a = u * PI * 2, Y = y + t * Math.sin(a) + (v - 0.5) * H; return V3(Math.sin(a) * r, Y, Math.cos(a) * r * 0.92); }, 60, 5, 0.010, gauze, null, { closedU: true }); g.add(w(-0.205, 0.060, 0.012, 0.142), w(-0.238, 0.050, -0.012, 0.146)); }
          fuse(g);
        }); c.sleeves(arms);
        // ---- face ----
        const face = new THREE.Group(); face.name = 'zombie_face';
        const decal = (x0, y0, x1, y1, off, paint) => { const k = 700, cv = document.createElement('canvas'); cv.width = Math.round((x1 - x0) * k); cv.height = Math.round((y1 - y0) * k); const x = cv.getContext('2d'); x.scale(k, -k); x.translate(-x0, -y1); paint(x); const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
          const m = mesh(gridGeo(40, 40, (u, v) => { const X = mix(x0, x1, u), Y = mix(y0, y1, v), R = Math.hypot(X, Y), q = Math.min(1, 0.545 / R); return onFace(X * q, Y * q, off); }), new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.6, metalness: 0, envMapIntensity: 0.3 })); m.castShadow = false; return m; };
        const soft = (x, [cx, cy], rx, ry, col, a, core = 0.45) => { x.save(); x.translate(cx, cy); x.scale(rx, ry); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1), k = (o) => `rgba(${col},${o})`; g.addColorStop(0, k(a)); g.addColorStop(core, k(a)); g.addColorStop(1, k(0)); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); };
        const eL = Q.h(301, 441), eR = Q.h(525, 446);
        face.add(decal(-0.56, -0.36, 0.56, 0.20, 0.0025, (x) => { [[253, 522], [581, 522]].forEach((p) => soft(x, Q.h(...p), 0.105, 0.105, '226,142,146', 0.80, 0.42)); soft(x, Q.h(299, 456), 0.145, 0.150, '132,112,158', 0.88, 0.62); soft(x, Q.h(528, 450), 0.142, 0.146, '132,112,158', 0.80, 0.62); [[195, 430], [197, 462]].forEach((p) => soft(x, Q.h(...p), 0.018, 0.022, '96,112,98', 0.5, 0.3)); }));
        const seat = ([x, y], o = 0) => { const g = new THREE.Group(), a = onFace(x, y), n = V3().crossVectors(onFace(x + 0.01, y).sub(a), onFace(x, y + 0.01).sub(a)).normalize(); g.position.copy(a).addScaledVector(n, o); g.quaternion.setFromUnitVectors(V3(0, 0, 1), n.lerp(V3(0, 0, 1), 0.35).normalize()); return g; };
        const ball = (rx, ry, rz, mat, x = 0, y = 0, z = 0) => { const m = mesh(new THREE.SphereGeometry(1, 36, 26), mat); m.scale.set(rx, ry, rz); m.position.set(x, y, z); return m; };
        const white = plain('#fbf7f0', 0.30), ink = plain('#1d1513', 0.18, { envMapIntensity: 0.7 }), lidM = plain('#9283a8', 0.6);
        // heavy-lidded eye: white ball, half pupil, lid with a dark edge; the big black eye on the other side
        const L = seat(eL), Li = new THREE.Group(), R = seat(eR), eyes = new THREE.Group(); Li.rotation.z = 0.11; L.add(Li);
        Li.add(ball(0.088, 0.080, 0.036, white), ball(0.060, 0.066, 0.016, ink, 0.002, -0.002, 0.0262), ball(0.0085, 0.0085, 0.005, white, 0.030, -0.030, 0.0395));
        const lid = mesh(new THREE.SphereGeometry(1, 40, 20, 0, PI * 2, 0, PI / 2), lidM); lid.scale.set(0.094, 0.098, 0.046); lidM.side = THREE.DoubleSide; Li.add(lid);
        Li.add(limb(Array.from({ length: 13 }, (_, i) => { const a = PI * (1 - i / 12); return [Math.cos(a) * 0.100, -0.001, Math.sin(a) * 0.047, 0.0062 * mix(0.6, 1, Math.sin(a))]; }), dark, { seg: 40, rad: 8 }));
        [[0.088, -0.104, 0.0030], [0.076, -0.122, 0.0026]].forEach(([w, y, r]) => face.add(faceTube([-1, -0.5, 0, 0.5, 1].map((t) => [eL[0] + 0.012 + t * w * 0.75, eL[1] + y + 0.022 * t * t, 1 - Math.abs(t) * 0.7]), r, plain('#6f5f86', 0.7), 0.003, 18)));
        R.add(ball(0.084, 0.090, 0.040, ink), ball(0.0275, 0.0285, 0.008, white, -0.028, 0.034, 0.034), ball(0.012, 0.0125, 0.006, white, 0.040, -0.040, 0.0300)); eyes.add(L, R); eyes.name = 'hw_eyes'; c.head(eyes);
        c.onUpdate(() => { eyes.visible = eyesNormal.visible; const k = Math.max(0.06, eyeLeftNormal.scale.y); R.scale.set(1.14, 1.12 * k, 1); Li.scale.set(1.14, 1.12 * mix(0.45, 1, k), 1); });
        // mouth: painted hollow with a tongue, two fangs
        const mouth = new THREE.Group(), mO = curve([[364, 510], [380, 516], [398, 508], [416, 498], [434, 508], [452, 516], [468, 510], [462, 536], [446, 560], [416, 571], [386, 560], [370, 536]].map((q) => Q.h(...q)), 6);
        mouth.add(decal(-0.17, -0.40, 0.17, -0.15, 0.0045, (x) => { const p = (l) => { x.beginPath(); l.forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q))); x.closePath(); }; p(mO); x.fillStyle = '#4a1218'; x.fill(); x.save(); p(mO); x.clip(); const [a, b] = Q.h(418, 562), g = x.createLinearGradient(0, b + 0.05, 0, b - 0.03); g.addColorStop(0, '#ee9b98'); g.addColorStop(1, '#cf6569'); x.fillStyle = g; x.beginPath(); x.ellipse(a, b, 0.080, 0.050, 0, 0, PI * 2); x.fill(); x.restore(); p(mO); x.lineWidth = 0.008; x.strokeStyle = '#3a1a16'; x.stroke(); }));
        [[383, 512], [447, 512]].forEach(([X, Y]) => { const [x, y] = Q.h(X, Y); mouth.add(fang(x, y, 0.050, 0.0125, white)); }); mouth.name = 'hw_mouth'; c.head(mouth);
        const brows = new THREE.Group(); [[[271, 374], [288, 360], [320, 356]], [[511, 353], [536, 357], [560, 373]]].forEach((b) => brows.add(faceTube(b.map((q) => Q.h(...q)), 0.0120, matDarkBrown, 0.006, 16))); brows.name = 'hw_brows'; c.head(brows);
        c.onUpdate(follow([[brows, browsNormal], [mouth, mouthWGroup]]));
        // scars, plasters, ear stitch
        const FP = (x, y, o) => onFace(x, y, 0.002 + o), sc = (a, b, n, len, r = 0.0055, m = thread) => face.add(scar(FP, Q.h(...a), Q.h(...b), n, len, r, m));
        sc([213, 361], [275, 290], 3, 0.050); sc([498, 625], [564, 580], 3, 0.046); const mauve = plain('#8f7f96', 0.8); sc([615, 470], [640, 433], 0, 0, 0.0065, mauve); sc([616, 436], [642, 462], 0, 0, 0.0065, mauve);
        const strip = (A, B, w, o, m) => { const a = Q.h(...A), b = Q.h(...B), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), n = [-dy / l * w, dx / l * w], out = []; [[a, 1], [b, -1]].forEach(([p, s]) => { for (let i = 0; i <= 10; i++) { const t = PI / 2 * s + PI * i / 10, C = Math.cos(t), q = Math.sin(t); out.push([p[0] + dx / l * C * w + n[0] * q, p[1] + dy / l * C * w + n[1] * q]); } }); const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dense = []; out.forEach((p, i) => { const q = out[(i + 1) % out.length]; for (let k = 0; k < 2; k++) dense.push([mix(p[0], q[0], k / 2), mix(p[1], q[1], k / 2)]); }); return leafPatch(dense, mid, m, { T: 0.013, D: 0, rho: 0.010, rays: 10, base: (x, y) => { const R0 = Math.min(1, 0.548 / Math.hypot(x, y)); return onFace(x * R0, y * R0).z + o; } }); };
        const pl = vinyl('#dfb898', { rough: 0.75, light: '#f3d9c4', k: 0.10, bump: 0.004, seed: 47 }), pl2 = vinyl('#ead0b8', { rough: 0.8, light: '#fbeee0', k: 0.10, bump: 0.006, seed: 48 });
        face.add(strip([612, 300], [588, 362], 0.028, 0.006, pl), strip([570, 302], [628, 372], 0.029, 0.018, pl), strip([592, 328], [606, 346], 0.027, 0.0215, pl2));
        { const ray = new THREE.Raycaster(), par = faceMesh.parent; par.updateWorldMatrix(true, true); const onEar = (x, y, o) => { const a = par.localToWorld(V3(x, y, 2)), b = par.localToWorld(V3(x, y, 0)); ray.set(a, b.sub(a).normalize()); const h = ray.intersectObjects(earGroups, true)[0]; const p = h ? par.worldToLocal(h.point.clone()) : V3(x, y, 0.28); p.z += o + 0.002; return p; }; const e = scar(onEar, Q.h(664, 186), Q.h(646, 224), 3, 0.040, 0.0048, thread); e.name = 'zombie_ear_stitch'; c.head(e); c.onUpdate(() => { e.visible = earGroups[1].visible; }); } // hats that hide the ears hide their stitch too
        fuse(face); c.head(face);
        // forelock = the character's own (user decision): color studio and textures apply to it like the ring and the back mane
        // ---- chipped ring: full-depth stripes, plaster shows in the breaks ----
        const D2 = PI / 180, wrapA = (d) => Math.atan2(Math.sin(d), Math.cos(d)), CH = [[64, 0.715, 0.062, 1], [203, 0.725, 0.052, 1], [249, 0.715, 0.055, 1], [-44, 0.735, 0.042, 0]], DN = [[303, 122, 0.016], [92, 400, 0.017], [145, 515, 0.019], [145, 660, 0.017], [555, 700, 0.015], [470, 60, 0.012]].map(([X, Y, r]) => { const [x, y] = Q.h(X, Y); return [x, y, r]; }), SL = [[[765, 392], [790, 372]], [[708, 512], [736, 540]], [[712, 540], [734, 514]], [[640, 88], [655, 108]], [[470, 770], [500, 745]]].map((l) => groove(l.map((q) => Q.h(...q)), 0.013));
        const cw = (r, r0, w, i) => w * clamp01((r - r0) / (CHIP_RING.outer - r0)) * (1 + 0.18 * Math.sin(r * 90 + i * 2));
        const ringM = customRing({ deep: true, segs: 720, relief: (a, r, z, nz) => { let d = 0; CH.forEach(([g, r0, w], i) => { const k = Math.abs(wrapA(a - g * D2) * r + 0.010 * Math.sin(r * 60 + i)) / Math.max(0.001, cw(r, r0, w, i)); if (r > r0 && k < 1) d = Math.max(d, (nz < -0.5 ? 0.02 : 0.050) * sm01((1 - k) / 0.35)); }); if (nz > 0.5) { const x = Math.cos(a) * r, y = Math.sin(a) * r; DN.forEach(([p, q, R]) => { const k = Math.hypot(x - p, y - q) / R; if (k < 1) d += 0.012 * (1 - k * k) ** 2; }); SL.forEach((f) => { d += 0.007 * f(x, y); }); } return [d]; },
          tint: (x, W, H) => { CH.forEach(([g, r0, w, p], i) => { const col = p ? '#e9dccb' : 'rgba(120,20,30,.45)', C = CHIP_RING; [0, W, -W].forEach((o) => { x.beginPath(); for (let s = -1; s <= 1; s += 2) for (let j = 0; j <= 20; j++) { const t = s < 0 ? j / 20 : 1 - j / 20, r = mix(r0, C.outer, t), A = g * D2 + (s * cw(r, r0, w, i) * 0.94 - 0.010 * Math.sin(r * 60 + i)) / r, X = ((A / (PI * 2)) * W) + o, Y = H * (1 - (r - C.inner) / (C.outer - C.inner)); j || s > 0 ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.closePath(); x.fillStyle = col; x.fill(); }); }); } });
        c.head(ringM.mesh); c.onUpdate(ringM.update);
      }
    });
  }
  // ==================== 마녀 ====================
  {
    const F = photo(512, 424, 223), W = crop(F, 200, 480, 2), H = crop(F, 365, 60, 4), HAND = [-0.660, 0.606];
    // the broom hand never lets go: petting or 애교 would swing the broom through the skirt; only the free arm plays along (emotes put the broom away)
    const HOLD = { z: -1.12, x: -0.62 }, rest = restArms(HOLD, { z: 0.80, x: 0.04 }), broomArms = () => { const a = rest(); return { l: HOLD, r: a && a.r }; };
    LIST.push({
      id: 'witch', name: '마녀', icon: '🧙‍♀️', group: 'halloween', speech: '수리수리 마수리~ 행운아 나와라, 얍! 🌙',
      disposeOnUnequip: true, armMax: 1.42, arms: broomArms,
      build(c) {
        const black = vinyl('#25222c', { rough: 0.56, light: '#565065', k: 0.10, bump: 0.0025, seed: 51 }), purple = vinyl('#432a50', { rough: 0.60, dark: '#22122e', light: '#7c5c8e', k: 0.12, seed: 52 }), gold = metal('#c8963c', 0.36), wood = vinyl('#80583a', { rough: 0.7, dark: '#4c2c14', light: '#bd8a5c', k: 0.26, bump: 0.010, seed: 53 }), straw = vinyl('#b98544', { rough: 0.72, dark: '#7a4f20', light: '#e2b878', k: 0.22, seed: 54 }), starM = plain('#dba544', 0.42);
        const body = new THREE.Group(); body.name = 'witch_body';
        // ---- bodice and skirt ----
        const S = surfaceOf(columnSdf({ a: (y) => 0.318 + 0.014 * sm01((0.60 - y) / 0.1), b: (y) => 0.246 - 0.110 * sm01((y - 0.54) / 0.34), pad: 0.012, k: 0.03, n: 2.2 }), 0.50, 0.88);
        body.add(wrap(S, { aL: -0.62, aR: 0.62, y0: 0.55, y1: 0.80, lift: 0.004, t: 0.014, nu: 40, nv: 10, mat: purple }), wrap(S, { aL: 0.50, aR: PI * 2 - 0.50, y0: 0.55, y1: 0.86, lift: 0.010, t: 0.018, nu: 110, nv: 10, mat: black }));
        const RX = lerpSm([[0, 0.470], [0.30, 0.436], [0.65, 0.374], [1, 0.318]]), RZ = lerpSm([[0, 0.375], [0.30, 0.345], [0.65, 0.295], [1, 0.246]]), Y1 = 0.585;
        const skirt = (a, y, y0, o, w) => { const v = clamp01((y - y0) / (Y1 - y0)), e = 0.022 * (1 - Math.abs(Math.cos(a))) * (1 - v); return V3(Math.sin(a) * (RX(v) + o + w), y + e, ZC + Math.cos(a) * (RZ(v) + o + w)); };
        // purple underskirt ending in a frill
        { const m = sheet((u, v) => { const a = u * PI * 2, k = 1 - v, fr = sm01((k - 0.74) / 0.22), y = mix(Y1, 0.262, k) - fr * 0.007 * (1 + Math.cos(a * 27)); return skirt(a, y, 0.262, -0.012 - 0.010 * Math.exp(-(((k - 0.76) / 0.05) ** 2)), fr * 0.013 * Math.sin(a * 27) + 0.006 * Math.sin(a * 9 + 0.4) * k); }, 270, 26, 0.013, purple, null, { closedU: true }); body.add(m); }
        // black panels left and right of the purple centre, soft pleats
        const seam = (v) => mix(0.345, 0.400, v), pleat = (a, k) => k * (0.012 * Math.sin(a * 7.4 + 1.0) + 0.007 * Math.sin(a * 15 + 0.5));
        [-1, 1].forEach((s) => body.add(sheet((u, v) => { const a = s * mix(seam(v), PI + 0.02, u), k = 1 - v, y = mix(0.318, Y1, v) - 0.006 * Math.sin(a * 7.4 + 1) * k; return skirt(a, y, 0.262, 0.012 + 0.006 * k, pleat(a, k)); }, 110, 16, 0.017, black, null, { flip: s < 0 })));
        body.add(wrap(S, { y0: 0.560, y1: 0.596, lift: 0.027, t: 0.018, nu: 110, nv: 5, mat: black, closed: true }));
        // ---- shoulder cape: front corners, frill along the lower edge ----
        const spline = (K) => new THREE.CatmullRomCurve3(K.map((k) => V3(...k)), false, 'centripetal');
        const OUT = spline([[0.142, 0.655, 0.296], [0.235, 0.684, 0.298], [0.345, 0.730, 0.282], [0.455, 0.800, 0.215], [0.515, 0.856, 0.060], [0.480, 0.830, -0.110], [0.350, 0.755, -0.235], [0.180, 0.710, -0.292], [0, 0.700, -0.305]]), NECK = spline([[0.100, 0.792, 0.172], [0.150, 0.812, 0.166], [0.200, 0.850, 0.140], [0.235, 0.880, 0.085], [0.240, 0.890, 0.020], [0.215, 0.880, -0.060], [0.160, 0.850, -0.120], [0.080, 0.825, -0.150], [0, 0.820, -0.156]]);
        const cap = (s) => (u, v) => { const a = NECK.getPoint(u), b = OUT.getPoint(u), t = v, h = 4 * t * (1 - t); return V3(s * mix(a.x, b.x, t + 0.05 * h), mix(a.y, b.y, t) + 0.036 * h, mix(a.z, b.z, t + 0.06 * h)); };
        [-1, 1].forEach((s) => { body.add(sheet(cap(s), 60, 14, 0.020, black, null, { flip: s > 0 }));
          body.add(sheet((u, v) => { const g = cap(s), p = g(u, 0.955), q = g(u, 1), d = q.clone().sub(p).normalize(), w = Math.sin(u * PI * 2 * 11.5), n = V3(s * 0.3, 0.75, 0.55 * Math.sign(q.z || 1)); return p.addScaledVector(d, mix(0, 0.070, v) + v * 0.010 * w).addScaledVector(n, v * 0.017 * w - 0.006 - 0.012 * v); }, 150, 6, 0.012, purple, null, { flip: s > 0 })); });
        const onCap = (x, y) => { const g = cap(x < 0 ? -1 : 1); let b = 9, U = 0, V = 0; for (let i = 0; i <= 50; i++) for (let j = 0; j <= 30; j++) { const p = g(i / 100, j / 30), d = Math.hypot(p.x - x, p.y - y); if (d < b) { b = d; U = i / 100; V = j / 30; } } const p = g(U, V), n = V3().crossVectors(g(U + 0.01, V).sub(p), g(U, V - 0.03).sub(p)).normalize(); if (n.z < 0) n.negate(); return [p, n]; };
        const starAt = (X, Y, n, R, r) => { const [x, y] = W.p(X, Y), [p, q] = onCap(x, y + 0.022), m = leafPatch(curve(star(n, R, r).map(([a, b]) => [a, b, 1]), 3), [0, 0], starM, { T: 0.010, D: 0.004, rho: 0.007, rays: 5 }), g = new THREE.Group(); g.add(m); g.position.copy(p).addScaledVector(q, 0.0105); g.quaternion.setFromUnitVectors(V3(0, 0, 1), q); body.add(g); };
        [[441, 322], [528, 380], [720, 380], [809, 324]].forEach(([X, Y]) => starAt(X, Y, 4, 0.031, 0.0105)); [[481, 357], [769, 357]].forEach(([X, Y]) => starAt(X, Y, 4, 0.016, 0.0058));
        // ribbon bow with a gold star
        const ribbon = (g, k = 1, tail = 1) => { [-1, 1].forEach((s) => { g.add(limb([[0.006, 0, 0.012], [0.055, 0.028, 0.013], [0.110, 0.030, 0.0125], [0.136, 0.006, 0.0125], [0.112, -0.022, 0.0125], [0.055, -0.016, 0.0125], [0.006, -0.002, 0.012]].map(([x, y, r], i) => [s * x * k, y * k, 0.012 * Math.sin(i / 6 * PI), r * k]), purple, { seg: 44, rad: 12 }));
          g.add(leafPatch(curve([[s * 0.004, 0, 1], [s * 0.045, -0.055 * tail], [s * 0.086, -0.140 * tail, 1], [s * 0.052, -0.146 * tail, 1], [s * 0.024, -0.070 * tail], [-s * 0.008, -0.008, 1]].map(([x, y, q]) => [x * k, y * k, q]), 5), [s * 0.030 * k, -0.060 * tail * k], purple, { T: 0.012, D: 0.004, rho: 0.008, rays: 7 })); }); return g; };
        { const g = ribbon(new THREE.Group()); g.position.set(0.002, 0.762, 0.232); g.rotation.x = -0.18; const st = leafPatch(curve(star(5, 0.050, 0.026).map(([a, b]) => [a, b, 1]), 4), [0, 0], gold, { T: 0.016, D: 0.016, rho: 0.012, rays: 12 }); st.position.set(0, -0.036, 0.036); g.add(st); g.name = 'witch_bow'; body.add(g); }
        fuse(body); c.body(body);
        // ---- long cape behind ----
        const keys = (e) => [[0, 0.19, 0.14, 0.770], [0.14, 0.310, 0.20, 0.800], [0.30, 0.400, 0.255, 0.700], [0.55, 0.500 + e * 0.4, 0.315, 0.500], [0.8, 0.560 + e * 0.7, 0.355, 0.320], [1, 0.595 + e, 0.385, 0.195]], edge = (e) => [[0, 0.17, 0.770, 0.02], [0.14, 0.300, 0.796, 0.02], [0.30, 0.402, 0.695, 0.01], [0.55, 0.516 + e * 0.4, 0.495, 0.01], [0.8, 0.584 + e * 0.7, 0.312, 0.015], [1, 0.622 + e, 0.180, 0.020]];
        const wide = (s) => (s > 0 ? 0.035 : 0); tailCape(c, { name: 'witch_cape', keys: (s) => keys(wide(s)), edge: (s) => edge(wide(s)), rest: [1.30, 1.0], zc: -0.045, t: 0.020, fold: 0.024, outer: black, inner: purple, hem: (a, v) => sm01((v - 0.6) / 0.4) * 0.016 * Math.cos(a * 5) });
        // ---- sleeves with frilled cuffs ----
        const arms = armGroups(); ['L', 'R'].forEach((k) => { const s = k === 'L' ? -1 : 1, g = arms[k]; g.add(sleeve((y) => mix(0.168, 0.124, sm01((y + 0.24) / 0.24)), -0.235, 0.02, black, { t: 0.020 }), shoulder(0.126, 0.018, black));
          g.add(sheet((u, v) => { const a = u * PI * 2, w = Math.sin(a * 13), r = mix(0.158, 0.180, 1 - v) + (1 - v) * 0.012 * w, y = mix(-0.272, -0.222, v) + (1 - v) * 0.004 * w; return V3(Math.sin(a) * r, y, Math.cos(a) * r * 0.92); }, 156, 6, 0.012, purple, null, { closedU: true })); fuse(g); }); c.sleeves(arms);
        // ---- broom, held upright; the round hand holds the handle ----
        const broom = new THREE.Group(); broom.name = 'witch_broom'; const Bz = 0.128, b = (X, Y) => { const [x, y] = W.p(X, Y); return [x - HAND[0], y + 0.012 - HAND[1]]; };
        const stick = limb([[143, 42, 0.036], [152, 85, 0.036], [170, 140, 0.033], [180, 190, 0.031], [215, 232, 0.032], [250, 268, 0.034], [264, 320, 0.032], [276, 380, 0.031], [288, 440, 0.030], [300, 520, 0.030]].map(([X, Y, r]) => [...b(X, Y), Bz, r]), wood, { seg: 110, rad: 24 });
        { const P = stick.geometry.attributes.position, N = stick.geometry.attributes.normal; for (let i = 0; i < P.count; i++) { const a = (i % 25) / 24 * PI * 2, row = (i / 25) | 0, d = 0.0050 * (Math.sin(a * 5 + row * 0.10) + 0.6 * Math.sin(a * 8 - row * 0.07 + 1)); P.setXYZ(i, P.getX(i) + N.getX(i) * d, P.getY(i) + N.getY(i) * d, P.getZ(i) + N.getZ(i) * d); } stick.geometry.computeVertexNormals(); weldSeam(stick, 24); } broom.add(stick);
        const rnd = seeded(77), bris = (n, k, r0) => { for (let i = 0; i < n; i++) { const a = (i + rnd() * 0.6) / n * PI * 2, C = Math.sin(a) * k, Q = Math.cos(a) * k, j = () => (rnd() - 0.5), ends = 742 + j() * 26 + 10 * Math.max(0, Q); const pt = (X, Y, rx, rz) => { const p = b(X + C * rx, Y); return [p[0], p[1], Bz - 0.012 + Q * rz]; }; const e = pt(338, ends, 92, 0.150), curl = C > 0.6 ? 0.020 : C < -0.6 ? -0.012 : 0;
          broom.add(limb([[...pt(297, 496 + j() * 14, 46, 0.078), r0 * 0.75], [...pt(300, 528, 37, 0.062), r0], [...pt(305, 562, 33, 0.056), r0 * 0.95], [...pt(312, 610, 52, 0.085), r0 * 1.15], [...pt(324, 680, 74 + j() * 8, 0.125), r0 * 1.1], [e[0] + curl + j() * 0.01, e[1], e[2] + j() * 0.012, r0 * 0.62]], straw, { seg: 16, rad: 7 })); } };
        bris(34, 1, 0.0150); bris(20, 0.66, 0.0150); bris(9, 0.30, 0.0160);
        { const [x, y] = b(304, 562), g = new THREE.Group(); g.add(limb(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * PI * 2; return [Math.sin(a) * 0.080, Math.cos(a) * 0.004, Math.cos(a) * 0.076, 0.0155]; }), purple, { seg: 48, rad: 10 })); const q = ribbon(new THREE.Group(), 0.78, 1.0); q.position.set(0.004, 0.004, 0.092); q.scale.z = 1.3; const kn = mesh(new THREE.SphereGeometry(0.017, 16, 12), purple); kn.position.set(0.004, 0.004, 0.100); g.add(q, kn); g.position.set(x, y, Bz - 0.012); broom.add(g); }
        fuse(broom);
        // the arm reaches forward so the round hand closes around the handle; the broom itself stays where the photo has it (clear of ring and skirt)
        { const tip = (x) => V3(0, -0.40, 0).applyEuler(new THREE.Euler(x, 0, -1.12)); broom.position.copy(tip(0)).sub(tip(-0.62)); broom.position.x += 0.020; }
        c.hand('L', { z: -1.12, x: -0.62 }, broom, V3(0, 1, 0), V3(0, 0, 1));
        // ---- hat: brim drapes over the ring without cutting it, crown bends to the right ----
        const hat = new THREE.Group(); hat.name = 'witch_hat';
        const eY = lerpSm([[-PI, 0.800], [-2.2, 0.800], [-1.57, 0.822], [-1.0, 0.775], [-0.5, 0.800], [0, 0.792], [0.5, 0.768], [1.0, 0.762], [1.57, 0.815], [2.2, 0.800], [PI, 0.800]]), eX = 0.530, eZ = 0.372;
        const brim = sheet((u, v) => { const a = u * PI * 2 - PI, t = mix(0.42, 1, v), x = Math.sin(a) * eX * t, z = Math.cos(a) * eZ * t, y = mix(0.905, eY(a), Math.pow(t, 3.2)); return V3(x + 0.004, y, z); }, 120, 22, 0.024, black, null, { closedU: true, flip: true }); brim.traverse((o) => { o.name = 'witch_brim'; });
        const SPN = [[0.008, 0.902, 0.262], [0.010, 0.925, 0.257], [0.018, 1.0, 0.224], [0.024, 1.1, 0.184], [0.040, 1.185, 0.150], [0.082, 1.255, 0.112], [0.150, 1.268, 0.083], [0.215, 1.228, 0.066], [0.270, 1.180, 0.057], [0.322, 1.158, 0.046], [0.366, 1.180, 0.030], [0.398, 1.212, 0.013]];
        const crown = limb(SPN.map(([x, y, r]) => [x, y, 0, r]), black, { seg: 130, rad: 44, caps: false }); { const t = mesh(new THREE.SphereGeometry(0.0135, 16, 12), black); t.position.set(0.398, 1.212, 0); hat.add(t); }
        { const P = crown.geometry.attributes.position, N = crown.geometry.attributes.normal, f1 = groove([[0.215, 1.150], [0.150, 1.185], [0.095, 1.235]], 0.045), f2 = groove([[0.200, 1.120], [0.120, 1.110], [0.030, 1.135]], 0.040), f3 = groove([[-0.170, 1.085], [-0.080, 1.070], [0.020, 1.085]], 0.045); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), d = -0.016 * f1(x, y) - 0.009 * f2(x, y) - 0.007 * f3(x, y); P.setXYZ(i, x + N.getX(i) * d, y + N.getY(i) * d, P.getZ(i) + N.getZ(i) * d); } crown.geometry.computeVertexNormals(); weldSeam(crown, 44); } hat.add(crown);
        const cr = lerpSm([[0.88, 0.266], [0.92, 0.258], [1.0, 0.224], [1.06, 0.200]]), band = (a0, a1, o, n) => sheet((u, v) => { const a = mix(a0, a1, u), y = mix(0.912, 1.004, v) - 0.010 * Math.sin(a), r = cr(y) + o; return V3(0.014 + Math.sin(a) * r, y, Math.cos(a) * r); }, n, 8, 0.014, purple); hat.add(band(-PI, PI, 0.010, 110));
        hat.add(sheet((u, v) => { const a = mix(0.1, 0.92, u), hh = 0.040 * Math.sqrt(1 - Math.max(0, (u - 0.86) / 0.14) ** 2 * 0.95), y = 0.957 - 0.010 * Math.sin(a) + (v * 2 - 1) * hh, r = cr(y) + 0.020; return V3(0.014 + Math.sin(a) * r, y, Math.cos(a) * r); }, 30, 8, 0.012, purple));
        { const g = new THREE.Group(), w = 0.066, h = 0.050, path = []; [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], q) => { for (let i = 0; i <= 4; i++) { const a = q * PI / 2 + i / 4 * PI / 2; path.push([sx * (w - 0.016) + Math.cos(a) * 0.016, sy * (h - 0.016) + Math.sin(a) * 0.016, 0]); } }); g.add(tube(path.map(([x, y]) => V3(x, y, -0.35 * x * x * 4)), 0.0105, gold, 120, 12, true), limb([[-0.066, 0.004, 0.006, 0.0085], [-0.036, 0.004, 0.012, 0.0085], [-0.014, 0.004, 0.010, 0.0060]], gold, { seg: 12, rad: 10 })); g.position.set(0.004, 0.960, cr(0.96) + 0.032); g.rotation.x = -0.36; hat.add(g); }
        fuse(hat); hat.add(brim); c.head(hat, 'head');
      }
    });
  }
  LIST.kit = { vinyl, plain, posUV, solid, sheet, wrap, outlineField, curve, leafPatch, groove, line, sleeve, shoulder, paws, tailCape, alive, lerpSm, lerpPts, NORMAL_SKIN }; // helpers for secret-costumes.js
  return LIST;
})();
