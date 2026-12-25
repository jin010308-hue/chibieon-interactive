#!/usr/bin/env node
// Android and iPhone on one page (user 12-26): what differs is on for the iPhone only, and what broke on phones stays fixed.
// Runs in Chromium with each phone's user agent, so it checks our switches and layout, not Safari itself.
// Usage: node tests/device-fit-smoke.js   (exit 1 on failure)
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent((req.url || '/').split('?')[0]), f = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; SM-S928N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
let failed = 0;
const check = (name, ok, info) => { console.log(`${ok ? '✅' : '❌'} ${name}${ok ? '' : ` — ${JSON.stringify(info)}`}`); if (!ok) failed++; };
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const at = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const open = async (userAgent, url, width, height) => {
    const page = await (await browser.newContext({ locale: 'ko-KR', userAgent, viewport: { width, height }, isMobile: true, hasTouch: true })).newPage();
    page.errors = []; page.on('pageerror', (e) => page.errors.push(e.message));
    await page.addInitScript((ios) => { if (ios) delete Navigator.prototype.vibrate; }, userAgent === IPHONE);
    await page.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
    await page.route(/tailwindcss|fonts\.googleapis/, (r) => r.fulfill({ body: '', contentType: 'text/plain' }));
    await page.goto(at + url);
    return page;
  };
  const ready = (page) => page.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 2, null, { timeout: 60000 });
  const facts = (page) => page.evaluate(() => ({ cls: document.documentElement.className, cover: /viewport-fit=cover/.test(document.querySelector('meta[name=viewport]').content),
    note: (() => { const n = document.querySelector('.ios-only'); return n ? getComputedStyle(n).display : ''; })() }));
  try {
    const droid = await open(ANDROID, '?test=1', 412, 780); await ready(droid);
    const a = await facts(droid);
    check('Android: 전용 규칙이 하나도 켜지지 않음', /\bandroid\b/.test(a.cls) && !/\bios\b/.test(a.cls) && !a.cover && a.note === 'none', a);

    const phone = await open(IPHONE, '?test=1', 393, 660); await ready(phone);
    const i = await facts(phone);
    check('iPhone: 기기 인식 · 노치 여백 · 무음 모드 안내', /\bios\b/.test(i.cls) && i.cover && i.note === 'block', i);
    const typing = await phone.evaluate(() => { const s = getComputedStyle(document.getElementById('name-input')); return { size: parseFloat(s.fontSize), select: s.userSelect }; });
    check('iPhone: 입력칸은 16px 이상(자동 확대 방지)이고 글자를 고칠 수 있음', typing.size >= 16 && typing.select === 'text', typing);

    // A call or a locked screen stops the sound; the next tap must start it again
    const sound = await phone.evaluate(async () => {
      SoundFX.pop(); await SoundFX.ctx.suspend(); const off = SoundFX.ctx.state;
      document.body.dispatchEvent(new Event('touchend', { bubbles: true })); await new Promise((r) => setTimeout(r, 400));
      return { off, on: SoundFX.ctx.state };
    });
    check('소리: 끊긴 뒤 다음 터치에서 다시 켜짐', sound.off === 'suspended' && sound.on === 'running', sound);

    const tick = await phone.evaluate(() => { Haptic.play('good'); return { ios: Haptic.ios, ticks: Haptic.iosTicks, switch: ChibiDevice.iosLabel.firstChild.hasAttribute('switch') }; });
    check('iPhone: 진동 대체 동작', tick.ios && tick.ticks >= 1 && tick.switch, tick);

    // Back from the walk: the page returns alive, with the textures its pagehide handler released
    const back = await phone.evaluate(() => ['galaxy', 'terrazzo', 'crochet'].map((id) => {
      setTexture(id, { silent: true });
      window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })); window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
      return { id, mode: TEXTURE.mode, on: id === 'galaxy' ? GALAXY_TEXTURE.active : id === 'terrazzo' ? TERRAZZO_TEXTURE.active : !!CROCHET_TEXTURE.materials };
    }));
    check('뒤로 가기로 돌아와도 고른 질감이 남아 있음', back.every((b) => b.mode === b.id && b.on), back);

    check('오류 없음', !phone.errors.length && !droid.errors.length, [phone.errors, droid.errors]);

    // (three.js itself throws once while the graphics are gone, so errors are counted before this point.) The phone takes them away: load again once, with the look kept
    await phone.evaluate(() => { setTexture('brick', { silent: true }); renderer.getContext().getExtension('WEBGL_lose_context').loseContext(); });
    await phone.waitForNavigation({ timeout: 20000 }).catch(() => {});
    await ready(phone);
    check('그래픽이 끊기면 모습을 유지한 채 다시 열림', await phone.evaluate(() => TEXTURE.mode) === 'brick', await phone.evaluate(() => TEXTURE.mode));
    await phone.evaluate(() => { window.__same = 1; renderer.getContext().getExtension('WEBGL_lose_context').loseContext(); });
    await phone.waitForTimeout(1200);
    check('곧바로 또 끊기면 반복해서 다시 열지 않음', await phone.evaluate(() => window.__same) === 1);
    check('그때는 새로고침 안내가 보임', /새로고침/.test(await phone.evaluate(() => toastTextEl.textContent)));

    for (const [name, w, h] of [['세로 375×553', 375, 553], ['가로 734×330', 734, 330]]) {
      const pang = await open(IPHONE, 'pang.html?test=1', w, h);
      await pang.waitForSelector('.cell');
      // Tailwind is off here, so only the rules of pang.html itself are looked at
      const css = await pang.evaluate(() => ({ board: getComputedStyle(document.querySelector('main')).display, stats: getComputedStyle(document.querySelector('section')).gridTemplateColumns }));
      check(`치비언 팡: 짧은 화면 배치 (${name})`, w > h ? css.board === 'contents' : css.stats !== 'none', css);
      await pang.close();
    }
  } catch (e) { check('실행', false, e.message); }
  await browser.close(); server.close();
  process.exit(failed ? 1 : 0);
})();
