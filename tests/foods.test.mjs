// npm test: the food table and its lookups (plan.md 4장)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as C from '../js/core.js';
import { FOODS, NAT_WORD } from '../js/texts.js';

const F = (n, extra = {}) => ({ n, cat: '곡류', aka: [], nat: '따뜻함', good: ['se'], bad: ['sy'], why: { se: '속을 데워요.' }, note: '', basis: 'trad', ...extra });

test('food table shape: categories, nature words, no clash, a reason for every good or bad', () => {
  const names = new Set();
  for (const f of FOODS) {
    assert.ok(C.CATS.includes(f.cat), f.n + ' cat');
    assert.ok(NAT_WORD[f.nat], f.n + ' nat');
    assert.ok(['trad', 'app'].includes(f.basis), f.n + ' basis');
    for (const k of [...f.good, ...f.bad]) assert.ok(C.TYPES.includes(k), f.n + ' type ' + k);
    assert.ok(!f.good.some(k => f.bad.includes(k)), f.n + ' good and bad at once');
    for (const k of [...f.good, ...f.bad]) assert.ok(f.why && f.why[k], f.n + ' why ' + k);
    for (const x of [f.n, ...(f.aka || [])]) { assert.ok(!names.has(x), 'duplicate name ' + x); names.add(x); }
  }
});

test('food reasons are whole sentences: they end with a period', () => {
  const bad = FOODS.flatMap(f => Object.entries(f.why || {}).filter(([, s]) => !/[.?]$/.test(s)).map(([k]) => `${f.n} ${k}`));
  assert.deepEqual(bad, [], 'end these with "." : ' + bad.join(', '));
});

test('food table: at least 15 per category', () => {
  for (const c of C.CATS) { const n = FOODS.filter(f => f.cat === c).length; assert.ok(n >= 15, `${c} ${n}`); }
});

test('foodFit: good / bad / mid with a reason, assembled from the nature when no why', () => {
  const f = F('찹쌀');
  assert.deepEqual(C.foodFit(f, 'se'), { fit: 'good', reason: '속을 데워요.', from: 'why' });
  assert.equal(C.foodFit(f, 'sy').fit, 'bad');
  assert.equal(C.foodFit(f, 'sy').reason, '따뜻한 성질이 이 체질에는 부담이 될 수 있어요.');
  assert.deepEqual(C.foodFit(f, 'te'), { fit: 'mid', reason: '이 체질 쪽 분류 자료가 없어요. 성질은 따뜻한 쪽이에요.', from: 'nat' });
});

test('foodsFor: grouped by category in table order, only that type', () => {
  const list = [F('a'), F('b', { cat: '과일' }), F('c', { good: ['te'], bad: [] })];
  const r = C.foodsFor(list, 'se');
  assert.deepEqual(Object.keys(r.good), ['곡류', '과일']);
  assert.deepEqual(r.good['곡류'].map(f => f.n), ['a']);
  assert.deepEqual(r.bad, {});
  assert.deepEqual(Object.keys(C.foodsFor(list, 'sy').bad), ['곡류', '과일']);
});

test('searchFoods: name or alias, partial, spaces ignored, exact first', () => {
  const list = [F('돼지 등뼈'), F('돼지고기', { aka: ['삼겹살'] }), F('찹쌀', { aka: ['찹쌀밥'] }), F('쌀')];
  assert.deepEqual(C.searchFoods(list, '돼지고기').map(f => f.n), ['돼지고기']);
  assert.deepEqual(C.searchFoods(list, '돼지').map(f => f.n), ['돼지 등뼈', '돼지고기']);
  assert.deepEqual(C.searchFoods(list, '돼지등뼈').map(f => f.n), ['돼지 등뼈']);
  assert.deepEqual(C.searchFoods(list, '삼겹').map(f => f.n), ['돼지고기']);
  assert.deepEqual(C.searchFoods(list, '쌀').map(f => f.n), ['쌀', '찹쌀']);
  assert.deepEqual(C.searchFoods(list, '  '), []);
  assert.deepEqual(C.searchFoods(list, 'ㅊ'), []); // no 초성 search
});

