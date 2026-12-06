// npm test: scoring rules of the 사상 self check (plan.md 3장)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/core.js';
import { EXAMPLES } from './examples.mjs';

// a person who always picks the answer that leans most toward k (or 모름 / 아니다 when none does)
function typical(k) {
  return Object.fromEntries(C.QUESTIONS.map(q => {
    let best = 0, at = q.part === 'mind' ? 2 : q.opts.length - 1;
    q.opts.forEach((o, i) => { const l = o.w[k] - C.TYPES.filter(x => x !== k).reduce((s, x) => s + o.w[x], 0) / 3; if (o.w[k] > 0 && l > best) { best = l; at = i; } });
    return [q.id, at];
  }));
}

test('26 questions within 20..28, every type reachable from body, life and mind', () => {
  assert.ok(C.QUESTIONS.length >= 20 && C.QUESTIONS.length <= 28, String(C.QUESTIONS.length));
  assert.equal(C.QUESTIONS.length, 26);
  assert.equal(new Set(C.QUESTIONS.map(q => q.id)).size, C.QUESTIONS.length);
  for (const k of C.TYPES) assert.ok(C.MAX[k] > 0, k);
});

test('every option weight is a number 0..3 for the four types; single choice ends with 잘 모르겠어요 = 0', () => {
  for (const q of C.QUESTIONS) {
    assert.ok(q.opts.length >= 3 && q.opts.length <= 5, q.id);
    for (const o of q.opts) {
      assert.deepEqual(Object.keys(o.w).sort(), [...C.TYPES].sort(), q.id);
      for (const k of C.TYPES) assert.ok(o.w[k] >= 0 && o.w[k] <= 3, `${q.id} ${o.t} ${k}`);
      assert.ok(o.unknown || ['trad', 'later', 'app'].includes(o.src), q.id + ' src');
    }
    if (q.part === 'mind') assert.deepEqual(q.opts.map(o => o.t), ['그렇다', '보통', '아니다']);
    else { const last = q.opts.at(-1); assert.ok(last.unknown && C.TYPES.every(k => last.w[k] === 0), q.id); }
  }
});

test('statements: 보통 is half of 그렇다, 아니다 is 0', () => {
  const q = C.qById.dwell;
  assert.deepEqual(q.opts.map(o => o.w.se), [2, 1, 0]);
  const own = C.qById.own;
  assert.deepEqual(own.opts.map(o => o.w.ty), [2, 1, 0]);
});

test('max possible score per type differs, so scores are normalized by it', () => {
  assert.deepEqual(C.MAX, { ty: 18, te: 43, sy: 44, se: 50 });
  // fewer raw points still rank 태양인 first: they weigh more against a smaller maximum
  const j = C.judge({ frame: 3, voice: 3, walk: 3, digest: 3, build: 1, eyes: 2, talk: 1, skin: 1, hands: 0 });
  assert.equal(j.raw.ty, 9); assert.ok(j.raw.se > j.raw.ty);
  assert.ok(Math.abs(j.norm.ty - 9 / 18) < 1e-12 && Math.abs(j.norm.se - j.raw.se / 50) < 1e-12);
  assert.equal(j.first, 'ty');
});

test('a typical answerer of each type gets that type first, not 경계형', () => {
  for (const k of C.TYPES) {
    const j = C.judge(typical(k));
    assert.equal(j.status, 'ok', k); assert.equal(j.first, k, k); assert.equal(j.border, false, k); assert.equal(j.lowData, false, k);
    assert.equal(j.rare, k === 'ty');
    assert.ok(j.evidence.length >= 3 && j.evidence.length <= 5, k);
  }
});

test('경계형 boundary: under 5%p is 경계형, exactly 5%p is not', () => {
  assert.equal(C.rank({ ty: 0, te: 0.4, sy: 0.3499, se: 0.2501 }).border, false);
  assert.equal(C.rank({ ty: 0.1, te: 0.4, sy: 0.35, se: 0.15 }).border, false); // 5%p
  assert.equal(C.rank({ ty: 0.1, te: 0.4, sy: 0.3501, se: 0.1499 }).border, true); // 4.99%p
  assert.equal(C.rank({ ty: 0.25, te: 0.25, sy: 0.25, se: 0.25 }).first, 'ty'); // ties keep the TYPES order
  assert.equal(C.BORDER, 0.05);
});

