/* Sculpting tools for the pets (user 12-25: "펫도 아직 모델링이 많이 아쉬워. 모델링 제대로 해줘"). Loaded before pets.js.
   Old: balls and cylinders pushed into each other, with flat discs for markings; every joint showed a hard seam.
   Now a part is one distance field with soft joins (smin of the main script), painted per point, shaded in its creases, and covered
   with real short fur, spines or scales that take their colour from the same paint. Tails and ears bend as one skin over bones. */
const PET_SCULPT = (() => {
  'use strict';
  const PI = Math.PI, TAU = PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { mesh, mix, tube } = PROP_KIT;
  const G = (...o) => { const g = new THREE.Group(); o.forEach((x) => x && g.add(x)); return g; }, at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
  const clamp = (v) => Math.max(0, Math.min(1, v)), S = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }; // S(1, 0.6, x) falls from 1 to 0
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  // ---------- fields ----------
  const E = (cx, cy, cz, rx, ry, rz, tilt = 0) => { if (!tilt) return (x, y, z) => sdEllipsoid(x, y, z, cx, cy, cz, rx, ry, rz); const c = Math.cos(tilt), s = Math.sin(tilt); return (x, y, z) => { const a = y - cy, b = z - cz; return sdEllipsoid(x - cx, a * c + b * s, b * c - a * s, 0, 0, 0, rx, ry, rz); }; };
  const R = (a, b, r1, r2) => (x, y, z) => sdRoundCone(x, y, z, a[0], a[1], a[2], b[0], b[1], b[2], r1, r2);
  const U = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y, z), k); return d; };
  const cut = (k, f, ...h) => (x, y, z) => { let d = -f(x, y, z); for (let i = 0; i < h.length; i++) d = smin(d, h[i](x, y, z), k); return -d; };
  const both = (f) => (x, y, z) => f(Math.abs(x), y, z);
  const flat = (f, sx, sy, sz) => { const m = Math.min(sx, sy, sz); return (x, y, z) => f(x / sx, y / sy, z / sz) * m; };
  const grad = (f, p, o, e = 0.003) => o.set(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)).normalize();
  // the first point of the surface met from `from` along `dir`
  function hit(f, from, dir) { const p = from.clone(), d = dir.clone().normalize(); for (let i = 0; i < 90; i++) { const v = f(p.x, p.y, p.z); if (v < 0.0004) break; p.addScaledVector(d, v * 0.8); } return { p, n: grad(f, p, V()) }; }
  const front = (f, x, y) => hit(f, V(x, y, 0.4), V(0, 0, -1));

  // ---------- small parts baked into one mesh ----------
  // a blade: points, faces, normals, brightness and how far each point takes the second colour
  const HAIR = (() => { const P = [[-0.5, 0, 0], [0.5, 0, 0], [-0.36, 0.55, 0.1], [0.36, 0.55, 0.1], [0, 1, 0.34]], F = [0, 1, 2, 2, 1, 3, 2, 3, 4]; return { P, F, N: P.map(() => [0, 0.33, 0.94]), B: [0.84, 0.84, 0.97, 0.97, 1.07], M: [0, 0, 0, 0, 0] }; })();
  // a lock of a coat (user 01-01: up close the pets looked odd). Old: HAIR, one flat leaf per tuft, read as paper chips at close zoom.
  // Now a card cut into seven strands by LOCKS, dark at the root and light at the tip, slightly round across
  const LOCK = { P: [[-0.5, 0, 0], [0.5, 0, 0], [-0.52, 0.5, 0.07], [0.52, 0.5, 0.07], [-0.42, 1, 0.3], [0.42, 1, 0.3]], F: [0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5], N: [-1, 1, -1, 1, -1, 1].map((x) => [x * 0.3, 0.3, 0.9]), B: [0.7, 0.7, 0.95, 0.95, 1.09, 1.09], M: [0, 0, 0, 0, 0, 0], UV: [[0, 0], [1, 0], [0, 0.5], [1, 0.5], [0, 1], [1, 1]] };
  let locks = null;
  function lockTexture() { // two tiles side by side; written as bytes, because a canvas forgets the colour of clear points and leaves dark edges
    if (locks) return locks; let q = 11; const r = () => { q = (q * 16807) % 2147483647; return q / 2147483647; }, W = 256, H = 128, D = new Uint8Array(W * H * 4);
    for (let tile = 0; tile < 2; tile++) {
      const st = []; for (let i = 0; i < 7; i++) { const c = (i + 0.5) / 7; st.push({ c, to: 0.5 + (c - 0.5) * 0.86 + (r() - 0.5) * 0.12, h: 0.66 + 0.34 * r() * (1 - Math.abs(c - 0.5)) + 0.14 * (1 - 2 * Math.abs(c - 0.5)), w: 0.084 + r() * 0.03, b: 0.84 + r() * 0.16 }); }
      for (let y = 0; y < H; y++) for (let x = 0; x < W / 2; x++) { const u = (x + 0.5) / (W / 2), v = (y + 0.5) / H; let a = 0, b = 0.86, best = -9; for (const t of st) { const k = v / t.h, d = (k >= 1 ? -0.02 - (k - 1) * 0.2 : t.w * Math.pow(1 - k, 0.62)) - Math.abs(u - (t.c + (t.to - t.c) * v * v)); if (d > best) { best = d; b = t.b * (0.93 + 0.07 * clamp(d / 0.03)); } } a = clamp(0.5 + best * 60); const o = (y * W + x + tile * W / 2) * 4; D[o] = D[o + 1] = D[o + 2] = Math.round(255 * Math.min(1, b)); D[o + 3] = Math.round(255 * a); }
    }
    locks = new THREE.DataTexture(D, W, H, THREE.RGBAFormat); locks.magFilter = THREE.LinearFilter; locks.minFilter = THREE.LinearMipmapLinearFilter; locks.generateMipmaps = true; locks.needsUpdate = true; return locks;
  }
  // a small feather: a rounded vane with a shaft, for wings and tails
  const FEATHER = (() => { const P = [], N = [], B = [], M = [], F = [], rows = [[0, 0.3], [0.3, 0.46], [0.62, 0.5], [0.86, 0.36], [1, 0.1]]; rows.forEach(([t, w], j) => [-1, 0, 1].forEach((s) => { P.push([s * w, t - (s ? 0.05 * t : 0), (s ? 0 : 0.07) + 0.1 * t * t]); N.push([s * 0.4, 0.15, 0.9]); B.push((s ? 0.95 : 1.06) * (0.66 + 0.42 * Math.min(1, t * 1.4))); M.push(j > 2 ? 1 : j > 1 ? 0.25 : 0); })); for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { const a = j * 3 + i; F.push(a, a + 1, a + 3, a + 3, a + 1, a + 4); } return { P, N, B, M, F }; })();
  // a hedgehog's spine: pale at the root, a dark band, a pale point
  const SPINE = (() => { const P = [], N = [], B = [], M = [], F = [], rings = [[0, 0.4, 0.55, 0.5], [0.4, 0.5, 0.9, 0.05], [0.7, 0.42, 1, 0], [0.84, 0.28, 1.04, 0.9], [1, 0.02, 1.1, 1]], n = 5; rings.forEach(([y, r, b, m]) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; P.push([Math.cos(a) * r, y, Math.sin(a) * r + 0.9 * y * y]); N.push([Math.cos(a), 0.25, Math.sin(a)]); B.push(b); M.push(m); } }); for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; F.push(a, a + n, b, b, a + n, b + n); } return { P, N, B, M, F, round: true }; })();
  const SCALE = (() => { const P = [], N = [], B = [], M = [], F = [], n = 4; for (let j = 0; j <= n; j++) for (let i = 0; i <= 4; i++) { const t = j / n, s = i / 2 - 1, w = t < 0.45 ? 0.9 + 0.2 * t : Math.sqrt(Math.max(0, 1 - ((t - 0.45) / 0.55) ** 2)), h = (1 - s * s) * 0.2 * Math.sin(PI * Math.min(1, 0.25 + t * 0.7)); P.push([s * 0.5 * w, t - 0.3, h + 0.02 + t * 0.12]); N.push([s * 0.45, t * 0.55 - 0.2, 0.9]); B.push(0.72 + 0.34 * t); M.push(t * 0.5); } for (let j = 0; j < n; j++) for (let i = 0; i < 4; i++) { const a = j * 5 + i; F.push(a, a + 1, a + 5, a + 5, a + 1, a + 6); } return { P, N, B, M, F }; })();
  // items: { p, n: outward, d: direction it lies in, l: length, w: width, c: colour, c2, lift }
  function bake(list, blade, material, bones) {
    const k = blade.P.length, P = new Float32Array(list.length * k * 3), N = new Float32Array(P.length), C = new Float32Array(P.length), T = blade.UV && new Float32Array(list.length * k * 2), I = new Uint32Array(list.length * blade.F.length), x = V(), y = V(), z = V(), v = V(), c = new THREE.Color();
    list.forEach((t, q) => {
      x.crossVectors(t.d, t.n).normalize(); y.copy(t.d).addScaledVector(x, t.turn || 0).normalize().addScaledVector(t.n, t.lift).normalize(); x.crossVectors(y, t.n).normalize(); z.crossVectors(x, y).normalize();
      for (let i = 0; i < k; i++) {
        const o = (q * k + i) * 3, a = blade.P[i], b = blade.N[i], deep = blade.round ? t.w : t.l;
        v.copy(t.p).addScaledVector(x, a[0] * t.w).addScaledVector(y, a[1] * t.l).addScaledVector(z, a[2] * deep).toArray(P, o); v.set(0, 0, 0).addScaledVector(x, b[0]).addScaledVector(y, b[1]).addScaledVector(z, b[2]).normalize().toArray(N, o);
        c.copy(t.c); if (t.c2 && blade.M[i]) c.lerp(t.c2, blade.M[i]); c.multiplyScalar(blade.B[i]).toArray(C, o);
        if (T) { T[(q * k + i) * 2] = (blade.UV[i][0] + (q & 1)) * 0.5; T[(q * k + i) * 2 + 1] = blade.UV[i][1]; }
      }
      for (let i = 0; i < blade.F.length; i++) I[q * blade.F.length + i] = q * k + blade.F[i];
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); if (T) g.setAttribute('uv', new THREE.BufferAttribute(T, 2));
    const m = bones ? skinned(g, material, bones) : new THREE.Mesh(g, material); m.userData.noShadow = true; m.raycast = () => {}; return m;
  }
  // scatters over a mesh by area: each(p, n) is called evenly along the surface
  function scatter(geo, count, each) {
    const P = geo.attributes.position, N = geo.attributes.normal, I = geo.index.array, T = I.length / 3, a = V(), b = V(), c = V(), p = V(), n = V(), sum = new Float32Array(T); let total = 0;
    for (let t = 0; t < T; t++) { a.fromBufferAttribute(P, I[t * 3]); b.fromBufferAttribute(P, I[t * 3 + 1]).sub(a); c.fromBufferAttribute(P, I[t * 3 + 2]).sub(a); total += b.cross(c).length(); sum[t] = total; }
    const blend = (A, i, u, v, o) => { a.fromBufferAttribute(A, I[i]); b.fromBufferAttribute(A, I[i + 1]); c.fromBufferAttribute(A, I[i + 2]); return o.set(0, 0, 0).addScaledVector(a, 1 - u - v).addScaledVector(b, u).addScaledVector(c, v); };
    for (let k = 0, t = 0; k < count; k++) { const want = (k + rnd()) / count * total; while (t < T - 1 && sum[t] < want) t++; while (t && sum[t - 1] > want) t--; let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } blend(P, t * 3, u, v, p); blend(N, t * 3, u, v, n).normalize(); each(p, n); }
  }

  // ---------- bones ----------
  // joints one above the other, `len` apart; pet-play.js turns them, the skin follows without a seam
  function spine(n, len) { const joints = []; for (let i = 0; i < n; i++) { const b = new THREE.Bone(); if (i) { b.position.y = len; joints[i - 1].add(b); } joints.push(b); } const root = G(joints[0]); root.updateMatrixWorld(true); return { root, joints, len, inv: joints.map((b) => new THREE.Matrix4().copy(b.matrixWorld).invert()) }; }
  function skinned(g, material, B) {
    const P = g.attributes.position, n = P.count, I = new Uint16Array(n * 4), W = new Float32Array(n * 4), top = B.joints.length - 1;
    for (let i = 0; i < n; i++) { const u = Math.max(0, Math.min(top, P.getY(i) / B.len - 0.5 + 1e-6)), a = Math.max(0, Math.min(top - 1, Math.floor(u))), f = u - a; I[i * 4] = a; I[i * 4 + 1] = a + 1; W[i * 4] = 1 - f; W[i * 4 + 1] = f; }
    // bone i starts half a joint before y = i·len and is full half a joint after it
    g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
    const m = new THREE.SkinnedMesh(g, bending(material)), sk = new THREE.Skeleton(B.joints, B.inv.map((q) => q.clone())); m.bind(sk, new THREE.Matrix4()); m.frustumCulled = false; g.addEventListener('dispose', () => sk.dispose()); return m;
  }
  // hair is seen from both sides but always lit like the skin under it (the usual flip made the far side of every tuft dark)
  const hairMat = (m) => m.userData.hair || (m.userData.hair = Object.assign(m.clone(), { side: THREE.DoubleSide, userData: {}, onBeforeCompile: (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/normal = normal \* faceDirection;/g, '')); }, customProgramCacheKey: () => 'pet-hair' }));
  // the same for a coat of LOCKs; what is left after the cut is written as solid, or the page would shine through the canvas
  const coatHair = (m) => m.userData.coat || (m.userData.coat = Object.assign(hairMat(m).clone(), { map: lockTexture(), side: THREE.FrontSide, alphaTest: 0.4, userData: {}, onBeforeCompile: (sh) => { hairMat(m).onBeforeCompile(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n diffuseColor.a = 1.0;'); }, customProgramCacheKey: () => 'pet-coat' }));
  const bending = (m) => m.userData.bend || (m.userData.bend = Object.assign(m.clone(), { skinning: true, userData: {}, onBeforeCompile: m.onBeforeCompile, customProgramCacheKey: m.customProgramCacheKey }));

  // ---------- one sculpted part ----------
  const coatMat = (rough = 0.92, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: rough, metalness: 0, envMapIntensity: 0.4 }, extra));
  function bounds(f, lo = -0.3, hi = 0.42, s = 0.03) { const a = [9, 9, 9], b = [-9, -9, -9]; for (let z = lo; z <= hi; z += s) for (let y = lo; y <= hi; y += s) for (let x = lo; x <= hi; x += s) if (f(x, y, z) < s) { const q = [x, y, z]; for (let i = 0; i < 3; i++) { a[i] = Math.min(a[i], q[i]); b[i] = Math.max(b[i], q[i]); } } return { min: a.map((v) => v - s * 0.7), max: b.map((v) => v + s * 0.7) }; }
  /* f: field · hex: base colour · paint(c, p, n): changes c (linear) · cell: mesh size · mat: material (vertex colours)
     fur.soft: locks instead of leaves (all pets) · fur.off(p): room a hair has before it meets an eye, the mouth or a collar
     fur: { n, wide, lift, at(p, n, d) } with at() returning the length of a hair (0 = none) and leaving its direction in d */
  function part({ f, hex, paint, cell = 0.0052, mat, fur, bones, crease = 0.024, deep = 0.42 }) {
    const box = bounds(f), geo = buildSDFMesh(f, box, box.min.map((v, i) => Math.max(8, Math.ceil((box.max[i] - v) / cell))), '#ffffff', '#ffffff', () => 1), base = srgbColor(hex), c = new THREE.Color(), p = V(), n = V(), P = geo.attributes.position, N = geo.attributes.normal, C = geo.attributes.color;
    delete geo.userData.shadeFactors;
    const colour = (q, m) => { c.copy(base); if (paint) paint(c, q, m); const open = clamp(f(q.x + m.x * crease, q.y + m.y * crease, q.z + m.z * crease) / crease); return c.multiplyScalar((1 - deep) + deep * open); };
    for (let i = 0; i < P.count; i++) { colour(p.fromBufferAttribute(P, i), n.fromBufferAttribute(N, i)); C.setXYZ(i, c.r, c.g, c.b); }
    const m = mat || coatMat(), skin = bones ? skinned(geo, m, bones) : new THREE.Mesh(geo, m), g = G(skin);
    if (fur) {
      const list = [], d = V(), { wide = 0.0075, lift = 0.5 } = fur;
      scatter(geo, fur.n, (q, m2) => { d.set(0, -1, 0); let l = fur.at(q, m2, d); if (!l) return; l *= 0.75 + rnd() * 0.5; if (fur.off) { l = Math.min(l, fur.off(q)); if (l < 0.0022) return; } d.addScaledVector(m2, -d.dot(m2)); if (d.lengthSq() < 1e-8) return; d.normalize(); list.push({ p: q.clone().addScaledVector(m2, -0.0012), n: m2.clone(), d: d.clone(), l, w: wide * (0.8 + rnd() * 0.45), turn: (rnd() - 0.5) * 0.75, lift, c: colour(q, m2).clone().multiplyScalar(0.94 + rnd() * 0.13) }); });
      if (list.length) g.add(fur.soft ? bake(list, LOCK, coatHair(m), bones) : bake(list, HAIR, hairMat(m), bones));
    }
    g.userData.f = f; return g;
  }
  // a smooth part of one colour: noses, beaks, claws
  const clay = (f, hex, rough = 0.5, cell = 0.0034, extra = {}) => part({ f, hex, cell, mat: coatMat(rough, extra), crease: 0.01, deep: 0.35 });

  // ---------- eyes ----------
  function eyeballGeo() { const g = new THREE.SphereGeometry(1, 32, 24), P = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, 0.5 + P.getX(i) * 0.5, 0.5 + P.getY(i) * 0.5); return g; }
  const blush = (c, p, x, y, hex, k = 0.4, rx = 0.022, ry = 0.016) => { if (p.z > 0) c.lerp(srgbColor(hex), k * S(1.3, 0.2, ((Math.abs(p.x) - x) / rx) ** 2 + ((p.y - y) / ry) ** 2)); };
  const spot = (p, x, y, rx, ry, soft = 0.45) => S(1 + soft, 1 - soft, ((p.x - x) / rx) ** 2 + ((p.y - y) / ry) ** 2);
  // a line on the surface through points (x, y), pressed slightly in
  const line = (f, pts, w, hex, lift = 0.001) => { const q = pts.map(([x, y]) => { const h = front(f, x, y); return h.p.addScaledVector(h.n, lift).toArray(); }); return tube(q, w, accMat(hex, 0.6), 24); };
  const collar = (hex, y, z, r, tilt = 0.12, sz = 1) => G(mesh(new THREE.TorusGeometry(r, 0.0105, 14, 56), accMat(hex, 0.42), [0, y, z], [PI / 2 - tilt, 0, 0], [1, sz, 1.25]));
  function bell(r) { const gold = accMat('#f5c33b', 0.2, 0.8, { envMapIntensity: 1 }), dark = accMat('#4a2f12', 0.6), o = new THREE.SphereGeometry(1, 26, 20); return G(mesh(o, gold, [0, 0, 0], null, [r, r, r]), mesh(new THREE.TorusGeometry(r * 1.0, r * 0.12, 10, 34), gold, [0, 0, 0], [PI / 2, 0, 0]), mesh(o, dark, [0, -r * 0.62, r * 0.62], null, [r * 0.2, r * 0.2, r * 0.2]), mesh(new THREE.BoxGeometry(r * 0.12, r * 0.7, r * 0.2), dark, [0, -r * 0.62, r * 0.7], [0.8, 0, 0]), mesh(new THREE.TorusGeometry(r * 0.3, r * 0.1, 8, 20), gold, [0, r * 1.1, 0])); }

  // ---------- finer tools for the pets ----------
  const petPart = (o) => part(o.fur ? Object.assign({}, o, { fur: Object.assign({ soft: true }, o.fur) }) : o);
  // a tube whose thickness follows r(t) and whose colour follows col(t): lips, lashes, horns, fingers of a wing
  function taper(pts, r, mat, { n = 24, m = 8, col = null, flat: fl = 1 } = {}) {
    const path = new THREE.CatmullRomCurve3(pts.map((q) => (q.isVector3 ? q : V(...q)))), g = new THREE.TubeGeometry(path, n, 1, m), P = g.attributes.position, k = col && new Float32Array(P.count * 3), c = V(), v = V();
    for (let i = 0; i <= n; i++) { path.getPointAt(i / n, c); const w = Math.max(0.0001, r(i / n)), h = col && col(i / n); for (let j = 0; j <= m; j++) { const q = i * (m + 1) + j; v.fromBufferAttribute(P, q).sub(c).multiplyScalar(w); v.x *= fl; v.add(c).toArray(P.array, q * 3); if (k) h.toArray(k, q * 3); } }
    if (k) g.setAttribute('color', new THREE.BufferAttribute(k, 3)); g.computeVertexNormals(); return new THREE.Mesh(g, mat);
  }
  const swell = (r, end = 0.25) => (t) => r * (end + (1 - end) * Math.sqrt(Math.max(0, Math.sin(PI * t))));
  // room from a point to a list of points, to eyes, and the least of several
  const clearOf = (pts, r = 0.0016) => (q) => { let d = 9; for (const p of pts) d = Math.min(d, p.distanceToSquared(q)); return Math.sqrt(d) - r; };
  const clearOfEye = (e, k = 1.13) => (q) => q.z < 0 ? 9 : (Math.hypot((Math.abs(q.x) - e.x) / (e.r * k), (q.y - e.y) / (e.r * (e.tall || 1.12) * k)) - 1) * e.r;
  const least = (...f) => (q) => { let d = 9; for (const g of f) d = Math.min(d, g(q)); return d; };
  // room to a field: a collar or a scarf
  const clearOfField = (f, r = 0.002) => (q) => f(q.x, q.y, q.z) - r;
  const ring = (y, z, R0, r, tilt = 0, sz = 1) => { const c = Math.cos(tilt), s = Math.sin(tilt); return (x, a, b) => { const p = a - y, q = b - z, h = p * c + q * s, w = (q * c - p * s) / sz; return Math.hypot(Math.hypot(x, w) - R0, h) - r; }; };
  // the mouth of a cat or a rabbit: two curves from under the nose, thin at the ends. Old: a tube of one thickness, torn by the fur over it
  function mouth(f, y, w, th, hex = '#4a2622', deep = 0.42, stem = 0) {
    const mat = accMat(hex, 0.55), all = [], g = G(), put = (q) => { const P = q.map(([x, a]) => { const h = front(f, x, a); return h.p.addScaledVector(h.n, 0.0011); }); all.push(...P); g.add(taper(P, swell(th), mat, { n: 22 })); };
    [-1, 1].forEach((s) => { const q = []; for (let i = 0; i <= 10; i++) { const a = PI + PI * 0.93 * i / 10; q.push([s * (w * 0.5 + Math.cos(a) * w * 0.5), y + Math.sin(a) * w * deep]); } put(q); }); if (stem) put([[0, y + stem], [0, y + stem * 0.5], [0, y]]);
    return { mesh: g, pts: all };
  }
  // eyes that sit in the head: lids of the coat's own colour over the globe, a lash line that thins out, a soft iris.
  // Old: a tilted disc with a blunt dark tube above it, which stood off the head seen from the side
  function irisTexture(iris, slit) {
    const s = 256, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d'), h = s / 2, oval = (cx, cy, rx, ry, st, blur = 0) => { x.save(); x.filter = blur ? `blur(${blur}px)` : 'none'; x.fillStyle = st; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, TAU); x.fill(); x.restore(); };
    x.fillStyle = '#100806'; x.fillRect(0, 0, s, s); const g = x.createLinearGradient(0, 20, 0, 240); g.addColorStop(0, mix(iris, '#0c0605', 0.72)); g.addColorStop(0.5, mix(iris, '#0c0605', 0.28)); g.addColorStop(1, mix(iris, '#fff3dc', 0.34)); oval(h, h, 114, 114, g, 2);
    for (let i = 0; i < 90; i++) { const a = i / 90 * TAU + Math.sin(i * 7) * 0.02, l = 84 + 20 * Math.abs(Math.sin(i * 3.7)); x.strokeStyle = i % 2 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.12)'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(h + Math.cos(a) * 54, h + Math.sin(a) * 54); x.lineTo(h + Math.cos(a) * l, h + Math.sin(a) * l); x.stroke(); }
    const rim = x.createRadialGradient(h, h, 84, h, h, 122); rim.addColorStop(0, 'rgba(14,7,5,0)'); rim.addColorStop(1, 'rgba(14,7,5,.96)'); x.fillStyle = rim; x.fillRect(0, 0, s, s);
    oval(h, h - 4, slit ? 54 : 70, slit ? 76 : 74, '#0a0504', 2.5); oval(h, 28, 110, 34, 'rgba(8,4,3,.55)', 9); oval(h, h + 82, 48, 9, 'rgba(255,246,225,.34)', 5); oval(h - 33, h - 40, 29, 33, '#ffffff', 1.2); oval(h + 36, h + 40, 13, 14, 'rgba(255,255,255,.92)', 1.2); oval(h - 6, h - 66, 7, 7, 'rgba(255,255,255,.7)', 1);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
  }
  function petEyes(head, f, { x, y, r = 0.024, tall = 1.12, iris = '#8a5a34', lid = '#2a1814', skin = '#e8c8a0', face = 0.28, out = 0.36, wide = 0.82, slit = false, fuzz = true }) {
    const ballG = eyeballGeo(), t = irisTexture(iris, slit), wet = new THREE.MeshStandardMaterial({ map: t, emissive: srgbColor('#ffffff'), emissiveMap: t, emissiveIntensity: 0.3, roughness: 0.06, metalness: 0, envMapIntensity: 0.8 }), dark = accMat(lid, 0.55), ry = r * tall, rz = r * 0.66, lidM = coatMat(0.8, { side: THREE.DoubleSide }), K = srgbColor(skin), D = srgbColor(lid);
    // a piece of the globe between two meridians of height; th 0 = top, PI = bottom
    const shell = (a, b, k, edge) => { const N = 20, M = 9, P = [], Q = [], I = [], c = new THREE.Color(); for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const u = (i / N - 0.5) * PI * 0.985, th = a + (b - a) * j / M, q = Math.cos(u); P.push(Math.sin(u) * r * k, q * Math.cos(th) * ry * k, q * Math.sin(th) * rz * k); c.copy(K).multiplyScalar(0.86).lerp(D, edge * S(0.72, 1, j / M)); Q.push(c.r, c.g, c.b); } for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const o = j * (N + 1) + i; I.push(o, o + N + 1, o + 1, o + 1, o + N + 1, o + N + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Q, 3)); g.setIndex(I); g.computeVertexNormals(); return new THREE.Mesh(g, lidM); };
    const lash = (k, w, sc, e0 = 0.12) => { const th = Math.acos(k), q = []; for (let i = 0; i <= 14; i++) { const u = (i / 14 - 0.5) * PI * 0.96; q.push([Math.sin(u) * r * sc, Math.cos(u) * Math.cos(th) * ry * sc, Math.cos(u) * Math.sin(th) * rz * sc + 0.0004]); } return taper(q, swell(w, e0), dark, { n: 26 }); };
    // a shut lid has the coat's short hair, parted at the lash line
    const lidFur = () => { const l = []; for (let j = 0; j < 9; j++) for (let i = 0; i < 11; i++) { const u = ((i + (j % 2) * 0.5) / 10.5 - 0.5) * PI * 0.94, th = 0.15 + (PI - 0.3) * j / 8, q = Math.cos(u), n = V(Math.sin(u) / r, q * Math.cos(th) / ry, q * Math.sin(th) / rz).normalize(), e = V(Math.sin(u) * 0.7, 1, 0); if (Math.abs(th - Math.acos(0.25) + 0.16) < 0.17) continue; e.addScaledVector(n, -e.dot(n)); if (e.lengthSq() < 0.01) continue; l.push({ p: V(Math.sin(u) * r, q * Math.cos(th) * ry, q * Math.sin(th) * rz), n, d: e.normalize(), l: 0.0078, w: 0.0095, turn: (rnd() - 0.5) * 0.5, lift: 0.22, c: K.clone().multiplyScalar(0.92 + rnd() * 0.14) }); } return bake(l, LOCK, coatHair(lidM)); };
    return [-1, 1].map((s) => {
      const h = front(f, s * x, y), n = h.n.clone().lerp(V(0, 0, 1), face).normalize(), ball = new THREE.Mesh(ballG, wet); ball.scale.set(r, ry, rz);
      const rim = mesh(new THREE.TorusGeometry(1, 0.075, 8, 40), dark, [0, 0, rz * 0.24], null, [r * 0.945, ry * 0.945, rz * 0.9]);
      const open = G(ball, rim, shell(-0.35, Math.acos(wide), 1.05, 0.85), lash(wide, 0.0023 * r / 0.025, 1.075), shell(PI + 0.35, Math.acos(-0.955), 1.04, 0.6)), shut = G(shell(-0.3, PI + 0.3, 1.0, 0), lash(0.25, 0.0034 * r / 0.025, 1.12, 0.25), fuzz && lidFur()); shut.visible = false;
      const e = G(open, shut); e.position.copy(h.p).addScaledVector(n, -rz * (1 - out) + 0.004); e.quaternion.setFromUnitVectors(V(0, 0, 1), n); head.add(e); return { open, shut, p: h.p, r, ry };
    });
  }
  // soft noise for edges of markings that no ruler drew
  const wob = (x, y, z) => (Math.sin(x * 61 + 2.1 * Math.sin(y * 43 + 1.3)) + Math.sin(y * 71 + 1.7 * Math.sin(z * 53)) + Math.sin(z * 67 + 1.9 * Math.sin(x * 47 + 0.7))) / 3;

  return { petPart, petEyes, taper, swell, clearOf, clearOfEye, clearOfField, least, ring, mouth, wob, FEATHER, SPINE, LOCK, coatHair, hairMat, PI, TAU, V, G, at, S, clamp, rnd, reseed: () => { seed = 7; }, E, R, U, cut, both, flat, grad, hit, front, HAIR, SCALE, bake, scatter, spine, coatMat, part, clay, blush, spot, line, collar, bell, mesh, mix, tube };
})();
