// The everyday wardrobe (crew, season and travel costumes), redesigned 12-25 at the user's request ("your own way: cleaner, more refined").
// Loaded before the main script of index.html, like reference-costumes.js: build() runs when a costume is worn, so the helpers of the
// main script (THREE, torsoSdf, partTop, PT, accMat, ringWrap …) exist by then.
// WARDROBE_KIT.weave() turns a flat material into cloth: a fine weave up close, soft folds, and a light edge that reads as sheen.
const WARDROBE_KIT = (() => {
  'use strict';
  const KINDS = { // weave period (units), weave depth, fold depth, edge sheen, roughness, twill (0 plain … 1 diagonal)
    cotton: { p: 0.0125, d: 0.0011, f: 0.0016, s: 0.16, r: 0.9, t: 0.25 },
    twill: { p: 0.0135, d: 0.0014, f: 0.0018, s: 0.14, r: 0.86, t: 1 },
    denim: { p: 0.0145, d: 0.0018, f: 0.0014, s: 0.1, r: 0.92, t: 1 },
    knit: { p: 0.024, d: 0.0021, f: 0.0008, s: 0.24, r: 0.97, t: 0 },
    silk: { p: 0.009, d: 0.0004, f: 0.0034, s: 0.5, r: 0.5, t: 0.5 },
    satin: { p: 0.008, d: 0.0002, f: 0.003, s: 0.36, r: 0.34, t: 1 },
    plush: { p: 0.0105, d: 0.0012, f: 0.0007, s: 0.55, r: 0.95, t: 0.15 },
    ramie: { p: 0.017, d: 0.0012, f: 0.0026, s: 0.34, r: 0.74, t: 0 }
  };
  function weave(m, kind) {
    const k = KINDS[kind]; if (!k || m.userData.cloth) return m;
    m.userData.cloth = kind; m.roughness = k.r; m.extensions = Object.assign({}, m.extensions, { derivatives: true });
    const before = m.onBeforeCompile, key = m.customProgramCacheKey ? m.customProgramCacheKey() : '', F = (v) => v.toFixed(5);
    m.onBeforeCompile = (sh, r) => {
      if (before) before.call(m, sh, r);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vClothP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvClothP = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vClothP;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          // the weave is laid on from the front, the side and the top and blended where the cloth turns
          // (old: one diagonal x + z projection, which smeared into long streaks on one front and one back corner)
          vec3 q = vClothP, c = q * ${F(6.28318 / k.p)}, on = normalize(cross(dFdx(q), dFdy(q)) + 1e-9), wt = pow(abs(on), vec3(4.0));
          float near = 1.0 - smoothstep(0.7, 2.4, length(fwidth(c)));
          vec2 sg = vec2(on.x < 0.0 ? 1.0 : -1.0, on.z < 0.0 ? -1.0 : 1.0);
          vec3 th = mix(vec3(sin(c.z) * sin(c.y), sin(c.x) * sin(c.z), sin(c.x) * sin(c.y)) * vec3(sg.x, 1.0, sg.y), sin(vec3(c.z * sg.x + c.y, c.x + c.z, c.x * sg.y + c.y)), ${F(k.t)});
          float w = dot(th, wt) / (wt.x + wt.y + wt.z);
          float fold = sin(q.x * 9.0 + sin(q.y * 7.0 + q.z * 5.0) * 1.7) * sin(q.y * 11.0 - q.z * 8.0 + q.x * 4.0);
          float h = w * near * ${F(k.d)} + fold * ${F(k.f)};
          vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition), gx = cross(dpy, normal), gy = cross(normal, dpx);
          float det = dot(dpx, gx);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(h) * gx + dFdy(h) * gy));
          diffuseColor.rgb *= 1.0 + w * near * 0.05;
        }`)
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        { float e = 1.0 - abs(dot(normal, normalize(vViewPosition))); reflectedLight.indirectDiffuse += (diffuseColor.rgb * 0.85 + 0.03) * e * e * e * ${F(k.s)}; }`);
    };
    m.customProgramCacheKey = () => key + '|cloth:' + kind;
    return m;
  }
  // recolour: everything whose hue lies within `width` of `from` turns to `to` (0..1); skin-pale, grey and gold parts stay. `sat`, `val` scale it.
  function tint(m, { from, to, width = 0.1, sat = 1, val = 1, floor = 0.18 }) {
    if (m.userData.tint) return m; m.userData.tint = true;
    const before = m.onBeforeCompile, key = m.customProgramCacheKey ? m.customProgramCacheKey() : '', F = (v) => v.toFixed(4);
    m.onBeforeCompile = (sh, r) => {
      if (before) before.call(m, sh, r);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        vec3 tintHsv(vec3 c) { vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0), p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g)), q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r)); float d = q.x - min(q.w, q.y); return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-6)), d / (q.x + 1e-6), q.x); }
        vec3 tintRgb(vec3 c) { vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0); return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 s = pow(max(diffuseColor.rgb, 0.0), vec3(0.4545)), h = tintHsv(s); float d = abs(fract(h.x - ${F(from)} + 0.5) - 0.5), w = (1.0 - smoothstep(${F(width * 0.75)}, ${F(width)}, d)) * smoothstep(${F(floor * 0.4)}, ${F(floor)}, h.y);
          vec3 t = tintRgb(vec3(fract(h.x + ${F(to - from + 1)}), clamp(h.y * ${F(sat)}, 0.0, 1.0), clamp(h.z * ${F(val)}, 0.0, 1.0))); diffuseColor.rgb = pow(mix(s, t, w), vec3(2.2)); }`);
    };
    m.customProgramCacheKey = () => key + '|tint:' + [from, to, width, sat, val, floor].join();
    return m;
  }
  const each = (root, fn) => { const seen = new Set(); root.traverse((o) => { if (!o.isMesh || o.userData.keepHue) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m && m.isMeshStandardMaterial && !seen.has(m)) { seen.add(m); fn(m, o); } }); }); };
  return { KINDS, weave, tint, each };
})();

const WARDROBE = (() => {
  'use strict';
  const PI = Math.PI, TAU = PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const GOLD = '#d9a93f', IVORY = '#fbf4e4', INK = '#17171c', JADE = '#3f9a78';
  const clothMat = (hex, kind, extra) => WARDROBE_KIT.weave(accMat(hex, 0.8, 0, extra), kind);
  const gold = (r = 0.3) => accMat('#e0b04a', r, 0.78, { envMapIntensity: 0.9 });
  const silver = () => accMat('#d5dae0', 0.24, 0.9, { envMapIntensity: 0.9 });
  const mesh = (geo, mat, pos, rot, scale) => { const m = new THREE.Mesh(geo, mat); if (pos) m.position.set(...pos); if (rot) m.rotation.set(...rot); if (scale) m.scale.set(...scale); return m; };
  const group = (...o) => { const g = new THREE.Group(); o.forEach((x) => x && g.add(x)); return g; };
  const mix = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();

  // ---------- things that lie on the cloth ----------
  // first cloth hit straight in front of (dir 1) or behind (dir -1) the body, with its outward normal
  function on(sdf, x, y, dir = 1) {
    let hi = 0.75, lo = null;
    for (let z = 0.75; z > -0.3; z -= 0.008) { if (sdf(x, y, dir * z) < 0) { lo = z; break; } hi = z; }
    if (lo === null) return null;
    for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (sdf(x, y, dir * m) < 0) lo = m; else hi = m; }
    const z = dir * (lo + hi) / 2, e = 0.004;
    return { p: V(x, y, z), n: V(sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)).normalize() };
  }
  function place(o, q, lift = 0.004, roll = 0) {
    if (!q) { o.visible = false; return o; }
    o.position.copy(q.p).addScaledVector(q.n, lift); o.quaternion.setFromUnitVectors(V(0, 0, 1), q.n); if (roll) o.rotateZ(roll);
    return o;
  }
  // raised cord / piping / stitching along [x, y] points
  function cord(sdf, pts, r, mat, dir = 1, lift = 0.3, n = 40) {
    const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0)), false, 'centripetal'), out = [];
    for (let i = 0; i <= n; i++) { const p = c.getPoint(i / n), q = on(sdf, p.x, p.y, dir); if (q) out.push(q.p.addScaledVector(q.n, r * lift)); }
    return out.length < 3 ? new THREE.Group() : new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(out), n * 2, r, 7), mat);
  }
  // embroidery / print: a crisp picture that follows the cloth. draw(ctx) works in world units (x right, y up; mirrored for the back)
  function patch(sdf, x0, x1, y0, y1, draw, { dir = 1, px = 512, lift = 0.0035, rough = 0.6, metal = 0, bump = 0.004 } = {}) {
    const w = x1 - x0, h = y1 - y0, k = px / Math.max(w, h), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
    const g = c.getContext('2d'); g.setTransform(k, 0, 0, -k, -x0 * k, c.height + y0 * k); draw(g);
    const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
    const NX = 26, NY = 26, pos = [], uv = [], idx = [], ok = [];
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const u = i / NX, v = j / NY, q = on(sdf, dir * (x0 + w * u), y0 + h * v, dir); ok.push(!!q);
      if (q) { q.p.addScaledVector(q.n, lift); pos.push(q.p.x, q.p.y, q.p.z); } else pos.push(0, 0.5, 0);
      uv.push(u, v);
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, d = a + NX + 1, e = d + 1; if (ok[a] && ok[b] && ok[d] && ok[e]) idx.push(a, b, e, a, e, d); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.03, roughness: rough, metalness: metal, bumpMap: bump ? tex : null, bumpScale: bump, envMapIntensity: metal ? 0.9 : 0.35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  }
  const button = (hex, r = 0.016, metal = 0.7) => {
    const m = accMat(hex, metal > 0.4 ? 0.28 : 0.42, metal), g = group(mesh(new THREE.CylinderGeometry(r, r * 1.08, r * 0.42, 22), m, null, [PI / 2, 0, 0]), mesh(new THREE.SphereGeometry(r * 0.82, 18, 10), m, [0, 0, r * 0.18], null, [1, 1, 0.42]));
    return g;
  };
  const buttons = (sdf, list, hex, r, metal) => group(...list.map(([x, y]) => place(button(hex, r, metal), on(sdf, x, y))));

  // ---------- sleeves with their own artwork ----------
  // draw(ctx, S): x = turn around the arm (0 = front, +0.25 = outside, ±0.5 = back seam), y = height on the arm (0.1 shoulder … S.y1 cuff)
  function sleeves(draw, { y1 = -0.31, flare = 0, round = false, pose = null, kind = 'cotton', rim = '#ffffff', tube = 0.01, px = 1024 } = {}) {
    const make = (left) => {
      const y0 = 0.105, H = Math.round(px * 0.42), c = document.createElement('canvas'); c.width = px; c.height = H;
      const g = c.getContext('2d'); g.setTransform(left ? -px : px, 0, 0, -H / (y0 - y1), px / 2, H * y0 / (y0 - y1)); draw(g, { y0, y1, left });
      const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.wrapS = THREE.RepeatWrapping; tex.offset.x = 0.5; tex.anisotropy = 4;
      const n = round ? 26 : 16, pts = [], b = round ? sleeveBulgeDir(left, pose && pose[left ? 'l' : 'r']) : null;
      for (let i = 0; i <= n; i++) { const y = y1 + (0.08 - y1) * (i / n); pts.push(new THREE.Vector2(sleeveR(y, flare, round), y)); }
      pts.push(new THREE.Vector2(0.06, 0.095), new THREE.Vector2(0.001, 0.105));
      const geo = new THREE.LatheGeometry(pts, 36), P = geo.attributes.position, uv = geo.attributes.uv;
      for (let i = 0; i < P.count; i++) {
        uv.setY(i, (P.getY(i) - y1) / (y0 - y1));
        if (b) { const e = sleeveExtra(P.getY(i), flare, round) * SLEEVE_HANG; P.setX(i, P.getX(i) + b.x * e); P.setZ(i, P.getZ(i) + b.z * e / 0.9); }
      }
      if (b) geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, clothMat('#ffffff', kind, { map: tex, side: THREE.DoubleSide })); m.scale.set(1, 1, 0.9);
      const e = sleeveExtra(y1, flare, round), lip = mesh(new THREE.TorusGeometry(sleeveR(y1, flare, round) - tube * 0.4, tube, 8, 44), clothMat(rim, kind), [b ? b.x * e * SLEEVE_HANG : 0, y1 + tube * 0.3, b ? b.z * e * SLEEVE_HANG : 0], [PI / 2, 0, 0], [1, 0.9, 1]);
      return group(m, lip);
    };
    return { L: make(true), R: make(false) };
  }
  // Sleeves that follow the arm in every pose. Old: wide bells pushed out of the coat for the resting pose only (drape): with the arms
  // forward or up the inner edge showed torn, and the hand sat in an empty bell. Here the fullness lies above a cuff that closes on the
  // arm (its lining runs up to the arm, in shade), so there is no gap to look into and nothing has to be pushed away.
  // puff: fullness, most at `peak`; fold: [how many, how deep] gathers at the cuff; flare: widening to the hem; cuff: [height, out below, out above]; hang: the arm pose it hangs down in (the side towards the chip ring stays close to the arm)
  const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function fitted(draw, { y1 = -0.31, fit = 0.02, puff = 0, peak = -0.15, fold = null, flare = 0, cuff = [0, 0, 0], round = 0.008, kind = 'cotton', shade = 0.5, px = 1024, hang = null, more = null } = {}) {
    const [ch, c0, c1] = cuff, yc = y1 + ch, arm = (y) => (armR(y - 0.02) + 2 * armR(y) + armR(y + 0.02)) / 4;
    const full0 = (y) => (y > peak ? ss(0.09, peak, y) : ss(yc - 0.004, peak, y)), body = (y) => fit + puff * full0(y) + flare * ss(0, y1, y);
    const thick = (y) => (ch ? body(Math.max(y, yc)) + (fit + c0 + (c1 - c0) * Math.min(1, (y - y1) / ch) - body(yc)) * ss(yc + 0.004, yc - 0.005, y) : body(y));
    const cap = 0.012, top = 0.098, R = (y) => (y > cap ? (arm(cap) + body(cap)) * Math.pow(Math.max(0, 1 - ((y - cap) / (top - cap)) ** 2), 0.62) : arm(y) + thick(y));
    const make = (s) => {
      const down = hang ? sleeveBulgeDir(s < 0, hang[s < 0 ? 'l' : 'r']) : { x: s, z: 0 }, off = hang ? 0.85 : 0.35;
      const H = Math.round(px * 0.42), c = document.createElement('canvas'); c.width = px; c.height = H; const g = c.getContext('2d'); g.setTransform(s < 0 ? -px : px, 0, 0, -H / (top - y1), px / 2, H * top / (top - y1)); draw(g);
      const map = new THREE.CanvasTexture(c); map.encoding = THREE.sRGBEncoding; map.wrapS = THREE.RepeatWrapping; map.offset.x = 0.5; map.anisotropy = 4;
      const pts = [], dark = [], add = (r, y, k = 1) => { pts.push(new THREE.Vector2(Math.max(r, 0.001), y)); dark.push(k); }, rim = R(y1 + round);
      add(arm(y1 + 0.05) - 0.01, y1 + 0.045, shade * 0.7); add(arm(y1 + 0.02) + 0.003, y1 + 0.022, shade); add(Math.max(rim - round * 2, arm(y1) + 0.004), y1 + round, 0.85);
      for (let i = 1; i < 6; i++) { const a = PI * i / 6; add(rim - round - Math.cos(a) * round, y1 + round - Math.sin(a) * round); }
      const ys = []; for (let i = 0; i <= 30; i++) ys.push(y1 + round + (cap - y1 - round) * i / 30); if (ch) [-0.006, -0.003, 0, 0.003, 0.006].forEach((d) => ys.push(yc + d)); ys.sort((a, b) => a - b).forEach((y) => add(R(y), y));
      for (let i = 1; i <= 8; i++) { const a = i / 8 * PI / 2; add(R(cap) * Math.pow(Math.cos(a), 1.24), cap + (top - cap) * Math.sin(a)); }
      const SEG = 64, geo = new THREE.LatheGeometry(pts, SEG), P = geo.attributes.position, uv = geo.attributes.uv, C = new Float32Array(P.count * 3), n = pts.length;
      for (let i = 0; i < P.count; i++) {
        const y = P.getY(i), x = P.getX(i), z = P.getZ(i), r = Math.hypot(x, z) || 1, w = y < yc || i % n < 3 ? 0 : puff * full0(y), f = fold && y > yc - 0.004 && y < peak + 0.06 ? fold[1] * Math.cos(Math.atan2(x, z) * fold[0]) * ss(peak + 0.06, yc + 0.02, y) * ss(yc - 0.004, yc + 0.014, y) : 0, q = dark[i % n];
        P.setX(i, x * (1 + f / r) + down.x * w * off); P.setZ(i, z * (1 + f / r) + down.z * w * off / 0.9); uv.setY(i, (y - y1) / (top - y1)); C.set([q, q, q], i * 3);
      }
      geo.computeVertexNormals(); const N = geo.attributes.normal, a = V(), b = V(); for (let i = 0; i < n; i++) { const j = SEG * n + i; a.fromBufferAttribute(N, i).add(b.fromBufferAttribute(N, j)).normalize(); N.setXYZ(i, a.x, a.y, a.z); N.setXYZ(j, a.x, a.y, a.z); }
      geo.setAttribute('color', new THREE.BufferAttribute(C, 3)); const mat = clothMat('#ffffff', kind, { map, side: THREE.DoubleSide }); mat.vertexColors = true;
      const m = new THREE.Mesh(geo, mat), o = group(m); m.name = 'fittedSleeve'; m.scale.z = 0.9;
      // small parts on the sleeve: ring = a cord round it at height y, at = a part standing on it at the turn u (0 = front, 0.25 = outside)
      if (more) more({ s, o, R, ring: (y, t, mt, out = 0) => o.add(mesh(new THREE.TorusGeometry(R(y) + out, t, 8, 64), mt, [0, y, 0], [PI / 2, 0, 0], [1, 0.9, 1])), at: (u, y, part, out = 0) => { const an = u * TAU, r = R(y) + out, k = V(s * Math.sin(an), 0, Math.cos(an) / 0.9).normalize(); part.position.set(s * Math.sin(an) * r, y, Math.cos(an) * r * 0.9); part.quaternion.setFromUnitVectors(V(0, 0, 1), k); o.add(part); } });
      return o;
    };
    return { L: make(-1), R: make(1) };
  }
  // hanbok: round and full below the elbow (배래), drawn in to a cuff band (끝동) of height h
  const hanbokSleeve = (h = 0.055, puff = 0.05) => ({ puff, peak: -0.18, cuff: [h, 0.02, 0.026], round: 0.011, kind: 'silk' });
  const full = (g, hex) => { g.fillStyle = hex; g.fillRect(-1, -1, 3, 3); };
  const band = (g, y, h, hex) => { g.fillStyle = hex; g.fillRect(-1, y, 3, h); };

  // ---------- artwork ----------
  const soft = (g, x0, y0, x1, y1, stops) => { const q = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([k, c]) => q.addColorStop(k, c)); return q; };
  function petalFlower(g, x, y, r, { n = 5, a = '#ffffff', b = '#f7a8c0', core = '#f2c84b', rot = 0, notch = true } = {}) {
    for (let i = 0; i < n; i++) {
      g.save(); g.translate(x, y); g.rotate(rot + i / n * TAU); g.scale(r, r);
      g.fillStyle = soft(g, 0, 0, 0, 1, [[0, b], [0.75, a], [1, a]]); g.beginPath(); g.moveTo(0, 0.08); g.bezierCurveTo(-0.55, 0.3, -0.5, 0.95, -0.14, 1);
      if (notch) g.lineTo(0, 0.86); g.lineTo(0.14, 1); g.bezierCurveTo(0.5, 0.95, 0.55, 0.3, 0, 0.08); g.fill(); g.restore();
    }
    PT.circle(g, x, y, r * 0.2, core);
    for (let i = 0; i < n; i++) { const q = rot + (i + 0.5) / n * TAU; PT.circle(g, x + Math.cos(q) * r * 0.36, y + Math.sin(q) * r * 0.36, r * 0.05, core); }
  }
  function peony(g, x, y, r, a, b, core = '#f2c84b') { // three rings of round petals, dark to light
    [[1, 8, a], [0.74, 7, mix(a, b, 0.5)], [0.48, 5, b]].forEach(([k, n, hex], j) => { for (let i = 0; i < n; i++) { const q = (i + j * 0.5) / n * TAU; PT.circle(g, x + Math.cos(q) * r * k * 0.6, y + Math.sin(q) * r * k * 0.6, r * k * 0.36, hex); PT.ring(g, x + Math.cos(q) * r * k * 0.6, y + Math.sin(q) * r * k * 0.6, r * k * 0.36, r * 0.03, mix(a, '#000000', 0.12)); } });
    PT.circle(g, x, y, r * 0.17, core);
  }
  const leaf = (g, x, y, l, a, hex) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = hex; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, l * 0.36, l, 0); g.quadraticCurveTo(l * 0.5, -l * 0.36, 0, 0); g.fill(); g.restore(); };
  // rolled auspicious cloud (구름무늬)
  function cloud(g, x, y, s, hex, w = 0.006, flip = 1) {
    g.save(); g.translate(x, y); g.scale(s * flip, s); g.strokeStyle = hex; g.lineWidth = w / s; g.lineCap = 'round';
    [[0, 0, 0.26], [-0.36, -0.1, 0.2], [0.34, -0.12, 0.18]].forEach(([cx, cy, r]) => { g.beginPath(); for (let i = 0; i <= 26; i++) { const q = i / 26, a = -0.5 + q * 5.6, k = r * (1 - q * 0.78); g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * k, cy + Math.sin(a) * k); } g.stroke(); });
    g.beginPath(); g.moveTo(-0.6, -0.3); g.quadraticCurveTo(0, -0.42, 0.75, -0.3); g.stroke(); g.restore();
  }
  // all-over motif on a brick grid; stamp(x, y, i, j)
  const allOver = (T, sx, sy, stamp) => { let j = 0; for (let y = Math.floor(T.y0 / sy) * sy; y < T.y1 + sy; y += sy, j++) for (let i = -9; i < 10; i++) stamp((i + (j % 2) * 0.5) * sx, y, i, j); };
  // coiled gold dragon in a round badge (용보): rope ring, curled clouds, scaled body, front-facing head, red pearl
  function dragonBadge(g, x, y, r, ground, k = 1) {
    g.save(); g.translate(x, y); g.scale(r * k, r);
    const G0 = '#8a5a12', G1 = '#e9b949', G2 = '#ffe9a8';
    PT.circle(g, 0, 0, 1, G0); PT.circle(g, 0, 0, 0.965, G1); PT.circle(g, 0, 0, 0.875, G0); PT.circle(g, 0, 0, 0.85, ground);
    for (let i = 0; i < 36; i++) { const a = i / 36 * TAU; g.save(); g.rotate(a); g.fillStyle = i % 2 ? G2 : G0; g.fillRect(0.885, -0.028, 0.07, 0.05); g.restore(); }
    [[-0.5, 0.42, 0.26, '#5fb7a6'], [0.52, 0.36, 0.24, '#e8837b'], [-0.56, -0.3, 0.22, '#7fa8dd'], [0.42, -0.56, 0.24, '#5fb7a6']].forEach(([a, b, s, c], i) => cloud(g, a, b, s, c, 0.034, i % 2 ? -1 : 1));
    const at = (t) => { const a = -0.9 - t * 5.6, q = 0.63 - 0.4 * t ** 5; return [Math.cos(a) * q, Math.sin(a) * q]; }, w = (t) => 0.02 + 0.105 * Math.sin(Math.min(1, t * 1.3) * PI * 0.6);
    for (let i = 0; i < 44; i++) { const t = i / 44, [a, b] = at(t), [c, d] = at(t + 0.01), L = Math.hypot(c - a, d - b) || 1, nx = (d - b) / L, ny = -(c - a) / L; PT.poly(g, [[a + nx * w(t), b + ny * w(t)], [c + nx * (w(t) + 0.075), d + ny * (w(t) + 0.075)], [a + (c - a) * 4 + nx * w(t), b + (d - b) * 4 + ny * w(t)]], '#d8463a'); }
    [[0.028, G0], [0, G1]].forEach(([o, c]) => { for (let i = 0; i <= 160; i++) { const t = i / 160, [a, b] = at(t); PT.circle(g, a, b, w(t) + o, c); } });
    for (let i = 4; i < 56; i++) { const t = i / 57, [a, b] = at(t), [c, d] = at(t + 0.01), q = Math.atan2(d - b, c - a); g.strokeStyle = i % 2 ? G0 : G2; g.lineWidth = 0.016; g.beginPath(); g.arc(a, b, w(t) * 0.72, q - 1.1, q + 1.1); g.stroke(); }
    [[0.3, 1], [0.55, -1], [0.78, 1]].forEach(([t, s]) => { const [a, b] = at(t), l = Math.hypot(a, b), ux = a / l, uy = b / l, ex = a + ux * 0.25 * (s > 0 ? 1 : 0.8), ey = b + uy * 0.25; PT.line(g, [[a, b], [ex, ey]], 0.09, G0); PT.line(g, [[a, b], [ex, ey]], 0.055, G1); [-0.6, -0.2, 0.2, 0.6].forEach((q) => PT.line(g, [[ex, ey], [ex + Math.cos(Math.atan2(uy, ux) + q) * 0.1, ey + Math.sin(Math.atan2(uy, ux) + q) * 0.1]], 0.026, G2)); });
    g.scale(1.42, 1.42); const hx = 0.0, hy = 0.02; // head
    for (let i = 0; i < 9; i++) { const a = 0.35 + i / 8 * 2.45; PT.line(g, [[hx + Math.cos(a) * 0.16, hy + Math.sin(a) * 0.16], [hx + Math.cos(a + 0.18) * 0.33, hy + Math.sin(a + 0.18) * 0.33]], 0.05, '#4aa38c'); }
    [-1, 1].forEach((s) => { PT.curve(g, [[hx + s * 0.08, hy + 0.14], [hx + s * 0.13, hy + 0.27], [hx + s * 0.22, hy + 0.34]], 0.045, G2); PT.curve(g, [[hx + s * 0.1, hy - 0.08], [hx + s * 0.27, hy - 0.1], [hx + s * 0.34, hy - 0.24]], 0.02, '#ffffff'); });
    PT.ellipse(g, hx, hy, 0.2, 0.19, G0); PT.ellipse(g, hx, hy, 0.175, 0.165, G1); PT.ellipse(g, hx, hy - 0.09, 0.12, 0.085, G2);
    [-1, 1].forEach((s) => { PT.circle(g, hx + s * 0.085, hy + 0.05, 0.05, '#ffffff'); PT.circle(g, hx + s * 0.08, hy + 0.045, 0.028, '#1c1208'); PT.circle(g, hx + s * 0.045, hy - 0.06, 0.018, G0); });
    PT.circle(g, 0.2, -0.24, 0.075, '#ffb79a'); PT.circle(g, 0.2, -0.24, 0.058, '#d8302a'); PT.circle(g, 0.18, -0.22, 0.017, '#ffffff');
    g.restore();
  }
  // gold-leaf hem band (금박): lotus and dots between two rules
  function goldBand(g, T, y, h, hex = '#f2c84b', n = 0.115) {
    band(g, y, h * 0.07, hex); band(g, y + h * 0.93, h * 0.07, hex);
    for (let i = -9; i < 10; i++) { const x = i * n; petalFlower(g, x, y + h * 0.5, h * 0.3, { n: 8, a: hex, b: mix(hex, '#ffffff', 0.35), core: '#fff2c4', notch: false }); [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([a, b]) => leaf(g, x + a * h * 0.12, y + h * 0.5 + b * h * 0.22, h * 0.24, Math.atan2(b, a), hex)); PT.circle(g, x + n / 2, y + h * 0.5, h * 0.09, hex); PT.circle(g, x + n / 2, y + h * 0.75, h * 0.045, hex); PT.circle(g, x + n / 2, y + h * 0.25, h * 0.045, hex); }
  }

  // ---------- shared garments ----------
  function shoes(o) { // o: main, sole, toe, lace, tab, h
    const g = new THREE.Group(), main = clothMat(o.main, o.kind || 'cotton'), sole = accMat(o.sole || '#ffffff', 0.6);
    [-1, 1].forEach((s) => {
      const f = new THREE.Group(); f.position.set(s * 0.18, 0, 0.07);
      const h = o.h || 0.09;
      f.add(mesh(new THREE.SphereGeometry(1, 30, 18), main, [0, 0.05, 0], null, [0.168, h, 0.208]));
      f.add(mesh(new THREE.CylinderGeometry(1, 0.985, 1, 40), sole, [0, 0.018, 0], null, [0.178, 0.036, 0.219]));
      if (o.line) f.add(mesh(new THREE.TorusGeometry(1, 0.03, 6, 44), accMat(o.line, 0.5), [0, 0.024, 0], [PI / 2, 0, 0], [0.179, 0.22, 0.2]));
      if (o.toe) f.add(mesh(new THREE.SphereGeometry(1, 24, 14, 0, PI * 2, 0, PI / 2), accMat(o.toe, 0.55), [0, 0.036, 0.062], [0.12, 0, 0], [0.135, 0.062, 0.153]));
      if (o.lace) [0, 1, 2].forEach((i) => f.add(mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.105, 8), accMat(o.lace, 0.6), [0, 0.117 + (h - 0.09) + i * 0.007 - (i === 0 ? 0.005 : 0), 0.105 - i * 0.034], [0, 0, PI / 2])));
      if (o.trim) f.add(mesh(new THREE.TorusGeometry(0.115, 0.012, 8, 30), accMat(o.trim, 0.5, 0.1), [0, 0.05 + h * 0.72, -0.03], [PI / 2 - 0.12, 0, 0], [1.02, 1.1, 1]));
      if (o.curl) f.add(mesh(new THREE.SphereGeometry(0.03, 16, 10), accMat(o.curl, 0.5), [0, 0.09, 0.2]));
      g.add(f);
    });
    return g;
  }
  const trousers = (hex, kind, o = {}) => (c) => { c.cloth(kind); c.body(partPants(hex, Object.assign({}, o, { paint: (g, side, T) => { PT.fill(g, T, hex); if (o.art) o.art(g, side, T); const yb = o.yb === undefined ? 0.03 : o.yb; if (o.cuff) { PT.hem(g, yb - 0.02, 0.052, o.cuff); PT.hem(g, yb + 0.032, 0.005, mix(o.cuff, '#ffffff', 0.4)); } if (side !== 'side' && !o.plain) PT.line(g, [[0, 0.24], [0, 0.5]], 0.004, mix(hex, '#000000', 0.3), 'butt'); } }))); };
  // pleated skirt (치마): more, sharper folds than partSkirt, never narrower than the body
  function pleated({ top = 0.66, yb = 0.02, r0 = 0.28, k = 0.33, n = 20, amp = 0.013, paint, wrap = true }) {
    const sdf = (x, y, z) => {
      const down = Math.min(1, Math.max(0, (top - y) / 0.4)), a = Math.atan2(x, z - 0.04), wave = amp * (0.35 + 0.65 * down) * (1 - Math.abs(Math.sin(a * n / 2)) * 2);
      return Math.max(smin((Math.hypot(x, (z - 0.04) / 0.92) - r0 - (top - y) * k - wave) * 0.88, torsoSdf(x, y, z) - 0.03, 0.05), yb - y, y - top);
    };
    return paintedSDF(sdf, { min: [-0.64, yb - 0.04, -0.6], max: [0.64, top + 0.04, 0.66] }, [80, 44, 78], paint, { zc: 0.04, wrap });
  }
  // jeogori: silk top, crossed collar with raised git edge and white dongjeong, artwork sleeves, long goreum bow
  function jeogori(c, o) {
    const under = c.lastSdf(), top = o.top, line = mix(o.git, '#000000', 0.25);
    c.cloth(o.kind || 'silk');
    const m = partTop(top, { yb: o.yb === undefined ? 0.34 : o.yb, flare: o.flare || null, th: o.th || 0.038, wrap: o.wrap || null, paint: (g, side, T) => {
      PT.fill(g, T, top); if (o.art) o.art(g, side, T);
      if (o.hem) { PT.hem(g, (o.yb === undefined ? 0.34 : o.yb) - 0.02, 0.05, o.hem); PT.hem(g, (o.yb === undefined ? 0.34 : o.yb) + 0.03, 0.005, o.hemLine || GOLD); }
      PT.jeogoriCollar(g, side, o.git, o.dong || '#ffffff');
    } });
    c.body(m); const S = m.userData.sdf;
    const edge = accMat(line, 0.6); // the collar's lower edge stands up a little
    c.body(cord(S, [[-0.112, 0.9], [-0.052, 0.775], [0.082, 0.588]], 0.0042, edge)); c.body(cord(S, [[0.122, 0.9], [0.07, 0.79], [0.036, 0.716]], 0.0042, edge));
    // fit: a sleeve that closes on the arm (old: an open bell; with the arms forward the body and belt stood in it and the rim was an empty hoop)
    if (o.fit) c.sleeves(fitted(o.sleeve, { ...hanbokSleeve(), kind: o.kind || 'silk', ...o.fit }));
    else c.sleeves(sleeves(o.sleeve, { flare: o.sleeveFlare === undefined ? 0.25 : o.sleeveFlare, round: !!o.round, pose: o.pose || null, kind: o.kind || 'silk', rim: o.rim || o.git }));
    if (o.bow) { const wear = under ? (x, y, z) => Math.min(S(x, y, z), under(x, y, z)) : S, z = frontZ(S, 0.06, 0.6); c.body(goreum(o.bow, [0.06, 0.6, (z === null ? 0.29 : z) + 0.01], o.bowLen || 0.26, wear)); }
    return m;
  }
  // goreum: one soft loop and two long satin tails that drape over what is worn below
  function goreum(hex, pos, len, sdf) {
    const g = partBow(hex, pos, len, sdf); g.traverse((o) => { if (o.isMesh) o.material = WARDROBE_KIT.weave(o.material.clone(), 'satin'); }); return g;
  }
  // norigae: gold hook, jade ring, knot and a silk tassel, hanging in front of the skirt
  function norigae(sdf, x, y, hex, stone = '#69c3a2') {
    const g = new THREE.Group(), q0 = on(sdf, x, y), q1 = on(sdf, x, y - 0.12); if (!q0 || !q1) return g;
    const a = q0.p.clone().addScaledVector(q0.n, 0.02), z = Math.max(q0.p.z, q1.p.z) + 0.03, silk = accMat(hex, 0.6), G = gold();
    g.add(mesh(new THREE.TorusGeometry(0.02, 0.006, 8, 22), G, [a.x, a.y, a.z]));
    const hang = new THREE.Group(); hang.position.set(a.x, a.y - 0.015, Math.max(a.z, z - 0.02)); g.add(hang);
    const tilt = Math.atan2(q1.p.z - q0.p.z, 0.12) * 0.75; hang.rotation.x = -tilt;
    hang.add(accRod(V(0, 0, 0), V(0, -0.03, 0), 0.005, silk), mesh(new THREE.TorusGeometry(0.022, 0.011, 10, 26), accMat(stone, 0.18, 0.1), [0, -0.05, 0]), mesh(new THREE.SphereGeometry(0.013, 14, 10), G, [0, -0.083, 0]));
    for (let i = 0; i < 9; i++) { const t = i / 9 * TAU; hang.add(accRod(V(Math.cos(t) * 0.006, -0.09, Math.sin(t) * 0.006), V(Math.cos(t) * 0.017, -0.205, Math.sin(t) * 0.013), 0.0055, silk, 6)); }
    hang.add(mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.02, 14), G, [0, -0.1, 0]));
    g.userData.hang = hang; return g;
  }
  const sway = (c, o, base, amp = 0.07, w = 2.1) => { if (o) c.onUpdate((t) => { o.rotation.z = Math.sin(t * w) * amp; o.rotation.x = base + Math.sin(t * w * 0.7) * amp * 0.4; }); };

  // A strap as real webbing: flat, pulled tight, and as wide as it says. Every column of the band is a slice through the clothes
  // (sdf), rays from inside find the surface and the convex hull of that slice is the line a tight strap takes, so it never
  // dips into a fold or kinks. (The old straps joined a few surface points with a round tube: ropes that zigzagged at the back.)
  // way 'over' = over the shoulder: at(u) = x, a = angle from the front (0) up over the top (PI/2) to the back (PI), around y = mid.
  // way 'round' = around the body: at(u) = y, a = angle from the front (0) to the side (PI/2) and the back, side = +1 / -1.
  function strap(sdf, { way = 'over', at, a0, a1, w, t = 0.016, off = 0.005, mat, mid = 0.6, zc = 0.02, side = 1, stitch = null, n = 72 }) {
    const over = way === 'over', cols = [-1, -0.82, -0.4, 0, 0.4, 0.82, 1], pt = (a, r, k) => (over ? V(k, mid + Math.sin(a) * r, zc + Math.cos(a) * r) : V(side * Math.sin(a) * r, k, zc + Math.cos(a) * r));
    const line = (c) => {
      const pad = 10, P = []; for (let i = -pad; i <= n + pad; i++) { const u = clamp01(i / n), a = a0 + (a1 - a0) * i / n, k = at(u) + c * w / 2; let lo = 0.02, hi = 0.95; for (let q = 0; q < 24; q++) { const m = (lo + hi) / 2, p = pt(a, m, k); if (sdf(p.x, p.y, p.z) < 0) lo = m; else hi = m; } P.push([Math.cos(a) * hi, Math.sin(a) * hi, a, hi]); }
      const H = []; P.forEach((p) => { while (H.length > 1) { const [o, q] = H.slice(-2); if (((q[0] - o[0]) * (p[1] - o[1]) - (q[1] - o[1]) * (p[0] - o[0])) * Math.sign(a1 - a0) <= 0) H.pop(); else break; } H.push(p); });
      let R = P.map((p) => { for (let i = 0; i < H.length - 1; i++) { const A = H[i], B = H[i + 1]; if ((p[2] - A[2]) * (p[2] - B[2]) <= 1e-9) { const c1 = Math.cos(p[2]), s1 = Math.sin(p[2]), ex = B[0] - A[0], ey = B[1] - A[1], d = c1 * ey - s1 * ex; return Math.abs(d) < 1e-6 ? p[3] : Math.max(p[3], (A[0] * ey - A[1] * ex) / d); } } return p[3]; });
      for (let q = 0; q < 6; q++) R = R.map((r, i) => Math.max(P[i][3], (R[Math.max(0, i - 1)] + 2 * r + R[Math.min(R.length - 1, i + 1)]) / 4)); return R.slice(pad, pad + n + 1);
    };
    const L = cols.map(line), pos = [], uv = [], idx = [], M = 9, top = (i, j) => pt(a0 + (a1 - a0) * i / n, L[j][i] + off + t * (j === 0 || j === 6 ? 0.45 : 1), at(i / n) + cols[j] * w / 2), low = (i, j) => pt(a0 + (a1 - a0) * i / n, L[j][i] + off * 0.4, at(i / n) + cols[j] * w / 2);
    for (let i = 0; i <= n; i++) { cols.forEach((c, j) => { const p = top(i, j); pos.push(p.x, p.y, p.z); uv.push(j / 6 * 0.3, i / n * 3); }); [6, 0].forEach((j) => { const p = low(i, j); pos.push(p.x, p.y, p.z); uv.push(j / 6 * 0.3, i / n * 3); }); }
    for (let i = 0; i < n; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M; idx.push(a, b, a + M, b, b + M, a + M); }
    [0, n].forEach((i) => { for (let j = 1; j < M - 1; j++) idx.push(i * M, i * M + j, i * M + j + 1); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); mat.side = THREE.DoubleSide;
    const o = new THREE.Group(); o.name = 'strap'; o.add(new THREE.Mesh(g, mat)); if (stitch) [1, 5].forEach((j) => { const c = []; for (let i = 0; i <= n; i += 2) { const p = top(i, j); c.push(p.lerp(top(i, 3), 0.12)); } o.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), n, 0.0026, 5), accMat(stitch, 0.8))); });
    // pin(thing, u, up): put a buckle on the strap at u, facing out, its y along the strap
    o.userData.point = (u, j = 3) => top(Math.round(clamp01(u) * n), j);
    o.userData.pin = (thing, u, up = 0) => { const i = Math.min(n - 1, Math.max(1, Math.round(u * n))), p = top(i, 3), d = top(i + 1, 3).sub(top(i - 1, 3)).normalize(), x = top(i, 5).sub(top(i, 1)).normalize(), z = new THREE.Vector3().crossVectors(x, d).normalize(), c = pt(0, 0, at(u)); if (z.dot(p.clone().sub(c)) < 0) { z.negate(); x.negate(); } thing.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z)); thing.position.copy(p).addScaledVector(z, up); o.add(thing); return thing; };
    return o;
  }
  // slide buckle: an open metal frame with a middle bar
  function buckle(w, h, mat, r = 0.005) { const g = new THREE.Group(), s = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => V(x * w / 2, y * h / 2, 0)); s.forEach((p, i) => { g.add(accRod(p, s[(i + 1) % 4], r, mat, 8), mesh(new THREE.SphereGeometry(r, 10, 8), mat, p.toArray())); }); g.add(accRod(V(-w / 2, 0, 0), V(w / 2, 0, 0), r * 0.8, mat, 8)); return g; }
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const rounded = (w, h, d, r, b = 0.02) => { const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r; s.absarc(x, y, r, 0, PI / 2); s.absarc(-x, y, r, PI / 2, PI); s.absarc(-x, -y, r, PI, PI * 1.5); s.absarc(x, -y, r, PI * 1.5, TAU); const g = new THREE.ExtrudeGeometry(s, { depth: d - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b * 0.8, bevelSegments: 4, curveSegments: 10 }); g.translate(0, 0, -(d - b * 2) / 2); return g; };
  // short flat band from a to b, width across the body: joins two parts of a harness that would otherwise end in the air
  function link(a, b, w, t, mat) {
    const d = b.clone().sub(a), len = d.length(), z = d.normalize(), x = V(1, 0, 0).addScaledVector(z, -z.x).normalize(), y = new THREE.Vector3().crossVectors(z, x);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, t, len, 6, 1, 16), mat); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); m.position.copy(a).add(b).multiplyScalar(0.5); m.name = 'strap-link'; return m;
  }
  // rounded daypack: flat padded straps on the shirt, zip, front pocket, top handle and a chip charm. It leaves room for the tail below.
  function daypack(hex, wear) {
    const g = new THREE.Group(), sdf = (x, y, z) => Math.min(torsoSdf(x, y, z), wear(x, y, z)), M = clothMat(hex, 'twill'), D = clothMat(mix(hex, '#000000', 0.32), 'twill'), G = silver();
    const ease = (u) => u * u * (3 - 2 * u), ang = (x, y, zc) => Math.atan2(Math.abs(x), (frontZ(sdf, x, y) || 0.3) - zc);
    const straps = [-1, 1].map((s) => { // padded straps down to a buckle on the chest, then thin webbing under the arm back to the bag
      const A = strap(sdf, { at: (u) => s * (0.284 - 0.06 * ease(clamp01(u * 1.7)) - 0.07 * ease(clamp01((u - 0.62) / 0.38))), a0: -0.3, a1: PI - 0.36, w: 0.066, t: 0.02, off: 0.014, mat: clothMat(hex, 'twill'), stitch: mix(hex, '#000000', 0.35) }); g.add(A);
      A.userData.pin(buckle(0.076, 0.042, G, 0.0058), 0.035, 0.002);
      // the webbing starts under the buckle end (old: 3 cm lower, so both ended in the air)
      const B = strap(sdf, { way: 'round', side: s, at: (u) => 0.524 - 0.082 * ease(clamp01(u * 2.2)), a0: ang(0.3, 0.524, 0.02), a1: PI - 0.42, w: 0.03, t: 0.011, off: 0.009, mat: clothMat(mix(hex, '#000000', 0.32), 'twill') }); g.add(B);
      g.add(link(A.userData.point(0.02), B.userData.point(0.01), 0.04, 0.012, clothMat(mix(hex, '#000000', 0.32), 'twill')));
      return A;
    });
    let face = 0; for (let x = -0.18; x <= 0.181; x += 0.06) for (let y = 0.42; y <= 0.741; y += 0.06) { let lo = -1, hi = 0.02; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (sdf(x, y, m) < 0.004) hi = m; else lo = m; } face = Math.min(face, hi); }
    const z = face - 0.075;
    // the padded straps run into the top of the bag (old: they stopped on the back, 3 cm short of it)
    straps.forEach((A) => { // carried on in the strap's own direction until it is inside the bag
      const p = A.userData.point(1), d = p.clone().sub(A.userData.point(0.9)), k = Math.max(0, (z + 0.035 - p.z) / Math.min(d.z, -0.01)), sink = V(0, 0, 0.006);
      g.add(link(A.userData.point(0.97).add(sink), p.clone().addScaledVector(d, k).setY(Math.max(0.5, p.y + d.y * k)).add(sink), 0.065, 0.019, clothMat(hex, 'twill')));
    });
    const body = mesh(rounded(0.4, 0.4, 0.17, 0.12, 0.045), M, [0, 0.585, z]); body.name = 'daypack-bag'; g.add(body, mesh(rounded(0.29, 0.17, 0.07, 0.06, 0.025), M, [0, 0.505, z - 0.088]));
    const zip = new THREE.CatmullRomCurve3([[-0.165, 0.6], [-0.155, 0.69], [-0.08, 0.745], [0.08, 0.745], [0.155, 0.69], [0.165, 0.6]].map(([x, y]) => V(x, y, z - 0.083))); g.add(mesh(new THREE.TubeGeometry(zip, 50, 0.0065, 7), D), mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.115, 0.553], [0, 0.558], [0.115, 0.553]].map(([x, y]) => V(x, y, z - 0.123))), 20, 0.0055, 7), D), mesh(new THREE.TorusGeometry(0.045, 0.011, 8, 24, PI), D, [0, 0.79, z + 0.02]));
    const chip = group(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.013, 28), accMat('#f7f3e8', 0.4), null, [PI / 2, 0, 0]), mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.016, 24), gold(), null, [PI / 2, 0, 0])); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; chip.add(mesh(new THREE.BoxGeometry(0.011, 0.012, 0.0145), accMat('#c9343a', 0.4), [Math.cos(a) * 0.0245, Math.sin(a) * 0.0245, 0], [0, 0, a])); } chip.position.set(0.12, 0.66, z - 0.105); g.add(chip, accRod(V(0.12, 0.735, z - 0.085), V(0.12, 0.688, z - 0.103), 0.003, G, 6));
    return g;
  }

  // ---------- hats ----------
  function ringFrame() { const g = new THREE.Group(); g.position.set(0, 0, -0.02); g.rotation.x = -0.05; return g; }
  // 익선관: black silk gauze over the chip ring, gold rim, jewelled front, two cicada wings standing behind
  function royalCap(hex, jewel) {
    const g = ringFrame(), fn = (u, v) => seoulCapW(u, v, ROYAL_CAP), G = gold();
    const silk = WARDROBE_KIT.weave(accMat(hex, 0.45, 0, { side: THREE.DoubleSide, envMapIntensity: 0.12 }), 'cotton');
    const crown = new THREE.Mesh(wrappedSurfaceGeo(fn, 96, 20, 0, TAU, 0, PI / 2), silk); crown.userData.sdf = (x, y, z) => seoulCapSdf(x, y, z, ROYAL_CAP); crown.userData.royalCrown = true; g.add(crown);
    const loop = (v, r, mat) => { const p = []; for (let i = 0; i < 128; i++) p.push(ringWrap(...fn(i / 128 * TAU, v))); return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, true), 160, r, 8, true), mat); };
    g.add(loop(0, 0.014, G), loop(0.2, 0.0055, G));
    // upper tier: a second, smaller crown rising behind
    const P = ringWrap(0, ROYAL_CAP.top - 0.05, -0.075); g.add(mesh(new THREE.SphereGeometry(0.2, 40, 20), silk, [P.x, P.y, P.z], null, [1.15, 0.82, 0.62]));
    const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(-0.09, 0.04, -0.12, 0.2, -0.03, 0.27); s.bezierCurveTo(0.06, 0.3, 0.11, 0.17, 0.06, 0.02); s.closePath();
    const wing = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 3, curveSegments: 18 }), edge = new THREE.CatmullRomCurve3(s.getPoints(16).map((p) => V(p.x, p.y, 0.006)), true);
    [-1, 1].forEach((k) => { const w = group(mesh(wing, silk), mesh(new THREE.TubeGeometry(edge, 60, 0.006, 7, true), G)), q = ringWrap(k * 0.14, ROYAL_CAP.top + 0.0, -0.165); w.position.copy(q); w.scale.set(k * 0.8, 0.72, 1); w.rotation.z = -k * 0.42; w.rotation.x = -0.1; g.add(w); });
    const f = ringWrap(...fn(PI / 2, 0.42)); const j = group(mesh(new THREE.SphereGeometry(0.03, 20, 14), accMat(jewel, 0.12, 0.1), null, null, [1, 1, 0.6]), mesh(new THREE.TorusGeometry(0.034, 0.008, 8, 28), G));
    [-1, 1].forEach((k) => j.add(mesh(new THREE.SphereGeometry(0.014, 12, 10), G, [k * 0.055, 0, -0.004]))); j.position.copy(f).add(V(0, 0, 0.012)); j.rotation.x = -0.25; g.add(j);
    return g;
  }
  // 갓: thin horsehair gauze (fine rings and spokes), curved brim, silk band, amber and jade strings with tassels at both sides
  function gat({ hex = '#17171b', opacity = 0.86, bead = '#e8a33c', bead2 = '#3f9a78', feather = null } = {}) {
    const g = new THREE.Group(), c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 512); x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 2; for (let r = 60; r < 256; r += 7) { x.beginPath(); x.arc(256, 256, r, 0, TAU); x.stroke(); }
    x.lineWidth = 1.2; for (let i = 0; i < 150; i++) { const a = i / 150 * TAU; x.beginPath(); x.moveTo(256, 256); x.lineTo(256 + Math.cos(a) * 256, 256 + Math.sin(a) * 256); x.stroke(); }
    const gauze = new THREE.CanvasTexture(c); gauze.anisotropy = 4;
    const m = accMat(mix(hex, '#ffffff', 0.12), 0.35, 0.1, { transparent: true, opacity, side: THREE.DoubleSide, map: gauze });
    const prof = [[0.165, 0.012], [0.3, 0.014], [0.45, 0.004], [0.58, -0.016], [0.66, -0.036]].map((p) => new THREE.Vector2(...p)), brim = new THREE.LatheGeometry(prof, 72), P = brim.attributes.position, uv = brim.attributes.uv;
    for (let i = 0; i < P.count; i++) uv.setXY(i, 0.5 + P.getX(i) / 1.34, 0.5 + P.getZ(i) / 1.34);
    const solid = accMat(hex, 0.4, 0.12);
    g.name = 'gat'; g.userData.brim = prof.map((q) => [q.x, q.y]); // the guard checks that no part of the head comes through this line
    const disc = mesh(brim, m); disc.name = 'gat_brim';
    g.add(disc, mesh(new THREE.TorusGeometry(0.66, 0.0085, 8, 90), solid, [0, -0.036, 0], [PI / 2, 0, 0]));
    g.add(mesh(new THREE.LatheGeometry([[0.186, 0], [0.178, 0.1], [0.166, 0.24], [0.16, 0.315], [0.15, 0.332], [0.001, 0.338]].map((p) => new THREE.Vector2(...p)), 48), accMat(mix(hex, '#ffffff', 0.06), 0.35, 0.12, { transparent: true, opacity: Math.min(1, opacity + 0.08), side: THREE.DoubleSide })));
    g.add(mesh(new THREE.CylinderGeometry(0.187, 0.191, 0.062, 48, 1, true), WARDROBE_KIT.weave(accMat('#2b2b33', 0.4, 0.05, { side: THREE.DoubleSide }), 'satin'), [0, 0.042, 0]), mesh(new THREE.TorusGeometry(0.19, 0.0045, 6, 48), gold(), [0, 0.074, 0], [PI / 2, 0, 0]));
    const strings = [];
    [-1, 1].forEach((s) => { const h = new THREE.Group(); h.position.set(s * 0.545, -0.035, 0.31); for (let i = 0; i < 7; i++) h.add(mesh(new THREE.SphereGeometry(i % 3 === 1 ? 0.0125 : 0.0165, 14, 10), i % 3 === 1 ? gold() : accMat(i % 2 ? bead2 : bead, 0.16, 0.05), [0, -0.018 - i * 0.03, 0])); h.add(mesh(new THREE.CylinderGeometry(0.006, 0.02, 0.075, 12), accMat('#b3342f', 0.7), [0, -0.262, 0])); g.add(h); strings.push(h); });
    if (feather) { const f = new THREE.Shape(); f.moveTo(0, 0); f.bezierCurveTo(-0.07, 0.12, -0.06, 0.32, 0.05, 0.44); f.bezierCurveTo(0.09, 0.3, 0.07, 0.12, 0, 0); g.add(mesh(new THREE.ExtrudeGeometry(f, { depth: 0.005, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2 }), clothMat(feather, 'satin', { side: THREE.DoubleSide }), [0.17, 0.05, 0.05], [0.1, 0.5, -0.45])); }
    g.userData.strings = strings;
    // seated on the ring, brim bent along it (old: y 0.9 and tilted forward, it hovered 5 cm over the ring)
    g.position.y = 0.012; g.userData.droop = 0.36; return seatOnRing(g, { droop: g.userData.droop, roll: -0.05 });
  }
  // hair ornament: layered silk flower, leaves, pearl drops
  // wraparound sports glasses pushed up on the running cap: one mirrored shield, dark frame, nose notch
  function shield(a, b) {
    const c = document.createElement('canvas'); c.width = 768; c.height = 192; const x = c.getContext('2d'), path = (k) => { x.beginPath(); x.moveTo(30 + k, 60); x.quadraticCurveTo(60, 18 + k, 384, 16 + k); x.quadraticCurveTo(708, 18 + k, 738 - k, 60); x.quadraticCurveTo(738 - k, 172 - k, 560, 176 - k); x.quadraticCurveTo(440, 176 - k, 414, 128 - k * 0.6); x.quadraticCurveTo(384, 104 - k * 0.6, 354, 128 - k * 0.6); x.quadraticCurveTo(328, 176 - k, 208, 176 - k); x.quadraticCurveTo(30 + k, 172 - k, 30 + k, 60); x.closePath(); };
    x.fillStyle = '#1b1d24'; path(0); x.fill(); const q = x.createLinearGradient(0, 0, 768, 160); [[0, a], [0.45, mix(a, b, 0.5)], [1, b]].forEach(([k, h]) => q.addColorStop(k, h)); x.fillStyle = q; path(15); x.fill(); x.save(); path(15); x.clip(); x.fillStyle = 'rgba(255,255,255,.35)'; [[120, 46], [190, 16], [520, 40]].forEach(([o, w]) => { x.beginPath(); x.moveTo(o, 0); x.lineTo(o + w, 0); x.lineTo(o + w - 70, 192); x.lineTo(o - 70, 192); x.fill(); }); x.restore();
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; const { R, SY, SZ, Y0 } = RUNCAP, yl = 0.105, k = Math.sqrt(1 - Math.pow(yl / (R * SY), 2)) + 0.035, g = new THREE.Group();
    const lens = mesh(new THREE.CylinderGeometry(0.985, 1.02, 0.155, 48, 1, true, -0.8, 1.6), accMat('#ffffff', 0.08, 0.35, { map: t, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, envMapIntensity: 1 })); lens.scale.set(R * k, 1, R * SZ * k); g.add(lens);
    [-1, 1].forEach((s) => { const pts = []; for (let i = 0; i <= 10; i++) { const a2 = s * (0.74 + i / 10 * 0.85); pts.push(V(Math.sin(a2) * R * k, 0.03 - i * 0.002, Math.cos(a2) * R * SZ * k)); } g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.0125, 8), accMat('#1b1d24', 0.35, 0.1))); });
    g.position.set(0, Y0 + yl, -0.01); g.rotation.x = -0.12; return g;
  }
  function hairpin(a, b, tassel) {
    const g = new THREE.Group(), s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(-0.06, 0.03, -0.055, 0.1, -0.012, 0.105); s.lineTo(0, 0.093); s.lineTo(0.012, 0.105); s.bezierCurveTo(0.055, 0.1, 0.06, 0.03, 0, 0);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.005, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 3, curveSegments: 10 });
    [[a, 5, 1, 0, 0], [b, 5, 0.64, 0.018, 0.6]].forEach(([hex, n, k, z, r]) => { const m = clothMat(hex, 'satin', { side: THREE.DoubleSide }); for (let i = 0; i < n; i++) { const p = group(mesh(geo, m, null, [0.26, 0, 0])); p.scale.setScalar(k); p.position.z = z; p.rotation.z = r + i / n * TAU; g.add(p); } });
    g.add(mesh(new THREE.SphereGeometry(0.016, 14, 10), gold(), [0, 0, 0.034]));
    [[-0.7, 0.95], [2.4, 0.8]].forEach(([r, k]) => { const p = group(mesh(geo, clothMat('#6fae84', 'satin', { side: THREE.DoubleSide }))); p.scale.set(k * 0.7, k * 1.35, 1); p.rotation.z = r + PI; p.position.z = -0.012; g.add(p); });
    const drop = new THREE.Group(); drop.position.set(0.02, -0.05, 0.012); [-1, 0, 1].forEach((i) => { for (let j = 0; j < (i ? 4 : 6); j++) drop.add(mesh(new THREE.SphereGeometry(0.0095, 10, 8), accMat(j % 2 ? '#fdf6ec' : tassel, 0.2, 0.05), [i * 0.026, -0.018 - j * 0.0205, 0])); }); g.add(drop); g.userData.drop = drop;
    g.position.set(0.30, 0.47, 0.35); g.rotation.z = -0.2; g.scale.setScalar(1.12);
    return g;
  }

  // ---------- hand and floor props ----------
  function mic(hex) { // short stage microphone: mesh ball, light ring, tapered body
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#e6e9ee'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#7d8590'; x.lineWidth = 3; for (let i = -128; i < 256; i += 12) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 128, 128); x.moveTo(i + 128, 0); x.lineTo(i, 128); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); t.encoding = THREE.sRGBEncoding;
    return group(mesh(new THREE.CylinderGeometry(0.031, 0.021, 0.2, 24), accMat('#17171b', 0.32, 0.4), [0, 0.0, 0]), mesh(new THREE.TorusGeometry(0.035, 0.009, 10, 28), accMat(hex, 0.3, 0.2, { emissive: srgbColor(hex), emissiveIntensity: 0.55 }), [0, 0.107, 0], [PI / 2, 0, 0]), mesh(new THREE.SphereGeometry(0.058, 26, 18), accMat('#ffffff', 0.3, 0.75, { map: t }), [0, 0.155, 0]), mesh(new THREE.TorusGeometry(0.058, 0.005, 8, 30), silver(), [0, 0.155, 0], [PI / 2, 0, 0]));
  }
  function songpyeon(hex) { // half-moon rice cake: pinched seam, sesame shine, pine needle
    const g = new THREE.Group(), m = accMat(hex, 0.42, 0, { envMapIntensity: 0.6 }), geo = new THREE.SphereGeometry(1, 30, 18), P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); P.setY(i, y < 0 ? y * 0.28 : y * (1 - 0.12 * x * x)); P.setZ(i, P.getZ(i) * (y > 0 ? 1 - 0.62 * y * y : 1)); }
    geo.computeVertexNormals(); g.add(mesh(geo, m, null, null, [0.098, 0.08, 0.052]));
    for (let i = 0; i < 9; i++) { const a = 0.35 + i / 8 * 2.45; g.add(mesh(new THREE.SphereGeometry(0.0085, 8, 6), m, [Math.cos(a) * 0.094, Math.sin(a) * 0.073, 0])); }
    g.add(accRod(V(-0.05, -0.02, 0.045), V(0.055, 0.02, 0.052), 0.0032, accMat('#3f7a3a', 0.6), 5)); g.position.y = 0.06; return g;
  }
  function pouch(hex, trim) { // 복주머니: plump silk bag, gathered neck, cord and tassels
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = hex; x.fillRect(0, 0, 512, 256); x.translate(0, 256); x.scale(1, -1);
    [0, 256].forEach((o) => { peony(x, o + 128, 112, 46, trim, mix(trim, '#ffffff', 0.55)); leaf(x, o + 170, 92, 50, -0.4, '#6fae84'); leaf(x, o + 86, 92, 50, PI + 0.4, '#6fae84'); }); x.fillStyle = '#f2c84b'; x.fillRect(0, 26, 512, 5); x.fillRect(0, 186, 512, 5);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.offset.x = 0.25; t.wrapS = THREE.RepeatWrapping;
    const g = group(mesh(new THREE.LatheGeometry([[0.001, -0.25], [0.06, -0.246], [0.105, -0.21], [0.118, -0.16], [0.1, -0.11], [0.055, -0.075], [0.034, -0.06], [0.05, -0.035], [0.062, -0.022]].map((p) => new THREE.Vector2(...p)), 40), clothMat('#ffffff', 'silk', { map: t, side: THREE.DoubleSide }), null, null, [1, 1, 0.86]), mesh(new THREE.TorusGeometry(0.038, 0.009, 8, 26), accMat(trim, 0.5), [0, -0.062, 0], [PI / 2, 0, 0]), accRod(V(0, -0.05, 0), V(0, 0.02, 0), 0.008, accMat(trim, 0.5)));
    [-1, 1].forEach((s) => { g.add(curveTube([[0, -0.062, 0.036], [s * 0.05, -0.08, 0.075], [s * 0.06, -0.13, 0.1]], 0.0055, accMat(trim, 0.5), 16), mesh(new THREE.SphereGeometry(0.0125, 12, 8), gold(), [s * 0.06, -0.137, 0.101]), mesh(new THREE.CylinderGeometry(0.007, 0.018, 0.065, 12), accMat(trim, 0.7), [s * 0.06, -0.178, 0.104])); });
    return g;
  }
  function foldFan(paint, rib = '#5b3a20', r = 0.24, open = 2.4) { // 합죽선: pleated paper on bamboo ribs; pivots at the hand
    const N = 24, pos = [], uv = [], idx = [], g = new THREE.Group(), c = document.createElement('canvas'); c.width = 1024; c.height = 512; paint(c.getContext('2d'), 1024, 512);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    for (let i = 0; i <= N; i++) { const a = PI / 2 + open / 2 - open * i / N, z = i % 2 ? 0.009 : -0.009; [0.38, 1].forEach((k) => { pos.push(Math.cos(a) * r * k, Math.sin(a) * r * k, z * k); uv.push(i / N, (k - 0.38) / 0.62); }); if (i < N) { const b = i * 2; idx.push(b, b + 2, b + 3, b, b + 3, b + 1); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, side: THREE.DoubleSide, flatShading: true })));
    const wood = accMat(rib, 0.45, 0.05); for (let i = 0; i <= N; i += 2) { const a = PI / 2 + open / 2 - open * i / N, e = i === 0 || i === N; g.add(accRod(V(0, 0, -0.006), V(Math.cos(a) * r * (e ? 1 : 0.42), Math.sin(a) * r * (e ? 1 : 0.42), -0.009), e ? 0.0085 : 0.005, wood, 6)); }
    g.add(mesh(new THREE.SphereGeometry(0.013, 12, 8), gold())); g.add(accRod(V(0, 0, 0), V(0.012, -0.09, 0.01), 0.004, accMat('#b3342f', 0.6)), mesh(new THREE.CylinderGeometry(0.006, 0.017, 0.06, 12), accMat('#b3342f', 0.7), [0.014, -0.12, 0.01])); return g;
  }
  function tourMap() { // folded illustrated map: river, palace gate, tower, route and pin
    const c = document.createElement('canvas'); c.width = 640; c.height = 480; const x = c.getContext('2d');
    x.fillStyle = '#fbf3dd'; x.fillRect(0, 0, 640, 480); x.fillStyle = '#cfe6b8'; [[90, 90, 120, 80], [470, 110, 140, 90], [330, 420, 200, 70]].forEach(([a, b, w, h]) => { x.beginPath(); x.ellipse(a, b, w, h, 0, 0, TAU); x.fill(); });
    x.strokeStyle = '#8fc9e8'; x.lineWidth = 46; x.lineCap = 'round'; x.beginPath(); x.moveTo(-20, 330); x.bezierCurveTo(180, 250, 380, 400, 660, 290); x.stroke(); x.strokeStyle = '#c4e4f4'; x.lineWidth = 8; x.stroke();
    x.strokeStyle = '#ffffff'; x.lineWidth = 12; [[[0, 210], [640, 190]], [[250, 0], [280, 480]], [[430, 0], [420, 480]]].forEach(([a, b]) => { x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); });
    const gate = (a, b, k) => { x.save(); x.translate(a, b); x.scale(k, k); x.fillStyle = '#8c5a3c'; x.fillRect(-46, 0, 92, 34); x.fillStyle = '#fbf3dd'; x.beginPath(); x.arc(0, 34, 15, PI, 0); x.fill(); x.fillStyle = '#b3342f'; x.fillRect(-36, -22, 72, 22); x.fillStyle = '#2f5d57'; x.beginPath(); x.moveTo(-64, -18); x.quadraticCurveTo(-36, -26, -30, -46); x.lineTo(30, -46); x.quadraticCurveTo(36, -26, 64, -18); x.closePath(); x.fill(); x.restore(); };
    gate(150, 120, 1.25); x.fillStyle = '#e8575e'; x.fillRect(516, 70, 10, 90); x.beginPath(); x.ellipse(521, 78, 24, 12, 0, 0, TAU); x.fill(); x.fillRect(519, 34, 4, 40);
    x.setLineDash([16, 12]); x.strokeStyle = '#e8575e'; x.lineWidth = 8; x.beginPath(); x.moveTo(180, 190); x.bezierCurveTo(280, 260, 360, 90, 505, 175); x.stroke(); x.setLineDash([]);
    x.fillStyle = '#e8575e'; x.beginPath(); x.arc(350, 330, 24, PI * 0.85, PI * 0.15); x.lineTo(350, 376); x.closePath(); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(350, 326, 9, 0, TAU); x.fill();
    x.fillStyle = '#3b3a44'; x.font = '900 44px "Inter", sans-serif'; x.fillText('SEOUL', 30, 448); x.strokeStyle = '#c9b68a'; x.lineWidth = 10; x.strokeRect(5, 5, 630, 470);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; const geo = new THREE.PlaneGeometry(0.38, 0.285, 4, 1), P = geo.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, (i % 5) % 2 ? 0.024 : -0.004); geo.computeVertexNormals();
    return group(mesh(geo, new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.85, flatShading: true }), [0.13, 0.11, 0.02], [0, -0.2, 0]));
  }
  function icedCoffee(sleeve) { // clear cup, coffee fading to milk, ice, domed lid, paper sleeve and straw
    const c = document.createElement('canvas'); c.width = 8; c.height = 128; const x = c.getContext('2d'), q = x.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, '#4a2413'); q.addColorStop(0.5, '#8a5633'); q.addColorStop(1, '#f1dcc0'); x.fillStyle = q; x.fillRect(0, 0, 8, 128); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    const g = group(mesh(new THREE.CylinderGeometry(0.07, 0.056, 0.17, 32), accMat('#ffffff', 0.2, 0, { map: t }), [0, -0.012, 0]), mesh(new THREE.CylinderGeometry(0.079, 0.062, 0.21, 32, 1, true), accMat('#ffffff', 0.04, 0.1, { transparent: true, opacity: 0.26, side: THREE.DoubleSide })), mesh(new THREE.CylinderGeometry(0.0775, 0.0695, 0.085, 32, 1, true), accMat(sleeve, 0.85), [0, -0.012, 0]));
    [[0.02, 0.082, 0.02], [-0.03, 0.079, -0.01], [0.012, 0.081, -0.035]].forEach((p, i) => g.add(mesh(new THREE.BoxGeometry(0.036, 0.03, 0.036), accMat('#ffffff', 0.05, 0.1, { transparent: true, opacity: 0.6 }), p, [0.3 * i, 0.7 * i, 0.2])));
    g.add(mesh(new THREE.TorusGeometry(0.08, 0.0065, 8, 36), accMat('#ffffff', 0.15), [0, 0.106, 0], [PI / 2, 0, 0]), mesh(new THREE.SphereGeometry(0.079, 30, 12, 0, TAU, 0, PI / 2), accMat('#ffffff', 0.05, 0.1, { transparent: true, opacity: 0.3 }), [0, 0.106, 0], null, [1, 0.6, 1]), accRod(V(0.012, 0.02, 0), V(0.04, 0.27, 0), 0.0095, accMat('#ff8fb2', 0.4)), mesh(new THREE.CircleGeometry(0.022, 24), accMat('#ffffff', 0.6), [0, -0.012, 0.0752], [-0.09, 0, 0]));
    return g;
  }
  function seabream(k = 1) { // plump fish hanging by the tail: scales, belly, fins, round eye
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'), q = x.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#5f8fc4'); q.addColorStop(1, '#5f8fc4'); x.fillStyle = q; x.fillRect(0, 0, 512, 256);
    for (let j = 0; j < 14; j++) for (let i = 0; i < 27; i++) { x.fillStyle = `hsl(${206 + (i * 7 + j * 3) % 16}, 48%, ${58 + (i + j) % 3 * 5}%)`; x.beginPath(); x.arc(i * 20 + (j % 2) * 10, 40 + j * 17, 11.5, 0, TAU); x.fill(); x.strokeStyle = 'rgba(38,72,112,.45)'; x.lineWidth = 1.6; x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; const skin = accMat('#ffffff', 0.25, 0.25, { map: t, envMapIntensity: 0.8 }), fin = accMat('#3f6fa5', 0.4, 0.1, { side: THREE.DoubleSide }), g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(1, 32, 22), skin, [0, -0.25, 0], null, [0.1, 0.18, 0.052]), mesh(new THREE.SphereGeometry(1, 24, 16), accMat('#e9f1f7', 0.3, 0.1), [0.03, -0.27, 0], null, [0.078, 0.145, 0.0465]), mesh(new THREE.SphereGeometry(1, 24, 16), accMat('#7fa9d4', 0.3, 0.2), [0.004, -0.37, 0], null, [0.074, 0.064, 0.05]));
    const s = new THREE.Shape(); s.moveTo(0, -0.05); s.bezierCurveTo(-0.03, -0.02, -0.085, 0.01, -0.09, 0.05); s.quadraticCurveTo(-0.03, 0.03, 0, 0.015); s.quadraticCurveTo(0.03, 0.03, 0.09, 0.05); s.bezierCurveTo(0.085, 0.01, 0.03, -0.02, 0, -0.05);
    const E = { depth: 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 }; g.add(mesh(new THREE.ExtrudeGeometry(s, E), fin, [0, -0.04, -0.004]));
    const d = new THREE.Shape(); d.moveTo(0, 0.09); d.quadraticCurveTo(-0.07, 0.03, -0.045, -0.07); d.quadraticCurveTo(-0.01, -0.03, 0, -0.08); d.closePath(); g.add(mesh(new THREE.ExtrudeGeometry(d, E), fin, [-0.085, -0.24, -0.004]));
    [-1, 1].forEach((z) => { g.add(mesh(new THREE.SphereGeometry(0.019, 16, 12), accMat('#ffffff', 0.2), [0.028, -0.378, z * 0.041]), mesh(new THREE.SphereGeometry(0.011, 12, 10), accMat('#14161c', 0.1), [0.03, -0.38, z * 0.056]), mesh(new THREE.SphereGeometry(1, 14, 10), fin, [-0.005, -0.27, z * 0.055], [0, 0, 0.6], [0.018, 0.045, 0.007])); });
    g.add(mesh(new THREE.TorusGeometry(0.016, 0.006, 8, 18), accMat('#e2857f', 0.5), [0.012, -0.434, 0], [PI / 2, 0, 0])); g.scale.setScalar(k); return g;
  }
  function pail(text) { // enamel pail with rim, handle and a wet fish looking out
    const e = accMat('#2f63b8', 0.22, 0.12, { envMapIntensity: 0.8, side: THREE.DoubleSide }), w = accMat('#f6f8fb', 0.25, 0.1), g = group(mesh(new THREE.LatheGeometry([[0.001, -0.36], [0.115, -0.36], [0.122, -0.35], [0.152, -0.13]].map((p) => new THREE.Vector2(...p)), 40), e), mesh(new THREE.TorusGeometry(0.153, 0.0095, 8, 44), w, [0, -0.128, 0], [PI / 2, 0, 0]), mesh(new THREE.TorusGeometry(0.122, 0.0065, 8, 44), w, [0, -0.346, 0], [PI / 2, 0, 0]), mesh(new THREE.CircleGeometry(0.144, 36), accMat('#79c3e6', 0.08, 0.1), [0, -0.165, 0], [-PI / 2, 0, 0]), mesh(new THREE.TorusGeometry(0.153, 0.007, 8, 36, PI), silver(), [0, -0.128, 0]), mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.07, 14), accMat('#b9854f', 0.5), [0, 0.025, 0], [0, 0, PI / 2]));
    const t = textTexture([text, '⚓'], { fg: '#ffffff', size: 40, w: 128, h: 128 }); g.add(decal(t, 0.15, 0.15, V(0, -0.245, 0.142))); const f = seabream(0.66); f.position.set(0.05, -0.31, 0.0); f.rotation.z = PI - 0.42; g.add(f); return g;
  }
  function trunk(hex) { // ribbed hard-shell cabin case with corner guards, strap and stickers
    const m = accMat(hex, 0.32, 0.12, { envMapIntensity: 0.7 }), dark = accMat(mix(hex, '#000000', 0.3), 0.4, 0.1), g = new THREE.Group(), box = (w, h, d, r) => { const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.absarc(a, b, r, 0, PI / 2); s.absarc(-a, b, r, PI / 2, PI); s.absarc(-a, -b, r, PI, PI * 1.5); s.absarc(a, -b, r, PI * 1.5, TAU); const q = new THREE.ExtrudeGeometry(s, { depth: d - 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 3, curveSegments: 8 }); q.translate(0, 0, -(d - 0.03) / 2); return q; };
    g.add(mesh(box(0.29, 0.37, 0.17, 0.045), m, [0, 0.24, 0])); [-2, -1, 0, 1, 2].forEach((i) => [-1, 1].forEach((z) => g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.29, 10), dark, [i * 0.05, 0.24, z * 0.086]))));
    g.add(mesh(new THREE.BoxGeometry(0.312, 0.03, 0.194), clothMat('#fbf4e4', 'twill'), [0, 0.3, 0]), mesh(new THREE.BoxGeometry(0.05, 0.042, 0.012), gold(), [-0.06, 0.3, 0.101])); [-1, 1].forEach((x) => [-1, 1].forEach((z) => { const w = mesh(new THREE.TorusGeometry(0.018, 0.011, 8, 18), accMat('#22242a', 0.5), [x * 0.105, 0.028, z * 0.055], [0, PI / 2, 0]); g.add(w); }));
    [-1, 1].forEach((s) => g.add(accRod(V(s * 0.06, 0.43, -0.05), V(s * 0.06, 0.62, -0.05), 0.0085, silver()))); g.add(mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.155, 14), accMat('#22242a', 0.45), [0, 0.62, -0.05], [0, 0, PI / 2]));
    const st = document.createElement('canvas'); st.width = 256; st.height = 256; const x = st.getContext('2d'); x.fillStyle = '#ffd35c'; x.beginPath(); x.arc(128, 128, 122, 0, TAU); x.fill(); x.fillStyle = '#2f5b9a'; x.beginPath(); x.arc(128, 128, 104, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.font = '900 54px "Inter", sans-serif'; x.textAlign = 'center'; x.fillText('SEOUL', 128, 120); x.font = '900 60px sans-serif'; x.fillText('✈', 128, 186); const t = new THREE.CanvasTexture(st); t.encoding = THREE.sRGBEncoding; g.add(mesh(new THREE.CircleGeometry(0.058, 30), accMat('#ffffff', 0.5, 0, { map: t }), [0.062, 0.17, 0.1], [0, 0, 0.2]));
    return g;
  }
  function football(a, b) { // real 32-panel ball: 12 pentagons and 20 hexagons with stitched seams
    const f = (1 + Math.sqrt(5)) / 2, pent = [], hex = []; [-1, 1].forEach((s) => [-f, f].forEach((t) => pent.push(V(0, s, t).normalize(), V(s, t, 0).normalize(), V(t, 0, s).normalize())));
    [-1, 1].forEach((i) => [-1, 1].forEach((j) => { [-1, 1].forEach((k) => hex.push(V(i, j, k).normalize())); hex.push(V(0, i / f, j * f).normalize(), V(i / f, j * f, 0).normalize(), V(i * f, 0, j / f).normalize()); }));
    const W = 512, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H), rgb = (h) => { const q = new THREE.Color(h); return [q.r * 255, q.g * 255, q.b * 255]; }, A = rgb(a), B = rgb('#fdfdfb'), S = rgb('#b9bfc8'), D = rgb(b);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = i / W * TAU, v = j / H * PI, px = -Math.cos(u) * Math.sin(v), py = Math.cos(v), pz = Math.sin(u) * Math.sin(v); let b1 = -9, b2 = -9, kind = 0; const see = (p, w, k) => { const d = px * p.x + py * p.y + pz * p.z - w; if (d > b1) { b2 = b1; b1 = d; kind = k; } else if (d > b2) b2 = d; }; pent.forEach((p, n) => see(p, 0.021, n % 3 ? 1 : 2)); hex.forEach((p) => see(p, 0, 0)); const col = b1 - b2 < 0.012 ? S : kind === 1 ? A : kind === 2 ? D : B, o = (j * W + i) * 4; im.data[o] = col[0]; im.data[o + 1] = col[1]; im.data[o + 2] = col[2]; im.data[o + 3] = 255; }
    x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return mesh(new THREE.SphereGeometry(0.15, 40, 26), accMat('#ffffff', 0.38, 0, { map: t, envMapIntensity: 0.6 }));
  }
  function gull() { // round little seagull with folding wings and a sailor scarf
    const w = accMat('#ffffff', 0.75), grey = accMat('#aeb9c6', 0.7), dark = accMat('#3a424d', 0.7), y = accMat('#f7b733', 0.4), g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(1, 26, 18), w, [0, 0, 0], [-0.12, 0, 0], [0.08, 0.075, 0.12]), mesh(new THREE.SphereGeometry(0.066, 24, 16), w, [0, 0.085, 0.085]), mesh(new THREE.ConeGeometry(0.018, 0.06, 14), y, [0, 0.076, 0.17], [PI / 2 + 0.15, 0, 0]), mesh(new THREE.ConeGeometry(0.045, 0.09, 4), dark, [0, 0.012, -0.135], [-PI / 2 + 0.2, PI / 4, 0], [1, 1, 0.35]), mesh(new THREE.TorusGeometry(0.05, 0.014, 8, 24), accMat('#e8575e', 0.6), [0, 0.04, 0.062], [PI / 2 + 0.5, 0, 0]));
    const wings = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.07, 0.025, 0.02); p.add(mesh(new THREE.SphereGeometry(1, 18, 12), grey, [s * 0.008, -0.012, -0.03], [0, 0, 0], [0.018, 0.05, 0.095]), mesh(new THREE.SphereGeometry(1, 14, 10), dark, [s * 0.006, -0.022, -0.105], null, [0.013, 0.022, 0.05])); g.add(p); return p; });
    [-1, 1].forEach((s) => { g.add(mesh(new THREE.SphereGeometry(0.0125, 12, 10), accMat('#15161a', 0.1), [s * 0.036, 0.1, 0.136]), mesh(new THREE.SphereGeometry(0.004, 8, 6), accMat('#ffffff', 0.1), [s * 0.034, 0.105, 0.147]), accRod(V(s * 0.03, -0.06, 0.02), V(s * 0.032, -0.095, 0.025), 0.007, y)); }); g.userData.wings = wings; return g;
  }

  return { shield, daypack, strap, buckle, rounded, on, place, cord, patch, button, buttons, sleeves, fitted, hanbokSleeve, full, band, soft, petalFlower, peony, leaf, cloud, allOver, dragonBadge, goldBand, shoes, trousers, pleated, jeogori, goreum, norigae, sway, royalCap, gat, hairpin, mic, songpyeon, pouch, foldFan, tourMap, icedCoffee, seabream, pail, trunk, football, gull, clothMat, gold, silver, mesh, group, mix, GOLD, IVORY, INK, JADE };
})();
