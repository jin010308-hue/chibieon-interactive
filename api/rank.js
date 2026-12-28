// World ranking for the mini-games (user 12-16): every player's best score per game, TOP 10 shown after a game.
// Vercel Node function, no dependencies: talks to Upstash Redis over its REST API.
// Storage needs the Upstash Redis integration connected to the Vercel project (it sets KV_REST_API_URL/TOKEN or
// UPSTASH_REDIS_REST_URL/TOKEN). Without it every call answers 503 {ok:false, reason:'no-store'} and the page shows
// "랭킹 준비 중".
//
// GET  /api/rank?game=pop[&device=..][&ns=test]  -> { ok, top: [{name, score, me}], rank, best }
// POST /api/rank {game, score, name, device, ns}  -> same, after saving
// Both answers carry ns: the boards that were really used.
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
// Nicknames: rules in api/_names.js. A refused one answers reason 'name' (what older open pages know) plus why: length, bracket or
// word. The names already on the board are cleaned when they are read, so a record never disappears because of its name.
// Whose line it is (me) is decided here from the device id; other players' ids never leave the server.
const { checkName, shownName } = require('./_names.js');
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

async function board(db, ns, game, device) {
  const key = `${BOARD}:${ns}:${game}`, names = `${NAMES}:${ns}:${game}`;
  const [flat, rank, best] = await pipeline(db, [
    ['ZRANGE', key, '0', '9', 'REV', 'WITHSCORES'],
    device ? ['ZREVRANK', key, device] : ['ECHO', ''],
    device ? ['ZSCORE', key, device] : ['ECHO', '']
  ]);
  const ids = [], scores = [];
  for (let i = 0; i < flat.length; i += 2) { ids.push(flat[i]); scores.push(Number(flat[i + 1])); }
  const nm = ids.length ? (await pipeline(db, [['HMGET', names, ...ids]]))[0] : [];
  return {
    ok: true, ns,
    top: ids.map((id, i) => ({ name: shownName(nm[i]), score: scores[i], me: id === device })),
    rank: device && rank !== null && rank !== '' ? Number(rank) + 1 : null,
    best: device && best !== null && best !== '' ? Number(best) : null
  };
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const q = req.method === 'POST' ? (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})) : (req.query || {});
  const game = String(q.game || ''), ns = isTestServer(req) || q.ns === 'test' ? 'test' : 'live';
  if (!(game in GAMES)) return res.status(400).json({ ok: false, reason: 'game' });
  const db = store();
  if (!db) return res.status(503).json({ ok: false, reason: 'no-store' });
  const device = validDevice(q.device) ? q.device : null;
  try {
    if (req.method === 'POST') {
      const score = Number(q.score), { name, why } = checkName(q.name);
      if (!device) return res.status(400).json({ ok: false, reason: 'device' });
      if (!name) return res.status(400).json({ ok: false, reason: 'name', why });
      if (!Number.isInteger(score) || score <= 0 || score > GAMES[game]) return res.status(400).json({ ok: false, reason: 'score' });
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
      const slot = Math.floor(Date.now() / 600000), rl = `rl:${ns}:${game}:${ip}:${slot}`, rd = `rld:${ns}:${game}:${device}:${slot}`;
      const [hits, , mine] = await pipeline(db, [['INCR', rl], ['EXPIRE', rl, '660'], ['INCR', rd], ['EXPIRE', rd, '660']]);
      if (Number(hits) > 600 || Number(mine) > 20) return res.status(429).json({ ok: false, reason: 'rate' });
      await pipeline(db, [['ZADD', `${BOARD}:${ns}:${game}`, 'GT', String(score), device], ['HSET', `${NAMES}:${ns}:${game}`, device, name]]);
    } else if (req.method !== 'GET') {
      return res.status(405).json({ ok: false, reason: 'method' });
    }
    return res.status(200).json(await board(db, ns, game, device));
  } catch (e) {
    return res.status(502).json({ ok: false, reason: 'store-error' });
  }
};
module.exports.GAMES = GAMES;
Object.assign(module.exports, { BOARD, NAMES, store, pipeline, isTestServer }); // api/carry.js moves a player's lines to another device