test('no answers or only 모름: no result; more than half 모름: lowData', () => {
  assert.equal(C.judge({}).status, 'none');
  assert.equal(C.judge(Object.fromEntries(C.QUESTIONS.map(q => [q.id, q.opts.findIndex(o => o.unknown || o.t === '아니다')]))).status, 'none');
  const t = typical('se'), half = C.QUESTIONS.slice(0, 14).map(q => q.id);
  const few = { ...t }; for (const id of half) delete few[id];
  assert.equal(C.unknownCount(few), 14);
  assert.equal(C.judge(few).lowData, true);
  const thirteen = { ...t }; for (const id of half.slice(0, 13)) delete thirteen[id];
  assert.equal(C.judge(thirteen).lowData, false); // 13 of 26 is exactly half, not more
});

test('percents add up to 100', () => {
  for (const k of C.TYPES) { const p = C.judge(typical(k)).pct; assert.equal(Object.values(p).reduce((a, b) => a + b), 100); }
  assert.deepEqual(C.pctOf({ ty: 1 / 3, te: 1 / 3, sy: 1 / 3, se: 0 }), { ty: 34, te: 33, sy: 33, se: 0 });
});

test('evidence: answers leaning most toward the first type, at most 5', () => {
  const ev = C.evidence(EXAMPLES.soeum.answers, 'se');
  assert.deepEqual(ev.map(e => e.id), ['build', 'frame', 'hands', 'sweat', 'digest']);
  assert.ok(ev.every(e => Math.abs(e.lean - 6) < 1e-9)); // 3 / 50 of the normalized score, in %p
  assert.equal(C.evidence({ build: 0 }, 'se').length, 0); // nothing leaning that way
});

test('worked example 1 (사상-원리.md): 전형 소음인', () => {
  const j = C.judge(EXAMPLES.soeum.answers);
  assert.deepEqual(j.raw, { ty: 1, te: 3, sy: 1, se: 47 });
  assert.deepEqual(j.pct, { ty: 5, te: 7, sy: 2, se: 86 });
  assert.equal(j.first, 'se'); assert.equal(j.second, 'te'); assert.equal(j.border, false);
});

test('worked example 2 (사상-원리.md): 태음인과 소양인 경계형', () => {
  const j = C.judge(EXAMPLES.border.answers);
  assert.deepEqual(j.raw, { ty: 1, te: 24, sy: 23, se: 0 });
  assert.deepEqual(j.pct, { ty: 5, te: 49, sy: 46, se: 0 });
  assert.equal(j.first, 'te'); assert.equal(j.second, 'sy'); assert.equal(j.border, true);
  assert.ok(j.gap > 0.03 && j.gap < 0.05, String(j.gap));
});

test('isDev: only ?dev=1 turns the developer tab on', () => {
  for (const s of ['?dev=1', '?a=2&dev=1', 'dev=1']) assert.equal(C.isDev(s), true, s);
  for (const s of ['', '?', '?dev=0', '?dev=true', '?dev=', '?dev=11', '?xdev=1', null, undefined]) assert.equal(C.isDev(s), false, String(s));
});

test('trace: every step behind judge(), same ratio and ranking as judge', () => {
  for (const ex of Object.values(EXAMPLES)) {
    const t = C.trace(ex.answers), j = C.judge(ex.answers);
    assert.deepEqual(t.judge, j);
    assert.equal(t.rows.length, C.QUESTIONS.length);
    assert.ok(t.rows.every(r => r.short && r.answer), 'every row filled');
    for (const k of C.TYPES) assert.equal(t.rows.reduce((s, r) => s + (r.w ? r.w[k] : 0), 0), j.raw[k], k);
    assert.deepEqual(t.max, C.MAX); assert.equal(t.border, C.BORDER);
    assert.equal(t.unknownLimit, C.QUESTIONS.length / 2);
  }
  const t = C.trace(EXAMPLES.border.answers);
  assert.deepEqual(t.rows.filter(r => r.part === 'mind').map(r => r.factor), [0.5, 0, 1, 1, 1, 0, 0, 0, 0]);
  assert.equal(t.hold, null); assert.equal(t.supportMin, C.SUPPORT_MIN);
  assert.ok(t.rows.filter(r => r.part !== 'mind').every(r => r.factor === null));
  const empty = C.trace({});
  assert.equal(empty.judge.status, 'none'); assert.equal(empty.unknown, C.QUESTIONS.length);
  assert.ok(empty.rows.every(r => r.answer === null && r.unknown));
});

