// Joins two sets of a player's records into one without losing anything (user 12-28: records follow the player to another phone or
// browser). Used by the server (api/carry.js) and by the pages (record-carry.js), so both sides always agree.
// Rules: the further level with its affection, the best scores, every unlock, stamp, snack and 도감 place of both sides. The look
// (outfit, colours, badge name, background) can only be one of the two: the caller says which, otherwise the further record's.
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(() => require('./level-plan.js').LevelPlan);
  else root.RecordMerge = make(() => root.LevelPlan);
})(typeof window === 'undefined' ? null : window, function (levelPlan) {
  'use strict';
  const PROGRESS = 'chibion-progress-v1', PANG = 'chibion_pang_best_v2', RANK = 'chibion-rank-v1', WALK = ['slw.stamps', 'slw.errands', 'slw.visited'];
  // Language, volume and vibration stay with the device on purpose: a new phone already speaks its owner's language.
  const KEYS = [PROGRESS, PANG, RANK, ...WALK];
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), obj = (v) => (isObj(v) ? v : {});
  const num = (v, max) => Math.max(0, Math.min(max, Number(v) || 0)), int = (v, max) => Math.floor(num(v, max));
  const parse = (text) => { try { return JSON.parse(text); } catch (e) { return null; } };
  function progressOf(data) { const p = parse(obj(data)[PROGRESS]); return isObj(p) && p.format === 'chibion-progress' && p.version === 1 ? p : null; }
  const level = (p) => Math.max(1, int(p.level, 9999));
  const far = (p) => level(p) * 100 + num(p.affection, 99.999);
  const clean = (data) => Object.fromEntries(KEYS.filter((k) => typeof obj(data)[k] === 'string').map((k) => [k, data[k]]));

  // every key of both; pick() decides where both have one
  function union(a, b, pick) {
    const out = { ...obj(a) };
    Object.entries(obj(b)).forEach(([k, v]) => { out[k] = Object.prototype.hasOwnProperty.call(out, k) ? pick(out[k], v) : v; });
    return out;
  }
  const earlier = (x, y) => (typeof y !== 'string' ? x : typeof x !== 'string' || y < x ? y : x);
  // a stamp or a place without a day is worth less than one with a day
  const firstDay = (x, y) => (!x ? y : !y ? x : earlier(x, y));

  // Attendance: { 'YYYY-MM': days of that month as bits }. Bad entries are dropped; the same day on both sides counts once.
  function attend(a, b) {
    const out = {};
    [a, b].forEach((m) => Object.entries(obj(m)).forEach(([k, v]) => { if (/^20\d\d-(0[1-9]|1[0-2])$/.test(k) && Number.isInteger(v) && v > 0 && v < 2 ** 31) out[k] = out[k] | v; }));
    return out;
  }
  const attendDays = (m) => Object.values(attend(m)).reduce((n, v) => { for (; v; v &= v - 1) n++; return n; }, 0);

  function mergeProgress(a, b, look) {
    if (!a || !b) return a || b;
    const P = levelPlan(), top = far(b) > far(a) ? b : a, side = look === 'a' ? a : look === 'b' ? b : top, other = side === a ? b : a;
    const sa = obj(a.snacks), sb = obj(b.snacks), fa = obj(sa.fortune), fb = obj(sb.fortune), kept = P.keptOf(a);
    Object.entries(P.keptOf(b)).forEach(([k, v]) => { kept[k] = kept[k] === true || v === true; });
    return {
      ...other, ...side,                                    // fields this version does not know are kept as well
      savedAt: String(a.savedAt || '') > String(b.savedAt || '') ? a.savedAt : b.savedAt,
      level: level(top), affection: num(top.affection, 99.999),
      unlockPlan: P.VERSION, legacyLevel: Math.max(P.legacyOf(a), P.legacyOf(b)), keptOpen: kept,
      luckyPopBest: Math.max(int(a.luckyPopBest, 1e9), int(b.luckyPopBest, 1e9)),
      storeStamps: union(a.storeStamps, b.storeStamps, firstDay),
      book: union(a.book, b.book, firstDay),
      attend: attend(a.attend, b.attend),
      snacks: { ...sb, ...sa, tasted: union(sa.tasted, sb.tasted, (x, y) => Math.max(int(x, 1e6), int(y, 1e6))), fortune: (String(fb.day || '') > String(fa.day || '') ? sb.fortune : sa.fortune) || null },
      worldsSeen: a.worldsSeen === true || b.worldsSeen === true
    };
  }
  function rankOf(data) { const r = parse(obj(data)[RANK]); return isObj(r) && /^[a-z0-9]{16,40}$/.test(r.device || '') ? { device: r.device, name: typeof r.name === 'string' ? r.name.slice(0, 40) : '' } : null; }

  // a = the records under the code, b = this device's. The ranking identity is always a's: one player, one line on every board.
  function merge(a, b, look) {
    a = clean(a); b = clean(b);
    const out = { ...b, ...a }, p = mergeProgress(progressOf(a), progressOf(b), look), ra = rankOf(a), rb = rankOf(b);
    if (p) out[PROGRESS] = JSON.stringify(p); else delete out[PROGRESS];
    const pang = Math.max(int(a[PANG], 1e12), int(b[PANG], 1e12)); if (pang) out[PANG] = String(pang); else delete out[PANG];
    if (ra || rb) out[RANK] = JSON.stringify({ device: (ra || rb).device, name: look === 'b' ? (rb && rb.name) || (ra && ra.name) || '' : (ra && ra.name) || (rb && rb.name) || '' }); else delete out[RANK];
    WALK.forEach((k) => { if (a[k] !== undefined && b[k] !== undefined) out[k] = b[k].length > a[k].length ? b[k] : a[k]; }); // the old walk's lists, only ever grew
    return out;
  }

  // The same text for the same records: key order and the time of saving do not count
  const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : isObj(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
  function mark(data) {
    data = clean(data); const p = progressOf(data);
    if (p) { const { savedAt, ...rest } = p; data[PROGRESS] = rest; }
    if (data[RANK]) data[RANK] = parse(data[RANK]);
    return JSON.stringify(sorted(data));
  }
  function summary(data) {
    const p = progressOf(data); if (!p) return null;
    return { level: level(p), stamps: Object.values(obj(p.storeStamps)).filter(Boolean).length, book: Object.keys(obj(p.book)).length, savedAt: typeof p.savedAt === 'string' ? p.savedAt.slice(0, 10) : '' };
  }

  // Recovery code: 11 random letters and one check letter (55 bits). No 0/O or 1/I. The check letter catches a mistyped letter on the
  // phone itself, so a typing mistake does not use up one of the server's tries.
  const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const checkLetter = (s) => ABC[[...s].reduce((n, c, i) => n + ABC.indexOf(c) * (2 * i + 1), 7) % 32];
  const tidy = (text) => String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const validCode = (code) => typeof code === 'string' && code.length === 12 && [...code].every((c) => ABC.includes(c)) && checkLetter(code.slice(0, 11)) === code[11];
  const makeCode = (bytes) => { const s = Array.from(bytes).slice(0, 11).map((n) => ABC[n % 32]).join(''); return s + checkLetter(s); };
  const showCode = (code) => tidy(code).slice(0, 12).replace(/(.{4})(?=.)/g, '$1-');
  return { attend, attendDays, KEYS, PROGRESS, RANK, clean, merge, mark, summary, progressOf, rankOf, tidy, validCode, makeCode, showCode };
});
