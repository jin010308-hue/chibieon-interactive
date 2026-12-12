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
check('PNG/WebP 사진 저장 없음', !/toDataURL\('image\/(png|webp)'|'image\/(png|webp)',\s*0?\.?\d*\)/.test(src));
check('파일명 형식 prefix-YYYYMMDD-HHMMSS.jpg',
  /`\$\{prefix\}-\$\{d\.getFullYear\(\)\}[^`]*\.jpg`/.test(src));
check('AR 사진 prefix chibion-ar 유지', /'chibion-ar'/.test(src));
check('iOS는 공유 시트로 사진 앱 저장', /if \(!IS_IOS\) return;[\s\S]{0,700}navigator\.share\(\{ files: \[file\] \}\)/.test(src));
check('찰흙 누를 때 애정도 보상 addAffection(12, …) 유지',
  /CLAY\.press = \{[\s\S]{0,800}addAffection\(12, x, y\)/.test(src));
check('케이크 높이·받침 기준 위치 유지 (0, 0.52, 0.44)',
  /propCake\.position\.set\(0, 0\.52, 0\.44\)/.test(src));
check('진행 저장 키 chibion-progress-v1 유지 (기존 사용자 데이터 호환)',
  /PROGRESS_STORAGE_KEY = 'chibion-progress-v1'/.test(src) && /format: 'chibion-progress'/.test(src));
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
check('하단 바 맨 오른쪽이 📷 캡처 버튼',
  (() => { const dock = src.slice(src.indexOf('id="action-dock"'), src.indexOf('</footer>'));
    const ids = [...dock.matchAll(/<button id="([^"]+)"/g)].map((m) => m[1]); return ids[ids.length - 1] === 'btn-capture'; })());

function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const p = decodeURIComponent(req.url.split('?')[0]);
      const file = path.join(ROOT, p === '/' ? 'index.html' : p);
      if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': file.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    }).listen(0, '127.0.0.1', () => resolve(srv));
  });
}

(async () => {
  console.log('\n[실행 가드] 같은 기기 재접속 시 진행 상태 유지');
  const srv = await serve();
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
    const url = `http://127.0.0.1:${srv.address().port}/`;
    const ready = () => page.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 15000 });
    await page.goto(url); await ready();
    await page.evaluate(() => { state.level = 7; state.affection = 42; saveProgress(); });
    await page.reload(); await ready();
    const after = await page.evaluate(() => ({ level: state.level, affection: Math.round(state.affection) }));
    check('새로고침 후 레벨·친밀도 유지', after.level === 7 && after.affection === 42, JSON.stringify(after));
    await page.evaluate(() => { state.level = 1; state.affection = 0; saveProgress(); });
    check('페이지 JS 오류 없음', errors.length === 0, errors.join(' | '));
    // ---- 👋 인사: 점프 없이 인삿말 + 손 흔들기 / 두 손 가득이면 인삿말만 ----
    console.log('\n[실행 가드] 인사 = 인삿말 + 손 흔들기(점프 없음) · 한 손 소품은 다른 손 · 두 손 소품은 인삿말만');
    const GREETING = '안녕하세요! 세븐럭 카지노 마스코트 치비언입니다! 👋';
    {
      // Press 인사 (optionally holding a prop) and record the arm peaks, height, emote and speech.
      const greet = async (prop, emoteId) => page.evaluate(async ([prop, emoteId]) => {
        stopEmote(); state.jumpTimer = 0;
        if (accEquipped.hand) equipAccessory(accEquipped.hand);
        if (prop) equipAccessory(prop);
        await new Promise((r) => setTimeout(r, 500));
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
      await page.evaluate(() => { state.unlockedAccessories = true; });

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
      check('감정표현 패널은 13종 그대로 (인사는 패널에 안 보임)', panel === 13, String(panel));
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

    // ---- 손에 든 소품은 얼굴을 가리지 않는다 (사용자 결정 2026-12-12) ----
    console.log('\n[실행 가드] 손에 든 소품(일반 소품 + 코스튬 소품)이 얼굴을 가리지 않음 — 정면 · 좌우 30°');
    {
      const cases = await page.evaluate(() => [
        ...ACCESSORIES.filter((d) => d.slot === 'hand').map((d) => 'acc:' + d.id),
        ...COSTUMES.filter((d) => { buildCostume(d); return d.slotGroups.some((g) => g.slot === 'hand'); }).map((d) => 'cos:' + d.id)
      ]);
      const fails = [];
      for (const cs of cases) {
        const r = await page.evaluate(async (cs) => {
          const [kind, id] = cs.split(':');
          stopEmote(); setCostume(null); state.unlockedAccessories = true;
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

    // ---- 사원증 이름 ----
    console.log("\n[실행 가드] '이름' 버튼 → 사원증 이름 입력 · 저장 · 재접속 유지");
    {
      await page.evaluate(() => document.getElementById('btn-badge-name').click());
      await page.waitForTimeout(150);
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
    await ctx.close();

    // ---- 사진 저장 경로: 기기·브라우저별 ----
    const UA = {
      chromeAndroid: 'Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
      kakaoAndroid: 'Mozilla/5.0 (Linux; Android 14; SM-S921N Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36;KAKAOTALK 2410560',
    };
    async function savePage(ua) {
      const c = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: ua, hasTouch: true, isMobile: true });
      const pg = await c.newPage();
      await pg.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await pg.goto(url);
      await pg.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 15000 });
      await pg.evaluate(() => document.getElementById('btn-capture').click());
      await pg.waitForFunction(() => !!AR.lastPhotoBlob, null, { timeout: 5000 });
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
  } finally { await browser.close(); srv.close(); }
  console.log(failures.length ? `\n❌ 회귀 가드 실패 ${failures.length}건 — 배포 금지` : '\n✅ 회귀 가드 통과');
  process.exit(failures.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
