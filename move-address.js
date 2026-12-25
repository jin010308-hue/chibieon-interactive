// The address was misspelled (chibieon) until 12-26. Records live in the browser per address, so the old addresses send their visitors
// to the new one together with their records. Loaded in <head> right after backup.js, before a game script reads or saves anything.
// The records travel after '#', which browsers never send to a server. (An iframe or a shared cookie cannot do this: browsers keep
// storage inside a foreign frame apart, and vercel.app is a public suffix.)
(function (root) {
  'use strict';
  // the second one held a separate copy from 12-11 (same save format) until 12-26
  const OLD = ['chibieon-interactive.vercel.app', 'chibion-interactive.vercel.app'], NEW = 'https://chibion.vercel.app', MARK = 'move=';
  const pack = (data) => {
    let raw = '';
    new TextEncoder().encode(JSON.stringify(data)).forEach((b) => { raw += String.fromCharCode(b); });
    return btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  const unpack = (text) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));

  if (OLD.includes(location.hostname)) {
    let hash = location.hash;
    try {
      // no ChibiBackup = test mode, the QR page or blocked storage: nothing to carry
      const data = root.ChibiBackup ? root.ChibiBackup.snapshot() : {};
      if (Object.keys(data).length) hash = '#' + MARK + pack(data);
    } catch (e) { /* the records stay here; the visitor still arrives */ }
    location.replace(NEW + location.pathname + location.search + hash);
    return;
  }
  if (location.hash.indexOf('#' + MARK) !== 0) return;
  const text = location.hash.slice(MARK.length + 1);
  history.replaceState(history.state, '', location.pathname + location.search);
  // Links made by other sites are ignored. An empty referrer passes: some browsers hide it, and those players would lose their level.
  if (document.referrer && !OLD.some((host) => document.referrer.indexOf('https://' + host + '/') === 0)) return;
  try { if (root.ChibiBackup) root.ChibiBackup.take(unpack(text)); } catch (e) { /* damaged link: keep what is here */ }
})(window);
