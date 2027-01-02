// One nickname per player for all games, and no nickname twice on a server (user 12-28). Test and production are apart (ns).
// Used by api/rank.js and api/carry.js. Vercel does not turn files that start with "_" into an address.
//
// The 2 in the key names: started over with the ranking reset of 12-28 (names, digits and the 15 days).
// rko2:<ns>  hash  nameKey -> device    who holds a name. nameKey() makes "메타몽", "메타 몽" and "메타몽!" the same name.
// rkp2:<ns>  hash  device  -> {name, key, at, salt, pin, past: [{key, name, at}]}
// rkh2:<ns>  hash  nameKey -> time (ms) until which nobody else may take a name its player has left (30 days, user 2027-01-02). The
//      name stays with the player in rko2, also after that, until somebody else takes it: so the prize desk finds a winner who has
//      changed the name since. Old approach: a left name was free at once, and its next owner stood at the prize desk as the winner.
// rkw2:<ns>:<device>  a deleted player may not pick a new name before the 15 days are over, or deleting would be the way round them
//
// The last four digits of the phone number are collected to check prize winners. They are kept as a salted hash and never answered to
// a page: the prize desk types what the winner says and gets yes or no (check). Whoever can open the store itself could still try all
// 10,000 numbers, so this is no secret from the operator. They are not a password either: they open nothing on another device.
const crypto = require('crypto'), { promisify } = require('util');
const { checkName, shownName, nameKey } = require('./_names.js');
const scrypt = promisify(crypto.scrypt);
const DAY = 86400000, HOLD_DAYS = 15, KEEP_DAYS = 30, NOBODY = '익명';

// All checks and writes of a change in one step, so two people who send the same name in the same moment cannot both get it.
// Three arguments per step; the checks come first. Its twin for the tests is in tests/fake-upstash.js: change both together.
const TX = `local own,who,wait,flag,hold=KEYS[1],KEYS[2],KEYS[3],KEYS[4],KEYS[5]
local now,till,src=0,0,''
for i=1,#ARGV,3 do local op,a,b=ARGV[i],ARGV[i+1],ARGV[i+2]
if op=='same' then if (redis.call('HGET',who,a) or '')~=b then return 'busy' end
elseif op=='free' then local x=redis.call('HGET',own,a) if x and x~=b and tonumber(redis.call('HGET',hold,a) or '9e15')>now then return 'taken' end
elseif op=='time' then now,till=tonumber(a),b
elseif op=='from' then src=a
elseif op=='keep' then if redis.call('HGET',own,a)==src then redis.call('HSET',own,a,b) redis.call('HSETNX',hold,a,till) end
elseif op=='calm' then if redis.call('EXISTS',wait)==1 then return 'wait' end
elseif op=='once' then if redis.call('EXISTS',flag)==1 then return 'ok' end redis.call('SET',flag,a)
elseif op=='claim' then redis.call('HSETNX',own,a,b)
elseif op=='own' then redis.call('HSET',own,a,b) redis.call('HDEL',hold,a)
elseif op=='drop' then if redis.call('HGET',own,a)==b then redis.call('HDEL',own,a) redis.call('HDEL',hold,a) end
elseif op=='save' then redis.call('HSET',who,a,b)
elseif op=='gone' then redis.call('HDEL',who,a)
elseif op=='wait' then redis.call('SET',wait,'1','EX',a)
end end return 'ok'`;

