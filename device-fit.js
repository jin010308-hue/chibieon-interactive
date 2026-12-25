// One screen for Android and iPhone; this file knows the phone and changes only what must differ (user 12-26: both must work, clean UI).
// Loaded in <head> of index.html and pang.html, before anything draws. Everything iPhone-only hangs on <html class="ios">, so Android
// gets exactly the page it had. The matching styles are in device-fit.css. walk.html is a build of its own and already handles both.
(function (root) {
  'use strict';
  const doc = root.document, html = doc.documentElement, ua = navigator.userAgent || '';
  // iPadOS reports itself as a Mac; touch points tell it apart
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  html.classList.add(ios ? 'ios' : /Android/i.test(ua) ? 'android' : 'desktop');

  if (ios) {
    // Without viewport-fit=cover, iPhones held sideways show empty bars beside the page and Safari 26 a solid bar under it, and every
    // env(safe-area-inset-*) is 0. Not set on Android: Chrome would then draw the page under its own gesture bar.
    const viewport = doc.querySelector('meta[name="viewport"]');
    if (viewport && !/viewport-fit/.test(viewport.content)) viewport.content += ', viewport-fit=cover';
    // Safari shows :active (the pressed candy buttons) only when the page listens for touches
    doc.addEventListener('touchstart', () => {}, { passive: true });
    // The keyboard pushes the page up, and Safari can leave it there after typing: the bottom bar then floats and taps land off target
    doc.addEventListener('focusout', () => setTimeout(() => {
      const el = doc.activeElement;
      if (!el || !/^(INPUT|TEXTAREA)$/.test(el.tagName)) root.scrollTo(root.scrollX, doc.body.scrollHeight > root.innerHeight + 1 ? root.scrollY : 0);
    }, 60));
  }

  // One system tick. iPhones have no navigator.vibrate; toggling a hidden Safari switch ticks on iOS 18 to 26.4, later versions ignore it.
  let label = null;
  function iosTick() {
    try {
      if (!label) {
        const input = doc.createElement('input');
        label = doc.createElement('label');
        label.setAttribute('aria-hidden', 'true'); label.style.display = 'none';
        input.type = 'checkbox'; input.setAttribute('switch', ''); input.tabIndex = -1;
        label.addEventListener('click', (e) => e.stopPropagation()); // page-level click handlers never see it
        label.appendChild(input); doc.body.appendChild(label);
      }
      label.click();
    } catch (e) { /* no haptic */ }
  }

  // Phones, iPhones first, take the graphics away from a page left in the background; it came back as a frozen or empty picture.
  // Keep the player's things and load again, once the page is in view. A second loss within a minute is not retried, so a phone that
  // is out of memory does not reload for ever.
  const LOST_KEY = 'chibion-gl-lost';
  let reloading = false;
  function guardCanvas(canvas, keep, stuck) {
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if (reloading || !canvas.isConnected) return; // a finished game's canvas may lose its place
      let last = 0;
      try { last = Number(sessionStorage.getItem(LOST_KEY)) || 0; } catch (err) { return; } // no storage: a loop could not be noticed
      if (Date.now() - last < 60000) { if (stuck) stuck(); return; }
      reloading = true;
      const again = () => {
        if (doc.hidden) return;
        doc.removeEventListener('visibilitychange', again);
        try { keep(); } catch (err) { /* load again anyway */ }
        sessionStorage.setItem(LOST_KEY, String(Date.now()));
        root.location.reload();
      };
      doc.addEventListener('visibilitychange', again);
      again();
    });
  }

  root.ChibiDevice = { ios, iosTick, guardCanvas, get iosLabel() { return label; } };
})(window);
