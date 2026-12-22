// Costumes modelled from the user's reference sheets (qipao, hanfu, lion, Peter Pan, panda, Pinocchio, mummy, nutcracker).
// Loaded before the main script of index.html: nothing here runs until a costume is built, so every helper of the
// main script (THREE, torsoSdf, accMat, paintedSDF, PT, V3 …) is available by then.
// Numbers are photo positions. `sheet()` turns a pixel of the 1500 px wide sheet into app units: the chip ring
// (radius 0.85) gives the scale, exactly as for the kimono. Embroidery is traced from the photo (SF_LINES), not redrawn.
const REFERENCE_COSTUMES = (() => {
  'use strict';
  const PI = Math.PI, ZC = 0.042, GOLD = '#c9973f';
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const sm01 = (v) => { v = clamp01(v); return v * v * (3 - 2 * v); };
  const mix = (a, b, t) => a + (b - a) * t;
  // piecewise smooth profile [[key, value]…] with rising keys
  const profile = (pts) => (k) => {
    if (k <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (k <= pts[i][0]) return mix(pts[i - 1][1], pts[i][1], sm01((k - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0])));
    return pts[pts.length - 1][1];
  };
  const sheet = ({ r, foot, cy, lift = 0 }) => {
    const u = r / 0.85, v = (foot - cy) / (1.64 + lift);
    return { u, x: (dx) => dx / u, y: (py) => 1.64 - (py - cy) / v, dy: (d) => 1.64 - d / v };
  };
  // arms rest at the photo's angle; waving, petting and belly pokes still win (same rule as the kimono)
  const restArms = (l, r) => () => (state.jumpTimer > 0 || state.aegyoTimer > 0 || state.pettingStrength > 0.03 || Math.abs(state.bellySquish) > 0.03 ? null : { l, r });

  // ---------- traced line art ----------
  const B64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
  const SF_LINES = {
    qipaoFront: [-114, 1713, '8cKh8bLB8mLP.AvEpAsEzAuFbAgG4.BOCKBDCRAzCpAnCx.5c6n5V6-5T7G.932L8_1_.8LGq8UGP.4kJ04ZJB4LJE.97J79DJG.78Gx6sGt.3U1l2q1d2T1R.7LGi7LGd.6AGw66Ge68GL6KFz6NFm.7AGz7IH8.6951605Z655u6G646T696l656t5v6r5c.BA98BT9PBa9wBXA8BRAEBGADBDA5.90I29BIK9wIZ.9M3o8j3q.Br0nBc0lBP0a.8v478q4M8z4z.7wG786GX83Gk.8mI78_I2.86Fx8RFv.2z16381E3b1N.AQIpAfIsAvJ0BiJr.2v6A2v5f345M3F5C3R573y53424o4G4V4d4F4s4D5Q4M5j4a5u4q6950.4KJE3CJa.2JJI2EJ91lIn1WIM1KHr.7sEj8LEp8hE_.4OLC4gL558KY5YJl5cJP.7YGq7MGk.2LJJ32JR3CJa.7jFj7uG3.7AGD7CG17NFx.6NFk5yFY.8KGq83Gm.8D4X8L4o8W4z8d508y4-.01HY0WHa1JHq.A6H_A0Hu9pHr9aHu9THy.B998Ax9BAR9S.8UFv8hG7.8kE_8_Ez9ME_.9I1f9U139m0Y.7iFh7XFh.6IJM5_JJ.6IJM6sJ97AIy7HIp7MIX.6IJM6GJX6IJq6RJy6iK26rKK74KT7TKR7tK68KK08VJl.85Fx7xG3.1R6o0l6P0T6O.7XGB7PGJ.9M2P9k2yAm3yAu4OAs4ZAn4dAQ4UAC4V9q4-9b579H598_4-.AOIp9zIa.4SJn4IJ_3BKs.7hEE7IE76uEE6YEC6NEH6DET69Eo5xF95xFW.2iLE2nKu2xKZ3OJy.8nIS8tId8xJ5.2kLF3KLD4FKv.BD83BH8ABH8VBA97.4MLC4HKw.7LGb7NGL.4HI-3kJ13CI-2tIt2OIZ27IH1zHv1yHg23HO2EHD2WH92gHD2jHM2fHf2oHo36Hl3KHY3OHF3MH23DGq2wGc2aGW2LGX1rGk1WH61KHq.7PFx7XG8.7YGs7VH47JH8.8k1k8p1s8z1z.9L2N942M.8C4X7m4a7W4W7F4M6w3z.AXDTAhDIAnCx.AgG6B1GPB9GkB2HNAiI6.936o8y6_8k768K777l6_7N777179.970g8v0X.8VFb8gFN8jF1.3j6Z3g6s.3g6u4H7N4d7V4w7U5R7I.9zIZAGIB.0UIl0YIw0hJ518JL1qJT2CJP2JJJ.3V1k3b1N.7IH975HZ76Hm7EHy7eIL.9OE-9eEL.ACEIAREB.92I09SH-.5NJK5DJU4nJl.AvEmAuEM.7eIM7NIW.4hKL4nJn.BaIwBuJVB-JuBzK7BvKCBlKDB2K2.8oKS8dKg.3i6X3G6Q2v6B.8UGP8cGK8hG8.AuELBADsC5Cq.7AGw7JGk.BWCbBPCK.BWCbC7CICMCHCRCMCQCaCDD9BzDj.58HN5wHQ.8jG792G09CG49LGJ9SGl9ZGt.BzDkCBDyCAE4C4ECBWEaAxEo.2z13390u3u0l440m4H0x4K194D1J3b1N.6CGx6sGt.5KFv5TFh5wFY.5KFv55F-4uGE4uH157HM.8_H_92Hk9ZGv.9FJ-9DJJ.9rGf9iGq9aGt.5xHR6CHz6YIC73IO7BIW.5T7I5r7c6I7i6j7Z7079.AtELATEB.8_1z9I1g.AxKIB2K2.57HN4yHj4yI04kIE4fIR4kIy.7R1l6s1Z6e1a6I1j661u5-275x2j.7GFL6uFM6hFT6OFk.ACAF9f9-9L9u909s8V9_85AI7wAV7mAr7iBL7pBo85C88OCG8bCH8uCD98C39FBt9IBb9EBL96BE8zBF8oBh8fBk8RBi8IBa8BBM89B38EAn8VAU8sAK9IAK9iAWA8B0AIBQARCFAMDIATDT.9M2M9t1yAD1WAE1J9-1G9x1CA50JA200.9TH-9bI3A0I5A6I0.5_JI66J46NIu73Id7BIW.88FZ7wFY7jFh.88FZ8SFb.88FZ85Fv.946n9L6d9W6K.6v3z6d4B6L4E5x465e3r5X3c5X3C5g2x5w2m.4KJC4IJ0.A2EG9fEJ.0WIk0pIl1WIw.AQ9SAN9MAP93AX8hAq8JA_88BB83.7BIW7LIW.3OJy3EJm3CJa.8vJ78kJa8WJj.7BGE7NGJ.96J78yJ7.8h3r8D4W.5eJN5-JJ.A8I0AGIA.7uG77YGA.1S6p1f76277E2e7A3G6y3f6u.AnCxAiCnAgBHAbAoAdARAs9sA_9hB79eBE9gBJ9mBK9w.AHIAAgI7.7iEF7qEi.6r2P6v2b732l7E2p7T2m7d2P7T1n.8kI98mIR.7fIL8jI7.8k1h8m0s8q0c8v0X.BaItBnIeBlIVBeINBOIEAiI7.8VJj8PJa8PJC8eIa8kIS.9sGeAfG6.ATEAAXDV.AOIrAZJb.5PJJ5LJ85FJ24lJ0.2t6B2P6Y236i1U6o.6sGt6uGX78GE.5xHO5-HD6AGz.9OE_9cFE9jFU9kGU9rGe.8oKR8jKE8qJ-.6r3x6s3v.00HZ0EIM0TIk.82Gl7aGq.6A506h4v7B547P5F7Z5U7g5y7l638Z6c8y6i936n.7IFN7XFh.2z0c2k0m2b0_.4iIz4KI-.8h3o8O3K8M2-8V2l8-2c932N.9xIa9sIi9uIzAAJgAYK7AvKK.A9EIA5EG.7iEC7wE08GDq8SDd8mDX92Dh9EDw9WE29eEI.9OKy9UKy9bKr9iKK9YJY9RJO9EJI.7XFh7PFv.3i5p3r5k425k4D5v4G654E6H476Q3y6W3k6X.4TJn4lJm.ATDTADDhA4EF.5QJK5bJN.2x152e15.AQ9TADAF.2e152X1D2T1O.7pEl7PE_7IFK.8SFu8UFc.7U1l7m1d831a8j1j'],
    qipaoCloud: [-678, 2833, '1O2U1W2a1g2a1m2T1q2I1l1w1c1o1S1k1G1o161y0w2e.0w2h172-1P3B1v3D2N2-2W2z313R3J3Z3d3d3v3d4H3W5C375i366I3D.7E3F6g3K6L3D.442L402A3r243f293Y2I3W2U3a2f3u2y4A2y4P2t4l2Y.001v032C0G2S0V2b0u2f.2x0n2s1N2d1f2S1h2F1f221S1_1D22122C0-2J13.011u0N1o0X1h0e110n0l0y0d1G0c.2z0m3J0l3W0o3j0_3t1M4E1S4U1c4i1y4m2X.1H0b1U0F1d061r0127002X0C2x0m.4o2Y5O2X5p2e6B2v6K3C'],
    qipaoBack: [-687, 2847, '6N3D6j3K7F3D.0v2f0b2c0I2T052D001s.1D2O1M2Y1V2c1d2b1m2T1q2F1o241b1o1O1l1B1u0w2e.472J3t253g273Y2E3U2S3X2e3m2w3-2-4G2z4T2r4j2b.2v0o2a0G2K0520001m041b0B1K0c.2L122B0-22121_19201O2F1g2a1h2l1a2r1P2v0p.4l2a5Q2X5l2d6C2w6L3C.6L3D5Y355G364v3D4D3Y3w3c3a3c343R2W2_1v3D1O3B162z0w2f.011r0M1p0W1h0c1V0h0z0p0m100f1J0e.2w0o3F0m3V0q3l133t1P4H1W4T1f4i204k2Z'],
    qipaoSleeve: [-253, -268, '002S0P1_0-1g1B1E1U0u1m0i290b2e0A34003f00410B4D0R.5B1_4s1k4r1V4_1O5E1R5P1Z.792i7w40.271q2V1f2b1T2Z1M2L1H221J1q1R1X1n.611y611Y5y1I5p195a105F0v580g4y0W4Z0Q4E0T.621z6Q216q2B742Q792h.542L4o2J4G283b1o2E291R2A0Z2G.772i6Z2V5e2U572L.062Y002T.5B20562J.4D0U4C0g450r3e113G0-330q320l370e3Q0a.5C1_5l205_1z'],
    qipaoToe: [-266, -45, '4D0G4P0R4h0X4-0k550_581G.3P1W3I1Z331W2n1L.581I5J1Q5W1R.2X0r2b0y2m132n1J.2w002m052k0E.3Q143P1U.700l7H0l7V0d7e0h.6b0k6t0v6_0n.2K0R260V1_0c.000s0B0u0P0r.7W0y7L1E781O6x1S6c1O6P1E6C0v640T670I6J0B6f0F6v0V6_0l.4s1L4p1U4k1X3-1N.3c0O3j0G3m02.3c0O3V0P390G2y00.3c0O3n0l.571I4u1J.1_0c1q0h1c0y1b1A1i1L1-1U2l1L.3Q1W3y1N.4H0w41143-1M.3n0046034C0E'],
    qipaoShoe: [-80, -52, '2y0t3K0r3Q0i.020Y000m060_0O1G0v1I1P13.1Q131-142y1Q3P1Q3o1G3_13430o3_0R3t0G3g053P0036022x0A2p0N2x0s.2v0x2i0w2F0k1w0h1a0p1Q12']
  };
  // → polylines in photo pixels relative to the ring centre (or motif centre)
  function lines(key) {
    const [ox, oy, s] = SF_LINES[key];
    return s.split('.').map((p) => {
      const out = [];
      for (let i = 0; i < p.length; i += 4) out.push([(ox + B64.indexOf(p[i]) * 64 + B64.indexOf(p[i + 1])) / 10, (oy + B64.indexOf(p[i + 2]) * 64 + B64.indexOf(p[i + 3])) / 10]);
      return out;
    });
  }
  // embroidery: darker thread edge, gold thread, light twist
  function stitch(ctx, paths, map, w, { gold = '#cf9a50', edge = 'rgba(96,14,16,0.55)', light = '#ecc887' } = {}) {
    const P = paths.map((p) => p.map(map));
    ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';
    const run = (hex, lw, dash) => {
      ctx.strokeStyle = hex; ctx.lineWidth = lw; ctx.setLineDash(dash || []);
      P.forEach((p) => {
        ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
        for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
        ctx.lineTo(p[p.length - 1][0], p[p.length - 1][1]); ctx.stroke();
      });
    };
    if (edge) run(edge, w * 1.5);
    run(gold, w);
    if (light) run(light, w * 0.45, [w * 0.5, w * 0.9]);
    ctx.restore();
  }
  const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // scattered gold thread inside a motif
  function stipple(ctx, x, y, rx, ry, n, hex, size, seed = 7) {
    const rnd = seeded(seed); ctx.fillStyle = hex;
    for (let i = 0; i < n; i++) { const a = rnd() * PI * 2, d = Math.sqrt(rnd()); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d * rx, y + Math.sin(a) * d * ry, size * (0.5 + rnd()), 0, PI * 2); ctx.fill(); }
  }

  // ---------- body surface ----------
  // elliptical column (half width a(y), half depth b(y)) joined with the real torso, so the legs never poke out
  function columnSdf({ a, b, pad = 0.028, k = 0.03 }) {
    return (x, y, z) => {
      const A = a(y), B = b(y), k0 = Math.hypot(x / A, (z - ZC) / B), k1 = Math.hypot(x / (A * A), (z - ZC) / (B * B));
      const col = k1 > 1e-6 ? k0 * (k0 - 1) / k1 : -Math.min(A, B);
      return smin(torsoSdf(x, y, z, false) - pad, col, k);
    };
  }
  // radius table around the vertical body axis: angle 0 = front, + = character's x+
  function surfaceOf(sdf, y0, y1, na = 144, ny = 40, zc = ZC) {
    const T = new Float32Array((na + 1) * (ny + 1));
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= na; i++) {
      const y = mix(y0, y1, j / ny), a = i / na * PI * 2, sx = Math.sin(a), cz = Math.cos(a);
      let lo = 0.02, hi = 0.9;
      for (let k = 0; k < 15; k++) { const m = (lo + hi) / 2; if (sdf(sx * m, y, zc + cz * m) < 0) lo = m; else hi = m; }
      T[j * (na + 1) + i] = (lo + hi) / 2;
    }
    const r = (a, y) => {
      const u = ((a / (PI * 2)) % 1 + 1) % 1 * na, v = clamp01((y - y0) / (y1 - y0)) * ny;
      const i = Math.min(na - 1, u | 0), j = Math.min(ny - 1, v | 0), f = u - i, g = v - j, o = j * (na + 1) + i;
      return (T[o] * (1 - f) + T[o + 1] * f) * (1 - g) + (T[o + na + 1] * (1 - f) + T[o + na + 2] * f) * g;
    };
    const p = (a, y, off = 0) => { const R = r(a, y) + off; return V3(Math.sin(a) * R, y, zc + Math.cos(a) * R); };
    const n = (a, y) => { const e = 0.02; return p(a + e, y).sub(p(a - e, y)).cross(p(a, y + e).sub(p(a, y - e))).normalize(); };
    // photo x at height y on the front (or back, x still the character's x) → angle
    const at = (x, y, back = false) => {
      const s = Math.sign(x) || 1, v = Math.abs(x); let lo = 0, hi = PI / 2;
      for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2, A = back ? PI - m : m; if (Math.sin(A) * r(A, y) < v) lo = m; else hi = m; }
      const m = (lo + hi) / 2; return s * (back ? PI - m : m);
    };
    return { r, p, n, at, zc };
  }
  // cloth material; double sided so hems never look hollow
  const clothMat = (map, rough = 0.6, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ map, color: 0xffffff, roughness: rough, metalness: 0, envMapIntensity: 0.3, side: THREE.DoubleSide }, extra));
  const metal = (hex = GOLD, rough = 0.34) => new THREE.MeshStandardMaterial({ color: srgbColor(hex), roughness: rough, metalness: 0.62, envMapIntensity: 0.85 });
  // canvas unrolled around the body: x = angle (−π…π, front in the middle), y = height
  function bodyTexture(y0, y1, px, paint) {
    const RAD = 0.36; // canvas aspect: metres of cloth per radian
    return wafukuTexture(px, Math.round(px * (y1 - y0) / (2 * PI * RAD)), (ctx, w, h) => {
      ctx.setTransform(w / (2 * PI), 0, 0, -h / (y1 - y0), w / 2, h + y0 * h / (y1 - y0));
      paint(ctx, { x0: -PI, x1: PI, y0, y1, kx: 1 / RAD });
    }, true);
  }
  function gridGeo(nu, nv, at, uvAt) {
    const pos = [], uv = [], idx = [], W = nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const q = at(i / nu, j / nv); pos.push(q.x, q.y, q.z);
      const t = uvAt ? uvAt(i / nu, j / nv) : [i / nu, j / nv]; uv.push(t[0], t[1]);
      if (i && j) { const a = (j - 1) * W + i - 1; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m; };
  // cloth between angles aL(y)…aR(y), rows y0(u)…y1(u); lift(a, y) = distance from the surface; edge = rounded hem depth
  function drape(S, { aL, aR, y0, y1, lift = 0.004, nu = 60, nv = 24, mat, ty0, ty1, hem = 0.012 }) {
    const f = (v) => (typeof v === 'function' ? v : () => v), L = f(aL), R = f(aR), Y0 = f(y0), Y1 = f(y1), LF = f(lift);
    const E = 3, rows = nv + E; // first rows roll the hem inward
    return mesh(gridGeo(nu, rows, (u, v) => {
      const j = Math.round(v * rows), b = Y0(u), t = Y1(u);
      const y = j < E ? b + hem * 0.5 * (1 - Math.sin(j / E * PI / 2)) : mix(b, t, (j - E) / nv);
      const a = mix(L(y, u), R(y, u), u), inn = j < E ? hem * Math.cos(j / E * PI / 2) : 0;
      return S.p(a, y, LF(a, y) - inn);
    }, (u, v) => {
      const j = Math.round(v * rows), y = mix(Y0(u), Y1(u), Math.max(0, j - E) / nv);
      return [mix(L(y, u), R(y, u), u) / (2 * PI) + 0.5, (y - ty0) / (ty1 - ty0)];
    }), mat);
  }
  // closed ring of cloth needs matching normals on its back seam
  function weldSeam(m, nu) {
    const N = m.geometry.attributes.normal, W = nu + 1, v = new THREE.Vector3();
    for (let j = 0; j * W < N.count; j++) { const a = j * W, b = a + nu; v.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
    return m;
  }
  const tube = (pts, r, mat, seg = 40, rad = 8, closed = false) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : V3(...p))), closed, 'centripetal'), seg, r, rad, closed), mat);
  const sphere = (r, mat, pos = [0, 0, 0], scale = [1, 1, 1], w = 16, h = 12) => { const m = mesh(new THREE.SphereGeometry(r, w, h), mat); m.position.set(...pos); m.scale.set(...scale); return m; };
  const lathe = (pts, mat, seg = 24) => mesh(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), seg), mat);
  // stand an object on the surface, z out along the normal
  function pinTo(o, S, a, y, off = 0) {
    const n = S.n(a, y); o.position.copy(S.p(a, y)).addScaledVector(n, off);
    const x = V3(0, 1, 0).cross(n).normalize(); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n.clone().cross(x), n));
    return o;
  }
  // lathe around an arm axis with an unrolled canvas: u 0.5 = front, right half = outward (mirrored on the left arm)
  function armTube(prof, mat, seg = 40, zs = 0.92) {
    const y0 = prof[0][1], y1 = prof[prof.length - 1][1];
    const make = (sign) => {
      const geo = new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(...p)), seg, PI), P = geo.attributes.position, U = geo.attributes.uv;
      for (let i = 0; i < P.count; i++) U.setXY(i, sign > 0 ? U.getX(i) : 1 - U.getX(i), (P.getY(i) - y0) / (y1 - y0));
      const m = mesh(geo, mat); m.scale.z = zs; return m;
    };
    return { L: make(-1), R: make(1), y0, y1 };
  }
  const armGroups = () => ({ L: new THREE.Group(), R: new THREE.Group() });
  // merge many small static meshes that share a material: one draw call instead of dozens (phones)
  function fuse(group) {
    group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), by = new Map(), M = new THREE.Matrix4(), NM = new THREE.Matrix3(), v = new THREE.Vector3();
    const list = []; group.traverse((o) => { if (o.isMesh && !o.userData.keep) list.push(o); });
    list.forEach((o) => { if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(o); });
    by.forEach((ms, mat) => {
      if (ms.length < 2) return;
      const pos = [], nrm = [], uv = [], col = [], idx = [], hasC = ms.every((m) => m.geometry.attributes.color); let base = 0;
      ms.forEach((m) => {
        M.multiplyMatrices(inv, m.matrixWorld); NM.getNormalMatrix(M);
        const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color, flip = M.determinant() < 0;
        for (let i = 0; i < P.count; i++) {
          v.fromBufferAttribute(P, i).applyMatrix4(M); pos.push(v.x, v.y, v.z);
          v.fromBufferAttribute(N, i).applyMatrix3(NM).normalize(); nrm.push(v.x, v.y, v.z);
          uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); if (hasC) col.push(C.getX(i), C.getY(i), C.getZ(i));
        }
        const n = g.index ? g.index.count : P.count;
        for (let i = 0; i < n; i += 3) { const q = [0, 1, 2].map((k) => base + (g.index ? g.index.getX(i + k) : i + k)); if (flip) idx.push(q[0], q[2], q[1]); else idx.push(...q); }
        base += P.count; m.parent.remove(m); g.dispose();
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      if (hasC) geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setIndex(idx); group.add(mesh(geo, mat));
    });
    return group;
  }
  // silk tassel: gold cap + ribbed skirt of threads; hangs from (0, 0, 0)
  function tassel(len, r, threadMat, capMat, { cap = 0.22 } = {}) {
    const g = new THREE.Group(), H = len * cap;
    g.add(lathe([[0.001, 0.004], [r * 0.42, 0.002], [r * 0.52, -H * 0.2], [r * 0.5, -H * 0.8], [r * 0.6, -H]], capMat, 16));
    const geo = new THREE.LatheGeometry([[r * 0.5, -H * 0.9], [r * 0.62, -H - (len - H) * 0.25], [r * 0.82, -len * 0.7], [r, -len + 0.003], [r * 0.8, -len], [0.001, -len + 0.002]].map((p) => new THREE.Vector2(...p)), 60);
    const P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i), P.getX(i)), k = 1 - 0.16 * (0.5 + 0.5 * Math.cos(a * 15)); P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); }
    geo.computeVertexNormals(); g.add(mesh(geo, threadMat)); return g;
  }
  // knotted-cord frog button (pankou): ball + three loops on both sides along ±x
  function pankou(mat, s = 1) {
    const g = new THREE.Group(); g.add(sphere(0.021 * s, mat, [0, 0, 0.014 * s], [1, 1, 0.9]));
    [-1, 1].forEach((k) => [[-0.42, 0.058], [0, 0.070], [0.42, 0.058]].forEach(([a, l]) => {
      const c = Math.cos(a), q = Math.sin(a), P = (d, o) => V3(k * (0.012 + d * c - o * q) * s, (d * q + o * c) * s, 0.006 * s);
      g.add(tube([P(0, 0), P(l * 0.55, 0.0085), P(l * 0.92, 0.0095), P(l, 0), P(l * 0.92, -0.0095), P(l * 0.55, -0.0085)], 0.0042 * s, mat, 26, 6, true));
    }));
    return g;
  }
  // rounded super-ellipse slab, y 0 … h (soles, plinths)
  function slab(w, l, h, round = 2.6, bevel = 0.005) {
    const P = [[0, 0], [1 - bevel / w, 0], [1, bevel], [1, h - bevel], [1 - bevel / w, h], [0, h]];
    return gridGeo(56, 5, (u, v) => { const [k, y] = P[Math.round(v * 5)], a = -u * PI * 2, c = Math.cos(a), q = Math.sin(a); return V3(Math.sign(c) * Math.pow(Math.abs(c), 2 / round) * w * k, y, Math.sign(q) * Math.pow(Math.abs(q), 2 / round) * l * k); });
  }
  // round-toed shoe pair; half sizes w, l, instep height h, sole thickness s. Paint as in paintedSDF.
  function shoePair({ x = 0.178, w = 0.142, l = 0.205, z = 0.062, top = 0.13, slope = 0.12, sole = 0.028, soleHex, paint, rough = 0.45, px = 700, pad = 0.007, rim = null, toeH = 0.115, round = 2.6 }) {
    const g = new THREE.Group();
    const rimY = (Z) => top - slope * (Z - ZC) * 0.5;
    const whole = (X, y, Z) => {
      const ux = Math.abs(Math.abs(X) - x) / w, uz = Math.abs(Z - z) / l, uy = Math.max(0, y) / toeH;
      const e = Math.pow(Math.pow(ux, round) + Math.pow(uz, round) + Math.pow(uy, 2.4), 1 / round) - 1;
      return Math.max(smin(e * 0.10, torsoSdf(X, y, Z, false) - pad, 0.02), 0.022 - Math.abs(X));
    };
    const sdf = (X, y, Z) => Math.max(whole(X, y, Z), -y, y - rimY(Z));
    const up = paintedSDF(sdf, { min: [-0.36, -0.02, -0.19], max: [0.36, top + 0.05, 0.30] }, [84, 34, 58], paint, { zc: 0.09, px, rough, shade: () => 1 });
    up.userData.sdf = sdf; g.add(up);
    if (rim) [-1, 1].forEach((s) => { // rolled edge around the opening
      const pts = [];
      for (let i = 0; i < 36; i++) {
        const a = i / 36 * PI * 2; let lo = 0.03, hi = 0.3;
        for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2, Z = ZC + Math.cos(a) * m; if (whole(s * x + Math.sin(a) * m, rimY(Z), Z) < 0) lo = m; else hi = m; }
        const Z = ZC + Math.cos(a) * (lo - 0.004); pts.push(V3(s * x + Math.sin(a) * (lo - 0.004), rimY(Z) - 0.001, Z));
      }
      g.add(tube(pts, 0.0062, rim, 72, 8, true));
    });
    if (sole) {
      const geo = slab(w + 0.004, l + 0.004, sole, round);
      [-1, 1].forEach((s) => { const m = mesh(geo, accMat(soleHex, 0.6)); m.position.set(s * x, -sole + 0.006, z); g.add(m); });
    }
    return g;
  }
  const LIST = [];

  // ==================== 1. Qipao ====================
  LIST.push({
    id: 'ref_qipao', name: '치파오', icon: '🏮', group: 'season', speech: '치파오 입었어요~ 복 많이 받으세요! 🏮',
    disposeOnUnequip: true, standLift: 0.028, arms: restArms({ z: -0.60, x: 0.04 }, { z: 0.60, x: 0.04 }),
    build(c) {
      const K = sheet({ r: 175, cy: 315, foot: 671, lift: 0.028 }), RED = '#97202a', DEEP = '#7c0f1b';
      const HEM = K.y(631), SLIT = K.y(588), OPEN = 0.165;
      const sdf = columnSdf({ a: profile([[0.10, 0.352], [0.30, 0.366], [0.45, 0.362], [0.66, 0.338], [0.90, 0.318]]), b: profile([[0.10, 0.268], [0.45, 0.272], [0.72, 0.232], [0.92, 0.186]]) });
      const S = surfaceOf(sdf, HEM - 0.02, 0.94), gold = metal(), group = new THREE.Group(), trim = new THREE.Group();
      const F = ([dx, dy]) => { const y = K.dy(dy); return [S.at(K.x(dx), y), y]; };
      const Bk = ([dx, dy]) => { const y = K.dy(dy); return [S.at(-K.x(dx), y, true), y]; }; // seen from behind: photo right = character's left
      const T0 = HEM - 0.02, T1 = 0.94;
      const map = bodyTexture(T0, T1, 2800, (ctx, G) => {
        PT.fill(ctx, G, RED);
        const g = ctx.createLinearGradient(0, 0.95, 0, HEM); g.addColorStop(0, 'rgba(120,10,24,0.32)'); g.addColorStop(0.35, 'rgba(120,10,24,0)'); g.addColorStop(1, 'rgba(110,8,20,0.22)'); PT.fill(ctx, G, g);
        const gold1 = 'rgba(226,170,92,0.34)';
        [[42, 192, 20, 12, 260], [43, 218, 18, 9, 220], [44, 279, 11, 7, 240], [41, 286, 18, 13, 200], [52, 296, 12, 7, 120]].forEach(([x, y, rx, ry, n], i) => { const [a, yy] = F([x, y]); stipple(ctx, a, yy, K.x(rx) * 3, K.x(ry), n, gold1, 0.0016, 11 + i); });
        ctx.save(); ctx.scale(1, 1);
        const LW = 0.0066;
        // line width is in canvas x units (radians) → scale strokes by drawing in cloth metres
        const draw = (key, m) => { ctx.save(); ctx.scale(G.kx, 1); stitch(ctx, lines(key), (p) => { const q = m(p); return [q[0] / G.kx, q[1]]; }, LW); ctx.restore(); };
        draw('qipaoFront', F); draw('qipaoCloud', F); draw('qipaoBack', Bk);
        draw('qipaoBack', ([dx, dy]) => { const [a, y] = Bk([dx, dy]); return [-a, y]; });
        ctx.restore();
        // back seam and side seams
        ctx.fillStyle = 'rgba(70,4,12,0.5)'; [PI - 0.006, -PI, PI / 2 - 0.004, -PI / 2 - 0.004].forEach((a) => ctx.fillRect(a, a > 2 || a < -2 ? HEM : SLIT, 0.008, 1));
      });
      const mat = clothMat(map, 0.52, { envMapIntensity: 0.42 });
      const open = (y) => OPEN * clamp01((SLIT - y) / (SLIT - HEM));
      const panel = { y0: HEM, y1: 0.93, nu: 76, nv: 34, mat, ty0: T0, ty1: T1 };
      const front = drape(S, { ...panel, aL: (y) => -PI / 2 + open(y), aR: (y) => PI / 2 - open(y) });
      const back = drape(S, { ...panel, aL: (y) => PI / 2 + open(y), aR: (y) => 1.5 * PI - open(y) });
      front.name = 'qipao_front'; back.name = 'qipao_back'; group.add(front, back);
      // gold binding: hem and slit edges of both panels, one continuous tube each
      [0, PI].forEach((mid) => {
        const pts = [], q = PI / 2 - OPEN;
        for (let i = 0; i <= 5; i++) { const y = mix(SLIT, HEM + 0.018, i / 5); pts.push(S.p(mid - PI / 2 + open(y), y, 0.004)); }
        for (let i = 0; i <= 30; i++) pts.push(S.p(mid - q + 0.03 + (2 * q - 0.06) * i / 30, HEM + 0.004, 0.003));
        for (let i = 5; i >= 0; i--) { const y = mix(SLIT, HEM + 0.018, i / 5); pts.push(S.p(mid + PI / 2 - open(y), y, 0.004)); }
        trim.add(tube(pts, 0.0115, gold, 150, 8));
      });
      // asymmetric placket: from the collar under the ring down to the (viewer's left) flank
      const plk = [[20, 172], [8, 178], [-10, 187], [-26, 196], [-42, 206], [-58, 217], [-68, 225]].map((p) => { const [a, y] = F(p); return S.p(a, y, 0.003); });
      plk.push(S.p(-PI / 2 * 0.93, K.dy(231), 0.002), S.p(-PI / 2 * 1.02, K.dy(233), -0.004));
      trim.add(tube(plk, 0.0100, gold, 60, 8));
      const frog = (dx, dy, rot, s = 1) => { const [a, y] = F([dx, dy]), o = pankou(gold, s), h = new THREE.Group(); o.rotation.z = rot; h.add(o); pinTo(h, S, a, y, 0.006); trim.add(h); };
      frog(-1, 179, 0.02, 1.18); frog(-29.5, 190, -0.98, 1.12); frog(-42.5, 199, -0.95, 1.12);
      [-1, 1].forEach((s) => { const h = new THREE.Group(); h.add(pankou(gold, 1.22)); pinTo(h, S, s * PI / 2, SLIT + 0.012, 0.004); trim.add(h); });
      fuse(trim); trim.name = 'qipao_trim'; group.add(trim);
      group.userData.sdf = (x, y, z) => Math.max(sdf(x, y, z) - 0.004, HEM - y, y - 0.93);
      c.body(group);

      // jade ring charm on the third frog
      const jade = new THREE.MeshPhysicalMaterial({ color: srgbColor('#8fbfae'), roughness: 0.18, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.15, envMapIntensity: 0.7 });
      const cord = accMat('#c9302f', 0.55), thread = accMat('#cf3a34', 0.7, 0, { side: THREE.DoubleSide });
      const [ja, jy] = F([-41.5, 203]), charm = new THREE.Group(); charm.name = 'qipao_charm';
      charm.add(tube([[0, 0, 0.012], [0.004, -0.02, 0.020], [0, -0.048, 0.016]], 0.0032, cord, 12, 6), tube([[0, 0, 0.012], [-0.005, -0.02, 0.020], [0, -0.048, 0.016]], 0.0032, cord, 12, 6));
      charm.add(sphere(0.0135, cord, [0, -0.050, 0.018]), sphere(0.0085, cord, [0, -0.068, 0.018]));
      const J = -0.118; // centre of the ring
      const ring = lathe([[0.0145, -0.007], [0.017, -0.0095], [0.044, -0.0095], [0.0485, -0.006], [0.0495, 0], [0.0485, 0.006], [0.044, 0.0095], [0.017, 0.0095], [0.0145, 0.007], [0.0145, -0.007]], jade, 48);
      ring.rotation.x = PI / 2; ring.position.set(0, J, 0.016); charm.add(ring);
      charm.add(tube([[0, -0.070, 0.022], [0.006, -0.088, 0.030], [0.004, -0.106, 0.026], [0, -0.112, 0.014]], 0.0038, cord, 16, 6), tube([[0, -0.124, 0.014], [-0.005, -0.130, 0.027], [0.002, -0.150, 0.030], [0, -0.172, 0.020]], 0.0038, cord, 16, 6));
      charm.add(sphere(0.0105, cord, [0, -0.178, 0.018]));
      const ts = tassel(0.158, 0.029, thread, gold, { cap: 0.20 }); ts.position.set(0, -0.186, 0.018); charm.add(ts);
      pinTo(charm, S, ja, jy, 0.010); charm.rotation.z = 0; fuse(charm);
      const rest = charm.quaternion.clone(), swing = new THREE.Quaternion(), ax = V3(0, 0, 1);
      c.body(charm); c.onUpdate((t) => { charm.quaternion.copy(rest).multiply(swing.setFromAxisAngle(ax, Math.sin(t * 2) * 0.045)); });

      // cap sleeves
      const cuff = -0.135, prof = [[0.150, cuff], [0.156, cuff + 0.012], [0.153, cuff + 0.05], [0.142, -0.03], [0.124, 0.035], [0.090, 0.085], [0.04, 0.108], [0.001, 0.112]];
      const sleeveMap = wafukuTexture(1024, 268, (ctx, w, h) => {
        const y1 = 0.112, W = 0.94; ctx.setTransform(w / W, 0, 0, -h / (y1 - cuff), w / 2, h + cuff * h / (y1 - cuff));
        ctx.fillStyle = RED; ctx.fillRect(-1, -1, 2, 2); const g = ctx.createLinearGradient(0, 0.05, 0, cuff); g.addColorStop(0, 'rgba(100,8,20,0.4)'); g.addColorStop(1, 'rgba(100,8,20,0)'); ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2);
        stitch(ctx, lines('qipaoSleeve'), ([x, y]) => [0.205 + (x - 1) / K.u * 1.02, -0.050 - (y + 12) / K.u * 0.98], 0.0066);
      });
      const sl = armTube(prof, clothMat(sleeveMap, 0.52, { envMapIntensity: 0.42 })), arms = armGroups();
      ['L', 'R'].forEach((k) => {
        const rim = mesh(new THREE.TorusGeometry(0.150, 0.0125, 10, 48), gold); rim.rotation.x = PI / 2; rim.position.y = cuff; rim.scale.y = 0.92;
        const lining = lathe([[0.132, cuff + 0.06], [0.142, cuff]], accMat(DEEP, 0.8, 0, { side: THREE.DoubleSide }), 40); lining.scale.z = 0.92;
        arms[k].add(sl[k], rim, lining);
      });
      c.sleeves(arms);

      // shoes: traced cloud on the toe, a scroll on each side
      const shoes = shoePair({ w: 0.143, l: 0.205, z: 0.070, top: 0.084, slope: 0.09, toeH: 0.092, sole: 0.030, soleHex: '#4a1f1b', rim: accMat('#8c1a24', 0.45), paint: (ctx, side, G) => {
        PT.fill(ctx, G, '#941f29');
        if (side === 'front') [-1, 1].forEach((s) => {
          const X = s * 0.178, lobes = [[-0.036, -0.002, 0.021, 0.013], [0.036, -0.002, 0.021, 0.013], [-0.013, 0.014, 0.016, 0.012], [0.013, 0.014, 0.016, 0.012], [0, -0.010, 0.020, 0.012]];
          lobes.forEach(([x, y, rx, ry]) => { PT.ellipse(ctx, X + x, 0.050 + y, rx, ry, '#a8702c'); });
          lobes.forEach(([x, y, rx, ry], i) => { stipple(ctx, X + x, 0.050 + y, rx * 0.8, ry * 0.8, 40, '#e3bb74', 0.0017, 5 + i); ctx.strokeStyle = '#d9a960'; ctx.lineWidth = 0.0036; ctx.beginPath(); ctx.ellipse(X + x, 0.050 + y, rx, ry, 0, 0, PI * 2); ctx.stroke(); });
          stitch(ctx, lines('qipaoToe').filter((p) => Math.abs(p[0][0]) > 14.5), ([x, y]) => [X + s * (x + 0.4) / K.u, 0.048 - (y - 0.5) / K.u * 0.85], 0.0056);
        });
        if (side === 'side') stitch(ctx, lines('qipaoShoe'), ([x, y]) => [0.085 + (x - 2) / K.u * 1.25, 0.046 - y / K.u * 1.1], 0.0068);
        if (side === 'back') [-1, 1].forEach((s) => PT.line(ctx, [[s * 0.178, 0], [s * 0.178, 0.2]], 0.004, 'rgba(70,4,12,0.55)', 'butt'));
        PT.hem(ctx, 0.0, 0.004, 'rgba(60,6,10,0.6)');
      } });
      shoes.name = 'qipao_shoes'; c.body(shoes);

      // plum-blossom pin with a scrolled end and a tassel, on the (viewer's right) ear
      const pin = new THREE.Group(), en = new THREE.MeshPhysicalMaterial({ color: srgbColor('#a81622'), roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.6 }); pin.name = 'qipao_pin';
      const petal = (q) => { const s = new THREE.Shape(); s.moveTo(0, 0.008); s.bezierCurveTo(-q * 0.30, q * 0.16, -q * 0.66, q * 0.78, -q * 0.18, q * 0.98); s.quadraticCurveTo(-q * 0.05, q * 1.0, 0, q * 0.88); s.quadraticCurveTo(q * 0.05, q * 1.0, q * 0.16, q * 0.98); s.bezierCurveTo(q * 0.66, q * 0.78, q * 0.30, q * 0.16, 0, 0.008); return s; };
      const outer = new THREE.ExtrudeGeometry(petal(0.086), { depth: 0.006, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.004, bevelSegments: 3, curveSegments: 12 });
      const inner = new THREE.ExtrudeGeometry(petal(0.080), { depth: 0.004, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 12 });
      for (let i = 0; i < 5; i++) {
        const g = new THREE.Group(), a = mesh(outer, gold), b = mesh(inner, en); b.position.set(0, 0.003, 0.0085); g.add(a, b); g.rotation.set(0.16, 0, 0); const h = new THREE.Group(); h.add(g); h.rotation.z = i / 5 * PI * 2 - 0.16; pin.add(h);
        const t = i / 5 * PI * 2 + 0.35, e = V3(Math.cos(t) * 0.030, Math.sin(t) * 0.030, 0.030);
        pin.add(accRod(V3(0, 0, 0.012), e, 0.0026, gold), sphere(0.0092, gold, e.toArray()));
      }
      pin.add(sphere(0.0165, gold, [0, 0, 0.020], [1, 1, 0.8]));
      const U = 1 / 8 / K.u * 1.0, at2 = (x, y, z = 0) => V3((x - 350) * U, -(y - 310) * U, z);
      pin.add(tube([at2(88, 188, -0.004), at2(200, 240, -0.004), at2(350, 312, -0.006)], 0.0068, gold, 12), sphere(0.0072, gold, at2(88, 188, -0.004).toArray()));
      const spiral = (pts) => pin.add(tube(pts.map(([x, y]) => at2(x, y, 0.004)), 0.0066, gold, 56));
      spiral([[430, 372], [480, 410], [530, 432], [575, 420], [590, 388], [565, 365], [535, 378], [532, 402], [552, 410]]);
      spiral([[430, 378], [490, 435], [545, 478], [600, 490], [648, 465], [662, 425], [635, 398], [602, 410], [598, 440], [624, 446]]);
      const drop = new THREE.Group(); drop.position.copy(at2(570, 470, 0.004));
      const hook = mesh(new THREE.TorusGeometry(0.0115, 0.0038, 8, 20), gold); hook.scale.y = 2.3; hook.position.y = -0.016; drop.add(hook);
      drop.add(sphere(0.0215, en, [0, -0.060, 0]), sphere(0.0125, gold, [0, -0.096, 0]), sphere(0.0205, gold, [0, -0.128, 0], [1, 0.8, 1]), sphere(0.0072, en, [0, -0.288, 0]));
      const skirt = lathe([[0.010, -0.140], [0.016, -0.170], [0.023, -0.235], [0.0285, -0.280], [0.022, -0.284], [0.001, -0.282]], new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.3, envMapIntensity: 0.6 }), 60);
      { const P = skirt.geometry.attributes.position, col = [], a = srgbColor('#d5a34c'), b = srgbColor('#c0202a');
        for (let i = 0; i < P.count; i++) { const an = Math.atan2(P.getZ(i), P.getX(i)), k = 1 - 0.17 * (0.5 - 0.5 * Math.cos(an * 10)), t = sm01((-0.165 - P.getY(i)) / 0.055), rib = Math.cos(an * 10) < -0.4 ? 0.35 : 0; P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); const q = clamp01(t - rib * 0.5); col.push(mix(a.r, b.r, q), mix(a.g, b.g, q), mix(a.b, b.b, q)); }
        skirt.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); skirt.geometry.computeVertexNormals(); }
      drop.add(skirt); drop.userData.keep = true;
      fuse(drop); pin.remove(drop); fuse(pin); pin.add(drop);
      pin.position.set(K.x(88.8), 0.325, 0.350); pin.rotation.set(-0.06, 0.20, 0);
      c.head(pin, 'head'); c.onUpdate((t) => { drop.rotation.z = Math.sin(t * 2.2) * 0.06; });
    }
  });

  return LIST;
})();
