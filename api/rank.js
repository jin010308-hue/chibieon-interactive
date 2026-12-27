// World ranking for the mini-games (user 12-16): every player's best score per game, TOP 10 shown after a game.
// Vercel Node function, no dependencies: talks to Upstash Redis over its REST API.
// Storage needs the Upstash Redis integration connected to the Vercel project (it sets KV_REST_API_URL/TOKEN or
// UPSTASH_REDIS_REST_URL/TOKEN). Without it every call answers 503 {ok:false, reason:'no-store'} and the page shows
// "랭킹 준비 중".
//
// GET  /api/rank?game=pop[&device=..][&ns=test]  -> { ok, top: [{name, score, me}], rank, best }
// POST /api/rank {game, score, name, device, ns}  -> same, after saving
//
// One line per player per game, the best score (user 12-27). There is no login, so a player = everything under one nickname, plus
// everything from one device. Storage keeps the best per device (ZADD GT); board() merges the devices of one nickname when reading
// and deletes nothing. Failed: a line per device alone. The same person's phone, PC and second browser each took a line.
// blackjack5 ranks the final five-round chip stack (stored as final chips + 1 so a zero-chip finish can still be recorded).
// Scores come from the browser and can be forged; the caps below only reject impossible values, and a per-IP
// rate limit slows scripted spam: 20 writes / 10 min / game per device and 600 per IP. The IP limit used to be 30, but everyone on
// a store's Wi-Fi (or behind one phone network address) shares an IP, so a busy store would have been locked out of the ranking.
// Packed scores (user 12-16): cup2 = round reached x 100000 + chips; card12t/card16t = a clear is 1e8 + (9999 - finish
// centiseconds) x 1e4 + score (faster finish ranks higher), a time-out is the bare score. Duel and cup have open-ended
// bonus rounds now. hoop60 = the 60 s hoop (35 s scores lived on 'hoop'). pop60 = the 60 s Lucky Pop. Old boards (pop, cup, card12, card16, hoop, pang) retired.
// pang2 = Pang with the additive speed bonus (user 12-24); the old 'pang' scores grew by 1.25^streak and ran into billions.
const GAMES = { pop60: 120000, cup2: 10000000, card12t: 200000000, card16t: 200000000, duel: 300000, hoop60: 120000, link: 10000, pang2: 20000000, blackjack5: 100000001 };
const BANNED = ['시발', '씨발', '병신', '좆', 'fuck', 'shit', 'bitch', 'admin', '관리자', '운영자'];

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
function cleanName(raw) {
  const name = String(raw || '').normalize('NFC').replace(/[\u0000-\u001f\u007f<>"'`\\]/g, '').replace(/\s+/g, ' ').trim();
  if (!name || [...name].length > 10) return null;
  const flat = name.toLowerCase().replace(/[\s._\-*]/g, '');
  if (BANNED.some((w) => flat.includes(w))) return null;
  return name;
}
const validDevice = (d) => typeof d === 'string' && /^[a-z0-9]{16,40}$/.test(d);

const nickKey = (name) => String(name).normalize('NFC').toLowerCase().replace(/\s+/g, '');
const SCAN = 1000;   // entries merged per read; a rank below that is only corrected by the duplicates found among them

async function board(db, ns, game, device) {
  const key = `rk:${ns}:${game}`, names = `rkn:${ns}:${game}`;
  const [flat, rank, best, myName] = await pipeline(db, [
    ['ZRANGE', key, '0', String(SCAN - 1), 'REV', 'WITHSCORES'],
    device ? ['ZREVRANK', key, device] : ['ECHO', ''],
    device ? ['ZSCORE', key, device] : ['ECHO', ''],
    device ? ['HGET', names, device] : ['ECHO', '']
  ]);
  const ids = [], scores = [];
  for (let i = 0; i < flat.length; i += 2) { ids.push(flat[i]); scores.push(Number(flat[i + 1])); }
  const nm = ids.length ? (await pipeline(db, [['HMGET', names, ...ids]]))[0] : [];
  // best first, so the first entry of a nickname is that player's best; entries without a name stay apart
  const mine = myName ? nickKey(myName) : null, seen = new Set(), players = [];
  ids.forEach((id, i) => {
    const nick = nm[i] ? nickKey(nm[i]) : null;
    if (nick !== null) { if (seen.has(nick)) return; seen.add(nick); }
    players.push({ name: nm[i] || '익명', score: scores[i], me: id === device || (nick !== null && nick === mine) });
  });
  const at = players.findIndex((p) => p.me), below = device && rank !== null && rank !== '';
  return {
    ok: true,
    top: players.slice(0, 10),
    rank: at >= 0 ? at + 1 : below ? Number(rank) + 1 - (ids.length - players.length) : null,
    best: at >= 0 ? players[at].score : below ? Number(best) : null
  };
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const q = req.method === 'POST' ? (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})) : (req.query || {});
  const game = String(q.game || ''), ns = q.ns === 'test' ? 'test' : 'live';
  if (!(game in GAMES)) return res.status(400).json({ ok: false, reason: 'game' });
  const db = store();
  if (!db) return res.status(503).json({ ok: false, reason: 'no-store' });
  const device = validDevice(q.device) ? q.device : null;
  try {
    if (req.method === 'POST') {
      const score = Number(q.score), name = cleanName(q.name);
      if (!device) return res.status(400).json({ ok: false, reason: 'device' });
      if (!name) return res.status(400).json({ ok: false, reason: 'name' });
      if (!Number.isInteger(score) || score <= 0 || score > GAMES[game]) return res.status(400).json({ ok: false, reason: 'score' });
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
      const slot = Math.floor(Date.now() / 600000), rl = `rl:${ns}:${game}:${ip}:${slot}`, rd = `rld:${ns}:${game}:${device}:${slot}`;
      const [hits, , mine] = await pipeline(db, [['INCR', rl], ['EXPIRE', rl, '660'], ['INCR', rd], ['EXPIRE', rd, '660']]);
      if (Number(hits) > 600 || Number(mine) > 20) return res.status(429).json({ ok: false, reason: 'rate' });
      await pipeline(db, [['ZADD', `rk:${ns}:${game}`, 'GT', String(score), device], ['HSET', `rkn:${ns}:${game}`, device, name]]);
    } else if (req.method !== 'GET') {
      return res.status(405).json({ ok: false, reason: 'method' });
    }
    return res.status(200).json(await board(db, ns, game, device));
  } catch (e) {
    return res.status(502).json({ ok: false, reason: 'store-error' });
  }
};
module.exports.GAMES = GAMES;
module.exports.cleanName = cleanName;
