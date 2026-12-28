// Keeps a joined device's records under its recovery code (api/carry.js) and takes over what another device of the same player earned.
// Loaded in <head> of index.html and pang.html after backup.js; the screens are in carry-panel.js. Test mode (Lv.99) never comes here:
// backup.js stops there first, so no test level can reach a real record.
(function (root) {
  'use strict';
  if (!root.ChibiBackup) return;
  const LINK = 'chibion-carry-v1', API = '/api/carry', HASH = '#carry=', EVERY = 60000, M = root.RecordMerge, store = root.localStorage;
  const status = { state: '', at: 0 };   // '' | 'ok' | 'offline' | 'gone' (the server does not know the code)
  const listeners = [];
  const say = (state) => { status.state = state; if (state === 'ok') status.at = Date.now(); listeners.forEach((fn) => fn(status)); };

  // {code, asked}: the code this device belongs to, and whether "keep your records" was offered once
  function link() { try { const l = JSON.parse(store.getItem(LINK) || '{}') || {}; return { code: M.validCode(l.code) ? l.code : null, asked: l.asked === true }; } catch (e) { return { code: null, asked: false }; } }
  function setLink(change) { try { store.setItem(LINK, JSON.stringify({ ...link(), ...change })); } catch (e) { /* full or blocked */ } }
  function snapshot() { const data = {}; M.KEYS.forEach((k) => { const v = store.getItem(k); if (v !== null) data[k] = v; }); return data; }
  const pageSave = () => { if (typeof root.saveProgress === 'function') root.saveProgress(); };

  async function call(body, keepalive) {
    const abort = new AbortController(), timer = setTimeout(() => abort.abort(), 12000);
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: abort.signal, keepalive: !!keepalive });
      const j = await r.json().catch(() => null);
      return j && typeof j === 'object' ? j : { ok: false, reason: 'offline' };
    } catch (e) { return { ok: false, reason: 'offline' }; } finally { clearTimeout(timer); }
  }

  let sent = '', running = null, joining = false;
  // One at a time: a call during a save waits for it and then sends what changed since
  function sync() {
    if (running) return running.then(sync);
    running = save(); return running.finally(() => { running = null; });
  }
  async function save() {
    const { code } = link(); if (!code || joining) return;
    const data = snapshot(), mark = M.mark(data);
    if (!M.progressOf(data) || mark === sent) return;
    const j = await call({ do: 'save', code, data });
    if (joining || link().code !== code) return;
    if (!j.ok) { say(j.reason === 'unknown' ? 'gone' : 'offline'); if (j.reason === 'unknown') sent = mark; return; }
    if (j.data) {
      // Merged again with what is here now: the player went on while the answer was on its way. The look stays this device's own.
      const now = snapshot(), next = M.merge(j.data, now, 'b'), before = M.mark(now);
      if (M.mark(next) !== before) { Object.keys(next).forEach((k) => { if (next[k] !== now[k]) store.setItem(k, next[k]); }); pageSave(); }
      sent = mark === before ? M.mark(snapshot()) : mark;
    }
    say('ok');
  }
  function leave() { // the page may be gone before an answer comes: only hand the records over
    const { code } = link(), data = snapshot(); if (!code || joining || !M.progressOf(data) || M.mark(data) === sent) return;
    const body = JSON.stringify({ do: 'save', code, data });
    if (!(navigator.sendBeacon && navigator.sendBeacon(API, new Blob([body], { type: 'application/json' })))) call({ do: 'save', code, data }, true);
  }
  root.addEventListener('load', () => { // added on load like backup.js: these run after the page's own save on the same events
    root.addEventListener('pagehide', leave);
    let hiddenAt = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { hiddenAt = Date.now(); leave(); } else if (Date.now() - hiddenAt > EVERY) { sent = ''; sync(); } // maybe played elsewhere meanwhile
    });
    setTimeout(sync, 2500);
    setInterval(() => { if (!document.hidden) sync(); }, EVERY);
    root.addEventListener('online', sync);
  });

  // One ranking identity from the start, so that two devices never invent two (rankMe() makes one when there is none)
  const ready = () => { pageSave(); if (typeof root.rankMe === 'function') root.rankMe(); return snapshot(); };
  async function create() {
    const j = await call({ do: 'new', data: ready() });
    if (j.ok && M.validCode(j.code)) { setLink({ code: j.code, asked: true }); sent = ''; say('ok'); }
    return j;
  }
  const peek = (code) => call({ do: 'peek', code });
  async function join(code) {
    if (joining) return { ok: false, reason: 'offline' };
    joining = true;
    const j = await call({ do: 'join', code, data: ready() });
    if (!j.ok || !M.progressOf(j.data)) { joining = false; return j.ok ? { ok: false, reason: 'offline' } : j; }
    try { Object.keys(j.data).forEach((k) => { if (M.KEYS.includes(k)) store.setItem(k, j.data[k]); }); }
    catch (e) { joining = false; return { ok: false, reason: 'full' }; }
    setLink({ code, asked: true });
    return j; // the caller loads the page again; until then `joining` keeps the regular save quiet
  }

  // A scanned QR: https://.../#carry=CODE. What follows '#' never reaches a server log; it leaves the address at once.
  function takeHash() {
    if (location.hash.indexOf(HASH) !== 0) return null;
    const code = M.tidy(location.hash.slice(HASH.length));
    history.replaceState(history.state, '', location.pathname + location.search);
    return M.validCode(code) ? code : null;
  }
  // The test address opens in test mode unless ?test=0 says otherwise (test-server.js)
  const linkFor = (code) => `${location.origin}/${location.hostname === 'chibion-test.vercel.app' ? '?test=0' : ''}${HASH}${code}`;
  root.RecordCarry = { link, setLink, sync, create, peek, join, linkFor, takeHash, incoming: takeHash(), summary: () => { pageSave(); return M.summary(snapshot()); }, status, onStatus(fn) { listeners.push(fn); } };
})(window);
