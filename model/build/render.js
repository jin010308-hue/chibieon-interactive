// Check renders of the exported GLB (headless).
//   node model/build/render.js sheet <out.png> [--mode lit|id]      same layout and scale as the 3-view reference sheet (2576x1128, 482.1 px per unit)
//   node model/build/render.js views <outPrefix> --views q34,q34L,back34,low,top [--size 900] [--clip wave --time 0.5] [--zoom 1] [--y 0.98]
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), [cmd, out, ...rest] = process.argv.slice(2), opt = {};
for (let i = 0; i < rest.length; i += 2) opt[rest[i].replace(/^--/, '')] = rest[i + 1];
const VIEWS = { front: [0, 0], back: [Math.PI, 0], side: [-Math.PI / 2, 0], sideL: [Math.PI / 2, 0], q34: [0.6, 0.12], q34L: [-0.6, 0.12], back34: [Math.PI - 0.65, 0.15], back34L: [Math.PI + 0.65, 0.15], low: [0.35, -0.4], top: [0.4, 0.9] };
const html = `<body style="margin:0"><script src="/vendor/three.min.js"></script><script src="/vendor/GLTFLoader.js"></script><script src="/model/look.js"></script><script>
const R=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),S=new THREE.Scene();S.background=new THREE.Color('#FCF3BC');const L=ChibieonLook.setup(R,S);let M,A;
new THREE.GLTFLoader().load('/model/chibieon.glb',g=>{M=g.scene;A=g;ChibieonLook.prepare(M);S.add(M);window.ready=1});
function shot(w,h,th,el,cx,cy,scale,o={}){R.setSize(w,h,false);const c=new THREE.OrthographicCamera(-w/2/scale,w/2/scale,h/2/scale,-h/2/scale,.1,20),t=new THREE.Vector3(0,cy,0);
 c.position.set(0,cy+8*Math.sin(el),8*Math.cos(el));c.lookAt(t);c.translateX(cx);M.rotation.y=-th;
 if(o.clip){const m=new THREE.AnimationMixer(M);m.clipAction(A.animations.find(a=>a.name===o.clip)).play();m.setTime(+o.time||0);}
 if(o.mode==='id'&&!window.idd){window.idd=1;S.environment=null;R.outputEncoding=THREE.LinearEncoding;S.background=new THREE.Color(0);const G=['mane','maneSpot','head','ear','tuft','headBack','eye','brow','nose','mouth','cheek','body','arm','leg','tail','tailTuft'];
  M.traverse(m=>{if(m.isMesh){const n=m.name.replace(/[LR]$|\\d$/,'');m.material=new THREE.MeshBasicMaterial({color:new THREE.Color((G.indexOf(n)+1)*15/255,0,0),skinning:m.isSkinnedMesh})}});}
 S.updateMatrixWorld(true);R.render(S,c);return R.domElement.toDataURL('image/png')}
</script>`;
const srv = http.createServer((q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') { r.setHeader('content-type', 'text/html'); return r.end(html); } const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1', async () => {
  const b = await chromium.launch(fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {}), pg = await b.newPage(); let bad = 0; pg.on('pageerror', (e) => { bad = 1; console.log('page error', e.message); }); pg.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) console.log(m.text()); });
  await pg.goto(`http://127.0.0.1:${srv.address().port}/`); await pg.waitForFunction(() => window.ready, null, { timeout: 60000 });
  const save = (f, u) => fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')), S = 482.1;
  if (cmd === 'sheet') {
    const o = { mode: opt.mode || 'lit' }, W = { front: 586, back: 1320.5, side: 2040 };
    for (const v of Object.keys(W)) { const w = 734, x0 = Math.round(W[v] - w / 2); const u = await pg.evaluate((a) => shot(...a), [w, 1128, VIEWS[v][0], 0, (x0 + w / 2 - W[v]) / S, (1020 - 564) / S, S, o]); save(out.replace('.png', `_${v}.png`), u); }
  } else {
    const n = +(opt.size || 900), z = +(opt.zoom || 1);
    for (const v of (opt.views || 'q34').split(',')) save(`${out}_${v}.png`, await pg.evaluate((a) => shot(...a), [n, n, VIEWS[v][0], VIEWS[v][1], +(opt.x || 0), +(opt.y || 0.98), n / 2.25 * z, { clip: opt.clip, time: opt.time }]));
  }
  await b.close(); srv.close(); process.exit(bad);
});
