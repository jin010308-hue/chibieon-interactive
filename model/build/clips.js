// Animations and expressions stored in the GLB. Loops: idle 2 s, blink 3.6 s. One-shots: wave, jump 1.1 s, bow 30 deg.
// face_* clips swap eye/mouth parts by scale (glTF cannot animate visibility); play one of them alone or on top of a body clip.
module.exports = function (THREE, root) {
  const deg = Math.PI / 180, find = (n) => root.getObjectByName(n), clips = [], DEF = THREE.InterpolateSmooth;
  const rot = (n, times, eul) => { const q = find(n).quaternion, v = []; for (const e of eul) v.push(...q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(e[0] * deg, e[1] * deg, e[2] * deg))).toArray()); return new THREE.QuaternionKeyframeTrack(n + '.quaternion', times, v); };
  const pos = (n, times, off) => { const p = find(n).position; return new THREE.VectorKeyframeTrack(n + '.position', times, off.flatMap((o) => [p.x + o[0], p.y + o[1], p.z + o[2]])); };
  const scl = (n, times, s, mode) => new THREE.VectorKeyframeTrack(n + '.scale', times, s.flat(), mode);
  const add = (name, dur, tracks) => clips.push(new THREE.AnimationClip(name, dur, tracks));
  const wave = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)), ts = (n, d) => wave(n, (t) => t * d), S = (t) => Math.sin(t * 2 * Math.PI);

  add('idle', 2, [pos('rig_torso', ts(16, 2), wave(16, (t) => [0, 0.007 * (1 - Math.cos(t * 2 * Math.PI)), 0])), rot('rig_head', ts(16, 2), wave(16, (t) => [0, 0, 2 * S(t)])), rot('rig_armL', ts(16, 2), wave(16, (t) => [0, 0, 2.5 * (1 - Math.cos(t * 2 * Math.PI)) / 2])), rot('rig_armR', ts(16, 2), wave(16, (t) => [0, 0, -2.5 * (1 - Math.cos(t * 2 * Math.PI)) / 2])), rot('rig_tail', ts(16, 2), wave(16, (t) => [0, 9 * S(t), 0]))]);
  // The chip is wider than the shoulders, so the hand goes out to the side and forward, never up through the chip.
  const wt = [0, 0.35, 0.6, 0.85, 1.1, 1.35, 1.6, 1.95], wz = [0, 78, 58, 82, 58, 82, 62, 0], wx = [0, -34, -34, -34, -34, -34, -34, 0];
  add('wave', 1.95, [rot('rig_armL', wt, wz.map((z, i) => [wx[i], 0, z])), rot('rig_head', [0, 0.4, 1.55, 1.95], [[0, 0, 0], [0, 0, -5], [0, 0, -5], [0, 0, 0]])]);
  add('jump', 1.1, [pos('rig_root', [0, 0.18, 0.5, 0.82, 0.95, 1.1], [[0, 0, 0], [0, 0, 0], [0, 0.32, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]), scl('rig_root', [0, 0.18, 0.34, 0.6, 0.82, 0.94, 1.1], [[1, 1, 1], [1.05, 0.91, 1.05], [0.97, 1.05, 0.97], [1, 1, 1], [1.02, 0.97, 1.02], [1.05, 0.92, 1.05], [1, 1, 1]]), rot('rig_armL', [0, 0.18, 0.5, 0.85, 1.1], [[0, 0, 0], [0, 0, 4], [-15, 0, 42], [0, 0, 8], [0, 0, 0]]), rot('rig_armR', [0, 0.18, 0.5, 0.85, 1.1], [[0, 0, 0], [0, 0, -4], [-15, 0, -42], [0, 0, -8], [0, 0, 0]])]);
  add('bow', 1.8, [rot('rig_torso', [0, 0.55, 1.15, 1.8], [[0, 0, 0], [24, 0, 0], [24, 0, 0], [0, 0, 0]]), rot('rig_head', [0, 0.55, 1.15, 1.8], [[0, 0, 0], [6, 0, 0], [6, 0, 0], [0, 0, 0]])]);
  const one = [1, 1, 1], shut = [1.08, 0.08, 1];
  add('blink', 3.6, ['eyeL', 'eyeR'].map((n) => scl(n, [0, 3.36, 3.44, 3.5, 3.6], [one, one, shut, shut, one])));

  const off = [1e-4, 1e-4, 1e-4], PARTS = ['eyeL', 'eyeR', 'eyeHappyL', 'eyeHappyR', 'eyeSleepyL', 'eyeSleepyR', 'mouth', 'mouthO'];
  const face = (name, on) => add('face_' + name, 0.1, PARTS.map((n) => scl(n, [0, 0.1], [on[n] || off, on[n] || off], THREE.InterpolateDiscrete)));
  face('default', { eyeL: one, eyeR: one, mouth: one }); face('happy', { eyeHappyL: one, eyeHappyR: one, mouth: one });
  face('wink', { eyeL: one, eyeHappyR: one, mouth: one }); face('sleepy', { eyeSleepyL: one, eyeSleepyR: one, mouth: one });
  face('surprised', { eyeL: [1.45, 1.45, 1.1], eyeR: [1.45, 1.45, 1.1], mouthO: one });
  return clips;
};
