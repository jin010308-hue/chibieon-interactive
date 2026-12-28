// Nickname rules of the world ranking (user 12-28): no brackets, because the page writes "(나)" behind the player's own line and
// nobody may fake it, and no profanity. api/rank.js runs this on the server; the page only shows the reason.
// Vercel does not turn files that start with "_" into an address, so the word list is not served.
//
// How a word is found: the name is read once per script, with look-alikes undone (split Korean letters, 1 for i, full-width
// letters...). A match inside one word counts. A match that runs over a space counts only when it starts and ends on word edges:
// "시 발" is caught, "다시 발레" is not. Every pattern that also occurs in ordinary words carries its exceptions; when one is added or
// changed, add the ordinary words next to it to the list in tests/rank-names.test.js.
// No list catches everything. A missed word = one new pattern here.

const MAX = 10;
// Every opening or closing mark in Unicode, angle brackets, and the pieces of tall brackets
const BRACKET = /[\p{Ps}\p{Pe}<>\u2039\u203a\u00ab\u00bb\u239b-\u23b3]/u;
// Nothing to see: zero-width marks (not the joiner inside emoji), direction marks, Hangul fillers, blank braille
const INVISIBLE = /[\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b\u200c\u200e\u200f\u202a-\u202e\u2060-\u206f\u2800\u3164\ufeff\uffa0\ufff9-\ufffb\u{e0000}-\u{e0fff}]|(?<!\p{Extended_Pictographic}\ufe0f?|\p{Emoji_Modifier})\u200d|\u200d(?!\p{Extended_Pictographic})/gu;

// ---- Hangul ----
const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'], JUNG = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
const JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
// Loose letters become the plain keyboard letters (ㄱ), however they were typed: half-width, circled, or the old combining kind
function plainJamo(ch) {
  const c = ch.codePointAt(0);
  if (c >= 0x1100 && c <= 0x1112) return CHO[c - 0x1100];
  if (c >= 0x1161 && c <= 0x1175) return JUNG[c - 0x1161];
  if (c >= 0x11a8 && c <= 0x11c2) return JONG[c - 0x11a7];
  return ch;
}
// "ㅅㅣㅂㅏㄹ", "시바ㄹ" -> "시발"
function joinJamo(text) {
  const out = [], chars = [...text];
  const open = () => { const p = out[out.length - 1]; return p && p.length === 1 && /[가-힣]/.test(p) && (p.charCodeAt(0) - 0xac00) % 28 === 0 ? p : null; };
  chars.forEach((c, i) => {
    const next = JUNG.includes(chars[i + 1]);
    if (CHO.includes(c) && next) out.push(String.fromCharCode(0xac00 + (CHO.indexOf(c) * 21 + JUNG.indexOf(chars[i + 1])) * 28));
    else if (JUNG.includes(c) && (CHO.includes(chars[i - 1]) || open())) return; // already in the syllable, or a stretched vowel
    else if (JONG.indexOf(c) > 0 && !next && open()) out.push(String.fromCharCode(out.pop().charCodeAt(0) + JONG.indexOf(c)));
    else out.push(c);
  });
  return out.join('');
}

// ---- one reading per script ----
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i', '|': 'i', '€': 'e', '£': 'l' };
const TWINS = { а: 'a', в: 'b', е: 'e', ё: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x', і: 'i', ѕ: 's', ј: 'j',
  α: 'a', β: 'b', ε: 'e', ι: 'i', κ: 'k', ν: 'v', ο: 'o', ρ: 'p', τ: 't', υ: 'u', χ: 'x', ı: 'i', ß: 'ss' };
