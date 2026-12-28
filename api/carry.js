// Records that follow a player to another phone or browser, without a login (user 12-28): they are kept under a recovery code.
// Storage: the same Upstash Redis as api/rank.js. The key is a hash of the code, so a look into the store shows no usable codes.
//
// POST /api/carry {do:'new',  data}        -> { ok, code }            a new code with these records under it
// POST /api/carry {do:'peek', code}        -> { ok, summary }         what is under the code; changes nothing
// POST /api/carry {do:'join', code, data}  -> { ok, data }            this device joins the code: both sides merged, both ways
// POST /api/carry {do:'save', code, data}  -> { ok, data }            the regular save of a joined device
//
// Nothing here can lower or delete a record: every write is a merge (record-merge.js). So a leaked code lets someone copy the
// records, not destroy them. Test and production are kept apart by where the function runs, like the rankings.
const crypto = require('crypto');
const M = require('../record-merge.js');
const { GAMES, BOARD, NAMES, P, store, pipeline, isTestServer } = require('./rank.js');

const MAX = 60000;               // characters; a complete record is about 6,000
const TRIES = 20, SLOT = 600;    // wrong codes per address in 10 minutes. 55 random bits: guessing is hopeless long before that
const NEW = 60, CALLS = 1200;    // per address in 10 minutes; a store's Wi-Fi is one address for everybody in it
const SWAP = "if redis.call('GET',KEYS[1])==ARGV[1] then redis.call('SET',KEYS[1],ARGV[2]) return 1 end return 0";

const keyOf = (ns, code) => `carry1:${ns}:${crypto.createHash('sha256').update(code).digest('hex')}`;

// The scores of the device's old ranking identity move to the code's: the higher one stays, the old line goes. Safe to repeat.
async function moveRank(db, ns, from, to) {
  if (!from || !to || from.device === to.device) return;
  await P.move(db, ns, from.device, to.device); // the nickname first: who holds it decides what the lines show
  const games = Object.keys(GAMES), board = (g) => `${BOARD}:${ns}:${g}`, names = (g) => `${NAMES}:${ns}:${g}`;
  const got = await pipeline(db, games.flatMap((g) => [['ZSCORE', board(g), from.device], ['ZSCORE', board(g), to.device], ['HMGET', names(g), from.device]]));
  const cmds = [];
  games.forEach((g, i) => {
    const [mine, theirs, name] = got.slice(i * 3, i * 3 + 3); if (mine === null) return;
    cmds.push(['ZADD', board(g), 'GT', String(mine), to.device]);
    if (theirs === null || Number(mine) > Number(theirs)) cmds.push(['HSET', names(g), to.device, (name && name[0]) || '익명']);
    cmds.push(['ZREM', board(g), from.device], ['HDEL', names(g), from.device]);
  });
  if (cmds.length) await pipeline(db, cmds);
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const no = (status, reason) => res.status(status).json({ ok: false, reason });
  if (req.method !== 'POST') return no(405, 'method');
  const origin = req.headers.origin; // only this site's own pages
  try { if (origin && new URL(origin).host !== req.headers.host) return no(403, 'origin'); } catch (e) { return no(403, 'origin'); }
  let q; try { q = typeof req.body === 'string' || Buffer.isBuffer(req.body) ? JSON.parse(String(req.body)) : req.body; } catch (e) { q = null; }
  if (!q || typeof q !== 'object' || !['new', 'peek', 'join', 'save'].includes(q.do)) return no(400, 'request');
  const db = store(); if (!db) return no(503, 'no-store');
  const ns = isTestServer(req) ? 'test' : 'live', mine = M.clean(q.data);
  if (q.do !== 'peek' && !M.progressOf(mine)) return no(400, 'data');
  if (JSON.stringify(mine).length > MAX) return no(413, 'size');
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown', slot = Math.floor(Date.now() / (SLOT * 1000));
  const count = (what) => `carryl:${ns}:${what}:${ip}:${slot}`, expire = (what) => ['EXPIRE', count(what), String(SLOT + 60)];
  const wrap = (data) => JSON.stringify({ data, at: new Date().toISOString() });
  try {
    if (q.do === 'new') {
      const [n] = await pipeline(db, [['INCR', count('new')], expire('new')]);
      if (Number(n) > NEW) return no(429, 'rate');
      const code = M.makeCode(crypto.randomBytes(11));
      const [set] = await pipeline(db, [['SET', keyOf(ns, code), wrap(M.merge({}, mine)), 'NX']]);
      return set === 'OK' ? res.status(200).json({ ok: true, code }) : no(502, 'store-error');
    }
    const code = M.tidy(q.code); if (!M.validCode(code)) return no(400, 'code');
    const key = keyOf(ns, code);
    let [missed, n, , raw] = await pipeline(db, [['GET', count('miss')], ['INCR', count('all')], expire('all'), ['GET', key]]);
    // checked before the answer, so that a blocked address learns nothing about the code it sent
    if (Number(missed) >= TRIES || Number(n) > CALLS) return no(429, 'rate');
    if (raw === null) { await pipeline(db, [['INCR', count('miss')], expire('miss')]); return no(404, 'unknown'); }
    if (q.do === 'peek') return res.status(200).json({ ok: true, summary: M.summary(JSON.parse(raw).data) });
    for (let i = 0; i < 6; i++) { // two devices can save at the same moment: write only over what was read
      const old = JSON.parse(raw).data, data = M.merge(old, mine, q.do === 'save' ? 'b' : undefined);
      let done = M.mark(data) === M.mark(old);
      if (!done) {
        if (JSON.stringify(data).length > MAX * 2) return no(413, 'size');
        done = Number((await pipeline(db, [['EVAL', SWAP, '1', key, raw, wrap(data)]]))[0]) === 1;
      }
      if (done) {
        await moveRank(db, ns, M.rankOf(mine), M.rankOf(data)); // fails -> no answer -> the device keeps its old identity and tries again
        return res.status(200).json({ ok: true, data });
      }
      [raw] = await pipeline(db, [['GET', key]]); if (raw === null) return no(404, 'unknown');
    }
    return no(409, 'busy');
  } catch (e) { return no(502, 'store-error'); }
};
