#!/usr/bin/env node
// AR 회귀 검사: "AR 화면에서 치비언이 사라지지 않는다"를 업데이트마다 가장 먼저 확인한다.
// 실행: npm run test:ar   (Playwright + Chromium 필요. 카메라는 Chromium 가짜 장치를 사용)
// 실패하면 exit code 1. 스크린샷은 test-results/ 에 저장된다.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-results');
fs.mkdirSync(OUT, { recursive: true });

// three.js r128 is served locally (npm devDependency) so the test does not depend on cdnjs.
const THREE_LOCAL = path.join(ROOT, 'node_modules/three/build/three.min.js');

const failures = [];
function check(name, ok, detail = '') {
  console.log(`${ok ? '  ✅' : '  ❌'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) failures.push(name);
}

// ---- Static guards for WebXR (cannot be driven in headless Chromium) ----
function staticXRGuards() {
  console.log('\n[정적 검사] WebXR 경로의 캐릭터 표시 가드');
  const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  check('ar-xr 에서 캔버스 visibility 강제 CSS 유지',
    /html\.ar-xr #canvas-container,\s*html\.ar-xr #canvas-container canvas\s*\{\s*visibility:\s*visible !important;/.test(src));
  check('ar-active 에서 캔버스가 카메라 영상 위(z-index 2)',
    /html\.ar-active #canvas-container\s*\{[^}]*z-index:\s*2/.test(src));
  check('keepARCanvasVisible() 가 applyARLayout 에서 호출됨',
    /function applyARLayout[\s\S]{0,400}keepARCanvasVisible\(\)/.test(src));
  check('AR 투명 클리어(setClearColor 0x000000, 0) 유지',
    /function keepARCanvasVisible[\s\S]{0,900}setClearColor\(0x000000, 0\)/.test(src));
  const xrBlock = src.slice(src.indexOf('function updateXRHitTest'), src.indexOf('function placeCharacterAtReticle'));
  check('XR 히트테스트 전/실패 시에도 turntableGroup.visible = true',
    (xrBlock.match(/turntableGroup\.visible = true/g) || []).length >= 3);
  // A single column of 12 mode buttons ran under the bottom bar on iPhone Safari. Phones now show four group buttons (user 12-25).
  const main = (src.match(/<div id="top-controls"[\s\S]*?id="menu-group-dress"/) || [''])[0].match(/^    <button id="[\w-]+"/gm) || [];
  check('폰 메뉴는 꾸미기·놀기·AR·설정 네 개(모드 접기는 넓은 화면 전용)',
    main.length === 5 && /#top-controls #btn-toggle-modes, #hud-shortcuts[^{]*\{ display: none !important; \}/.test(src), main.join(' '));
}

function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const p = decodeURIComponent(req.url.split('?')[0]);
      const file = path.join(ROOT, p === '/' ? 'index.html' : p);
      if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript; charset=utf-8' : file.endsWith('.css') ? 'text/css; charset=utf-8' /* else the browser drops the app's own style sheets */ : 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    }).listen(0, '127.0.0.1', () => resolve(srv));
  });
}

const frames = (page, n = 3) => page.evaluate((n) => new Promise((r) => {
  let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f);
}), n);

// Screen-space box of the character, or null if it is off-screen / behind the camera.
const characterBox = (page) => page.evaluate(() => {
  // Only meshes that are actually visible (hidden costumes/props would inflate the box).
  const box = new THREE.Box3();
  turntableGroup.updateMatrixWorld(true);
  turntableGroup.traverse((o) => {
    if (!o.isMesh) return;
    for (let p = o; p; p = p.parent) if (!p.visible) return;
    box.expandByObject(o);
  });
  if (box.isEmpty()) return null;
  const cam = getViewCamera();
  const W = innerWidth, H = innerHeight;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, behind = 0;
  for (let i = 0; i < 8; i++) {
    const v = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
    v.project(cam);
    if (v.z > 1) behind++;
    const sx = (v.x + 1) / 2 * W, sy = (1 - v.y) / 2 * H;
    x0 = Math.min(x0, sx); y0 = Math.min(y0, sy); x1 = Math.max(x1, sx); y1 = Math.max(y1, sy);
  }
  const cx0 = Math.max(0, x0), cy0 = Math.max(0, y0), cx1 = Math.min(W, x1), cy1 = Math.min(H, y1);
  if (behind === 8 || cx1 - cx0 < 8 || cy1 - cy0 < 8) return null;
  return { x: Math.round(cx0), y: Math.round(cy0), width: Math.round(cx1 - cx0), height: Math.round(cy1 - cy0) };
});

// Pixel proof: the box must change clearly when the character is hidden.
async function pixelProof(page, tag) {
  // 영상·턴테이블을 먼저 멈추고 몇 프레임 지난 뒤, 같은 정지 상태에서 상자와 화면을 함께 잡는다
  // (예전엔 상자를 멈추기 전에 계산해, 가끔 상자가 화면 전체로 잡혀 캐릭터 비율이 22%로 나왔다 — 2026-12-14, 데스크톱에서 4번)
  await page.evaluate(() => { const v = document.getElementById('ar-video'); v.pause(); state.turntableActive = false; });
  await frames(page);
  const box = await characterBox(page);
  check(`[${tag}] 캐릭터가 화면 안에 투영됨`, !!box, box ? `${box.width}x${box.height}px` : '화면 밖/뒤');
  if (!box) return;
  const vp = page.viewportSize();
  if (box.width >= vp.width && box.height >= vp.height) {
    // 상자가 화면 전체면 어떤 메시가 상자를 키웠는지 남긴다(원인 추적용)
    console.log(`    · [${tag}] 캐릭터 상자가 화면 전체 — 큰 메시:`, JSON.stringify(await page.evaluate(() => { const big = [];
      turntableGroup.traverse((o) => { if (!o.isMesh) return; for (let p = o; p; p = p.parent) if (!p.visible) return;
        const b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3());
        if (Math.max(sz.x, sz.y, sz.z) > 3 || b.min.y < -0.5 || b.max.y > 3.2 || Math.abs(b.min.x) > 2.5 || Math.abs(b.max.x) > 2.5 || Math.abs(b.min.z) > 2.5 || Math.abs(b.max.z) > 2.5)
          big.push([o.name || (o.geometry && o.geometry.type), o.parent && o.parent.name, b.min.toArray().map((v) => +v.toFixed(2)), b.max.toArray().map((v) => +v.toFixed(2))]); });
      return { cam: camera.position.toArray().map((v) => +v.toFixed(2)), big: big.slice(0, 8) }; })));
  }
  const shown = await page.screenshot({ clip: box });
  await page.screenshot({ path: path.join(OUT, `${tag}.png`) });
  // The app's AR guard forces turntableGroup.visible = true every frame, so hide the
  // meshes inside it instead (and restore exactly what was visible before).
  await page.evaluate(() => {
    window.__arHidden = [];
    turntableGroup.traverse((o) => { if (o.isMesh && o.visible) { o.visible = false; window.__arHidden.push(o); } });
  });
  await frames(page);
  const hidden = await page.screenshot({ clip: box });
  await page.screenshot({ path: path.join(OUT, `${tag}-hidden.png`) });
  await page.evaluate(() => { window.__arHidden.forEach((o) => { o.visible = true; }); arVideoEl.play().catch(() => {}); });
  const ratio = await page.evaluate(async ([a, b]) => {
    const load = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + u; });
    const [ia, ib] = await Promise.all([load(a), load(b)]);
    const px = (img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
    const da = px(ia), db = px(ib); let diff = 0;
    for (let i = 0; i < da.length; i += 4) {
      if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 40) diff++;
    }
    return diff / (da.length / 4);
  }, [shown.toString('base64'), hidden.toString('base64')]);
  check(`[${tag}] 캐릭터 픽셀이 실제로 그려짐`, ratio > 0.25, `영역의 ${(ratio * 100).toFixed(1)}%가 캐릭터`);
}

async function arStateChecks(page, tag) {
  const s = await page.evaluate(() => {
    const vp = document.getElementById('canvas-container');
    const cv = renderer.domElement, vcs = getComputedStyle(vp), ccs = getComputedStyle(cv);
    let chainVisible = true; for (let o = turntableGroup; o; o = o.parent) if (!o.visible) chainVisible = false;
    let meshes = 0; turntableGroup.traverse((o) => { if (o.isMesh && o.visible) meshes++; });
    return {
      mode: AR.mode, chainVisible, meshes, scale: turntableGroup.scale.x, bgHidden: !BG.hall || !BG.hall.visible,
      vpVis: vcs.visibility, vpDisp: vcs.display, cvVis: ccs.visibility, cvDisp: ccs.display, cvOp: ccs.opacity,
      vpZ: +vcs.zIndex || 0, videoZ: +getComputedStyle(arVideoEl).zIndex || 0,
      videoOn: arVideoEl.readyState >= 2 && !!arVideoEl.srcObject
    };
  });
  check(`[${tag}] 카메라 AR 모드 진입`, s.mode === 'camera', `mode=${s.mode}`);
  check(`[${tag}] 카메라 영상 재생 중`, s.videoOn);
  check(`[${tag}] turntableGroup 및 상위 전부 visible`, s.chainVisible);
  check(`[${tag}] 보이는 메시 존재`, s.meshes > 10, `${s.meshes}개`);
  check(`[${tag}] 스케일 정상`, s.scale > 0.01, `scale=${s.scale}`);
  check(`[${tag}] 캔버스 표시`, s.vpVis === 'visible' && s.vpDisp !== 'none' && s.cvVis === 'visible' && s.cvDisp !== 'none' && +s.cvOp === 1,
    `${s.vpVis}/${s.vpDisp}/${s.cvVis}/${s.cvDisp}/${s.cvOp}`);
  check(`[${tag}] 캔버스가 카메라 영상 위`, s.vpZ > s.videoZ, `canvas z=${s.vpZ}, video z=${s.videoZ}`);
  check(`[${tag}] 카지노 배경은 AR에서 숨김 (카메라 영상이 보여야 함)`, s.bgHidden);
}

async function enterAR(page) {
  await page.evaluate(() => document.getElementById('btn-ar').click());
  try {
    await page.waitForFunction(
      () => AR.mode === 'camera' && arVideoEl.readyState >= 2 && !!arVideoEl.srcObject,
      null,
      { timeout: 20000 }
    );
  } catch (error) {
    const diagnostic = await page.evaluate(() => ({
      mode: AR.mode,
      streamAttached: !!AR.stream,
      tracks: AR.stream ? AR.stream.getVideoTracks().map((track) => ({
        readyState: track.readyState,
        muted: track.muted,
        enabled: track.enabled,
        settings: track.getSettings()
      })) : [],
      video: {
        readyState: arVideoEl.readyState,
        streamAttached: !!arVideoEl.srcObject,
        paused: arVideoEl.paused,
        width: arVideoEl.videoWidth,
        height: arVideoEl.videoHeight
      },
      requests: window.__camReqs || [],
      requestStatus: window.__camStatus || []
    }));
    console.error('[AR ENTRY DIAGNOSTIC]', JSON.stringify(diagnostic));
    throw error;
  }
  await page.waitForTimeout(100);
}

async function photoChecks(page, tag, trigger, expectPrefix) {
  await page.evaluate(() => {
    AR.lastPhotoBlob = null;
    document.getElementById('photo-modal').classList.remove('open');
    window.__photoDiagnostics = [];

    const proto = HTMLCanvasElement.prototype;
    if (!proto.__chibionOriginalToBlob) {
      Object.defineProperty(proto, '__chibionOriginalToBlob', {
        value: proto.toBlob,
        configurable: true
      });
      Object.defineProperty(proto, '__chibionOriginalToDataURL', {
        value: proto.toDataURL,
        configurable: true
      });

      proto.toBlob = function(callback, ...args) {
        const started = performance.now();
        const entry = {
          kind: 'toBlob',
          width: this.width,
          height: this.height,
          done: false
        };
        window.__photoDiagnostics.push(entry);
        return proto.__chibionOriginalToBlob.call(this, (blob) => {
          entry.done = true;
          entry.elapsedMs = +(performance.now() - started).toFixed(1);
          entry.result = blob ? { type: blob.type, size: blob.size } : null;
          callback(blob);
        }, ...args);
      };

      proto.toDataURL = function(...args) {
        const started = performance.now();
        const result = proto.__chibionOriginalToDataURL.apply(this, args);
        window.__photoDiagnostics.push({
          kind: 'toDataURL',
          width: this.width,
          height: this.height,
          length: result.length,
          elapsedMs: +(performance.now() - started).toFixed(1),
          empty: result === 'data:,'
        });
        return result;
      };
    }
  });

  await page.evaluate((id) => {
    document.getElementById(id).click();
  }, trigger);

  await page.waitForFunction(
    () => !!AR.lastPhotoBlob ||
      window.__photoDiagnostics.some((x) => x.kind === 'toBlob' && x.done),
    null,
    { timeout: 15000 }
  ).catch(() => {});

  const r = await page.evaluate(() => ({
    open: document.getElementById('photo-modal').classList.contains('open'),
    type: AR.lastPhotoBlob && AR.lastPhotoBlob.type,
    size: AR.lastPhotoBlob && AR.lastPhotoBlob.size,
    name: document.getElementById('btn-photo-save').download,
    contextLost: renderer.getContext().isContextLost(),
    diagnostics: window.__photoDiagnostics
  }));

  console.log(`  📷 [${tag}] 인코딩 진단:`, JSON.stringify(r.diagnostics));
  console.log(`  🧪 [${tag}] WebGL context lost: ${r.contextLost}`);

  check(`[${tag}] 미리보기 열림`, r.open);
  check(
    `[${tag}] JPEG 생성 (사진 앱 호환)`,
    r.type === 'image/jpeg' && r.size > 10000,
    `${r.type}, ${r.size} bytes`
  );
  check(
    `[${tag}] 파일명 ${expectPrefix}-*.jpg`,
    new RegExp(`^${expectPrefix}-\\d{8}-\\d{6}\\.jpg$`).test(r.name || ''),
    r.name
  );
  await page.evaluate(() => {
    document.getElementById('btn-photo-close').click();
  });
}

// 재방문 사용자: 진행 저장(레벨·해금·코스튬·소품·질감·배경)이 있는 상태로 시작해도 캐릭터가 보여야 한다.
// (새 사용자 상태만 검사하면 진행 복원 중 오류로 렌더 루프가 멈추는 버그를 못 잡는다)
const RETURNING_USER = {
  format: 'chibion-progress', version: 1, level: 30, affection: 50,
  unlockedEmotes: true, unlockedAccessories: true, unlockedFur: true, unlockedCostumes: true,
  activeThemeId: 'original', accessories: { hand: 'hammer' }, costumeId: 'dealer',
  furOn: false, texture: 'brick', background: 'casino', badgeVisible: true, badgeName: '테스트'
};
async function run(browser, base, viewport, label, mockXR, saved = null) {
  console.log(`\n[${label}] ${viewport.width}x${viewport.height}${mockXR ? ' · WebXR 지원 기기(크롬 안드로이드 흉내)' : ''}`);
  const ctx = await browser.newContext({ locale: 'ko-KR', viewport, hasTouch: true, permissions: ['camera'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(THREE_LOCAL), contentType: 'application/javascript' }));
  if (mockXR) {
    // A device that supports immersive-ar must still get the same camera AR as KakaoTalk.
    await page.addInitScript(() => {
      window.__xrRequested = false;
      Object.defineProperty(navigator, 'xr', { configurable: true, value: {
        isSessionSupported: async () => true,
        requestSession: async () => { window.__xrRequested = true; throw new Error('mock: immersive-ar'); }
      } });
    });
  }
  // The fake camera has no facing mode: let an exact facingMode request fall back to it, and
  // record the requests so the 🔄 switch can be checked end to end.
  await page.addInitScript(() => {
    const md = navigator.mediaDevices, orig = md.getUserMedia.bind(md);
    window.__camReqs = [];
    window.__camStatus = [];
    md.getUserMedia = (c) => {
      const fm = c && c.video && c.video.facingMode;
      const facing = fm && (fm.exact || fm.ideal);
      window.__camReqs.push(facing);
      if (fm && fm.exact) c = { ...c, video: { ...c.video, facingMode: { ideal: fm.exact } } };
      const started = performance.now();
      const status = { facing, state: 'pending' };
      window.__camStatus.push(status);
      let request;
      try {
        request = orig(c);
      } catch (error) {
        status.state = 'rejected';
        status.name = error.name;
        status.message = error.message;
        status.elapsedMs = +(performance.now() - started).toFixed(1);
        throw error;
      }
      return request.then((stream) => {
        status.state = 'resolved';
        status.elapsedMs = +(performance.now() - started).toFixed(1);
        status.tracks = stream.getVideoTracks().map((track) => ({
          readyState: track.readyState,
          settings: track.getSettings()
        }));
        return stream;
      }, (error) => {
        status.state = 'rejected';
        status.name = error.name;
        status.message = error.message;
        status.elapsedMs = +(performance.now() - started).toFixed(1);
        throw error;
      });
    };
  });
  if (saved) await page.addInitScript((v) => { if (!sessionStorage.getItem('__seeded')) { localStorage.setItem('chibion-progress-v1', v); sessionStorage.setItem('__seeded', '1'); } }, JSON.stringify(saved));
  await page.goto(base, { waitUntil: 'load' });
  const looping = await page.waitForFunction(() => typeof turntableGroup !== 'undefined' && typeof renderer !== 'undefined' && renderer.info.render.frame > 5, null, { timeout: 15000 }).then(() => true, () => false);
  check(`[${label}] 시작 후 렌더 루프 동작 (진행 복원 오류로 멈추지 않음)`, looping, errors.join(' | '));
  if (!looping) { await ctx.close(); return; }
  // First visits open in STUDIO (user decision 12-23). Its beige is so close to the cream body that the pixel proof
  // measures contrast instead of presence, so use the DRAGON hall as before; this also keeps the "hall hidden in AR" check real.
  if (!saved) { await page.evaluate(() => { setBackground('casino', { silent: true }); updateBackground(); }); await page.waitForFunction(() => BG.shown === 'casino', null, { timeout: 60000 }).catch(() => {}); await frames(page); } // its pictures are loaded first
  await pixelProof(page, `${label}-일반화면`);
  if (saved) {
    const r = await page.evaluate(() => ({ level: state.level, cos: COS.active && COS.active.id, tex: TEXTURE.mode }));
    check(`[${label}] 저장된 진행 복원 (레벨·코스튬·질감)`, r.level === 30 && r.cos === 'dealer' && r.tex === 'brick', JSON.stringify(r));
  }

  await enterAR(page);
  await arStateChecks(page, `${label} 1차 진입`);
  const xr = await page.evaluate(() => ({ req: !!window.__xrRequested, hint: document.getElementById('ar-hint').textContent }));
  check(`[${label}] WebXR(바닥 인식 모드) 사용 안 함`, !xr.req);
  check(`[${label}] '바닥을 탭' 안내 없음`, !/바닥/.test(xr.hint), xr.hint);
  await pixelProof(page, `${label}-ar-1`);
  await photoChecks(page, `${label} AR 촬영`, 'btn-ar-shutter', 'chibion-ar');
  await photoChecks(page, `${label} AR 중 📷`, 'btn-capture', 'chibion-ar');
  await arStateChecks(page, `${label} 촬영 후`);

  // 🔄 front/rear switch: the character must stay on screen through the camera change
  const flipBtn = await page.evaluate(() => { const b = document.getElementById('btn-ar-flip');
    return !!b && b.parentElement.id === 'ar-controls'; });
  check(`[${label}] AR 화면에 🔄 카메라 전환 버튼`, flipBtn);
  await page.evaluate(() => switchCamera());
  await page.waitForTimeout(700);
  const f1 = await page.evaluate(() => ({ facing: AR.facing, mirror: document.documentElement.classList.contains('ar-mirror'),
    req: window.__camReqs[window.__camReqs.length - 1], tf: getComputedStyle(arVideoEl).transform }));
  check(`[${label}] 전면 카메라로 전환 + 영상 좌우 반전`, f1.facing === 'user' && f1.req === 'user' && f1.mirror && f1.tf !== 'none', JSON.stringify(f1));
  await arStateChecks(page, `${label} 전면 카메라`);
  await pixelProof(page, `${label}-ar-front`);
  await photoChecks(page, `${label} 전면 촬영`, 'btn-ar-shutter', 'chibion-ar');
  await page.evaluate(() => switchCamera());
  await page.waitForTimeout(700);
  const f2 = await page.evaluate(() => ({ facing: AR.facing, mirror: document.documentElement.classList.contains('ar-mirror'),
    req: window.__camReqs[window.__camReqs.length - 1] }));
  check(`[${label}] 후면 카메라로 복귀 + 반전 해제`, f2.facing === 'environment' && f2.req === 'environment' && !f2.mirror, JSON.stringify(f2));
  await arStateChecks(page, `${label} 후면 복귀`);

  await page.evaluate(() => document.getElementById('btn-ar-exit').click());
  await page.waitForTimeout(400);
  await enterAR(page);
  await arStateChecks(page, `${label} 재진입`);
  await pixelProof(page, `${label}-ar-2`);
  await page.evaluate(() => document.getElementById('btn-ar-exit').click());
  await page.waitForTimeout(400);

  await page.waitForFunction(() => BG.mode !== 'casino' || (BG.hall && BG.hall.visible), null, { timeout: 60000 }).catch(() => {}); // a saved hall may still be loading
  const normal = await page.evaluate(() => ({ mode: AR.mode, vis: turntableGroup.visible, ped: pedestalGroup.visible, bg: BG.mode !== 'casino' || (!!BG.hall && BG.hall.visible) }));
  check(`[${label}] AR 종료 후 일반 화면 복귀`, normal.mode === null && normal.vis && normal.ped);
  check(`[${label}] AR 종료 후 카지노 배경 다시 표시`, normal.bg);
  await photoChecks(page, `${label} 일반 📷 캡처`, 'btn-capture', 'chibion');

  check(`[${label}] 페이지 JS 오류 없음`, errors.length === 0, errors.join(' | '));
  await ctx.close();
}

(async () => {
  if (!fs.existsSync(THREE_LOCAL)) { console.error('three.js 가 없습니다. 먼저 `npm install` 을 실행하세요.'); process.exit(2); }
  staticXRGuards();
  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch({
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-gl=swiftshader', '--enable-unsafe-swiftshader']
  });
  const returningOnly = process.env.AR_TEST_RETURNING_ONLY === '1';
  try {
    if (!returningOnly) {
      await run(browser, base, { width: 390, height: 844 }, '모바일', false);
      await run(browser, base, { width: 390, height: 844 }, '모바일-XR지원기기', true);
      await run(browser, base, { width: 1280, height: 800 }, '데스크톱', false);
    }
    await run(browser, base, { width: 390, height: 844 }, '모바일-재방문(저장된 진행)', false, RETURNING_USER);
  } finally {
    await browser.close(); srv.close();
  }
  console.log(failures.length ? `\n❌ AR 검사 실패 ${failures.length}건 — 배포 금지` : '\n✅ AR 검사 통과: 캐릭터가 AR 화면에 정상 표시됩니다');
  process.exit(failures.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
