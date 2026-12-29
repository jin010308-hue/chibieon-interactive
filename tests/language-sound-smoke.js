#!/usr/bin/env node
// Guard for the sound button's popup (user 12-24): six languages and a 0-100 volume dial, shared with Pang and the walk.
// Usage: node tests/language-sound-smoke.js [screenshotPrefix] [tailwind.css]   (exit 1 on failure)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const server = http.createServer((req, res) => {
  const p = decodeURIComponent((req.url || '/').split('?')[0]), f = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript; charset=utf-8' : 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
const shot = process.argv[2], css = process.argv[3] && fs.readFileSync(process.argv[3], 'utf8');
let failed = 0;
const check = (name, ok, info) => { console.log(`${ok ? '✅' : '❌'} ${name}${ok ? '' : ` — ${JSON.stringify(info)}`}`); if (!ok) failed++; };
const LANGS = ['en', 'zh', 'zh-Hant', 'ja', 'vi'];

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch();
  try {
    const page = await (await browser.newContext({ locale: 'ko-KR', viewport: { width: 375, height: 548 }, isMobile: true, hasTouch: true })).newPage();
    const errors = [], base = `http://127.0.0.1:${server.address().port}`;
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
    await page.route(/tailwindcss|fonts\.googleapis/, (r) => r.fulfill({ body: '', contentType: 'text/plain' }));
    const snapOf = async (p, name) => { if (shot) await p.screenshot({ path: `${shot}-${name}.jpg`, type: 'jpeg', quality: 80 }); }, snap = (name) => snapOf(page, name);
    const ready = async () => {
      await page.waitForFunction(() => typeof state !== 'undefined' && progressStorageReady && renderer.info.render.frame > 3, null, { timeout: 60000 });
      if (css) await page.addStyleTag({ content: css });
      else await page.addStyleTag({ content: '#sound-panel{position:fixed!important;top:8px!important;right:12px;width:300px;z-index:99!important}' }); // Tailwind is not loaded here; without it the dial is off screen and drags miss it
      await page.evaluate(() => { renderer.render = () => {}; }); // the 3D view is not under test; taps get about 10x faster
    };
    await page.goto(`${base}/?test=1`); await ready();
    const korean = await page.evaluate(() => document.body.innerText);

    await page.click('#btn-sound'); await page.waitForTimeout(400);
    const open = await page.evaluate(() => {
      const r = document.getElementById('sound-panel').getBoundingClientRect(), d = document.getElementById('volume-dial').getBoundingClientRect();
      return { open: !document.getElementById('sound-panel').classList.contains('panel-hidden'), enabled: SoundFX.enabled, langs: [...document.querySelectorAll('.lang-opt')].map((b) => b.dataset.lang).join(),
        volume: ChibiSettings.volume, inside: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, dial: { x: d.left + d.width / 2, y: d.top + d.height / 2, r: d.width / 2 } };
    });
    check('소리 버튼: 소리를 끄지 않고 팝업이 열림, 언어 6개', open.open && open.enabled && open.langs === 'ko,en,zh,zh-Hant,ja,vi' && open.volume === 70, open);
    if (css) check('폰(375×548)에서 팝업이 화면 안에 들어옴', open.inside, open);
    await snap('ko');

    // Turn the dial with a finger/mouse: from the 70 mark to both ends
    const at = (v, k = 0.8) => { const a = (v * 2.7 - 135) * Math.PI / 180; return [open.dial.x + Math.sin(a) * open.dial.r * k, open.dial.y - Math.cos(a) * open.dial.r * k]; };
    const turn = async (from, to) => { await page.mouse.move(...at(from)); await page.mouse.down(); for (let i = 1; i <= 24; i++) await page.mouse.move(...at(from + (to - from) * i / 24)); await page.mouse.up(); return page.evaluate(() => ({ v: ChibiSettings.volume, on: SoundFX.enabled, icon: document.getElementById('btn-sound-icon').textContent.trim(), aria: document.getElementById('volume-dial').getAttribute('aria-valuenow') })); };
    const half = await turn(70, 40), zero = await turn(40, -4), full = await turn(0, 104);
    check('다이얼 돌리기: 70 → 40', Math.abs(half.v - 40) <= 1 && half.on, half);
    check('다이얼 0 = 무음(🔇)', zero.v === 0 && !zero.on && zero.icon === '🔇' && zero.aria === '0', zero);
    check('다이얼 100, 끝에서 0으로 넘어가지 않음', full.v === 100 && full.on && full.icon === '🔊', full);
    await page.mouse.click(...at(25)); const tapped = await page.evaluate(() => ChibiSettings.volume);
    check('다이얼 톡 누르기 = 그 위치로', Math.abs(tapped - 25) <= 1, tapped);
    await page.click('#btn-volume-up'); await page.click('#btn-volume-up'); await page.click('#btn-volume-down');
    check('+ / − 버튼 = 1씩', await page.evaluate(() => ChibiSettings.volume) === tapped + 1);

    // Loudness really follows the dial: render the same tone offline through output()
    const loud = await page.evaluate(async () => {
      const peak = async (v) => {
        ChibiSettings.setVolume(v, { keep: false });
        const c = new OfflineAudioContext(1, 22050, 44100), o = c.createOscillator(), g = c.createGain(); g.gain.value = 0.12; o.connect(g); g.connect(ChibiSettings.output(c)); o.start();
        return Math.max(...(await c.startRendering()).getChannelData(0).subarray(4410));
      };
      const out = {}; for (const v of [0, 1, 35, 70, 100]) out[v] = +(await peak(v)).toFixed(4);
      return out;
    });
    check('실제 출력 크기: 0 = 0, 1은 들리는 최소, 70 = 예전 크기, 100은 더 큼', loud[0] === 0 && loud[1] > 0 && loud[1] < loud[35] && loud[35] < loud[70] && Math.abs(loud[70] - 0.12) < 0.004 && loud[100] > loud[70] * 1.5, loud);

    // Every language: no Korean left on the main screen, in any panel, the game picker, the stamp popup or the messages
    for (const lang of LANGS) {
      await page.evaluate(() => { toggleSoundPanel(true); ChibiSettings.missing.clear(); });
      await page.click(`.lang-opt[data-lang="${lang}"]`);
      await page.waitForFunction((l) => ChibiSettings.lang === l, lang);
      await snap(lang);
      const left = await page.evaluate(async () => {
        const wait = () => new Promise((r) => setTimeout(r, 0)), seen = new Set();
        const scan = (root) => {
          const w = document.createTreeWalker(root, 5);
          while (w.nextNode()) {
            const n = w.currentNode, el = n.nodeType === 3 ? n.parentElement : n;
            if (!el || /^(SCRIPT|STYLE)$/.test(el.nodeName) || el.closest('[translate="no"]')) continue;
            (n.nodeType === 3 ? [n.nodeValue] : ['title', 'aria-label', 'placeholder', 'alt'].map((a) => n.getAttribute(a) || '')).forEach((s) => { if (/[가-힣]/.test(s)) seen.add(s.trim()); });
          }
        };
        const lv = state.level; state.level = 50;
        Object.values(ACC_BY_ID).forEach((a) => { ChibiSettings.t(a.name || a.label || ''); ChibiSettings.t(a.speech || ''); });
        for (const f of [toggleEmotePanel, toggleAccessoryPanel, toggleCostumePanel, toggleTexturePanel, toggleTouchPanel, toggleBgPanel, toggleColorStudio, toggleSoundPanel]) { f(true); await wait(); scan(document.body); f(false); }
        LevelJourney.show(); await wait(); scan(document.body); LevelJourney.close(); LevelJourney.levelUp(9); await wait(); scan(document.body); LevelJourney.hideCard();
        for (const m of ['peking', 'bongsan', 'kabuki']) { ACC_UI.maskMenu = m; toggleAccessoryPanel(true); renderAccessoryGrid(); await wait(); scan(document.body); ACC_UI.maskMenu = null; toggleAccessoryPanel(false); }
        ['친밀도 Lv.14이 되면 \'포인트 배틀\'을(를) 할 수 있어요!', '친밀도 Lv.34이 되면 \'별밤\' 프레임을 쓸 수 있어요!', '친밀도 Lv.18이 되면 \'고추\'을(를) 먹을 수 있어요!', '친밀도 Lv.50에 열려요!', '다음 Lv.2', '다음 승진 Lv.40', '모두 열었어요!', '승진했어요! 이제 대리예요', '외 3개 더 · 레벨 여정 보기', '✓ 이미 열림', '다음 목표', '강남 코엑스점 도착! 도장을 찍는 중…', '안경 대신 선글라스(으)로 바꿨어요 (얼굴는 하나만!)', '관우(적색) 가면! 충의와 용맹 🎭',
          '플레이어 승리! (+145점) · 베팅 적중 +100', '뱅커 승리 (+20점) · 베팅 빗나감', '타이(TIE) 보너스! (+180점 · 연승 유지) · 타이라 베팅은 무승부', '플레이어에 베팅 · 카드 받기', '타이에 베팅했어요.', '플레이어에 걸었구나! 좋은 카드 줄게~',
          '뱅커에 걸었구나! 어떤 카드가 나올까?', '⚡ 바로 열기', '마지막 한 장은 직접 열어 보세요!', '두근두근… 어떤 카드일까?', '플레이어 3연승! 이 기세 그대로 가자!', '7점 대 4점, 플레이어 승리!', '2점 대 6점, 뱅커 승리!', '플레이어 7점', '뱅커 4점', '게임을 시작하지 못했어요. 화면을 새로고침해 주세요.', '내 최고 기록 1,250점 · 12위', '나 18점 · 딜러 22점 · 딜러 버스트 · 더블 업 적용 · 판돈 200칩', '5판 완료 · 3승 1무 1패 · 총 베팅 900칩 · 순손익 +350칩'].forEach((s) => { const o = ChibiSettings.t(s); if (/[가-힣]/.test(o)) seen.add(o); });
        // The words on the action button were once cut in two, which no translation matched (user 12-26)
        setCostume('dealer'); equipAccessory('camera'); updateItemActionButton(); await wait(); scan(document.getElementById('action-dock')); clearAccessories(); setCostume(null);
        Object.values(ACC_BY_ID).filter((d) => d.mask).forEach((d) => { const m = d.mask, name = MASK_FAMILIES[d.section].title(m); [`${name} · ${m.colorLabel} — ${m.meaning} · 안경·목도리 벗음`, `${name} · ${m.meaning} · 미착용, 누르면 착용`].forEach((x) => { const o = ChibiSettings.t(x); if (/[가-힣]/.test(o)) seen.add(o); }); });
        state.level = lv;
        const name = ChibiSettings.t('오늘부터 제 이름은 사자예요!'); // a typed name is never translated
        return { left: [...seen], missing: [...ChibiSettings.missing], name: name.includes('사자') && !/오늘부터/.test(name), html: document.documentElement.lang };
      });
      check(`${lang}: 화면·메뉴·소품·코스튬·가면·안내에 한국어가 남지 않음`, !left.left.length && !left.missing.length && left.name, { ...left, left: left.left.slice(0, 12), missing: left.missing.slice(0, 12) });
    }

    // Kept after a reload, and shared with Pang and the walk
    await page.evaluate(() => { ChibiSettings.setVolume(33); });
    await page.reload(); await ready();
    const kept = await page.evaluate(() => ({ lang: ChibiSettings.lang, v: ChibiSettings.volume, title: document.title, walk: localStorage.getItem('test:slw.lang'), real: localStorage.getItem('chibion-settings-v1') }));
    check('새로고침 뒤에도 언어·음량 유지, 테스트 모드는 실제 설정과 분리', kept.lang === 'vi' && kept.v === 33 && !/[가-힣]/.test(kept.title) && kept.walk === 'vi' && kept.real === null, kept);
    await page.goto(`${base}/pang.html?test=1`); if (css) await page.addStyleTag({ content: css }); await page.waitForTimeout(400); await snap('pang');
    const pang = await page.evaluate(() => { const text = document.body.innerText; document.getElementById('soundToggleBtn').click(); const off = ChibiSettings.volume; document.getElementById('soundToggleBtn').click(); return { korean: (text.match(/[^\n]*[가-힣][^\n]*/g) || []), off, back: ChibiSettings.volume }; });
    check('팡: 같은 언어, 소리 버튼은 무음 ↔ 33', !pang.korean.length && pang.off === 0 && pang.back === 33, pang);
    // The walk is a separate minified build with a volume patch: its master gain (the first one it makes) must follow the dial
    const walk = await page.context().newPage(); walk.on('pageerror', (e) => errors.push(e.message));
    await walk.addInitScript(() => { const make = AudioContext.prototype.createGain; AudioContext.prototype.createGain = function () { const g = make.call(this); window.firstGain = window.firstGain || g; return g; }; });
    await page.evaluate(() => localStorage.setItem('chibion-settings-v1', localStorage.getItem('test:chibion-settings-v1'))); // the walk's test mode may keep its settings in memory
    await walk.goto(`${base}/walk.html?from=chibion`); await walk.waitForSelector('#enter:not([disabled])', { timeout: 90000 }); await walk.click('#enter');
    await walk.waitForFunction(() => window.firstGain, null, { timeout: 30000 });
    const heard = await walk.evaluate(() => window.firstGain.gain.value), want = await page.evaluate(() => ChibiSettings.gainOf(33)); await walk.close();
    check('워크도 다이얼 음량(33)으로 재생', Math.abs(heard - want) < 0.01 && want < 0.6, { heard, want });
    await page.evaluate(() => { localStorage.setItem('test:slw.lang', 'ja'); localStorage.setItem('test:slw.sound', 'off'); }); // what the walk's own buttons save
    await page.goto(`${base}/?test=1`); await ready();
    const back = await page.evaluate(() => ({ lang: ChibiSettings.lang, v: ChibiSettings.volume, last: ChibiSettings.lastVolume }));
    check('워크에서 바꾼 언어·소리 끔을 메인도 따름', back.lang === 'ja' && back.v === 0 && back.last === 33, back);
    await page.evaluate(() => toggleSoundPanel(true)); await page.click('.lang-opt[data-lang="ko"]'); await page.waitForFunction(() => ChibiSettings.lang === 'ko');
    await page.evaluate(() => toggleSoundPanel(false));
    const again = await page.evaluate(() => document.body.innerText + document.title);
    check('한국어로 되돌리면 원래 문구', korean.includes('인사') && again.includes('인사') && /치비언/.test(again) && !/[ぁ-んァ-ヶ]/.test(again.replace('日本語', '')), again.slice(0, 300));
    // First visit: the phone's language, English for any other; a language already picked stays
    const first = {};
    for (const [locale, want] of [['ko-KR', 'ko'], ['en-US', 'en'], ['ja-JP', 'ja'], ['zh-CN', 'zh'], ['zh-TW', 'zh-Hant'], ['zh-HK', 'zh-Hant'], ['zh-Hans-HK', 'zh'], ['ru-RU', 'en'], ['vi-VN', 'vi'], ['fr-FR', 'en']]) {
      const c = await browser.newContext({ locale, viewport: { width: 375, height: 548 } }), p = await c.newPage(); p.on('pageerror', (e) => errors.push(e.message));
      await p.route('**/three.min.js', (r) => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')), contentType: 'application/javascript' }));
      await p.route(/tailwindcss|fonts\.googleapis/, (r) => r.fulfill({ body: '', contentType: 'text/plain' }));
      await p.goto(`${base}/pang.html`); // the same settings file as the main page, and quicker to open
      const look = () => p.evaluate(() => ({ lang: ChibiSettings.lang, html: document.documentElement.lang, title: document.title, walk: localStorage.getItem('slw.lang') }));
      const a = await look();
      await p.evaluate(() => ChibiSettings.setLanguage('ja')); await p.reload(); const b = await look(); await c.close();
      first[locale] = a.lang === want && a.html.startsWith(want) && a.walk === want && /[가-힣]/.test(a.title) === (want === 'ko') && b.lang === 'ja' || { a, b };
    }
    { // Settings from before 12-26 have English noted for the walk; it was handed over, not chosen. Russian went on 12-28: it opens like a first visit
      const seen = {};
      for (const [name, locale, saved, wl, want] of [['vi', 'ko-KR', '{"lang":"vi","volume":33}', 'en', 'vi'], ['ru-old', 'ko-KR', '{"lang":"ru","volume":33}', 'en', 'ko'],
        ['ru', 'ru-RU', '{"lang":"ru","volume":33,"walk6":true}', 'ru', 'en'], ['ru-taiwan', 'zh-TW', '{"lang":"ru","volume":33,"walk6":true}', 'ru', 'zh-Hant']]) {
        const c = await browser.newContext({ locale }), p = await c.newPage(); // no error check: three.js is left out here
        await p.route(/three\.min|tailwindcss|fonts\.googleapis/, (r) => r.fulfill({ body: '', contentType: 'text/plain' }));
        await p.addInitScript(([s, w]) => { if (!localStorage.length) { localStorage.setItem('chibion-settings-v1', s); localStorage.setItem('slw.lang', w); } }, [saved, wl]);
        const look = () => p.evaluate(() => [ChibiSettings.lang, ChibiSettings.volume, localStorage.getItem('slw.lang')].join());
        await p.goto(`${base}/pang.html`); const one = await look(); await p.evaluate(() => localStorage.setItem('slw.lang', 'en')); await p.reload(); const two = await look(); await c.close();
        seen[name] = one === `${want},33,${want}` && two === 'en,33,en' || { one, two };
      }
      check('없어진 러시아어 설정은 폰 언어로(음량 유지), 그 뒤 워크에서 고른 영어는 따름', Object.values(seen).every((v) => v === true), seen);
      const walks = {}; // the walk opened by its own address
      for (const [locale, saved, want] of [['zh-TW', null, 'zh-Hant'], ['zh-CN', null, 'zh-Hans'], ['ru-RU', 'ru', 'en'], ['ko-KR', 'zh-Hant', 'zh-Hant']]) {
        const c = await browser.newContext({ locale }), p = await c.newPage(); p.on('pageerror', (e) => errors.push(e.message));
        await p.addInitScript((s) => { if (s) localStorage.setItem('slw.lang', s); }, saved);
        await p.goto(`${base}/walk.html`); await p.waitForSelector('#enter:not([disabled])', { timeout: 90000 });
        const w = await p.evaluate(() => ({ lang: document.documentElement.lang, text: document.getElementById('gate').innerText, menu: document.querySelector('#menu h2').textContent, langs: [...document.querySelector('#gate select').options].map((o) => o.value).join() }));
        if (saved === 'zh-Hant') await snapOf(p, 'walk-zh-Hant'); await c.close();
        walks[`${locale}/${saved}`] = w.lang === want && w.langs === 'ko,en,ja,zh,zh-Hant,vi' && (want !== 'zh-Hant' || w.text.includes("Let's Walk") && w.menu === '設定') || w;
      }
      check('워크를 바로 열어도 번체·간체 구분, 러시아어 설정은 영어로', Object.values(walks).every((v) => v === true), walks);
    }
    check('첫 방문 = 폰 언어(그 외는 영어), 직접 고른 언어는 유지', Object.values(first).every((v) => v === true), first);
    check('페이지 오류 없음', !errors.length, errors);
  } finally { await browser.close(); server.close(); }
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
