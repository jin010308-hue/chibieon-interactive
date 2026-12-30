// Small geometry kit for the Chibieon reference model: splines, lofted implicit solids, surface nets, clipping, baked AO.
// No dependency on three.js here; the output is plain {p:[x,y,z...], n:[...], i:[...]} arrays.
'use strict';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// Monotone cubic (Fritsch-Carlson): never overshoots the traced points. pts = [[x, y], ...], x ascending. Clamped outside.
function pchip(pts) {
  const n = pts.length, xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), h = [], d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; if (!(h[i] > 0)) throw new Error('pchip: x must ascend'); d[i] = (ys[i + 1] - ys[i]) / h[i]; }
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) if (d[i - 1] * d[i] > 0) { const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i]); }
  return (x) => {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1];
  };
}
// Same, for a radius that closes to 0 at a pole: interpolate r^2 so the pole is round instead of a cone.
const pchipPole = (pts) => { const f = pchip(pts.map(([x, y]) => [x, y * y])); return (x) => Math.sqrt(Math.max(0, f(x))); };

// Solid built from horizontal superellipse slices. w: half width, df/db: half depth to the front/back, cx/cz: slice centre.
// Returns a first-order distance (f / |grad f|), good enough for smooth unions and exact on the surface.
function loft({ y0, y1, w, df, db, cx, cz, p, round = 0 }) {
  const zero = () => 0; cx = cx || zero; cz = cz || zero; db = db || df;
  const raw = (x, y, z) => {
    const yy = clamp(y, y0 + 1e-4, y1 - 1e-4), out = Math.abs(y - yy);
    const W = Math.max(w(yy), 1e-3), dz = z - cz(yy), D = Math.max((dz > 0 ? df : db)(yy), 1e-3);
    const e = typeof p === 'function' ? p(yy) : p;
    const rho = Math.pow(Math.pow(softAbs(x - cx(yy), W, round), e) + Math.pow(Math.abs(dz) / D, e), 1 / e);
    return (rho - 1) * Math.min(W, D) + out * 1.5;
  };
  const E = 1e-3;
  return (x, y, z) => {
    const f = raw(x, y, z);
    if (Math.abs(f) > 0.35) return f;
    const gx = (raw(x + E, y, z) - raw(x - E, y, z)) / (2 * E), gy = (raw(x, y + E, z) - raw(x, y - E, z)) / (2 * E), gz = (raw(x, y, z + E) - raw(x, y, z - E)) / (2 * E);
    return f / Math.max(0.35, Math.hypot(gx, gy, gz));
  };
}
// |x| / W with the kink at x = 0 rounded off
const softAbs = (x, W, r) => (r ? (Math.sqrt(x * x + r * r) - r) / (Math.sqrt(W * W + r * r) - r) : Math.abs(x) / W);
const smin = (a, b, k) => { if (k <= 1e-6) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * h * k / 6; };

function gradient(f, x, y, z, E = 6e-4) {
  const gx = f(x + E, y, z) - f(x - E, y, z), gy = f(x, y + E, z) - f(x, y - E, z), gz = f(x, y, z + E) - f(x, y, z - E);
  return [gx / (2 * E), gy / (2 * E), gz / (2 * E)];
}
function project(f, P, i, steps = 5) {
  for (let s = 0; s < steps; s++) {
    const v = f(P[i], P[i + 1], P[i + 2]); if (Math.abs(v) < 1e-6) break;
    const g = gradient(f, P[i], P[i + 1], P[i + 2]), l2 = Math.max(0.05, g[0] * g[0] + g[1] * g[1] + g[2] * g[2]), k = clamp(v / l2, -0.02, 0.02);
    P[i] -= g[0] * k; P[i + 1] -= g[1] * k; P[i + 2] -= g[2] * k;
  }
}
const normalsFrom = (f, P) => { const N = new Array(P.length); for (let i = 0; i < P.length; i += 3) { const g = gradient(f, P[i], P[i + 1], P[i + 2]), l = Math.hypot(...g) || 1; N[i] = g[0] / l; N[i + 1] = g[1] / l; N[i + 2] = g[2] / l; } return N; };

