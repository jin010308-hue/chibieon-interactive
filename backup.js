// Records survive Safari's clean-up: they are copied into server-set cookies (api/backup.js) and put back when the page finds none.
// Loaded in <head> before anything reads the records. Test mode saves nothing, so it backs up nothing.
(function (root) {
  'use strict';
  if (new URLSearchParams(location.search).get('test') === '1' || !/^https?:$/.test(location.protocol)) return;
  const URL_ = '/api/backup';
  const KEYS = ['chibion-progress-v1', 'chibion_pang_best_v2', 'chibion-rank-v1', 'chibion-settings-v1', 'slw.stamps', 'slw.errands', 'slw.visited', 'chibion-carry-v1'];
  let store;
  try { store = root.localStorage; store.getItem(KEYS[0]); } catch (e) { return; }
  const put = (data) => { try { Object.keys(data || {}).forEach((k) => { if (KEYS.includes(k)) store.setItem(k, data[k]); }); } catch (e) { /* full or blocked */ } };
  // level and affection as one number, as api/backup.js compares them; -1 = no readable progress
  const score = (data) => { try { const p = JSON.parse(data[KEYS[0]]); return p && p.format === 'chibion-progress' ? (Number(p.level) || 1) * 1000 + (Number(p.affection) || 0) : -1; } catch (e) { return -1; } };

  // Blocking, and only when there is no progress here (a first visit, or after the clean-up): the game reads it on the next lines.
  if (store.getItem(KEYS[0]) === null) {
    try {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', URL_, false); xhr.send();
      if (xhr.status === 200) put(JSON.parse(xhr.responseText).data);
    } catch (e) { /* offline: start fresh, the backup is kept (the server refuses to replace it with less) */ }
  }

  let sent = '';
  function snapshot() {
    const data = {};
    KEYS.forEach((k) => { const v = store.getItem(k); if (v !== null) data[k] = v; });
    return data;
  }
  function backUp(leaving) {
    const data = snapshot();
    // savedAt changes on every save: it alone is no reason to send again
    const mark = JSON.stringify(data).replace(/\\"savedAt\\":\\"[^"\\]*\\",?/, '');
    if (data[KEYS[0]] === undefined || mark === sent) return Promise.resolve();
    sent = mark;
    const body = JSON.stringify({ data });
    if (leaving && navigator.sendBeacon && navigator.sendBeacon(URL_, new Blob([body], { type: 'application/json' }))) return Promise.resolve();
    return fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true })
      .then((r) => { if (!r.ok) { sent = ''; return null; } return r.json(); })
      .then((j) => { if (j && j.kept) put(j.kept); })   // the page takes the earned level over at its next save
      .catch(() => { sent = ''; });
  }
  // Added on load, so that on leaving these run after the pages' own save on the same events
  root.addEventListener('load', () => {
    root.addEventListener('pagehide', () => backUp(true));
    document.addEventListener('visibilitychange', () => { if (document.hidden) backUp(true); });
    setTimeout(backUp, 3000);
    setInterval(() => { if (!document.hidden) backUp(); }, 20000);
  });
  // For carrying records to another address: snapshot() there, take() here. take() never replaces a longer history with a shorter one.
  function take(data) {
    if (!data || typeof data !== 'object') return false;
    const here = snapshot(), further = score(data) > score(here);
    KEYS.forEach((k) => { if (typeof data[k] === 'string' && (further || here[k] === undefined)) put({ [k]: data[k] }); });
    return further;
  }
  root.ChibiBackup = { backUp, snapshot, take, KEYS };
})(window);
