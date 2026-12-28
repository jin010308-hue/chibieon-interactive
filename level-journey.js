/* The way up (user 12-26: unlocks that make people want to keep levelling up). Loaded last; the levels themselves are in level-plan.js.
   Three pieces: the next goal in the status card, a page with every level and what it opens, and one card after a level-up whose
   tiles lead straight to the new thing. The card waits while a game, the snack or photo screen or AR is on. */
window.LevelJourney = (() => {
  'use strict';
  const P = LevelPlan, $ = (id) => document.getElementById(id);
  const theme = (id) => COLOR_THEMES.find((t) => t.id === id), emote = (id) => EMOTES.find((e) => e.id === id);
  const tileOf = (id) => document.querySelector(`#game-picker .gp-item[data-game="${id}"]`);
  // kind -> its icon and name, and what a tap on an open tile does
  const KINDS = {
    game: { look: (id) => [tileOf(id).querySelector('span').textContent, gameName(id)], go: () => openGamePicker() },
    cos: { look: (id) => [COS_BY_ID[id].icon, COS_BY_ID[id].name], go(id) { toggleCostumePanel(true); if (!COS.active || COS.active.id !== id) setCostume(id); } },
    acc: { look: (id) => [ACC_BY_ID[id].icon, ACC_BY_ID[id].name], go(id) { const slot = ACC_BY_ID[id].slot; toggleAccessoryPanel(true); if (accEquipped[slot] !== id) equipAccessory(id); } },
    mask: { look: (id) => [MASK_FAMILIES[id].icon, `${MASK_FAMILIES[id].label} 가면`], go(id) { toggleAccessoryPanel(true); accGridEl.querySelector(`[data-acc="mask-${id}"]`).click(); } },
    emote: { look: (id) => [emote(id).icon, emote(id).name], go(id) { toggleEmotePanel(true); startEmote(id); } },
    tex: { look: (id) => [TEX_MODES[id].icon, TEX_MODES[id].name], go(id) { toggleTexturePanel(true); handleTextureOption(id); } },
    color: { look: (id) => [theme(id).emoji, theme(id).name], go(id) { toggleColorStudio(true); applyColorTheme(id); } },
    snack: { look: (id) => [{ bungeo: '🐟', samgak: '🍙', melon: '🍉', cookie: '🥠', cone: '🍦', daifuku: '🍓', lemon: '🍋', goguma: '🍠', chili: '🌶️' }[id], SnackTime.SNACKS.find((s) => s.id === id).name], go: () => $('btn-snack').click() },
    frame: { look: (id) => ['🖼️', `${FourCut.FRAMES.find((f) => f.id === id).name} 프레임`], go: () => FourCut.open() },
    world: { look: (id) => [BG_MODES[id].icon, `배경 · ${BG_MODES[id].name}`], go: (id) => setBackground(id) },
    place: { look: (id) => ({ book: ['📖', '도감'], attend: ['📅', '출석 체크'], fourcut: ['🎞️', '네 컷 사진관'] })[id], go: (id) => ({ book: CollectionBook, attend: Attendance }[id] || { show: FourCut.open }).show() }
  };
  const itemsAt = (level) => P.items.filter((x) => x.level === level);
  // The twelve hats would fill a level by themselves: one tile for the set. Same for the frames that come with the photo studio.
  function grouped(items) {
    const hats = items.filter((x) => x.id.startsWith('zh_')), studio = items.some((x) => x.id === 'fourcut');
    const rest = items.filter((x) => !hats.includes(x) && !(studio && x.kind === 'frame'));
    return hats.length > 1 ? [{ kind: 'acc', id: hats[0].id, level: hats[0].level, look: ['🐯', '십이지 모자 12종'], go() { toggleAccessoryPanel(true); const at = accGridEl.querySelector('[data-acc^="zh_"]'); if (at) at.scrollIntoView({ block: 'center' }); } }, ...rest] : rest;
  }
  const open = (x) => isOpen(x.kind, x.id);
  function tile(x) {
    const b = document.createElement('button'), [icon, name] = x.look || KINDS[x.kind].look(x.id), on = open(x);
    b.type = 'button'; b.className = `jn-item${on ? '' : ' shut'}`; b.dataset.item = `${x.kind}:${x.id}`;
    b.innerHTML = '<span></span><span></span>'; b.lastElementChild.textContent = name;
    if (x.kind === 'color') { b.firstElementChild.className = 'jn-chip'; b.firstElementChild.style.background = buildChipConicCSS(theme(x.id).baseHex, theme(x.id).stripeHex); } else b.firstElementChild.textContent = icon;
    b.addEventListener('click', () => {
      if (!open(x)) { SoundFX.locked(); showToast('🔒', `친밀도 Lv.${x.level}에 열려요!`); return; }
      close(); hideCard(); if (x.go) x.go(); else KINDS[x.kind].go(x.id);
    });
    return b;
  }

  // ---------- next goal ----------
  const btn = $('btn-journey');
  const nextLevel = () => { const x = P.items.find((i) => i.level > state.level && !open(i)); return x ? x.level : null; }; // items are in level order
  const nextTitle = () => P.TITLES.find(([lv]) => lv > state.level);
  let shown = '';
  function refresh() {
    const lv = nextLevel(), job = nextTitle(), key = `${state.level}/${lv}/${state.legacyLevel}/${JSON.stringify(state.keptOpen)}`;
    if (page.classList.contains('open')) drawHead();
    if (key === shown) return; shown = key; // called on every bit of affection
    const text = lv ? `다음 Lv.${lv}` : job ? `다음 승진 Lv.${job[0]}` : '모두 열었어요!', icons = lv ? grouped(itemsAt(lv).filter((x) => !open(x))) : [];
    btn.querySelector('b').textContent = text; btn.setAttribute('aria-label', `${text} · 레벨 여정 보기`);
    btn.querySelector('.jn-next').replaceChildren(...icons.slice(0, 3).map((x) => { const s = document.createElement('span'); s.textContent = (x.look || KINDS[x.kind].look(x.id))[0]; return s; }));
  }

  // ---------- every level ----------
  const page = document.createElement('div'); page.id = 'journey'; page.setAttribute('role', 'dialog'); page.setAttribute('aria-modal', 'true'); page.setAttribute('aria-labelledby', 'journey-title');
  page.innerHTML = '<div class="jn-box"><div class="jn-head"><h2 id="journey-title" class="font-cute"></h2><p></p><div class="jn-bar"><i></i></div><button type="button" class="jn-close" aria-label="레벨 여정 닫기">✕</button></div><ol class="jn-list"></ol></div>';
  document.body.appendChild(page);
  const list = page.querySelector('.jn-list');
  function drawHead() {
    const need = P.need(state.level);
    page.querySelector('h2').textContent = `Lv.${state.level} ${P.title(state.level)}`;
    page.querySelector('.jn-head p').textContent = `다음 레벨까지 친밀도 ${Math.max(1, Math.ceil(need * (1 - state.affection / 100) - 1e-6))}`;
    page.querySelector('.jn-bar i').style.width = `${state.affection}%`;
  }
  function show() {
    closeMenuPanels(); hideCard(); drawHead(); const next = nextLevel() || (nextTitle() || [0])[0]; // everything open already: the next promotion
    const levels = [...new Set([...P.items.map((x) => x.level), ...P.TITLES.map(([lv]) => lv)])].sort((a, b) => a - b);
    list.replaceChildren(...levels.map((lv) => {
      const li = document.createElement('li'), job = lv > 1 && P.TITLES.find(([at]) => at === lv), items = grouped(itemsAt(lv)), n = items.filter(open).length, all = state.level >= lv;
      li.className = `${all ? 'done' : ''}${lv % 5 ? '' : ' big'}${lv === next ? ' next' : ''}`; li.dataset.level = lv;
      li.innerHTML = '<div class="jn-lv"><span></span><small></small><small></small></div><div class="jn-items"></div>';
      const [a, b, c] = li.firstElementChild.children; a.textContent = `Lv.${lv}`; b.textContent = job ? `⭐ 승진: ${job[1]}` : ''; c.textContent = all ? '✓ 열림' : lv === next ? '다음 목표' : n && n === items.length ? '✓ 이미 열림' : '';
      li.lastElementChild.append(...items.map(tile)); return li;
    }));
    page.classList.add('open'); const at = list.querySelector('.next') || list.lastElementChild; if (at) list.scrollTop = Math.max(0, at.offsetTop - list.offsetTop - 60);
    page.querySelector('.jn-close').focus({ preventScroll: true });
  }
  function close() { page.classList.remove('open'); }
  btn.addEventListener('click', show); page.querySelector('.jn-close').addEventListener('click', close);
  page.addEventListener('click', (e) => { if (e.target === page) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { close(); hideCard(); } });

  // ---------- level-up card ----------
  const card = document.createElement('section'); card.id = 'level-card'; card.setAttribute('role', 'status');
  card.innerHTML = '<h2 class="font-cute"></h2><p></p><div class="jn-items"></div><button type="button" class="jn-more"></button><button type="button" class="jn-close" aria-label="닫기">✕</button>';
  document.body.appendChild(card);
  let from = null, wait = 0, hide = 0; // from = the level before the first level-up not shown yet
  const busy = () => AR.mode || MINI_DEALER.on || document.body.classList.contains('lp-on') || document.body.classList.contains('play-on') || document.querySelector('.secret-modal.open');
  function levelUp(prev) { if (from === null) from = prev; clearTimeout(wait); tryCard(); }
  function tryCard() {
    if (from === null) return; if (busy()) { wait = setTimeout(tryCard, 700); return; }
    const was = from, fresh = grouped(P.items.filter((x) => x.level > was && x.level <= state.level && !isOpen(x.kind, x.id, was))), job = P.title(was) !== P.title(state.level) ? P.title(state.level) : ''; from = null;
    if (page.classList.contains('open')) show();
    card.querySelector('h2').textContent = `🎉 Lv.${state.level} 달성!`;
    card.querySelector('p').textContent = job ? `승진했어요! 이제 ${job}예요` : fresh.length ? '새로 열렸어요. 눌러서 바로 해 보세요!' : '치비언과 더 친해졌어요!';
    const max = 4, more = card.querySelector('.jn-more');
    card.querySelector('.jn-items').replaceChildren(...fresh.slice(0, max).map(tile));
    more.hidden = false; more.textContent = fresh.length > max ? `외 ${fresh.length - max}개 더 · 레벨 여정 보기` : '레벨 여정 보기';
    card.classList.add('open'); clearTimeout(hide); hide = setTimeout(hideCard, fresh.length ? 8000 : 3500);
  }
  function hideCard() { card.classList.remove('open'); clearTimeout(hide); }
  card.querySelector('.jn-close').addEventListener('click', hideCard); card.querySelector('.jn-more').addEventListener('click', show);
  refresh();
  return { refresh, levelUp, show, close, hideCard, nextLevel };
})();
