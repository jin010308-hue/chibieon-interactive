#!/usr/bin/env node
// One nickname per player for all games, never twice on a server (user 12-28): api/_profile.js through api/rank.js and api/carry.js.
// Everything runs against the stand-in, and again against a real redis-server when there is one (the script runs inside the store).
// Usage: node tests/rank-profile.test.js   (~3 s, exit 1 on failure)
const net = require('net'), { spawn, spawnSync } = require('child_process');
const fake = require('./fake-upstash.js'), M = require('../record-merge.js');
let failed = 0;
const check = (name, ok, info) => { console.log(`${ok ? '✅' : '❌'} ${name}${ok ? '' : ` — ${JSON.stringify(info)}`}`); if (!ok) failed++; };
process.env.KV_REST_API_URL = 'https://fake.upstash.io'; process.env.KV_REST_API_TOKEN = 'tok'; delete process.env.VERCEL_ENV;

// ---- a real Redis behind the same REST shape ----
function realStore(port) {
  const sock = net.connect(port, '127.0.0.1'), waiting = []; let buf = Buffer.alloc(0);
  const read = (at) => { // one RESP answer from buf -> [value, next] or null while it is incomplete
    const end = buf.indexOf('\r\n', at); if (end < 0) return null; const head = buf.toString('utf8', at + 1, end), next = end + 2, n = Number(head);
    switch (String.fromCharCode(buf[at])) {
      case '+': return [head, next]; case ':': return [n, next]; case '-': return [{ error: head }, next];
      case '$': return n < 0 ? [null, next] : buf.length < next + n + 2 ? null : [buf.toString('utf8', next, next + n), next + n + 2];
      default: { if (n < 0) return [null, next]; const out = []; let p = next; for (let i = 0; i < n; i++) { const r = read(p); if (!r) return null; out.push(r[0]); p = r[1]; } return [out, p]; }
    }
  };
  sock.on('data', (d) => { buf = Buffer.concat([buf, d]); for (let r; waiting.length && (r = read(0));) { buf = buf.subarray(r[1]); waiting.shift()(r[0]); } });
  const one = (c) => new Promise((ok) => { waiting.push(ok); sock.write(`*${c.length}\r\n${c.map((x) => `$${Buffer.byteLength(String(x))}\r\n${x}\r\n`).join('')}`); });
  return { one, end: () => sock.end(), fetch: async (url, opt) => { const got = await Promise.all(JSON.parse(opt.body).map(one)); return { ok: true, status: 200, json: async () => got.map((r) => (r && r.error ? r : { result: r })) }; } };
}

