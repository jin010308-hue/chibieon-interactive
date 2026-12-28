#!/usr/bin/env node
// Nickname rules of the world ranking (api/_names.js): brackets and profanity refused, ordinary names let through. No browser, < 1 s.
// Usage: node tests/rank-names.test.js   (exit 1 on failure)
const { checkName, shownName } = require('../api/_names.js');
let failed = 0;
const check = (title, wrong) => { console.log(`${wrong.length ? '❌' : '✅'} ${title}${wrong.length ? ` — ${JSON.stringify(wrong)}` : ''}`); if (wrong.length) failed++; };
const why = (n) => checkName(n).why || 'ok', not = (want, names) => names.filter((n) => why(n) !== want);

const brackets = ['메타몽(나)', '메타몽(나', '나)', '메타몽（나）', '메타몽[나]', '메타몽［나］', '메타몽{나}', '메타몽<나>', '메타몽＜나＞', '메타몽【나】', '메타몽〔나〕', '메타몽「나」', '메타몽『나』', '메타몽〈나〉', '메타몽《나》',
  '메타몽⟨나⟩', '메타몽⁽나⁾', '메타몽₍나₎', '메타몽❨나❩', '메타몽❪나❫', '메타몽﹙나﹚', '메타몽﴾나﴿', '메타몽㈏', '메타몽⑴', '메타몽‹나›', '메타몽«나»', 'Ditto(me)', '小明（我）', '메타몽\u200b(나)'];
check(`괄호 ${brackets.length}종 거부`, not('bracket', brackets));

const bad = {
  한국어: ['시발', '씨발', '씨발놈아', '시 발', '시.발', '시1발', '시_발', '시🔥발', '시\u200b발', '시\u3164발', 'ㅅㅣㅂㅏㄹ', 'ㅅㅂ', 'ㅅ ㅂ', 'ㅆㅂ', '시ㅂㅏㄹ', '시바ㄹ', '씨이발', '씨이이발', '씨빨', '씨팔', '쒸발', '쉬발', 'ㅅ1발', 'ㅆl발', 'c발', 'C8 씨8', '시bal', '치비시발', '다 시발', '둘다 시발',
    '병신', '병 신', '븅신', 'ㅂㅅ', 'ㅄ', '지랄', 'ㅈㄹ', '개새끼', '개 새 끼', '개색기', '개쉐키', '7ㅐ새끼', 'ㄱㅅㄲ', '이새끼', '미친놈', '좆', '좆밥', '존나', '족같은', '니애미', '느금마', '엠창', '섹스', '보지', '왕자지', '창녀', '강간', '닥쳐', '썅년', '씹새끼', '야동', '짱깨', '틀딱', '일베', '관리자', '운영자'],
  영어: ['fuck', 'FUCK', 'f u c k', 'f.u.c.k', 'fuuuck', 'f*ck', 'fck', 'fvck', 'ｆｕｃｋ', 'ⓕⓤⓒⓚ', '𝓯𝓾𝓬𝓴', '🇫🇺🇨🇰', 'fuсk', 'fück', 'h1tler', 'Hitler', 'fucker', 'yo shit', 'bullshit', 'horseshit', 'shit', 'sh1t', '$hit', 'sh!t', 'sh*t', 'bitch', 'b1tch', 'b*tch', 'ass', 'a$$', 'a55', 'asshole', 'dick', 'd1ck', 'cunt', 'nigger', 'n1gga', 'porn', 'pussy', 'sex', 'admin', 'Adm1n', 'sibal', 'ssibal', 'tlqkf', 'whore', 'faggot'],
  중국어: ['操你妈', '操 你 妈', '肏', '傻逼', '傻.逼', '傻屄', '傻比', '煞笔', '煞筆', '他妈的', '他媽的', '尼玛', '王八蛋', '婊子', '鸡巴', '雞巴', '機掰', '雞掰', '幹你娘', '干你娘', '幹你', '靠北', '賤人', '贱人', '白痴', '智障', '脑残', '腦殘', 'cnm', 'nmsl', 'SB', '你sb', '草你媽'],
  일본어: ['ちんこ', 'チンコ', 'ﾁﾝｺ', 'ち ん こ', 'ちーんこ', 'ちんぽ', 'まんこ', 'マンコ', '死ね', 'しね', 'シネ', 'くそ', 'クソ', 'クソ野郎', '殺す', 'きちがい', 'うんこ', 'キンタマ', 'セックス'],
  베트남어: ['địt', 'địt mẹ', 'ĐỊT', 'đ.ị.t', 'lồn', 'cặc', 'buồi', 'đéo', 'đĩ', 'đụ má', 'đm', 'đcm', 'dcm', 'vcl', 'vkl', 'clgt', 'dit me', 'ditme']
};
for (const [lang, names] of Object.entries(bad)) check(`비속어 ${lang} ${names.length}개 거부`, not('word', names));

