// Today's date in Korea (user 12-28: attendance rewards). The page asks here, so that a phone whose clock was turned forward gets no
// extra days. Nothing is read from the request, stored or logged.
//
// GET /api/today -> { ok, day: 'YYYY-MM-DD', left }   left = milliseconds until midnight in Korea (UTC+9 all year)
module.exports = (req, res) => {
  const DAY = 86400000, now = Date.now() + 9 * 3600000;
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ ok: false });
  return res.status(200).json({ ok: true, day: new Date(now).toISOString().slice(0, 10), left: DAY - (now % DAY) });
};
