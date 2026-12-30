// Chibieon reference model: every number below was measured on the 3-view turnaround sheet (front / back / side).
// Scale: character height 945 px = 1.96 units (482.1 px per unit). Axes: +Y up, +Z face, +X the character's left. Feet at y = 0.
'use strict';
const K = require('./meshing.js');
const { merge, clamp, smooth, lerp, pchip, pchipPole, loft, smin, surfaceNets, clip, mirrorX, patch, withNormals } = K;

const FACE_PX = (x, y) => [(x / 3 + 340 - 586) / 482.1, (1020 - (y / 3 + 110)) / 482.1]; // 3x face crop pixel -> units

// ───────── Chip mane ─────────
// The sheet shows a thick chip leaning back 11.3 deg: 188 px wall in the side view, 36 px of it visible under the chin in front.
const RING = { a: 0.684, b: 0.624, bLow: 0.664, half: 0.195, tilt: 0.1972, y: 1.313, z: 0, round: 0.03 };
const ct = Math.cos(RING.tilt), st = Math.sin(RING.tilt);
const ringB = (up) => (up >= 0 ? RING.b : RING.bLow); // the sheet's chip is slightly fuller below the centre line
const ringToWorld = (x, v, w) => [x, RING.y + v * ct + w * st, RING.z - v * st + w * ct];
// The lower back rim curves forward to clear the neck (visible in the side view).
const ringBend = pchip([[0, 0], [0.2, 0], [0.275, 0.011], [0.36, 0.03], [0.43, 0.047], [0.55, 0.075], [0.66, 0.095]]);
// inset = distance inward from the rim; w: +1 front face .. -1 back face
function ringPoint(phiX, phiY, inset, wn, scale = 1) {
  const back = clamp((1 - wn) / 2, 0, 1), B = ringB(phiY), v0 = (B - inset) * phiY * scale, q = ringBend(-v0) * back;
  const k = inset + 0.35 * q + 0.005 * back; // back rim a touch smaller, so its red does not peek out beside the front face
  if (phiY < 0) scale *= 1 + 0.03 * 4 * phiX * phiX * phiY * phiY * Math.min(1, scale * scale); // fuller lower corners
  return ringToWorld((RING.a - k) * phiX * scale, (B - k) * phiY * scale, wn * RING.half + q);
}
function ringProfile() { // rim path from the front face to the back face: {inset, w(normalised), nr, nw}
  const r = RING.round, T = RING.half, out = [];
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; out.push({ inset: r - r * Math.sin(a), w: (T - r + r * Math.cos(a)) / T, nr: Math.sin(a), nw: Math.cos(a) }); }
  for (let i = 1; i < 12; i++) { const w = lerp(T - r, -(T - r), i / 12); out.push({ inset: 0, w: w / T, nr: 1, nw: 0 }); }
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; out.push({ inset: r - r * Math.cos(a), w: (-(T - r) - r * Math.sin(a)) / T, nr: Math.cos(a), nw: -Math.sin(a) }); }
  return out;
}
function buildMane() {
  const st1 = []; for (const s of [0, 0.35, 0.6, 0.72, 0.82, 0.9, 0.96]) st1.push({ inset: RING.round, w: 1, s });
  const path = [...st1, ...ringProfile().map((q) => ({ ...q, s: 1 })), ...st1.slice().reverse().map((q) => ({ ...q, w: -1 }))];
  const us = Array.from({ length: 224 }, (_, i) => (i / 224) * Math.PI * 2);
  return patch(us, path, (f, q) => ringPoint(Math.cos(f), Math.sin(f), q.inset, q.w, q.s), { closedU: true, flip: true });
}
// Rectangular red block k: parallel sides, wraps front face -> wall -> back face, corners rounded.
// Per block (k = 0 at 12 o'clock, counter-clockwise): the sheet and GKL's official front artwork agree that the upper blocks are
// shallower and the lower diagonals sit slightly further out than an even 45 deg step (one shared depth and step missed both). The
// sheet draws those diagonals ~6 px apart between its front and side views, so the turn is the best compromise over all three views.
const SPOT = { w: 0.272, lift: 0.0035, corner: 0.013, depth: [0.115, 0.114, 0.13, 0.14, 0.135, 0.14, 0.13, 0.114], turn: [0, 1.4, 0, -2.2, 0, 2.2, 0, -1.4] };
function buildSpot(k) {
  const depth = SPOT.depth[k], f = (90 + 45 * k + SPOT.turn[k]) * Math.PI / 180, d = [Math.cos(f), Math.sin(f)], t = [-Math.sin(f), Math.cos(f)];
  const flat = [0, 0.003, 0.008, 0.014, 0.03, 0.055, 0.08].map((q) => depth - q).filter((q) => q > RING.round + 0.004);
  const path = [...flat.map((q) => ({ inset: q, w: 1, nr: 0, nw: 1 })), ...ringProfile(), ...flat.slice().reverse().map((q) => ({ inset: q, w: -1, nr: 0, nw: -1 }))];
  const n = path.length, us = [-1, -0.99, -0.965, -0.9, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 0.9, 0.965, 0.99, 1];
  return patch(us, path, (u, q, i, j) => {
    const end = depth - q.inset, onFace = Math.abs(q.w) === 1, e = onFace ? end : 1, rc = SPOT.corner;
    const hw = SPOT.w / 2 - (e < rc ? rc - Math.sqrt(Math.max(0, rc * rc - (rc - e) * (rc - e))) : 0);
    const edge = Math.min((1 - Math.abs(u)) * hw, e), lift = edge < 1e-6 ? -0.003 : lerp(SPOT.lift * 0.6, SPOT.lift, smooth(0, 0.006, edge));
    const inset = q.inset - lift * q.nr, A = RING.a - inset, off = u * hw, solve = (B) => {
    // point on the inset ellipse at tangential distance `off` from the block axis
      const qa = (d[0] / A) ** 2 + (d[1] / B) ** 2, qb = 2 * off * (t[0] * d[0] / A / A + t[1] * d[1] / B / B), qc = off * off * ((t[0] / A) ** 2 + (t[1] / B) ** 2) - 1;
      const l = (-qb + Math.sqrt(qb * qb - 4 * qa * qc)) / (2 * qa); return [(off * t[0] + l * d[0]) / A, (off * t[1] + l * d[1]) / B];
    };
    let [x, y] = solve(RING.b - inset); if (y < 0) [x, y] = solve(RING.bLow - inset);
    return ringPoint(x, y, inset, q.w + lift * q.nw / RING.half);
  }, { flip: true });
}

