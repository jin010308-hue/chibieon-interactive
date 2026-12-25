/* Sculpting tools for the pets (user 12-25: "펫도 아직 모델링이 많이 아쉬워. 모델링 제대로 해줘"). Loaded before pets.js.
   Old: balls and cylinders pushed into each other, with flat discs for markings; every joint showed a hard seam.
   Now a part is one distance field with soft joins (smin of the main script), painted per point, shaded in its creases, and covered
   with real short fur, spines or scales that take their colour from the same paint. Tails and ears bend as one skin over bones. */
const PET_SCULPT = (() => {
  'use strict';
  const PI = Math.PI, TAU = PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { mesh, mix, tube } = PROP_KIT;
  const G = (...o) => { const g = new THREE.Group(); o.forEach((x) => g.add(x)); return g; }, at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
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
  const QUILL = (() => { const P = [], N = [], B = [], M = [], F = [], rings = [[0, 0.5, 0.75, 0], [0.42, 0.56, 0.9, 0], [0.72, 0.36, 1, 0.75], [1, 0.03, 1.08, 1]], n = 6; rings.forEach(([y, r, b, m]) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; P.push([Math.cos(a) * r, y, Math.sin(a) * r]); N.push([Math.cos(a), 0.2, Math.sin(a)]); B.push(b); M.push(m); } }); for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; F.push(a, a + n, b, b, a + n, b + n); } return { P, N, B, M, F, round: true }; })();
  const SCALE = (() => { const P = [], N = [], B = [], M = [], F = [], n = 4; for (let j = 0; j <= n; j++) for (let i = 0; i <= 4; i++) { const t = j / n, s = i / 2 - 1, w = t < 0.45 ? 0.9 + 0.2 * t : Math.sqrt(Math.max(0, 1 - ((t - 0.45) / 0.55) ** 2)), h = (1 - s * s) * 0.2 * Math.sin(PI * Math.min(1, 0.25 + t * 0.7)); P.push([s * 0.5 * w, t - 0.3, h + 0.02 + t * 0.12]); N.push([s * 0.45, t * 0.55 - 0.2, 0.9]); B.push(0.72 + 0.34 * t); M.push(t * 0.5); } for (let j = 0; j < n; j++) for (let i = 0; i < 4; i++) { const a = j * 5 + i; F.push(a, a + 1, a + 5, a + 5, a + 1, a + 6); } return { P, N, B, M, F }; })();
  // items: { p, n: outward, d: direction it lies in, l: length, w: width, c: colour, c2, lift }
  function bake(list, blade, material, bones) {
    const k = blade.P.length, P = new Float32Array(list.length * k * 3), N = new Float32Array(P.length), C = new Float32Array(P.length), I = new Uint32Array(list.length * blade.F.length), x = V(), y = V(), z = V(), v = V(), c = new THREE.Color();
    list.forEach((t, q) => {
      x.crossVectors(t.d, t.n).normalize(); y.copy(t.d).addScaledVector(x, t.turn || 0).normalize().addScaledVector(t.n, t.lift).normalize(); x.crossVectors(y, t.n).normalize(); z.crossVectors(x, y).normalize();
      for (let i = 0; i < k; i++) {
        const o = (q * k + i) * 3, a = blade.P[i], b = blade.N[i], deep = blade.round ? t.w : t.l;
        v.copy(t.p).addScaledVector(x, a[0] * t.w).addScaledVector(y, a[1] * t.l).addScaledVector(z, a[2] * deep).toArray(P, o); v.set(0, 0, 0).addScaledVector(x, b[0]).addScaledVector(y, b[1]).addScaledVector(z, b[2]).normalize().toArray(N, o);
        c.copy(t.c); if (t.c2 && blade.M[i]) c.lerp(t.c2, blade.M[i]); c.multiplyScalar(blade.B[i]).toArray(C, o);
      }
      for (let i = 0; i < blade.F.length; i++) I[q * blade.F.length + i] = q * k + blade.F[i];
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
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
  const bending = (m) => m.userData.bend || (m.userData.bend = Object.assign(m.clone(), { skinning: true, userData: {}, onBeforeCompile: m.onBeforeCompile, customProgramCacheKey: m.customProgramCacheKey }));

  // ---------- one sculpted part ----------
  const coatMat = (rough = 0.92, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: rough, metalness: 0, envMapIntensity: 0.4 }, extra));
  function bounds(f, lo = -0.3, hi = 0.42, s = 0.03) { const a = [9, 9, 9], b = [-9, -9, -9]; for (let z = lo; z <= hi; z += s) for (let y = lo; y <= hi; y += s) for (let x = lo; x <= hi; x += s) if (f(x, y, z) < s) { const q = [x, y, z]; for (let i = 0; i < 3; i++) { a[i] = Math.min(a[i], q[i]); b[i] = Math.max(b[i], q[i]); } } return { min: a.map((v) => v - s * 0.7), max: b.map((v) => v + s * 0.7) }; }
  /* f: field · hex: base colour · paint(c, p, n): changes c (linear) · cell: mesh size · mat: material (vertex colours)
     fur: { n, wide, lift, at(p, n, d) } with at() returning the length of a hair (0 = none) and leaving its direction in d */
  function part({ f, hex, paint, cell = 0.0052, mat, fur, bones, crease = 0.024, deep = 0.42 }) {
    const box = bounds(f), geo = buildSDFMesh(f, box, box.min.map((v, i) => Math.max(8, Math.ceil((box.max[i] - v) / cell))), '#ffffff', '#ffffff', () => 1), base = srgbColor(hex), c = new THREE.Color(), p = V(), n = V(), P = geo.attributes.position, N = geo.attributes.normal, C = geo.attributes.color;
    delete geo.userData.shadeFactors;
    const colour = (q, m) => { c.copy(base); if (paint) paint(c, q, m); const open = clamp(f(q.x + m.x * crease, q.y + m.y * crease, q.z + m.z * crease) / crease); return c.multiplyScalar((1 - deep) + deep * open); };
    for (let i = 0; i < P.count; i++) { colour(p.fromBufferAttribute(P, i), n.fromBufferAttribute(N, i)); C.setXYZ(i, c.r, c.g, c.b); }
    const m = mat || coatMat(), skin = bones ? skinned(geo, m, bones) : new THREE.Mesh(geo, m), g = G(skin);
    if (fur) {
      const list = [], d = V(), { wide = 0.0075, lift = 0.5 } = fur;
      scatter(geo, fur.n, (q, m2) => { d.set(0, -1, 0); const l = fur.at(q, m2, d); if (!l) return; d.addScaledVector(m2, -d.dot(m2)); if (d.lengthSq() < 1e-8) return; d.normalize(); list.push({ p: q.clone().addScaledVector(m2, -0.0012), n: m2.clone(), d: d.clone(), l: l * (0.75 + rnd() * 0.5), w: wide * (0.8 + rnd() * 0.45), turn: (rnd() - 0.5) * 0.75, lift, c: colour(q, m2).clone().multiplyScalar(0.94 + rnd() * 0.13) }); });
      if (list.length) g.add(bake(list, HAIR, hairMat(m), bones));
    }
    g.userData.f = f; return g;
  }
  // a smooth part of one colour: noses, beaks, claws
  const clay = (f, hex, rough = 0.5, cell = 0.0034, extra = {}) => part({ f, hex, cell, mat: coatMat(rough, extra), crease: 0.01, deep: 0.35 });

  // ---------- eyes ----------
  // a wet round eye: dark rim, iris that is lit from below, pupil, two lights; the lids are a dark line above and a smile when shut
  function eyeTexture(iris) {
    const s = 256, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d'), h = s / 2, spot = (cx, cy, rx, ry, st, blur = 0) => { x.save(); x.filter = blur ? `blur(${blur}px)` : 'none'; x.fillStyle = st; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, TAU); x.fill(); x.restore(); };
    x.fillStyle = '#120a08'; x.fillRect(0, 0, s, s); const g = x.createLinearGradient(0, 30, 0, 235); g.addColorStop(0, mix(iris, '#0c0605', 0.82)); g.addColorStop(0.5, mix(iris, '#0c0605', 0.4)); g.addColorStop(1, mix(iris, '#ffffff', 0.22)); spot(h, h, 108, 108, g);
    x.globalAlpha = 0.16; for (let i = 0; i < 70; i++) { const a = i / 70 * TAU; x.strokeStyle = i % 2 ? '#ffffff' : '#000000'; x.lineWidth = 2; x.beginPath(); x.moveTo(h + Math.cos(a) * 60, h + Math.sin(a) * 60); x.lineTo(h + Math.cos(a) * 104, h + Math.sin(a) * 104); x.stroke(); } x.globalAlpha = 1;
    spot(h, h - 8, 78, 84, '#0b0605', 0); spot(h, h + 84, 56, 15, 'rgba(255,255,255,.25)'); spot(h - 34, h - 46, 35, 39, '#ffffff'); spot(h + 40, h + 42, 16, 17, 'rgba(255,255,255,.95)');
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }
  let globe = null;
  function eyeballGeo() { const g = new THREE.SphereGeometry(1, 32, 24), P = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, 0.5 + P.getX(i) * 0.5, 0.5 + P.getY(i) * 0.5); return g; }
  function eyes(head, f, { x, y, r = 0.024, tall = 1.12, iris = '#8a5a34', lid = '#2a1814', face = 0.45, out = 0.3, dy = 0 }) {
    globe = eyeballGeo(); const t = eyeTexture(iris), wet = new THREE.MeshStandardMaterial({ map: t, emissive: srgbColor('#ffffff'), emissiveMap: t, emissiveIntensity: 0.32, roughness: 0.07, metalness: 0, envMapIntensity: 0.7 }), line = accMat(lid, 0.6), ry = r * tall, rz = r * 0.62;
    return [-1, 1].map((s) => {
      const h = front(f, s * x, y), n = h.n.lerp(V(0, 0, 1), face).normalize(), ball = new THREE.Mesh(globe, wet); ball.scale.set(r, ry, rz); ball.position.z = -rz * (1 - out) + 0.004;
      const arc = (a0, a1, k, w, z) => { const q = []; for (let i = 0; i <= 12; i++) { const a = a0 + (a1 - a0) * i / 12; q.push([Math.cos(a) * r * k, Math.sin(a) * ry * k, z]); } return tube(q, w, line, 22); };
      const edge = ball.position.z + rz * 0.3, open = G(ball, arc(PI * 0.04, PI * 0.96, 0.99, 0.0026, edge)), shut = G(arc(PI * 0.1, PI * 0.9, 0.86, 0.0036, 0.005)); shut.children[0].position.y = -ry * 0.35; shut.children[0].scale.y = 0.75; shut.visible = false;
      const e = G(open, shut); e.position.copy(h.p); e.position.y += dy; e.quaternion.setFromUnitVectors(V(0, 0, 1), n); head.add(e); return { open, shut, p: h.p, r, ry };
    });
  }
  // true where a hair would grow into an eye
  const nearEye = (list, p, k = 1.12) => list.some((e) => p.z > 0 && ((Math.abs(p.x) - e.x) / (e.r * k)) ** 2 + ((p.y - e.y) / (e.r * (e.tall || 1.12) * k)) ** 2 < 1);
  const blush = (c, p, x, y, hex, k = 0.4, rx = 0.022, ry = 0.016) => { if (p.z > 0) c.lerp(srgbColor(hex), k * S(1.3, 0.2, ((Math.abs(p.x) - x) / rx) ** 2 + ((p.y - y) / ry) ** 2)); };
  const spot = (p, x, y, rx, ry, soft = 0.45) => S(1 + soft, 1 - soft, ((p.x - x) / rx) ** 2 + ((p.y - y) / ry) ** 2);
  // a line on the surface through points (x, y), pressed slightly in
  const line = (f, pts, w, hex, lift = 0.001) => { const q = pts.map(([x, y]) => { const h = front(f, x, y); return h.p.addScaledVector(h.n, lift).toArray(); }); return tube(q, w, accMat(hex, 0.6), 24); };
  const smile = (f, y, w, th, hex = '#4a2622') => G(...[-1, 1].map((s) => { const p = []; for (let i = 0; i <= 8; i++) { const a = PI + PI * i / 8; p.push([s * w * 0.5 + Math.cos(a) * w * 0.5, y + Math.sin(a) * w * 0.4]); } return line(f, p, th, hex); }));
  const collar = (hex, y, z, r, tilt = 0.12, sz = 1) => G(mesh(new THREE.TorusGeometry(r, 0.0105, 14, 56), accMat(hex, 0.42), [0, y, z], [PI / 2 - tilt, 0, 0], [1, sz, 1.25]));
  function bell(r) { const gold = accMat('#f5c33b', 0.2, 0.8, { envMapIntensity: 1 }), dark = accMat('#4a2f12', 0.6), o = new THREE.SphereGeometry(1, 26, 20); return G(mesh(o, gold, [0, 0, 0], null, [r, r, r]), mesh(new THREE.TorusGeometry(r * 1.0, r * 0.12, 10, 34), gold, [0, 0, 0], [PI / 2, 0, 0]), mesh(o, dark, [0, -r * 0.62, r * 0.62], null, [r * 0.2, r * 0.2, r * 0.2]), mesh(new THREE.BoxGeometry(r * 0.12, r * 0.7, r * 0.2), dark, [0, -r * 0.62, r * 0.7], [0.8, 0, 0]), mesh(new THREE.TorusGeometry(r * 0.3, r * 0.1, 8, 20), gold, [0, r * 1.1, 0])); }

  return { hairMat, PI, TAU, V, G, at, S, clamp, rnd, reseed: () => { seed = 7; }, E, R, U, cut, both, flat, grad, hit, front, HAIR, QUILL, SCALE, bake, scatter, spine, coatMat, part, clay, eyes, nearEye, blush, spot, line, smile, collar, bell, mesh, mix, tube };
})();
