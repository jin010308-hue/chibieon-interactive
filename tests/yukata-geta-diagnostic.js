#!/usr/bin/env node
// Diagnose yukata/geta placement in characterRoot local space and capture a real shoe close-up.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-results', 'yukata-diagnostic');
fs.mkdirSync(OUT, { recursive: true });
const srv = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript; charset=utf-8' : 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await (await browser.newContext({ locale: 'ko-KR', viewport: { width: 700, height: 700 }, deviceScaleFactor: 1 })).newPage();
    const errors = [];
  const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  // collar = two real cloth bands, left over right; seigaiha arcs are drawn y-up (the first version hung upside down)
  const collarArtworkValid = src.includes("'collar_under', 'collar'") && src.includes("'collar_over', 'collar'");
  const patternArtworkValid = src.includes('ctx.arc(x, y, r * k, 0, Math.PI); ctx.stroke()')
    && /drawSeigaihaBand\(ctx, -girth\.half, girth\.half, /.test(src) // the band still runs round the whole hem; its height was tuned later;
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/three.min.js', r => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
    await page.route(/tailwindcss|cdn\\.tailwind|fonts\\.googleapis/, r => r.fulfill({ body: '', contentType: 'text/plain' }));
    await page.goto('http://127.0.0.1:' + srv.address().port + '/?test=1');
    await page.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 30000 });
    await page.evaluate(async () => {
      stopEmote(); setBackground('studio', { silent: true }); state.level = 40; setCostume('mens_yukata');
      await new Promise(r => setTimeout(r, 700)); scene.updateMatrixWorld(true);
    });
    const data = await page.evaluate(() => {
      scene.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(characterRoot.matrixWorld).invert();
      const out = { rootWorld: characterRoot.getWorldPosition(new THREE.Vector3()).toArray(), meshes: [], footSamples: [], geta: null };
      const active = COS.active, body = active && active.parts && active.parts.body;
      const geta = body && body.getObjectByName('mens_yukata_geta_pair');
      if (geta) {
        const items = [];
        geta.traverse(o => { if (o.isMesh) items.push(o); });
        const decks = items.filter(o => o.userData.yukataPart === 'geta-deck');
        const boards = items.filter(o => o.userData.yukataPart === 'geta-board');
        const haMeshes = items.filter(o => o.userData.yukataPart === 'geta-tooth');
        const boardThickness = boards.map(o => {
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          return +o.geometry.boundingBox.getSize(new THREE.Vector3()).y.toFixed(4);
        });
        const haHeights = haMeshes.map(o => {
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          return +o.geometry.boundingBox.getSize(new THREE.Vector3()).y.toFixed(4);
        });
        const deckHeights = decks.map(o => +o.position.y.toFixed(4));
        const fitPoints = items.filter(o => o.userData.yukataPart === 'geta-hanao')
          .flatMap(o => o.userData.yukataFitPoints || []);
        const inverseRoot = new THREE.Matrix4().copy(characterRoot.matrixWorld).invert();
        let minStrapClearance = Infinity, maxStrapUpNormal = -1, maxStrapSideNormal = -1;
        fitPoints.forEach(p => {
          const v = new THREE.Vector3(...p).applyMatrix4(geta.matrixWorld).applyMatrix4(inverseRoot);
          minStrapClearance = Math.min(minStrapClearance, torsoSdf(v.x,v.y,v.z));
          const e = 0.0015;
          const n = new THREE.Vector3(
            torsoSdf(v.x+e,v.y,v.z)-torsoSdf(v.x-e,v.y,v.z),
            torsoSdf(v.x,v.y+e,v.z)-torsoSdf(v.x,v.y-e,v.z),
            torsoSdf(v.x,v.y,v.z+e)-torsoSdf(v.x,v.y,v.z-e)
          ).normalize();
          maxStrapUpNormal = Math.max(maxStrapUpNormal, n.y);
          maxStrapSideNormal = Math.max(maxStrapSideNormal, Math.abs(n.x));
        });
        const deckNormals = decks.map(o => {
          const n = o.geometry.attributes.normal;
          let minY = Infinity, maxY = -Infinity;
          for(let i=0;i<n.count;i++) { minY = Math.min(minY,n.getY(i)); maxY = Math.max(maxY,n.getY(i)); }
          return { meanY:+(Array.from({length:n.count},(_,i)=>n.getY(i)).reduce((a,b)=>a+b,0)/n.count).toFixed(4),
            minY:+minY.toFixed(4), maxY:+maxY.toFixed(4) };
        });
        const deckUvRanges = decks.map(o => {
          const uv = o.geometry.attributes.uv;
          const us = [], vs = [];
          for (let i = 0; i < uv.count; i++) { us.push(uv.getX(i)); vs.push(uv.getY(i)); }
          return { minU:+Math.min(...us).toFixed(3), maxU:+Math.max(...us).toFixed(3),
            minV:+Math.min(...vs).toFixed(3), maxV:+Math.max(...vs).toFixed(3),
            hasWoodMap:!!(o.material && o.material.map) };
        });
        const boardFootprints = boards.map(o => {
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          const size = o.geometry.boundingBox.getSize(new THREE.Vector3());
          return { width:+size.x.toFixed(4), thickness:+size.y.toFixed(4), length:+size.z.toFixed(4) };
        });
        const getaBox = new THREE.Box3().setFromObject(geta);
        out.geta = {
          boards: items.filter(o=>o.userData.yukataPart==='geta-board').length,
          ha: items.filter(o=>o.userData.yukataPart==='geta-tooth').length,
          decks: decks.length,
          hanaoStraps: items.filter(o=>o.userData.yukataPart==='geta-hanao').length,
          hanaoEndCaps: items.filter(o=>o.userData.yukataPart==='geta-hanao-end-cap').length,
          toePosts: items.filter(o=>o.userData.yukataPart==='geta-toe-post').length,
          minStrapClearance: Number.isFinite(minStrapClearance) ? +minStrapClearance.toFixed(4) : null,
          maxStrapUpNormal: +maxStrapUpNormal.toFixed(3),
          maxStrapSideNormal: +maxStrapSideNormal.toFixed(3),
          deckNormals,
          deckUvRanges,
          boardFootprints,
          boardThickness,
          haHeights,
          deckHeights,
          bounds: { minY:+getaBox.min.y.toFixed(4), maxY:+getaBox.max.y.toFixed(4) }
        };
      }
      for (const side of [-1, 1]) {
        for (const dz of [-0.12, -0.06, 0, 0.06, 0.12, 0.16]) {
          const x = side * 0.17, z = 0.04 + dz, inside = [];
          for (let y = 0; y <= 0.55; y += 0.005) if (torsoSdf(x, y, z) <= 0) inside.push(+y.toFixed(3));
          out.footSamples.push({ side, x: +x.toFixed(3), z: +z.toFixed(3),
            yMin: inside.length ? Math.min(...inside) : null, yMax: inside.length ? Math.max(...inside) : null,
            intervals: inside.length ? [inside[0], inside[inside.length-1]] : [] });
        }
      }
      const b = new THREE.Box3(), corners = [];
      scene.traverse(o => {
        if (!o.isMesh || !o.visible) return;
        for (let p=o; p; p=p.parent) if (!p.visible) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        const bb=o.geometry.boundingBox, pts=[];
        for (const x of [bb.min.x,bb.max.x]) for (const y of [bb.min.y,bb.max.y]) for (const z of [bb.min.z,bb.max.z]) pts.push(new THREE.Vector3(x,y,z).applyMatrix4(o.matrixWorld).applyMatrix4(inv));
        const box=new THREE.Box3().setFromPoints(pts);
        if (box.max.y < 0.65 && box.min.y > -2.5) {
          const col=o.material && o.material.color ? '#' + o.material.color.getHexString() : '';
          const wp=o.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
          const chain=[]; for(let p=o;p && p!==scene;p=p.parent) if(p.name) chain.push(p.name);
          out.meshes.push({name:o.name||'',type:o.geometry.type,color:col,center:wp.toArray().map(v=>+v.toFixed(3)),
            min:box.min.toArray().map(v=>+v.toFixed(3)),max:box.max.toArray().map(v=>+v.toFixed(3)),chain:chain.slice(0,6)});
        }
      });
      // Render a true lower-body close-up, camera and target defined in characterRoot local coordinates.
      const render = (theta, targetY, dist, name) => {
        const target = characterRoot.localToWorld(new THREE.Vector3(0,targetY,0.06));
        const cp = characterRoot.localToWorld(new THREE.Vector3(Math.sin(theta)*dist,targetY+0.28,Math.cos(theta)*dist+0.06));
        const cam = new THREE.PerspectiveCamera(30,1,0.01,100); cam.position.copy(cp);
        cam.up.copy(new THREE.Vector3(0,1,0).transformDirection(characterRoot.matrixWorld)); cam.lookAt(target); cam.updateMatrixWorld(true);
        renderer.setSize(700,700,false); renderer.render(scene,cam);
        return renderer.domElement.toDataURL('image/jpeg',0.94);
      };
      return { report:out, shots:[
        {name:'collar-front.jpg',url:render(0,0.76,1.75)},
        {name:'collar-side.jpg',url:render(Math.PI/2,0.76,1.75)},
        {name:'feet-front.jpg',url:render(0,0.10,1.05)},
        {name:'feet-q34.jpg',url:render(0.65,0.10,1.1)},
        {name:'feet-side.jpg',url:render(Math.PI/2,0.10,1.05)},
        {name:'feet-back.jpg',url:render(Math.PI,0.10,1.05)}
      ]};
    });
    data.report.collarArtworkValid = collarArtworkValid;
    data.report.patternArtworkValid = patternArtworkValid;
    fs.writeFileSync(path.join(OUT,'geometry.json'),JSON.stringify(data.report,null,2));
    for(const shot of data.shots) fs.writeFileSync(path.join(OUT,shot.name),Buffer.from(shot.url.split(',')[1],'base64'));
    console.log('YUKATA_FOOT_DIAGNOSTIC=' + JSON.stringify(data.report));
    if(errors.length) { console.error(errors.join('\\n')); process.exitCode=1; }
    const fit = data.report.geta;
    const valid = fit && fit.boards === 2 && fit.ha === 4 && fit.decks === 2
      && fit.hanaoStraps === 4 && fit.hanaoEndCaps === 4 && fit.toePosts === 2
      && fit.deckNormals.every(n => n.meanY > 0.999 && n.minY > 0.999 && n.maxY > 0.999)
      && fit.deckUvRanges.every(uv => uv.hasWoodMap && uv.minU >= -0.01 && uv.maxU <= 1.01 && uv.minV >= -0.01 && uv.maxV <= 1.01)
      && fit.boardFootprints.every(box => box.width >= 0.30 && box.length >= 0.33 && box.thickness >= 0.038)
      && fit.bounds.minY >= -0.006 && fit.bounds.minY <= 0.006
      && fit.minStrapClearance !== null && fit.minStrapClearance > 0.001
      && fit.boardThickness.every(h => h >= 0.038) // 0.040 since the yukata polish the user approved (12-23); was 0.054
      && fit.haHeights.every(h => h >= 0.054)
      // the character is lifted by standLift: the deck now meets the sole (y = 0) instead of cutting through the ankle
      && fit.deckHeights.every(y => y >= 0.004 && y <= 0.02)
      && data.report.collarArtworkValid
      && data.report.patternArtworkValid;
    console.log('GETA_FIT_ASSERTION=' + JSON.stringify({valid,fit}));
    if (!valid) { console.error('Collar artwork, raised geta platform, deck normal, support contact or thong clearance failed'); process.exitCode=1; }
  } catch(e) { console.error(e.stack||e); process.exitCode=1; }
  finally { await browser.close(); srv.close(); }
});