// ───────── Head (leans with the chip: forehead back, muzzle forward) ─────────
const headW = pchipPole([[0.857, 0], [0.86, 0.06], [0.869, 0.1215], [0.884, 0.1845], [0.909, 0.247], [0.947, 0.3055], [0.997, 0.3575], [1.057, 0.401], [1.126, 0.434], [1.203, 0.4535], [1.284, 0.46], [1.368, 0.451], [1.448, 0.425], [1.483, 0.402], [1.525, 0.363], [1.57, 0.31], [1.628, 0.22], [1.665, 0.135], [1.69, 0]]);
const headD = pchipPole([[0.857, 0], [0.875, 0.062], [0.89, 0.093], [0.911, 0.126], [0.935, 0.16], [0.962, 0.192], [0.991, 0.22], [1.02, 0.243], [1.049, 0.26], [1.079, 0.276], [1.108, 0.288], [1.137, 0.297], [1.18, 0.302], [1.236, 0.297], [1.3, 0.293], [1.389, 0.289], [1.469, 0.277], [1.545, 0.25], [1.62, 0.19], [1.665, 0.11], [1.69, 0]]);
const facePlane = (y) => (1.3275 - y) * 0.2 + 0.194; // z of the chip's front face at height y
const HEAD_P = pchip([[0.9, 1.85], [1.0, 1.68], [1.14, 1.52], [1.24, 1.5], [1.4, 1.75], [1.5, 1.9]]), HEAD_R = 0.03; // muzzle comes to a soft point: eyes and cheeks sit further back in the side view
const headF = loft({ y0: 0.857, y1: 1.69, w: headW, df: headD, db: (y) => Math.min(0.17, headD(y)), cz: facePlane, p: HEAD_P, round: HEAD_R });
const headZ = (x, y) => { const w = headW(y), q = K.softAbs(x, Math.max(w, 1e-4), HEAD_R), P = HEAD_P(y); return q >= 1 || y <= 0.857 || y >= 1.69 ? facePlane(y) : facePlane(y) + headD(y) * Math.pow(1 - Math.pow(q, P), 1 / P); };
const headNormal = (x, y) => { const e = 2e-3, gx = (headZ(x + e, y) - headZ(x - e, y)) / (2 * e), gy = (headZ(x, y + e) - headZ(x, y - e)) / (2 * e), l = Math.hypot(gx, gy, 1); return [-gx / l, -gy / l, 1 / l]; };

const EAR = { x: 0.3425, y: 1.6165, z: 0.187, r: 0.1355, half: 0.066, round: 0.056, dent: 0.021 };
const earF = (x, y, z) => {
  const dx = Math.abs(x) - EAR.x, dy = y - EAR.y, rho = Math.hypot(dx, dy);
  const di = Math.hypot(dx + 0.012, dy + 0.012), dz = z - EAR.z + (z > EAR.z ? EAR.dent * Math.exp(-((di / 0.088) ** 2)) : 0);
  const a = rho - (EAR.r - EAR.round), b = Math.abs(dz) - (EAR.half - EAR.round);
  return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - EAR.round;
};
const OV = 0.002; // neighbouring parts overlap by this much on the same surface, so no crack can show
function buildHead(h) {
  const f = (x, y, z) => smin(headF(x, y, z), earF(x, y, z), 0.03);
  const all = surfaceNets(f, [-0.54, 0.54, 0.82, 1.79, 0.0, 0.57], h), earL = clip(all, (x, y, z) => Math.max(earF(x, y, z) - headF(x, y, z) - OV, -x), f);
  return { head: clip(all, (x, y, z) => headF(x, y, z) - earF(x, y, z) - OV, f), earL, earR: mirrorX(earL) };
}

