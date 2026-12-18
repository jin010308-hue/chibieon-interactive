#!/usr/bin/env node
// Verifies the three new accessory mounts against the character SDFs and checks save/restore.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const failures = [];
function check(name, ok, detail = '') {
  console.log((ok ? '  ✅ ' : '  ❌ ') + name + (detail ? ' — ' + detail : ''));
  if (!ok) failures.push(name);
}
function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const pathname = decodeURIComponent(req.url.split('?')[0]);
      const file = path.join(ROOT, pathname === '/' ? 'index.html' : pathname);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404); return res.end();
      }
      res.writeHead(200, { 'Content-Type': file.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    }).listen(0, '127.0.0.1', () => resolve(server));
  });
}
(async () => {
  const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  check('신규 슬롯과 세 액세서리 카탈로그 등록',
    /back: '등'/.test(src) && /face: '얼굴'/.test(src) &&
    /id: 'wings'[^\n]*slot: 'back'/.test(src) &&
    /id: 'kf94Mask'[^\n]*slot: 'face'/.test(src) &&
    /id: 'tumbler2_3'[^\n]*slot: 'hand'[^\n]*grip: 'one'/.test(src));
  check('세 모델은 최초 장착 시 생성되고 교체·해제 시 GPU 리소스 해제',
    ['wings', 'kf94Mask', 'tumbler2_3'].every((id) => new RegExp("id: '" + id + "'[^\n]*lazy: true[^\n]*disposeOnUnequip: true").test(src)) &&
    /function disposeAccessoryModel[\s\S]{0,1100}resource\.dispose\(\)[\s\S]{0,150}def\.group\.clear\(\)/.test(src));
  check('AR·촉감 모드·털 가림 계산에 신규 장착 그룹 포함',
    /accFaceGroup\.visible = !hidden/.test(src) && /accBackGroup\.visible = !hidden/.test(src) &&
    /\[\.\.\.COS_CONTAINERS, accHeadGroup, accFaceGroup, accBackGroup/.test(src) &&
    /\[cosHead, cosBody, cosArmL, cosArmR, cosTail, accHeadGroup, accFaceGroup, accBackGroup/.test(src));

  const server = await serve();
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/three.min.js', (route) => route.fulfill({
      body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')),
      contentType: 'application/javascript'
    }));
    await page.route(/tailwindcss|cdn\.tailwind|fonts\.googleapis/, (route) => route.fulfill({ body: '', contentType: 'text/plain' }));
    const url = 'http://127.0.0.1:' + server.address().port + '/';
    const ready = () => page.waitForFunction(
      () => typeof state !== 'undefined' && renderer.info.render.frame > 3,
      null, { timeout: 30000 }
    );
    await page.goto(url); await ready();
    await page.evaluate(() => {
      state.level = 40;
      state.unlockedAccessories = true;
      ['wings', 'kf94Mask', 'tumbler2_3'].forEach((id) => equipAccessory(id));
      saveProgress();
    });
    await page.waitForTimeout(500);
    const geometry = await page.evaluate(() => {
      scene.updateMatrixWorld(true);
      const sampleMin = (root, inverse, sdf) => {
        let min = Infinity, count = 0, at = null, worldAt = null, objectName = '';
        root.traverse((obj) => {
          if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
          const attr = obj.geometry.attributes.position, p = new THREE.Vector3();
          for (let i = 0; i < attr.count; i++) {
            p.fromBufferAttribute(attr, i).applyMatrix4(obj.matrixWorld);
            const worldPoint = p.clone();
            p.applyMatrix4(inverse);
            const d = sdf(p.x, p.y, p.z);
            if (d < min) {
              min = d; at = p.toArray().map((v) => +v.toFixed(4));
              worldAt = worldPoint.toArray().map((v) => +v.toFixed(4));
              objectName = obj.name || obj.geometry.type;
            }
            count++;
          }
        });
        return { min: Number.isFinite(min) ? +min.toFixed(4) : null, vertices: count, at, worldAt, objectName };
      };
      const headInverse = new THREE.Matrix4().copy(headModelGroup.matrixWorld).invert();
      const rootInverse = new THREE.Matrix4().copy(characterRoot.matrixWorld).invert();
      const wings = sampleMin(ACC_BY_ID.wings.group, headInverse, backManeSdf);
      const ring = sampleMin(ACC_BY_ID.wings.group, headInverse, chipRingSdf);
      const mask = sampleMin(ACC_BY_ID.kf94Mask.group, headInverse, faceSdf);
      const cup = sampleMin(ACC_BY_ID.tumbler2_3.group, rootInverse, (x, y, z) => torsoSdf(x, y, z, false));
      const cupFace = sampleMin(ACC_BY_ID.tumbler2_3.group, headInverse, faceSdf);
      const cupRing = sampleMin(ACC_BY_ID.tumbler2_3.group, headInverse, chipRingSdf);
      const armInverse = new THREE.Matrix4().copy(rightArmPivot.matrixWorld).invert();
      const handleMesh = ACC_BY_ID.tumbler2_3.group.getObjectByName('tumbler_handle');
      const handleToArm = new THREE.Matrix4().multiplyMatrices(armInverse, handleMesh.matrixWorld);
      const handleOrigin = new THREE.Vector3().setFromMatrixPosition(handleToArm);
      const handleAxis = (v) => v.applyMatrix4(handleToArm).sub(handleOrigin).toArray().map((n) => +n.toFixed(4));
      const handleBasisInArm = {
        x: handleAxis(new THREE.Vector3(1, 0, 0)),
        y: handleAxis(new THREE.Vector3(0, 1, 0)),
        z: handleAxis(new THREE.Vector3(0, 0, 1))
      };
      const armRadiusAt = (y) => {
        const profile = [[-0.44, 0.001], [-0.426, 0.062], [-0.390, 0.112], [-0.325, 0.136],
          [-0.235, 0.138], [-0.135, 0.124], [-0.040, 0.106], [0.032, 0.088], [0.068, 0.052], [0.080, 0.001]];
        if (y < profile[0][0] || y > profile[profile.length - 1][0]) return null;
        for (let i = 0; i < profile.length - 1; i++) {
          const a = profile[i], b = profile[i + 1];
          if (y >= a[0] && y <= b[0]) return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]);
        }
        return 0;
      };
      const arm = sampleMin(ACC_BY_ID.tumbler2_3.group, armInverse, (x, y, z) => {
        const r = armRadiusAt(y);
        return r === null ? 99 : Math.hypot(x, z / 0.9) - r;
      });
      const cupInverse = new THREE.Matrix4().copy(ACC_BY_ID.tumbler2_3.group.matrixWorld).invert();
      const armCollisionInCup = arm.worldAt ? new THREE.Vector3(...arm.worldAt).applyMatrix4(cupInverse).toArray().map((v) => +v.toFixed(4)) : null;
      return {
        equipped: { ...accEquipped },
        wings, ring, mask, cup, cupFace, cupRing, arm, armCollisionInCup, handleBasisInArm,
        tumblerScale: ACC_BY_ID.tumbler2_3.group.children[0] && ACC_BY_ID.tumbler2_3.group.children[0].scale.x,
        allVisible: ['wings', 'kf94Mask', 'tumbler2_3'].every((id) => ACC_BY_ID[id].group.visible)
      };
    });
    check('세 소품이 서로 다른 슬롯에서 동시에 표시', geometry.allVisible &&
      geometry.equipped.back === 'wings' && geometry.equipped.face === 'kf94Mask' && geometry.equipped.hand === 'tumbler2_3',
      JSON.stringify(geometry.equipped));
    check('대형 날개 모든 정점이 뒤통수 돔 바깥', geometry.wings.vertices > 1000 && geometry.wings.min > 0.005,
      JSON.stringify(geometry.wings));
    check('대형 날개가 카지노 칩 갈기 링을 관통하지 않음', geometry.ring.vertices > 1000 && geometry.ring.min > 0.005,
      JSON.stringify(geometry.ring));
    check('마스크 패널·접힘선·귀걸이 밴드가 얼굴 표면 바깥', geometry.mask.vertices > 100 && geometry.mask.min > 0.004,
      JSON.stringify(geometry.mask));
    check('텀블러가 몸통 SDF 바깥에 배치', geometry.cup.vertices > 100 && geometry.cup.min > 0.002,
      JSON.stringify(geometry.cup));
    check('텀블러가 얼굴 표면을 관통하지 않음', geometry.cupFace.vertices > 100 && geometry.cupFace.min > 0.002,
      JSON.stringify(geometry.cupFace));
    check('텀블러가 카지노 칩 갈기 링을 관통하지 않음', geometry.cupRing.vertices > 100 && geometry.cupRing.min > 0.002,
      JSON.stringify(geometry.cupRing));
    check('텀블러가 오른팔 표면을 관통하지 않음', geometry.arm.vertices > 100 && geometry.arm.min > 0.002,
      JSON.stringify({ ...geometry.arm, tumblerLocal: geometry.armCollisionInCup, handleBasisInArm: geometry.handleBasisInArm }));
    check('텀블러 전체 스케일이 2/3', Math.abs(geometry.tumblerScale - 2 / 3) < 0.0001, String(geometry.tumblerScale));
    check('브랜드 로고·브랜드 텍스트를 텀블러 모델에 추가하지 않음',
      /function buildLogoFreeTumbler[\s\S]{0,4500}g\.scale\.setScalar\(2 \/ 3\)/.test(src));

    await page.reload(); await ready();
    const restored = await page.evaluate(() => ({
      level: state.level,
      accessories: { ...accEquipped },
      built: ['wings', 'kf94Mask', 'tumbler2_3'].every((id) => ACC_BY_ID[id].built)
    }));
    check('새로고침 후 세 소품 선택 상태 복원', restored.accessories.back === 'wings' &&
      restored.accessories.face === 'kf94Mask' && restored.accessories.hand === 'tumbler2_3' && restored.built,
      JSON.stringify(restored));

    await page.evaluate(() => {
      ['wings', 'kf94Mask', 'tumbler2_3'].forEach((id) => equipAccessory(id));
    });
    const disposed = await page.evaluate(() => ({
      none: !accEquipped.back && !accEquipped.face && !accEquipped.hand,
      rebuilt: ['wings', 'kf94Mask', 'tumbler2_3'].every((id) => !ACC_BY_ID[id].built)
    }));
    check('소품 해제 시 새 모델의 리소스 해제·lazy 상태 초기화', disposed.none && disposed.rebuilt, JSON.stringify(disposed));
    check('페이지 JavaScript 오류 없음', errors.length === 0, errors.join(' | '));
  } finally {
    await browser.close();
    server.close();
  }
  if (failures.length) process.exit(1);
  console.log('\n✅ 신규 소품 모델·비관통·저장/복원 검사 통과');
})().catch((error) => { console.error(error); process.exit(1); });
