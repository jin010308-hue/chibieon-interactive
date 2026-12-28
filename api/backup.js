// Automatic backup of a player's records in this browser's own cookies (user 12-26). Safari deletes what a page's script stored after
// seven days of use without a visit; cookies set by a server are kept. Nothing is stored or logged here: the request's records go
// straight back to the same browser as HttpOnly cookies, which are sent to this address only.
//
// GET  /api/backup        -> { ok, data: {key: value} | null }   (and renews the cookies)
// POST /api/backup {data} -> { ok } or { ok, kept: {key: value} } when the backup is further than what was sent
const zlib = require('zlib');

const KEYS = ['chibion-progress-v1', 'chibion_pang_best_v2', 'chibion-rank-v1', 'chibion-settings-v1', 'slw.stamps', 'slw.errands', 'slw.visited', 'chibion-carry-v1'];
const PROGRESS = KEYS[0];
const NAME = 'chibion_bk', PART = 3800, PARTS = 3;   // a cookie holds about 4 KB
const AGE = 400 * 24 * 3600;                          // the longest a browser allows

function clean(data) {
  const out = {};
  if (data && typeof data === 'object') KEYS.forEach((k) => { if (typeof data[k] === 'string') out[k] = data[k]; });
  return out;
}

function read(req) {
  const jar = {};
  String(req.headers.cookie || '').split(';').forEach((c) => { const i = c.indexOf('='); if (i > 0) jar[c.slice(0, i).trim()] = c.slice(i + 1).trim(); });
  let text = '';
  for (let i = 0; i < PARTS && jar[NAME + i]; i++) text += jar[NAME + i];
  if (!text) return null;
  try {
    const data = clean(JSON.parse(zlib.inflateRawSync(Buffer.from(text, 'base64url'), { maxOutputLength: 200000 }).toString('utf8')));
    return Object.keys(data).length ? data : null;
  } catch (e) { return null; }
}

function write(req, res, data) {
  const text = zlib.deflateRawSync(Buffer.from(JSON.stringify(data)), { level: 9 }).toString('base64url');
  if (text.length > PART * PARTS) return false;
  const secure = /^(localhost|127\.)/.test(String(req.headers.host)) ? '' : '; Secure';
  const cookies = [];
  for (let i = 0; i < PARTS; i++) {
    const part = text.slice(i * PART, (i + 1) * PART);
    cookies.push(`${NAME}${i}=${part}; Path=/api/backup; Max-Age=${part ? AGE : 0}; HttpOnly; SameSite=Lax${secure}`);
  }
  res.setHeader('Set-Cookie', cookies);
  return true;
}

// level and affection as one number; -1 = no readable progress
function score(data) {
  try { const p = JSON.parse(data[PROGRESS]); return p && p.format === 'chibion-progress' ? (Number(p.level) || 1) * 1000 + (Number(p.affection) || 0) : -1; }
  catch (e) { return -1; }
}

function answer(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

module.exports = async (req, res) => {
  if (req.method === 'GET') {
    const data = read(req);
    if (data) write(req, res, data);
    return answer(res, 200, { ok: true, data });
  }
  if (req.method !== 'POST') return answer(res, 405, { ok: false });
  // only this site's own pages may write
  const origin = req.headers.origin;
  try { if (origin && new URL(origin).host !== req.headers.host) return answer(res, 403, { ok: false }); } catch (e) { return answer(res, 403, { ok: false }); }
  let body;
  try { body = typeof req.body === 'string' || Buffer.isBuffer(req.body) ? JSON.parse(String(req.body)) : req.body; } catch (e) { body = null; }
  const sent = clean(body && body.data);
  if (!Object.keys(sent).length) return answer(res, 400, { ok: false });
  const old = read(req) || {}, data = { ...old, ...sent };
  // A page that started empty (restore failed while offline) must not replace a longer history with a new one
  const behind = score(old) > score(sent);
  if (behind) data[PROGRESS] = old[PROGRESS];
  if (!write(req, res, data)) return answer(res, 413, { ok: false });
  return answer(res, 200, behind ? { ok: true, kept: { [PROGRESS]: old[PROGRESS] } } : { ok: true });
};