async function suite(where, run) {
  ['../api/_profile.js', '../api/rank.js', '../api/carry.js'].forEach((f) => { delete require.cache[require.resolve(f)]; }); // forgets that the old names were taken in
  const rank = require('../api/rank.js'), carry = require('../api/carry.js');
  const say = (name, ok, info) => check(`${where}: ${name}`, ok, info), dev = (n) => `device${String(n).padStart(12, '0')}`;
  let ip = 0;
  const call = async (handler, body, method = 'POST', from) => {
    let out; const res = { setHeader() {}, status(s) { out = { status: s }; return this; }, json(b) { Object.assign(out, b); return this; } };
    await handler({ method, body, query: body, headers: { 'x-forwarded-for': from || `10.0.${ip++ % 200}.1`, host: 'chibion.vercel.app' } }, res); return out;
  };
  const post = (n, game, score, more) => call(rank, { game, score, device: dev(n), ...more }), get = (n, game) => call(rank, { game, device: dev(n) }, 'GET');
  const who = (name, pin = '1234') => ({ name, pin, agree: true }), why = (r) => [r.status, r.reason, r.why].filter(Boolean).join(), names = (r) => r.top.map((e) => e.name).join();
  const realNow = Date.now, later = (days) => { Date.now = () => realNow() + days * 86400000; };

  // ---- boards from before the rule: 1 and 2 both 메타몽, 2 in one game only; 3 has two names ----
  const seed = async (n, game, score, name) => { await run(['ZADD', `rk3:live:${game}`, 'GT', score, dev(n)]); await run(['HSET', `rkn3:live:${game}`, dev(n), name]); };
  await seed(1, 'pop60', 500, '메타몽'); await seed(1, 'link', 300, '메타몽'); await seed(2, 'pop60', 900, '메타 몽'); await seed(3, 'pop60', 100, '하나'); await seed(3, 'link', 100, '둘');
  const was = [await get(1, 'pop60'), await get(1, 'link')];
  say('예전 중복 이름은 더 많은 게임에 쓴 쪽 하나만 남고 점수는 모두 그대로', names(was[0]) === '익명,메타몽,하나' && JSON.stringify(was[0].top.map((e) => e.score)) === '[900,500,100]' && names(was[1]) === '메타몽,둘', was);
  say('예전 이름도 남이 가져갈 수 없음 (띄어쓰기·전각·문장부호·풀어쓴 글자 포함)', (await Promise.all(['메타몽', '메타 몽', '메타몽!', '메.타.몽', 'ㅁㅔㅌㅏㅁㅗㅇ', '하나', '둘'].map((x, i) => post(20 + i, 'duel', 50, who(x))))).every((r) => why(r) === '409,name,taken'));
  say('거절된 점수는 저장되지 않음', !(await get(20, 'duel')).top.length);
  const first = await post(1, 'duel', 50, who('메타몽', '０１２３'));
  say('예전 주인은 자기 이름으로 등록', first.ok && first.me.name === '메타몽' && first.me.days === 15, first);

  // ---- registering ----
  say('뒷자리·동의 없이는 등록 안 됨', why(await post(4, 'duel', 60, { name: '새손님' })) === '400,name,pin' && why(await post(4, 'duel', 60, { ...who('새손님'), pin: '12a4' })) === '400,name,pin' && why(await post(4, 'duel', 60, { ...who('새손님'), agree: 'yes' })) === '400,name,agree');
  await post(4, 'duel', 60, who('Chibi 팬')); const next = await post(4, 'pang2', 70), ignored = await post(4, 'hoop60', 80, who('딴이름', '9999'));
  say('다음 게임부터는 닉네임이 저절로 쓰이고, 함께 보낸 다른 이름은 무시', next.ok && names(next) === 'Chibi 팬' && names(ignored) === 'Chibi 팬', { next, ignored });
  say('대소문자·전각이 달라도 같은 이름', why(await post(5, 'duel', 10, who('ｃｈｉｂｉ팬'))) === '409,name,taken');
  say('"익명"은 닉네임으로 쓸 수 없음', why(await post(5, 'duel', 10, who('익명'))) === '409,name,taken');
  const rush = await Promise.all(Array.from({ length: 12 }, (_, i) => post(40 + i, 'cup2', 100 + i, who('동시')))), won = rush.filter((r) => r.ok);
  say('같은 순간에 12명이 같은 이름을 보내도 한 명만', won.length === 1 && rush.filter((r) => r.why === 'taken').length === 11 && names(await get(0, 'cup2')) === '동시', rush.map(why));
  const twice = await Promise.all([call(rank, { do: 'name', game: 'link', device: dev(60), ...who('가가') }), call(rank, { do: 'name', game: 'link', device: dev(60), ...who('나나') })]);
  const kept = twice.find((r) => r.ok).me.name, freed = await call(rank, { do: 'name', game: 'link', device: dev(61), ...who(kept === '가가' ? '나나' : '가가') });
  say('한 기기가 두 이름을 동시에 보내도 하나만 갖고, 나머지는 비어 있음', twice.filter((r) => r.ok).length === 1 && freed.ok, { twice, freed });

  // ---- 15 days ----
  const change = (n, name, pin) => call(rank, { do: 'name', game: 'duel', device: dev(n), ...who(name, pin) });
  const soon = await change(4, '바꾼이름'); later(14.9); const almost = await change(4, '바꾼이름');
  say('15일 전에는 못 바꾸고 남은 날을 알려 줌, 점수 등록은 됨', soon.reason === 'wait' && soon.days === 15 && almost.reason === 'wait' && almost.days === 1 && (await post(4, 'duel', 65)).ok, { soon, almost });
  later(15.01); const open = await get(4, 'duel'), did = await change(4, '바꾼이름', '5678');
  say('15일 뒤에는 바뀌고 모든 게임에 바로 반영, 옛 이름은 남이 못 가져감', open.me.days === 0 && did.ok && did.me.days === 15 && names(await get(4, 'pang2')) === '바꾼이름' && why(await change(5, 'chibi팬')) === '409,name,taken', { open, did });

  // ---- a name left behind: 30 days nobody else's, and the prize desk still finds its player ----
  const ask = async (name, pin) => { process.env.RANK_ADMIN_KEY = 'open-sesame-9'; const r = await call(rank, { do: 'check', name, pin, key: 'open-sesame-9' }); delete process.env.RANK_ADMIN_KEY; return r; };
  const left = await ask('chibi 팬', '5678'), now = await ask('바꾼이름', '5678');
  say('당첨자 확인: 옛 닉네임으로도 같은 사람을 찾고 지금 이름을 알려 줌', left.match && left.name === '바꾼이름' && left.left > 0 && left.places.pang2 === 1 && now.match && now.left === null && now.before[0].name === 'Chibi 팬', { left, now });
  later(44.9); const held = await change(5, 'chibi팬'); await change(4, '세번째', '5678'); const own1 = await ask('chibi팬', '5678');
  later(45.1); const taken = await change(5, 'chibi팬', '4321'), fresh = await ask('chibi팬', '4321'), second = await ask('바꾼이름', '5678');
  say('옛 이름은 30일 뒤에 풀리고, 그 사이 또 바꿔도 늘어나지 않음', why(held) === '409,name,taken' && own1.name === '세번째' && taken.ok && fresh.match && fresh.left === null && second.name === '세번째' && why(await change(6, '바꾼이름')) === '409,name,taken', { held, own1, taken, fresh, second });
  later(60.5); const home = await change(4, '바꾼이름', '5678');
  say('본인은 잠긴 옛 이름으로 돌아갈 수 있음', home.ok && (await ask('세번째', '5678')).name === '바꾼이름' && (await ask('바꾼이름', '5678')).left === null && why(await change(6, '바꾼이름')) === '409,name,taken', home);

  // ---- the prize desk ----
  const desk = (name, pin, key, from) => call(rank, { do: 'check', name, pin, key }, 'POST', from);
  delete process.env.RANK_ADMIN_KEY; const shut = await desk('메타몽', '0123', '');
  process.env.RANK_ADMIN_KEY = 'open-sesame-9'; const good = await desk('메타몽', '0123', 'open-sesame-9'), bad = await desk('메타몽', '0124', 'open-sesame-9');
  say('당첨자 확인: 키가 있어야만, 맞으면 일치·틀리면 불일치', shut.reason === 'no-key' && (await desk('메타몽', '0123', 'x')).reason === 'key' && good.match === true && good.places.pop60 === 2 && bad.found && bad.match === false && (await desk('없는이름', '0123', 'open-sesame-9')).found === false, { shut, good, bad });
  const tries = []; for (let i = 0; i < 11; i++) tries.push((await desk('메타몽', '0123', 'x', '9.9.9.9')).status);
  say('당첨자 확인: 틀린 키 10번이면 막힘', tries[9] === 403 && tries[10] === 429 && (await desk('메타몽', '0123', 'open-sesame-9', '9.9.9.9')).status === 429, tries);
  delete process.env.RANK_ADMIN_KEY;
  const raw = await run(['HGETALL', 'rkp2:live']), answers = JSON.stringify([first, next, did, good, was]);
  say('뒷자리는 그대로 저장되지 않고, 어떤 답에도 나오지 않음', !/"(0123|5678|1234)"/.test(JSON.stringify(raw)) && !/pin|salt|0123|5678|device0/.test(answers), answers);

  // ---- recovery code: two devices become one player ----
  const P = 'chibion-progress-v1', data = (n, level) => ({ [P]: JSON.stringify({ format: 'chibion-progress', version: 1, unlockPlan: 2, legacyLevel: 0, keptOpen: {}, level, affection: 1 }), 'chibion-rank-v1': JSON.stringify({ device: dev(n), name: '' }) });
  const join = async (to, from) => { const { code } = await call(carry, { do: 'new', data: data(to, 3) }); return call(carry, { do: 'join', code, data: data(from, 2) }); };
  await post(70, 'card12t', 100, who('코드쪽')); await post(71, 'card12t', 200, who('이쪽')); await join(70, 71);
  const both = await get(70, 'card12t');
  say('복구 코드: 코드 쪽 닉네임이 남고 높은 점수, 다른 닉네임은 30일 잠기고 당첨자 확인에서 찾음', names(both) === '코드쪽' && both.best === 200 && why(await change(72, '이쪽')) === '409,name,taken' && (await ask('이쪽', '1234')).name === '코드쪽', both);
  await post(74, 'card16t', 300, who('혼자')); await join(73, 74); const moved = await get(73, 'card16t');
  say('복구 코드: 코드 쪽에 닉네임이 없으면 이 기기 것이 옮겨 감 (15일도 그대로)', moved.me && moved.me.name === '혼자' && moved.top[0].me && why(await change(75, '혼자')) === '409,name,taken', moved);
  await join(1, 2); const again = await get(1, 'pop60');
  say('복구 코드: 익명이 된 예전 중복 줄을 합치면 점수가 이름을 되찾음', again.best === 900 && again.top[0].name === '메타몽' && again.top[0].me, again);
  await join(76, 3); const old = await get(76, 'link');
  say('복구 코드: 등록 전의 예전 이름도 함께 옮겨 감', old.top.some((e) => e.me && e.name === '둘') && why(await change(77, '하나')) === '409,name,taken', old);

  // ---- deleting ----
  Date.now = realNow; await post(80, 'blackjack5', 500, who('지울이')); await post(80, 'link', 5, {});
  const gone = await call(rank, { do: 'forget', game: 'blackjack5', device: dev(80) }), back = await post(80, 'blackjack5', 600, who('딴사람'));
  say('삭제: 이름·뒷자리·모든 줄이 지워지고 이름은 비워짐', gone.ok && !gone.me && gone.rank === null && (await get(80, 'link')).rank === null && !JSON.stringify(await run(['HGETALL', 'rkp2:live'])).includes(dev(80)) && (await change(81, '지울이')).ok, gone);
  say('삭제해도 15일 제한은 피할 수 없음', back.reason === 'wait' && back.days === 15, back);
  Date.now = realNow;
}

(async () => {
  global.fetch = fake.fetch; await suite('모의 저장소', async (c) => fake.run(c));
  if (spawnSync('redis-server', ['--version']).error) console.log('   redis-server가 없어 실제 저장소 시험은 건너뜀');
  else {
    const port = 7000 + (process.pid % 2000), proc = spawn('redis-server', ['--port', port, '--save', '', '--appendonly', 'no', '--bind', '127.0.0.1'], { stdio: 'ignore' });
    for (let i = 0; i < 50; i++) { if (await new Promise((ok) => { const s = net.connect(port, '127.0.0.1', () => { s.end(); ok(true); }); s.on('error', () => ok(false)); })) break; await new Promise((r) => setTimeout(r, 100)); }
    const db = realStore(port); global.fetch = db.fetch;
    try { await suite('실제 Redis', db.one); } finally { db.end(); proc.kill(); }
  }
  console.log(failed ? `❌ ${failed} failed` : '✅ rank profile passed'); process.exit(failed ? 1 : 0);
})();
