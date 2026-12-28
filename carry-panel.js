/* 기록 옮기기: the screens of the recovery code (user 12-28: carry on with one's records on another phone or browser, without a login).
   Opened from the settings, the level journey and a scanned QR; offered by itself once, when there is something worth keeping.
   The saving itself is in record-carry.js. */
window.CarryPanel = (() => {
  'use strict';
  const C = window.RecordCarry, M = window.RecordMerge, $ = (id) => document.getElementById(id), TEN = 10, DONE = 'chibion-carry-done';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const modal = el('div', 'secret-modal'); modal.id = 'carry-modal';
  modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-labelledby', 'carry-title');
  const card = el('div', 'secret-card glass-panel'); modal.append(card); document.body.append(modal);

  const WHY = {
    code: '코드를 다시 확인해 주세요.\n잘못 적은 글자가 있어요.', unknown: '이 코드로 저장된 기록이 없어요.', rate: '여러 번 틀려서 잠시 막혔어요.\n10분 뒤에 다시 해 주세요.',
    offline: '서버에 연결하지 못했어요.\n인터넷 연결을 확인해 주세요.', full: '이 브라우저에 저장할 공간이 없어요.'
  };
  const why = (j) => WHY[j.reason] || WHY.offline;
  let working = false, run = 0; // run: an answer that comes after the window was closed or changed is not shown
  const button = (cls, text, go) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', () => { if (!working) go(b); }); return b; };
  const main = (text, go) => button('secret-main', text, go), plain = (text, go) => button('secret-plain', text, go);
  const message = () => { const p = el('p', 'carry-msg'); p.setAttribute('role', 'status'); return p; };
  function view(title, ...parts) {
    run++; const h = el('h2', 'font-cute', title); h.id = 'carry-title';
    card.replaceChildren(h, ...parts); card.scrollTop = 0; modal.classList.add('open');
  }
  function close() { if (working) return; run++; modal.classList.remove('open'); }
  const closer = (text = '닫기') => plain(text, close);
  async function wait(b, ask) { working = true; b.disabled = true; try { return await ask(); } finally { working = false; b.disabled = false; } }

  // ---------- the screens ----------
  function show() {
    closeMenuPanels(); if (window.LevelJourney) LevelJourney.close();
    if (!C) return TEST_MODE ? testView() : view('🔑 기록 옮기기', el('p', 'secret-sub', '이 브라우저는 기록을 저장하지 못해요.\n크롬이나 사파리로 열어 주세요.'), closer());
    return C.link().code ? codeView() : startView();
  }
  function testView() {
    view('🔑 기록 옮기기', el('p', 'secret-sub', '테스트 모드(Lv.99)는 기록을 저장하지 않아서 복구 코드도 만들지 않아요.'),
      main('실제 기록으로 열기', () => { location.href = `${location.pathname}?test=0`; }), closer());
  }
  function makeButton(msg) {
    return main('복구 코드 만들기', async (b) => { const at = run, j = await wait(b, C.create); if (at !== run) return; if (j.ok) { SoundFX.fanfare(); codeView(); } else msg.textContent = why(j); });
  }
  function startView() {
    const msg = message();
    view('🔑 기록 옮기기', el('p', 'secret-sub', '휴대폰이나 브라우저를 바꿔도 이어서 할 수 있어요.\n로그인은 필요 없어요.'),
      makeButton(msg), plain('다른 기기의 코드 입력', () => enterView()), msg, closer());
  }
  function offerView() {
    const msg = message();
    view('🔑 여기까지 모은 기록, 지켜 둘까요?', el('p', 'secret-sub', '휴대폰을 바꾸거나 잃어버리면 기록도 함께 사라져요.\n복구 코드를 만들어 두면 이어서 할 수 있어요.'), makeButton(msg), msg, closer('나중에'));
  }
  const STATE = { ok: '✓ 기록이 자동으로 저장되고 있어요', offline: '지금은 저장하지 못했어요. 인터넷이 연결되면 다시 저장해요.', gone: '이 코드의 기록을 서버에서 찾지 못했어요. 새 코드를 만들어 주세요.' };
  function codeView() {
    const code = C.link().code, big = el('div', 'carry-code', M.showCode(code)), qr = el('canvas', 'carry-qr'), msg = message();
    big.setAttribute('translate', 'no'); qr.setAttribute('role', 'img'); qr.setAttribute('aria-label', '기록 옮기기 QR');
    const state = () => { msg.textContent = STATE[C.status.state] || ''; };
    const gone = C.status.state === 'gone';
    view('🔑 내 복구 코드', el('p', 'secret-sub', '새 기기에서 QR을 찍거나 코드를 입력하세요.'), qr, big,
      ...(gone ? [makeButton(msg)] : [main('이미지로 저장', () => saveImage(code)), plain('코드 복사', () => copy(code))]),
      plain('다른 기기의 코드 입력', () => enterView()), msg,
      el('p', 'secret-note', '코드도 기기도 모두 잃으면 기록을 되찾을 수 없어요.\n코드를 아는 사람은 이 기록을 가져갈 수 있으니 공유하지 마세요.'), closer());
    codeView.refresh = state; state(); C.sync();
    drawQR(qr, C.linkFor(code), 12).catch(() => { qr.remove(); }); // the code itself is enough
  }
  if (C) C.onStatus(() => { if (codeView.refresh && card.querySelector('.carry-code')) codeView.refresh(); });

  function enterView(first = '') {
    const form = el('form'), input = el('input', 'carry-input'), msg = message(), go = el('button', 'secret-main', '기록 찾기'); go.type = 'submit';
    Object.assign(input, { type: 'text', maxLength: 20, placeholder: 'XXXX-XXXX-XXXX', autocomplete: 'off', spellcheck: false, value: first });
    input.setAttribute('autocapitalize', 'characters'); input.setAttribute('aria-label', '복구 코드'); input.setAttribute('enterkeyhint', 'done');
    input.addEventListener('input', () => { if (input.selectionStart === input.value.length) input.value = M.showCode(input.value); msg.textContent = ''; }); // not while correcting in the middle
    form.append(input, go);
    form.addEventListener('submit', (e) => { e.preventDefault(); if (!working) find(M.tidy(input.value), go, msg); });
    view('🔑 복구 코드 입력', el('p', 'secret-sub', '전에 쓰던 기기의 설정 → 기록 옮기기에 있어요.'), form, msg, plain('뒤로', show));
    if (!first) input.focus({ preventScroll: true });
    return { go, msg };
  }
  async function find(code, b, msg) {
    if (!M.validCode(code)) { msg.textContent = WHY.code; return; }
    if (code === C.link().code) { msg.textContent = '이미 이 코드로 저장하고 있어요.'; return; }
    const at = run, j = await wait(b, () => C.peek(code)); if (at !== run) return;
    if (!j.ok || !j.summary) { msg.textContent = why(j); return; }
    joinView(code, j.summary);
  }
  function side(title, s) {
    const d = el('div'); d.append(el('small', '', title), el('b', '', `Lv.${s.level}`), el('span', '', `스탬프 ${s.stamps}개`), el('span', '', `도감 ${s.book}개`)); return d;
  }
  function joinView(code, there) {
    const both = el('div', 'carry-two'), msg = message(); both.append(side('코드의 기록', there), side('이 기기', C.summary()));
    view('🔑 기록을 합칠까요?', both, el('p', 'secret-sub', '더 높은 레벨과 점수, 양쪽의 해금과 스탬프가 모두 남아요. 랭킹도 한 줄로 합쳐지고, 닉네임이 서로 다르면 코드의 닉네임을 써요.'),
      main('합치고 이어서 하기', async (b) => {
        const j = await wait(b, () => C.join(code)); if (!j.ok) { msg.textContent = why(j); return; }
        // This page saves twice while it closes, and the second time it wrote its own look over the one that had just arrived
        progressStorageReady = false;
        try { sessionStorage.setItem(DONE, '1'); } catch (e) { /* no greeting then */ }
        working = true; b.disabled = true; location.reload(); // every screen starts from the joined records
      }), msg, el('p', 'secret-note', '합친 뒤에는 다시 나눌 수 없어요. 내 코드가 맞는지 확인해 주세요.'), closer('취소'));
  }

  // ---------- QR, picture, copy ----------
  let lib = null;
  const loadQR = () => lib || (lib = new Promise((ok, fail) => { const s = document.createElement('script'); s.src = 'vendor/qrcode.js'; s.onload = ok; s.onerror = () => { lib = null; s.remove(); fail(new Error('load')); }; document.head.append(s); }));
  // A plain black and white QR on purpose (user 12-28), with the four quiet cells readers need
  async function drawQR(canvas, text, cell) {
    await loadQR(); const q = qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(), g = canvas.getContext('2d'); canvas.width = canvas.height = (n + 8) * cell;
    g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height); g.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect((c + 4) * cell, (r + 4) * cell, cell, cell);
  }
  async function copy(code) {
    try { await navigator.clipboard.writeText(M.showCode(code)); showToast('📋', '복구 코드를 복사했어요!'); }
    catch (e) { showToast('✍️', '복사하지 못했어요. 코드를 적어 두세요.'); }
  }
  async function saveImage(code) {
    const cv = el('canvas'), g = cv.getContext('2d'), qr = el('canvas'), T = (s) => ChibiSettings.t(s), sans = 'system-ui, -apple-system, sans-serif'; cv.width = 1080; cv.height = 1350;
    g.fillStyle = '#e9e6fc'; g.fillRect(0, 0, 1080, 1350); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(120, 60); g.arcTo(1020, 60, 1020, 1290, 60); g.arcTo(1020, 1290, 60, 1290, 60); g.arcTo(60, 1290, 60, 60, 60); g.arcTo(60, 60, 1020, 60, 60); g.fill();
    g.textAlign = 'center'; g.fillStyle = '#282150';
    const line = (text, y, size, weight = 800) => { do { g.font = `${weight} ${size}px ${sans}`; size -= 2; } while (g.measureText(text).width > 860); g.fillText(text, 540, y); };
    line(T('치비언 복구 코드'), 180, 60);
    try { await drawQR(qr, C.linkFor(code), 15); g.drawImage(qr, 540 - qr.width / 2, 550 - qr.height / 2); } catch (e) { /* the code alone */ }
    line(M.showCode(code), 980, 84, 900);
    g.fillStyle = '#635991'; line(T('새 기기에서 QR을 찍거나 코드를 입력하세요.'), 1070, 34, 700); line(T('코드를 아는 사람은 이 기록을 가져갈 수 있어요.'), 1125, 34, 700); line(location.host, 1210, 36, 700);
    const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.92)), name = 'chibion-recovery-code.jpg', file = blob && new File([blob], name, { type: 'image/jpeg' });
    if (!file) { copy(code); return; }
    // Downloads go to the Files app on an iPhone and nowhere in an in-app browser: both use the share sheet, like the photos
    if (IS_IOS || IN_APP_BROWSER) {
      if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      showToast('📸', '여기서는 이미지를 저장할 수 없어요. 화면을 캡처해 주세요.', 4000); return;
    }
    const a = el('a'), url = URL.createObjectURL(file); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
    showToast('💾', '복구 코드 이미지를 저장했어요!');
  }

  // ---------- ways in ----------
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal.classList.contains('open')) close(); });
  $('btn-carry').addEventListener('click', show);
  const inJourney = plain('🔑 기록 옮기기 · 복구 코드', show); inJourney.id = 'btn-carry-journey';
  document.querySelector('#journey .jn-box').append(inJourney);

  function fromQR(code) {
    if (!code || !C) return;
    if (code === C.link().code) { showToast('🔑', '이미 이 코드로 저장하고 있어요.'); return; }
    if (busyNow()) { setTimeout(fromQR, 1000, code); return; }
    const { go, msg } = enterView(M.showCode(code)); find(code, go, msg);
  }
  // A game, AR, the photo and snack screens or any open window: neither the offer nor a QR may cut in
  const busyNow = () => gameOpen() || !!AR.mode || GEO.queue.length > 0 || !!GEO.stamping || working || ['lp-on', 'play-on', 'menu-open', 'tray-open'].some((c) => document.body.classList.contains(c)) ||
    !!document.querySelector('.secret-modal.open, #journey.open, #book.open, #level-card.open, #photo-modal.open, #name-modal.open');
  if (C) {
    window.addEventListener('hashchange', () => fromQR(C.takeHash()));
    let done = false; try { done = sessionStorage.getItem(DONE) === '1'; sessionStorage.removeItem(DONE); } catch (e) { /* no greeting */ }
    if (done) setTimeout(() => { showToast('🔑', `기록을 이어받았어요! 지금 Lv.${state.level}`, 4500); }, 900);
    if (C.incoming) setTimeout(fromQR, 900, C.incoming);
    // Once, at the first moment there is something to lose: a store stamp or Lv.10. A code cannot be made after the phone is gone.
    // Never as a greeting: only after the player touched something, then 8 quiet seconds. AR or a game that starts meanwhile closes it.
    let touched = 0, offered = false;
    window.addEventListener('pointerup', () => { touched = Date.now(); }, true);
    const timer = setInterval(() => {
      if (offered) { if (AR.mode || gameOpen()) close(); if (!modal.classList.contains('open')) clearInterval(timer); return; }
      const l = C.link(); if (l.code || l.asked) { clearInterval(timer); return; }
      if (!touched || Date.now() - touched < 8000 || document.hidden || busyNow() || !(state.level >= TEN || Object.keys(STORE_STAMPS).length)) return;
      offered = true; C.setLink({ asked: true }); offerView();
    }, 1000);
  }
  return { show, close, busyNow };
})();
