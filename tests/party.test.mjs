// 체질 회식: the sums behind party.html
import test from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, PARTY_HEAVY, partyJudge, packTable, readTable, tableFoods } from '../js/core.js';
import { FOODS } from '../js/texts.js';
import { SCENE, ROLE, MISSING, CROWD, DISH } from '../js/party-texts.js';

test('ten scenes, and every type has a line and a note in each', () => {
  assert.equal(SCENE.length, 10);
  for (const [title, lead, lines] of SCENE) { assert.ok(title && lead); assert.deepEqual(Object.keys(lines).sort(), [...TYPES].sort()); for (const l of Object.values(lines)) assert.equal(l.length, 2); }
  for (const k of TYPES) assert.ok(ROLE[k].length === 4 && MISSING[k] && CROWD[k]);
});
test('always the same type is that type, 100%', () => {
  for (const k of TYPES) { const r = partyJudge(Array(10).fill(k)); assert.equal(r.first, k); assert.equal(r.pct[k], 100); assert.equal(r.second, null); }
});
test('sweat, cold water and the next morning count twice', () => {
  const picks = Array.from({ length: 10 }, (_, i) => (PARTY_HEAVY.includes(i) ? 'se' : i < 6 ? 'sy' : 'te')), r = partyJudge(picks);
  assert.equal(r.first, 'se'); assert.equal(r.pct.se, 46); assert.equal(Object.values(r.pct).reduce((a, b) => a + b, 0), 100);
});
test('a tie never names the rare type first', () => {
  assert.notEqual(partyJudge(['ty', 'te', 'se', 'sy', 'ty', 'te', 'se', 'sy', 'sy', 'sy']).first, 'ty');
});
test('a table survives the link, and nonsense in it is dropped', () => {
  const people = [{ n: '코롱', k: 'se' }, { n: '민수', k: 'ty' }]; assert.deepEqual(readTable(packTable(people)), people);
  assert.deepEqual(readTable('코롱.se,해커.zz,.te,a.b.c,민수.te'), [{ n: '코롱', k: 'se' }, { n: '민수', k: 'te' }]); assert.deepEqual(readTable(null), []); assert.equal(readTable(Array(20).fill('a.se').join(',')).length, 8);
  assert.deepEqual(readTable(packTable([{ n: 'a.b,c', k: 'sy' }])), [{ n: 'a b c', k: 'sy' }]);
});
test('food for the table is wrong for nobody there', () => {
  const foods = DISH.map(n => FOODS.find(f => f.n === n)); assert.ok(foods.every(Boolean), DISH.filter((n, i) => !foods[i]).join());
  for (const ks of [['se'], ['sy', 'se'], ['ty', 'te', 'sy', 'se'], ['sy', 'sy', 'se']]) { const list = tableFoods(foods, ks.map(k => ({ n: k, k }))); assert.ok(list.length >= 3, ks.join()); for (const { f } of list) for (const k of ks) assert.ok(!f.bad.includes(k)); assert.ok(list[0].n >= list.at(-1).n); }
});
