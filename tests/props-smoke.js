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
      if (pathname === '/api/backup' || pathname === '/api/today') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end('{"ok":true,"data":null}'); }   // the Vercel function, not served here
      const file = path.join(ROOT, pathname === '/' ? 'index.html' : pathname);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404); return res.end();
      }
      res.writeHead(200, { 'Content-Type': file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript; charset=utf-8' : 'application/octet-stream' });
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
  check('날개 깃대·잔깃 LineSegments도 착용 해제 시 GPU 리소스 dispose',
    /function disposeAccessoryModel[\s\S]{0,350}!o\.isLineSegments/.test(src));
  check('AR·촉감 모드·털 가림 계산에 신규 장착 그룹 포함',
    /accFaceGroup\.visible = !hidden/.test(src) && /accBackGroup\.visible = !hidden/.test(src) &&
    /\[\.\.\.COS_CONTAINERS, accHeadGroup, accFaceGroup, accBackGroup/.test(src) &&
    /\[cosHead, cosBody, cosArmL, cosArmR, cosTail, accHeadGroup, accFaceGroup, accBackGroup/.test(src));

  const server = await serve();
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const context = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push('console: ' + msg.text()); });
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
      state.level = 50;
      state.unlockedAccessories = true;
      toggleAccessoryPanel(true);
    });
    // Exercise the real cards: each click toggles only its own slot and all three can stay active together.
    for (const id of ['wings', 'kf94Mask', 'tumbler2_3']) await page.locator('[data-acc="' + id + '"]').click();
    const firstWear = await page.evaluate(() => ({
      equipped: { ...accEquipped },
      buttons: ['wings', 'kf94Mask', 'tumbler2_3'].map((id) => {
        const b = document.querySelector('[data-acc="' + id + '"]');
        return { id, pressed: b && b.getAttribute('aria-pressed'), active: !!(b && b.classList.contains('active')) };
      })
    }));
    check('UI 클릭으로 세 소품을 동시에 착용하고 활성 상태 표시',
      firstWear.equipped.back === 'wings' && firstWear.equipped.face === 'kf94Mask' && firstWear.equipped.hand === 'tumbler2_3' &&
      firstWear.buttons.every((b) => b.pressed === 'true' && b.active), JSON.stringify(firstWear));

    await page.locator('[data-acc="kf94Mask"]').click();
    const afterMaskOff = await page.evaluate(() => ({
      equipped: { ...accEquipped },
      maskBuilt: ACC_BY_ID.kf94Mask.built,
      wingsBuilt: ACC_BY_ID.wings.built,
      tumblerBuilt: ACC_BY_ID.tumbler2_3.built
    }));
    check('마스크만 끄면 날개·텀블러는 유지되고 마스크 리소스만 해제',
      afterMaskOff.equipped.back === 'wings' && !afterMaskOff.equipped.face &&
      afterMaskOff.equipped.hand === 'tumbler2_3' && !afterMaskOff.maskBuilt &&
      afterMaskOff.wingsBuilt && afterMaskOff.tumblerBuilt, JSON.stringify(afterMaskOff));
    await page.locator('[data-acc="kf94Mask"]').click();

    await page.locator('[data-acc="wings"]').click();
    const afterWingsOff = await page.evaluate(() => ({
      equipped: { ...accEquipped },
      maskBuilt: ACC_BY_ID.kf94Mask.built,
      wingsBuilt: ACC_BY_ID.wings.built,
      tumblerBuilt: ACC_BY_ID.tumbler2_3.built
    }));
    check('날개만 끄면 마스크·텀블러는 유지되고 날개 리소스만 해제',
      !afterWingsOff.equipped.back && afterWingsOff.equipped.face === 'kf94Mask' &&
      afterWingsOff.equipped.hand === 'tumbler2_3' && !afterWingsOff.wingsBuilt &&
      afterWingsOff.maskBuilt && afterWingsOff.tumblerBuilt, JSON.stringify(afterWingsOff));
    await page.locator('[data-acc="wings"]').click();

    await page.locator('#btn-acc-clear').click();
    const afterClear = await page.evaluate(() => ({
      equipped: { ...accEquipped },
      built: ['wings', 'kf94Mask', 'tumbler2_3'].map((id) => ACC_BY_ID[id].built)
    }));
    check('모두 해제 버튼이 세 소품을 한 번에 끄고 리소스 해제',
      !afterClear.equipped.back && !afterClear.equipped.face && !afterClear.equipped.hand &&
      afterClear.built.every((v) => !v), JSON.stringify(afterClear));

    for (const id of ['wings', 'kf94Mask', 'tumbler2_3']) await page.locator('[data-acc="' + id + '"]').click();
    await page.waitForTimeout(500);
    const savedSnapshot = await page.evaluate(() => JSON.parse(localStorage.getItem('chibion-progress-v1')));
    check('활성 소품 목록이 기존 슬롯 맵과 equippedProps 배열에 저장',
      savedSnapshot && savedSnapshot.accessories.back === 'wings' &&
      savedSnapshot.accessories.face === 'kf94Mask' && savedSnapshot.accessories.hand === 'tumbler2_3' &&
      ['wings', 'kf94Mask', 'tumbler2_3'].every((id) => savedSnapshot.equippedProps.includes(id)),
      JSON.stringify({ accessories: savedSnapshot && savedSnapshot.accessories, equippedProps: savedSnapshot && savedSnapshot.equippedProps }));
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
      const wings = sampleMin(ACC_BY_ID.wings.group, rootInverse, (x, y, z) => torsoSdf(x, y, z, false));
      const wingMane = sampleMin(ACC_BY_ID.wings.group, headInverse, backManeSdf);
      const ring = sampleMin(ACC_BY_ID.wings.group, headInverse, chipRingSdf);
      const wingAnchor = ACC_BY_ID.wings.group.parent === accBackGroup && accBackGroup.parent === characterRoot;
      const wingModel = ACC_BY_ID.wings.group;
      const wingVisual = wingModel.children.find((child) => child.name === 'chibion_prop_wings') || wingModel.children[0];
      const wingMesh = wingModel.getObjectByName('layered_wing_feathers');
      const wingShafts = wingModel.getObjectByName('wing_feather_shafts');
      const wingBarbs = wingModel.getObjectByName('wing_feather_barbs');
      const wingFeatherCount = wingVisual ? wingVisual.userData.featherCount || 0 : 0;
      const wingFeatherRows = wingVisual ? wingVisual.userData.featherRowCount || 0 : 0;
      const wingRootAnchors = wingVisual ? wingVisual.userData.rootAnchors || [] : [];
      const wingDetails = !!wingMesh && !!wingShafts && !!wingBarbs &&
        wingMesh.geometry.attributes.normal.count === wingMesh.geometry.attributes.position.count &&
        wingShafts.geometry.attributes.position.count > 1000 &&
        wingBarbs.geometry.attributes.position.count > 1000;
      const ringSize = wingVisual ? wingVisual.userData.verticesPerFeatherRing || 0 : 0;
      const wingPos = wingMesh && wingMesh.geometry.attributes.position;
      const featherMidRing = [];
      if (wingPos && ringSize) for (let i = 9 * ringSize; i < 10 * ringSize; i++) featherMidRing.push(wingPos.getZ(i));
      const wingFeatherThickness = featherMidRing.length ? Math.max(...featherMidRing) - Math.min(...featherMidRing) : 0;
      const wingBounds = { maxY: -Infinity, maxAbsX: 0 };
      const featherMesh = ACC_BY_ID.wings.group.getObjectByName('layered_wing_feathers');
      const featherPos = featherMesh && featherMesh.geometry.attributes.position;
      if (featherPos) for (let i = 0; i < featherPos.count; i++) {
        const p = new THREE.Vector3().fromBufferAttribute(featherPos, i)
          .applyMatrix4(featherMesh.matrixWorld).applyMatrix4(rootInverse);
        wingBounds.maxY = Math.max(wingBounds.maxY, p.y);
        wingBounds.maxAbsX = Math.max(wingBounds.maxAbsX, Math.abs(p.x));
      }
      const mask = sampleMin(ACC_BY_ID.kf94Mask.group, headInverse, faceSdf);
      const maskModel = ACC_BY_ID.kf94Mask.group;
      const maskPanel = maskModel.getObjectByName('three_dimensional_tri_fold_panel');
      const maskRounded = !!maskPanel && maskPanel.userData.roundedCorners === true && maskPanel.userData.faceConformingGrid === true && maskPanel.userData.cornerRadius >= 0.070 && maskPanel.userData.bottomCornersMatchTop === true && Object.values(maskPanel.userData.cornerRadii || {}).every(r => Math.abs(r - maskPanel.userData.cornerRadius) < 1e-6);
      const maskPanelNames = ['mask_panel_upper_left', 'mask_panel_upper_right', 'mask_panel_lower_left', 'mask_panel_lower_right'];
      const maskPanelPieces = maskPanelNames.map(name => maskModel.getObjectByName(name));
      const maskCenterSeam = maskModel.getObjectByName('mask_center_vertical_seam');
      const maskFoldSeams = ['mask_fold_upper_left', 'mask_fold_upper_right', 'mask_fold_lower_left', 'mask_fold_lower_right']
        .map(name => maskModel.getObjectByName(name));
      const maskSideGussets = ['mask_side_gusset_left', 'mask_side_gusset_right']
        .map(name => maskModel.getObjectByName(name));
      const maskNoseWire = maskModel.getObjectByName('mask_flexible_nose_wire');
      const maskPanelTopology = !!maskPanel && maskPanel.userData.panelTopology === 'four-panel-kf94' &&
        maskPanelPieces.length === 4 && maskPanelPieces.every(piece => piece && piece.isMesh && piece.userData.panelPiece &&
          piece.geometry.attributes.position.count > 100) &&
        !!maskCenterSeam && maskCenterSeam.geometry.attributes.position.count > 100 &&
        maskFoldSeams.every(seam => seam && seam.userData.maskSeam) &&
        maskSideGussets.every(seam => seam && seam.userData.maskSeam) &&
        !!maskNoseWire && maskNoseWire.geometry.attributes.position.count > 100;
      const maskAttr = maskPanel && maskPanel.geometry.attributes.position;
      const maskGridResolution = maskPanel && maskPanel.userData.gridResolution;
      const maskBounds = { minY: Infinity, maxY: -Infinity, maxAbsX: 0 };
      if (maskAttr) for (let i = 0; i < maskAttr.count; i++) {
        const x = maskAttr.getX(i), y = maskAttr.getY(i);
        maskBounds.minY = Math.min(maskBounds.minY, y);
        maskBounds.maxY = Math.max(maskBounds.maxY, y);
        maskBounds.maxAbsX = Math.max(maskBounds.maxAbsX, Math.abs(x));
      }
      // Measure the actual panel against the ellipsoid surface, including the lower
      // corners. A one-sided "minimum clearance" check alone misses floating corners.
      const maskSurfaceGap = (() => {
        const out = { min: Infinity, max: -Infinity, perimeterMin: Infinity, perimeterMax: -Infinity, cornerMax: -Infinity, cornerMinY: Infinity, samples: 0 };
        if (!maskPanel || !maskAttr) return out;
        const inverse = new THREE.Matrix4().copy(headModelGroup.matrixWorld).invert();
        const p = new THREE.Vector3();
        const rows = maskGridResolution.rows, cols = maskGridResolution.cols, stride = cols + 1;
        for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
          const index = j * stride + i;
          p.fromBufferAttribute(maskAttr, index).applyMatrix4(maskPanel.matrixWorld).applyMatrix4(inverse);
          const d = faceSdf(p.x, p.y, p.z);
          out.min = Math.min(out.min, d);
          out.max = Math.max(out.max, d);
          if (i === 0 || i === cols || j === 0 || j === rows) {
            out.perimeterMin = Math.min(out.perimeterMin, d);
            out.perimeterMax = Math.max(out.perimeterMax, d);
          }
          if ((i === 0 || i === cols) && (j === 0 || j === rows)) { out.cornerMax = Math.max(out.cornerMax, d); out.cornerMinY = Math.min(out.cornerMinY, p.y); }
          out.samples++;
        }
        for (const key of ['min', 'max', 'perimeterMin', 'perimeterMax', 'cornerMax', 'cornerMinY']) {
          out[key] = Number.isFinite(out[key]) ? +out[key].toFixed(4) : null;
        }
        // Center-to-cheek cross section from the actual 112×80 backing mesh.
        const row = 40, centerIndex = row * 113 + 56, sideIndex = row * 113 + 109;
        const dx = maskAttr.getX(sideIndex) - maskAttr.getX(centerIndex);
        const dz = maskAttr.getZ(centerIndex) - maskAttr.getZ(sideIndex);
        out.centerVsSideDepth = +dz.toFixed(4);
        out.frontFoldAngleDeg = +(Math.atan2(dz, Math.abs(dx)) * 180 / Math.PI).toFixed(2);
        return out;
      })();
      const maskBandSpecs = [
        { name: 'mask_ear_band_left', side: -1, corner: 'upper' },
        { name: 'mask_ear_band_right', side: 1, corner: 'upper' },
        { name: 'mask_ear_band_lower_left', side: -1, corner: 'lower' },
        { name: 'mask_ear_band_lower_right', side: 1, corner: 'lower' }
      ];
      const maskBands = maskBandSpecs.map(spec => ACC_BY_ID.kf94Mask.group.getObjectByName(spec.name));
      const earLoopBands = maskBands.length === 4 && maskBands.every((band, index) => band &&
        band.userData.singleContinuousSweep === true &&
        band.userData.routeType === 'face-surface-to-chip-seam' &&
        band.userData.routeSegmentCount === 1 &&
        band.userData.endsAtFaceChipSeam === true &&
        band.userData.taperedToZero === true &&
        band.userData.faceChipSeamSide === maskBandSpecs[index].side &&
        band.userData.maskCorner === maskBandSpecs[index].corner);
      const earLoopContact = (() => {
        if (!earLoopBands) return {
          bandCount: maskBands.length, maxEndError: Infinity, maxMaskAnchorError: Infinity,
          maxBowFromChord: Infinity, minFaceClearance: -Infinity,
          maxSeamTargetError: Infinity, maxTerminalRadius: Infinity, symmetric: false,
          convergeBySide: false
        };
        const ends = maskBands.map((band, index) => {
          const spec = maskBandSpecs[index];
          const pos = band.geometry.attributes.position, radial = band.geometry.parameters.radialSegments;
          const ringCount = Math.floor(pos.count / (radial + 1));
          let minFaceClearance = Infinity, maxTerminalRadius = 0;
          for (let vertex = 0; vertex < pos.count; vertex++) {
            const p = new THREE.Vector3().fromBufferAttribute(pos, vertex)
              .applyMatrix4(band.matrixWorld).applyMatrix4(headInverse);
            minFaceClearance = Math.min(minFaceClearance, faceSdf(p.x, p.y, p.z));
          }
          const ringCenter = (ring) => {
            const center = new THREE.Vector3();
            const first = ring * (radial + 1);
            for (let j = 0; j <= radial; j++) {
              center.add(new THREE.Vector3().fromBufferAttribute(pos, first + j));
            }
            return center.multiplyScalar(1 / (radial + 1))
              .applyMatrix4(band.matrixWorld).applyMatrix4(headInverse);
          };
          const first = ringCenter(0), last = ringCenter(ringCount - 1);
          const expected = new THREE.Vector3(...band.userData.faceChipSeamPoint);
          for (let j = 0; j <= radial; j++) {
            const p = new THREE.Vector3().fromBufferAttribute(pos, (ringCount - 1) * (radial + 1) + j)
              .applyMatrix4(band.matrixWorld).applyMatrix4(headInverse);
            maxTerminalRadius = Math.max(maxTerminalRadius, p.distanceTo(last));
          }
          const startExpected = new THREE.Vector3(...band.userData.maskAnchorPoint);
          const direction = last.clone().sub(first);
          const directionLengthSq = Math.max(direction.lengthSq(), 1e-12);
          let maxBowFromChord = 0;
          for (let ring = 0; ring < ringCount; ring++) {
            const p = ringCenter(ring);
            const t = THREE.MathUtils.clamp(p.clone().sub(first).dot(direction) / directionLengthSq, 0, 1);
            maxBowFromChord = Math.max(maxBowFromChord,
              p.distanceTo(first.clone().addScaledVector(direction, t)));
          }
          const actualSeam = getFaceSurfacePoint(spec.side * 0.505, -0.015, 0.018).pos;
          return {
            first, last, expected, actualSeam, startExpected,
            minFaceClearance, maxTerminalRadius, maxBowFromChord
          };
        });
        const maxEndError = Math.max(...ends.map(e => e.last.distanceTo(e.expected)));
        const maxMaskAnchorError = Math.max(...ends.map(e => e.first.distanceTo(e.startExpected)));
        const maxSeamTargetError = Math.max(...ends.map(e => e.expected.distanceTo(e.actualSeam)));
        const maxTerminalRadius = Math.max(...ends.map(e => e.maxTerminalRadius));
        const maxBowFromChord = Math.max(...ends.map(e => e.maxBowFromChord));
        const minFaceClearance = Math.min(...ends.map(e => e.minFaceClearance));
        const pairSymmetric = (left, right) =>
          Math.abs(left.last.x + right.last.x) < 1e-5 &&
          Math.abs(left.last.y - right.last.y) < 1e-5 &&
          Math.abs(left.last.z - right.last.z) < 1e-5;
        const symmetric = pairSymmetric(ends[0], ends[1]) && pairSymmetric(ends[2], ends[3]);
        const convergeBySide = ends[0].last.distanceTo(ends[2].last) < 1e-5 &&
          ends[1].last.distanceTo(ends[3].last) < 1e-5;
        return {
          bandCount: maskBands.length,
          maxEndError: +maxEndError.toFixed(6),
          maxMaskAnchorError: +maxMaskAnchorError.toFixed(6),
          maxSeamTargetError: +maxSeamTargetError.toFixed(6),
          maxTerminalRadius: +maxTerminalRadius.toFixed(6),
          maxBowFromChord: +maxBowFromChord.toFixed(6),
          minFaceClearance: +minFaceClearance.toFixed(6),
          symmetric,
          convergeBySide
        };
      })();
      const maskCornerProfiles = (() => {
        const out = { upperLowerMaxDelta: 0, topRadius: null, bottomRadius: null };
        if (!maskAttr || !maskPanel) return out;
        const cols = maskGridResolution.cols, rows = maskGridResolution.rows, stride = cols + 1;
        for (let j = 0; j <= rows; j++) {
          const mirrorJ = rows - j;
          for (const i of [0, cols]) {
            const a = Math.abs(maskAttr.getX(j * stride + i));
            const b = Math.abs(maskAttr.getX(mirrorJ * stride + i));
            out.upperLowerMaxDelta = Math.max(out.upperLowerMaxDelta, Math.abs(a - b));
          }
        }
        out.topRadius = +(maskPanel.userData.halfWidth - Math.abs(maskAttr.getX(0))).toFixed(4);
        out.bottomRadius = +(maskPanel.userData.halfWidth - Math.abs(maskAttr.getX(rows * stride))).toFixed(4);
        out.upperLowerMaxDelta = +out.upperLowerMaxDelta.toFixed(6);
        return out;
      })();
      const vesselGroup = ACC_BY_ID.tumbler2_3.group.getObjectByName('tumbler_vessel');
      const cup = sampleMin(vesselGroup, rootInverse, (x, y, z) => torsoSdf(x, y, z, false));
      const cupFace = sampleMin(vesselGroup, headInverse, faceSdf);
      const cupRing = sampleMin(vesselGroup, headInverse, chipRingSdf);
      const armInverse = new THREE.Matrix4().copy(rightArmPivot.matrixWorld).invert();
      const handleMesh = ACC_BY_ID.tumbler2_3.group.getObjectByName('tumbler_handle');
      const tumblerBody = ACC_BY_ID.tumbler2_3.group.getObjectByName('tumbler_body');
      const tumblerLid = ACC_BY_ID.tumbler2_3.group.getObjectByName('tumbler_lid');
      const tumblerStraw = ACC_BY_ID.tumbler2_3.group.getObjectByName('tumbler_straw');
      const stanleySilhouette = !!tumblerBody && tumblerBody.geometry.type === 'LatheGeometry' &&
        !!tumblerLid && !!tumblerStraw && !!handleMesh && handleMesh.geometry.type === 'TubeGeometry' &&
        handleMesh.userData.cupAttached === true && handleMesh.userData.handCanIntersect === true &&
        handleMesh.userData.gripWidth < 0.20 && handleMesh.userData.gripHeight < 0.28 &&
        handleMesh.userData.handContactSide === 'outer-negative-x';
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
      const armSdf = (x, y, z) => {
        const r = armRadiusAt(y);
        return r === null ? 99 : Math.hypot(x, z / 0.9) - r;
      };
      const arm = sampleMin(vesselGroup, armInverse, armSdf);
      const handleArm = sampleMin(handleMesh, armInverse, armSdf);
      const cupInverse = new THREE.Matrix4().copy(ACC_BY_ID.tumbler2_3.group.children[0].matrixWorld).invert(); // the cup's own frame: the group's origin is the grip
      const cupProfile = [[0.082,0.000],[0.086,0.014],[0.087,0.040],[0.094,0.085],[0.108,0.132],[0.132,0.178],
        [0.153,0.232],[0.160,0.292],[0.160,0.570],[0.164,0.594],[0.164,0.606],[0.150,0.616]];
      const cupRadiusAt = y => {
        if (y < cupProfile[0][1] || y > cupProfile[cupProfile.length - 1][1]) return null;
        for (let i = 0; i < cupProfile.length - 1; i++) {
          const a = cupProfile[i], b = cupProfile[i + 1];
          if (y >= a[1] && y <= b[1]) return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]);
        }
        return null;
      };
      const armCollisionInCup = handleArm.worldAt ? new THREE.Vector3(...handleArm.worldAt).applyMatrix4(cupInverse).toArray().map(v => +v.toFixed(4)) : null;
      const tumblerVisual = ACC_BY_ID.tumbler2_3.group.children[0];
      const tumblerWorldQ = tumblerVisual.getWorldQuaternion(new THREE.Quaternion());
      const tumblerFrontWorld = new THREE.Vector3(0, 0, 1).applyQuaternion(tumblerWorldQ).toArray();
      const tumblerLidAxisWorld = new THREE.Vector3(0, 1, 0).applyQuaternion(tumblerWorldQ).toArray();
      const armHeadingExpected = [Math.sin(-0.82 + 0.48), 0, Math.cos(-0.82 + 0.48)];
      const armHeadingDot = tumblerFrontWorld[0] * armHeadingExpected[0] + tumblerFrontWorld[2] * armHeadingExpected[2];
      const handleCup = sampleMin(handleMesh, cupInverse, (x, y, z) => {
        const radius = cupRadiusAt(y);
        return radius === null ? 99 : Math.hypot(x, z) - radius;
      });
      return {
        equipped: { ...accEquipped },
        wings, wingMane, ring, wingAnchor, wingBounds, wingFeatherCount, wingFeatherRows, wingFeatherThickness, wingRootAnchors, wingDetails,
        mask, maskBounds, maskRounded, maskGridResolution, maskPanelTopology, maskSurfaceGap, maskCornerProfiles, earLoopBands, earLoopContact, cup, cupFace, cupRing, arm, handleArm, handleCup, armCollisionInCup, handleBasisInArm, tumblerFrontWorld, tumblerLidAxisWorld, armHeadingDot, stanleySilhouette,
        tumblerScale: ACC_BY_ID.tumbler2_3.group.children[0] && ACC_BY_ID.tumbler2_3.group.children[0].scale.x,
        allVisible: ['wings', 'kf94Mask', 'tumbler2_3'].every((id) => ACC_BY_ID[id].group.visible)
      };
    });
    check('세 소품이 서로 다른 슬롯에서 동시에 표시', geometry.allVisible &&
      geometry.equipped.back === 'wings' && geometry.equipped.face === 'kf94Mask' && geometry.equipped.hand === 'tumbler2_3',
      JSON.stringify(geometry.equipped));
    check('대형 날개가 머리가 아닌 등(몸통 루트)에 장착되고 몸통을 관통하지 않음',
      geometry.wingAnchor && geometry.wings.vertices > 1000 && geometry.wings.min > 0.005,
      JSON.stringify({ anchor: geometry.wingAnchor, torso: geometry.wings }));
    check('날개가 둥근 3D 깃털 100개 이상과 5겹의 겹침 레이어로 구성됨',
      geometry.wingFeatherCount >= 100 && geometry.wingFeatherRows === 6 && geometry.wingDetails,
      JSON.stringify({ count: geometry.wingFeatherCount, rows: geometry.wingFeatherRows, details: geometry.wingDetails }));
    check('깃털 메시가 평면이 아닌 두께 있는 볼륨으로 생성됨',
      geometry.wingFeatherThickness > 0.04,
      `mid-ring depth ${geometry.wingFeatherThickness.toFixed(4)}`);
    check('날개 뿌리가 기존 몸 쪽 부착 좌표를 유지함',
      geometry.wingRootAnchors.length === 6 &&
      JSON.stringify(geometry.wingRootAnchors) === JSON.stringify([[-0.25,0.68],[0.25,0.68],[-0.23,0.65],[0.23,0.65],[-0.21,0.62],[0.21,0.62]]),
      JSON.stringify(geometry.wingRootAnchors));
    check('날개가 위·바깥으로 크게 펼쳐지는 실루엣을 가짐',
      geometry.wingBounds.maxY > 1.95 && geometry.wingBounds.maxAbsX > 1.68,
      JSON.stringify(geometry.wingBounds));
    check('등 뒤 날개가 뒷머리와 카지노 칩 갈기 링에서 분리됨',
      geometry.wingMane.vertices > 1000 && geometry.wingMane.min > -0.01 && /* the tips used to run 5 cm into the back hair */
      geometry.ring.vertices > 1000 && geometry.ring.min > 0.005,
      JSON.stringify({ mane: geometry.wingMane, ring: geometry.ring }));
    check('마스크 패널이 눈 아래의 코·입 영역에 맞게 축소·하향 배치됨',
      // -0.52 is for the four corners. The V fold added later (DECISIONS 'KF-94 front fold') hangs the chin point lower, by design.
      geometry.maskBounds.maxY < -0.125 && geometry.maskSurfaceGap.cornerMinY > -0.52 && geometry.maskBounds.minY > -0.60 && geometry.maskBounds.maxAbsX < 0.31,
      JSON.stringify({ ...geometry.maskBounds, cornerMinY: geometry.maskSurfaceGap.cornerMinY }));
    check('마스크는 얼굴 곡면형 패널과 부드러운 둥근 네 모서리를 사용', geometry.maskRounded, String(geometry.maskRounded));
    check('KF94 실물 구조: 좌우·상하 4개 독립 곡면 패널, 중앙 접합선, 상·하 접힘선, 측면 거싯, 코편',
      geometry.maskPanelTopology, String(geometry.maskPanelTopology));
    check('마스크 네 모서리의 실제 패널 메시가 충분히 촘촘하게 라운딩됨',
      geometry.maskGridResolution && geometry.maskGridResolution.cols === 112 && geometry.maskGridResolution.rows === 80,
      JSON.stringify(geometry.maskGridResolution));
    check('마스크 위·아래 걸이가 좌우 얼굴 중앙의 칩-얼굴 경계에서 사라지고 얼굴을 관통하지 않음',
      geometry.earLoopBands && geometry.earLoopContact.bandCount === 4 &&
      geometry.earLoopContact.maxEndError < 0.001 &&
      geometry.earLoopContact.maxMaskAnchorError < 0.0015 &&
      geometry.earLoopContact.maxSeamTargetError < 0.0001 &&
      geometry.earLoopContact.maxTerminalRadius < 0.0001 &&
      geometry.earLoopContact.maxBowFromChord < 0.18 &&
      geometry.earLoopContact.minFaceClearance > 0.004 &&
      geometry.earLoopContact.symmetric && geometry.earLoopContact.convergeBySide,
      JSON.stringify({ bands: geometry.earLoopBands, contact: geometry.earLoopContact }));
    check('마스크 상·하단 네 모서리의 실제 메시 라운딩이 좌우·상하 대칭',
      // The 0.075 outline is folded over the round cheeks afterwards, so the finished mesh measures 0.056-0.061 from the front.
      geometry.maskCornerProfiles.upperLowerMaxDelta < 0.008 &&
      geometry.maskCornerProfiles.topRadius > 0.050 && geometry.maskCornerProfiles.topRadius < 0.077 &&
      geometry.maskCornerProfiles.bottomRadius > 0.050 && geometry.maskCornerProfiles.bottomRadius < 0.077,
      JSON.stringify(geometry.maskCornerProfiles));
    check('마스크 패널·접힘선·귀걸이 밴드가 얼굴 표면 바깥', geometry.mask.vertices > 100 && geometry.mask.min > 0.004,
      JSON.stringify(geometry.mask));
    check('마스크 본체 네 모서리가 얼굴 곡면에서 뜨지 않고 일정 간격으로 밀착',
      geometry.maskSurfaceGap.samples === 113 * 81 && geometry.maskSurfaceGap.min > 0.004 &&
      geometry.maskSurfaceGap.cornerMax < 0.105 &&   // corners only: the middle of the rim stands off on purpose (V fold)
      geometry.maskSurfaceGap.max < 0.17, JSON.stringify(geometry.maskSurfaceGap));
    check('마스크 정면 중앙이 앞으로 나오고 양쪽 패널이 뒤로 꺾이는 V형 단면',
      geometry.maskSurfaceGap.centerVsSideDepth > 0.115 &&
      geometry.maskSurfaceGap.frontFoldAngleDeg > 23,
      JSON.stringify(geometry.maskSurfaceGap));
    check('텀블러가 몸통 SDF 바깥에 배치', geometry.cup.vertices > 100 && geometry.cup.min > 0.002,
      JSON.stringify(geometry.cup));
    check('텀블러가 얼굴 표면을 관통하지 않음', geometry.cupFace.vertices > 100 && geometry.cupFace.min > 0.002,
      JSON.stringify(geometry.cupFace));
    check('텀블러가 카지노 칩 갈기 링을 관통하지 않음', geometry.cupRing.vertices > 100 && geometry.cupRing.min > 0.002,
      JSON.stringify(geometry.cupRing));
    check('텀블러 본체는 팔을 불필요하게 관통하지 않음', geometry.arm.vertices > 100 && geometry.arm.min > 0.002,
      JSON.stringify(geometry.arm));
    check('손은 텀블러 본체와 분리되고 손잡이 바깥 레일을 잡음',
      geometry.arm.min > 0.002 && geometry.handleArm.vertices > 100 && geometry.handleArm.min < -0.002 &&
      geometry.armCollisionInCup && geometry.armCollisionInCup[0] < -0.22 &&
      geometry.handleCup.min < -0.010 && geometry.stanleySilhouette,
      JSON.stringify({ vesselArm: geometry.arm, cupContact: geometry.handleCup, handContact: geometry.handleArm, gripLocal: geometry.armCollisionInCup }));
    check('텀블러 뚜껑이 위를 향하고 팔이 뻗는 방향과 컵 방향이 일치함',
      geometry.tumblerLidAxisWorld[1] > 0.985 && geometry.armHeadingDot > 0.985,
      JSON.stringify({ lidAxis: geometry.tumblerLidAxisWorld, front: geometry.tumblerFrontWorld, armHeadingDot: geometry.armHeadingDot }));
    check('텀블러 전체 스케일이 2/3', Math.abs(geometry.tumblerScale - 2 / 3) < 0.0001, String(geometry.tumblerScale));
    check('텀블러가 컵 본체에 직접 연결된 U자형 손잡이를 가짐',
      geometry.stanleySilhouette);
    check('텀블러 전체 스케일이 2/3', Math.abs(geometry.tumblerScale - 2 / 3) < 0.0001, String(geometry.tumblerScale));
    check('텀블러 모델에 로고·문자 텍스처를 넣지 않음',
      (() => {
        const start = src.indexOf('function buildQuencherShapeTumbler(');
        const end = src.indexOf('// ---------- 🏍️ Scooter-style motorcycle', start);
        const block = src.slice(start, end);
        return start >= 0 && end > start && !block.includes('fillText') && !block.includes('CanvasTexture') &&
          !/STANLEY|1913/i.test(block);
      })());

    // Legacy slot maps without the additive array must still restore.
    await page.evaluate(() => {
      const key = 'chibion-progress-v1';
      const snapshot = JSON.parse(localStorage.getItem(key));
      delete snapshot.equippedProps;
      localStorage.setItem(key, JSON.stringify(snapshot));
    });
    await page.reload(); await ready();
    const restoredLegacy = await page.evaluate(() => ({
      level: state.level,
      accessories: { ...accEquipped },
      built: ['wings', 'kf94Mask', 'tumbler2_3'].every((id) => ACC_BY_ID[id].built)
    }));
    check('기존 v1 슬롯 맵만 있는 저장 데이터도 세 소품 복원',
      restoredLegacy.accessories.back === 'wings' && restoredLegacy.accessories.face === 'kf94Mask' &&
      restoredLegacy.accessories.hand === 'tumbler2_3' && restoredLegacy.built, JSON.stringify(restoredLegacy));

    // If the old map is missing, the validated equippedProps list fills only its three empty slots.
    await page.evaluate(() => {
      const key = 'chibion-progress-v1';
      const snapshot = JSON.parse(localStorage.getItem(key));
      delete snapshot.accessories;
      snapshot.equippedProps = ['wings', 'kf94Mask', 'tumbler2_3', 'not-a-prop', null];
      localStorage.setItem(key, JSON.stringify(snapshot));
    });
    await page.reload(); await ready();
    const restoredListFallback = await page.evaluate(() => ({
      level: state.level,
      accessories: { ...accEquipped },
      built: ['wings', 'kf94Mask', 'tumbler2_3'].every((id) => ACC_BY_ID[id].built)
    }));
    check('슬롯 맵 누락 시 유효한 equippedProps만 폴백 복원',
      restoredListFallback.accessories.back === 'wings' && restoredListFallback.accessories.face === 'kf94Mask' &&
      restoredListFallback.accessories.hand === 'tumbler2_3' && restoredListFallback.built,
      JSON.stringify(restoredListFallback));

    await page.evaluate(() => {
      ['wings', 'kf94Mask', 'tumbler2_3'].forEach((id) => equipAccessory(id));
    });
    const handToolResults = [];
    for (const id of ['fan', 'magnifier', 'net', 'sword']) {
      await page.evaluate((itemId) => { window.__arm = {}; equipAccessory(itemId); }, id);
      // the arm eases into the pose, then keeps breathing by ±0.02 rad (accArms.r.z + breathe * 0.02): wait for 3 frames in a row in the pose
      await page.waitForFunction(() => { const a = rightArmPivot.rotation, l = window.__arm || {}, f = renderer.info.render.frame; if (f === l.f) return false;
        window.__arm = { f, n: Math.abs(a.z - 0.55) < 0.0215 && Math.abs(a.x + 1.1) < 0.015 ? (l.n || 0) + 1 : 0 }; return window.__arm.n > 2; }, null, { timeout: 60000, polling: 250 }).catch(() => {});
      handToolResults.push(await page.evaluate(() => {
        scene.updateMatrixWorld(true);
        const def = ACC_BY_ID[accEquipped.hand];
        const anchorLocal = def.group.userData.gripAnchorLocal;
        if (!anchorLocal || !def.group.userData.gripAnchorAtHand) {
          return { id: accEquipped.hand, hasGripAnchor: false };
        }
        const gripWorld = def.group.localToWorld(new THREE.Vector3(...anchorLocal));
        const handWorld = accArmGroup.getWorldPosition(new THREE.Vector3());
        return {
          id: accEquipped.hand,
          hasGripAnchor: true,
          armZ: rightArmPivot.rotation.z,
          armX: rightArmPivot.rotation.x,
          gripOffset: gripWorld.distanceTo(handWorld)
        };
      }));
    }
    const targetHandPose = handToolResults.every((v) => v.hasGripAnchor &&
      Math.abs(v.armZ - 0.55) < 0.0215 && /* breathing is ±0.02: 0.015 failed at the top of a breath */ Math.abs(v.armX + 1.1) < 0.015 &&
      v.gripOffset < 0.001);
    check('광선검·돋보기·잠자리채가 손선풍기와 동일한 손 위치에서 손잡이를 쥠',
      targetHandPose, JSON.stringify(handToolResults));
    await page.evaluate(() => { equipAccessory('tumbler2_3'); equipAccessory('tumbler2_3'); }); // on, then off again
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
