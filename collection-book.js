/* 도감: what this player has met (user 12-27). Every costume, prop, mask and snack has a place with its silhouette; wearing (or eating)
   it for the first time puts its picture in. Pictures: assets/book/<id>.webp, made by tests/visual/book-pictures.js from the real models.
   Records: BOOK (index.html, progress field `book`), snacks from SNACK_LOG and stamps from STORE_STAMPS, so nothing is kept twice.
   The way up by level is another page (level-journey.js); this one only names the level as a clue. */
window.CollectionBook = (() => {
  'use strict';
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches, $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const picture = (id) => `assets/book/${id}.webp`;

  // ---------- what the book holds ----------
  // entry: { key, id, name, img, has(), open(), level(), ask (word on an open place), line, go() }
  const outfit = (d) => ({ key: `cos:${d.id}`, id: d.id, name: d.name, img: picture(d.id), has: () => `cos:${d.id}` in BOOK, open: () => costumeUnlocked(d), days: d.attend, level: () => lockLevel('cos', d.id), ask: '입어 보기', line: d.speech,
    go() { toggleCostumePanel(true); if (!COS.active || COS.active.id !== d.id) setCostume(d.id); } });
  const prop = (d) => ({ key: `acc:${d.id}`, id: d.id, name: d.name, img: picture(d.id), has: () => `acc:${d.id}` in BOOK, open: () => accessoryItemUnlocked(d), days: d.attend, level: () => lockLevel('acc', d.id), ask: d.slot === 'pal' ? '만나 보기' : '써 보기', line: d.speech,
    go() { ACC_UI.maskMenu = null; toggleAccessoryPanel(true); if (accEquipped[d.slot] !== d.id) equipAccessory(d.id); } });
  const mask = (d) => ({ ...prop(d), name: d.mask.name, open: () => isOpen('mask', d.section), level: () => lockLevel('mask', d.section), ask: '써 보기',
    go() { ACC_UI.maskMenu = null; toggleAccessoryPanel(true); accGridEl.querySelector(`[data-acc="mask-${d.section}"]`).click(); if (accEquipped.mask !== d.id) equipAccessory(d.id); } });
  const allSnacks = () => SnackTime.SNACKS.every((s) => s.id === 'gold' || SNACK_LOG.tasted[s.id]);
  const snack = (s) => ({ key: `snack:${s.id}`, id: s.id, name: s.name, img: picture(s.id), has: () => !!SNACK_LOG.tasted[s.id], open: () => (s.id === 'gold' ? allSnacks() : isOpen('snack', s.id)),
    level: () => lockLevel('snack', s.id), ask: '먹여 보기', line: s.line, go: () => $('btn-snack').click() });
  const stamp = (s) => ({ key: `stamp:${s.id}`, id: s.id, name: s.name, img: `assets/worlds/${s.world}/card.jpg`, photo: true, has: () => !!STORE_STAMPS[s.id], open: () => true, ask: '가 보기', go: () => $('btn-stamp').click() });
  const TABS = [
    { id: 'cos', label: '코스튬', groups: () => COS_GROUPS.map((g) => ({ title: g.title, items: byLevel(COSTUMES.filter((d) => d.group === g.key && (g.key !== 'secret' || costumeUnlocked(d))), 'cos').map(outfit) })) }, // unearned secrets stay unmentioned, as in the costume list (user decision)
    { id: 'acc', label: '소품', groups: () => Object.entries(ACC_SLOTS).filter(([slot]) => slot !== 'mask').flatMap(([slot, title]) => {
      const list = ACCESSORIES.filter((d) => d.slot === slot), sets = Object.entries(ACC_SECTIONS).filter(([key]) => list.some((d) => d.section === key));
      return [{ title, items: byLevel(list.filter((d) => !sets.some(([key]) => key === d.section)), 'acc').map(prop) }, ...sets.map(([key, set]) => ({ title: set.title, items: byLevel(list.filter((d) => d.section === key), 'acc').map(prop) }))];
    }) },
    { id: 'mask', label: '가면', groups: () => Object.entries(MASK_FAMILIES).map(([key, f]) => ({ title: f.label, items: ACCESSORIES.filter((d) => d.mask && d.section === key).map(mask) })) },
    { id: 'snack', label: '간식', groups: () => [{ title: '', items: LevelPlan.inOrder('snack', SnackTime.SNACKS).map(snack) }] },
    { id: 'stamp', label: '스탬프', groups: () => [{ title: '', items: SECRET_STORES.map(stamp) }] }
  ];
  const itemsOf = (tab) => tab.groups().flatMap((g) => g.items), count = (list) => [list.filter((x) => x.has()).length, list.length];
  const tabOf = (key) => TABS.find((t) => itemsOf(t).some((x) => x.key === key));

  // ---------- the page ----------
  const page = el('div'); page.id = 'book'; page.setAttribute('role', 'dialog'); page.setAttribute('aria-modal', 'true'); page.setAttribute('aria-labelledby', 'book-title');
  page.innerHTML = '<div class="bk-box"><div class="bk-head"><h2 id="book-title" class="font-cute">도감</h2><p class="bk-total"></p><div class="jn-bar"><i></i></div><button type="button" class="jn-close" aria-label="도감 닫기">✕</button><div class="bk-tabs" role="tablist"></div></div><div class="bk-list" role="tabpanel" tabindex="-1"></div></div><div class="bk-detail" role="dialog" aria-modal="true"><div class="bk-photo"></div></div>';
  document.body.appendChild(page);
  const list = page.querySelector('.bk-list'), tabs = page.querySelector('.bk-tabs'), detail = page.querySelector('.bk-detail');
  const fresh = new Set(); // put in since the book was last open
  let at = 'cos', back = null;

  function place(x) {
    const has = x.has(), open = x.open(), b = el('button', `bk-item ${has ? 'has' : open ? 'open' : 'shut'}${x.photo ? ' photo' : ''}`), pic = el('span', 'bk-pic'), img = el('img');
    b.type = 'button'; b.dataset.key = x.key; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.draggable = false; img.src = x.img;
    if (x.photo && !has) pic.append(el('b', '', '?')); else pic.append(img); // a store's picture would give its secret away
    b.append(pic, el('span', 'bk-name', x.name));
    if (has && BOOK[x.key]) b.append(el('small', '', BOOK[x.key].replace(/-/g, '.')));
    if (!has) b.append(el('small', '', open ? x.ask : x.days ? `📅 출석 ${x.days}일` : x.id === 'gold' ? '모든 맛을 찾으면' : `🔒 Lv.${x.level()}`));
    if (has && fresh.has(x.key)) b.classList.add('fresh');
    b.addEventListener('click', () => {
      if (has) { showDetail(x, b); return; }
      if (!open) { SoundFX.locked(); b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge'); if (x.days) { showToast('📅', `출석 도장 ${x.days}개를 모으면 받아요!`); return; } showToast('🔒', x.id === 'gold' ? '아홉 가지 간식을 모두 맛보면 나타나요!' : `친밀도 Lv.${x.level()}에 열려요!`); return; }
      close(); x.go();
    });
    return b;
  }
  function draw() {
    const every = TABS.map((t) => count(itemsOf(t))), n = every.reduce((s, c) => s + c[0], 0), all = every.reduce((s, c) => s + c[1], 0);
    page.querySelector('.bk-total').textContent = `${n}/${all}`; page.querySelector('.jn-bar i').style.width = `${n / all * 100}%`;
    tabs.replaceChildren(...TABS.map((t, i) => {
      const b = el('button', every[i][0] === every[i][1] ? 'full' : ''); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(t.id === at)); b.dataset.tab = t.id;
      b.append(el('span', '', t.label), el('small', '', `${every[i][0]}/${every[i][1]}`)); b.addEventListener('click', () => { if (at === t.id) return; at = t.id; SoundFX.pop(); draw(); list.scrollTop = 0; }); return b;
    }));
    const tab = TABS.find((t) => t.id === at), out = [];
    tab.groups().forEach((g) => {
      if (!g.items.length) return; const c = count(g.items);
      if (g.title) { const h = el('h3'); h.append(el('span', '', g.title), el('small', '', `${c[0]}/${c[1]}`)); out.push(h); }
      const grid = el('div', 'bk-grid'); grid.append(...g.items.map(place)); out.push(grid);
    });
    if (TEST_MODE && !['snack', 'stamp'].includes(at) && !itemsOf(tab).every((x) => x.has())) { // test address only, like the stamp sheet's 도착 체험
      const b = el('button', 'bk-fill', '이 쪽 모두 채워 보기'); b.type = 'button'; b.addEventListener('click', () => { itemsOf(tab).forEach((x) => { if (!x.has()) BOOK[x.key] = bookDay(); }); draw(); }); out.push(b);
    }
    list.replaceChildren(...out);
    const on = tabs.querySelector('[aria-selected="true"]'); tabs.scrollLeft = on.offsetLeft - 20;
  }
  function show() {
    closeMenuPanels(); LevelJourney.close(); LevelJourney.hideCard(); endMoment(); closeDetail();
    const last = [...fresh].pop(), tab = last && tabOf(last); if (tab) at = tab.id;
    back = document.activeElement; page.classList.add('open'); draw();
    const to = last && list.querySelector(`[data-key="${last}"]`); list.scrollTop = to ? Math.max(0, to.offsetTop - list.offsetTop - 60) : 0;
    fresh.clear(); page.querySelector('.jn-close').focus({ preventScroll: true });
  }
  function close() { if (!page.classList.contains('open')) return; closeDetail(); page.classList.remove('open'); list.replaceChildren(); if (back && back.focus) back.focus({ preventScroll: true }); } // the pictures leave memory with the page

  // ---------- one picture, large ----------
  let from = null;
  function showDetail(x, b) {
    const card = detail.firstElementChild, img = el('img'), day = x.key.startsWith('stamp:') ? STORE_STAMPS[x.id] : BOOK[x.key], keys = el('div', 'bk-keys');
    img.alt = ''; img.src = x.img; if (x.photo) img.className = 'wide';
    const go = el('button', 'ps-btn', x.photo ? '스탬프 보기' : x.ask), no = el('button', 'ps-btn plain', '닫기'); go.type = no.type = 'button';
    go.addEventListener('click', () => { close(); x.go(); }); no.addEventListener('click', closeDetail); keys.append(go, no);
    card.replaceChildren(img, el('h3', 'font-cute', x.name));
    if (x.line) card.append(el('p', '', x.line));
    if (day) card.append(el('small', '', `처음 만난 날 ${day.replace(/-/g, '.')}`));
    card.append(keys); detail.setAttribute('aria-label', x.name); from = b; detail.classList.add('open'); SoundFX.pop(); go.focus({ preventScroll: true });
  }
  function closeDetail() { if (!detail.classList.contains('open')) return; detail.classList.remove('open'); if (from && from.isConnected) from.focus({ preventScroll: true }); from = null; }
  detail.addEventListener('click', (e) => { if (e.target === detail) closeDetail(); });
  page.addEventListener('click', (e) => { if (e.target === page) close(); });
  page.querySelector('.jn-close').addEventListener('click', close); $('btn-book').addEventListener('click', show);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (detail.classList.contains('open')) closeDetail(); else close(); } });

  // ---------- the moment something is met for the first time ----------
  // A photo card comes up beside Chibion as a silhouette, fills with colour and flies into the button of the book. It never blocks a tap
  // elsewhere, and the next one replaces it: trying on ten outfits in a row must not queue up ten films.
  const snap = el('button'); snap.id = 'book-snap'; snap.type = 'button'; snap.setAttribute('aria-hidden', 'true'); snap.tabIndex = -1;
  snap.innerHTML = '<span class="bk-pic"><img alt=""></span><b></b>'; document.body.appendChild(snap); snap.addEventListener('click', show);
  const goal = el('div'); goal.id = 'book-goal'; goal.setAttribute('aria-hidden', 'true'); goal.append($('btn-book').querySelector('.lk-icon').cloneNode(true)); document.body.appendChild(goal);
  let timers = [];
  function endMoment() { timers.forEach(clearTimeout); timers = []; snap.className = goal.className = ''; snap.getAnimations().forEach((a) => a.cancel()); }
  function got(key) {
    const tab = tabOf(key); if (!tab) return; const items = itemsOf(tab), x = items.find((i) => i.key === key), [n, all] = count(items), img = snap.querySelector('img');
    fresh.add(key); endMoment(); if (page.classList.contains('open')) { draw(); return; }
    snap.querySelector('b').textContent = `${n}/${all}`; img.src = x.img;
    const later = (ms, fn) => timers.push(setTimeout(fn, ms));
    const start = () => {
      snap.className = 'on'; void snap.offsetWidth;
      later(420, () => { snap.classList.add('lit'); SoundFX.playTone(880, 1175, 0.12, 'sine', 0.05); SoundFX.playTone(1319, 1568, 0.2, 'sine', 0.05, 0.09); });
      const button = () => [$('btn-book'), $('btn-group-dress')].map((b) => { // on screen and not slid out of a scrolling row
        const r = b.getBoundingClientRect(), row = b.parentElement.getBoundingClientRect(); return r.width && (!row.width || (r.left >= row.left - 2 && r.right <= row.right + 2)) ? r : null; }).find(Boolean);
      later(1500, () => { if (!button()) goal.className = 'on'; });
      later(1900, () => {
        const to = button() || goal.getBoundingClientRect(), me = snap.getBoundingClientRect(), x1 = to.left + to.width / 2 - me.left - me.width / 2, y1 = to.top + to.height / 2 - me.top - me.height / 2;
        if (!calm) snap.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${x1 * 0.45}px, ${y1 * 0.45 - 34}px) scale(.7) rotate(-6deg)`, opacity: 1, offset: 0.5 }, { transform: `translate(${x1}px, ${y1}px) scale(.12)`, opacity: 0.2 }], { duration: 460, easing: 'cubic-bezier(.5, 0, .7, .4)', fill: 'forwards' });
        later(calm ? 0 : 450, () => { snap.className = ''; if (goal.className) goal.className = 'on hit'; later(260, endMoment); if (n === all) { SoundFX.fanfare(); showToast('📖', `${tab.label} 도감을 모두 채웠어요!`, 4200); } });
      });
    };
    if (img.complete) start(); else { img.onload = start; img.onerror = endMoment; }
  }

  // Worn already when the page opened (a save from before the book, or one restored): met, without the show
  if (COS.active && !MINI_DEALER.on) bookMeet(`cos:${COS.active.id}`, true);
  Object.values(accEquipped).filter(Boolean).forEach((id) => bookMeet(`acc:${id}`, true));
  return { show, close, got, picture, TABS, itemsOf, count };
})();