const good = {
  한국어: ['메타몽', '치비팬', '치비언', '이진', '시발점', '시발역', '다시발견', '다시 발레', '7시발표', '3시 발차', '아저씨발', '솜씨발휘', '슈발리에', '시바견', '시바이누', '팔등신', '8등신', '질병신고', '무지개색', '무지개색기린', '번개같은', '새끼고양이', '새끼판다', '아기새끼곰', '고양이새끼', '호랑이새끼',
    '보지마', '바보지수', '바보 지수', '여자 지민', '혼자 지내', '자지마', '잠자지마', '미니미', '가족같은', '생일베스트', '메갈로돈', '건강간식', '전염병', '애널리스트', '졸라맨', '에섹스', '존나단', '조나단', 'ㅋㅋㅋ', 'ㅎㅎ', 'ㅇㅈㅎ', 'ㅈㅂㅅ', 'ㅠㅠ', '하ㅋㅋ', '감자칩', '럭키세븐', '새우깡', '개나리', '지개', '언니엄마', '18년생', '용띠88', '시8분', '미친존재감', '족발', '씨앗', '씹는맛', '십팔번', '도시락', '택시발견', '감염병', '화염병', '닥쳐온다', '곱씹'],
  영어: ['Ditto', 'class', 'glass', 'bass', 'grass', 'assassin', 'Cassie', 'cocktail', 'peacock', 'Hancock', 'title', 'analyst', 'grape', 'hello', 'Scunthorpe', 'cucumber', 'Dickens', 'Essex', 'badminton', 'shiitake', 'push it', 'night', 'Niger', 'therapist', 'Fukuoka', 'Fukui', 'pussycat', 'document', 'circumflex', 'Player455', '455', '1004', 'A+', 'Mr.Lee', 'J-Hope', 'o_O', 'Kim 77', 'Sussex', 'button', 'Phuket', 'SBS', 'Jonna', 'Michelle', 'Matsushita', 'Yoshito', 'Toshitaka', 'SB Kim', 'Penistone', 'Shiite', 'Whittier', 'tilts', 'UCL', 'administer', 'Fukuda', 'as'],
  중국어: ['小明', '操场', '早操你好', '今日你好', '他妈妈', '你妈妈', '媽媽', '逼真', '饼干', '餅乾', '草莓', '王小明', '日出', '死神', '開心', '几把刀', '去玩', '印度支那', '林阴道'],
  일본어: ['さくら', 'パチンコ', 'ロマンコメディ', 'やくそく', 'シネマ', 'コロ助', 'マンゴー', 'うんこう', 'いきちがい', 'よしね', 'シーネ', 'たろう', '花子', 'チビオン', 'ぼくそう', '満開', 'ジャクソン', 'エリクソン', 'ガチンコ', 'エセックス', 'フォークソング', 'ダクソ'],
  베트남어: ['Phúc', 'Phuc Khang', 'PhucKhang', 'Bích', 'Dũng', 'lồng đèn', 'cúm', 'các bạn', 'buổi sáng', 'buồn', 'Đức', 'đĩa', 'đụng', 'Hạ Long', 'Nguyễn', 'cute', 'lon bia'],
  기타: ['👨‍👩‍👧', '❤️치비❤️', '★별★', 'Ünal', 'Анна', '행운7', '12345', '-_-', '^^']
};
for (const [lang, names] of Object.entries(good)) check(`평범한 이름 ${lang} ${names.length}개 통과`, not('ok', names).map((n) => [n, why(n)]));

check('빈 이름, 안 보이는 글자뿐인 이름, 11자 거부', not('length', ['', '   ', '\u200b\u200b', '\u3164', '\u2800', '열한글자이름입니다요오', null, undefined]));
check('안 보이는 글자는 빼고 저장, 이모지는 그대로', [['치비\u202e팬', '치비팬'], ['👨‍👩‍👧', '👨‍👩‍👧'], ['  치비   팬 ', '치비 팬']].filter(([a, b]) => checkName(a).name !== b));
check('예전 이름 표시: 괄호는 빼고, 비속어는 ***, 나머지는 그대로', [['메타몽(나)', '메타몽나'], ['메타몽㈏', '메타몽'], ['(나)', '나'], ['((', '익명'], [null, '익명'], ['씨발', '***'], ['씨(발', '***'], ['치비팬', '치비팬']].filter(([a, b]) => shownName(a) !== b));
const t = Date.now(); for (let i = 0; i < 2000; i++) checkName(['ㅅㅣㅂㅏㄹㄹㄹㄹㄹ', 'ssssssssss', '시이이이이이이이이이', 'fffuuuuuuu'][i % 4]);
check('긴 반복 글자에도 느려지지 않음', Date.now() - t < 2000 ? [] : [Date.now() - t]);
console.log(failed ? `❌ ${failed} failed` : '✅ rank names passed');
process.exitCode = failed ? 1 : 0;
