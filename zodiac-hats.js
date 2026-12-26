// Zodiac hats, crafted version (user 12-25: "전반적으로 좀 더 실감나게 … 귀여운 느낌이 들면서도 정교하게 잘 만들었다 느낌으로").
// index.html ZODIAC_DEFS keeps the hood, its painted pattern and the tails; this file adds what is laid on the hood:
//   coat      real short fur, overlapping scales or feathers (one instanced mesh each, coloured from the painted pattern)
//   features  the animal's face, ears and horns, sculpted in layers
// Old: a smooth painted hood with small flat dots for a face; it read as a paper cut-out next to the renewed costumes.
// Own designs. The sheep keeps its plain fleece without any pattern (user decision), and no gold band runs along the front edge.
const ZODIAC_HATS = (() => {
  const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);
  const mix = (a, b, t) => a + (b - a) * t;
  const INK = '#1b1411', THREAD = '#4a2a22';

  // ---------- coat ----------
  // reads the hood's painted colour at one vertex, by the same rule as its shader (front | back | side cells of one atlas)
  function painter(hood) {
    const G = hood.geometry, uv = G.attributes.uv, n = G.attributes.aTop ? 4 : 3, img = hood.material.map.image;
    const w = 480, h = Math.max(2, Math.round(w * img.height / img.width)), c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, w, h);
    const light = ((c0) => (c0 ? (ids, w3) => ids.reduce((v, i, k) => v + c0.getX(i) * w3[k], 0) : () => 1))(G.attributes.color); // the hood's own soft shading, else the coat glows on the shaded back
    const px = ctx.getImageData(0, 0, w, h).data, A = G.attributes;
    const cell = (i) => { const side = A.aSide.getX(i) > 0.5; return side ? [2, A.aSideU.getX(i), A.aSideV ? A.aSideV.getX(i) : uv.getY(i)] : [A.aFront.getX(i) > 0.5 ? 0 : 1, uv.getX(i), uv.getY(i)]; };
    return (ids, w3, out) => { // blended inside a triangle, so that a stripe keeps a clean edge; a triangle that spans two cells takes its nearest corner
      const q = ids.map(cell), near = w3.indexOf(Math.max(...w3)), one = q.every((e) => e[0] === q[0][0]);
      const mid = (k) => (one ? q[0][k] * w3[0] + q[1][k] * w3[1] + q[2][k] * w3[2] : q[near][k]), u = (mid(1) + q[near][0]) / n, v = mid(2);
      const k = (Math.min(h - 1, Math.max(0, Math.floor((1 - v) * h))) * w + Math.min(w - 1, Math.max(0, Math.floor(u * w)))) * 4;
      return out.setRGB(px[k] / 255, px[k + 1] / 255, px[k + 2] / 255).convertSRGBToLinear().multiplyScalar(light(ids, w3));
    };
  }
  // one bent blade of fur, 1 long: both faces share the surface normal, so the coat is lit like the hood under it
  let bladeGeo = null;
  function blade() {
    if (bladeGeo) return bladeGeo;
    const P = [[-0.5, 0, 0], [0.5, 0, 0], [-0.36, 0.55, 0.1], [0.36, 0.55, 0.1], [0, 1, 0.34]], F = [0, 1, 2, 2, 1, 3, 2, 3, 4], g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map(() => [0, 0.35, 0.94]).flat(), 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute([0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.96, 0.96, 0.96, 0.96, 0.96, 0.96, 1.08, 1.08, 1.08], 3));
    g.setIndex(F.concat(F.slice().reverse()));
    return (bladeGeo = g);
  }
  // Collects tufts and lays them down as one draw call.
  function coat(g) {
    const list = [], bare = [];
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3(), col = new THREE.Color();
    return {
      // the face parts sit on short-shorn ground: no fur grows through an eye or a mouth
      clear(x, y, rx, ry) { bare.push([x, y, rx, ry]); },
      // tufts scattered over a mesh by area. color(corners, weights) → THREE.Color at that point of the triangle; flow(p, n) → direction the hair lies in
      grow(mesh, count, { len, wide, color, flow, keep, lift = 0.55 }) {
        g.updateMatrixWorld(true);
        const G = mesh.geometry, pos = G.attributes.position, nor = G.attributes.normal, idx = G.index, tris = (idx ? idx.count : pos.count) / 3, at = (k) => (idx ? idx.getX(k) : k);
        const M = g.matrixWorld.clone().invert().multiply(mesh.matrixWorld); nm.getNormalMatrix(M);
        const sum = new Float32Array(tris); let total = 0;
        for (let t = 0; t < tris; t++) {
          a.fromBufferAttribute(pos, at(t * 3)).applyMatrix4(M); b.fromBufferAttribute(pos, at(t * 3 + 1)).applyMatrix4(M).sub(a); c.fromBufferAttribute(pos, at(t * 3 + 2)).applyMatrix4(M).sub(a);
          total += b.cross(c).length(); sum[t] = total;
        }
        for (let k = 0; k < count; k++) {
          const want = (k + rnd()) / count * total; let lo = 0, hi = tris - 1; // evenly spread along the running area: no bald patches
          while (lo < hi) { const m = (lo + hi) >> 1; if (sum[m] < want) lo = m + 1; else hi = m; }
          let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
          const i0 = at(lo * 3), i1 = at(lo * 3 + 1), i2 = at(lo * 3 + 2);
          const mixAt = (attr, o) => { a.fromBufferAttribute(attr, i0); b.fromBufferAttribute(attr, i1); c.fromBufferAttribute(attr, i2); return o.set(0, 0, 0).addScaledVector(a, 1 - u - v).addScaledVector(b, u).addScaledVector(c, v); };
          mixAt(pos, p); if (keep && !keep(p)) continue; // keep() looks at the mesh's own coordinates
          p.applyMatrix4(M); mixAt(nor, n).applyMatrix3(nm).normalize();
          if (n.z > 0.5 && p.z > 0.1 && bare.some(([x, y, rx, ry]) => ((p.x - x) / rx) ** 2 + ((p.y - y) / ry) ** 2 < 1)) continue;
          const d = flow(p, n); if (!d) continue;
          list.push({ p: p.clone(), n: n.clone(), d: d.clone(), c: color([i0, i1, i2], [1 - u - v, u, v]).clone().multiplyScalar(0.93 + rnd() * 0.16), l: len * (0.75 + rnd() * 0.5), w: wide * (0.8 + rnd() * 0.4), turn: (rnd() - 0.5) * 0.7, lift });
        }
      },
      finish() {
        if (!list.length) return null; // plates only
        const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, envMapIntensity: 0.4 }); mat.userData.coat = true; // PROP_KIT.recolor lifts it together with the painted hood
        const mesh = new THREE.InstancedMesh(blade(), mat, list.length), m = new THREE.Matrix4(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
        list.forEach((t, i) => {
          // the blade stands on the skin and leans along the flow; its flat side faces out
          x.crossVectors(t.d, t.n).normalize(); y.copy(t.d).addScaledVector(x, t.turn).normalize().multiplyScalar(1).addScaledVector(t.n, t.lift).normalize();
          x.crossVectors(y, t.n).normalize(); z.crossVectors(x, y).normalize();
          m.makeBasis(x.multiplyScalar(t.w), y.multiplyScalar(t.l), z.multiplyScalar(t.l)); m.setPosition(t.p); mesh.setMatrixAt(i, m); mesh.setColorAt(i, t.c);
        });
        return still(mesh, 'zodiac-fur');
      }
    };
  }
  // thousands of tiny parts: never cast shadows, never slow down a tap, and are not culled by the size of a single one
  function still(mesh, name) { mesh.name = name; mesh.castShadow = false; mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.userData.noShadow = true; return mesh; }

  // ---------- overlapping plates (dragon and snake scales, rooster feathers) ----------
  function plateGeo(kind) {
    const N = 5, P = [], C = [], I = [];
    const wide = kind === 'feather' ? (t) => Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.62)) * (t > 0.86 ? 1 - ((t - 0.86) / 0.14) ** 2 * 0.86 : 1) : (t) => (t < 0.5 ? 0.86 + 0.28 * t : Math.sqrt(Math.max(0, 1 - ((t - 0.5) / 0.5) ** 2)));
    for (let j = 0; j <= N; j++) for (let i = 0; i <= 4; i++) {
      const t = j / N, s = i / 2 - 1, dome = (1 - s * s) * 0.17 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.75));
      P.push(s * 0.5 * wide(t), t - 0.3, dome + 0.02 + t * 0.2);
      const v = kind === 'feather' ? (i === 2 ? 0.86 : 0.8 + t * 0.24) : 0.62 + 0.46 * t + (1 - s * s) * 0.08; C.push(v, v, v);
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < 4; i++) { const a = j * 5 + i; I.push(a, a + 1, a + 5, a + 5, a + 1, a + 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  // Rows round the opening on the front, along the rim, and towards the middle of the back: the same flow as ringScales().
  function plates(g, { kind, step, len, colors, rough = 0.5, metal = 0, free }) {
    const list = [], p = new THREE.Vector3(), n = new THREE.Vector3(), d = new THREE.Vector3(), E = 0.004;
    const grad = (q) => n.set(hoodSdf(q.x + E, q.y, q.z) - hoodSdf(q.x - E, q.y, q.z), hoodSdf(q.x, q.y + E, q.z) - hoodSdf(q.x, q.y - E, q.z), hoodSdf(q.x, q.y, q.z + E) - hoodSdf(q.x, q.y, q.z - E)).normalize();
    const settle = () => { for (let i = 0; i < 10; i++) { const v = hoodSdf(p.x, p.y, p.z); if (Math.abs(v) < 0.0008) break; grad(p); p.addScaledVector(n, -v * 0.9); } grad(p); return Math.abs(hoodSdf(p.x, p.y, p.z)) < 0.006; };
    const add = (flow) => { if (!settle() || p.y < -0.03 || n.y < -0.8 || d.copy(flow).addScaledVector(n, -flow.dot(n)).lengthSq() < 1e-6) return; if (free && !free(p, n, d.normalize(), len)) return; list.push({ p: p.clone(), n: n.clone(), d: d.clone() }); };
    // The way from the opening over the front, round the rim and to the middle of the back, walked on the real surface at 25
    // angles in equal steps; rows are cut across these ways. (Rows from one fixed profile left bare gaps on the back.)
    const row = step * 0.6, A0 = -0.04 * Math.PI, A1 = 1.08 * Math.PI, WAYS = 24, ways = [];
    for (let w = 0; w <= WAYS; w++) {
      const a = A0 + A1 * w / WAYS, out = new THREE.Vector3(Math.cos(a), Math.sin(a), 0), way = []; let last = null;
      p.set(out.x * 0.55, out.y * 0.55, 0.26); settle();
      for (let k = 0; k < 400; k++) {
        way.push(p.clone()); const r = p.dot(out); if (r < 0.03) break;
        d.set(out.x * n.z, out.y * n.z, -(n.x * out.x + n.y * out.y)).normalize(); if (last && d.dot(last) < 0) d.negate(); last = d.clone();
        p.addScaledVector(d, 0.02); settle();
      }
      ways.push(way);
    }
    const rows = Math.round(Math.max(...ways.map((w) => w.length)) * 0.02 / row);
    const onWay = (w, t, o) => { const v = ways[Math.max(0, Math.min(WAYS, w))], q = t * (v.length - 1), i = Math.min(v.length - 2, Math.floor(q)); return o.lerpVectors(v[i], v[i + 1], q - i); };
    const spot = (a, t, o) => { const q = (a - A0) / A1 * WAYS, i = Math.max(0, Math.min(WAYS - 1, Math.floor(q))), e = new THREE.Vector3(); onWay(i, t, o); return o.lerp(onWay(i + 1, t, e), q - i); };
    const next = new THREE.Vector3();
    for (let k = 0; k <= rows; k++) {
      const t = k / rows, r = spot(Math.PI / 2, t, p).y, count = Math.max(3, Math.round(A1 * Math.max(0.05, r) / step));
      for (let i = 0; i < count + (k % 2); i++) { const a = A0 + (i + (k % 2 ? 0 : 0.5)) / count * A1; spot(a, Math.min(1, t + 0.01), next); spot(a, t, p); add(next.clone().sub(p)); }
    }
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, envMapIntensity: 0.55, side: THREE.DoubleSide });
    const mesh = new THREE.InstancedMesh(plateGeo(kind), mat, list.length), m = new THREE.Matrix4(), x = new THREE.Vector3(), cs = colors.map(srgbColor);
    list.forEach((t, i) => { const w = step * 1.12, l = len * (1 + 0.06 * Math.sin(i * 7.3)); x.crossVectors(t.d, t.n).normalize(); m.makeBasis(x.multiplyScalar(w), t.d.multiplyScalar(l), t.n.multiplyScalar(l * 0.62)); m.setPosition(t.p); mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, cs[(i * 7 + ((i * i) % 5)) % cs.length].clone().multiplyScalar(0.94 + 0.12 * Math.abs(Math.sin(i * 12.9)))); });
    g.add(still(mesh, 'zodiac-' + kind)); return mesh;
  }

  // ---------- face parts ----------
  // F wraps the hood kit K of index.html with the pieces every animal shares
  function face(K, C) {
    const g = K._g, F = {}, sphere = (seg = 32) => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75));
    const put = (geo, mat, pos, scale, rot) => { const m = new THREE.Mesh(geo, mat); m.position.set(...pos); if (scale) m.scale.set(...scale); if (rot) m.rotation.set(...rot); g.add(m); return m; };
    F.put = put; F.sphere = sphere;
    // glass eye: dark rim, coloured iris, pupil and two lights, always wide open (a sewn upper lid was tried: every animal looked stern)
    F.eye = (s, x, y, r, iris, slit = false) => {
      const e = new THREE.Group(), c = K.at(s * x, y, r * 0.12); c.z = Math.max(c.z, F.z(s * x, y) - r * 0.08); e.position.copy(c); e.rotation.set(-0.12, s * 0.12, 0);
      const part = (geo, mat, pos, sc) => { const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.scale.set(...sc); e.add(m); return m; };
      part(sphere(), accMat(INK, 0.18), [0, 0, 0], [r, r * 1.14, r * 0.62]);
      part(sphere(), accMat(iris, 0.16), [0, -r * 0.04, r * 0.2], [r * 0.8, r * 0.92, r * 0.47]);
      part(sphere(20), accMat('#0d0908', 0.12), [0, 0, r * 0.4], slit ? [r * 0.3, r * 0.74, r * 0.3] : [r * 0.6, r * 0.72, r * 0.3]);
      const lite = new THREE.MeshBasicMaterial({ color: '#ffffff' });
      part(sphere(12), lite, [-r * 0.27, r * 0.38, r * 0.62], [r * 0.29, r * 0.32, r * 0.12]); part(sphere(10), lite, [r * 0.27, -r * 0.34, r * 0.6], [r * 0.14, r * 0.15, r * 0.07]);
      g.add(e); C.clear(s * x, y, r * 1.25, r * 1.35); return e;
    };
    F.eyes = (x, y, r, iris, slit) => [-1, 1].forEach((s) => F.eye(s, x, y, r, iris, slit));
    // a soft lobe on the hood; lobes are remembered so that noses, mouths and whiskers lie on top of them
    const lobes = [];
    F.lobe = (hex, x, y, sc, dz = 0, rough = 0.85) => { const c = K.at(x, y, dz); put(sphere(40), accMat(hex, rough), [c.x, c.y, c.z], sc); lobes.push([c.x, c.y, c.z, sc]); C.clear(x, y, sc[0] * 1.06, sc[1] * 1.08); };
    F.z = (x, y) => lobes.reduce((m, [cx, cy, cz, r]) => { const q = 1 - ((x - cx) / r[0]) ** 2 - ((y - cy) / r[1]) ** 2; return q > 0 ? Math.max(m, cz + r[2] * Math.sqrt(q)) : m; }, K.at(x, y).z);
    F.on = (hex, x, y, sc, dz = 0, rough = 0.5, rot) => put(sphere(28), accMat(hex, rough), [x, y, F.z(x, y) + dz], sc, rot);
    // embroidered line that follows the lobes
    F.sew = (pts, w = 0.0075, hex = THREAD) => K.tube(pts.map(([x, y]) => [x, y, F.z(x, y) + w * 0.35]), (t) => w * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, Math.max(0, t)))), hex, 0.55, 0, { seg: 30, rad: 8 });
    F.smile = (y, w, dip = 0.022, hex = THREAD, lw = 0.0085) => [-1, 1].forEach((s) => F.sew([[0, y], [s * w * 0.28, y - dip * 0.9], [s * w * 0.65, y - dip], [s * w, y + 0.004]], lw, hex));
    // shiny leather nose: a wide top that narrows down, with two nostrils
    F.nose = (hex, x, y, w, h, dark = '#120c0b', d = 0.03) => {
      const z = F.z(x, y); const geo = sphere(36), P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const v = P.getY(i); P.setX(i, P.getX(i) * (v > 0 ? 1 : 1 + v * 0.52)); } geo.computeVertexNormals();
      put(geo, accMat(hex, 0.22), [x, y, z], [w, h, d]);
      [-1, 1].forEach((s) => put(sphere(14), accMat(dark, 0.5), [x + s * w * 0.42, y - h * 0.12, z + d * 0.8], [w * 0.17, h * 0.2, d * 0.25], [0, 0, s * 0.5]));
      put(sphere(12), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75 }), [x - w * 0.3, y + h * 0.45, z + d * 0.83], [w * 0.2, h * 0.12, d * 0.1]);
    };
    F.whiskers = (x, y, hex, len, n = 3, w = 0.0048) => [-1, 1].forEach((s) => { for (let i = 0; i < n; i++) { const k = i - (n - 1) / 2, y0 = y - k * 0.021, z0 = F.z(s * x, y0) - 0.004;
      K.tube([[s * x, y0, z0], [s * (x + len * 0.4), y0 - k * 0.022 + 0.014, z0 + 0.052], [s * (x + len * 0.75), y0 - k * 0.05 + 0.012, z0 + 0.06], [s * (x + len), y0 - k * 0.075 - 0.008, z0 + 0.045]], (t) => w * (1 - 0.8 * t), hex, 0.4, 0, { seg: 22, rad: 6 });
      F.on(hex, s * (x - 0.004), y0, [0.0075, 0.0075, 0.005], -0.001); } });
    F.blush = (x, y, hex, r = 0.05) => [-1, 1].forEach((s) => { const c = K.at(s * x, y, 0.013); const m = put(new THREE.CircleGeometry(1, 28), new THREE.MeshStandardMaterial({ color: srgbColor(hex), roughness: 1, transparent: true, opacity: 0.75, depthWrite: false }), [c.x, c.y, c.z], [r, r * 0.66, 1]); m.castShadow = false; C.clear(s * x, y, r * 1.05, r * 0.75); });
    // layered ear: thick outer shell with a rolled rim, a sunken inner skin, and fur on the back and round the edge
    F.ear = (hex, inner, pos, scale, rot, { pinch = 0.85, power = 1.4, innerScale = 0.66, fur = 420, tuft, len = 0.034, flop = 0 } = {}) => {
      const e = new THREE.Group(), geo = earGeo(pinch, power); if (flop) bend(geo, flop);
      const o = new THREE.Mesh(geo, accMat(hex, 0.85)); o.scale.set(...scale); e.add(o);
      if (inner) {
        const lip = new THREE.Mesh(geo, accMat(shade(inner, 0.8), 0.8)); lip.scale.set(scale[0] * innerScale * 1.1, scale[1] * innerScale * 1.09, scale[2] * 0.5); lip.position.set(0, -scale[1] * 0.08, scale[2] * 0.53); e.add(lip);
        const i = new THREE.Mesh(geo, accMat(inner, 0.7)); i.scale.set(scale[0] * innerScale * 0.94, scale[1] * innerScale * 0.96, scale[2] * 0.5); i.position.set(0, -scale[1] * 0.08, scale[2] * 0.6); e.add(i);
      }
      e.position.set(...pos); e.rotation.set(...rot); g.add(e);
      if (fur) { const c = srgbColor(hex), up = new THREE.Vector3(0, 1, 0).applyEuler(e.rotation);
        C.grow(o, fur, { len, wide: 0.022, color: () => c, flow: (p, n) => up.clone().addScaledVector(n, -up.dot(n)).normalize(), keep: (p) => !(inner && p.z > 0.12 && (p.x / innerScale) ** 2 + ((p.y + 0.08) / innerScale) ** 2 < 1.15) }); }
      if (tuft && inner) { // soft hair standing in the ear's root
        const c = srgbColor(tuft), i = e.children[2]; C.grow(i, 46, { len: scale[1] * 0.42, wide: 0.026, color: () => c, flow: (p, n) => new THREE.Vector3(-Math.sign(pos[0]) * 0.2, 1, 0).applyEuler(e.rotation).normalize(), keep: (p) => p.z > 0.3 && p.y < -0.25, lift: 0.22 }); }
      return e;
    };
    // a lock of long hair, tapered to its tip
    F.lock = (pts, r, hex, rough = 0.75) => K.tube(pts, (t) => r * Math.sin(Math.PI * (0.22 + 0.76 * t)) + 0.002, hex, rough, 0, { seg: 26, rad: 8 });
    // small standing hairs where a brow, a cheek or a crown is brushed up
    F.brow = (x, y, w, hex, tilt = 0.25) => [-1, 1].forEach((s) => { const a = []; for (let i = 0; i <= 4; i++) { const t = i / 4 - 0.5; a.push([s * (x + t * w), y + (0.25 - t * t) * w * 0.45 + t * w * tilt]); } K.tube(a.map(([px, py]) => [px, py, F.z(px, py) + 0.012]), (t) => 0.013 * Math.sin(Math.PI * (0.12 + 0.76 * t)), hex, 0.9, 0, { seg: 20, rad: 8 }); });
    return F;
  }
  function shade(hex, k) { const c = new THREE.Color(hex).multiplyScalar(k); return '#' + c.getHexString(); }
  function bend(geo, k) { const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > 0) { P.setZ(i, P.getZ(i) + k * y * y); P.setY(i, y * (1 - Math.abs(k) * 0.22 * y)); } } geo.computeVertexNormals(); }
  // horn of rings: ridges stand out of the surface instead of being painted bands
  function horn(K, pts, r0, r1, hex, rings, { rough = 0.38, depth = 0.09, seg = 96 } = {}) { return K.tube(pts, (t) => mix(r0, r1, Math.pow(t, 0.85)) * (1 + depth * (1 - t * 0.7) * Math.pow(Math.abs(Math.sin(t * Math.PI * rings)), 0.6)), hex, rough, 0.03, { seg, rad: 18 }); }

  // height of the hood's surface at (x, z), from above: what stands on the crown takes its foot from here, not from numbers by eye
  function topY(x, z) { let y = 1.1; for (let i = 0; i < 80 && y > 0; i++) { const d = hoodSdf(x, y, z); if (d < 0.001) break; y -= Math.max(0.002, d * 0.8); } return y; }

  // ---------- the twelve ----------
  const DESIGNS = {
    rat: { fur: { len: 0.038 }, features(K, F) {
      [-1, 1].forEach((s) => F.ear('#a8aab6', '#f3a3ae', [s * 0.63, 0.87, -0.06], [0.335, 0.335, 0.075], [0, s * -0.1, 0], { pinch: 0, innerScale: 0.76, fur: 1100 }));
      F.lobe('#d3d5dd', -0.062, 0.612, [0.085, 0.062, 0.075], 0.008); F.lobe('#d3d5dd', 0.062, 0.612, [0.085, 0.062, 0.075], 0.008); F.lobe('#c4c6d0', 0, 0.655, [0.09, 0.062, 0.1], 0.01);
      F.nose('#ee8a9c', 0, 0.668, 0.036, 0.028, '#b9586c', 0.03);
      F.sew([[0, 0.642], [0, 0.612]], 0.007); F.smile(0.612, 0.075, 0.02);
      [-1, 1].forEach((s) => F.put(new THREE.BoxGeometry(0.022, 0.036, 0.01), accMat('#fffdf4', 0.3), [s * 0.0118, 0.574, F.z(0, 0.6) - 0.012]));
      F.eyes(0.15, 0.755, 0.047, '#4a3328'); F.whiskers(0.12, 0.625, '#5a5a68', 0.27); F.blush(0.255, 0.655, '#f3a9b4', 0.048);
    } },
    ox: { fur: { len: 0.04 }, features(K, F) {
      [-1, 1].forEach((s) => {
        horn(K, [[s * 0.33, 0.78, -0.03], [s * 0.49, 0.89, -0.03], [s * 0.61, 1.02, -0.02], [s * 0.635, 1.16, -0.005], [s * 0.565, 1.28, 0.01], [s * 0.46, 1.33, 0.02]], 0.088, 0.012, '#ecdcb4', 9, { depth: 0.07 });
        horn(K, [[s * 0.605, 1.2, 0.0], [s * 0.56, 1.285, 0.01], [s * 0.455, 1.336, 0.021]], 0.049, 0.006, '#6b4a30', 1, { depth: 0 });
        F.lock([[s * 0.36, 0.84, 0.05], [s * 0.42, 0.9, 0.07], [s * 0.45, 0.86, 0.1]], 0.05, '#8c5324');
        F.ear('#b87336', '#f2a99f', [s * 0.87, 0.5, -0.02], [0.105, 0.225, 0.06], [0, 0, -s * 1.88], { pinch: 0.72, fur: 460, tuft: '#efd3ac' });
      });
      F.lobe('#f4bfae', 0, 0.63, [0.185, 0.098, 0.1], 0.008, 0.6); F.lobe('#f7cdbd', 0, 0.592, [0.13, 0.055, 0.09], 0.016, 0.6);
      [-1, 1].forEach((s) => { F.on('#e39d90', s * 0.082, 0.655, [0.04, 0.032, 0.016], -0.002, 0.5, [0, 0, s * 0.4]); F.on('#6d3430', s * 0.082, 0.654, [0.024, 0.019, 0.012], 0.007, 0.5, [0, 0, s * 0.4]); });
      F.smile(0.594, 0.07, 0.014, '#8a4a40');
      F.eyes(0.225, 0.775, 0.05, '#5a3018'); F.blush(0.3, 0.675, '#ee9c88', 0.05);
      const T = '#8c5324'; [[-0.09, 0.5], [-0.045, 0.2], [0, 0], [0.045, -0.2], [0.09, -0.5]].forEach(([x, a], i) => F.lock([[x * 0.5, 0.93, 0.0], [x * 0.9, 0.95, 0.14], [x * 1.3 - a * 0.02, 0.915, 0.26], [x * 1.5, 0.83 + (i % 2) * 0.02, 0.3]], 0.042, T));
    } },
    tiger: { fur: { len: 0.034 }, features(K, F) {
      [-1, 1].forEach((s) => {
        F.ear('#f3a12d', '#fff1d6', [s * 0.55, 0.85, -0.05], [0.165, 0.16, 0.075], [0, s * -0.1, -s * 0.2], { pinch: 0.1, innerScale: 0.64, fur: 520, tuft: '#fffaf0' });
        K.blob('#2a1b12', s * 0.61, 0.955, [0.075, 0.038, 0.05], -0.25, 0.85); // on the ear (old: 10 cm in front of it, in the air)
      });
      F.lobe('#fff1d6', -0.074, 0.602, [0.1, 0.07, 0.085], 0.008); F.lobe('#fff1d6', 0.074, 0.602, [0.1, 0.07, 0.085], 0.008); F.lobe('#fff1d6', 0, 0.566, [0.06, 0.035, 0.06], 0.008); F.lobe('#f3a12d', 0, 0.68, [0.055, 0.075, 0.075], 0.0);
      F.nose('#e58878', 0, 0.648, 0.05, 0.031, '#7a3a33', 0.034); F.sew([[0, 0.622], [0, 0.6]], 0.008); F.smile(0.6, 0.09, 0.022);
      [-1, 1].forEach((s) => [[0.09, 0.62], [0.115, 0.602], [0.085, 0.594]].forEach(([x, y]) => F.on('#6a4327', s * x, y, [0.0062, 0.0062, 0.004])));
      F.eyes(0.165, 0.755, 0.052, '#d99a1c'); F.whiskers(0.135, 0.605, '#fffaf0', 0.24, 3, 0.0055); F.brow(0.165, 0.838, 0.09, '#2a1b12', -0.15);
    } },
    rabbit: { fur: { len: 0.042 }, features(K, F) {
      [-1, 1].forEach((s) => F.ear('#f8f5f0', '#f6a9b8', [s * 0.3, 1.13, -0.05], [0.125, 0.38, 0.075], [s > 0 ? 0.1 : -0.02, 0, -s * 0.15], { pinch: 0.45, power: 2.2, innerScale: 0.64, fur: 900, flop: s > 0 ? 0.32 : 0.08 }));
      F.lobe('#ffffff', -0.05, 0.622, [0.074, 0.054, 0.062], 0.008); F.lobe('#ffffff', 0.05, 0.622, [0.074, 0.054, 0.062], 0.008); F.lobe('#fbf8f3', 0, 0.592, [0.045, 0.03, 0.045], 0.008);
      F.nose('#f08fa0', 0, 0.664, 0.031, 0.022, '#b85a70', 0.024); F.sew([[0, 0.645], [0, 0.622]], 0.007, '#9a5c62'); F.smile(0.622, 0.062, 0.018, '#9a5c62');
      [-1, 1].forEach((s) => F.put(new THREE.BoxGeometry(0.019, 0.03, 0.009), accMat('#ffffff', 0.3), [s * 0.0102, 0.585, F.z(0, 0.6) + 0.002]));
      F.eyes(0.16, 0.75, 0.05, '#8c3246'); F.blush(0.275, 0.645, '#f7a5b8', 0.058); F.whiskers(0.105, 0.625, '#d8cfc4', 0.17, 2, 0.004);
    } },
    dragon: { features(K, F) {
      const gold = '#f2b53a', cream = '#f6e2a0';
      [-1, 1].forEach((s) => {
        horn(K, [[s * 0.29, 0.82, -0.05], [s * 0.36, 0.98, -0.06], [s * 0.45, 1.13, -0.07], [s * 0.54, 1.26, -0.05]], 0.052, 0.01, gold, 11, { depth: 0.12 });
        K.tube([[s * 0.38, 1.0, -0.06], [s * 0.49, 1.03, -0.05], [s * 0.6, 1.1, -0.04]], lin(0.032, 0.006), gold, 0.36, 0.1); K.tube([[s * 0.44, 1.1, -0.07], [s * 0.39, 1.19, -0.06], [s * 0.37, 1.28, -0.04]], lin(0.026, 0.005), gold, 0.36, 0.1);
        // side fins: skin stretched between three spines
        const tip = [[1.03, 0.2], [1.09, 0.35], [1.05, 0.52]], root = [[0.86, 0.14], [0.87, 0.27], [0.84, 0.4]];
        tip.forEach(([x, y], k) => K.tube([[s * root[k][0], root[k][1], -0.02], [s * mix(root[k][0], x, 0.6), mix(root[k][1], y, 0.6) + 0.012, 0], [s * x, y, 0.02]], lin(0.026, 0.005), gold, 0.4, 0.1));
        const V = []; for (let k = 0; k < 2; k++) for (let i = 0; i < 8; i++) { const q = (t, h) => { const r = [mix(root[k][0], root[k + 1][0], t), mix(root[k][1], root[k + 1][1], t)], e = [mix(tip[k][0], tip[k + 1][0], t), mix(tip[k][1], tip[k + 1][1], t)], sag = h * (1 - 0.3 * Math.sin(Math.PI * t)); return [s * mix(r[0], e[0], sag), mix(r[1], e[1], sag), 0.0]; }; const a = q(i / 8, 0), b = q((i + 1) / 8, 0), c = q(i / 8, 1), d = q((i + 1) / 8, 1); V.push(...a, ...b, ...c, ...c, ...b, ...d); }
        const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); fg.computeVertexNormals(); const fin = new THREE.Mesh(fg, accMat('#e8703a', 0.55)); fin.material.side = THREE.DoubleSide; K._g.add(fin);
        F.ear('#56a64a', '#bfe08a', [s * 0.62, 0.83, -0.03], [0.07, 0.17, 0.05], [0, 0, -s * 0.95], { pinch: 0.9, fur: 0 });
        // brow ridge with a flame-like tuft
        K.tube([[s * 0.1, 0.862, 0.262], [s * 0.18, 0.885, 0.275], [s * 0.28, 0.855, 0.262]], (t) => 0.03 * Math.sin(Math.PI * (0.15 + 0.7 * t)), '#2f7a36', 0.5);
        [[0.27, 0.86, 0.36, 0.93], [0.25, 0.87, 0.31, 0.965]].forEach(([x0, y0, x1, y1]) => F.lock([[s * x0, y0, 0.27], [s * mix(x0, x1, 0.5), mix(y0, y1, 0.65), 0.29], [s * x1, y1, 0.25]], 0.026, gold, 0.5));
        F.lobe('#7cc060', s * 0.075, 0.635, [0.1, 0.066, 0.095], 0.008, 0.5);
      });
      F.lobe('#7cc060', 0, 0.685, [0.075, 0.07, 0.07], 0.0, 0.5); F.lobe(cream, 0, 0.583, [0.135, 0.042, 0.08], 0.01, 0.6);
      [-1, 1].forEach((s) => { F.on('#a5dc84', s * 0.075, 0.672, [0.036, 0.027, 0.022], -0.004, 0.45); F.on('#1f3a16', s * 0.077, 0.674, [0.018, 0.013, 0.01], 0.014, 0.5);
        K.tube([[s * 0.14, 0.64, F.z(s * 0.14, 0.64) - 0.006], [s * 0.3, 0.6, 0.36], [s * 0.52, 0.52, 0.34], [s * 0.7, 0.34, 0.31], [s * 0.84, 0.12, 0.3], [s * 0.97, 0.03, 0.29], [s * 1.02, 0.12, 0.28], [s * 0.96, 0.16, 0.28]], lin(0.017, 0.004), gold, 0.36, 0.1, { seg: 70 });
        F.put(new THREE.ConeGeometry(0.011, 0.034, 12), accMat('#fffdf2', 0.25), [s * 0.085, 0.583, F.z(s * 0.085, 0.6) - 0.002], null, [Math.PI, 0, 0]); });
      F.smile(0.61, 0.135, 0.012, '#2b5a24');
      F.eyes(0.185, 0.775, 0.056, '#f0a21c', true);
      // mane of flames from the crown down the back
      [[0, 0.1, 0.13], [-0.075, 0.07, 0.1], [0.075, 0.07, 0.1], [0, -0.06, 0.13], [0, -0.21, 0.12], [0, -0.38, 0.11], [0, -0.53, 0.1], [0, -0.68, 0.09]].map(([x, z, h]) => [x, topY(x, z) + 0.022, z, h]).forEach(([x, y, z, h]) => F.lock([[x * 0.8, y - 0.05, z + 0.01], [x, y + h * 0.45, z + 0.02], [x * 1.25, y + h, z - 0.05]], 0.045, x || z > 0 ? gold : '#ef8f35', 0.5));
    }, plates: { kind: 'scale', step: 0.082, len: 0.1, colors: ['#4f9e45', '#5cac4e', '#469040', '#68b658'], rough: 0.42 } },
    snake: { features(K, F) {
      F.lobe('#93cc62', -0.075, 0.665, [0.13, 0.07, 0.085], 0.002, 0.5); F.lobe('#93cc62', 0.075, 0.665, [0.13, 0.07, 0.085], 0.002, 0.5); F.lobe('#eaf0b8', 0, 0.615, [0.15, 0.045, 0.07], 0.006, 0.6);
      [-1, 1].forEach((s) => { F.on('#35531d', s * 0.05, 0.705, [0.013, 0.009, 0.008], 0.0, 0.5, [0, 0, s * 0.5]); K.tube([[s * 0.1, 0.868, 0.255], [s * 0.18, 0.888, 0.27], [s * 0.27, 0.862, 0.255]], (t) => 0.026 * Math.sin(Math.PI * (0.12 + 0.74 * t)), '#5a9636', 0.5); });
      F.smile(0.642, 0.17, 0.014, '#3f6a22');
      const z = F.z(0, 0.63); K.tube([[0, 0.627, z - 0.02], [0, 0.61, z + 0.045], [0, 0.565, z + 0.075]], () => 0.0105, '#e0333c', 0.35); [-1, 1].forEach((s) => K.tube([[0, 0.57, z + 0.073], [s * 0.018, 0.54, z + 0.085], [s * 0.042, 0.522, z + 0.105]], lin(0.0095, 0.003), '#e0333c', 0.35));
      F.eyes(0.175, 0.785, 0.06, '#e6b422', true);
      // little crown marking: a row of larger, paler plates down the middle
      [0.225, 0.11, -0.02, -0.15, -0.36].forEach((zz) => F.put(F.sphere(20), accMat('#d9dc6a', 0.4), [0, topY(0, zz) + 0.018, zz], [0.036, 0.022, 0.05], [Math.atan2(topY(0, zz - 0.02) - topY(0, zz + 0.02), 0.04), 0, 0]));
    }, plates: { kind: 'scale', step: 0.07, len: 0.084, colors: ['#74b246', '#82c152', '#66a23c', '#8dc85c'], rough: 0.4 } },
    horse: { fur: { len: 0.032 }, features(K, F) {
      [-1, 1].forEach((s) => F.ear('#b4672f', '#f0b49e', [s * 0.45, 0.95, -0.03], [0.115, 0.225, 0.07], [0.05, 0, -s * 0.24], { pinch: 0.84, fur: 460, tuft: '#f4dcc0' }));
      F.lobe('#e7b07a', 0, 0.628, [0.185, 0.105, 0.135], 0.012, 0.75); F.lobe('#f0c496', 0, 0.592, [0.125, 0.055, 0.115], 0.02, 0.75);
      F.lobe('#fbf0dc', 0, 0.765, [0.05, 0.115, 0.045], 0.0, 0.9);
      [-1, 1].forEach((s) => { F.on('#d08f5c', s * 0.08, 0.655, [0.04, 0.036, 0.018], -0.003, 0.6, [0, 0, s * 0.5]); F.on('#5e3018', s * 0.082, 0.655, [0.02, 0.025, 0.011], 0.009, 0.6, [0, 0, s * 0.5]); });
      F.smile(0.592, 0.085, 0.016, '#7a4322');
      F.eyes(0.23, 0.785, 0.053, '#5b2f16'); F.blush(0.31, 0.68, '#ec9a72', 0.048);
      const m = ['#4a2815', '#5b341c', '#40210f']; // fringe and mane in single locks
      [-0.105, -0.07, -0.035, 0, 0.035, 0.07, 0.105].forEach((x, i) => F.lock([[x * 0.5, 0.94, -0.06], [x * 0.85, 0.955, 0.1], [x * 1.25 + 0.012, 0.925, 0.25], [x * 1.45 + 0.03, 0.85 - (i % 3) * 0.018, 0.305]], 0.036, m[i % 3]));
      // the plait lies on the hood (old: an arc of its own, up to 8 cm over it)
      for (let k = 0; k < 9; k++) { const a = k / 8 * 1.25, z = -0.1 - 0.62 * Math.sin(a * 0.95), y = (topY(0, z + 0.05) + topY(0, z) + topY(0, z - 0.05) + topY(0, z - 0.1)) / 4 + 0.01; [-1, 0, 1].forEach((s) => F.lock([[s * 0.02, y - 0.03, z], [s * 0.05, y + 0.05 + (s ? 0 : 0.03), z - 0.03], [s * 0.1 + 0.02, y + 0.02 - (s ? 0.03 : 0), z - 0.12]], 0.038, m[(k + s + 3) % 3])); }
    } },
    sheep: { fur: { len: 0.056, wide: 0.034, lift: 0.9 }, features(K, F) {
      [-1, 1].forEach((s) => {
        const pts = []; for (let k = 0; k <= 18; k++) { const a = k / 18 * Math.PI * 2.15, R = 0.175 * (1 - k / 26), th = Math.PI - a; pts.push([s * (0.57 + Math.cos(th) * R), 0.79 + Math.sin(th) * R, 0.03 + k * 0.0085]); }
        K._g.add(taperTube(pts, (t) => mix(0.086, 0.016, t) * (1 + 0.1 * Math.abs(Math.sin(t * Math.PI * 14))), new THREE.MeshStandardMaterial({ map: bandTexture(['#e9bd6c', '#e3b05a', '#c98f3c'], 42), roughness: 0.5 }), { seg: 130, rad: 18 }));
        F.ear('#f7f3ea', '#f5a9b3', [s * 0.88, 0.44, -0.02], [0.095, 0.2, 0.05], [0, 0, -s * 2.0], { pinch: 0.7, fur: 380 });
      });
      // face of short felt inside the fleece, and a puffy fringe
      F.lobe('#fbe9d6', 0, 0.685, [0.215, 0.135, 0.045], 0.0, 0.95); F.lobe('#fff3e4', 0, 0.622, [0.1, 0.058, 0.07], 0.006, 0.9);
      const puff = (x, y, z, r) => { const b = ball(r, '#fffdf8', [x, y, z], [1, 0.92, 0.85], 0.95); K._g.add(b); return b; };
      F.puffs = [[-0.17, 0.83, 0.23, 0.062], [-0.09, 0.845, 0.26, 0.07], [0, 0.85, 0.265, 0.076], [0.09, 0.845, 0.26, 0.07], [0.17, 0.83, 0.23, 0.062], [-0.11, 0.92, 0.17, 0.075], [0, 0.945, 0.17, 0.085], [0.11, 0.92, 0.17, 0.075], [0, 0.985, 0.06, 0.075]].map((a) => puff(...a));
      F.nose('#e59a8a', 0, 0.648, 0.031, 0.02, '#a35a50', 0.02); F.sew([[0, 0.63], [0, 0.612]], 0.0068, '#a0603a'); F.smile(0.612, 0.05, 0.016, '#a0603a', 0.0075);
      F.eyes(0.132, 0.73, 0.045, '#5a3a22'); F.blush(0.185, 0.655, '#f3a9a0', 0.036);
    }, after(K, F, C) { const c = srgbColor('#fffdf8'); F.puffs.forEach((b) => C.grow(b, 130, { len: 0.034, wide: 0.026, color: () => c, flow: (p, n) => new THREE.Vector3(0, -1, 0.2).addScaledVector(n, n.y - 0.2 * n.z).normalize(), lift: 1.2 })); } },
    monkey: { fur: { len: 0.042 }, features(K, F) {
      const skin = '#f5cf9a';
      [-1, 1].forEach((s) => { F.ear('#a35e2b', skin, [s * 0.93, 0.34, -0.03], [0.165, 0.165, 0.075], [0, s * 0.1, 0], { pinch: 0, innerScale: 0.72, fur: 480 }); K.tube([[s * 0.99, 0.41, 0.035], [s * 1.0, 0.33, 0.042], [s * 0.94, 0.27, 0.042]], () => 0.009, '#dba56c', 0.7); });
      F.lobe(skin, -0.105, 0.735, [0.118, 0.112, 0.034], 0.0, 0.8); F.lobe(skin, 0.105, 0.735, [0.118, 0.112, 0.034], 0.0, 0.8); F.lobe('#f8d9ab', 0, 0.63, [0.145, 0.064, 0.09], 0.004, 0.8);
      [-1, 1].forEach((s) => F.on('#7a4826', s * 0.022, 0.678, [0.009, 0.012, 0.006], 0.0, 0.6, [0, 0, s * 0.5])); F.on('#efc088', 0, 0.692, [0.032, 0.02, 0.014], 0, 0.8);
      F.smile(0.628, 0.095, 0.02, '#8a4a30'); F.eyes(0.1, 0.752, 0.047, '#6a3a1a'); F.brow(0.102, 0.838, 0.085, '#7a431c', -0.12); F.blush(0.17, 0.685, '#f2a07c', 0.036);
      const pts = []; for (let k = 0; k <= 14; k++) { const a = k / 14 * Math.PI * 2, R = 0.085 * (1 - k / 19); pts.push([Math.sin(a) * R, 0.93 + (1 - Math.cos(a)) * R * 0.95, 0.03]); } K.tube(pts, lin(0.036, 0.008), '#a35e2b', 0.8);
    } },
    rooster: { features(K, F) {
      const red = '#e2382f';
      // comb: one flat piece with five rounded points, thicker at its root
      const comb = (x, y, z, r, h, a) => { const m = F.put(earGeo(0.55, 1.6), accMat(red, 0.42), [x, y, z], [r, h, 0.05], [0, 0, a]); return m; };
      F.put(F.sphere(), accMat(red, 0.42), [0, 0.93, 0.07], [0.2, 0.062, 0.06]); [[-0.145, 0.965, 0.055, 0.085, 0.42], [-0.078, 1.0, 0.06, 0.115, 0.2], [0, 1.015, 0.065, 0.14, 0], [0.078, 1.0, 0.06, 0.115, -0.2], [0.145, 0.965, 0.055, 0.085, -0.42]].forEach(([x, y, r, h, a]) => comb(x, y, 0.07, r, h, a));
      // beak in two halves, wattles hanging under it
      const z = K.at(0, 0.67).z, up = new THREE.SphereGeometry(1, 30, 20), P = up.attributes.position; for (let i = 0; i < P.count; i++) { const f = Math.max(0, P.getZ(i)); P.setX(i, P.getX(i) * (1 - 0.72 * f * f)); P.setY(i, P.getY(i) * (1 - 0.55 * f) - 0.55 * f * f); } up.computeVertexNormals();
      F.put(up, accMat('#f6a52c', 0.3), [0, 0.688, z], [0.068, 0.042, 0.125]); F.put(up, accMat('#e08a1c', 0.35), [0, 0.662, z], [0.052, 0.024, 0.085]); [-1, 1].forEach((s) => F.put(F.sphere(12), accMat('#8a4c10', 0.6), [s * 0.024, 0.707, z + 0.062], [0.007, 0.005, 0.009]));
      [-1, 1].forEach((s) => { const w = F.put(F.sphere(), accMat(red, 0.42), [s * 0.036, 0.592, z + 0.018], [0.034, 0.06, 0.028], [0, 0, s * 0.18]); w.name = 'wattle'; });
      [-1, 1].forEach((s) => F.lobe('#ea5a4c', s * 0.165, 0.757, [0.08, 0.082, 0.024], 0.004, 0.7)); F.eyes(0.165, 0.762, 0.052, '#d9781c'); F.blush(0.29, 0.67, '#f7b0a4', 0.045);
    }, plates: { kind: 'feather', step: 0.098, len: 0.155, colors: ['#faf8f3', '#ffffff', '#f3ede1', '#fdfaf2'], rough: 0.8 } },
    dog: { fur: { len: 0.04 }, features(K, F) {
      const w = '#fff5e4';
      [-1, 1].forEach((s) => F.ear('#e8943a', '#fbe3c6', [s * 0.5, 0.94, -0.03], [0.16, 0.215, 0.075], [0.05, 0, -s * 0.3], { pinch: 0.86, fur: 560, tuft: '#ffffff' }));
      F.lobe(w, -0.075, 0.605, [0.108, 0.072, 0.085], 0.008); F.lobe(w, 0.075, 0.605, [0.108, 0.072, 0.085], 0.008); F.lobe(w, 0, 0.655, [0.062, 0.06, 0.085], 0.008); F.lobe(w, 0, 0.568, [0.062, 0.03, 0.06], 0.01);
      F.nose('#1d1411', 0, 0.668, 0.047, 0.032, '#000000', 0.035); F.sew([[0, 0.64], [0, 0.606]], 0.0085); F.smile(0.606, 0.09, 0.022);
      { const z = F.z(0, 0.585); F.put(F.sphere(), accMat('#f0808a', 0.45), [0, 0.57, z - 0.004], [0.028, 0.032, 0.014], [0.25, 0, 0]); F.put(F.sphere(10), accMat('#d8606c', 0.5), [0, 0.572, z + 0.009], [0.003, 0.02, 0.003], [0.25, 0, 0]); }
      F.eyes(0.165, 0.76, 0.049, '#4a2812'); [-1, 1].forEach((s) => F.lobe(w, s * 0.15, 0.85, [0.038, 0.027, 0.022], 0.004, 0.95)); F.blush(0.285, 0.655, '#f6a37c', 0.045);
    } },
    pig: { fur: { len: 0.03, wide: 0.015 }, features(K, F) {
      [-1, 1].forEach((s) => F.ear('#f4a9b7', '#ec8a9e', [s * 0.66, 0.86, -0.02], [0.18, 0.225, 0.055], [0.12, 0, -s * 0.72], { pinch: 0.88, innerScale: 0.68, fur: 520, len: 0.028, flop: 0.5 }));
      F.lobe('#f6b3c0', 0, 0.648, [0.165, 0.098, 0.05], 0.0, 0.8);
      const z = F.z(0, 0.65), prof = [[0, 0.052], [0.085, 0.05], [0.104, 0.046], [0.114, 0.034], [0.117, 0.012], [0.112, -0.03]].map(([r, h]) => new THREE.Vector2(r, h)).reverse(); // snout: soft disc with a rolled edge
      const sn = F.put(new THREE.LatheGeometry(prof, 48), accMat('#f08fa3', 0.42), [0, 0.652, z], [1.22, 1, 0.8], [Math.PI / 2, 0, 0]); sn.name = 'snout';
      [-1, 1].forEach((s) => { F.put(F.sphere(20), accMat('#d96f87', 0.5), [s * 0.048, 0.654, z + 0.048], [0.027, 0.038, 0.007], [0, 0, s * -0.12]); F.put(F.sphere(20), accMat('#8e3f52', 0.6), [s * 0.048, 0.652, z + 0.0525], [0.0185, 0.029, 0.005], [0, 0, s * -0.12]); });
      F.sew([[-0.07, 0.568], [-0.03, 0.556], [0, 0.553], [0.03, 0.556], [0.07, 0.568]], 0.0085, '#a24a60'); F.eyes(0.21, 0.772, 0.047, '#4d2a2c'); F.blush(0.29, 0.665, '#f07f98', 0.055);
      const t = []; for (let k = 0; k <= 12; k++) { const a = k / 12 * Math.PI * 1.8; t.push([Math.sin(a) * 0.035, 0.92 + k * 0.008, 0.1 + Math.cos(a) * 0.02]); } K.tube(t, lin(0.016, 0.004), '#f4a9b7', 0.7);
    } }
  };

  const tmp = new THREE.Vector3();
  function dress(id, g, K) {
    const D = DESIGNS[id], C = coat(g), F = face(K, C), hood = g.children[0];
    D.features(K, F);
    if (D.after) D.after(K, F, C);
    // no plate starts or ends on a face part
    if (D.plates) plates(g, Object.assign({ free: (p, n, d, len) => !(n.z > 0.5 && [0, 0.45, 0.7].some((k) => F.z(p.x + d.x * len * k, p.y + d.y * len * k) > hoodFrontZ(p.x + d.x * len * k, p.y + d.y * len * k) + 0.012)) }, D.plates));
    if (D.fur) {
      const read = painter(hood), col = new THREE.Color(), O = Object.assign({ wide: 0.021, lift: 0.5 }, D.fur);
      C.grow(hood, 11000, { len: O.len, wide: O.wide, lift: O.lift, color: (ids, w3) => read(ids, w3, col),
        flow: (p, n) => { // brushed from the face outwards and to the back; nothing on the underside or inside the opening
          const r = Math.hypot(p.x, p.y) || 1; if (n.y < -0.75 || (p.z > -0.3 && (n.x * p.x + n.y * p.y) / r < -0.45)) return null;
          tmp.set(p.x / r * 0.8, p.y / r * 0.8 - 0.25, -0.85); return tmp.addScaledVector(n, -tmp.dot(n)).normalize();
        } });
    }
    const fur = C.finish(); if (fur) g.add(fur);
  }
  return { dress, designs: DESIGNS };
})();
