#!/usr/bin/env node
// Every Korean text in the code must have a translation in all i18n files (user 12-26: "전부 다 꼼꼼히 확인해서 번역 다 먹여줘").
// Reads the source instead of the screen, so texts that show up rarely (errors, game endings) are covered too. ~3 s, no browser.
// Joined texts ('a' + n + 'b', `a ${n} b`, x ? 'a' : 'b') are tried as they would appear, with a number and a word for each value.
// Usage: node tests/translation-check.js   (exit 1 when a text is missing)
const fs = require('fs'), path = require('path'), vm = require('vm');
const acorn = require('acorn'), walk = require('acorn-walk');
const ROOT = path.resolve(__dirname, '..'), LANGS = ['en', 'zh', 'zh-Hant', 'ja', 'vi'], HANGUL = /[가-힣]/, HOLE = '\u0001';
const PAGES = ['index.html', 'pang.html', 'qr.html'], GAMES = 'src/games/chibieonRussianBlackjack';
// Never translated: text painted on props, costumes and signs, the default name on the badge, the language names, fonts to load
const KEEP = new Set(['행운', '한국어', '태권도', '부산']);
const KEEP_IN = [/fillText\('치비언/, /badgeName \|\| '치비언'/, /'GKL 신입사원'/, /fonts\.load\(/, /서울드래곤시티점 {3}Jackpot/, /new Error\(/, /console\.\w+\(/];

function settings() { // chibi-settings.js without a page
  const w = { document: { documentElement: {}, addEventListener() {}, createTreeWalker: () => ({ nextNode: () => false }) }, location: { search: '', href: 'http://localhost/' },
    navigator: { language: 'ko' }, localStorage: { getItem: () => null, setItem() {} }, addEventListener() {}, URLSearchParams, URL, MutationObserver: class { observe() {} } };
  w.window = w; vm.createContext(w);
  w.document.createElement = () => ({});
  w.document.head = { appendChild(s) { vm.runInContext(fs.readFileSync(path.join(ROOT, new URL(s.src).pathname), 'utf8'), w); s.onload(); } };
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'chibi-settings.js'), 'utf8'), w);
  return w.ChibiSettings;
}
const cap = (list) => [...new Set(list)].slice(0, 64);
function forms(n) { // every way an expression can read; HOLE for a value only known at run time
  if (n.type === 'Literal') return typeof n.value === 'string' ? [n.value] : [HOLE];
  if (n.type === 'TemplateLiteral') return n.quasis.reduce((out, q, i) => { const text = q.value.cooked, vals = i < n.expressions.length ? forms(n.expressions[i]) : ['']; return cap(out.flatMap((a) => vals.map((v) => a + text + v))); }, ['']);
  if (n.type === 'BinaryExpression' && n.operator === '+') { const l = forms(n.left), r = forms(n.right); return cap(l.flatMap((a) => r.map((b) => a + b))); }
  if (n.type === 'ConditionalExpression') return cap([...forms(n.consequent), ...forms(n.alternate)]);
  if (n.type === 'LogicalExpression') return cap([...(n.operator === '&&' ? [] : forms(n.left)), ...forms(n.right)]);
  return [HOLE];
}
const joined = (n) => n.type === 'TemplateLiteral' || (n.type === 'BinaryExpression' && n.operator === '+');
function texts() {
  const out = [];
  const html = (src, add) => { // visible text and the attributes chibi-settings.js handles
    src.split(/<[^>]*>/).forEach((t) => HANGUL.test(t) && add(t));
    for (const m of src.matchAll(/(?:title|aria-label|placeholder|alt)="([^"]*[가-힣][^"]*)"/g)) add(m[1]);
  };
  const files = fs.readdirSync(ROOT).filter((f) => f.endsWith('.js') && f !== 'chibi-settings.js').concat(PAGES, fs.readdirSync(path.join(ROOT, GAMES)).map((f) => `${GAMES}/${f}`));
  files.forEach((file) => {
    const src = fs.readFileSync(path.join(ROOT, file), 'utf8'), scripts = [];
    if (file.endsWith('.html')) {
      for (const m of src.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) scripts.push([m[1], src.slice(0, m.index).split('\n').length - 1]);
      html(src.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, ''), (t) => out.push({ file, line: 0, t }));
    } else scripts.push([src, 0]);
    scripts.forEach(([code, first]) => {
      const lines = code.split('\n'), inside = new Set();
      walk.fullAncestor(acorn.parse(code, { ecmaVersion: 'latest', locations: true }), (n, _, up) => {
        if (!joined(n) && !(n.type === 'Literal' && typeof n.value === 'string')) return;
        const chain = up.slice(0, -1).reverse(); // a part of a joined text is checked with the whole
        for (const p of chain) { if (joined(p)) return; if (!/^(ConditionalExpression|LogicalExpression)$/.test(p.type)) break; }
        const list = forms(n).filter((t) => HANGUL.test(t) && !/#ifdef|gl_FragColor|vec3 /.test(t)), at = lines.slice(n.loc.start.line - 1, n.loc.end.line).join('\n').slice(Math.max(0, n.loc.start.column - 40), n.loc.start.column + 60);
        if (!list.length || KEEP_IN.some((re) => re.test(at))) return;
        const add = (t) => out.push({ file, line: n.loc.start.line + first, t });
        list.forEach((t) => (/<\/?\w/.test(t) ? html(t, add) : add(t)));
      });
    });
  });
  return out.map((x) => ({ ...x, t: x.t.replace(/\s+/g, ' ').trim() })).filter((x) => HANGUL.test(x.t) && !KEEP.has(x.t));
}
(async () => {
  const all = texts(), missing = new Map();
  for (const lang of LANGS) {
    const S = settings(); await S.setLanguage(lang);
    const ok = (t) => { // with several values, a number in one place and a word in the other
      const holes = t.split(HOLE).length - 1;
      for (let k = 0; k < 1 << Math.min(holes, 6); k++) { let i = 0; if (!HANGUL.test(S.t(t.replace(/\u0001/g, () => ((k >> i++) & 1 ? 'Xx' : '7'))))) return true; }
      return false;
    };
    all.forEach((x) => { if (!ok(x.t)) { const key = `${x.file}:${x.line}  ${x.t.replace(/\u0001/g, '{}')}`; missing.set(key, [...(missing.get(key) || []), lang]); } });
  }
  // walk.html is a built file: Traditional Chinese and Vietnamese come from i18n/walk.js, which must know every text the English part has
  const built = fs.readFileSync(path.join(ROOT, 'walk.html'), 'utf8'), w = {}; w.window = w; vm.createContext(w); vm.runInContext(fs.readFileSync(path.join(ROOT, 'i18n/walk.js'), 'utf8'), w);
  const more = w.slwMore, lost = (what) => missing.set(`walk.html  ${what}`, ['zh-Hant', 'vi']);
  ['src="i18n/walk.js"', 'slwMore.start(', 'html:lang(zh-Hant)', '...slwMore.names', '...slwMore.ui', '...slwMore.room(', '...slwMore.stop(', 'slwMore.errands('].forEach((x) => { if (!built.includes(x)) lost(`no longer uses ${x}`); });
  [...built.match(/en:\{menu:.*?\},ja:/)[0].matchAll(/[{,](\w+):"/g)].forEach(([, k]) => ['zh-Hant', 'vi'].forEach((l) => { if (!more.ui[l][k]) lost(`${l} ${k}`); }));
  [...built.matchAll(/\{id:"(\w+)",name_ko:/g)].forEach(([, id]) => { if (!more.room(id)['zh-Hant'] || !more.room(id).vi) lost(`room ${id}`); });
  [...built.matchAll(/title_en:"([^"]+)"/g)].forEach(([, x]) => { if ((more.stop(x)['zh-Hant'] || []).length !== 2 || (more.stop(x).vi || []).length !== 2) lost(`stop ${x}`); });
  // The pedestal is English in every language, Korean included (user 12-26)
  const plate = (/const PEDESTAL_NAME = '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')) || [])[1];
  if (!plate || HANGUL.test(plate) || !fs.readFileSync(path.join(ROOT, 'stages.js'), 'utf8').includes('fillText(PEDESTAL_NAME')) missing.set('pedestal nameplate is not English', LANGS);
  missing.forEach((langs, key) => console.log(`❌ ${key}  [${langs.length === LANGS.length ? 'all' : langs}]`));
  console.log(missing.size ? `${missing.size} Korean texts without a translation: add them to i18n/*.js` : `✅ ${all.length} Korean texts, all translated into ${LANGS.length} languages`);
  process.exit(missing.size ? 1 : 0);
})();