function letters(name) { // lower case, look-alike letters as plain ones
  const flat = [...name.normalize('NFC')].map((ch) => {
    const c = ch.codePointAt(0);
    if (c >= 0x1f1e6 && c <= 0x1f1ff) return String.fromCharCode(97 + c - 0x1f1e6);                        // flag letters
    if (c >= 0x1f150 && c <= 0x1f189 && (c - 0x1f150) % 32 < 26) return String.fromCharCode(97 + (c - 0x1f150) % 32); // white on black
    return c >= 0x3131 && c <= 0x318e ? ch : [...ch.normalize('NFKC')].map(plainJamo).join('');
  }).join('').normalize('NFC').toLowerCase();
  return /[a-z]/.test(flat) ? [...flat].map((c) => TWINS[c] || c).join('') : flat;
}
const only = (text, keep) => [...text].filter((c) => c === ' ' || keep.test(c)).join('');
const bare = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/ø/g, 'o');
function readings(name) {
  const t = letters(name).replace(/\s+/g, ' ');
  // 1, l, | after a loose consonant stand for ㅣ, r for ㅏ, h for ㅐ; 7 before ㅐ for ㄱ
  const drawn = t.replace(/([ㄱ-ㅎ])[1l|!i]/g, '$1ㅣ').replace(/([ㄱ-ㅎ])r/g, '$1ㅏ').replace(/7(?=[ㅐh])/g, 'ㄱ').replace(/ㄱh/g, 'ㄱㅐ');
  const hangul = only(drawn, /[가-힣ㄱ-ㅣ]/);
  const words = (s) => s.replace(/[^\p{L}\p{M}]+/gu, ' ');
  const noDigits = words(t.replace(/\d/g, ''));
  const leet = words(t.split(' ').map((w) => (/[a-z]/.test(w) ? [...w].map((c) => LEET[c] || c).join('') : w)).join(' '));
  const kana = [...t].map((c) => (/[ァ-ヶ]/.test(c) ? String.fromCharCode(c.charCodeAt(0) - 0x60) : c)).join('');
  return {
    mixed: [t.replace(/[^\p{L}\p{M}\d ]/gu, '')], hangul: [...new Set([hangul, joinJamo(hangul)])],
    word: [noDigits, leet], latin: [bare(noDigits), bare(leet)],
    han: [only(t, /\p{Script=Han}/u)], kana: [only(kana, /[ぁ-ゖー\p{Script=Han}]/u)]
  };
}

// ---- the lists ----
// Latin words: every letter may be repeated ("fuuuck"); i/l and u/v count as the same
const spell = (list) => list.map((w) => w.replace(/^((?:\(\?<?!.*?\))*)([a-z]+)/, (_, before, word) =>
  before + [...word].map((c) => `${{ i: '(?:i+|l+)', l: '(?:i+|l+)', u: '[uv]+', v: '[uv]+' }[c] || `${c}+`}`).join('')));
const list = (words) => new RegExp(words.join('|'), 'gu');

