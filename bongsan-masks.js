// Bongsan talchum masks (봉산탈춤 탈): eight mask-and-headgear models built from the user's reference photos.
//
// Same method as peking-masks.js: an offline baker lines each photo up by its chip ring (radius 0.85 head units) and sculpts
// the carved parts (face, brows, moustache, beard) as relief meshes with a colour and an object-space normal atlas:
//   assets/bongsan/<id>.bin · <id>-c.jpg · <id>-n.jpg
// Headgear, hair, cloth, yarn, flowers and beads are full 3D geometry built here from positions measured on the photos,
// so they hold up from the side, from behind and from below. Straw, wicker and cloth surfaces are small generated tiles.
(function () {
  const ASSET = 'assets/bongsan/';
  window.BONGSAN_MASKS = [
    { id: 'malttugi', name: '말뚝이', colorLabel: '적색 · 패랭이', meaning: '양반 풍자와 호탕한 해학' },
    { id: 'chwibari', name: '취발이', colorLabel: '진홍색 · 오색 띠', meaning: '호방함과 역동적 생명력' },
    { id: 'nojang', name: '노장', colorLabel: '흑색 · 송낙', meaning: '파계와 묵직한 인간미' },
    { id: 'meokjung', name: '먹중', colorLabel: '적갈색 · 점박이', meaning: '춤판의 신명과 익살' },
    { id: 'yangban', name: '양반 (샌님)', colorLabel: '백색 · 정자관', meaning: '권위 풍자와 해학미' },
    { id: 'somu', name: '소무', colorLabel: '백색 · 화관', meaning: '단아함과 화사한 전통미' },
    { id: 'miyalhalmi', name: '미얄할미', colorLabel: '흑갈색 · 머릿수건', meaning: '서민의 애환과 씩씩함' },
    { id: 'saja', name: '사자', colorLabel: '오색 · 털 갈기', meaning: '벽사(잡귀 퇴치)와 위엄' }
  ];
  window.BONGSAN_THUMB = (id) => `${ASSET}${id}-thumb.jpg`; // renders of the 3D models

  const cache = {};
  function fetchMask(id) {
    if (!cache[id]) {
      cache[id] = fetch(`${ASSET}${id}.bin`).then((r) => {
        if (!r.ok) throw new Error(`mask ${id}: ${r.status}`);
        return r.arrayBuffer();
      }).catch((e) => { delete cache[id]; throw e; });
    }
    return cache[id];
  }
  const loadTexture = (url) => window.MaskKit.loadTexture(url); // peking-masks.js: keeps the files in memory
  window.preloadBongsanMasks = (ids, still) => window.MaskKit.preload(ASSET, ids, fetchMask, still);
  const P3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  let seed = 1;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const curveOf = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : P3(...p))), false, 'centripetal');
  // value of a measured polyline [[x, y], …] (x ascending) at x, eased between the points
  function along(list, x) {
    if (x <= list[0][0]) return list[0][1];
    for (let i = 1; i < list.length; i++) if (x <= list[i][0]) { const [a, b] = [list[i - 1], list[i]]; return mix(a[1], b[1], (x - a[0]) / (b[0] - a[0])); }
    return list[list.length - 1][1];
  }

  // ---------- sculpted parts (same container as the opera masks) ----------
  function readParts(buf) {
    const n = new DataView(buf).getUint32(0, true);
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
    let o = 4 + n;
    const pad = () => { o += o % 4 ? 4 - (o % 4) : 0; };
    head.layers.forEach((l) => {
      l.pos = new Int16Array(buf, o, l.nv * 3); o += l.nv * 6; pad();
      const count = l.nt * 3 + l.loops.reduce((s, k) => s + k, 0);
      l.idx = new Uint16Array(buf, o, count); o += count * 2; pad();
    });
    return head;
  }
  // front = relief lit by the normal atlas; side = a wall that rolls in, painted with the edge's own colour. The wall goes back
  // by l.depth to a flat back, or (l.mirror) down to the plane z = l.mirror, inside the character's head or chip ring.
  function partGeometries(l, win) {
    const pos = new Float32Array(l.nv * 3), uv = new Float32Array(l.nv * 2);
    const [x0, x1, y0, y1] = win, [u0, v0, us, vs] = l.uv;
    for (let i = 0; i < l.nv; i++) {
      const x = l.pos[i * 3] / 1e4, y = l.pos[i * 3 + 1] / 1e4;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = l.pos[i * 3 + 2] / 1e4;
      uv[i * 2] = u0 + (x - x0) / (x1 - x0) * us;
      uv[i * 2 + 1] = 1 - (v0 + (y1 - y) / (y1 - y0) * vs);
    }
    const front = new THREE.BufferGeometry();
    front.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    front.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    front.setIndex(new THREE.BufferAttribute(new Uint16Array(l.idx.subarray(0, l.nt * 3)), 1));
    front.computeVertexNormals();
    const closed = l.mirror !== undefined; // a wall into the head rounds off like a skull instead of running straight back
    const RINGS = closed ? [[0, 0, 0.45], [0.18, -0.06, 0.15], [0.42, 0.06, -0.12], [0.7, 0.42, -0.35], [1, 1, -0.6]] : [[0, 0, 0.35], [0.35, 0, 0], [0.75, 0.25, -0.4], [1, 1, -0.9]], roll = closed ? 0.05 : l.depth * 0.3; // depth share, inward share, normal z
    const sp = [], sn = [], su = [], si = [], R = RINGS.length;
    const deep = (i) => (l.mirror === undefined ? l.depth : Math.max(0.03, pos[i * 3 + 2] - l.mirror));
    const inset = new Float32Array(l.nv * 2);
    let at = l.nt * 3;
    l.loops.forEach((len) => {
      const loop = l.idx.subarray(at, at + len); at += len;
      const b = sp.length / 3;
      for (let k = 0; k < len; k++) {
        const a = loop[(k + len - 1) % len], c = loop[k], d = loop[(k + 1) % len];
        const tx = pos[d * 3] - pos[a * 3], ty = pos[d * 3 + 1] - pos[a * 3 + 1], q = Math.hypot(tx, ty) || 1, nx = ty / q, ny = -tx / q;
        RINGS.forEach(([dk, ik, nz]) => {
          sp.push(pos[c * 3] - nx * roll * ik, pos[c * 3 + 1] - ny * roll * ik, pos[c * 3 + 2] - deep(c) * dk);
          const h = Math.sqrt(1 - nz * nz); sn.push(nx * h, ny * h, nz);
          su.push(uv[c * 2], uv[c * 2 + 1]);
        });
        inset[c * 2] = -nx * roll; inset[c * 2 + 1] = -ny * roll;
        const n = (k + 1) % len;
        for (let r = 0; r < R - 1; r++) si.push(b + k * R + r, b + k * R + r + 1, b + n * R + r, b + n * R + r, b + k * R + r + 1, b + n * R + r + 1);
      }
    });
    if (l.back) {
      const b = sp.length / 3;
      for (let i = 0; i < l.nv; i++) {
        sp.push(pos[i * 3] + inset[i * 2], pos[i * 3 + 1] + inset[i * 2 + 1], pos[i * 3 + 2] - l.depth); sn.push(0, 0, -1); su.push(uv[i * 2], uv[i * 2 + 1]);
      }
      for (let k = 0; k < l.nt * 3; k += 3) si.push(b + l.idx[k], b + l.idx[k + 2], b + l.idx[k + 1]);
    }
    return { front, side: geo(sp, { normal: sn, uv: su, index: si }) };
  }

  // ---------- geometry kit ----------
  function geo(pos, { normal, uv, color, index } = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    if (index) g.setIndex(index);
    if (normal) g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); else g.computeVertexNormals();
    return g;
  }
  const FINISH = {
    lacquer: { roughness: 0.4, metalness: 0.05, envMapIntensity: 0.5 },
    metal: { roughness: 0.32, metalness: 0.7, envMapIntensity: 1.1 },
    wood: { roughness: 0.62, metalness: 0, envMapIntensity: 0.45 },
    satin: { roughness: 0.48, metalness: 0, envMapIntensity: 0.55 },
    cloth: { roughness: 0.88, metalness: 0, envMapIntensity: 0.3 },
    pearl: { roughness: 0.27, metalness: 0.12, envMapIntensity: 0.9 }
  };
  const finish = (hex, kind, extra) => new THREE.MeshStandardMaterial(Object.assign({ color: srgbColor(hex) }, FINISH[kind], extra));
  const add = (g, geometry, mat, name) => { const m = new THREE.Mesh(geometry, mat); if (name) m.name = name; g.add(m); return m; };

  // Tile painter: fn(u, v) → [height 0…1, r, g, b (0…255)]; gives a colour map and a tangent-space normal map
  function tile(size, fn, bump) {
    const hs = new Float32Array(size * size), mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
    const a = mk(), b = mk(), ca = a.getContext('2d'), cb = b.getContext('2d'), ia = ca.createImageData(size, size), ib = cb.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = y * size + x, q = fn((x + 0.5) / size, (y + 0.5) / size);
      hs[i] = q[0]; ia.data[i * 4] = q[1]; ia.data[i * 4 + 1] = q[2]; ia.data[i * 4 + 2] = q[3]; ia.data[i * 4 + 3] = 255;
    }
    const at = (x, y) => hs[((y + size) % size) * size + (x + size) % size];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * bump, dy = (at(x, y + 1) - at(x, y - 1)) * bump, l = Math.sqrt(dx * dx + dy * dy + 1), i = (y * size + x) * 4;
      ib.data[i] = 127.5 + 127.5 * dx / l; ib.data[i + 1] = 127.5 + 127.5 * dy / l; ib.data[i + 2] = 127.5 + 127.5 / l; ib.data[i + 3] = 255;
    }
    ca.putImageData(ia, 0, 0); cb.putImageData(ib, 0, 0);
    const tex = (c) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
    const map = tex(a), normalMap = tex(b); map.encoding = THREE.sRGBEncoding;
    return { map, normalMap };
  }
  const noise = (() => { // tiling value noise
    const N = 64, t = new Float32Array(N * N); let s = 77; for (let i = 0; i < N * N; i++) { s = (s * 16807) % 2147483647; t[i] = s / 2147483647; }
    return (u, v, f) => { // f = cells per tile (≤ 64)
      const x = u * f, y = v * f, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, w = (k) => ((k % f) + f) % f, q = (p, r) => t[(w(r) % N) * N + (w(p) % N)];
      const e = a * a * (3 - 2 * a), h = b * b * (3 - 2 * b);
      return mix(mix(q(i, j), q(i + 1, j), e), mix(q(i, j + 1), q(i + 1, j + 1), e), h);
    };
  })();
  // sewn straw braid: v runs across one row, u along it; two strand families lean towards the row's middle
  const strawTile = (rgb) => tile(256, (u, v) => {
    const n = 5, up = v < 0.5, d = up ? v * 2 : (1 - v) * 2, p = u * n + d * 0.85 + (up ? 0 : 0.5), f = p - Math.floor(p), id = Math.floor(p) + (up ? 0 : 31);
    const strand = Math.pow(Math.sin(f * Math.PI), 0.45), edge = smooth(0, 0.22, d), seam = 1 - 0.35 * smooth(0.86, 1, d);
    const fibre = noise(u + d * 0.17, v, 64) * 0.5 + noise(u, v, 32) * 0.5, tone = 0.86 + 0.26 * noise((id % 7) / 7 + 0.05, 0.3, 32) + 0.16 * (fibre - 0.5);
    const s = tone * (0.68 + 0.32 * strand) * (0.58 + 0.42 * edge) * seam * (0.9 + 0.2 * noise(u, v, 8));
    return [strand * edge * (0.9 + 0.1 * fibre), rgb[0] * s, rgb[1] * s, rgb[2] * s];
  }, 3.2);
  // wicker: thin horizontal withies pass over and under upright stakes (2 stakes × 4 rows per tile)
  const wickerTile = (rgb) => tile(256, (u, v) => {
    const R = 8, S = 4, row = Math.floor(v * R), fv = v * R - row, su = u * S, k = Math.floor(su), fu = su - k, over = (row + k) % 2 === 0;
    const wave = over ? Math.sin(fu * Math.PI) : -Math.sin(fu * Math.PI), round = Math.sqrt(Math.max(0, 1 - Math.pow(fv * 2 - 1, 2)));
    const stake = Math.sqrt(Math.max(0, 1 - Math.pow((fu - 0.5) * 3.4, 2)));
    let h = round * 0.55 + wave * 0.42, isStake = false;
    if (!over && stake * 0.5 > h) { h = stake * 0.5; isStake = true; }
    const fib = noise(u, v, 64), tone = (isStake ? 0.94 : 1) * (0.84 + 0.22 * noise(row / R + 0.01, (k >> 1) / 2 + 0.2, 16) + 0.14 * (fib - 0.5));
    const s = tone * mix(0.58, 1.04, smooth(-0.4, 0.75, h)) * (isStake ? 0.92 : 0.62 + 0.38 * round);
    return [clamp01(h * 0.6 + 0.35), rgb[0] * s, rgb[1] * s, rgb[2] * s];
  }, 4.5);
  // plain-woven cloth, near white: the colour comes from the material or from vertex colours
  const clothTile = (depth = 1) => tile(128, (u, v) => {
    const n = 16, a = u * n, b = v * n, i = Math.floor(a), j = Math.floor(b), over = (i + j) % 2 === 0;
    const h = over ? Math.sin((b - j) * Math.PI) * 0.8 + 0.2 : Math.sin((a - i) * Math.PI) * 0.7;
    const s = 255 * (1 - 0.16 * depth * (1 - h)) * (0.96 + 0.06 * noise(u, v, 32));
    return [h, Math.min(255, s), Math.min(255, s), Math.min(255, s)];
  }, 1.1 * depth);
  const tiled = (t, kind, extra) => new THREE.MeshStandardMaterial(Object.assign({ map: t.map, normalMap: t.normalMap }, FINISH[kind], extra));

  // surface from a grid of points: f(i / nu, j / nv) → [x, y, z, u, v, (r, g, b)]
  function sheet(nu, nv, f, closed) {
    const pos = [], uv = [], col = [], idx = []; let hasCol = false;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const p = f(i / nu, j / nv); pos.push(p[0], p[1], p[2]); uv.push(p[3] || 0, p[4] || 0);
      if (p.length > 5) { hasCol = true; col.push(p[5], p[6], p[7]); }
      if (i && j) { const a = (j - 1) * (nu + 1) + i - 1, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    }
    const g = geo(pos, { uv, index: idx, color: hasCol ? col : undefined });
    if (closed) { // the seam column is doubled for the uv: share its normals
      const n = g.attributes.normal;
      for (let j = 0; j <= nv; j++) {
        const a = j * (nu + 1), b = a + nu, v = P3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
        n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z);
      }
    }
    return g;
  }
  // round tube along a path; radius may be a function of t; twist > 0 cuts rope grooves
  function tube(pts, r, { seg, sides = 8, twist = 0, color } = {}) {
    const c = pts.getPointAt ? pts : curveOf(pts), n = seg || Math.max(8, pts.length * 6), L = c.getLength(), fr = c.computeFrenetFrames(n, false);
    return sheet(sides, n, (a, t) => {
      const i = Math.round(t * n), p = c.getPointAt(t), w = a * Math.PI * 2, R0 = typeof r === 'function' ? r(t) : r;
      const g = twist ? 1 - 0.24 * Math.abs(Math.sin((w * 3 + t * L * twist) / 2)) : 1, R = R0 * g;
      const q = fr.normals[i], b = fr.binormals[i], cs = -Math.cos(w) * R, sn = Math.sin(w) * R;
      const out = [p.x + q.x * cs + b.x * sn, p.y + q.y * cs + b.y * sn, p.z + q.z * cs + b.z * sn, a, t];
      if (color) { const k = twist ? 0.55 + 0.45 * (g - 0.76) / 0.24 : 1, e = color(t); out.push(e.r * k, e.g * k, e.b * k); }
      return out;
    }, true);
  }
  // One carved or combed lock: flat oval section that swells and runs out to a point, with grooves along it.
  // o = { w, d, face (outward unit vector), groove, seg }
  function lockGeometry(pts, o) {
    const c = curveOf(pts), n = o.seg || 16, m = 14, face = o.face || P3(0, 0, 1), side = P3(0, 0, 0), up = P3(0, 0, 0);
    const width = o.shape || ((t) => (0.55 + 0.45 * smooth(0, 0.25, t)) * Math.pow(Math.max(0, 1 - Math.pow(t, 2.4)), 0.8) + 0.02);
    return sheet(m, n, (a, t) => {
      const p = c.getPointAt(t), tg = c.getTangentAt(t), w = a * Math.PI * 2, k = width(t);
      side.crossVectors(tg, face).normalize(); up.crossVectors(side, tg).normalize();
      const x = Math.cos(w), y = Math.sin(w), gr = 1 - (o.groove || 0) * Math.pow(Math.abs(Math.sin(x * 5.5 + 0.6)), 6) * (y > -0.2 ? 1 : 0.4);
      const sx = x * o.w * k, sy = y * o.d * k * gr;
      return [p.x + side.x * sx + up.x * sy, p.y + side.y * sx + up.y * sy, p.z + side.z * sx + up.z * sy, a, t];
    }, true);
  }
  function merge(list) { // same attributes in every geometry
    const keys = Object.keys(list[0].attributes), out = new THREE.BufferGeometry(); let n = 0, m = 0;
    list.forEach((g) => { n += g.attributes.position.count; m += g.index.count; });
    const idx = new Uint32Array(m); let io = 0, vo = 0;
    keys.forEach((k) => { const s = list[0].attributes[k].itemSize, a = new Float32Array(n * s); let o = 0; list.forEach((g) => { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }); out.setAttribute(k, new THREE.BufferAttribute(a, s)); });
    list.forEach((g) => { for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.array[i] + vo; vo += g.attributes.position.count; g.dispose(); });
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    return out;
  }
  function tint(g, hex, f) { // constant (or per-vertex shaded) vertex colour
    const c = srgbColor(hex), p = g.attributes.position, a = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const k = f ? f(i) : 1; a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  }
  function balls(g, list, mat, seg = 18) { // [x, y, z, r]
    const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)), mat, list.length), m = new THREE.Matrix4();
    list.forEach((p, i) => { m.makeScale(p[3], p[3], p[3]).setPosition(p[0], p[1], p[2]); inst.setMatrixAt(i, m); });
    inst.frustumCulled = false; g.add(inst); return inst;
  }
  // Cupped petal or leaf from c towards tip; facing = the way its inside looks; colours root → tip
  function petal(c, tip, facing, w, c0, c1, { cup = 0.25, point = 0.9, curl = 0.2, vein = 0.12 } = {}) {
    const a = P3(...c), d = P3(...tip).sub(a), L = d.length(); d.normalize();
    const n = P3(...facing), s = P3(0, 0, 0).crossVectors(d, n).normalize(); n.crossVectors(s, d).normalize();
    const A = srgbColor(c0).multiplyScalar(0.8), B = srgbColor(c1).multiplyScalar(0.8);
    return sheet(8, 9, (i, t) => {
      const x = i * 2 - 1, hw = w * Math.pow(Math.sin(Math.PI * Math.pow(mix(0.06, 1, t), 0.75)), point) * 0.98 + 0.0006, h = L * (cup * x * x * 0.45 * Math.sin(t * 2.6) + curl * t * t) * 1.0;
      const k = smooth(0.1, 0.85, t), v = 1 - vein * (1 - Math.min(1, Math.abs(x) * 5)) - 0.22 * (1 - t) - 0.16 * smooth(0.72, 1, Math.abs(x)) - 0.05 * Math.abs(Math.sin(x * 9)) * (1 - t);
      return [a.x + d.x * L * t + s.x * hw * x + n.x * h, a.y + d.y * L * t + s.y * hw * x + n.y * h, a.z + d.z * L * t + s.z * hw * x + n.z * h, i, t,
        mix(A.r, B.r, k) * v, mix(A.g, B.g, k) * v, mix(A.b, B.b, k) * v];
    });
  }
  const petalMat = (kind = 'cloth') => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, side: THREE.DoubleSide }, FINISH[kind]));

  // ---------- the eight masks' own 3D parts ----------
  const BUILD = {};

  // 말뚝이: sewn-straw hat tipped back, cotton cord and chin strings, paper lotus
  BUILD.malttugi = (g) => {
    const Rx = 0.60, Rz = 0.31, zc = 0.51, slope = 0.44;
    // crown profile [radius share of the brim, height], measured from the silhouette
    const prof = [[0, 0.752], [0.13, 0.750], [0.225, 0.742], [0.292, 0.722], [0.330, 0.685], [0.365, 0.615], [0.405, 0.545], [0.445, 0.487], [0.482, 0.443], [0.53, 0.410], [0.62, 0.375], [0.72, 0.342], [0.82, 0.312], [0.92, 0.283], [1, 0.262]];
    const curve = new THREE.CatmullRomCurve3(prof.map((p) => P3(p[0], p[1], 0)), false, 'centripetal'), rows = 30, L = curve.getLength();
    const yAt = (r, y, w) => y + Math.cos(w) * r * Rz * slope * smooth(0.3, 0.9, r); // tipped back: front up, back down
    const surf = (off) => (i, t) => {
      const w = i * Math.PI * 2 + Math.PI, p = curve.getPointAt(t), tg = curve.getTangentAt(t), f = (t * rows) % 1;
      const bulge = (off < 0 ? -1 : 1) * 0.0105 * Math.sqrt(Math.max(0, 1 - Math.pow(f * 2 - 1, 2))) * smooth(0.02, 0.08, t) + off;
      const r = p.x - tg.y * bulge * 1.4, y = p.y + tg.x * bulge;
      return [Math.sin(w) * r * Rx, yAt(p.x, y, w), zc + Math.cos(w) * r * Rz, i * 13 * Math.max(1, Math.round(p.x * 3)) , t * rows];
    };
    // the braid keeps its size: split the hat in bands with their own repeat
    const straw = strawTile([190, 143, 88]), mat = tiled(straw, 'cloth', { side: THREE.DoubleSide, normalScale: new THREE.Vector2(1.0, 1.0) });
    const top = [], under = [];
    for (let k = 0; k < rows; k++) {
      const t0 = k / rows, rep = Math.max(2, Math.round(curve.getPointAt((k + 0.5) / rows).x * 46));
      const band = (off) => { const f = surf(off); return (i, j) => { const q = f(i, Math.min(0.9999, t0 + j * 0.99999 / rows)); q[3] = i * rep + k * 0.37; q[4] = j; return q; }; };
      top.push(sheet(96, 5, band(0), true));
      if (t0 > 0.5) under.push(sheet(96, 3, band(-0.011), true));
    }
    add(g, merge(top), mat, 'hat'); add(g, merge(under), tiled(straw, 'cloth', { side: THREE.DoubleSide, color: srgbColor('#d8c8b4') }), 'hat-under');
    const loop = (r, y, n = 72) => { const o = []; for (let i = 0; i <= n; i++) { const w = i / n * Math.PI * 2 + Math.PI; o.push(P3(Math.sin(w) * r * Rx, yAt(r, y, w), zc + Math.cos(w) * r * Rz)); } return o; };
    add(g, tube(loop(1.0, 0.257), 0.0095, { seg: 200, sides: 8, twist: 90, color: () => srgbColor('#c79f63') }), new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true }, FINISH.cloth)), 'hat-rim');
    const cotton = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true }, FINISH.cloth)), cream = srgbColor('#ddcdb0');
    const cord = (pts, r, n) => add(g, tube(pts, r, { seg: n, sides: 9, twist: 160, color: () => cream }), cotton);
    cord(loop(0.505, 0.442), 0.0105, 220);
    [-1, 1].forEach((s) => {
      cord([[s * 0.345, 0.385, 0.62], [s * 0.385, 0.29, 0.50], [s * 0.405, 0.15, 0.445], [s * 0.412, 0.02, 0.43], [s * 0.418, -0.03, 0.43]], 0.0075, 60);
      balls(g, [[s * 0.419, -0.028, 0.435, 0.0145], [s * 0.421, -0.052, 0.434, 0.010]], finish('#ddcdb0', 'cloth'));
      cord([[s * 0.39, -0.33, 0.30], [s * 0.335, -0.47, 0.29], [s * 0.25, -0.575, 0.285], [s * 0.16, -0.632, 0.285]], 0.005, 40);
    });
    // paper lotus: [tip x, tip y, tip z, width, root colour, tip colour]
    const c = [0.315, 0.462, 0.60], P = [
      [0.165, 0.505, 0.615, 0.034, '#1f7a3a', '#2f9a4a'], [0.24, 0.425, 0.66, 0.03, '#17803c', '#1f8f48'], [0.425, 0.395, 0.62, 0.028, '#1f4f8a', '#3a74b8'], [0.19, 0.565, 0.60, 0.03, '#5a2a80', '#8a4aa8'],
      [0.235, 0.60, 0.60, 0.03, '#2c4c9c', '#6a8ed0'], [0.275, 0.612, 0.60, 0.028, '#c85a86', '#f3e3ea'], [0.335, 0.592, 0.60, 0.032, '#f0c0cc', '#fbf6f2'], [0.385, 0.55, 0.61, 0.032, '#f4d6b8', '#fbf4ea'],
      [0.415, 0.495, 0.62, 0.03, '#e8b0c8', '#f7e2ea'], [0.418, 0.45, 0.63, 0.028, '#7a3a90', '#c890c8'], [0.36, 0.385, 0.65, 0.028, '#b8285e', '#e07aa0'], [0.30, 0.40, 0.66, 0.026, '#c02848', '#e86a80'],
      [0.225, 0.505, 0.655, 0.028, '#4668b0', '#9ab4e0'], [0.245, 0.555, 0.66, 0.03, '#e8b81c', '#f7dc4a'], [0.30, 0.57, 0.67, 0.028, '#f0a020', '#f8d850'], [0.36, 0.545, 0.665, 0.028, '#f4c8b0', '#fdf3ea'], [0.39, 0.49, 0.67, 0.027, '#f0b81c', '#f9e060'],
      [0.385, 0.435, 0.68, 0.026, '#f0b020', '#f8dc58'], [0.33, 0.41, 0.69, 0.024, '#d83a2c', '#f0b040'], [0.265, 0.455, 0.69, 0.024, '#d8302c', '#f08050'],
      [0.275, 0.52, 0.70, 0.024, '#c81c24', '#ee4a3a'], [0.32, 0.535, 0.70, 0.024, '#c81c24', '#f05a44'], [0.36, 0.505, 0.705, 0.022, '#cc2028', '#f26a50'], [0.355, 0.455, 0.71, 0.02, '#c81c24', '#ea4438'], [0.305, 0.44, 0.715, 0.019, '#b8141e', '#e03a34'],
      [0.30, 0.49, 0.725, 0.017, '#b8141e', '#e84a3a'], [0.335, 0.49, 0.725, 0.016, '#c01c22', '#f0604a']];
    add(g, merge(P.map((p, i) => petal([c[0] + (p[0] - c[0]) * 0.08, c[1] + (p[1] - c[1]) * 0.08, c[2] + (i > 12 ? 0.012 : 0)], [p[0], p[1], p[2]], [(c[0] - p[0]) * 3, (c[1] - p[1]) * 3, 1], p[3] * 1.22, p[4], p[5], { cup: 0.6, curl: 0.05, point: 0.6 }))), petalMat(), 'flower');
    balls(g, [[c[0] + 0.004, c[1] + 0.008, 0.66, 0.016]], finish('#c01c22', 'cloth'));
  };

  // 취발이: a second row of loose locks behind the carved hair, so the mane has body from the side
  const LOCK_BLACK = '#2a2929';
  BUILD.chwibari = (g) => {
    const list = [];
    const lock = (pts, w, d) => list.push(lockGeometry(pts, { w, d, groove: 0.35, face: P3(0, 0, 1), seg: 14 }));
    [-1, 1].forEach((s) => {
      [[0.10, 0.14, -0.10], [0.02, 0.19, -0.14], [-0.08, 0.17, -0.18], [-0.17, 0.20, -0.17], [-0.27, 0.15, -0.21], [-0.37, 0.14, -0.21], [-0.46, 0.10, -0.24], [-0.54, 0.07, -0.25], [-0.60, 0.03, -0.26]].forEach(([y, dx, dy], i) => {
        const x = along([[-0.62, 0.27], [-0.5, 0.36], [-0.3, 0.42], [0, 0.44], [0.2, 0.42]], y), z = 0.235 + 0.03 * (i % 2);
        lock([[s * (x - 0.05), y + 0.05, z], [s * (x + dx * 0.35), y + dy * 0.15, z + 0.03], [s * (x + dx * 0.75), y + dy * 0.6, z + 0.02], [s * (x + dx), y + dy, z + 0.005 - 0.01 * (i % 3)]], 0.045, 0.03);
      });
      [[0.06, 0.05, 0.13], [0.17, 0.10, 0.11], [0.27, 0.12, 0.08], [0.36, 0.09, 0.03]].forEach(([x, dx, dy], i) => {
        lock([[s * x, 0.38 - i * 0.015, 0.26], [s * (x + dx * 0.3), 0.43 + dy * 0.4 - i * 0.03, 0.29], [s * (x + dx * 0.65), 0.45 + dy * 0.8 - i * 0.035, 0.28], [s * (x + dx), 0.45 + dy - i * 0.04, 0.255]], 0.045, 0.03);
      });
      [[0.05, -0.90], [0.13, -0.86], [0.21, -0.82], [0.28, -0.76]].forEach(([x, y1]) => lock([[s * x * 0.8, -0.60, 0.30], [s * x, -0.70, 0.33], [s * x * 1.04, (y1 - 0.7) / 2, 0.325], [s * x * 1.02, y1, 0.31]], 0.045, 0.035));
    });
    add(g, merge(list), finish(LOCK_BLACK, 'wood'), 'locks');
    // the headband runs on round the head, from the end of the carved front to behind the ears
    const S = [[38, 118, 78], [196, 40, 98], [58, 74, 150], [206, 172, 56], [222, 214, 204]], cl = tiled(clothTile(0.8), 'cloth', { side: THREE.DoubleSide, vertexColors: true }), end = [];
    [-1, 1].forEach((s) => S.forEach((c, k) => { const q = srgbColor('#' + c.map((v) => v.toString(16).padStart(2, '0')).join('')); end.push(sheet(3, 8, (i, j) => { const t = (k + i) / S.length, f = 0.004 * Math.sin(j * 14 + t * 9); return [s * (0.452 + 0.075 * Math.sin(t * 1.5) + f), mix(0.115, 0.235, j) + 0.012 * t, mix(0.40, 0.06, t), t * 6, j * 3, q.r, q.g, q.b]; })); }));
    add(g, merge(end), cl, 'band-back');
  };

  // 노장: wicker rain hat worn over the chip ring, and the mask's side cords
  BUILD.nojang = (g) => {
    const prof = [[0.0, 1.222], [0.06, 1.216], [0.135, 1.190], [0.215, 1.140], [0.28, 1.085], [0.34, 1.015], [0.382, 0.945], [0.415, 0.875], [0.45, 0.812], [0.502, 0.765], [0.565, 0.722], [0.64, 0.676], [0.72, 0.628], [0.80, 0.578], [0.865, 0.535]];
    const curve = new THREE.CatmullRomCurve3(prof.map((p) => P3(p[0], p[1], 0)), false, 'centripetal'), L = curve.getLength(), Rm = 0.865, zs = 0.96;
    const tip = (w) => { const c = Math.cos(w); return c > 0 ? 0.185 * c : 0.30 * c * (1 + c * 0.83); };
    const yAt = (r, y, w) => y + tip(w) * smooth(0.34, 1.02, r / Rm);
    const wicker = wickerTile([184, 136, 90]), stakes = (r) => (r < 0.13 ? 4 : r < 0.47 ? 9 : 18);
    const cuts = [0, 0.10, 0.44, 1].map((v, i) => [0, 0.105, 0.46, 1][i]); // arc share where the number of stakes changes
    const side = (off) => cuts.slice(1).map((t1, k) => {
      const t0 = cuts[k], rep = stakes(curve.getPointAt((t0 + t1) / 2).x), rows = Math.round((t1 - t0) * L / 0.165);
      return sheet(rep * 24, Math.max(8, Math.round((t1 - t0) * 56)), (i, j) => {
        const t = t0 + (t1 - t0) * j, w = i * Math.PI * 2 + Math.PI, p = curve.getPointAt(Math.min(1, t)), tg = curve.getTangentAt(Math.min(1, t));
        const rib = off ? 0 : (k < 2 ? 0.0062 : 0.0035) * Math.cos((i * rep * 4 - 0.5) * Math.PI * 2), r = Math.max(0.0005, p.x + (off + rib) * -tg.y), y = p.y + (off + rib) * tg.x;
        return [Math.sin(w) * r, yAt(p.x, y, w), Math.cos(w) * r * zs, i * rep, j * rows];
      }, true);
    });
    add(g, merge(side(0)), tiled(wicker, 'cloth', { side: THREE.DoubleSide, roughness: 0.78, normalScale: new THREE.Vector2(1.15, 1.15) }), 'hat');
    add(g, merge(side(-0.016)), tiled(wicker, 'cloth', { side: THREE.DoubleSide, color: srgbColor('#d2bfa6') }), 'hat-under');
    const rim = []; for (let i = 0; i <= 96; i++) { const w = i / 96 * Math.PI * 2 + Math.PI, r = Rm + 0.004; rim.push(P3(Math.sin(w) * r, yAt(Rm, 0.532, w), Math.cos(w) * r * zs)); }
    const ropeMat = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true }, FINISH.cloth, { roughness: 0.75 })), cane = srgbColor('#b98a58'), pale = srgbColor('#c4966a');
    add(g, tube(rim, 0.034, { seg: 640, sides: 12, twist: 66, color: () => pale }), ropeMat, 'hat-rim');
    add(g, tube(rim.map((p) => P3(p.x * 0.955, p.y + 0.030 - 0.012, p.z * 0.955)), 0.010, { seg: 240, sides: 8, twist: 40, color: () => cane }), ropeMat);
    add(g, sheet(24, 8, (i, j) => { const w = i * Math.PI * 2, r = [0.052, 0.05, 0.04, 0.03, 0.026, 0.024, 0.02, 0.012, 0.0005][Math.round(j * 8)], y = 1.205 + 0.045 * j; return [Math.sin(w) * r, y, Math.cos(w) * r, i * 3, j]; }, true), tiled(strawTile([206, 160, 104]), 'cloth'), 'hat-knob');
    const dark = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true }, FINISH.cloth)), brown = srgbColor('#3a2c26');
    [-1, 1].forEach((s) => {
      add(g, tube([[s * 0.42, 0.09, 0.27], [s * 0.47, 0.09, 0.33], [s * 0.51, 0.089, 0.325], [s * 0.54, 0.088, 0.295]], 0.0125, { seg: 40, sides: 10, twist: 110, color: () => brown }), dark, 'cord');
      balls(g, [[s * 0.462, 0.09, 0.325, 0.018], [s * 0.542, 0.088, 0.293, 0.017]], finish('#33261f', 'cloth'));
    });
  };

  // flat ribbon with thickness: path, half-width h(t), width direction from the path in the plane facing `face`; v runs across
  function ribbonGeometry(pts, half, { seg = 28, across = 6, face = P3(0, 0, 1), th = 0.006, rep = 4, turn, wave } = {}) {
    const c = curveOf(pts), side = P3(0, 0, 0), n = P3(0, 0, 0), f = P3(0, 0, 0), one = (sg) => sheet(across, seg, (i, t) => {
      const p = c.getPointAt(t), tg = c.getTangentAt(t), x = i * 2 - 1;
      f.copy(face); if (turn) turn(f, t);
      side.crossVectors(tg, f).normalize(); n.crossVectors(side, tg).normalize();
      const h = typeof half === 'function' ? half(t) : half, b = sg * th * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(x), 8))) + (wave ? wave(x, t) : 0);
      return [p.x + side.x * h * x + n.x * b, p.y + side.y * h * x + n.y * b, p.z + side.z * h * x + n.z * b, t * rep, i];
    });
    return merge([one(1), one(-1)]);
  }
  // woven ribbon with lengthwise stripes: colours across v, weave relief
  const stripeTile = (cols, weave = 1) => tile(256, (u, v) => {
    const k = Math.min(cols.length - 1, Math.floor(v * cols.length)), c = cols[k], n = 18, a = u * n * 2, b = v * n, i = Math.floor(a), j = Math.floor(b), over = (i + j) % 2 === 0;
    const h = over ? Math.sin((b - j) * Math.PI) : 0.75 * Math.sin((a - i) * Math.PI), s = (1 - 0.34 * weave * (1 - h)) * (0.9 + 0.16 * noise(u, v, 64));
    return [h, Math.min(255, c[0] * s), Math.min(255, c[1] * s), Math.min(255, c[2] * s)];
  }, 2.2 * weave);

  // 먹중: five-colour woven bow on the crown of the head
  BUILD.meokjung = (g) => {
    const Y = [206, 150, 44], R = [186, 44, 72], B = [48, 62, 134], G = [48, 118, 88], S = [206, 178, 116], z = 0.35;
    const mat = (c) => tiled(stripeTile(c), 'cloth', { side: THREE.DoubleSide, normalScale: new THREE.Vector2(0.7, 0.7) });
    const L = mat([B, B, Y, S, S]), Lt = mat([Y, R, R, R, S]), Rt = mat([Y, Y, B, B, G]), Ru = mat([R, R, Y, Y, Y]), K1 = mat([Y, R, R, R]), K2 = mat([G, B, G, G]);
    const loop = (s, tipx, tipy, w) => [[s * 0.03, 0.622, z - 0.005], [s * 0.12, 0.650, z - 0.05], [s * (tipx - 0.05), tipy + 0.005, z - 0.065], [s * tipx, tipy, z - 0.01], [s * (tipx - 0.05), tipy - 0.014, z + 0.07], [s * 0.13, 0.638, z + 0.075], [s * 0.03, 0.612, z + 0.012]];
    const hw = (t) => 0.024 + 0.030 * Math.pow(Math.sin(Math.PI * t), 0.6);
    // the loop's fold is a U-turn in depth: the ribbon keeps facing the viewer on the way back
    const flat = (pts) => { const c = curveOf(pts); return c; };
    const loopGeo = (s, tx, ty) => { const c = flat(loop(s, tx, ty)), d = P3(s * tx, ty - 0.617, 0).normalize(), up = P3(-d.y * s, d.x * s, 0.55).normalize(); return merge([1, -1].map((sg) => sheet(8, 40, (i, t) => { const p = c.getPointAt(t), h = hw(t), x = i * 2 - 1, tg = c.getTangentAt(t), n = P3(0, 0, 0).crossVectors(tg, up).normalize(); return [p.x + up.x * h * x + n.x * 0.005 * sg, p.y + up.y * h * x + n.y * 0.005 * sg, p.z + n.z * 0.005 * sg, t * 6, 0.5 - x * 0.499]; }))); };
    add(g, loopGeo(-1, 0.272, 0.690), L, 'bow'); add(g, loopGeo(1, 0.266, 0.684), Ru, 'bow');
    const tail = (s, x1, y1, m) => add(g, ribbonGeometry([[s * 0.03, 0.606, z + 0.01], [s * 0.12, 0.604, z + 0.02], [s * 0.22, y1 + 0.022, z], [s * x1, y1, z - 0.03]], (t) => mix(0.024, 0.045, smooth(0, 0.8, t)), { rep: 3, face: P3(0, 0.25, 1), wave: (x, t) => 0.006 * Math.sin(t * 5 + x) }), m, 'bow-tail');
    tail(-1, 0.325, 0.562, Lt); tail(1, 0.315, 0.560, Rt);
    const knot = (x0, x1, m) => add(g, sheet(10, 24, (i, j) => { const x = mix(x0, x1, i), a = j * Math.PI * 2, q = 1 - 0.18 * Math.pow(Math.abs(x) / 0.062, 3) + 0.03 * Math.sin(a * 3 + i * 5); return [x, 0.617 + 0.052 * q * Math.cos(a), z + 0.02 + 0.052 * q * Math.sin(a), j * 3, i * 0.98 + 0.01]; }), m, 'knot');
    knot(-0.064, 0.002, K1); knot(0.0, 0.064, K2);
  };

  // 양반: three-tier horsehair crown (정자관): each tier is a four-cornered wall with peaks at its corners
  BUILD.yangban = (g) => {
    const zc = 0.235, hair = tile(256, (u, v) => { const n = noise(u, v, 64) * 0.55 + noise(u, v, 32) * 0.3 + noise(u, v, 16) * 0.15, s = 0.88 + 0.24 * n; return [n, 40 * s, 41 * s, 44 * s]; }, 0.35);
    const mat = tiled(hair, 'wood', { side: THREE.DoubleSide, vertexColors: true, roughness: 0.52, envMapIntensity: 0.6 }), edge = finish('#38393c', 'wood', { roughness: 0.42, envMapIntensity: 0.9 });
    // [base y, base half-width, front depth at base], top edge as [x share, y], corner x, depth at the top
    const T = [
      { y0: 0.482, w0: 0.300, d0: 0.262, w1: 0.480, d1: 0.330, flare: 1.55, top: [[0, 0.845], [0.12, 0.812], [0.30, 0.762], [0.48, 0.730], [0.66, 0.715], [0.84, 0.718], [0.94, 0.728], [1, 0.740]] },
      { y0: 0.620, w0: 0.300, d0: 0.205, w1: 0.430, d1: 0.285, flare: 1.4, top: [[0, 0.992], [0.12, 0.962], [0.30, 0.912], [0.50, 0.878], [0.68, 0.864], [0.85, 0.870], [0.94, 0.882], [1, 0.898]] },
      { y0: 0.760, w0: 0.285, d0: 0.190, w1: 0.340, d1: 0.240, flare: 1.2, top: [[0, 1.148], [0.12, 1.118], [0.30, 1.068], [0.46, 1.045], [0.60, 1.040], [0.78, 1.054], [0.92, 1.074], [1, 1.088]] }];
    T.forEach((q, k) => {
      const top = curveOf(q.top.map((p) => [p[0], p[1], 0])), N = 41, tab = [];
      for (let i = 0; i < N; i++) { const p = top.getPoint(i / (N - 1)); tab.push([p.x, p.y]); }
      // around: a = 0 front ridge, 1 = right corner, 2 = back ridge, 3 = left corner
      const at = (i, j, off) => {
        const a = i * 4 - 2, m = ((a % 4) + 4) % 4, seg = Math.floor(m), f = m - seg, xs = seg % 2 ? 1 - f : f, sx = m < 2 ? 1 : -1, sz = m < 1 || m >= 3 ? 1 : -1;
        const y1 = along(tab, xs), y = mix(q.y0, y1, j), h = clamp01((y - q.y0) / (q.top[7][1] - q.y0)), w = mix(q.w0, q.w1, Math.pow(h, q.flare)) + off, d = mix(q.d0, q.d1, h) + off;
        // a slightly bowed straight wall between the ridge and the corner; rounded at the base so it sits on the head
        const bow = mix(0.42, 0.03, smooth(0, 0.7, h)), zs = (1 - xs) + bow * Math.sin(Math.PI * xs) * 0.62;
        const sh = mix(k ? 0.22 : 0.62, 1.55, smooth(k ? 0.35 : 0.05, 1, h)) * mix(0.62, 1.2, smooth(0.0, 0.32, xs)) * (sx > 0 ? 0.86 : 1.08); // each tier sinks into shade behind the one in front of it
        return [sx * xs * w, y, zc + sz * zs * d, a * 1.3, (y - q.y0) * 4, sh, sh, sh];
      };
      const wall = (off) => { const G = []; for (let s = 0; s < 4; s++) G.push(sheet(20, 14, (i, j) => at((s + Math.min(0.99999, i)) / 4, j, off))); return G; };
      add(g, merge([...wall(0), ...wall(-0.012)]), mat, `crown-${k + 1}`);
      for (let s = 0; s < 4; s++) { const e = []; for (let i = 0; i <= 24; i++) { const p = at((s + Math.min(0.99999, i / 24)) / 4, 1, -0.006); e.push(P3(p[0], p[1], p[2])); } add(g, tube(e, 0.0095, { seg: 40, sides: 8 }), edge); }
      const ridge = (i) => { const e = []; for (let j = 0; j <= 10; j++) { const p = at(i, j / 10, 0.0); e.push(P3(p[0], p[1], p[2])); } add(g, tube(e, 0.006, { seg: 24, sides: 6 }), edge); };
      [0.5, 0.0, 0.25, 0.75].forEach(ridge);
      if (k === 0) { // sweat band
        const b = []; for (let i = 0; i <= 80; i++) { const p = at(Math.min(0.99999, i / 80), 0.11, 0.003); b.push(P3(p[0], 0.520, p[2])); } add(g, tube(b, 0.0045, { seg: 160, sides: 6 }), edge);
        const f = []; for (let i = 0; i <= 80; i++) { const p = at(Math.min(0.99999, i / 80), 0.02, 0.002); f.push(P3(p[0], 0.489, p[2])); } add(g, tube(f, 0.011, { seg: 160, sides: 8 }), edge);
      }
      if (k !== 1) { const y = k ? 0.93 : q.y0 + 0.004, j = clamp01((y - q.y0) / 0.3); add(g, sheet(80, 2, (i, r) => { const p = at(Math.min(0.99999, i), j, -0.014); return [p[0] * r, y + (k ? 0.05 * (1 - r) : 0), zc + (p[2] - zc) * r, i * 4, r, 0.7, 0.7, 0.7]; }), mat, 'crown-inside'); }
    });
  };

  const GOLD = '#c99a45';
  // flower with n cupped petals facing `f`
  function blossom(list, c, r, n, f, c0, c1, { start = 0, w = 0.52, cup = 0.45, notch } = {}) {
    const F = P3(...f).normalize(), a = P3(0, 0, 0).crossVectors(P3(0, 1, 0), F).normalize(), b = P3(0, 0, 0).crossVectors(F, a);
    for (let i = 0; i < n; i++) {
      const q = start + i / n * Math.PI * 2, d = a.clone().multiplyScalar(Math.sin(q)).addScaledVector(b, Math.cos(q)), s = P3(...c);
      list.push(petal(s.clone().addScaledVector(d, r * 0.1).toArray(), s.clone().addScaledVector(d, r).addScaledVector(F, r * 0.12).toArray(), F.toArray(), r * w, c0, c1, { cup, point: 0.55, curl: 0.12 }));
    }
  }

  // 소무: enamelled flower crown, hanging beads, hairpin and red 댕기 ribbons
  BUILD.somu = (g) => {
    const zc = 0.235, Rx = 0.318, Rz = 0.262, gold = finish(GOLD, 'metal'), pearl = finish('#efe8e0', 'pearl');
    const topY = (w) => { const x = Math.abs(Math.sin(w)), k = Math.acos(Math.min(1, Math.abs(Math.cos(w)))) / (Math.PI / 2); const back = Math.cos(w) < 0; if (back) return along([[0, 0.800], [0.5, 0.812], [0.8, 0.835], [1, 0.858]], k); return along([[0, 0.735], [0.12, 0.705], [0.27, 0.650], [0.38, 0.628], [0.50, 0.640], [0.66, 0.690], [0.82, 0.775], [1, 0.858]], k) + 0 * x; };
    const at = (w, t, off = 0) => { const y1 = topY(w), y = mix(0.478 - 0.028 * Math.cos(w), y1, t), fl = 1 + 0.06 * Math.pow(clamp01((y - 0.46) / 0.4), 1.2) - 0.05 * (1 - smooth(0.45, 0.56, y)); return [Math.sin(w) * (Rx * fl + off), y, zc + Math.cos(w) * (Rz * fl + off)]; };
    const cloisonne = tile(256, (u, v) => { // red enamel with raised gold scrolls and small leaves, seen on the sides and back
      const cell = (cx, cy, r) => { let dx = Math.abs(u - cx); dx = Math.min(dx, 1 - dx); return Math.hypot(dx, v - cy) / r; };
      let h = 0.4, c = [150, 30, 26]; const ring = (d, k) => Math.abs(d - 1) < k;
      const a = cell(0.25, 0.45, 0.13), b = cell(0.75, 0.45, 0.10), e = cell(0.5, 0.75, 0.07), f = cell(0.0, 0.2, 0.06);
      if (a < 0.45) { h = 0.95; c = [236, 226, 220]; } else if (a < 1) { h = 0.75 + 0.15 * Math.sin(Math.atan2(v - 0.45, u - 0.25) * 6); c = [222, 120, 96]; }
      if (b < 1) { h = 0.8; c = b < 0.5 ? [60, 170, 150] : [44, 120, 66]; }
      if (e < 1) { h = 0.8; c = [70, 140, 70]; } if (f < 1) { h = 0.85; c = [230, 200, 80]; }
      if (ring(a, 0.10) || ring(b, 0.13) || ring(e, 0.18) || ring(f, 0.2) || Math.abs(v - 0.62 - 0.13 * Math.sin(u * Math.PI * 4)) < 0.012) { h = 1; c = [206, 160, 76]; }
      return [h, c[0], c[1], c[2]];
    }, 3);
    // the front of the band is sculpted from the photo; this wall carries it round the sides and the back
    add(g, sheet(72, 8, (i, j) => { const w = mix(0.88, Math.PI * 2 - 0.88, i), p = at(w, j, -0.004); return [...p, i * 5, j]; }), tiled(cloisonne, 'lacquer', { side: THREE.DoubleSide }), 'crown-wall');
    add(g, sheet(96, 6, (i, j) => [...at(i * Math.PI * 2, j, -0.012), i * 6, j], true), finish('#2a1512', 'lacquer', { side: THREE.DoubleSide }), 'crown-lining');
    // The chip ring passes through the crown, so a dark inner wall stands in front of it (without it the ring showed inside)
    add(g, sheet(24, 4, (i, j) => { const u = i * 2 - 1; return [u * 0.303, mix(0.63, 0.778 + 0.072 * u * u, j), 0.372 - 0.05 * u * u, i, j]; }), finish('#2a1512', 'lacquer', { side: THREE.DoubleSide }), 'crown-inner');
    const loop = (f, n) => { const o = []; for (let i = 0; i <= n; i++) o.push(P3(...f(i / n * Math.PI * 2))); return o; };
    add(g, tube(loop((w) => at(w, 1, -0.003), 120), 0.0095, { seg: 260, sides: 9 }), gold, 'crown-rim');
    add(g, tube(loop((w) => at(mix(0.92, Math.PI * 2 - 0.92, w / Math.PI / 2), 0, 0.004), 80), 0.0085, { seg: 160, sides: 8 }), gold);
    const beads = []; for (let i = 0; i < 112; i++) { const w = i / 112 * Math.PI * 2; if (w < 0.92 || w > Math.PI * 2 - 0.92) continue; const p = at(w, 0.07, 0.007); // the carved front has its own row
      beads.push([p[0], p[1] + 0.004, p[2], 0.0079]); } balls(g, beads, pearl, 10);
    add(g, sheet(48, 14, (i, j) => { const w = i * Math.PI * 2, a = j * Math.PI / 2, r = Math.cos(a) * 0.93; return [Math.sin(w) * r * 0.262, 0.60 + 0.295 * Math.sin(a), zc + Math.cos(w) * r * 0.222, i * 6, j * 3]; }, true), tiled(clothTile(0.25), 'satin', { color: srgbColor('#121a38') }), 'crown-cap');
    // cord ribs and blue studs on the cap
    const studs = [], stem = [];
    for (let k = 0; k < 10; k++) { const w = k / 10 * Math.PI * 2 + 0.31, e = []; for (let j = 0; j <= 8; j++) { const a = j / 8 * 1.45, r = Math.cos(a) * 0.945; e.push(P3(Math.sin(w) * r * 0.262, 0.60 + 0.299 * Math.sin(a), zc + Math.cos(w) * r * 0.222)); if (j > 1 && j < 8 && j % 2 === 0) studs.push([e[j].x * 1.03, e[j].y, zc + (e[j].z - zc) * 1.04, 0.011]); } stem.push(tube(e, 0.0045, { seg: 24, sides: 6 })); }
    add(g, merge(stem), gold); balls(g, studs, finish('#3f9fb0', 'lacquer'), 12);
    const P = [];
    blossom(P, [0, 0.822, 0.525], 0.098, 5, [0, 0.12, 1], '#d83a72', '#f7b4cc', { w: 0.60 }); blossom(P, [0, 0.822, 0.531], 0.036, 5, [0, 0.12, 1], '#a01444', '#d84a7c', { w: 0.18 });
    [-1, 1].forEach((s) => {
      blossom(P, [s * 0.177, 0.745, 0.485], 0.064, 5, [s * 0.3, 0.1, 1], '#f3ead0', '#fffdf6', { w: 0.50, start: s * 0.3 });
      blossom(P, [s * 0.133, 0.872, 0.44], 0.052, 5, [s * 0.3, 0.35, 1], '#d8dca8', '#f4f2dc', { w: 0.46, start: 0.5 });
      blossom(P, [s * 0.165, 0.905, 0.34], 0.04, 4, [s * 0.6, 0.7, 0.6], '#86b8d0', '#d2e6ee', { w: 0.45 });
      blossom(P, [s * 0.335, 0.678, 0.30], 0.052, 6, [s, 0.05, 0.35], '#b03488', '#e07cb8', { w: 0.5 });
      [[0.085, 0.70, 0.468, 0.055, 0.63], [0.115, 0.71, 0.462, 0.10, 0.64], [0.215, 0.70, 0.405, 0.225, 0.65]].forEach(([x, y, z, x1, y1]) => P.push(petal([s * x, y1, z], [s * x1, y + 0.06, z + 0.01], [0, 0, 1], 0.02, '#0f5a34', '#2f8c50', { cup: 0.4, point: 0.8 })));
      // butterfly over the big flower
      [[0.080, 0.945, 0.028], [0.078, 0.910, 0.020]].forEach(([x, y, w]) => { P.push(petal([0, 0.925, 0.42], [s * x, y, 0.415], [0, 0.1, 1], w, '#d8a030', '#d84a3c', { cup: 0.1, point: 0.5, curl: 0 })); P.push(petal([0, 0.925, 0.425], [s * x * 0.7, mix(0.925, y, 0.7), 0.421], [0, 0.1, 1], w * 0.55, '#7a1a1a', '#f0a868', { cup: 0.1, point: 0.5, curl: 0 })); });
    });
    // back of the crown: the same white blossoms, so it is finished all round
    [-1, 0, 1].forEach((s) => blossom(P, [s * 0.16, 0.76 + 0.05 * (1 - Math.abs(s)), 0.02], 0.06, 5, [s * 0.3, 0.2, -1], s ? '#e6dcc0' : '#c4245c', s ? '#fbf8f0' : '#f0a4bc', { w: 0.56 }));
    const pm = petalMat('satin');
    balls(g, [[0, 0.826, 0.556, 0.019], [-0.177, 0.747, 0.508, 0.018], [0.177, 0.747, 0.508, 0.018]], finish('#e8a62c', 'lacquer'));
    balls(g, [[-0.133, 0.874, 0.458, 0.012], [0.133, 0.874, 0.458, 0.012], [-0.115, 0.80, 0.49, 0.013], [0.115, 0.80, 0.49, 0.013], [-0.118, 0.77, 0.485, 0.011], [0.118, 0.77, 0.485, 0.011], [-0.12, 0.70, 0.495, 0.014], [0.12, 0.70, 0.495, 0.014]], finish('#4db6ac', 'lacquer'));
    const stam = []; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; stam.push([Math.sin(a) * 0.036, 0.826 + Math.cos(a) * 0.036, 0.556, 0.0045]); } balls(g, stam, finish('#f0cf50', 'lacquer'), 8);
    // gold spring pins with beads: [base, tip], beads as [share along the pin, radius, colour]
    const bead = {}; const drop = (hex, p) => { (bead[hex] = bead[hex] || []).push(p); };
    const pin = (b, t, list) => {
      const A = P3(...b), D = P3(...t).sub(A), n = D.length(), c = new THREE.LineCurve3(A, P3(...t)), st = [];
      add(g, tube([A, A.clone().addScaledVector(D, 0.5), P3(...t)], 0.0052, { seg: 8, sides: 7 }), gold);
      for (let i = 0; i < 11; i++) { const p = c.getPoint(0.04 + i * 0.05); st.push([p.x, p.y, p.z, 0.0092]); } balls(g, st, gold, 10);
      list.forEach(([k, r, hex]) => { const p = c.getPoint(k); drop(hex, [p.x, p.y, p.z, r]); });
      const q = P3(...t); drop('gold', [q.x, q.y, q.z, 0.0085]);
    };
    pin([0, 0.88, 0.36], [0, 1.074, 0.36], [[0.52, 0.0275, '#c81a22'], [0.83, 0.0255, 'pearl']]);
    [-1, 1].forEach((s) => {
      pin([s * 0.125, 0.86, 0.36], [s * 0.208, 1.006, 0.33], [[0.78, 0.0245, 'pearl']]);
      pin([s * 0.20, 0.80, 0.36], [s * 0.262, 0.978, 0.36], [[0.62, 0.0225, 'pearl'], [0.86, 0.0235, '#c81a22']]);
      // side brooch on a gold wire, with its string of beads and tassel
      const x = s * 0.515;
      add(g, tube([[s * 0.29, 0.605, 0.30], [s * 0.36, 0.603, 0.33], [s * 0.42, 0.575, 0.345], [s * 0.47, 0.585, 0.35], [s * 0.52, 0.605, 0.35], [s * 0.555, 0.60, 0.35]], 0.0085, { seg: 48, sides: 8 }), gold);
      add(g, tube([[s * 0.31, 0.592, 0.30], [s * 0.40, 0.556, 0.335], [s * 0.45, 0.572, 0.345], [s * 0.50, 0.60, 0.345]], 0.006, { seg: 40, sides: 8 }), gold);
      const Q = [];
      [[0.075, 0.03, '#2c6a34', '#8cb84c'], [0.07, -0.02, '#2c6a34', '#7cae48'], [0.045, 0.055, '#5a8a34', '#b8c060'], [0.055, -0.045, '#b8b060', '#dfe6c8']].forEach(([dx, dy, a, b]) => Q.push(petal([x + s * 0.01, 0.62, 0.352], [x + s * dx, 0.62 + dy, 0.36], [0, 0, 1], 0.024, a, b, { cup: 0.4, point: 0.6 })));
      [[-0.075, 0.035], [-0.09, 0.005], [-0.07, -0.02]].forEach(([dx, dy]) => Q.push(petal([x - s * 0.035, 0.625, 0.352], [x + s * dx, 0.63 + dy, 0.36], [0, 0, 1], 0.015, '#1f5a88', '#4aa4c0', { cup: 0.4 })));
      blossom(Q, [x, 0.628, 0.366], 0.044, 5, [0, 0, 1], '#b02848', '#e88a98', { w: 0.52 }); blossom(Q, [x, 0.628, 0.374], 0.024, 6, [0, 0, 1], '#d8a0d0', '#f2dcea', { w: 0.4 });
      add(g, merge(Q), pm, 'brooch'); drop('gold', [x, 0.628, 0.386, 0.009]);
      add(g, tube([[x, 0.60, 0.352], [x + s * 0.003, 0.56, 0.352], [x, 0.51, 0.35], [x, 0.18, 0.345]], 0.004, { seg: 24, sides: 6 }), gold);
      [[0.552, 0.009, 'gold'], [0.528, 0.010, 'gold'], [0.474, 0.0255, 'pearl'], [0.429, 0.0245, '#c81a22'], [0.384, 0.0265, '#24409c'], [0.341, 0.021, '#3f98c8'], [0.292, 0.0325, '#ecc81e'], [0.229, 0.0325, '#1f9464']].forEach(([y, r, hex]) => drop(hex, [x, y, 0.348, r]));
      const N = 70, th = []; for (let i = 0; i < N; i++) { const a = i * 2.39996, k = Math.sqrt((i + 0.5) / N), l = 0.215 + 0.03 * rand(), cx = Math.cos(a) * k, cz = Math.sin(a) * k; th.push(tint(tube([[x + cx * 0.014, 0.198, 0.346 + cz * 0.014], [x + cx * 0.026, 0.13, 0.346 + cz * 0.024], [x + cx * 0.034 + 0.004 * rand(), 0.198 - l, 0.346 + cz * 0.028]], 0.0034, { seg: 5, sides: 5 }), i % 6 === 3 ? '#cf8a1c' : '#a80d14', () => 1)); }
      add(g, merge(th), new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true }, FINISH.satin)), 'tassel');
      // 댕기: a folded band over the pin, then the long tail with a swallow-tail cut
      const silk = tiled(clothTile(0.12), 'satin', { color: srgbColor('#98060f'), side: THREE.DoubleSide }), cx = s * 0.517;
      const band = (y0, y1, f) => add(g, merge([1, -1].map((sg) => sheet(14, 22, (i, t) => { const q = f(i * 2 - 1, t); return [q[0], q[1], q[2] + sg * 0.005, i * 7, t * 14]; }))), silk, 'ribbon');
      band(0, 0, (u, t) => { const a = t * 1.0; return [cx + u * 0.0715, -0.188 - 0.182 * Math.max(0, t - 0.12) / 0.88 + (t < 0.12 ? 0.012 * Math.sin(t / 0.12 * Math.PI / 2) : 0.012), 0.318 + 0.028 * smooth(0, 0.12, t) + 0.006 * Math.sin(u * 2.4 + a)]; });
      band(0, 0, (u, t) => { const lean = s * 0.032 * t, notch = 0.405 + 0.045 * (s * u < 0 ? 1.15 : 0.55) - 0.052 * (1 - Math.abs(u)) * 1.35, w = mix(0.071, 0.087, t); return [cx + lean * 0.6 + u * w, -0.352 - notch * t, 0.334 + (0.026 * Math.sin(u * 3.0 + t * 4.2 + s) + 0.013 * Math.sin(u * 5.5 - t * 6)) * smooth(0, 0.35, t) + 0.006 * Math.sin(t * 9 + u)]; });
      add(g, sheet(6, 10, (i, t) => [cx + (i * 2 - 1) * 0.07, -0.176 - 0.02 * Math.sin(t * Math.PI), mix(0.318, 0.346, t), i, t]), silk);
      const stitch = []; for (let i = 0; i < 13; i++) stitch.push([cx - 0.064 + i * 0.0107, -0.366, 0.3525, 0.0026]); balls(g, stitch, finish('#8a0c14', 'cloth'), 6);
    });
    // 비녀: gold hairpin through both ribbons
    add(g, tube([[-0.64, -0.202, 0.335], [0, -0.202, 0.30], [0.60, -0.205, 0.335], [0.686, -0.206, 0.335]], (t) => mix(0.0125, 0.0105, t) * (t > 0.985 ? 0.6 : 1), { seg: 60, sides: 12 }), gold, 'hairpin');
    const head = []; for (let i = 0; i < 46; i++) { const a = i * 2.39996, k = i / 45; head.push([-0.735 + 0.115 * k, -0.196 + 0.034 * Math.sin(a) * Math.sin(Math.PI * mix(0.15, 0.9, k)), 0.335 + 0.034 * Math.cos(a) * Math.sin(Math.PI * mix(0.15, 0.9, k)), 0.013 + 0.006 * rand()]); } balls(g, head, finish('#b8954f', 'metal'), 10);
    add(g, sheet(16, 12, (i, j) => { const w = i * Math.PI * 2, a = j * Math.PI; return [-0.682 - Math.cos(a) * 0.052, -0.196 + Math.sin(a) * Math.sin(w) * 0.034, 0.335 + Math.sin(a) * Math.cos(w) * 0.034, i, j]; }, true), gold);
    // three pearl strings over the forehead
    [-1, 0, 1].forEach((s) => {
      for (let i = 0; i < 6; i++) { const t = i / 5; drop('pearl', [s * mix(0.034, 0.053, t), mix(0.450, 0.362, t), mix(0.515, 0.560, t), 0.0095]); }
      drop('gold', [s * 0.0545, 0.350, 0.563, 0.008]); drop(s ? '#b0208c' : '#e4d018', [s * 0.0555, 0.326, 0.566, 0.0235]); drop('gold', [s * 0.056, 0.300, 0.566, 0.0085]);
    });
    add(g, merge(P), pm, 'flowers');
    Object.keys(bead).forEach((hex) => balls(g, bead[hex], hex === 'gold' ? gold : hex === 'pearl' ? pearl : finish(hex, 'lacquer', { roughness: 0.28 }), 20));
  };

  // 사자: yarn mane, several rows deep, plus fur brows. One merged mesh of thin twisted tubes.
  BUILD.saja = (g) => {
    const half = [[0, 0.425], [0.12, 0.415], [0.21, 0.385], [0.30, 0.335], [0.40, 0.27], [0.455, 0.10], [0.485, -0.05], [0.49, -0.18], [0.465, -0.30], [0.42, -0.42], [0.34, -0.52], [0.24, -0.59], [0.12, -0.635], [0, -0.65]];
    const c = curveOf(half.map((p) => [p[0], p[1], 0])), C = { w: '#e6dccb', b: '#23409a', r: '#b01a26', y: '#d39a1e', g: '#0a6450' };
    // colour bands by where the strand starts (height on the sides, x along the top and the bottom)
    const colour = (x, y, s) => {
      if (y > 0.36) return x < 0.055 ? ['y', 'r', 'g', 'y', 'g'][Math.floor(rand() * 5)] : rand() < 0.02 ? 'r' : 'w';
      if (y < -0.60 || x < 0.17 && y < 0) { const q = s * x; return q < -0.115 ? 'w' : q < -0.03 ? 'r' : q < 0.03 ? 'y' : q < 0.065 ? (rand() < 0.5 ? 'g' : 'y') : q < 0.125 ? 'g' : q < 0.15 ? 'b' : 'w'; }
      if (y > 0.055 && y < 0.115) return 'b'; if (y > -0.01 && y <= 0.055) return 'r'; if (y > -0.065 && y <= -0.01) return 'y';
      if (y > -0.415 && y < -0.335) return 'r'; if (y > -0.455 && y <= -0.415) return s > 0 ? 'b' : 'g'; if (y > -0.485 && y <= -0.455) return s > 0 ? 'g' : (rand() < 0.4 ? 'b' : 'g'); if (y > -0.52 && y <= -0.485) return 'y';
      return 'w';
    };
    const rgb = {}; Object.keys(C).forEach((k) => { rgb[k] = srgbColor(C[k]); });
    const reach = [[-0.66, 0.245], [-0.58, 0.25], [-0.45, 0.225], [-0.3, 0.24], [-0.1, 0.255], [0.1, 0.24], [0.25, 0.225], [0.36, 0.27], [0.43, 0.255]];
    const pos = [], nor = [], col = [], idx = [], SEG = 11, SIDES = 5, R = 0.0076, v = P3(0, 0, 0);
    const strand = (p, key, r) => {
      const o = pos.length / 3, k0 = rgb[key], tone = 0.86 + 0.2 * rand(), ph = rand() * 6;
      const cv = curveOf(p), pt = [], tg = []; for (let i = 0; i <= SEG; i++) { pt.push(cv.getPoint(i / SEG)); tg.push(cv.getTangent(i / SEG)); }
      for (let i = 0; i <= SEG; i++) {
        const t = tg[i], a = P3(0, 0, 1).cross(t).normalize(), b = P3(0, 0, 0).crossVectors(t, a), rr = r * (i === SEG ? 0.55 : 1);
        for (let j = 0; j < SIDES; j++) {
          const w = j / SIDES * Math.PI * 2; v.copy(a).multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w));
          pos.push(pt[i].x + v.x * rr, pt[i].y + v.y * rr, pt[i].z + v.z * rr); nor.push(v.x, v.y, v.z);
          const s = tone * (0.80 + 0.24 * Math.sin(w + i * 2.1 + ph)) * mix(0.72, 1.06, i / SEG); col.push(k0.r * s, k0.g * s, k0.b * s);
          if (i) { const n = (j + 1) % SIDES, q = o + (i - 1) * SIDES; idx.push(q + j, q + n, q + SIDES + j, q + n, q + SIDES + n, q + SIDES + j); }
        }
      }
    };
    const N = 150, rows = [[0.360, 1.0, 0], [0.325, 1.04, 0.33], [0.285, 1.06, 0.66], [0.245, 0.98, 0.15]];
    [-1, 1].forEach((s) => rows.forEach(([z, k, shift], row) => {
      for (let i = 0; i < N; i++) {
        const t = clamp01((i + shift + 0.25 * rand()) / N), p = c.getPointAt(t), q = c.getTangentAt(t), nx = -q.y, ny = q.x, x = p.x, y = p.y;
        const L = along(reach, y) * k * (0.88 + 0.2 * rand()), droop = (y > 0.3 ? 0.22 : y > -0.45 ? 0.80 : 0.2) + 0.1 * rand(), jx = 0.05 * (rand() - 0.5), jy = 0.05 * (rand() - 0.5), bow = 0.03 + 0.04 * rand(), wv = 0.034 * (rand() - 0.5), wv2 = 0.05 * (rand() - 0.5);
        const out = y > 0.36 ? 0.5 * x / 0.2 : 0; // the top parts to both sides
        const dx = nx + out, dl = Math.hypot(dx, ny), ux = dx / dl, uy = ny / dl, at = (f, dz) => [s * (x - nx * 0.02 + ux * L * f + jx * f * f), y - ny * 0.02 + uy * L * f * (1 - 0.1 * f) - droop * L * f * f + jy * f * f, dz];
        // yarn never lies straight: two sideways bends per strand
        const side = (q2, k2) => { q2[0] += s * -uy * k2; q2[1] += ux * k2; return q2; };
        const lk = Math.sin(t * 95 + row * 1.7) * 0.024, curl = 0.003 + 0.004 * rand(), cp = rand() * 6.28, kink = (f) => curl * Math.sin(f * 11 + cp); // locks sway together, every strand keeps the crimp of unravelled yarn
        strand([at(0, z), side(at(0.18, z + bow * 0.8), wv * 0.5 + kink(0.18)), side(at(0.36, z + bow), wv + lk * 0.6 + kink(0.36)), side(at(0.54, z + bow), wv * 0.4 + wv2 * 0.6 + lk + kink(0.54)), side(at(0.72, z + bow * 0.7), wv2 + lk * 0.8 + kink(0.72)), side(at(0.88, z + bow * 0.3), wv2 * 0.6 + kink(0.88)), at(1, z - 0.01 - 0.02 * rand())], colour(x, y, s), R);
      }
    }));
    // the little top knot of coloured yarn
    for (let i = 0; i < 11; i++) { const a = (rand() * Math.PI - Math.PI / 2) * 1.1, l = 0.05 + 0.05 * rand(), x = (rand() - 0.5) * 0.06; strand([[x * 0.3, 0.47, 0.36], [x + Math.sin(a) * l * 0.5, 0.56, 0.40], [x + Math.sin(a) * l * 0.8, 0.60 + 0.03 * Math.cos(a), 0.40], [x + Math.sin(a) * l * 1.1, 0.585 + 0.04 * Math.cos(a), 0.38]], ['g', 'g', 'y', 'r', 'g'][i % 5], R); }
    const cord = []; [-1, 1].forEach((s) => { const e = []; for (let i = 0; i <= 40; i++) { const t = i / 40, p = c.getPointAt(t), q = c.getTangentAt(t); e.push([s * (p.x - q.y * 0.004), p.y + q.x * 0.004, 0.352]); } cord.push(tube(e, 0.0075, { seg: 160, sides: 6, twist: 150, color: () => rgb.w })); });
    add(g, geo(pos, { normal: nor, color: col, index: idx }), new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true }, FINISH.cloth)), 'mane');
    add(g, merge(cord), new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true }, FINISH.cloth)));
  };

  // ---------- assembly ----------
  function assemble(g, id, head, colorMap, normalMap) {
    const mats = {};
    const matFor = (key) => {
      if (mats[key]) return mats[key];
      const d = head.mats[key], base = { map: colorMap, roughness: d.rough, metalness: d.metal, envMapIntensity: d.env };
      const k = d.tint || 1;
      return (mats[key] = {
        front: new THREE.MeshStandardMaterial(Object.assign({ normalMap, normalMapType: THREE.ObjectSpaceNormalMap, color: new THREE.Color(k, k, k) }, base)),
        side: (l) => { // walls take the part's edge colour (stretching the painted edge down the wall made streaks)
          const c = srgbColor(l.name === 'band' ? '#2c2627' : l.side); c.multiplyScalar(k * 0.85);
          return new THREE.MeshStandardMaterial(Object.assign({}, base, { color: c, side: THREE.DoubleSide, map: null }));
        }
      });
    };
    head.layers.forEach((l) => {
      const { front, side } = partGeometries(l, head.window), m = matFor(l.mat);
      add(g, front, m.front, l.name); add(g, side, m.side(l), `${l.name}-side`);
    });
    // Eye holes: unlit black discs lying on the surface (old: a shaded pit in the relief, which showed grey rings)
    (head.pits || []).forEach(([x, y, z, r, nx, ny, nz]) => {
      const m = add(g, new THREE.CircleGeometry(r, 40), new THREE.MeshBasicMaterial({ color: 0x050404 }), 'eye-hole');
      m.position.set(x, y, z); m.quaternion.setFromUnitVectors(P3(0, 0, 1), P3(nx, ny, nz).normalize());
    });
    seed = 11;
    if (BUILD[id]) BUILD[id](g, head);
  }

  // returns the group at once; the model fills in when its files have arrived (userData.ready resolves true / false)
  window.buildBongsanMask = function buildBongsanMask(spec) {
    const g = new THREE.Group();
    g.userData.bongsanMask = spec.id;
    g.userData.ready = Promise.all([fetchMask(spec.id), loadTexture(`${ASSET}${spec.id}-c.jpg`), loadTexture(`${ASSET}${spec.id}-n.jpg`)])
      .then(([buf, colorMap, normalMap]) => {
        if (!g.parent) { colorMap.dispose(); normalMap.dispose(); return false; } // taken off while loading
        colorMap.encoding = THREE.sRGBEncoding;
        [colorMap, normalMap].forEach((t) => { t.anisotropy = 4; });
        assemble(g, spec.id, readParts(buf), colorMap, normalMap);
        g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
        g.userData.pkReady = true;
        return true;
      }).catch((e) => { console.warn('bongsan mask', spec.id, e); return false; });
    return g;
  };
})();
