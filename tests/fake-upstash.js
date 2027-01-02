// In-memory stand-in for the Upstash REST API (/pipeline), shared by the ranking and recovery-code tests.
// tests/rank-profile.test.js also runs its steps against a real redis-server, when there is one, to prove that the script and its twin agree.
const { TX } = require('../api/_profile.js');
const z = new Map(), h = new Map(), kv = new Map(), of = (m, k) => { if (!m.has(k)) m.set(k, new Map()); return m.get(k); };
const sorted = (k) => [...of(z, k).entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : -1));
const hooks = { beforeEval: null, down: false };
function tx([own, who, wait, flag, hold], argv) { // twin of TX in api/_profile.js
  const O = of(h, own), W = of(h, who), H = of(h, hold); let now = 0, till = '', src = '';
  for (let i = 0; i < argv.length; i += 3) {
    const [op, a, b] = argv.slice(i, i + 3);
    if (op === 'same') { if ((W.get(a) || '') !== b) return 'busy'; }
    else if (op === 'free') { if (O.has(a) && O.get(a) !== b && Number(H.has(a) ? H.get(a) : 9e15) > now) return 'taken'; }
    else if (op === 'time') { now = Number(a); till = b; }
    else if (op === 'from') src = a;
    else if (op === 'keep') { if (O.get(a) === src) { O.set(a, b); if (!H.has(a)) H.set(a, till); } }
    else if (op === 'calm') { if (kv.has(wait)) return 'wait'; }
    else if (op === 'once') { if (kv.has(flag)) return 'ok'; kv.set(flag, a); }
    else if (op === 'claim') { if (!O.has(a)) O.set(a, b); }
    else if (op === 'own') { O.set(a, b); H.delete(a); }
    else if (op === 'drop') { if (O.get(a) === b) { O.delete(a); H.delete(a); } }
    else if (op === 'save') W.set(a, b);
    else if (op === 'gone') W.delete(a);
    else if (op === 'wait') { kv.set(wait, '1'); kv.set(`ttl ${wait}`, Number(a)); }
    else throw new Error(`unknown step ${op}`);
  }
  return 'ok';
}
function run([cmd, ...a]) {
  switch (cmd) {
    case 'GET': return kv.has(a[0]) ? String(kv.get(a[0])) : null;
    case 'SET': if (a[2] === 'NX' && kv.has(a[0])) return null; kv.set(a[0], a[1]); return 'OK';
    case 'TTL': return kv.has(a[0]) ? kv.get(`ttl ${a[0]}`) || -1 : -2;
    case 'EVAL': {
      if (a[0] === TX) return tx(a.slice(2, 7), a.slice(7));
      if (hooks.beforeEval) { const f = hooks.beforeEval; hooks.beforeEval = null; f(a[2]); } // the swap of api/carry.js
      if (kv.get(a[2]) !== a[3]) return 0; kv.set(a[2], a[4]); return 1;
    }
    case 'INCR': { const v = Number(kv.get(a[0]) || 0) + 1; kv.set(a[0], v); return v; }
    case 'EXPIRE': return 1;
    case 'ECHO': return a[0];
    case 'ZADD': { const [k, gt, sc, m] = a, cur = of(z, k).get(m); if (gt !== 'GT') throw new Error('want GT'); if (cur === undefined || Number(sc) > cur) of(z, k).set(m, Number(sc)); return 1; }
    case 'ZREM': return of(z, a[0]).delete(a[1]) ? 1 : 0;
    case 'ZRANGE': return sorted(a[0]).slice(Number(a[1]), Number(a[2]) + 1).flatMap(([m, sc]) => [m, String(sc)]);
    case 'ZREVRANGE': return sorted(a[0]).map(([m]) => m);
    case 'ZREVRANK': { const i = sorted(a[0]).findIndex(([m]) => m === a[1]); return i < 0 ? null : i; }
    case 'ZSCORE': { const v = of(z, a[0]).get(a[1]); return v === undefined ? null : String(v); }
    case 'HSET': of(h, a[0]).set(a[1], a[2]); return 1;
    case 'HDEL': return of(h, a[0]).delete(a[1]) ? 1 : 0;
    case 'HGET': return of(h, a[0]).has(a[1]) ? of(h, a[0]).get(a[1]) : null;
    case 'HGETALL': return [...of(h, a[0]).entries()].flat();
    case 'HMGET': return a.slice(1).map((f) => (of(h, a[0]).has(f) ? of(h, a[0]).get(f) : null));
    default: throw new Error(`unknown ${cmd}`);
  }
}
const fetchFake = async (url, opt) => {
  if (hooks.down) throw new Error('down');
  if (!String(url).endsWith('/pipeline') || opt.headers.Authorization !== 'Bearer tok') return { ok: false, status: 401, json: async () => ({}) };
  const cmds = JSON.parse(opt.body);
  return { ok: true, status: 200, json: async () => cmds.map((c) => { try { return { result: run(c) }; } catch (e) { return { error: e.message }; } }) };
};
module.exports = { z, h, kv, of, sorted, run, hooks, fetch: fetchFake };
