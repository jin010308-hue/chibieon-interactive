// Builds the Chibieon reference model and writes model/chibieon.glb.   node model/build/export.js [--h 0.0135]
'use strict';
const fs = require('fs'), path = require('path');
const THREE = global.THREE = require('three');
global.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend(); }); } readAsDataURL(b) { b.arrayBuffer().then((r) => { this.result = 'data:application/octet-stream;base64,' + Buffer.from(r).toString('base64'); this.onloadend(); }); } };
global.window = global.window || global;
require('three/examples/js/exporters/GLTFExporter.js');
const { buildParts, RING } = require('./shape.js');
const { PALETTE, SHADE } = require('./palette.js');

const hArg = process.argv.indexOf('--h'), parts = buildParts({ h: hArg > 0 ? +process.argv[hArg + 1] : 0.0135 });
const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear(), mats = {};
for (const [k, v] of Object.entries(PALETTE)) mats[k] = new THREE.MeshStandardMaterial({ name: k, color: lin(v.hex), roughness: v.roughness, metalness: 0, vertexColors: true });

const root = new THREE.Group(); root.name = 'chibieon';
const bone = (name, parent, x, y, z) => { const b = new THREE.Bone(); b.name = name; b.userData.w = new THREE.Vector3(x, y, z); const p = parent && parent.userData.w; b.position.set(x - (p ? p.x : 0), y - (p ? p.y : 0), z - (p ? p.z : 0)); if (parent) parent.add(b); return b; };
const rRoot = bone('rig_root', null, 0, 0, 0), rTorso = bone('rig_torso', rRoot, 0, 0.3, 0), rHead = bone('rig_head', rTorso, 0, 0.84, 0);
const rArmL = bone('rig_armL', rTorso, 0.27, 0.765, 0), rArmR = bone('rig_armR', rTorso, -0.27, 0.765, 0), rTail = bone('rig_tail', rTorso, 0, 0.3545, -0.2);
const rLegL = bone('rig_legL', rRoot, 0.15, 0.3, 0), rLegR = bone('rig_legR', rRoot, -0.15, 0.3, 0);
const bones = [rRoot, rTorso, rArmL, rArmR, rLegL, rLegR]; root.add(rRoot);

function geometry(m, off) {
  const g = new THREE.BufferGeometry(), P = Float32Array.from(m.p), C = new Float32Array(m.p.length), sh = SHADE[m.mat] || SHADE.fur, white = 1;
  for (let v = 0; v < m.p.length / 3; v++) {
    for (let a = 0; a < 3; a++) P[v * 3 + a] -= off[a];
    const k = Math.pow(1 - Math.min(1, (m.ao ? m.ao[v] : 1) / 0.86), 1.5); // open surfaces read ~0.86+: no tint there
    const dim = m.dim ? m.dim(m.p[v * 3], m.p[v * 3 + 1], m.p[v * 3 + 2]) : 1, tint = m.tint ? m.tint(m.p[v * 3], m.p[v * 3 + 1], m.p[v * 3 + 2]) : [1, 1, 1];
    for (let a = 0; a < 3; a++) C[v * 3 + a] = (white + (sh[a] - white) * Math.min(dim, k)) * tint[a];
  }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(m.n), 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setIndex(new THREE.BufferAttribute(m.p.length / 3 > 65535 ? Uint32Array.from(m.i) : Uint16Array.from(m.i), 1)); return g;
}
root.updateMatrixWorld(true);
const skeleton = new THREE.Skeleton(bones), smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const HEADPARTS = /^(mane|head|ear|tuft|eye|brow|nose|mouth|cheek)/;
for (const m of Object.values(parts)) {
  let mesh;
  if (/^(body|arm|leg)/.test(m.name)) {
    const g = geometry(m, [0, 0, 0]), n = m.p.length / 3, J = new Uint16Array(n * 4), W = new Float32Array(n * 4);
    for (let v = 0; v < n; v++) { const x = m.p[v * 3], y = m.p[v * 3 + 1], a = m.armW ? m.armW[v] : 0, l = /^leg/.test(m.name) || a < 1 ? smooth(0.4, 0.2, y) * (1 - a) : 0; J.set([1, x > 0 ? 2 : 3, x > 0 ? 4 : 5, 0], v * 4); const lw = l, tw = Math.max(0, 1 - a - lw); W.set([tw, a, lw, 0], v * 4); }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
    mesh = new THREE.SkinnedMesh(g, mats[m.mat]); root.add(mesh); mesh.updateMatrixWorld(true); mesh.bind(skeleton, new THREE.Matrix4());
  } else {
    const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < m.p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], m.p[i]); hi[i % 3] = Math.max(hi[i % 3], m.p[i]); }
    const c = /^mane/.test(m.name) ? [0, RING.y, 0] : /^tail/.test(m.name) ? rTail.userData.w.toArray() : lo.map((v, a) => (v + hi[a]) / 2), parent = HEADPARTS.test(m.name) ? rHead : rTail;
    mesh = new THREE.Mesh(geometry(m, c), mats[m.mat]); mesh.position.fromArray(c).sub(parent.userData.w); if (m.hidden) mesh.scale.setScalar(0.0001); parent.add(mesh);
  }
  mesh.name = m.name;
}
// anchors for costumes and props
const anchor = (name, parent, x, y, z) => { const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, z).sub(parent.userData.w); parent.add(o); };
anchor('anchor_faceMask', rHead, 0, 1.25, 0.5); anchor('anchor_headTop', rHead, 0, 1.845, 0.12); anchor('anchor_back', rTorso, 0, 0.7, -0.212); anchor('anchor_handL', rArmL, 0.424, 0.35, 0.02); anchor('anchor_handR', rArmR, -0.424, 0.35, 0.02);

const clips = require('./clips.js')(THREE, root);
new THREE.GLTFExporter().parse(root, (buf) => {
  const out = path.join(__dirname, '..', 'chibieon.glb'); fs.writeFileSync(out, Buffer.from(buf)); console.log('wrote', out, (buf.byteLength / 1048576).toFixed(2) + ' MB', Object.values(parts).reduce((s, m) => s + m.i.length / 3, 0), 'triangles', clips.map((c) => c.name).join(' '));
}, { binary: true, animations: clips });
