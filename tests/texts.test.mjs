// npm test: text harness. Every sentence people see is filled, free of AI-style marks and scary words,
// not a copy of another, long enough to say something, and the bold conclusion appears in one place only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/core.js';
import * as T from '../js/texts.js';

const strings = (v, path = '', out = []) => {
  if (typeof v === 'string') out.push([path, v]);
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) strings(x, path + '.' + k, out);
  return out;
};
const visible = [...strings(T, 'T'), ...strings(C.QUESTIONS.map(q => ({ q: q.q, short: q.short, opts: q.opts.map(o => o.t) })), 'Q')]
  .filter(([p]) => !/\.(cat|nat|basis|good|bad)(\.|$)/.test(p) && !/^T\.FOODS\.\d+\.(good|bad)\./.test(p));
const all = visible.map(x => x[1]).join('\n');

export const FORBIDDEN = ['·', '—', '–', '다채로운', '진정한', '선사', '자리매김', '되어지', '결론적으로', '시사하는', '혁신적', '궁극적', '!!'];
export const SCARY = ['위험', '큰일', '사망', '치명', '병에 걸', '해로', '독이 ', '죽는', '불치', '악화'];
export const SCARY_RE = /(^|[^가-힣])암(이|을|에|은|도|\s|[,.]|$)/;

test('harness: no empty sentence', () => {
  const empty = visible.filter(([, s]) => !s.trim());
  assert.equal(empty.length, 0, empty.map(x => x[0]).join(' '));
});

test('harness: no AI-style marks (korean-humanizer) and no scary words', () => {
  for (const w of FORBIDDEN) assert.ok(!all.includes(w), w);
  for (const w of SCARY) assert.ok(!all.includes(w), w);
  assert.ok(!SCARY_RE.test(all), 'standalone 암');
});

// korean-humanizer C-11: a comma right after a connective ending (-고, -며, -지만, -서, -면, -는데, -니까) reads as AI Korean
export const CONNECTIVE_COMMA = /[가-힣](고|며|지만|서|면|는데|은데|니까), /;
test('harness: no comma right after a connective ending (drop the comma or split the sentence)', () => {
  const bad = visible.filter(([, s]) => CONNECTIVE_COMMA.test(s));
  assert.equal(bad.length, 0, bad.map(([p, s]) => `${p}: ${s}`).join('\n'));
});

test('harness: bold+underline only in the one conclusion line', () => {
  const bold = visible.filter(([, s]) => s.includes('**'));
  assert.deepEqual(bold.map(x => x[0]).sort(), ['T.CONCLUDE.border', 'T.CONCLUDE.hold', 'T.CONCLUDE.one']);
  for (const [, s] of bold) assert.equal(s.match(/\*\*/g).length, 2, s);
});

// sentences = pieces ending in . ? or 요
const sentences = s => s.split(/(?<=[.?])\s+/).map(x => x.trim()).filter(Boolean);
test('harness: repeated sentences stay under 3%, no sentence pattern dominates the 작용 lines', () => {
  const all2 = visible.flatMap(([, s]) => sentences(s)).filter(s => s.length >= 12);
  const dup = all2.length - new Set(all2).size;
  assert.ok(dup / all2.length < 0.03, `${dup}/${all2.length}`);
  // the same ending (last 7 letters) may close at most a third of the 작용 lines
  const ends = Object.values(T.ACTION).map(s => s.replace(/\s/g, '').slice(-7));
  const top = Math.max(...Object.values(ends.reduce((m, e) => ((m[e] = (m[e] || 0) + 1), m), {})));
  assert.ok(top / ends.length <= 1 / 3, `${top}/${ends.length}`);
});

test('harness: length floors (no one-liners where a reason is owed)', () => {
  for (const [k, t] of Object.entries(T.TYPE)) {
    for (const f of ['one', 'body', 'mind']) assert.ok(t[f].length >= 60, `${k}.${f} ${t[f].length}`);
    assert.equal(t.todo.length, 3);
    for (const x of t.todo) assert.ok(x.length >= 35, x);
  }
  for (const [k, s] of Object.entries(T.ACTION)) assert.ok(s.length >= 22, k);
  for (const s of strings(T.SAY).map(x => x[1])) assert.ok(s.length >= 15, s);
  for (const s of strings(T.RESULT_NOTE).map(x => x[1])) assert.ok(s.length >= 50, s);
});

test('every leaning answer has an 작용 line that names the type it leans to', () => {
  const name = k => T.TYPE[k].name;
  for (const q of C.QUESTIONS) q.opts.forEach((o, i) => {
    const max = Math.max(...C.TYPES.map(k => o.w[k]));
    if (!max) return;
    const key = q.part === 'mind' ? q.id : `${q.id}:${i}`, line = T.ACTION[key];
    assert.ok(line, key);
    for (const k of C.TYPES.filter(k => o.w[k] === max)) assert.ok(line.includes(name(k)), `${key} should name ${name(k)}`);
  });
  const used = new Set(C.QUESTIONS.flatMap(q => (q.part === 'mind' ? [q.id] : q.opts.map((o, i) => `${q.id}:${i}`))));
  for (const k of Object.keys(T.ACTION)) assert.ok(used.has(k), 'unused ACTION ' + k);
});

test('every type has its words, conclusion templates fill', () => {
  for (const k of C.TYPES) {
    const t = T.TYPE[k];
    for (const f of ['name', 'organ', 'organPlain']) assert.ok(t[f], k + f);
    assert.ok(T.SAY.ok[k], k);
  }
  assert.ok(T.CONCLUDE.one.includes('{a}') && T.CONCLUDE.border.includes('{b}'));
  assert.equal(T.SAY.quiz.length, 4);
});
// 논리검증.md 재검증 1번: an option the app tagged itself must not tell the user a later survey assigned it
test('ACTION lines claim 후대 or 원전 only for options tagged that way', () => {
  for (const q of C.QUESTIONS) q.opts.forEach((o, i) => {
    const line = T.ACTION[`${q.id}:${i}`];
    if (!line) return;
    if (o.src !== 'later') assert.ok(!/후대/.test(line), `${q.id}:${i} is ${o.src}: drop the 후대 claim`);
    if (o.src !== 'trad') assert.ok(!/원전/.test(line), `${q.id}:${i} is ${o.src}: drop the 원전 claim`);
  });
});
// 재검증 2차 6: a word without a final consonant takes 는, not 은 (피부는, 목소리는)
test('은/는 follows the final consonant of the word before it', () => {
  const bad = [];
  for (const [, s] of visible) for (const m of s.matchAll(/([가-힣])은 /g)) if ((m[1].charCodeAt(0) - 0xac00) % 28 === 0) bad.push(m[0] + ' in ' + s.slice(0, 30));
  assert.deepEqual(bad, [], 'use 는 after a vowel-final word');
});
