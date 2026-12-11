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
    check('페이지 JS 오류 없음', errors.length === 0, errors.join(' | '));
    await ctx.close();
  } finally { await browser.close(); srv.close(); }
  console.log(failures.length ? `\n❌ 회귀 가드 실패 ${failures.length}건 — 배포 금지` : '\n✅ 회귀 가드 통과');
  process.exit(failures.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