// ───────── Orange back mane: side contour with its two swept points, inflated sideways ─────────
const BACK = [[-0.255, 1.765], [-0.279, 1.75], [-0.303, 1.738], [-0.332, 1.726], [-0.361, 1.713], [-0.39, 1.699], [-0.419, 1.687], [-0.448, 1.677], [-0.477, 1.671], [-0.506, 1.669], [-0.535, 1.671], [-0.564, 1.678], [-0.593, 1.686], [-0.618, 1.691], [-0.632, 1.690], [-0.641, 1.682], [-0.6445, 1.667], [-0.6425, 1.639], [-0.638, 1.609], [-0.631, 1.58], [-0.6225, 1.551], [-0.613, 1.522], [-0.602, 1.493], [-0.589, 1.464], [-0.575, 1.435], [-0.56, 1.406], [-0.549, 1.384], [-0.5435, 1.374], [-0.548, 1.3665], [-0.564, 1.364], [-0.593, 1.3635], [-0.622, 1.3635], [-0.637, 1.360], [-0.645, 1.351], [-0.6475, 1.338], [-0.6455, 1.317], [-0.641, 1.288], [-0.634, 1.259], [-0.626, 1.23], [-0.6175, 1.201], [-0.607, 1.172], [-0.595, 1.143], [-0.581, 1.114], [-0.566, 1.085], [-0.55, 1.056], [-0.531, 1.027], [-0.51, 1.0], [-0.485, 0.971], [-0.458, 0.943], [-0.43, 0.918], [-0.402, 0.896], [-0.373, 0.877], [-0.344, 0.862], [-0.315, 0.849], [-0.286, 0.838], [-0.257, 0.829], [-0.228, 0.821], [-0.199, 0.815], [-0.16, 0.807], [-0.12, 0.801], [-0.07, 0.797], [-0.01, 0.797], [0.05, 0.80]];
const BACK_X = 0.498, BACK_A = [-0.185, 1.251];
function buildBackMane() {
  // resample the contour (Catmull-Rom) and keep polar coordinates about the anchor, measured from the chip's up axis
  const c = [], pt = (i) => BACK[clamp(i, 0, BACK.length - 1)];
  for (let i = 0; i < BACK.length - 1; i++) for (let s = 0; s < 3; s++) { const t = s / 3, [a, b, d, e] = [pt(i - 1), pt(i), pt(i + 1), pt(i + 2)]; c.push([0, 1].map((k) => 0.5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t * t * t))); }
  c.push(BACK[BACK.length - 1]);
  const pol = c.map(([z, y]) => { const dz = z - BACK_A[0], dy = y - BACK_A[1]; return { r: Math.hypot(dz, dy), dz, dy, a: Math.atan2(-dz * ct - dy * st, dy * ct - dz * st) }; });
  for (const q of pol) if (q.a < -1) q.a += Math.PI * 2;
  // smooth dome without the points; the sides of the head blend to this
  const dome = pchip([[-0.2, 0.515], [0.05, 0.5], [0.5, 0.452], [0.85, 0.415], [1.05, 0.399], [1.25, 0.394], [1.5, 0.398], [1.9, 0.405], [2.4, 0.425], [3.0, 0.442], [3.6, 0.445]]);
  const N = 56, us = []; for (let i = -N; i <= N; i++) { const t = i / N; us.push(Math.sign(t) * Math.pow(Math.abs(t), 1.35) * Math.PI / 2); }
  return patch(us, pol, (ps, q) => {
    const x = BACK_X * Math.sin(ps), k = Math.pow(Math.max(0, Math.cos(ps)), 0.92), sig = lerp(0.115, 0.07, smooth(0.75, 0.98, q.a)), g = Math.exp(-(Math.sqrt(x * x + 0.0011) - 0.0332) / sig);
    const r = lerp(dome(q.a), q.r, q.a < 0.35 || q.a > 2.2 ? lerp(g, 1, smooth(0.35, 0.05, q.a) + smooth(2.2, 2.7, q.a)) : g) * k / q.r;
    const y = BACK_A[1] + q.dy * r, z = BACK_A[0] + q.dz * r, off = -((y - RING.y) * st + z * ct) - RING.half; // height above the chip's back face
    const flare = 1 + 0.035 * (1 - g) * Math.pow(clamp(1 - off / 0.075, 0, 1), 2); // soft fillet where the dome meets the chip
    return [x * flare, BACK_A[1] + (y - BACK_A[1]) * flare, z];
  });
}