// Naive surface nets -> tangential relaxation -> Newton projection back onto the exact surface.
function surfaceNets(f, [x0, x1, y0, y1, z0, z1], h, relax = 6) {
  const nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1;
  const V = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[id(i, j, k)] = f(x0 + i * h, y0 + j * h, z0 + k * h);
  const P = [], I = [], cell = new Int32Array(nx * ny * nz).fill(-1);
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], Ed = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0;
    for (const [a, b] of Ed) {
      const A = C[a], B = C[b], va = V[id(i + A[0], j + A[1], k + A[2])], vb = V[id(i + B[0], j + B[1], k + B[2])];
      if ((va < 0) === (vb < 0)) continue; const t = va / (va - vb);
      sx += A[0] + (B[0] - A[0]) * t; sy += A[1] + (B[1] - A[1]) * t; sz += A[2] + (B[2] - A[2]) * t; c++;
    }
    if (c) { cell[id(i, j, k)] = P.length / 3; P.push(x0 + (i + sx / c) * h, y0 + (j + sy / c) * h, z0 + (k + sz / c) * h); }
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) I.push(a, c, b, a, d, c); else I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v = V[id(i, j, k)] < 0;
    if (v !== V[id(i + 1, j, k)] < 0) quad(cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j, k)], cell[id(i, j - 1, k)], !v);
    if (v !== V[id(i, j + 1, k)] < 0) quad(cell[id(i - 1, j, k - 1)], cell[id(i - 1, j, k)], cell[id(i, j, k)], cell[id(i, j, k - 1)], !v);
    if (v !== V[id(i, j, k + 1)] < 0) quad(cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i, j, k)], cell[id(i - 1, j, k)], !v);
  }
  const nb = Array.from({ length: P.length / 3 }, () => new Set());
  for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]]; nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
  for (let i = 0; i < P.length; i += 3) project(f, P, i);
  for (let r = 0; r < relax; r++) {
    const Q = P.slice();
    for (let v = 0; v < nb.length; v++) { let x = 0, y = 0, z = 0; for (const o of nb[v]) { x += Q[o * 3]; y += Q[o * 3 + 1]; z += Q[o * 3 + 2]; } const c = nb[v].size; for (let a = 0; a < 3; a++) P[v * 3 + a] = lerp(Q[v * 3 + a], [x, y, z][a] / c, 0.5); }
    for (let i = 0; i < P.length; i += 3) project(f, P, i, 3);
  }
  return { p: P, i: I, n: normalsFrom(f, P) };
}

// Keep the part of the mesh where s(x,y,z) <= 0; cut edges are placed on the surface again.
function clip(mesh, s, f) {
  const { p, i: I } = mesh, S = []; for (let i = 0; i < p.length; i += 3) S.push(s(p[i], p[i + 1], p[i + 2]));
  const P = [], map = new Map(), out = [];
  const keep = (v) => { const k = 'v' + v; if (!map.has(k)) { map.set(k, P.length / 3); P.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]); } return map.get(k); };
  const cut = (a, b) => {
    const k = a < b ? a + '_' + b : b + '_' + a;
    if (!map.has(k)) { const t = S[a] / (S[a] - S[b]); map.set(k, P.length / 3); P.push(lerp(p[a * 3], p[b * 3], t), lerp(p[a * 3 + 1], p[b * 3 + 1], t), lerp(p[a * 3 + 2], p[b * 3 + 2], t)); }
    return map.get(k);
  };
  for (let t = 0; t < I.length; t += 3) {
    const tri = [I[t], I[t + 1], I[t + 2]], poly = [];
    for (let e = 0; e < 3; e++) { const a = tri[e], b = tri[(e + 1) % 3]; if (S[a] <= 0) poly.push(keep(a)); if ((S[a] <= 0) !== (S[b] <= 0)) poly.push(cut(a, b)); }
    for (let e = 1; e < poly.length - 1; e++) out.push(poly[0], poly[e], poly[e + 1]);
  }
  for (let i = 0; i < P.length; i += 3) project(f, P, i, 3);
  return { p: P, i: out, n: normalsFrom(f, P) };
}
const merge = (...ms) => { const p = [], n = [], i = []; for (const m of ms) { const o = p.length / 3; for (const v of m.p) p.push(v); for (const v of m.n) n.push(v); for (const v of m.i) i.push(v + o); } return { p, n, i }; };
function mirrorX(m) {
  const p = m.p.map((v, k) => (k % 3 === 0 ? -v : v)), n = m.n.map((v, k) => (k % 3 === 0 ? -v : v)), i = [];
  for (let t = 0; t < m.i.length; t += 3) i.push(m.i[t], m.i[t + 2], m.i[t + 1]);
  return { p, n, i };
}

// Regular grid patch: fn(u, v) -> [x,y,z], u and v given as station lists. Normals are area-weighted, welded across a closed u.
function patch(us, vs, fn, { closedU = false, flip = false } = {}) {
  const P = [], I = [], nu = us.length, nv = vs.length;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) P.push(...fn(us[i], vs[j], i, j));
  const id = (i, j) => (closedU ? i % nu : i) + nu * j;
  for (let j = 0; j < nv - 1; j++) for (let i = 0; i < (closedU ? nu : nu - 1); i++) {
    const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1);
    if (flip) I.push(a, c, b, a, d, c); else I.push(a, b, c, a, c, d);
  }
  return withNormals({ p: P, i: I });
}
// Area-weighted normals; vertices at the same position share one normal (poles, seams).
function withNormals(m) {
  const { p } = m, N = new Array(p.length).fill(0), I = [], sum = new Map(), key = (v) => `${Math.round(p[v * 3] * 1e5)},${Math.round(p[v * 3 + 1] * 1e5)},${Math.round(p[v * 3 + 2] * 1e5)}`;
  for (let t = 0; t < m.i.length; t += 3) {
    const [a, b, c] = [m.i[t] * 3, m.i[t + 1] * 3, m.i[t + 2] * 3], u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (Math.hypot(...n) < 1e-13) continue;
    I.push(m.i[t], m.i[t + 1], m.i[t + 2]); for (const q of [a, b, c]) for (let k = 0; k < 3; k++) N[q + k] += n[k];
  }
  for (let v = 0; v < p.length / 3; v++) { const k = key(v), s = sum.get(k) || [0, 0, 0]; for (let a = 0; a < 3; a++) s[a] += N[v * 3 + a]; sum.set(k, s); }
  for (let v = 0; v < p.length / 3; v++) { const s = sum.get(key(v)), l = Math.hypot(...s) || 1; for (let a = 0; a < 3; a++) N[v * 3 + a] = s[a] / l; }
  return { p, i: I, n: N };
}

