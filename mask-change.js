// 변검 (face change): a silk cloth that sweeps across the face while one mask becomes another of the same family
// (user 12-25: "같은 카테고리의 가면 내에서 종류를 바꿀 때는 변검하는 느낌"). Own drawings: no copied costume pattern.
//   MaskVeil.show(parent, family, dir, depth)  puts the cloth in front of the head; dir = 1 / -1 is the side it comes from
//   MaskVeil.set(cover, reveal)                0 → 1 each: the leading edge crosses the face, then the trailing edge follows
(function () {
  const COLS = 36, ROWS = 14, TOP = 1.42, BOTTOM = -1.1, SIDE = 1.3; // head units: every crown and beard of the 24 masks
  const STYLES = {
    peking: { base: '#b5121b', fold: '#7d0a12', draw(c, w, h) { // red silk, gold cloud scrolls and hem
      c.strokeStyle = '#e8bb4d'; c.lineWidth = 5;
      for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) {
        const px = (x + (y % 2) * 0.5) * w / 5.5, py = (y + 0.6) * h / 5.4;
        c.beginPath(); for (let a = 0; a < 9; a += 0.3) { const r = 3 + a * 2.6; c.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r * 0.8); } c.stroke();
        c.beginPath(); c.moveTo(px - 44, py + 24); c.quadraticCurveTo(px, py + 38, px + 48, py + 20); c.stroke();
      }
      c.fillStyle = '#e8bb4d'; c.fillRect(0, 0, w, 14); c.fillRect(0, h - 26, w, 26); c.fillRect(0, 0, 18, h); c.fillRect(w - 18, 0, 18, h);
    } },
    bongsan: { base: '#fbf7ec', fold: '#d9d0bd', draw(c, w, h) { // white 한삼 sleeve with five-colour stripes at its ends
      ['#c8252c', '#f0b429', '#1f7a4d', '#2455a4', '#fbf7ec'].forEach((v, i) => { c.fillStyle = v; c.fillRect(i * 20, 0, 20, h); c.fillRect(w - (i + 1) * 20, 0, 20, h); });
    } },
    kabuki: { base: '#27306b', fold: '#161c45', draw(c, w, h) { // indigo cloth, scale waves in white
      c.strokeStyle = 'rgba(255,255,255,.82)'; c.lineWidth = 3;
      for (let y = 0; y < 13; y++) for (let x = -1; x < 10; x++) { const px = (x + (y % 2) * 0.5) * 58, py = y * 42 + 40;
        [28, 19, 10].forEach((r) => { c.beginPath(); c.arc(px, py, r, Math.PI, 0); c.stroke(); }); }
      c.fillStyle = '#c8252c'; c.fillRect(0, h - 30, w, 30); c.fillRect(0, 0, 16, h); c.fillRect(w - 16, 0, 16, h);
    } }
  };
  const mats = {};
  let mesh = null, dir = 1, depth = 1;
  function material(key) {
    if (mats[key]) return mats[key];
    const st = STYLES[key] || STYLES.peking, cv = document.createElement('canvas'); cv.width = cv.height = 512;
    const c = cv.getContext('2d'); c.fillStyle = st.base; c.fillRect(0, 0, 512, 512); st.draw(c, 512, 512);
    const g = c.createLinearGradient(0, 0, 512, 0); // soft fold shadows
    for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, i % 2 ? st.fold + '66' : st.fold + '00');
    c.fillStyle = g; c.fillRect(0, 0, 512, 512);
    const map = new THREE.CanvasTexture(cv); map.encoding = THREE.sRGBEncoding;
    return (mats[key] = new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.42, metalness: 0.05, envMapIntensity: 0.6 }));
  }
  function show(parent, key, side, reach) {
    if (!mesh) {
      mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, COLS, ROWS), null);
      mesh.name = 'mask-veil'; mesh.frustumCulled = false; mesh.raycast = () => {}; // never catches a tap meant for the face
    }
    mesh.material = material(key); dir = side; depth = reach;
    parent.add(mesh); mesh.visible = true; set(0, 0);
  }
  function set(cover, reveal) {
    if (!mesh) return;
    const p = mesh.geometry.attributes.position, span = SIDE * 2 + 0.5;
    // flicked out of a hand at chest height and gathered back into one: narrow at both ends of the sweep, full while it covers
    const tall = (0.35 + 0.65 * Math.min(1, cover * 1.8)) * (1 - 0.85 * Math.max(0, reveal - 0.35) / 0.65), hand = -0.35;
    for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= COLS; i++) {
      const u = i / COLS, v = j / ROWS;
      // both edges lean, so the cloth is drawn across the face and not wiped like a shutter
      const lean = 0.5 * v, lead = Math.min(SIDE * 2, Math.max(0, cover * span - lean)), trail = Math.min(SIDE * 2, Math.max(0, reveal * span - 0.5 + lean));
      const a = SIDE - (trail + Math.max(0, lead - trail) * u), wide = Math.max(0, lead - trail) / (SIDE * 2);
      const wave = Math.sin(u * 19 + v * 2.4 + (cover + reveal) * 5) * 0.035 * wide + Math.sin(u * 7 - v * 3) * 0.03;
      const flare = 1 + 0.12 * v + wave;
      p.setXYZ(j * (COLS + 1) + i, dir * 1.12 * Math.sin(a) * flare, hand + (TOP + (BOTTOM - TOP) * v + 0.05 * Math.sin(u * 11 + cover * 6) * v - hand) * tall, 0.1 + depth * Math.cos(a) * flare);
    }
    p.needsUpdate = true; mesh.geometry.computeVertexNormals();
  }
  function hide() { if (mesh) { mesh.visible = false; if (mesh.parent) mesh.parent.remove(mesh); } }
  window.MaskVeil = { show, set, hide, get visible() { return !!mesh && mesh.visible && !!mesh.parent; } };
})();
