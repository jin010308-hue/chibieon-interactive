#!/usr/bin/env node
// An update must never delete a player's records (user 12-26). A save made by the version players have now (a git ref) is opened with
// the files in this folder at the same address, and every recorded field must still be there.
// Usage: node tests/update-keeps-records.js [ref]   (default origin/main = production; exit 1 on failure)
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..'), REF = process.argv[2] || 'origin/main', AT = 'https://chibion.vercel.app';
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript' };
const git = (args) => execFileSync('git', ['-C', ROOT, ...args], { maxBuffer: 1 << 28 });
const old = new Map();   // files of the ref, read when first asked for
const oldFile = (p) => { if (!old.has(p)) { try { old.set(p, execFileSync('git', ['-C', ROOT, 'show', `${REF}:${p}`], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] })); } catch (e) { old.set(p, null); } } return old.get(p); };
let before = true, failed = 0;
const check = (name, ok, info) => { console.log(`${ok ? '✅' : '❌'} ${name}${ok ? '' : ` — ${JSON.stringify(info)}`}`); if (!ok) failed++; };
async function serve(route) {
  const u = new URL(route.request().url());
  if (u.origin !== AT) return /three\.min\.js/.test(u.pathname) ? route.fulfill({ path: path.join(ROOT, 'node_modules/three/build/three.min.js'), contentType: 'application/javascript' }) : route.fulfill({ body: '', contentType: 'text/plain' });
  if (u.pathname.startsWith('/api/')) return route.fulfill({ json: { ok: true, data: null } });
  if (u.pathname === '/blank') return route.fulfill({ body: '<!doctype html><title>blank</title>', contentType: 'text/html' });
  const p = u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname.slice(1));
  const body = before ? oldFile(p) : fs.existsSync(path.join(ROOT, p)) ? fs.readFileSync(path.join(ROOT, p)) : null;
  return body ? route.fulfill({ body, contentType: TYPES[path.extname(p)] || 'application/octet-stream' }) : route.fulfill({ status: 404, body: '' });
}
const OTHER = { chibion_pang_best_v2: '9876', 'chibion-rank-v1': '{"device":"abcdefabcdefabcdef12","name":"이름"}', 'slw.stamps': '1,2', 'slw.visited': 'lobby', 'slw.errands': 'note' };
const PLAYERS = {
  '오래 한 손님 (Lv.40)': { level: 40, affection: 42, badgeName: '치비언', badgeVisible: true, luckyPopBest: 777, storeStamps: { coex: '2026-12-20' }, snacks: { tasted: { cookie: 3 } }, texture: 'jelly', activeThemeId: 'original', costumeId: 't_seoul' },
  '중간 손님 (Lv.12)': { level: 12, affection: 60, badgeName: '중간', luckyPopBest: 55 },
  '갓 시작한 손님 (Lv.2)': { level: 2, affection: 5 }
};
// The four unlocked* flags of saves before the level plan became legacyLevel: LevelPlan.legacyOf() keeps what they had opened
const IGNORE = new Set(['savedAt', 'unlockPlan', 'accessoryTimes', 'costumeTime', 'unlockedStudio', 'unlockedEmotes', 'unlockedAccessories', 'unlockedFur']);
(async () => {
  console.log(`   비교: ${REF} (${git(['rev-parse', '--short', REF]).toString().trim()}) → 지금 폴더`);
  const browser = await chromium.launch();
  await Promise.all(Object.entries(PLAYERS).map(async ([who, save]) => {
    try {
      const context = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 844 } });
      await context.route('**/*', serve);
      const page = await context.newPage();
      const visit = async () => {
        await page.goto(AT + '/'); await page.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 2, null, { timeout: 90000 });
        return page.evaluate(() => { saveProgress(); return Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])); });
      };
      await page.goto(AT + '/blank');
      await page.evaluate((o) => Object.entries(o).forEach(([k, v]) => localStorage.setItem(k, v)), { ...OTHER, 'chibion-progress-v1': JSON.stringify({ format: 'chibion-progress', version: 1, ...save }) });
      const a = await visit();
      await gate(); const b = await visit();
      const was = JSON.parse(a['chibion-progress-v1']), now = JSON.parse(b['chibion-progress-v1']);
      // keptOpen may gain items when an update raises more levels (level-plan.js MOVED): every answer already there must stay
      const same = (k) => (k === 'keptOpen' ? !!now[k] && Object.keys(was[k]).every((i) => was[k][i] === now[k][i]) : JSON.stringify(was[k]) === JSON.stringify(now[k]));
      const lost = Object.keys(was).filter((k) => !IGNORE.has(k) && !same(k)).map((k) => [k, was[k], now[k]]);
      const ignored = Object.keys(save).filter((k) => JSON.stringify(was[k]) !== JSON.stringify(save[k]) && k !== 'snacks');
      check(`${who}: 시험용 기록이 이전 버전에서 제대로 읽힘`, !ignored.length, ignored.map((k) => [k, save[k], was[k]]));
      check(`${who}: 레벨·이름표·꾸미기·스탬프 등 ${Object.keys(was).filter((k) => !IGNORE.has(k)).length}개 항목 그대로`, !lost.length, lost);
      const gone = Object.keys(a).filter((k) => k !== 'chibion-progress-v1' && a[k] !== b[k]);
      check(`${who}: 팡·랭킹·워크 기록 그대로`, !gone.length && Object.keys(OTHER).every((k) => a[k] === OTHER[k]), gone);
      await context.close();
    } catch (e) { arrive(); check(`${who}: 실행`, false, e.message); }
  }));
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
// Every player finishes on the old version before the files change under them
let waiting = 0, open; const opened = new Promise((r) => { open = r; });
function arrive() { if (++waiting >= Object.keys(PLAYERS).length) { before = false; open(); } }
function gate() { arrive(); return opened; }