test('devRows: every screen panel is filled, labelled and tagged; values come from core as is', async () => {
  const T = await import('../js/texts.js');
  const ctx = {
    start: { people: 1, limit: 3, paid: false, db: 'kolong-sasang' },
    quiz: { i: 17, answers: EXAMPLES.border.answers },
    foods: { k: 'se', foods: T.FOODS },
    search: { q: ' 돼 지 ', foods: T.FOODS },
  };
  for (const [screen, c] of Object.entries(ctx)) {
    const rows = C.devRows(screen, c);
    assert.ok(rows.length >= 3, screen);
    for (const [k, v, tag] of rows) {
      assert.ok(T.DEV.panel[k], `${screen} label ${k}`);
      assert.ok(typeof v === 'string' && v.trim(), `${screen} value ${k}`);
      assert.ok(T.DEV.tag[tag], `${screen} tag ${tag}`);
    }
  }
  assert.deepEqual(C.devRows('nope'), []);
  const start = Object.fromEntries(C.devRows('start', ctx.start).map(r => [r[0], r[1]]));
  assert.ok(start.questions.startsWith('26 ')); assert.equal(start.border, '5%p'); assert.equal(start.people, '1 / 3');
  const quiz = C.devRows('quiz', ctx.quiz);
  assert.equal(quiz.filter(r => r[0] === 'opt').length, 3); // a 마음 statement: 그렇다 / 보통 / 아니다
  const j = C.judge(EXAMPLES.border.answers);
  assert.ok(quiz.find(r => r[0] === 'ratio')[1].includes((j.ratio.te * 100).toFixed(1) + '%'));
  const search = Object.fromEntries(C.devRows('search', ctx.search).map(r => [r[0], r[1]]));
  assert.equal(search.query, '돼지');
  const counts = search.match.match(/\d+/g).map(Number);
  assert.equal(counts.reduce((a, b) => a + b), C.searchFoods(T.FOODS, '돼지').length);
});