module.exports = ({ GAMES, BOARD, NAMES, pipeline }) => {
  const games = Object.keys(GAMES), OWN = (ns) => `rko2:${ns}`, WHO = (ns) => `rkp2:${ns}`, WAIT = (ns, d) => `rkw2:${ns}:${d}`;
  const tx = async (db, ns, device, steps) => (await pipeline(db, [['EVAL', TX, '5', OWN(ns), WHO(ns), WAIT(ns, device), `rkf2:${ns}`, `rkh2:${ns}`,
    ...[['time', Date.now(), Date.now() + KEEP_DAYS * DAY], ...steps].flatMap(([op, a = '', b = '']) => [op, String(a), String(b)])]]))[0];
  const parse = (raw) => { try { return raw ? JSON.parse(raw) : null; } catch (e) { return null; } };
  const pairs = (x) => (Array.isArray(x) ? x : Object.entries(x || {}).flat());

  // The names that were on the boards before this rule belong to their players from the start. One name used by two devices: it goes
  // to the one that uses it in more games, then to the one with the better places. The other keeps every score, shown without a name.
  const ready = new Set();
  async function ensure(db, ns) {
    if (ready.has(ns)) return;
    const [done] = await pipeline(db, [['GET', `rkf2:${ns}`]]);
    if (!done) {
      const all = await pipeline(db, games.flatMap((g) => [['ZREVRANGE', `${BOARD}:${ns}:${g}`, '0', '-1'], ['HGETALL', `${NAMES}:${ns}:${g}`]])), use = new Map();
      games.forEach((g, i) => {
        const names = pairs(all[i * 2 + 1]), of = new Map(); for (let k = 0; k < names.length; k += 2) of.set(names[k], names[k + 1]);
        (all[i * 2] || []).forEach((device, place) => {
          const key = nameKey(of.get(device)); if (!key || key === NOBODY) return;
          const u = use.get(`${key} ${device}`) || { key, device, games: 0, places: 0 }; u.games++; u.places += place; use.set(`${key} ${device}`, u);
        });
      });
      const order = [...use.values()].sort((a, b) => b.games - a.games || a.places - b.places || (a.device < b.device ? -1 : 1));
      await tx(db, ns, '', [['once', new Date().toISOString()], ...order.map((u) => ['claim', u.key, u.device])]);
    }
    ready.add(ns);
  }

  async function read(db, ns, device) {
    const [raw, left, ...old] = await pipeline(db, [['HGET', WHO(ns), device], ['TTL', WAIT(ns, device)], ...games.map((g) => ['HMGET', `${NAMES}:${ns}:${g}`, device])]);
    const p = parse(raw), all = new Map(); // key -> {key, name, at}: every name this device may hold
    old.forEach((x) => { const key = nameKey(x && x[0]); if (key) all.set(key, { key, name: shownName(x[0]), at: Date.now() }); });
    if (p) { (p.past || []).forEach((x) => all.set(x.key, x)); all.set(p.key, { key: p.key, name: p.name, at: Date.now() }); }
    return { raw: raw || '', p, all, keys: [...all.keys()], left: Math.max(0, Number(left)) };
  }
  // The names in `old` that are really this device's, apart from the one in use: what the player leaves behind
  async function behind(db, ns, device, old, but) {
    const keys = old.keys.filter((k) => k !== but), [own] = keys.length ? await pipeline(db, [['HMGET', OWN(ns), ...keys]]) : [[]];
    return keys.filter((k, i) => own[i] === device).map((k) => old.all.get(k));
  }
  const daysLeft = (p) => Math.max(0, Math.ceil((p.at + HOLD_DAYS * DAY - Date.now()) / DAY));
  const mine = (p) => (p ? { name: shownName(p.name), days: daysLeft(p) } : null);
  const hash = async (pin, salt) => (await scrypt(pin, salt, 32)).toString('hex');
  const digits = (pin) => { const t = String(pin === undefined || pin === null ? '' : pin).normalize('NFKC').trim(); return /^[0-9]{4}$/.test(t) ? t : null; };

  // The first registration and every later change. -> { p } or { no: [status, reason, more] }
  async function set(db, ns, device, q) {
    const { name, why } = checkName(q.name), key = nameKey(name), pin = digits(q.pin);
    if (!name) return { no: [400, 'name', { why }] };
    if (!key || key === NOBODY) return { no: [409, 'name', { why: 'taken' }] };
    if (!pin) return { no: [400, 'name', { why: 'pin' }] };
    if (q.agree !== true) return { no: [400, 'name', { why: 'agree' }] };
    const salt = crypto.randomBytes(16).toString('hex'), code = await hash(pin, salt);
    for (let i = 0; i < 3; i++) {
      const old = await read(db, ns, device);
      if (old.p && daysLeft(old.p) > 0) return { no: [409, 'wait', { days: daysLeft(old.p) }] };
      const past = await behind(db, ns, device, old, key), p = { name, key, at: Date.now(), salt, pin: code, past };
      const done = await tx(db, ns, device, [['same', device, old.raw], ['calm'], ['free', key, device],
        ['from', device], ...past.map((x) => ['keep', x.key, device]), ['own', key, device], ['save', device, JSON.stringify(p)]]);
      if (done === 'ok') return { p };
      if (done === 'taken') return { no: [409, 'name', { why: 'taken' }] };
      if (done === 'wait') return { no: [409, 'wait', { days: Math.max(1, Math.ceil(old.left * 1000 / DAY)) }] };
    }
    return { no: [409, 'rate'] };
  }

  // What the board shows: the player's one name; before a player has registered under the new rule, the old name if it is theirs
  async function shown(db, ns, game, ids) {
    if (!ids.length) return [];
    const [who, old] = await pipeline(db, [['HMGET', WHO(ns), ...ids], ['HMGET', `${NAMES}:${ns}:${game}`, ...ids]]);
    const keys = old.map((n) => nameKey(n) || NOBODY), [own] = await pipeline(db, [['HMGET', OWN(ns), ...keys]]);
    return ids.map((id, i) => { const p = parse(who[i]); return p ? shownName(p.name) : own[i] === id ? shownName(old[i]) : NOBODY; });
  }

  // A recovery code makes two devices one player (api/carry.js). The code's name stays and the other one is kept like a name left
  // behind; when the code has none yet, it takes over this device's. Safe to repeat.
  async function move(db, ns, from, to) {
    await ensure(db, ns);
    for (let i = 0; i < 3; i++) {
      const a = await read(db, ns, from), b = await read(db, ns, to), steps = [['same', from, a.raw], ['same', to, b.raw]];
      if (b.p) {
        const past = (await behind(db, ns, from, a)).filter((x) => x.key !== b.p.key);
        steps.push(['from', from], ...past.map((x) => ['keep', x.key, to]), ['save', to, JSON.stringify({ ...b.p, past: [...(b.p.past || []), ...past] })]);
      }
      else if (a.p) {
        const his = await behind(db, ns, from, a, a.p.key), its = await behind(db, ns, to, b, a.p.key);
        steps.push(['from', from], ...his.map((x) => ['keep', x.key, to]), ['from', to], ...its.map((x) => ['keep', x.key, to]),
          ['own', a.p.key, to], ['save', to, JSON.stringify({ ...a.p, past: [...his, ...its] })]);
      } else {
        const [own] = a.keys.length ? await pipeline(db, [['HMGET', OWN(ns), ...a.keys]]) : [[]];
        a.keys.filter((k, n) => own[n] === from).forEach((k) => steps.push(['own', k, to]));
      }
      if (await tx(db, ns, from, [...steps, ['gone', from]]) === 'ok') return;
    }
    throw new Error('busy');
  }

  // The player takes everything back: name, digits and every line on the boards, those from before the resets included
  async function forget(db, ns, device) {
    for (let i = 0; i < 3; i++) {
      const old = await read(db, ns, device), days = old.p ? daysLeft(old.p) : 0;
      const done = await tx(db, ns, device, [['same', device, old.raw], ...old.keys.map((k) => ['drop', k, device]), ['gone', device],
        ...(days ? [['wait', Math.ceil((old.p.at + HOLD_DAYS * DAY - Date.now()) / 1000)]] : [])]);
      if (done !== 'ok') continue;
      await pipeline(db, games.flatMap((g) => [['ZREM', `${BOARD}:${ns}:${g}`, device], ['HDEL', `${NAMES}:${ns}:${g}`, device], ['ZREM', `rk2:${ns}:${g}`, device], ['HDEL', `rkn2:${ns}:${g}`, device], ['ZREM', `rk:${ns}:${g}`, device], ['HDEL', `rkn:${ns}:${g}`, device]]));
      return true;
    }
    return false;
  }

  // The prize desk: do these four digits belong to this nickname? It may be one the player has left (left = when); name is the one on
  // the boards now, before = all names left behind. With the player's places, to compare with the prize list.
  async function check(db, ns, name, pin) {
    const key = nameKey(name), [device] = key ? await pipeline(db, [['HGET', OWN(ns), key]]) : [null];
    if (!device) return { found: false };
    const [raw, ...places] = await pipeline(db, [['HGET', WHO(ns), device], ...games.map((g) => ['ZREVRANK', `${BOARD}:${ns}:${g}`, device])]), p = parse(raw);
    const code = p && digits(pin) ? await hash(digits(pin), p.salt) : '';
    return { found: true, registered: !!p, match: !!p && code.length === p.pin.length && crypto.timingSafeEqual(Buffer.from(code), Buffer.from(p.pin)),
      name: p ? p.name : String(name), left: ((p && p.key !== key && (p.past || []).find((x) => x.key === key)) || {}).at || null,
      before: ((p && p.past) || []).map((x) => ({ name: x.name, at: x.at })), since: p ? p.at : null, places: Object.fromEntries(games.map((g, i) => [g, places[i]]).filter(([, r]) => r !== null).map(([g, r]) => [g, Number(r) + 1])) };
  }
  return { ensure, read, mine, set, shown, move, forget, check };
};
module.exports.TX = TX;