// ───────── Forelock ─────────
const LOCK = [[735, 65], [640, 75], [560, 105], [490, 155], [447, 225], [434, 300], [441, 380], [465, 450], [510, 510], [570, 553], [650, 585], [730, 598], [810, 597], [890, 584], [960, 563], [1015, 540], [1036, 522], [1045, 505], [1043, 490], [1030, 471], [1012, 451], [996, 436], [993, 428], [998, 417], [1012, 392], [1031, 350], [1044, 305], [1047, 265], [1030, 215], [990, 165], [930, 120], [860, 86], [800, 70]].map(([x, y]) => FACE_PX(x, y));
const LOCK_SIDE = pchip([[1.462, 0.44], [1.4735, 0.4555], [1.483, 0.463], [1.497, 0.47], [1.512, 0.4735], [1.541, 0.4735], [1.57, 0.468], [1.599, 0.458], [1.628, 0.442], [1.657, 0.423], [1.684, 0.402], [1.713, 0.378], [1.736, 0.354], [1.751, 0.334], [1.771, 0.309], [1.788, 0.28], [1.804, 0.251], [1.817, 0.222], [1.827, 0.193], [1.8345, 0.164], [1.84, 0.135], [1.8455, 0.1]]);
function buildForelock() {
  const n = LOCK.length, line = [], S = 7;
  for (let i = 0; i < n; i++) for (let s = 0; s < S; s++) { const t = s / S, [a, b, d, e] = [LOCK[(i + n - 1) % n], LOCK[i], LOCK[(i + 1) % n], LOCK[(i + 2) % n]]; line.push([0, 1].map((k) => 0.5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t * t * t))); }
  // pillow height: solve laplace(u) = -1 inside the outline; sqrt(u) gives a round cushion for any outline
  const x0 = -0.24, y0 = 1.44, h = 0.0042, nx = 114, ny = 100, inside = new Uint8Array(nx * ny); let U = new Float64Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * h, y = y0 + j * h; let c = false; for (let a = 0, b = line.length - 1; a < line.length; b = a++) { const [ax, ay] = line[a], [bx, by] = line[b]; if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) c = !c; } inside[i + nx * j] = c ? 1 : 0; }
  for (let it = 0; it < 6000; it++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = i + nx * j; if (inside[q]) { const v = (U[q - 1] + U[q + 1] + U[q - nx] + U[q + nx] + h * h) / 4; U[q] += 1.85 * (v - U[q]); } }
  const u = (x, y) => grid(U, x, y);
  const base = (x, y) => Math.max(headZ(x, y), facePlane(y));
  // the cushion rides on a blurred copy of the base, otherwise the head's upper edge prints through as a crease
  let soft = new Float64Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) soft[i + nx * j] = base(x0 + i * h, y0 + j * h);
  for (let r = 0; r < 160; r++) { const q = soft.slice(); for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = i + nx * j; q[k] = (soft[k - 1] + soft[k + 1] + soft[k - nx] + soft[k + nx]) / 4; } soft = q; }
  const grid = (G, x, y) => { const fx = clamp((x - x0) / h, 0, nx - 1.001), fy = clamp((y - y0) / h, 0, ny - 1.001), i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, q = i + nx * j; return (G[q] * (1 - a) + G[q + 1] * a) * (1 - b) + (G[q + nx] * (1 - a) + G[q + nx + 1] * a) * b; };
  const cx = 0.0, cy = 1.655;
  const rowMax = []; for (let j = 0; j < ny; j++) { let m = 1e-9; for (let i = 0; i < nx; i++) m = Math.max(m, U[i + nx * j]); rowMax.push(m); }
  for (let r = 0; r < 12; r++) for (let j = 1; j < ny - 1; j++) rowMax[j] = (rowMax[j - 1] + rowMax[j] * 2 + rowMax[j + 1]) / 4;
  const row = (y) => { const f = clamp((y - y0) / h, 0, ny - 1.001), j = Math.floor(f); return lerp(rowMax[j], rowMax[j + 1], f - j); };
  const rings = [0, 0.12, 0.24, 0.36, 0.47, 0.57, 0.66, 0.74, 0.8, 0.85, 0.89, 0.92, 0.945, 0.963, 0.977, 0.988, 0.996, 1].map((s) => ({ s })); rings.push({ s: 1, d: 0.012 }, { s: 0.99, d: 0.03 }, { s: 0.95, d: 0.05 });
  const idx = Array.from({ length: line.length }, (_, i) => i);
  return patch(idx, rings, (i, r) => {
    const x = cx + (line[i][0] - cx) * r.s, y = cy + (line[i][1] - cy) * r.s, b = base(x, y);
    if (r.d) return [x, y, b - r.d];
    const R = r.s === 1 ? 0 : Math.sqrt(clamp(u(x, y) / row(y), 0, 1)), peak = Math.max(LOCK_SIDE(y), b + 0.012);
    return [x, y, lerp(lerp(b, grid(soft, x, y), smooth(0, 0.6, R)), peak, R)];
  }, { closedU: true });
}

