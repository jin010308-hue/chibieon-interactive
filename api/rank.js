// World ranking for the mini-games (user 12-16): every player's best score per game, TOP 10 shown after a game.
// Vercel Node function, no dependencies: talks to Upstash Redis over its REST API.
// Storage needs the Upstash Redis integration connected to the Vercel project (it sets KV_REST_API_URL/TOKEN or
// UPSTASH_REDIS_REST_URL/TOKEN). Without it every call answers 503 {ok:false, reason:'no-store'} and the page shows
// "랭킹 준비 중".
//
// GET  /api/rank?game=pop[&device=..][&ns=test]  -> { ok, top: [{name, score, me}], rank, best, me: {name, days} | null }
// POST /api/rank {game, score, device, ns [, name, pin, agree]}  -> same, after saving. The first time a player registers, in whatever game,
//      name, pin (last four digits of the phone number) and agree are needed; after that the player's one name is used by itself.
// POST /api/rank {do:'name', game, device, name, pin, agree}  -> same, after setting or changing the name (days = until the next change)
// POST /api/rank {do:'forget', game, device}  -> same, after deleting the player's name, digits and lines
// POST /api/rank {do:'check', name, pin, key}  -> { ok, found, match, ... } for the prize desk (winner.html), key = RANK_ADMIN_KEY
// Answers carry ns: the boards that were really used. Names, digits and the 15 days: api/_profile.js.
//
// Test and production rankings are separate (user 12-27): every deploy that is not production uses the 'test' boards whatever the
// page sends. Old approach: only the page chose (?test=1), so the test address opened with ?test=0 wrote into the live TOP 10.
//
// One entry per device per game (best score kept with ZADD GT), so replays never flood the board. There is no login: the user
// decided (12-27) that each device or browser is one account. Do not merge entries by nickname (tried the same day, dropped).
// blackjack5 ranks the final five-round chip stack (stored as final chips + 1 so a zero-chip finish can still be recorded).
// Scores come from the browser and can be forged; the caps below only reject impossible values, and a per-IP
// rate limit slows scripted spam: 20 writes / 10 min / game per device and 600 per IP. The IP limit used to be 30, but everyone on
// a store's Wi-Fi (or behind one phone network address) shares an IP, so a busy store would have been locked out of the ranking.
// Packed scores (user 12-16): cup2 = round reached x 100000 + chips; card12t/card16t = a clear is 1e8 + (9999 - finish
// centiseconds) x 1e4 + score (faster finish ranks higher), a time-out is the bare score. Duel and cup have open-ended
// bonus rounds now. hoop60 = the 60 s hoop (35 s scores lived on 'hoop'). pop60 = the 60 s Lucky Pop. Old boards (pop, cup, card12, card16, hoop, pang) retired.
// pang2 = Pang with the additive speed bonus (user 12-24); the old 'pang' scores grew by 1.25^streak and ran into billions.
// Nicknames: rules in api/_names.js. A refused one answers reason 'name' (what older open pages know) plus why: length, bracket, word,
// taken, pin or agree. The names already on the board are cleaned when they are read, so a record never disappears because of its name.
// Whose line it is (me) is decided here from the device id; other players' ids never leave the server.
const crypto = require('crypto');
const GAMES = { pop60: 120000, cup2: 10000000, card12t: 200000000, card16t: 200000000, duel: 300000, hoop60: 120000, link: 10000, pang2: 20000000, blackjack5: 100000001 };
// Both rankings were reset at the user's request (12-27, again 12-28) by starting new board keys. The old records ('rk:', 'rk2:' and
// their names) stay in the store, unread. Another reset = the next number.
const BOARD = 'rk3', NAMES = 'rkn3';