/* ---------- W1h: 논리검증.md 2, 4장 재현 ---------- */
// every body/life question 모름, every statement 아니다, then the given answers on top
function sparse(extra) {
  const a = Object.fromEntries(C.QUESTIONS.map(q => [q.id, q.part === 'mind' ? 2 : q.opts.length - 1]));
  return { ...a, ...extra };
}
test('hold: one body answer and every statement 아니다 gives no type and no 0% 2순위', () => {
  const j = C.judge(sparse({ build: 1 }));
  assert.equal(j.status, 'hold'); assert.equal(j.hold, 'low'); assert.equal(j.first, 'se');
  assert.equal(j.second, null); assert.equal(j.support, 1);
});
test('hold: only 내 판단대로 보통 gives no 태양인 100%', () => {
  const j = C.judge(sparse({ own: 1 }));
  assert.equal(j.status, 'hold'); assert.equal(j.first, 'ty'); assert.equal(j.second, null);
});
test('hold: 13 모름 + 4 소음 answers + 9 아니다 is not low data but still held (4 answers < SUPPORT_MIN)', () => {
  const a = sparse({ build: 1, frame: 1, hands: 0, sweat: 1 });
  assert.equal(C.unknownCount(a), 13);
  const j = C.judge(a);
  assert.equal(j.lowData, false); assert.equal(j.status, 'hold'); assert.equal(j.hold, 'few'); assert.equal(j.support, 4);
  const five = C.judge({ ...a, digest: 0 });
  assert.equal(five.status, 'ok'); assert.equal(five.support, 5); // 몸과 생리 두 영역, 원전 근거 있음
});
test('hold: 14 모름 is low data and held; 13 is not low data', () => {
  const t = typical('se'), ids = C.QUESTIONS.filter(q => q.part !== 'mind').slice(0, 14).map(q => q.id);
  const a = { ...t }; for (const id of ids) delete a[id];
  assert.equal(C.judge(a).hold, 'low');
  const b = { ...t }; for (const id of ids.slice(0, 13)) delete b[id];
  assert.equal(C.judge(b).lowData, false);
});
test('hold: five answers all from one part (몸) are not enough', () => {
  const a = sparse({ build: 1, frame: 1, face: 1, eyes: 2, hands: 0 });
  assert.equal(C.unknownCount(a), 12);
  const j = C.judge(a);
  assert.equal(j.first, 'se'); assert.equal(j.support, 5); assert.equal(j.status, 'hold'); assert.equal(j.hold, 'narrow');
});
test('hold: 태양인 needs at least one 원전 sign; strong look, sharp eyes, loud voice and bold talk alone are held', () => {
  const j = C.judge(sparse({ face: 3, eyes: 1, voice: 3, talk: 3, bold: 0, own: 0 }));
  assert.equal(j.first, 'ty'); assert.equal(j.status, 'hold'); assert.equal(j.hold, 'weak');
  const k = C.judge(sparse({ face: 3, eyes: 1, voice: 3, talk: 3, bold: 0, own: 0, frame: 3 }));
  assert.equal(k.first, 'ty'); assert.equal(k.status, 'ok');
});
test('weights: no 후대 or 앱 option gives 태양인 more than 2', () => {
  for (const q of C.QUESTIONS) for (const o of q.opts) if (o.src !== 'trad' && !o.unknown) assert.ok(o.w.ty <= 2, `${q.id} ${o.t}`);
});
test('evidence never lists an answer that raised a rival more (normalized), both for 1순위 and 2순위', () => {
  const both = C.judge({ ...typical('te'), digest: 1, steady: 0 });
  for (const e of both.evidence) assert.ok(e.lean > 0);
  assert.ok(!both.evidence.some(e => e.id === 'digest')); // 소화 둘째 보기는 소양 쪽 답
  for (const ex of Object.values(EXAMPLES)) {
    const j = C.judge(ex.answers);
    for (const [list, k] of [[j.evidence, j.first], [j.evidence2, j.second]]) for (const e of list) {
      const w = C.qById[e.id].opts[e.opt].w;
      for (const x of C.TYPES) if (x !== k) assert.ok(w[k] / C.MAX[k] > w[x] / C.MAX[x], `${e.id} ${k} vs ${x}`);
    }
  }
});
test('경계형 example shows evidence for both sides', () => {
  const j = C.judge(EXAMPLES.border.answers);
  assert.equal(j.border, true); assert.ok(j.evidence.length >= 3 && j.evidence2.length >= 3);
  assert.ok(j.evidence2.every(e => !j.evidence.some(f => f.id === e.id)));
});
test('random answers: each type wins sometimes and 태양인 never wins a result without a 원전 sign', () => {
  let s = 20261206 >>> 0;
  const rnd = n => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return Math.floor(s / 4294967296 * n); }; // high bits, as 사상-원리.md 7장
  const won = { ty: 0, te: 0, sy: 0, se: 0 };
  for (let i = 0; i < 4000; i++) {
    const a = Object.fromEntries(C.QUESTIONS.map(q => [q.id, rnd(q.opts.length)]));
    const j = C.judge(a);
    if (j.status !== 'ok') continue;
    won[j.first]++;
    assert.ok(j.support >= C.SUPPORT_MIN);
    if (j.first === 'ty') assert.ok(['frame', 'walk', 'digest'].some(id => C.qById[id].opts[a[id]].src === 'trad' && C.qById[id].opts[a[id]].w.ty > 0));
  }
  for (const k of C.TYPES) assert.ok(won[k] > 0, k);
});
// 논리검증.md 재검증 새 1: the reported answers end 소음 28%, 태양 26% 경계형 with only 2 태양 answers
test('경계형 2nd type must pass holdReason too before its own 할 일 and foods', () => {
  const v = [3, 1, 1, 3, 2, 0, 2, 2, 3, 3, 1, 2, 2, 3, 0, 1, 2, 0, 2, 1, 2, 1, 0, 2, 1, 1];
  const j = C.judge(Object.fromEntries(C.QUESTIONS.map((q, i) => [q.id, v[i]])));
  assert.equal(j.status, 'ok'); assert.equal(j.border, true);
  assert.equal(j.first, 'se'); assert.equal(j.second, 'ty');
  assert.equal(j.secondHold, C.holdReason(Object.fromEntries(C.QUESTIONS.map((q, i) => [q.id, v[i]])), 'ty'));
  assert.ok(j.secondHold, 'the 2nd type is held');
  assert.equal(C.judge(EXAMPLES.border.answers).secondHold, null); // the worked example still shows both sides
});
test('sasang.js draws the 2nd 할 일, answers and foods button only under both (border and no secondHold)', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../js/sasang.js', import.meta.url), 'utf8');
  assert.match(src, /const both = j\.border && !j\.secondHold;/);
  for (const key of ['T.HEAD.todo2', 'T.HEAD.evidence2']) assert.ok(src.includes(`both ? [el('h3', {}, fill(${key}`), key);
  assert.ok(!/j\.border \? \[el\('h3', \{\}, fill\(T\.HEAD\.(todo2|evidence2)/.test(src));
});
