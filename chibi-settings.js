// Language and volume, shared by index.html and pang.html (user request 2026-12-24: the sound button opens a popup with
// six languages and a 0-100 volume dial; 0 is silent). Load it in <head>, before any script that makes sound or text.
//
// Text: the app's Korean strings stay in the code as they are. Pages in another language load i18n/<lang>.js, and an observer
// swaps every Korean text node and title/aria-label/placeholder/alt as it appears. New Korean text therefore needs a line in
// each i18n file, or it stays Korean (ChibiSettings.missing lists what was seen without a translation).
// Text the visitor typed (names) must sit inside translate="no".
//
// Sound: everything goes through output(ctx), one Web Audio gain per context. iPhones ignore volume on <audio> elements,
// but not a gain node.
(function (root) {
  'use strict';
  const doc = root.document;
  const TEST = new URLSearchParams(root.location.search).get('test') === '1';
  const PREFIX = TEST ? 'test:' : ''; // same rule as walk.html: test mode never touches real settings
  const KEY = PREFIX + 'chibion-settings-v1';
  const LANGUAGES = [
    { id: 'ko', name: '한국어', html: 'ko' }, { id: 'en', name: 'English', html: 'en' }, { id: 'zh', name: '简体中文', html: 'zh-CN' },
    { id: 'zh-Hant', name: '繁體中文', html: 'zh-Hant' }, { id: 'ja', name: '日本語', html: 'ja' }, { id: 'vi', name: 'Tiếng Việt', html: 'vi' }
  ];
  const DEFAULT_VOLUME = 70; // plays at the loudness the app had before the dial, so there is room above it
  const HANGUL = /[가-힣]/;
  const src = (doc.currentScript && doc.currentScript.src) || root.location.href;

  const read = (k) => { try { return root.localStorage.getItem(k); } catch (e) { return null; } };
  const write = (k, v) => { try { root.localStorage.setItem(k, v); } catch (e) { /* private mode: lasts this visit */ } };
  const isLang = (id) => LANGUAGES.some((l) => l.id === id);
  const clampVolume = (v) => Math.max(0, Math.min(100, Math.round(Number(v))));
  const state = { lang: 'ko', volume: DEFAULT_VOLUME, lastVolume: DEFAULT_VOLUME, vibration: true };
  // First visit: open in the phone's language, English when it is not one of the six (user 12-24; before, everyone got Korean).
  // Taiwan, Hong Kong and Macau phones get Traditional Chinese, any other Chinese gets Simplified. walk.html: slwMore.start in i18n/walk.js.
  function phoneLang() {
    const tag = String(root.navigator.language || 'ko').toLowerCase().replace(/_/g, '-');
    const id = /^zh\b(?!.*-hans).*-(hant|tw|hk|mo)\b/.test(tag) ? 'zh-Hant' : tag.split('-')[0];
    return isLang(id) ? id : 'en';
  }
  function load() {
    let saved = null;
    try { saved = JSON.parse(read(KEY) || 'null'); } catch (e) { saved = null; }
    const known = !!saved && isLang(saved.lang);
    if (!known) state.lang = phoneLang();
    if (saved && typeof saved === 'object') {
      if (isLang(saved.lang)) state.lang = saved.lang;
      if (Number.isFinite(saved.volume)) state.volume = clampVolume(saved.volume);
      if (Number.isFinite(saved.lastVolume) && saved.lastVolume > 0) state.lastVolume = clampVolume(saved.lastVolume);
      state.vibration = saved.vibration !== false; // saves from before 12-27 have no such field: on
    }
    // The walk has its own language and sound switches. The latest choice wins on both pages.
    const wl = read(PREFIX + 'slw.lang'), ws = read(PREFIX + 'slw.sound');
    // Until 12-26 the walk had no Vietnamese (nor Russian) and was given English: such a note is not a choice (settings without walk6).
    // Russian was replaced by Traditional Chinese (user 12-28): a saved 'ru' is unknown now, so it opens like a first visit and keeps the volume.
    const handedEnglish = !!saved && !saved.walk6 && wl === 'en' && (!known || state.lang === 'vi');
    if (isLang(wl) && wl !== state.lang && !handedEnglish) state.lang = wl;
    if (ws === 'off' && state.volume > 0) { state.lastVolume = state.volume; state.volume = 0; }
    if (ws === 'on' && state.volume === 0) state.volume = state.lastVolume;
    if (!known || handedEnglish) save(); // the walk detects on its own but ignores English, so hand it the same language
  }
  function save() {
    write(KEY, JSON.stringify({ ...state, walk6: true }));
    write(PREFIX + 'slw.lang', state.lang);
    write(PREFIX + 'slw.sound', state.volume > 0 ? 'on' : 'off');
  }

  // ---------- sound ----------
  // 0 = silent, 1 = just audible, 70 = 1.0, 100 = about 1.8. walk.html carries a copy of this curve.
  const gainOf = (v) => (v <= 0 ? 0 : 0.02 + 0.98 * Math.pow((v - 1) / 69, 1.6));
  const outputs = new Map();
  function softClip() { // straight up to 0.7, then bends, so loud overlapping hits do not crackle above volume 70
    const n = 2049, c = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const y = ((i / (n - 1)) * 2 - 1) * 4, a = Math.abs(y);
      c[i] = a < 0.7 ? y : Math.sign(y) * (0.7 + 0.3 * Math.tanh((a - 0.7) / 0.3));
    }
    return c;
  }
  function output(ctx) {
    let out = outputs.get(ctx);
    if (!out) {
      out = ctx.createGain(); out.gain.value = gainOf(state.volume) / 4;
      const shaper = ctx.createWaveShaper(); shaper.curve = softClip();
      out.connect(shaper); shaper.connect(ctx.destination);
      outputs.set(ctx, out);
    }
    return out;
  }
  // iPhones hold a page's sound until a finger is lifted, and stop it ("interrupted") for a call, Siri or a locked screen. The next tap
  // starts it again. Old: only "suspended" was handled, so the page stayed silent after a call until it was loaded again.
  const wakeSound = () => outputs.forEach((out, ctx) => {
    if (ctx.state !== 'running' && ctx.state !== 'closed' && !doc.hidden) ctx.resume().catch(() => {});
  });
  ['touchend', 'pointerup', 'click', 'keydown', 'visibilitychange'].forEach((type) => doc.addEventListener(type, wakeSound, { capture: true, passive: true }));
  function setVolume(v, { keep = true } = {}) {
    state.volume = clampVolume(v);
    if (state.volume > 0) state.lastVolume = state.volume;
    outputs.forEach((out, ctx) => {
      if (ctx.state === 'closed') { outputs.delete(ctx); return; }
      out.gain.setTargetAtTime(gainOf(state.volume) / 4, ctx.currentTime, 0.015);
    });
    if (keep) save();
    changed();
  }

  // The one on/off for vibration, shared by every game, Pang and the touch modes (user 12-27; Pang kept its own and forgot it on leaving).
  function setVibration(on) { state.vibration = !!on; save(); changed(); }
  // The games' sound button: silent, or back to the volume set on the dial. No second mute exists beside the dial.
  function toggleSound() { setVolume(state.volume > 0 ? 0 : state.lastVolume); }

  // ---------- text ----------
  const tables = {}, loading = {}, missing = new Set();
  const squash = (s) => s.replace(/\s+/g, ' ').trim();
  const NUMBER = '([+\\-−]?[\\d.,]+)';
  function addLanguage(id, table) {
    const exact = new Map(), patterns = [];
    Object.keys(table).forEach((key) => {
      if (!/\{\d\}/.test(key)) { exact.set(key, table[key]); return; }
      const parts = key.split(/\{\d\}/);
      let re = '';
      parts.forEach((part, i) => {
        re += part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (i === parts.length - 1) return;
        // A value next to a counter or "Lv." must be a number, or short patterns such as "{0}점" would match any sentence
        const numeric = /^ ?(점|칩|장|회|초|승|무|패|위|라운드|콤보|연승|연속|판|쌍|벌|종|개|m|km|%|\/)/.test(parts[i + 1]) || /(Lv\.|\+)$/.test(part);
        re += numeric ? NUMBER : '(.*?)';
      });
      patterns.push({ re: new RegExp('^' + re + '$'), to: table[key], weight: parts.join('').length });
    });
    patterns.sort((a, b) => b.weight - a.weight);
    tables[id] = { exact, patterns, cache: new Map() };
  }
  function lookup(tb, s) {
    if (tb.exact.has(s)) return tb.exact.get(s);
    for (const p of tb.patterns) {
      const m = p.re.exec(s);
      if (m) return p.to.replace(/\{(\d)(!?)\}/g, (_, i, raw) => (raw ? m[+i + 1] : inner(tb, m[+i + 1] || '')));
    }
    if (s.startsWith('· ')) { const rest = lookup(tb, s.slice(2)); return rest === null ? null : '· ' + rest; }
    if (s.includes(' · ')) { // joined messages: "플레이어 승리! (+145점) · 베팅 적중 +100"
      const bits = s.split(' · ').map((b) => (HANGUL.test(b) ? lookup(tb, b) : b));
      if (!bits.includes(null)) return bits.join(' · ');
    }
    if (/\S·\S/.test(s)) { const bits = s.split('·').map((b) => (HANGUL.test(b) ? lookup(tb, b) : b)); if (!bits.includes(null)) return bits.join('·'); } // "안경·마스크"
    const lead = /^([^\p{L}\p{N}]*(?:Lv\.\d+ )?)(.+)$/u.exec(s); // a heading with an icon or level in front: "🎎 Lv.10 전통·시즌"
    if (lead && lead[1]) { const rest = lookup(tb, lead[2]); return rest === null ? null : lead[1] + rest; }
    return null;
  }
  function inner(tb, value) {
    if (!HANGUL.test(value)) return value;
    const s = value.trim(), t = lookup(tb, s);
    if (t === null) missing.add(s);
    return t === null ? value : value.replace(s, () => t);
  }
  function t(text) {
    const tb = tables[state.lang];
    if (state.lang === 'ko' || !tb || typeof text !== 'string' || !HANGUL.test(text)) return text;
    let out = tb.cache.get(text);
    if (out === undefined) {
      const key = squash(text), hit = lookup(tb, key);
      if (hit === null) { missing.add(key); out = text; }
      else out = /^\s/.test(text) || /\s$/.test(text) ? text.match(/^\s*/)[0] + hit + text.match(/\s*$/)[0] : hit;
      if (tb.cache.size > 3000) tb.cache.clear();
      tb.cache.set(text, out);
    }
    return out;
  }

  // A message of several sentences (speech bubble, notice): in Korean every sentence is a piece of its own, so one that does not fit
  // starts on a new line instead of breaking in the middle, and an emoji stays with the word before it. textContent is the plain message.
  // Other languages get the plain text, which the observer below translates. An element with data-say is done by itself. Style: type.css.
  const said = new Map();
  const EMOJI_ONLY = /^[^\p{L}\p{N}]*\p{Extended_Pictographic}[^\p{L}\p{N}]*$/u;
  function say(el, text) {
    said.forEach((_, old) => { if (!old.isConnected) said.delete(old); });
    said.set(el, text);
    if (state.lang !== 'ko' || !HANGUL.test(text)) { el.textContent = text; return; }
    const words = String(text).split(/(\s+)/), parts = [[]];
    words.forEach((w, i) => {
      parts[parts.length - 1].push(w);
      const next = words[i + 2] || '', rest = words.slice(i + 2).join('').length, here = parts[parts.length - 1].join('').length;
      const sentence = /[.!?…~]['")\]]*$/.test(w) || (EMOJI_ONLY.test(w) && i > 0 && /\S/.test(words.slice(0, i).join('')));
      const joint = w === '·' && here >= 9 && rest >= 8;
      if (i % 2 === 0 && next && !EMOJI_ONLY.test(next) && (sentence || joint)) { parts.push([]); }
    });
    el.replaceChildren(...parts.flatMap((p) => {
      const out = [], box = doc.createElement('span'); box.className = 'say-s';
      if (/^\s+$/.test(p[0] || '')) out.push(doc.createTextNode(p.shift())); // the gap between two sentences, or a line break in the text
      if (p.length > 2 && EMOJI_ONLY.test(p[p.length - 1]) && !/\n/.test(p[p.length - 2])) {
        const end = doc.createElement('span'); end.className = 'say-w'; end.textContent = p.splice(-3).join('');
        box.append(p.join(''), end);
      } else box.textContent = p.join('');
      return [...out, box];
    }));
  }
  const sayAll = () => {
    if (state.lang === 'ko') doc.querySelectorAll('[data-say]').forEach((el) => { if (!said.has(el)) said.set(el, squash(el.textContent)); });
    [...said].forEach(([el, text]) => say(el, text));
  };

  const ATTRS = ['title', 'aria-label', 'placeholder', 'alt'];
  const nodes = new WeakMap(), attrs = new WeakMap(); // what the code wrote (src) and what is shown instead (out)
  const skip = (el) => !el || /^(SCRIPT|STYLE|TEXTAREA|NOSCRIPT)$/.test(el.nodeName) || !!(el.closest && el.closest('[translate="no"]'));
  function doText(node) {
    const now = node.nodeValue, rec = nodes.get(node);
    const source = rec && rec.out === now ? rec.src : now;
    if (!HANGUL.test(source) || skip(node.parentElement)) return;
    const out = t(source);
    if (out !== source || rec) nodes.set(node, { src: source, out });
    if (out !== now) node.nodeValue = out;
  }
  function doAttr(el, name) {
    const now = el.getAttribute(name);
    if (now === null) return;
    let recs = attrs.get(el);
    const rec = recs && recs[name], source = rec && rec.out === now ? rec.src : now;
    if (!HANGUL.test(source) || skip(el)) return;
    const out = t(source);
    if (out !== source || rec) { if (!recs) attrs.set(el, recs = {}); recs[name] = { src: source, out }; }
    if (out !== now) el.setAttribute(name, out);
  }
  function doTree(node) {
    if (node.nodeType === 3) { doText(node); return; }
    if (node.nodeType !== 1 && node.nodeType !== 9) return;
    if (node.nodeType === 1) ATTRS.forEach((a) => doAttr(node, a));
    const walker = doc.createTreeWalker(node, 5); // elements and text
    while (walker.nextNode()) {
      const n = walker.currentNode;
      if (n.nodeType === 3) doText(n); else ATTRS.forEach((a) => doAttr(n, a));
    }
  }
  let observer = null;
  function watch() {
    if (observer) return;
    observer = new MutationObserver((list) => list.forEach((m) => {
      if (m.type === 'characterData') doText(m.target);
      else if (m.type === 'attributes') doAttr(m.target, m.attributeName);
      else m.addedNodes.forEach(doTree);
    }));
    observer.observe(doc.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  function applyText() {
    doc.documentElement.lang = LANGUAGES.find((l) => l.id === state.lang).html;
    if (state.lang !== 'ko') watch(); // a Korean-only visit costs nothing
    if (observer) doTree(doc);
  }
  const fileOf = (id) => new URL('i18n/' + id + '.js', src).href;
  function loadLanguage(id) {
    if (id === 'ko' || tables[id]) return Promise.resolve();
    if (!loading[id]) {
      loading[id] = new Promise((ok, fail) => {
        const s = doc.createElement('script');
        s.src = fileOf(id); s.onload = () => (tables[id] ? ok() : fail(new Error('empty'))); s.onerror = () => { s.remove(); fail(new Error('load')); };
        doc.head.appendChild(s);
      }).finally(() => { delete loading[id]; });
    }
    return loading[id];
  }
  let wanted = null;
  function setLanguage(id) {
    if (!isLang(id)) return Promise.reject(new Error('language'));
    wanted = id;
    return loadLanguage(id).then(() => {
      if (wanted !== id) return; // another language was tapped while this one was loading
      state.lang = id; save();
      if (id !== 'ko') relay(); // whole messages first: the translations are of messages, not of their sentences
      applyText(); changed();
    });
  }

  const listeners = [];
  let spoke = null; // the language the messages on the screen were laid out for
  const relay = () => { if (spoke !== null && spoke !== state.lang) { spoke = state.lang; sayAll(); } };
  const changed = () => { relay(); listeners.forEach((fn) => fn(state)); };
  doc.addEventListener('DOMContentLoaded', () => { spoke = state.lang; if (state.lang === 'ko') sayAll(); });

  load();
  doc.documentElement.lang = LANGUAGES.find((l) => l.id === state.lang).html;
  root.ChibiSettings = {
    LANGUAGES, DEFAULT_VOLUME, missing, addLanguage, setLanguage, setVolume, toggleSound, setVibration, output, gainOf, t, say,
    get lang() { return state.lang; }, get volume() { return state.volume; }, get lastVolume() { return state.lastVolume; },
    get vibration() { return state.vibration; },
    onChange(fn) { listeners.push(fn); fn(state); }
  };
  if (state.lang !== 'ko') {
    // Blocking on purpose: the page never flashes Korean first
    doc.write('<script src="' + fileOf(state.lang) + '"><\/script>');
    watch();
    doc.addEventListener('DOMContentLoaded', () => {
      if (tables[state.lang]) applyText();
      else loadLanguage(state.lang).then(applyText, () => { state.lang = 'ko'; doc.documentElement.lang = 'ko'; changed(); });
    });
  }
  // Browser back can bring the page back alive after the walk or Pang changed something
  root.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    const before = state.lang; load();
    const lang = state.lang; state.lang = before;
    setVolume(state.volume, { keep: false });
    if (lang !== before) setLanguage(lang).catch(() => {});
  });
})(window);
