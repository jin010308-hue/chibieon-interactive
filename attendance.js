/* 출석 체크 (user 12-28, board of 30 in 5 x 6 with two gifts a row since 12-29). One stamp a day; the date comes from the server in Korean time
   (api/today.js), never from the phone. A missed day costs nothing: the board counts stamps, not days in a row, and nobody is scolded.
   Every stamp pays affection. The 3rd of a row also gives a prop, the 5th a costume, which open no other way (attendance-gifts.js,
   attendance-wardrobe.js). TO CHANGE THE REWARDS edit ROW and AGAIN below, and `attend` of a gift. Records: ATTEND (index.html, progress field `attend`). */
window.Attendance = (() => {
  'use strict';
  const ROW = [50, 60, 80, 90, 120];  // affection points of the 1st to 5th stamp of a row
  const AGAIN = { 3: 150, 5: 300 };   // a gift place with no gift left (second board on)
  const BOARD = 30, STALE = 60000, $ = (id) => document.getElementById(id), calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const says = (cls, text) => { const e = el('p', cls); ChibiSettings.say(e, text); return e; }; // several sentences: one a line
  const GIFTS = [...ACCESSORIES, ...COSTUMES].filter((d) => d.attend).sort((a, b) => a.attend - b.attend);
  // what the n-th stamp ever gives
  function reward(n) {
    const place = (n - 1) % 5 + 1, gift = GIFTS.find((d) => d.attend === n) || null;
    return { gift, points: !gift && n > BOARD && AGAIN[place] || ROW[place - 1] };
  }

  // ---------- the date ----------
  let known = null, skip = 0; // known: { day, end, at } on the page's own running clock; skip: days jumped in test mode
  const local = () => new Date(Date.now() + 9 * 3600000 + skip * 86400000).toISOString().slice(0, 10);
  const dayNow = () => (TEST_MODE ? local() : known && performance.now() < known.end ? known.day : null); // null = not known (any more)
  async function ask() { // the server's day, or null when it cannot be reached
    if (TEST_MODE) return local(); // nothing is saved there, so there is nothing to protect
    if (dayNow() && performance.now() - known.at < STALE) return known.day;
    const abort = new AbortController(), timer = setTimeout(() => abort.abort(), 8000);
    try {
      const r = await fetch('/api/today', { signal: abort.signal, cache: 'no-store' }), j = await r.json();
      if (!r.ok || !/^20\d\d-\d\d-\d\d$/.test(j.day) || !(j.left > 0)) return null;
      known = { day: j.day, at: performance.now(), end: performance.now() + j.left }; return j.day;
    } catch (e) { return null; } finally { clearTimeout(timer); }
  }
  const has = (day) => !!((ATTEND[day.slice(0, 7)] || 0) & (1 << (Number(day.slice(8)) - 1)));
  const due = () => { const d = dayNow(); return !!d && !has(d); };

  // ---------- the board ----------
  const SEAL = '<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="currentColor"><circle cx="24" cy="24" r="21.500" stroke-width="2.500"/><circle cx="24" cy="24" r="18" stroke-width="3.600" stroke-dasharray="7.070 7.070"/><g stroke-width="2.400" stroke-linecap="round"><path d="M14.500 17.500a4 4 0 0 1 5.500-3.200M33.500 17.500a4 4 0 0 0-5.500-3.200"/><path d="M20 28.500c.6 2.600 3.600 2.600 4 .2.4 2.400 3.400 2.400 4-.2"/></g></g><g fill="currentColor"><circle cx="18.800" cy="23" r="1.900"/><circle cx="29.200" cy="23" r="1.900"/><ellipse cx="24" cy="26.500" rx="1.700" ry="1.200"/></g></svg>';
  const modal = el('div', 'secret-modal'); modal.id = 'attend-modal'; modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-labelledby', 'attend-title');
  const card = el('div', 'secret-card'); modal.append(card); document.body.append(modal);
  let working = false, asked = 0, back = null, paid = false, message = null;
  const button = (cls, text, go) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', go); return b; };
  const isCostume = (d) => COSTUMES.includes(d);
  const picture = (d) => { const i = el('img'); i.src = `assets/book/${d.id}.webp`; i.alt = ''; i.draggable = false; return i; };

  function cell(at, n, done, now) {
    const { gift, points } = reward(n), li = el('li', `${done ? 'done' : ''}${now ? ' now' : ''}${at % 5 === 3 || at % 5 === 0 ? ' big' : ''}`.trim()), mark = el('span', 'at-mark');
    if (done) mark.innerHTML = SEAL; else if (gift) mark.append(picture(gift), el('em', '', isCostume(gift) ? '👗' : '🎁')); else mark.append(el('b', '', `+${points}`));
    li.append(el('small', '', String(at)), mark); li.setAttribute('aria-label', done ? `${at}번째 도장, 받았어요` : gift ? `${at}번째 도장, ${gift.name}` : `${at}번째 도장, 친밀도 +${points}`);
    if (now) li.setAttribute('aria-current', 'date');
    return li;
  }
  // just: the stamp is about to be pressed, so today's place is still drawn empty
  function draw(just = false) {
    const day = dayNow(), n = attendCount(), fresh = due(), next = fresh ? n + 1 : just ? n : n + 1;
    const lap = Math.floor((Math.max(1, fresh || just ? next : n) - 1) / BOARD), done = just ? n - 1 : n;
    const h = el('h2', 'font-cute', '📅 출석 체크'), list = el('ol', 'at-board'), sub = el('p', 'secret-sub'), goal = el('p', 'at-goal'); h.id = 'attend-title';
    sub.textContent = lap ? `${lap + 1}번째 도장판 · 지금까지 ${done}번 만났어요` : done ? `지금까지 ${done}번 만났어요` : '하루에 하나씩, 도장을 찍고 보상을 받아요';
    for (let at = 1; at <= BOARD; at++) { const k = lap * BOARD + at; list.append(cell(at, k, k <= done, k === next && (fresh || just))); }
    const gift = GIFTS.find((d) => d.attend > done);
    if (gift) { const left = gift.attend - done; goal.append(picture(gift), el('span', '', `${gift.name}까지 도장 ${left}개`)); }
    const main = button('secret-main', '', claim); main.id = 'btn-attend-claim';
    const to = reward(next);
    if (!day) { main.textContent = working || asked ? '오늘 날짜를 확인하는 중…' : '다시 확인하기'; main.disabled = working || !!asked; if (!main.disabled) { main.removeEventListener('click', claim); main.addEventListener('click', look); } }
    else if (fresh || just) { main.textContent = to.gift ? `도장 찍고 선물 받기` : `도장 찍고 친밀도 +${to.points} 받기`; main.disabled = just; }
    else { main.textContent = to.gift ? '오늘은 받았어요 · 내일은 선물이에요' : `오늘은 받았어요 · 내일은 +${to.points}`; main.disabled = true; }
    message = el('p', 'carry-msg'); message.setAttribute('role', 'status');
    const parts = [h, sub, list, goal, message, main, says('secret-note', '빠진 날이 있어도 모은 도장은 그대로예요. 한국 시간 밤 12시에 새 도장이 열려요.')];
    if (TEST_MODE) parts.push(button('secret-plain at-all-open', '테스트: 선물 전부 보기', gallery), button('secret-plain at-test', '테스트: 다음 날로 넘기기', () => { if (working) return; skip++; draw(); refresh(); }));
    parts.push(button('secret-plain', '닫기', close)); card.replaceChildren(...parts);
    if (!gift) goal.remove();
    return list;
  }
  // Test mode only (user 12-29: check every gift without stamping day by day). Gifts are already unlocked there, so this is just a way to see them all.
  function gallery() {
    if (working) return;
    const h = el('h2', 'font-cute', '📅 출석 선물'), list = el('ul', 'at-all'); h.id = 'attend-title';
    for (const d of GIFTS) {
      const li = el('li'), b = button('', '', () => showGift(d, reward(d.attend).points, true)); b.dataset.gift = d.id;
      b.append(el('small', '', `📅 ${d.attend}일`), picture(d), el('span', '', d.name)); li.append(b); list.append(li);
    }
    card.replaceChildren(h, list, button('secret-plain', '도장판 보기', () => draw()), button('secret-plain', '닫기', close)); card.scrollTop = 0;
  }
  async function look() { // asks for the date with the board open
    if (dayNow()) { draw(); refresh(); }
    else { asked++; draw(); }
    const day = await ask(); asked = 0; if (!modal.classList.contains('open') || working || card.querySelector('.at-gift, .at-all')) return;
    draw(); refresh(); if (!day && !dayNow()) offline();
  }
  function offline() { ChibiSettings.say(message, '인터넷에 연결되면 오늘 도장을 찍을 수 있어요. 모은 도장은 그대로예요.'); }
  function show() {
    if (modal.classList.contains('open')) return;
    closeMenuPanels(); LevelJourney.close(); LevelJourney.hideCard(); CollectionBook.close();
    back = document.activeElement; paid = false; card.scrollTop = 0; modal.classList.add('open'); look();
    const b = $('btn-attend-claim'); (b.disabled ? card.querySelector('.secret-plain:last-child') : b).focus({ preventScroll: true });
  }
  function close() {
    if (working || !modal.classList.contains('open')) return;
    modal.classList.remove('open'); if (back && back.isConnected) back.focus({ preventScroll: true });
    if (!paid) return; paid = false;
    if (gameOpen() || AR.mode || state.emote) return;
    state.jumpTimer = Math.max(state.jumpTimer, 0.72); state.tailWagBoost = 1; setExpression('happy', 2.2, true); showSpeech('오늘도 만나서 정말 반가워요! 💜', 2800);
  }

  // ---------- one stamp ----------
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function claim() {
    if (working) return; working = true; const b = $('btn-attend-claim'); b.disabled = true;
    try {
      const day = await ask();
      if (!day) { b.disabled = false; offline(); return; }
      const other = TEST_MODE ? null : readProgress(); if (other) adoptEarned(other); // stamped in another tab a moment ago?
      if (has(day)) { draw(); refresh(); return; }
      const month = day.slice(0, 7), n = attendCount() + 1, { gift, points } = reward(n);
      // The stamp and its points go into one save, before any show: closing the page now loses nothing and pays nothing twice.
      ATTEND[month] = (ATTEND[month] || 0) | (1 << (Number(day.slice(8)) - 1)); paid = true;
      addAffection(points / AFFECTION_RATE, window.innerWidth * 0.5, window.innerHeight * 0.3); refresh(); if (gift) { renderAccessoryGrid(); renderCostumeGrid(); }
      const list = draw(true), li = list.querySelector('.now'); li.scrollIntoView({ block: 'nearest' });
      if (!calm) { const tool = el('span', 'stamper'); tool.setAttribute('aria-hidden', 'true'); li.append(tool); await wait(600); }
      li.classList.add('done', 'inked'); li.querySelector('.at-mark').innerHTML = SEAL; SoundFX.squish(); SoundFX.pop(); try { Haptic.play('good'); } catch (e) { /* no vibration */ }
      const plus = el('span', 'at-plus', `❤️ +${points}`); plus.setAttribute('aria-hidden', 'true'); li.append(plus);
      message.textContent = `친밀도 +${points}!`; await wait(calm ? 500 : 1150);
      if (gift) showGift(gift, points); else { SoundFX.playTone(784, 784, 0.12, 'triangle', 0.06); SoundFX.playTone(1175, 1175, 0.22, 'triangle', 0.06, 0.12); draw(); message.textContent = `친밀도 +${points} 받았어요!`; }
    } finally { working = false; }
  }
  function showGift(d, points, preview) { // preview: opened from the test list, nothing was stamped
    const pic = el('div', 'at-gift'), img = picture(d), h = el('h2', 'font-cute', d.name); h.id = 'attend-title'; pic.append(img);
    const suit = isCostume(d), wear = button('secret-main', suit ? '바로 입어 보기' : '바로 써 보기', () => { paid = false; close(); if (suit) { if (!COS.active || COS.active.id !== d.id) setCostume(d.id); return; } toggleAccessoryPanel(true); if (accEquipped[d.slot] !== d.id) equipAccessory(d.id); toggleAccessoryPanel(false); });
    card.replaceChildren(el('p', 'secret-sub', `${d.attend}번째 도장 선물`), pic, h, el('p', 'at-line', suit ? `친밀도 +${points}도 함께 받았어요.\n코스튬 목록에서 언제든 입을 수 있어요.` : `친밀도 +${points}도 함께 받았어요.\n소품 목록에서 언제든 쓸 수 있어요.`), wear, preview ? button('secret-plain at-back', '선물 전부 보기', gallery) : button('secret-plain', '도장판 보기', () => draw()), button('secret-plain', '닫기', close));
    card.scrollTop = 0; SoundFX.fanfare(); setTimeout(() => pic.classList.add('lit'), calm ? 0 : 420); wear.focus({ preventScroll: true });
  }

  // ---------- ways in ----------
  const pill = $('btn-attend-now');
  function refresh() { const on = due(); pill.hidden = !on; if (window.resetSpeechRoom) window.resetSpeechRoom(); $('btn-attend').classList.toggle('due', on); if (on) { const r = reward(attendCount() + 1); pill.querySelector('b').textContent = r.gift ? '오늘은 선물 받는 날!' : `오늘 도장 찍고 +${r.points}`; } }
  pill.addEventListener('click', show); $('btn-attend').addEventListener('click', show);
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

  // The board comes up by itself once a day, for a player who was here before soon after opening, for a new one only after a first touch
  // and a quiet moment. Never over a game, AR or another window, and not again that day in this tab. Test mode: only by the button.
  const ASKED = 'chibion-attend-asked'; let touched = 0, seen = '', from = performance.now();
  try { seen = sessionStorage.getItem(ASKED) || ''; } catch (e) { /* asks once per page then */ }
  window.addEventListener('pointerup', () => { touched = performance.now(); }, true);
  const old = state.level > 1 || attendCount() > 0;
  function offer() {
    const day = dayNow(); if (!due() || seen === day || document.hidden) return;
    const now = performance.now(), quiet = old ? now - from > 1800 && now - touched > 1500 : touched && now - touched > 6000;
    if (!quiet || CarryPanel.busyNow()) return;
    seen = day; try { sessionStorage.setItem(ASKED, day); } catch (e) { /* once per page */ }
    show();
  }
  refresh();
  if (!TEST_MODE) {
    let next = 0; // the next time the date may be asked for: after a failure not more often than once a minute
    const check = () => { if (document.hidden || dayNow() || performance.now() < next) return; next = performance.now() + STALE; ask().then(refresh); };
    setTimeout(check, 700); setInterval(() => { check(); offer(); }, 1000);
    const again = () => { if (document.hidden) return; known = known && performance.now() - known.at < STALE ? known : null; next = 0; check(); }; // a sleeping phone may stop the page's clock
    document.addEventListener('visibilitychange', again); window.addEventListener('online', () => { next = 0; check(); });
  }
  return { show, close, refresh, reward, BOARD };
})();