function store() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ''), token } : null;
}
async function pipeline(db, cmds) {
  const r = await fetch(`${db.url}/pipeline`, {
    method: 'POST', headers: { Authorization: `Bearer ${db.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds)
  });
  if (!r.ok) throw new Error(`store ${r.status}`);
  const out = await r.json();
  return out.map((x) => { if (x.error) throw new Error(x.error); return x.result; });
}
// Decided by where the function runs, so no request can reach the live boards from a test deploy. The host check covers a project
// where Vercel does not expose VERCEL_ENV.
const isTestServer = (req) => (!!process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production') ||
  String((req.headers || {}).host || '').toLowerCase().split(':')[0] === 'chibion-test.vercel.app';
const validDevice = (d) => typeof d === 'string' && /^[a-z0-9]{16,40}$/.test(d);

const P = require('./_profile.js')({ GAMES, BOARD, NAMES, pipeline });

async function board(db, ns, game, device) {
  const key = `${BOARD}:${ns}:${game}`;
  const [flat, rank, best] = await pipeline(db, [
    ['ZRANGE', key, '0', '9', 'REV', 'WITHSCORES'],
    device ? ['ZREVRANK', key, device] : ['ECHO', ''],
    device ? ['ZSCORE', key, device] : ['ECHO', '']
  ]);
  const ids = [], scores = [];
  for (let i = 0; i < flat.length; i += 2) { ids.push(flat[i]); scores.push(Number(flat[i + 1])); }
  const [nm, player] = await Promise.all([P.shown(db, ns, game, ids), device ? P.read(db, ns, device) : null]);
  return {
    ok: true, ns,
    top: ids.map((id, i) => ({ name: nm[i], score: scores[i], me: id === device })),
    rank: device && rank !== null && rank !== '' ? Number(rank) + 1 : null,
    best: device && best !== null && best !== '' ? Number(best) : null,
    me: player ? P.mine(player.p) : null
  };
}

// The prize desk's key is set by the owner in Vercel (RANK_ADMIN_KEY). Without it nobody can check anything.
async function desk(db, ns, q, ip, res) {
  const want = process.env.RANK_ADMIN_KEY || '', sha = (t) => crypto.createHash('sha256').update(String(t)).digest();
  if (want.length < 8) return res.status(503).json({ ok: false, reason: 'no-key' });
  const miss = `rlk:${ns}:${ip}:${Math.floor(Date.now() / 600000)}`, [missed] = await pipeline(db, [['GET', miss]]);
  if (Number(missed) >= 10) return res.status(429).json({ ok: false, reason: 'rate' });
  if (!crypto.timingSafeEqual(sha(q.key || ''), sha(want))) {
    await pipeline(db, [['INCR', miss], ['EXPIRE', miss, '660']]);
    return res.status(403).json({ ok: false, reason: 'key' });
  }
  return res.status(200).json({ ok: true, ns, ...await P.check(db, ns, q.name, q.pin) });
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const no = (status, reason, more) => res.status(status).json({ ok: false, reason, ...more });
  let q; try { q = req.method === 'POST' ? (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body) : req.query; } catch (e) { q = null; }
  q = q && typeof q === 'object' ? q : {};
  const game = String(q.game || ''), ns = isTestServer(req) || q.ns === 'test' ? 'test' : 'live', act = req.method === 'POST' ? q.do || 'score' : '';
  if (act !== 'check' && !Object.hasOwn(GAMES, game)) return no(400, 'game');
  const db = store();
  if (!db) return no(503, 'no-store');
  const device = validDevice(q.device) ? q.device : null;
  try {
    await P.ensure(db, ns);
    if (req.method === 'POST') {
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
      if (act === 'check') return await desk(db, ns, q, ip, res);
      if (!['score', 'name', 'forget'].includes(act)) return no(400, 'request');
      if (!device) return no(400, 'device');
      const score = Number(q.score);
      if (act === 'score' && (!Number.isInteger(score) || score <= 0 || score > GAMES[game])) return no(400, 'score');
      const what = act === 'score' ? game : 'name', slot = Math.floor(Date.now() / 600000), rl = `rl:${ns}:${what}:${ip}:${slot}`, rd = `rld:${ns}:${what}:${device}:${slot}`;
      const [hits, , mine] = await pipeline(db, [['INCR', rl], ['EXPIRE', rl, '660'], ['INCR', rd], ['EXPIRE', rd, '660']]);
      if (Number(hits) > 600 || Number(mine) > 20) return no(429, 'rate');
      if (act === 'forget') { if (!await P.forget(db, ns, device)) return no(409, 'rate'); }
      else {
        let { p } = act === 'score' ? await P.read(db, ns, device) : {};
        if (!p) { // a name sent along by a player who has one already is ignored: it changes only through do:'name'
          const set = await P.set(db, ns, device, q);
          if (set.no) return no(...set.no);
          p = set.p;
        }
        if (act === 'score') await pipeline(db, [['ZADD', `${BOARD}:${ns}:${game}`, 'GT', String(score), device], ['HSET', `${NAMES}:${ns}:${game}`, device, p.name]]);
      }
    } else if (req.method !== 'GET') return no(405, 'method');
    return res.status(200).json(await board(db, ns, game, device));
  } catch (e) {
    return no(502, 'store-error');
  }
};
module.exports.GAMES = GAMES;
Object.assign(module.exports, { BOARD, NAMES, P, store, pipeline, isTestServer }); // api/carry.js moves a player's lines to another device
