// Shared look (light, renderer settings) for the viewer page and the headless check renders. three.js r128 globals.
(function () {
  'use strict';
  // Soft studio: big warm dome, brighter from above-front, warm floor bounce. Built in code, so no HDR file is needed.
  function makeEnvironment(renderer) {
    const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 48, 32), c = [], p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 10, z = p.getZ(i) / 10, x = p.getX(i) / 10, up = Math.max(0, y), dn = Math.max(0, -y), key = Math.pow(Math.max(0, (x * -0.25 + y * 0.8 + z * 0.55)), 3);
      const k = 0.86 + 0.07 * up - 0.13 * dn + 0.22 * key - 0.3 * Math.max(0, -z); c.push(k, k * (0.975 - 0.05 * dn), k * (0.93 - 0.2 * dn));
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, toneMapped: false })));
    const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, 0.02).texture; pm.dispose(); return t;
  }
  function setup(renderer, scene) {
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.NoToneMapping;
        scene.environment = makeEnvironment(renderer);
    const key = new THREE.DirectionalLight(0xfff6e6, 0.2); key.position.set(-1.1, 3.6, 3.0);
    const rig = new THREE.Group(); rig.add(key, key.target); key.target.position.set(0, 0.95, 0); scene.add(rig);
    return { key, rig };
  }
  function prepare(root) { root.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; } }); }
  window.ChibieonLook = { setup, prepare, makeEnvironment };
})();