// ───────── Face: real geometry laid on the head surface ─────────
const onFace = (x, y, lift = 0) => { const n = headNormal(x, y); return [x + n[0] * lift, y + n[1] * lift, headZ(x, y) + n[2] * lift]; };
function ellipsoidOnFace([x, y], [rx, ry, rz], sink) {
  const n = headNormal(x, y), c = onFace(x, y, -sink), U = [n[2], 0, -n[0]], l = Math.hypot(...U), u = U.map((v) => v / l), v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  const us = Array.from({ length: 48 }, (_, i) => (i / 48) * Math.PI * 2), vs = Array.from({ length: 25 }, (_, i) => (i / 24) * Math.PI);
  return patch(us, vs, (a, b) => { const p = [rx * Math.sin(b) * Math.cos(a), ry * Math.sin(b) * Math.sin(a), rz * Math.cos(b)]; return [0, 1, 2].map((k) => c[k] + u[k] * p[0] + v[k] * p[1] + n[k] * p[2]); }, { closedU: true, flip: false });
}
// Round-capped tube along face points; flat = height of the section relative to its width
function tubeOnFace(pts, r, { flat = 1, sink = 0, seg = 60 } = {}) {
  const m = pts.length, P = (i) => pts[clamp(i, 0, m - 1)], cr = (t) => { const i = Math.min(m - 2, Math.floor(t * (m - 1))), f = t * (m - 1) - i, [a, b, d, e] = [P(i - 1), P(i), P(i + 1), P(i + 2)]; return [0, 1].map((k) => 0.5 * (2 * b[k] + (d[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * f * f + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * f * f * f)); };
  const st2 = []; for (let i = 0; i <= 7; i++) st2.push({ t: 0, a: -Math.cos((i / 7) * Math.PI / 2) }); for (let i = 1; i < seg; i++) st2.push({ t: i / seg, a: 0 }); for (let i = 0; i <= 7; i++) st2.push({ t: 1, a: Math.sin((i / 7) * Math.PI / 2) });
  const us = Array.from({ length: 20 }, (_, i) => (i / 20) * Math.PI * 2);
  return patch(us, st2, (g, s) => {
    const c = cr(s.t), e = 2e-3, A = cr(clamp(s.t - e, 0, 1)), B = cr(clamp(s.t + e, 0, 1)), l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, d = [(B[0] - A[0]) / l, (B[1] - A[1]) / l];
    const k = Math.sqrt(1 - s.a * s.a) * r, side = Math.cos(g) * k, x = c[0] + d[0] * s.a * r - d[1] * side, y = c[1] + d[1] * s.a * r + d[0] * side;
    return onFace(x, y, Math.sin(g) * k * flat - sink);
  }, { closedU: true, flip: true });
}
function discOnFace([cx, cy], [rx, ry], lift) {
  const us = Array.from({ length: 72 }, (_, i) => (i / 72) * Math.PI * 2), vs = [0, 0.2, 0.4, 0.6, 0.78, 0.9, 0.96, 0.985, 1];
  return patch(us, vs, (a, s) => onFace(cx + rx * s * Math.cos(a), cy + ry * s * Math.sin(a), s === 1 ? -0.0015 : lift * (s > 0.98 ? 0.75 : 1)), { closedU: true });
}
const EYE = { x: 0.157, y: 1.2355, rx: 0.0296, ry: 0.0335 }; // 29 x 31 px on the sheet; a hair taller, because the spec demands upright dot eyes
function buildFace() {
  const out = {}, two = (name, m) => { out[name + 'L'] = m; out[name + 'R'] = mirrorX(m); };
  two('eye', ellipsoidOnFace([EYE.x, EYE.y], [EYE.rx, EYE.ry, 0.02], 0.005));
  two('brow', tubeOnFace([[930, 717], [960, 717], [1000, 722], [1031, 733]].map(([x, y]) => FACE_PX(x, y)), 0.0093, { flat: 0.75, seg: 24 }));
  two('cheek', discOnFace([0.2785, 1.1485], [0.0975, 0.113], 0.002));
  out.nose = ellipsoidOnFace([0, 1.2065], [0.0318, 0.0236, 0.025], 0.002);
  const half = [[736, 1022], [741, 1040], [765, 1058], [800, 1072], [838, 1074], [872, 1063], [897, 1044]].map(([x, y]) => { const p = FACE_PX(x, y); return [p[0] - FACE_PX(736, 0)[0], p[1]]; });
  const right = tubeOnFace(half, 0.0105, { flat: 0.8, seg: 48 }), left = mirrorX(right), o = right.p.length / 3;
  out.mouth = { p: right.p.concat(left.p), n: right.n.concat(left.n), i: right.i.concat(left.i.map((v) => v + o)) };
  // extra expressions (hidden in the default pose)
  two('eyeHappy', tubeOnFace([[EYE.x - 0.038, EYE.y - 0.012], [EYE.x - 0.022, EYE.y + 0.013], [EYE.x, EYE.y + 0.022], [EYE.x + 0.022, EYE.y + 0.013], [EYE.x + 0.038, EYE.y - 0.012]], 0.0095, { flat: 0.8, seg: 32 }));
  two('eyeSleepy', tubeOnFace([[EYE.x - 0.036, EYE.y + 0.004], [EYE.x - 0.018, EYE.y - 0.009], [EYE.x, EYE.y - 0.013], [EYE.x + 0.018, EYE.y - 0.009], [EYE.x + 0.036, EYE.y + 0.004]], 0.0092, { flat: 0.8, seg: 32 }));
  out.mouthO = ellipsoidOnFace([0, 1.128], [0.027, 0.033, 0.012], 0.004);
  return out;
}

// ───────── Body, arms, legs: one continuous surface, split into named parts ─────────
// Outline of the trunk in front (half width) and side (half depth), traced from crotch to neck and continued down the legs.
const OUT_W = [[0.05, 0.248], [0.073, 0.2615], [0.104, 0.275], [0.135, 0.285], [0.166, 0.2925], [0.197, 0.2997], [0.228, 0.305], [0.259, 0.309], [0.29, 0.3115], [0.353, 0.3165], [0.394, 0.3155], [0.5, 0.3095], [0.6, 0.302], [0.657, 0.297]];
const OUT_DF = [[0.05, 0.124], [0.073, 0.1375], [0.104, 0.151], [0.135, 0.1625], [0.166, 0.172], [0.197, 0.1805], [0.228, 0.189], [0.259, 0.196], [0.29, 0.202], [0.35, 0.2125], [0.42, 0.219], [0.5, 0.2255], [0.595, 0.226], [0.69, 0.22]];
const torso = loft({ y0: 0.05, y1: 0.872, p: pchip([[0.3, 3.0], [0.38, 2.7], [0.55, 2.25], [0.7, 2.2]]),
  w: pchipPole([...OUT_W, [0.74, 0.292], [0.79, 0.278], [0.83, 0.235], [0.858, 0.14], [0.872, 0]]),
  df: pchipPole([...OUT_DF, [0.757, 0.21], [0.81, 0.192], [0.845, 0.15], [0.872, 0]]),
  db: pchipPole([...OUT_DF.slice(0, 10), [0.42, 0.226], [0.5, 0.2305], [0.566, 0.226], [0.624, 0.2195], [0.699, 0.2115], [0.757, 0.204], [0.81, 0.19], [0.845, 0.15], [0.872, 0]]) });
const inner = pchip([[0, 0.12], [0.0245, 0.054], [0.0415, 0.034], [0.073, 0.0155], [0.104, 0.006], [0.14, 0.002], [0.2, 0], [0.42, 0]]), outer = pchip(OUT_W);
const leg = loft({ y0: 0.0, y1: 0.46, p: 2.15,
  cx: (y) => (y < 0.073 ? pchip([[0, 0.14], [0.0415, 0.138], [0.073, 0.1385]])(y) : (inner(y) + outer(y)) / 2),
  w: ((low) => (y) => (y < 0.073 ? low(y) : (outer(y) - inner(y)) / 2))(pchipPole([[0, 0], [0.004, 0.032], [0.012, 0.06], [0.0245, 0.084], [0.0415, 0.104], [0.073, 0.123]])),
  df: ((low, up) => (y) => (y < 0.073 ? low(y) : up(y)))(pchipPole([[0, 0], [0.004, 0.042], [0.012, 0.073], [0.0245, 0.098], [0.0415, 0.1185], [0.073, 0.1375]]), pchip(OUT_DF)) });
const arm = loft({ y0: 0.312, y1: 0.866, p: 2.05,
  cx: pchip([[0.312, 0.416], [0.353, 0.4235], [0.415, 0.4255], [0.446, 0.4225], [0.5, 0.4145], [0.57, 0.3985], [0.633, 0.3805], [0.695, 0.3595], [0.726, 0.344], [0.757, 0.322], [0.8, 0.28], [0.84, 0.24], [0.866, 0.23]]),
  w: pchipPole([[0.312, 0], [0.319, 0.04], [0.33, 0.064], [0.353, 0.0875], [0.384, 0.1045], [0.415, 0.1105], [0.446, 0.1135], [0.5, 0.1145], [0.57, 0.1085], [0.633, 0.099], [0.695, 0.0925], [0.726, 0.0895], [0.757, 0.089], [0.8, 0.09], [0.84, 0.07], [0.866, 0]]),
  df: pchipPole([[0.312, 0], [0.319, 0.05], [0.33, 0.078], [0.353, 0.105], [0.384, 0.125], [0.415, 0.133], [0.446, 0.136], [0.56, 0.136], [0.633, 0.13], [0.695, 0.125], [0.757, 0.12], [0.8, 0.108], [0.84, 0.08], [0.866, 0]]) });
const ARMPIT = 0.655, CROTCH = 0.17, MERGE = 0.3, HIP = 0.33;
function buildBody(h) {
  const legA = (x, y, z) => leg(Math.abs(x), y, z), armA = (x, y, z) => arm(Math.abs(x), y, z);
  const kArm = (y) => 0.075 * smooth(ARMPIT, 0.77, y);
  // Two leg pods cross-fade into one torso. (A smooth union was tried first: both solids share the same outline there, so it swelled into a visible hip ring.)
  const mix = (l) => (x, y, z) => { const t = smooth(CROTCH, MERGE, y); return t <= 0 ? l(x, y, z) : t >= 1 ? torso(x, y, z) : lerp(l(x, y, z), torso(x, y, z), t); };
  const trunk = mix(legA);
  const joined = (x, y, z) => smin(trunk(x, y, z), armA(x, y, z), kArm(y));
  // Trunk and arms are complete closed solids; a separate fillet (only where the blend bulges past both) covers the shoulder line.
  // Splitting one blended surface between them was tried first: it looked the same at rest but tore open when an arm was raised.
  const hf = h * 0.72, shoulders = surfaceNets(joined, [-0.6 - hf / 2, 0.6 - hf / 2, ARMPIT - 0.01, 0.9, -0.26, 0.26], hf);
  const body = clip(surfaceNets(trunk, [-0.36 - h / 2, 0.36 - h / 2, 0.28, 0.9, -0.26, 0.26], h), (x, y) => HIP - OV - y, trunk);
  // legs: pure pod below the crotch (closed inner sides), joined surface above it
  const legF = mix(leg);
  const legL = clip(surfaceNets(legF, [-0.05, 0.36, -0.03, 0.38, -0.26, 0.26], h), (x, y) => Math.max(y - HIP - OV, Math.min(-x - OV, y - CROTCH)), legF);
  const solid = surfaceNets(arm, [0.1, 0.58, 0.28, 0.9, -0.2, 0.2], h), fillet = clip(shoulders, (x, y, z) => Math.max(-x, ARMPIT - y, 4e-4 - Math.min(trunk(x, y, z), arm(x, y, z))), joined);
  const armL = merge(solid, fillet), armR = mirrorX(armL);
  // skin weights: the arm solid follows the arm bone, the fillet stretches between arm and torso
  armL.armW = []; for (let i = 0; i < armL.p.length; i += 3) { const T = Math.max(0, trunk(armL.p[i], armL.p[i + 1], armL.p[i + 2])), A = Math.max(0, arm(armL.p[i], armL.p[i + 1], armL.p[i + 2])); armL.armW.push(i < solid.p.length ? 1 : T / (T + A + 1e-6)); }
  armR.armW = armL.armW;
  const far = 1, lowArm = (y) => far * smooth(ARMPIT + 0.015, ARMPIT + 0.085, y);
  body.near = (x, y, z) => armA(x, y, z) + lowArm(y); armL.near = armR.near = (x, y, z) => trunk(x, y, z) + lowArm(y);
  const legR = mirrorX(legL); armL.solidTris = armR.solidTris = solid.i.length; armL.solidVerts = armR.solidVerts = solid.p.length / 3; // The contact shade stays pale where the arm covers the body (it shows when the arm lifts) and deep only along the visible crease.
  const crease = (d) => (x, y, z) => lerp(0.42, 0.95, smooth(0.016, 0.002, Math.abs(d(x, y, z))) * smooth(0.05, 0.1, Math.abs(z)) * smooth(ARMPIT + 0.05, ARMPIT, y));
  body.dim = crease(armA); armL.dim = armR.dim = crease(trunk); legL.near = legR.near = (x, y) => Math.abs(x) * 1.6 + far * smooth(CROTCH - 0.01, CROTCH + 0.09, y);
  return { body, legL, legR, armL, armR };
}

// ───────── Tail ─────────
function buildTail() {
  const path = [[-0.17, 0.352], [-0.225, 0.3545], [-0.262, 0.358], [-0.3, 0.369], [-0.335, 0.387], [-0.363, 0.413], [-0.385, 0.445], [-0.4, 0.485]], n = path.length, P = (i) => path[clamp(i, 0, n - 1)];
  const cr = (t) => { const i = Math.min(n - 2, Math.floor(t * (n - 1))), f = t * (n - 1) - i, [a, b, d, e] = [P(i - 1), P(i), P(i + 1), P(i + 2)]; return [0, 1].map((k) => 0.5 * (2 * b[k] + (d[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * f * f + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * f * f * f)); };
  const us = Array.from({ length: 32 }, (_, i) => (i / 32) * Math.PI * 2), vs = Array.from({ length: 41 }, (_, i) => i / 40);
  const tail = patch(us, vs, (g, t) => { const c = cr(t), a = cr(Math.max(0, t - 0.01)), b = cr(Math.min(1, t + 0.01)), l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], r = 0.0385 + 0.004 * smooth(0.25, 0.05, t); return [r * Math.cos(g), c[1] + d[0] * r * Math.sin(g), c[0] - d[1] * r * Math.sin(g)]; }, { closedU: true, flip: true });
  // drop: stacked discs traced from the side view (the point leans back), same half width in the back view
  const T = [[0.4435, 0], [0.446, 0.022], [0.454, 0.046], [0.466, 0.068], [0.481, 0.086], [0.506, 0.104], [0.535, 0.1135], [0.566, 0.1155], [0.593, 0.1145], [0.62, 0.1075], [0.645, 0.097], [0.674, 0.081], [0.7, 0.0625], [0.72, 0.045], [0.735, 0.029], [0.744, 0.0165], [0.749, 0.0085], [0.7515, 0]];
  const R = pchipPole(T), C = pchip([[0.4435, -0.428], [0.51, -0.424], [0.58, -0.4255], [0.62, -0.429], [0.645, -0.4335], [0.674, -0.441], [0.7, -0.45], [0.732, -0.4655], [0.7515, -0.476]]);
  const ys = []; for (let i = 0; i <= 48; i++) ys.push(lerp(0.4435, 0.7515, 0.5 - 0.5 * Math.cos((i / 48) * Math.PI)));
  const u2 = Array.from({ length: 56 }, (_, i) => (i / 56) * Math.PI * 2);
  return { tail, tailTuft: patch(u2, ys, (a, y) => [R(y) * 0.985 * Math.sin(a), y, C(y) + R(y) * Math.cos(a)], { closedU: true }) };
}

// Every part is roughly star-shaped about its own middle, so the signed volume tells whether the faces point outwards.
function outward(m, ref) {
  let s = 0; const c = ref || [0, 1, 2].map((a) => { let q = 0; for (let i = a; i < m.p.length; i += 3) q += m.p[i]; return q / (m.p.length / 3); });
  for (let v = 0; v < m.p.length; v += 3) s += m.n[v] * (m.p[v] - c[0]) + m.n[v + 1] * (m.p[v + 1] - c[1]) + m.n[v + 2] * (m.p[v + 2] - c[2]);
  if (s >= 0) return m;
  for (let t = 0; t < m.i.length; t += 3) { const q = m.i[t + 1]; m.i[t + 1] = m.i[t + 2]; m.i[t + 2] = q; }
  m.n = m.n.map((v) => -v); return m;
}
function buildParts({ h = 0.0135, ao = true } = {}) {
  const parts = {}, add = (name, mesh, mat, opt = {}) => { parts[name] = Object.assign(outward(mesh, /Spot|cheek/.test(name) ? [0, 1.25, 0] : null), { name, mat }, opt); };
  add('mane', buildMane(), 'maneYellow'); for (let k = 0; k < 8; k++) add('maneSpot' + k, buildSpot(k), 'maneRed', { noOcclude: true });
  const H = buildHead(h); add('head', H.head, 'fur'); add('earL', H.earL, 'fur'); add('earR', H.earR, 'fur');
  add('headBack', buildBackMane(), 'tuft'); add('tuft', buildForelock(), 'tuft');
  const F = buildFace(); for (const k of Object.keys(F)) add(k, F[k], /cheek/.test(k) ? 'cheek' : k === 'nose' ? 'nose' : 'dark', { noOcclude: true, hidden: /Happy|Sleepy|mouthO/.test(k) });
  const B = buildBody(h); for (const k of Object.keys(B)) add(k, B[k], 'fur');
  // the sheet deepens to orange at the hair ends and between the two points
  parts.tuft.tint = (x, y) => { const k = smooth(1.70, 1.49, y); return [1 - 0.03 * k, 1 - 0.24 * k, 1 - 0.3 * k]; };
  parts.headBack.tint = (x, y, z) => { const k = 0.8 * smooth(-0.44, -0.64, z) + Math.exp(-(((x / 0.1) ** 2) + (((y - 1.42) / 0.06) ** 2))); const q = Math.min(1, k); return [1 - 0.04 * q, 1 - 0.27 * q, 1 - 0.42 * q]; };
  const T = buildTail(); add('tail', T.tail, 'fur'); add('tailTuft', T.tailTuft, 'tailTuft');
  if (ao) K.bakeAO(Object.values(parts).filter((m) => !m.hidden));
  return parts;
}
module.exports = { buildParts, RING, SPOT, EAR, ARMPIT, HIP };
if (require.main === module) { console.time('build'); const p = buildParts(); console.timeEnd('build'); let v = 0; for (const m of Object.values(p)) { v += m.p.length / 3; if (m.p.some((x) => !isFinite(x))) console.log('NaN in', m.name); console.log(m.name.padEnd(10), m.p.length / 3, 'v', m.i.length / 3, 't'); } console.log('total', v); }
