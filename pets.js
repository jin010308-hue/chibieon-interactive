// Pets that stand beside Chibion on the pedestal (user 12-25: "펫 좀 늘려줄래?"). Slot `pal`, one at a time, like the duckling of
// fun-wardrobe.js. Everyday animals and a plain storybook dragon, all shaped here from scratch; none copies a known character.
// Loaded before the main script; build() runs when a pet is chosen. How they move and answer a finger: pet-play.js.
Object.assign(PROP_COLORS, {
  kitten: [{ sw: '#ffb35c', a: '#ffbd6e', b: '#e88a35', s: '#e8344a' }, { sw: '#9aa3b0', a: '#aab2be', b: '#6f7988', s: '#ffd23f' }, { sw: '#ffffff', a: '#fffaf2', b: '#f3d9c0', s: '#4a9bf0' }, { sw: '#3b3640', a: '#4d4754', b: '#37323d', s: '#ff8fb0' }],
  puppy: [{ sw: '#f2d3a2', a: '#fbe6c4', b: '#c98a4b', s: '#e8344a' }, { sw: '#ffffff', a: '#fffdf8', b: '#4a4148', s: '#4a9bf0' }, { sw: '#8a5a3c', a: '#a06a45', b: '#6e4329', s: '#ffd23f' }],
  bunny: [{ sw: '#ffffff', a: '#fffdfa', b: '#ffb9cb', s: '#ff7f9f' }, { sw: '#d8b48c', a: '#e2c19b', b: '#ffcfc4', s: '#5bb98c' }, { sw: '#ffc4d6', a: '#ffcfdd', b: '#ff93b3', s: '#8b6cf0' }, { sw: '#a9a4b5', a: '#b6b1c2', b: '#f5b8c8', s: '#ffc93c' }],
  hedgehog: [{ sw: '#9a6a48', a: '#8d5f40', b: '#c79a70', s: '#ff8fb0' }, { sw: '#6b6573', a: '#6b6573', b: '#aaa3b5', s: '#ffd23f' }, { sw: '#d8a7e0', a: '#c48bd2', b: '#efcdf4', s: '#fffaf0' }],
  penguin: [{ sw: '#4d6488', a: '#4d6488', s: '#e8344a' }, { sw: '#8f98a8', a: '#99a2b2', s: '#4a9bf0' }, { sw: '#ff9dbb', a: '#ffa3bf', s: '#ffffff' }, { sw: '#33333d', a: '#3b3b47', s: '#ffc93c' }],
  dragon: [{ sw: '#7fd6b4', a: '#84dab9', b: '#fff1c9', s: '#ff9a5c' }, { sw: '#ff8f8f', a: '#ff9a94', b: '#ffe9c9', s: '#ffd23f' }, { sw: '#8db4ff', a: '#97bbff', b: '#f2f0ff', s: '#c48bf0' }, { sw: '#c9a6f5', a: '#cdaef6', b: '#fff0f5', s: '#7fe0d0' }]
});
const PET_PROPS = (() => {
  'use strict';
  const PI = Math.PI, TAU = PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z), { mesh, mix, tube } = PROP_KIT, G = (...o) => { const g = new THREE.Group(); o.forEach((x) => g.add(x)); return g; };
  const sph = () => new THREE.SphereGeometry(1, 30, 22), at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
  const plush = (hex) => WARDROBE_KIT.weave(accMat(hex, 0.8), 'plush');
  // cloth lines follow the geometry's own units: right on scaled balls, coarse on cylinders and cones, so those take the same colour plain
  const flat = (m) => (m.userData.cloth ? m.userData.flat || (m.userData.flat = new THREE.MeshStandardMaterial({ color: m.color.clone(), roughness: 0.9, metalness: 0.02, envMapIntensity: 0.4 })) : m);
  const ball = (m, p, r, rot) => mesh(sph(), m, p, rot, r);
  // puts o on an ellipsoid (centre c, radii r) at yaw/pitch, facing outward, so features lie flush on the fur
  const Z = V(0, 0, 1);
  function onBall(o, c, r, yaw, pitch, out = 0, spin = 0) {
    const d = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), n = V(d.x / r[0], d.y / r[1], d.z / r[2]).normalize();
    o.position.set(c[0] + d.x * r[0], c[1] + d.y * r[1], c[2] + d.z * r[2]).addScaledVector(n, out); o.quaternion.setFromUnitVectors(Z, n); if (spin) o.rotateZ(spin); return o;
  }
  const ink = () => accMat('#1c1410', 0.12, 0, { envMapIntensity: 1 });
  // eyes that can close: `open` is the glossy bead, `shut` a smiling line
  function eyes(head, c, r, yaw, pitch, size = 1) {
    return [-1, 1].map((s) => {
      const open = G(ball(ink(), [0, 0, 0], [0.0145 * size, 0.0175 * size, 0.009]), ball(accMat('#ffffff', 0.2, 0, { emissive: srgbColor('#ffffff'), emissiveIntensity: 0.5 }), [-0.0045 * size, 0.0065 * size, 0.0072], [0.005 * size, 0.005 * size, 0.003]));
      const pts = []; for (let i = 0; i <= 8; i++) { const a = PI * (0.12 + 0.76 * i / 8); pts.push([Math.cos(a) * 0.018 * size, Math.sin(a) * 0.014 * size - 0.006, 0.002]); }
      const shut = tube(pts, 0.0036 * size, ink(), 16); shut.visible = false; const e = onBall(G(open, shut), c, r, s * yaw, pitch); head.add(e); return { open, shut };
    });
  }
  const cheeks = (head, c, r, yaw, pitch, hex = '#ff9f9f') => [-1, 1].forEach((s) => head.add(onBall(ball(accMat(hex, 0.85), [0, 0, 0], [0.02, 0.0135, 0.003]), c, r, s * yaw, pitch)));
  // a chain of short segments, thick to thin, bent joint by joint for tails
  function chain(n, len, r0, r1, mat, tipMat, tipFrom = n) {
    const joints = []; let parent = G(); const root = parent;
    for (let i = 0; i < n; i++) { const a = r0 + (r1 - r0) * i / n, b = r0 + (r1 - r0) * (i + 1) / n, m = i >= tipFrom ? tipMat : mat, j = G(mesh(new THREE.CylinderGeometry(b, a, len, 18, 1, true), flat(m), [0, len / 2, 0]), ball(flat(m), [0, 0, 0], [a, a, a]), ball(flat(m), [0, len, 0], [b, b, b])); if (i) j.position.y = len; parent.add(j); joints.push(j); parent = j; }
    return { root, joints };
  }
  // leg with its pivot at the hip, paw at the bottom
  const leg = (m, paw, x, y, z, r, k = 1) => at(G(mesh(new THREE.CylinderGeometry(r, r * 0.92, y - 0.02, 18), flat(m), [0, -(y - 0.02) / 2, 0]), ball(flat(m), [0, 0, 0], [r, r, r]), ball(paw, [0, -y + 0.02, 0.012], [r * 1.12 * k, 0.022, r * 1.42 * k])), x, y, z);
  const cone = (r, h, n = 24) => { const p = []; for (let i = 0; i <= 12; i++) { const u = i / 12; p.push(new THREE.Vector2(Math.max(0.0005, r * Math.pow(1 - u, 0.62) * (1 + 0.12 * Math.sin(u * PI))), u * h)); } return new THREE.LatheGeometry(p, n); };
  function mouth(head, y, z, w = 0.02) { [-1, 1].forEach((s) => { const p = []; for (let i = 0; i <= 8; i++) { const a = PI + PI * i / 8; p.push([s * w * 0.5 + Math.cos(a) * w * 0.5, y + Math.sin(a) * w * 0.42, z - Math.abs(s * w * 0.5 + Math.cos(a) * w * 0.5) * 0.28]); } head.add(tube(p, 0.0026, ink(), 14)); }); }
  const collar = (hex, y, z, r, tilt = 0.12) => mesh(new THREE.TorusGeometry(r, 0.0125, 12, 44), accMat(hex, 0.45), [0, y, z], [PI / 2 - tilt, 0, 0]);
  const goldBall = (p, r) => ball(accMat('#f5c33b', 0.22, 0.75), p, [r, r, r]);

  // ---------- 🐱 sits, washes its paw, watches everything ----------
  function kitten(p) {
    p = p || PROP_COLORS.kitten[0]; const fur = plush(p.a), dark = plush(p.b), pale = plush(mix(p.a, '#ffffff', p.a === '#4d4754' ? 0.28 : 0.72)), pink = accMat('#ff9fb0', 0.6), body = G(), g = G(body);
    body.add(ball(fur, [0, 0.125, -0.015], [0.112, 0.125, 0.112]), ball(pale, [0, 0.14, 0.035], [0.074, 0.09, 0.076]));
    [-1, 1].forEach((s) => body.add(ball(fur, [s * 0.082, 0.062, 0.0], [0.05, 0.062, 0.082]), ball(pale, [s * 0.1, 0.018, 0.078], [0.031, 0.02, 0.04])));
    [0.3, 0, -0.3].forEach((q, i) => body.add(onBall(ball(dark, [0, 0, 0], [0.055 - i * 0.004, 0.012, 0.005]), [0, 0.125, -0.015], [0.112, 0.125, 0.112], PI, 0.15 + q)));
    const paws = [-1, 1].map((s) => { const l = leg(fur, pale, s * 0.042, 0.13, 0.078, 0.026, 1.05); body.add(l); return l; });
    const t = chain(8, 0.036, 0.024, 0.018, fur, dark, 6); at(t.root, 0.03, 0.045, -0.105); t.root.rotation.set(-1.2, 0, -0.5); body.add(t.root);
    const head = at(G(), 0, 0.235, 0.02), C = [0, 0.075, 0.012], R = [0.128, 0.108, 0.106]; head.add(ball(fur, C, R));
    const ears = [-1, 1].map((s) => { const e = at(G(mesh(cone(0.046, 0.082), flat(fur), null, null, [1, 1, 0.55]), mesh(cone(0.03, 0.056), pink, [0, 0.008, 0.014], null, [1, 1, 0.5])), s * 0.076, 0.143, 0.008); e.rotation.set(0.05, s * 0.25, -s * 0.36); head.add(e); return e; });
    [[-0.2, 0.05], [0, 0.066], [0.2, 0.05]].forEach(([y, l]) => head.add(onBall(ball(dark, [0, 0, 0], [0.0085, l * 0.42, 0.004]), C, R, y, 0.88, 0, -y * 0.6)));
    [-1, 1].forEach((s) => [0.1, -0.16].forEach((q) => head.add(onBall(ball(dark, [0, 0, 0], [0.022, 0.0065, 0.004]), C, R, s * 1.28, q, 0, s * 0.15))));
    head.add(ball(pale, [-0.018, 0.049, 0.106], [0.027, 0.021, 0.02]), ball(pale, [0.018, 0.049, 0.106], [0.027, 0.021, 0.02]), ball(pink, [0, 0.063, 0.124], [0.0105, 0.0075, 0.007])); mouth(head, 0.046, 0.13, 0.026);
    [-1, 1].forEach((s) => [0.12, -0.12].forEach((q) => head.add(tube([[s * 0.036, 0.05 + q * 0.05, 0.115], [s * 0.085, 0.052 + q * 0.12, 0.112], [s * 0.128, 0.046 + q * 0.22, 0.1]], 0.0016, accMat('#ffffff', 0.5), 8))));
    const eye = eyes(head, C, R, 0.42, 0.05, 1.2); cheeks(head, C, R, 0.74, -0.2); body.add(collar(p.s, 0.222, 0.016, 0.076), goldBall([0, 0.2, 0.1], 0.017), head);
    g.userData = { body, head, ears, eye, paws, tail: t.joints }; g.scale.setScalar(1.36); return g;
  }

  // ---------- 🐶 stands on four legs, always ready to run ----------
  function puppy(p) {
    p = p || PROP_COLORS.puppy[0]; const fur = plush(p.a), dark = plush(p.b), pale = plush(mix(p.a, '#ffffff', 0.72)), body = G(), g = G(body);
    const B = [0, 0.158, -0.03], RB = [0.098, 0.092, 0.142]; body.add(ball(fur, B, RB), ball(pale, [0, 0.15, 0.045], [0.074, 0.078, 0.08]), onBall(ball(dark, [0, 0, 0], [0.058, 0.05, 0.012]), B, RB, 2.6, 0.75));
    const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, f]) => { const l = leg(fur, pale, s * 0.056, 0.115, f > 0 ? 0.05 : -0.105, 0.03, 1.05); body.add(l); return l; });
    const t = chain(4, 0.034, 0.024, 0.017, fur, pale, 2); at(t.root, 0, 0.205, -0.155); t.root.rotation.x = -0.55; body.add(t.root);
    const head = at(G(), 0, 0.225, 0.07), C = [0, 0.075, 0.015], R = [0.122, 0.109, 0.108]; head.add(ball(fur, C, R), onBall(ball(dark, [0, 0, 0], [0.043, 0.05, 0.008]), C, R, 0.46, 0.14));
    const ears = [-1, 1].map((s) => { const e = at(G(ball(dark, [s * 0.014, -0.056, 0.006], [0.02, 0.068, 0.045])), s * 0.1, 0.148, 0.01); e.rotation.z = s * 0.24; head.add(e); return e; });
    head.add(ball(pale, [0, 0.052, 0.112], [0.05, 0.036, 0.042]), ball(ink(), [0, 0.074, 0.149], [0.0175, 0.012, 0.0105])); mouth(head, 0.053, 0.154, 0.03);
    const tongue = at(G(ball(accMat('#ff7f93', 0.4), [0, -0.014, 0.004], [0.0125, 0.02, 0.005])), 0, 0.042, 0.146); tongue.rotation.x = -0.25; head.add(tongue);
    const eye = eyes(head, C, R, 0.45, 0.14, 1.12); cheeks(head, C, R, 0.86, -0.12);
    const s = new THREE.Shape(); s.moveTo(-0.075, 0); s.quadraticCurveTo(0, 0.02, 0.075, 0); s.quadraticCurveTo(0.03, -0.06, 0, -0.085); s.quadraticCurveTo(-0.03, -0.06, -0.075, 0);
    const cloth = WARDROBE_KIT.weave(accMat(p.s, 0.75), 'cotton'), bib = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 16 }), cloth, [0, 0.228, 0.108], [0.42, 0, 0]);
    [[0, -0.028], [-0.026, -0.012], [0.026, -0.012], [0, -0.056]].forEach(([x, y]) => bib.add(ball(accMat('#ffffff', 0.7), [x, y, 0.009], [0.0062, 0.0062, 0.002])));
    body.add(collar(p.s, 0.23, 0.055, 0.078, 0.25), bib, head);
    g.userData = { body, head, ears, eye, legs, tongue, tail: t.joints, jaw: V(0, 0.03, 0.18) }; g.scale.setScalar(1.36); return g;
  }

  // ---------- 🐰 nibbles a carrot, hops when happy ----------
  function carrot(k = 1) { const m = accMat('#ff8a34', 0.45), l = accMat('#5cbf5a', 0.5), g = G(mesh(cone(0.02 * k, 0.095 * k, 18), m, null, [PI, 0, 0]), ball(m, [0, 0, 0], [0.0205 * k, 0.012 * k, 0.0205 * k])); [-0.4, 0, 0.4].forEach((a) => g.add(ball(l, [Math.sin(a) * 0.026 * k, 0.03 * k, 0], [0.007 * k, 0.028 * k, 0.006 * k], [0, 0, -a]))); [0.3, 0.55].forEach((u, i) => g.add(mesh(new THREE.TorusGeometry(0.0175 * k * (1 - u * 0.45), 0.0012 * k, 6, 20), accMat('#e06d1c', 0.5), [0, -0.095 * k * u, 0], [PI / 2, 0, i]))); return g; }
  function bunny(p) {
    p = p || PROP_COLORS.bunny[0]; const fur = plush(p.a), inner = accMat(p.b, 0.7), pale = plush(mix(p.a, '#ffffff', 0.75)), body = G(), g = G(body);
    body.add(ball(fur, [0, 0.12, -0.01], [0.115, 0.12, 0.118]), ball(pale, [0, 0.115, 0.04], [0.078, 0.086, 0.08]), ball(plush('#ffffff'), [0, 0.085, -0.13], [0.045, 0.045, 0.042]));
    const feet = [-1, 1].map((s) => { const f = at(G(ball(fur, [0, 0.022, 0.045], [0.036, 0.024, 0.072]), ball(inner, [0, 0.026, 0.113], [0.018, 0.013, 0.006])), s * 0.066, 0, 0.02); f.rotation.y = s * 0.16; g.add(f); return f; });
    const paws = [-1, 1].map((s) => { const a = at(G(ball(fur, [-s * 0.008, -0.024, 0.026], [0.021, 0.036, 0.024], [-0.7, 0, 0])), s * 0.055, 0.165, 0.075); body.add(a); return a; }), food = at(carrot(1), 0, 0.165, 0.132); food.rotation.set(-0.2, 0, 0.1); body.add(food);
    const head = at(G(), 0, 0.225, 0.015), C = [0, 0.072, 0.012], R = [0.12, 0.106, 0.105]; head.add(ball(fur, C, R));
    const ears = [-1, 1].map((s) => { const e = at(G(), s * 0.047, 0.155, -0.005), a = G(ball(fur, [0, 0.058, 0], [0.031, 0.07, 0.019]), ball(inner, [0, 0.058, 0.013], [0.017, 0.05, 0.0085])), tip = at(G(ball(fur, [0, 0.038, 0], [0.0285, 0.054, 0.0175]), ball(inner, [0, 0.032, 0.0125], [0.0155, 0.042, 0.0075])), 0, 0.088, 0); a.add(tip); e.add(a); e.rotation.z = -s * 0.16; head.add(e); return { base: e, tip }; });
    head.add(ball(pale, [-0.017, 0.047, 0.106], [0.026, 0.021, 0.018]), ball(pale, [0.017, 0.047, 0.106], [0.026, 0.021, 0.018]), ball(accMat('#ff8fa6', 0.5), [0, 0.063, 0.122], [0.0105, 0.0078, 0.007]), mesh(WARDROBE.rounded(0.017, 0.016, 0.006, 0.003, 0.001), accMat('#ffffff', 0.25), [0, 0.03, 0.118]));
    const eye = eyes(head, C, R, 0.5, 0.1, 1.15); cheeks(head, C, R, 0.84, -0.2, '#ffa6b8');
    // bow at the root of one ear
    const bow = WARDROBE_KIT.weave(accMat(p.s, 0.6), 'satin'), b = at(G(ball(bow, [-0.03, 0, 0], [0.03, 0.022, 0.013], [0, 0, -0.25]), ball(bow, [0.03, 0, 0], [0.03, 0.022, 0.013], [0, 0, 0.25]), ball(bow, [0, 0, 0.006], [0.012, 0.013, 0.012])), 0.07, 0.158, 0.05); b.rotation.set(-0.45, 0.35, -0.5); head.add(b); body.add(head);
    g.userData = { body, head, ears, eye, paws, feet, food }; g.scale.setScalar(1.32); return g;
  }

  // ---------- 🦔 curls into a ball of soft spines ----------
  // one geometry from many copies: 150 separate cones would be 150 draw calls
  function copies(geo, mats) {
    const src = geo.toNonIndexed(), n = src.attributes.position.count, P = new Float32Array(n * 3 * mats.length), N = new Float32Array(n * 3 * mats.length), v = V(), q = new THREE.Matrix3();
    mats.forEach((m, k) => { q.getNormalMatrix(m); for (let i = 0; i < n; i++) { v.fromBufferAttribute(src.attributes.position, i).applyMatrix4(m).toArray(P, (k * n + i) * 3); v.fromBufferAttribute(src.attributes.normal, i).applyMatrix3(q).normalize().toArray(N, (k * n + i) * 3); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
  }
  function hedgehog(p) {
    p = p || PROP_COLORS.hedgehog[0]; const skin = plush('#fbe3c3'), base = accMat(p.a, 0.8), tip = accMat(p.b, 0.7), body = G(), g = G(body), roll = at(G(), 0, 0.142, -0.01); body.add(roll);
    const R = [0.132, 0.125, 0.14], C = [0, 0, 0]; roll.add(ball(base, C, R));
    const spine = cone(0.0205, 0.068, 7), back = [], front = [], light = [], N = 210, o = new THREE.Object3D();
    for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + 0.5) / N, a = i * 2.39996, r = Math.sqrt(1 - y * y), yaw = Math.atan2(Math.sin(a) * r, Math.cos(a) * r), pitch = Math.asin(y), dz = Math.cos(a) * r; onBall(o, C, R, yaw, pitch, -0.012); o.rotateX(PI / 2); o.rotateX(dz > 0.3 ? 0 : -0.3); o.updateMatrix(); const face = dz > 0.42 && y < 0.62, belly = y < -0.55; (face || belly ? front : i % 3 ? back : light).push(o.matrix.clone()); }
    const quills = G(mesh(copies(spine, back), base), mesh(copies(spine, light), tip)), hide = mesh(copies(spine, front), base); hide.scale.setScalar(0.01); roll.add(quills, hide);
    const face = at(G(), 0, -0.018, 0.075), F = [0, 0, 0], RF = [0.098, 0.09, 0.07]; roll.add(face); face.add(ball(skin, F, RF), mesh(cone(0.045, 0.08), flat(skin), [0, -0.012, 0.05], [PI / 2 + 0.06, 0, 0]), ball(ink(), [0, -0.007, 0.132], [0.0155, 0.0135, 0.0125]));
    [-1, 1].forEach((s) => { const e = G(ball(skin, [0, 0, 0], [0.027, 0.027, 0.012]), ball(accMat('#ffb0a6', 0.7), [0, 0, 0.008], [0.017, 0.017, 0.006])); onBall(e, F, RF, s * 0.95, 0.78, 0.008); face.add(e); face.add(tube([[s * 0.006, -0.033, 0.092], [s * 0.018, -0.038, 0.082], [s * 0.03, -0.034, 0.072]], 0.0026, ink(), 8)); });
    const eye = eyes(face, F, RF, 0.52, 0.18, 1.1); cheeks(face, F, RF, 0.86, -0.16);
    const feet = [-1, 1].flatMap((s) => [0.065, -0.06].map((z) => { const f = at(G(ball(skin, [0, 0.014, 0.01], [0.027, 0.016, 0.036])), s * 0.062, 0, z); g.add(f); return f; }));
    // a flower tucked between the spines
    const petal = accMat(p.s, 0.55), fl = G(ball(accMat(p.s === '#ffd23f' ? '#ff9a3c' : '#ffd23f', 0.5), [0, 0, 0.012], [0.014, 0.014, 0.009])); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; fl.add(ball(petal, [Math.cos(a) * 0.023, Math.sin(a) * 0.023, 0.003], [0.0175, 0.0135, 0.006], [0, 0, a])); } onBall(fl, C, R, 0.75, 0.85, 0.055); quills.add(fl);
    g.userData = { body, roll, face, hide, feet, eye }; g.scale.setScalar(1.3); return g;
  }

  // ---------- 🐧 waddles, and slides when nobody looks ----------
  function penguin(p) {
    p = p || PROP_COLORS.penguin[0]; const fur = plush(p.a), white = plush('#fffdf8'), beak = accMat('#ffa02e', 0.4), body = G(), g = G(body);
    const prof = []; for (let i = 0; i <= 26; i++) { const u = i / 26; prof.push(new THREE.Vector2(Math.max(0.0005, Math.pow(Math.sin(PI * Math.pow(u, 0.86)), 0.62) * (0.128 - 0.028 * u)), 0.02 + u * 0.25)); }
    body.add(mesh(new THREE.LatheGeometry(prof, 40), flat(fur)), ball(white, [0, 0.128, 0.04], [0.088, 0.1, 0.082]));
    const feet = [-1, 1].map((s) => { const f = at(G(ball(beak, [0, 0.014, 0.03], [0.036, 0.015, 0.05])), s * 0.052, 0, 0.02); [-0.45, 0, 0.45].forEach((a) => f.add(ball(beak, [Math.sin(a) * 0.04, 0.012, 0.035 + Math.cos(a) * 0.042], [0.012, 0.011, 0.016]))); g.add(f); return f; });
    const wings = [-1, 1].map((s) => { const w = at(G(ball(fur, [s * 0.008, -0.062, 0], [0.0165, 0.075, 0.036])), s * 0.108, 0.195, 0); w.rotation.z = s * 0.22; body.add(w); return w; });
    body.add(ball(fur, [0, 0.045, -0.115], [0.035, 0.018, 0.04], [0.4, 0, 0]));
    const head = at(G(), 0, 0.235, 0.008), C = [0, 0.066, 0.004], R = [0.118, 0.104, 0.106]; head.add(ball(fur, C, R));
    [-1, 1].forEach((s) => head.add(onBall(ball(white, [0, 0, 0], [0.046, 0.05, 0.012]), C, R, s * 0.36, 0.02, -0.004))); head.add(onBall(ball(white, [0, 0, 0], [0.066, 0.036, 0.012]), C, R, 0, -0.32, -0.004));
    head.add(mesh(cone(0.021, 0.042), beak, [0, 0.05, 0.103], [PI / 2 + 0.12, 0, 0], [1.25, 1, 0.8])); const eye = eyes(head, C, R, 0.42, 0.13, 1.1); eye.forEach((e) => { e.open.position.z = e.shut.position.z = 0.007; }); cheeks(head, C, [R[0] + 0.006, R[1] + 0.006, R[2] + 0.006], 0.74, -0.14);
    // knitted cap with a pompom
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'), alt = p.s === '#ffffff' ? '#ff6f95' : '#ffffff'; for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? p.s : alt; x.fillRect(i * 256 / 12, 0, 22, 64); } const tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding;
    const knit = (hex, map) => WARDROBE_KIT.weave(accMat(map ? '#ffffff' : hex, 0.85, 0, map ? { map } : {}), 'knit'), cap = at(G(mesh(new THREE.SphereGeometry(1, 40, 18, 0, TAU, 0, PI * 0.46), knit('', tx), null, null, [0.118, 0.1, 0.112]), mesh(new THREE.TorusGeometry(0.108, 0.0165, 12, 44), knit(p.s), [0, 0.012, 0], [PI / 2, 0, 0], [1.04, 1, 1]), ball(plush(alt), [0, 0.112, 0], [0.032, 0.032, 0.032])), 0, 0.106, -0.008); cap.rotation.x = -0.16; head.add(cap); body.add(head);
    g.userData = { body, head, wings, feet, eye }; g.scale.setScalar(1.36); return g;
  }

  // ---------- 🐲 a pocket dragon that breathes hearts ----------
  function dragon(p) {
    p = p || PROP_COLORS.dragon[0]; const skin = accMat(p.a, 0.5, 0, { envMapIntensity: 0.6 }), belly = accMat(p.b, 0.6), hot = accMat(p.s, 0.45, 0, { envMapIntensity: 0.6 }), body = G(), g = G(body);
    body.add(ball(skin, [0, 0.13, -0.005], [0.098, 0.112, 0.096])); for (let i = 0; i < 5; i++) body.add(onBall(ball(belly, [0, 0, 0], [0.05 - Math.abs(i - 1.8) * 0.006, 0.0165, 0.007]), [0, 0.13, -0.005], [0.098, 0.112, 0.096], 0, 0.42 - i * 0.29));
    const legs = [-1, 1].map((s) => { const l = at(G(ball(skin, [0, -0.012, 0.004], [0.034, 0.04, 0.038]), ball(skin, [0, -0.042, 0.022], [0.032, 0.02, 0.042])), s * 0.06, 0.06, 0.015); [-0.016, 0, 0.016].forEach((q) => l.add(ball(belly, [q, -0.043, 0.06], [0.0068, 0.0068, 0.008]))); body.add(l); return l; });
    const arms = [-1, 1].map((s) => { const a = at(G(ball(skin, [s * 0.008, -0.026, 0.018], [0.018, 0.034, 0.02], [-0.5, 0, 0])), s * 0.082, 0.17, 0.045); body.add(a); return a; });
    const t = chain(6, 0.04, 0.044, 0.012, skin, skin); at(t.root, 0, 0.075, -0.07); t.root.rotation.x = -1.9; body.add(t.root);
    const heart = new THREE.Shape(); heart.moveTo(0, 0); heart.bezierCurveTo(-0.05, 0.03, -0.034, 0.072, 0, 0.05); heart.bezierCurveTo(0.034, 0.072, 0.05, 0.03, 0, 0); const HG = new THREE.ExtrudeGeometry(heart, { depth: 0.008, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 3, curveSegments: 14 }); t.joints[5].add(mesh(HG, hot, [0, 0.034, -0.004]));
    [[0.2, 1.05], [0.17, 0.62], [0.125, 0.2]].forEach(([, q], i) => { const s = mesh(cone(0.019 - i * 0.002, 0.036), hot, null, null, [0.6, 1, 1]), h = onBall(G(s), [0, 0.13, -0.005], [0.098, 0.112, 0.096], PI, q, -0.004); s.rotation.x = PI / 2; body.add(h); });
    const head = at(G(), 0, 0.225, 0.015), C = [0, 0.08, 0], R = [0.122, 0.106, 0.105]; head.add(ball(skin, C, R), ball(skin, [0, 0.05, 0.092], [0.068, 0.042, 0.052])); [-1, 1].forEach((s) => head.add(ball(accMat(mix(p.a, '#30404a', 0.45), 0.6), [s * 0.02, 0.071, 0.134], [0.006, 0.0045, 0.004])));
    { const pts = []; for (let i = 0; i <= 10; i++) { const a = -0.8 + 1.6 * i / 10; pts.push([Math.sin(a) * 0.056, 0.038 + (1 - Math.cos(a)) * 0.03, 0.092 + Math.cos(a) * 0.049]); } head.add(tube(pts, 0.0026, ink(), 20)); }
    [-1, 1].forEach((s) => { const h = mesh(cone(0.021, 0.07), belly, [s * 0.058, 0.17, -0.02], [-0.35, 0, -s * 0.32]); const e = at(G(mesh(cone(0.026, 0.07), hot, null, null, [1, 1, 0.4])), s * 0.112, 0.1, -0.02); e.rotation.set(0, 0, -s * 1.25); head.add(h, e); });
    [[0.185, 0.02], [0.17, -0.055]].forEach(([y, z], i) => head.add(mesh(cone(0.0165, 0.038 - i * 0.004), hot, [0, y - 0.006, z], [z * 5, 0, 0], [0.6, 1, 1]))); const eye = eyes(head, C, R, 0.47, 0.2, 1.4); cheeks(head, C, R, 0.9, -0.1); body.add(head);
    const w = new THREE.Shape(); w.moveTo(0, 0); w.quadraticCurveTo(0.03, 0.1, 0.105, 0.125); w.quadraticCurveTo(0.165, 0.1, 0.185, 0.03); w.quadraticCurveTo(0.15, 0.045, 0.125, 0.012); w.quadraticCurveTo(0.09, 0.035, 0.062, -0.01); w.quadraticCurveTo(0.03, 0.015, 0, 0);
    const WG = new THREE.ExtrudeGeometry(w, { depth: 0.004, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 14 }), film = accMat(mix(p.s, '#ffffff', 0.25), 0.5, 0, { side: THREE.DoubleSide });
    const wings = [-1, 1].map((s) => { const a = at(G(), s * 0.045, 0.185, -0.085), m = mesh(WG, film, null, null, [s * 1.1, 1.1, 1]); a.add(m, tube([[0, 0, 0.004], [s * 0.04, 0.09, 0.004], [s * 0.115, 0.137, 0.004], [s * 0.2, 0.035, 0.004]], 0.0068, skin, 24)); body.add(a); return a; });
    g.userData = { body, head, wings, legs, arms, eye, tail: t.joints, mouth: V(0, 0.27, 0.16), heart: HG, hot }; g.scale.setScalar(1.3); return g;
  }

  return { carrot, list: [
    { id: 'kitten', name: '아기 고양이', icon: '🐱', slot: 'pal', build: kitten, speech: '도도한 아기 고양이가 왔어요. 살살 만져 주세요! 🐱' },
    { id: 'puppy', name: '강아지', icon: '🐶', slot: 'pal', build: puppy, speech: '꼬리가 멈추지 않는 강아지예요! 공놀이할까요? 🐶' },
    { id: 'bunny', name: '토끼', icon: '🐰', slot: 'pal', build: bunny, speech: '당근을 오물오물~ 토끼 친구예요! 🐰' },
    { id: 'hedgehog', name: '고슴도치', icon: '🦔', slot: 'pal', build: hedgehog, speech: '부끄러우면 동그랗게 말아요. 톡 건드려 볼까요? 🦔' },
    { id: 'penguin', name: '아기 펭귄', icon: '🐧', slot: 'pal', build: penguin, speech: '뒤뚱뒤뚱! 미끄럼 타기를 좋아하는 아기 펭귄이에요 🐧' },
    { id: 'dragon', name: '꼬마 용', icon: '🐲', slot: 'pal', build: dragon, speech: '불 대신 하트를 뿜는 꼬마 용이에요! 🐲' }
  ] };
})();