test('similarFoods: a known name inside the query, else two letters in common', () => {
  const list = [F('찹쌀'), F('보리'), F('보리차', { cat: '음료' })];
  assert.deepEqual(C.similarFoods(list, '찹쌀떡').map(f => f.n), ['찹쌀']);
  assert.deepEqual(C.similarFoods(list, '보리굴비').map(f => f.n), ['보리']);
  assert.deepEqual(C.similarFoods(list, '찹쌀도너츠보리').map(f => f.n), ['찹쌀', '보리']);
  assert.deepEqual(C.similarFoods(list, '쌀국수').map(f => f.n), []);
  assert.deepEqual(C.similarFoods(list, '찹스테이크').map(f => f.n), []);
});

test('real table: every food searchable by its own name', () => {
  for (const f of FOODS) assert.ok(C.searchFoods(FOODS, f.n).includes(f), f.n);
});

// W1h (논리검증.md 3장): a herb, seed or peel must not share a search hit with the food it comes from
test('search: 행인 (살구씨) does not bring up 살구 as food, and herb names are not food aliases', () => {
  assert.deepEqual(C.searchFoods(FOODS, '행인').map(f => f.n), []);
  assert.ok(!C.similarFoods(FOODS, '행인').some(f => f.n === '살구'));
  const herbs = ['행인', '살구씨', '진피', '귤껍질', '오매', '총백', '건강', '울금', '울금가루', '넙치', '초피', '제피', '포도근', '미후등', '송절', '송화'];
  for (const f of FOODS) for (const a of f.aka || []) assert.ok(!herbs.includes(a), `${f.n}: ${a}`);
});
test('safety lines live on the food (f.safe), not in one type row, and the card draws them before any type row', () => {
  const by = n => FOODS.find(f => f.n === n);
  assert.match(by('복어').safe, /조리 자격/);
  assert.match(by('은행').safe, /익혀/);
  assert.match(by('살구').safe, /살구씨/);
  for (const f of FOODS) for (const k of C.TYPES) // no safety line hidden in a per-type reason a folded card may not show
    assert.ok(!/조리 자격|날로 먹지|살구씨/.test(C.foodFit(f, k).reason), f.n + ' ' + k + ': move the safety line to f.safe');
  // amounts need a public source: no '몇 알' or '하루 n알' anywhere in the table
  assert.ok(!FOODS.some(f => [f.safe, ...Object.values(f.why || {})].some(s => /몇 ?알|하루 [^ ]+ ?알/.test(s || ''))));
  // sasang.js foodCard puts 'safe' right after the head on both card shapes (picked type or all four)
  const src = fs.readFileSync(new URL('../js/sasang.js', import.meta.url), 'utf8');
  const card = src.slice(src.indexOf('function foodCard'), src.indexOf('function searchBody'));
  assert.equal((card.match(/head, safe,/g) || []).length, 2);
});
test('search: parts people do not eat never lead to the edible card, by search or by similar names', () => {
  for (const q of ['살구씨', '행인', '살구씨앗', '복어알', '복어 간', '은행잎', '살구의 씨', '살구 씨앗', '은행의 잎', '복어의 간', '복어간이', '복어 내장']) {
    assert.equal(C.partNote(FOODS, q)?.kind, 'notFood', q);
    assert.deepEqual(C.searchFoods(FOODS, q), [], q);
    assert.deepEqual(C.similarFoods(FOODS, q), [], q);
  }
  for (const q of ['살구', '은행', '복어', '인삼차']) { // the food names themselves stay plain hits
    assert.equal(C.partNote(FOODS, q), null, q);
    assert.equal(C.searchFoods(FOODS, q)[0].n, q, q);
  }
  // 재검증 2차 1: a part name glued to more letters is another word (복어 간장 is soy sauce, not liver)
  assert.equal(C.partNote(FOODS, '복어 간장'), null);
  assert.ok(C.searchFoods(FOODS, '복어 간장').some(f => f.n === '복어'));
});
test('search: the herb note names only the herb word, and a tea name in the query means no herb note', () => {
  for (const [q, name, card] of [['인삼', '인삼', '인삼차'], ['홍삼', '홍삼', '인삼차'], ['쌍화탕', '쌍화탕', '쌍화차'], ['홍삼 효능', '홍삼', '인삼차']]) {
    const p = C.partNote(FOODS, q);
    assert.equal(p?.kind, 'herb', q); assert.equal(p.name, name, q);
    assert.deepEqual(C.searchFoods(FOODS, q).map(f => f.n), [card], q);
  }
  assert.equal(C.partNote(FOODS, '인삼차 효능'), null);
  assert.deepEqual(C.searchFoods(FOODS, '인삼차 효능').map(f => f.n), ['인삼차']);
});
test('search: herb and prescription names say they are not the tea, and are not tea aliases', () => {
  for (const [q, n] of [['쌍화탕', '쌍화차'], ['인삼', '인삼차'], ['수삼', '인삼차'], ['홍삼', '인삼차'], ['구기자', '구기자차'], ['오미자', '오미자차']]) {
    const p = C.partNote(FOODS, q);
    assert.equal(p?.kind, 'herb', q); assert.equal(p.food.n, n, q);
  }
  for (const f of FOODS) for (const h of f.herb || []) assert.ok(!(f.aka || []).includes(h), f.n + ': ' + h + ' is both herb and alias');
});
test('split sources are not marked as common (trad): the pairs 논리검증.md names', () => {
  for (const n of ['조기', '수수', '굴', '전복', '조개', '해삼', '삼계탕', '인삼차', '생강차', '계피차', '대추차', '칡차', '오미자차', '맥문동차', '솔잎차', '오가피차'])
    assert.equal(FOODS.find(f => f.n === n).basis, 'app', n);
  assert.equal(C.foodFit(FOODS.find(f => f.n === '커피'), 'te').fit, 'mid');
  // a food whose own reason says the sources split cannot carry the common (trad) badge (재검증 4: 다시마, 김)
  for (const f of FOODS) if (Object.values(f.why).some(w => /갈려|갈리|엇갈/.test(w))) assert.equal(f.basis, 'app', f.n);
});
// 재검증 5: pairs read off the 한국한의약진흥원 체질식사요법 안내문 (음식표-근거.md 6장)
test('public diet guides: 멥쌀, 메추리알, 귀리, 대구, 갈치 follow the guides, 주꾸미 no longer borrows 낙지', () => {
  const by = n => FOODS.find(f => f.n === n);
  const pairs = { 멥쌀: ['se'], 메추리알: ['sy'], 귀리: ['te'], 대구: ['te', 'se'], 갈치: ['te', 'se'] };
  for (const [n, good] of Object.entries(pairs)) assert.deepEqual(by(n).good, good, n);
  assert.ok(!/낙지/.test(by('주꾸미').why.ty));
});
// 재검증 3차 1: food name + part word with spaces removed is the part, whatever follows, unless a food word (간장) follows
test('search: part words glued to their food stay parts even with more words after', () => {
  for (const [q, name] of [['복어 간에는 독이 있나요', '복어 간'], ['복어 간에서 독 제거', '복어 간'], ['살구씨가루', '살구씨'], ['은행잎차', '은행잎'], ['복어간요리', '복어 간']]) {
    const p = C.partNote(FOODS, q);
    assert.equal(p?.kind, 'notFood', q); assert.equal(p.name, name, q);
    assert.deepEqual(C.searchFoods(FOODS, q), [], q); assert.deepEqual(C.similarFoods(FOODS, q), [], q);
  }
  for (const [q, first] of [['복어 간장', '복어'], ['살구', '살구'], ['은행', '은행'], ['복어', '복어'], ['은행 구이', '은행'], ['살구잼', '살구'],
    ['복어 간장, 볶음', '복어'], ['복어 매운탕', '복어'], ['복어 간장으로', '복어'], ['복숭아 잼', '복숭아'], ['복국', '복어'],
    ['복어 간장，볶음', '복어'], ['살 구', '살구'], ['복분자', '복분자'], ['전복 구이', '전복'], ['천도복숭아', '복숭아'],
    ['복숭아 잼', '복숭아'], ['매실청', '매실'], ['자두', '자두'], ['복숭아즙 추천', '복숭아'], ['감자 두부', '두부']]) { // 6차 2: full-width comma reads like a plain one
    assert.equal(C.partNote(FOODS, q), null, q);
    assert.equal(C.searchFoods(FOODS, q)[0]?.n, first, q);
  }
});
// 재검증 3차 2: herb words are found apart from food matches
test('search: a herb word next to a food still gets its note', () => {
  const run = q => ({ p: C.partNote(FOODS, q), found: C.searchFoods(FOODS, q).map(f => f.n) });
  let r = run('쌍화탕과 쌍화차 차이'); assert.equal(r.p?.name, '쌍화탕'); assert.ok(r.found.includes('쌍화차'));
  r = run('인삼과 꿀'); assert.equal(r.p?.name, '인삼'); assert.ok(r.found.includes('꿀'));
  r = run('인삼차 효능'); assert.equal(r.p, null); assert.deepEqual(r.found, ['인삼차']);
});
test('dev panel shows the word matches behind a search card', () => {
  const row = (q, key) => C.devRows('search', { q, foods: FOODS }).find(r => r[0] === key)[1];
  assert.match(row('인삼차 효능', 'words'), /인삼차/);
  assert.match(row('인삼과 꿀', 'herb'), /인삼/);
  assert.match(row('살구씨가루', 'part'), /살구씨/);
});
// 재검증 4차 1, 5차 1-2, 6차 1: a food with uneaten parts is plain only when its name stays whole and every other word is safe
test('search: part words anywhere in the query, every earlier repro, and plain foods still plain', () => {
  const hidden = [0x302E, 0x302F, 0xFE0F, 0x034F, 0x200B, 0x3164, 0x1160, 0xE0100].map(x => '행' + String.fromCodePoint(x) + '인가루');
  const parts = ['복숭아 씨앗 가루', '백도 씨앗 가루', '매실 씨 분말', '자두 씨 가루', '앵두 씨', '매 실 씨', // 8차
    '참복 간', '자주복의 간', '황복 알', '까치복 난소', ...hidden, // 7차
    '살 구 씨', '은 행나무 잎 볶음', '백 과 잎', '행​인가루', '행 인 가루', '은행나무의 잎볶음', // 6차
    '복 간 장조림', '복 알찜', '복어 쓸개 볶음', '행인가루', // 5차
    '복어 간 장조림', '은행나무 잎 볶음', '복어의 난소', '살구 열매의 씨', // 4차
    '복어 간에는 독이 있나요', '복어 간에서 독 제거', '살구씨가루', '은행잎차', '복어간요리', // 3차
    '살구의 씨', '은행의 잎', '복어의 간', '복어간이', '살구 씨앗', '복어 내장', // 2차
    '살구씨', '행인', '살구씨앗', '복어알', '복어 간', '은행잎']; // 1차
  for (const q of parts) {
    assert.equal(C.partNote(FOODS, q)?.kind, 'notFood', q);
    assert.deepEqual(C.searchFoods(FOODS, q), [], q); assert.deepEqual(C.similarFoods(FOODS, q), [], q);
  }
  for (const [q, first] of [['복어 간장', '복어'], ['살구', '살구'], ['은행', '은행'], ['복어', '복어'], ['은행 구이', '은행'], ['살구잼', '살구']]) {
    assert.equal(C.partNote(FOODS, q), null, q);
    assert.equal(C.searchFoods(FOODS, q)[0]?.n, first, q);
  }
  for (const f of FOODS) { // every food name searched as is: its own card first, no note
    assert.equal(C.searchFoods(FOODS, f.n)[0], f, f.n);
    assert.equal(C.partNote(FOODS, f.n), null, f.n);
  }
});
// 재검증 4차 2: several herbs, several notes and cards
test('search: two herb words give two notes and both cards', () => {
  for (const q of ['홍삼과 쌍화탕', '쌍화탕과 홍삼']) {
    const t = C.searchTrace(FOODS, q);
    assert.deepEqual(t.herbs.map(h => h.name).sort(), ['쌍화탕', '홍삼'], q);
    assert.deepEqual(C.searchFoods(FOODS, q).map(f => f.n).sort(), ['쌍화차', '인삼차'], q);
  }
});
// 재검증 6차: one cleaner for every search function
test('search: normQuery turns full-width signs, invisible marks and punctuation into plain spaced text', () => {
  assert.equal(C.normQuery('복어 간장，볶음'), '복어 간장 볶음');
  assert.equal(C.normQuery('행​인﻿가루⁠'), '행인가루');
  assert.equal(C.normQuery('  Salgu!!  씨?'), 'salgu 씨');
});
// 재검증 7차 1: foods with uneaten parts are never suggested; their card needs the name itself
test('search: suggestions never offer 살구, 은행 or 복어', () => {
  for (const q of ['참복', '행복', '자주복 요리법', '살 구이 맛집', '은행원', '복어 간장']) {
    assert.ok(!C.similarFoods(FOODS, q).some(f => (f.parts || []).length), q);
  }
});
// 재검증 8차 2: stone fruits carry the seed note on their own card
test('search: stone fruit cards show the seed safety line', () => {
  for (const n of ['복숭아', '매실', '자두', '앵두', '살구']) assert.match(FOODS.find(f => f.n === n).safe, /씨/, n);
});
// 재검증 9차: shared safety scope line, safety lines on foods with clear public guidance, names at a word start
const R9q = ['감자 싹', '감자 초록 껍질', '감자 새싹 튀김', '생고사리 무침', '안 데친 고사리', '생토란', '생토란대', '날콩', '날팥', '생대두', '안 익힌 검은콩', '생녹두 분말', '덜 익힌 강낭콩', '생도토리', '생도토리 가루',
  '사과 씨 분말', '사과씨 차', '사과 씨앗', '아오리 씨 분말', '소라 침샘', '참소라 타액선', '삐뚤이소라 내장', '장어 피', '뱀장어 혈액', '민물장어 회', '자연산 붕어 회', '잉어 생식', '가물치 회', '생미꾸라지',
  '민물 참게 생식', '참게장 생것', '생닭고기 회', '오리고기 생식', '생돼지고기 회', '살균 안 한 달걀 생식', '비살균 생우유', '생닭 육회', '생돼지간', '생소간', '날메추리알', '가열조리용 굴 생식', '가열용 석화 회',
  '채취 금지 해역 자연산 홍합', '채취 금지 해역 멍게', '패류독소 기준 초과 전복', '곰팡이 핀 쌀', '곰팡이 핀 땅콩', '곰팡이 핀 콩', '곰팡이 핀 커피 원두', '곰팡이 핀 옥수수', '곰팡이 핀 현미', '상온에 오래 둔 참치회',
  '상온 방치 고등어 구이', '쓴맛 나는 방울토마토', '독미나리', '미국자리공 더덕', '야생 표고버섯과 비슷한 독버섯', '토마토 잎', '돌 전 아기 꿀', '영아 꿀', '1세 미만 벌꿀', '생숙주', '날콩나물', '생표고버섯', '날표고', '미숙한 매실 생것'];
