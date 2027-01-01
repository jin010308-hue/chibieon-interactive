#!/usr/bin/env node
// 회귀 가드: 이미 반영된 수정 사항이 업데이트 중에 되돌아가지 않았는지 확인한다.
// 실행: npm run test:guards  (AR 검사 다음에 실행. 실패 시 exit 1)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const failures = [];
function check(name, ok, detail = '') {
  console.log(`${ok ? '  ✅' : '  ❌'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) failures.push(name);
}

console.log('\n[정적 가드]');
check('금지 문구 없음: "바닥 인식을 지원하지 않아"', !/바닥\s*인식을\s*지원하지\s*않아/.test(src));
check('사진은 JPEG 94% (toDataURL·toBlob 둘 다)',
  /toDataURL\('image\/jpeg', 0\.94\)/.test(src) && /\}, 'image\/jpeg', 0\.94\)/.test(src));
// the face icon of the bottom bar (--chibion-face, needs transparency) is not a photo
check('PNG/WebP 사진 저장 없음', !/toDataURL\('image\/(png|webp)'|'image\/(png|webp)',\s*0?\.?\d*\)/.test(src.replace(/setProperty\('--chibion-face'[^\n]*/, '')));
check('파일명 형식 prefix-YYYYMMDD-HHMMSS.jpg',
  /`\$\{prefix\}-\$\{d\.getFullYear\(\)\}[^`]*\.jpg`/.test(src));
check('AR 사진 prefix chibion-ar 유지', /'chibion-ar'/.test(src));
check('iOS는 공유 시트로 사진 앱 저장', /if \(!IS_IOS\) return;[\s\S]{0,700}navigator\.share\(\{ files: \[file\] \}\)/.test(src));
check('찰흙 누를 때 애정도 보상 addTouchAffection(24, …) 유지',
  /CLAY\.press = \{[\s\S]{0,800}addTouchAffection\(24, x, y\)/.test(src));
check('케이크 높이·받침 기준 위치 유지 (0, 0.52, 0.44)',
  /propCake\.position\.set\(0, 0\.52, 0\.44\)/.test(src));
check('진행 저장 키 chibion-progress-v1 유지 (기존 사용자 데이터 호환)',
  /PROGRESS_STORAGE_KEY = 'chibion-progress-v1'/.test(src) && /format: 'chibion-progress'/.test(src));
check('코바늘 니트가 기존 texture 모드에 통합되고 별도 skin 저장 필드가 없음',
  /src="crochet-material.js"/.test(src) && /src="terrazzo-material.js"/.test(src) && /terrazzo: \{ icon: '🪨', name: '테라조 스톤'/.test(src) && /crochet: \{ icon: '🧶', name: '코바늘 니트'/.test(src) &&
  /texture: state\.bubbleOutfit \? state\.bubbleOutfit\.tex : TEXTURE\.mode/.test(src) &&
  /function applyTerrazzoTexture\(/.test(src) && /function restoreTerrazzoTexture\(/.test(src) && /clearcoat:\s*0?\.42/.test(src) &&
  !/skin: state\.skin/.test(src));
check('AR은 모든 브라우저에서 카메라 모드로 통일 (USE_WEBXR = false)', /const USE_WEBXR = false;/.test(src) && /if \(USE_WEBXR\)/.test(src));
check('인앱 브라우저(카카오톡 등) 저장 시 안내 + 외부 브라우저 열기', /kakaotalk:\/\/web\/openExternal/.test(src) && /if \(IN_APP_BROWSER\) \{/.test(src));
check('소품 손 구분: 한 손(돋보기·잠자리채·뿅망치·광선검·손선풍기) / 두 손(카메라·네잎클로버·선물상자)',
  ['magnifier', 'net', 'hammer', 'sword', 'fan'].every((id) => new RegExp(`id: '${id}'[^\\n]*grip: 'one', holdHand: 'r'`).test(src)) &&
  ['camera', 'clover', 'gift'].every((id) => new RegExp(`id: '${id}'[^\\n]*grip: 'two'`).test(src)));
check('손 소품은 모두 grip 지정 (새 소품 포함)',
  [...src.matchAll(/\{ id: '(\w+)'[^\n]*slot: 'hand'([^\n]*)/g)].every((m) => /grip: '(one|two)'/.test(m[2])) &&
  [...src.matchAll(/\{ id: '(\w+)'[^\n]*slot: 'hand'/g)].length >= 8);
check('탈것(자전거·오토바이) 모두 rideLift로 앉는 높이 지정',
  ['bike', 'moto'].every((id) => new RegExp(`id: '${id}'[^\\n]*slot: 'ride'[^\\n]*rideLift: BIKE_LIFT`).test(src)));
check("하단 바 '인사' 바로 옆에 '이름' 버튼",
  (() => { const dock = src.slice(src.indexOf('id="action-dock"'), src.indexOf('</footer>'));
    const ids = [...dock.matchAll(/<button id="([^"]+)"/g)].map((m) => m[1]); return ids[ids.indexOf('btn-jump') + 1] === 'btn-badge-name'; })());
check('인삿말 두 줄: 줄바꿈 + 말풍선 pre-line',
  /const GREETING_LINE = '안녕하세요! 세븐럭 카지노\\n마스코트 치비언입니다! 👋';/.test(src) && /#speech-text \{[^}]*white-space: pre-line/.test(src));
check("아이템 동작 버튼 이름은 '상호작용'", /const ITEM_ACTION_LABEL = '상호작용';/.test(src));
check('상호작용: 카메라·선물·잠자리채·돋보기·뿅망치·광선검',
  ['camera', 'gift', 'net', 'magnifier', 'hammer', 'sword'].every((id) => new RegExp(`\\b${id}: \\{[^\\n]*dur:`).test(src.slice(src.indexOf('const ITEM_ACTIONS'), src.indexOf('const ITEM_ACTIONS') + 3000))));
check("광선검 상호작용 대사 \"I'm your father\"", /showSpeech\("I'm your father"/.test(src));
check("딜러 코스튬 = '쇼타임 크루' 그룹", /\{ key: 'crew'/.test(src) && /id: 'dealer', name: '딜러'[^\n]*group: 'crew'/.test(src));
check("질감 기본 6칸 이름: 기본 · 털 · 레고 · 유리 · 코바늘 · 테라조 (나머지 추가 질감은 스크립트가 덧붙임)",
  ['clay"[^\\n]*>기본<', 'fur"[^\\n]*>털<', 'brick"[^\\n]*>레고<', 'glass"[^\\n]*>유리<',
    'crochet"[^\\n]*>코바늘 니트<', 'terrazzo"[^\\n]*>테라조 스톤<'].every((r) => new RegExp('data-tex="' + r).test(src)));
check('카지노(Dragon·Lotte·Coex) 배경은 AR에서 숨김 (updateBackground가 AR.mode 확인, animate에서 매 프레임 호출)',
  /const want = AR\.mode \? null : /.test(src) && /for \(const k in BG\.halls\) BG\.halls\[k\]\.visible = k === want;/.test(src)
  && /updateBackground\(\);\n\n\s*\/\/ 1\. Smooth Orbit/.test(src));
check('시점 자유 이동(옆 이동) 코드 없음 — 사용자 요청으로 롤백, 원래 조작(두 손가락 확대·위아래 시선 높이, 한 손가락 탭·회전)',
  !/lookPanX|camPanX|function panLook\(|LOOK_FREE/.test(src) && /const clampLookY = \(y\) => Math\.max\(LOOK_Y_MIN, Math\.min\(LOOK_Y_MAX, y\)\);/.test(src));
check('찰흙 모드 아이콘 = 🪨 (상단 찰흙 버튼 · 촉감 패널 · 찰흙 도구줄, 사용자 요청 2026-12-14)',
  /id="btn-clay"[\s\S]{0,300}<span>🪨<\/span>/.test(src) && /data-touch="clay"[^\n]*🪨/.test(src) && /🪨 꾹 누른 곳은 움푹/.test(src));
check('젤리·홀로그램: 글씨 판 텍스처의 투명한 바탕은 투명하게 (SEOUL·RUN 뒤 검은 사각형 방지, 2026-12-14)',
  /#ifdef USE_MAP\n[^\n]*\n\s*sA \*= texelColor\.a;\n#endif\n\s*gl_FragColor = vec4\(pow\(clamp\(sOut/.test(src));
check('하단 바 맨 오른쪽이 📷 캡처 버튼',
  (() => { const dock = src.slice(src.indexOf('id="action-dock"'), src.indexOf('</footer>'));
    const ids = [...dock.matchAll(/<button id="([^"]+)"/g)].map((m) => m[1]); return ids[ids.length - 1] === 'btn-capture'; })());

// 코스튬 다듬기 (2026-12-14): 떠 있던 띠·머리띠, 종잇장 소맷부리, 모자를 뚫던 칩 링
check('옥대·태권도 띠는 옷 표면을 따라 감김 (partBelt fit)',
  (src.match(/partBelt\([^\n]*fit: c\.lastSdf\(\)/g) || []).length >= 2); // 곤룡포(홍·청)은 한 줄에서 만들어짐
check('소맷부리 끝 도톰한 단 (partSleeves 테두리)', /function partSleeves[\s\S]{0,900}TorusGeometry\(rEnd/.test(src));
check('부산 어부 머리띠가 뒤통수 갈기까지 감쌈 (ribbonLoop wrap)', /ribbonLoop\(\{ y: Y, h: HB[^\n]*wrap \}\)/.test(src));
check('러너 모자 크라운 깊이 SZ ≥ 0.62 (칩 링이 뚫고 나오지 않게)',
  (() => { const m = src.match(/const RUNCAP = \{[^}]*SZ: ([\d.]+)/); return !!m && +m[1] >= 0.62; })());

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

(async () => {
  console.log('\n[실행 가드] 같은 기기 재접속 시 진행 상태 유지');
  const srv = await serve();
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const ctx = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
    const url = `http://127.0.0.1:${srv.address().port}/`;
    const ready = () => page.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
    await page.goto(url); await ready();
    await page.evaluate(() => { state.level = 7; state.affection = 42; saveProgress(); });
    await page.reload(); await ready();
    const after = await page.evaluate(() => ({ level: state.level, affection: Math.round(state.affection) }));
    check('새로고침 후 레벨·친밀도 유지', after.level === 7 && after.affection === 42, JSON.stringify(after));
    // 귀·볼터치·몸통·웃는 입 (사용자 요청 2026-12-15)
    {
      const b = await page.evaluate(() => {
        let earInnerMeshes = 0;
        scene.traverse((o) => { if (o.isMesh && o.material === matEarInner) earInnerMeshes++; });
        const faceHalf = Math.sqrt(FACE_R * FACE_R - CHEEK.y * CHEEK.y); // 볼터치 높이에서 얼굴 반폭
        // 정면 실루엣 반폭(깊이 방향 최대) — 골반(0.26)부터 어깨(0.88, 칩 링 옆 끝 바로 밑)까지
        const halfW = (y) => { let m = 0; for (let z = -0.3; z <= 0.35; z += 0.02) { let x = 0; while (x < 0.6 && torsoSdf(x, y, z, false) < 0) x += 0.002; m = Math.max(m, x); } return m; };
        const w = [0.26, 0.38, 0.5, 0.62, 0.74, 0.88].map(halfW);
        // 귀 홈 = 얼굴 윤곽 원에 맞춘 반원: 대칭축 = 얼굴 중심 → 귀 중심, 평평한 쪽이 얼굴 쪽, 반원의 안팎 가운데가 귀 중심
        scene.updateMatrixWorld(true);
        const ear = earGroups[1], em = ear.children.find((o) => o.isMesh), P = em.geometry.attributes.position, C = em.geometry.attributes.color;
        const inv = new THREE.Matrix4().copy(headModelGroup.matrixWorld).invert(), ec = ear.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
        const u = new THREE.Vector2(ec.x, ec.y).normalize(); let tMin = 9, tMax = -9, sMin = 9, sMax = -9;
        for (let i = 0; i < P.count; i++) {
          if (C.getX(i) > 0.97) continue; // 홈 색이 제대로 칠해진 정점
          const v = new THREE.Vector3(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(em.matrixWorld).applyMatrix4(inv);
          const t = (v.x - ec.x) * u.x + (v.y - ec.y) * u.y, sd = -(v.x - ec.x) * u.y + (v.y - ec.y) * u.x; // t: 얼굴→귀 방향, sd: 그와 수직
          tMin = Math.min(tMin, t); tMax = Math.max(tMax, t); sMin = Math.min(sMin, sd); sMax = Math.max(sMax, sd);
        }
        const earHalf = { across: +(sMax - sMin).toFixed(3), radial: +(tMax - tMin).toFixed(3), sMid: +((sMin + sMax) / 2).toFixed(3), tMid: +((tMin + tMax) / 2).toFixed(3) };
        let crotch = 0; for (let y = 0; y < 1; y += 0.002) if (torsoSdf(0, y, 0.1, false) < 0) { crotch = y; break; }
        setFace({ eyes: 'happy', mouth: 'open' }, 0.2);
        const happy = { smile: mouthSmileGroup.visible, open: mouthOpenGroup.visible };
        setFace({ eyes: 'wink', mouth: 'open' }, 0.2);
        const wink = mouthSmileGroup.visible;
        setFace({ eyes: 'surprised', mouth: 'open' }, 0.2);
        const surprised = { smile: mouthSmileGroup.visible, open: mouthOpenGroup.visible };
        setFace({}, 0.01);
        return { earInnerMeshes, earVC: matEarOuter.vertexColors === true, margin: +(faceHalf - (CHEEK.x + CHEEK.rx)).toFixed(3),
          w: w.map((v) => +v.toFixed(3)), crotch: +(crotch / 0.795).toFixed(3), earHalf, happy, wink, surprised, tongue: mouthSmileGroup.children.length };
      });
      check('귀 안쪽 = 볼록한 덩어리 없이 음영(꼭짓점 색)', b.earInnerMeshes === 0 && b.earVC, JSON.stringify({ n: b.earInnerMeshes, vc: b.earVC }));
      check('귀 홈 = 얼굴 윤곽 원에 맞춘 반원 (얼굴 중심→귀 축에 대칭 |가로 가운데| ≤ 0.01 · 귀 가운데 |축 방향 가운데| ≤ 0.03 · 폭 ≥ 깊이 × 1.6)',
        b.earHalf.across >= b.earHalf.radial * 1.6 && Math.abs(b.earHalf.sMid) <= 0.01 && Math.abs(b.earHalf.tMid) <= 0.03, JSON.stringify(b.earHalf));
      check('볼터치 바깥으로 피부가 보임 (볼터치 높이 얼굴 반폭 − 볼터치 끝 ≥ 0.08, 예전 0.047)', b.margin >= 0.08, `${b.margin}`);
      check('몸통 어깨~골반 일직선 (y 0.26~0.88 실루엣 반폭 차 ≤ 0.02, 예전 삼각형 0.36→0.25 · 엉덩이 불룩 0.360 · 어깨 0.31) + 다리 사이 홈 ≥ 몸 높이의 30% (예전 26%)', Math.max(...b.w) - Math.min(...b.w) <= 0.02 && Math.min(...b.w) >= 0.3 && b.crotch >= 0.3, JSON.stringify({ w: b.w, crotch: b.crotch }));
      check('웃는 표정(happy·wink)의 열린 입 = ω + 분홍 혀, 놀람은 동그란 입 그대로',
        b.happy.smile && !b.happy.open && b.wink && !b.surprised.smile && b.surprised.open && b.tongue >= 4, JSON.stringify(b));
    }
    // 착용 소품·코스튬·컬러 스튜디오·질감·배경도 새로고침 후 그대로 (사용자 보고 2026-12-12)
    {
      await page.evaluate(() => { state.level = 50; saveProgress(); });
      await page.reload(); await ready();
      const look = () => page.evaluate(() => ({ theme: state.activeThemeId, cos: COS.active && COS.active.id,
        acc: Object.fromEntries(Object.entries(accEquipped).filter(([, v]) => v)), tex: TEXTURE.mode, bg: BG.mode, ready: progressStorageReady }));
      await page.evaluate(() => {
        const pick = (slot) => ACCESSORIES.find((a) => a.slot === slot && accessoryItemUnlocked(a));
        ['head', 'neck', 'hand'].forEach((sl) => { const d = pick(sl); if (d && accEquipped[sl] !== d.id) equipAccessory(d.id); });
        setCostume(COSTUMES.find((c) => costumeUnlocked(c)).id);
        applyColorTheme(COLOR_THEMES[3].id, true);
        setTexture('brick', { silent: true }); setBackground('studio', { silent: true });
      });
      const before = await look();
      await page.reload(); await ready();
      const restored = await look();
      check('새로고침 후 착용 소품·코스튬·컬러·질감·배경 유지', JSON.stringify(before) === JSON.stringify(restored) && restored.ready,
        JSON.stringify(restored));
      // 복원 중 한 항목이 오류를 내도 나머지는 복원되고 저장은 계속 켜져 있어야 한다
      // (예전엔 오류 하나로 저장이 세션 내내 꺼져 이후 바꾼 설정이 새로고침 때 모두 사라졌다).
      check('복원은 항목별 try/catch + 실패 항목 재시도 + 저장 재개',
        /sections\.forEach\(\(\[name, run\]\) => \{\s*try \{ run\(\); \}/.test(src) && /const finish = \(\) => \{ progressStorageReady = true; saveProgress\(\); \};/.test(src));
      const seeded = await page.evaluate(() => { progressStorageReady = false; /* 새로고침 직전 pagehide 저장이 손상 데이터를 덮어쓰지 않게 */ const raw = JSON.parse(localStorage.getItem('chibion-progress-v1')); raw.costumeId = 'constructor'; /* COS_BY_ID.constructor → 복원 중 TypeError */ localStorage.setItem('chibion-progress-v1', JSON.stringify(raw)); return true; });
      await page.reload(); await ready();
      await page.waitForFunction(() => progressStorageReady === true, null, { timeout: 5000 }).catch(() => {});
      const partial = await look();
      check('저장 데이터 일부가 깨져도 나머지 복원 + 저장 유지', seeded && partial.ready && partial.cos === null && partial.theme === before.theme &&
        JSON.stringify(partial.acc) === JSON.stringify(before.acc) && partial.tex === before.tex, JSON.stringify(partial));
      await page.evaluate(() => { setCostume(null); Object.keys(accEquipped).forEach((s) => { if (accEquipped[s]) equipAccessory(accEquipped[s]); });
        applyColorTheme('original', true); setTexture('clay', { silent: true }); setBackground('casino', { silent: true }); });
    }
    console.log('\n[실행 가드] 테라조 스톤: 심리스 칩 맵 · 캐릭터 파츠 · 받침대 · 복원');
    {
      await page.evaluate(() => {
        state.level = 50;
        window.__terrazzoRingUvOriginal = maneRingGeo.attributes.uv;
        window.__terrazzoPedestalSnapshot = [topDisc,midRing,baseFoot,plateMesh].map(o => ({
          mesh:o, material:o.material, geometry:o.geometry, parent:o.parent,
          position:o.position.clone(), rotation:o.rotation.clone(), scale:o.scale.clone(),
          uv:o.geometry.attributes.uv
        }));
        window.__terrazzoPedestalGroupSnapshot = {
          position:pedestalGroup.position.clone(), rotation:pedestalGroup.rotation.clone(),
          scale:pedestalGroup.scale.clone(), parent:pedestalGroup.parent
        };
        toggleTexturePanel(true);
      });
      await page.locator('#texture-grid [data-tex="terrazzo"]').click();
      const stone = await page.evaluate(() => ({ active: TEXTURE.mode === 'terrazzo' && TERRAZZO_TEXTURE.active,
        body: torsoMesh.material.isMeshPhysicalMaterial && torsoMesh.material.map && torsoMesh.material.bumpMap && torsoMesh.material.roughnessMap,
        face: faceMesh.material.userData.terrazzo === true, ring: maneRing.material.userData.terrazzo === true && !!maneRing.material.map,
        ringUvReparameterized: maneRingGeo.attributes.uv !== window.__terrazzoRingUvOriginal && maneRingGeo.attributes.uv.count === maneRingGeo.attributes.position.count
          && TERRAZZO_TEXTURE.ringUvOriginal === window.__terrazzoRingUvOriginal,
        pedestalUnchanged: [topDisc,midRing,baseFoot,plateMesh].every((o,i) => {
          const p=window.__terrazzoPedestalSnapshot[i];
          return o===p.mesh && o.material===p.material && o.geometry===p.geometry && o.parent===p.parent
            && o.position.distanceTo(p.position)<1e-8 && o.rotation.equals(p.rotation) && o.scale.distanceTo(p.scale)<1e-8
            && o.geometry.attributes.uv===p.uv && !o.material.userData.terrazzo;
        }) && pedestalGroup.position.distanceTo(window.__terrazzoPedestalGroupSnapshot.position)<1e-8
          && pedestalGroup.rotation.equals(window.__terrazzoPedestalGroupSnapshot.rotation)
          && pedestalGroup.scale.distanceTo(window.__terrazzoPedestalGroupSnapshot.scale)<1e-8
          && pedestalGroup.parent===window.__terrazzoPedestalGroupSnapshot.parent,
        bodyChips: torsoMesh.material.userData.terrazzoOptions.chipCount===220 && torsoMesh.material.userData.terrazzoOptions.chipSizeScale===1.72 && torsoMesh.material.userData.terrazzoOptions.chipOpacity===.92,
        bodyPalette: ['#C45C3E','#DFB14B','#9A968E','#FAF6EE'].every(c=>torsoMesh.material.userData.terrazzoOptions.chipColors.includes(c)),
        ringFlecks: maneRing.material.userData.terrazzoOptions.chipSizeScale===.70 && maneRing.material.userData.terrazzoOptions.chipScaleX===.34 && maneRing.material.userData.terrazzoOptions.chipCount===1720 && maneRing.material.userData.terrazzoOptions.chipOpacity===.85,
        
        maps: [torsoMesh.material.map,torsoMesh.material.bumpMap,torsoMesh.material.roughnessMap].every(t => t.wrapS === THREE.RepeatWrapping && t.wrapT === THREE.RepeatWrapping),
        finish: torsoMesh.material.roughness === .32 && torsoMesh.material.metalness === .02 && torsoMesh.material.clearcoat === .42 && torsoMesh.material.bumpScale === .008,
        ringPalette: (() => { const d=maneRing.material.map.image.getContext('2d').getImageData(0,80,512,1).data; let gold=0,red=0; for(let x=0;x<512;x++){const r=d[x*4],gg=d[x*4+1],b=d[x*4+2];if(r>180&&gg>115&&gg<205&&b<130)gold++;if(r>120&&r<220&&gg<105&&b<105)red++;} return gold>12&&red>12; })(),
        orangeMane: backManeMesh.material === TERRAZZO_TEXTURE.materials.orange && bangsMesh.material === TERRAZZO_TEXTURE.materials.forelock && tailTip.material === TERRAZZO_TEXTURE.materials.tailTip
          && TERRAZZO_TEXTURE.materials.orange.userData.terrazzoOptions.chipCount === 300
          && TERRAZZO_TEXTURE.materials.orange.userData.terrazzoOptions.chipOpacity < TERRAZZO_TEXTURE.materials.forelock.userData.terrazzoOptions.chipOpacity,
        bead: (() => {let n=0;faceFeatures.traverse(o=>{if(o.isMesh&&o.material===TERRAZZO_TEXTURE.materials.bead)n++;});return n>=2&&TERRAZZO_TEXTURE.materials.bead.roughness===.08&&TERRAZZO_TEXTURE.materials.bead.metalness===.15;})(),
        blush: rightCheek.material === TERRAZZO_TEXTURE.materials.blush && rightCheek.material.roughness === .45,
        embroidery: browL.children[0].material === TERRAZZO_TEXTURE.materials.inlay && mouthLeft.children[0].material === TERRAZZO_TEXTURE.materials.inlay }));
      check('테라조 선택 시 캐릭터 파츠와 카지노 링만 물리 재질로 전환', stone.active && stone.body && stone.face && stone.ring && stone.ringUvReparameterized, JSON.stringify(stone));
      check('단상은 테라조 선택 중에도 기본 재질·메시·UV·위치·회전·크기 그대로 유지', stone.pedestalUnchanged, String(stone.pedestalUnchanged));
      check('테라조 Color·Roughness·Bump 맵 RepeatWrapping + 반광 PBR 값', stone.maps && stone.finish, JSON.stringify({maps:stone.maps,finish:stone.finish}));
      await page.evaluate(() => {
        window.__terrazzoPaletteBeforeStudio = {
          ring: maneRing.material, rear: backManeMesh.material, bangs: bangsMesh.material, tail: tailTip.material
        };
        applyColorTheme('vip', true);
      });
      const studioTerrazzo = await page.evaluate(() => {
        const t = COLOR_THEMES.find((x) => x.id === state.activeThemeId);
        const firstSwap = Object.entries({
          ring: maneRing.material, rear: backManeMesh.material, bangs: bangsMesh.material, tail: tailTip.material
        }).every(([key, material]) => material !== window.__terrazzoPaletteBeforeStudio[key]);
        applyColorTheme('sky', true);
        const second = COLOR_THEMES.find((x) => x.id === state.activeThemeId);
        const secondSwap = maneRing.material.userData.baseColor === second.baseHex
          && backManeMesh.material.userData.baseColor === second.darkHex
          && bangsMesh.material.userData.baseColor === second.baseHex
          && tailTip.material.userData.baseColor === second.baseHex;
        return {
          active: TEXTURE.mode === 'terrazzo' && TERRAZZO_TEXTURE.active,
          ring: maneRing.material === TERRAZZO_TEXTURE.materials.ring
            && maneRing.material.userData.baseColor === second.baseHex
            && maneRing.material.userData.terrazzoOptions.stripeColor === second.stripeHex,
          rear: backManeMesh.material === TERRAZZO_TEXTURE.materials.orange
            && backManeMesh.material.userData.baseColor === second.darkHex,
          bangs: bangsMesh.material === TERRAZZO_TEXTURE.materials.forelock
            && bangsMesh.material.userData.baseColor === second.baseHex,
          tail: tailTip.material === TERRAZZO_TEXTURE.materials.tailTip
            && tailTip.material.userData.baseColor === second.baseHex,
          firstSwap, secondSwap
        };
      });
      check('테라조 착용 중 컬러 스튜디오가 링·뒷갈기·앞머리·꼬리 재질을 연속 교체하며 실시간 반영됨',
        studioTerrazzo.active && studioTerrazzo.ring && studioTerrazzo.rear && studioTerrazzo.bangs
          && studioTerrazzo.tail && studioTerrazzo.firstSwap && studioTerrazzo.secondSwap,
        JSON.stringify(studioTerrazzo));
      await page.evaluate(() => applyColorTheme('original', true));
      check('몸통 칩 크기·컬러가 사진 기준(테라코타·머스터드·웜그레이·오프화이트)', stone.bodyChips && stone.bodyPalette, JSON.stringify({chips:stone.bodyChips,palette:stone.bodyPalette}));
      check('갈기 링의 석재 칩이 정면·측면 UV에서 읽히는 크기로 매핑', stone.ringFlecks, String(stone.ringFlecks));
      check('갈기 링은 머스터드·레드 16분할을 유지하며 석재 칩이 들어감', stone.ringPalette, String(stone.ringPalette));
      check('앞머리·뒷갈기·꼬리 끝은 테라코타 오렌지 테라조', stone.orangeMane, String(stone.orangeMane));
      check('유광 흑요석 비즈 눈·핑크 스톤 볼터치·검정 자수 디테일', stone.bead && stone.blush && stone.embroidery, JSON.stringify({bead:stone.bead,blush:stone.blush,embroidery:stone.embroidery}));
      await page.locator('#texture-grid [data-tex="clay"]').click();
      const restored = await page.evaluate(() => ({ inactive: !TERRAZZO_TEXTURE.active && TEXTURE.mode === 'clay', torso: torsoMesh.material === matTorso, face: faceMesh.material === matFace, ring: maneRing.material === matManeRing && maneRingGeo.attributes.uv === window.__terrazzoRingUvOriginal, pedestal: [topDisc,midRing,baseFoot,plateMesh].every((o,i) => {
          const p=window.__terrazzoPedestalSnapshot[i];
          return o===p.mesh && o.material===p.material && o.geometry===p.geometry && o.parent===p.parent
            && o.position.distanceTo(p.position)<1e-8 && o.rotation.equals(p.rotation) && o.scale.distanceTo(p.scale)<1e-8
            && o.geometry.attributes.uv===p.uv;
        }) && pedestalGroup.position.distanceTo(window.__terrazzoPedestalGroupSnapshot.position)<1e-8
          && pedestalGroup.rotation.equals(window.__terrazzoPedestalGroupSnapshot.rotation)
          && pedestalGroup.scale.distanceTo(window.__terrazzoPedestalGroupSnapshot.scale)<1e-8 }));
      check('기본 질감으로 돌아오면 캐릭터와 받침대 원본 재질 완전 복원', restored.inactive && restored.torso && restored.face && restored.ring && restored.pedestal, JSON.stringify(restored));
    }

    await page.evaluate(() => { state.level = 1; state.affection = 0; saveProgress(); });
    check('페이지 JS 오류 없음', errors.length === 0, errors.join(' | '));
    // ---- 👋 인사: 점프 없이 인삿말 + 손 흔들기 / 두 손 가득이면 인삿말만 ----
    console.log('\n[실행 가드] 은하수 레진: 절차적 PBR · 금색 이목구비 · UV 애니메이션 · 모드 격리');
    {
      const original = await page.evaluate(() => {
        const saved = { level: state.level, mode: TEXTURE.mode, theme: state.activeThemeId };
        window.__galaxyOriginals = {
          torso: torsoMesh.material, face: faceMesh.material, bangs: bangsMesh.material,
          backMane: backManeMesh.material, tail: tailTip.material, ring: maneRing.material, ringGeometry: maneRing.geometry,
          cheek: leftCheek.material, brow: browL.children[0].material, mouth: mouthLeft.children[0].material
        };
        window.__galaxyPedestal = [topDisc, midRing, baseFoot, plateMesh].map((m) => ({
          material: m.material, geometry: m.geometry, position: m.position.clone(),
          rotation: m.rotation.clone(), scale: m.scale.clone(), uv: m.geometry.attributes.uv
        }));
        state.level = 50;
        renderTextureGrid();
        toggleTexturePanel(true);
        return saved;
      });
      await page.locator('#texture-grid [data-tex="galaxy"]').click();
      const applied = await page.evaluate(() => {
        let goldCount = 0;
        faceFeatures.traverse((m) => { if (m.isMesh && m.material === galaxyGoldFeatureMaterial) goldCount++; });
        const ring = GALAXY_TEXTURE.materials.ring;
        const pupil = eyesNormal.children[0].children[0];
        return {
          active: TEXTURE.mode === 'galaxy' && GALAXY_TEXTURE.active,
          face: faceMesh.material.userData.galaxyBaseColor === '#15143A',
          body: torsoMesh.material.userData.galaxyBaseColor === '#15143A',
          ears: (() => { let n=0; characterRoot.traverse((m)=>{if(m.isMesh && m.material===GALAXY_TEXTURE.materials.ears)n++;}); return n>0; })(),
          amberParts: bangsMesh.material.userData.galaxyBaseColor === '#461505'
            && backManeMesh.material.userData.galaxyBaseColor === '#461505'
            && tailTip.material.userData.galaxyBaseColor === '#461505',
          ringStripe: ring.userData.galaxyRingPattern === true
            && ring.userData.galaxyStripeCount === 16
            && ring.userData.galaxyStripeColors[0] === '#BD7B08'
            && ring.userData.galaxyStripeColors[1] === '#790024',
          // V runs by arc length around the whole cross-section (user 2026-12-21). Every
          // angular row must rise monotonically with no jump (the old table jumped .30 -> .70
          // at each bevel/side-wall junction, which drew two lines around the ring's side),
          // and the closing vertex must sit exactly one texture repeat after vertex 0.
          ringProfileUv: (() => {
            const geometry = maneRing.geometry;
            const uv = geometry && geometry.attributes.uv;
            if (geometry === maneRingGeo || !geometry || !geometry.userData.galaxyProfileUV
              || geometry.userData.ringProfileCount !== 29 || !uv
              || uv.count !== geometry.attributes.position.count || uv.count % 29 !== 0) return false;
            const rows = uv.count / 29;
            for (let row = 0; row < rows; row++) {
              const o = row * 29;
              for (let i = 1; i < 29; i++) {
                const step = uv.getY(o + i) - uv.getY(o + i - 1);
                if (!(step > 0) || step > 0.3) return false;
              }
              if (Math.abs(uv.getY(o + 28) - uv.getY(o) - 1) > 1e-5) return false;
            }
            return true;
          })(),
          ringPigmentContrast: (() => {
            const canvas = ring.map && ring.map.image;
            if (!canvas || !canvas.getContext) return false;
            const ctx = canvas.getContext('2d');
            const segment = canvas.width / 16;
            // Average a patch per sector: single pixels can land on a glitter flake.
            const avg = (cx, cy) => {
              const d = ctx.getImageData(Math.floor(cx - 6), Math.floor(cy - 6), 12, 12).data, s = [0, 0, 0];
              for (let i = 0; i < d.length; i += 4) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; }
              return s.map((v) => v / (d.length / 4));
            };
            const gold = avg(segment * 0.5, canvas.height * 0.50);
            const crimson = avg(segment * 1.5, canvas.height * 0.50);
            return gold[0] > 150 && gold[1] > 100 && gold[2] < 140
              && crimson[0] > 70 && crimson[0] < 200 && crimson[1] < 80 && crimson[2] < 120;
          })(),
          // The crimson tile must cover the outer side wall's full width in one piece and
          // start/end on the faces, so no pigment edge sits on a bevel or the side wall.
          ringContinuousPigmentEdges: (() => {
            const canvas = ring.map && ring.map.image;
            const geometry = maneRing.geometry, uv = geometry.attributes.uv;
            const band = ring.userData.galaxyRingJewelBand;
            if (!canvas || !canvas.getContext || !band) return false;
            const v = (i) => uv.getY(i);
            // profile vertices 7..20 = front outer edge, outer bevels, side wall, rear outer edge
            if (!(band[0] < v(7) && band[1] > v(20))) return false;
            const ctx = canvas.getContext('2d');
            const x = Math.floor(canvas.width * (1.5 / 16));
            for (let i = 7; i <= 20; i++) {
              const y = Math.min(canvas.height - 1, Math.floor((1 - v(i)) * canvas.height));
              const d = ctx.getImageData(x - 4, Math.max(0, y - 2), 8, 4).data;
              let r = 0, g = 0;
              for (let k = 0; k < d.length; k += 4) { r += d[k]; g += d[k + 1]; }
              if (!(r > g * 1.8)) return false;
            }
            return true;
          })(),
          ringFeatheredGlowEdges: (() => {
            // No horizontal glow band: the emissive map has no row that is lit across all sectors.
            const canvas = ring.emissiveMap && ring.emissiveMap.image;
            if (!canvas || !canvas.getContext) return false;
            const ctx = canvas.getContext('2d');
            const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
            let lit = 0;
            for (let y = 0; y < canvas.height; y += 2) {
              let dark = false;
              for (let x = 0; x < canvas.width && !dark; x += 8) {
                const i = (y * canvas.width + x) * 4;
                if (Math.max(data[i], data[i + 1], data[i + 2]) < 40) dark = true;
              }
              if (!dark) lit++;
            }
            return lit === 0;
          })(),
          ringShaderHasNoHardcodedStreaks: (() => {
            const shaderSource = ring.onBeforeCompile.toString();
            return !shaderSource.includes('chibiRingSoftbox') && !shaderSource.includes('chibiRingHotspot');
          })(),
          ringNebulaMarbling: ring.userData.galaxyRingNebula === true
            && ring.userData.galaxyRingNebulaClouds >= 160
            && (() => {
              const canvas = ring.map && ring.map.image;
              if (!canvas || !canvas.getContext) return false;
              const ctx = canvas.getContext('2d');
              const x0 = 2, x1 = Math.floor(canvas.width / 16) - 2;
              let min = 255, max = 0;
              for (let y = Math.floor(canvas.height * 0.33); y < canvas.height * 0.67; y += 7) {
                for (let x = x0; x < x1; x += 3) {
                  const p = ctx.getImageData(x, y, 1, 1).data;
                  const luma = Math.round(p[0] * 0.2126 + p[1] * 0.7152 + p[2] * 0.0722);
                  min = Math.min(min, luma); max = Math.max(max, luma);
                }
              }
              return max - min > 55;
            })(),
          ringSoftEnvironment: !!ring.envMap && ring.envMap !== scene.environment
            && ring.userData.galaxyRingNoStripEnvironment === true,
          ringGloss: ring.isMeshPhysicalMaterial && ring.roughness === 0.18
            && ring.clearcoat === 0.82 && ring.clearcoatRoughness === 0.07
            && ring.envMapIntensity === 0.62 && ring.userData.galaxyEmissiveIntensity === 0.16,
          pbr: faceMesh.material.isMeshPhysicalMaterial && faceMesh.material.clearcoat === 1
            && faceMesh.material.roughness === 0.14 && !!faceMesh.material.emissiveMap
            && !!faceMesh.material.roughnessMap,
          cheeks: leftCheek.material.userData.galaxyBaseColor === '#F48FB1'
            && leftCheek.material.emissiveMap && leftCheek.material.emissiveIntensity === 0.22,
          goldFace: browL.children[0].material === galaxyGoldFeatureMaterial
            && mouthLeft.children[0].material === galaxyGoldFeatureMaterial && goldCount >= 8
            && faceFeatures.parent === headModelGroup,
          goldEyes: galaxyEyeRings.length >= 4 && galaxyEyeRings.every((r) => r.visible && r.material === galaxyGoldFeatureMaterial)
            && pupil.material === matEyeBlack,
          mouthCavityKeptDark: openBack.material === matDarkBrown,
          pedestalUnchanged: [topDisc, midRing, baseFoot, plateMesh].every((m, i) => {
            const p = window.__galaxyPedestal[i];
            return m.material === p.material && m.geometry === p.geometry
              && m.position.distanceTo(p.position) < 1e-8 && m.rotation.equals(p.rotation)
              && m.scale.distanceTo(p.scale) < 1e-8 && m.geometry.attributes.uv === p.uv;
          }),
          savedTexture: restoredTextureMode({ texture: 'galaxy' }) === 'galaxy'
        };
      });
      check('은하수 선택 시 얼굴·몸통·귀·앞머리·뒷갈기·꼬리 끝의 전용 레진 재질 적용',
        applied.active && applied.face && applied.body && applied.ears && applied.amberParts, JSON.stringify(applied));
      check('카지노 칩 링 16분할 골드·크림슨 레진 인레이와 매끄러운 PBR 클리어코트',
        applied.ringStripe && applied.ringGloss && applied.ringShaderHasNoHardcodedStreaks && applied.ringSoftEnvironment,
        JSON.stringify({ ringStripe: applied.ringStripe, ringGloss: applied.ringGloss, cleanShader: applied.ringShaderHasNoHardcodedStreaks, noStripEnvironment: applied.ringSoftEnvironment }));
      check('은하수 링 앞면·외측 360도·뒷면의 16분할 패턴이 전 폭으로 이어짐',
        applied.ringProfileUv, JSON.stringify({ ringProfileUv: applied.ringProfileUv }));
      check('골드와 크림슨 레진 안료의 실제 텍스처 픽셀 대비가 충분함',
        applied.ringPigmentContrast, String(applied.ringPigmentContrast));
      check('은하수 링 크림슨 타일이 옆면 전 폭을 한 조각으로 덮고(옆면 선 없음) 가로 발광선 없이 은하 구름이 유지됨',
        applied.ringContinuousPigmentEdges && applied.ringFeatheredGlowEdges && applied.ringNebulaMarbling,
        JSON.stringify({ pigment: applied.ringContinuousPigmentEdges, featheredGlow: applied.ringFeatheredGlowEdges, marbling: applied.ringNebulaMarbling }));
      check('본체 Color·Emissive·Roughness 맵은 기존 PBR 구성 유지',
        applied.pbr, String(applied.pbr));
      check('눈썹·코·ω 입은 골드, 눈동자는 블랙 + 골드 림, 입 안쪽은 다크 유지',
        applied.goldFace && applied.goldEyes && applied.mouthCavityKeptDark, JSON.stringify({ goldFace: applied.goldFace, goldEyes: applied.goldEyes, mouthCavityKeptDark: applied.mouthCavityKeptDark }));
      check('얼굴 이목구비는 headModelGroup 하위에서 유지되고 볼터치는 은은한 핑크 발광',
        applied.goldFace && applied.cheeks, JSON.stringify({ goldFace: applied.goldFace, cheeks: applied.cheeks }));
      check('은하수 모드에서도 2단 받침대 재질·형상·변환·UV는 그대로',
        applied.pedestalUnchanged, String(applied.pedestalUnchanged));
      check('저장된 texture=galaxy는 레벨 조건을 통과하면 복원 가능', applied.savedTexture, String(applied.savedTexture));

      const flow = await page.evaluate(() => {
        const m = GALAXY_TEXTURE.materials.body;
        const before = m.map.offset.clone();
        const emissiveBefore = m.emissiveMap.offset.clone();
        const orange = GALAXY_TEXTURE.materials.backMane;
        const orangeBefore = orange.map.offset.clone();
        window.ChibionGalaxy.updateGalaxyAnimation(0.05, 2.0);
        return {
          bodyMoved: m.map.offset.distanceTo(before) > 0,
          emissiveSynced: m.map.offset.distanceTo(m.emissiveMap.offset) < 1e-8
            && m.emissiveMap.offset.distanceTo(emissiveBefore) > 0,
          orangeMoved: orange.map.offset.distanceTo(orangeBefore) > 0,
          differentSpeed: m.userData.galaxyFlowSpeedX !== orange.userData.galaxyFlowSpeedX
        };
      });
      check('Color·Emissive UV가 함께 부드럽게 흐르고 오렌지 파츠는 다른 속도로 유영',
        flow.bodyMoved && flow.emissiveSynced && flow.orangeMoved && flow.differentSpeed, JSON.stringify(flow));

      const studio = await page.evaluate(() => {
        const old = {
          ring: GALAXY_TEXTURE.materials.ring,
          forelock: GALAXY_TEXTURE.materials.forelock,
          backMane: GALAXY_TEXTURE.materials.backMane,
          tailTip: GALAXY_TEXTURE.materials.tailTip
        };
        applyColorTheme('sky', true);
        const next = {
          ring: GALAXY_TEXTURE.materials.ring,
          forelock: GALAXY_TEXTURE.materials.forelock,
          backMane: GALAXY_TEXTURE.materials.backMane,
          tailTip: GALAXY_TEXTURE.materials.tailTip
        };
        const result = {
          modeStillGalaxy: TEXTURE.mode === 'galaxy' && GALAXY_TEXTURE.active,
          ringReplaced: next.ring !== old.ring
            && next.ring.userData.galaxyStripeColors[0] === '#1BA3E8'
            && next.ring.userData.galaxyStripeColors[1] === '#F5D22E'
            && maneRing.geometry.userData.galaxyProfileUV === true
            // Theme swap keeps the arc-length profile UV (vertex 6 = front face inner edge = V 0).
            && Math.abs(maneRing.geometry.attributes.uv.getY(6)) < 1e-5
            && Math.abs(maneRing.geometry.attributes.uv.getY(28) - maneRing.geometry.attributes.uv.getY(0) - 1) < 1e-5
            && Array.isArray(next.ring.userData.galaxyRingJewelBand),
          forelockReplaced: next.forelock !== old.forelock
            && next.forelock.userData.galaxyBaseColor === '#0C78B8'
            && bangsMesh.material === next.forelock,
          backManeReplaced: next.backMane !== old.backMane
            && next.backMane.userData.galaxyBaseColor === '#0C78B8'
            && backManeMesh.material === next.backMane,
          tailReplaced: next.tailTip !== old.tailTip
            && next.tailTip.userData.galaxyBaseColor === '#0C78B8'
            && tailTip.material === next.tailTip
        };
        applyColorTheme('original', true);
        return result;
      });
      check('은하수 모드에서 Color Studio가 링·앞머리·뒷갈기·꼬리 끝 네 파츠를 실시간 갱신',
        studio.modeStillGalaxy && studio.ringReplaced && studio.forelockReplaced
          && studio.backManeReplaced && studio.tailReplaced, JSON.stringify(studio));

      await page.evaluate(() => setTexture('clay', { silent: true }));
      const restored = await page.evaluate(() => ({
        inactive: TEXTURE.mode === 'clay' && !GALAXY_TEXTURE.active,
        originalMeshes: torsoMesh.material === window.__galaxyOriginals.torso
          && faceMesh.material === window.__galaxyOriginals.face
          && bangsMesh.material === window.__galaxyOriginals.bangs
          && backManeMesh.material === window.__galaxyOriginals.backMane
          && tailTip.material === window.__galaxyOriginals.tail
          && maneRing.material === window.__galaxyOriginals.ring
          && maneRing.geometry === window.__galaxyOriginals.ringGeometry
          && leftCheek.material === window.__galaxyOriginals.cheek,
        featuresRestored: browL.children[0].material === window.__galaxyOriginals.brow
          && mouthLeft.children[0].material === window.__galaxyOriginals.mouth
          && galaxyEyeRings.every((r) => !r.visible),
        cacheReleased: window.ChibionGalaxy.stats().cachedTextureSets === 0
          && window.ChibionGalaxy.stats().references === 0
      }));
      check('기본 질감 복귀 시 모든 원본 메시·이목구비 재질 복원 및 은하수 텍스처 캐시 해제',
        restored.inactive && restored.originalMeshes && restored.featuresRestored && restored.cacheReleased, JSON.stringify(restored));

      const isolation = await page.evaluate(() => {
        setTexture('crochet', { silent: true });
        const crochetForelock = bangsMesh.material.userData.crochet === true;
        setTexture('terrazzo', { silent: true });
        const terrazzoForelock = bangsMesh.material.userData.terrazzo === true
          && !bangsMesh.material.userData.crochet;
        setTexture('galaxy', { silent: true });
        const galaxyForelock = bangsMesh.material.userData.galaxyMaterial === true
          && !bangsMesh.material.userData.crochet && !bangsMesh.material.userData.terrazzo;
        setTexture('clay', { silent: true });
        return {
          crochetForelock, terrazzoForelock, galaxyForelock,
          clean: !CROCHET_TEXTURE.active && !TERRAZZO_TEXTURE.active && !GALAXY_TEXTURE.active
        };
      });
      check('코바늘·테라조·은하수 앞머리 재질이 서로 전염되지 않고 모드 전환마다 독립 복원',
        isolation.crochetForelock && isolation.terrazzoForelock && isolation.galaxyForelock && isolation.clean,
        JSON.stringify(isolation));
      await page.evaluate((saved) => {
        if (TEXTURE.mode !== saved.mode) setTexture(saved.mode, { silent: true });
        if (state.activeThemeId !== saved.theme) applyColorTheme(saved.theme, true);
        state.level = saved.level;
        renderTextureGrid();
        toggleTexturePanel(false);
      }, original);
    }

    console.log('\n[실행 가드] 코바늘 니트 질감: 선택 · PBR 맵 · 비즈 눈 · texture 저장 호환');
    {
      const initial = await page.evaluate(() => TEXTURE.mode);
      await page.evaluate(() => { window.__chibionBackUvBeforeCrochet = backManeGeo.attributes.uv; window.__chibionBangsMaterialBeforeCrochet = bangsMesh.material; window.__chibionBangsUvBeforeCrochet = bangsGeo.attributes.uv; window.__chibionRingGeometryBeforeCrochet = maneRing.geometry; window.__crochetRingMapBeforeStudio = null; state.level = 50; state.unlockedFur = true; document.getElementById('btn-fur').click(); });
      await page.locator('#texture-grid [data-tex="crochet"]').click();
      const crochet = await page.evaluate(() => ({
        active: TEXTURE.mode === 'crochet' && CROCHET_TEXTURE.active,
        bodyPhysical: torsoMesh.material.isMeshPhysicalMaterial && torsoMesh.material.userData.crochetPart === 'torso',
        facePhysical: faceMesh.material.isMeshPhysicalMaterial && faceMesh.material.userData.crochetPart === 'face',
        uv: !!faceGeo.attributes.uv && faceGeo.attributes.uv.count === faceGeo.attributes.position.count,
        maps: !!torsoMesh.material.map && !!torsoMesh.material.bumpMap && !!torsoMesh.material.roughnessMap,
        wrapping: torsoMesh.material.bumpMap.wrapS === THREE.RepeatWrapping && torsoMesh.material.bumpMap.wrapT === THREE.RepeatWrapping,
        bump: torsoMesh.material.bumpScale >= 0.05 && torsoMesh.material.bumpScale <= 0.06,
        wool: torsoMesh.material.roughness === 0.96 && torsoMesh.material.metalness === 0 && !!torsoMesh.material.sheen && torsoMesh.material.sheen.isColor && torsoMesh.material.userData.crochetSheen === 0.32 && torsoMesh.material.userData.crochetSheenRoughness === 0.86,
        ring: maneRing.material.userData.crochetPart === 'chip-mane' && maneRing.material.map === CROCHET_TEXTURE.ringMap && maneRing.material.bumpMap === CROCHET_TEXTURE.ringBumpMap && maneRing.material.roughnessMap === CROCHET_TEXTURE.ringRoughnessMap,
        ringFullBandMap: CROCHET_TEXTURE.ringMap && CROCHET_TEXTURE.ringMap.image.width === 3072 && CROCHET_TEXTURE.ringMap.image.height === 384,
        ringSideStitches: maneRing.geometry !== maneRingGeo && maneRing.geometry.userData.crochetProfileUV === true
          && Math.abs(maneRing.geometry.attributes.uv.getY(13)) < 1e-5
          && Math.abs(maneRing.geometry.attributes.uv.getY(14) - 1) < 1e-5
          && Math.abs(maneRing.geometry.attributes.uv.getY(27)) < 1e-5
          && Math.abs(maneRing.geometry.attributes.uv.getY(28) - 1) < 1e-5,
        ringRearFace: maneRing.geometry.attributes.uv.getY(20) > 0.80
          && maneRing.geometry.attributes.uv.getY(21) < 0.20
          && maneRing.geometry.attributes.uv.getY(20) - maneRing.geometry.attributes.uv.getY(21) > 0.60
          && Math.abs(maneRing.geometry.attributes.uv.getY(20) - maneRingGeo.attributes.uv.getY(20)) < 1e-5
          && Math.abs(maneRing.geometry.attributes.uv.getY(21) - maneRingGeo.attributes.uv.getY(21)) < 1e-5,
        ringProfileSeam: Math.abs(maneRing.geometry.attributes.uv.getY(0)) < 1e-5
          && Math.abs(maneRing.geometry.attributes.uv.getY(28) - 1) < 1e-5,
        backManeRadial: backManeMesh.material === CROCHET_TEXTURE.materials.backMane && backManeMesh.material.map === CROCHET_TEXTURE.backManeMaps.map && CROCHET_TEXTURE.uvOriginals.has(backManeGeo),
        forelockWool: bangsMesh.material === CROCHET_TEXTURE.materials.forelock && bangsMesh.material.bumpScale >= 0.06
          && CROCHET_TEXTURE.meshOriginals.get(bangsMesh) === window.__chibionBangsMaterialBeforeCrochet
          && CROCHET_TEXTURE.uvOriginals.get(bangsGeo) === window.__chibionBangsUvBeforeCrochet,
        bead: (() => { let n = 0; faceFeatures.traverse((o) => { if (o.isMesh && o.material === CROCHET_TEXTURE.materials.bead) n++; }); return n >= 2; })(),
        blush: rightCheek.material.userData.crochetPart === 'blush-felt' && rightCheek.material.roughness === 0.98,
        embroidery: browL.children[0].material === CROCHET_TEXTURE.materials.embroidery && mouthLeft.children[0].material === CROCHET_TEXTURE.materials.embroidery,
        tileActive: document.querySelector('#texture-grid [data-tex="crochet"]').classList.contains('active'),
        skinButtonAbsent: !document.getElementById('btn-skin'),
        cache: window.ChibionCrochet.stats()
      }));
      const compatibility = await page.evaluate(() => ({
        migrated: restoredTextureMode({ skin: 'crochet', texture: 'fur' }) === 'crochet',
        oldTextureStillWorks: restoredTextureMode({ texture: 'brick' }) === 'brick',
        classicSkin: restoredTextureMode({ skin: 'classic' }) === 'clay',
        terrazzoSkin: restoredTextureMode({ skin: 'terrazzo' }) === 'terrazzo',
        invalidSkinFallsBack: restoredTextureMode({ skin: 'broken', texture: 'terrazzo', furOn: true }) === 'clay',
        invalidTextureFallsBack: restoredTextureMode({ texture: 'unknown', furOn: true }) === 'clay',
        missingFieldsDefault: restoredTextureMode({}) === 'clay',
        legacyFurStillWorks: restoredTextureMode({ furOn: true }) === 'fur'
      }));
      await page.evaluate(() => { setTexture('clay', { silent: true }); });
      const classic = await page.evaluate(() => TEXTURE.mode === 'clay' && !CROCHET_TEXTURE.active
        && torsoMesh.material === matTorso && backManeMesh.material === matClayVertex
        && backManeGeo.attributes.uv === window.__chibionBackUvBeforeCrochet
        && bangsMesh.material === window.__chibionBangsMaterialBeforeCrochet
        && bangsGeo.attributes.uv === window.__chibionBangsUvBeforeCrochet
        && maneRing.geometry === window.__chibionRingGeometryBeforeCrochet
        && !CROCHET_TEXTURE.ringGeometry && !CROCHET_TEXTURE.ringOriginalGeometry
        && !CROCHET_TEXTURE.uvOriginals.has(backManeGeo) && !CROCHET_TEXTURE.uvOriginals.has(bangsGeo));
      const modeIsolation = await page.evaluate(() => {
        setTexture('crochet', { silent: true });
        setTexture('terrazzo', { silent: true });
        const terrazzoClean = TEXTURE.mode === 'terrazzo' && TERRAZZO_TEXTURE.active
          && bangsMesh.material === TERRAZZO_TEXTURE.materials.forelock
          && !bangsMesh.material.userData.crochet
          && !CROCHET_TEXTURE.active;
        setTexture('clay', { silent: true });
        setTexture('crochet', { silent: true });
        setTexture('brick', { silent: true });
        const brickClean = TEXTURE.mode === 'brick' && !CROCHET_TEXTURE.active
          && !bangsMesh.material.userData.crochet
          && bangsMesh.material !== CROCHET_TEXTURE.materials?.forelock;
        setTexture('clay', { silent: true });
        return { terrazzoClean, brickClean, restoredMaterial: bangsMesh.material === window.__chibionBangsMaterialBeforeCrochet,
          restoredUv: bangsGeo.attributes.uv === window.__chibionBangsUvBeforeCrochet };
      });
      await page.locator('#btn-close-texture').click();
      check('기본 질감 시작값은 clay', initial === 'clay', String(initial));
      check('질감 메뉴에서 코바늘 선택 시 얼굴·몸통 UV 및 Color/Bump/Roughness 적용',
        crochet.active && crochet.bodyPhysical && crochet.facePhysical && crochet.uv && crochet.maps && crochet.wrapping, JSON.stringify(crochet));
      check('양모 PBR 수치와 범프 높이 적용', crochet.bump && crochet.wool, JSON.stringify(crochet));
      // The isolation sequence above intentionally leaves clay active; re-enter crochet before testing its live palette.
      await page.evaluate(() => setTexture('crochet', { silent: true }));
      await page.evaluate(() => {
        window.__crochetForelockBeforeStudio = bangsMesh.material;
        window.__crochetBackMapBeforeStudio = CROCHET_TEXTURE.backManeMaps.map;
        applyColorTheme('vip', true);
      });
      const crochetStudio = await page.evaluate(() => {
        const t = COLOR_THEMES.find((x) => x.id === state.activeThemeId);
        return {
          active: TEXTURE.mode === 'crochet' && CROCHET_TEXTURE.active,
          forelockSwapped: bangsMesh.material !== window.__crochetForelockBeforeStudio,
          forelockColor: bangsMesh.material.userData.crochetBaseColor === t.baseHex.toUpperCase(),
          forelockStitch: bangsMesh.material.userData.crochetPart === 'forelock'
            && bangsMesh.material.bumpScale >= 0.06 && bangsMesh.material.roughness === 0.96,
          backMapChanged: CROCHET_TEXTURE.backManeMaps.map !== window.__crochetBackMapBeforeStudio
            && backManeMesh.material.map === CROCHET_TEXTURE.backManeMaps.map,
          ringStillCrochet: maneRing.material === CROCHET_TEXTURE.materials.ring
            && maneRing.material.map === CROCHET_TEXTURE.ringMap
            && maneRing.geometry.userData.crochetProfileUV === true
            && Math.abs(maneRing.geometry.attributes.uv.getY(13)) < 1e-5
            && Math.abs(maneRing.geometry.attributes.uv.getY(14) - 1) < 1e-5
            && maneRing.geometry.attributes.uv.getY(20) > 0.80
            && maneRing.geometry.attributes.uv.getY(21) < 0.20,
          tailStillCrochet: tailTip.material === CROCHET_TEXTURE.materials.tail
            && tailTip.material.userData.crochetBaseColor === t.baseHex.toUpperCase()
        };
      });
      check('코바늘 니트 모드의 컬러 스튜디오가 앞머리·뒷갈기·꼬리 색상을 니트 질감 그대로 갱신함',
        crochetStudio.active && crochetStudio.forelockSwapped && crochetStudio.forelockColor
          && crochetStudio.forelockStitch && crochetStudio.backMapChanged
          && crochetStudio.ringStillCrochet && crochetStudio.tailStillCrochet,
        JSON.stringify(crochetStudio));
      // Reference-photo stitch pass (2026-12-21): object-space projections, no UV seam on the rear mane,
      // no sewn seam line between ring blocks, and every crochet shader compiles.
      const stitchLayout = await page.evaluate(() => {
        const m = CROCHET_TEXTURE.materials;
        const ringCanvas = CROCHET_TEXTURE.ringMap.image, ctx = ringCanvas.getContext('2d');
        // A sector boundary (x = 192) must not be darker than the groove colour next to it: the old map
        // drew an 8 px dark seam line there.
        const lum = (x, y) => { const d = ctx.getImageData(x, y, 1, 1).data; return d[0] + d[1] + d[2]; };
        let seamDark = 0;
        for (let y = 2; y < 384; y += 6) if (lum(192, y) + 30 < Math.min(lum(186, y), lum(198, y))) seamDark++;
        renderer.render(scene, camera);
        const programs = renderer.info.programs || [];
        const broken = programs.filter((p) => p.diagnostics && !p.diagnostics.runnable).length;
        return {
          triplanar: ['torso', 'face', 'limbs', 'ears', 'mane', 'forelock', 'tail'].every((k) => m[k].userData.crochetProjection === 'triplanar'),
          rounds: m.backMane.userData.crochetProjection === 'rounds' && backManeMesh.material === m.backMane,
          ringUv: m.ring.userData.crochetProjection === 'uv',
          forelockLarger: m.forelock.userData.crochetStitchesPerUnit < m.face.userData.crochetStitchesPerUnit,
          seamDark, broken
        };
      });
      check('코바늘 코가 오브젝트 공간 투영(트라이플래너·동심원 라운드)으로 그려져 뒷머리 UV 이음선이 없음',
        stitchLayout.triplanar && stitchLayout.rounds && stitchLayout.ringUv && stitchLayout.forelockLarger && stitchLayout.broken === 0,
        JSON.stringify(stitchLayout));
      check('링 색 블록 사이에 바느질 선(어두운 세로줄)이 없음', stitchLayout.seamDark <= 3, JSON.stringify(stitchLayout));
      await page.evaluate(() => { applyColorTheme('original', true); setTexture('clay', { silent: true }); });
      check('칩 갈기 링 전체 폭의 분할 색상·코바늘 범프·거칠기 맵', !!crochet.ring && crochet.ringFullBandMap, JSON.stringify({ ring: !!crochet.ring, fullBand: !!crochet.ringFullBandMap }));
      check('코바늘 V 스티치가 링 앞면·바깥 측면·뒷면·안쪽 단면에 끊김 없이 이어지고 원본 복원',
        crochet.ringSideStitches && crochet.ringRearFace && crochet.ringProfileSeam && classic,
        JSON.stringify({ ringSideStitches: crochet.ringSideStitches, ringRearFace: crochet.ringRearFace, ringProfileSeam: crochet.ringProfileSeam, restored: classic }));
      check('뒷갈기 정면이 아닌 후면은 동심원 코바늘 라운드로 매핑', !!crochet.backManeRadial, String(!!crochet.backManeRadial));
      check('앞머리는 더 큼직한 전용 양모 짜임 적용', !!crochet.forelockWool, String(!!crochet.forelockWool));
      check('유광 비즈 눈·핑크 펠트 볼터치 적용', crochet.bead && crochet.blush, JSON.stringify({ bead: crochet.bead, blush: crochet.blush }));
      check('눈썹·ω 입은 검정 자수 실로 전환', crochet.embroidery, String(crochet.embroidery));
      check('코바늘 타일만 활성화되고 별도 스킨 버튼은 없음', crochet.tileActive && crochet.skinButtonAbsent, String(crochet.tileActive));
      check('이전 임시 skin=crochet 데이터는 texture=crochet로 마이그레이션',
        compatibility.migrated && compatibility.oldTextureStillWorks && compatibility.classicSkin && compatibility.terrazzoSkin
          && compatibility.invalidSkinFallsBack && compatibility.invalidTextureFallsBack && compatibility.missingFieldsDefault
          && compatibility.legacyFurStillWorks, JSON.stringify(compatibility));
      check('코바늘에서 기본 질감으로 전환 시 앞머리 재질·UV까지 원본 복구 + 캐시 해제', classic, String(classic));
      check('코바늘 앞머리가 테라조·레고 등 다른 질감에 잔류하지 않음', modeIsolation.terrazzoClean && modeIsolation.brickClean && modeIsolation.restoredMaterial && modeIsolation.restoredUv, JSON.stringify(modeIsolation));
      await page.reload(); await ready();
      const restored = await page.evaluate(() => TEXTURE.mode);
      check('기존 저장 체계가 texture 모드로 복원됨',
        ['clay', 'fur', 'brick', 'glass', 'crochet'].includes(restored), String(restored));
      check('코바늘 질감 전환 중 콘솔 예외 없음', errors.length === 0, errors.slice(0, 4).join(' | '));
    }

    console.log('\n[실행 가드] 찰흙 모드: 코스튬이 바꾼 얼굴·귀 색이 남지 않음 (사용자 보고 2026-12-23)');
    {
      const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 300, height: 400 } }), pg = await c.newPage();
      await pg.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await pg.route(/tailwindcss|cdn\.tailwind/, (r) => r.fulfill({ body: '', contentType: 'application/javascript' }));
      await pg.goto(url + '?test=1'); await pg.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
      const r = await pg.evaluate(() => {
        renderer.setAnimationLoop(null); renderer.render = () => {}; stopEmote(); // frames are stepped by hand, nothing is drawn
        const tick = (n = 3) => { for (let i = 0; i < n; i++) animate(performance.now()); }, hex = (c) => c.getHexString();
        const parts = [faceMesh, torsoMesh, maneRing, backManeMesh, bangsMesh, leftCheek, rightCheek, faceFeatures, ...browsNormal.children, ...eyesNormal.children, ...earGroups];
        const body = () => JSON.stringify([Array.from(faceGeo.attributes.color.array.slice(0, 600)), Array.from(torsoGeo.attributes.color.array.slice(0, 600)), hex(matEarOuter.color), hex(matYellow.color), hex(matCheek.color), parts.map((o) => o.visible)]);
        const out = { stuck: [], lost: [], same: [] };
        setCostume(null); tick(); enterClayMode(); tick(); const plain = body(); exitClayMode(); tick();
        COSTUMES.filter((d) => { buildCostume(d); const look = d.look; if (COS.active !== d) disposeCostumeDefinition(d, true); return look; }).map((d) => d.id).forEach((id) => {
          setCostume(id); tick(); const worn = body(); if (worn === plain) out.same.push(id);
          enterClayMode(); tick(); if (body() !== plain) out.stuck.push(id);
          exitClayMode(); tick(); if (!COS.active || COS.active.id !== id || body() !== worn) out.lost.push(id);
          setCostume(null); tick();
        });
        return out;
      });
      check('찰흙 모드에 들어가면 몸을 바꾸는 모든 코스튬의 얼굴·귀·몸·숨긴 부품이 기본 치비언으로', !r.stuck.length && !r.same.length, JSON.stringify(r));
      check('찰흙 모드를 나가면 코스튬과 그 몸 색이 그대로 돌아옴', !r.lost.length, JSON.stringify(r));
      await c.close();
    }

    console.log('\n[실행 가드] 찰흙 모드: 질감을 바꿔도 칩 링이 눌림 (사용자 보고 2026-12-23)');
    {
      // Crochet/galaxy swap the ring geometry; the press must reshape the geometry the ring is wearing, in any texture order.
      const rows = await page.evaluate(() => {
        const keep = [state.level, TEXTURE.mode]; state.level = 50;
        setCostume(null); stopEmote();
        const out = [];
        CLAY.entries = null; // first entry of the session happens in crochet, the order that broke every later texture
        for (const t of ['crochet', 'clay', 'galaxy', 'clay', 'fur', 'crochet']) {
          setTexture(t, { silent: true });
          state.turntableActive = false; turntableGroup.rotation.y = 0;
          enterClayMode(); scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
          const pos = () => maneRing.geometry.attributes.position.array, rest = pos().slice();
          const far = (a) => { let d = 0; for (let i = 0; i < a.length; i += 3) d = Math.max(d, Math.hypot(a[i] - rest[i], a[i + 1] - rest[i + 1], a[i + 2] - rest[i + 2])); return d; };
          const r = (CHIP_RING.inner + CHIP_RING.outer) / 2, c = new THREE.Vector3(Math.cos(0.9) * r, Math.sin(0.9) * r, CHIP_RING.depth / 2);
          maneRing.localToWorld(c); c.project(camera);
          const rect = renderer.domElement.getBoundingClientRect();
          clayPointerStart(rect.left + (c.x + 1) / 2 * rect.width, rect.top + (1 - c.y) / 2 * rect.height);
          const hit = CLAY.pressing;
          for (let i = 0; i < 8; i++) updateClay(0.03);
          clayPointerEnd(); const pressed = far(pos());
          exitClayMode();
          out.push({ t, mode: TEXTURE.mode, hit, pressed: +pressed.toFixed(3), after: +far(pos()).toFixed(5) });
        }
        setTexture(keep[1], { silent: true }); state.level = keep[0];
        return out;
      });
      check('코바늘·은하수·기본·털 어느 순서로 바꿔도 링이 눌리고, 나가면 원래 모양',
        rows.every((x) => x.mode === x.t && x.hit && x.pressed > 0.04 && x.after === 0), JSON.stringify(rows));
    }

    console.log('\n[실행 가드] 인사 = 인삿말 + 손 흔들기(점프 없음) · 한 손 소품은 다른 손 · 두 손 소품은 인삿말만');
    const GREETING = '안녕하세요! 세븐럭 카지노 마스코트 치비언입니다! 👋';
    {
      // Press 인사 (optionally holding a prop) and record the arm peaks, height, emote and speech.
      const greet = async (prop, emoteId) => page.evaluate(async ([prop, emoteId]) => {
        stopEmote(); state.jumpTimer = 0;
        if (accEquipped.hand) equipAccessory(accEquipped.hand);
        if (prop) equipAccessory(prop);
        // until the arms have left the previous pose: a fixed 500 ms is too short at a few fps, and the last wave was counted as this one
        for (let i = 0, still = 0, l = 9; i < 80 && still < 3; i++) { await new Promise((r) => setTimeout(r, 170)); const z = leftArmPivot.rotation.z; still = Math.abs(z - l) < 0.02 ? still + 1 : 0; l = z; }
        if (emoteId) startEmote(emoteId); else document.getElementById('btn-jump').click();
        const speech = (document.getElementById('speech-bubble') || {}).textContent || '';
        const emote = state.emote && state.emote.def.id;
        let L = Infinity, R = -Infinity, maxY = 0, vis = true;
        for (let i = 0; i < 30; i++) {
          L = Math.min(L, leftArmPivot.rotation.z); R = Math.max(R, rightArmPivot.rotation.z);
          maxY = Math.max(maxY, characterRoot.position.y, state.jumpTimer);
          if (prop) vis = vis && !!(heldAccessory() && heldAccessory().group.visible);
          await new Promise((r) => setTimeout(r, 50));
        }
        return { L, R, maxY, vis, emote, speech: speech.replace(/\s+/g, ' ').trim() };
      }, [prop, emoteId]);
      await page.evaluate(() => { state.legacyLevel = 40; });

      const n = await greet(null);
      check('빈손 인사: 점프 없음', n.maxY < 0.005, `max=${n.maxY.toFixed(3)}`);
      check('빈손 인사: 오른손 흔들기 + 인삿말', n.R > 1.3 && n.speech === GREETING, `R=${n.R.toFixed(2)} · ${n.speech}`);
      for (const id of ['magnifier', 'net', 'hammer', 'sword', 'fan']) {
        const a = await greet(id);
        check(`${id}(한 손) + 인사: 소품 유지 + 왼손 흔들기, 점프 없음`, a.vis && a.L < -1.3 && a.maxY < 0.005 && a.speech === GREETING,
          `L=${a.L.toFixed(2)}, 소품=${a.vis}, max=${a.maxY.toFixed(3)} · ${a.speech}`);
      }
      const h = await greet('magnifier', 'hello');
      check('돋보기 + 👋안녕 이모트: 소품 유지 + 왼손 흔들기', h.vis && h.L < -1.3, `L=${h.L.toFixed(2)}, 소품=${h.vis}`);
      for (const id of ['camera', 'clover', 'gift']) {
        const c = await greet(id);
        check(`${id}(두 손) + 인사: 인삿말만, 손은 소품에`, c.vis && !c.emote && Math.abs(c.L) < 0.45 && c.R < 0.45 && c.speech === GREETING,
          `L=${c.L.toFixed(2)}, R=${c.R.toFixed(2)}, emote=${c.emote} · ${c.speech}`);
      }
      const e = await greet('camera', 'cheer');
      check('다른 이모트 중엔 기존처럼 소품을 내려놓음', !e.vis);
      const panel = await page.evaluate(() => EMOTES.filter((d) => !d.hidden).length);
      check('감정표현 패널은 23종 (처음 13종 + 새 10종, 인사는 패널에 안 보임)', panel === 23, String(panel));
      await page.evaluate(() => { stopEmote(); if (accEquipped.hand) equipAccessory(accEquipped.hand); });
    }

    // ---- 새 소품: 뿅망치·광선검·손선풍기(오른손) · 오토바이(탈것) ----
    console.log('\n[실행 가드] 새 소품 착용: 오른손에 쥐어짐 · 오토바이는 자전거처럼 올라탐');
    {
      const r = await page.evaluate(async () => {
        const out = {};
        for (const id of ['hammer', 'sword', 'fan']) {
          if (accEquipped.hand !== id) equipAccessory(id);
          await new Promise((res) => setTimeout(res, 400));
          scene.updateMatrixWorld(true);
          const g = ACC_BY_ID[id].group, hand = new THREE.Vector3(), grip = new THREE.Vector3();
          rightArmPivot.localToWorld(hand.set(0, -0.4, 0)); g.getWorldPosition(grip);
          let inArm = false; for (let q = g; q; q = q.parent) if (q === rightArmPivot) inArm = true;
          out[id] = { vis: g.visible, inArm, d: +hand.distanceTo(grip).toFixed(3) };
        }
        equipAccessory(accEquipped.hand);
        equipAccessory('moto');
        await new Promise((res) => setTimeout(res, 300));
        out.moto = { vis: ACC_BY_ID.moto.group.visible, lift: +getAccessoryLift().toFixed(3) };
        equipAccessory('moto');
        out.after = +getAccessoryLift().toFixed(3);
        return out;
      });
      for (const id of ['hammer', 'sword', 'fan']) check(`${id}: 보이고 오른손에 붙어 움직임`, r[id].vis && r[id].inArm && r[id].d < 0.01, JSON.stringify(r[id]));
      check('오토바이: 올라타는 높이 = 자전거와 같음, 내리면 0', r.moto.vis && r.moto.lift === 0.34 && r.after === 0, JSON.stringify(r));
    }

    // ---- KF-94 + 안경/선글라스: 안경테가 마스크 앞에 놓인다 (사용자 요청 2026-12-21) ----
    console.log('\n[실행 가드] KF-94 마스크와 안경·선글라스를 함께 쓰면 안경이 마스크 앞에 위치(겹침 없음)');
    {
      const r = await page.evaluate(async () => {
        state.legacyLevel = 40;
        const out = {};
        if (accEquipped.face !== 'kf94Mask') equipAccessory('kf94Mask');
        for (const id of ['glasses', 'sunglasses']) {
          if (accEquipped.eyes !== id) equipAccessory(id);
          await new Promise((res) => setTimeout(res, 300));
          scene.updateMatrixWorld(true);
          const mask = ACC_BY_ID.kf94Mask.group, gl = ACC_BY_ID[id].group, rc = new THREE.Raycaster();
          let behind = 0, n = 0, worst = 0;
          gl.traverse((m) => {
            if (!m.isMesh) return;
            const pos = m.geometry.attributes.position, v = new THREE.Vector3();
            for (let i = 0; i < pos.count; i += 2) {
              v.fromBufferAttribute(pos, i); m.localToWorld(v);
              const local = headModelGroup.worldToLocal(v.clone());
              if (local.z < 0.35) continue; // temple arms legitimately run back past the ear loops
              const o = headModelGroup.localToWorld(new THREE.Vector3(local.x, local.y, 3));
              rc.set(o, v.clone().sub(o).normalize());
              const hit = rc.intersectObject(mask, true)[0];
              if (!hit) continue;
              n++;
              const gap = o.distanceTo(v) - hit.distance;
              if (gap > 0.002) { behind++; worst = Math.max(worst, gap); }
            }
          });
          out[id] = { n, behind, worst: +worst.toFixed(3) };
        }
        equipAccessory('kf94Mask'); // off: the frame returns to its bare-face depth
        out.bareZ = +ACC_BY_ID.sunglasses.group.position.z.toFixed(3);
        out.bareTilt = ACC_BY_ID.sunglasses.group.rotation.x;
        equipAccessory('sunglasses');
        return out;
      });
      for (const id of ['glasses', 'sunglasses']) check(`${id}: 마스크 껍데기 뒤로 들어간 안경 정점 0개`, r[id].n > 50 && r[id].behind === 0, JSON.stringify(r[id]));
      check('마스크를 벗으면 안경 위치·기울기가 원래대로', r.bareZ === 0.465 && r.bareTilt === 0, JSON.stringify(r));
    }

    // ---- 경극 가면 (사용자 결정 2026-12-21): 가면을 쓰면 머리·눈·얼굴 소품은 못 쓴다 ----
    console.log('\n[실행 가드] 경극 가면: 8종 착용 · 착용 시 모자·눈·얼굴 소품 벗김 · 쓰는 동안 차단 · 변검 랜덤은 다른 가면');
    {
      const r = await page.evaluate(async () => {
        state.legacyLevel = 40;
        const out = { built: [] };
        ['hat', 'glasses', 'kf94Mask'].forEach((id) => { if (!Object.values(accEquipped).includes(id)) equipAccessory(id); });
        equipAccessory('pk_guanyu');
        out.cleared = !accEquipped.head && !accEquipped.eyes && !accEquipped.face && accEquipped.mask === 'pk_guanyu';
        ['hat', 'sunglasses', 'kf94Mask', 'zh_tiger'].forEach((id) => equipAccessory(id));
        out.blocked = !accEquipped.head && !accEquipped.eyes && !accEquipped.face;
        for (const m of PEKING_MASKS) {
          if (accEquipped.mask !== 'pk_' + m.id) equipAccessory('pk_' + m.id);
          const g = ACC_BY_ID['pk_' + m.id].group;
          // the model fills in once assets/peking/<id>.bin and its two atlases have loaded
          const ready = () => { let ok = false; g.traverse((o) => { if (o.userData.pkReady) ok = true; }); return ok; };
          for (let i = 0; i < 150 && !ready(); i++) await new Promise((res) => setTimeout(res, 100));
          let tris = 0, atlas = false;
          g.traverse((o) => {
            if (!o.isMesh) return;
            const n = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
            tris += n * (o.isInstancedMesh ? o.count : 1); // pom-pom hairs and pearls are instanced
            // the face is a sculpted mesh carrying the colour + normal atlases baked from the user's photo
            [].concat(o.material).forEach((mt) => { if (mt.map && mt.map.image && mt.normalMap) atlas = true; });
          });
          out.built.push(ready() && tris > 20000 && atlas && accEquipped.mask === 'pk_' + m.id);
          // the black hood behind the parts must run down into the head: its back edge lies under the head's front surface
          let under = 0, all = 0;
          g.traverse((o) => {
            if (o.name !== 'cap-side') return;
            const p = o.geometry.attributes.position, l = o.geometry.index;
            const seen = new Set(); for (let i = 0; i < l.count; i += 6) seen.add(l.getX(i + 1)); // back vertex below each wall step
            seen.forEach((v) => { const q = Math.max(0.105 + 0.375 * Math.sqrt(Math.max(0, 1 - (p.getX(v) ** 2 + p.getY(v) ** 2) / 0.36)), 0.215); all++; if (p.getZ(v) <= q - 0.03) under++; });
          });
          (out.seated = out.seated || []).push(all > 50 && under === all);
        }
        // headless runs at a few fps: wait for the pop to finish instead of a fixed sleep
        for (let i = 0; i < 60 && MASK_POP.def; i++) await new Promise((res) => setTimeout(res, 100));
        out.bangsHidden = !bangsMesh.visible;
        // depth: a sculpted model, not a flat sheet (front-to-back extent of the worn mask)
        { const b = new THREE.Box3(); ACC_BY_ID.pk_dianwei.group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) b.expandByObject(o); }); const sz = b.getSize(new THREE.Vector3()); out.depth = sz.z / Math.max(sz.x, 1e-6); }
        out.scale = ACC_BY_ID.pk_dianwei.group.scale.x;
        let same = 0; for (let i = 0; i < 20; i++) if (pickRandomPekingMask() === accEquipped.mask) same++;
        out.randomSame = same;
        // 소품 › 가면 › 경극: exactly 9 tiles (8 + 랜덤), badge text and a × 해제 button
        ACC_UI.maskMenu = 'peking'; renderAccessoryGrid();
        out.tiles = accGridEl.querySelectorAll('button.emote-card').length;
        out.badge = document.getElementById('peking-mask-badge').textContent;
        accGridEl.querySelector('[data-acc="mask-off"]').click();
        ACC_UI.maskMenu = null; renderAccessoryGrid();
        out.off = !accEquipped.mask && ACC_BY_ID.pk_dianwei.group.children.length === 0;
        equipAccessory('hat'); out.hatAfter = accEquipped.head === 'hat'; equipAccessory('hat');
        return out;
      });
      check('가면을 쓰면 모자·안경·KF-94가 벗겨짐', r.cleared, JSON.stringify(r));
      check('가면을 쓴 동안 모자(십이지 포함)·눈·얼굴 소품은 착용 안 됨', r.blocked, JSON.stringify(r));
      check('8종 모두 3D 모델(면 2만 개 이상 · 색/요철 지도)로 만들어져 착용됨', r.built.length === 8 && r.built.every(Boolean), JSON.stringify(r.built));
      check('아래에서 봐도 틈이 없음: 부품 뒤 검은 두건이 머리까지 닿음 (8종)', r.seated.length === 8 && r.seated.every(Boolean), JSON.stringify(r.seated));
      check('가면 착용 중 앞머리 숨김 · 변검 튀어나오기 끝나면 배율 1', r.bangsHidden && Math.abs(r.scale - 1) < 1e-6, JSON.stringify(r));
      check('가면이 납작한 판이 아니라 입체 (앞뒤 깊이 > 폭의 15%)', r.depth > 0.15, JSON.stringify(r));
      check('변검 랜덤은 지금 가면과 다른 가면', r.randomSame === 0, JSON.stringify(r));
      check('경극 메뉴 = 버튼 9개(8종+랜덤) · 착용 배지 표시', r.tiles === 9 && /전위 \(典韦\)/.test(r.badge), JSON.stringify(r));
      check('✕ 해제로 벗으면 모델 해제 · 모자 다시 착용 가능', r.off && r.hatAfter, JSON.stringify(r));
    }

    // ---- 봉산탈춤 가면 (사용자 요청 2026-12-23): 경극과 같은 방식의 버튼 9개, 같은 가면 자리 ----
    console.log('\n[실행 가드] 봉산탈: 8종 착용 · 경극 가면과 교체 시 모델 해제 · 랜덤 · 배지 · 해제 · 저장값 복원');
    {
      const r = await page.evaluate(async () => {
        state.legacyLevel = 40;
        const out = { built: [], ids: BONGSAN_MASKS.map((m) => m.id).join() };
        const loaded = async (id) => {
          const g = ACC_BY_ID[id].group, ready = () => { let ok = false; g.traverse((o) => { if (o.userData.pkReady) ok = true; }); return ok; };
          for (let i = 0; i < 150 && !ready(); i++) await new Promise((res) => setTimeout(res, 100));
          return ready();
        };
        const settle = async () => { for (let i = 0; i < 80 && (MASK_POP.def || MASK_STEP.def); i++) await new Promise((res) => setTimeout(res, 100)); };
        if (!accEquipped.head) equipAccessory('hat');
        for (const m of BONGSAN_MASKS) {
          const id = 'bs_' + m.id;
          if (accEquipped.mask !== id) equipAccessory(id);
          const ok = await loaded(id);
          let tris = 0, atlas = false, bad = 0;
          ACC_BY_ID[id].group.traverse((o) => {
            if (!o.isMesh) return;
            tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1);
            const p = o.geometry.attributes.position.array; for (let i = 0; i < p.length; i++) if (!Number.isFinite(p[i])) bad++;
            [].concat(o.material).forEach((mt) => { if (mt.map && mt.map.image && mt.normalMap) atlas = true; });
          });
          const b = new THREE.Box3().setFromObject(ACC_BY_ID[id].group), s = b.getSize(new THREE.Vector3());
          out.built.push(ok && tris > 20000 && tris < 160000 && atlas && !bad && s.z / s.x > 0.15 && accEquipped.mask === id);
        }
        out.blocked = !accEquipped.head; equipAccessory('zh_tiger'); out.blocked = out.blocked && !accEquipped.head;
        await settle();
        const live = () => ({ g: renderer.info.memory.geometries, t: renderer.info.memory.textures }), frames = (n) => new Promise((res) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : res()); f(); });
        const swap = async (id) => { equipAccessory(id); await loaded(id); await frames(3); };
        // Bongsan ↔ Peking share one slot: the mask taken off is emptied and its GPU memory is given back
        await swap('pk_caocao'); out.swapped = accEquipped.mask === 'pk_caocao' && ACC_BY_ID.bs_saja.group.children.length === 0;
        await swap('bs_somu'); out.swappedBack = accEquipped.mask === 'bs_somu' && ACC_BY_ID.pk_caocao.group.children.length === 0;
        const a = live(); for (let i = 0; i < 3; i++) { await swap('pk_caocao'); await swap('bs_somu'); } const z = live();
        out.leak = [z.g - a.g, z.t - a.t];
        await settle(); out.scale = ACC_BY_ID.bs_somu.group.scale.x;
        let same = 0; for (let i = 0; i < 30; i++) if (pickRandomMask('bongsan') === accEquipped.mask) same++;
        out.randomSame = same;
        ACC_UI.maskMenu = 'bongsan'; renderAccessoryGrid();
        out.tiles = accGridEl.querySelectorAll('button.emote-card').length;
        out.badge = document.getElementById('bongsan-mask-badge').textContent;
        accGridEl.querySelector('[data-acc="mask-off"]').click();
        ACC_UI.maskMenu = null; renderAccessoryGrid();
        out.off = !accEquipped.mask && ACC_BY_ID.bs_somu.group.children.length === 0;
        return out;
      });
      check('봉산탈 8종 (사용자 지정 id)', r.ids === 'malttugi,chwibari,nojang,meokjung,yangban,somu,miyalhalmi,saja', r.ids);
      check('8종 모두 입체 모델(색/요철 지도 · 면 2만~16만 개)로 만들어져 착용됨', r.built.length === 8 && r.built.every(Boolean), JSON.stringify(r.built));
      check('탈을 쓰면 모자가 벗겨지고, 쓴 동안 모자 차단', r.blocked, JSON.stringify(r));
      check('경극 ↔ 봉산탈 교체: 한 번에 하나만, 벗은 쪽 모델은 비움', r.swapped && r.swappedBack, JSON.stringify(r));
      check('번갈아 3번 바꿔 써도 지오메트리·텍스처가 쌓이지 않음', r.leak[0] <= 0 && r.leak[1] <= 0, JSON.stringify(r.leak));
      check('랜덤은 지금 탈과 다른 탈 · 등장 연출 뒤 배율 1', r.randomSame === 0 && Math.abs(r.scale - 1) < 1e-6, JSON.stringify(r));
      check('봉산탈춤 메뉴 = 버튼 9개(8종+랜덤) · 착용 배지 · ✕ 해제', r.tiles === 9 && /소무/.test(r.badge) && r.off, JSON.stringify(r));
    }

    // ---- 가부키 가면 (사용자 요청 2026-12-23): 경극과 같은 버튼 체계 · 가면 자리는 하나를 같이 쓴다 ----
    console.log('\n[실행 가드] 가부키 가면: 8종 착용 · 경극과 한 자리 공유 · 미에 후 정면 · 랜덤은 다른 가면');
    {
      const r = await page.evaluate(async () => {
        state.legacyLevel = 40;
        const out = { built: [] }, wait = (ms) => new Promise((res) => setTimeout(res, ms));
        const ready = (g) => { let ok = false; g.traverse((o) => { if (o.userData.pkReady) ok = true; }); return ok; };
        if (accEquipped.mask) equipAccessory(accEquipped.mask);
        equipAccessory('pk_guanyu');
        for (let i = 0; i < 150 && !ready(ACC_BY_ID.pk_guanyu.group); i++) await wait(100);
        equipAccessory('kb_shibaraku');
        out.swap = accEquipped.mask === 'kb_shibaraku' && ACC_BY_ID.pk_guanyu.group.children.length === 0;
        equipAccessory('hat'); out.blocked = !accEquipped.head;
        for (const m of KABUKI_MASKS) {
          const id = 'kb_' + m.id, g = ACC_BY_ID[id].group;
          if (accEquipped.mask !== id) equipAccessory(id);
          for (let i = 0; i < 150 && !ready(g); i++) await wait(100);
          let tris = 0, atlas = false, bad = 0;
          g.traverse((o) => {
            if (!o.isMesh) return;
            tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
            const a = o.geometry.attributes.position.array; for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) bad++;
            [].concat(o.material).forEach((mt) => { if (mt.map && mt.map.image && mt.normalMap) atlas = true; });
          });
          const b = new THREE.Box3().setFromObject(g), sz = b.getSize(new THREE.Vector3());
          out.built.push(ready(g) && tris > 20000 && atlas && !bad && accEquipped.mask === id && sz.z / sz.x > 0.15);
        }
        // only the worn mask keeps its geometry
        out.leftover = KABUKI_MASKS.filter((m) => 'kb_' + m.id !== accEquipped.mask && ACC_BY_ID['kb_' + m.id].group.children.length).length;
        // same mask on and off again: GPU geometry count must not grow
        const cycle = async () => { for (const id of ['kb_hannya', 'pk_guanyu', 'kb_nohgaku']) { equipAccessory(id); for (let i = 0; i < 150 && !ready(ACC_BY_ID[id].group); i++) await wait(100); await wait(400); } return [renderer.info.memory.geometries, renderer.info.memory.textures]; };
        const m1 = await cycle(), m2 = await cycle(); out.mem = [m1, m2];
        // 미에: the head must really turn and then face front again
        const step = MASK_FAMILIES.kabuki.step, y0 = headPivot.rotation.y, z0 = headPivot.rotation.z;
        step.apply(0.3); out.turned = Math.abs(headPivot.rotation.y - y0); headPivot.rotation.y = y0; headPivot.rotation.z = z0;
        step.apply(1); out.end = Math.abs(headPivot.rotation.y - y0) + Math.abs(headPivot.rotation.z - z0); headPivot.rotation.y = y0; headPivot.rotation.z = z0;
        out.menu = {};
        ACC_UI.maskMenu = null; renderAccessoryGrid(); out.menu.button = !!accGridEl.querySelector('[data-acc="mask-menu-kabuki"]') || /가부키/.test(accGridEl.textContent);
        ACC_UI.maskMenu = 'kabuki'; renderAccessoryGrid();
        out.menu.tiles = accGridEl.querySelectorAll('button.emote-card').length;
        out.menu.badge = document.getElementById('kabuki-mask-badge').textContent;
        const rnd = [...accGridEl.querySelectorAll('button.emote-card')].find((b) => /랜덤/.test(b.textContent)); let same = 0;
        for (let i = 0; i < 12; i++) { const cur = accEquipped.mask; [...accGridEl.querySelectorAll('button.emote-card')].find((b) => /랜덤/.test(b.textContent)).click(); if (accEquipped.mask === cur || !/^kb_/.test(accEquipped.mask || '')) same++; }
        out.menu.random = !!rnd && same === 0;
        accGridEl.querySelector('[data-acc="mask-off"]').click(); out.off = !accEquipped.mask && KABUKI_MASKS.every((m) => !ACC_BY_ID['kb_' + m.id].group.children.length);
        ACC_UI.maskMenu = null; renderAccessoryGrid();
        return out;
      });
      // 변검 (사용자 요청 2026-12-25): 같은 종류끼리 바꾸면 천이 얼굴을 쓸고 지나가는 동안 바뀌고, 새 모델이 올 때까지 앞 가면이 남는다
      const bl = await page.evaluate(async () => {
        const wait = (ms) => new Promise((res) => setTimeout(res, ms)), out = {};
        const model = (id) => ACC_BY_ID[id].group.children[0], on = async (id) => { equipAccessory(id); await model(id).userData.ready; };
        const settle = async () => { for (let i = 0; i < 100 && (MASK_POP.def || MASK_STEP.def); i++) await wait(80); };
        const rest = () => !MASK_POP.def && !MASK_POP.old && !MaskVeil.visible && MASK_POP.turn === 0;
        await on('kb_kitsune'); out.first = !MaskVeil.visible; await settle();
        const worn = model('kb_kitsune');
        equipAccessory('kb_nohgaku');
        out.kept = !!MASK_POP.old && MASK_POP.old.children[0] === worn && worn.visible && MASK_POP.old.parent === accFaceGroup && !model('kb_nohgaku').visible && MaskVeil.visible;
        equipAccessory('kb_hannya'); // second tap before the first change is over
        out.fast = MASK_POP.old.children[0] === worn && MASK_POP.def.id === 'kb_hannya' && ACC_BY_ID.kb_nohgaku.group.children.length === 0;
        await model('kb_hannya').userData.ready; await settle();
        out.done = rest() && model('kb_hannya').visible && ACC_BY_ID.kb_hannya.group.scale.x === 1 && !worn.parent;
        equipAccessory('kb_tengu'); equipAccessory('kb_tengu'); // taken off half way
        for (let i = 0; i < 50 && !rest(); i++) await wait(80);
        out.off = rest() && !accEquipped.mask;
        await on('pk_caocao'); await settle(); equipAccessory('bs_somu'); out.other = !MaskVeil.visible && !!MASK_POP.old; await model('bs_somu').userData.ready; await settle(); out.otherDone = rest() && model('bs_somu').visible;
        equipAccessory('bs_somu');
        // files are fetched once: a preloaded mask goes on without a request
        await preloadKabukiMasks(['renjishi'], () => true);
        const real = window.fetch; let asked = 0; window.fetch = (...a) => { asked++; return real(...a); };
        await on('kb_renjishi'); window.fetch = real; out.asked = asked; await settle(); equipAccessory('kb_renjishi');
        return out;
      });
      check('변검: 새 가면이 올 때까지 앞 가면이 남고 천이 가림 · 끝나면 정면·배율 1·찌꺼기 없음', bl.first && bl.kept && bl.done === true, JSON.stringify(bl));
      check('변검: 빨리 두 번 눌러도, 도중에 벗어도 깨끗이 끝남 · 다른 종류로 바꿀 땐 천 없이', bl.fast && bl.off && bl.other && bl.otherDone, JSON.stringify(bl));
      check('미리 받은 가면은 다시 내려받지 않음', bl.asked === 0, JSON.stringify(bl));
      check('경극 ↔ 가부키는 한 자리: 바꿔 쓰면 앞 가면 모델이 해제됨 · 모자 차단', r.swap && r.blocked && r.leftover === 0, JSON.stringify(r));
      check('가부키 8종 모두 입체 모델(면 2만 개 이상 · 색/요철 지도 · 깨진 좌표 없음)', r.built.length === 8 && r.built.every(Boolean), JSON.stringify(r.built));
      check('가면을 반복해서 바꿔도 GPU 도형·텍스처 수가 늘지 않음', r.mem[1][0] <= r.mem[0][0] && r.mem[1][1] <= r.mem[0][1], JSON.stringify(r.mem));
      check('미에: 고개가 돌아갔다가 정확히 정면으로 멈춤', r.turned > 0.3 && r.end < 1e-6, JSON.stringify(r));
      check('가부키 메뉴 = 버튼 9개(8종+랜덤) · 배지 · 랜덤은 다른 가면', r.menu.button && r.menu.tiles === 9 && /노가쿠/.test(r.menu.badge) && r.menu.random, JSON.stringify(r.menu));
      check('✕ 해제로 벗으면 가부키 모델 해제', r.off, JSON.stringify(r));
    }

    // ---- 가면 선택창 (사용자 요청 2026-12-23): 오른쪽 아래 작은 팝업 · 얼굴과 관이 팝업·위 메뉴에 안 가림 ----
    console.log('\n[실행 가드] 가면 선택창: 오른쪽 아래 작은 팝업 · 얼굴·관이 안 가림 · 닫으면 시점 복원');
    {
      const c9 = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 664 } });
      const p9 = await c9.newPage();
      await p9.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await p9.goto(url);
      await p9.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 30000 });
      // The Tailwind CDN is not loaded in tests: add the few utilities the layout depends on.
      await p9.addStyleTag({ content: '#top-controls,#accessory-panel,footer{position:fixed} #top-controls{top:12px;right:12px} #accessory-panel{right:12px;display:flex;flex-direction:column} #accessory-grid{display:grid} footer{bottom:12px;left:12px;right:12px} #action-dock{display:flex;height:64px}' });
      const r = await p9.evaluate(() => {
        state.legacyLevel = 40;
        const out = {}, view = () => [state.zoomLevel, state.lookPanY].map((v) => +v.toFixed(4)).join();
        const home = view(), dock = document.getElementById('action-dock').getBoundingClientRect();
        const yOf = (w) => innerHeight / 2 - (w - state.targetCamY) * innerHeight / (2 * state.targetRadius * Math.tan(camera.fov * Math.PI / 360));
        toggleAccessoryPanel(true); syncMenuOpen();
        out.fams = Object.keys(MASK_FAMILIES).map((key) => {
          accGridEl.querySelector(`[data-acc="mask-${key}"]`).click();
          const el = accPanelEl, top = innerHeight - parseFloat(getComputedStyle(el).bottom) - el.offsetHeight;
          const v = { w: el.offsetWidth, h: el.offsetHeight, right: innerWidth - el.offsetLeft - el.offsetWidth, gap: dock.top - top - el.offsetHeight,
            tap: Math.min(...[...el.querySelectorAll('.emote-card, .mask-off')].map((b) => Math.min(b.offsetWidth, b.offsetHeight))),
            crown: yOf(MASK_HEAD.top) - document.getElementById('top-controls').getBoundingClientRect().bottom, chin: top - yOf(MASK_HEAD.bottom),
            buttons: el.querySelectorAll('.emote-card, .mask-off').length };
          accGridEl.querySelector('[data-acc="mask-back"]').click();
          v.back = view() === home && !el.classList.contains('mask-mini');
          return v;
        });
        accGridEl.querySelector('[data-acc="mask-kabuki"]').click();
        const framed = view(); resetViewFull(); out.reset = view() === framed && framed !== home;
        toggleTexturePanel(true); out.other = !state.accessoryPanelOpen && view() === home; toggleTexturePanel(false);
        toggleAccessoryPanel(true); accGridEl.querySelector('[data-acc="mask-peking"]').click();
        state.userZoomed = true; setZoomLevel(60, false); accGridEl.querySelector('[data-acc="mask-close"]').click();
        out.keepsUserZoom = Math.abs(state.zoomLevel - 60) < 1e-6 && !state.accessoryPanelOpen;
        return out;
      });
      await c9.close();
      const all = (f) => r.fams.length === 3 && r.fams.every(f), d = JSON.stringify(r);
      check('가면 선택창 3종: 오른쪽 아래(하단 바 바로 위) 260×160px 이하', all((v) => v.w <= 260 && v.h <= 160 && v.right <= 16 && v.gap >= 4 && v.gap <= 16), d);
      check('가면 선택창 버튼 10개(8종+랜덤+해제) · 누르는 크기 44px 이상', all((v) => v.buttons === 10 && v.tap >= 44), d);
      check('가장 높은 관부터 턱까지 위 메뉴와 팝업 사이에 다 보임', all((v) => v.crown >= 0 && v.chin >= 0), d);
      check('뒤로·다른 메뉴 = 원래 시점 · 🎯 = 가면 시점 유지 · 직접 확대한 시점은 유지', all((v) => v.back) && r.reset && r.other && r.keepsUserZoom, d);
    }

    // ---- 가면 소리 (사용자 요청 2026-12-23): 나라별 타격음 0.3~0.6초 · 직전 소리 정지 · 재생 속도 0.95~1.05 ----
    console.log('\n[실행 가드] 가면 소리: 나라별 타격음 · 0.3~0.6초 · 겹침 방지 · 재생 속도 흔들기');
    {
      const r = await page.evaluate(async () => {
        state.legacyLevel = 40;
        if (accEquipped.mask) equipAccessory(accEquipped.mask);
        const out = { fam: {}, rates: [], secs: [] }, live = new Set();
        const pop = SoundFX.pop; let pops = 0; SoundFX.pop = function () { pops++; };
        const start = AudioBufferSourceNode.prototype.start, stop = AudioBufferSourceNode.prototype.stop;
        AudioBufferSourceNode.prototype.start = function (...a) { live.add(this); return start.apply(this, a); };
        AudioBufferSourceNode.prototype.stop = function (...a) { live.delete(this); return stop.apply(this, a); };
        out.overlap = 0;
        for (const [key, prefix, list] of [['peking', 'pk_', PEKING_MASKS], ['bongsan', 'bs_', BONGSAN_MASKS], ['kabuki', 'kb_', KABUKI_MASKS]]) {
          for (let i = 0; i < 6; i++) {
            MaskSounds.last = null; equipAccessory(prefix + list[i % 2].id);
            const l = MaskSounds.last; out.fam[key] = (out.fam[key] || 0) + (l && l.family === key ? 1 : 0);
            if (l) { out.rates.push(l.rate); out.secs.push(l.seconds); }
            out.overlap = Math.max(out.overlap, live.size);
          }
        }
        out.pops = pops;
        const silent = SoundFX.enabled; SoundFX.enabled = false; MaskSounds.last = null; equipAccessory('pk_guanyu'); out.muted = MaskSounds.last === null; SoundFX.enabled = silent;
        AudioBufferSourceNode.prototype.start = start; AudioBufferSourceNode.prototype.stop = stop; SoundFX.pop = pop;
        const d = MaskSounds.buffer(SoundFX.ctx, 'peking', 0).getChannelData(0); out.tail = Math.max(...Array.from(d.slice(-200)).map(Math.abs));
        if (accEquipped.mask) equipAccessory(accEquipped.mask);
        return out;
      });
      check('가면마다 자기 나라 타격음이 남 (공통 뽁 소리 대신)', r.fam.peking === 6 && r.fam.bongsan === 6 && r.fam.kabuki === 6 && r.pops === 0, JSON.stringify(r));
      check('소리 길이 0.3~0.6초 · 끝이 끊기지 않음', r.secs.every((s) => s >= 0.3 && s <= 0.6) && r.tail < 0.01, JSON.stringify(r.secs));
      check('재생 속도 0.95~1.05 사이에서 매번 다름', r.rates.every((v) => v >= 0.95 && v <= 1.05) && new Set(r.rates).size > 10, JSON.stringify(r.rates));
      check('연속으로 눌러도 한 번에 한 소리만 · 소리 끔이면 재생 안 함', r.overlap === 1 && r.muted, JSON.stringify(r));
    }

    // ---- 딜러 유니폼 (사용자 결정 2026-12-21): 포인트 배틀·러시안 블랙잭 = 기본 질감 + 딜러 코스튬, 나가면 원래대로 ----
    console.log('\n[실행 가드] 딜러 유니폼: 모든 미니게임(포인트 배틀·러시안 블랙잭 등) 중 기본 질감 + 딜러 코스튬 · 소품 벗김 · 저장값은 원래 옷차림 · 나가면 복원');
    {
      const r = await page.evaluate(async () => {
        state.legacyLevel = 40;
        stopEmote(); setCostume(null);
        Object.keys(accEquipped).forEach((s) => { if (accEquipped[s]) equipAccessory(accEquipped[s]); });
        setTexture('crochet', { silent: true });
        setCostume('hanbok_songpyeon' in COS_BY_ID ? 'hanbok_songpyeon' : COSTUMES.find((d) => d.id !== 'dealer').id);
        equipAccessory('pk_guanyu');
        const before = JSON.stringify({ tex: TEXTURE.mode, cos: COS.active.id, cosTime: COS.time, acc: accEquipped });
        const look = () => ({
          tex: TEXTURE.mode, cos: COS.active && COS.active.id,
          props: Object.values(accEquipped).filter(Boolean).length,
          vest: Object.values(COS_BY_ID.dealer.parts).every((g) => g.visible),
          saved: state.bubbleOutfit && JSON.stringify({ tex: state.bubbleOutfit.tex, cos: state.bubbleOutfit.cos, cosTime: state.bubbleOutfit.cosTime, acc: state.bubbleOutfit.acc })
        });
        const now = () => JSON.stringify({ tex: TEXTURE.mode, cos: COS.active && COS.active.id, cosTime: COS.time, acc: accEquipped });
        const out = { before };
        bcStart(); out.duel = look(); bcStart(); out.duelReplay = look(); bcExit(); out.afterDuel = now();
        // 사용자 요청 2026-12-21 (확대): 다른 미니게임도 모두 딜러 유니폼
        out.others = {};
        for (const [name, start, exit] of [['pop', lpStart, lpExit], ['cup', csStart, csExit], ['card', () => cfStart(12), cfExit], ['link', llStart, llExit]]) {
          start(); const during = look(); exit();
          out.others[name] = { during, restored: now() === before };
        }
        // Basketball has no dealer (user 12-26): it covers the screen and leaves the outfit alone
        hpStart(); out.hoop = { dealer: MINI_DEALER.on, same: now() === before }; hpExit(); out.hoop.after = now() === before;
        rbjStart(); out.rbj = look();
        // the 3D dealer is a clone of characterRoot taken at mount: it must wear the dealer costume
        out.rbjActive = window.ChibieonRussianBlackjack.isActive();
        window.ChibieonRussianBlackjack.exit(); out.afterRbj = now();
        return out;
      });
      for (const k of ['duel', 'duelReplay', 'rbj']) {
        check(`${k}: 질감 기본(clay) + 딜러 코스튬 · 소품 0개`, r[k].tex === 'clay' && r[k].cos === 'dealer' && r[k].vest && r[k].props === 0, JSON.stringify(r[k]));
        check(`${k}: 저장용 옷차림(state.bubbleOutfit) = 들어가기 전 그대로`, r[k].saved === r.before, r[k].saved + ' vs ' + r.before);
      }
      for (const [k, v] of Object.entries(r.others)) {
        check(`${k}: 기본 질감 + 딜러 · 소품 0개 · 저장값 원래대로 · 나가면 복원`, v.during.tex === 'clay' && v.during.cos === 'dealer' && v.during.vest && v.during.props === 0 && v.during.saved === r.before && v.restored, JSON.stringify(v));
      }
      check('농구: 딜러로 갈아입지 않고 옷차림 그대로', !r.hoop.dealer && r.hoop.same && r.hoop.after, JSON.stringify(r.hoop));
      check('러시안 블랙잭이 실행됨', r.rbjActive);
      check('포인트 배틀을 나가면 질감·코스튬·소품·우선순위 시간 복원', r.afterDuel === r.before, r.afterDuel);
      check('러시안 블랙잭을 나가면 질감·코스튬·소품·우선순위 시간 복원', r.afterRbj === r.before, r.afterRbj);
      await page.evaluate(() => { setTexture('clay', { silent: true }); setCostume(null); if (accEquipped.mask) equipAccessory(accEquipped.mask); });
    }

    // ---- 손에 든 소품은 얼굴을 가리지 않는다 (사용자 결정 2026-12-12) ----
    console.log('\n[실행 가드] 손에 든 소품(일반 소품 + 코스튬 소품)이 얼굴을 가리지 않음 — 정면 · 좌우 30°');
    {
      const cases = await page.evaluate(() => [
        ...ACCESSORIES.filter((d) => d.slot === 'hand').map((d) => 'acc:' + d.id),
        ...COSTUMES.filter((d) => { buildCostume(d); const hand = d.slotGroups.some((g) => g.slot === 'hand'); if (COS.active !== d) disposeCostumeDefinition(d, true); return hand; }).map((d) => 'cos:' + d.id)
      ]);
      const fails = [];
      for (const cs of cases) {
        const r = await page.evaluate(async (cs) => {
          const [kind, id] = cs.split(':');
          stopEmote(); setCostume(null); state.legacyLevel = 40;
          Object.keys(accEquipped).forEach((s) => { if (accEquipped[s]) equipAccessory(accEquipped[s]); });
          if (kind === 'acc') equipAccessory(id); else setCostume(id);
          state.turntableActive = false; turntableGroup.rotation.y = 0;
          const def = kind === 'cos' && COS_BY_ID[id];
          const roots = kind === 'acc' ? [ACC_BY_ID[id].group] : def.slotGroups.filter((g) => g.slot === 'hand').map((g) => g.group);
          const isProp = (o) => { for (let q = o; q; q = q.parent) if (roots.includes(q)) return true; return false; };
          const out = [];
          for (const th of [0, -0.5, 0.5]) {
            state.targetTheta = th; state.camTheta = th; state.targetPhi = 1.42; state.camPhi = 1.42;
            await new Promise((res) => setTimeout(res, 450));
            scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
            const meshes = [];
            scene.traverse((o) => { if (!o.isMesh) return; for (let q = o; q; q = q.parent) if (!q.visible) return; meshes.push(o); });
            const box = new THREE.Box3(); meshes.filter((m) => m.userData.part === 'head').forEach((m) => box.expandByObject(m));
            const xs = [], ys = [];
            for (let i = 0; i < 8; i++) {
              const v = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
              xs.push(v.x); ys.push(v.y);
            }
            const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
            const rc = new THREE.Raycaster(); let face = 0, occ = 0; const N = 30;
            for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
              rc.setFromCamera({ x: x0 + (x1 - x0) * i / N, y: y0 + (y1 - y0) * j / N }, camera);
              const hits = rc.intersectObjects(meshes, false);
              const fi = hits.findIndex((h) => h.object.userData.part === 'head' || h.object.userData.part === 'mane');
              if (fi < 0 || hits[fi].object.userData.part !== 'head') continue;
              face++;
              if (hits.slice(0, fi).some((h) => isProp(h.object))) occ++;
            }
            out.push(face ? occ / face : 1);
          }
          return out;
        }, cs);
        if (r.some((v) => v > 0)) fails.push(`${cs} ${r.map((v) => (v * 100).toFixed(1) + '%').join('/')}`);
      }
      check(`손 소품 ${cases.length}종이 얼굴을 가리지 않음`, fails.length === 0, fails.join(' | ') || cases.map((c) => c.split(':')[1]).join(','));
      await page.evaluate(() => { setCostume(null); if (accEquipped.hand) equipAccessory(accEquipped.hand); state.targetTheta = 0; state.camTheta = 0; });
    }

    // ---- 손 소품이 머리를 뚫지 않는다: 기본 자세 + 상호작용 전 구간 (사용자 요청 2026-12-12) ----
    console.log('\n[실행 가드] 손 소품(돋보기·잠자리채·뿅망치·광선검·손선풍기)이 기본 자세와 상호작용 중에 머리를 뚫지 않음');
    {
      await page.evaluate(() => {
        // share of a prop's vertices INSIDE the head meshes (odd ray-crossings in three directions)
        window.__propInHead = (id) => {
          const g = ACC_BY_ID[id].group; if (!g.visible) return 0;
          scene.updateMatrixWorld(true);
          const heads = [];
          headModelGroup.traverse((o) => {
            if (!o.isMesh || o.userData.isBrick) return; let vis = true;
            for (let q = o; q && q !== headModelGroup; q = q.parent) if (!q.visible || q === cosHead || q === accHeadGroup) vis = false;
            if (vis && o.geometry.attributes.position.count > 200) heads.push(o);
          });
          const sides = heads.map((o) => { const s = o.material.side; o.material.side = THREE.DoubleSide; return s; });
          const rc = new THREE.Raycaster();
          const DIRS = [new THREE.Vector3(0.31, 0.83, 0.46), new THREE.Vector3(-0.7, 0.1, -0.7), new THREE.Vector3(0.2, -0.9, 0.38)].map((d) => d.normalize());
          let inside = 0, tot = 0; const v = new THREE.Vector3();
          g.traverse((o) => {
            if (!o.isMesh || !o.visible) return; const pos = o.geometry.attributes.position;
            const step = Math.max(1, Math.floor(pos.count / 60));
            for (let i = 0; i < pos.count; i += step) {
              v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); tot++;
              if (heads.some((h) => DIRS.every((d) => { rc.set(v, d); return rc.intersectObject(h, false).length % 2 === 1; }))) inside++;
            }
          });
          heads.forEach((o, i) => { o.material.side = sides[i]; });
          return tot ? inside / tot : 0;
        };
      });
      const fails = [];
      for (const id of ['magnifier', 'net', 'hammer', 'sword', 'fan']) {
        const r = await page.evaluate(async (id) => {
          stopEmote(); setCostume(null); state.legacyLevel = 40;
          if (accEquipped.hand) equipAccessory(accEquipped.hand);
          equipAccessory(id);
          await new Promise((res) => setTimeout(res, 600));
          let idle = 0; for (let i = 0; i < 5; i++) { await new Promise((res) => setTimeout(res, 120)); idle = Math.max(idle, __propInHead(id)); }
          const bad = [];
          const act = ITEM_ACTIONS[id];
          if (act) {
            for (let T = 0; T <= act.dur; T += 0.1) {
              startItemAction();
              Object.defineProperty(ITEM_ACT, 't', { get() { return window.__T; }, set(v) {}, configurable: true });
              window.__T = T; await new Promise((res) => setTimeout(res, 120));
              const f = __propInHead(id); if (f > 0) bad.push(`${T.toFixed(1)}s:${(f * 100).toFixed(0)}%`);
              delete ITEM_ACT.t; ITEM_ACT.t = 0; resetItemAction();
            }
          }
          return { idle, bad };
        }, id);
        if (r.idle > 0 || r.bad.length) fails.push(`${id} 기본 ${(r.idle * 100).toFixed(1)}% ${r.bad.join(' ')}`);
      }
      check('손 소품 5종: 머리 관통 0% (기본 자세 · 상호작용 전 구간)', fails.length === 0, fails.join(' | '));
      // 코스튬 손 소품 전부: 움직이는(깃발 펄럭임 등) 한 주기 내내 칩 링·얼굴을 뚫지 않음
      // (사용자 보고 2026-12-14: 광복절 태극기 16%, 같은 점검에서 부산 바캉스·여행 브이로거 셀카봉 11%·7%)
      const libAll = {};
      const cosHandIds = await page.evaluate(() => COSTUMES.filter((d) => { buildCostume(d); const hand = d.slotGroups.some((g) => g.slot === 'hand'); if (COS.active !== d) disposeCostumeDefinition(d, true); return hand; }).map((d) => d.id));
      const cosPen = async (cid, slot) => page.evaluate(async ([cid, slot]) => {
        stopEmote(); if (accEquipped.hand) equipAccessory(accEquipped.hand); setCostume(cid);
        await new Promise((res) => setTimeout(res, 300));
        const roots = COS_BY_ID[cid].slotGroups.filter((g) => g.slot === slot).map((g) => g.group);
        scene.updateMatrixWorld(true);
        const heads = [];
        headModelGroup.traverse((o) => {
          if (!o.isMesh || o.userData.isBrick) return; let vis = true;
          for (let q = o; q && q !== headModelGroup; q = q.parent) if (!q.visible || q === cosHead || q === accHeadGroup) vis = false;
          if (vis && o.geometry.attributes.position.count > 200) heads.push(o);
        });
        const sides = heads.map((o) => { const s = o.material.side; o.material.side = THREE.DoubleSide; return s; });
        const rc = new THREE.Raycaster();
        const DIRS = [new THREE.Vector3(0.31, 0.83, 0.46), new THREE.Vector3(-0.7, 0.1, -0.7), new THREE.Vector3(0.2, -0.9, 0.38)].map((d) => d.normalize());
        let worst = 0, tot = 0; const v = new THREE.Vector3();
        for (let k = 0; k < 12; k++) {
          await new Promise((res) => setTimeout(res, 90)); scene.updateMatrixWorld(true);
          let inside = 0; tot = 0;
          roots.forEach((g) => g.traverse((o) => {
            if (!o.isMesh) return; for (let q = o; q; q = q.parent) if (!q.visible) return;
            const pos = o.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 60));
            for (let i = 0; i < pos.count; i += step) {
              v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); tot++;
              if (heads.some((h) => DIRS.every((d) => { rc.set(v, d); return rc.intersectObject(h, false).length % 2 === 1; }))) inside++;
            }
          }));
          worst = Math.max(worst, tot ? inside / tot : 1);
        }
        heads.forEach((o, i) => { o.material.side = sides[i]; });
        setCostume(null);
        return { worst, tot };
      }, [cid, slot]);
      for (const cid of cosHandIds) libAll[cid] = await cosPen(cid, 'hand');
      const libBad = Object.entries(libAll).filter(([, r]) => !(r.tot > 5 && r.worst === 0));
      check(`코스튬 손 소품 ${cosHandIds.length}종(광복절 태극기·셀카봉 등): 움직이는 동안 칩 링·얼굴 관통 0%`, cosHandIds.includes('liberation') && libBad.length === 0,
        libBad.map(([id, r]) => `${id} ${(r.worst * 100).toFixed(1)}%`).join(' | ') || cosHandIds.join(','));
      // 서울 여행자 모자: 칩 링 꼭대기 위에 얹힘 (사용자 보고 2026-12-14: 링 윗부분이 모자 아랫단을 뚫어 옆·뒤에서 모자가 잘려 보임, 모자 정점 15%)
      const seoulCap = await cosPen('t_seoul', 'head');
      check('서울 여행자 모자: 칩 링·머리 관통 0%', seoulCap.tot > 20 && seoulCap.worst === 0, `${(seoulCap.worst * 100).toFixed(1)}% · 점 ${seoulCap.tot}개`);
      // 서울 여행자 모자: 뜨지 않고 링에 딱 맞음 (사용자 요청 2026-12-14 '너무 붕 뜬 디자인, 겹치지도 않게 딱 맞게')
      // 아랫단 둘레 전체가 링 표면에서 0.008~0.035 (예전 평평한 반구는 양옆 ~0.1 떠 있었다), 크라운 어느 점도 링 안에 없음.
      // chipRingSdf가 실제 링 메시와 같은지도 함께 확인(링 정점 전부 표면에서 0.004 안).
      const seoulFit = await page.evaluate(() => {
        stopEmote(); setCostume('t_seoul'); scene.updateMatrixWorld(true);
        const inv = new THREE.Matrix4().copy(maneRing.matrixWorld).invert(), v = new THREE.Vector3();
        const RP = maneRing.geometry.attributes.position; let ringErr = 0;
        for (let i = 0; i < RP.count; i++) { v.fromBufferAttribute(RP, i); ringErr = Math.max(ringErr, Math.abs(chipRingSdf(v.x, v.y, v.z))); }
        let crown = null; COS_BY_ID.t_seoul.parts.head.traverse((o) => { if (o.userData.seoulCrown) crown = o; });
        if (!crown) return { crown: false };
        const P = crown.geometry.attributes.position, row = 97; // 아랫단 = 첫 줄(둘레 96칸 + 1)
        let rimMin = 9, rimMax = -9, inside = 0;
        for (let i = 0; i < P.count; i++) {
          v.fromBufferAttribute(P, i).applyMatrix4(crown.matrixWorld).applyMatrix4(inv);
          const d = chipRingSdf(v.x, v.y, v.z);
          if (d < 0) inside++;
          if (i < row) { rimMin = Math.min(rimMin, d); rimMax = Math.max(rimMax, d); }
        }
        // 챙: 링에서 0.012 넘게 떨어짐 (사용자 보고 2026-12-15 '챙이 살짝 겹침' — 예전 일자 뿌리는 링 앞 모서리에서 0.006)
        let billMin = 9, bills = 0;
        COS_BY_ID.t_seoul.parts.head.traverse((o) => { if (!o.userData.seoulBill) return; bills++; const Q = o.geometry.attributes.position;
          for (let i = 0; i < Q.count; i++) { v.fromBufferAttribute(Q, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv); billMin = Math.min(billMin, chipRingSdf(v.x, v.y, v.z)); } });
        setCostume(null);
        return { crown: true, ringErr: +ringErr.toFixed(4), rimMin: +rimMin.toFixed(3), rimMax: +rimMax.toFixed(3), inside, n: P.count, bills, billMin: +billMin.toFixed(4) };
      });
      check('서울 여행자 모자: 아랫단이 링에 딱 맞음(둘레 전체 틈 0.008~0.035, 크라운이 링 안으로 안 들어감)',
        seoulFit.crown && seoulFit.ringErr < 0.004 && seoulFit.rimMin >= 0.008 && seoulFit.rimMax <= 0.035 && seoulFit.inside === 0, JSON.stringify(seoulFit));
      check('서울 여행자 모자 챙: 링 앞 모서리에 붙어 겹쳐 보이지 않음 (링에서 0.012 넘게, 예전 0.006)', seoulFit.bills === 3 && seoulFit.billMin > 0.012, `${seoulFit.billMin}`);
      await page.evaluate(() => { if (accEquipped.hand) equipAccessory(accEquipped.hand); });
    }

    // ---- 질감 탭 (Lv.6): 기본 · 털 · 레고 · 유리 ----
    console.log('\n[실행 가드] 질감: 레고는 얼굴까지 브릭 · 표정 따라 바뀜 · 유리는 진한 색 · 저장 유지');
    {
      const r = await page.evaluate(async () => {
        state.level = 50; stopEmote(); setCostume(null);
        setTexture('brick', { silent: true });
        await new Promise((res) => setTimeout(res, 300));
        const face = TEXTURE.bricks.find((b) => b.isFace);
        const featHidden = !!TEXTURE.features && TEXTURE.features.length > 10 && TEXTURE.features.every((o) => !o.layers.test(camera.layers));
        // count dark (eye / mouth) bricks in the face mosaic
        const dark = () => { let n = 0; const f = TEXTURE.bricks.find((b) => b.isFace); if (!f) return 0; const c = new THREE.Color();
          for (let i = 0; i < f.inst.count; i++) { f.inst.getColorAt(i, c); if (c.r + c.g + c.b < 0.15) n++; } return n; };
        const dark0 = dark();
        // no little skin bricks of the face under the bangs (they poked up between the hair bricks)
        let underBangs = 0;
        { const f = TEXTURE.bricks.find((b) => b.isFace), m = new THREE.Matrix4(), p = new THREE.Vector3();
          if (f) for (let i = 0; i < f.inst.count; i++) { f.inst.getMatrixAt(i, m); p.setFromMatrixPosition(m); if (bangsSdf(p.x, p.y, p.z) < 0.03) underBangs++; } }
        const key0 = TEXTURE.faceKey;
        setExpression('happy', 8);
        await new Promise((res) => setTimeout(res, 1500));
        const changed = TEXTURE.faceKey !== key0;
        setExpression('normal', 0.1);
        setTexture('glass', { silent: true });
        const glassOn = [...FUR_SKIN].every((m) => m.transparent && m.defines && 'CHIBI_GLASS' in m.defines);
        const bricksGone = TEXTURE.bricks.length === 0 && TEXTURE.features === null;
        saveProgress();
        const saved = JSON.parse(localStorage.getItem('chibion-progress-v1')).texture;
        setTexture('clay', { silent: true });
        const glassOff = [...FUR_SKIN].every((m) => !m.transparent);
        const label = document.querySelector('#texture-grid [data-tex="clay"] span:last-child').textContent.trim();
        return { face: face ? face.inst.count : 0, featHidden, dark0, underBangs, changed, glassOn, bricksGone, saved, glassOff, label };
      });
      check('레고: 얼굴도 브릭으로 조립 (이목구비는 브릭 색으로)', r.face > 500 && r.featHidden && r.dark0 > 10, `얼굴 브릭 ${r.face}, 검은 브릭 ${r.dark0}, 이목구비 메시 숨김 ${r.featHidden}`);
      check('레고: 표정이 바뀌면 얼굴 브릭도 다시 조립', r.changed);
      const cov = await page.evaluate(async () => {
        setTexture('brick', { silent: true });
        const count = () => TEXTURE.bricks.reduce((a, b) => a + b.inst.count, 0);
        setCostume(null); buildBricks(); const bare = count();
        setCostume('dealer'); buildBricks(); const dressed = count(), covers = TEXTURE.covers.length;
        // every remaining body brick centre must lie outside the vest / shirt cloth
        let inside = 0; const w = new THREE.Vector3(), m = new THREE.Matrix4(), lp = new THREE.Vector3();
        scene.updateMatrixWorld(true);
        TEXTURE.bricks.forEach(({ inst, mesh }) => { for (let i = 0; i < inst.count; i++) { inst.getMatrixAt(i, m); w.setFromMatrixPosition(m); mesh.localToWorld(w);
          for (const t of TEXTURE.covers) if (t.cloth && t.anchor === rigidAnchor(mesh)) { lp.copy(w).applyMatrix4(t.inv); if (t.bb.containsPoint(lp) && t.f(lp) < 0) { inside++; break; } } } });
        setCostume(null); setTexture('clay', { silent: true });
        return { bare, dressed, covers, inside };
      });
      check('레고 + 코스튬: 옷이 덮는 자리 몸 브릭 제거 (옷 밖으로 삐져나오지 않음)', cov.covers > 3 && cov.dressed < cov.bare && cov.inside === 0, JSON.stringify(cov));
      // 레고 + 코스튬: 옷 판정이 다른 부위(팔·손) 브릭까지 지우지 않는다 → 팔을 들어도 옆구리·팔에 구멍이 안 보인다
      // (사용자 보고 2026-12-14). 같은 자세에서 기본 질감과 레고의 깊이 지도를 비교해 '뒤가 비쳐 보이는' 가장 큰 구멍 크기를 잰다.
      {
        const holes = await page.evaluate(async () => {
          const depthMap = (W, H) => {
            const rt = new THREE.WebGLRenderTarget(W, H), dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
            const swaps = [], others = [];
            const under = (o) => { for (let q = o; q; q = q.parent) if (q === characterRoot) return true; return false; };
            const holds = (c) => { for (let q = characterRoot; q; q = q.parent) if (q === c) return true; return false; };
            scene.children.forEach((c) => { if (!holds(c) && c.visible && !c.isLight) { others.push(c); c.visible = false; } });
            characterRoot.traverse((o) => { if (o.isMesh && o.material !== HIDDEN_MAT) { swaps.push([o, o.material]); o.material = dm; } });
            const bg = scene.background; scene.background = null;
            const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
            renderer.setClearColor(0xffffff, 1); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.setClearColor(cc, ca);
            const px = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px);
            swaps.forEach(([o, m]) => { o.material = m; }); others.forEach((c) => { c.visible = true; }); scene.background = bg; rt.dispose();
            const n = camera.near, f = camera.far, out = new Float32Array(W * H);
            for (let i = 0; i < W * H; i++) {
              if (px[i * 4] === 255 && px[i * 4 + 1] === 255 && px[i * 4 + 2] === 255 && px[i * 4 + 3] === 255) { out[i] = Infinity; continue; }
              const d = px[i * 4] / 255 / 16777216 + px[i * 4 + 1] / 255 / 65536 + px[i * 4 + 2] / 255 / 256 + px[i * 4 + 3] / 255;
              out[i] = (2 * n * f) / (f + n - (d * 2 - 1) * (f - n));
            }
            return out;
          };
          const biggest = (mask, W) => { const S = new Set(mask), seen = new Set(); let best = 0;
            for (const s0 of S) { if (seen.has(s0)) continue; const q = [s0]; seen.add(s0); let c = 0;
              while (q.length) { const i = q.pop(); c++; for (const j of [i - 1, i + 1, i - W, i + W]) if (S.has(j) && !seen.has(j)) { seen.add(j); q.push(j); } }
              best = Math.max(best, c); } return best; };
          const res = {};
          for (const cos of ['dealer', 't_kpop', 't_suit', 'songpyeon']) {
            stopEmote(); setCostume(null); setCostume(cos);
            state.turntableActive = false; turntableGroup.rotation.y = 0;
            state.targetTheta = 1.2; state.camTheta = 1.2; state.targetPhi = 1.45; state.camPhi = 1.45;
            setTexture('clay', { silent: true }); await new Promise((r) => setTimeout(r, 600));
            const W = 195, H = 422, raise = () => { leftArmPivot.rotation.set(0, 0, -2.3); rightArmPivot.rotation.set(0, 0, 2.3); scene.updateMatrixWorld(true); };
            setTexture('brick', { silent: true }); raise(); const brick = depthMap(W, H);
            setTexture('clay', { silent: true }); raise(); const clay = depthMap(W, H);
            const tol = BRICK * characterRoot.getWorldScale(new THREE.Vector3()).x * 1.1, mask = [];
            for (let i = 0; i < W * H; i++) if (isFinite(clay[i]) && brick[i] - clay[i] > tol) mask.push(i);
            res[cos] = biggest(mask, W);
          }
          setCostume(null); state.targetTheta = 0; state.camTheta = 0;
          return res;
        });
        check('레고 + 코스튬: 팔을 들어도 옆구리·팔에 구멍 없음 (가장 큰 구멍 100px 미만)', Object.values(holes).every((v) => v < 100), JSON.stringify(holes));
      }
      // 한복 배래(송편·벚꽃): 깔때기처럼 직선으로 벌어지지 않고 둥글게 부풀었다가 소맷부리로 다시 좁아진다 (2026-12-14)
      // 러너 모자: 아랫단 양옆으로 칩 링이 삐져나오지 않는다 (2026-12-14) · 양 모자 뿔: 모자 위에 붙어 있다(뜨지 않음)
      {
        const fit = await page.evaluate(() => {
          const out = {};
          // 배래: 소매 회전체 윤곽(반지름)을 위→아래로 읽어 가장 넓은 곳이 중간에 있고 끝으로 갈수록 좁아지는지
          out.sleeve = {};
          for (const cos of ['songpyeon', 't_blossom']) {
            setCostume(null); setCostume(cos);
            // 한쪽 소매(같은 부모 그룹)의 띠 회전체를 모두 이어 어깨~소맷부리 윤곽을 만든다
            let first = null;
            characterRoot.traverse((o) => { if (!first && o.isMesh && o.geometry.type === 'LatheGeometry' && o.geometry.parameters.points.length > 20) {
              let vis = true; for (let q = o; q; q = q.parent) if (q.visible === false) vis = false; if (vis) first = o; } });
            let prof = null;
            if (first) {
              prof = [];
              first.parent.children.forEach((o) => { if (o.isMesh && o.geometry.type === 'LatheGeometry' && o.geometry.parameters.points.length > 20)
                // a fitted sleeve starts with its lining and rim (8 points) and ends in a cuff band: only the cloth above the cuff has the round shape
                o.geometry.parameters.points.slice(o.name === 'fittedSleeve' ? 8 : 0).forEach((v) => { if (v.y < 0.06 && !(o.name === 'fittedSleeve' && v.y < -0.24)) prof.push([v.y, v.x]); }); });
              prof.sort((a, b) => b[0] - a[0]);
              prof = prof.filter((p, i) => i === 0 || prof[i - 1][0] - p[0] > 1e-6);
            }
            if (!prof) { out.sleeve[cos] = null; continue; }
            const rs = prof.map(([, r]) => r), top = rs[0], end = rs[rs.length - 1], peak = Math.max(...rs), pi = rs.indexOf(peak);
            // 꺾임(기울기 급변) 없이 매끈한지: 이웃 기울기 차이의 최댓값
            let kink = 0; for (let i = 1; i < prof.length - 1; i++) {
              const s1 = (prof[i][1] - prof[i - 1][1]) / (prof[i - 1][0] - prof[i][0] || 1e-9), s2 = (prof[i + 1][1] - prof[i][1]) / (prof[i][0] - prof[i + 1][0] || 1e-9);
              kink = Math.max(kink, Math.abs(s2 - s1)); }
            out.sleeve[cos] = { peakMid: pi > 1 && pi < rs.length - 2, narrowEnd: end < peak - 0.03, top: +top.toFixed(3), peak: +peak.toFixed(3), end: +end.toFixed(3), kink: +kink.toFixed(2) };
          }
          // 러너 모자: 칩 링 정점 중 모자 아랫단(테두리 두께 0.012) 위에 있으면서 크라운 밖인 것 = 0
          setCostume(null); setCostume('t_runner');
          const { R, SY, SZ, Y0 } = RUNCAP; maneRing.updateMatrixWorld(true);
          const inv = new THREE.Matrix4().copy(maneRing.parent.matrixWorld).invert(), P = maneRing.geometry.attributes.position, v = new THREE.Vector3();
          let poke = 0, worst = 0;
          for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(maneRing.matrixWorld).applyMatrix4(inv);
            const y = v.y - Y0; if (y <= 0.012) continue;
            if (Math.hypot(v.x / R, y / (R * SY), (v.z + 0.01) / (R * SZ)) > 1) { poke++; worst = Math.max(worst, y); } }
          out.runner = { poke, worst: +worst.toFixed(3), height: +(R * SY).toFixed(3) };
          setCostume(null);
          // 양 모자: 모자 몸통 밖 장식(뿔·털뭉치·귀) 모두 모자 표면에서 0.01 안
          const d = ACC_BY_ID.zh_sheep; ensureAccessoryBuilt(d); let hood = null;
          d.group.traverse((o) => { if (!hood && o.isMesh && o.userData.sdf && o.geometry.attributes.aFront) hood = o; });
          hood.updateMatrixWorld(true); const hinv = new THREE.Matrix4().copy(hood.matrixWorld).invert(); let far = 0;
          hood.parent.children.forEach((ch) => { if (ch === hood) return; let mn = 9; ch.updateMatrixWorld(true);
            ch.traverse((o) => { if (!o.isMesh) return; const Q = o.geometry.attributes.position;
              for (let i = 0; i < Q.count; i += 2) { v.fromBufferAttribute(Q, i).applyMatrix4(o.matrixWorld).applyMatrix4(hinv); mn = Math.min(mn, hoodSdf(v.x, v.y, v.z)); } });
            // the dark tip and the rings sit on the horn, not on the hat: a part may also hang on a part that touches the hat
            if (mn > 0.02) hood.parent.children.forEach((by) => { if (by === hood || by === ch) return; const A = [], B = []; [[ch, A], [by, B]].forEach(([g, L]) => g.traverse((o) => { if (!o.isMesh) return; const Q = o.geometry.attributes.position; for (let i = 0; i < Q.count; i += 2) L.push(new THREE.Vector3().fromBufferAttribute(Q, i).applyMatrix4(o.matrixWorld).applyMatrix4(hinv)); }));
              if (B.some((q) => hoodSdf(q.x, q.y, q.z) <= 0.02)) A.forEach((q) => B.forEach((w) => { mn = Math.min(mn, q.distanceTo(w)); })); });
            far = Math.max(far, mn); });
          out.sheepFar = +far.toFixed(3);
          return out;
        });
        for (const [cos, sv] of Object.entries(fit.sleeve)) check(`한복 배래(${cos}): 둥글게 부풀고 소맷부리로 좁아짐, 꺾임 없음`, !!sv && sv.peakMid && sv.narrowEnd && sv.kink < 1.5, JSON.stringify(sv));
        check('러너 모자 아랫단 옆으로 칩 링이 안 삐져나옴 (높이 유지 ≈ 0.44)', fit.runner.poke === 0 && Math.abs(fit.runner.height - 0.44) < 0.02, JSON.stringify(fit.runner));
        check('양 모자 뿔이 모자에 붙어 있음 (장식 뜬 거리 ≤ 0.02, 예전 뿔 0.043)', fit.sheepFar <= 0.02, `${fit.sheepFar}`);
      }
      // 송편 한복 (사용자 보고, 2026-12-14): 송편 든 오른팔 소매가 칩 링·얼굴·몸통을 파고들지 않는다 + 받침대 위 송편상
      {
        const sp = await page.evaluate(async () => {
          stopEmote(); setCostume(null); setCostume('songpyeon');
          await new Promise((r) => setTimeout(r, 1500)); scene.updateMatrixWorld(true);
          const targets = [];
          headModelGroup.traverse((o) => { if (!o.isMesh || o.userData.isBrick) return; let vis = true;
            for (let q = o; q && q !== headModelGroup; q = q.parent) if (!q.visible || q === cosHead || q === accHeadGroup) vis = false;
            if (vis && o.geometry.attributes.position.count > 200) targets.push(o); });
          characterRoot.traverse((o) => { if (o.isMesh && o.material === matTorso) targets.push(o); });
          const sides = targets.map((o) => { const sd = o.material.side; o.material.side = THREE.DoubleSide; return sd; });
          const rc = new THREE.Raycaster(), v = new THREE.Vector3();
          const DIRS = [new THREE.Vector3(0.31, 0.83, 0.46), new THREE.Vector3(-0.7, 0.1, -0.7), new THREE.Vector3(0.2, -0.9, 0.38)].map((d) => d.normalize());
          // 어깨 이음매(팔 기준 y > -0.1, 원래 칩 링 밑에 숨는 자리)는 빼고, 소매 천(양면 회전체·소맷부리 단)만 센다
          let inside = 0, n = 0;
          rightArmPivot.traverse((o) => { if (!o.isMesh || !(o.material.side === THREE.DoubleSide || o.geometry.type === 'TorusGeometry')) return;
            let vis = true; for (let q = o; q; q = q.parent) if (!q.visible) vis = false; if (!vis) return;
            const P = o.geometry.attributes.position;
            for (let i = 0; i < P.count; i += 2) {
              if (o.geometry.type !== 'TorusGeometry' && P.getY(i) > -0.1) continue;
              n++; v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld);
              if (targets.some((t) => DIRS.every((d) => { rc.set(v, d); return rc.intersectObject(t, false).length % 2 === 1; }))) inside++;
            } });
          targets.forEach((o, i) => { o.material.side = sides[i]; });
          // 송편상: 바닥 소품 그룹(cosFloor = turntableGroup 자식)에 있고, 받침대 윗면(y 0)에 서 있고, 받침대 안, 치비언 피부와 안 겹침
          const fl = COS.active.parts.floor; const inv = new THREE.Matrix4().copy(turntableGroup.matrixWorld).invert();
          let reach = 0, minY = 9;
          fl.traverse((o) => { if (!o.isMesh) return; const P = o.geometry.attributes.position;
            for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
              reach = Math.max(reach, Math.hypot(v.x, v.z)); minY = Math.min(minY, v.y); } });
          // 치비언 피부 정점 중 송편상의 물건 하나하나(상·그릇·송편…)의 원기둥 안에 든 것.
          // (old: one cylinder as wide as the table and as tall as the tallest dish; a swaying hand over the empty edge counted as a hit)
          let skinIn = 0; const items = [];
          fl.traverse((o) => { if (!o.isMesh) return; const b = new THREE.Box3(), P = o.geometry.attributes.position;
            for (let i = 0; i < P.count; i++) b.expandByPoint(v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv));
            const c = b.getCenter(new THREE.Vector3()); items.push({ x: c.x, z: c.z, y0: b.min.y, y1: b.max.y, r: Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2 }); });
          characterRoot.traverse((o) => { if (!o.isMesh || !FUR_SKIN.has(o.material)) return; const P = o.geometry.attributes.position;
            for (let i = 0; i < P.count; i += 3) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
              if (items.some((q) => v.y > q.y0 && v.y < q.y1 && Math.hypot(v.x - q.x, v.z - q.z) < q.r)) skinIn++; } });
          const out = { inside, n, share: +(inside / Math.max(1, n)).toFixed(3), floorParent: fl.parent === cosFloor && cosFloor.parent === turntableGroup,
            meshes: 0, minY: +minY.toFixed(3), reach: +reach.toFixed(2), skinIn, shown: fl.visible };
          fl.traverse((o) => { if (o.isMesh) out.meshes++; });
          setCostume(null); out.hiddenAfter = !fl.visible;
          return out;
        });
        check('송편 한복: 오른팔 소매가 칩 링·얼굴·몸통을 파고들지 않음 (소매 정점 8% 미만, 예전 33%)', sp.share < 0.08, JSON.stringify({ inside: sp.inside, n: sp.n, share: sp.share }));
        check('송편 한복: 받침대 위 송편상 (바닥 그룹·윗면에 섬·받침대 안·치비언과 안 겹침·벗으면 사라짐)',
          sp.floorParent && sp.meshes > 20 && Math.abs(sp.minY) < 0.01 && sp.reach < 0.92 && sp.skinIn === 0 && sp.shown && sp.hiddenAfter,
          JSON.stringify({ meshes: sp.meshes, minY: sp.minY, reach: sp.reach, skinIn: sp.skinIn, shown: sp.shown, hiddenAfter: sp.hiddenAfter }));
      }
      // 레고 + 코스튬 상태로 찰흙 모드에 들어가면 옷이 숨겨지므로 몸 브릭이 다시 채워져야 한다 (사용자 보고 2026-12-13)
      const clayB = await page.evaluate(async () => {
        const torso = () => { const t = TEXTURE.bricks.find((x) => x.mesh === torsoMesh); return t ? t.inst.count : 0; };
        setTexture('brick', { silent: true });
        setCostume(null); buildBricks(); const bare = torso();
        setCostume('dealer'); buildBricks(); const dressed = torso();
        enterClayMode(); const inClay = torso();
        await new Promise((res) => setTimeout(res, 1000)); const inClayLater = torso();
        const brickInClay = (CLAY.entries || []).some((e) => e.mesh.userData.isBrick);
        exitClayMode(); const after = torso();
        setCostume(null); setTexture('clay', { silent: true });
        return { bare, dressed, inClay, inClayLater, after, brickInClay };
      });
      check('레고 + 코스튬 → 찰흙 모드: 몸통 브릭이 다시 채워짐 (나오면 옷 밑 브릭 다시 제거)',
        clayB.dressed < clayB.bare && clayB.inClay === clayB.bare && clayB.inClayLater === clayB.bare && clayB.after === clayB.dressed && !clayB.brickInClay,
        JSON.stringify(clayB));
      // 레고 상태에서 찰흙으로 빚으면 브릭이 바로 따라 바뀌고, 찰흙 모드를 끄면 원래 모양으로 돌아온다 (사용자 보고 2026-12-13)
      const sculpt = await page.evaluate(async () => {
        const wait = (ms) => new Promise((res) => setTimeout(res, ms));
        const sig = () => TEXTURE.bricks.filter((x) => !x.isFace).map((x) => { const m = new THREE.Matrix4(), v = new THREE.Vector3(); let s = x.inst.count;
          for (let i = 0; i < x.inst.count; i += 5) { x.inst.getMatrixAt(i, m); v.setFromMatrixPosition(m); s += v.x * 31 + v.y * 17 + v.z * 13; } return s.toFixed(3); }).join('|');
        setCostume(null); setTexture('brick', { silent: true }); await wait(500);
        state.turntableActive = false; turntableGroup.rotation.y = 0;
        enterClayMode(); await wait(300);
        const rest = sig();
        const c = new THREE.Vector3(0, 0.45, 0.27); characterRoot.localToWorld(c); c.project(camera);
        const rect = renderer.domElement.getBoundingClientRect();
        clayPointerStart(rect.left + (c.x + 1) / 2 * rect.width, rect.top + (1 - c.y) / 2 * rect.height);
        const hit = CLAY.pressing;
        await wait(600); const pressing = sig();
        clayPointerEnd(); await wait(300);
        exitClayMode(); const exitNow = sig();
        await wait(1200); const exitLater = sig();
        setTexture('clay', { silent: true });
        return { hit, followsSculpt: pressing !== rest, restored: exitNow === rest, staysRestored: exitLater === rest };
      });
      check('레고 + 찰흙 모드: 빚는 대로 브릭이 바로 바뀌고, 끄면 원래 모양으로 복귀',
        sculpt.hit && sculpt.followsSculpt && sculpt.restored && sculpt.staysRestored, JSON.stringify(sculpt));
      // 레고: 칩 링 옆면(바깥 테두리)과 앞면도 기본 질감과 같은 자리에 포인트 색 (사용자 보고 2026-12-14).
      // 예전엔 텍스처 v = 1.0이 0으로 감겨 옆면이 전부 바탕색, 앞면 띠는 주황→빨강으로 번졌다. 컬러 스튜디오 색도 따라가야 한다.
      {
        const chip = await page.evaluate(() => {
          const out = {};
          for (const th of [COLOR_THEMES[0], COLOR_THEMES[3]]) {
            applyColorTheme(th.id, true); setTexture('brick', { silent: true }); buildBricks();
            const t = TEXTURE.bricks.find((x) => x.mesh === maneRing), m = new THREE.Matrix4(), p = new THREE.Vector3(), c = new THREE.Color();
            const S = new THREE.Color(th.stripeHex).convertSRGBToLinear(), Bc = new THREE.Color(th.baseHex).convertSRGBToLinear();
            const d = (a, b) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
            const z = { rimS: [0, 0], rimB: [0, 0], frontS: [0, 0] };
            for (let i = 0; i < t.inst.count; i++) {
              t.inst.getMatrixAt(i, m); p.setFromMatrixPosition(m); t.inst.getColorAt(i, c);
              const r = Math.hypot(p.x, p.y), k = ((Math.atan2(p.y, p.x) / (Math.PI * 2) * 8) % 1 + 1) % 1;
              const isS = k < 0.18 || k > 0.82, isB = k > 0.32 && k < 0.68, nearS = d(c, S) < d(c, Bc);
              const key = r > 0.8 && Math.abs(p.z) < 0.14 ? (isS ? 'rimS' : isB ? 'rimB' : null) : (p.z > 0.15 && r > 0.72 && r < 0.78 && isS ? 'frontS' : null);
              if (!key) continue;
              z[key][0]++; if (key === 'rimB' ? !nearS : nearS) z[key][1]++;
            }
            out[th.id] = Object.fromEntries(Object.entries(z).map(([k, [n, ok]]) => [k, n ? Math.round(ok / n * 100) : -1]));
          }
          applyColorTheme('original', true); setTexture('clay', { silent: true });
          return out;
        });
        check('레고: 칩 옆면·앞면 포인트 색이 기본 질감과 같은 자리 (컬러 스튜디오 색 포함, 95% 이상)',
          Object.values(chip).every((z) => z.rimS >= 95 && z.rimB >= 95 && z.frontS >= 95), JSON.stringify(chip));
      }
      check('레고: 앞머리 밑 얼굴 브릭 없음 (위에서 봐도 피부색이 삐져나오지 않음)', r.underBangs === 0, `${r.underBangs}개`);
      check('유리 켜기/끄기 + 레고 정리', r.glassOn && r.bricksGone && r.glassOff, JSON.stringify(r));
      check("질감 저장 필드(texture) · 첫 칸 이름 '기본'", r.saved === 'glass' && r.label === '기본', `${r.saved} · ${r.label}`);
      const glassSrc = /gl_FragColor\.a = mix\(0\.72, 0\.97, fr\);/.test(src);
      check('유리 색 진하게 (최소 불투명도 0.72)', glassSrc);
    }

    // ---- 갓: 머리(칩 링)가 갓 챙·대우를 뚫지 않는다 (한양 여행객 · 선비) ----
    console.log('\n[실행 가드] 갓을 쓴 코스튬에서 머리가 갓을 뚫지 않음');
    {
      const res = [];
      for (const id of ['t_hanyang', 't_seonbi']) {
        res.push(await page.evaluate(async (id) => {
          stopEmote(); setCostume(id); await new Promise((r) => setTimeout(r, 500)); scene.updateMatrixWorld(true);
          let gat = null; cosHead.traverse((o) => { if (o.name === 'gat') gat = o; });
          if (!gat) return `${id}: 갓 없음`;
          const inv = new THREE.Matrix4().copy(gat.matrixWorld).invert(), v = new THREE.Vector3();
          // the brim slopes down toward its edge (12-25 redesign), so the limit follows its real profile, a little below it
          // seatOnRing also bends the brim down along the ring: y - droop * x²
          const D = gat.userData.droop || 0, B = gat.userData.brim, brimY = (r) => { let i = 1; while (i < B.length - 1 && r > B[i][0]) i++; const [a, b] = [B[i - 1], B[i]]; return r <= a[0] ? a[1] : a[1] + (b[1] - a[1]) * (r - a[0]) / (b[0] - a[0]); };
          let n = 0;
          headModelGroup.traverse((o) => {
            if (!o.isMesh) return; for (let q = o; q; q = q.parent) if (q === cosHead || q === accHeadGroup || !q.visible) return;
            const pos = o.geometry.attributes.position;
            for (let i = 0; i < pos.count; i++) {
              v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
              const r = Math.hypot(v.x, v.z);
              if (r < 0.66 && v.y > brimY(r) - D * v.x * v.x - 0.004) n++;
            }
          });
          setCostume(null);
          return n ? `${id}: ${n}개 정점이 갓 위로` : '';
        }, id));
      }
      check('한양 여행객 · 선비: 머리가 갓을 뚫지 않음', res.every((r) => !r), res.filter(Boolean).join(' | '));
    }

    // ---- user report 12-26: parts of the costumes cut through each other ----
    console.log('\n[실행 가드] 코스튬끼리 겹침: 꼬리가 등에 멘 것을 뚫지 않음 · 선비 바지가 도포를 뚫지 않음 · 안장이 긴 옷을 뚫지 않음');
    {
      const r = await page.evaluate(async () => {
        const wait = (ms) => new Promise((res) => setTimeout(res, ms)), v = new THREE.Vector3(), out = { tail: {} };
        stopEmote();
        for (const id of ['t_seoul', 't_vlog', 'f_astro']) {
          setCostume(id); await wait(400);
          const y = tailPivot.position.y, rot = tailPivot.rotation.clone(), packs = [];
          COS.active.parts.body.traverse((o) => { if (!o.isMesh) return; const b = new THREE.Box3().setFromObject(o), c = characterRoot.worldToLocal(b.getCenter(new THREE.Vector3())), s = b.getSize(new THREE.Vector3()); if (c.z < -0.25 && s.x > 0.3 && s.y > 0.3) packs.push(o); });
          let hit = 0;
          for (const rx of [-0.5, -0.42, -0.34]) for (const ry of [-0.5, 0, 0.5]) { // the whole wag
            tailPivot.rotation.set(y < 0.4 ? rx : rx + 0.42, ry, 0); characterRoot.updateMatrixWorld(true);
            packs.forEach((p) => {
              const g = p.geometry; if (!g.boundingBox) g.computeBoundingBox(); const box = g.boundingBox.clone().expandByScalar(-0.02), inv = new THREE.Matrix4().copy(p.matrixWorld).invert();
              [tailStem, tailTip].forEach((m) => { const q = m.geometry.attributes.position; for (let i = 0; i < q.count; i++) if (box.containsPoint(v.fromBufferAttribute(q, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv))) hit++; });
            });
          }
          tailPivot.rotation.copy(rot); out.tail[id] = [packs.length, hit];
        }
        // widest point of trousers and robe at each height and direction
        setCostume('t_seonbi'); await wait(400); characterRoot.updateMatrixWorld(true);
        const big = COS.active.parts.body.children.map((c) => { let m = null; c.traverse((o) => { if (o.isMesh && (!m || o.geometry.attributes.position.count > m.geometry.attributes.position.count)) m = o; }); return m; }).filter((m) => m && m.geometry.attributes.position.count > 3000);
        const reach = (m) => { const R = {}, q = m.geometry.attributes.position; for (let i = 0; i < q.count; i++) { characterRoot.worldToLocal(v.fromBufferAttribute(q, i).applyMatrix4(m.matrixWorld)); if (v.y < 0.16 || v.y > 0.42) continue; const k = Math.floor(v.y / 0.04) + '|' + Math.floor(Math.atan2(v.x, v.z - 0.04) / 0.3); R[k] = Math.max(R[k] || 0, Math.hypot(v.x, v.z - 0.04)); } return R; };
        const [pants, robe] = big.map(reach); out.meshes = big.length; out.legs = Object.keys(pants).filter((k) => robe[k] && pants[k] > robe[k] + 0.003).length; out.compared = Object.keys(pants).filter((k) => robe[k]).length;
        equipAccessory('bike'); await wait(400); out.saddle = [bikeWheels.saddle.visible]; setCostume(null); await wait(200); out.saddle.push(bikeWheels.saddle.visible); equipAccessory('bike');
        return out;
      });
      check('꼬리가 배낭·생명유지장치를 뚫지 않음 (꼬리 흔드는 범위 전체)', Object.values(r.tail).every(([n, hit]) => n >= 1 && hit === 0), JSON.stringify(r.tail));
      check('선비 바지가 도포 밖으로 나오지 않음', r.compared > 40 && r.legs === 0, `${r.legs} / ${r.compared}`);
      check('긴 도포로 자전거를 타면 안장 숨김, 벗으면 다시 보임', r.saddle[0] === false && r.saddle[1] === true, JSON.stringify(r.saddle));
    }

    // ---- 이어지는 무늬 · 목도리 · 손잡이 ----
    console.log('\n[실행 가드] 옷 무늬가 옆선에서 이어짐 · 목도리가 옷 위에 얹힘 · 자전거·스쿠터 손잡이가 옷에 박히지 않음 (사용자 요청 2026-12-26)');
    {
      const r = await page.evaluate(async () => {
        const wait = (ms) => new Promise((res) => setTimeout(res, ms)), v = new THREE.Vector3(), out = { seam: {}, plain: [], scarf: {}, bar: {} };
        stopEmote(); setCostume(null);
        // the front and back pictures show the same colours at the side seam
        for (const id of ['royal_red', 'hanbok_girl', 't_hanyang', 't_busan', 't_kpop', 'f_chef', 'f_bee']) {
          setCostume(id); await wait(300);
          let worst = 0, n = 0;
          COS.active.parts.body.traverse((o) => {
            if (!o.isMesh || !o.userData.wrap) return;
            n++; const c = o.material.map.image, q = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, W = c.width / 2, A = o.geometry.attributes, sum = [0, 0];
            for (let i = 0; i < A.position.count; i++) { // C = seam width, in picture units
              const C = A.aSideU.getX(i), y = Math.min(c.height - 1, Math.floor((1 - A.uv.getY(i)) * c.height)), left = A.uv.getX(i) < 0.5;
              if (Math.abs(A.aFront.getX(i)) > 0.03 || A.position.getY(i) > 0.7) continue; // higher up the sleeve covers it
              const x = Math.min(W - 1, Math.max(0, Math.floor((0.5 + (left ? -C : C)) * W))), f = (y * c.width + x) * 4, b = f + W * 4;
              sum[0] += (Math.abs(q[f] - q[b]) + Math.abs(q[f + 1] - q[b + 1]) + Math.abs(q[f + 2] - q[b + 2])) > 90 ? 1 : 0; sum[1]++;
            }
            if (sum[1]) worst = Math.max(worst, sum[0] / sum[1]);
          });
          out.seam[id] = [n, +worst.toFixed(3)];
        }
        // the scarf moves outward on thick clothes and comes back on the bare body
        setCostume(null); equipAccessory('scarf'); await wait(300);
        const most = () => { let m = null; ACC_BY_ID.scarf.group.traverse((o) => { if (o.userData.push) m = o.userData.push; }); return m ? +Math.max(...m).toFixed(3) : -1; };
        for (const id of [null, 'f_astro', 'jackolantern', 'hanbok_girl']) { if (id) setCostume(id); await wait(700); out.scarf[id || 'bare'] = most(); }
        setCostume(null); await wait(400); out.scarf.again = most(); equipAccessory('scarf');
        // handlebar: no cloth reaches it
        for (const ride of ['bike', 'moto']) {
          equipAccessory(ride);
          for (const id of ['f_berry', 'hanbok_girl', 'ref_hanfu', 'royal_red']) {
            setCostume(id); await wait(500); scene.updateMatrixWorld(true);
            let root = ACC_BY_ID[ride].group; while (root.children.length === 1) root = root.children[0]; const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), m = new THREE.Matrix4(); let front = -9;
            let bar = -9; root.traverse((o) => { if (!o.isMesh) return; const q = o.geometry.attributes.position; m.multiplyMatrices(inv, o.matrixWorld); const b = new THREE.Box3(); for (let i = 0; i < q.count; i++) b.expandByPoint(v.fromBufferAttribute(q, i).applyMatrix4(m)); const s = b.getSize(new THREE.Vector3()); if (s.x > 0.5 && s.y < 0.06) bar = b.min.z; });
            cosBody.traverseVisible((o) => { if (!o.isMesh) return; const q = o.geometry.attributes.position; m.multiplyMatrices(inv, o.matrixWorld); for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i).applyMatrix4(m); if (Math.abs(v.x) < 0.3 && Math.abs(v.y - 0.78) < 0.02) front = Math.max(front, v.z); } });
            out.bar[ride + '+' + id] = +(bar - front).toFixed(3);
          }
          setCostume(null); equipAccessory(ride);
        }
        return out;
      });
      check('무늬 옷의 앞·뒤 그림이 옆선에서 같은 색으로 만남', Object.values(r.seam).every(([n, d]) => n >= 1 && d < 0.12), JSON.stringify(r.seam));
      check('목도리: 맨몸에서는 그대로, 두꺼운 옷에서는 바깥으로', r.scarf.bare === 0 && r.scarf.again === 0 && ['f_astro', 'jackolantern', 'hanbok_girl'].every((k) => r.scarf[k] > 0.02), JSON.stringify(r.scarf));
      check('자전거·스쿠터 손잡이가 옷보다 앞에 있음', Object.values(r.bar).every((d) => d > -0.005 && d < 0.5), JSON.stringify(r.bar));
    }

    // ---- 쇼타임 set (user 12-26: 25 of 30 designs approved, "모델링 제대로, 겹치는 일 없게") ----
    console.log('\n[실행 가드] 쇼타임 코스튬·소품: 고른 25개만 · 전부 만들어짐 · 칩 링·갈기·꼬리를 뚫지 않음 · 옛 기록도 레벨로 열림');
    {
      const r = await page.evaluate(async () => {
        const wait = (ms) => new Promise((res) => setTimeout(res, ms)), v = new THREE.Vector3(), w = new THREE.Vector3(), out = { bad: [], built: 0, tail: 0, ids: [...SHOWTIME.costumes, ...SHOWTIME.props].map((d) => d.id) };
        stopEmote(); setCostume(null); Object.keys(accEquipped).forEach((k) => { if (accEquipped[k]) equipAccessory(accEquipped[k]); });
        out.dropped = ['n_firebird', 'n_paper', 'n_octo', 'n_noodle', 'p_bellbow'].filter((id) => COS_BY_ID[id] || ACC_BY_ID[id]);
        out.levels = out.ids.filter((id) => { const k = COS_BY_ID[id] ? 'cos' : 'acc'; return !LevelPlan.items.some((x) => x.kind === k && x.id === id) || LevelPlan.isOpen(k, id, 1, 9999); });
        // points of a model inside the chip ring (its bottom hides every collar, so only from y 1.0 up) or inside the mane behind it
        const scan = (id, roots) => {
          scene.updateMatrixWorld(true); const ring = new THREE.Matrix4().copy(maneRing.matrixWorld).invert(), head = new THREE.Matrix4().copy(headModelGroup.matrixWorld).invert(), root = new THREE.Matrix4().copy(characterRoot.matrixWorld).invert(); let n = 0;
          roots.forEach((o) => o.traverse((m) => { if (!m.isMesh || m.isInstancedMesh || !m.visible) return; const P = m.geometry.attributes.position, st = Math.max(1, Math.floor(P.count / 1500)); for (let i = 0; i < P.count; i += st) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); w.copy(v).applyMatrix4(root); const y = w.y; w.copy(v).applyMatrix4(ring); const q = Math.hypot(w.x, w.y); if (y > 1 && Math.min(0.85 - q, q - 0.51, 0.22 - Math.abs(w.z)) > 0.02) n++; w.copy(v).applyMatrix4(head); if (w.z < -0.23 && Math.hypot(w.x / 0.6, (w.y - 0.01) / 0.59, (w.z + 0.22) / 0.42) < 0.96) n++; } }));
          if (n) out.bad.push(id + ':' + n);
        };
        for (const d of SHOWTIME.costumes) { setCostume(d.id); for (const f = renderer.info.render.frame; renderer.info.render.frame < f + 12;) await wait(60); /* the arms swing to their pose: 350 ms was one or two frames on a slow machine */ if (d.parts) out.built++; scan(d.id, [d.parts.body, d.parts.armL, d.parts.armR]); }
        setCostume(null);
        for (const d of SHOWTIME.props) {
          equipAccessory(d.id); await wait(350); if (d.built) out.built++; if (d.slot !== 'head') scan(d.id, [d.group]);
          if (d.id === 'p_duck') { // the tail comes out over the swim ring, over its whole wag
            const tube = []; d.group.traverse((m) => { if (m.isMesh && m.geometry.type === 'TorusGeometry' && m.geometry.parameters.tube > 0.1) tube.push(m); }); const { radius, tube: tr } = tube[0].geometry.parameters, inv = new THREE.Matrix4().copy(tube[0].matrixWorld).invert(), keep = tailPivot.rotation.clone();
            for (const ry of [-0.4, 0, 0.4]) { tailPivot.rotation.y = ry; tailPivot.updateMatrixWorld(true); [tailStem, tailTip].forEach((m) => { const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv); if (Math.hypot(Math.hypot(v.x, v.y) - radius, v.z) < tr - 0.005) out.tail++; } }); } tailPivot.rotation.copy(keep);
          }
          if (d.id === 'p_key') out.keyTail = tailStem.visible;
          equipAccessory(d.id);
        }
        applyTailVisibility(); out.tailBack = tailStem.visible;
        // a wide outfit widens the swim ring, the garland lies on top of thick clothes, both come back on the bare body
        const ring = () => +(ACC_BY_ID.p_duck.group.children[0].scale.x).toFixed(3), lei = () => ACC_BY_ID.p_lei.group.children[0].userData.push;
        equipAccessory('p_duck'); equipAccessory('p_lei'); await wait(400); out.fit = [ring(), lei()]; setCostume('n_sandwich'); await wait(700); out.fit.push(ring()); setCostume('n_star'); await wait(700); out.fit.push(lei()); setCostume(null); await wait(500); out.fit.push(ring(), lei()); equipAccessory('p_lei');
        // a colour picked while the prop is worn (user 12-26: "컬러 변경이 안 먹혀"): every lazy prop gets a new model, and the swim ring keeps its width
        setCostume('n_sandwich'); await wait(500); pickItemColor(ACC_BY_ID.p_duck, 1); await wait(200); out.duckKeeps = ring(); pickItemColor(ACC_BY_ID.p_duck, 0); setCostume(null); equipAccessory('p_duck');
        out.colors = 0; out.stuck = [];
        for (const d of ACCESSORIES.filter((q) => q.lazy && q.colors)) { equipAccessory(d.id); const seen = new Set([d.group.children[0]]); for (let i = 1; i < d.colors.length; i++) { pickItemColor(d, i); seen.add(d.group.children[0]); } out.colors++; if (seen.size !== d.colors.length || d.group.children.length !== 1) out.stuck.push(d.id); pickItemColor(d, 0); equipAccessory(d.id); await wait(10); }
        // the new hats: how deep in the chip ring, and the widest gap under the edge, looked at from 16 sides
        out.hats = {};
        for (const id of ['p_propeller', 'p_nest', 'p_tiara']) {
          equipAccessory(id); scene.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(maneRing.matrixWorld).invert(), pts = []; ACC_BY_ID[id].group.traverse((m) => { if (!m.isMesh) return; const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv); pts.push([v.x, v.z, chipRingSdf(v.x, v.y, v.z)]); } });
          const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, S = Array(16).fill(9); let deep = 0; pts.forEach(([x, z, d]) => { deep = Math.max(deep, -d); if (Math.hypot(x - cx, z) > 0.12) { const k = Math.floor((Math.atan2(x - cx, z) / (2 * Math.PI) + 1) * 16) % 16; S[k] = Math.min(S[k], d); } });
          out.hats[id] = [+deep.toFixed(3), +Math.max(...S.filter((q) => q < 9)).toFixed(3)]; equipAccessory(id);
        }
        return out;
      });
      check('고른 25개만 들어 있고 전부 만들어짐', r.ids.length === 25 && r.built === 25 && !r.dropped.length, `${r.ids.length} / ${r.built} / ${r.dropped}`);
      check('25개 모두 해금표에 있고 옛 기록으로 저절로 열리지 않음', !r.levels.length, r.levels.join());
      check('칩 링과 갈기를 뚫지 않음', !r.bad.length, r.bad.join(' | '));
      check('꼬리가 오리 튜브를 뚫지 않음 · 태엽을 달면 꼬리 숨김, 떼면 다시 보임', r.tail === 0 && r.keyTail === false && r.tailBack === true, JSON.stringify([r.tail, r.keyTail, r.tailBack]));
      check('착용한 채 색을 고르면 모델이 새 색으로 바뀜(12간지 모자 포함) · 오리 튜브 너비 유지', !r.stuck.length && r.colors >= 26 && r.duckKeeps > 1.2, `${r.colors} / ${r.stuck} / ${r.duckKeeps}`);
      check('새 모자 3종: 링에 0.03 넘게 파묻히지 않고 0.015 넘게 뜨지 않음', Object.values(r.hats).every(([deep, gap]) => deep <= 0.03 && gap <= 0.015), JSON.stringify(r.hats));
      check('오리 튜브는 넓은 옷에 맞게 넓어지고 꽃목걸이는 옷 위에 얹힘, 벗으면 원래대로', r.fit[0] === 1 && r.fit[1] === 0 && r.fit[2] > 1.2 && r.fit[3] > 0.01 && r.fit[4] === 1 && r.fit[5] === 0, JSON.stringify(r.fit));
    }

    // ---- 카지노 배경 ----
    console.log('\n[실행 가드] 배경: 카지노 홀 → 선택창에서 스튜디오 · 저장 유지');
    {
      const r = await page.evaluate(async () => {
        PLAIN_HALLS.casino = PLAIN_HALLS.lotte = PLAIN_HALLS.coex = true; // the halls that need no download (fallback); the ones made of pictures have their own block
        setBackground('casino', { silent: true }); updateBackground(); await new Promise((res) => setTimeout(res, 300));
        const on = !!BG.hall && BG.hall.visible;
        // 배경 버튼 = 선택창(본 서버 정식 반영 2026-12-14) → '스튜디오' 고르기
        document.getElementById('btn-bg').click();
        const panel = !document.getElementById('bg-panel').classList.contains('panel-hidden') && BG.mode === 'casino';
        document.querySelector('#bg-panel [data-bg="studio"]').click(); await new Promise((res) => setTimeout(res, 300));
        const off = panel && BG.mode === 'studio' && !BG.hall.visible && document.getElementById('bg-panel').classList.contains('panel-hidden');
        const saved = JSON.parse(localStorage.getItem('chibion-progress-v1')).background;
        let tappable = true; BG.hall.traverse((o) => { if (o.isMesh) { const hits = []; o.raycast(new THREE.Raycaster(), hits); if (hits.length) tappable = false; } });
        setBackground('casino', { silent: true });
        return { on, off, saved, tappable };
      });
      check('카지노 배경 표시 → 배경 버튼 선택창에서 스튜디오 + 저장', r.on && r.off && r.saved === 'studio', JSON.stringify(r));
    }

    // ---- default background ----
    console.log('\n[실행 가드] 기본 배경 STUDIO: 첫 방문은 스튜디오 · 저장된 배경은 유지 · 선택창 순서');
    {
      const open = async (saved, picked) => {
        const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } }), pg = await c.newPage();
        await pg.route('**/three.min.js', (q) => q.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
        await pg.route(/tailwindcss|cdn\.tailwind/, (q) => q.fulfill({ body: '', contentType: 'application/javascript' }));
        if (saved) await pg.addInitScript(([bg, pk]) => localStorage.setItem('chibion-progress-v1', JSON.stringify({ format: 'chibion-progress', version: 1, level: 3, affection: 5, background: bg, backgroundPicked: pk })), [saved, picked]);
        await pg.goto(url); await pg.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
        const o = await pg.evaluate(() => { updateBackground(); saveProgress(); const d = JSON.parse(localStorage.getItem('chibion-progress-v1')); return { mode: BG.mode, stored: `${d.background},${d.backgroundPicked}`, halls: Object.keys(BG.halls).join(), icon: document.getElementById('btn-bg-icon').textContent,
          on: [...document.querySelectorAll('#bg-panel .bg-opt.ring-2')].map((b) => b.dataset.bg).join(), order: [...document.querySelectorAll('#bg-panel .bg-opt:not(#bg-level *)')].map((b) => b.dataset.bg).join() }; });
        await c.close(); return o;
      };
      const first = await open(null), back = await open('casino'), lotte = await open('lotte'), unpicked = await open('casino', false), picked = await open('casino', true);
      check('첫 방문 = 스튜디오(홀을 만들지 않음, 아이콘·선택 표시 일치)', first.mode === 'studio' && !first.halls && first.icon === '🏛️' && first.on === 'studio', JSON.stringify(first));
      check('저장된 배경(DRAGON)은 그대로 복원', back.mode === 'casino' && back.halls === 'casino' && back.on === 'casino', JSON.stringify(back));
      check('고른 배경은 유지, 고른 적 없다고 저장된 값은 새 기본(스튜디오)으로', first.stored === 'studio,false' && back.stored === 'casino,undefined'
        && lotte.stored === 'lotte,true' && unpicked.stored === 'studio,false' && picked.stored === 'casino,true', [first, back, lotte, unpicked, picked].map((x) => x.stored).join(' | '));
      check('선택창 순서 STUDIO → COEX → DRAGON → LOTTE', first.order === 'studio,coex,casino,lotte', first.order);
    }

    // ---- DRAGON · LOTTE · COEX halls (venue-halls.js) ----
    console.log('\n[실행 가드] 배경 홀 DRAGON·LOTTE·COEX: 처음 고를 때 생성 · 바닥/천장 구성 · 그리기 예산 · 카메라 한계 · 치비언이 안 가림 · AR에서 숨김');
    {
      const h = await page.evaluate(async () => {
        PLAIN_HALLS.casino = PLAIN_HALLS.lotte = PLAIN_HALLS.coex = true; for (const k of ['casino', 'lotte', 'coex']) if (BG.halls[k] && BG.halls[k].userData.ready) dropWorld(k); // the older halls, now the fallback
        const o = { lazy: !BG.halls.lotte && !BG.halls.coex }, real = renderer.render, st = clock.getDelta;
        const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
        const seen = (q) => { for (let p = q; p; p = p.parent) if (!p.visible) return false; return true; };
        renderer.render = () => {}; clock.getDelta = () => 0.05;     // moves only; drawing is checked once below
        for (const id of ['casino', 'lotte', 'coex']) {
          setBackground(id, { silent: true }); updateBackground();
          const g = BG.halls[id], r = o[id] = { calls: 0, pieces: 0, tris: 0, tap: false, bad: 0, over: 0, side: 0, low: 0, blocked: [], shared: false };
          const kind = new Map();
          g.traverse((q) => {
            if (!q.isMesh) return;
            const n = q.isInstancedMesh ? q.count : 1, G = q.geometry;
            r.calls++; r.pieces += n; r.tris += (G.index ? G.index.count : G.attributes.position.count) / 3 * n;
            const hits = []; q.raycast(new THREE.Raycaster(), hits); if (hits.length) r.tap = true;
            if (Array.from(G.attributes.position.array).some((v) => !Number.isFinite(v))) r.bad++;
            // r128 compiles one program per material: a material shared by tinted and untinted instances crashes the renderer
            if (q.isInstancedMesh) { const c = !!q.instanceColor; if (kind.has(q.material) && kind.get(q.material) !== c) r.shared = true; kind.set(q.material, c); }
          });
          const L = window.ChibionHalls.BOUNDS[id], own = [];
          g.traverse((q) => { if (q.isMesh && Object.prototype.hasOwnProperty.call(q, 'raycast')) own.push([q, q.raycast]); });
          resetView(); await frames(4);
          for (const ph of [0.55, 1.0, 1.44, 1.6, 2.15]) for (let k = 0; k < 12; k++) {
            state.targetTheta = k / 12 * Math.PI * 2; state.targetPhi = ph; setZoomLevel(k % 2 ? 100 : 1, false); await frames(k ? 14 : 30);
            const p = camera.position;
            r.over = Math.max(r.over, p.y - (CASINO_FLOOR_Y + L.ceil)); r.side = Math.max(r.side, Math.hypot(p.x, p.z) - L.r); r.low = Math.min(r.low, p.y - CASINO_FLOOR_Y);
            own.forEach(([q]) => { delete q.raycast; });
            g.updateMatrixWorld(true);
            const face = new THREE.Vector3(0, 1.6, 0), rc = new THREE.Raycaster(p.clone(), face.clone().sub(p).normalize(), 0.05, p.distanceTo(face) - 0.9);
            const hit = rc.intersectObject(g, true).find((i) => seen(i.object) && !(i.object.material.transparent && i.object.material.opacity < 0.7) && i.object.material.blending !== THREE.AdditiveBlending);
            if (hit) r.blocked.push([k, ph, +hit.distance.toFixed(1), hit.object.isInstancedMesh ? 'inst' : 'mesh', g.worldToLocal(hit.point.clone()).toArray().map((v) => v.toFixed(1))].join('/'));
            own.forEach(([q, f]) => { q.raycast = f; });
          }
          resetView(); await frames(4);
        }
        renderer.render = real; clock.getDelta = st;
        const keep = AR.mode; AR.mode = 'camera'; updateBackground();
        o.ar = Object.values(BG.halls).every((g) => !g.visible);
        AR.mode = keep; updateBackground(); o.back = BG.halls.coex.visible && !BG.halls.lotte.visible && !BG.halls.casino.visible;
        await frames(3); setBackground('casino', { silent: true });
        return o;
      });
      const each = (f) => ['casino', 'lotte', 'coex'].every((k) => f(h[k])), say = JSON.stringify(h);
      check('LOTTE·COEX 홀은 고르기 전엔 만들지 않음', h.lazy);
      check('DRAGON·LOTTE·COEX: 조각 800개 이상을 그리기 호출 110회 · 삼각형 36만 개 안에서 그림, 좌표 오류 없음', each((r) => r.pieces >= 800 && r.calls <= 110 && r.tris <= 360000 && !r.bad && !r.shared), say);
      check('DRAGON·LOTTE·COEX: 어느 방향·높이·확대에서도 카메라가 천장 아래 · 벽 안 · 바닥 위', each((r) => r.over <= 0 && r.side <= 0.01 && r.low >= 0), say);
      check('DRAGON·LOTTE·COEX: 어느 방향에서도 가구·천장이 치비언 얼굴을 가리지 않음', each((r) => !r.blocked.length), say);
      check('DRAGON·LOTTE·COEX: 탭에 안 걸림 · AR에서 숨김 · 나오면 고른 홀만 다시 보임', each((r) => !r.tap) && h.ar && h.back, say);
    }

    // ---- 사원증 이름 ----
    console.log("\n[실행 가드] '이름' 버튼 → 사원증 이름 입력 · 저장 · 재접속 유지");
    {
      await page.evaluate(() => document.getElementById('btn-badge-name').click());
      // 앱은 30ms 타이머로 포커스를 준다. 고정 150ms 대기는 헤드리스 렌더가 한 프레임에 150ms를 넘으면
      // 타이머 전에 검사·입력해 첫 글자가 빠지는 불안정 실패를 냈다. 검사 기준은 그대로, 포커스될 때까지(최대 3초) 기다린다.
      await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'name-input', null, { timeout: 3000 }).catch(() => {});
      const focused = await page.evaluate(() => document.activeElement && document.activeElement.id);
      check('이름 입력창 열림 + 포커스', focused === 'name-input', focused);
      await page.keyboard.press('Control+A');
      await page.keyboard.type('테스트이름');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(200);
      const a = await page.evaluate(() => ({ name: badgeName, on: badgeGroup.visible,
        open: document.getElementById('name-modal').classList.contains('open'),
        tex: cardFrontMat.map.image.width }));
      const said = await page.evaluate(() => ((document.getElementById('speech-bubble') || {}).textContent || '').replace(/\s+/g, ' ').trim());
      check('이름 말풍선: 오늘부터 제 이름은 ○○이에요/예요!', said === '오늘부터 제 이름은 테스트이름이에요!', said);
      check('입력한 이름이 사원증에 반영 + 사원증 착용', a.name === '테스트이름' && a.on && !a.open, JSON.stringify(a));
      check('사원증 텍스처 고해상도(512px)', a.tex === 512, String(a.tex));
      const long = await page.evaluate(() => { setBadgeName('가나다라마바사아자차카타파하'); return badgeName.length; });
      check('이름 최대 10자', long === 10, String(long));
      await page.evaluate(() => setBadgeName('테스트이름'));
      await page.reload(); await ready();
      const b = await page.evaluate(() => {
        const raw = JSON.parse(localStorage.getItem('chibion-progress-v1'));
        return { name: badgeName, key: raw.format, ver: raw.version };
      });
      check('새로고침 후 이름 유지 (저장 키·형식 그대로)', b.name === '테스트이름' && b.key === 'chibion-progress' && b.ver === 1, JSON.stringify(b));
      await page.evaluate(() => setBadgeName(''));
      check('비우면 치비언으로 복귀', await page.evaluate(() => badgeName === ''));
    }

    // ---- 사원증은 항상 맨 위 (사용자 결정 2026-12-12) ----
    // ---- 배를 눌러도 사원증(카드·클립·목줄 앞쪽)이 몸 속으로 들어가지 않는다 (사용자 보고 2026-12-13) ----
    console.log('\n[실행 가드] 사원증 목걸이 줄 두께와 카드·클립 비율');
    {
      const lanyard = await page.evaluate(() => ({
        radius: lanyardMesh.geometry.parameters && lanyardMesh.geometry.parameters.radius,
        dataRadius: lanyardMesh.userData.lanyardRadius,
        pathPreserved: lanyardMesh.geometry.parameters.path === lanyardCurve,
        tubularSegments: lanyardMesh.geometry.parameters.tubularSegments,
        radialSegments: lanyardMesh.geometry.parameters.radialSegments,
        cardWidth: cardMesh.geometry.parameters.width,
        clipWidth: clipMesh.geometry.parameters.width
      }));
      check('사원증 줄은 약 33% 얇게(반지름 0.016), 기존 커브·튜브 분할·카드·클립은 그대로',
        Math.abs(lanyard.radius - 0.016) < 1e-6 && lanyard.dataRadius === 0.016
          && lanyard.pathPreserved && lanyard.tubularSegments === 120 && lanyard.radialSegments === 10
          && lanyard.cardWidth === 0.20 && lanyard.clipWidth === 0.052, JSON.stringify(lanyard));
    }

    console.log('\n[실행 가드] 배를 누르는 동안 사원증이 몸을 뚫지 않음');
    {
      const r = await page.evaluate(async () => {
        stopEmote(); setCostume(null);
        Object.keys(accEquipped).forEach((s) => { if (accEquipped[s]) equipAccessory(accEquipped[s]); });
        const wasOn = badgeGroup.visible; badgeGroup.visible = true;
        state.turntableActive = false; turntableGroup.rotation.y = 0;
        await new Promise((res) => setTimeout(res, 400));
        const inside = () => {
          scene.updateMatrixWorld(true);
          const side = torsoMesh.material.side; torsoMesh.material.side = THREE.DoubleSide;
          const rc = new THREE.Raycaster(); const dir = new THREE.Vector3(0, 0, 1).transformDirection(characterRoot.matrixWorld);
          let n = 0; const v = new THREE.Vector3();
          [cardMesh, clipMesh, lanyardMesh].forEach((m) => {
            const pos = m.geometry.attributes.position;
            for (let i = 0; i < pos.count; i++) {
              v.fromBufferAttribute(pos, i); m.localToWorld(v);
              if (m === lanyardMesh && characterRoot.worldToLocal(v.clone()).z < 0.15) continue;
              rc.set(v, dir); if (rc.intersectObject(torsoMesh, false).length % 2 === 1) n++;
            }
          });
          torsoMesh.material.side = side;
          return n;
        };
        let worst = 0, maxSq = 0;
        state.bellyHolding = true; state.bellySquishVel = 8.5;
        for (let k = 0; k < 16; k++) {
          await new Promise((res) => setTimeout(res, 70));
          worst = Math.max(worst, inside()); maxSq = Math.max(maxSq, state.bellySquish);
        }
        state.bellyHolding = false;
        await new Promise((res) => setTimeout(res, 800));
        const cardZ = cardMesh.position.z;
        badgeGroup.visible = wasOn;
        return { worst, maxSq: +maxSq.toFixed(2), rest: inside(), cardZ: +cardZ.toFixed(3) };
      });
      check('배를 꾹 눌러도 사원증 관통 0 (카드·클립·목줄 앞쪽)', r.worst === 0 && r.maxSq > 0.7, JSON.stringify(r));
    }

    console.log('\n[실행 가드] 사원증은 모든 코스튬·착용 소품 위에 보인다 (옷에 가려지지 않음)');
    {
      // From straight in front, the first thing each ray over the card hits must be the badge.
      // Held props / rides and the arms are allowed in front (they are held out in front of the body).
      const covered = async (costume, accs) => page.evaluate(async ([costume, accs]) => {
        stopEmote();
        setCostume(null);
        Object.keys(accEquipped).forEach((s) => { if (accEquipped[s]) equipAccessory(accEquipped[s]); });
        accs.forEach((a) => equipAccessory(a));
        if (costume) setCostume(costume);
        badgeGroup.visible = true;
        await new Promise((r) => setTimeout(r, 700));
        // 들림은 프레임마다 목표로 서서히 다가간다(updateBadgeLift). 헤드리스는 ~6fps라 700ms로는 덜 줄어든 값을 잴 수 있어
        // (2026-12-15: 목표 0인데 0.002~0.007 남음) 목표에 닿을 때까지 최대 3초 더 기다린다. 기준값은 그대로.
        for (let t = 0; t < 30 && Math.abs(badgeLift.cur - badgeLift.target) > 1e-4; t++) await new Promise((r) => setTimeout(r, 100));
        scene.updateMatrixWorld(true);
        const skip = (o) => { for (let q = o; q; q = q.parent) if (q.userData.noBadgeLift || q === leftArmPivot || q === rightArmPivot) return true; return false; };
        const meshes = [];
        scene.traverse((o) => {
          if (!o.isMesh || skip(o)) return;
          for (let q = o; q; q = q.parent) if (!q.visible) return;
          meshes.push(o);
        });
        const rc = new THREE.Raycaster(), M = characterRoot.matrixWorld;
        const dir = new THREE.Vector3(0, 0, -1).transformDirection(M);
        const bad = [];
        for (const x of [-0.07, 0, 0.07]) for (const y of [-0.09, 0, 0.09]) {
          const p = new THREE.Vector3(x, y, 0).applyMatrix4(cardMesh.matrixWorld).applyMatrix4(new THREE.Matrix4().copy(M).invert());
          rc.set(new THREE.Vector3(p.x, p.y, p.z + 2).applyMatrix4(M), dir);
          const h = rc.intersectObjects(meshes, false)[0];
          let onBadge = false; for (let q = h && h.object; q; q = q.parent) if (q === badgeGroup) onBadge = true;
          if (!onBadge) bad.push(`(${x},${y})→${h ? (h.object.userData.part || h.object.parent && h.object.parent.type) : '없음'}`);
        }
        return { bad, lift: badgeLift.cur };
      }, [costume, accs]);
      const ids = await page.evaluate(() => COSTUMES.map((c) => c.id));
      const fails = [];
      let maxLift = 0;
      for (const id of [null, ...ids]) {
        for (const accs of [[], ['scarf']]) {
          if (!id && !accs.length) continue;
          const r = await covered(id, accs);
          maxLift = Math.max(maxLift, r.lift);
          if (r.bad.length) fails.push(`${id || '기본'}${accs.length ? '+목도리' : ''}: ${r.bad.join(' ')}`);
        }
      }
      check(`코스튬 ${ids.length}종 (단독 · 목도리 함께) 착용 시 사원증이 맨 앞`, fails.length === 0, fails.join(' | ') || `최대 들림 ${maxLift.toFixed(3)}`);
      const bare = await covered(null, []);
      check('아무것도 안 입으면 사원증은 원래 자리 (들림 0)', bare.bad.length === 0 && bare.lift < 0.002, `lift=${bare.lift.toFixed(3)}`);
      await page.evaluate(() => { setCostume(null); if (accEquipped.neck) equipAccessory(accEquipped.neck); badgeGroup.visible = false; });
    }

    console.log('\n[실행 가드] 남성용 유카타 — 사진 실루엣 · 오비 · 후면 매듭 · 나막신');
    {
      const fit = await page.evaluate(async () => {
        stopEmote();
        if (COS.active) setCostume(null);
        state.level = 50;
        setCostume('mens_yukata');
        await new Promise((r) => setTimeout(r, 500));
        scene.updateMatrixWorld(true);
        const d = COS.active;
        const body = d && d.parts.body;
        const robe = body && body.getObjectByName('mens_yukata_robe');
        const obi = body && body.getObjectByName('mens_yukata_obi');
        const bow = body && body.getObjectByName('mens_yukata_rear_obi_knot');
        const geta = body && body.getObjectByName('mens_yukata_geta_pair');
        const all = [];
        Object.values(d.parts).forEach((g) => g.traverse((o) => { if (o.isMesh) all.push(o); }));
        const count = (part) => all.filter((o) => o.userData.yukataPart === part).length;
        const box = geta ? new THREE.Box3().setFromObject(geta) : new THREE.Box3();
        const map = robe && robe.material && robe.material.map;
        return {
          active: !!d && d.id === 'mens_yukata',
          robe: !!robe && !!robe.userData.sdf && !!map && !!map.image && map.image.width >= 2000,
          obi: !!obi && !!obi.userData.sdf,
          bow: !!bow && bow.position.z < -0.2,
          waveCuffs: count('wave-cuff') === 2,
          getaBoards: count('geta-board') === 2,
          getaTeeth: count('geta-tooth') === 4,
          getaDecks: count('geta-deck') === 2,
          getaBounds: { minY: +box.min.y.toFixed(3), maxY: +box.max.y.toFixed(3) },
          getaSitsAtFloor: !!geta && box.min.y >= -0.006 && box.min.y <= 0.025
        };
      });
      check('남성 유카타: 실제 SDF 의상·고해상도 물결 텍스처·오비·후면 매듭', fit.active && fit.robe && fit.obi && fit.bow,
        JSON.stringify({ active: fit.active, robe: fit.robe, obi: fit.obi, bow: fit.bow }));
      check('소매 끝 세이가이하 장식이 좌우 모두 별도 메시로 생성', fit.waveCuffs);
      check('나막신: 좌우 나무 판 2개·이빨 4개·상판 2개, 바닥 높이 정상',
        fit.getaBoards && fit.getaTeeth && fit.getaDecks && fit.getaSitsAtFloor, JSON.stringify(fit));
      if (fit.active) {
        fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
        await page.screenshot({ path: path.join(ROOT, 'test-results/yukata-reference-fit-front.png') });
        await page.evaluate(async () => {
          state.targetTheta = Math.PI;
          state.camTheta = Math.PI;
          await new Promise((r) => setTimeout(r, 500));
          scene.updateMatrixWorld(true);
        });
        await page.screenshot({ path: path.join(ROOT, 'test-results/yukata-reference-fit-rear.png') });
        await page.evaluate(() => { setCostume(null); });
      }
    }

    console.log('\n[실행 가드] 벚꽃 기모노·유카타 — 부위 구성 · 바닥 높이 · 꼬리와 오비 간섭 0 · 늘어진 소매 · 갈아입기 누수');
    {
      const r = await page.evaluate(async () => {
        stopEmote();
        if (COS.active) setCostume(null);
        state.level = 50;
        setCostume('furisode_kimono');
        await new Promise((res) => setTimeout(res, 1500));
        scene.updateMatrixWorld(true);
        const find = (n) => { let hit = null; Object.values(COS.active.parts).forEach((g) => { hit = hit || g.getObjectByName(`kimono_${n}`); }); return hit; };
        const names = ['robe', 'collar_over', 'han_eri_over', 'ohashori', 'obi', 'obiage', 'obijime', 'charm', 'rear_bow', 'bow_flap', 'sleeve_drop', 'tabi', 'zori', 'kanzashi'];
        const out = { missing: names.filter((n) => !find(n)), button: !!document.querySelector('[data-cos="furisode_kimono"]') };
        // tail vertices inside the bow (odd number of surface crossings), over the idle and excited wag range
        const inside = (parts) => {
          const rc = new THREE.Raycaster(), dir = new THREE.Vector3(0.0123, 0.01, -1).normalize(), ms = [], v = new THREE.Vector3(); let n = 0;
          parts.forEach((g) => g.traverse((o) => { if (o.isMesh) { o.material.side = THREE.DoubleSide; ms.push(o); } }));
          const keep = tailPivot.rotation.clone();
          [[0, 0], [0.08, 0.14], [-0.08, -0.14], [0.08, 0.5], [0.08, -0.5]].forEach(([x, y]) => {
            tailPivot.rotation.set(x, y, 0); characterRoot.updateMatrixWorld(true);
            [tailStem, tailTip].forEach((m) => { const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i += 2) {
              v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld);
              if (ms.some((q) => { rc.set(v, dir); return new Set(rc.intersectObject(q, false).map((h) => h.distance.toFixed(5))).size % 2; })) n++;
            } });
          });
          tailPivot.rotation.copy(keep); characterRoot.updateMatrixWorld(true);
          return n;
        };
        out.tailInKimono = inside([find('rear_bow'), find('bow_flap')]);
        const floor = (o) => { const inv = new THREE.Matrix4().copy(characterRoot.parent.matrixWorld).invert(); return new THREE.Box3().setFromObject(o).applyMatrix4(inv).min.y; };
        out.zoriFloor = +floor(find('zori')).toFixed(3);
        // the furisode drop stays vertical when the arm goes up
        state.jumpTimer = 9; await new Promise((res) => setTimeout(res, 1500));
        const drop = COS.active.parts.armR.getObjectByName('kimono_sleeve_drop'); characterRoot.updateMatrixWorld(true);
        const inv = new THREE.Matrix4().copy(characterRoot.matrixWorld).invert(), up = new THREE.Vector3(0, 1, 0).transformDirection(drop.matrixWorld).transformDirection(inv);
        out.armUp = +rightArmPivot.rotation.z.toFixed(2); out.dropUp = +up.y.toFixed(3); state.jumpTimer = 0;
        const mem = [];
        for (let i = 0; i < 6; i++) { setCostume(i % 2 ? 'furisode_kimono' : 'mens_yukata'); renderer.render(scene, camera); if (i % 2) mem.push(renderer.info.memory.textures); }
        out.mem = mem;
        setCostume('mens_yukata');
        out.tailInYukata = inside([COS.active.parts.body.getObjectByName('mens_yukata_rear_obi_knot')]);
        setCostume(null);
        return out;
      });
      check('기모노 부위 14종 생성 · 선택창 버튼 있음', r.missing.length === 0 && r.button, r.missing.join(' '));
      check('꼬리가 기모노 오비·유카타 매듭을 뚫지 않음 (평소·신났을 때 흔들림 5자세)', r.tailInKimono === 0 && r.tailInYukata === 0, `기모노 ${r.tailInKimono} · 유카타 ${r.tailInYukata}`);
      check('조리 바닥이 받침대 위에 닿음', Math.abs(r.zoriFloor) < 0.012, `y=${r.zoriFloor}`);
      check('팔을 들어도 늘어진 소매는 아래로 처짐', r.armUp > 1.2 && r.dropUp > 0.9, `팔 ${r.armUp} · 위쪽 성분 ${r.dropUp}`);
      check('유카타 ↔ 기모노 갈아입기 반복해도 텍스처가 쌓이지 않음', r.mem[r.mem.length - 1] <= r.mem[0], r.mem.join(' → '));
    }
    console.log('\n[실행 가드] 사진 의상 8종 — 부위 구성 · 바닥 높이 · 꼬리 관통 0 · 갈아입기 누수');
    {
      const r = await page.evaluate(async () => {
        stopEmote(); if (COS.active) setCostume(null); state.level = 50;
        const want = {
          ref_qipao: [], ref_hanfu: [], ref_lion: ['lion_suit', 'lion_potion'], ref_pan: ['pan_fairy'], ref_panda: [],
          ref_pinocchio: ['pino_nose', 'pino_hat', 'pino_bow', 'pino_collar', 'pino_legs', 'pino_arm_L', 'pino_arm_R'],
          ref_mummy: ['mummy_body', 'mummy_scarab', 'mummy_wraps', 'mummy_hood', 'mummy_tail', 'mummy_hang'],
          ref_nutcracker: ['nut_shako', 'nut_moustache', 'nut_hair', 'nut_coat', 'nut_sabre', 'nut_walnuts', 'nut_legs']
        };
        const out = { missing: [], tail: {}, floor: {}, mem: [] }, rc = new THREE.Raycaster(), dir = new THREE.Vector3(0.013, 0.011, -1).normalize(), v = new THREE.Vector3();
        for (const id of Object.keys(want)) {
          setCostume(id); await new Promise((res) => requestAnimationFrame(res));
          const P = COS.active.parts, find = (n) => Object.values(P).some((g) => g.getObjectByName(n));
          if (id !== 'ref_lion' && !document.querySelector(`[data-cos="${id}"]`)) out.missing.push(`${id}:button`);
          want[id].forEach((n) => { if (!find(n)) out.missing.push(n); });
          const keep = [tailPivot.rotation.clone(), characterRoot.rotation.clone()], cloth = [], tails = []; let n = 0;
          P.body.traverse((o) => { if (o.isMesh) cloth.push(o); });
          if (COS.active.hasTail) P.tail.traverse((o) => { if (o.isMesh) tails.push(o); }); else tails.push(tailStem, tailTip);
          characterRoot.rotation.set(0, 0, 0); const inv = new THREE.Matrix4();
          // cloth behind a tail point that is already outside the body = the garment cuts the tail
          [[0, 0], [0.08, 0.14], [-0.08, -0.14], [0.08, 0.5], [0.08, -0.5]].forEach(([x, y]) => {
            tailPivot.rotation.set(x, y, 0); scene.updateMatrixWorld(true); inv.copy(characterRoot.matrixWorld).invert(); dir.set(0.013, 0.011, -1).transformDirection(characterRoot.matrixWorld);
            tails.forEach((m) => { const Q = m.geometry.attributes.position, step = Math.max(1, Math.floor(Q.count / 45)); for (let i = 0; i < Q.count; i += step) { v.fromBufferAttribute(Q, i).applyMatrix4(m.matrixWorld); if (v.clone().applyMatrix4(inv).z > -0.36) continue; rc.set(v, dir); if (rc.intersectObjects(cloth, false).length) n++; } });
          });
          out.tail[id] = n; const box = new THREE.Box3().setFromObject(P.body).applyMatrix4(new THREE.Matrix4().copy(turntableGroup.matrixWorld).invert()); out.floor[id] = +(box.min.y - characterRoot.position.y + getAccessoryLift()).toFixed(3);
          tailPivot.rotation.copy(keep[0]); characterRoot.rotation.copy(keep[1]);
        }
        // the lower half of the chip ring must stay whole: nothing of these costumes in front of its front or back face
        // (Pinocchio's wood grain is a see-through print on the ring: skipped only while it has exactly the ring's own shape)
        const isRingPrint = (m) => { if (m.name !== 'pino_ring_grain' || !m.material.transparent || m.material.opacity > 0.5) return false; const a = m.geometry.attributes.position.array, b = maneRing.geometry.attributes.position.array; return a.length === b.length && a.every((q, i) => q === b[i]); };
        out.ring = {}; const o = new THREE.Vector3(), d = new THREE.Vector3(), half = CHIP_RING.depth / 2;
        for (const id of ['ref_hanfu', 'ref_pinocchio']) {
          setCostume(id); await new Promise((res) => requestAnimationFrame(res)); scene.updateMatrixWorld(true);
          const M = maneRing.matrixWorld, cloth = []; let n = 0; [COS.active.parts.body, COS.active.parts.head].forEach((g) => g.traverse((m) => { if (m.isMesh && !isRingPrint(m)) cloth.push(m); }));
          for (const s of [1, -1]) for (let i = 0; i <= 24; i++) for (const r of [0.60, 0.70, 0.78]) {
            const t = -Math.PI / 2 + (i / 24 - 0.5) * 1.8; o.set(Math.cos(t) * r, Math.sin(t) * r, s * 2).applyMatrix4(M); d.set(0, 0, -s).transformDirection(M);
            rc.set(o, d); rc.far = (2 - half) * maneRing.getWorldScale(v).z; if (rc.intersectObjects(cloth, false).length) n++; rc.far = Infinity;
          }
          out.ring[id] = n;
        }
        // greeting, stepped by hand: one mouth on the face, forearm and hand never inside the chip ring, no bare arm between the lion's fur
        out.move = { mouths: {}, depth: {}, bare: 0 };
        { const loop = renderer.render, dt = clock.getDelta; let T = clock.elapsedTime; renderer.setAnimationLoop(null); renderer.render = () => {}; clock.getDelta = () => { T += 0.05; clock.elapsedTime = T; return 0.05; };
          const step = (k) => { for (let i = 0; i < k; i++) animate(T * 1000); }, shown = (m) => { for (let q = m; q; q = q.parent) if (!q.visible) return false; return true; };
          for (const id of [...Object.keys(want), 'mens_yukata', 'furisode_kimono', 'dracula', 'frankenstein', 'jackolantern', 'zombie', 'witch']) {
            setCostume(id); step(20); startEmote('greet'); let worst = 0, mouths = 1; const own = COS.active.parts.head.getObjectByName('nut_mouth');
            for (let k = 0; k < 8; k++) {
              step(4); scene.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(maneRing.matrixWorld).invert();
              const live = Object.values(MOUTH_SETS).filter(shown).length + (own && shown(own) && (MOUTH_SETS.smile.visible || MOUTH_SETS.open.visible) ? 1 : 0); mouths = Math.max(mouths, live);
              if (id === 'ref_lion') continue; // its arm comes out from under the mane, the ring there is fully covered by fur
              [leftArmPivot, rightArmPivot].forEach((A) => { const back = new THREE.Matrix4().copy(A.matrixWorld).invert(), w = new THREE.Vector3(); A.traverse((m) => { if (!m.isMesh || !shown(m)) return; const Q = m.geometry.attributes.position, st = Math.max(1, Math.floor(Q.count / 800)); for (let i = 0; i < Q.count; i += st) { v.fromBufferAttribute(Q, i).applyMatrix4(m.matrixWorld); if (w.copy(v).applyMatrix4(back).y > -0.18) continue; v.applyMatrix4(inv); worst = Math.min(worst, chipRingSdf(v.x, v.y, v.z)); } }); });
            }
            out.move.mouths[id] = mouths; out.move.depth[id] = +worst.toFixed(3);
            if (id === 'ref_lion') [[leftArmPivot, COS.active.parts.armL], [rightArmPivot, COS.active.parts.armR]].forEach(([A, part]) => { const mine = []; A.traverse((m) => { if (m.isMesh && shown(m)) mine.push(m); });
              for (let y = -0.08; y > -0.21; y -= 0.04) for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; o.set(Math.sin(a) * 0.6, y, Math.cos(a) * 0.6).applyMatrix4(A.matrixWorld); d.set(-Math.sin(a), 0, -Math.cos(a)).transformDirection(A.matrixWorld); rc.set(o, d); const h = rc.intersectObjects(mine, false)[0]; let q = h && h.object; while (q && q !== part) q = q.parent; if (h && !q) out.move.bare++; } });
            stopEmote();
          }
          renderer.render = loop; clock.getDelta = dt; renderer.setAnimationLoop(animate); }
        // one level per costume (level-plan.js): the nutcracker is locked at 38 (tap does nothing) and opened by the level-up itself; no menu opens by itself
        // the lion's forelock is its own brown fur: the normal one stays hidden and no theme or texture recolours the fur, hat on or off
        { setCostume('ref_lion'); const fl = COS.active.parts.head.getObjectByName('lion_forelock'), theme = state.activeThemeId, tex = TEXTURE.mode, was = [], sig = () => { const q = []; fl.traverse((m) => { if (m.isMesh) q.push(m.material.uuid, m.material.color.getHexString(), m.geometry.attributes.color ? Array.from(m.geometry.attributes.color.array.slice(0, 30)).join() : ''); }); return q.join('|'); };
          const base = sig(), ok = () => { applyTailVisibility(); updateCostumes(0); return !bangsMesh.visible && !maneRing.visible && !backManeMesh.visible && fl.visible && sig() === base; };
          was.push(ok()); for (const t of COLOR_THEMES) { applyColorTheme(t.id, true); was.push(ok()); }
          for (const t of ['jelly', 'glass', 'brick', 'crochet', 'clay']) { setTexture(t, { silent: true }); was.push(ok()); }
          const hats = Object.values(ACC_BY_ID).filter((h) => h.slot === 'head'), open = hats.find((h) => !h.hideBangs), hood = hats.find((h) => h.hideBangs);
          equipAccessory(open.id); was.push(ok()); equipAccessory(hood.id); applyTailVisibility(); updateCostumes(0); was.push(!fl.visible && !bangsMesh.visible); equipAccessory(hood.id);
          setCostume(null); applyTailVisibility(); was.push(bangsMesh.visible && maneRing.visible && backManeMesh.visible); applyColorTheme(theme, true); setTexture(tex, { silent: true }); out.lionBangs = was; }
        const special = ['ref_pan', 'ref_panda', 'ref_pinocchio', 'ref_nutcracker'], btn = (id) => document.querySelector(`[data-cos="${id}"]`);
        const shut = () => special.filter((id) => btn(id).textContent.includes('🔒')).join();
        setCostume(null); state.level = 38; state.affection = 0; state.legacyLevel = 0; renderCostumeGrid(); btn('ref_nutcracker').click();
        out.lock38 = [!COS.active, shut()].join();
        addAffection(LevelPlan.need(38) / AFFECTION_RATE, 0, 0); out.up39 = [state.level, shut(), state.costumePanelOpen].join();
        btn('ref_nutcracker').click(); out.worn39 = !!COS.active && COS.active.id === 'ref_nutcracker'; toggleCostumePanel(false); state.level = 50;
        for (let k = 0; k < 2; k++) { for (const id of Object.keys(want)) { setCostume(id); renderer.render(scene, camera); } out.mem.push(renderer.info.memory.textures); }
        setCostume(null); return out;
      });
      check('사진 의상 8종 부위·선택창 버튼 있음', r.missing.length === 0, r.missing.join(' '));
      check('꼬리가 의상을 뚫지 않음 (흔들림 5자세)', Object.values(r.tail).every((n) => n === 0), JSON.stringify(r.tail));
      check('한푸·피노키오 깃이 칩 링 앞뒤를 가리지 않음', Object.values(r.ring).every((n) => n === 0), JSON.stringify(r.ring));
      check('코스튬은 한 벌씩 자기 레벨에 열림: 호두까기 Lv.38 잠김 · Lv.39 레벨업 순간 해금', r.lock38 === 'true,ref_pan,ref_panda,ref_nutcracker' && r.up39 === '39,ref_pan,ref_panda,false' && r.worn39, JSON.stringify([r.lock38, r.up39, r.worn39]));
      check('사자: 앞머리는 뒷머리 털, 테마색 링·뒷머리는 안 그림 (컬러 테마·질감·모자에도 그대로, 벗으면 복구)', r.lionBangs.every(Boolean), r.lionBangs.join());
      check('새 의상 15종 인사: 얼굴에 입은 하나', Object.values(r.move.mouths).every((n) => n === 1), JSON.stringify(r.move.mouths));
      check('새 의상 인사: 팔뚝·손이 칩 링을 뚫지 않음', Object.values(r.move.depth).every((d) => d > -0.04), JSON.stringify(r.move.depth));
      check('사자 인사: 소매 털 사이로 맨팔이 안 보임', r.move.bare === 0, r.move.bare);
      check('신발·옷자락이 받침대에 묻히거나 뜨지 않음', Object.values(r.floor).every((y) => y > -0.02 && y < 0.03), JSON.stringify(r.floor));
      check('8종을 돌려 입어도 텍스처가 쌓이지 않음', r.mem[1] <= r.mem[0], r.mem.join(' → '));
    }

    console.log('\n[실행 가드] 겁쟁이 사자 링 — 누르면 줄무늬 갈기가 돈다 · 멈추면 처음 모습 그대로 (사용자 요청 2026-12-27)');
    {
      const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } }), pg = await c.newPage(), errs = []; pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error' && /shader|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 200)); });
      await pg.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await pg.route(/tailwindcss|cdn\.tailwind/, (r) => r.fulfill({ body: '', contentType: 'application/javascript' }));
      await pg.goto(url + '?test=1'); await pg.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3 && progressStorageReady, null, { timeout: 20000 });
      const r = await pg.evaluate(async () => {
        renderer.setAnimationLoop(null); let T = clock.elapsedTime; clock.getDelta = () => { T += 0.05; clock.elapsedTime = T; return 0.05; };
        const draw = renderer.render.bind(renderer); renderer.render = () => {}; const step = (n) => { for (let i = 0; i < n; i++) animate(T * 1000); };
        const o = { tex: [] }; setBackground('studio', { silent: true }); stopEmote(); clearAccessories(); setCostume('ref_lion'); step(40);
        const part = (n) => COS.active.parts.head.getObjectByName(n), ring = part('lion_ring'), still = part('lion_mane_still'), ears = part('lion_ring_ears');
        const drawn = () => ring.children.concat(still.children).map((m) => (m.isMesh ? m : m.children[0]).geometry.index.count).join();
        // the part under a point of the ring's side, as a finger (or the AR tap) finds it
        const touch = (at) => { characterRoot.updateMatrixWorld(true); camera.updateMatrixWorld(true); const v = headModelGroup.localToWorld(new THREE.Vector3(at || 0.80, -0.12, 0.1)).project(camera), q = renderer.domElement.getBoundingClientRect(); return pickPart(q.left + (v.x + 1) / 2 * q.width, q.top + (1 - v.y) / 2 * q.height); };
        // one tap: how far it went, whether anything but the ring turned, and the state afterwards
        const spin = () => { const was = drawn(); o.part = touch(); reactToPart(o.part); let seen = 0, flat = false, off = 0; for (let i = 0; i < 60; i++) { step(1); if (Math.abs(ring.rotation.z) > 0.3) { seen++; flat = flat || ears.visible; off = Math.max(off, Math.abs(still.rotation.z)); } } return seen >= 3 && flat && off === 0 && ring.rotation.z === 0 && !ears.visible && drawn() === was; };
        o.rim = touch(0.92); o.tap = spin();
        o.lining = !!part('lion_lining') && part('lion_lining').visible; // without it one could look past the face into the hollow mane
        for (const t of ['fur', 'brick', 'glass', 'jelly', 'holo', 'crochet', 'terrazzo', 'galaxy', 'chrome', 'clay']) { setTexture(t, { silent: true }); step(2); state.maneSpinAngle = state.maneSpinTarget = 1; step(2); draw(scene, camera); state.maneSpinAngle = state.maneSpinTarget = 0; step(2); o.tex.push(spin()); }
        equipAccessory('zh_tiger'); equipAccessory('scarf'); step(2); o.hat = spin(); clearAccessories(); step(2);
        // clay and bubble mode put the costume away: the plain chip ring is back, and the lion's ring still turns afterwards
        enterClayMode(); step(3); o.clay = maneRing.visible && !cosHead.visible; exitClayMode(); step(3); enterBubbleMode(); step(3); o.bubble = !cosHead.visible; exitBubbleMode(); step(3); o.after = !maneRing.visible && spin();
        setCostume(null); step(2); o.off = maneRing.visible && backManeMesh.visible && touch(0.92) !== 'mane'; return o;
      });
      check('사자: 링 자리를 누르면 갈기(갈색 털·아래 수염 포함)가 돌고 얼굴 쪽은 그대로', r.part === 'mane' && r.rim === 'mane' && r.tap && r.lining, JSON.stringify(r));
      check('사자: 질감 10종 모두에서 돌고, 멈추면 처음과 같음', r.tex.length === 10 && r.tex.every(Boolean), r.tex.join());
      check('사자: 십이지 모자·목도리를 해도 돌고, 잘린 털이 제자리로 돌아옴', r.hat, JSON.stringify(r));
      check('사자: 찰흙·뽁뽁이 모드에서는 원래 칩 링, 나오면 다시 돎', r.clay && r.bubble && r.after && r.off, JSON.stringify(r));
      check('사자 링 오류 없음', errs.length === 0, errs.join(' | ')); await c.close();
    }

    console.log('\n[실행 가드] 시크릿 코스튬 — 지니 · 포세이돈: 몸 숨김/원상 복구 · 움직임 · 칩 링 · 삼지창 · 메모리');
    {
      const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } }), pg = await c.newPage(), errs = []; pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error' && /shader|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 200)); });
      await pg.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await pg.route(/tailwindcss|cdn\.tailwind/, (r) => r.fulfill({ body: '', contentType: 'application/javascript' }));
      await pg.goto(url + '?test=1'); await pg.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3 && progressStorageReady, null, { timeout: 20000 });
      const r = await pg.evaluate(() => {
        // own clock: the loop is stopped and stepped by hand, so slow test machines give the same result
        renderer.setAnimationLoop(null); window.requestAnimationFrame = () => 0; let T = clock.elapsedTime; clock.getDelta = () => { T += 0.05; clock.elapsedTime = T; return 0.05; };
        const real = renderer.render.bind(renderer), draw = (on) => { renderer.render = on ? real : () => {}; }, step = (n) => { for (let i = 0; i < n; i++) animate(T * 1000); }, v = new THREE.Vector3(), out = { ring: {}, mem: [] };
        const look = () => [torsoMesh.visible, leftArmPivot.children[0].visible, rightArmPivot.children[0].visible, +characterRoot.position.y.toFixed(1), +characterRoot.scale.x.toFixed(1)]; // one decimal: breathing moves both by 0.01
        const shot = () => { const rt = new THREE.WebGLRenderTarget(160, 240), px = new Uint8Array(160 * 240 * 4), cam = new THREE.PerspectiveCamera(30, 160 / 240, 0.1, 50); cam.position.set(0, 1.0, 9); cam.lookAt(0, 0.6, 0); renderer.setRenderTarget(rt); real(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, 160, 240, px); renderer.setRenderTarget(null); rt.dispose(); return px; };
        draw(false); stopEmote(); setCostume(null); step(60); out.base = look().join();
        out.group = COSTUMES.filter((d) => d.group === 'secret').map((d) => d.id);
        setCostume('secret_poseidon'); out.fingers = []; COS.active.slotGroups.forEach((g) => g.group.traverse((q) => { if (/finger|thumb/.test(q.name)) out.fingers.push(q.name); })); setCostume('secret_genie'); step(1); out.small = characterRoot.scale.x; step(80); out.genie = look();
        // same pose, only the effect clock differs: the picture must change (smoke, stars / water, foam)
        out.moves = {}; for (const id of ['secret_genie', 'secret_poseidon']) { setCostume(id); step(80); const a = shot(); step(12); const b = shot(); let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++; out.moves[id] = n; }
        const depth = () => { let worst = 0; scene.updateMatrixWorld(true); const inv = maneRing.matrixWorld.clone().invert(); [leftArmPivot, rightArmPivot].forEach((P) => { const pi = P.matrixWorld.clone().invert(); P.traverse((o) => { if (!o.isMesh) return; for (let x = o; x; x = x.parent) if (!x.visible) return; const A = o.geometry.attributes.position, st = Math.max(1, A.count / 1500 | 0); for (let i = 0; i < A.count; i += st) { v.fromBufferAttribute(A, i).applyMatrix4(o.matrixWorld); const y = v.clone().applyMatrix4(pi).y; if (y > -0.15 && y < 0.2) continue; v.applyMatrix4(inv); worst = Math.min(worst, chipRingSdf(v.x, v.y, v.z)); } }); }); return worst; };
        for (const id of ['secret_genie', 'secret_poseidon']) { setCostume(id); for (const m of ['idle', 'greet', 'cheer']) { stopEmote(); step(35); if (m !== 'idle') startEmote(m); let w = 0; for (let k = 0; k < 7; k++) { step(5); w = Math.min(w, depth()); if (id === 'secret_poseidon' && m === 'greet') { const t = scene.getObjectByName('poseidon_trident'); let on = !!t; for (let x = t; x; x = x.parent) on = on && x.visible; out.trident = out.trident !== false && on; } } out.ring[`${id}:${m}`] = +w.toFixed(3); } stopEmote(); }
        // capes: one cloth without a tail hole; the lifted hem point stays on the tail stem while it wags
        out.cape = {}; for (const id of ['dracula', 'witch', 'secret_poseidon']) { setCostume(null); setCostume(id); step(2); const cape = cosBody.getObjectByName(id.replace('secret_', '') + '_cape'), sh = { uniforms: {}, vertexShader: '', fragmentShader: '' }, ray = new THREE.Raycaster(), q = out.cape[id] = { holes: cape ? 0 : -1, off: [] }; if (!cape) continue;
          cape.children[0].material.onBeforeCompile(sh); characterRoot.updateMatrixWorld(true);
          for (let y = 0.26; y < 0.66; y += 0.04) for (let x = -0.10; x <= 0.101; x += 0.04) { ray.set(characterRoot.localToWorld(new THREE.Vector3(x, y, -3)), new THREE.Vector3(0, 0, 1).transformDirection(characterRoot.matrixWorld)); if (!ray.intersectObject(cape, true).length) q.holes++; }
          for (const yaw of [-0.5, 0, 0.5]) { tailPivot.rotation.set(0.05, yaw, 0); tailPivot.updateMatrix(); cape.children[0].onBeforeRender(); const w = sh.uniforms.uLift.value.clone().applyMatrix4(tailPivot.matrix.clone().invert()); q.off.push(+Math.min(...tailCurve.getPoints(60).map((p) => p.distanceTo(w))).toFixed(3)); } }
        // Dracula's arms hang under the cape: seen from behind while petting, no sleeve or hand pixel may show through it
        { setCostume(null); setCostume('dracula'); stopEmote(); step(30); for (let i = 0; i < 14; i++) { state.pettingStrength = 1; step(1); } out.armOut = [leftArmPivot.rotation.z];
          const mark = new THREE.MeshBasicMaterial({ color: 0x00ff00, toneMapped: false }), olds = []; [leftArmPivot, rightArmPivot].forEach((P) => P.traverse((o) => { if (o.isMesh) { olds.push([o, o.material]); o.material = mark; } }));
          for (const a of [2.75, Math.PI, 3.53]) { const rt = new THREE.WebGLRenderTarget(300, 300), px = new Uint8Array(360000), cam = new THREE.PerspectiveCamera(11, 1, 0.1, 50); cam.position.set(10 * Math.sin(a), 1.6, 10 * Math.cos(a)); cam.lookAt(0, 0.6, 0); renderer.setRenderTarget(rt); real(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, 300, 300, px); renderer.setRenderTarget(null); rt.dispose(); let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i + 1] > 200 && px[i] < 60 && px[i + 2] < 60) n++; out.armOut.push(n); }
          olds.forEach(([o, m]) => { o.material = m; }); mark.dispose(); state.pettingStrength = 0; }
        setCostume(null); step(60); out.after = look().join();
        draw(true); for (let k = 0; k < 3; k++) { for (const id of ['secret_genie', 'secret_poseidon', null]) { setCostume(id); step(2); } out.mem.push([renderer.info.memory.geometries, renderer.info.memory.textures]); }
        return out;
      });
      check('시크릿 묶음에 지니·포세이돈이 있음', ['secret_genie', 'secret_poseidon'].every((id) => r.group.includes(id)), JSON.stringify(r.group));
      check('지니: 몸통(다리)은 숨고 공중에 뜸, 등장은 작게 시작해 제 크기로 끝남', r.genie[0] === false && r.genie[3] > 0.25 && r.genie[4] === 1 && r.small < 0.6, JSON.stringify([r.genie, r.small]));
      check('벗으면 몸통·팔·높이·크기가 그대로 복구', r.after === r.base, `${r.base} / ${r.after}`);
      check('연기·별 / 물결·물방울이 실제로 움직임 (화면 픽셀)', Object.values(r.moves).every((n) => n > 60), JSON.stringify(r.moves));
      check('팔과 소매가 칩 링을 뚫지 않음 (0.03 이내)', Object.values(r.ring).every((d) => d > -0.03), JSON.stringify(r.ring));
      check('포세이돈: 인사하는 동안에도 삼지창을 쥐고 있음', r.trident === true);
      check('드라큘라: 쓰다듬을 때 소매·손이 망토를 뚫고 뒤로 보이지 않음', r.armOut[0] < -0.65 && r.armOut.slice(1).every((n) => n === 0), JSON.stringify(r.armOut));
      check('드라큘라·마녀·포세이돈 망토: 꼬리 구멍 없는 한 장이고, 들린 밑단이 꼬리를 흔들어도 꼬리 줄기 위에 얹혀 있음', Object.values(r.cape).every((q) => q.holes === 0 && q.off.length === 3 && q.off.every((d) => d > 0.036 && d < 0.062)), JSON.stringify(r.cape));
      check('손은 치비언 기본 둥근 손 (손가락·엄지 부품 없음)', r.fingers.length === 0, r.fingers.join());
      check('번갈아 입고 벗어도 텍스처·지오메트리가 쌓이지 않음 · 셰이더 오류 없음', r.mem[2].join() === r.mem[0].join() && !errs.length, JSON.stringify([r.mem, errs]));
      await c.close();
    }

    console.log('\n[실행 가드] 매장 스탬프 — 숨김 · GPS 도착 판정 · 팝업 · 저장 · 권한 거부 · 테스트 서버');
    {
      const boot = async (c, q = '') => { const pg = await c.newPage(); pg.on('pageerror', (e) => errors.push(e.message));
        await pg.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
        await pg.route(/tailwindcss|cdn\.tailwind/, (r) => r.fulfill({ body: '', contentType: 'application/javascript' }));
        await pg.goto(url + q); await pg.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3 && progressStorageReady, null, { timeout: 30000 }); return pg; };
      const look = (pg) => pg.evaluate(() => { renderCostumeGrid(); return { head: document.getElementById('costume-grid').textContent.includes('시크릿'), ids: SECRET_STORES.filter((s) => document.querySelector(`[data-cos="${s.costume}"]`)).map((s) => s.id).join(), stamps: Object.keys(STORE_STAMPS).join(), popup: rewardModalEl.classList.contains('open'), text: document.getElementById('reward-title').textContent, status: GEO.status, sims: document.querySelectorAll('[data-sim-store]').length, watch: GEO.watch !== null, worn: COS.active && COS.active.id }; });
      const click = (pg, id) => pg.evaluate((i) => document.getElementById(i).click(), id);
      // production, permission granted. A save from before the move that wears the lion must load without it.
      const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 }, permissions: ['geolocation'], geolocation: { latitude: 37.5665, longitude: 126.978, accuracy: 20 } });
      await c.addInitScript(() => { if (!localStorage.getItem('chibion-progress-v1')) localStorage.setItem('chibion-progress-v1', JSON.stringify({ format: 'chibion-progress', version: 1, level: 20, affection: 5, costumeId: 'ref_lion', costumeTime: 3, activeThemeId: 'vip', background: 'studio' })); });
      let pg = await boot(c); const a = await look(pg), kept = await pg.evaluate(() => [state.level, BG.mode].join());
      check('본 서버: 얻기 전엔 시크릿 칸·코스튬이 안 보이고 예전 사자 저장값은 안전하게 벗겨짐', !a.head && !a.ids && !a.worn && kept === '20,studio', JSON.stringify([a, kept]));
      const at = async (dLat, accuracy) => { await c.setGeolocation({ latitude: 37.511737 + dLat / 111195, longitude: 127.057766, accuracy }); await pg.evaluate(() => { GEO.status = 'searching'; startStoreWatch(); }); await pg.waitForFunction(() => GEO.status !== 'searching', null, { timeout: 60000 }); return look(pg); };
      await click(pg, 'btn-stamp');
      const far = await at(500, 20), weak = await at(0, 1500), edge = await at(340, 250);
      check('반경 밖 · 부정확한 위치(±1500m)는 스탬프를 주지 않음', !far.stamps && far.status === 'far' && !weak.stamps && weak.status === 'weak' && !edge.stamps && !far.sims, JSON.stringify([far, weak, edge]));
      await c.setGeolocation({ latitude: 37.511737 + 250 / 111195, longitude: 127.057766, accuracy: 80 }); await pg.evaluate(() => { window.__mid = null; new MutationObserver(() => { const t = document.querySelector('#stamp-list .stamper'); if (t && !window.__mid) window.__mid = { popup: rewardModalEl.classList.contains('open'), seal: t.parentNode.querySelector('.stamp-seal').textContent }; }).observe(document.getElementById('stamp-list'), { childList: true, subtree: true }); GEO.status = 'searching'; startStoreWatch(); });
      await pg.waitForFunction(() => window.__mid, null, { timeout: 60000 });
      const mid = await pg.evaluate(() => window.__mid);
      check('도착하면 먼저 도장 찍는 모션 (팝업은 아직)', !mid.popup && mid.seal === '?', JSON.stringify(mid));
      await pg.waitForFunction(() => rewardModalEl.classList.contains('open'), null, { timeout: 60000 });
      const hit = await look(pg);
      check('도착: 스탬프 · 팝업 문구 · 시크릿 칸에 그 코스튬만', hit.stamps === 'coex' && hit.popup && hit.text === '시크릿 보상이 도착했습니다.' && hit.head && hit.ids === 'coex', JSON.stringify(hit));
      await click(pg, 'btn-reward-wear'); const worn = await look(pg), raw = await pg.evaluate(() => { saveProgress(); return localStorage.getItem('chibion-progress-v1'); });
      check('입어보기로 바로 입고, 저장에는 스탬프만 있고 좌표가 없음', worn.worn === 'ref_lion' && !worn.popup && !!JSON.parse(raw).storeStamps.coex && !/latitude|37\.51|127\.05/.test(raw), raw);
      await pg.close(); pg = await boot(c); const again = await look(pg);
      check('새로고침 뒤에도 스탬프·시크릿 코스튬 유지, 팝업은 다시 안 뜸', again.stamps === 'coex' && again.worn === 'ref_lion' && !again.popup, JSON.stringify(again));
      const game = await pg.evaluate(async () => { dressMiniDealer(); onStorePosition({ latitude: SECRET_STORES[2].lat, longitude: SECRET_STORES[2].lng, accuracy: 30 }); const mid = rewardModalEl.classList.contains('open') || !!GEO.stamping; undressMiniDealer(); await new Promise((q) => setTimeout(q, STAMP_DONE_MS + 600)); return [mid, rewardModalEl.classList.contains('open'), !!STORE_STAMPS.lotte]; });
      check('미니게임 중 도착하면 팝업은 게임이 끝난 뒤에', !game[0] && game[1] && game[2], JSON.stringify(game));
      await c.close();
      // permission refused, then the test server
      const c2 = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } }); pg = await boot(c2); const before = await look(pg);
      await click(pg, 'btn-stamp'); await pg.waitForFunction(() => GEO.status !== 'searching', null, { timeout: 25000 }); const no = await look(pg);
      check('허락 전엔 스스로 위치를 묻지 않고, 거부하면 안내만', before.status === 'idle' && !before.watch && no.status === 'denied' && !no.watch && !no.stamps, JSON.stringify([before, no]));
      const el = await pg.evaluate(async () => { if (!HAS_GEO_ELEMENT) return null; const end = Date.now() + 15000; let g; /* Chrome refuses taps for a moment after the button moves: 900 ms was too short on a slow machine */ do { await new Promise((q) => setTimeout(q, 300)); g = document.querySelector('#stamp-reask geolocation'); } while (!(g && g.isValid) && Date.now() < end); return g && { valid: g.isValid, why: g.invalidReason, h: g.getBoundingClientRect().height, reload: !document.getElementById('btn-stamp-reload').hidden }; });
      check('거부 뒤: 브라우저 위치 버튼(<geolocation>)이 눌릴 수 있는 상태로 나옴', el === null || (el.valid && el.h > 30 && !el.reload), JSON.stringify(el)); await pg.close();
      const c3 = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } }); await c3.addInitScript(() => { delete window.HTMLGeolocationElement; });
      pg = await boot(c3); await click(pg, 'btn-stamp'); await pg.waitForFunction(() => GEO.status === 'denied', null, { timeout: 25000 });
      await Promise.all([pg.waitForNavigation(), click(pg, 'btn-stamp-reload')]); await pg.waitForFunction(() => typeof GEO !== 'undefined' && stampModalEl.classList.contains('open') && GEO.status !== 'idle', null, { timeout: 30000 });
      check('거부 뒤(그 버튼이 없는 브라우저): 다시 권한 요청 버튼 → 새로고침 후 시트가 열리고 다시 물음', true); await c3.close();
      pg = await boot(c2, '?test=1'); const t0 = await look(pg); await click(pg, 'btn-stamp');
      const sim = await pg.evaluate(async () => { document.querySelector('[data-sim-store="dragon"]').click(); await new Promise((q) => setTimeout(q, STAMP_DONE_MS + 600)); return rewardModalEl.classList.contains('open') && !!STORE_STAMPS.dragon; });
      check('테스트 서버: 시크릿 전부 열림 · 도착 체험 버튼으로 팝업', t0.head && t0.ids === await pg.evaluate(() => SECRET_STORES.filter((s) => COS_BY_ID[s.costume]).map((s) => s.id).join()) && sim, JSON.stringify([t0, sim]));
      await c2.close();
    }

    console.log('\n[실행 가드] 시크릿 배경 — 숨김 · 스탬프로 열림(옛 스탬프 포함) · 팝업 · 저장 · 한 개만 메모리에 · AR · 실패 처리');
    {
      const boot = async (c, q = '') => { const pg = await c.newPage(); pg.on('pageerror', (e) => errors.push(e.message)); pg.on('console', (m) => { if (/shader error|not compiled/.test(m.text())) errors.push(m.text().slice(0, 300)); });
        await pg.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
        await pg.route(/tailwindcss|cdn\.tailwind/, (r) => r.fulfill({ body: '', contentType: 'application/javascript' }));
        await pg.goto(url + q); await pg.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3 && progressStorageReady, null, { timeout: 30000 }); return pg; };
      const tiles = (pg) => pg.evaluate(() => { toggleBgPanel(true); const box = document.getElementById('bg-secret'), o = { shown: !box.hidden, ids: [...box.querySelectorAll('.bg-opt')].map((b) => b.dataset.bg).join() }; toggleBgPanel(false); return o; });
      const save = (extra) => ({ format: 'chibion-progress', version: 1, level: 20, affection: 5, activeThemeId: 'vip', background: 'studio', backgroundPicked: true, ...extra });
      const ctx = async (data) => { const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } }); await c.addInitScript((d) => { if (!localStorage.getItem('chibion-progress-v1')) localStorage.setItem('chibion-progress-v1', JSON.stringify(d)); }, data); return c; };
      const shown = (pg, id) => pg.waitForFunction((i) => BG.shown === i && BG.halls[i] && BG.halls[i].visible, id, { timeout: 90000 }).then(() => true, () => false);
      // nothing before the first stamp, and a save that asks for one without the stamp opens in the studio
      let c = await ctx(save({ background: 'palace' })), pg = await boot(c); const none = await tiles(pg), mode = await pg.evaluate(() => { setBackground('emerald', { silent: true }); return BG.mode; });
      check('본 서버: 스탬프 전엔 시크릿 배경 칸이 없고 골라지지도 않음', !none.shown && !none.ids && mode === 'studio', JSON.stringify([none, mode])); await c.close();
      // a stamp from before the backgrounds existed opens its background without a new visit
      c = await ctx(save({ storeStamps: { coex: '2026-12-23' } })); pg = await boot(c); const old = await tiles(pg);
      check('예전에 받은 스탬프도 새로 방문하지 않고 그 배경만 열림', old.shown && old.ids === 'emerald', JSON.stringify(old));
      const loaded = await pg.evaluate(() => performance.getEntriesByType('resource').filter((e) => /assets\/worlds\/.*\.(webp|bin)/.test(e.name)).length);
      check('고르기 전엔 배경 파일을 받지 않음', loaded === 0, String(loaded));
      await pg.evaluate(() => document.querySelector('#bg-secret [data-bg="emerald"]').click());
      const wait = await pg.evaluate(() => { updateBackground(); return [!document.getElementById('bg-loading').hidden, Object.values(BG.halls).some((h) => h.visible)]; }), up = await shown(pg, 'emerald');
      const on = await pg.evaluate(() => { saveProgress(); const d = JSON.parse(localStorage.getItem('chibion-progress-v1')); return { bg: d.background, seen: d.worldsSeen, stamps: Object.keys(d.storeStamps).join(), loading: document.getElementById('bg-loading').hidden, tint: BG.tint }; });
      check('불러오는 동안 안내, 준비되면 표시하고 저장', wait[0] && !wait[1] && up && on.bg === 'emerald' && on.stamps === 'coex' && on.loading && on.tint === 'emerald', JSON.stringify([wait, up, on]));
      const lit = await pg.evaluate(async () => { const u = BG.halls.emerald.userData.state.uniforms.uDim; for (let i = 0; i < 5; i++) { await new Promise((r) => setTimeout(r, 500)); BG.halls.emerald.userData.update(camera, { footing: true }); } return u.value; });
      check('프레임이 0.5초씩 걸리는 느린 기기에서도 배경이 어둡게 멈추지 않음', lit > 0.95, String(lit));
      const ar = await pg.evaluate(() => { const m = AR.mode; AR.mode = 'camera'; updateBackground(); const o = [Object.values(BG.halls).some((h) => h.visible), BG.tint]; AR.mode = m; updateBackground(); return o; });
      check('AR에서는 배경과 조명 색이 빠짐', !ar[0] && ar[1] === null, JSON.stringify(ar));
      await pg.close(); pg = await boot(c); check('새로고침 뒤에도 고른 시크릿 배경으로 열림', await shown(pg, 'emerald'), ''); await c.close();
      // test server: every world, one at a time in memory, camera inside, the popup with both gifts, a failed download
      c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } }); pg = await boot(c, '?test=1'); const all = await tiles(pg);
      check('테스트 서버: 세 배경이 모두 열림', all.ids === 'emerald,jewel,palace', all.ids);
      const mem = []; for (const id of ['jewel', 'palace', 'emerald', 'jewel']) { await pg.evaluate((i) => setBackground(i, { silent: true }), id); const ok = await shown(pg, id); mem.push(await pg.evaluate(([i, k]) => { updateBackground(); return [k, Object.keys(BG.halls).join(), renderer.info.memory.textures]; }, [id, ok])); }
      check('배경을 바꾸면 앞의 것은 메모리에서 비움', mem.every((m) => m[0] && !m[1].includes(',')) && mem[3][2] <= mem[0][2] + 2, JSON.stringify(mem));
      const cam = await pg.evaluate(() => { const o = []; for (const z of [1, 20, 60, 100]) for (const phi of [0.55, 1.4, 2.1]) { setZoomLevel(z, false); state.targetPhi = clampPhi(phi); state.camPhi = state.targetPhi; state.camRadius = state.targetRadius; state.camTargetY = state.targetCamY; animate(); const L = cameraBounds(); o.push([camera.position.y >= L.y0 - 0.02, Math.hypot(camera.position.x, camera.position.z) <= L.r + 0.02]); } return o.flat().every(Boolean); });
      check('확대 1~100, 위아래 시점에서 카메라가 배경 안에 있음', cam, String(cam));
      await pg.evaluate(() => { document.getElementById('btn-stamp').click(); document.querySelector('[data-sim-store="lotte"]').click(); });
      await pg.waitForFunction(() => rewardModalEl.classList.contains('open'), null, { timeout: 60000 });
      const pop = await pg.evaluate(async () => { const i = document.querySelector('#reward-world img'); await i.decode().catch(() => {}); const o = [document.querySelector('#reward-world b').textContent, document.querySelector('#reward-costume b').textContent, i.naturalWidth > 200]; document.getElementById('btn-reward-both').click(); return [...o, BG.mode, COS.active && COS.active.id]; });
      check('보상 팝업: 배경 그림과 코스튬을 함께 보여 주고, 한 번에 입고 떠남', pop[0] === 'SEA PALACE' && !!pop[1] && pop[2] && pop[3] === 'palace' && pop[4] === 'secret_poseidon', JSON.stringify(pop));
      await shown(pg, 'palace'); await pg.route('**/assets/worlds/emerald/floor.webp', (r) => r.abort()); await pg.evaluate(() => setBackground('emerald', { silent: true })); const back = await pg.waitForFunction(() => BG.mode === 'palace', null, { timeout: 60000 }).then(() => true, () => false);
      check('내려받기에 실패하면 알리고 앞의 배경으로 돌아감', back && await pg.evaluate(() => { updateBackground(); return BG.halls.palace.visible && !BG.halls.emerald && document.getElementById('bg-loading').hidden; }), String(back));
      await c.close();
    }

    console.log('\n[실행 가드] 레벨 배경 — 잠김 표시 · 레벨에 열림 · 옛 기록은 저절로 열리지 않음 · 저장 · 한 개만 메모리에 · AR · 카메라 (사용자 요청 2026-12-27)');
    {
      const boot = async (c, q = '') => { const pg = await c.newPage(); pg.on('pageerror', (e) => errors.push(e.message)); pg.on('console', (m) => { if (/shader error|not compiled/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
        await pg.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
        await pg.route(/tailwindcss|cdn\.tailwind/, (r) => r.fulfill({ body: '', contentType: 'application/javascript' }));
        await pg.goto(url + q); await pg.waitForFunction(() => typeof state !== 'undefined' && typeof LevelJourney !== 'undefined' && renderer.info.render.frame > 3 && progressStorageReady, null, { timeout: 60000 }); return pg; };
      const save = (extra) => ({ format: 'chibion-progress', version: 1, level: 24, affection: 5, unlockPlan: 2, legacyLevel: 0, background: 'studio', backgroundPicked: true, storeStamps: { coex: '2026-12-23' }, ...extra });
      const ctx = async (data) => { const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } }); await c.addInitScript((d) => { if (!localStorage.getItem('chibion-progress-v1')) localStorage.setItem('chibion-progress-v1', JSON.stringify(d)); }, data); return c; };
      const shown = (pg, id) => pg.waitForFunction((i) => BG.shown === i && BG.halls[i] && BG.halls[i].visible, id, { timeout: 90000 }).then(() => true, () => false);
      const IDS = 'spring,aqua,aurora,moon';
      // a save that asks for a locked one opens in the studio; the tiles are there from the start with their level
      let c = await ctx(save({ level: 11, background: 'moon' })), pg = await boot(c);
      const low = await pg.evaluate(async () => { const o = { start: BG.mode }; toggleBgPanel(true); const t = [...document.querySelectorAll('#bg-level .bg-opt')]; o.ids = t.map((b) => b.dataset.bg).join(); o.tags = t.map((b) => b.querySelector('i').textContent).join();
        await Promise.all(t.map((b) => b.querySelector('img').decode().catch(() => {}))); o.cards = t.every((b) => b.querySelector('img').naturalWidth > 200); t[0].click(); o.tap = BG.mode; o.open = !bgPanelEl.classList.contains('panel-hidden');
        state.level = 12; toggleBgPanel(true); o.at12 = t.map((b) => !b.classList.contains('shut')).join(); return o; });
      check('본 서버 Lv.11: 네 칸이 레벨과 함께 보이고, 눌러도 저장값으로도 안 열림', low.start === 'studio' && low.ids === IDS && low.tags === '🔒 Lv.12,🔒 Lv.24,🔒 Lv.36,🔒 Lv.48' && low.cards && low.tap === 'studio' && low.open, JSON.stringify(low));
      check('Lv.12가 되면 첫 배경만 열림', low.at12 === 'true,false,false,false', low.at12); await c.close();
      // a save from before the level plan (legacyLevel) keeps its old things, but these backgrounds never existed then
      c = await ctx({ format: 'chibion-progress', version: 1, level: 14, affection: 5, background: 'casino', storeStamps: {} }); pg = await boot(c);
      const old = await pg.evaluate(() => [state.legacyLevel, ...['spring', 'aqua'].map((id) => isOpen('world', id)), state.level, BG.mode].join()); check('해금표 이전 기록: 레벨대로만 열리고 레벨과 고른 배경은 그대로', old === '14,true,false,14,casino', old); await c.close();
      // picked, saved, opened again after a reload; the stamp section keeps only the stamp ones
      c = await ctx(save()); pg = await boot(c);
      const got = await pg.evaluate(() => { toggleBgPanel(true); const secret = [...document.querySelectorAll('#bg-secret .bg-opt')].map((b) => b.dataset.bg).join(), files = performance.getEntriesByType('resource').filter((e) => /assets\/worlds\/.*\.(webp|bin)/.test(e.name)).length; document.querySelector('#bg-level [data-bg="aqua"]').click(); updateBackground(); return [secret, files, document.getElementById('bg-loading').textContent]; }), up = await shown(pg, 'aqua');
      check('Lv.24: 아쿠아리움을 고르면 안내 뒤에 열리고, 시크릿 칸에는 스탬프 배경만', got[0] === 'emerald' && got[1] === 0 && got[2].includes('배경을 불러오는 중') && up, JSON.stringify([got, up]));
      const kept = await pg.evaluate(() => { saveProgress(); const d = JSON.parse(localStorage.getItem('chibion-progress-v1')), m = AR.mode; AR.mode = 'camera'; updateBackground(); const ar = Object.values(BG.halls).some((h) => h.visible); AR.mode = m; updateBackground(); return [d.background, d.level, Object.keys(d.storeStamps).join(), d.version, ar].join(); });
      check('저장: 배경만 바뀌고 레벨·스탬프는 그대로, AR에서는 빠짐', kept === 'aqua,24,coex,1,false', kept);
      await pg.close(); pg = await boot(c); check('새로고침 뒤에도 고른 레벨 배경으로 열림', await shown(pg, 'aqua'), ''); await c.close();
      // test server: all four without a shader error, one at a time, camera above the ground from every side
      c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } }); pg = await boot(c, '?test=1'); const all = [];
      for (const id of [...IDS.split(','), 'spring']) { await pg.evaluate((i) => setBackground(i, { silent: true }), id); const ok = await shown(pg, id); all.push(await pg.evaluate(([i, k]) => { updateBackground(); const bad = [];
        for (const z of [1, 40, 100]) for (const phi of [0.55, 1.4, 2.1]) for (const th of [0, 1.6, 3.1, 4.7]) { setZoomLevel(z, false); state.targetPhi = clampPhi(phi); state.camPhi = state.targetPhi; state.targetTheta = state.camTheta = th; state.camRadius = state.targetRadius; state.camTargetY = state.targetCamY; animate(); const L = cameraBounds();
          if (camera.position.y < L.y0 - 0.02 || Math.hypot(camera.position.x, camera.position.z) > L.r + 0.05) bad.push([z, phi, th].join('/')); }
        return [i, k, Object.keys(BG.halls).join(), renderer.info.memory.textures, bad.join(' ')]; }, [id, ok])); }
      check('네 배경 모두 열리고, 앞의 것은 메모리에서 비움', all.every((m) => m[1] && m[2] === m[0]) && all[4][3] <= all[0][3] + 2, JSON.stringify(all.map((m) => m.slice(0, 4))));
      check('확대 1~100, 네 방향에서 카메라가 땅 위와 배경 안에 있음', all.every((m) => !m[4]), JSON.stringify(all.map((m) => m[4])));
      check('레벨 여정의 배경 칸을 누르면 그 배경으로 떠남', await pg.evaluate(() => { LevelJourney.show(); document.querySelector('#journey [data-item="world:moon"]').click(); return BG.mode; }) === 'moon', '');
      await c.close();
    }

    console.log('\n[실행 가드] 새 홀 COEX·DRAGON·LOTTE — 레벨 없이 열림 · 한 개만 메모리에 · 그리기 예산 · 얼굴 안 가림 · 카메라 · 실패하면 예전 홀 (사용자 요청 2026-12-27)');
    {
      const boot = async (q = '', data = null, block = '') => { const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } }); if (data) await c.addInitScript((d) => { if (!localStorage.getItem('chibion-progress-v1')) localStorage.setItem('chibion-progress-v1', JSON.stringify(d)); }, data); const pg = await c.newPage(); pg.bad = []; pg.on('pageerror', (e) => pg.bad.push(e.message)); pg.on('console', (m) => { if (/THREE\.WebGL(Program|Renderer)|shader error/i.test(m.text())) pg.bad.push(m.text().slice(0, 300)); });
        await pg.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' })); await pg.route(/tailwindcss|cdn\.tailwind/, (r) => r.fulfill({ body: '', contentType: 'application/javascript' })); if (block) await pg.route(block, (r) => r.abort());
        await pg.goto(url + q); await pg.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3 && progressStorageReady, null, { timeout: 60000 }); return pg; };
      const shown = (pg, id) => pg.waitForFunction((i) => BG.shown === i && BG.halls[i] && BG.halls[i].visible, id, { timeout: 90000 }).then(() => true, () => false);
      // the usual address at level 1: open without a level, picked and saved; nothing is loaded before that
      let pg = await boot('', { format: 'chibion-progress', version: 1, level: 1, affection: 5, unlockPlan: 2, legacyLevel: 0, background: 'studio', backgroundPicked: true, storeStamps: { coex: '2026-12-23' } });
      const first = await pg.evaluate(() => { const files = performance.getEntriesByType('resource').filter((e) => /assets\/worlds\/.*\.(webp|bin)/.test(e.name)).length; toggleBgPanel(true); document.querySelector('#bg-panel [data-bg="coex"]').click(); updateBackground(); return [files, document.getElementById('bg-loading').hidden, document.getElementById('bg-loading').textContent]; }), up = await shown(pg, 'coex');
      const kept = await pg.evaluate(() => { saveProgress(); const d = JSON.parse(localStorage.getItem('chibion-progress-v1')), m = AR.mode; AR.mode = 'camera'; updateBackground(); const ar = Object.values(BG.halls).some((h) => h.visible); AR.mode = m; updateBackground(); return [d.background, d.level, Object.keys(d.storeStamps).join(), ar].join(); });
      check('Lv.1에서도 바로 고를 수 있고, 고르기 전엔 내려받지 않음', first[0] === 0 && first[1] === false && first[2].includes('배경을 불러오는 중') && up, JSON.stringify([first, up]));
      check('저장: 배경만 바뀌고 레벨·스탬프는 그대로, AR에서는 빠짐', kept === 'coex,1,coex,false', kept); await pg.context().close();
      // all three on the test address
      pg = await boot('?test=1'); const all = {};
      for (const id of ['casino', 'lotte', 'coex', 'casino']) { await pg.evaluate((i) => setBackground(i, { silent: true }), id); const ok = await shown(pg, id); all[id] = await pg.evaluate(([i, k]) => { updateBackground(); const g = BG.halls[i], o = { ok: k, only: Object.keys(BG.halls).join() === i, calls: 0, tris: 0, tap: 0, out: [], hid: [] }; g.userData.state.uniforms.uDim.value = 1;
        g.traverse((q) => { if (!q.isMesh) return; o.calls++; o.tris += q.geometry.index.count / 3 * (q.isInstancedMesh ? q.count : 1); const hits = []; q.raycast(new THREE.Raycaster(), hits); o.tap += hits.length; });
        // the face looks the same with and without the hall: nothing stands in front of it
        const gl = renderer.getContext(), v = new THREE.Vector3(), W = 160, px = () => { renderer.render(scene, camera); v.set(0, 1.55, 0).project(camera); const b = new Uint8Array(4 * 49); gl.readPixels(Math.round((v.x + 1) / 2 * W) - 3, Math.round((v.y + 1) / 2 * W) - 3, 7, 7, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; }; const real = [renderer.getPixelRatio(), renderer.getSize(new THREE.Vector2())]; renderer.setPixelRatio(1); renderer.setSize(W, W, false);
        for (const z of [1, 100]) for (const phi of [0.55, 1.4, 2.1]) for (let t = 0; t < 8; t++) { setZoomLevel(z, false); state.targetPhi = clampPhi(phi); state.camPhi = state.targetPhi; state.targetTheta = state.camTheta = t * Math.PI / 4 + 0.13; state.camRadius = state.targetRadius; state.camTargetY = state.targetCamY; const rn = renderer.render; renderer.render = () => {}; animate(); renderer.render = rn; const L = cameraBounds(), at = [z, phi, t].join('/');
          if (camera.position.y < L.y0 - 0.02 || camera.position.y > L.y1 + 0.02 || Math.hypot(camera.position.x, camera.position.z) > L.r + 0.05) o.out.push(at);
          const a = px(); g.visible = false; const b = px(); g.visible = true; let d = 0; for (let n = 0; n < a.length; n++) d = Math.max(d, Math.abs(a[n] - b[n])); if (d > 12) o.hid.push(at + ':' + d); }
        renderer.setPixelRatio(real[0]); renderer.setSize(real[1].x, real[1].y, false); return o; }, [id, ok]); }
      const each = (f) => Object.values(all).every(f), say = JSON.stringify(all);
      check('세 홀 모두 셰이더 오류 없이 열리고, 앞의 것은 메모리에서 비움', each((o) => o.ok && o.only) && !pg.bad.length, say + pg.bad.join(' | '));
      check('그리기 호출 110회 · 삼각형 36만 개 안, 탭에 안 걸림', each((o) => o.calls <= 110 && o.tris <= 360000 && !o.tap), say);
      check('확대 1·100, 여덟 방향에서 카메라가 홀 안에 있음', each((o) => !o.out.length), say);
      check('어느 방향에서도 가구·기둥·조명이 치비언 얼굴을 가리지 않음', each((o) => !o.hid.length), say); await pg.context().close();
      // no connection: the older hall appears by itself, without an error message
      pg = await boot('?test=1', null, '**/assets/worlds/lotte/geo.bin'); await pg.evaluate(() => setBackground('lotte', { silent: true })); const old = await shown(pg, 'lotte'), name = await pg.evaluate(() => [BG.mode, BG.halls.lotte && BG.halls.lotte.name, document.getElementById('bg-loading').hidden].join());
      check('내려받기에 실패하면 예전 홀이 대신 나옴', old && name === 'lotte,lotteHall,true', name); await pg.context().close();
    }

    console.log('\n[실행 가드] 배경 11개의 보이지 않는 바닥·벽·천장 — 받침대·땅·소품·벽 속으로 안 들어감 (사용자 요청 2026-12-27)');
    {
      const run = async (ids) => {
        const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } }), pg = await c.newPage(), out = [];
        await pg.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' })); await pg.route(/tailwindcss|cdn\.tailwind/, (r) => r.fulfill({ body: '', contentType: 'application/javascript' }));
        await pg.goto(url + '?test=1'); await pg.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3 && progressStorageReady, null, { timeout: 60000 });
        for (const id of ids) {
          await pg.evaluate((i) => setBackground(i, { silent: true }), id);
          if (id !== 'studio') await pg.waitForFunction((i) => BG.shown === i && BG.halls[i] && BG.halls[i].visible, id, { timeout: 90000 });
          out.push(await pg.evaluate((id) => {
            updateBackground(); const S = BG.halls[id] && BG.halls[id].userData.state, cams = [], o = { id, n: 0, stand: [], wall: [], ground: [], things: [], top: [] }, rn = renderer.render, dt = clock.getDelta; renderer.render = () => {}; clock.getDelta = () => 0.03;
            const look = (tag) => { animate(); const p = camera.position, r = Math.hypot(p.x, p.z), L = cameraBounds(); o.n++; cams.push([p.x, p.y, p.z, tag]);
              if (r < 1.7 && p.y < 0.1) o.stand.push(tag); if (p.y < -0.27 + 0.15) o.ground.push(tag); if (p.y > L.y1 + 0.02) o.top.push(tag);
              if (S) { const y = p.y - S.eyeY, q = Math.hypot(r, y), el = Math.asin(y / q) * 57.29578; if (el >= S.meta.lat[0] && q > S.domeDist(el, Math.atan2(p.x, -p.z) * 57.29578) - 0.25) o.wall.push(tag); } };
            // standing still: eight zoom steps, five angles, twelve sides, looking low and high
            for (const z of [1, 15, 30, 40, 45, 50, 75, 100]) for (const pan of [-3, 3]) for (const phi of [0.55, 1.2, 1.5, 1.8, 2.15]) for (let t = 0; t < 12; t++) {
              state.lookPanY = 0; setZoomLevel(z, false); const base = state.targetCamY; state.lookPanY = clampLookY(base + pan) - base; state.targetTheta = state.camTheta = t * Math.PI / 6; setZoomLevel(z, false);
              state.targetPhi = state.camPhi = clampPhi(phi); state.camRadius = state.targetRadius; state.camTargetY = state.targetCamY; look([z, pan, phi, t].join('/')); }
            // on the move: a full turn at the lowest angle, then zooming all the way in and out from below
            state.lookPanY = 0; for (const z of [40, 45, 50, 60]) { setZoomLevel(z, false); for (let t = 0; t < 60; t++) { state.targetTheta += 0.12; state.targetPhi = clampPhi(2.15); look('turn' + z + '/' + t); } }
            for (const z of [100, 1, 100]) { setZoomLevel(z, false); for (let t = 0; t < 40; t++) { state.targetPhi = clampPhi(2.15); look('zoom' + z + '/' + t); } }
            // distance to every near object that belongs to the place (halls: their furniture vanishes at the lens instead)
            if (S && S.meta.mp) { const P = S.arr('mp'), I = S.arr('mi'), cell = {}, hit = new Set(), T = new THREE.Triangle(), v = new THREE.Vector3(), q = new THREE.Vector3(), M = 0.12, f = (x) => Math.floor(x * 2);
              cams.forEach((c, i) => { const k = [f(c[0]), f(c[1]), f(c[2])].join(); (cell[k] = cell[k] || []).push(i); });
              for (let i = 0; i < I.length; i += 3) { T.a.fromArray(P, I[i] * 3); T.b.fromArray(P, I[i + 1] * 3); T.c.fromArray(P, I[i + 2] * 3); const lo = T.a.clone().min(T.b).min(T.c), hi = T.a.clone().max(T.b).max(T.c);
                for (let x = f(lo.x - M); x <= f(hi.x + M); x++) for (let y = f(lo.y - M); y <= f(hi.y + M); y++) for (let z = f(lo.z - M); z <= f(hi.z + M); z++) for (const n of cell[x + ',' + y + ',' + z] || []) { v.set(cams[n][0], cams[n][1], cams[n][2]); T.closestPointToPoint(v, q); if (q.distanceTo(v) < M) hit.add(cams[n][3]); } }
              o.things = [...hit]; }
            renderer.render = rn; clock.getDelta = dt; return o;
          }, id));
        }
        await c.close(); return out;
      };
      const all = (await Promise.all([['studio', 'casino', 'lotte', 'coex'], ['emerald', 'jewel', 'palace', 'spring'], ['aqua', 'aurora', 'moon']].map(run))).flat();
      const none = (k) => [all.length === 11 && all.every((o) => o.n > 1200 && !o[k].length), all.filter((o) => o[k].length).map((o) => o.id + ' ' + o[k].length + ' (' + o[k].slice(0, 3).join(' ') + ')').join(', ')];
      check('바닥: 11개 배경 모두 카메라가 땅 밑으로 안 내려감', ...none('ground')); check('받침대: 아래에서 가장 크게 확대해도 속으로 안 들어감', ...none('stand'));
      check('벽: 가장 멀리 가도 벽이나 바위 속으로 안 들어감', ...none('wall')); check('천장: 카메라가 천장 아래에 있음', ...none('top')); check('소품: 벤치·가로등·바위·산호를 뚫지 않고 위로 넘어감', ...none('things'));
    }

    console.log('\n[실행 가드] 할로윈 코스튬 — Lv.33 해금 · 몸 색/얼굴 원상 복구 · 가면과 교대 · 칩 링 안 가림 · 옛 마녀 저장값');
    {
      const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } }), pg = await c.newPage(), boot = async () => { await pg.goto(url); await pg.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3 && progressStorageReady, null, { timeout: 20000 }); };
      await pg.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await pg.route(/tailwindcss|cdn\.tailwind/, (r) => r.fulfill({ body: '', contentType: 'application/javascript' }));
      await boot();
      const r = await pg.evaluate(async () => {
        const ids = ['dracula', 'frankenstein', 'jackolantern', 'zombie', 'witch', 'ref_mummy'], own = ids.slice(0, 5), out = { mem: [], ring: {}, face: {} }, frame = async (n = 2) => { for (let i = 0; i < n; i++) await new Promise((q) => requestAnimationFrame(q)); }, btn = (id) => document.querySelector(`[data-cos="${id}"]`), open = (id) => !btn(id).textContent.includes('🔒');
        stopEmote(); state.level = 32; state.affection = 0; renderCostumeGrid(); ids.forEach((id) => btn(id).click()); out.lock32 = !COS.active && !ids.some(open);
        addAffection(LevelPlan.need(32) / AFFECTION_RATE, 0, 0); out.up33 = [state.level, ids.every(open), open('ref_pan')]; toggleCostumePanel(false);
        out.group = COSTUMES.filter((d) => d.group === 'halloween').map((d) => d.id).join() === ['dracula', 'frankenstein', 'jackolantern', 'zombie', 'witch', 'ref_mummy'].slice().sort((a, b) => COSTUMES.findIndex((d) => d.id === a) - COSTUMES.findIndex((d) => d.id === b)).join();
        // body look: every colour buffer and every hidden part must come back exactly
        const parts = () => [faceMesh, leftCheek, rightCheek, faceFeatures, maneRing, ...browsNormal.children, ...eyesNormal.children], look = () => { const ears = []; earGroups.forEach((g) => g.traverse((o) => { if (o.isMesh && o.geometry.attributes.color) ears.push(...o.geometry.attributes.color.array.slice(0, 900)); })); return JSON.stringify([state.activeThemeId, matYellow.color.getHex(), matCheek.color.getHex(), FACE_PALETTES.normal.light, Array.from(torsoGeo.attributes.color.array.slice(0, 3000)), ears, parts().map((o) => o.visible)]); };
        out.look = {}; for (const th of [COLOR_THEMES[0].id, COLOR_THEMES[3].id]) { applyColorTheme(th); await frame(); const a = look(); for (const id of own) { setCostume(id); await frame(); const mid = look(); setCostume(null); await frame(); out.look[`${th}:${id}`] = look() === a && (id === 'witch' ? mid === a : mid !== a); } } applyColorTheme(COLOR_THEMES[0].id);
        // nothing in front of the lower half of the ring (Dracula's bow sits below it, leaves and collars stay under it)
        const rc = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3(), v = new THREE.Vector3();
        for (const id of own) { setCostume(id); await frame(); headPivot.rotation.set(0, 0, 0); scene.updateMatrixWorld(true); const M = maneRing.matrixWorld, cloth = []; let n = 0; COS.active.parts.body.traverse((m) => { if (m.isMesh) cloth.push(m); });
          for (let i = 0; i <= 24; i++) for (const q of [0.60, 0.70, 0.78]) { const t = -Math.PI / 2 + (i / 24 - 0.5) * 1.8; o.set(Math.cos(t) * q, Math.sin(t) * q, 2).applyMatrix4(M); d.set(0, 0, -1).transformDirection(M); rc.set(o, d); rc.far = (2 - CHIP_RING.depth / 2) * maneRing.getWorldScale(v).z; if (rc.intersectObjects(cloth, false).length) n++; } out.ring[id] = n; }
        // one mouth and one pair of eyes at a time (costume-made face parts follow the character's own expression)
        setCostume('zombie'); for (const e of ['normal', 'happy', 'surprised']) { setExpression(e, 9, false); await frame(3); const h = COS.active.parts.head, m = h.getObjectByName('hw_mouth').visible, y = h.getObjectByName('hw_eyes').visible; out.face[e] = m === mouthWGroup.visible && y === eyesNormal.visible; } setExpression('normal', 0, false);
        // hands = Chibion's own round mitten: no costume part (thumb, finger, claw) at hand level except the broom
        out.hands = {}; for (const id of own) { setCostume(id); let n = 0; [['armL', cosArmL], ['armR', cosArmR]].forEach(([k, root]) => { root.updateWorldMatrix(true, true); const inv = root.matrixWorld.clone().invert(), v = new THREE.Vector3(), g = COS.active.parts[k]; g.traverse((m) => { if (!m.isMesh) return; for (let q = m; q; q = q.parent) if (q.name === 'witch_broom') return; const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) if (v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv).y < -0.31) n++; }); }); out.hands[id] = n; }
        // masks and Halloween costumes take turns
        state.legacyLevel = 40; const mask = ACCESSORIES.find((a) => a.slot === 'mask').id; if (accEquipped.mask !== mask) equipAccessory(mask); const m1 = !COS.active && accEquipped.mask === mask; setCostume('dracula'); const m2 = !accEquipped.mask && COS.active.id === 'dracula'; out.mask = [m1, m2];
        for (let k = 0; k < 2; k++) { for (const id of own) { setCostume(null); setCostume(id); await frame(); } out.mem.push([renderer.info.memory.textures, renderer.info.memory.geometries]); }
        setCostume('zombie'); state.level = 33; saveProgress(); return out;
      });
      check('할로윈 6종(미이라 포함): Lv.32 잠김 · Lv.33 레벨업 순간 해금 · 피터팬은 아직 잠김', r.group && r.lock32 && r.up33[0] === 33 && r.up33[1] && !r.up33[2], JSON.stringify([r.group, r.lock32, r.up33]));
      check('벗으면 피부·귀·볼·얼굴 부품이 그대로 복구 (테마 2종 × 5벌), 마녀는 몸을 안 바꿈', Object.values(r.look).every(Boolean), JSON.stringify(r.look));
      check('할로윈 옷이 칩 링 앞을 가리지 않음', Object.values(r.ring).every((n) => n === 0), JSON.stringify(r.ring));
      check('좀비 눈·입은 기본 표정일 때만 (입이 두 개로 겹치지 않음)', Object.values(r.face).every(Boolean), JSON.stringify(r.face));
      check('손은 치비언 기본 동그란 손 (엄지·손가락 없음, 사용자 결정 2026-12-23)', Object.values(r.hands).every((n) => n === 0), JSON.stringify(r.hands));
      check('가면 ↔ 할로윈 코스튬은 서로 벗김', r.mask.every(Boolean), JSON.stringify(r.mask));
      check('할로윈 5종을 돌려 입어도 텍스처·지오메트리가 쌓이지 않음', r.mem[1][0] <= r.mem[0][0] && r.mem[1][1] <= r.mem[0][1], JSON.stringify(r.mem));
      const reload = async (id, level) => { await pg.evaluate(([id, level]) => { saveProgress(); progressStorageReady = false; const raw = JSON.parse(localStorage.getItem('chibion-progress-v1')); raw.costumeId = id; raw.level = level; if (level < 33) { raw.legacyLevel = 0; raw.keptOpen = {}; } localStorage.setItem('chibion-progress-v1', JSON.stringify(raw)); }, [id, level]); await boot(); return pg.evaluate(() => [state.level, COS.active ? COS.active.id : null, FACE_PALETTES.normal.light]); };
      const s1 = await reload('zombie', 33), s2 = await reload('witch', 33), s3 = await reload('witch', 32);
      check('저장값 복원: 좀비 Lv.33 · 옛 마녀 저장값은 새 마녀로, Lv.32면 벗은 상태', s1[1] === 'zombie' && s2[1] === 'witch' && s3[0] === 32 && s3[1] === null, JSON.stringify([s1, s2, s3]));
      await c.close();
    }
    await ctx.close();

    console.log('\n[실행 가드] 할로윈 앞머리 — 질감 10종 · 컬러 스튜디오 · 입고 벗는 순서 (사용자 결정 2026-12-23)');
    {
      const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 300, height: 400 } }), pg = await c.newPage();
      await pg.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await pg.route(/tailwindcss|cdn\.tailwind/, (r) => r.fulfill({ body: '', contentType: 'application/javascript' }));
      await pg.goto(url + '?test=1'); await pg.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
      const r = await pg.evaluate(() => {
        renderer.setAnimationLoop(null); window.requestAnimationFrame = () => 0; stopEmote(); // the per-frame syncs are called by hand (rendering every step took minutes)
        // hair: zombie = the character's own forelock (theme + texture); Dracula and Frankenstein = own shape and dark colour, texture only
        const lum = (m) => { const c = m.material.color; return c.r + c.g + c.b; }, col = () => bangsMesh.geometry.attributes.color.array.slice(0, 900).join(), plainHair = () => bangsMesh.visible && bangsMesh.geometry === bangsGeo;
        const out = {}, tick = () => { applyTailVisibility(); updateTexture(); syncFur(); };
        out.hair = {}; setCostume('zombie'); tick(); const z0 = col(); applyColorTheme(COLOR_THEMES[3].id); tick(); out.hair.zombie = plainHair() && bangsMesh.material === backManeMesh.material && col() !== z0; applyColorTheme(COLOR_THEMES[0].id);
        const own4 = { crochet: () => CROCHET_TEXTURE.materials.forelock, terrazzo: () => TERRAZZO_TEXTURE.materials.forelock, galaxy: () => GALAXY_TEXTURE.materials.forelock, chrome: () => liquidChromeMaterial(matClayVertex, 'gold') };
        for (const id of ['dracula', 'frankenstein']) for (const t of Object.keys(TEX_MODES)) {
          const bad = []; setCostume(id); setTexture(t, { silent: true }); tick(); const geo = () => COS.active.hair.geo, c0 = col(), dark = () => bangsMesh.visible && bangsMesh.geometry === geo() && geo().attributes.color.array.every((v) => v < 0.12);
          const inTex = () => (own4[t] ? bangsMesh.material !== own4[t]() && bangsMesh.material !== matClayVertex && (t === 'galaxy' || t === 'terrazzo' || t === 'crochet' || lum(bangsMesh) < 0.4) : t === 'fur' ? FUR.shells.some((s) => s.base === bangsMesh && s.mesh.visible && s.mesh.geometry === furShellGeo(geo()) && s.mesh.geometry.attributes.position === geo().attributes.position) : t === 'brick' ? TEXTURE.bricks.some((b) => b.mesh === bangsMesh && b.inst.count > 100) : t === 'glass' ? 'CHIBI_GLASS' in bangsMesh.material.defines : t === 'clay' ? bangsMesh.material === matClayVertex : bangsMesh.material.defines.CHIBI_STYLE > 0);
          if (!dark() || !inTex()) bad.push('worn'); applyColorTheme(COLOR_THEMES[3].id); tick(); if (!dark() || !inTex() || col() !== c0) bad.push('theme'); applyColorTheme(COLOR_THEMES[0].id); tick();
          setCostume(null); tick(); if (!plainHair() || (own4[t] && bangsMesh.material !== own4[t]())) bad.push('off'); setCostume(id); tick(); if (t !== 'brick' && (!dark() || !inTex())) bad.push('texture first');
          setTexture('clay', { silent: true }); tick(); if (bangsMesh.material !== matClayVertex || !dark() || COS_HAIR.mat) bad.push('back to clay'); setCostume(null); tick(); if (!plainHair()) bad.push('restore'); out.hair[`${id}:${t}`] = !bad.length || bad.join();
        }
        setCostume('dracula'); const cap = ACCESSORIES.find((q) => q.slot === 'head' && q.hideBangs).id; equipAccessory(cap); tick(); const h1 = bangsMesh.visible; equipAccessory(cap); tick(); out.hair.hat = (!h1 && bangsMesh.visible) || [cap, h1, bangsMesh.visible, accEquipped.head, COS.active && COS.active.id];
        return out;
      });
      check('앞머리: 좀비 = 기본 앞머리(테마+질감) · 드라큘라·프랑켄 = 검은 머리 그대로 질감 10종 적용, 벗으면 복구', Object.values(r.hair).every((v) => v === true), JSON.stringify(r.hair));
      await c.close();
    }

    console.log('\n[실행 가드] 유리 질감 = 목 없음 (다른 질감은 목 그대로)');
    {
      const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } });
      const pg = await c.newPage();
      await pg.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await pg.route(/tailwindcss|cdn\.tailwind/, (r) => r.fulfill({ body: '', contentType: 'application/javascript' }));
      await pg.goto(url + '?test=1');
      await pg.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
      const n = await pg.evaluate(() => {
        const g = torsoMesh.geometry, P = g.attributes.position, O = g.attributes.aGlassOff, out = {};
        out.ownMat = torsoMesh.material === matTorso && matTorso !== matClayVertex && FUR_SKIN.has(matTorso);
        let topClay = -9, topGlass = -9, onSurf = 0, moved = 0;
        for (let i = 0; i < P.count; i++) {
          const y = P.getY(i), oy = O ? O.getY(i) : 0;
          topClay = Math.max(topClay, y); topGlass = Math.max(topGlass, y + oy);
          if (O && Math.hypot(O.getX(i), oy, O.getZ(i)) > 1e-6) { moved++; if (Math.abs(torsoSdf(P.getX(i) + O.getX(i), y + oy, P.getZ(i) + O.getZ(i), false)) < 0.01) onSurf++; }
        }
        Object.assign(out, { topClay, topGlass, moved, onSurf });
        // GPU에서 실제로 그려지는지: 몸통만 보이게 하고 옆에서 목 높이 한 점을 읽는다
        const hidden = []; scene.traverse((o) => { if (o.isMesh && o !== torsoMesh && o.visible) { o.visible = false; hidden.push(o); } });
        const bg = scene.background; scene.background = new THREE.Color(0, 0, 0);
        const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(6, 1.0, 0.045); cam.lookAt(0, 1.0, 0.045);
        const rt = new THREE.WebGLRenderTarget(64, 64), px = new Uint8Array(4);
        const probe = (tex, wy) => {
          setTexture(tex, { silent: true }); characterRoot.updateMatrixWorld(true);
          const w = new THREE.Vector3(0, wy, 0.045); characterRoot.localToWorld(w);
          cam.position.set(w.x + 6, w.y, w.z); cam.lookAt(w); cam.updateMatrixWorld(true);
          renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 32, 32, 1, 1, px); renderer.setRenderTarget(null);
          return px[0] + px[1] + px[2];
        };
        out.neckClay = probe('clay', 1.0); out.neckGlass = probe('glass', 1.0); out.neckFur = probe('fur', 1.0);
        out.chestGlass = probe('glass', 0.62);
        out.glassDefine = 'CHIBI_GLASS' in (matTorso.defines || {}) && /torso/.test(matTorso.customProgramCacheKey());
        setTexture('clay', { silent: true }); out.clayDefine = 'CHIBI_GLASS' in (matTorso.defines || {});
        scene.background = bg; hidden.forEach((o) => { o.visible = true; }); rt.dispose();
        return out;
      });
      check('몸통 전용 재질(matTorso)이 질감 목록(FUR_SKIN)에 있음', n.ownMat);
      check('유리: 목 정점을 목 없는 몸통 표면으로 접음 (전부 표면 위)', n.moved > 50 && n.onSurf === n.moved, `${n.onSurf}/${n.moved}`);
      check('유리: 몸통 맨 위가 가슴 높이(≤ 0.95), 찰흙은 목 그대로(> 1.1)', n.topGlass <= 0.95 && n.topClay > 1.1, `유리 ${n.topGlass.toFixed(3)} · 찰흙 ${n.topClay.toFixed(3)}`);
      check('실제 렌더: 유리에선 목 높이(y 1.0)에 몸통 없음, 찰흙·털은 있음', n.neckGlass === 0 && n.neckClay > 30 && n.neckFur > 30, `유리 ${n.neckGlass} · 찰흙 ${n.neckClay} · 털 ${n.neckFur}`);
      check('실제 렌더: 유리에서도 가슴(y 0.62)은 그대로', n.chestGlass > 30, `${n.chestGlass}`);
      check('유리 셰이더는 유리일 때만 켜짐', n.glassDefine && !n.clayDefine);
      await c.close();
    }

    console.log('\n[실행 가드] 십이지 모자 무늬: 앞→둘레→뒤가 같은 각도로 이어짐, 양은 무늬 없음, 원숭이 얼굴이 구멍 안쪽으로 안 흘러내림');
    {
      const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } });
      const pg = await c.newPage();
      await pg.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await pg.route(/tailwindcss|cdn\.tailwind/, (r) => r.fulfill({ body: '', contentType: 'application/javascript' }));
      await pg.goto(url + '?test=1');
      await pg.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
      const z = await pg.evaluate(() => {
        const hood = (id) => { const d = ACC_BY_ID['zh_' + id]; ensureAccessoryBuilt(d); let m = null; d.group.traverse((o) => { if (!m && o.isMesh && o.userData.sdf && o.geometry.attributes.aFront) m = o; }); return m; };
        const N = (g) => (g.attributes.aTop ? 4 : 3);
        // 셰이더와 같은 규칙으로 정점의 무늬 색을 읽는다 (둘레 가중치 > 0.5 → polar 칸)
        const colorAt = (m, i) => {
          const g = m.geometry, n = N(g), uv = g.attributes.uv, out = new THREE.Color();
          const side = g.attributes.aSide.getX(i) > 0.5;
          const u = side ? g.attributes.aSideU.getX(i) / n + 2 / n : uv.getX(i) / n + (g.attributes.aFront.getX(i) > 0.5 ? 0 : 1 / n);
          const v = side && g.attributes.aSideV ? g.attributes.aSideV.getX(i) : uv.getY(i);
          // 원본 해상도로 읽는다 (texelAt의 256px 축소본은 가는 줄·곱슬 선이 뭉개짐)
          const img = m.material.map.image, W = img.width, H = img.height;
          if (!img.__px) img.__px = img.getContext('2d').getImageData(0, 0, W, H).data;
          const k = (Math.min(H - 1, Math.floor((1 - Math.min(0.999, Math.max(0.001, v))) * H)) * W + Math.min(W - 1, Math.floor(Math.min(0.999, Math.max(0.001, u)) * W))) * 4;
          return out.setRGB(img.__px[k] / 255, img.__px[k + 1] / 255, img.__px[k + 2] / 255).convertSRGBToLinear();
        };
        const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
        const out = {};
        // 호랑이: 둘레(polar) 정점 — 줄무늬 각도 안쪽이면 검정, 줄 사이 가운데면 주황
        const t = hood('tiger'), g = t.geometry, P = g.attributes.position;
        out.tigerPolar = !!g.attributes.aSideV && /V(\||$)/.test(t.material.customProgramCacheKey());
        let inS = 0, inOk = 0, outS = 0, outOk = 0;
        for (let i = 0; i < P.count; i++) {
          if (g.attributes.aSide.getX(i) < 0.9) continue;
          const x = P.getX(i), y = P.getY(i), zz = P.getZ(i), a = Math.atan2(y, x);
          if (y < 0.02 || zz > 0.0) continue; // 둘레 옆·뒤쪽 (정수리 줄이 뾰족하게 끝나는 앞 모서리 제외)
          const near = TIGER_STRIPE.map((s) => Math.abs(a - s.a) / s.half).reduce((p, q) => Math.min(p, q), 9);
          const dark = lum(colorAt(t, i)) < 0.05;
          if (near < 0.6) { inS++; if (dark) inOk++; } else if (near > 1.6) { outS++; if (!dark) outOk++; }
        }
        out.tiger = { inS, inR: inOk / Math.max(1, inS), outS, outR: outOk / Math.max(1, outS) };
        out.tigerEven = TIGER_STRIPE.length === 11 && TIGER_STRIPE.every((s, k) => Math.abs(s.a + TIGER_STRIPE[10 - k].a - Math.PI) < 1e-9)
          && TIGER_STRIPE.every((s, k) => !k || Math.abs((s.a - TIGER_STRIPE[k - 1].a) - (TIGER_STRIPE[1].a - TIGER_STRIPE[0].a)) < 1e-9);
        // 양: 무늬 없음 (사용자 결정) — 모자 표면 모든 정점의 무늬 색이 바탕 흰색 하나뿐, 뿔·털뭉치·귀는 그대로
        const sh = hood('sheep'), sg = sh.geometry, SP = sg.attributes.position, base = new THREE.Color('#f7f3ea').convertSRGBToLinear();
        let maxDiff = 0;
        for (let i = 0; i < SP.count; i++) { const c = colorAt(sh, i); maxDiff = Math.max(maxDiff, Math.abs(c.r - base.r), Math.abs(c.g - base.g), Math.abs(c.b - base.b)); }
        let parts = 0; ACC_BY_ID.zh_sheep.group.traverse((o) => { if (o.isMesh && o !== sh) parts++; });
        out.sheep = { maxDiff, parts };
        // 원숭이: 얼굴색(살구)이 구멍 안쪽 모서리(r < 0.54)의 앞면 정점에 없음
        const mk = hood('monkey'), mg = mk.geometry, MP = mg.attributes.position, face = new THREE.Color('#f5cf9a').convertSRGBToLinear(), fur = new THREE.Color('#a35e2b').convertSRGBToLinear();
        let lip = 0, lipFace = 0, faceAbove = 0;
        for (let i = 0; i < MP.count; i++) {
          const x = MP.getX(i), y = MP.getY(i), r = Math.hypot(x, y);
          if (mg.attributes.aFront.getX(i) < 0.5 || mg.attributes.aSide.getX(i) > 0.5 || Math.abs(x) > 0.2 || y < 0.3) continue;
          const c = colorAt(mk, i), isFace = Math.abs(c.r - face.r) + Math.abs(c.g - face.g) < Math.abs(c.r - fur.r) + Math.abs(c.g - fur.g);
          if (r < 0.54) { lip++; if (isFace) lipFace++; } else if (r > 0.6 && r < 0.7 && isFace) faceAbove++;
        }
        out.monkey = { lip, lipFace, faceAbove };
        // 용·뱀: 둘레 polar 비늘 (예전 옆 투영 + 정수리 투영의 이음매 없음)
        out.scales = ['dragon', 'snake'].map((id) => { const m = hood(id); return !!m.geometry.attributes.aSideV && !m.geometry.attributes.aTop; });
        // 실감나는 모자 (사용자 요청 2026-12-25): 12종 모두 털·비늘·깃털이 표면에 붙어 있고, 탭 판정과 그림자에서는 빠진다
        out.coat = Object.keys(ZODIAC_DEFS).map((id) => {
          const d = ACC_BY_ID['zh_' + id]; ensureAccessoryBuilt(d); let n = 0, ok = true, tris = 0, far = 0; const m = new THREE.Matrix4(), v = new THREE.Vector3(), kinds = [];
          d.group.updateMatrixWorld(true);
          d.group.traverse((o) => {
            if (!o.isMesh) return;
            tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1);
            if (!o.isInstancedMesh) return;
            kinds.push(o.name); n += o.count; const hits = []; o.raycast(new THREE.Raycaster(new THREE.Vector3(0, 0.8, 3), new THREE.Vector3(0, 0, -1)), hits); if (o.castShadow || hits.length || !o.instanceColor) ok = false;
            if (o.name !== 'zodiac-fur') for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); v.setFromMatrixPosition(m); if (Math.abs(hoodSdf(v.x, v.y, v.z)) > 0.012) far++; }
          });
          return { id, n, ok, tris, far, kinds: kinds.join() };
        });
        ['rat'].forEach((id) => { const d = ACC_BY_ID['zh_' + id]; disposeAccessoryModel(d); out.freed = d.group.children.length === 0; });
        return out;
      });
      check('십이지 12종: 털·비늘·깃털이 있고 그림자·탭 판정에서 빠짐 · 면 20만 개 이하', z.coat.length === 12 && z.coat.every((c) => c.ok && c.n > 300 && c.tris < 200000) && z.freed, JSON.stringify(z.coat));
      check('용·뱀은 겹비늘, 닭은 깃털이 모자 표면에 붙어 있음 (뜬 조각 0)', ['dragon', 'snake', 'rooster'].every((id) => /zodiac-(scale|feather)/.test(z.coat.find((c) => c.id === id).kinds)) && z.coat.every((c) => c.far === 0), JSON.stringify(z.coat.map((c) => [c.id, c.far])));
      check('호랑이 모자: 둘레는 각도(polar) 투영', z.tigerPolar);
      check('호랑이 줄무늬 11개 고른 간격·좌우 대칭', z.tigerEven);
      check('호랑이: 옆·뒤 둘레 줄무늬 자리는 검정 95% 이상, 줄 사이는 주황 95% 이상 (앞→둘레→뒤 같은 각도)',
        z.tiger.inS > 30 && z.tiger.outS > 30 && z.tiger.inR >= 0.95 && z.tiger.outR >= 0.95,
        `줄 ${z.tiger.inS}점 ${(z.tiger.inR * 100).toFixed(0)}% · 사이 ${z.tiger.outS}점 ${(z.tiger.outR * 100).toFixed(0)}%`);
      check('양 모자: 무늬 없음 (표면 전체가 바탕 흰색 하나, 차이 ≤ 0.01)', z.sheep.maxDiff <= 0.01, `최대 차이 ${z.sheep.maxDiff.toFixed(4)}`);
      check('양 모자: 뿔·털뭉치·귀·얼굴 같은 양 모양 요소는 그대로', z.sheep.parts >= 10, `${z.sheep.parts}개`);
      check('원숭이 모자: 얼굴색이 구멍 안쪽 모서리로 안 흘러내림 (얼굴 자체는 있음)', z.monkey.lip > 5 && z.monkey.lipFace === 0 && z.monkey.faceAbove > 0, JSON.stringify(z.monkey));
      check('용·뱀 모자: 비늘이 둘레를 따라 이어짐 (polar, 정수리 투영 없음)', z.scales.every(Boolean));
      await c.close();
    }

    console.log('\n[실행 가드] 손가락 조작: 한 손가락 끌기 = 시점 이동, 두 손가락 = 확대/축소, 두 번 탭 = 처음 시점');
    {
      const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      const pg = await c.newPage();
      await pg.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await pg.route(/tailwindcss|cdn\.tailwind/, (r) => r.fulfill({ body: '', contentType: 'application/javascript' }));
      await pg.goto(url);
      await pg.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
      // the camera glides to its start spot: on a busy machine the touch points were looked up before it arrived
      await pg.waitForFunction(() => { const p = camera.position.toArray().join(), same = p === window.__lastCam; window.__lastCam = p; return same; }, null, { timeout: 30000, polling: 700 });
      const r = await pg.evaluate(() => {
        // 실제 터치 이벤트를 캔버스 컨테이너에 바로 쏜다 (헤드리스 렌더 지연 없이 두 번 탭 간격 유지)
        const el = container;
        const mk = (id, x, y) => new Touch({ identifier: id, target: el, clientX: x, clientY: y });
        let cur = [];
        const fire = (type, changed) => el.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: cur, changedTouches: changed }));
        const down = (id, x, y) => { const t = mk(id, x, y); cur = cur.filter((q) => q.identifier !== id).concat(t); fire('touchstart', [t]); };
        const move = (pts) => { const ch = pts.map(([id, x, y]) => mk(id, x, y)); cur = cur.map((q) => ch.find((t) => t.identifier === q.identifier) || q); fire('touchmove', ch); };
        const up = (id) => { const t = cur.find((q) => q.identifier === id); cur = cur.filter((q) => q.identifier !== id); fire('touchend', [t]); };
        const find = (want) => { for (let y = 120; y < 800; y += 8) for (let x = 12; x < 380; x += 8) { const p = pickPart(x, y); if (want === null ? (!p && document.elementFromPoint(x, y)?.tagName === 'CANVAS') : p === want) return [x, y]; } return null; };
        const out = {};
        const at = { head: find('head'), belly: find('belly'), cheek: find('cheek'), empty: find(null) };
        out.found = Object.entries(at).filter(([, v]) => !v).map(([k]) => k);
        if (out.found.length) return out;
        const line = (id, [x, y], dx, dy, n = 10) => { down(id, x, y); for (let i = 1; i <= n; i++) move([[id, x + dx * i / n, y + dy * i / n]]); };
        // 머리 위에서 한 방향으로 끌기 → 회전
        let th = state.targetTheta; line(0, at.head, 120, 0); out.headOrbit = state.pointerMode === 'orbit' && Math.abs(state.targetTheta - th) > 0.3; up(0);
        // 배 누른 채 끌기 → 회전, 배 누름 해제
        th = state.targetTheta; line(0, at.belly, -120, 0); out.bellyOrbit = state.pointerMode === 'orbit' && !state.bellyHolding && Math.abs(state.targetTheta - th) > 0.3; up(0);
        // 머리 왔다 갔다 문지르기 → 쓰다듬기 유지, 시점 그대로
        th = state.targetTheta; down(0, ...at.head); for (let i = 0; i < 24; i++) move([[0, at.head[0] + (i % 2 ? 22 : -22), at.head[1]]]);
        out.rubPet = state.pointerMode === 'pet' && Math.abs(state.targetTheta - th) < 1e-6; up(0);
        // 볼 탭 → 반응 1번 (터치 뒤 브라우저가 흉내 내는 마우스 이벤트로 두 번 안 남)
        let pokes = 0; const orig = triggerCheekPoke; window.triggerCheekPoke = (...a) => { pokes++; return orig(...a); };
        down(0, ...at.cheek); up(0);
        el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0, clientX: at.cheek[0], clientY: at.cheek[1] }));
        window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 0, clientX: at.cheek[0], clientY: at.cheek[1] }));
        window.triggerCheekPoke = orig; out.cheekOnce = pokes === 1; out.pokes = pokes;
        // 두 손가락 벌리기 → 확대, 한 손가락 남으면 그대로 회전
        const z0 = state.zoomLevel, cx = 195, cy = 420;
        down(0, cx - 40, cy); down(1, cx + 40, cy);
        for (let i = 1; i <= 10; i++) move([[0, cx - 40 - i * 8, cy], [1, cx + 40 + i * 8, cy]]);
        out.pinchIn = state.zoomLevel > z0 + 10; out.z = [z0, state.zoomLevel];
        up(0); th = state.targetTheta;
        for (let i = 1; i <= 8; i++) move([[1, cx + 120 - i * 12, cy]]);
        out.afterPinchOrbit = Math.abs(state.targetTheta - th) > 0.3; up(1);
        const z1 = state.zoomLevel; down(0, cx - 120, cy); down(1, cx + 120, cy);
        for (let i = 1; i <= 10; i++) move([[0, cx - 120 + i * 8, cy], [1, cx + 120 - i * 8, cy]]);
        out.pinchOut = state.zoomLevel < z1 - 10; up(0); up(1);
        // 확대 범위 제한
        // (홀 배경은 보이지 않는 벽이 축소를 벽에서 멈추므로 — 별도 가드 — 범위 자체는 벽 없는 스튜디오에서 확인)
        const bgKeep = BG.mode; setBackground('studio', { silent: true });
        setZoomLevel(9999, false); const hi = state.zoomLevel; setZoomLevel(-9999, false); const lo = state.zoomLevel;
        setBackground(bgKeep, { silent: true }); setZoomLevel(-9999, false); // 원래 배경에서 최대한 축소한 상태로(이전 흐름과 같게)
        out.zoomClamp = hi === ZOOM_MAX && lo === ZOOM_MIN;
        // 각도 제한 (위·아래로 끝까지 끌어도 0.55~2.15)
        down(0, ...at.empty); for (let i = 1; i <= 20; i++) move([[0, at.empty[0], at.empty[1] + i * 40]]); const p1 = state.targetPhi; up(0);
        down(0, ...at.empty); for (let i = 1; i <= 20; i++) move([[0, at.empty[0], at.empty[1] - i * 40]]); const p2 = state.targetPhi; up(0);
        out.phiClamp = p1 >= 0.55 - 1e-9 && p2 <= 2.15 + 1e-9; out.phi = [p1, p2];
        // 두 손가락 함께 위아래로 끌기 → 시선 높이 이동 (확대·각도는 그대로), 발끝~정수리 제한
        setZoomLevel(85, false); state.lookPanY = 0; setZoomLevel(85, false);
        const y0 = state.targetCamY, zp = state.zoomLevel, thp = state.targetTheta, php = state.targetPhi;
        down(0, cx - 60, cy); down(1, cx + 60, cy);
        for (let i = 1; i <= 10; i++) move([[0, cx - 60, cy - i * 15], [1, cx + 60, cy - i * 15]]);
        out.panDown = state.targetCamY < y0 - 0.2 && state.zoomLevel === zp && state.targetTheta === thp && state.targetPhi === php;
        out.pan = [y0, state.targetCamY];
        for (let i = 1; i <= 40; i++) move([[0, cx - 60, cy - 150 - i * 80], [1, cx + 60, cy - 150 - i * 80]]);
        out.panMin = state.targetCamY; up(0); up(1);
        down(0, cx - 60, 200); down(1, cx + 60, 200);
        for (let i = 1; i <= 40; i++) move([[0, cx - 60, 200 + i * 80], [1, cx + 60, 200 + i * 80]]);
        out.panMax = state.targetCamY; up(0); up(1);
        out.panClamp = Math.abs(out.panMin - LOOK_Y_MIN) < 1e-9 && Math.abs(out.panMax - LOOK_Y_MAX) < 1e-9
          && LOOK_Y_MIN <= 0.15 && LOOK_Y_MAX >= 2.3 && LOOK_Y_MAX <= 2.5;
        // 핀치는 시선 높이를 옮기지 않고, 시선 이동 중엔 확대가 안 바뀐다 (처음 움직임으로 하나만)
        state.lookPanY = 0; setZoomLevel(60, false); const pz = state.zoomLevel;
        down(0, cx - 40, cy); down(1, cx + 40, cy);
        for (let i = 1; i <= 10; i++) move([[0, cx - 40 - i * 8, cy - i * 2], [1, cx + 40 + i * 8, cy - i * 2]]);
        out.pinchNoPan = state.lookPanY === 0 && state.zoomLevel > pz + 5; up(0); up(1);
        // 시선 높이를 옮긴 뒤 확대해도 옮긴 만큼 유지
        panLookY(-200); const off = state.lookPanY; setZoomLevel(state.zoomLevel + 5, false);
        out.panKeepsOnZoom = off < -0.1 && Math.abs(state.lookPanY - off) < 1e-9;
        // PC: 오른쪽 버튼 끌기·Shift+휠 (바로 앞 터치 뒤 800ms 가짜 마우스 무시 창은 건너뜀 — 실제 PC엔 터치가 없음)
        lastTouchAt = -1e9;
        state.lookPanY = 0; setZoomLevel(85, false); const m0 = state.targetCamY;
        el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 2, clientX: cx, clientY: cy }));
        window.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, buttons: 2, clientX: cx, clientY: cy - 150 }));
        window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 2, clientX: cx, clientY: cy - 150 }));
        out.rightDrag = state.targetCamY < m0 - 0.1 && state.pointerMode == null;
        const m1 = state.targetCamY;
        el.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, shiftKey: true, deltaY: -300 }));
        out.shiftWheel = state.targetCamY > m1 + 0.05 && state.zoomLevel === 85;
        const cm = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); el.dispatchEvent(cm); out.noMenu = cm.defaultPrevented;
        // 빈 곳 두 번 탭 → 처음 시점 (각도·확대 맞춤 + 시선 높이 원래대로)
        panLookY(-300);
        setZoomLevel(80); state.userZoomed = true; state.targetTheta = 2.0; state.targetPhi = 1.0;
        down(0, ...at.empty); up(0); out.singleKeeps = state.targetTheta === 2.0;
        down(0, ...at.empty); up(0);
        out.dblReset = Math.abs(state.targetTheta - 0.08) < 1e-6 && Math.abs(state.targetPhi - 1.44) < 1e-6 && !state.userZoomed && state.zoomLevel === fitZoomLevel()
          && state.lookPanY === 0;
        return out;
      });
      check('손가락 조작 검사 위치 찾음 (머리·배·볼·빈 곳)', !r.found || r.found.length === 0, (r.found || []).join(','));
      if (!r.found || !r.found.length) {
        check('머리 위에서 한 방향으로 끌면 시점 회전', r.headOrbit);
        check('배를 누른 채 끌면 시점 회전 (배 누름 풀림)', r.bellyOrbit);
        check('머리 문지르기는 쓰다듬기 그대로 (시점 안 돌아감)', r.rubPet);
        check('볼 탭 반응 1번 (터치 뒤 가짜 마우스 이벤트 무시)', r.cheekOnce, `${r.pokes}회`);
        check('두 손가락 벌리면 확대', r.pinchIn, r.z.map((v) => v.toFixed(1)).join('→'));
        check('두 손가락 모으면 축소', r.pinchOut);
        check('핀치 후 남은 한 손가락으로 바로 회전', r.afterPinchOrbit);
        check('확대 범위 1~100 제한 (스튜디오)', r.zoomClamp);
        check('위아래 각도 0.55~2.15 제한', r.phiClamp, r.phi.map((v) => v.toFixed(2)).join(','));
        check('두 손가락 함께 위로 끌면 시선이 아래로 (확대·각도 그대로)', r.panDown, r.pan.map((v) => v.toFixed(2)).join('→'));
        check('시선 높이 발끝~정수리 제한', r.panClamp, `${r.panMin.toFixed(2)}~${r.panMax.toFixed(2)}`);
        check('핀치는 시선 높이를 안 옮김 (확대만)', r.pinchNoPan);
        check('시선 옮긴 뒤 확대해도 옮긴 높이 유지', r.panKeepsOnZoom);
        check('PC 오른쪽 버튼 끌기 = 시선 높이 (회전 안 함)', r.rightDrag);
        check('PC Shift+휠 = 시선 높이 (확대 안 함)', r.shiftWheel);
        check('캔버스 오른쪽 클릭 메뉴 안 뜸', r.noMenu);
        check('빈 곳 한 번 탭은 시점 유지', r.singleKeeps);
        check('빈 곳 두 번 탭 → 처음 시점 (각도·화면 맞춤 확대·시선 높이)', r.dblReset);
      }
      await c.close();
    }

    console.log('\n[실행 가드] 테스트 모드(?test=1): 항상 Lv.99, 진행 저장은 읽지도 쓰지도 않음');
    {
      const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } });
      const pg = await c.newPage();
      await pg.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await pg.route(/tailwindcss|cdn\.tailwind/, (r) => r.fulfill({ body: '', contentType: 'application/javascript' }));
      const ready = () => pg.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
      const KEY = 'chibion-progress-v1';
      const SAVED = JSON.stringify({ format: 'chibion-progress', version: 1, level: 7, affection: 42, unlockedStudio: true, unlockedEmotes: true,
        unlockedAccessories: true, unlockedFur: true, activeThemeId: 'snow', texture: 'clay', background: 'casino', badgeVisible: false, badgeName: '진' });
      await pg.goto(url); await ready();
      await pg.evaluate(([k, v]) => { progressStorageReady = false; localStorage.setItem(k, v); }, [KEY, SAVED]);
      // 들어가기
      await pg.goto(url + '?test=1'); await ready();
      const t = await pg.evaluate((k) => {
        const o = { level: state.level, label: levelLabelEl.textContent.trim(), tag: !!document.getElementById('test-mode-tag'),
          unlocks: LevelPlan.items.every((x) => isOpen(x.kind, x.id)), costumesOpen: COSTUMES.every(costumeUnlocked), lockTags: document.querySelectorAll('.lock-tag').length, theme: state.activeThemeId };
        addAffection(99999, 10, 10); o.afterGain = state.level; o.afterLabel = levelLabelEl.textContent.trim();
        setTexture('brick', { silent: true }); setBackground('studio', { silent: true });
        saveProgress(); window.dispatchEvent(new Event('pagehide'));
        o.raw = localStorage.getItem(k);
        return o;
      }, KEY);
      check('?test=1 → 친밀도 Lv.99 표시', t.level === 99 && t.label === '99', `${t.level} '${t.label}'`);
      check('?test=1 → 감정·소품·질감·컬러·코스튬 전부 해금', t.unlocks && t.costumesOpen && !t.lockTags, String(t.lockTags));
      check("?test=1 → '테스트' 표시", t.tag);
      check('?test=1 → 저장된 진행을 읽지 않음 (저장 컬러 snow 안 씀)', t.theme === 'original', t.theme);
      check('?test=1 → 친밀도를 아무리 올려도 Lv.99 그대로', t.afterGain === 99 && t.afterLabel === '99', `${t.afterGain}`);
      check('?test=1 → 진행 저장(chibion-progress-v1) 한 글자도 안 바뀜', t.raw === SAVED);
      // 나가기: 일반 주소 → 원래 레벨·설정
      await pg.goto(url); await ready();
      const n = await pg.evaluate(() => ({ level: state.level, label: levelLabelEl.textContent.trim(), tag: !!document.getElementById('test-mode-tag'), theme: state.activeThemeId, tex: TEXTURE.mode }));
      check('일반 주소로 다시 열면 원래 Lv.7·컬러·질감 그대로', n.level === 7 && n.label === '7' && n.theme === 'snow' && n.tex === 'clay', JSON.stringify(n));
      check("일반 주소엔 '테스트' 표시 없음", !n.tag);
      // 다시 테스트 모드 + 새로고침
      await pg.goto(url + '?test=1'); await ready(); await pg.reload(); await ready();
      const r2 = await pg.evaluate((k) => ({ level: state.level, raw: localStorage.getItem(k) }), KEY);
      const savedNow = await pg.evaluate((k) => JSON.parse(localStorage.getItem(k)).level, KEY);
      check('?test=1 새로고침해도 Lv.99, 저장 레벨은 7 그대로', r2.level === 99 && savedNow === 7, `${r2.level} / 저장 ${savedNow}`);
      // the test address itself: test mode without ?test=1 too; ?test=0 opens it as a player
      const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
      await pg.route('https://chibion-test.vercel.app/**', (r) => { const f = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname).replace(/\/$/, '/index.html'));
        return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'application/octet-stream' }) : r.fulfill({ status: 404, body: '' }); });
      const host = async (q) => { await pg.goto('https://chibion-test.vercel.app/' + q); await ready(); return pg.evaluate(() => [state.level, TEST_MODE, location.search].join()); };
      const h1 = await host(''), h2 = await host('?test=0');
      await pg.goto('https://chibion-test.vercel.app/pang.html', { waitUntil: 'domcontentloaded' }); const h3 = await pg.evaluate(() => location.pathname + location.search);
      check('테스트 주소는 ?test=1 없이 열어도 항상 Lv.99 (?test=0만 손님 화면)', h1 === '99,true,?test=1' && h2 === '1,false,?test=0' && h3 === '/pang.html?test=1', JSON.stringify([h1, h2, h3]));
      await c.close();
    }

    console.log('\n[실행 가드] 테스트 페이지(?test=1): 질감 2종(젤리·홀로그램) · 유리 원래대로 · 기본 아이콘 · 촉감(찰흙·뽁뽁이) · 원래 시점 조작 · 보이지 않는 벽 · 배경 3종');
    {
      const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } });
      const pg = await c.newPage();
      const glErr = [];
      pg.on('console', (m) => { const t = m.text(); if (/shader|WebGLProgram|THREE\.WebGLProgram/i.test(t)) glErr.push(t.slice(0, 200)); });
      pg.on('pageerror', (e) => glErr.push('pageerror: ' + e.message));
      await pg.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await pg.route(/tailwindcss|cdn\.tailwind/, (r) => r.fulfill({ body: '', contentType: 'application/javascript' }));
      const ready = () => pg.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
      await pg.goto(url + '?test=1'); await ready();
      const t = await pg.evaluate(async () => {
        const o = {};
        const opts = [...document.querySelectorAll('#texture-grid .tex-opt')];
        o.names = opts.map((b) => b.textContent.trim());
        o.lazyHalls = !BG.halls.lotte && !BG.halls.coex; PLAIN_HALLS.casino = PLAIN_HALLS.lotte = PLAIN_HALLS.coex = true;
        o.gone = !TEX_MODES.ink && !TEX_MODES.ghibli && !TEX_MODES.pearl && STYLE_TEX.length === 2;
        const clayBtn = document.querySelector('#texture-grid [data-tex="clay"]');
        o.gridBadge = !!clayBtn.querySelector('.text-2xl').textContent.trim(); // the drawn portrait gave way to one icon per tile (locks, unlock order)
        setTexture('clay', { silent: true });
        o.topBadge = !!furBtnEl.querySelector('svg.lk-icon') && !/🧱/.test(furBtnEl.textContent);
        // 화면: 치비언 몸 영역을 작게 읽어 질감마다 비교
        const grab = () => {
          state.turntableActive = false; renderer.render(scene, camera);
          const cv = document.createElement('canvas'); cv.width = 48; cv.height = 64;
          const r = renderer.domElement, x = cv.getContext('2d');
          x.drawImage(r, r.width * 0.2, r.height * 0.2, r.width * 0.6, r.height * 0.5, 0, 0, 48, 64);
          return x.getImageData(0, 0, 48, 64).data;
        };
        const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
        // 숨쉬기·깜빡임 등 시간에 따라 움직이는 것을 멈춰 질감 차이만 비교한다
        const gd = clock.getDelta.bind(clock); clock.getDelta = () => 0;
        await frames(3); o.noise = (() => { const a = grab(), b = grab(); let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]); return d; })();
        const pedestalMats = []; pedestalGroup.traverse((q) => { if (q.isMesh) [].concat(q.material).forEach((m) => pedestalMats.push(m)); });
        await frames(3); const base = grab();
        o.diff = {}; o.pedestalClean = true; o.bodyStyled = {};
        for (const id of ['jelly', 'holo']) {
          o.picked = (o.picked || 0) + (opts.some((b) => b.dataset.tex === id) ? 1 : 0);
          document.querySelector(`#texture-grid [data-tex="${id}"]`).click();
          STYLE.checkAt = 0; await frames(4);
          const px = grab(); let d = 0; for (let i = 0; i < px.length; i += 4) d += Math.abs(px[i] - base[i]) + Math.abs(px[i + 1] - base[i + 1]) + Math.abs(px[i + 2] - base[i + 2]);
          o.diff[id] = Math.round(d / (px.length / 4));
          o.bodyStyled[id] = TEXTURE.mode === id && matTorso.defines && matTorso.defines.CHIBI_STYLE === TEX_MODES[id].style;
          if (pedestalMats.some((m) => (m.defines && m.defines.CHIBI_STYLE) || m.userData.styleId)) o.pedestalClean = false;
        }
        document.querySelector('#texture-grid [data-tex="clay"]').click(); STYLE.checkAt = 0; await frames(4);
        o.backClean = !(matTorso.defines && matTorso.defines.CHIBI_STYLE) && !matTorso.transparent;
        const back = grab(); let d2 = 0; for (let i = 0; i < back.length; i += 4) d2 += Math.abs(back[i] - base[i]) + Math.abs(back[i + 1] - base[i + 1]) + Math.abs(back[i + 2] - base[i + 2]);
        o.backDiff = Math.round(d2 / (back.length / 4));
        clock.getDelta = gd;
        return o;
      });
      check("질감 칸에 '젤리'·'홀로그램' (수묵화·지브리·자개 삭제)", ['젤리', '홀로그램'].every((n) => t.names.some((x) => x.includes(n))) && t.picked === 2
        && !t.names.some((x) => /수묵화|지브리|자개/.test(x)) && t.gone, t.names.join(','));
      check("'기본' 질감에 아이콘이 보임 (선택창 · 상단 버튼)", t.gridBadge && t.topBadge);
      check('질감 2종 각각 기본과 확연히 다르게 그려짐 (평균 색 차 > 18)', Object.values(t.diff).every((v) => v > 18), JSON.stringify(t.diff));
      check('질감 2종 선택 시 몸 재질에 해당 화풍 적용', Object.values(t.bodyStyled).every(Boolean), JSON.stringify(t.bodyStyled));
      check('단상(받침대)은 어떤 질감에서도 그대로', t.pedestalClean);
      check("'기본'으로 돌아오면 화풍 해제 (화면도 원래대로)", t.backClean && t.backDiff < 3, `${t.backDiff} (정지 화면 잡음 ${t.noise})`);
      check('화풍 셰이더 컴파일 오류 없음', glErr.length === 0, glErr.slice(0, 2).join(' | '));

      // 유리 = 젤리·자개 추가 전 그대로(사용자 요청 2026-12-14: 롤백). 화풍을 거쳐도 유리·기본 재질 값이 바뀌지 않는다.
      const gl = await pg.evaluate(async () => {
        const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
        const gd = clock.getDelta.bind(clock); clock.getDelta = () => 0; state.turntableActive = false;
        const grab = () => { renderer.render(scene, camera); const cv = document.createElement('canvas'); cv.width = 64; cv.height = 96;
          const r = renderer.domElement; cv.getContext('2d').drawImage(r, r.width * 0.2, r.height * 0.15, r.width * 0.6, r.height * 0.6, 0, 0, 64, 96);
          return cv.getContext('2d').getImageData(0, 0, 64, 96).data; };
        const diff = (a, b) => { let d = 0; for (let i = 0; i < a.length; i += 4) d += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); return d / (a.length / 4); };
        const snap = (m) => JSON.stringify([m.transparent, m.roughness, m.metalness, m.envMapIntensity, Object.keys(m.defines || {}).filter((k) => /CHIBI/.test(k)).sort()]);
        setTexture('clay', { silent: true }); await frames(3);
        const clay0 = grab(), clayMat = snap(matTorso);
        setTexture('glass', { silent: true }); await frames(3);
        const glass0 = grab(), glassMat = snap(matTorso);
        const o = { dark: 'CHIBI_GLASS' in matTorso.defines && !('CHIBI_GLASS_CLEAR' in matTorso.defines), noClearCode: !/CHIBI_GLASS_CLEAR/.test(document.documentElement.innerHTML) };
        // 유리 → 젤리 → 유리 → 홀로그램 → 기본 → 젤리 → 기본 → 유리
        for (const id of ['jelly', 'glass', 'holo', 'clay', 'jelly', 'clay']) { setTexture(id, { silent: true }); STYLE.checkAt = 0; await frames(3); }
        o.clayMat = snap(matTorso) === clayMat; o.clayDiff = +diff(grab(), clay0).toFixed(2);
        setTexture('glass', { silent: true }); await frames(3);
        o.glassMat = snap(matTorso) === glassMat; o.glassDiff = +diff(grab(), glass0).toFixed(2);
        setTexture('clay', { silent: true }); await frames(2);
        clock.getDelta = gd;
        return o;
      });
      check('유리 = 진한 유리 원래대로 (맑은 유리 코드 없음)', gl.dark && gl.noClearCode, JSON.stringify(gl));
      check('젤리·홀로그램을 거쳐도 기본·유리 모습 그대로 (재질 값 같음, 화면 차 < 1)', gl.clayMat && gl.glassMat && gl.clayDiff < 1 && gl.glassDiff < 1, JSON.stringify(gl));

      // 젤리는 컬러 스튜디오 색을 따른다(사용자 보고 2026-12-14: 고정 호박색이라 테마가 안 먹었음)
      const jc = await pg.evaluate(async () => {
        const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
        const gd = clock.getDelta.bind(clock); clock.getDelta = () => 0; state.turntableActive = false;
        const ringColor = () => { renderer.render(scene, camera); 
          // 칩 링 오른쪽 칸 자리 주변 평균 색
          maneRing.updateWorldMatrix(true, false); const w = new THREE.Vector3(0, 0, 0); maneRing.getWorldPosition(w);
          const r = renderer.domElement, p2 = w.clone().add(new THREE.Vector3(0.68, 0, 0.1)).project(camera);
          const cv = document.createElement('canvas'); cv.width = 1; cv.height = 1; const x = cv.getContext('2d');
          const px = (p2.x + 1) / 2 * r.width, py = (1 - p2.y) / 2 * r.height;
          x.drawImage(r, px - 12, py - 12, 24, 24, 0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data.slice(0, 3)]; };
        setTexture('jelly', { silent: true }); STYLE.checkAt = 0;
        applyColorTheme('original', true); await frames(3); const a = ringColor();
        applyColorTheme('cobalt', true); await frames(3); const b = ringColor();
        applyColorTheme('clover', true); await frames(3); const c = ringColor();
        applyColorTheme('original', true); setTexture('clay', { silent: true }); await frames(2);
        clock.getDelta = gd;
        return { a, b, c };
      });
      check('젤리: 컬러 스튜디오 테마 색이 칩 링에 반영 (오리지널 → 코발트는 파랑↑, 클로버는 초록↑)',
        jc.b[2] - jc.b[0] > (jc.a[2] - jc.a[0]) + 40 && jc.c[1] - jc.c[0] > (jc.a[1] - jc.a[0]) + 30, JSON.stringify(jc));

      // 젤리·홀로그램은 치비언의 몸에만(사용자 결정 2026-12-23): 코스튬·소품·바닥 소품은 기본 질감일 때와 같은 재질 값을 유지한다.
      // 예전엔 옷·소품까지 같은 화풍으로 칠했다. 젤리에서 입은 것은 몸을 따라 출렁이기만 한다(CHIBI_WOBBLE, 없으면 몸이 옷을 뚫는다).
      const hv = await pg.evaluate(async () => {
        const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
        const res = {};
        const shown = (q) => { for (let p = q; p; p = p.parent) if (!p.visible) return false; return true; };
        const snap = (m) => JSON.stringify([m.transparent, m.opacity, m.depthWrite, m.roughness, m.metalness, m.envMapIntensity, m.color && m.color.getHex(), m.map && m.map.uuid]);
        const scan = () => { const own = new Map(), body = new Set(), floor = new Set(), figure = [];
          styleRoots().forEach((root) => root.traverse((q) => {
            if (!q.isMesh || !shown(q) || q.userData.isFurShell || q.userData.isBrick || q.userData.isBubble) return;
            let fig = false; for (let p = q; p; p = p.parent) if (p.userData.notBody) fig = true;
            [].concat(q.material).forEach((m) => { if (!m || m === HIDDEN_MAT || m.visible === false) return;
              if (fig) figure.push(m); else if (FUR_SKIN.has(m) || !isAccessoryOrProp(q)) body.add(m); else { own.set(m, snap(m)); if (root === cosFloor) floor.add(m); } });
          }));
          return { own, body, floor, figure }; };
        const strip = () => { setCostume(null); Object.keys(accEquipped).forEach((sl) => { if (accEquipped[sl]) equipAccessory(accEquipped[sl]); }); };
        const cases = { t_soccer: [], songpyeon: ['glasses'], t_kpop: [], ref_pan: [], none: ['hat', 'sunglasses', 'scarf', 'hammer'], mask: ['pk_guanyu'] };
        for (const [cos, acc] of Object.entries(cases)) {
          strip(); setTexture('clay', { silent: true }); acc.forEach((id) => equipAccessory(id)); if (COSTUMES.some((d) => d.id === cos)) setCostume(cos);
          await frames(6);
          const before = scan();
          for (const [tex, id] of [['jelly', 1], ['holo', 3]]) {
            setTexture(tex, { silent: true }); STYLE.checkAt = 0; await frames(4);
            const now = scan(), r = { own: now.own.size, painted: 0, changed: 0, still: 0, bodyMiss: 0, figurePainted: 0 };
            now.own.forEach((v, m) => { const d = m.defines || {};
              if ('CHIBI_STYLE' in d) r.painted++;
              if (before.own.has(m) && before.own.get(m) !== v) r.changed++;
              if (m.isMeshStandardMaterial && !now.floor.has(m) && !STYLE_SKIP.has(m) && ('CHIBI_WOBBLE' in d) !== (id === 1)) r.still++; });
            now.body.forEach((m) => { if (styleable({ userData: {} }, m) && (m.defines || {}).CHIBI_STYLE !== id) r.bodyMiss++; });
            r.figure = now.figure.length; now.figure.forEach((m) => { if ('CHIBI_STYLE' in (m.defines || {})) r.figurePainted++; });
            res[`${cos}/${tex}`] = r;
          }
          setTexture('clay', { silent: true }); await frames(2);
          const back = scan(); let left = 0;
          back.own.forEach((v, m) => { if (['CHIBI_STYLE', 'CHIBI_WOBBLE'].some((k) => k in (m.defines || {})) || (before.own.has(m) && before.own.get(m) !== v)) left++; });
          res[`${cos}/jelly`].left = left; res[`${cos}/jelly`].figureBack = before.figure.length === back.figure.length && before.figure.every((m, i) => m === back.figure[i]);
        }
        strip();
        return res;
      });
      check('젤리·홀로그램: 코스튬·소품·가면은 원래 재질 그대로, 몸(맨손 포함)만 화풍 적용', Object.values(hv).every((r) => r.own > 0 && !r.painted && !r.changed && !r.bodyMiss), JSON.stringify(hv));
      check('젤리: 입은 것은 몸과 같이 출렁임(홀로그램은 아님), 기본으로 돌아오면 흔적 없음', Object.values(hv).every((r) => !r.still && !r.left && r.figureBack !== false), JSON.stringify(hv));
      check('피터팬의 요정은 몸이 아니므로 젤리·홀로그램에서도 원래 재질', hv['ref_pan/jelly'].figure > 0 && !hv['ref_pan/jelly'].figurePainted && !hv['ref_pan/holo'].figurePainted, JSON.stringify([hv['ref_pan/jelly'], hv['ref_pan/holo']]));

      // 시점 자유 이동은 롤백(사용자 요청 2026-12-14): 테스트 페이지도 원래 조작 — 두 손가락 벌리기 = 확대,
      // 두 손가락 위아래 = 시선 높이(발끝 ~ 정수리 2.45), 한 손가락 = 탭·회전. 옆 이동·천장까지 시선 없음.
      const fl = await pg.evaluate(async () => {
        const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
        const o = { noFree: typeof panLook === 'undefined' && !('lookPanX' in state) };
        resetView(); await frames(2);
        panLookY(5000); o.up = state.targetCamY;
        panLookY(-5000); o.down = state.targetCamY;
        resetView(); await frames(2);
        o.reset = state.lookPanY === 0;
        return o;
      });
      check('테스트 페이지: 시점 자유 이동 없음 (옆 이동 X, 시선 높이는 발끝 ~ 정수리 2.45)', fl.noFree && fl.up <= 2.4501 && fl.up > 2.3 && fl.down <= 0.1 && fl.reset, JSON.stringify(fl));
      // 진짜 손가락: 두 손가락 벌리기 = 확대, 함께 옆으로 끌기 = 아무 이동 없음(시선 중심은 치비언에 그대로)
      const cdp = await c.newCDPSession(pg);
      const touch = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
      await pg.evaluate(() => { resetView(); state.camRadius = state.targetRadius; });
      const z0 = await pg.evaluate(() => state.zoomLevel);
      await touch('touchStart', [[150, 420], [240, 420]]);
      for (let i = 1; i <= 8; i++) await touch('touchMove', [[150 - i * 10, 420], [240 + i * 10, 420]]);
      await touch('touchEnd', []);
      const z1 = await pg.evaluate(() => state.zoomLevel);
      await touch('touchStart', [[150, 420], [240, 420]]);
      for (let i = 1; i <= 8; i++) await touch('touchMove', [[150 + i * 15, 420], [240 + i * 15, 420]]);
      await touch('touchEnd', []);
      await pg.waitForTimeout(400);
      const look = await pg.evaluate(() => { const d = new THREE.Vector3(); camera.getWorldDirection(d); const p = camera.position;
        const t = -(p.x * d.x + p.z * d.z) / Math.max(1e-6, d.x * d.x + d.z * d.z); return Math.hypot(p.x + d.x * t, p.z + d.z * t); });
      check('테스트 페이지: 두 손가락 벌리기 = 확대, 옆으로 끌어도 시선 중심은 치비언 그대로', z1 > z0 && look < 0.01, `확대 ${z0}→${z1}, 시선 중심 거리 ${look.toFixed(4)}`);
      await pg.evaluate(() => resetView());

      // 홀로그램도 컬러 스튜디오 적용(사용자 결정 2026-12-14): 칩 링이 테마 색조로 빛나고, 어느 테마든 줄무늬(칸)가 보인다.
      // 예전엔 빨강만 붉은 빛·나머지는 하늘색이라 코발트 등에서 바탕과 칸이 같은 색이 돼 줄무늬가 사라졌다.
      const hc = await pg.evaluate(async () => {
        const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
        const gd = clock.getDelta.bind(clock); clock.getDelta = () => 0; state.turntableActive = false;
        // 스튜디오·홀로그램을 먼저 켜고 카메라를 맞춘다. 홀(DRAGON 등)은 보이지 않는 벽이 카메라 거리를 줄이므로, 홀에서 맞춘 뒤 스튜디오로
        // 바꾸면 카메라가 재는 도중에 뒤로 물러나 점 위치가 어긋났다(2026-12-14: 줄무늬 화면과 단색 화면이 다른 시점에서 찍혀 값이 흔들림).
        const bg0 = BG.mode; setBackground('studio', { silent: true });
        setTexture('holo', { silent: true });
        const snap = () => { state.camRadius = state.targetRadius; state.camTheta = state.targetTheta; state.camPhi = state.targetPhi; state.camTargetY = state.targetCamY; };
        resetView(); snap(); await frames(3); snap(); await frames(2);
        const camAt = camera.position.clone();
        // 재는 점: 칩 링 앞면 띠 가운데(링 좌표, 머리 기울기와 무관). 카메라에서 처음 맞는 면이 칩 링인 점만(귀·소품에 가린 점 제외).
        const pts = []; { renderer.render(scene, camera); const rc = new THREE.Raycaster(); const meshes = []; scene.traverseVisible((q) => { if (q.isMesh && !q.isInstancedMesh) meshes.push(q); });
          for (let k = 0; k <= 96; k++) { const a = (k < 49 ? -0.33 + 0.55 * k / 48 : 1.33 - 0.55 * (k - 49) / 47) * Math.PI;
            const wp = maneRing.localToWorld(new THREE.Vector3(0.68 * Math.cos(a), 0.68 * Math.sin(a), 0.23)); const p2 = wp.clone().project(camera);
            rc.setFromCamera({ x: p2.x, y: p2.y }, camera); const h = rc.intersectObjects(meshes, false)[0];
            if (h && h.object === maneRing && h.point.distanceTo(wp) < 0.06) pts.push(p2); } }
        const ring = () => { renderer.render(scene, camera);
          maneRing.updateWorldMatrix(true, false); const w = new THREE.Vector3(); maneRing.getWorldPosition(w);
          const r = renderer.domElement, cv = document.createElement('canvas'); cv.width = 1; cv.height = 1; const x = cv.getContext('2d');
          const out = [];
          for (const p2 of pts) {
            const px = (p2.x + 1) / 2 * r.width, py = (1 - p2.y) / 2 * r.height;
            x.clearRect(0, 0, 1, 1); x.drawImage(r, px - 3, py - 3, 6, 6, 0, 0, 1, 1); out.push([...x.getImageData(0, 0, 1, 1).data.slice(0, 3)]); }
          const mean = [0, 1, 2].map((i) => Math.round(out.reduce((s, p) => s + p[i], 0) / out.length));
          return { out, mean }; };
        const o = { con: {}, mean: {} };
        // 줄무늬 대비 = 같은 자세·같은 순간에 링을 바탕색 한 가지로 칠한 화면과 점마다 비교한 색 차의 상위 20% 값(줄무늬 칸 자리).
        // 홀로그램은 비치므로 링 뒤(귀·갈기·배경)가 섞이지만 두 화면에서 같아 상쇄된다. 예전 '둘레에서 가장 다른 두 점' 방식은
        // 귀·반사점 한두 점이 값을 좌우해 실행마다 -35~160으로 흔들렸다(2026-12-14). 수정 전 코드(테마 무시 하늘색)는 이 방식으로 0.
        for (const t of COLOR_THEMES) { applyColorTheme(t.id, true); await frames(3); const v = ring();
          const map = matManeRing.map, cv = document.createElement('canvas'); cv.width = 4; cv.height = 4;
          const cx = cv.getContext('2d'); cx.fillStyle = t.baseHex; cx.fillRect(0, 0, 4, 4);
          matManeRing.map = new THREE.CanvasTexture(cv); matManeRing.map.encoding = map.encoding; matManeRing.needsUpdate = true; await frames(2);
          const flat = ring(); matManeRing.map.dispose(); matManeRing.map = map; matManeRing.needsUpdate = true;
          const dif = v.out.map((p, i) => Math.abs(p[0] - flat.out[i][0]) + Math.abs(p[1] - flat.out[i][1]) + Math.abs(p[2] - flat.out[i][2])).sort((m, n) => m - n);
          o.con[t.id] = dif.length >= 40 ? dif[Math.round((dif.length - 1) * 0.8)] : -1; o.n = dif.length; o.mean[t.id] = v.mean; }
        o.camMoved = +camera.position.distanceTo(camAt).toFixed(4);
        applyColorTheme('original', true); setTexture('clay', { silent: true }); setBackground(bg0, { silent: true }); await frames(2);
        clock.getDelta = gd;
        return o;
      });
      check('홀로그램: 컬러 스튜디오 8테마 모두 칩 링 줄무늬가 보임 (같은 자리 단색 링과 색 차 ≥ 40, 재는 동안 카메라 고정)', Object.values(hc.con).every((v) => v >= 40) && hc.camMoved < 0.001, JSON.stringify(hc.con) + ` 점 ${hc.n}개 · 카메라 이동 ${hc.camMoved}`);
      // 테마끼리 비교: 오리지널은 주황빛, 클로버는 초록이 가장 큼, 코발트는 클로버보다 파랑 쪽(예전엔 하늘색으로 똑같았다)
      check('홀로그램: 컬러 스튜디오 색이 반영됨 (오리지널 주황빛 · 클로버 초록빛 · 코발트는 클로버보다 파란빛)',
        hc.mean.original[0] > hc.mean.original[2] + 30 && hc.mean.clover[1] > hc.mean.clover[0] && hc.mean.clover[1] > hc.mean.clover[2]
        && (hc.mean.cobalt[2] - hc.mean.cobalt[1]) - (hc.mean.clover[2] - hc.mean.clover[1]) > 30, JSON.stringify(hc.mean));

      // 보이지 않는 벽: 어느 홀에서든 위로 넘기거나(위에서 내려다보기) 끝까지 축소해도 카메라는 바닥·벽·천장 안
      const wall = await pg.evaluate(async () => {
        const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
        const st = clock.getDelta.bind(clock); clock.getDelta = () => 0.1; // the camera settles in a few frames
        const res = {};
        for (const bgId of ['casino', 'lotte', 'coex', 'studio']) {
          setBackground(bgId, { silent: true }); resetView(); await frames(30);
          const ceil = CASINO_FLOOR_Y + (HALL_BOUNDS[bgId] ? HALL_BOUNDS[bgId].ceil : 99);
          let worst = { up: -99, side: -99, low: 99 };
          const poses = [[0.08, 0.15, 1], [1.2, 0.3, 1], [0.08, 1.44, 1], [2.0, 1.44, 1], [0.08, 2.6, 1]];
          for (const [th, ph, lvl] of poses) {
            state.targetTheta = th; state.targetPhi = ph; setZoomLevel(lvl, false);
            await frames(40);
            worst.up = Math.max(worst.up, camera.position.y - ceil);
            worst.side = Math.max(worst.side, Math.hypot(camera.position.x, camera.position.z) - CASINO_R);
            worst.low = Math.min(worst.low, camera.position.y - CASINO_FLOOR_Y);
            resetView(); await frames(10);
          }
          // 위에서 내려다볼 때 천장이 치비언을 가리지 않음: 카메라 → 치비언 사이에 홀 메시 없음
          state.targetPhi = 0.15; setZoomLevel(1, false); await frames(40);
          let blocked = false;
          if (BG.halls[bgId]) {
            const rc = new THREE.Raycaster(); const head = new THREE.Vector3(0, 1.6, 0);
            rc.set(camera.position, head.clone().sub(camera.position).normalize()); rc.far = camera.position.distanceTo(head);
            const saved = []; BG.halls[bgId].traverse((q) => { if (q.isMesh && q.raycast !== THREE.Mesh.prototype.raycast) { saved.push([q, q.raycast]); delete q.raycast; } });
            // 그려지는 면에 맞을 때만 가림: 앞면 재질은 카메라를 향한 면, 뒷면 재질(벽)은 반대쪽 면, 양면은 언제나
            blocked = rc.intersectObject(BG.halls[bgId], true).some((h) => {
              if (!h.face) return false; for (let p = h.object; p; p = p.parent) if (!p.visible) return false;
              const side = [].concat(h.object.material)[0].side, facing = h.face.normal.clone().transformDirection(h.object.matrixWorld).dot(rc.ray.direction);
              return side === THREE.DoubleSide || (side === THREE.FrontSide ? facing < 0 : facing > 0);
            });
            saved.forEach(([q, f]) => { q.raycast = f; });
          }
          res[bgId] = { up: +worst.up.toFixed(2), side: +worst.side.toFixed(2), low: +worst.low.toFixed(2), blocked };
          resetView(); await frames(10);
        }
        clock.getDelta = st; setBackground('casino', { silent: true }); resetView();
        return res;
      });
      check('보이지 않는 벽: 홀마다 카메라가 천장 아래 · 벽 안 · 바닥 위 (스튜디오는 바닥 위)',
        ['casino', 'lotte', 'coex'].every((k) => wall[k].up < 0 && wall[k].side < 0 && wall[k].low > 0) && wall.studio.low > 0, JSON.stringify(wall));
      check('위로 넘겨 내려다봐도 천장이 치비언을 가리지 않음', Object.values(wall).every((w) => !w.blocked), JSON.stringify(wall));

      // 🎯 시점 원상복귀 = 처음 시점(각도·확대·시선 이동 전부)
      const rv = await pg.evaluate(async () => {
        const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
        const st = clock.getDelta.bind(clock); clock.getDelta = () => 0.1; // the camera settles in a few frames
        resetView(); await frames(20);
        const home = [camera.position.x, camera.position.y, camera.position.z].map((v) => +v.toFixed(3));
        state.targetTheta = 1.3; state.targetPhi = 0.9; setZoomLevel(20, false); state.userZoomed = true;
        panLookY(400); await frames(40);
        document.getElementById('btn-reset-view').click(); await frames(80);
        const back = [camera.position.x, camera.position.y, camera.position.z].map((v) => +v.toFixed(3));
        clock.getDelta = st;
        // 다음 검사(같은 화면 자리를 두 번 탭)를 위해 카메라를 목표 시점에 바로 맞춰 둔다
        state.camTheta = state.targetTheta; state.camPhi = state.targetPhi; state.camRadius = state.targetRadius;
        state.camTargetY = state.targetCamY; await frames(2);
        return { home, back, pan: [state.lookPanY] };
      });
      check('🎯 시점 원상복귀 → 처음 시점과 같은 카메라 위치 (옮긴 시선 높이까지 0)',
        rv.pan.every((v) => v === 0) && rv.home.every((v, i) => Math.abs(v - rv.back[i]) < 0.02), JSON.stringify(rv));

      // 배경 선택창: DRAGON · LOTTE · COEX · STUDIO. 홀은 처음 고를 때 만들고, AR에서는 전부 숨김.
      const bg = await pg.evaluate(async () => {
        const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
        const o = {};
        document.getElementById('btn-bg').click();
        const panel = document.getElementById('bg-panel');
        o.panel = !panel.classList.contains('panel-hidden');
        o.names = [...panel.querySelectorAll('.bg-opt')].map((b) => b.textContent.replace(/\s+/g, ' ').trim());
        const meshCount = (g) => { let n = 0; g.traverse((q) => { if (q.isMesh) n += q.isInstancedMesh ? q.count : 1; }); return n; }; // instanced pieces count too
        o.halls = {};
        for (const id of ['lotte', 'coex', 'casino', 'studio']) {
          document.getElementById('btn-bg').click();
          document.querySelector(`#bg-panel [data-bg="${id}"]`).click();
          if (id !== 'studio') { PLAIN_HALLS[id] = true; if (BG.halls[id] && BG.halls[id].userData.ready) dropWorld(id); } // a tap asks for the pictures again; this block looks at the halls without them
          await frames(3);
          o.halls[id] = { mode: BG.mode, closed: panel.classList.contains('panel-hidden'),
            vis: Object.keys(BG.halls).filter((k) => BG.halls[k].visible).join(','), meshes: BG.halls[id] ? meshCount(BG.halls[id]) : 0 };
        }
        let tappable = false;
        Object.values(BG.halls).forEach((g) => g.traverse((q) => { if (q.isMesh) { const hits = []; q.raycast(new THREE.Raycaster(), hits); if (hits.length) tappable = true; } }));
        o.tappable = tappable;
        setBackground('coex', { silent: true }); await frames(2);
        const keep = AR.mode; AR.mode = 'camera'; updateBackground();
        o.arHidden = Object.values(BG.halls).every((g) => !g.visible);
        AR.mode = keep; updateBackground(); o.back = BG.halls.coex.visible;
        setBackground('casino', { silent: true });
        return o;
      });
      check("배경 버튼 → 선택창 'DRAGON'·'LOTTE'·'COEX'·'STUDIO' (이름 모두 대문자 영문)", bg.panel && ['DRAGON', 'LOTTE', 'COEX', 'STUDIO'].every((n) => bg.names.some((x) => x.includes(n))), bg.names.join(','));
      check('Lotte·Coex 홀은 고르기 전엔 만들지 않음(첫 로딩 그대로)', t.lazyHalls);
      check('고른 홀 하나만 보임 · 스튜디오는 홀 없음 · 고르면 창 닫힘',
        bg.halls.lotte.vis === 'lotte' && bg.halls.coex.vis === 'coex' && bg.halls.casino.vis === 'casino' && bg.halls.studio.vis === ''
        && Object.values(bg.halls).every((h) => h.closed), JSON.stringify(bg.halls));
      check('Lotte·Coex 홀을 Dragon만큼 자세히 모델링 (조각 > 150)', bg.halls.lotte.meshes > 150 && bg.halls.coex.meshes > 150, `${bg.halls.lotte.meshes} / ${bg.halls.coex.meshes} (Dragon ${bg.halls.casino.meshes})`);
      check('배경 홀은 탭·레이캐스트에 안 걸림', !bg.tappable);
      check('AR에서는 모든 홀 숨김, 나오면 다시 보임', bg.arHidden && bg.back);

      // 촉감 → 찰흙 / 뽁뽁이
      await pg.evaluate(() => { setCostume('dealer'); equipAccessory(ACCESSORIES.find((a) => a.slot === 'head').id); });
      await pg.waitForTimeout(300);
      const u = await pg.evaluate(() => {
        const o = {}; const btn = document.getElementById('btn-clay');
        o.label = btn.textContent.replace(/\s+/g, ' ').trim();
        btn.click(); o.panel = !document.getElementById('touch-panel').classList.contains('panel-hidden');
        document.querySelector('#touch-panel [data-touch="clay"]').click();
        o.clay = state.clayMode; o.panelClosed = document.getElementById('touch-panel').classList.contains('panel-hidden');
        btn.click(); o.clayOff = !state.clayMode;
        const shown = (q) => { for (let p = q; p; p = p.parent) if (!p.visible) return false; return true; };
        const worn = () => [...COS_CONTAINERS, accHeadGroup].map((g) => { let n = 0; g.traverse((q) => { if (q.isMesh && shown(q)) n++; }); return n; });
        o.wornBefore = worn();
        btn.click(); document.querySelector('#touch-panel [data-touch="bubble"]').click();
        o.bubble = BUBBLE.on && document.documentElement.classList.contains('bubble-mode');
        o.wornIn = worn(); o.total = BUBBLE.total; o.costume = state.costumeId || null;
        // 빈자리(사용자 요청 2026-12-14 '빈 자리에 더'): 피부 표면 점에서 가장 가까운 방울 중심까지 거리
        o.gap = (() => {
          characterRoot.updateMatrixWorld(true);
          const C = [], v = new THREE.Vector3(), h = 0.1, grid = new Map(), key = (x, y, z) => Math.floor(x / h) + ',' + Math.floor(y / h) + ',' + Math.floor(z / h);
          BUBBLE.sets.forEach((s) => { for (let i = 0; i < s.count; i++) { v.set(s.p[i * 3], s.p[i * 3 + 1], s.p[i * 3 + 2]).applyMatrix4(s.mesh.matrixWorld); const k = key(v.x, v.y, v.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(C.length / 3); C.push(v.x, v.y, v.z); } });
          let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
          const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), E = new THREE.Vector3(), pts = [], nrm = [], gaps = [];
          const skins = textureTargets().filter((m) => shownInChain(m) && m.geometry.attributes.position);
          skins.forEach((mesh) => {
            const g = mesh.geometry, pos = g.attributes.position, idx = g.index ? g.index.array : null, tn = idx ? idx.length / 3 : pos.count / 3, vi = (t, j) => (idx ? idx[t * 3 + j] : t * 3 + j);
            const cum = []; let area = 0;
            for (let t = 0; t < tn; t++) { A.fromBufferAttribute(pos, vi(t, 0)).applyMatrix4(mesh.matrixWorld); B.fromBufferAttribute(pos, vi(t, 1)).applyMatrix4(mesh.matrixWorld); D.fromBufferAttribute(pos, vi(t, 2)).applyMatrix4(mesh.matrixWorld); area += B.sub(A).cross(D.sub(A)).length() / 2; cum.push(area); }
            for (let k = 0, m = Math.ceil(area / 0.0004); k < m; k++) {
              const rr = rnd() * area; let lo = 0, hi = tn - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < rr) lo = mid + 1; else hi = mid; }
              let a = rnd(), b = rnd(); if (a + b > 1) { a = 1 - a; b = 1 - b; }
              A.fromBufferAttribute(pos, vi(lo, 0)); B.fromBufferAttribute(pos, vi(lo, 1)); D.fromBufferAttribute(pos, vi(lo, 2));
              E.copy(B).sub(A).cross(D.clone().sub(A)).transformDirection(mesh.matrixWorld); nrm.push(E.x, E.y, E.z);
              A.multiplyScalar(1 - a - b).addScaledVector(B, a).addScaledVector(D, b).applyMatrix4(mesh.matrixWorld);
              const bx = Math.floor(A.x / h), by = Math.floor(A.y / h), bz = Math.floor(A.z / h); let bd = 1;
              for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) { const l = grid.get((bx + x) + ',' + (by + y) + ',' + (bz + z)); if (l) for (const j of l) bd = Math.min(bd, Math.hypot(C[j * 3] - A.x, C[j * 3 + 1] - A.y, C[j * 3 + 2] - A.z)); }
              pts.push(A.x, A.y, A.z); gaps.push(bd);
            }
          });
          // skin buried inside another part has no bubbles since 12-26 (nobody could press them)
          const seen = skinViews(skins)(pts, nrm); let n = 0, far = 0, max = 0;
          gaps.forEach((bd, i) => { if (!seen[i]) return; n++; if (bd > BUBBLE_R * 1.4) far++; max = Math.max(max, bd); });
          return { farPct: +(far / n * 100).toFixed(2), max: +max.toFixed(4), n };
        })();
        o.toolbar = getComputedStyle(document.getElementById('bubble-toolbar')).display !== 'none' && getComputedStyle(document.getElementById('action-dock')).display === 'none';
        const r = renderer.domElement.getBoundingClientRect();
        return { ...o, cx: r.left + r.width / 2, cy: r.top + r.height * 0.42 };
      });
      check("상단 '찰흙' 버튼 → '촉감'", /촉감/.test(u.label) && !/찰흙/.test(u.label), u.label);
      check("촉감 → 패널 → '찰흙 모드' 들어가기, 다시 누르면 나가기", u.panel && u.clay && u.panelClosed && u.clayOff);
      check('뽁뽁이 모드 들어감 (도구줄 표시·하단 바 숨김)', u.bubble && u.toolbar);
      check('뽁뽁이 방울이 몸 전체를 덮음 (> 1000개)', u.total > 1000, `${u.total}`);
      // 메우기 전(펴기만): 1.4R 넘게 빈 표면 1.4%·가장 큰 빈틈 0.083 → 메운 뒤 0.15%·0.072
      check('뽁뽁이 빈자리 메움: 방울에서 1.4R 넘게 떨어진 피부 < 0.5%, 가장 큰 빈틈 < 0.078', u.gap.farPct < 0.5 && u.gap.max < 0.078, JSON.stringify(u.gap));
      check('뽁뽁이 모드: 코스튬·소품 전부 벗음', u.wornBefore.some((n) => n > 0) && u.wornIn.every((n) => n === 0), `${u.wornBefore} → ${u.wornIn}`);
      // 진짜 손가락 탭으로 하나씩, 문지르면 연달아
      // 누를 자리 = 화면 가운데쯤 방울 하나의 중심(화면 좌표). 방울 경계 근처를 누르면 몸이 살짝 움직이는 사이 가장 가까운 방울이
      // 옆 방울로 바뀌어 '다시 눌렀는데 옆이 터짐'처럼 보였다(부하가 클 때 가끔 실패, 2026-12-14). 앱 동작은 그대로, 누르는 자리만 방울 중심으로.
      // 앞 검사(AR 들어갔다 나오기 등)에서 카메라가 아직 돌아오는 중이면 계산한 자리와 누르는 순간의 화면이 달라진다 → 먼저 목표 위치에 맞춤
      const bc = await pg.evaluate(async ([x, y]) => {
        state.camRadius = state.targetRadius; state.camTheta = state.targetTheta; state.camPhi = state.targetPhi; state.camTargetY = state.targetCamY;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const rect = renderer.domElement.getBoundingClientRect();
        const rc = new THREE.Raycaster(); rc.setFromCamera({ x: ((x - rect.left) / rect.width) * 2 - 1, y: -((y - rect.top) / rect.height) * 2 + 1 }, camera);
        const hit = rc.intersectObjects(BUBBLE.sets.map((s2) => s2.mesh), false)[0]; if (!hit) return null;
        // 방울 중심 후보를 누른 자리에서 가까운 순으로: 화면 위 그 점에 실제로 캔버스가 있고(UI 버튼이 덮지 않음 — 테스트는 Tailwind 없이
        // 돌아 상단 버튼이 문서 흐름에 놓여 화면 가운데까지 내려오기도 한다, 2026-12-14 전체 실행에서 배경 버튼을 누름) 앞에서 보이는 방울만.
        const w = new THREE.Vector3(), cand = [];
        BUBBLE.sets.forEach((set) => { for (let i = 0; i < set.count; i++) { w.set(set.p[i * 3], set.p[i * 3 + 1], set.p[i * 3 + 2]).applyMatrix4(set.mesh.matrixWorld);
          cand.push([w.distanceToSquared(hit.point), w.clone()]); } });
        cand.sort((a, b) => a[0] - b[0]);
        // 두 번째 탭 = 첫 방울에서 방울 4개 이상 떨어진 다른 방울(같은 조건).
        const pts = [];
        for (const [, c] of cand.slice(0, 1500)) {
          if (pts.length && pts[0][2].distanceTo(c) < BUBBLE_GAP * 4) continue;
          const v = c.clone().project(camera); const sx = rect.left + (v.x + 1) / 2 * rect.width, sy = rect.top + (1 - v.y) / 2 * rect.height;
          if (document.elementFromPoint(sx, sy) !== renderer.domElement) continue;
          rc.setFromCamera({ x: v.x, y: v.y }, camera); const h2 = rc.intersectObjects(BUBBLE.sets.map((s2) => s2.mesh), false)[0];
          if (h2 && h2.point.distanceTo(c) < BUBBLE_GAP) { pts.push([sx, sy, c]); if (pts.length === 2) return pts.map((q) => [q[0], q[1]]); }
        }
        return null;
      }, [u.cx, u.cy]);
      check('뽁뽁이 탭 검사: 누를 방울 중심이 캔버스 위에 있음 (UI에 가리지 않음)', !!bc, JSON.stringify(bc));
      const tap = bc ? bc[0] : [u.cx, u.cy], tap2 = bc ? bc[1] : [u.cx + 45, u.cy + 20];
      await pg.mouse.click(tap[0], tap[1]); await pg.waitForTimeout(80);
      const one = await pg.evaluate(() => BUBBLE.popped);
      await pg.mouse.click(tap[0], tap[1]); await pg.waitForTimeout(80);
      const same = await pg.evaluate(() => BUBBLE.popped); // 이미 터진 방울을 다시 누르면 옆 방울이 대신 터지지 않음
      await pg.mouse.click(tap2[0], tap2[1]); await pg.waitForTimeout(80);
      const two = await pg.evaluate(() => BUBBLE.popped);
      // start on the bubble checked above: the old start point (70 px left) lies under a button when the page has no Tailwind
      await pg.mouse.move(tap[0], tap[1]); await pg.mouse.down();
      for (let i = 1; i <= 24; i++) await pg.mouse.move(tap[0] + Math.sin(i / 4) * 45, tap[1] + i);
      await pg.mouse.up(); await pg.waitForTimeout(100);
      const rub = await pg.evaluate(() => ({ n: BUBBLE.popped, label: document.getElementById('bubble-count').textContent }));
      check('탭 한 번에 방울 하나씩 터짐 (터진 자리 다시 눌러도 그대로)', one === 1 && same === 1 && two === 2, `${one}, ${same}, ${two}`);
      const snd = await pg.evaluate(() => { try { SoundFX.bubblePop(); return typeof SoundFX.bubblePop === 'function' && !!SoundFX.noiseBuf; } catch (e) { return 'err ' + e.message; } });
      check('뽁뽁이 소리: 잡음 기반 터지는 소리(탁·뽁·퍽·바스락)로 재생, 오류 없음', snd === true && /SoundFX\.bubblePop\(\)/.test(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')), String(snd));
      check('문지르면 연달아 터짐 + 개수 표시', rub.n > 5 && rub.label.includes(`${rub.n} /`), `${rub.n} '${rub.label}'`);
      const v = await pg.evaluate(() => {
        const o = {}; const shown = (q) => { for (let p = q; p; p = p.parent) if (!p.visible) return false; return true; };
        const worn = () => [...COS_CONTAINERS, accHeadGroup].map((g) => { let n = 0; g.traverse((q) => { if (q.isMesh && shown(q)) n++; }); return n; });
        const n = BUBBLE.popped;
        // 빈 곳 끌기 = 회전(터지지 않음)
        const th = state.targetTheta; bubblePointerStart(5, 5); bubblePointerMove(60, 5); bubblePointerEnd();
        o.orbit = state.targetTheta !== th && BUBBLE.popped === n;
        document.getElementById('btn-bubble-done').click();
        o.off = !BUBBLE.on && BUBBLE.sets.every((s) => !s.inst.visible); o.wornAfter = worn();
        document.getElementById('btn-clay').click(); document.querySelector('#touch-panel [data-touch="bubble"]').click();
        o.kept = BUBBLE.popped === n && n > 0;
        document.getElementById('btn-bubble-reset').click();
        o.reset = BUBBLE.popped === 0 && BUBBLE.sets.every((s) => s.popped.every((x) => x === 0));
        toggleCostumePanel(true); o.panelExit = !BUBBLE.on; toggleCostumePanel(false);
        o.clayClean = (enterClayMode(), CLAY.entries.every((e) => !e.mesh.userData.isBubble)); exitClayMode();
        return o;
      });
      check('뽁뽁이 모드: 빈 곳 끌기는 회전 (터지지 않음)', v.orbit);
      check('뽁뽁이 나가기 → 방울 숨김 + 코스튬·소품 다시 입음', v.off && JSON.stringify(v.wornAfter) === JSON.stringify(u.wornBefore), `${v.wornAfter}`);
      check("터진 방울은 나갔다 와도 그대로, '원래대로'로만 복구", v.kept && v.reset);
      check('다른 패널을 열면 뽁뽁이 모드 종료', v.panelExit);
      check('찰흙 모드는 뽁뽁이 방울을 빚지 않음', v.clayClean);
      // 뽁뽁이 모드 중엔 질감을 고를 수 없음 (사용자 결정 2026-12-14: 들어갈 때 다 벗는 컨셉과 충돌)
      const tl = await pg.evaluate(async () => {
        const o = {}; setTexture('glass', { silent: true });
        document.getElementById('btn-clay').click(); document.querySelector('#touch-panel [data-touch="bubble"]').click();
        o.inTex = TEXTURE.mode;
        document.getElementById('btn-fur').click(); o.panelBlocked = !TEXTURE.panelOpen && document.getElementById('texture-panel').classList.contains('panel-hidden');
        document.querySelector('#texture-grid [data-tex="fur"]').click(); document.querySelector('#texture-grid [data-tex="holo"]').click();
        o.texKept = TEXTURE.mode === 'clay' && !FUR.on && !STYLE.id; o.stillBubble = BUBBLE.on;
        document.getElementById('btn-bubble-done').click(); await new Promise((r) => setTimeout(r, 100));
        o.back = TEXTURE.mode; setTexture('clay', { silent: true });
        return o;
      });
      check('뽁뽁이 모드 중엔 질감을 고를 수 없음 (질감 버튼·선택 막힘, 나오면 원래 질감)', tl.inTex === 'clay' && tl.panelBlocked && tl.texKept && tl.stillBubble && tl.back === 'glass', JSON.stringify(tl));
      // 뽁뽁이 모드 = 질감·소품·코스튬 실제로 전부 벗기(숨기기만 하면 팔 자세·몸 띄움이 남았다), 나오면 그대로 다시 (사용자 요청 2026-12-14)
      const bo = await pg.evaluate(async () => {
        const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
        const snap = () => JSON.stringify({ cos: COS.active && COS.active.id, cosTime: COS.time, acc: accEquipped, accTime: ACC_TIME, tex: TEXTURE.mode, fur: FUR.on });
        const out = {};
        for (const [name, cos, acc, tex] of [['witch', 'witch', [], 'glass'], ['liberation', 'liberation', ['hammer'], 'brick'], ['dealer', 'dealer', ['hat', 'hammer'], 'fur'], ['bike', null, ['bike'], 'jelly']]) {
          if (BUBBLE.on) exitBubbleMode(); setCostume(null);
          Object.keys(accEquipped).forEach((sl) => { if (accEquipped[sl]) equipAccessory(accEquipped[sl]); });
          setTexture('clay', { silent: true });
          acc.forEach((id) => equipAccessory(id)); if (cos) setCostume(cos); setTexture(tex, { silent: true }); await frames(3);
          const before = snap(), armsBefore = !!costumeArms(COS.t), liftBefore = getAccessoryLift();
          enterBubbleMode(); await frames(3);
          const inn = { cos: COS.active, acc: Object.values(accEquipped).filter(Boolean).length, tex: TEXTURE.mode, fur: FUR.on, arms: costumeArms(COS.t), lift: getAccessoryLift(),
            bricks: TEXTURE.bricks.length, style: STYLE.id, glass: characterRoot.getObjectByProperty('isMesh', true) && textureTargets().some((m) => m.material.defines && 'CHIBI_GLASS' in m.material.defines) };
          exitBubbleMode(); await frames(3);
          out[name] = { stripped: !inn.cos && inn.acc === 0 && inn.tex === 'clay' && !inn.fur && !inn.arms && inn.lift === 0 && inn.bricks === 0 && !inn.glass && !inn.style,
            restored: snap() === before, styleOff: !inn.style, effects: (!!costumeArms(COS.t)) === armsBefore && (getAccessoryLift() > 0) === (liftBefore > 0), inn: { ...inn, cos: !!inn.cos, arms: !!inn.arms } };
        }
        if (BUBBLE.on) exitBubbleMode(); setCostume(null);
        Object.keys(accEquipped).forEach((sl) => { if (accEquipped[sl]) equipAccessory(accEquipped[sl]); });
        setTexture('clay', { silent: true });
        return out;
      });
      check('뽁뽁이 들어가면 질감(기본으로)·소품·코스튬 전부 벗음 — 팔 자세·몸 띄움·탈것 높이·레고·유리·털·젤리도 없음', Object.values(bo).every((r) => r.stripped), JSON.stringify(bo));
      check('뽁뽁이 나오면 질감·소품·코스튬·겹침 우선순위 그대로 다시 (팔 자세·띄움 포함)', Object.values(bo).every((r) => r.restored && r.effects), JSON.stringify(Object.fromEntries(Object.entries(bo).map(([k, r]) => [k, [r.restored, r.effects]]))));
      await c.close();
    }

    console.log('\n[실행 가드] 털 질감: 어느 질감에서 바꿔도 바로 켜짐 · 뽁뽁이 모드와 충돌 없음');
    {
      // 털 가닥 재질은 켜는 순간의 피부 재질을 복제한다. 예전엔 setTexture가 털을 먼저 켜서 레고 → 털(처음)은 털 0개(새로고침 전까지 안 나옴),
      // 유리 → 털은 유리 값이 털에 남았다(2026-12-14). 경로마다 새 페이지(털을 처음 만드는 순간이 중요).
      const furCase = async (from) => {
        const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } });
        const pg = await c.newPage();
        await pg.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
        await pg.route(/tailwindcss|cdn\.tailwind/, (r) => r.fulfill({ body: '', contentType: 'application/javascript' }));
        await pg.goto(url + '?test=1');
        await pg.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
        const r = await pg.evaluate(async (from) => {
          const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((res) => requestAnimationFrame(res)); };
          if (from) { setTexture(from, { silent: true }); if (from === 'brick') buildBricks(); await frames(3); }
          setTexture('fur', { silent: true }); await frames(3);
          const skins = textureTargets().filter((m) => shownInChain(m));
          const withFur = skins.filter((m) => FUR.shells.some((s) => s.base === m && s.mesh.visible));
          // 털 재질이 깨끗한 피부 재질 그대로 복제됐는지(유리·화풍 값이 남지 않음)
          const dirty = FUR.shells.filter((s) => { const a = s.mesh.material, b = s.mesh.material.userData.furBase;
            return !b || a.opacity !== 1 || a.metalness !== b.metalness || a.envMapIntensity !== b.envMapIntensity
              || 'CHIBI_GLASS' in (a.defines || {}) || 'CHIBI_STYLE' in (a.defines || {}); }).length;
          const o = { skins: skins.length, withFur: withFur.length, shells: FUR.shells.length, dirty };
          if (from === null) {
            // 뽁뽁이: 들어가면 털 가닥 숨김(방울이 털에 파묻히지 않게), 나오면 다시, 뽁뽁이 중 털로 바꿔도 숨김 유지
            enterBubbleMode(); await frames(2);
            o.inBubble = FUR.shells.filter((s) => s.mesh.visible).length;
            exitBubbleMode(); await frames(2);
            o.after = FUR.shells.filter((s) => s.mesh.visible).length;
            setTexture('clay', { silent: true }); enterBubbleMode(); setTexture('fur', { silent: true }); await frames(2);
            o.bubbleThenFur = FUR.shells.filter((s) => s.mesh.visible).length;
            exitBubbleMode(); await frames(2);
            o.bubbleThenFurExit = FUR.shells.filter((s) => s.mesh.visible).length;
          }
          return o;
        }, from);
        await c.close();
        return r;
      };
      const res = {};
      for (const from of ['brick', 'glass', 'jelly', 'holo']) res[from] = await furCase(from);
      check('레고·유리·젤리·홀로그램 → 털(처음 켤 때): 피부 전부에 털이 바로 남', Object.values(res).every((r) => r.skins > 5 && r.withFur === r.skins), JSON.stringify(res));
      check('털 재질에 유리·화풍 값이 남지 않음 (깨끗한 피부 재질 복제)', Object.values(res).every((r) => r.dirty === 0), JSON.stringify(Object.fromEntries(Object.entries(res).map(([k, v]) => [k, v.dirty]))));
      const b = await furCase(null);
      check('뽁뽁이 모드 중에는 털 가닥 숨김, 나오면 다시 보임 (뽁뽁이 중 털로 바꿔도 같음)',
        b.withFur === b.skins && b.inBubble === 0 && b.after === b.shells && b.bubbleThenFur === 0 && b.bubbleThenFurExit === b.shells, JSON.stringify(b));
    }

    console.log('\n[실행 가드] 챙 모자: 칩 링 꼭대기가 챙을 뚫고 올라오지 않음 (사용자 보고 2026-12-15 \'모자를 귀가 관통\' — 실제로는 칩 링)');
    {
      // 링 정점마다 모자 좌표 위·아래로 레이: 아래로 쏘면 챙에 맞고(= 챙 위에 있음) 위로 쏘면 모자에 안 맞음(= 크라운 안도 아님) → 챙 위로 뚫고 나온 것.
      // 예전 마녀 모자(y 0.80·기울기 0.18)는 링이 왼쪽 챙 위로 0.087, 여행 모자(y 0.80·-0.08)는 0.048 올라왔다.
      const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } });
      const pg = await c.newPage();
      await pg.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await pg.route(/tailwindcss|cdn\.tailwind/, (r) => r.fulfill({ body: '', contentType: 'application/javascript' }));
      await pg.goto(url + '?test=1');
      await pg.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
      const brimItems = [['cos', 'witch'], ['acc', 'hat'], ['cos', 't_busan'], ['cos', 't_hanyang'], ['cos', 't_seonbi']];
      const bp = await pg.evaluate(async (items) => {
        const out = {};
        let ring = null; headModelGroup.traverse((o) => { if (o.isMesh && o.material === matManeRing && !o.userData.isFurShell) ring = o; });
        for (const [kind, id] of items) {
          stopEmote(); setCostume(null); Object.keys(accEquipped).forEach((k) => { if (accEquipped[k]) equipAccessory(accEquipped[k]); });
          if (kind === 'cos') setCostume(id); else { state.legacyLevel = 40; equipAccessory(id); }
          await new Promise((r) => setTimeout(r, 400)); scene.updateMatrixWorld(true);
          const hat = []; (kind === 'cos' ? cosHead : accHeadGroup).traverse((o) => { if (o.isMesh && shownInChain(o)) hat.push(o); });
          // 챙 = 가장 넓은 원판(원기둥·회전체) — 그 부모 그룹의 위쪽 방향
          let brim = null, bw = 0;
          hat.forEach((o) => { const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, w = Math.min(b.max.x - b.min.x, b.max.z - b.min.z), h = b.max.y - b.min.y;
            if (o.name === 'witch_brim' || o.name === 'straw_brim' || o.name === 'gat_brim' || ((g.type === 'CylinderGeometry' || g.type === 'LatheGeometry') && h < 0.08 && w > bw)) { bw = w; brim = o; } });
          if (!brim) { out[id] = 'no-brim'; continue; }
          const sides = hat.map((o) => { const m = Array.isArray(o.material) ? o.material : [o.material]; const sd = m.map((x) => x.side); m.forEach((x) => { x.side = THREE.DoubleSide; }); return [m, sd]; });
          const up = new THREE.Vector3(0, 1, 0).transformDirection(brim.matrixWorld), down = up.clone().negate();
          const rc = new THREE.Raycaster(), v = new THREE.Vector3(), pos = ring.geometry.attributes.position;
          let n = 0;
          for (let i = 0; i < pos.count; i++) {
            v.fromBufferAttribute(pos, i).applyMatrix4(ring.matrixWorld);
            rc.set(v, down); rc.far = 0.2; if (!rc.intersectObject(brim, false).length) continue;
            rc.set(v, up); rc.far = 3; if (!rc.intersectObjects(hat, false).length) n++;
          }
          sides.forEach(([m, sd]) => m.forEach((x, j) => { x.side = sd[j]; }));
          out[id] = n;
        }
        stopEmote(); setCostume(null); Object.keys(accEquipped).forEach((k) => { if (accEquipped[k]) equipAccessory(accEquipped[k]); });
        return out;
      }, brimItems);
      check('챙 모자 5종(마녀·여행 모자·부산 여행·한양·선비): 챙 위로 뚫고 나온 칩 링 정점 0', Object.values(bp).every((n) => n === 0), JSON.stringify(bp));

      // Every hat that sits on top of the chip ring (user report 12-26: some float, the ring comes through others).
      // In the ring's own frame a point's height is its distance from the axis minus the ring radius, so one number works along the whole arc.
      // touch: lowest point on each side of the hat. brim: highest underside from 0.3 to 0.5 rad either side (floats when it is far above the ring).
      // poke: ring vertices with the hat 2 cm or more below them and nothing of it above.
      const seat = await pg.evaluate(async (ids) => {
        const out = {}, v = new THREE.Vector3(), q = new THREE.Vector3(), up = new THREE.Vector3(), rc = new THREE.Raycaster();
        let ring = null; headModelGroup.traverse((o) => { if (o.isMesh && o.material === matManeRing && !o.userData.isFurShell) ring = o; });
        for (const id of ids) {
          setCostume(null); if (accEquipped.head) equipAccessory(accEquipped.head);
          const cos = COSTUMES.some((d) => d.id === id); if (cos) setCostume(id); else equipAccessory(id);
          await new Promise((r) => setTimeout(r, 400)); scene.updateMatrixWorld(true);
          const inv = new THREE.Matrix4().copy(maneRing.matrixWorld).invert(), pts = [], hat = [];
          (cos ? cosHead : accHeadGroup).traverse((o) => {
            if (!o.isMesh || !shownInChain(o)) return;
            hat.push(o); const p = o.geometry.attributes.position;
            for (let i = 0; i < p.count; i++) {
              v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
              if (Math.abs(v.z) < 0.2) pts.push([Math.atan2(v.x, v.y), Math.hypot(v.x, v.y) - CHIP_RING.outer]);
            }
          });
          const near = pts.filter((p) => Math.abs(p[1]) < 0.12).map((p) => p[0]).sort((a, b) => a - b), mid = near.length ? (near[Math.floor(near.length * 0.02)] + near[Math.floor(near.length * 0.98)]) / 2 : 0;
          const low = (a, b) => Math.min(9, ...pts.filter((p) => p[0] - mid >= a && p[0] - mid < b && p[1] > -0.12).map((p) => p[1]));
          const brim = [-0.5, -0.4, -0.3, 0.3, 0.4, 0.5].map((d) => low(d - 0.05, d + 0.05)).filter((h) => h < 0.18); // more = the inside of the crown, 9 = no hat there
          const mats = [...new Set(hat.flatMap((o) => [].concat(o.material)))], sides = mats.map((m) => m.side); mats.forEach((m) => { m.side = THREE.DoubleSide; });
          let poke = 0; const pos = ring.geometry.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            q.fromBufferAttribute(pos, i).applyMatrix4(ring.matrixWorld); v.copy(q).applyMatrix4(inv);
            if (Math.hypot(v.x, v.y) < CHIP_RING.outer - 0.02 || v.y < 0.55) continue;
            up.set(v.x, v.y, 0).normalize().transformDirection(maneRing.matrixWorld);
            rc.near = 0.02; rc.far = 0.15; rc.set(q, up.clone().negate()); if (!rc.intersectObjects(hat, false).length) continue;
            rc.near = 0; rc.far = 3; rc.set(q, up); if (!rc.intersectObjects(hat, false).length) poke++;
          }
          mats.forEach((m, i) => { m.side = sides[i]; });
          out[id] = { touch: +Math.max(low(-0.45, -0.05), low(0.05, 0.45)).toFixed(3), brim: +Math.max(-1, ...brim).toFixed(3), poke };
        }
        setCostume(null); if (accEquipped.head) equipAccessory(accEquipped.head);
        return out;
      }, ['hat', 'witch', 't_busan', 't_hanyang', 't_seonbi', 'f_chef', 'f_berry', 'ref_pan', 'ref_pinocchio', 'ref_nutcracker', 'secret_genie', 'secret_poseidon']);
      const loose = Object.entries(seat).filter(([, s]) => !(s.touch <= 0.03 && s.brim <= 0.06 && s.poke === 0));
      check('칩 링에 얹는 모자 12종: 링에 닿고(3 cm 안) 챙이 뜨지 않고(6 cm 안) 링이 뚫고 나오지 않음', !loose.length, JSON.stringify(loose.length ? Object.fromEntries(loose) : seat));
      await c.close();
    }

    console.log('\n[실행 가드] 털 + 옷: 털 가닥이 코스튬·모자를 뚫고 나오지 않음 (사용자 보고 2026-12-15)');
    {
      // 털 껍질은 피부를 법선 방향으로 털 길이(0.02~0.034)만큼 밀어낸다 → 그보다 가까운 옷·모자는 털이 뚫었다(호랑이 모자 뒤 띠, 딜러·수트 소매 점점이).
      // 고친 방식(aFurCut)과 다른 방법으로 잰다: three.js Raycaster(옷 재질 양면)로 정점마다 '남은 털 끝'까지 선분이 같은 덩어리 옷에 닿는지.
      const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } });
      const pg = await c.newPage();
      await pg.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await pg.route(/tailwindcss|cdn\.tailwind/, (r) => r.fulfill({ body: '', contentType: 'application/javascript' }));
      await pg.goto(url + '?test=1');
      await pg.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
      const items = [['cos', 't_runner'], ['acc', 'zh_tiger'], ['cos', 'witch'], ['cos', 'dealer'], ['cos', 't_suit'], ['acc', 'hat'], ['cos', 't_fisher'], ['acc', 'sunglasses']];
      const fr = await pg.evaluate(async (items) => {
        const wait = async () => { for (let i = 0; i < 60 && FUR_COVER.key !== furCoverKey(); i++) await new Promise((r) => setTimeout(r, 200)); };
        const undress = () => { stopEmote(); setCostume(null); Object.keys(accEquipped).forEach((k) => { if (accEquipped[k]) equipAccessory(accEquipped[k]); }); };
        const anchorOf = (o) => { for (let q = o; q; q = q.parent) if (q === tailPivot) return q; for (let q = o; q; q = q.parent) if (q === leftArmPivot || q === rightArmPivot || q === headPivot) return q; return characterRoot; };
        const skip = new Set(ACCESSORIES.filter((d) => d.slot === 'hand' || d.slot === 'ride').map((d) => d.group));
        const held = (o) => { for (let q = o; q; q = q.parent) if (skip.has(q) || q.userData.noBadgeLift || ALL_PROPS.includes(q)) return true; return false; };
        const cutTotal = () => { let n = 0; const seen = new Set(); FUR.shells.forEach((sh) => { const a = sh.base.geometry.attributes.aFurCut; if (a && !seen.has(a)) { seen.add(a); for (let i = 0; i < a.count; i++) if (a.getX(i) > 0) n++; } }); return n; };
        const pokes = (stride) => {
          characterRoot.updateMatrixWorld(true);
          const cloth = []; [cosHead, cosBody, cosArmL, cosArmR, cosTail, accHeadGroup, accBodyGroup, accArmGroup].forEach((root) => root.traverse((o) => { if (o.isMesh && shownInChain(o) && !held(o) && !o.userData.isFurShell) cloth.push(o); }));
          const saved = cloth.map((o) => { const m = Array.isArray(o.material) ? o.material : [o.material]; const sd = m.map((x) => x.side); m.forEach((x) => { x.side = THREE.DoubleSide; }); return [m, sd]; });
          const rc = new THREE.Raycaster(), P = new THREE.Vector3(), Q = new THREE.Vector3(), N = new THREE.Vector3(), D = new THREE.Vector3();
          let n = 0, checked = 0; const seen = new Set();
          FUR.shells.forEach((sh) => {
            const m = sh.base, g = m.geometry;
            if (seen.has(g) || !sh.mesh.visible) return; seen.add(g);
            const an = anchorOf(m), cl = cloth.filter((o) => anchorOf(o) === an); if (!cl.length) return;
            const box = new THREE.Box3(); cl.forEach((o) => box.expandByObject(o)); box.expandByScalar(0.06);
            const pos = g.attributes.position, nrm = g.attributes.normal, cut = g.attributes.aFurCut, len = furLengthFor(m.userData.texOrig || m.material);
            for (let i = 0; i < pos.count; i += stride) {
              P.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); if (!box.containsPoint(P)) continue;
              const keep = 1 - (cut ? cut.getX(i) : 0), L = Math.floor(keep * FUR.layers + 1e-6) / FUR.layers; // 셰이더가 남기는 가장 바깥 껍질
              if (L <= 0) continue;
              N.fromBufferAttribute(nrm, i).normalize(); Q.fromBufferAttribute(pos, i).addScaledVector(N, len * L).applyMatrix4(m.matrixWorld);
              D.subVectors(Q, P); rc.set(P, D.clone().normalize()); rc.near = 0; rc.far = D.length(); checked++;
              if (rc.intersectObjects(cl, false).length) n++;
            }
          });
          saved.forEach(([m, sd]) => m.forEach((x, j) => { x.side = sd[j]; }));
          return { n, checked };
        };
        setBackground('studio', { silent: true }); setTexture('fur', { silent: true }); undress(); await wait();
        const out = { bare: cutTotal() };
        for (const [kind, id] of items) {
          undress(); if (kind === 'cos') setCostume(id); else { state.legacyLevel = 40; equipAccessory(id); }
          await wait(); out[id] = { ...pokes(2), cut: cutTotal() };
        }
        undress(); await wait(); out.after = cutTotal();
        // 꼬리는 흔들리므로 몸 옷으로 꼬리 털을 자르지 않음(흔들려 비켜나면 털 빠진 자리)
        setCostume('witch'); await wait();
        const tailCut = (() => { let n = 0; FUR.shells.forEach((sh) => { if (sh.layer !== 1) return; let t = false; for (let q = sh.base; q; q = q.parent) if (q === tailPivot) t = true;
          const a = sh.base.geometry.attributes.aFurCut; if (t && a) for (let i = 0; i < a.count; i++) if (a.getX(i) > 0) n++; }); return n; })();
        out.witchTailCut = tailCut; undress(); setTexture('clay', { silent: true });
        return out;
      }, items);
      const worn = items.map(([, id]) => fr[id]);
      check('털 + 옷: 코스튬·모자·안경 8종에서 털 끝이 옷을 뚫는 정점 0 (러너·호랑이·마녀·딜러·수트·밀짚·어부·선글라스)',
        worn.every((r) => r.n === 0 && r.checked > 100), JSON.stringify(Object.fromEntries(items.map(([, id]) => [id, fr[id].n + '/' + fr[id].checked]))));
      check('털 + 옷: 실제로 털을 잘라 냄(옷마다 잘린 정점 > 0), 아무것도 안 입으면 0 — 벗으면 털 원래대로',
        worn.every((r) => r.cut > 0) && fr.bare === 0 && fr.after === 0, JSON.stringify({ bare: fr.bare, after: fr.after, cut: Object.fromEntries(items.map(([, id]) => [id, fr[id].cut])) }));
      check('털 + 옷: 몸 옷(마녀 드레스)이 흔들리는 꼬리 털을 자르지 않음', fr.witchTailCut === 0, `${fr.witchTailCut}`);
      await c.close();
    }

    console.log('\n[실행 가드] 일반 주소(본 서버): 테스트 페이지 기능 정식 반영 — 질감 10칸·촉감·배경 선택창·보이지 않는 벽 (사용자 결정 2026-12-14)');
    {
      const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } });
      const pg = await c.newPage();
      await pg.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await pg.route(/tailwindcss|cdn\.tailwind/, (r) => r.fulfill({ body: '', contentType: 'application/javascript' }));
      const ready = () => pg.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
      await pg.goto(url); await ready();
      const n = await pg.evaluate(() => {
        const btn = document.getElementById('btn-clay');
        const o = { label: btn.textContent.replace(/\s+/g, ' ').trim(), opts: [...document.querySelectorAll('#texture-grid .tex-opt')].map((b) => b.dataset.tex) };
        o.level = state.level; o.tag = !!document.getElementById('test-mode-tag');
        btn.click(); o.touchPanel = !document.getElementById('touch-panel').classList.contains('panel-hidden'); o.notClayYet = !state.clayMode;
        document.querySelector('#touch-panel [data-touch="bubble"]').click(); o.bubble = BUBBLE.on && BUBBLE.total > 1000;
        btn.click(); o.bubbleOff = !BUBBLE.on;
        btn.click(); document.querySelector('#touch-panel [data-touch="clay"]').click(); o.clay = state.clayMode; exitClayMode();
        const m0 = BG.mode;
        document.getElementById('btn-bg').click(); o.bgPanel = !document.getElementById('bg-panel').classList.contains('panel-hidden') && BG.mode === m0;
        o.bgNames = [...document.querySelectorAll('#bg-panel .bg-opt')].map((b) => b.textContent.trim());
        document.querySelector('#bg-panel [data-bg="lotte"]').click(); o.lotte = BG.mode === 'lotte';
        return o;
      });
      check("일반 주소: 상단 '촉감' 버튼 → 찰흙 / 뽁뽁이 모드", /촉감/.test(n.label) && n.touchPanel && n.notClayYet && n.bubble && n.bubbleOff && n.clay, JSON.stringify(n));
      check('일반 주소: 질감 10칸(기본·털·레고·유리·코바늘·테라조·젤리·홀로그램·크롬·은하수)', ['clay', 'fur', 'brick', 'glass', 'crochet', 'terrazzo', 'jelly', 'holo', 'chrome', 'galaxy'].every((id) => n.opts.includes(id)) && n.opts.length === 10, n.opts.join(','));
      check("일반 주소: 배경 버튼 → 선택창 DRAGON·LOTTE·COEX·STUDIO, LOTTE 선택", n.bgPanel && n.lotte && ['DRAGON', 'LOTTE', 'COEX', 'STUDIO'].every((x) => n.bgNames.some((y) => y.includes(x))), JSON.stringify(n.bgNames));
      check("일반 주소: 레벨은 실제 진행 그대로(Lv.40 고정·'테스트' 표시 없음)", n.level < 40 && !n.tag, `Lv.${n.level}`);
      const n2 = await pg.evaluate(async () => {
        const frames = async (k) => { for (let i = 0; i < k; i++) await new Promise((r) => requestAnimationFrame(r)); };
        const o = {};
        setTexture('glass', { silent: true }); await frames(2);
        o.darkGlass = 'CHIBI_GLASS' in matTorso.defines && !('CHIBI_GLASS_CLEAR' in matTorso.defines);
        setTexture('clay', { silent: true });
        resetView(); await frames(1);
        o.noSide = typeof panLook === 'undefined';
        panLookY(5000); o.maxY = state.targetCamY;
        resetView();
        // 보이지 않는 벽: 홀에서 끝까지 축소해도 카메라가 벽 안
        setBackground('casino', { silent: true }); state.turntableActive = false;
        state.targetRadius = 40; await frames(40); // 벽이 없으면 카메라가 반지름 40 쪽으로 홀 밖까지 나간다
        o.camR = Math.hypot(camera.position.x, camera.position.z); o.wallR = CASINO_R;
        resetViewFull(); await frames(2);
        // 저장: 새 질감·새 배경도 진행 저장에 남아 새로고침 뒤 그대로(필드 추가 없이 기존 texture·background 필드)
        // jelly Lv.31, hologram Lv.37, chrome Lv.42, glass Lv.21 (level-plan.js): locked below (a tap changes nothing), open at the level-up
        const hb = () => document.querySelector('#texture-grid [data-tex="holo"]'), jb = () => document.querySelector('#texture-grid [data-tex="jelly"]');
        state.level = 30; state.legacyLevel = 0; renderTextureGrid(); setTexture('clay', { silent: true });
        hb().click(); jb().click();
        o.lock30 = { tex: TEXTURE.mode, style: STYLE.id, cls: hb().classList.contains('tex-locked') && jb().classList.contains('tex-locked'), icon: hb().textContent.includes('🔒'),
          glass: (document.querySelector('#texture-grid [data-tex="glass"]').click(), TEXTURE.mode) };
        setTexture('clay', { silent: true });
        state.level = 36; state.affection = 99.99; addAffection(50, 100, 100);
        o.up37 = { level: state.level, open: !hb().classList.contains('tex-locked') && !jb().classList.contains('tex-locked') && hb().textContent.includes('홀로그램') };
        hb().click(); o.up37.tex = TEXTURE.mode;
        state.level = 37; setTexture('holo', { silent: true }); setBackground('coex', { silent: true }); saveProgress();
        const raw = JSON.parse(localStorage.getItem('chibion-progress-v1') || '{}');
        o.saved = { texture: raw.texture, background: raw.background, version: raw.version, format: raw.format };
        // Liquid Chrome unlocks at Lv.42, uses physical materials and restores source materials.
        state.level = 41; renderTextureGrid(); setTexture('clay', { silent: true });
        document.querySelector('#texture-grid [data-tex="chrome"]').click();
        o.chromeLocked = TEXTURE.mode === 'clay' && document.querySelector('#texture-grid [data-tex="chrome"]').classList.contains('tex-locked');
        state.level = 42; renderTextureGrid();
        // Exercise the actual user-facing button handler, not setTexture() directly.
        document.querySelector('#texture-grid [data-tex="chrome"]').click();
        o.chromeOn = LIQUID_CHROME.active && torsoMesh.material instanceof THREE.MeshPhysicalMaterial
          && Math.abs(torsoMesh.material.metalness - 1) < 1e-6 && Math.abs(torsoMesh.material.roughness - 0.12) < 1e-6
          && !!scene.environment && chromeRimLeft.intensity > 0;
        o.chromeRoles = {
          backManeLikeBangs: backManeMesh.material instanceof THREE.MeshPhysicalMaterial && backManeMesh.material.color.equals(srgbColor('#f7d060')),
          bangsGold: bangsMesh.material instanceof THREE.MeshPhysicalMaterial && bangsMesh.material.color.equals(srgbColor('#f7d060')),
          torsoSilver: torsoMesh.material instanceof THREE.MeshPhysicalMaterial && torsoMesh.material.color.equals(srgbColor('#e6e2d3')),
          faceSilver: faceMesh.material instanceof THREE.MeshPhysicalMaterial && faceMesh.material.color.equals(srgbColor('#e6e2d3')),
          armsAndTailStemSilver: tailStem.material instanceof THREE.MeshPhysicalMaterial && tailStem.material.color.equals(srgbColor('#e6e2d3')),
          tailTipRed: tailTip.material instanceof THREE.MeshPhysicalMaterial && tailTip.material.color.equals(srgbColor('#d63344')),
          chipManeMap: maneRing.material instanceof THREE.MeshPhysicalMaterial && maneRing.material.map === LIQUID_CHROME.maneMap
        };
        // Chrome follows the color studio (user report 12-16) and uses its own high-contrast env map.
        applyColorTheme('sky', true);
        o.chromeTheme = {
          maneFollowsBangs: backManeMesh.material.color.equals(bangsMesh.material.color) && bangsMesh.material.color.equals(srgbColor('#4ec5ff')),
          ring: maneRing.material.map === LIQUID_CHROME.maneMap && LIQUID_CHROME.maneKey === '#1ba3e8|#f5d22e',
          tail: tailTip.material.color.equals(srgbColor('#1ba3e8')),
          ownEnv: !!LIQUID_CHROME.envMap && torsoMesh.material.envMap === LIQUID_CHROME.envMap && scene.environment !== LIQUID_CHROME.envMap
        };
        applyColorTheme('original', true);
        o.chromeTheme.backToSheet = bangsMesh.material.color.equals(srgbColor('#f7d060')) && LIQUID_CHROME.maneKey === '#d63344|#f7d060';
        setTexture('clay', { silent: true });
        o.chromeRestored = !LIQUID_CHROME.active && torsoMesh.material === matTorso && chromeRimLeft.intensity === 0
          && backManeMesh.material === matClayVertex && faceMesh.material === matFace
          && tailStem.material === matYellow && tailTip.material === matTailTip && maneRing.material === matManeRing;
        // The chrome checks above end in clay at Lv.42; put back the holo + coex state saved earlier,
        // or the later saveProgress() overwrites it and the reload check below sees clay.
        state.level = 37; renderTextureGrid(); setTexture('holo', { silent: true }); setBackground('coex', { silent: true });
        return o;
      });
      check('일반 주소: 유리는 진한 유리 그대로', n2.darkGlass, JSON.stringify(n2));
      check('크롬: Lv.41 잠김 · Lv.42에서 실제 버튼 클릭으로 물리 재질/PMREM/림 라이트 활성화', n2.chromeLocked && n2.chromeOn, JSON.stringify({ locked: n2.chromeLocked, on: n2.chromeOn }));
      check('크롬: 앞머리·뒷머리 같은 금색 · 얼굴/몸통/팔다리 은색 · 꼬리 끝 적색 · 칩 링 패턴 유지',
        Object.values(n2.chromeRoles || {}).every(Boolean), JSON.stringify(n2.chromeRoles));
      check('크롬: 컬러 스튜디오 테마를 따름(링·꼬리 끝) · 오리지널은 시안 팔레트 · 전용 반사 환경', Object.values(n2.chromeTheme || {}).every(Boolean), JSON.stringify(n2.chromeTheme));
      check('크롬: 기본 질감으로 돌아오면 모든 원본 재질과 림 라이트 복원', n2.chromeRestored, JSON.stringify({ restored: n2.chromeRestored }));
      check('젤리·홀로그램: Lv.30에는 잠김(🔒, 눌러도 질감 그대로) · 유리는 열림', n2.lock30.tex === 'clay' && !n2.lock30.style && n2.lock30.cls && n2.lock30.icon && n2.lock30.glass === 'glass', JSON.stringify(n2.lock30));
      check('홀로그램: Lv.37 레벨업 순간 해금 → 선택됨', n2.up37.level === 37 && n2.up37.open && n2.up37.tex === 'holo', JSON.stringify(n2.up37));
      check('일반 주소: 시선은 위아래만(옆 이동 없음, 정수리 2.45까지)', n2.noSide && n2.maxY <= 2.4501 && n2.maxY > 2.3, JSON.stringify(n2));
      check('일반 주소: 보이지 않는 벽 — 홀에서 끝까지 축소해도 카메라가 벽 안', n2.camR < n2.wallR, `${n2.camR.toFixed(2)} < ${n2.wallR}`);
      check("일반 주소: 진행 저장 키·형식 그대로(chibion-progress-v1, version 1)에 새 질감·배경 저장", n2.saved.texture === 'holo' && n2.saved.background === 'coex' && n2.saved.version === 1 && n2.saved.format === 'chibion-progress', JSON.stringify(n2.saved));
      // 보이지 않는 벽은 각도·축소를 멈출 뿐 확대 단계를 스스로 바꾸지 않는다 (사용자 보고 2026-12-14: 시점을 옮기면 저절로 확대,
      // 두 손가락 확대·축소가 렉). 예전엔 천장·바닥에 닿으면 확대 단계를 올려(되돌아와도 그대로) 저절로 확대됐고, 핀치 축소와 매 프레임 밀고 당겼다.
      const free = await pg.evaluate(async () => {
        const frames = async (k) => { for (let i = 0; i < k; i++) await new Promise((r) => requestAnimationFrame(r)); };
        window.__bg0 = BG.mode; setBackground('casino', { silent: true }); resetViewFull(); await frames(30);
        const r = renderer.domElement.getBoundingClientRect(); let pt = null;
        for (let y = r.bottom - 120; y > r.top + 80 && !pt; y -= 20) for (const x of [12, r.width - 12, 40, r.width - 40]) {
          if (document.elementFromPoint(x, y) === renderer.domElement && !pickPart(x, y)) { pt = [x, y]; break; } }
        return { pt, z0: state.zoomLevel, ceil: CASINO_FLOOR_Y + 7.4, floor: CASINO_FLOOR_Y };
      });
      const zs = []; const camYs = [];
      const sample = async () => { const q = await pg.evaluate(() => [state.zoomLevel, camera.position.y]); zs.push(q[0]); camYs.push(q[1]); };
      if (free.pt) {
        const [x0, y0] = free.pt;
        for (const dir of [1, -1, 1, -1]) { // 위아래로 끝까지 넘겼다가 되돌리기
          await pg.mouse.move(x0, y0); await pg.mouse.down();
          for (let i = 1; i <= 12; i++) { await pg.mouse.move(x0, y0 + dir * i * 30); await sample(); }
          await pg.mouse.up(); await pg.waitForTimeout(250); await sample();
        }
      }
      const pinch = await pg.evaluate(async () => {
        const frames = async (k) => { for (let i = 0; i < k; i++) await new Promise((r) => requestAnimationFrame(r)); };
        resetViewFull(); await frames(20); const seq = [];
        // 두 손가락 축소를 계속: 입력 직후의 목표 거리를 다음 프레임이 바꾸면(벽 코드가 되돌림) 밀고 당기는 것 = 렉
        let fights = 0;
        for (let i = 0; i < 40; i++) { setZoomLevel(state.zoomLevel - 2.2, false); const want = state.targetRadius; await frames(1);
          if (Math.abs(state.targetRadius - want) > 1e-6) fights++; seq.push(state.zoomLevel); }
        await frames(40);
        let ups = 0; for (let i = 1; i < seq.length; i++) if (seq[i] > seq[i - 1] + 1e-6) ups++;
        const camR = Math.hypot(camera.position.x, camera.position.z);
        resetViewFull(); setBackground(window.__bg0, { silent: true }); saveProgress(); await frames(5); // 앞에서 저장한 배경으로 되돌림(아래 새로고침 검사용)
        return { ups, fights, end: +seq[seq.length - 1].toFixed(2), camR: +camR.toFixed(2), wall: CASINO_R };
      });
      check('보이지 않는 벽: 위아래로 시점을 옮겨도 저절로 확대되지 않음 (확대 단계 그대로, 카메라는 천장·바닥 안)',
        !!free.pt && zs.length > 40 && zs.every((z) => Math.abs(z - free.z0) < 1e-6) && camYs.every((y) => y < free.ceil && y > free.floor),
        `시작 ${free.z0} · 범위 ${Math.min(...zs)}~${Math.max(...zs)} · 카메라 높이 ${Math.min(...camYs).toFixed(2)}~${Math.max(...camYs).toFixed(2)}`);
      check('보이지 않는 벽: 두 손가락 축소가 1까지 매끄럽게 내려가고 카메라는 벽 안 (확대 단계가 다시 올라가며 밀고 당기지 않음)',
        pinch.ups === 0 && pinch.fights === 0 && pinch.end === 1 && pinch.camR < pinch.wall, JSON.stringify(pinch));
      // Zoom level 1 in every background, from a flat, a high and a low view (user request 2026-12-23): same on-screen size everywhere,
      // camera inside the room, and zooming back in returns to the plain lens. Old: halls stopped at the wall, around level 14 or higher.
      const far = await pg.evaluate(async () => {
        const st = clock.getDelta.bind(clock); clock.getDelta = () => 0.1; // the camera settles in a few frames
        const frames = async (k) => { for (let i = 0; i < k; i++) await new Promise((r) => requestAnimationFrame(r)); };
        const out = []; const bg0 = BG.mode;
        const size = () => { const y = (w) => new THREE.Vector3(0, w, 0).project(camera).y; return y(2.2) - y(0.2); };
        for (const [bg, phi] of [['casino', 1.44], ['casino', 0.6], ['casino', 2.1], ['lotte', 0.6], ['coex', 1.44], ['studio', 2.1]]) {
          setBackground(bg, { silent: true }); resetViewFull(); state.targetPhi = phi; await frames(2);
          const canvas = renderer.domElement.parentElement;
          for (let i = 0; i < 30; i++) canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }));
          await frames(20);
          const L = cameraBounds(), p = camera.position;
          const o = { bg, phi, lv: state.zoomLevel, size: size(), inside: Math.hypot(p.x, p.z) <= L.r + 1e-3 && p.y >= L.y0 - 1e-3 && p.y <= L.y1 + 1e-3 };
          for (let i = 0; i < 20; i++) canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }));
          await frames(20); o.back = state.zoomLevel > 55 && Math.abs(camera.zoom - 1) < 1e-3; out.push(o);
        }
        clock.getDelta = st; setBackground(bg0, { silent: true }); resetViewFull(); saveProgress(); await frames(5);
        return out;
      });
      check('확대 1까지 축소: 배경 4종, 정면·위·아래 시점 모두 1에 닿고, 크기가 같고, 카메라는 방 안, 다시 확대됨',
        far.every((o) => o.lv === 1 && o.inside && o.back && o.size > 0.2 && o.size < 0.4), JSON.stringify(far));
      await pg.reload(); await ready(); await pg.waitForTimeout(300);
      const n3 = await pg.evaluate(() => ({ tex: TEXTURE.mode, bg: BG.mode, style: STYLE.id }));
      check('일반 주소: 새로고침해도 홀로그램 질감·COEX 배경 그대로', n3.tex === 'holo' && n3.bg === 'coex' && n3.style === 3, JSON.stringify(n3));
      // 해금 전 레벨(Lv.7) 저장에 홀로그램이 남아 있어도 기본으로 복원하고 칸은 잠김
      await pg.evaluate(() => { window.removeEventListener('pagehide', saveProgress); window.saveProgress = () => {}; // 새로고침 때 페이지가 지금 상태로 덮어쓰지 않게
        const k = 'chibion-progress-v1', o = JSON.parse(localStorage.getItem(k)); o.level = 7; o.texture = 'holo'; localStorage.setItem(k, JSON.stringify(o)); });
      await pg.reload(); await ready(); await pg.waitForTimeout(300);
      const n4 = await pg.evaluate(() => ({ level: state.level, tex: TEXTURE.mode, style: STYLE.id, locked: document.querySelector('#texture-grid [data-tex="holo"]').classList.contains('tex-locked') }));
      check('젤리·홀로그램: Lv.7 저장에 홀로그램이 있어도 기본으로 복원 + 잠김', n4.level === 7 && n4.tex === 'clay' && !n4.style && n4.locked, JSON.stringify(n4));
      await c.close();
    }

    // ---- 사진 저장 경로: 기기·브라우저별 ----
    const UA = {
      chromeAndroid: 'Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
      kakaoAndroid: 'Mozilla/5.0 (Linux; Android 14; SM-S921N Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36;KAKAOTALK 2410560',
    };
    async function savePage(ua) {
      const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 }, userAgent: ua, hasTouch: true, isMobile: true });
      const pg = await c.newPage();
      await pg.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await pg.goto(url);
      await pg.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
      await pg.evaluate(() => document.getElementById('btn-capture').click());
      await pg.waitForFunction(() => !!AR.lastPhotoBlob, null, { timeout: 30000 });
      return { c, pg };
    }

    console.log('\n[실행 가드] 안드로이드 크롬: 저장 → .jpg 다운로드 (갤러리 표시)');
    {
      const { c, pg } = await savePage(UA.chromeAndroid);
      const [dl] = await Promise.all([
        pg.waitForEvent('download', { timeout: 5000 }).catch(() => null),
        pg.evaluate(() => document.getElementById('btn-photo-save').click()),
      ]);
      check('다운로드 발생', !!dl);
      if (dl) {
        const name = dl.suggestedFilename();
        const buf = fs.readFileSync(await dl.path());
        check('파일명 .jpg', /^chibion-\d{8}-\d{6}\.jpg$/.test(name), name);
        check('실제 JPEG 파일 (FF D8 FF)', buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff, `${buf.length} bytes`);
      }
      await c.close();
    }

    console.log('\n[실행 가드] 카카오톡 인앱: 저장 → 안내 + 기본 브라우저 열기');
    {
      const { c, pg } = await savePage(UA.kakaoAndroid);
      let downloaded = false; pg.on('download', () => { downloaded = true; });
      await pg.evaluate(() => document.getElementById('btn-photo-save').click());
      await pg.waitForTimeout(400);
      const box = await pg.evaluate(() => {
        const el = document.getElementById('inapp-save-notice');
        return { shown: !el.classList.contains('hidden'), text: document.getElementById('inapp-save-text').textContent };
      });
      check('조용히 실패하는 다운로드 없음', !downloaded);
      check('카카오톡 저장 안내 표시', box.shown && /카카오톡/.test(box.text), box.text);
      // Press the real button and record where the page tries to navigate (Navigation API).
      await pg.evaluate(() => {
        window.__navTargets = [];
        navigation.addEventListener('navigate', (e) => { window.__navTargets.push(e.destination.url); e.preventDefault(); });
      });
      await pg.evaluate(() => document.getElementById('btn-open-external').click());
      await pg.waitForTimeout(500);
      const target = (await pg.evaluate(() => window.__navTargets))[0] || null;
      check('기본 브라우저 열기 → kakaotalk://web/openExternal', /^kakaotalk:\/\/web\/openExternal\?url=http/.test(target || ''), target);
      await c.close();
    }
    // ---- 메뉴는 한 번에 하나 (사용자 요청 2026-12-23): 다른 버튼을 누르면 열린 창이 저절로 닫힌다 ----
    console.log('\n[실행 가드] 메뉴는 한 번에 하나 — 다른 버튼을 누르면 열린 창이 닫힘');
    {
      const mctx = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 664 } }); const mp = await mctx.newPage();
      await mp.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await mp.goto(url + '?test=1'); await mp.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 30000 });
      const r = await mp.evaluate(async () => {
        const click = (id) => document.getElementById(id).click(), open = () => Object.keys(MENU_PANELS).filter(menuPanelOpen).join();
        const ids = Object.keys(MENU_BUTTONS), main = ids.filter((id) => !id.endsWith('-shortcut')), bad = [];
        for (const a of main) for (const b of [...ids, 'btn-badge', 'btn-sound', 'btn-toggle-modes', 'btn-toggle-hud']) {
          closeMenuPanels(); click(a); const first = open(); click(b);
          const want = b === a ? '' : (MENU_BUTTONS[b] || ''); if (first !== MENU_BUTTONS[a] || open() !== want) bad.push(`${a}>${b}: ${first}>${open()}`);
        }
        closeMenuPanels(); click('btn-costume'); await Promise.resolve();
        const on = document.body.classList.contains('menu-open') && document.getElementById('btn-costume').classList.contains('menu-current');
        const seen = (el) => el.getClientRects().length > 0, buttons = () => [...document.querySelectorAll('#top-controls button')].filter(seen).map((b) => b.id);
        const strip = buttons().length;   // the 7 tools of 꾸미기 are the tabs of the dressing sheet
        closeMenuPanels(); await Promise.resolve();
        // the four-button phone menu (user 12-25)
        const tray = () => Object.keys(MENU_GROUPS).filter((k) => seen(MENU_GROUPS[k].tray)).join(), t = { main: buttons().join() };
        click('btn-group-dress'); t.dress = tray(); t.tools = buttons().length;
        click('btn-badge'); t.badge = tray(); click('btn-badge');
        click('btn-group-play'); t.play = tray(); click('btn-games'); await Promise.resolve(); t.games = [open(), tray()].join('/');
        click('btn-group-dress'); await Promise.resolve(); t.back = [open(), tray()].join('/');
        document.getElementById('canvas-container').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); t.away = tray();
        t.words = [...document.querySelectorAll('#top-controls button:not(#btn-toggle-modes)')].filter((b) => !/[가-힣A-Z]/.test([...b.children].filter((c) => !c.matches('.mg-wide, #btn-sound-icon')).map((c) => c.textContent).join(''))).map((b) => b.id).join();
        const level = state.level; state.level = 2; state.legacyLevel = 0; syncMenuLocks(); t.locks = [...document.querySelectorAll('[data-lock]')].map((b) => b.dataset.lock).join(); state.level = level; syncMenuLocks();
        return { bad, on, strip, t, off: !document.body.classList.contains('menu-open') };
      });
      check('어떤 메뉴에서 어떤 버튼을 눌러도 누른 것만 열림', !r.bad.length, r.bad.slice(0, 4).join(' | '));
      check('폰: 꾸미기 창이 열리면 도구 8개가 시트의 탭으로 남아 계속 눌림, 닫으면 원래대로', r.on && r.strip === 8 && r.off, JSON.stringify(r));
      check('폰 메뉴: 꾸미기·놀기·AR·설정 네 개, 묶음 열기·전환·바깥 눌러 닫기, 잠긴 도구의 레벨 표시, 모든 버튼에 글자',
        r.t.main === 'btn-group-dress,btn-group-play,btn-ar,btn-sound' && r.t.dress === 'dress' && r.t.tools === 12 && r.t.badge === 'dress' && r.t.play === 'play'
        && r.t.games === 'games/play' && r.t.back === '/dress' && r.t.away === '' && !r.t.words && r.t.locks === 'Lv.3', JSON.stringify(r.t));
      // Dressing on a phone (user 12-25): the sheet leaves room, and Chibion from the hat to the feet stands inside that room.
      for (const [w, h] of [[390, 844], [390, 664], [360, 640], [844, 390], [1536, 695], [820, 1180]]) { // the last two: computer and tablet, same menu since 12-29
        await mp.setViewportSize({ width: w, height: h }); await mp.waitForTimeout(300);
        const d = await mp.evaluate(async () => {
          const out = [], frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((q) => requestAnimationFrame(q)); };
          for (const id of ['btn-costume', 'btn-accessory', 'btn-emote', 'btn-fur', 'btn-color-studio', 'btn-bg']) {
            closeMenuPanels(); document.getElementById(id).click(); await Promise.resolve();
            for (let i = 0; i < 40 && DRESS.k < 0.985; i++) await frames(1);
            camera.updateMatrixWorld();
            const at = (x, y) => { const v = new THREE.Vector3(x, y, 0).project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
            const r = document.getElementById(MENU_PANELS[MENU_BUTTONS[id]].el).getBoundingClientRect(), side = r.left > 0;
            const head = at(0, 2.9)[1], feet = at(0, 0)[1], left = at(-1, 1.8)[0], right = at(1, 1.8)[0];
            const ok = head > -4 && left > -4 && (side ? right < r.left + 4 && feet < innerHeight : feet < r.top + 4 && right < innerWidth + 4) && feet - head > innerHeight * 0.38;
            if (!ok || !document.body.classList.contains('dress-open')) out.push([id, head, feet, left, right, r.left, r.top].map((v) => typeof v === 'number' ? Math.round(v) : v).join());
          }
          closeMenuPanels(); await Promise.resolve();
          for (let i = 0; i < 60 && DRESS.k > 0; i++) await frames(1);
          if (camera.view && camera.view.enabled) out.push('view stays shifted');
          return out;
        });
        check(`꾸미기 ${w}×${h}: 창 6개 모두 치비언이 모자부터 발까지 보임, 닫으면 화면 원래대로`, d.length === 0, d.join(' / '));
      }
      // Computer = phone (user 12-29): the same four buttons, trays and tools, and the strips a finger swipes turn with the wheel
      const menu = async (w, h) => { await mp.setViewportSize({ width: w, height: h }); await mp.waitForTimeout(200); return mp.evaluate(() => {
        const seen = (sel) => [...document.querySelectorAll(sel)].filter((el) => el.getClientRects().length).map((el) => el.id).join(), o = { first: seen('#top-controls button, #hud-profile button, #action-dock button') };
        for (const g of ['dress', 'play']) { document.getElementById(`btn-group-${g}`).click(); o[g] = seen('#top-controls .menu-group button'); } setMenuTray(null); return JSON.stringify(o); }); };
      const onPhone = await menu(390, 844), onPc = await menu(1536, 695);
      const wheel = await mp.evaluate(async () => { document.getElementById('btn-costume').click(); await Promise.resolve(); const c = document.querySelector('#costume-panel .sheet-chips'); c.scrollLeft = 0; c.firstChild.dispatchEvent(new WheelEvent('wheel', { deltaY: 90, bubbles: true, cancelable: true })); const at = c.scrollLeft; closeMenuPanels(); return at; });
      check('컴퓨터 화면의 버튼과 도구가 휴대폰과 같음, 옆으로 넘기는 줄은 마우스 휠로 움직임', onPhone === onPc && /btn-group-dress/.test(onPc) && !/shortcut|toggle-modes/.test(onPc) && wheel > 40, [onPhone, onPc, wheel].join(' / '));
      await mp.setViewportSize({ width: 390, height: 664 });
      const rules = await mp.evaluate(() => {
        const out = [], count = () => document.querySelectorAll('#mini-start-description li').length;
        for (const [start, exit] of [[lpStart, lpExit], [csStart, csExit], [cfStart, cfExit], [bcStart, bcExit], [hpStart, hpExit], [llStart, llExit]]) { start(); out.push(count()); exit(); }
        rbjPrepare(); out.push(count()); document.getElementById('mini-start-cancel').click();
        return out.join();
      });
      check('게임 시작 카드 7개: 규칙이 한 줄씩 네 개 (골든볼 후프는 버저비터까지 다섯 개)', rules === '4,4,4,4,5,4,4', rules);
      const gates = await mp.evaluate(() => {
        const out = [], gate = document.getElementById('mini-start-gate');
        for (const [id, start, on] of [['lucky-pop', lpStart], ['cup-shuffle', csStart], ['card-flip', cfStart], ['baccarat', bcStart], ['hoop', hpStart], ['lucky-link', llStart], ['rbj-game', rbjPrepare]]) {
          start(); const game = document.getElementById(id);
          if (!game.classList.contains('open')) out.push(id + ': 게임이 아직 안 열림');
          if (!gate.contains(document.elementFromPoint(innerWidth / 2, innerHeight / 2))) out.push(id + ': 시작 카드가 가려짐');
          document.getElementById('mini-start-cancel').click(); if (game.classList.contains('open') || gameOpen()) out.push(id + ': 나가기 뒤에도 남음');
        }
        return out;
      });
      check('시작 카드는 7개 모두 로비가 아니라 게임 화면 위에 뜨고, 나가기로 닫힘 (사용자 보고 12-25 블랙잭)', gates.length === 0, gates.join(' / '));
      const sticky = await mp.evaluate(async () => {
        const out = []; state.level = 50; renderCostumeGrid(); renderAccessoryGrid();
        for (const [open, grid, wear] of [[() => toggleCostumePanel(true), 'costume-grid', () => setCostume('t_fisher')], [() => toggleAccessoryPanel(true), 'accessory-grid', () => { setCostume(null); ['hat', 'sunglasses', 'scarf', 'wings', 'fan'].forEach((i) => { if (accEquipped[ACC_BY_ID[i].slot] !== i) equipAccessory(i); }); }]]) {
          open(); wear(); const el = document.getElementById(grid); Object.assign(el.style, { maxHeight: '240px', overflowY: 'auto' }); /* Tailwind may be blocked here */ el.scrollTop = el.scrollHeight; await new Promise((r) => requestAnimationFrame(r));
          const at = el.scrollTop, row = el.querySelector('.color-row'), a = row.getBoundingClientRect(), b = el.getBoundingClientRect();
          if (at < 50 || Math.abs(a.top - b.top) > 2 || a.height < 38 || a.height > 60) out.push([grid, at, a.top - b.top, a.height].map(String).join());
          if (grid === 'accessory-grid' && !row.querySelector('.color-dot').dataset.color.startsWith('fan:')) out.push('방금 고른 소품이 맨 앞이 아님');
          row.querySelectorAll('.color-dot')[1].click(); await new Promise((r) => requestAnimationFrame(r)); if (Math.abs(el.scrollTop - at) > 2) out.push(grid + ' 목록이 튐 ' + (el.scrollTop - at));
        }
        closeMenuPanels(); return out;
      });
      check('색 고르기 줄: 목록을 맨 아래로 내려도 위에 붙어 있고, 색을 골라도 목록이 안 움직임', sticky.length === 0, sticky.join(' / '));
      // 치비언 팡 has its own page. Sideways its start button was below the screen until the card got two columns.
      const pp = await mctx.newPage(); await pp.setViewportSize({ width: 740, height: 360 }); await pp.goto(url + 'pang.html?test=1', { waitUntil: 'domcontentloaded' });
      const pr = await pp.evaluate(() => ({ rules: document.querySelectorAll('#pangRules li').length, h: document.querySelector('#readyModal > div').offsetHeight,
        row: document.getElementById('startBtn').offsetTop - document.querySelector('#readyModal a').offsetTop }));
      check('치비언 팡 시작 카드: 규칙 네 개, 가로 화면에서도 두 버튼이 한 줄로 화면 안', pr.rules === 4 && pr.h <= 344 && Math.abs(pr.row) < 6, JSON.stringify(pr));
      await pp.close();
      // The candy look (user 12-25) and the game effects, which never touch a score.
      const lp = await mctx.newPage(), lerr = []; lp.on('pageerror', (e) => lerr.push(e.message));
      await lp.route('**/three.min.js', (q) => q.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await lp.goto(url + '?test=1'); await lp.waitForFunction(() => window.GameEffects && renderer.info.render.frame > 2, null, { timeout: 30000 });
      const lk = await lp.evaluate(async () => {
        cfStart(); document.getElementById('mini-start-begin').click(); await Promise.resolve();
        const stage = GameEffects.stage.visible, i = 0, j = CF.deck.findIndex((c, x) => x && c.rank === CF.deck[0].rank); cfFlip(i); cfFlip(j);
        const out = { stage, score: CF.score, flying: GameEffects.flying > 0, icons: [...document.querySelectorAll('.lk-btn')].filter((b) => b.querySelector('.lk-icon path, .lk-icon circle')).length, touch: document.getElementById('btn-clay').innerText.trim() };
        cfExit(); return out;
      });
      await lp.waitForTimeout(100);
      check('캔디 화면: 아이콘 25개, 게임 무대와 효과가 켜지고 점수는 그대로, 나가면 무대가 꺼짐, 오류 없음',
        lk.stage && lk.score === 120 && lk.flying && lk.icons === 25 && /촉감$/.test(lk.touch) && !lerr.length && !(await lp.evaluate(() => GameEffects.stage.visible)), JSON.stringify([lk, lerr]));
      await lp.close();
      // Sideways phones: the prop and costume lists were 0 px high (found 2026-12-25). This page has no Tailwind (CDN blocked),
      // so the utility classes that matter for the panel height are given here.
      await mp.addStyleTag({ content: '.fixed{position:fixed}.flex{display:flex}.flex-col{flex-direction:column}.grid{display:grid}.grid-cols-4{grid-template-columns:repeat(4,1fr)}.grid-cols-2{grid-template-columns:1fr 1fr}.overflow-y-auto{overflow-y:auto}.hidden{display:none}aside{box-sizing:border-box;width:340px;right:12px}' });
      const low = [];
      for (const [width, height, want] of [[844, 390, 150], [740, 360, 120], [568, 320, 70]]) {
        await mp.setViewportSize({ width, height });
        low.push(...await mp.evaluate(async (want) => {
          const bad = [];
          for (const [button, panel, list] of [['btn-accessory', 'accessory-panel', 'accessory-grid'], ['btn-costume', 'costume-panel', 'costume-grid'], ['btn-color-studio', 'color-studio-panel', 'color-studio-grid'], ['btn-fur', 'texture-panel', 'texture-panel'], ['btn-bg', 'bg-panel', 'bg-panel']]) {
            closeMenuPanels(); document.getElementById(button).click(); await Promise.resolve(); syncMenuOpen();
            const h = document.getElementById(list).clientHeight, p = document.getElementById(panel), scrolls = [p, ...p.children].some((el) => getComputedStyle(el).overflowY === 'auto') ? 'auto' : 'no scroll'; // the dressing sheet scrolls its list, not itself
            if (h < want || scrolls !== 'auto' || p.offsetTop + p.offsetHeight > innerHeight) bad.push(`${innerWidth}x${innerHeight} ${panel} list ${h} bottom ${p.offsetTop + p.offsetHeight} ${scrolls}`);
          }
          closeMenuPanels(); return bad;
        }, want));
      }
      check('가로로 돌린 폰: 소품·코스튬·컬러·질감·배경 목록이 보이고 화면 밖으로 안 넘침', !low.length, low.join(' | '));
      await mctx.close();
    }

    console.log('\n[실행 가드] 뽁뽁이는 전부 터뜨릴 수 있음 — 회전하며 하나씩 눌러 개수를 끝까지 채움');
    {
      const bctx = await browser.newContext({ locale: 'ko-KR', viewport: { width: 412, height: 780 } }), bp = await bctx.newPage();
      await bp.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await bp.goto(url);
      await bp.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3 && camera.position.length() > 1 && progressStorageReady, null, { timeout: 60000 });
      const r = await bp.evaluate(() => {
        renderer.setAnimationLoop(null); // the camera is set by hand, inside the limits a finger has
        stopEmote(); headPivot.rotation.x = 0.4; leftArmPivot.rotation.z = -1.6; // entry in the middle of a move must not change the wrap
        enterBubbleMode();
        const o = { total: BUBBLE.total, head: headPivot.rotation.x, arm: leftArmPivot.rotation.z };
        headPivot.rotation.set(0, 0, 0); leftArmPivot.rotation.z = -ARM_BASE_ANGLE; // the pose the figure returns to
        scene.updateMatrixWorld(true);
        // presses go through the app's own touch code; only what the presses do besides popping is silenced
        SoundFX.bubblePop = () => {}; spawnParticles = () => {}; addTouchAffection = () => {}; updateBubbleCount = () => {};
        const w = new THREE.Vector3(), nm = new THREE.Vector3(), v = new THREE.Vector3(), rect = renderer.domElement.getBoundingClientRect();
        const radius = zoomLevelToRadius(50), lookY = 1.18, [lo, hi] = phiRange(radius, lookY); o.presses = 0;
        // second round for the few whose middle lies in a crease: press their open edge, as a finger rubbing over them does
        const spots = [[0, 0]].concat([0, 1, 2, 3, 4, 5, 6, 7].map((q) => [Math.cos(q * Math.PI / 4) * 0.6, Math.sin(q * Math.PI / 4) * 0.6])), side = new THREE.Vector3(), up = new THREE.Vector3();
        for (const round of [0, 1]) for (const f of [0.55, 0.3, 0.8, 0.05, 0.97]) for (let i = 0; i < 12 && BUBBLE.popped < BUBBLE.total; i++) {
          const th = i / 12 * Math.PI * 2, ph = lo + (hi - lo) * f;
          camera.position.set(radius * Math.sin(ph) * Math.sin(th), lookY + radius * Math.cos(ph), radius * Math.sin(ph) * Math.cos(th));
          camera.lookAt(0, lookY, 0); camera.updateMatrixWorld(true);
          BUBBLE.sets.forEach((s) => { for (let k = 0; k < s.count; k++) {
            if (s.popped[k]) continue;
            w.set(s.p[k * 3], s.p[k * 3 + 1], s.p[k * 3 + 2]).applyMatrix4(s.mesh.matrixWorld);
            nm.set(s.n[k * 3], s.n[k * 3 + 1], s.n[k * 3 + 2]).transformDirection(s.mesh.matrixWorld);
            if (nm.dot(v.copy(camera.position).sub(w).normalize()) < 0.35) continue;
            side.set(nm.z, 0, -nm.x).normalize(); up.crossVectors(nm, side);
            for (const [a, b] of round ? spots : spots.slice(0, 1)) {
              v.copy(w).addScaledVector(side, a * BUBBLE_R).addScaledVector(up, b * BUBBLE_R).project(camera); if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue;
              o.presses++; bubblePointerStart(rect.left + (v.x + 1) / 2 * rect.width, rect.top + (1 - v.y) / 2 * rect.height); bubblePointerEnd();
              if (s.popped[k]) break;
            }
          } });
        }
        o.popped = BUBBLE.popped; o.left = []; BUBBLE.sets.forEach((s, j) => { for (let k = 0; k < s.count; k++) if (!s.popped[k]) o.left.push([j, ...w.set(s.p[k * 3], s.p[k * 3 + 1], s.p[k * 3 + 2]).applyMatrix4(s.mesh.matrixWorld).toArray().map((q) => +q.toFixed(2))]); }); return o;
      });
      check('뽁뽁이 개수 = 실제로 눌러 터뜨린 개수 (몸속에 파묻힌 방울 없음, 예전 1937개 중 588개)', r.total > 1150 && r.popped === r.total, JSON.stringify(r));
      check('동작 중에 들어가도 방울 배치가 자세에 휘둘리지 않고 자세는 그대로 돌아옴', Math.abs(r.head - 0.4) < 1e-6 && Math.abs(r.arm + 1.6) < 1e-6, JSON.stringify(r));
      const f = await bp.evaluate(() => {
        const o = { started: BubbleParty.on, called: document.documentElement.classList.contains('bubble-all') };
        const run = (sec) => { for (let i = 0; i < sec / 0.1; i++) BubbleParty.frame(0.1); }, shown = () => { let n = 0; const m = new THREE.Matrix4(); BUBBLE.sets.forEach((s) => { for (let i = 0; i < s.count; i++) { s.inst.getMatrixAt(i, m); if (m.getMaxScaleOnAxis() > 1e-6) n++; } }); return n; };
        const inScene = () => scene.children.filter((c) => c.isInstancedMesh && c.userData.isBubble).length;
        run(BubbleParty.BURST + 0.3); o.flying = BubbleParty.flying; o.bare = shown(); o.banner = document.getElementById('bubble-party').textContent;
        run(BubbleParty.END); o.ended = !BubbleParty.on && inScene() === 0 && shown() === 0 && BUBBLE.popped === BUBBLE.total;
        resetBubbles(); o.fresh = BUBBLE.popped === 0 && shown() === BUBBLE.total && !document.documentElement.classList.contains('bubble-all');
        const last = () => BUBBLE.sets.forEach((s) => { for (let i = 0; i < s.count; i++) if (!s.popped[i]) popBubble(s, i); });
        last(); run(BubbleParty.BURST + 0.3); o.again = BubbleParty.flying > 0; exitBubbleMode(); o.left = !BubbleParty.on && inScene() === 0;
        enterBubbleMode(); last(); resetBubbles(); o.cut = !BubbleParty.on && shown() === BUBBLE.total; exitBubbleMode();
        return o;
      });
      check('마지막 방울 → 축하 연출 시작, 비눗방울이 날고 포장이 벗겨짐, 개수 안내', f.started && f.called && f.flying > 150 && f.bare === 0 && f.banner.includes(`${r.total}개`), JSON.stringify(f));
      check('축하 연출은 스스로 끝나고, 원래대로·나가기로 중간에 끊어도 남는 것이 없음', f.ended && f.fresh && f.again && f.left && f.cut, JSON.stringify(f));
      check('본 서버에는 시험용 \'5개만 남기기\' 버튼이 없음', await bp.evaluate(() => !document.getElementById('btn-bubble-few')));
      await bctx.close();
    }

    console.log('\n[실행 가드] 촉감 모드 친밀도 — 찰흙(누르기·꾹)·뽁뽁이 적립, 쓰다듬기보다 빠르지 않음');
    {
      const tctx = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } }), tp = await tctx.newPage();
      await tp.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await tp.goto(url);
      await tp.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3 && camera.position.length() > 1 /* the first counted frames are warm-up renders, before the view is set */ && progressStorageReady, null, { timeout: 20000 });
      const r = await tp.evaluate(() => {
        // stepped clock, all in one task: the render loop never runs in between
        const real = performance.now, o = {}; let now = real.call(performance); performance.now = () => now;
        const total = () => state.level * 100 + state.affection, gain = (fn) => { const t = total(); now += 5000; fn(); return +(total() - t).toFixed(2); };
        const hold = (sec) => { for (let i = 0; i < sec * 20; i++) { now += 50; updateClay(0.05); } };
        try {
          stopEmote(); state.level = 1; state.affection = 0;
          enterClayMode();
          // first solid spot below the top edge: the breathing pose decides what is under a fixed offset, and a gap there gave 0 (failed on main too)
          const x = innerWidth / 2, solid = (px) => [-6, 0, 6].every((d) => clayPick(x, px + d));
          const aim = (below) => { scene.updateMatrixWorld(true); let v = innerHeight * 0.2; while (v < innerHeight * 0.9 && !clayPick(x, v)) v += 8; v += below; while (v < innerHeight * 0.9 && !solid(v)) v += 4; return v; };
          let y = aim(60);
          o.press = gain(() => { clayPointerStart(x, y); clayPointerEnd(); });
          o.hold5 = gain(() => { clayPointerStart(x, y); hold(5); clayPointerEnd(); });
          o.miss = gain(() => { clayPointerStart(2, 2); hold(3); clayPointerEnd(); });
          o.shown = [...document.querySelectorAll('#clay-toolbar .touch-gain')].map((e) => e.textContent).join(); o.sum = TOUCH_PLAY.gain.toFixed(1);
          for (let i = 0; i < 40; i++) { buildKneadTargets(new THREE.Vector3()); applyKnead(1); }   // knead until finished
          const yb = y; y = aim(6);   // 40 full presses leave a lump about 25 px high
          clayPointerStart(x, y); hold(12);   // the finger's own dent is packed flat again first
          o.done = gain(() => hold(5)); clayPointerEnd();
          o.mash = gain(() => { for (let i = 0; i < 150; i++) { clayPointerStart(x, y); clayPointerEnd(); now += 1000 / 15; } });   // 15 taps/s for 10 s
          clayReset(); y = yb; state.level = 4; state.affection = 99.95;
          clayPointerStart(x, y); clayPointerEnd();
          o.up = [state.level, state.clayMode, state.accessoryPanelOpen, isOpen('acc', 'duckling')]; o.card = document.getElementById('level-card').classList.contains('open');
          exitClayMode();

          enterBubbleMode(); o.zero = TOUCH_PLAY.gain; state.level = 1; state.affection = 0;
          o.pop = gain(() => { bubblePointerStart(x, y); bubblePointerEnd(); });
          o.again = gain(() => { bubblePointerStart(x, y); bubblePointerEnd(); });
          o.scrub = gain(() => { BUBBLE.sets.forEach((s) => s.popped.fill(0)); const n0 = BUBBLE.popped;
            bubblePointerStart(x, y);
            for (let i = 1; i <= 600; i++) { now += 1000 / 60; bubblePointerMove(x + Math.sin(i / 5) * 110, y + i / 600 * 330); }
            bubblePointerEnd(); o.popped = BUBBLE.popped - n0; });
          state.level = 9; state.affection = 99.98; resetBubbles(); now += 5000;
          bubblePointerStart(x, y); bubblePointerEnd();
          o.bubbleUp = [state.level, BUBBLE.on, state.costumePanelOpen]; exitBubbleMode();
        } finally { performance.now = real; }
        return o;
      });
      check('찰흙: 누를 때 1.2, 꾹 누르는 동안 1초마다 1.8, 빈 곳은 0', r.press === 1.2 && r.hold5 >= 8.4 && r.hold5 <= 10.2 && r.miss === 0, JSON.stringify(r));
      check('찰흙: 다 뭉쳐져 더 안 변하면 계속 누르고 있어도 0', r.done === 0, JSON.stringify(r));
      check('뽁뽁이: 방울 하나 0.4, 이미 터진 방울은 0', r.pop === 0.4 && r.again === 0, JSON.stringify(r));
      check('연타·문지르기 10초 ≤ 쓰다듬기(36) + 첫 1회분', r.mash > 30 && r.mash <= 37.5 && r.popped > 200 && r.scrub <= 37.5, JSON.stringify(r));
      check('도구줄에 이번에 쌓인 친밀도 표시, 모드에 들어갈 때 0부터', r.shown === `❤️ 친밀도 +${r.sum}` && r.sum > 3 && r.zero === 0, JSON.stringify(r));
      check('촉감 모드 중 레벨업해도 모드가 꺼지지 않음 (해금 · 카드 안내)', r.card && r.up.join() === '5,true,false,true' && r.bubbleUp.join() === '10,true,false', JSON.stringify(r));

      const w = await tp.evaluate(() => {
        const real = performance.now, o = {}; let now = real.call(performance) + 100000; performance.now = () => now;
        const total = () => state.affection, gain = (wait, fn) => { now += wait; const t = total(); fn(); return total() - t; };
        const costume = (id) => document.querySelector(`#costume-grid [data-cos="${id}"], [data-cos="${id}"]`).click();
        const prop = (id) => document.querySelector(`[data-acc="${id}"]`).click();
        try {
          clearAccessories(); if (COS.active) setCostume(null);
          state.level = 30; state.affection = 1; const need = LevelPlan.need(30), pt = (v) => Math.round(v / 100 * need * 10) / 10;
          renderCostumeGrid(); renderAccessoryGrid();
          const [c1, c2] = COSTUMES.filter((c) => costumeUnlocked(c) && c.group !== 'halloween').map((c) => c.id);
          const [p1, p2] = ACCESSORIES.filter((a) => a.slot === 'hand' && accessoryItemUnlocked(a) && ITEM_ACTIONS[a.id]).map((a) => a.id);
          o.on = pt(gain(5000, () => costume(c1)));
          o.off = pt(gain(5000, () => costume(c1)));
          o.same = pt(gain(5000, () => costume(c1)));
          o.next = pt(gain(5000, () => costume(c2)));
          o.fast = pt(gain(500, () => prop(p1)));
          o.prop = pt(gain(5000, () => prop(p2)));
          o.back = pt(gain(61000, () => costume(c1)));
          setCostume(null); renderAccessoryGrid();
          const press = () => { pressItemAction(); if (!ITEM_MENU.el.hidden) ITEM_MENU.list.querySelector(`[data-move="${p2}"]`).click(); };
          o.move = pt(gain(5000, press)); o.moveAgain = pt(gain(5000, press)); o.moveLater = pt(gain(31000, press));
          o.shown = document.querySelectorAll('.play-gain').length;
          clearAccessories();
        } finally { performance.now = real; }
        return o;
      });
      check('갈아입기 +3(벗기 0, 같은 것은 1분에 한 번, 3초에 한 번) · 상호작용 +5(같은 동작은 30초에 한 번)',
        w.on === 3 && w.off === 0 && w.same === 0 && w.next === 3 && w.fast === 0 && w.prop === 3 && w.back === 3 && w.move >= 5 && w.move <= 5.2 && w.moveAgain <= 0.2 && w.moveLater >= 5 && w.moveLater <= 5.2 && w.shown === 6, JSON.stringify(w));
      await tctx.close();
    }

    console.log('\n[실행 가드] 미니게임 해금 레벨·친밀도 보상 — 해금표 레벨 · 화면 숫자 = 게이지 · 치비언 팡! 정산');
    {
      const gctx = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } }), gp = await gctx.newPage();
      await gp.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      const up = () => gp.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3 && progressStorageReady, null, { timeout: 20000 });
      await gp.goto(url); await up();
      const r = await gp.evaluate(() => {
        const locked = (lv) => { state.level = lv; openGamePicker(); return [...document.querySelectorAll('#game-picker .gp-locked')].map((b) => b.dataset.game).sort().join(); };
        const out = { l1: locked(1), l8: locked(8), l14: locked(14), l17: locked(17) };
        locked(5); document.querySelector('#game-picker [data-game="duel"]').click();
        out.blocked = !BC.on && document.getElementById('game-picker').classList.contains('open') && toastTextEl.textContent.includes('Lv.14');
        // the tiles follow one rule: they stand in unlock order, two games to start, one at Lv.2, then one at every third level
        out.order = [...document.querySelectorAll('#game-picker .gp-item')].map((b) => lockLevel('game', b.dataset.game)).join();
        closeGamePicker(); state.level = 1; state.affection = 0;
        out.text = payGameReward(gameReward('card', 650, 25)); out.gauge = Math.round(state.affection * 100) / 100;
        out.cap = gameReward('pop', 1e6, 25); out.zero = [gameReward('cup', 0), payGameReward(0)];
        state.affection = 80; out.up = payGameReward(46); out.after = [state.level, Math.round(state.affection)];
        state.level = 10; state.affection = 0; saveProgress(); return out;
      });
      check('게임은 하나씩: 카드 2 · 링크 5 · 농구 8 · 팡 11 · 배틀 14 · 블랙잭 17', r.l1 === 'card,duel,hoop,link,pang,russian-blackjack' && r.l8 === 'duel,pang,russian-blackjack' && r.l14 === 'russian-blackjack' && r.l17 === '', JSON.stringify(r));
      check('게임 버튼은 열리는 레벨 순서로 놓임 (1·1·2·5·8·11·14·17)', r.order === '1,1,2,5,8,11,14,17', r.order);
      check('잠긴 게임을 누르면 시작되지 않고 필요한 레벨 안내', r.blocked, JSON.stringify(r));
      check('결과 화면 숫자 = 오른 친밀도, 최대 250, 0점은 0 · 넘친 점수는 다음 레벨 기준으로 이어짐', r.text === '+90' && r.gauge === 90 && r.cap === 250 && r.zero[0] === 0 && r.zero[1] === '+0' && r.up === '+46 · Lv.2!' && r.after[0] === 2 && r.after[1] === 20, JSON.stringify(r));
      await gp.goto(url + 'pang.html'); await gp.waitForURL(url, { timeout: 60000 }); await up();
      check('Lv.10에서 pang.html 직접 접속 → 치비언으로 돌아와 안내', await gp.evaluate(() => toastTextEl.textContent.includes('Lv.11')));
      await gp.evaluate(() => { state.level = 11; state.affection = 0; saveProgress(); localStorage.setItem('chibion-pang-reward', '97'); });
      await gp.reload(); await up();
      const c = await gp.evaluate(() => [state.level, Math.round(state.affection), localStorage.getItem('chibion-pang-reward')]);
      check('치비언 팡! 보상은 돌아왔을 때 한 번만 정산', c[0] === 11 && c[1] === Math.round(97 / 700 * 100) && c[2] === null, JSON.stringify(c));
      await gp.goto(url + 'pang.html'); await gp.waitForTimeout(500);
      check('Lv.11이면 pang.html이 열림', gp.url().endsWith('/pang.html') && await gp.locator('#startBtn').count() === 1);
      await gctx.close();
    }

    console.log('\n[실행 가드] 전수 점검에서 고친 것 — 두 탭 저장 · 뒤로가기 · 가려진 소품 · 이모티콘 소품 · 돋보기 · 레고 · 할로윈 피부색');
    {
      const actx = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } }), a = await actx.newPage(), b = await actx.newPage();
      const up = (p) => p.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3 && progressStorageReady, null, { timeout: 40000 });
      for (const p of [a, b]) await p.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await a.goto(url); await up(a); await b.goto(url); await up(b);
      // tab A is older: whatever it saves later must not undo what tab B earned
      await b.evaluate(() => { state.level = 12; state.affection = 40; saveProgress(); });
      await a.evaluate(() => { state.affection = 3; saveProgress(); });
      const lv = await b.evaluate(() => JSON.parse(localStorage.getItem('chibion-progress-v1')).level);
      check('두 탭: 먼저 연 탭이 나중에 저장해도 다른 탭에서 올린 레벨이 남음', lv === 12, String(lv));
      await b.close();

      await a.goto(url + '?test=1'); await up(a);
      await a.evaluate(() => { cfStart(12); });
      await a.waitForFunction(() => history.state && history.state.chibionGame, null, { timeout: 60000 });
      await a.goBack().catch(() => {}); await a.waitForTimeout(600);
      const back = await a.evaluate(() => [typeof gameOpen === 'function' && gameOpen(), location.search]).catch((e) => [String(e)]);
      check('게임 중 휴대폰 뒤로가기 = 사이트를 떠나지 않고 게임만 닫힘', back[0] === false && back[1] === '?test=1', JSON.stringify(back));

      const r = await a.evaluate(async () => {
        const o = {}; renderer.setAnimationLoop(null); const draw = renderer.render; renderer.render = () => {}; // poses only: drawing every step takes minutes here
        const step = (n) => { const d = clock.getDelta; clock.getDelta = () => { clock.elapsedTime += 1 / 30; return 1 / 30; }; for (let i = 0; i < n; i++) animate(performance.now()); clock.getDelta = d; };
        // love: nothing worn may stand in front of the heart's face
        o.heart = [null, 't_seoul', 'chuseok', 'ref_hanfu'].map((id) => { setCostume(id); step(8); startEmote('love'); step(36); const z = propHeart.position.z; stopEmote(); return +z.toFixed(2); });
        setCostume(null); step(8); startEmote('love'); step(4); o.plain = +propHeart.position.z.toFixed(2); stopEmote();
        // the lens stops on the eye
        equipAccessory('magnifier'); step(30); document.getElementById('btn-item-action').click(); step(24); scene.updateMatrixWorld(true);
        const lens = []; ACC_BY_ID.magnifier.group.traverse((m) => { if (m.name === 'magnifier_lens') lens.push(m); });
        const L = lens[0].getWorldPosition(new THREE.Vector3()), E = eyeRightNormal.getWorldPosition(new THREE.Vector3());
        o.lens = +Math.hypot(L.x - E.x, L.y - E.y).toFixed(3); step(80); clearAccessories();
        // a hand prop covered by a costume comes back with one tap, and its action button returns with it
        equipAccessory('hammer'); step(4); const act = () => document.getElementById('btn-item-action').style.display !== 'none';
        o.act = [act()]; setCostume('chuseok'); step(4); setCostume(null); step(4); o.act.push(act()); clearAccessories();
        // lego: no body brick through the nutcracker's trousers, ears lose an angry tint without a rebuild
        setCostume('ref_nutcracker'); setTexture('brick', { silent: true }); step(4);
        const m4 = new THREE.Matrix4(), v = new THREE.Vector3(); let low = 0;
        TEXTURE.bricks.filter((k) => (k.mesh.userData.texOrig || k.mesh.material) === matTorso).forEach((k) => { for (let i = 0; i < k.inst.count; i++) { k.inst.getMatrixAt(i, m4); v.setFromMatrixPosition(m4); characterRoot.worldToLocal(k.mesh.localToWorld(v)); if (v.y < 0.55) low++; } });
        o.legBricks = low; setCostume(null); step(40);
        const ear = () => Array.from(TEXTURE.bricks.find((k) => k.inst.userData.tint).inst.instanceColor.array.slice(0, 3));
        const e0 = ear(); startEmote('angry'); step(50); const e1 = ear(); stopEmote(); step(30); const e2 = ear();
        const far = (p, q) => Math.max(...p.map((x, i) => Math.abs(x - q[i])));
        o.ear = [+far(e0, e1).toFixed(2), +far(e0, e2).toFixed(2)]; setTexture('clay', { silent: true });
        // costume skin keeps its hue on the textures that bring their own colours, and leaves nothing behind
        o.skin = ['crochet', 'terrazzo', 'galaxy'].map((t) => {
          setTexture(t, { silent: true }); step(2); const mat = { crochet: CROCHET_TEXTURE, terrazzo: TERRAZZO_TEXTURE, galaxy: GALAXY_TEXTURE }[t].materials.face, before = mat.color.clone();
          setCostume('zombie'); step(2); const g = mat.color.g / before.g > mat.color.r / before.r + 0.03; setCostume(null); step(2);
          return g && Math.abs(mat.color.r - before.r) < 1e-4; });
        setTexture('clay', { silent: true }); renderer.render = draw;
        return o;
      });
      check('사랑해: 옷 없으면 하트 제자리(0.34), 앞이 튀어나온 옷이면 하트가 그 앞으로', r.plain === 0.34 && r.heart[0] === 0.34 && r.heart[1] > 0.45 && r.heart[2] > 0.55 && r.heart[3] > 0.55, JSON.stringify(r));
      check('돋보기 렌즈가 눈앞에서 멈춤(중심 차이 ≤ 0.06)', r.lens <= 0.06, JSON.stringify(r));
      check('옷을 벗으면 손 소품의 동작 버튼도 돌아옴', r.act.every(Boolean), JSON.stringify(r));
      check('레고 + 호두까기: 바지 자리 몸 브릭 0 · 화난 귀 색이 1초 안에 풀림', r.legBricks === 0 && r.ear[0] > 0.2 && r.ear[1] < 0.02, JSON.stringify(r));
      check('좀비 피부색이 코바늘·테라조·은하수에서도 보이고 벗으면 원래 색', r.skin.every(Boolean), JSON.stringify(r));

      const g = await a.evaluate(() => { const o = { cup: [] };
        lpStart(); const w = 0.42; let min = 1e9, max = -1e9; camera.updateMatrixWorld(true); luckyPopFrame(0.001); camera.updateMatrixWorld(true);
        LP.slots.forEach((s) => [-w, w].forEach((dx) => { const p = s.pos.clone(); p.x += dx; p.z += w * 0.4; p.project(camera); min = Math.min(min, p.x); max = Math.max(max, p.x); }));
        o.trays = [min, max].map((n) => +n.toFixed(2)); lpExit(); o.tie = BC_BETS.tie.pay; return o; });
      check('럭키 팝: 세로 화면에서 통 9개가 화면 안', g.trays[0] >= -1 && g.trays[1] <= 1, JSON.stringify(g));

      // costumes that reach where a hat, a scarf or a bike goes: nothing may stick through, and all of it comes back
      const w = await a.evaluate(() => { const o = {}; renderer.setAnimationLoop(null); const draw = renderer.render; renderer.render = () => {};
        const step = (n) => { for (let i = 0; i < n; i++) animate(performance.now()); };
        const named = (n) => { let r = null; COS_CONTAINERS.forEach((c) => c.traverse((m) => { if (!r && m.name === n) r = m; })); return r; };
        const shown = (m) => { for (let q = m; q; q = q.parent) if (!q.visible) return false; return true; };
        // drawn corners of a fur group: [all, above the hat's edge, front ones below the ring]
        const fur = (root) => { const c = [0, 0, 0]; root.traverse((m) => { if (!m.isMesh || !shown(m)) return; const I = m.geometry.index, P = m.geometry.attributes.position; for (let i = 0; i < I.count; i++) { const k = I.getX(i), y = P.getY(k); c[0]++; if (y > 0.03) c[1]++; if (P.getZ(k) > 0.1 && y < -0.87) c[2]++; } }); return c; };
        const wear = (id) => { setCostume(null); clearAccessories(); setCostume(id); step(3); };
        wear('ref_lion'); const mane = named('lion_mane'), full = fur(mane);
        equipAccessory('zh_tiger'); step(2); o.maneHat = fur(mane)[1]; equipAccessory('scarf'); step(2); const both = fur(mane); o.maneBoth = [both[1], both[2]];
        clearAccessories(); step(2); o.maneBack = full[1] > 1000 && full[2] > 100 && fur(mane).join() === full.join();
        wear('t_vlog'); const eyes = () => COS.active.slotGroups.filter((g) => g.slot === 'eyes').some((g) => shown(g.group.children[0])); o.vlog = [eyes()];
        equipAccessory('zh_pig'); step(2); o.vlog.push(eyes()); equipAccessory('hat'); step(2); o.vlog.push(eyes());
        wear('ref_panda'); const ear = named('panda_ear'); o.panda = [shown(ear)]; ['hat', 'zh_dog'].forEach((h) => { equipAccessory(h); step(2); o.panda.push(shown(ear)); }); clearAccessories(); step(2); o.panda.push(shown(ear));
        wear('t_soccer'); let ball = null; COS.active.parts.floor.traverse((m) => { if (m.isMesh) ball = ball || m; }); const y = () => { scene.updateMatrixWorld(true); return ball.getWorldPosition(new THREE.Vector3()).y; };
        o.ball = [!!ball]; if (ball) { const y0 = y(); ['bike', 'moto'].forEach((r) => { equipAccessory(r); step(40); o.ball.push(Math.abs(y() - y0) < 0.01); }); }
        setCostume(null); clearAccessories(); renderer.render = draw; return o; });
      check('사자 갈기: 십이지 모자 위로 0 · 목도리를 덮는 수염 0 · 벗으면 그대로 돌아옴', w.maneHat === 0 && w.maneBoth.every((n) => n === 0) && w.maneBack, JSON.stringify(w));
      check('브이로거 선글라스는 십이지 모자에서만, 판다 귀는 모든 모자에서 숨음', w.vlog.join() === 'true,false,true' && w.panda.join() === 'true,false,false,true', JSON.stringify(w));
      check('축구공은 자전거·오토바이를 타도 받침대 위에 남음', w.ball.join() === 'true,true,true', JSON.stringify(w));

      // speed, memory and texture follow-up (user 2026-12-24: fix the remaining list)
      const x = await a.evaluate(() => { const o = {}; renderer.setAnimationLoop(null); const draw = renderer.render; renderer.render = () => {};
        const step = (n) => { for (let i = 0; i < n; i++) animate(performance.now()); };
        const find = (n) => { let r = null; COS_CONTAINERS.forEach((c) => c.traverse((q) => { if (!r && q.name === n) r = q; })); return r; };
        setCostume(null); clearAccessories(); setTexture('fur', { silent: true }); step(3);
        const tri = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
        o.furTri = FUR.shells.reduce((n, q) => n + tri(q.mesh.geometry), 0) / FUR.layers; o.furShared = FUR.shells.every((q) => q.mesh.geometry.attributes === q.base.geometry.attributes);
        setTexture('clay', { silent: true });
        const old = COSTUMES.filter((d) => !d.disposeOnUnequip && costumeUnlocked(d)); old.slice(0, 6).forEach((d) => { setCostume(d.id); step(1); });
        o.kept = old.filter((d) => d.parts).length; setCostume(old[0].id); step(1); let shownN = 0; Object.values(old[0].parts).forEach((g) => g.traverse((q) => { if (q.isMesh) shownN++; })); o.again = shownN > 5; setCostume(null); step(1);
        // a frame of 0.2 s takes 0.2 s off the game clock (the figure itself is held to 0.05 s)
        const real = clock.getDelta; clock.getDelta = () => 0.2; cfStart(12); CF.phase = 'play'; CF.open = []; const t0 = CF.time; step(5); o.cf = +(t0 - CF.time).toFixed(2); cfExit();
        lpStart(); LP.phase = 'play'; const t1 = LP.time; step(5); o.lp = +(t1 - LP.time).toFixed(2); lpExit(); clock.getDelta = real;
        const arms = [leftArmPivot, rightArmPivot].map((p) => p.children.find((q) => q.isMesh)), geo = arms.map((q) => q.geometry), faceGeo0 = faceMesh.geometry;
        setCostume('secret_genie'); step(30); o.genie = ['fur', 'brick', 'crochet'].map((t) => { setTexture(t, { silent: true }); step(30); return arms.every((q, i) => q.geometry !== geo[i] && Math.abs(q.quaternion.w) < 0.8); });
        setTexture('clay', { silent: true }); step(2); setCostume(null); step(2); o.genieBack = arms.every((q, i) => q.geometry === geo[i] && q.quaternion.w === 1 && q.position.length() === 0);
        setCostume('jackolantern'); step(2); o.jack = Object.keys(TEX_MODES).map((t) => { setTexture(t, { silent: true }); step(2); const worn = faceMesh.geometry !== faceGeo0 && faceMesh.visible; return t === 'clay' ? !worn : worn && !find('jack_head').children[0].visible && bangsMesh.geometry !== bangsGeo; });
        setTexture('chrome', { silent: true }); step(2); setCostume(null); step(2); o.jackBack = faceMesh.geometry === faceGeo0 && faceMesh.visible && !COS_FACE.mat && bangsMesh.geometry === bangsGeo; setTexture('clay', { silent: true });
        setCostume('zombie'); step(2); const st = find('zombie_ear_stitch'); o.stitch = [st.visible]; equipAccessory('zh_tiger'); step(2); o.stitch.push(st.visible); clearAccessories(); step(2); o.stitch.push(st.visible);
        setCostume('ref_pan'); step(2); const sky = find('pan_fairy'); o.fairy = [sky.scale.x]; equipAccessory('net'); step(2); o.fairy.push(sky.scale.x); equipAccessory('sword'); step(2); o.fairy.push(sky.scale.x); equipAccessory('balloons'); step(2); o.fairy.push(sky.scale.x);
        { clearAccessories(); step(2); scene.updateMatrixWorld(true); const fy = sky.children[0], box = new THREE.Box3(), own = new Set([...FUR_SKIN, matManeRing, matTailTip, matFace, matYellow]), sc = turntableGroup.getWorldScale(new THREE.Vector3()).x; o.fairyOwn = true;
          fy.traverse((q) => { if (!q.isMesh || q.userData.time) return; box.expandByObject(q); if (own.has(q.material)) o.fairyOwn = false; }); const z = box.getSize(new THREE.Vector3()); o.fairyBox = [z.x / sc, z.y / sc, box.max.x / sc, box.min.x / sc].map((v) => +v.toFixed(2)); }
        setCostume(null); clearAccessories(); renderer.render = draw; return o; });
      check('털 껍질: 한 겹 6만 삼각형 이하(예전 20만) · 몸과 같은 정점을 씀', x.furTri < 60000 && x.furShared, JSON.stringify(x));
      check('예전 코스튬은 최근 것만 메모리에 남고(3벌 이하) 다시 입으면 그대로 만들어짐', x.kept <= 3 && x.again, JSON.stringify(x));
      check('느린 기기: 한 프레임 0.2초면 게임 시간도 0.2초 흐름', Math.abs(x.cf - 1) < 0.02 && Math.abs(x.lp - 1) < 0.02, JSON.stringify(x));
      check('지니: 털·레고·코바늘에서도 팔을 굽힘 · 벗으면 원래 팔', x.genie.every(Boolean) && x.genieBack, JSON.stringify(x));
      check('잭오랜턴: 호박 머리와 앞머리가 모든 질감을 따름 · 벗으면 원래 얼굴', x.jack.every(Boolean) && x.jackBack, JSON.stringify(x));
      check('좀비 귀 꿰맨 자국은 귀와 함께 숨음 · 피터팬 요정은 잠자리채·풍선 반대편', x.stitch.join() === 'true,false,true' && x.fairy.join() === '1,-1,1,-1', JSON.stringify(x));
      check('피터팬 요정: 치비언의 재질을 쓰지 않는 자체 디자인 · 예전(폭 0.97, 높이 1.32)의 약 절반 · 칩 링과 화면 끝(1.55) 사이', x.fairyOwn && x.fairyBox[0] < 0.62 && x.fairyBox[1] < 0.72 && x.fairyBox[2] < 1.55 && x.fairyBox[3] > 0.9, JSON.stringify(x.fairyBox));
      await actx.close();
    }

    console.log('\n[실행 가드] 코스튬·소품 새 단장 — 색 고르기 · 저장 · 상호작용 동작이 끝나면 제자리 · 든 손은 가만히 (사용자 요청 2026-12-25)');
    {
      const wctx = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } }), w = await wctx.newPage(), errs = [];
      w.on('pageerror', (e) => errs.push(e.message)); w.on('console', (m) => { if (m.type() === 'error' && /shader|WebGLProgram/i.test(m.text())) errs.push(m.text().slice(0, 200)); });
      const up = () => w.waitForFunction(() => typeof PLAY_MOVES !== 'undefined' && renderer.info.render.frame > 3 && progressStorageReady, null, { timeout: 60000 });
      await w.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await w.addInitScript(() => { if (!localStorage.getItem('chibion-progress-v1')) localStorage.setItem('chibion-progress-v1', JSON.stringify({ format: 'chibion-progress', version: 1, level: 40, itemColors: { hat: 2, bike: 99, nothing: 1, glasses: 'x' } })); });
      await w.goto(url); await up();
      const x = await w.evaluate(async () => {
        renderer.setAnimationLoop(null); const real = renderer.render; renderer.render = () => {};
        const d0 = clock.getDelta; clock.getDelta = () => { clock.elapsedTime += 1 / 30; return 1 / 30; }; const step = (n) => { for (let i = 0; i < n; i++) animate(performance.now()); };
        const o = { restored: JSON.stringify(ITEM_COLORS) }, bare = () => { setCostume(null); Object.values(accEquipped).filter(Boolean).forEach((id) => equipAccessory(id)); step(1); };
        const cos = COSTUMES.filter((d) => ['crew', 'season', 'travel', 'dream', 'attend'].includes(d.group)), props = ACCESSORIES.filter((d) => !d.mask && d.id !== 'kf94Mask');
        o.counts = [cos.length, props.length]; o.noColor = [...cos, ...props].filter((d) => !d.colors || d.colors.length < 3).map((d) => d.id);
        o.noMove = [...cos, ...props].filter((d) => !PLAY_MOVES[d.id] && !ITEM_ACTIONS[d.id]).map((d) => d.id);
        // colours: one model in the same place each time, nothing left behind
        o.colour = []; for (const d of props) { bare(); equipAccessory(d.id); const par = d.group.parent, n = par.children.length, at = par.children[par.children.length - 1] && d.group.position.clone(); d.colors.forEach((c, i) => { pickItemColor(d, i); }); pickItemColor(d, 0); if (d.group.parent !== par || par.children.length !== n || !d.group.visible || !d.group.position.equals(at)) o.colour.push(d.id); }
        for (const d of cos) { bare(); setCostume(d.id); d.colors.forEach((c, i) => pickItemColor(d, i)); pickItemColor(d, 0); if (cosBody.children.filter((g) => g.visible).length !== 1 || COS.active !== d) o.colour.push(d.id); await new Promise((r) => setTimeout(r)); }
        // moves: run to the end, then everything rests again; and cut short in the middle by taking the item off
        o.move = []; o.cut = [];
        const pose = (d) => { const g = d.slot ? d.group : d.parts.body, all = []; [g, ...(d.parts ? [d.parts.armL, d.parts.armR, d.parts.floor] : [])].forEach((q) => q.children.forEach((c) => { all.push(...c.position.toArray()); (c.children[0] ? [c, c.children[0]] : [c]).forEach((k) => { if (d.parts && k.isGroup && k.name !== 'snailShell' && k.name !== 'selfTurning') all.push(...k.quaternion.toArray()); /* the snail's shell and the slot reels move by themselves, too slowly for the two looks below to notice */ }); })); if (d.slot) all.push(...(d.slot === 'ride' ? [] : g.position.toArray()), ...(['fan', 'hat', 'tumbler2_3'].includes(d.id) ? g.quaternion.toArray() : [])); return all.map((v) => Math.round(v * 100)).join(); };
        for (const d of [...cos, ...props].filter((q) => PLAY_MOVES[q.id] && !['t_seonbi', 't_busan', 't_fisher', 't_runner', 't_blossom'].includes(q.id))) {
          bare(); if (d.group && d.slot) equipAccessory(d.id); else setCostume(d.id); step(40); const p0 = pose(d); step(9); const idle = pose(d) !== p0 || (step(14), pose(d) !== p0); /* parts that sway by themselves cannot be compared; two looks, or a sway at its turning point seems still */ pressItemAction(); const mv = state.emote && state.emote.def; if (!mv || !mv.keep) { o.move.push(d.id + ':no start ' + JSON.stringify([playableMoves().map((m) => m.key), state.emote && state.emote.def.id, COS.active && COS.active.id, cosBody.visible])); continue; }
          step(Math.ceil(mv.duration * 30) + 70); if (state.emote || ALL_PROPS.some((m) => m.visible) || Math.abs(characterRoot.rotation.y) > 0.02 || Math.abs(characterRoot.position.x) > 0.02 || (!idle && pose(d) !== p0)) o.move.push(d.id);
        }
        for (const id of ['hat', 'fan', 'sunglasses', 'scarf', 'clover']) { const d = ACC_BY_ID[id]; bare(); equipAccessory(id); step(30); const p0 = pose(d); pressItemAction(); step(35); equipAccessory(id); equipAccessory(id); step(40); if (state.emote || pose(d) !== p0) o.cut.push(id); }
        // the hand that holds something else does not swing
        bare(); equipAccessory('scarf'); equipAccessory('fan'); step(60); const a0 = rightArmPivot.rotation.x; playMove(playableMoves()[0]); step(130); playMove(playableMoves()[1]); step(40); o.hand = [state.emote && state.emote.def.id, +(rightArmPivot.rotation.x - a0).toFixed(3)]; stopEmote();
        // several moves: the button opens a choice and plays only the picked one; a single move plays at once
        const menu = document.getElementById('item-menu'), press = () => document.getElementById('btn-item-action').click(), tiles = () => [...menu.querySelectorAll('button')].map((b) => b.dataset.move).join();
        bare(); setCostume('dealer'); equipAccessory('camera'); equipAccessory('scarf'); step(5); press(); o.menu = [!menu.hidden && !state.emote && !ITEM_ACT.id, tiles()];
        menu.querySelector('[data-move="scarf"]').click(); o.menu.push(menu.hidden, state.emote && state.emote.def.id); press(); menu.querySelector('[data-move="camera"]').click(); o.menu.push(ITEM_ACT.id, !state.emote);
        press(); equipAccessory('scarf'); o.menu.push(menu.hidden); setCostume(null); step(2); press(); o.menu.push(menu.hidden, ITEM_ACT.id); resetItemAction();
        // emote props parked on the head must not blow up the fisher's headband
        bare(); startEmote('flower'); step(20); setCostume('t_fisher'); step(2); const box = new THREE.Box3().setFromObject(COS.active.parts.head), sz = box.getSize(new THREE.Vector3()); o.band = [+sz.x.toFixed(2), +sz.z.toFixed(2)]; stopEmote();
        bare(); const slow = clock.getDelta; clock.getDelta = () => { clock.elapsedTime += 0.1; return 0.1; }; o.emotes = EMOTES.filter((d) => !d.hidden).map((d) => { startEmote(d.id); let bad = ''; for (let k = 0; state.emote && k < 200; k++) { step(1); if (![...characterRoot.position.toArray(), characterRoot.rotation.y, characterRoot.scale.y, leftArmPivot.rotation.x].every(Number.isFinite)) bad = 'NaN'; } if (state.emote) bad += ' 안 끝남'; if (ALL_PROPS.some((m) => m.visible)) bad += ' 소품 남음'; step(25); if (Math.abs(characterRoot.rotation.y) > 0.06 || Math.abs(characterRoot.position.x) > 0.03) bad += ' 제자리 아님'; return bad ? d.id + bad : ''; }).filter(Boolean); clock.getDelta = slow;
        // every costume, prop and mask has something to do (user 12-27); the masks of one family share one move
        o.none = [...COSTUMES, ...ACCESSORIES].filter((d) => !PLAY_MOVES[d.id] && !ITEM_ACTIONS[d.id]).map((d) => d.id);
        o.family = Object.values(MASK_FAMILIES).map((f) => new Set(f.masks.map((m) => (PLAY_MOVES[f.prefix + m.id] || {}).id)).size);
        o.added = [];
        const rest = () => !state.emote && !ALL_PROPS.some((m) => m.visible) && Math.abs(characterRoot.rotation.y) < 0.02 && Math.abs(characterRoot.position.x) < 0.02 && Math.abs(characterRoot.scale.x - 1) < 0.05;
        for (const id of ['n_bell', 'n_frost', 'n_star', 'n_dj', 'n_disco', 'ref_pan', 'ref_panda', 'ref_pinocchio', 'ref_mummy', 'ref_nutcracker', 'dracula', 'frankenstein', 'jackolantern', 'zombie', 'witch', 'secret_genie', 'secret_poseidon', 'kf94Mask', ...Object.values(MASK_FAMILIES).map((f) => f.prefix + f.masks[0].id)]) {
          const on = () => { bare(); if (ACC_BY_ID[id]) equipAccessory(id); else setCostume(id); step(60); };
          on(); pressItemAction(); const mv = state.emote && state.emote.def; if (!mv) { o.added.push(id + ' 없음'); continue; }
          step(Math.ceil(mv.duration * 30) + 70); if (!rest()) o.added.push(id + ' 끝'); await new Promise((r) => setTimeout(r));
          on(); pressItemAction(); step(45); if (ACC_BY_ID[id]) equipAccessory(id); else setCostume(null); step(60); if (!rest()) o.added.push(id + ' 중간'); await new Promise((r) => setTimeout(r));
        }
        bare(); setCostume('dealer'); pickItemColor(COS_BY_ID.dealer, 2); equipAccessory('wings'); pickItemColor(ACC_BY_ID.wings, 3); saveProgress(); clock.getDelta = d0; renderer.render = real; return o; });
      check('감정표현 23개: 끝까지 재생되고, 소품이 사라지고, 치비언이 제자리로 돌아옴', x.emotes.length === 0, x.emotes.join(' / '));
      check('코스튬 41벌·소품 62개(가면·KF-94 제외) 모두 색 3가지 이상과 상호작용', x.counts.join() === '41,62' && !x.noColor.length && !x.noMove.length, JSON.stringify([x.counts, x.noColor, x.noMove]));
      const tryIt = await w.evaluate(async () => {
        const out = [], wait = () => new Promise((r) => setTimeout(r, 450)), btn = document.getElementById('btn-item-action');
        const free = (el) => { const r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.width > 40 && r.left >= 0 && r.right <= innerWidth && !!hit && el.contains(hit); };
        stopEmote(); setCostume(null); clearAccessories();
        for (const [name, toggle] of [['costume', toggleCostumePanel], ['accessory', toggleAccessoryPanel]]) {
          toggle(true); await wait(); if (free(btn)) out.push(name + ' 빈 버튼'); setCostume('dealer'); await wait(); if (!free(btn)) out.push(name + ' 버튼');
          equipAccessory('scarf'); await wait(); btn.click(); await wait(); const tiles = [...document.querySelectorAll('#item-menu button')]; if (tiles.length !== 2 || !tiles.every(free)) out.push(name + ' 메뉴');
          tiles[0].click(); if (!state.emote || !state.emote.def.keep || !document.body.classList.contains('dress-open')) out.push(name + ' 실행'); stopEmote(); clearAccessories(); setCostume(null); toggle(false); await wait();
        }
        // one row of small tiles: four fit, from five on it slides sideways (user 12-27)
        setCostume('dealer'); for (const id of ['camera', 'wings', 'hat', 'glasses', 'scarf']) { equipAccessory(id); await wait(); btn.click(); const l = document.getElementById('item-menu-list'), t = [...l.children];
          if (new Set(t.map((b) => b.offsetTop)).size !== 1 || (l.scrollWidth > l.clientWidth + 1) !== (t.length >= 5) || t.some((b) => b.offsetWidth > 60 || b.offsetHeight > 56)) out.push('한 줄 ' + t.length + ':' + l.scrollWidth + '/' + l.clientWidth); btn.click(); }
        clearAccessories(); setCostume(null);
        return out;
      });
      check('폰 선택창을 연 채로 상호작용을 눌러볼 수 있음', !tryIt.length, tryIt.join(' / '));
      check('모든 코스튬·소품·가면에 상호작용, 같은 8종 가면은 같은 동작', !x.none.length && x.family.join() === '1,1,1', JSON.stringify([x.none, x.family]));
      check('새 상호작용: 끝까지 가거나 중간에 벗어도 제자리, 남는 물건 없음', !x.added.length, x.added.join(' / '));
      check('상호작용이 여러 개면 고르는 메뉴, 하나면 바로 실행', JSON.stringify(x.menu) === '[true,"camera,dealer,scarf",true,"move_scarf","camera",true,true,true,"camera"]', JSON.stringify(x.menu));
      check('저장된 색 복원 · 잘못된 값은 무시', x.restored === '{"hat":2}', x.restored);
      check('색을 바꿔도 같은 자리에 하나만 남음', !x.colour.length, x.colour.join());
      // backpack harness (user 12-25: "배낭의 끈이 다 연결이 안 되어 있는 거 같은데"): no strap end hangs in the air
      const packs = await w.evaluate(async () => {
        const out = [];
        for (const id of ['t_seoul', 't_vlog']) {
          setCostume(id); await new Promise((r) => setTimeout(r, 60)); characterRoot.updateMatrixWorld(true);
          let bag = null; COS.active.parts.body.traverse((o) => { if (o.name === 'daypack-bag') bag = o; });
          const pack = bag.parent, pts = (o) => { const m = o.isMesh ? o : o.children[0], p = m.geometry.attributes.position, v = []; for (let i = 0; i < p.count; i++) v.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); return v; };
          const parts = pack.children.filter((o) => o.name === 'strap' || o.name === 'strap-link').map(pts), box = new THREE.Box3().setFromObject(bag);
          // grow from whatever is inside the bag to whatever touches it
          const joined = parts.map((v) => v.some((p) => box.containsPoint(p)));
          for (let k = 0; k < parts.length; k++) parts.forEach((v, i) => { if (!joined[i]) joined[i] = parts.some((u, j) => joined[j] && v.some((p) => u.some((q) => p.distanceTo(q) < 0.018))); });
          out.push({ id, n: parts.length, loose: joined.filter((q) => !q).length });
        }
        setCostume('dealer'); return out; // the reload check below expects the dealer outfit
      });
      check('배낭끈 4줄과 이음 4개가 모두 배낭까지 이어짐 (뜬 끝 없음)', packs.every((q) => q.n === 8 && q.loose === 0), JSON.stringify(packs));
      check('상호작용이 끝나면 몸·소품이 제자리, 동작용 소품은 숨음', !x.move.length, x.move.join());
      check('동작 중에 벗었다 입어도 소품이 제자리', !x.cut.length, x.cut.join());
      check('다른 소품을 든 손은 목도리 동작에 끌려가지 않음', x.hand[0] === 'move_scarf' && Math.abs(x.hand[1]) < 0.05, JSON.stringify(x.hand));
      check('감정표현 소품이 있어도 어부 머리띠 크기는 그대로', x.band[0] < 2.6 && x.band[1] < 2.4, JSON.stringify(x.band));
      await w.reload(); await up();
      const again = await w.evaluate(() => [COS.active && COS.active.id, JSON.stringify(ITEM_COLORS)]);
      check('고른 색이 새로고침 뒤에도 유지', again[0] === 'dealer' && /"dealer":2/.test(again[1]) && /"wings":3/.test(again[1]), JSON.stringify(again));
      check('색·동작 전체에서 오류 없음', !errs.length, errs.slice(0, 3).join(' | '));
      await wctx.close();
    }

    console.log('\n[실행 가드] 간식 시간 · 네 컷 사진관 · 비눗방울·실로폰·아기 오리 터치 (사용자 요청 2026-12-25)');
    {
      const fctx = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } }), f = await fctx.newPage(), errs = [];
      f.on('pageerror', (e) => errs.push(e.message)); f.on('console', (m) => { if (m.type() === 'error' && /shader|WebGLProgram/i.test(m.text())) errs.push(m.text().slice(0, 200)); });
      const up = () => f.waitForFunction(() => typeof FourCut !== 'undefined' && renderer.info.render.frame > 3 && progressStorageReady, null, { timeout: 60000 });
      await f.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await f.addInitScript(() => { if (!localStorage.getItem('chibion-progress-v1')) localStorage.setItem('chibion-progress-v1', JSON.stringify({ format: 'chibion-progress', version: 1, level: 2, snacks: { tasted: { lemon: 2, 'x<y': 4, melon: -1 }, fortune: { day: '2020-01-01', line: 99 } } })); });
      await f.goto(url); await up();
      const x = await f.evaluate(async () => {
        renderer.setAnimationLoop(null); const real = renderer.render; renderer.render = () => {}; const d0 = clock.getDelta; clock.getDelta = () => { clock.elapsedTime += 1 / 30; return 1 / 30; }; const step = (n) => { for (let i = 0; i < n; i++) animate(performance.now()); };
        const o = { log: JSON.stringify(SNACK_LOG) }, tap = (id) => { const b = document.querySelector(`[data-snack="${id}"]`), r = b.getBoundingClientRect(), e = { pointerId: 7, clientX: r.left + 20, clientY: r.top + 20, pointerType: 'touch', bubbles: true }; b.dispatchEvent(new PointerEvent('pointerdown', e)); b.dispatchEvent(new PointerEvent('pointerup', e)); };
        const press = (x, y) => { onPointerStart(x, y); const m = state.pointerMode; onPointerEnd(x, y); return m; }, screen = (v) => { v.project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
        step(3); document.getElementById('btn-fourcut').click(); o.locked = !FourCut.C.on; state.level = 50; syncMenuLocks(); o.open = !document.getElementById('btn-fourcut').dataset.lock;
        // snacks: each one is eaten, pays once and leaves nothing behind; a mask is lifted only meanwhile
        state.legacyLevel = 40; equipAccessory('kf94Mask'); document.getElementById('btn-snack').click(); step(2); o.mask = [accFaceGroup.visible]; tap('gold'); o.gold = SnackTime.busy; SnackTime.S.craving = 'gold'; o.gain = [];
        for (const s of SnackTime.SNACKS) { SnackTime.S.craving = s.id === 'melon' ? 'melon' : 'none'; if (s.id === 'gold') { SnackTime.S.craving = 'none'; } const a0 = state.affection; tap(s.id); step(150); const mid = SnackTime.busy; step(150); o.gain.push(+((state.affection - a0) / 100 * LevelPlan.need(40)).toFixed(2)); if (!mid || SnackTime.busy || state.emote || Math.abs(characterRoot.position.y) > 0.03) o.bad = (o.bad || '') + s.id; await new Promise((r) => setTimeout(r)); }
        o.fortune = [document.getElementById('snack-time').classList.contains('card'), SNACK_LOG.fortune && SNACK_LOG.fortune.line]; SNACK_LOG.fortune && (document.querySelector('.f-ok').click(), tap('cookie'), step(300)); o.same = SNACK_LOG.fortune.line === o.fortune[1]; document.querySelector('.f-ok').click();
        // dropped away from the mouth: not eaten
        { const b = document.querySelector('[data-snack="lemon"]'), r = b.getBoundingClientRect(), e = (x, y) => ({ pointerId: 8, clientX: x, clientY: y, pointerType: 'mouse', bubbles: true }), n = SNACK_LOG.tasted.lemon; b.dispatchEvent(new PointerEvent('pointerdown', e(r.left + 9, r.top + 9))); step(3); window.dispatchEvent(new PointerEvent('pointermove', e(20, r.top - 20))); step(6); window.dispatchEvent(new PointerEvent('pointerup', e(20, r.top - 20))); step(40); o.away = !SnackTime.busy && SNACK_LOG.tasted.lemon === n; }
        SnackTime.close(); step(2); o.mask.push(accFaceGroup.visible, document.body.classList.contains('play-on')); equipAccessory('kf94Mask');
        // touch play: a xylophone bar sounds, the duckling hops, a bubble pops; elsewhere Chibion is petted as before
        resetViewFull(); equipAccessory('xylophone'); equipAccessory('duckling'); step(60); scene.updateMatrixWorld(true); const g = ACC_BY_ID.xylophone.group.userData, notes = [], play = SoundFX.playTone; SoundFX.playTone = (a) => notes.push(Math.round(a)); const p = screen(g.bars[6].getWorldPosition(new THREE.Vector3())); o.touch = [press(...p), notes.includes(988)]; SoundFX.playTone = play;
        o.touch.push(press(...screen(ACC_BY_ID.duckling.group.localToWorld(new THREE.Vector3(0, 0.15, 0)))), PetPlay.P.poke < 0.2); equipAccessory('bubbles'); step(120); const b = FunPlay.pool.find((q) => q.visible && q.userData.pop < 0); b.position.set(0.95, 1.2, 0.9); turntableGroup.updateMatrixWorld(true); o.touch.push(press(...screen(b.getWorldPosition(new THREE.Vector3()))), b.userData.pop >= 0); o.touch.push(press(...screen(new THREE.Vector3(0, 1.9, 0.5))));
        setAccessoriesHidden(true); o.pal = [accPalGroup.visible]; setAccessoriesHidden(false); o.pal.push(accPalGroup.visible); clearAccessories();
        // pets: each stands clear of what the costume puts on the pedestal, answers a finger, and is back at its place after its move
        const pets = ACCESSORIES.filter((d) => d.slot === 'pal').map((d) => d.id); o.pets = [pets.length]; o.petBad = [];
        const roam = (id, tag) => { equipAccessory(id); step(5); const hit = FunPlay.targets[0]()[0]; hit.act(100, 100); step(2); if (PetPlay.P.poke > 0.2) o.petBad.push(tag + ':poke'); step(75); startEmote('move_' + id); let far = 0; for (let i = 0; i < 175; i++) { step(1); const g = ACC_BY_ID[id].group; if (![g.position.x, g.position.y, g.position.z, g.rotation.y].every(Number.isFinite)) far = NaN; if (id !== 'dragon') far = Math.max(far, Math.hypot(g.position.x, g.position.z)); } const P = PetPlay.P, S = PetPlay.SPOT; if (state.emote || !(far < 1.35) || Math.hypot(P.x - S.x, P.z - S.z) > 0.03 || P.y > 0.02) o.petBad.push(`${tag}:${id}:${far.toFixed(2)},${P.x.toFixed(2)},${P.z.toFixed(2)},${P.y.toFixed(2)}`); };
        setCostume(null); pets.forEach((id) => roam(id, 'plain')); clearAccessories();
        // sculpted models are heavy: built when chosen, given back when taken off, and a new colour hands pet-play.js the new joints
        o.petModel = pets.filter((id) => { const d = ACC_BY_ID[id], before = d.group.children.length; equipAccessory(id); step(2); pickItemColor(d, 1); step(2); const u = d.group.userData, alive = (q) => { while (q && q !== scene) q = q.parent; return !!q; }; let tris = 0, bent = 0, coat = 0; d.group.traverse((m) => { if (m.isMesh) { if (m.material.map && m.material.alphaTest > 0 && !m.material.transparent) coat++; tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; if (m.isSkinnedMesh && !m.skeleton.bones.every(alive)) bent++; } }); const eyes = u.eye.every((e) => e.open.visible !== e.shut.visible); pickItemColor(d, 0); equipAccessory(id); return before || d.group.children.length || !alive(d.group) || (id !== 'dragon' && coat < 3) || !u.body || bent || !eyes || tris > 165000; });
        // the Cowardly Lion's friends: a pet keeps clear of both while it runs, they answer a finger, dance along and stand as before
        setCostume('ref_lion'); step(60); const tin = scene.getObjectByName('lion_tinman'), hay = scene.getObjectByName('lion_scarecrow'), rest = [tin, hay].map((g) => [g.position.x, g.position.z, g.scale.x]).flat(); o.loose = [[tin, 'lion_tinman', 60], [hay, 'lion_scarecrow', 20]].flatMap(([g, n, up]) => { const hd = PetPlay.PALS[n].hd, bad = []; g.updateWorldMatrix(true, true); g.traverse((m) => { if (!m.isMesh) return; let q = m; while (q && q !== hd) q = q.parent; if (q) return; const p = m.geometry.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { g.worldToLocal(m.localToWorld(v.fromBufferAttribute(p, i))); if (v.y > PetPlay.PALS[n].head + up && Math.abs(v.x) < 170) { bad.push(n + Math.round(v.y)); break; } } }); return bad.concat(hd && hd.children.length > 5 ? [] : [n + ':no head']); });
        equipAccessory('puppy'); step(80); const S = PetPlay.SPOT; o.room = [S.clear >= 0.3, S.full];
        const cloud = [tin, hay].flatMap((g) => { const out = []; g.updateWorldMatrix(true, true); g.traverse((m) => { if (m.isMesh) { const q = m.geometry.attributes.position; for (let i = 0; i < q.count; i += 25) { const v = turntableGroup.worldToLocal(m.localToWorld(new THREE.Vector3().fromBufferAttribute(q, i))); if (v.y < 0.5) out.push(v); } } }); return out; });
        startEmote('move_puppy'); let gap = 9; for (let i = 0; i < 150; i++) { step(1); const P = PetPlay.P; cloud.forEach((v) => { gap = Math.min(gap, Math.hypot(v.x - P.x, v.z - P.z)); }); } o.gap = +gap.toFixed(2);
        resetViewFull(); step(40); scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); o.friends = [[tin, 'lion_tinman'], [hay, 'lion_scarecrow']].map(([g, n]) => { const m = press(...screen(g.localToWorld(new THREE.Vector3(0, 560, 0)))); return m + (PetPlay.PALS[n].at < 0.1); }); step(60);
        startEmote('move_ref_lion'); let up = 0; for (let i = 0; i < 175; i++) { step(1); up = Math.max(up, Math.min(tin.position.y, hay.position.y)); } step(60); o.dance = [up > 0.15, [tin, hay].map((g) => [g.position.x, g.position.z, g.scale.x]).flat().every((v, i) => Math.abs(v - rest[i]) < Math.abs(rest[i]) * 0.02 + 1e-6) && tin.position.y < 0.03]; clearAccessories(); setCostume(null);
        // four cuts: four different pictures, the hall is hidden only meanwhile, JPEG through the photo window
        setCostume('f_berry'); renderer.render = real; const wasBg = BG.mode; document.getElementById('btn-fourcut').click(); FourCut.start(); renderer.render = () => {}; const C = FourCut.C; let n = 0; const off = BG.off; while (C.step === 'shoot' && n++ < 900) { if (C.t < 0.04) renderer.render = real; step(1); renderer.render = () => {}; }
        await new Promise((r) => setTimeout(r, 900)); const sig = C.shots.map((c) => { const q = document.createElement('canvas'); q.width = q.height = 16; const k = q.getContext('2d'); k.drawImage(c, 0, 0, 16, 16); return [...k.getImageData(0, 0, 16, 16).data].join(); }); o.cuts = [C.step, new Set(sig).size, C.plan.some((q) => q.id === 'move_f_berry'), off];
        document.querySelector('.fc-save').click(); o.photo = [document.getElementById('photo-modal').classList.contains('open'), photoSaveEl.download.replace(/\d+-\d+/, ''), photoPreviewEl.src.slice(0, 15)]; photoModalEl.classList.remove('open'); const sheet = FourCut.compose(C.frame, C.shots); o.size = [sheet.width, sheet.height];
        // every emote of the menu is a pose, in the menu's order; a locked one cannot be picked; looking through the list stops the countdown
        { const lv = state.level, old = state.legacyLevel, tiles = () => [...document.querySelectorAll('.fc-poses [data-pose]')], menu = LevelPlan.inOrder('emote', EMOTES.filter((d) => !d.hidden)).map((d) => d.id); FourCut.start(); const all = tiles().map((b) => b.dataset.pose).filter((id) => menu.includes(id)).join() === menu.join() && !tiles().some((b) => b.classList.contains('locked'));
          state.level = 3; state.legacyLevel = 0; let leak = ''; for (let i = 0; i < 40; i++) { FourCut.start(); C.plan.forEach((q) => { if (menu.includes(q.id) && !isOpen('emote', q.id)) leak += q.id; }); }
          const locked = tiles().filter((b) => b.classList.contains('locked')).map((b) => b.dataset.pose).join() === menu.filter((id) => !isOpen('emote', id)).join(), was = C.plan[0].id; document.querySelector('[data-pose="soul"]').click(); const kept = C.plan[0].id === was; document.querySelector('[data-pose="kiss"]').click(); const chosen = C.plan[0].id;
          step(30); const runs = C.t < 3; document.querySelector('.fc-poses').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); step(10); o.emotes = [all, leak, locked, kept, chosen, runs, C.t >= 3.4]; state.level = lv; state.legacyLevel = old; }
        FourCut.close(); step(2); o.after = [BG.off, BG.mode === wasBg, container.style.background, !!state.emote]; saveProgress(); clock.getDelta = d0; renderer.render = real; return o; });
      check('저장된 간식 기록 복원 · 잘못된 값은 무시', x.log === '{"tasted":{"lemon":2},"fortune":null}', x.log);
      check('네 컷 사진관은 Lv.3부터', x.locked && x.open, JSON.stringify([x.locked, x.open]));
      check('간식 10가지: 먹고 나면 제자리 · 친밀도 +10(먹고 싶던 것 +25) · 황금은 9가지를 다 먹은 뒤', !x.bad && !x.gold && x.gain.every((g, i) => Math.abs(g - (i === 3 ? 25 : 10)) < 0.02), JSON.stringify([x.bad, x.gold, x.gain]));
      check('포춘쿠키 쪽지는 하루에 하나(다시 먹어도 같은 쪽지)', x.fortune[0] && x.fortune[1] >= 0 && x.same, JSON.stringify([x.fortune, x.same]));
      check('입에서 먼 곳에 놓으면 먹지 않음 · 마스크는 먹는 동안만 벗음', x.away && x.mask.join() === 'false,true,false', JSON.stringify([x.away, x.mask]));
      check('실로폰 건반·아기 오리·비눗방울 터치, 머리는 그대로 쓰다듬기', x.touch.join() === 'fun,true,fun,true,fun,true,pet', x.touch.join());
      check('펫 7종: 만지면 반응하고, 동작 뒤 제자리 · 받침대 밖으로 나가지 않음', x.pets[0] === 7 && !x.petBad.length, JSON.stringify([x.pets, x.petBad]));
      check('펫 모델: 고를 때 만들고 벗으면 비움 · 색을 바꿔도 관절이 이어짐 · 가닥으로 나뉜 털 · 삼각형 16.5만 이하', !x.petModel.length, JSON.stringify(x.petModel));
      check('겁쟁이 사자: 펫이 달려도 두 친구와 떨어져 있음', x.room.join() === 'true,false' && x.gap >= 0.17, JSON.stringify([x.room, x.gap]));
      check('겁쟁이 사자: 두 친구의 얼굴 부품이 모두 머리에 붙어 함께 움직임', !x.loose.length, JSON.stringify(x.loose));
      check('겁쟁이 사자: 두 친구가 터치에 반응하고 함께 춤춘 뒤 제자리', x.friends.join() === 'funtrue,funtrue' && x.dance.join() === 'true,true', JSON.stringify([x.friends, x.dance]));
      check('찰흙 모드처럼 소품을 숨기면 아기 오리도 숨음', x.pal.join() === 'false,true', x.pal.join());
      check('네 컷: 서로 다른 사진 4장, 입은 코스튬 포즈 포함', x.cuts.join() === 'result,4,true,true', x.cuts.join());
      check('네 컷: 감정표현 메뉴의 모든 감정표현이 같은 순서로 · 잠긴 것은 못 고름 · 고르는 동안 카운트다운 멈춤', x.emotes.join() === 'true,,true,true,kiss,true,true', x.emotes.join());
      check('네 컷 저장: 사진 창 · JPEG · 1200×1600', x.photo[0] && x.photo[1] === 'chibion-4cut-.jpg' && x.photo[2] === 'data:image/jpeg' && x.size.join() === '1200,1600', JSON.stringify([x.photo, x.size]));
      check('사진관을 나가면 배경·표정이 원래대로', x.after.join() === 'false,true,,false', x.after.join());
      await f.reload(); await up(); const kept = await f.evaluate(() => [Object.keys(SNACK_LOG.tasted).length, !!SNACK_LOG.fortune]);
      check('맛본 간식과 오늘의 쪽지가 새로고침 뒤에도 유지', kept.join() === '10,true', kept.join());
      check('간식·네 컷에서 오류 없음', !errs.length, errs.slice(0, 3).join(' | '));
      await fctx.close();
    }
    console.log('\n[실행 가드] 도감 — 사진 빠짐없음 · 처음 입으면 기록 · 잠긴 것은 안 열림 · 옛 기록 보존 (사용자 요청 2026-12-27)');
    {
      const KEY = 'chibion-progress-v1', bctx = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } }), errs = [];
      await bctx.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      const visit = async () => { const p = await bctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(url); await p.waitForFunction(() => typeof CollectionBook !== 'undefined' && renderer.info.render.frame > 3 && progressStorageReady, null, { timeout: 60000 }); return p; };
      let p = await visit();
      const a = await p.evaluate(async () => {
        const o = {}, all = () => CollectionBook.TABS.flatMap((t) => CollectionBook.itemsOf(t)), tick = () => new Promise((r) => setTimeout(r, 60));
        o.ids = [...COSTUMES, ...ACCESSORIES, ...SnackTime.SNACKS].map((d) => d.id);
        const keys = all().map((x) => x.key), want = [...COSTUMES.filter((d) => d.group !== 'secret').map((d) => 'cos:' + d.id), ...ACCESSORIES.map((d) => 'acc:' + d.id), ...SnackTime.SNACKS.map((s) => 'snack:' + s.id), ...SECRET_STORES.map((s) => 'stamp:' + s.id)];
        o.missing = want.filter((k) => !keys.includes(k)); o.extra = keys.filter((k) => !want.includes(k)); o.twice = keys.length - new Set(keys).size; o.start = all().filter((x) => x.has()).length;
        CollectionBook.show(); document.querySelector('#book [data-key="cos:dealer"]').click(); await tick(); o.shut = !COS.active && document.getElementById('book').classList.contains('open') && !('cos:dealer' in BOOK);
        document.querySelector('#book [data-tab="acc"]').click(); document.querySelector('#book [data-key="acc:glasses"]').click(); await tick();
        o.worn = accEquipped.eyes === 'glasses' && BOOK['acc:glasses'] === bookDay() && !document.getElementById('book').classList.contains('open');
        equipAccessory('glasses'); o.off = !accEquipped.eyes && 'acc:glasses' in BOOK;
        dressMiniDealer(); await tick(); undressMiniDealer(); o.game = 'cos:dealer' in BOOK;
        SNACK_LOG.tasted.melon = 1; STORE_STAMPS.coex = '2026-12-20'; o.other = all().filter((x) => x.has()).map((x) => x.key).join(); o.secret = all().some((x) => x.key === 'cos:ref_lion') && !all().some((x) => x.key === 'cos:secret_genie');
        saveProgress(); return o;
      });
      const files = fs.readdirSync(path.join(ROOT, 'assets/book')).map((f) => f.replace(/\.webp$/, ''));
      check('모든 코스튬·소품·가면·간식에 사진이 있고 남는 사진이 없음 (없으면 node tests/visual/book-pictures.js)', !a.ids.some((id) => !files.includes(id)) && !files.some((f) => !a.ids.includes(f)), a.ids.filter((id) => !files.includes(id)).concat(files.filter((f) => !a.ids.includes(f))).join());
      check('도감에 전부 한 번씩 있음 · 못 받은 시크릿 코스튬은 말하지 않음 · 스탬프를 받은 매장의 것만 나옴', !a.missing.length && !a.extra.length && !a.twice && a.secret, JSON.stringify([a.missing, a.extra, a.twice, a.secret]));
      check('첫 방문은 0개 · 잠긴 칸은 눌러도 입지 않음 · 열린 칸은 입고 날짜 기록 · 벗어도 남음', a.start === 0 && a.shut && a.worn && a.off, JSON.stringify(a));
      check('게임이 입힌 딜러 옷은 세지 않음 · 간식과 스탬프는 그 기록에서 읽음', !a.game && a.other === 'acc:glasses,snack:melon,stamp:coex', JSON.stringify([a.game, a.other]));
      // another tab, an unknown item of a later version, and an earlier day
      const b = await visit(), kept = await b.evaluate(([k]) => { const d = JSON.parse(localStorage.getItem(k)); d.book['cos:later_item'] = '2026-01-01'; d.book['acc:glasses'] = '2026-02-02'; d.book['<b>'] = 'x'; localStorage.setItem(k, JSON.stringify(d)); return true; }, [KEY]);
      const c = await p.evaluate(([k]) => { setCostume(null); equipAccessory('clover'); return JSON.parse(localStorage.getItem(k)).book; }, [KEY]);
      check('두 탭의 기록이 합쳐짐: 이른 날짜 유지, 모르는 항목도 지우지 않음, 잘못된 값은 버림', kept && c['cos:later_item'] === '2026-01-01' && c['acc:glasses'] === '2026-02-02' && !!c['acc:clover'] && !('<b>' in c), JSON.stringify(c));
      // a save from before the book: what is worn counts (a full book in the cookie backup: tests/backup-smoke.js)
      await b.close(); await p.close(); p = await bctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.route('**/blank', (r) => r.fulfill({ body: '<title>b</title>', contentType: 'text/html' })); await p.goto(url + 'blank');
      await p.evaluate(([k]) => localStorage.setItem(k, JSON.stringify({ format: 'chibion-progress', version: 1, unlockPlan: 2, level: 30, affection: 10, costumeId: 'dealer', accessories: { neck: 'scarf' }, storeStamps: { coex: '2026-12-20' }, snacks: { tasted: { cookie: 3 } } })), [KEY]); await p.close(); p = await visit();
      const old = await p.evaluate(() => { return { now: { ...BOOK }, level: state.level, tasted: SNACK_LOG.tasted.cookie, stamp: STORE_STAMPS.coex }; });
      check('도감이 없던 기록: 입고 있던 것만 날짜 없이 채워지고 레벨·간식·스탬프 그대로', JSON.stringify(old.now) === '{"cos:dealer":"","acc:scarf":""}' && old.level === 30 && old.tasted === 3 && old.stamp === '2026-12-20', JSON.stringify([old.now, old.level, old.tasted, old.stamp]));
      // the dressing sheet's row holds all eight tools and slides to the last one
      await p.evaluate(() => toggleCostumePanel(true)); await p.waitForTimeout(700);
      const row = await p.evaluate(() => { const m = document.getElementById('menu-group-dress'), b = document.getElementById('btn-book'); b.scrollIntoView({ inline: 'nearest', block: 'nearest' }); const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { tools: [...m.querySelectorAll('button')].filter((x) => x.getBoundingClientRect().width >= 44).length, slides: m.scrollWidth > m.clientWidth && m.scrollLeft > 0, hit: !!e && b.contains(e) }; });
      await p.click('#btn-book'); row.opens = await p.evaluate(() => document.getElementById('book').classList.contains('open'));
      check('폰 꾸미기 선택 줄: 도구 8개가 제 크기로, 옆으로 밀어 도감까지 눌림', row.tools === 8 && row.slides && row.hit && row.opens, JSON.stringify(row));
      check('도감: 페이지 오류 없음', !errs.length, errs.join(' | '));
      await bctx.close();
    }

    console.log('\n[실행 가드] 해금표 — 빠진 항목 없음 · 옛 기록은 그대로 열림 · 다음 목표 · 레벨 여정 · 레벨업 카드 (사용자 요청 2026-12-26)');
    {
      const KEY = 'chibion-progress-v1', visit = async (save) => {
        const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } }), p = await c.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
        await p.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
        if (save) await p.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify({ format: 'chibion-progress', version: 1, affection: 20, ...save })]);
        p.up = () => p.waitForFunction(() => typeof LevelJourney !== 'undefined' && renderer.info.render.frame > 3 && progressStorageReady, null, { timeout: 60000 });
        await p.goto(url); await p.up(); return p;
      };
      const p = await visit(null), a = await p.evaluate(() => {
        const o = {}, all = [...ACCESSORIES.filter((d) => !d.mask && !d.attend /* opened by stamps: tests/attendance-smoke.js */).map((d) => 'acc:' + d.id), ...Object.keys(MASK_FAMILIES).map((k) => 'mask:' + k), ...COSTUMES.filter((d) => d.group !== 'secret' && !d.attend).map((d) => 'cos:' + d.id),
          ...EMOTES.filter((d) => !d.hidden).map((d) => 'emote:' + d.id), ...Object.keys(TEX_MODES).map((k) => 'tex:' + k), ...COLOR_THEMES.map((d) => 'color:' + d.id), ...SnackTime.SNACKS.filter((d) => d.id !== 'gold').map((d) => 'snack:' + d.id),
          ...FourCut.FRAMES.map((d) => 'frame:' + d.id), ...[...document.querySelectorAll('#game-picker .gp-item')].map((b) => 'game:' + b.dataset.game), 'place:fourcut', 'place:book', 'place:attend', 'world:spring', 'world:aqua', 'world:aurora', 'world:moon'], plan = LevelPlan.items.map((x) => `${x.kind}:${x.id}`);
        o.unlisted = all.filter((k) => !plan.includes(k)); o.unknown = plan.filter((k) => !all.includes(k)); o.twice = plan.length - new Set(plan).size;
        o.empty = []; for (let lv = 1; lv <= LevelPlan.TOP; lv++) if (!LevelPlan.items.some((x) => x.level === lv)) o.empty.push(lv);
        o.fresh = [state.legacyLevel, LevelPlan.items.filter((x) => isOpen(x.kind, x.id)).every((x) => x.level === 1), COSTUMES.some(costumeUnlocked)];
        // Blossom Pink opens at 20 (user 12-26; it was 2): shut at 19 in the colour menu, and listed under Lv.20 on the journey page only
        const lv0 = state.level, rose = (lv) => { state.level = lv; renderColorStudioGrid(); return isOpen('color', 'blossom') && !studioGridEl.children[COLOR_THEMES.findIndex((t) => t.id === 'blossom')].querySelector('.lock-tag'); }; o.rose = [rose(2), rose(19), rose(20)]; rose(lv0); LevelJourney.show();
        o.rose.push([...document.querySelectorAll('#journey [data-item="color:blossom"]')].map((b) => b.closest('li').dataset.level).join('/')); LevelJourney.close();
        o.goal = document.getElementById('btn-journey').textContent; o.points = document.getElementById('affection-points').textContent;
        document.getElementById('btn-journey').click(); const page = document.getElementById('journey'); o.page = [page.classList.contains('open'), page.querySelectorAll('li').length, page.querySelector('.next').dataset.level];
        page.querySelector('[data-item="acc:dragon"]').click(); o.shut = [page.classList.contains('open'), !accEquipped.pal]; page.querySelector('.jn-close').click();
        // emotes and snacks stand in the order they unlock, at any level (old: declaration order as soon as they were open)
        const lvNow = state.level, order = (lv) => { state.level = lv; toggleEmotePanel(true); const names = [...document.querySelectorAll('#emote-grid button')].map((b) => EMOTES.find((d) => !d.hidden && b.textContent.includes(d.name)).id); toggleEmotePanel(false);
          document.getElementById('btn-snack').click(); const snacks = [...document.querySelectorAll('button[data-snack]')].map((b) => b.dataset.snack); SnackTime.close(); return [names.map((id) => LevelPlan.levelOf('emote', id)), snacks.slice(0, 9).map((id) => LevelPlan.levelOf('snack', id)), snacks[9]]; };
        o.sorted = [1, 10, 50].map(order).map(([e, s, last]) => [e.length, s.length, last, ...[e, s].map((l) => l.every((v, i) => !i || v >= l[i - 1]))].join()); state.level = lvNow;
        // a big reward crosses several levels: one card, points carried over exactly, no menu opened
        addAffection(500 / AFFECTION_RATE, 9, 9); const card = document.getElementById('level-card'); o.up = [state.level, Math.round(state.affection / 100 * LevelPlan.need(state.level)), card.classList.contains('open'), Object.keys(MENU_PANELS).some(menuPanelOpen)];
        card.querySelector('.jn-item').click(); o.jump = [document.getElementById('game-picker').classList.contains('open'), card.classList.contains('open')]; closeGamePicker();
        // during a game the card waits
        cfStart(12); addAffection(LevelPlan.need(state.level) / AFFECTION_RATE, 9, 9); o.wait = card.classList.contains('open'); cfExit(); o.level = state.level; return o; });
      await p.waitForFunction(() => document.getElementById('level-card').classList.contains('open'), null, { timeout: 15000 });
      const kept = await p.evaluate(async (k) => { setCostume('dealer'); saveProgress(); return JSON.parse(localStorage.getItem(k)); }, KEY);
      check('모든 게임·코스튬·소품·펫·가면·감정·질감·컬러·간식·프레임이 해금표에 한 번씩 있고, Lv.1~50 빈 레벨 없음', !a.unlisted.length && !a.unknown.length && !a.twice && !a.empty.length, JSON.stringify(a));
      check('첫 방문: Lv.1 항목만 열림 · 상태창에 다음 목표와 점수', a.fresh.join() === '0,true,false' && a.goal.includes('다음 Lv.2') && a.points === '20/100', JSON.stringify([a.fresh, a.goal, a.points]));
      const hud = await p.evaluate(() => { const box = (q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.width * r.height > 0; }, btn = document.getElementById('btn-toggle-hud');
        const open = [box('#level-chip'), box('#btn-journey')]; btn.click(); const shut = [box('#level-chip'), box('#btn-journey')]; btn.click(); return [open, shut, document.querySelector('#level-label b').textContent === String(state.level)].join(); });
      check('상태창: 접어도 레벨 칩은 남고 다음 목표만 숨음', hud === 'true,true,true,false,true', hud);
      check('블라썸 핑크: Lv.19까지 잠김, Lv.20에 열림, 레벨 여정도 Lv.20 칸', a.rose.join() === 'false,false,true,20', JSON.stringify(a.rose));
      check('감정표현·간식 버튼은 어느 레벨에서나 해금 순서대로, 황금 간식은 맨 뒤', a.sorted.every((x) => x === '23,9,gold,true,true'), JSON.stringify(a.sorted));
      check('레벨 여정: 50레벨, 다음 목표 표시, 잠긴 칸은 눌러도 입지 않음', a.page.join() === 'true,50,2' && a.shut.join() === 'true,true', JSON.stringify([a.page, a.shut]));
      check('큰 보상은 레벨마다 필요한 점수를 빼며 여러 단계 오름, 카드 한 장, 창은 안 열림', a.up.join() === '4,120,true,false', JSON.stringify(a.up)); // 520 - 100 - 130 - 170
      check('레벨업 카드의 칸을 누르면 바로 그 기능으로, 게임 중에는 끝날 때까지 기다림', a.jump.join() === 'true,false' && a.wait === false && a.level === 5, JSON.stringify([a.jump, a.wait, a.level]));
      check('저장: unlockPlan · legacyLevel 필드 추가, 형식과 버전은 그대로', kept.unlockPlan === 2 && kept.legacyLevel === 0 && kept.version === 1 && kept.format === 'chibion-progress' && kept.level === 5, JSON.stringify([kept.unlockPlan, kept.legacyLevel, kept.level]));
      check('해금표 오류 없음', !p.errs.length, p.errs.slice(0, 3).join(' | ')); await p.context().close();

      // Blossom Pink moved from 2 to 20 after the plan was live: a save from between keeps it (also after a reload), a newer one does not have it
      const moved = async (save) => { const q = await visit({ unlockPlan: 2, legacyLevel: 0, ...save }), at = () => q.evaluate((k) => { saveProgress(); return [isOpen('color', 'blossom'), state.activeThemeId, state.level, JSON.parse(localStorage.getItem(k)).keptOpen['color:blossom']].join(); }, KEY);
        const one = await at(); await q.reload(); await q.up(); const two = await at(); await q.context().close(); return [one, two]; };
      const m1 = await moved({ level: 5, activeThemeId: 'blossom' }), m2 = await moved({ level: 5, keptOpen: { 'color:blossom': false } }), m3 = await moved({ level: 1 }), m4 = await moved({ level: 5, unlockPlan: undefined });
      check('이미 연 블라썸 핑크는 다시 안 잠김 (레벨·색 그대로, 새로고침 뒤에도), 새 기록은 잠김', m1.every((x) => x === 'true,blossom,5,true') && m2.every((x) => x === 'false,original,5,false') && m3.every((x) => x === 'false,original,1,false') && m4.every((x) => x === 'false,original,5,false'), JSON.stringify([m1, m2, m3, m4]));

      // a save from before the plan: everything its level had opened stays open, worn things stay on, and only the rest waits
      const v = await visit({ level: 10, costumeId: 'royal_red', texture: 'glass', activeThemeId: 'vip', accessories: { pal: 'dragon' }, storeStamps: { coex: '2026-12-24' } });
      const look = () => v.evaluate(() => ({ worn: [COS.active && COS.active.id, TEXTURE.mode, state.activeThemeId, accEquipped.pal].join(), legacy: state.legacyLevel, lost: LevelPlan.items.filter((x) => LevelPlan.oldLevel(x.kind, x.id) <= 10 && !isOpen(x.kind, x.id)).map((x) => x.id),
        shut: ['cos:dracula', 'cos:ref_pan', 'tex:galaxy', 'cos:t_kpop'].every((k) => !isOpen(...k.split(':'))), blackjack: isOpen('game', 'russian-blackjack'), lion: costumeUnlocked(COS_BY_ID.ref_lion), genie: costumeUnlocked(COS_BY_ID.secret_genie) }));
      const b1 = await look(); await v.reload(); await v.up(); const b2 = await look();
      check('옛 기록 Lv.10: 열려 있던 것은 하나도 안 잠김 · 입은 옷 그대로 · 새로고침해도 유지', b1.worn === 'royal_red,glass,vip,dragon' && !b1.lost.length && b1.shut && b1.blackjack && b1.legacy === 10 && JSON.stringify(b1) === JSON.stringify(b2), JSON.stringify([b1, b2]));
      check('매장 스탬프 의상은 레벨과 상관없이 스탬프로만 열림', b1.lion && !b1.genie, JSON.stringify([b1.lion, b1.genie]));
      await v.goto(url + 'pang.html'); await v.waitForTimeout(400); check('옛 기록으로 치비언 팡! 바로 열림', v.url().endsWith('/pang.html')); await v.context().close();
    }

    console.log('\n[실행 가드] 겹쳐 입기 (2026-12-27 전체 점검): 탈것 옆 물건 비켜섬 · 태엽 · 꽃핀 · 상호작용 소품 · 깜짝상자 · 찰흙 크기 · 배경 대기 · 외부 파일 없음');
    {
      const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } }), p = await c.newPage(), out = [], hosts = new Set();
      p.on('pageerror', (e) => out.push(e.message)); p.on('request', (r) => { const u = new URL(r.url()); if (/^http/.test(u.protocol) && !r.url().startsWith(url)) hosts.add(u.hostname); });
      await p.goto(url + '?test=1'); await p.waitForFunction(() => typeof ShowtimeWardrobe !== 'undefined' || (typeof state !== 'undefined' && renderer.info.render.frame > 3), null, { timeout: 60000 });
      const r = await p.evaluate(async () => {
        const o = {}, wait = (ms) => new Promise((f) => setTimeout(f, ms)), until = async (fn) => { for (let i = 0; i < 100; i++) { if (fn()) return true; await wait(100); } return false; };
        const box = (g) => new THREE.Box3().setFromObject(g);
        // the lion's friends, the luggage, the football and the rest stand clear of the wide rides, and go home again
        o.step = {}; for (const id of ['ref_lion', 'songpyeon', 'n_bell', 't_soccer', 'ref_nutcracker']) { setCostume(id); await wait(150); const g = COS.active.parts.floor.children[0], home = [g.position.x, g.position.z]; equipAccessory('p_duck');
          const went = await until(() => Math.hypot(g.position.x - home[0], g.position.z - home[1]) > 0.15); equipAccessory('p_duck'); if (accEquipped.ride) clearAccessories(); const back = await until(() => Math.hypot(g.position.x - home[0], g.position.z - home[1]) < 0.02); o.step[id] = went && back; }
        setCostume(null); clearAccessories(); equipAccessory('p_key'); await wait(200); const k = ACC_BY_ID.p_key.group.children[0].children[0], big = k.scale.x; equipAccessory('moto'); await wait(300); o.key = [big > 0.9, k.scale.x < 0.5, ACC_BY_ID.p_key.group.position.y > 0.1].join(); clearAccessories();
        // a hair flower stays with a hat and goes away under a mask
        const flower = () => COS.active.slotGroups.filter((s) => s.slot === 'flower').map((s) => s.group.visible).join(); o.flower = {};
        for (const id of ['hanbok_girl', 't_blossom']) { setCostume(id); equipAccessory('hat'); await wait(200); const a = flower(); clearAccessories(); equipAccessory('bs_saja'); await wait(400); o.flower[id] = a + '/' + flower(); clearAccessories(); }
        // the hanging ends of the hanfu scarf stay off what both hands hold
        setCostume('ref_hanfu'); const drape = () => { let n = [0, 0]; [COS.active.parts.armL, COS.active.parts.armR].forEach((a) => a.traverse((m) => { if (m.name === 'hanfu_drape_long' && m.visible) n[0]++; if (m.name === 'hanfu_drape_short' && m.visible) n[1]++; })); return n.join(); };
        await wait(150); const d0 = drape(); equipAccessory('gift'); await wait(200); o.drape = d0 + '/' + drape(); clearAccessories();
        // what a move sets down in front stands clear of the ride
        setCostume('n_dj'); equipAccessory('p_duck'); await wait(300); startEmote('move_n_dj'); await wait(900); const desk = ALL_PROPS.find((m) => m.name === 'move_decks'); o.desk = desk.parent.position.z > 0.3; stopEmote(); clearAccessories();
        // the surprise box holds everything: no ride, wings or floor things through its walls, all back afterwards
        setCostume('ref_lion'); equipAccessory('p_ufo'); equipAccessory('wings'); await wait(300); startEmote('surprisebox'); await wait(500); const size = () => [ACC_BY_ID.p_ufo.group.scale.x, accBackGroup.scale.x, COS.active.parts.floor.scale.x].map((v) => v > 0.5).join(); const inside = size(); stopEmote(); await wait(300); o.box = inside + '/' + size(); clearAccessories(); setCostume(null);
        // clay keeps its size however often it is pressed (old: 40 presses left a sixth)
        enterClayMode(); const vol = () => { const b = new THREE.Box3(), v = new THREE.Vector3(); CLAY.entries.forEach((e) => { if (!isVisibleDeep(e.mesh)) return; const a = e.sculpt; for (let i = 0; i < a.length; i += 9) b.expandByPoint(v.set(a[i], a[i + 1], a[i + 2]).applyMatrix4(e.M)); }); const s = b.getSize(v); return s.x * s.y * s.z; };
        const press = () => { buildKneadTargets(new THREE.Vector3(0, 1, 0.6)); applyKnead(1); }; for (let i = 0; i < 4; i++) press(); const v4 = vol(); for (let i = 0; i < 30; i++) press(); o.clay = +(vol() / v4).toFixed(2); exitClayMode();
        return o;
      });
      check('탈것에 타면 옆에 선 친구·탁자·짐·공이 비켜서고, 내리면 제자리로', Object.values(r.step).every(Boolean), JSON.stringify(r.step));
      check('탈것과 함께면 태엽이 작아지고 위로 올라감', r.key === 'true,true,true', r.key);
      check('머리 꽃핀은 모자와는 함께, 가면을 쓰면 숨음', Object.values(r.flower).every((x) => x === 'true/false'), JSON.stringify(r.flower));
      check('한푸 숄: 두 손 소품을 들면 짧은 자락으로', r.drape === '2,0/0,2', r.drape);
      check('디제이 책상은 오리 튜브 앞에 놓임', r.desk); check('깜짝상자 안에는 탈것·날개·바닥 친구가 안 삐져나오고, 끝나면 돌아옴', r.box === 'false,false,false/true,true,true', r.box);
      check('찰흙: 계속 눌러도 크기가 그대로', r.clay > 0.9 && r.clay < 1.1, String(r.clay));
      // a background whose files never answer gives up, says so, and stays chosen in the save
      await p.route('**/assets/worlds/aurora/**', () => {}); await p.evaluate(() => setBackground('aurora'));
      const gave = await p.waitForFunction(() => BG.mode === 'studio' && document.getElementById('bg-loading').hidden, null, { timeout: 60000 }).then(() => true, () => false);
      check('배경 파일이 답이 없으면 25초 뒤 알리고 스튜디오로 (고른 배경은 기록에 남음)', gave && await p.evaluate(() => BG.keep === 'aurora'), String(gave));
      check('화면을 그리는 파일은 글꼴까지 모두 우리 서버에서', !hosts.size, [...hosts].join()); check('겹쳐 입기 오류 없음', !out.length, out.slice(0, 3).join(' | '));
      await c.close();
    }

    // ---- fonts by mood and lines that break between words (user 2027-01-01: fonts to suit each screen, line breaks that read well) ----
    console.log('\n[실행 가드] 글꼴과 줄바꿈: 화면별 글꼴 · 낱말 안에서 안 끊김 · 문장마다 한 줄 · 10px 아래 글씨 없음 (사용자 요청 2027-01-01)');
    {
      const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } }), p = await c.newPage();
      await p.goto(url + '?test=1'); await p.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
      const r = await p.evaluate(async () => {
        const q = (s) => document.querySelector(s), fam = (s) => getComputedStyle(q(s)).fontFamily.split(',')[0].replace(/"/g, ''), o = {};
        o.fam = [fam('body'), fam('#speech-text'), fam('.rbj-header h1'), fam('#game-picker h2'), fam('#hp-banner')].join();
        o.loaded = (await Promise.all(['Chibi UI', 'Jua', 'Chibi Table', 'Chibi Arcade', 'Chibi Sport', 'Chibi Hand'].map((f) => document.fonts.load('20px "' + f + '"', '치비언 99').then((x) => x.length > 0 && x.every((y) => y.status === 'loaded'), () => false)))).join();
        // no word of a speech bubble is cut: every word keeps to one line
        o.cut = []; for (const text of ['난 GKL 마스코트 치비언이야! 배를 콕 누르거나 머리를 쓰다듬어 봐~', '우리 셋이 함께라면 무섭지 않아! 하나, 둘…']) {
          showSpeech(text); const el = q('#speech-text'), w = document.createTreeWalker(el, 4); let n;
          while ((n = w.nextNode())) for (const m of n.data.matchAll(/\S+/g)) { const R = document.createRange(); R.setStart(n, m.index); R.setEnd(n, m.index + m[0].length); if (new Set([...R.getClientRects()].map((b) => Math.round(b.top))).size > 1) o.cut.push(m[0]); }
          if (el.textContent.replace(/\s+/g, ' ').trim() !== text) o.cut.push('text changed: ' + el.textContent);
        }
        o.rules = document.querySelectorAll('.rbj-rules-list li').length; o.small = ['.rbj-hand-label', '#rbj-message', '.rbj-dialog p', '.rbj-action-note', '#job-title'].filter((s) => q(s) && parseFloat(getComputedStyle(q(s)).fontSize) < 10);
        return o;
      });
      check('글꼴이 역할대로', r.fam === 'Chibi UI,Chibi Cute,Chibi Table,Chibi Arcade,Chibi Sport', r.fam); check('글꼴 파일이 모두 열림', !/false/.test(r.loaded), r.loaded);
      check('말풍선 낱말이 중간에서 안 끊기고 글은 그대로', !r.cut.length, r.cut.join()); check('읽는 글씨는 10px 이상', !r.small.length, r.small.join()); check('블랙잭 규칙은 한 줄에 하나', r.rules >= 5, String(r.rules));
      await c.close();
    }

    // ---- the twelve gifts of the 30-day attendance board (user 12-29: "모델링 검사 꼼꼼히 하고, 마지막으로 겹침 검사까지") ----
    console.log('\n[실행 가드] 출석 선물 12개: 모자 자리 · 칩 링 안 가림 · 색 3가지 · 두 손 소품과 오리 튜브 · 달님 베개와 손잡이 · 한 벌씩 함께 입기 (사용자 요청 2026-12-29)');
    {
      const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } }), p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
      await p.goto(url + '?test=1'); await p.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 60000 });
      const r = await p.evaluate(() => {
        renderer.setAnimationLoop(null); const real = renderer.render, d0 = clock.getDelta; clock.getDelta = () => 0.05; const step = (n) => { renderer.render = () => {}; for (let i = 0; i < n; i++) animate(); renderer.render = real; stopEmote(); };
        setBackground('studio', { silent: true }); stopEmote(); setCostume(null); clearAccessories(); const o = { hats: {}, ring: [], colors: [], cuffs: [], hidden: {} }, v = new THREE.Vector3(), w = new THREE.Vector3(), mine = COSTUMES.filter((d) => d.attend), props = ACCESSORIES.filter((d) => d.attend && d.attend <= 30).sort((a, b) => a.attend - b.attend);
        o.days = [mine.map((d) => d.attend).join(), props.map((d) => d.attend).join()];
        const points = (roots, fn) => roots.forEach((g) => g.traverse((m) => { if (!m.isMesh || m.isInstancedMesh || !m.visible) return; const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) fn(v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld)); }));
        const cuffsOf = (d) => {
          [leftArmPivot, rightArmPivot].forEach((A) => { let n = 0; A.traverseVisible((m) => { if (m.name !== 'fittedSleeve') return; n++; const P = m.geometry.attributes.position, cols = 65, rows = P.count / cols, rad = (j) => { const R = []; for (let i = 0; i < cols; i++) R.push(Math.hypot(P.getX(i * rows + j), P.getZ(i * rows + j))); return [Math.min(...R), Math.max(...R), P.getY(j)]; };
            for (let j = 0; j < 9; j++) { const [a, b, y] = rad(j); if (b - a > 0.004 || j === 0 && b > armR(y) || b - armR(y) > 0.075) o.cuffs.push([d.id, j, +a.toFixed(3), +b.toFixed(3), +armR(y).toFixed(3)].join(':')); } }); if (n !== 1) o.cuffs.push(d.id + ' sleeves ' + n); });
        };
        for (const d of mine) {
          setCostume(d.id); step(25); scene.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(maneRing.matrixWorld).invert(), pts = []; let deep = 0, over = 0;
          points([d.parts.head], (q) => { q.applyMatrix4(inv); const k = chipRingSdf(q.x, q.y, q.z); deep = Math.max(deep, -k); pts.push([q.x, q.z, k]); });
          const cx = pts.reduce((a, q) => a + q[0], 0) / pts.length, S = Array(16).fill(9); pts.forEach(([x, z, k]) => { if (Math.hypot(x - cx, z) > 0.12) { const i = Math.floor((Math.atan2(x - cx, z) / (2 * Math.PI) + 1) * 16) % 16; S[i] = Math.min(S[i], k); } }); o.hats[d.id] = [+deep.toFixed(3), +Math.max(...S.filter((q) => q < 9)).toFixed(3)];
          points([d.parts.body], (q) => { w.copy(q).applyMatrix4(inv); const a = Math.hypot(w.x, w.y); if (a < 0.8 && w.z > 0.2 && w.z < 0.6) over++; }); if (over) o.ring.push(d.id + ':' + over); // nothing of the clothes in front of the ring
          if (!d.colors || d.colors.length !== 3) o.colors.push(d.id);
          // cuffs (user 12-29: "특히 소매 부분"): the rim is round and lies near the arm, and the lining runs into the arm. Old: rims dented for the resting pose looked torn with the arms up or forward
          cuffsOf(d);
        }
        // the showtime set had the same torn rims (user 12-29: "고쳐주고 바로 본 서버로 넘겨줘")
        ['n_magic', 'n_bell', 'n_slot', 'n_frost', 'n_star', 'n_dj', 'n_cloud', 'n_snail', 'n_sandwich', 'n_disco', 'f_chef', 'f_bee', 'f_astro', 'f_berry',
          // ten older costumes had open bells: with the arms forward the body and belt stood in them (user 12-29)
          'royal_red', 'royal_blue', 'hanbok_boy', 'hanbok_girl', 'chuseok', 'songpyeon', 'liberation', 't_seonbi', 't_hanyang', 't_suit'].forEach((id) => { setCostume(id); step(2); cuffsOf({ id }); });
        // how much of a held thing shows, against the same thing on the bare body without a ride
        const seen = (d) => { const mag = new THREE.MeshBasicMaterial({ color: 0xff00ff, toneMapped: false, side: THREE.DoubleSide }), all = mag.clone(); all.depthTest = false; all.transparent = true; const L = []; d.group.traverse((m) => { if (m.isMesh && m.visible && !m.material.transparent) L.push([m, m.material, m.renderOrder]); });
          renderer.setPixelRatio(1); renderer.setSize(300, 300, false); const gl = renderer.getContext(), buf = new Uint8Array(360000), cam = new THREE.PerspectiveCamera(20, 1, 0.1, 50), n = []; cam.position.set(0, 1.35, 6); cam.lookAt(0, 0.6, 0);
          for (const M of [all, mag]) { L.forEach(([m]) => { m.material = M; m.renderOrder = M === all ? 999 : 0; }); renderer.render(scene, cam); gl.readPixels(0, 0, 300, 300, gl.RGBA, gl.UNSIGNED_BYTE, buf); let k = 0; for (let i = 0; i < buf.length; i += 4) if (buf[i] > 235 && buf[i + 1] < 30 && buf[i + 2] > 235) k++; n.push(k); }
          L.forEach(([m, a, q]) => { m.material = a; m.renderOrder = q; }); return n[1] / Math.max(1, n[0]); };
        setCostume(null); const bare = {}; for (const id of [...props.map((d) => d.id), 'gift', 'a_clock']) { equipAccessory(id); step(20); bare[id] = seen(ACC_BY_ID[id]); equipAccessory(id); }
        const look = (cos, id, ride) => { setCostume(cos); if (ride) equipAccessory(ride); equipAccessory(id); step(25); const s = seen(ACC_BY_ID[id]); if (!(s >= bare[id] - 0.12)) o.hidden[[cos, id, ride].filter(Boolean).join('+')] = [+s.toFixed(2), +bare[id].toFixed(2)]; clearAccessories(); };
        ['a_moon', 'a_boat', 'a_cake', 'gift', 'a_clock'].forEach((id) => look(null, id, 'p_duck')); ['bike', 'moto'].forEach((k) => look(null, 'a_moon', k)); mine.forEach((d, i) => { look(d.id, props[i].id); ['p_duck', 'p_ufo'].forEach((k) => look(d.id, props[i].id, k)); });
        setCostume(null); equipAccessory('p_duck'); step(3); o.home = ACC_BY_ID.p_duck.group.children[0].rotation.y; equipAccessory('gift'); step(3); clearAccessories(); equipAccessory('gift'); step(3); o.back = ACC_BY_ID.gift.group.userData.room.join(); clearAccessories(); clock.getDelta = d0; return o;
      });
      check('코스튬 5·10·15·20·25·30번째, 소품 3·8·13·18·23·28번째, 코스튬마다 색 3가지', r.days[0] === '5,10,15,20,25,30' && r.days[1] === '3,8,13,18,23,28' && !r.colors.length, JSON.stringify([r.days, r.colors]));
      check('모자 6개: 링에 0.035 넘게 파묻히지 않고 0.03 넘게 뜨지 않음', Object.values(r.hats).every(([a, b]) => a <= 0.035 && b <= 0.03), JSON.stringify(r.hats));
      check('옷이 칩 링 앞을 가리지 않음', !r.ring.length, r.ring.join()); check('소맷부리가 둥글고 팔에 닫혀 있음', !r.cuffs.length, r.cuffs.slice(0, 6).join(' '));
      check('두 손 소품이 오리 머리·자전거 손잡이·새 옷에 묻히지 않음', !Object.keys(r.hidden).length, JSON.stringify(r.hidden));
      check('두 손이 비면 오리 머리도 소품도 제자리', r.home === 0 && r.back === '0,0', `${r.home} / ${r.back}`); check('출석 선물 오류 없음', !errs.length, errs.slice(0, 3).join(' | '));
      await c.close();
    }
  } finally { await browser.close(); srv.close(); }
  console.log(failures.length ? `\n❌ 회귀 가드 실패 ${failures.length}건 — 배포 금지` : '\n✅ 회귀 가드 통과');
  process.exit(failures.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
