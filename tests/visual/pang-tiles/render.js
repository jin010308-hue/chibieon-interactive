// Renders the 8 Pang tile faces (Color Studio theme + material) as alpha PNGs: node tests/visual/pang-tiles/render.js <outDir> 3.4 0.05
// Then: python3 tests/visual/pang-tiles/crop.py <outDir> assets/pang  (crops the chip ring to a square JPEG).
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'..','..','..');
const { chromium } = require(ROOT+'/node_modules/playwright');
const OUT=process.argv[2]||'/tmp/tiles/out'; fs.mkdirSync(OUT,{recursive:true});
const DIST=Number(process.argv[3]||1.55), TY=Number(process.argv[4]||0.18);
const FACE={original:'#e11d2e',clover:'#22a94a',sky:'#4fc3f7',snow:'#f6f6f2',cobalt:'#1556c0',lavender:'#8a5cc8',blossom:'#f472b6',vip:'#25222a'}; // solid face fill per tile (user 12-21)
const TILES=[['original','clay'],['clover','clay'],['sky','clay'],['snow','clay'],['cobalt','clay'],['lavender','clay'],['blossom','clay'],['vip','clay']];
const srv=http.createServer((req,res)=>{const p=decodeURIComponent(req.url.split('?')[0]);const f=path.join(ROOT,p==='/'?'index.html':p);
 if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'application/javascript; charset=utf-8':'application/octet-stream'});fs.createReadStream(f).pipe(res)}).listen(0,'127.0.0.1',async()=>{
 const browser=await chromium.launch();const errs=[];
 const page=await (await browser.newContext({ locale: 'ko-KR', viewport:{width:600,height:600}})).newPage();
 page.on('pageerror',e=>errs.push(e.message));
 await page.route('**/three.min.js',r=>r.fulfill({body:fs.readFileSync(ROOT+'/node_modules/three/build/three.min.js'),contentType:'application/javascript'}));
 await page.route(/tailwindcss|cdn\.tailwind|fonts\.googleapis/,r=>r.fulfill({body:'',contentType:'text/plain'}));
 await page.goto(`http://127.0.0.1:${srv.address().port}/?test=1`);
 await page.waitForFunction(()=>typeof state!=='undefined'&&renderer.info.render.frame>3,null,{timeout:30000});
 await page.evaluate(()=>{state.level=99;setBackground('studio',{silent:true});stopEmote();setCostume(null);});
 for(const [theme,tex] of TILES){
  await page.evaluate(({theme,tex,fc})=>{applyColorTheme(theme,true);setTexture(tex,{silent:true});setFace({eyes:'happy',mouth:'open'},99999);},{theme,tex,fc:FACE[theme]});
  await page.waitForTimeout(2500);
  await page.evaluate(({theme,fc})=>{matFace.vertexColors=false;matFace.color.copy(srgbColor(fc));matFace.needsUpdate=true;headModelGroup.traverse(o=>{if(o.isMesh&&o.geometry.attributes.position.count===27985){const m=o.material;m.vertexColors=false;m.color.copy(srgbColor(fc));m.needsUpdate=true;o.userData.__ear=1}});for(const m of [matEarOuter,matEarInner,matYellow]){m.vertexColors=false;m.color.copy(srgbColor(fc));m.needsUpdate=true}matMouthPink.color.copy(srgbColor(theme==='vip'?'#ff9fb2':'#eb6776'));matEyeBlack.color.copy(srgbColor(theme==='vip'?'#fff3d0':'#2b1b14'));matEyeBlack.needsUpdate=true;},{theme,fc:FACE[theme]});
  await page.waitForTimeout(700);
  const url=await page.evaluate(({DIST,TY})=>{scene.updateMatrixWorld(true);const c=new THREE.Vector3();headModelGroup.localToWorld(c.set(0,TY,0.2));
   const cam=new THREE.PerspectiveCamera(30,1,0.01,100);cam.position.set(c.x+0,c.y,c.z+DIST);cam.lookAt(c);
   renderer.setSize(512,512,false);renderer.render(scene,cam);return renderer.domElement.toDataURL('image/png')},{DIST,TY});
  fs.writeFileSync(`${OUT}/${theme}-${tex}.png`,Buffer.from(url.split(',')[1],'base64'));
  const cur=await page.evaluate(()=>[state.colorTheme||state.theme,TEXTURE.mode]);console.log(theme,tex,'->',cur.join(','));
 }
 if(errs.length)console.log('ERRS',errs.slice(0,5));
 await browser.close();srv.close();});
