// 눈으로 확인하는 렌더 도구 (회귀 검사 아님 — 바꾼 부분을 사람/AI가 이미지로 보고 판단할 때 쓴다).
// 헤드리스 Chromium으로 index.html(?test=1)을 열고 장면을 원하는 카메라로 렌더해 JPEG로 저장한다.
//
//   node tests/visual/render.js angles   <outPrefix> [--costume id|-] [--texture clay|brick|fur|glass|jelly|holo]
//                                         [--views front,q34,q34L,side,sideR,back,top,low,hi] [--dist 2.6] [--target body|head|face|full|torso] (body = 모자 높이, full = 전신, torso = 몸통)
//                                         [--face happy:open] (눈:입 — setFace, 예: happy:open → 웃는 입 smile) [--skin classic|crochet] [--wings]
//   node tests/visual/render.js match    <out.jpg> [--texture t]   사용자 확대 사진(앞머리)과 같은 범위를 정면 직교로
//   node tests/visual/render.js heads    <outPrefix>               머리에 쓰는 코스튬·소품 전부 × 정면/3/4/옆
//   node tests/visual/render.js portrait <out.jpg>                 사원증 초상화(drawBadgePortrait) 3가지 크기
//   node tests/visual/render.js costumes <outPrefix> [--texture t]  코스튬 전부 × 정면/3/4(전신) — 몸·팔에 맞는지
//   node tests/visual/render.js lego-bangs                         레고: 앞머리 밑 얼굴 브릭 수(0이어야 함)·앞머리 정점 수
//
// three.js는 node_modules 로컬 사본, Tailwind·폰트 CDN은 막는다(테스트와 같음). 페이지 JS 오류가 있으면 출력하고 exit 1.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..', '..');
const [cmd, out, ...rest] = process.argv.slice(2);
const opt = {};
for (let i = 0; i < rest.length;) {
  const key = rest[i].replace(/^--/, ''), next = rest[i + 1];
  if (next === undefined || next.startsWith('--')) { opt[key] = true; i++; }
  else { opt[key] = next; i += 2; }
}
if (!cmd) { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(0, 12).join('\n')); process.exit(0); }

const VIEWS = { front: [0, 0.15], q34: [0.7, 0.35], q34L: [-0.6, 0.3], side: [Math.PI / 2, 0.15], sideR: [1.45, 0.1], sideL: [-Math.PI / 2, 0.05],
  back: [Math.PI, 0.15], top: [0.3, 0.9], hi: [0, 0.7], low: [0.25, -0.25] };
const save = (file, url) => fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));