const ANYWHERE = {
  hangul: list([
    // 시발 and its spellings. Ordinary: 시발점, 7시발표, 다시발견, 아저씨발, 솜씨발휘, 슈발리에, 시바견
    '(?<![다도택즉몇혹역])시이*발(?![점역자표송행매생견전권차령명효휘소관])', '시이*발(?=[놈년롬련]|새끼)',
    '(?<![저가솜글날맘맵불말])씨이*[발빨팔벌](?![휘표])', '씨이*[발빨팔](?=[놈년롬련]|새끼)', '(?<![다도택즉역])시[빨팔](?=[놈년]|$)',
    '[쉬쒸씌싀쓰]발(?=$|[놈년아])', '쓔발', '슈발(?![리블르])', '[시씨]바(?=알|새끼|[놈년])', '씨바(?=$|[아ㄹ])', '[시씨]벌(?=$|[놈년])', '[시씨]부[랄럴]', '씨뱅', '썅',
    '씹(?=새|년|놈|창|할|질|탱|귀|치|물|알)', '(?<![곱되])씹(?=$)', '십[새쌔]끼', '십창',
    '(?<!질)병신(?![고청])', '[븅뵹]신', '빙신', '병싄', '지[랄럴]', '쥐랄', '옘병', '(?<![전감화])염병(?=$|[할하])', '육시랄',
    // 새끼 alone is also a baby animal; 무지개색 기린, 번개같은
    '(?<![지날번베])개[새섀쌔쉐셰색][끼키기]', '개쉐', '개시키', '개자식', '(?<![두세네])개놈', '개년(?=$|[아들])', '(?<![번지날베])개같[은네]', '개잡[놈년]', '(?<![양랑숭동])이새끼', '[저그발친]새끼', '새끼야',
    '호로[새자]', '후레자식', '미친[놈년개]', '[쌍잡][놈년]', '화냥년',
    '좆', '좃', '졷', '존나(?!단)', '조까(?=$|[라])', '족까', '(?<!가)족같', '빠구리', '딸딸이', '부랄', '불알', '후장', '젖탱', '빨통',
    '니미[럴씨]', '니[애에][미비]', '느그?[애에]미', '느금마?', '늑음마', '[엠앰]창', '[애에]미(?=뒤|없|창|죽)', '애비(?=뒤|없|죽)', '(?<!언)니엄마',
    '(?<![에서])[섹쎅][스쓰](?!텟)', '[보자]지[털년물]', '개[보자]지', '백보지', '창[녀년]', '걸레[년놈]', '갈보', '매춘', '(?<![건한])강간(?!식)', '성폭행', '몰카', '야동', '페니스', '애널(?!리)',
    '뒈[져지질졌]', '나가뒤져', '(?<![부어])닥쳐(?![오온왔올])', '아가리(?=닥|싸|$)',
    '한남충', '김치녀', '된장녀', '맘충', '틀딱', '전라디언', '쪽[바발][리이]', '짱깨', '짱꼴라', '깜둥이', '(?<![생])일베(?![스리이르네개타베])', '메갈(?!로)',
    '관리자', '운영자',
    // first letters only; three-letter initials of people's names stay free
    '(?<![ㄱ-ㅎ])(?:ㅅㅂ|ㅆㅂ|ㅂㅅ|ㅈㄹ|ㅅㄲ|ㅈㄴ)(?![ㄱ-ㅣ])', '[ㅅㅆ]ㅂ(?=ㄴ|ㄹㅁ|ㅅㄲ|[놈년])', 'ㄱㅅㄲ', 'ㅄ', '[시씨]ㅂ(?![ㅏ-ㅣ])', 'ㅈ같', 'ㅗㅗ'
  ]),
  mixed: list(['(?<![a-z])c발', '[씨ㅅㅆ]8', '시8(?=$|[놈년])', '18[놈련]', '[시씨][bv]al', '^sb$', '(?<=\\p{Script=Han})sb', '^sb(?=\\p{Script=Han})']),
  latin: list(spell([
    'fuck', 'fck(?=$|i|e|u|y)', 'fuk(?=$|e|in)', 'motherf', '(?!shiite)(?<![aou]|mi)shit(?!a)', 'bitch', 'biatch', 'nigger', 'nigga', 'faggot', '(?<!s)cunt', 'whore', 'slut', 'pussy(?!cat|wil)', 'asshole', 'arsehole', 'dickhead',
    'bastard', 'retard(?!an)', 'blowjob', 'handjob', 'dildo', 'penis(?!t)', 'vagina', 'porn', 'cocksuck', 'jackass', 'dumbass',
    'admin(?!ton|iste)',
    // Korean in Latin letters, and typed with the keyboard left on English (tlqkf = 시발)
    'sibal(?!anc)', 'shibal', 'byungsin', 'byeongsin', 'gaesaek', 'gaesek', 'saekki', 'jiral', 'tlqkf', 'qudtls', 'wlfkf', 'rotorl',
    'ditme', 'ditconme', 'cyka', 'blyat'
  ]).concat('(?<!w)h[i1]tler')),
  word: list(['địt', 'đjt', 'lồn(?!g)', 'cặc', 'buồi', 'đéo', 'cứt(?!e)', 'đụ(?=má|mẹ)']),
  han: list([
    '(?<![体體早])操[你他]', '肏', '屄', '艹', '草你[妈媽]', '傻[逼比币幣叉]', '煞[笔筆]', '[妈媽]的(?=$|逼)', '[他你][妈媽](?=的|逼|死)', '尼[玛瑪]', '死全家', '去死', '王八蛋', '婊子', '[鸡雞][巴八掰]', '[机機]掰', '屌',
    '[贱賤][人货貨]', '[骚騷][货貨逼]', '狗日', '(?<![今明昨生每节節])日你', '[幹干][你您][娘妈媽老]', '幹[你您]', '靠北', '臭逼', '牛逼', '妓女', '[强強][奸姦]', '(?<!林)[阴陰][道茎莖]', '白[痴癡]', '智障', '[脑腦][残殘]', '(?<!度)支那', '畜生', '糞', '売春'
  ]),
  // Ordinary: パチンコ, ロマンコメディ, ジャクソン (くそ only as a whole word or in fixed insults), うんこう, シネマ, コロ助
  kana: list(['(?<![ぱが])ちー*んー*[こぽ](?!ろ)', '(?<!ろ)まー*んー*こ(?!う|め)', 'くー*そ(?=野郎|やろ|ばば|じじ|がき|げー|っ?たれ|わろ|りぷ|まじ)', '下手くそ', '(?<![とせ])うんこ(?!う)', '死ね', '殺す', 'ぶっころ', 'ころすぞ', '(?<!い)きちがい', '気違い', 'やりまん', 'きんたま', '(?<![えさ])せっくす', 'くたばれ'])
};
// Only as a whole word: these letters also sit inside ordinary ones (class, cocktail, title, 보지마, 혼자지내)
const WHOLE = {
  hangul: list(['[왕개]?자지', '보지', '자위', '뒤져']),
  word: list([...spell(['ass', 'arse', 'cum', 'dick', 'cock', 'tits?', 'anal', 'rape', 'rapist', 'fag', 'sex', 'sexy?', 'milf', 'phuck', 'sht', 'btch', 'nazi', 'kkk', 'stfu']),
    'cnm', 'nmsl', 'tmd', 'dcm', 'dmm', 'vcl', 'vkl', 'clgt', 'duma', 'đĩ', 'đụ', 'đm', 'đcm', 'đmm', 'dit me', 'сука', 'хуй', 'блять', 'пизда']),
  kana: list(['しね', 'くそ', 'ころす'])
};

