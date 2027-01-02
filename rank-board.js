// The world ranking card shown after every mini-game (user 12-16), used by index.html and pang.html. Server: api/rank.js.
// One device id per browser in localStorage 'chibion-rank-v1' (apart from the progress save, so the progress format stays untouched).
// One nickname for all games (user 12-28): asked once with the last four digits of the phone number, then used by itself in every
// game; it can be set again after 15 days. The server knows the name and decides; the copy in localStorage only fills in the form.
// The digits are never stored on the device.
(function (root) {
  'use strict';
  const KEY = 'chibion-rank-v1', API = '/api/rank', WAIT_MS = 8000, MAX = 10;
  const MSG = { 'no-store': '월드 랭킹 서버를 준비하고 있어요. 곧 열릴 거예요!', name: '이름은 1~10자로, 바른 말로 적어 주세요.', length: '이름은 1~10자로, 바른 말로 적어 주세요.',
    bracket: '이름에는 괄호를 쓸 수 없어요.', word: '이름에 쓸 수 없는 말이 들어 있어요. 다른 이름을 적어 주세요.', taken: '이미 다른 사람이 쓰는 닉네임이에요. 다른 닉네임을 적어 주세요.',
    pin: '핸드폰 번호 뒷자리 숫자 4개를 적어 주세요.', agree: '개인정보 수집·이용에 동의해야 랭킹에 등록할 수 있어요.',
    rate: '잠시 후 다시 등록해 주세요.', score: '이 점수는 등록할 수 없어요.', device: '기기 식별 정보를 확인하지 못했어요. 페이지를 새로고침해 주세요.', 'store-error': '랭킹 저장 중 서버 오류가 발생했어요. 잠시 후 다시 시도해 주세요.', offline: '랭킹을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.' };
  const why = (data) => (data.reason === 'wait' ? `닉네임은 ${data.days}일 뒤에 다시 정할 수 있어요.` : MSG[data.why] || MSG[data.reason] || MSG.offline);
  const CSS = `.rk-new{flex-wrap:wrap}.rk-new input[name=nick]{flex:1 1 120px}.rk-new input[name=pin]{flex:0 1 112px}
.rk-new input[type=text]::placeholder{font-size:13px}
.rk-new label{flex:1 0 100%;display:flex;gap:7px;align-items:flex-start;min-height:24px;font-size:12px;font-weight:800;line-height:1.4;color:#282150;text-align:left;cursor:pointer}
.rk-new label input{flex:none;width:18px;height:18px;margin:0;padding:0;accent-color:#6a4cf0}
.rk-new p{flex:1 0 100%;margin:0;font-size:11px;font-weight:600;line-height:1.5;color:#4a3e84;text-align:justify;word-break:normal;line-break:strict}
.rk-new p:lang(en),.rk-new p:lang(vi){text-align:left}
.rk-new p+p{margin-top:2px;padding-top:9px;border-top:1.5px solid #cbc3ef}
.rk-form.rk-new button{flex:1 1 auto;min-height:38px}
.rk-go{align-items:center}.rk-go span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left;font-size:14px;font-weight:800;color:#282150}
.rk-me{display:flex;gap:8px;align-items:center;margin-top:10px;padding:9px 10px 9px 13px;border-radius:14px;border:1.5px solid #ddd8fa;background:#f4f2ff;text-align:left}
.rk-me:empty{display:none}
.rk-me .rk-who{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.35}
.rk-me .rk-who small{font-size:10.5px;font-weight:700;color:#6f649c}
.rk-me .rk-who b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:15px;font-weight:900;color:#282150}
.rk-link,.rbj-dialog .rk-link{flex:none;width:auto;min-width:44px;min-height:32px;margin:0;padding:4px 6px;border:0;background:none;box-shadow:none;font-size:11.5px;font-weight:800;color:#5a3fd6;text-decoration:underline}
.rk-me .rk-link,.rbj-dialog .rk-me .rk-link{min-width:56px;min-height:34px;padding:5px 14px;border:1.5px solid #c3bbf2;border-radius:999px;background:#fff;font-size:12px;text-decoration:none}
.rk-link.sure,.rbj-dialog .rk-link.sure{color:#c8283c}
.rk-me button.rk-link{flex:0 0 auto!important;width:auto!important;margin:0!important}
.rk-me .rk-link.sure,.rbj-dialog .rk-me .rk-link.sure{border-color:#c8283c;background:#c8283c;color:#fff}`;

  function me() {
    let m = null;
    try { m = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { m = null; }
    if (!m || !/^[a-z0-9]{16,40}$/.test(m.device || '')) {
      const a = new Uint8Array(12); (root.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => { a[i] = Math.random() * 256; });
      m = { device: Array.from(a, (x) => x.toString(36).padStart(2, '0')).join('').slice(0, 24), name: '' };
      try { localStorage.setItem(KEY, JSON.stringify(m)); } catch (e) { /* private mode: id lasts this visit */ }
    }
    return m;
  }
  function remember(name) { const m = me(); if (m.name === name) return; try { localStorage.setItem(KEY, JSON.stringify({ ...m, name })); } catch (e) { /* none */ } }

  // No brackets in a name: "(나)" marks the player's own line and nobody may fake it (user 12-28). They vanish while typing; the
  // server (api/_names.js) decides, here and for profanity. Letters still being composed are left alone, or Korean typing breaks.
  const BRACKET = /[\p{Ps}\p{Pe}<>\u2039\u203a\u00ab\u00bb\u239b-\u23b3]/u;
  const plain = (t) => [...String(t)].filter((c) => !BRACKET.test(c) && !BRACKET.test(c.normalize('NFKC'))).join('');
  const digits = (t) => String(t).normalize('NFKC').replace(/[^0-9]/g, '').slice(0, 4);
  function typing(input, tidy, said) {
    const fix = (e) => {
      const next = tidy(input.value);
      if (e.isComposing || next === input.value) return;
      const at = tidy(input.value.slice(0, input.selectionStart)).length;
      input.value = next; input.setSelectionRange(at, at); if (said) said();
    };
    input.addEventListener('input', fix); input.addEventListener('compositionend', fix);
  }
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const field = (name, max, hint, label) => { const i = el('input'); Object.assign(i, { type: 'text', name, maxLength: max, placeholder: hint, autocomplete: 'off' }); i.setAttribute('aria-label', label); return i; };
  const nickname = (name) => { const b = el('bdi', '', name); b.translate = false; b.setAttribute('translate', 'no'); return b; };

  // testMode: ?test=1 uses the 'test' boards. format(game, packed score) -> text. onTop(): a new record in the first three places
  root.RankBoard = function ({ testMode, format, onTop }) {
    const UI = { host: null, game: '', score: 0, sent: false, seq: 0, data: null, edit: false, sure: 0 };
    const q = (s) => UI.host.querySelector(s), ns = testMode ? 'test' : 'live';
    async function call(body) {
      // A server that never answers left "loading" and a dead button; give up after 8 s and let the visitor retry.
      const abort = new AbortController(), timer = setTimeout(() => abort.abort(), WAIT_MS), { device } = me();
      try {
        const r = body
          ? await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, game: UI.game, device, ns }), signal: abort.signal })
          : await fetch(`${API}?game=${encodeURIComponent(UI.game)}&device=${device}&ns=${ns}`, { cache: 'no-store', signal: abort.signal });
        const j = await r.json().catch(() => null);
        return j && typeof j === 'object' ? j : { ok: false, reason: 'offline' };
      } catch (e) { return { ok: false, reason: 'offline' }; } finally { clearTimeout(timer); }
    }
    const lower = (d) => UI.score > 0 && d.best !== null && d.best >= UI.score;
    const lowerText = (d) => `이번 점수는 반영하지 않았어요. 내 최고 기록 ${format(UI.game, d.best)} · ${d.rank}위`;
    // One line per player: a score that does not beat the player's best is not offered for the board at all (user 12-27)
    const canSend = (d) => UI.score > 0 && !UI.sent && !lower(d);

    function drawList(d) {
      const list = q('.rk-list');
      if (!d.top.length) { const li = el('li'); li.append(el('span', '', '아직 기록이 없어요. 첫 번째 주인공이 되어 보세요!')); list.replaceChildren(li); return; }
      list.replaceChildren(...d.top.map((e, i) => {
        const li = el('li', e.me ? 'me' : ''), who = el('span'); who.append(nickname(e.name)); if (e.me) who.append(' (나)');
        li.append(el('i', '', String(i + 1)), who, el('b', '', format(UI.game, e.score))); return li;
      }));
    }
    function newForm(d) { // the first registration, and setting it again after 15 days
      const form = el('form', 'rk-form rk-new'), nick = field('nick', MAX, '닉네임 (10자)', '랭킹에 올릴 닉네임'), pin = field('pin', 4, '폰 뒷자리 4개', '핸드폰 번호 뒷자리 숫자 네 개');
      pin.inputMode = 'numeric'; nick.value = plain((d.me && d.me.name) || me().name || '');
      typing(nick, plain, () => say(MSG.bracket)); typing(pin, digits);
      const agree = el('input'), label = el('label'); agree.type = 'checkbox'; agree.name = 'agree'; label.append(agree, el('span', '', '[필수] 개인정보 수집·이용에 동의해요'));
      form.append(nick, pin, label, el('p', '', '닉네임과 핸드폰 번호 뒷자리 4개를 랭킹 표시와 경품 당첨자 확인에 써요. 뒷자리는 순위표에 나오지 않아요. 직접 삭제하거나 랭킹 운영이 끝날 때까지 보관해요. 동의하지 않아도 게임은 할 수 있어요.'),
        el('p', '', '이 닉네임이 모든 게임에 쓰이고, 정한 뒤 15일 동안 바꿀 수 없어요. 바꾸면 옛 닉네임은 30일 동안 다른 사람이 쓸 수 없고, 당첨자 확인에 계속 쓰여요.'), el('button', '', UI.edit ? '바꾸기' : '등록'));
      if (UI.edit) { const back = el('button', 'rk-link', '취소'); back.type = 'button'; back.addEventListener('click', () => { UI.edit = false; draw(); }); form.append(back); }
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = nick.value.replace(/\s+/g, ' ').trim();
        if (!name || [...name].length > MAX) return say(MSG.name);
        if (digits(pin.value).length !== 4) return say(MSG.pin);
        if (!agree.checked) return say(MSG.agree);
        send({ ...(canSend(UI.data) && !UI.edit ? { score: UI.score } : { do: 'name' }), name, pin: digits(pin.value), agree: true });
      });
      return form;
    }
    function goForm(d) {
      const form = el('form', 'rk-form rk-go'), who = el('span'); who.append(nickname(d.me.name)); form.append(who, el('button', '', '등록'));
      form.addEventListener('submit', (e) => { e.preventDefault(); send({ score: UI.score }); }); return form;
    }
    function mine(d) {
      const box = q('.rk-me'); box.replaceChildren(); clearTimeout(UI.sure); if (!d.me || UI.edit) return;
      const who = el('div', 'rk-who'), name = el('b'); name.append(nickname(d.me.name)); who.append(el('small', '', '내 닉네임'), name); box.append(who);
      if (d.me.days > 0) who.append(el('small', '', `${d.me.days}일 뒤 변경 가능`));
      else { const b = el('button', 'rk-link', '변경'); b.type = 'button'; b.addEventListener('click', () => { UI.edit = true; draw(); }); box.append(b); }
      const del = el('button', 'rk-link', '삭제'); del.type = 'button'; box.append(del);
      del.addEventListener('click', () => {
        if (del.classList.contains('sure')) return send({ do: 'forget' });
        del.classList.add('sure'); del.textContent = '모두 삭제'; say('닉네임, 뒷자리, 모든 게임의 내 랭킹 기록이 지워지고 되돌릴 수 없어요. 지우면 경품 당첨 확인도 할 수 없어요.');
        UI.sure = setTimeout(() => { del.classList.remove('sure'); del.textContent = '삭제'; }, 6000);
      });
    }
    const say = (text) => { const m = q('.rk-msg'); if (m) ChibiSettings.say(m, text); };
    function draw(text) {
      if (!UI.host || !q('.rk-list')) return; // a new match cleared the board while it was loading
      const d = UI.data, slot = q('.rk-slot');
      if (!d) { // nothing could be loaded: the score is kept here for another try
        const again = el('button', 'rk-link', '다시 시도'); again.type = 'button'; again.addEventListener('click', () => show(UI.host, UI.game, UI.score));
        slot.replaceChildren(again); q('.rk-list').replaceChildren(); return say(text);
      }
      drawList(d); mine(d);
      const ask = UI.edit || (!d.me && (canSend(d) || d.rank)); // a line without a registered player: from before 12-28
      slot.replaceChildren(...(ask ? [newForm(d)] : canSend(d) ? [goForm(d)] : []));
      say(text || (lower(d) && !UI.sent ? lowerText(d) : UI.score > 0 ? (d.rank > 10 ? `내 최고 기록 ${format(UI.game, d.best)} · ${d.rank}위` : '') : '0점은 랭킹에 올라가지 않아요.'));
    }
    async function show(host, game, score) {
      if (!host) return;
      if (!document.getElementById('rank-board-css')) { const s = el('style', '', CSS); s.id = 'rank-board-css'; document.head.append(s); }
      const seq = ++UI.seq;
      Object.assign(UI, { host, game, score, sent: false, data: null, edit: false });
      const list = el('ol', 'rk-list'), li = el('li'); li.append(el('span', '', '불러오는 중…')); list.append(li);
      host.replaceChildren(el('div', 'rk-title', '🌍 월드 랭킹 TOP 10'), el('div', 'rk-slot'), list, el('div', 'rk-msg'), el('div', 'rk-me'));
      const data = await call(null); if (seq !== UI.seq) return;
      if (data.ok) { UI.data = data; if (data.me) remember(data.me.name); }
      draw(data.ok ? '' : why(data));
    }
    async function send(body) {
      const buttons = [...UI.host.querySelectorAll('button')].filter((b) => b.closest('.rk-slot,.rk-me')); if (buttons.some((b) => b.disabled)) return;
      buttons.forEach((b) => { b.disabled = true; });
      const seq = UI.seq, data = await call(body);
      if (data.ok) remember(data.me ? data.me.name : '');
      if (seq !== UI.seq || !q('.rk-list')) return;
      buttons.forEach((b) => { b.disabled = false; });
      if (!data.ok) return say(why(data)); // the form, what was typed and the board stay
      UI.data = data; UI.edit = false;
      if (body.do === 'forget') { UI.sent = true; return draw('랭킹에서 모두 지웠어요.'); }
      if (body.do === 'name') return draw('닉네임을 저장했어요. 모든 게임에 이 닉네임이 쓰여요.');
      UI.sent = true;
      const kept = data.best !== null && data.best > UI.score;
      draw(kept ? lowerText(data) : `등록 완료! 현재 ${data.rank}위예요 🎉`);
      if (!kept && data.rank && data.rank <= 3 && onTop) onTop();
    }
    return { me, UI, show };
  };
})(window);
