// Kabuki / Noh masks (가부키 가면): eight face-and-headdress models built from the user's reference photos.
//
// Same method as peking-masks.js: the painted face (and flat relief parts) of each mask is baked offline from measurements of the
// photo and shipped as assets/kabuki/<id>.bin + colour atlas + object-space normal atlas. Everything that stands free of the face
// (hair, hats, ropes, bows, horns, flowers, the lion mane) is swept or lofted here, from positions measured on the photo and stored
// in the .bin header, so those parts are solid from every side. Depth and backs are interpretation: the photos show one view only.
(function () {
  const ASSET = 'assets/kabuki/';
  const KIT = window.MaskKit; // readParts / partGeometries / loadTexture, shared with the other opera masks (peking-masks.js)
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
  window.preloadKabukiMasks = (ids, still) => KIT.preload(ASSET, ids, fetchMask, still);
  const KINDS = {
    hair: { roughness: 0.46, metalness: 0, envMapIntensity: 0.6 },
    lacquer: { roughness: 0.4, metalness: 0.04, envMapIntensity: 0.6 },
    leather: { roughness: 0.46, metalness: 0.02, envMapIntensity: 0.55 }, // crinkled hat lacquer, relief in addLoft
    metal: { roughness: 0.3, metalness: 0.8, envMapIntensity: 1.15 },
    cloth: { roughness: 0.8, metalness: 0, envMapIntensity: 0.35 },
    clay: { roughness: 0.55, metalness: 0, envMapIntensity: 0.45 },
    skin: { roughness: 0.46, metalness: 0, envMapIntensity: 0.45 },
    paper: { roughness: 0.85, metalness: 0, envMapIntensity: 0.35, side: 2 }
  };
  const UP = [0, 1, 0], FRONT = [0, 0, 1];
  const lerp = (a, b, t) => a + (b - a) * t;
  const col = (c) => (c && c.isColor ? c : srgbColor(c));
  // value of a list at control-point position u (0 … n-1), smooth between points
  function along(list, u) {
    if (!Array.isArray(list)) return list;
    const i = Math.min(list.length - 2, Math.max(0, Math.floor(u))), t = Math.min(1, u - i);
    if (list.length === 1) return list[0];
    const a = list[Math.max(0, i - 1)], b = list[i], c = list[i + 1], d = list[Math.min(list.length - 1, i + 2)];
    const v = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    return Math.max(Math.min(b, c) * 0.94, Math.min(Math.max(b, c) * 1.06, v));
  }

  // All free parts are merged into one mesh per material kind.
  function Builder() { this.kinds = {}; }
  Builder.prototype.push = function push(kind, pos, colors, idx, normals) {
    const k = this.kinds[kind] || (this.kinds[kind] = { pos: [], nor: [], col: [], idx: [] }), o = k.pos.length / 3;
    let nor = normals;
    if (!nor) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      nor = g.attributes.normal.array; g.dispose();
    }
    for (let i = 0; i < pos.length; i++) { k.pos.push(pos[i]); k.nor.push(nor[i]); k.col.push(colors[i]); }
    for (let i = 0; i < idx.length; i++) k.idx.push(idx[i] + o);
  };
  Builder.prototype.geometry = function geometry(kind, geo, hex, matrix) { // a three.js geometry in one colour
    const g = geo, c = col(hex), n = g.attributes.position.count, colors = [], idx = [];
    if (matrix) g.applyMatrix4(matrix);
    for (let i = 0; i < n; i++) colors.push(c.r, c.g, c.b);
    if (g.index) idx.push(...g.index.array); else for (let i = 0; i < n; i++) idx.push(i);
    this.push(kind, Array.from(g.attributes.position.array), colors, idx, g.attributes.normal.array);
    g.dispose();
  };
  Builder.prototype.finish = function finish(root) {
    Object.keys(this.kinds).forEach((key) => {
      const k = this.kinds[key], g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(k.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(k.nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(k.col, 3));
      g.setIndex(k.idx);
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true }, KINDS[key])));
      m.name = `parts-${key}`;
      root.add(m);
    });
  };
  // rings of equal length → closed skin; ends are closed by a fan
  function skin(B, kind, rings, colors, capA, capB) {
    const pos = [], cs = [], idx = [], M = rings[0].length;
    rings.forEach((ring, i) => ring.forEach((p, j) => { pos.push(p[0], p[1], p[2]); cs.push(...colors[i][j]); }));
    for (let i = 1; i < rings.length; i++) {
      for (let j = 0; j < M; j++) {
        const a = (i - 1) * M + j, b = (i - 1) * M + (j + 1) % M;
        idx.push(a, b, a + M, b, b + M, a + M);
      }
    }
    [[0, capA, 1], [rings.length - 1, capB, 0]].forEach(([i, on, flip]) => {
      if (!on) return;
      const o = pos.length / 3, c = [0, 0, 0];
      rings[i].forEach((p, j) => { pos.push(p[0], p[1], p[2]); cs.push(...colors[i][j]); for (let k = 0; k < 3; k++) c[k] += p[k] / M; });
      pos.push(...c); cs.push(...colors[i][0]);
      for (let j = 0; j < M; j++) { const a = o + j, b = o + (j + 1) % M; if (flip) idx.push(o + M, b, a); else idx.push(o + M, a, b); }
    });
    B.push(kind, pos, cs, idx);
  }

  // Swept body: half-widths w (sideways) and t (towards n) along path p; g grooves of depth gd run its length.
  function addSweep(B, s) {
    const pts = s.p.map((p) => new THREE.Vector3(p[0], p[1], p[2])), last = pts.length - 1;
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), N = s.seg || last * 7, M = s.m2 || (s.g ? Math.max(20, s.g * 4) : 14);
    const c0 = col(s.c), c1 = col(s.c2 || s.c), e = 2 / (s.sq || 2.2), rings = [], colors = [];
    const T = new THREE.Vector3(), S = new THREE.Vector3(), O = new THREE.Vector3(), P = new THREE.Vector3(), lights = s.lift || 0;
    const nAt = (u) => { if (!Array.isArray((s.n || FRONT)[0])) return s.n || FRONT; const i = Math.min(last - 1, Math.floor(u)), f = u - i; return s.n[i].map((v, k) => lerp(v, s.n[i + 1][k], f)); };
    const ring = (u, shift, scale) => {
      curve.getPoint(u / last, P); curve.getTangent(Math.min(0.9999, Math.max(0.0001, u / last)), T);
      if (s.wd) { S.set(...s.wd).addScaledVector(T, -S.dot(T)).normalize(); O.crossVectors(T, S); } // ribbon with a fixed width direction
      else { O.set(...nAt(u)).addScaledVector(T, -O.dot(T)).normalize(); S.crossVectors(O, T).normalize(); }
      const w = along(s.w, u) * scale, t = along(s.t, u) * scale, r = [], cs = [], k = u / last;
      for (let j = 0; j < M; j++) {
        const a = j / M * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        const gr = s.g ? 0.5 + 0.5 * Math.cos(a * s.g + (s.ph || 0) + (s.wob || 0) * Math.sin(a * 2 + 1)) : 0, q = 1 - (s.gd || 0) * gr;
        const x = Math.sign(ca) * Math.pow(Math.abs(ca), e) * w * q, z = Math.sign(sa) * Math.pow(Math.abs(sa), e) * t * q;
        r.push([P.x + S.x * x + O.x * z + T.x * shift, P.y + S.y * x + O.y * z + T.y * shift, P.z + S.z * x + O.z * z + T.z * shift]);
        const sh = (1 - (s.gc === undefined ? 0.35 : s.gc) * gr * (s.g ? 1 : 0)) * (1 + lights * Math.sin(Math.PI * k));
        cs.push([lerp(c0.r, c1.r, k) * sh, lerp(c0.g, c1.g, k) * sh, lerp(c0.b, c1.b, k) * sh]);
      }
      rings.push(r); colors.push(cs);
    };
    // rounded ends: three shrinking rings (s.r0 / s.r1 = rounding length)
    const cap = (u, len, dir) => [0.98, 0.8, 0.5, 0.15].forEach((q) => { const a = q * Math.PI / 2; ring(u, dir * len * Math.sin(a), Math.max(0.05, Math.cos(a))); });
    const r0 = s.r0 === undefined ? Math.min(along(s.w, 0), along(s.t, 0)) * 0.6 : s.r0, r1 = s.r1 === undefined ? Math.min(along(s.w, last), along(s.t, last)) * 0.6 : s.r1;
    if (r0 > 0) cap(0, r0, -1);
    for (let i = 0; i <= N; i++) ring(i / N * last, 0, 1);
    if (r1 > 0) { const n = rings.length; cap(last, r1, 1); const tail = rings.splice(n).reverse(), tc = colors.splice(n).reverse(); rings.push(...tail); colors.push(...tc); }
    skin(B, s.k || 'hair', rings, colors, true, true);
    if (s.rim) [0, M / 2].forEach((j) => { // raised edge along both sides
      const a = rings.map((r) => new THREE.Vector3(...r[j])), b = rings.map((r) => new THREE.Vector3(...r[(j + M / 2) % M]));
      strand(B, s.k || 'hair', a, a.map((p, i) => p.clone().sub(b[i]).normalize()), s.rim, s.c, 8);
    });
  }

  // tube through given centres with an outward direction per point
  function strand(B, kind, centres, outs, r, hex, M) {
    const rings = [], colors = [], c = col(hex), T = new THREE.Vector3(), O = new THREE.Vector3(), S = new THREE.Vector3(), n = centres.length;
    for (let i = 0; i < n; i++) {
      T.subVectors(centres[Math.min(n - 1, i + 1)], centres[Math.max(0, i - 1)]).normalize();
      O.copy(outs[i]).addScaledVector(T, -outs[i].dot(T)).normalize(); S.crossVectors(O, T);
      const rr = Array.isArray(r) ? r[i] : r, a = [], cs = [];
      for (let j = 0; j < M; j++) {
        const t = j / M * Math.PI * 2, x = Math.cos(t) * rr, z = Math.sin(t) * rr, sh = 0.66 + 0.34 * (0.5 + 0.5 * Math.sin(t)); // inner side of a strand sits in the crease
        a.push([centres[i].x + S.x * x + O.x * z, centres[i].y + S.y * x + O.y * z, centres[i].z + S.z * x + O.z * z]);
        cs.push([c.r * sh, c.g * sh, c.b * sh]);
      }
      rings.push(a); colors.push(cs);
    }
    skin(B, kind, rings, colors, true, true);
  }
  // Twisted cord: k strands around path p; pitch = length of one full turn. b = 3-strand flat braid instead.
  function addRope(B, s) {
    const curve = new THREE.CatmullRomCurve3(s.p.map((p) => new THREE.Vector3(p[0], p[1], p[2])), !!s.closed, 'centripetal');
    const L = curve.getLength(), k = s.s || 3, turns = Math.max(1, Math.round(L / s.pitch)), N = Math.max(8, Math.round(turns * (s.q || 7)));
    curve.arcLengthDivisions = Math.max(200, N);  curve.updateArcLengths();
    const fr = curve.computeFrenetFrames(N, !!s.closed), P = [];
    for (let i = 0; i <= N; i++) P.push(curve.getPointAt(i / N));
    const colors = Array.isArray(s.c) ? s.c : [s.c];
    for (let j = 0; j < k; j++) {
      const c = [], o = [], rs = [];
      for (let i = 0; i <= N; i++) {
        const a = i / N * turns * Math.PI * 2 + j / k * Math.PI * 2, end = s.taper ? Math.min(1, 0.55 + 12 * Math.min(i / N, 1 - i / N)) : 1, n = fr.normals[i], b = fr.binormals[i];
        if (s.b) { // braid lies flat against s.n
          const O = new THREE.Vector3(...(s.n || FRONT)); O.addScaledVector(fr.tangents[i], -O.dot(fr.tangents[i])).normalize();
          const S = new THREE.Vector3().crossVectors(fr.tangents[i], O);
          c.push(P[i].clone().addScaledVector(S, Math.sin(a) * s.r * 0.62).addScaledVector(O, Math.sin(a * 2) * s.r * 0.36)); o.push(O); rs.push(s.r * 0.46);
        } else {
          const O = n.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a)), f = k === 2 ? 0.56 : 0.54;
          c.push(P[i].clone().addScaledVector(O, s.r * (1 - f) * end)); o.push(O); rs.push(s.r * f * end);
        }
      }
      strand(B, s.k || 'cloth', c, o, rs, colors[j % colors.length], s.m2 || 7);
    }
  }

  // Lofted body: horizontal sections [y, rx, rz, cx, cz, squareness]; ribs of depth gd run up its side.
  // Creases of old lacquered paper: folded sine bands crossing at odd angles, 0..1 (periodic in a)
  const crinkle = (a, y) => 0.5 * Math.pow(1 - Math.abs(Math.sin(a * 5 + y * 43 + 1.7 * Math.sin(a * 3 - y * 31))), 3) + 0.5 * Math.pow(1 - Math.abs(Math.sin(a * 4 - y * 61 + 1.9 * Math.sin(a * 7 + y * 23))), 3);
  function addLoft(B, s) {
    const last = s.s.length - 1, N = s.seg || last * 5, M = s.m2 || (s.g ? s.g * 4 : 44), c = col(s.c), c2 = col(s.c2 || s.c), rings = [], colors = [];
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(s.rot || [0, 0, 0]))).setPosition(...(s.at || [0, 0, 0])), v = new THREE.Vector3();
    const get = (i, u) => (s.hard ? lerp(s.s[Math.min(last, Math.floor(u))][i] || 0, s.s[Math.min(last, Math.floor(u) + 1)][i] || 0, u % 1) : along(s.s.map((q) => q[i] || 0), u));
    for (let i = 0; i <= N; i++) {
      const u = i / N * last, e = 2 / (get(5, u) || 2), r = [], cs = [], env = s.g ? Math.sin(Math.PI * Math.min(1, Math.max(0, u / last))) : 0;
      for (let j = 0; j < M; j++) {
        const a = -j / M * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), raw = s.g ? 0.5 + 0.5 * Math.cos(a * s.g + (s.ph || 0) + (s.wob || 0) * (Math.sin(a * 2 + 1) + 0.6 * Math.sin(a * 5 + 2))) : 0;
        const gr = Math.pow(raw, 3), q = 1 - (s.gd || 0) * gr * (0.35 + 0.65 * env) - (s.k === 'leather' ? 0.011 * crinkle(a, get(0, u)) : 0), k = u / last, sh = 1 - (s.gc === undefined ? 0.35 : s.gc) * gr;
        v.set((get(3, u) || 0) + Math.sign(ca) * Math.pow(Math.abs(ca), e) * get(1, u) * q, s.s[0][0] === undefined ? 0 : get(0, u), (get(4, u) || 0) + Math.sign(sa) * Math.pow(Math.abs(sa), e) * get(2, u) * q).applyMatrix4(m);
        r.push([v.x, v.y, v.z]); cs.push([lerp(c.r, c2.r, k) * sh, lerp(c.g, c2.g, k) * sh, lerp(c.b, c2.b, k) * sh]);
      }
      rings.push(r); colors.push(cs);
    }
    if (s.s[last][0] < s.s[0][0]) { rings.reverse(); colors.reverse(); } // listed top-down
    skin(B, s.k || 'lacquer', rings, colors, true, true);
  }
  const place = (s) => new THREE.Matrix4().compose(new THREE.Vector3(...(s.at || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(s.rot || [0, 0, 0]))), new THREE.Vector3(1, 1, 1).multiplyScalar(s.sc || 1));
  function shapeOf(poly, curved) {
    const v = poly.map((p) => new THREE.Vector2(p[0], p[1])), sh = new THREE.Shape();
    if (curved) sh.setFromPoints(new THREE.SplineCurve(v.concat([v[0]])).getPoints(poly.length * curved).slice(0, -1)); else sh.setFromPoints(v);
    return sh;
  }
  // Flat cut-out with rounded edges: outline poly (and holes), thickness d, bevel b; bend = curvature towards the back over x
  function addPlate(B, s) {
    const sh = shapeOf(s.poly, s.sm); (s.holes || []).forEach((h) => sh.holes.push(shapeOf(h, s.sm)));
    const b = s.b === undefined ? s.d * 0.4 : s.b;
    const g = new THREE.ExtrudeGeometry(sh, { depth: s.d, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b * 0.8, bevelOffset: -b * 0.8, bevelSegments: 3, curveSegments: 6 });
    g.translate(0, 0, -s.d / 2);
    if (s.bend) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - s.bend * p.getX(i) * p.getX(i)); g.computeVertexNormals(); }
    B.geometry(s.k || 'metal', g, s.c, place(s));
  }
  // Flat-faced body: list of planar polygons
  function addFacets(B, s) {
    const c = col(s.c), pos = [], cs = [], idx = [];
    s.f.forEach((f) => { const o = pos.length / 3; f.forEach((p) => { pos.push(...p); cs.push(c.r, c.g, c.b); }); for (let i = 2; i < f.length; i++) idx.push(o, o + i - 1, o + i); });
    B.push(s.k || 'lacquer', pos, cs, idx);
  }
  function addBall(B, s) { // [x, y, z, r, colour, kind, sy]
    const g = new THREE.SphereGeometry(s[3], s[3] > 0.02 ? 24 : 8, s[3] > 0.02 ? 16 : 6);
    if (s[6]) g.scale(1, s[6], 1);
    B.geometry(s[5] || 'metal', g, s[4], new THREE.Matrix4().makeTranslation(s[0], s[1], s[2]));
  }
  function addRing(B, s) { // { at, rot, r, t }
    B.geometry(s.k || 'metal', new THREE.TorusGeometry(s.r, s.t, s.t > 0.004 ? 10 : 5, s.r > 0.02 ? 28 : 10), s.c, place(s));
  }
  // Cloth tassel: knob, bound neck, fringe of cords; at = top centre, h = full height, r = fringe radius at the bottom
  function addTassel(B, s) {
    const [x, y, z] = s.at, h = s.h, r = s.r, nk = s.neck || 0.72, dark = col(s.c).clone().multiplyScalar(0.7);
    const top = s.knob === undefined ? 0.26 : s.knob;
    addLoft(B, { at: [x, y, z], k: 'cloth', c: s.c, g: 14, gd: 0.07, gc: 0.25, s: [[0, r * 0.12, r * 0.12], [-h * top * 0.12, r * nk * 0.8, r * nk * 0.8], [-h * top * 0.5, r * nk, r * nk], [-h * top * 0.92, r * nk * 0.76, r * nk * 0.76]] });
    [0, 1, 2].forEach((i) => addRing(B, { at: [x, y - h * top * (0.9 + i * 0.1) - i * r * 0.05, z], rot: [Math.PI / 2, 0, 0], r: r * nk * 0.74, t: r * 0.13, c: s.c, k: 'cloth' }));
    const y0 = y - h * top * 1.02, H = h * (1 - top * 1.02), n = 17;
    addLoft(B, { at: [x, y0, z], k: 'cloth', c: dark, s: [[0, r * nk * 0.6, r * nk * 0.6], [-H * 0.5, r * 0.72, r * 0.72], [-H * 0.96, r * 0.8, r * 0.8]] });
    for (let i = 0; i < n; i++) { // cords
      const a = i / n * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), l = H * (0.97 + 0.03 * Math.sin(i * 5.1));
      addSweep(B, { k: 'cloth', c: s.c, m2: 6, seg: 5, n: [ca, 0, sa], p: [[x + ca * r * nk * 0.62, y0, z + sa * r * nk * 0.62], [x + ca * r * nk * 0.98, y0 - H * 0.22, z + sa * r * nk * 0.98], [x + ca * r * 0.92, y0 - H * 0.6, z + sa * r * 0.92], [x + ca * r * (0.96 + 0.05 * Math.sin(i * 3.3)), y0 - l, z + sa * r * 0.96]], w: r * 0.19, t: r * 0.15, r0: 0 });
    }
  }
  // Bell (鈴): two pressed halves with a double seam, slit and holes
  function addBell(B, s) {
    const [x, y, z] = s.at, r = s.r, tilt = s.tilt || 0, m = new THREE.Matrix4().makeRotationZ(tilt).setPosition(x, y, z), at = (px, py, pz) => new THREE.Vector3(px, py, pz).applyMatrix4(m).toArray();
    B.geometry('metal', new THREE.SphereGeometry(r, 32, 24), s.c, m);
    [-1, 1].forEach((k) => addRing(B, { at: at(0, k * r * 0.045, 0), rot: [Math.PI / 2, tilt, 0], r: r * 1.0, t: r * 0.05, c: s.c }));
    addSweep(B, { k: 'lacquer', c: '#17100a', p: [-0.38, -0.62, -0.86].map((q) => at(0, q * r, Math.sqrt(1 - q * q) * r * 0.985)), w: r * 0.055, t: r * 0.03, n: [0, -0.5, 0.8] });
    addBall(B, [...at(0, -0.36 * r, Math.sqrt(1 - 0.1296) * r * 0.93), r * 0.15, '#17100a', 'lacquer']);
    addRing(B, { at: at(0, r * 1.12, 0), rot: [0, 0.35, 0], r: r * 0.24, t: r * 0.06, c: s.c });
  }
  // Cherry blossom: five notched petals that cup forward, gold stamens
  function addFlower(B, s) {
    const M4 = place(s), r = s.r, petal = [[0, 0.06], [0.16, 0.18], [0.36, 0.48], [0.37, 0.74], [0.22, 0.95], [0.08, 0.99], [0, 0.86], [-0.08, 0.99], [-0.22, 0.95], [-0.37, 0.74], [-0.36, 0.48], [-0.16, 0.18]].map((p) => [p[0] * r * 1.02, p[1] * r]);
    const base = col(s.c), deep = col(s.c2);
    for (let i = 0; i < 5; i++) {
      const g = new THREE.ExtrudeGeometry(shapeOf(petal, 2), { depth: r * 0.05, bevelEnabled: true, bevelThickness: r * 0.045, bevelSize: r * 0.05, bevelOffset: -r * 0.03, bevelSegments: 1 });
      const p = g.attributes.position, colors = [], idx = [], rot = new THREE.Matrix4().makeRotationZ(i * Math.PI * 0.4);
      for (let q = 0; q < p.count; q++) {
        const x = p.getX(q) / r, y = p.getY(q) / r, t = Math.min(1, Math.max(0, (y - 0.12) / 0.6)), v = Math.min(1, 0.35 + t);
        p.setZ(q, p.getZ(q) + r * (0.16 * y * y + 0.5 * x * x * (1 - y * 0.4) + i % 2 * 0.03));
        colors.push(lerp(deep.r, base.r, t) * lerp(0.94, 1, v), lerp(deep.g, base.g, t), lerp(deep.b, base.b, t)); idx.push(q);
      }
      g.computeVertexNormals(); g.applyMatrix4(rot); g.applyMatrix4(M4);
      B.push('clay', Array.from(g.attributes.position.array), colors, idx, g.attributes.normal.array); g.dispose();
    }
    const at = (x, y, z) => new THREE.Vector3(x * r, y * r, z * r).applyMatrix4(M4).toArray();
    addBall(B, [...at(0, 0, 0.14), r * 0.13, '#d9ab3f']);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2 + 0.3, q = i % 2 ? 0.46 : 0.34, ca = Math.cos(a), sa = Math.sin(a);
      addSweep(B, { k: 'metal', c: '#d9ab3f', m2: 5, seg: 2, r0: 0, r1: 0, p: [at(0, 0, 0.12), at(ca * q * 0.5, sa * q * 0.5, 0.2), at(ca * q, sa * q, 0.22)], w: r * 0.026, t: r * 0.026 });
      addBall(B, [...at(ca * q, sa * q, 0.23), r * 0.062, '#d3a640']);
    }
  }

  function assemble(g, head, colorMap, normalMap) {
    const mats = {};
    const matFor = (key) => {
      if (mats[key]) return mats[key];
      const d = head.mats[key], base = { map: colorMap, roughness: d.rough, metalness: d.metal, envMapIntensity: d.env };
      if (d.tint) base.color = new THREE.Color(d.tint, d.tint, d.tint);
      return (mats[key] = {
        front: new THREE.MeshStandardMaterial(Object.assign({ normalMap, normalMapType: THREE.ObjectSpaceNormalMap }, base)),
        side: new THREE.MeshStandardMaterial({ color: srgbColor(d.side), roughness: Math.min(1, d.rough + 0.1), metalness: d.metal, envMapIntensity: d.env, side: THREE.DoubleSide })
      });
    };
    head.layers.forEach((l) => {
      const { front, side } = KIT.partGeometries(l, head.window), m = matFor(l.mat);
      const a = new THREE.Mesh(front, m.front), b = new THREE.Mesh(side, m.side);
      a.name = l.name; b.name = `${l.name}-side`;
      g.add(a, b);
    });
    const B = new Builder(), each = (key, fn) => (head[key] || []).forEach((s) => fn(B, s));
    each('sweeps', addSweep); each('ropes', addRope); each('lofts', addLoft); each('plates', addPlate); each('facets', addFacets); each('balls', addBall);
    each('rings', addRing); each('tassels', addTassel); each('bells', addBell); each('flowers', addFlower);
    B.finish(g);
  }

  // returns the group at once; the model fills in when its files have arrived (userData.ready resolves true / false)
  window.buildKabukiMask = function buildKabukiMask(spec) {
    const g = new THREE.Group();
    g.userData.kabukiMask = spec.id;
    g.userData.ready = Promise.all([fetchMask(spec.id), KIT.loadTexture(`${ASSET}${spec.id}-c.jpg`), KIT.loadTexture(`${ASSET}${spec.id}-n.jpg`)])
      .then(([buf, colorMap, normalMap]) => {
        if (!g.parent) { colorMap.dispose(); normalMap.dispose(); return false; } // taken off while loading
        colorMap.encoding = THREE.sRGBEncoding;
        [colorMap, normalMap].forEach((t) => { t.anisotropy = 4; });
        assemble(g, KIT.readParts(buf), colorMap, normalMap);
        g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
        g.userData.pkReady = true;
        return true;
      }).catch((e) => { console.warn('kabuki mask', spec.id, e); return false; });
    return g;
  };
})();
