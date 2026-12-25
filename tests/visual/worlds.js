// Pictures of the secret backgrounds with a costume on (secret-worlds.js), one frame per spec, from a camera set by hand.
//   node tests/visual/worlds.js <outdir> <name:world:costume:theta:phi:zoom|fit:width:height> ...
//   node tests/visual/worlds.js out/w lion:emerald:ref_lion:0:1.5:fit:430:860 back:palace::3.14:1.5:20:1280:720
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=path.join(__dirname,'../..'),[out,...specs]=process.argv.slice(2);
const TY={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css','.webp':'image/webp','.jpg':'image/jpeg'};
const srv=http.createServer((q,s)=>{const p=decodeURIComponent(q.url.split('?')[0]),f=path.join(ROOT,p==='/'?'index.html':p);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end();}s.writeHead(200,{'Content-Type':TY[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(s);}).listen(0,'127.0.0.1',async()=>{
 const b=await chromium.launch({args:['--ignore-gpu-blocklist','--use-angle=swiftshader']});const pg=await(await b.newContext({locale:'ko-KR',viewport:{width:390,height:844}})).newPage();
 pg.on('pageerror',e=>console.log('ERR',e.message));pg.on('console',m=>{if((m.type()==='error'||/THREE/.test(m.text())))console.log('LOG',m.text().slice(0,1500));});
 await pg.route('**/three.min.js',r=>r.fulfill({body:fs.readFileSync(ROOT+'/node_modules/three/build/three.min.js'),contentType:'application/javascript'}));await pg.route(/tailwindcss|cdn\.tailwind|fonts\.googleapis/,r=>r.fulfill({body:'',contentType:'text/plain'}));
 await pg.goto(`http://127.0.0.1:${srv.address().port}/?test=1`);await pg.waitForFunction(()=>typeof state!=='undefined'&&renderer.info.render.frame>3,null,{timeout:60000});
 await pg.evaluate(()=>{window.__raf=window.requestAnimationFrame;renderer.setAnimationLoop&&renderer.setAnimationLoop(null);});
 let cur='';
 for(const sp of specs){const[n,w,c,th,ph,z,W,H]=sp.split(':');
  await pg.setViewportSize({width:+W,height:+H});
  await pg.evaluate(async({w,c})=>{ if(typeof stopEmote==='function')stopEmote(); if(c&&(!COS.active||COS.active.id!==c))setCostume(c); setBackground(w,{silent:true}); updateBackground(); const g=BG.halls[w]; await g.userData.ready; g.userData.ok=true; },{w,c});
  const info=await pg.evaluate(({th,ph,z,W,H})=>{ state.targetTheta=state.camTheta=+th; state.targetPhi=state.camPhi=+ph; const zl=z==='fit'?fitZoomLevel():+z; state.zoomLevel=zl; setZoomLevel(zl,false); if(COS.active)COS.t+=14; /* past the costume's entrance */ for(let i=0;i<6;i++){state.camRadius=state.targetRadius;state.camTargetY=state.targetCamY;state.camPhi=state.targetPhi;camera.zoom=1/state.viewScale;camera.updateProjectionMatrix();animate();}
   const g=BG.halls[BG.mode]; g.userData.state.uniforms.uDim.value=1; renderer.setPixelRatio(1); renderer.setSize(+W,+H,false); camera.aspect=W/H; camera.updateProjectionMatrix(); updateBackground(); g.userData.state.uniforms.uDim.value=1; renderer.info.autoReset=true; const t0=performance.now(); renderer.render(scene,camera); return {url:renderer.domElement.toDataURL('image/jpeg',.9),calls:renderer.info.render.calls,tris:renderer.info.render.triangles,y:camera.position.y.toFixed(2)}; },{th,ph,z,W,H});
  fs.writeFileSync(path.join(out,n+'.jpg'),Buffer.from(info.url.split(',')[1],'base64'));console.log(n,info.calls,info.tris,info.y);}
 await b.close();srv.close();});