function finds(text, re, whole) {
  // Word by word as well: in "다 시발" the exception for 다시발(견) must not look over the space
  const parts = text.trim().split(/ +/);
  if (parts.length > 1 && re !== ANYWHERE.mixed && parts.some((w) => finds(w, re, whole))) return true;
  const starts = new Set([0]), ends = new Set();
  let joined = '';
  parts.forEach((w) => { starts.add(joined.length); joined += w; ends.add(joined.length); });
  for (const m of joined.matchAll(re)) {
    const a = m.index, b = a + m[0].length;
    if (b === a) continue;
    const edges = starts.has(a) && ends.has(b);
    let split = false;
    for (let i = a + 1; i < b; i++) if (starts.has(i)) split = true;
    if (edges || (!whole && !split)) return true;
  }
  return false;
}
function hasBadWord(name) {
  const read = readings(name);
  return [[ANYWHERE, false], [WHOLE, true]].some(([lists, whole]) =>
    Object.keys(lists).some((k) => read[k].some((text) => finds(text, lists[k], whole))));
}
// NFKC also opens up single characters that contain brackets, such as ㈏ = (나)
const isBracket = (ch) => BRACKET.test(ch) || BRACKET.test(ch.normalize('NFKC'));

const tidy = (raw) => String(raw || '').normalize('NFC').replace(INVISIBLE, '').replace(/\s+/g, ' ').replace(/[\u0000-\u001f\u007f"'`\\]/g, '').trim();
// -> { name } or { why: 'length' | 'bracket' | 'word' }
function checkName(raw) {
  const name = tidy(raw);
  if (!name || [...name].length > MAX) return { why: 'length' };
  if ([...name].some(isBracket)) return { why: 'bracket' };
  if (hasBadWord(name)) return { why: 'word' };
  return { name };
}
// Names saved before these rules: the record and its score stay, only what is shown changes
function shownName(raw) {
  const name = [...tidy(raw)].filter((ch) => !isBracket(ch)).join('').trim();
  if (!name) return '익명';
  return hasBadWord(name) ? '***' : name;
}
// Two names with the same key count as one name (user 12-28: "메타몽" may exist only once). Not told apart: capital letters, spaces, full-width
// letters, Cyrillic or Greek twins, split Korean letters, punctuation, marks put on Korean letters. Emoji do make another name.
function nameKey(raw) {
  const flat = [...letters(tidy(raw))].map((c) => TWINS[c] || c).join('').replace(/(?<=[\p{Script=Hangul}\d])\p{M}+|[\ufe00-\ufe0f]/gu, '').replace(/\s+/g, '');
  const name = /[가-힣]/.test(flat) ? flat : joinJamo(flat);
  return name.replace(/\p{P}|[\^`~|]/gu, '') || name;
}
module.exports = { checkName, shownName, nameKey };