test('search: every 9th-round query shows the scope line, a part note or a card safety line, and no suggestions', () => {
  for (const q of R9q) {
    const shown = C.riskWords(FOODS, q).length > 0 || C.partNote(FOODS, q)?.kind === 'notFood' || C.searchFoods(FOODS, q).some(f => f.safe);
    assert.ok(shown, q); assert.deepEqual(C.similarFoods(FOODS, q), [], q);
  }
  assert.ok(!C.searchFoods(FOODS, '아오리 씨 분말').some(f => f.n === '오리고기'));
  for (const q of ['생강차', '회향', '피망', '복숭아 잼', '감자조림', '고사리나물', '독감에 좋은 음식', '생강']) assert.deepEqual(C.riskWords(FOODS, q), [], q);
  for (const f of FOODS) for (const x of [f.n, ...(f.aka || [])]) if (x !== '생간') assert.deepEqual(C.riskWords(FOODS, x), [], x);
  for (const n of ['감자', '고사리', '토란', '콩', '검은콩', '팥', '녹두', '사과', '꿀', '굴', '조개', '홍합', '장어', '붕어', '잉어', '미꾸라지', '가물치', '소라', '숙주', '콩나물'])
    assert.ok(FOODS.find(f => f.n === n).safe, n);
});
// 재검증 10차: only fully understood searches go without the scope line; suggestions only for a one-word typo
const R10q = ['안삶은토란대', '삶지 않은 도토리', '아오리씨 가루', '아오리씨', '아 오 리씨 가루', '참게회', '참게장 비가열', '익히지 않은 닭고기', '닭고기미가열', '닭고기덜익음', '미살균 우유',
  '쓴 방울토마토', '쓴 방울 토마토', '밤새 실온 고등어', '실온에 오래 둔 고등어', '상한 고등어', '변질된 참치', '부패한 땅콩', '쓴토마토', '상한참치회', '독특한 고구마', '피로 회복'];
