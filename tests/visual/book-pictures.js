// Pictures of the collection book (collection-book.js): every costume, prop, mask and snack as assets/book/<id>.webp, drawn from
// the real models with a transparent ground, so that one file gives the colour picture and (as a CSS filter) the silhouette.
//
//   node tests/visual/book-pictures.js            draws the missing ones (run it after adding a costume, prop, mask or snack)
//   node tests/visual/book-pictures.js id id …    draws these again (after a model changed)
//   node tests/visual/book-pictures.js --all      draws everything again (about 5 minutes)
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), OUT = path.join(ROOT, 'assets', 'book'), args = process.argv.slice(2);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css' };

const srv = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]), f = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(0, '127.0.0.1', async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(), page = await (await browser.newContext({ locale: 'ko-KR', viewport: { width: 500, height: 500 } })).newPage(), errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
  await page.route(/tailwindcss|fonts\.googleapis/, (r) => r.fulfill({ body: '', contentType: 'text/plain' }));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?test=1`);
  await page.waitForFunction(() => typeof SnackTime !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
  const all = await page.evaluate(() => {
    setBackground('studio', { silent: true }); stopEmote(); setCostume(null); updateBackground();
    ['touch', 'emote'].forEach((id) => MENU_PANELS[id].close());
    // One picture: `root` alone in a plain scene with the app's own light, seen from `view`, cropped to what is visible.
    window.bookShot = (root, [turn, tilt], floor) => {
      const BIG = 1024, SIZE = 256, PAD = 10, sc = new THREE.Scene(), home = root.parent, at = home.children.indexOf(root);
      const key = new THREE.DirectionalLight(0xffffff, 0.95), fill = new THREE.DirectionalLight(0xfff1ff, 0.4);
      sc.environment = scene.environment; sc.add(root, key, fill, new THREE.HemisphereLight(0xffffff, 0xd9d2f5, 0.55)); sc.updateMatrixWorld(true);
      const box = new THREE.Box3(), b = new THREE.Box3();
      sc.traverseVisible((o) => { if ((o.isMesh || o.isSprite) && o.geometry) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); if (b.min.x > -50 && b.max.x < 50) box.union(b); } });
      const c = box.getCenter(new THREE.Vector3()), r = Math.max(0.05, box.getSize(new THREE.Vector3()).length() / 2), d = r / Math.sin(0.2);
      const cam = new THREE.PerspectiveCamera(23, 1, d * 0.05, d * 4), dir = new THREE.Vector3(Math.cos(tilt) * Math.sin(turn), Math.sin(tilt), Math.cos(tilt) * Math.cos(turn));
      cam.position.copy(c).addScaledVector(dir, d); cam.lookAt(c); key.position.copy(c).add(new THREE.Vector3(-1, 2, 3)); key.target.position.copy(c); fill.position.copy(c).add(new THREE.Vector3(2, 0.5, 1)); fill.target.position.copy(c); sc.add(key.target, fill.target);
      const rt = new THREE.WebGLRenderTarget(BIG, BIG, { encoding: THREE.sRGBEncoding }), px = new Uint8Array(BIG * BIG * 4), old = renderer.getClearColor(new THREE.Color()).clone(), al = renderer.getClearAlpha(), sh = renderer.shadowMap.enabled;
      renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam); renderer.readRenderTargetPixels(rt, 0, 0, BIG, BIG, px);
      renderer.setRenderTarget(null); renderer.setClearColor(old, al); rt.dispose(); home.add(root); home.children.splice(home.children.indexOf(root), 1); home.children.splice(at, 0, root);
      let x0 = BIG, x1 = 0, y0 = BIG, y1 = 0;
      for (let i = 0; i < px.length; i += 4) { const a = px[i + 3]; if (!a) continue; if (a < 255) for (let k = 0; k < 3; k++) px[i + k] = Math.min(255, px[i + k] * 255 / a); if (a > 24) { const p = i / 4, x = p % BIG, y = BIG - 1 - (p / BIG | 0); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
      const w = x1 - x0 + 1, h = y1 - y0 + 1, k = (SIZE - PAD * 2) / Math.max(w, h), src = pixelsToCanvas(px, BIG, BIG), out = document.createElement('canvas'); out.width = out.height = SIZE;
      const g = out.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, x0, y0, w, h, (SIZE - w * k) / 2, floor ? SIZE - PAD - h * k : (SIZE - h * k) / 2, w * k, h * k);
      return w < 4 ? null : out.toDataURL('image/webp', 0.86);
    };
    return [...COSTUMES.map((d) => ['cos', d.id]), ...ACCESSORIES.map((d) => ['acc', d.id]), ...SnackTime.SNACKS.map((s) => ['snack', s.id])];
  });
  const named = args.filter((a) => !a.startsWith('--')), file = (id) => path.join(OUT, `${id}.webp`);
  const todo = all.filter(([, id]) => (named.length ? named.includes(id) : args.includes('--all') || !fs.existsSync(file(id))));
  let bytes = 0;
  for (const [kind, id] of todo) {
    const url = await page.evaluate(async ([kind, id]) => {
      const ANGLES = { p_key: [2.7, 0.2] }; // worn on the back
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      if (kind === 'cos') {
        setCostume(id); stopEmote(); await wait(700); renderer.setAnimationLoop(null);
        const hid = [pedestalGroup, propWall, id === 'secret_genie' && cosFloor].filter((o) => o && o.visible); hid.forEach((o) => { o.visible = false; });
        const turn = turntableGroup.rotation.y; turntableGroup.rotation.y = 0; const u = bookShot(turntableGroup, [0.32, 0.14], true); turntableGroup.rotation.y = turn;
        hid.forEach((o) => { o.visible = true; }); renderer.setAnimationLoop(animate); return u;
      }
      if (COS.active) setCostume(null);
      if (kind === 'snack') { const m = SnackTime.build(id); if (!m.parent) scene.add(m); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.setScalar(1); m.visible = true; SnackTime.whole(m); return bookShot(m, [0.3, 0.1]); }
      const def = ACC_BY_ID[id]; if (accEquipped[def.slot] !== id) equipAccessory(id); stopEmote();
      await wait(def.mask ? 2600 : 600); renderer.setAnimationLoop(null); def.group.visible = true;
      turntableGroup.updateMatrixWorld(true); // held things keep the angle they have in the hand: a fan drawn in its own axes stood edge-on
      const held = def.mount === 'arm', was = def.group.quaternion.clone(); if (held) def.group.quaternion.copy(turntableGroup.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(def.group.getWorldQuaternion(new THREE.Quaternion())));
      const u = bookShot(def.group, def.mask ? [0.12, 0.02] : held ? [0.2, 0.1] : ANGLES[id] || [0.42, 0.2]); def.group.quaternion.copy(was); renderer.setAnimationLoop(animate); if (accEquipped[def.slot] === id) equipAccessory(id); return u;
    }, [kind, id]);
    if (!url) { console.log(`❌ ${id}: empty picture`); process.exitCode = 1; continue; }
    const data = Buffer.from(url.split(',')[1], 'base64'); bytes += data.length; fs.writeFileSync(file(id), data);
  }
  console.log(`${todo.length} pictures, ${Math.round(bytes / 1024)} KB`); if (errs.length) { console.log(errs.slice(0, 5)); process.exitCode = 1; }
  await browser.close(); srv.close();
});
