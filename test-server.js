// The test address is always test mode (Lv.99, records neither read nor written), also when opened without ?test=1 (user 12-26).
// First script in <head>: it completes the address before backup.js and the pages read it. ?test=0 opens the test address like a player.
(function () {
  'use strict';
  if (location.hostname !== 'chibion-test.vercel.app') return;
  const query = new URLSearchParams(location.search);
  if (query.has('test')) return;
  query.set('test', '1');
  history.replaceState(history.state, '', location.pathname + '?' + query + location.hash);
})();
