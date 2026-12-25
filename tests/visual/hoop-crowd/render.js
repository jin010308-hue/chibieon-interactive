// Renders the crowd of Golden Ball Hoop: 14 Chibion looks x 3 poses (watching, cheering, shocked) from the real 3D model as alpha PNGs.
//   node tests/visual/hoop-crowd/render.js <outDir> && python3 tests/visual/hoop-crowd/atlas.py <outDir> assets/hoop/crowd.webp
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..', '..'), OUT = process.argv[2];
const { chromium } = require(path.join(ROOT, 'node_modules/playwright'));
fs.mkdirSync(OUT, { recursive: true });
// [colour theme, costume, prop]: our own designs only
const LOOKS = [['original'], ['sky'], ['blossom', 'f_berry'], ['clover', null, 'scarf'], ['original', 'f_bee'], ['cobalt', null, 'sunglasses'], ['lavender', null, 'hat'],
  ['snow', 'f_chef'], ['vip', null, 'glasses'], ['blossom'], ['sky', 'f_astro'], ['original', 'dealer'], ['clover'], ['lavender', null, 'scarf']];
const POSES = {
  watch: { face: { eyes: 'normal', mouth: 'w' }, arms: { lz: 0.25, rz: -0.25, lx: -0.7, rx: -0.7 } },
  cheer: { face: { eyes: 'happy', mouth: 'open' }, arms: { lz: -0.55, rz: 0.55, lx: -2.55, rx: -2.55 } },
  shock: { face: { eyes: 'surprised', mouth: 'open', brows: 'sad' }, arms: { lz: -0.9, rz: 0.9, lx: -1.5, rx: -1.5 } }
};
const srv = http.createServer((q, r) => {
  const p = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch(), page = await (await browser.newContext({ locale: 'ko-KR', viewport: { width: 400, height: 400 } })).newPage();
  page.on('pageerror', (e) => console.log('ERR', e.message));
  await page.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
  await page.route(/tailwindcss|fonts\.googleapis/, (r) => r.fulfill({ body: '', contentType: 'text/plain' }));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?test=1`);
  await page.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
  await page.evaluate(() => { setBackground('studio', { silent: true }); stopEmote(); state.turntableActive = false; turntableGroup.rotation.y = 0; pedestalGroup.visible = false; });
  let worn = null;
  for (const [i, [theme, costume, prop]] of LOOKS.entries()) {
    await page.evaluate(({ theme, costume, prop, worn }) => { applyColorTheme(theme, true); setCostume(null); if (worn && accEquipped[worn[0]] === worn[1]) equipAccessory(worn[1]); setCostume(costume || null); if (prop) equipAccessory(prop); }, { theme, costume, prop, worn });
    worn = await page.evaluate((prop) => { const s = Object.keys(accEquipped).find((k) => accEquipped[k] === prop); return prop && s ? [s, prop] : null; }, prop);
    if (prop && !worn) console.log('prop not worn:', prop);
    for (const [name, pose] of Object.entries(POSES)) {
      await page.evaluate((o) => { state.blinkTimer = 99; csEmote({ id: 'crowd', duration: 99, face: o.face, pose(p) { p.arms = o.arms; } }); }, pose);
      await page.waitForTimeout(700);
      const url = await page.evaluate(() => {
        scene.updateMatrixWorld(true);
        const chain = new Set(); for (let o = characterRoot; o; o = o.parent) chain.add(o);
        const hid = []; for (const o of chain) if (o !== characterRoot) o.children.forEach((c) => { if (!chain.has(c) && !c.isLight && c.visible) { hid.push(c); c.visible = false; } });
        const c = new THREE.Vector3(); headModelGroup.localToWorld(c.set(0, 0.12, 0.2));
        const cam = new THREE.PerspectiveCamera(20, 1, 0.01, 100); cam.position.set(c.x, c.y + 0.1, c.z + 7); cam.lookAt(c);
        const bg = scene.background; scene.background = null; renderer.setClearColor(0, 0); renderer.setSize(400, 400, false); renderer.render(scene, cam);
        const u = renderer.domElement.toDataURL('image/png'); scene.background = bg; hid.forEach((x) => { x.visible = true; }); return u;
      });
      fs.writeFileSync(path.join(OUT, `${String(i).padStart(2, '0')}-${name}.png`), Buffer.from(url.split(',')[1], 'base64'));
    }
  }
  await browser.close(); srv.close();
});
