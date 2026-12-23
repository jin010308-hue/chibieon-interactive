// Peking opera masks (경극 가면): eight face-and-headdress models built from the user's reference photos.
//
// Every mask is real geometry. An offline baker measured the photos (scaled by the chip ring, radius 0.85 head units),
// traced each part's silhouette and sculpted its relief; what ships is, per mask:
//   assets/peking/<id>.bin    header JSON + 16-bit meshes of the sculpted parts (face, headdress, wings, beard …)
//   assets/peking/<id>-c.jpg  colour atlas, assets/peking/<id>-n.jpg  object-space normal atlas (fine relief)
// Pom-poms, pearls, pins, tassels, cords and feathers are generated here from the measured positions in the header.
// Old approaches the user rejected: procedural primitives, photo cut-outs on a curved sheet, posterised vector plates.
(function () {
  const ASSET = 'assets/peking/';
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
  function loadTexture(url) {
    return new Promise((resolve, reject) => new THREE.TextureLoader().load(url, resolve, undefined, () => reject(new Error(url))));
  }
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // ---------- sculpted parts ----------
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
  // front = relief lit by the normal atlas; side = the silhouette pushed back, plus a flat back
  function partGeometries(l, win) {
    const pos = new Float32Array(l.nv * 3), uv = new Float32Array(l.nv * 2);
    const [x0, x1, y0, y1] = win, [u0, v0, us, vs] = l.uv;
    for (let i = 0; i < l.nv; i++) {
      const x = l.pos[i * 3] / 1e4, y = l.pos[i * 3 + 1] / 1e4;
      pos[i * 3] = x; pos[i * 3 + 1] = y + (l.dy || 0); pos[i * 3 + 2] = l.pos[i * 3 + 2] / 1e4;
      uv[i * 2] = u0 + (x - x0) / (x1 - x0) * us;
      uv[i * 2 + 1] = 1 - (v0 + (y1 - y) / (y1 - y0) * vs);
    }
    const front = new THREE.BufferGeometry();
    front.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    front.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    front.setIndex(new THREE.BufferAttribute(new Uint16Array(l.idx.subarray(0, l.nt * 3)), 1));
    front.computeVertexNormals();
    // Side and back, seen when the model is turned: the wall drops part of the depth, then the back swells to the full
    // depth like a pillow. Wall and back share vertices and the wall normals are averaged along the outline.
    // (old approach: a straight wall with one normal per outline step looked corrugated and ended in a flat, cut-out back)
    const mirrored = l.mirror !== undefined, rim = [];
    let at = l.nt * 3;
    const loops = l.loops.map((len) => { const q = l.idx.subarray(at, at + len); at += len; rim.push(...q); return q; });
    const swell = Math.min(0.07, l.depth * 0.9);
    const backZ = (i) => {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      if (mirrored) return 2 * l.mirror - z;
      let d = swell * swell;
      for (let k = 0; k < rim.length; k++) { const e = pos[rim[k] * 3] - x, f = pos[rim[k] * 3 + 1] - y, q = e * e + f * f; if (q < d) d = q; }
      const t = 1 - Math.sqrt(d) / swell;
      return z - l.depth * (0.5 + 0.5 * Math.sqrt(Math.max(0, 1 - t * t)));
    };
    const sp = [], su = [], si = [], walls = [];
    for (let i = 0; i < l.nv; i++) { sp.push(pos[i * 3], pos[i * 3 + 1], backZ(i)); su.push(uv[i * 2], uv[i * 2 + 1]); }
    loops.forEach((loop) => {
      const b = sp.length / 3, len = loop.length;
      for (let k = 0; k < len; k++) {
        const c = loop[k], n = (k + 1) % len;
        sp.push(pos[c * 3], pos[c * 3 + 1], pos[c * 3 + 2]); su.push(uv[c * 2], uv[c * 2 + 1]);
        si.push(b + k, c, b + n, b + n, c, loop[n]);
      }
      walls.push([b, loop]);
    });
    const wallCount = si.length;
    if (l.back) for (let k = 0; k < l.nt * 3; k += 3) si.push(l.idx[k], l.idx[k + 2], l.idx[k + 1]);
    const side = new THREE.BufferGeometry();
    side.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    side.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2));
    side.setIndex(si);
    side.computeVertexNormals();
    const sn = side.attributes.normal;
    walls.forEach(([b, loop]) => {
      const len = loop.length, W = Math.min(5, Math.floor(len / 6));
      [(k) => b + k, (k) => loop[k]].forEach((at_) => {
        const src = []; for (let k = 0; k < len; k++) { const v = at_(k); src.push([sn.getX(v), sn.getY(v), sn.getZ(v)]); }
        for (let k = 0; k < len; k++) {
          let x = 0, y = 0, z = 0;
          for (let j = -W; j <= W; j++) { const q = src[(k + j + len) % len], w = W + 1 - Math.abs(j); x += q[0] * w; y += q[1] * w; z += q[2] * w; }
          const q = Math.hypot(x, y, z) || 1; sn.setXYZ(at_(k), x / q, y / q, z / q);
        }
      });
    });
    // hats stand clear of the head: their back repeats the front's colours (group 1), other backs stay plain
    if (mirrored) { side.addGroup(0, wallCount, 0); side.addGroup(wallCount, si.length - wallCount, 1); }
    return { front, side };
  }

  // ---------- small parts ----------
  // Pom-pom: thousands of short tapering hairs on a core; hair roots are darker, so the ball reads as plush.
  // tone2 = [hex, hex2, dx, dy, offset]: fur of two colours, split by the plane d·v > offset
  function pomGeometry(hairs, tone2) {
    const pos = [], nor = [], col = [];
    const N = hairs, golden = Math.PI * (3 - Math.sqrt(5)), v = new THREE.Vector3(), t = new THREE.Vector3(), up = new THREE.Vector3();
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < N; i++) {
      const y = 1 - (2 * i + 1) / N, r = Math.sqrt(1 - y * y), a = i * golden;
      v.set(Math.cos(a) * r, y, Math.sin(a) * r);
      v.x += (rnd() - 0.5) * 0.1; v.y += (rnd() - 0.5) * 0.1; v.z += (rnd() - 0.5) * 0.1; v.normalize();
      up.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5); t.crossVectors(v, up).normalize();
      const len = 0.965 + rnd() * 0.045, w = 0.0165, root = 0.76, tone = 0.88 + rnd() * 0.2;
      const lx = (rnd() - 0.5) * 0.05, ly = (rnd() - 0.5) * 0.05 - 0.01, lz = (rnd() - 0.5) * 0.05;
      pos.push(v.x * root - t.x * w, v.y * root - t.y * w, v.z * root - t.z * w, v.x * root + t.x * w, v.y * root + t.y * w, v.z * root + t.z * w,
        v.x * len + lx, v.y * len + ly, v.z * len + lz);
      for (let k = 0; k < 3; k++) nor.push(v.x, v.y, v.z);
      for (let k = 0; k < 9; k++) col.push((k < 6 ? 0.54 : 0.80) * tone);
    }
    const core = new THREE.IcosahedronGeometry(0.90, 3).toNonIndexed(), cp = core.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      v.fromBufferAttribute(cp, i); pos.push(v.x, v.y, v.z); v.normalize(); nor.push(v.x, v.y, v.z); col.push(0.58, 0.58, 0.58);
    }
    core.dispose();
    if (tone2) {
      const a = srgbColor(tone2[0]), b = srgbColor(tone2[1]);
      for (let i = 0; i < col.length; i += 3) {
        const w = 0.09 * Math.sin(nor[i] * 9 + nor[i + 2] * 5) + 0.05 * Math.sin(nor[i + 1] * 23);
        const c = nor[i] * tone2[2] + nor[i + 1] * tone2[3] + w > tone2[4] ? b : a;
        col[i] *= c.r; col[i + 1] *= c.g; col[i + 2] *= c.b;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  }
  function addPoms(g, list) {
    const groups = {}; // one instanced mesh per colour and size class
    const furMat = (hex) => new THREE.MeshStandardMaterial({ color: srgbColor(hex), roughness: 0.95, metalness: 0, vertexColors: true, side: THREE.DoubleSide, envMapIntensity: 0.35 });
    list.filter((p) => p[5]).forEach((p) => {
      const mesh = new THREE.Mesh(pomGeometry(6000, [p[4], p[5], p[6], p[7], p[8]]), furMat('#ffffff'));
      mesh.position.set(p[0], p[1], p[2]); mesh.scale.setScalar(p[3]); g.add(mesh);
    });
    list.filter((p) => !p[5]).forEach((p) => { const k = `${p[4]}|${p[3] > 0.11 ? 9000 : p[3] > 0.075 ? 6000 : 4500}`; (groups[k] = groups[k] || []).push(p); });
    const geos = {}, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    Object.keys(groups).forEach((key) => {
      const [hex, hairs] = key.split('|'), items = groups[key];
      const inst = new THREE.InstancedMesh(geos[hairs] || (geos[hairs] = pomGeometry(Number(hairs))), furMat(hex), items.length);
      items.forEach((p, i) => {
        q.setFromEuler(e.set(i * 1.3, i * 2.1, i * 0.7));
        m.compose(V3(p[0], p[1], p[2]), q, V3(p[3], p[3], p[3] * 0.92)); inst.setMatrixAt(i, m);
      });
      inst.frustumCulled = false;
      g.add(inst);
    });
  }
  function addSpheres(g, list, mat, seg) {
    if (!list.length) return;
    const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)), mat, list.length), m = new THREE.Matrix4();
    list.forEach((p, i) => { m.makeScale(p[3], p[3], p[3]).setPosition(p[0], p[1], p[2]); inst.setMatrixAt(i, m); });
    inst.frustumCulled = false;
    g.add(inst);
  }
  const FINISH = {
    lacquer: { roughness: 0.4, metalness: 0.05, envMapIntensity: 0.5 },
    metal: { roughness: 0.3, metalness: 0.7, envMapIntensity: 1.1 },
    rubber: { roughness: 0.55, metalness: 0, envMapIntensity: 0.45 },
    cloth: { roughness: 0.85, metalness: 0, envMapIntensity: 0.3 }
  };
  const finish = (hex, kind, extra) => new THREE.MeshStandardMaterial(Object.assign({ color: srgbColor(hex) }, FINISH[kind], extra));
  function addTube(g, t) {
    const pts = t.p.map((p) => V3(p[0], p[1], p[2])), curve = pts.length > 2 ? new THREE.CatmullRomCurve3(pts, false, 'centripetal') : new THREE.LineCurve3(pts[0], pts[1]);
    const seg = pts.length > 2 ? pts.length * 6 : 1, geo = new THREE.TubeGeometry(curve, seg, t.r, t.r > 0.015 ? 14 : 8, false);
    if (t.e !== undefined) { // ends thin out to t.e of the radius
      const p = geo.attributes.position, c = new THREE.Vector3(), ring = p.count / (seg + 1);
      for (let i = 0; i <= seg; i++) {
        curve.getPointAt(i / seg, c);
        const k = t.e + (1 - t.e) * smooth(0, 0.14, Math.min(i / seg, 1 - i / seg));
        for (let j = i * ring; j < (i + 1) * ring; j++) p.setXYZ(j, c.x + (p.getX(j) - c.x) * k, c.y + (p.getY(j) - c.y) * k, c.z + (p.getZ(j) - c.z) * k);
      }
    }
    const mesh = new THREE.Mesh(geo, finish(t.c, t.m));
    g.add(mesh);
    return mesh;
  }
  function addTassel(g, t, pearl) {
    const r = t.r, cloth = finish(t.c, 'cloth'), gold = finish('#cfa04a', 'metal'), H = t.y - t.y1;
    const put = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.set(t.x, y, t.z); g.add(m); return m; };
    put(new THREE.CylinderGeometry(0.0045, 0.0045, t.y0 - t.y, 8), cloth, (t.y0 + t.y) / 2);
    put(new THREE.SphereGeometry(r * (t.top ? 0.56 : 0.40), 16, 12), t.top ? pearl : gold, t.y + r * (t.top ? 1.5 : 1.45));
    put(new THREE.SphereGeometry(r, 28, 20), pearl, t.y);
    const top = t.y - r * 1.0, capH = H * 0.24;
    // wrapped neck: domed shoulder, two gold bindings
    const profile = [[0, 0], [0.55, -0.02], [0.86, -0.10], [0.95, -0.22], [0.95, -1]].map((p) => new THREE.Vector2(p[0] * r, p[1] * capH));
    put(new THREE.LatheGeometry(profile.reverse(), 24), cloth, top);
    [0.36, 0.84].forEach((k) => { for (let j = -1; j <= 1; j++) { const ring = put(new THREE.TorusGeometry(r * 0.95, r * 0.12, 8, 28), gold, top - capH * k + j * r * 0.17); ring.rotation.x = Math.PI / 2; } });
    // strands: twisted cords that fan out slightly
    const N = 64, L0 = top - capH - t.y1, geo = new THREE.CylinderGeometry(0.0042, 0.0046, 1, 6), inst = new THREE.InstancedMesh(geo, cloth, N);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), a0 = new THREE.Vector3(), a1 = new THREE.Vector3(), up = V3(0, 1, 0), c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const a = i * 2.39996, k = Math.sqrt((i + 0.5) / N);
      a0.set(Math.cos(a) * k * r * 0.86, top - capH + 0.004, Math.sin(a) * k * r * 0.86);
      a1.set(Math.cos(a) * k * r * 1.45, top - capH - L0 * (0.965 + 0.035 * Math.sin(i * 7.7)), Math.sin(a) * k * r * 1.3);
      const d = a1.clone().sub(a0), len = d.length();
      q.setFromUnitVectors(up, d.normalize().negate());
      m.compose(a0.clone().add(a1).multiplyScalar(0.5).add(V3(t.x, 0, t.z)), q, V3(1, len, 1));
      inst.setMatrixAt(i, m);
      inst.setColorAt(i, c.setScalar(0.56 + 0.32 * ((i * 37) % 11) / 10));
    }
    inst.frustumCulled = false;
    g.add(inst);
  }

  // ---------- one-off parts ----------
  let seed = 11;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // hair-like blades: each is a thin strip along a curve; list of { p: [V3…], w, c: [root, tip] }
  function bladeMesh(blades, hex) {
    const pos = [], nor = [], col = [], idx = [];
    blades.forEach((b) => {
      const n = b.p.length, o = pos.length / 3;
      for (let i = 0; i < n; i++) {
        const a = b.p[Math.max(0, i - 1)], c = b.p[Math.min(n - 1, i + 1)], t = c.clone().sub(a).normalize();
        const k = i / (n - 1), w = b.w * (1 - 0.8 * k * k), sx = -t.y, sy = t.x, q = Math.hypot(sx, sy) || 1, s = b.c[0] + (b.c[1] - b.c[0]) * k;
        pos.push(b.p[i].x - sx / q * w, b.p[i].y - sy / q * w, b.p[i].z, b.p[i].x + sx / q * w, b.p[i].y + sy / q * w, b.p[i].z);
        const nn = b.n || [0, 0, 1];
        nor.push(...nn, ...nn); col.push(s, s, s, s, s, s);
        if (i) idx.push(o + i * 2 - 2, o + i * 2 - 1, o + i * 2, o + i * 2 - 1, o + i * 2 + 1, o + i * 2);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: srgbColor(hex), roughness: 0.95, metalness: 0, vertexColors: true, side: THREE.DoubleSide, envMapIntensity: 0.15 }));
  }
  // cut-bristle tuft: a cone of bristles from p along d, radius r0 → r1
  function addBrush(g, b) {
    const d = V3(b.d[0], b.d[1], b.d[2] || 0).normalize(), side = V3(-d.y, d.x, 0).normalize(), out = V3(0, 0, 1), blades = [];
    for (let i = 0; i < 620; i++) {
      const a = rand() * Math.PI * 2, k = Math.sqrt(rand()), c = Math.cos(a) * k, s = Math.sin(a) * k, l = b.l * (0.9 + 0.1 * rand()) * (b.ragged ? 0.55 + 0.75 * rand() : 1);
      const p0 = V3(...b.p).addScaledVector(side, c * b.r0).addScaledVector(out, s * b.r0);
      const p2 = V3(...b.p).addScaledVector(side, c * b.r1).addScaledVector(out, s * b.r1).addScaledVector(d, l * (1 - 0.12 * k * k));
      const n = side.clone().multiplyScalar(c).addScaledVector(out, Math.max(0.25, s)).normalize();
      const tone = 0.72 + 0.4 * rand();
      blades.push({ p: [p0, p0.clone().lerp(p2, 0.5), p2], w: 0.0042, c: [0.5 * tone, 1.05 * tone], n: [n.x, n.y, n.z] });
    }
    g.add(bladeMesh(blades, b.c));
  }
  // helmet plume: long horsehair that rises from the socket, spreads and falls
  function addPlume(g, b) {
    const [x, y, z] = b.p, blades = [];
    for (let i = 0; i < 3200; i++) {
      const u = rand() * 2 - 1, v = rand() * 2 - 1, k = Math.min(1, Math.hypot(u, v)), lean = Math.sign(u) * Math.pow(Math.abs(u), 1.15);
      const h = b.h * (1 - 0.38 * u * u) * (0.80 + 0.22 * rand()), fall = Math.pow(Math.abs(u), 2.0) * b.h * 0.55 * rand();
      const zz = z + v * 0.08;
      const pts = [V3(x + u * 0.032, y - 0.01, z + v * 0.03), V3(x + lean * b.w * 0.30, y + h * 0.45, zz + v * 0.03), V3(x + lean * b.w * 0.66, y + h * 0.86, zz + v * 0.06),
        V3(x + lean * b.w * 0.90, y + h * 0.98 - fall * 0.4, zz + v * 0.08), V3(x + lean * b.w * (1.0 + 0.08 * rand()), y + h * (1.02 - 0.1 * k) - fall * 1.25, zz + v * 0.09)];
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), tone = 0.62 + 0.55 * rand() + 0.12 * v;
      const n = V3(lean * 0.6, 0.35, v > 0 ? 1 : -1).normalize();
      blades.push({ p: curve.getPoints(9), w: 0.0085, c: [0.55 * tone, 1.05 * tone], n: [n.x, n.y, n.z] });
    }
    g.add(bladeMesh(blades, b.c));
  }
  // long pheasant tail feather: barbs on both sides of a shaft, dark chevron bars on tan
  function addFeather(g, f) {
    const curve = new THREE.CatmullRomCurve3(f.p.map((p) => V3(...p)), false, 'centripetal'), N = 520, pos = [], nor = [], col = [], idx = [];
    const tan = srgbColor('#b8936a'), pale = srgbColor('#e2cfb0'), dark = srgbColor('#1d1613'), c = new THREE.Color();
    const L = curve.getLength();
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1), p = curve.getPointAt(t), tg = curve.getTangentAt(t), nx = -tg.y, ny = tg.x, q = Math.hypot(nx, ny) || 1;
      const w = f.w * Math.min(1, 0.55 + t * 3) * Math.pow(1 - t, 0.55) + 0.004;
      [-1, 1].forEach((sd) => {
        const ln = w * (0.88 + 0.24 * rand()), sweep = ln * 0.75, o = pos.length / 3, hw = L / N * 0.95;
        // barb quad split in three along its length so the bars and the pale rim can be coloured
        for (let k = 0; k <= 3; k++) {
          const s = k / 3, bx = p.x + nx / q * sd * ln * s + tg.x * sweep * s, by = p.y + ny / q * sd * ln * s + tg.y * sweep * s, bz = p.z - 0.014 * s * s;
          const ww = hw * (1 - 0.45 * s);
          pos.push(bx - tg.x * ww, by - tg.y * ww, bz, bx + tg.x * ww, by + tg.y * ww, bz);
          nor.push(nx * sd * 0.35, ny * sd * 0.35, 0.93, nx * sd * 0.35, ny * sd * 0.35, 0.93);
          const phase = (t * L / f.bar) % 1, bar = phase < 0.40 && s < 0.9;
          c.copy(bar ? dark : k === 3 ? pale : tan).multiplyScalar(0.9 + 0.2 * rand());
          col.push(c.r, c.g, c.b, c.r, c.g, c.b);
          if (k) idx.push(o + k * 2 - 2, o + k * 2 - 1, o + k * 2, o + k * 2 - 1, o + k * 2 + 1, o + k * 2);
        }
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0, vertexColors: true, side: THREE.DoubleSide, envMapIntensity: 0.35 })));
    addTube(g, { p: f.p.map((p) => [p[0], p[1], p[2] + 0.004]), r: 0.0045, c: '#4a3626', m: 'lacquer', e: 0.3 });
  }
  // woven flat ribbon along a path, facing the viewer
  function addRibbon(g, r) {
    const curve = new THREE.CatmullRomCurve3(r.p.map((p) => V3(...p)), false, 'centripetal'), N = r.p.length * 8, pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const p = curve.getPointAt(i / N), t = curve.getTangentAt(i / N), q = Math.hypot(t.x, t.y) || 1, nx = -t.y / q * r.w / 2, ny = t.x / q * r.w / 2;
      [[-1, 0], [-0.8, 0.007], [0.8, 0.007], [1, 0], [0.8, -0.007], [-0.8, -0.007]].forEach(([s, z]) => pos.push(p.x + nx * s, p.y + ny * s, p.z + z));
      if (i) for (let k = 0; k < 6; k++) { const a = (i - 1) * 6 + k, b = (i - 1) * 6 + (k + 1) % 6; idx.push(a, b, a + 6, b, b + 6, a + 6); }
    }
    const e = N * 6; for (let k = 1; k < 5; k++) idx.push(0, k + 1, k, e, e + k, e + k + 1);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, finish(r.c, 'cloth', { side: THREE.DoubleSide })));
  }
  function addLathe(g, l) {
    const m = new THREE.Mesh(new THREE.LatheGeometry(l.p.map((p) => new THREE.Vector2(p[0], p[1])), 40), finish(l.c, l.m, { side: THREE.DoubleSide }));
    m.position.set(...l.at); g.add(m);
  }

  function assemble(g, head, colorMap, normalMap) {
    const mats = {};
    const pearl = new THREE.MeshPhysicalMaterial({ color: srgbColor('#aba09a'), roughness: 0.42, metalness: 0.1, envMapIntensity: 0.7, clearcoat: 1, clearcoatRoughness: 0.12 });
    const matFor = (key) => {
      if (mats[key]) return mats[key];
      const d = head.mats[key], base = { map: colorMap, roughness: d.rough, metalness: d.metal, envMapIntensity: d.env };
      if (d.tint) base.color = new THREE.Color(d.tint, d.tint, d.tint);
      return (mats[key] = {
        front: new THREE.MeshStandardMaterial(Object.assign({ normalMap, normalMapType: THREE.ObjectSpaceNormalMap }, base)),
        back: new THREE.MeshStandardMaterial(base),
        side: new THREE.MeshStandardMaterial({ color: srgbColor(d.side), roughness: Math.min(1, d.rough + 0.1), metalness: d.metal, envMapIntensity: d.env, side: THREE.DoubleSide })
      });
    };
    head.layers.forEach((l) => {
      const { front, side } = partGeometries(l, head.window), m = matFor(l.mat);
      const a = new THREE.Mesh(front, m.front), b = new THREE.Mesh(side, l.mirror === undefined ? m.side : [m.side, m.back]);
      a.name = l.name; b.name = `${l.name}-side`;
      g.add(a, b);
    });
    if (head.poms && head.poms.length) addPoms(g, head.poms);
    if (head.pearls) addSpheres(g, head.pearls, pearl, 22);
    if (head.beads) addSpheres(g, head.beads.p.map((p) => [p[0], p[1], p[2], head.beads.r]), pearl, 12);
    (head.tubes || []).forEach((t) => addTube(g, t));
    (head.tassels || []).forEach((t) => addTassel(g, t, pearl));
    const studs = {};
    (head.studs || []).forEach((p) => { (studs[p[4]] = studs[p[4]] || []).push(p); });
    Object.keys(studs).forEach((hex) => addSpheres(g, studs[hex], finish(hex, 'metal'), 20));
    (head.brushes || []).forEach((b) => addBrush(g, b));
    (head.feathers || []).forEach((f) => addFeather(g, f));
    (head.ribbons || []).forEach((r) => addRibbon(g, r));
    (head.lathes || []).forEach((l) => addLathe(g, l));
    if (head.plume) addPlume(g, head.plume);
  }

  // shared with the other mask sets (kabuki-masks.js)
  window.MaskKit = { readParts, partGeometries, loadTexture };

  // returns the group at once; the model fills in when its files have arrived (userData.ready resolves true / false)
  window.buildPekingMask = function buildPekingMask(spec) {
    const g = new THREE.Group();
    g.userData.pekingMask = spec.id;
    g.userData.ready = Promise.all([fetchMask(spec.id), loadTexture(`${ASSET}${spec.id}-c.jpg`), loadTexture(`${ASSET}${spec.id}-n.jpg`)])
      .then(([buf, colorMap, normalMap]) => {
        if (!g.parent) { colorMap.dispose(); normalMap.dispose(); return false; } // taken off while loading
        colorMap.encoding = THREE.sRGBEncoding;
        [colorMap, normalMap].forEach((t) => { t.anisotropy = 4; });
        assemble(g, readParts(buf), colorMap, normalMap);
        g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
        g.userData.pkReady = true;
        return true;
      }).catch((e) => { console.warn('peking mask', spec.id, e); return false; });
    return g;
  };
})();