const srv = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]); const f = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript; charset=utf-8' : 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch(); const errs = [];
  const page = await (await browser.newContext({ viewport: { width: 600, height: 600 }, deviceScaleFactor: 1 })).newPage();
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errs.push(`console: ${msg.text()}`); });
  await page.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
  await page.route(/tailwindcss|cdn\.tailwind|fonts\.googleapis/, (r) => r.fulfill({ body: '', contentType: 'text/plain' }));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?test=1`);
  await page.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 30000 });
  await page.evaluate(({ c, t, f, s, w }) => {
    setBackground('studio', { silent: true }); stopEmote();
    setCostume(c && c !== '-' ? c : null); if (t) setTexture(t, { silent: true });
    if (s) setSkin(s, { silent: true });
    if (w) { state.unlockedAccessories = true; equipAccessory('wings'); }
    if (f) { const [eyes, mouth] = f.split(':'); setFace({ eyes, mouth }, 9999); }
  }, { c: opt.costume, t: opt.texture, f: opt.face, s: opt.skin, w: !!opt.wings });
  await page.waitForTimeout(1200);

  if (cmd === 'angles') {
    const names = (opt.views || 'front,q34,side,back').split(',');
    for (const name of names) {
      const url = await page.evaluate(({ v, dist, target }) => {
        scene.updateMatrixWorld(true);
        const c = new THREE.Vector3(); headModelGroup.localToWorld(target === 'head' ? c.set(0, 0.42, 0.25) : target === 'face' ? c.set(0, 0.02, 0.3) : target === 'full' ? c.set(0, -0.72, 0.05) : target === 'torso' ? c.set(0, -1.18, 0.05) : c.set(0, 0.85, 0));
        const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 100), [th, el] = v;
        cam.position.set(c.x + dist * Math.cos(el) * Math.sin(th), c.y + dist * Math.sin(el), c.z + dist * Math.cos(el) * Math.cos(th));
        cam.lookAt(c); renderer.setSize(600, 600, false); renderer.render(scene, cam);
        return renderer.domElement.toDataURL('image/jpeg', 0.92);
      }, { v: VIEWS[name], dist: Number(opt.dist || (opt.target === 'head' ? 1.3 : opt.target === 'face' ? 2.0 : opt.target === 'full' ? 4.6 : opt.target === 'torso' ? 2.6 : 2.6)), target: opt.target || 'body' });
      save(`${out}-${name}.jpg`, url);
    }
  } else if (cmd === 'match') {
    // 사용자 확대 사진(2026-12-15, 앞머리 + 위쪽 칩 포인트)과 같은 머리 좌표 범위: x −0.330~0.429, y 0.088~0.834
    const url = await page.evaluate(() => {
      scene.updateMatrixWorld(true);
      const cam = new THREE.OrthographicCamera(-0.330, 0.429, 0.834, 0.088, 0.01, 10), m = headModelGroup.matrixWorld;
      cam.position.copy(new THREE.Vector3(0, 0, 3).applyMatrix4(m));
      cam.quaternion.setFromRotationMatrix(new THREE.Matrix4().extractRotation(m)); cam.updateMatrixWorld(true);
      renderer.setSize(1016, 998, false); renderer.render(scene, cam);
      return renderer.domElement.toDataURL('image/jpeg', 0.92);
    });
    save(out, url);
  } else if (cmd === 'heads') {
    const items = await page.evaluate(() => {
      const cos = COSTUMES.filter((d) => { buildCostume(d); return d.slotGroups.some((g) => g.slot === 'head') || d.hideBangs; }).map((d) => ({ kind: 'cos', id: d.id }));
      return cos.concat(ACCESSORIES.filter((d) => d.slot === 'head').map((d) => ({ kind: 'acc', id: d.id })));
    });
    const list = [];
    for (const it of items) {
      const r = await page.evaluate(async (it) => {
        stopEmote(); setCostume(null); if (accEquipped.head) equipAccessory(accEquipped.head);
        if (it.kind === 'cos') setCostume(it.id); else { state.unlockedAccessories = true; equipAccessory(it.id); }
        await new Promise((res) => setTimeout(res, 500)); scene.updateMatrixWorld(true);
        const shots = [];
        for (const [th, el] of [[0, 0.1], [0.8, 0.3], [1.57, 0.05]]) {
          const c = new THREE.Vector3(); headModelGroup.localToWorld(c.set(0, 0.45, 0.2));
          const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 100), d = 3.6;
          cam.position.set(c.x + d * Math.cos(el) * Math.sin(th), c.y + d * Math.sin(el), c.z + d * Math.cos(el) * Math.cos(th)); cam.lookAt(c);
          renderer.setSize(400, 400, false); renderer.render(scene, cam); shots.push(renderer.domElement.toDataURL('image/jpeg', 0.85));
        }
        return { bangsVisible: bangsMesh.visible, shots };
      }, it);
      r.shots.forEach((u, i) => save(`${out}-${it.id}-${i}.jpg`, u));
      list.push({ id: it.id, kind: it.kind, bangsVisible: r.bangsVisible });
    }
    fs.writeFileSync(`${out}-list.json`, JSON.stringify(list, null, 1));
    console.log(list.map((x) => `${x.id}${x.bangsVisible ? '' : '(앞머리 숨김)'}`).join(', '));
  } else if (cmd === 'costumes') {
    const ids = await page.evaluate(() => COSTUMES.map((d) => d.id));
    for (const id of ids) {
      const shots = await page.evaluate(async (id) => {
        stopEmote(); setCostume(id); await new Promise((res) => setTimeout(res, 450)); scene.updateMatrixWorld(true);
        const out = [];
        for (const [th, el] of [[0, 0.12], [0.75, 0.25]]) {
          const c = new THREE.Vector3(); headModelGroup.localToWorld(c.set(0, -0.72, 0.05));
          const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 100), d = 4.4;
          cam.position.set(c.x + d * Math.cos(el) * Math.sin(th), c.y + d * Math.sin(el), c.z + d * Math.cos(el) * Math.cos(th)); cam.lookAt(c);
          renderer.setSize(360, 360, false); renderer.render(scene, cam); out.push(renderer.domElement.toDataURL('image/jpeg', 0.85));
        }
        return out;
      }, id);
      shots.forEach((u, i) => save(`${out}-${id}-${i}.jpg`, u));
    }
    fs.writeFileSync(`${out}-list.json`, JSON.stringify(ids));
    console.log(ids.length, '코스튬');
  } else if (cmd === 'portrait') {
    const url = await page.evaluate(() => {
      const c = document.createElement('canvas'); c.width = 520; c.height = 260; const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, 520, 260);
      drawBadgePortrait(x, 130, 130, 112); drawBadgePortrait(x, 330, 130, 50); drawBadgePortrait(x, 450, 130, 40);
      return c.toDataURL('image/jpeg', 0.95);
    });
    save(out, url);
  } else if (cmd === 'lego-bangs') {
    const r = await page.evaluate(async () => {
      setTexture('brick', { silent: true }); await new Promise((res) => setTimeout(res, 300));
      const f = TEXTURE.bricks.find((b) => b.isFace), m = new THREE.Matrix4(), p = new THREE.Vector3(); let under = 0;
      for (let i = 0; i < f.inst.count; i++) { f.inst.getMatrixAt(i, m); p.setFromMatrixPosition(m); if (bangsSdf(p.x, p.y, p.z) < 0.03) under++; }
      return { underBangs: under, faceBricks: f.inst.count, bangsVerts: bangsGeo.attributes.position.count };
    });
    console.log(JSON.stringify(r));
    if (r.underBangs) errs.push(`앞머리 밑 얼굴 브릭 ${r.underBangs}개`);
  } else {
    errs.push(`알 수 없는 명령: ${cmd}`);
  }
  console.log(errs.length ? `❌ ${errs.join(' / ')}` : '✅ 페이지 오류 없음');
  await browser.close(); srv.close(); process.exit(errs.length ? 1 : 0);
});
