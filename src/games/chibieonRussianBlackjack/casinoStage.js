/* What Russian Blackjack and Point Battle share around the table (casinoTable.js): renderer, lights, the dealer's body language
   and the clean-up. Each game keeps its own rules, cards and layout. */
(function (root) {
  'use strict';

  function open(THREE, host, options) {
    const width = Math.max(1, host.clientWidth || host.parentElement.clientWidth), height = Math.max(1, host.clientHeight || host.parentElement.clientHeight);
    const scene = new THREE.Scene();
    scene.environment = options.environment || null;
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 45);
    camera.position.fromArray(options.eye); camera.lookAt(options.look[0], options.look[1], options.look[2]);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    if (root.ChibiDevice) root.ChibiDevice.guardCanvas(renderer.domElement, function () {}); // the reload saves by itself
    renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height, false);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false; // the dealer only sways: a new shadow every 6th frame looks the same
    host.replaceChildren(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xfff1d2, 0x10261e, 1.35));
    const key = new THREE.DirectionalLight(0xffedc3, 2.25);
    key.position.set(-2.2, 7.2, 2.6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -4.6, right: 4.6, top: 4.6, bottom: -4.6, near: 1, far: 16 });
    key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 5;
    scene.add(key);
    const fill = new THREE.DirectionalLight(0x9fcaff, 0.72);
    fill.position.set(3.4, 2.8, 0.2);
    scene.add(fill);
    const rim = new THREE.PointLight(0xffc85a, 1.05, 10);
    rim.position.set(0, 3.2, -3.4);
    scene.add(rim);
    const warm = new THREE.PointLight(0x42d7a1, 0.55, 9);
    warm.position.set(-3.8, 2.8, 2.4);
    scene.add(warm);
    return { scene, camera, renderer };
  }

  const FACES = {
    idle: ['normal', 'w', 'normal'],
    peek: ['normal', 'w', 'sad'],
    deal: ['normal', 'w', 'normal'],
    watch: ['normal', 'w', 'normal'],
    tease: ['happy', 'smile', 'angry'],
    fluster: ['surprised', 'open', 'sad'],
    cheer: ['happy', 'smile', 'normal'],
    disappointed: ['closed', 'frown', 'sad'],
    thinking: ['normal', 'w', 'sad']
  };
  function face(clone, mood) {
    if (!clone || !clone.setFace) return;
    const f = FACES[mood] || FACES.idle;
    clone.setFace(f[0], f[1], f[2]);
  }

  // `motion` = { mood, moodTime, focus, focusTime, dealPulse, look }: the game writes it, update() plays it. look = head turn in radians.
  function dealer(THREE, clone, motion, y) {
    const body = clone.root, head = clone.head;
    body.position.set(0, y, -2.2);
    body.scale.setScalar(0.94);
    body.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    let headSpan = null, look = 0;
    if (head) {
      body.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(head), z = (box.min.z + box.max.z) / 2;
      headSpan = { top: new THREE.Vector3(0, box.max.y, z), bottom: new THREE.Vector3(0, box.min.y, z) };
    }
    const sweat = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 10), new THREE.MeshStandardMaterial({
      color: '#83dcff', emissive: '#2b89c4', emissiveIntensity: 0.32, roughness: 0.22
    }));
    sweat.name = 'rbj-dealer-sweat';
    sweat.scale.set(0.68, 1.35, 0.42);
    sweat.position.set(0.48, 0.34, 0.17);
    sweat.visible = false;
    if (head) head.add(sweat);
    const base = { left: clone.leftArm ? clone.leftArm.rotation.clone() : null, right: clone.rightArm ? clone.rightArm.rotation.clone() : null };

    function update(dt, t) {
      body.position.y = y + Math.sin(t * 2.0) * 0.018;
      body.rotation.y = Math.sin(t * 0.64) * 0.035;
      body.rotation.z = Math.sin(t * 1.3) * 0.012;
      look += ((motion.look || 0) - look) * (1 - Math.exp(-7 * dt));
      if (head) {
        const peek = motion.mood === 'peek' && motion.moodTime > 0 ? Math.sin((1 - motion.moodTime / 1.05) * Math.PI) : 0;
        head.rotation.x = Math.sin(t * 1.8) * 0.022 + (motion.focus === 'chips' ? 0.035 : -0.008) + peek * 0.085;
        head.rotation.y = Math.sin(t * 0.75) * 0.045 + (motion.focus === 'player' ? -0.02 : 0.025) + peek * 0.035 + look;
      }
      if (motion.moodTime > 0) motion.moodTime = Math.max(0, motion.moodTime - dt);
      if (motion.focusTime > 0) motion.focusTime = Math.max(0, motion.focusTime - dt);
      if (motion.dealPulse > 0) {
        motion.dealPulse = Math.max(0, motion.dealPulse - dt);
        body.rotation.x = Math.sin(motion.dealPulse * 18) * 0.045;
      } else body.rotation.x = 0;

      // A small forward reach on each deal, then relaxed hands resting behind the rail.
      const reach = motion.dealPulse > 0 ? Math.sin(Math.min(1, motion.dealPulse / 0.7) * Math.PI) : 0;
      if (base.left) { clone.leftArm.rotation.x = base.left.x - reach * 0.42; clone.leftArm.rotation.z = base.left.z + reach * 0.08; }
      if (base.right) { clone.rightArm.rotation.x = base.right.x - reach * 0.42; clone.rightArm.rotation.z = base.right.z - reach * 0.08; }
      const tense = motion.mood === 'fluster' || motion.mood === 'tease' || motion.mood === 'thinking';
      sweat.visible = tense && motion.moodTime > 0;
      sweat.position.y = 0.34 + Math.sin(t * 5.4) * 0.035;
      sweat.position.x = 0.48 + Math.sin(t * 3.1) * 0.025;
    }
    return { headSpan, update, dispose() { sweat.geometry.dispose(); sweat.material.dispose(); } };
  }

  // Frees everything below `group` once. Never call it on the dealer: its meshes share geometry with the live Chibion.
  function dispose(group) {
    const done = new Set();
    const free = (thing) => { if (thing && !done.has(thing)) { done.add(thing); thing.dispose(); } };
    group.traverse((object) => {
      free(object.geometry);
      [].concat(object.material || []).forEach((material) => {
        ['map', 'bumpMap', 'alphaMap', 'roughnessMap', 'normalMap', 'metalnessMap', 'emissiveMap'].forEach((key) => free(material[key]));
        free(material);
      });
    });
  }

  root.ChibieonCasinoStage = Object.freeze({ open, face, dealer, dispose });
})(window);