test('search: anything not understood gets the scope line; understood searches stay plain', () => {
  for (const q of R10q) {
    const shown = C.searchScope(FOODS, q) || C.partNote(FOODS, q)?.kind === 'notFood' || C.searchFoods(FOODS, q).some(f => f.safe);
    assert.ok(shown, q);
    if (q.includes(' ')) assert.deepEqual(C.similarFoods(FOODS, q), [], q);
  }
  for (const q of ['아오리씨', '아오리씨 가루']) assert.ok(!C.searchFoods(FOODS, q).some(f => f.n === '오리고기') && !C.similarFoods(FOODS, q).some(f => f.n === '오리고기'), q);
  for (const q of ['복숭아 잼', '감자조림', '고사리나물', '생강차', '사과 효능', '고등어 구이', '홍삼과 쌍화탕', '인삼차 효능']) {
    assert.equal(C.understood(FOODS, q), true, q); assert.equal(C.searchScope(FOODS, q), false, q);
  }
  for (const f of FOODS) { assert.equal(C.searchScope(FOODS, f.n), false, f.n); assert.equal(C.searchFoods(FOODS, f.n)[0], f, f.n); }
  assert.equal(C.partNote(FOODS, '피로 회복'), null); assert.equal(C.partNote(FOODS, '참복 간')?.kind, 'notFood');
  assert.equal(C.understood(FOODS, '닭고기미가열'), false); assert.equal(C.understood(FOODS, '감자조림'), true);
});
// 재검증 11차 1: a card opened from a suggestion chip keeps the scope line
test('search: suggestions only come with the scope line, and the card they open keeps it', () => {
  for (const q of ['참게회', '쓴토마토', '상한참치회', '상한우유', '상한계란', '쉰우유', '상한두부', '쓴오이', '민물게회', '냉장안한우유']) {
    const like = C.similarFoods(FOODS, q);
    if (like.length) assert.ok(C.searchScope(FOODS, q), q);
    for (const f of like) assert.ok(C.showScope(FOODS, f.n, true) || f.safe, q + ' -> ' + f.n);
  }
  assert.equal(C.showScope(FOODS, '사과'), false);
  assert.equal(C.searchScope(FOODS, '생선구이'), false); // 11차 2
  for (const q of ['생선구이', '사과', '감자조림']) assert.deepEqual(C.similarFoods(FOODS, q), [], q); // understood: no suggestions
});
