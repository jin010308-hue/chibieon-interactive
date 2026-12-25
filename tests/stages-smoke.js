#!/usr/bin/env node
// Pedestal designs (stages.js) and the four-cut booth without a pedestal: sizes, clean switching, nothing saved, normal page unchanged.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..'), failures = [];
const check = (name, ok, detail = '') => { console.log((ok ? '  ✅ ' : '  ❌ ') + name + (detail ? ' — ' + detail : '')); if (!ok) failures.push(name); };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]), f = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch(), errs = [];
  const open = async (query, seed) => {
    const page = await (await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 700 } })).newPage();
    page.on('pageerror', (e) => errs.push(e.message));
    await page.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
    await page.route(/tailwindcss|cdn\.tailwind|fonts\.googleapis/, (r) => r.fulfill({ body: '', contentType: 'text/plain' }));
    if (seed) await page.addInitScript((s) => { if (!localStorage.getItem('chibion-progress-v1')) localStorage.setItem('chibion-progress-v1', s); }, seed);
    await page.goto(`http://127.0.0.1:${server.address().port}/${query}`);
    await page.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3 && window.Stages && window.FourCut, null, { timeout: 60000 });
    return page;
  };
  const test = await open('?test=1');
  const sizes = await test.evaluate(() => Stages.DESIGNS.filter((d) => d.build).map((d) => {
    Stages.set(d.id); turntableGroup.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(pedestalGroup.matrixWorld).invert(), v = new THREE.Vector3(), M = new THREE.Matrix4(); let low = 9, wide = 0, front = -9, tris = 0, calls = 0;
    Stages.S.group.traverse((o) => { if (!o.isMesh) return; calls++; const P = o.geometry.attributes.position, n = o.isInstancedMesh ? o.count : 1; tris += (o.geometry.index ? o.geometry.index.count : P.count) / 3 * n;
      if (o.material.blending === THREE.AdditiveBlending) return;
      for (let k = 0; k < n; k++) { if (o.isInstancedMesh) o.getMatrixAt(k, M); else M.identity(); M.premultiply(o.matrixWorld).premultiply(inv); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); const r = Math.hypot(v.x, v.z); low = Math.min(low, v.y); wide = Math.max(wide, r); if (r < 1.15) front = Math.max(front, v.y); } } });
    return { id: d.id, low, wide, front, tris: Math.round(tris), calls, classic: topDisc.visible };
  }));
  check('단상 디자인 8종: 바닥 높이·폭·서는 면이 같은 규칙', sizes.length === 8 && sizes.every((s) => Math.abs(s.low + 0.26) < 0.012 && s.wide < 1.56 && s.front > -0.012 && s.front < 0.05), sizes.map((s) => `${s.id} ${s.low.toFixed(3)}/${s.wide.toFixed(2)}/${s.front.toFixed(3)}`).join(' '));
  check('단상 하나는 7만 삼각형·8번 그리기 이하', sizes.every((s) => s.tris < 70000 && s.calls <= 8), sizes.map((s) => `${s.id} ${s.tris}/${s.calls}`).join(' '));
  check('새 단상이 서면 기본 단상은 숨는다', sizes.every((s) => !s.classic));
  const mem = await test.evaluate(async () => { const next = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), lap = async () => { for (const d of Stages.DESIGNS) { Stages.set(d.id); await next(); } Stages.set('classic'); await next(); return [renderer.info.memory.geometries, renderer.info.memory.textures]; }; const a = await lap(), b = await lap(); return { a, b, back: topDisc.visible && plateMesh.visible }; });
  check('바꿔도 GPU 메모리가 쌓이지 않고 기본 단상이 돌아온다', mem.b[0] <= mem.a[0] && mem.b[1] <= mem.a[1] && mem.back, JSON.stringify(mem));
  const theme = await test.evaluate(async () => { Stages.set('chip'); const a = Stages.S.group; applyColorTheme('clover', true); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return a !== Stages.S.group && Stages.S.theme === 'clover'; });
  check('카지노 칩 단상은 치비언 색을 따라간다', theme);
  const booth = await test.evaluate(async () => { const next = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), at = () => [pedestalGroup.visible, +turntableGroup.position.y.toFixed(2)]; const a = at(); FourCut.open(); await next(); const b = at(); FourCut.start(); await next(); const c = at(); FourCut.close(); await next(); return { a, b, c, d: at() }; });
  check('네 컷 사진관: 단상 없이 바닥에 서고, 나오면 돌아온다', String(booth.a) === 'true,0' && String(booth.b) === 'false,-0.27' && String(booth.c) === 'false,-0.27' && String(booth.d) === 'true,0', JSON.stringify(booth));
  const saved = JSON.stringify({ format: 'chibion-progress', version: 1, level: 12, affection: 40, activeThemeId: 'clover' });
  const live = await open('', saved), normal = await live.evaluate(() => ({ pick: !!document.getElementById('stage-pick'), id: Stages.S.id, classic: topDisc.visible, level: state.level, theme: state.activeThemeId }));
  check('일반 주소: 고르기 있음, 처음은 기본 단상, 저장 기록 유지', normal.pick && normal.id === 'classic' && normal.classic && normal.level === 12 && normal.theme === 'clover', JSON.stringify(normal));
  await live.evaluate(() => document.querySelector('[data-stage=cake]').click());
  const kept = await live.evaluate(() => JSON.parse(localStorage.getItem('chibion-progress-v1'))); await live.reload();
  await live.waitForFunction(() => window.Stages && typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
  const again = await live.evaluate(() => ({ id: Stages.S.id, on: document.querySelector('#stage-pick .on').dataset.stage, level: state.level, theme: state.activeThemeId }));
  check('고른 단상은 저장되고 다시 열어도 그대로', kept.stage === 'cake' && kept.level === 12 && again.id === 'cake' && again.on === 'cake' && again.level === 12 && again.theme === 'clover', JSON.stringify(again));
  check('페이지 오류 없음', !errs.length, errs.slice(0, 3).join(' / '));
  await browser.close(); server.close(); console.log(failures.length ? `\n❌ ${failures.length}` : '\n✅ stages'); process.exit(failures.length ? 1 : 0);
});