// Soft ambient occlusion baked per vertex: voxelise every part, march cosine-weighted rays, then blur along the mesh.
function bakeAO(parts, { h = 0.011, reach = 0.42, rays = 96, blur = 7 } = {}) {
  let lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const m of parts) for (let i = 0; i < m.p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], m.p[i]); hi[i % 3] = Math.max(hi[i % 3], m.p[i]); }
  lo = lo.map((v) => v - 2 * h); const n = hi.map((v, a) => Math.ceil((v - lo[a]) / h) + 3), G = new Uint8Array(n[0] * n[1] * n[2]);
  const at = (x, y, z) => { const i = Math.floor((x - lo[0]) / h), j = Math.floor((y - lo[1]) / h), k = Math.floor((z - lo[2]) / h); return i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2] ? -1 : i + n[0] * (j + n[1] * k); };
  for (const m of parts) if (!m.noOcclude) for (let t = 0; t < (m.solidTris || m.i.length); t += 3) {
    const A = m.i[t] * 3, B = m.i[t + 1] * 3, C = m.i[t + 2] * 3, P = m.p;
    const L = Math.max(Math.hypot(P[A] - P[B], P[A + 1] - P[B + 1], P[A + 2] - P[B + 2]), Math.hypot(P[A] - P[C], P[A + 1] - P[C + 1], P[A + 2] - P[C + 2]), Math.hypot(P[C] - P[B], P[C + 1] - P[B + 1], P[C + 2] - P[B + 2])), s = Math.max(1, Math.ceil(L / h * 1.5));
    for (let a = 0; a <= s; a++) for (let b = 0; b <= s - a; b++) { const u = a / s, v = b / s, w = 1 - u - v, q = at(P[A] * w + P[B] * u + P[C] * v, P[A + 1] * w + P[B + 1] * u + P[C + 1] * v, P[A + 2] * w + P[B + 2] * u + P[C + 2] * v); if (q >= 0) G[q] = 1; }
  }
  const dirs = []; for (let r = 0; r < rays; r++) { const u = (r + 0.5) / rays, a = r * 2.399963, s = Math.sqrt(u); dirs.push([s * Math.cos(a), s * Math.sin(a), Math.sqrt(1 - u)]); }
  for (const m of parts) {
    const c = m.p.length / 3, ao = new Float32Array(c), P = m.p, N = m.n;
    for (let v = 0; v < c; v++) {
      const nn = [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]], up = Math.abs(nn[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      let t = [up[1] * nn[2] - up[2] * nn[1], up[2] * nn[0] - up[0] * nn[2], up[0] * nn[1] - up[1] * nn[0]]; const l = Math.hypot(...t); t = t.map((q) => q / l);
      const b = [nn[1] * t[2] - nn[2] * t[1], nn[2] * t[0] - nn[0] * t[2], nn[0] * t[1] - nn[1] * t[0]]; let occ = 0;
      const o = [0, 1, 2].map((a) => P[v * 3 + a] + nn[a] * h * 1.9);
      for (const d of dirs) {
        const w = [0, 1, 2].map((a) => t[a] * d[0] + b[a] * d[1] + nn[a] * d[2]);
        for (let s = 0; s < reach; s += h) { const q = at(o[0] + w[0] * s, o[1] + w[1] * s, o[2] + w[2] * s); if (q < 0) break; if (G[q]) { occ += 1 - s / reach; break; } }
      }
      ao[v] = 1 - occ / rays;
    }
    const nb = Array.from({ length: c }, () => new Set()); for (let t = 0; t < m.i.length; t += 3) { const [a, b, d] = [m.i[t], m.i[t + 1], m.i[t + 2]]; nb[a].add(b).add(d); nb[b].add(a).add(d); nb[d].add(a).add(b); }
    let A = ao; for (let r = 0; r < blur; r++) { const Q = new Float32Array(c); for (let v = 0; v < c; v++) { let s = A[v] * 2, k = 2; for (const o of nb[v]) { s += A[o]; k++; } Q[v] = s / k; } A = Q; }
    // contact shading: exact distance to the neighbouring solid (rays that start inside it would read as lit)
    if (m.near) for (let v = 0; v < (m.solidVerts || c); v++) A[v] *= smooth(-0.004, 0.026, m.near(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]));
    m.ao = A;
  }
}

module.exports = { merge, softAbs, clamp, smooth, lerp, pchip, pchipPole, loft, smin, surfaceNets, clip, mirrorX, patch, withNormals, gradient, bakeAO };
