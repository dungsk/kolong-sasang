// The 사상 screen: up to 3 people, start -> one question per screen -> result / foods / food search.
// Scoring and food lookups come from core.js, words from texts.js; this file only draws.
import { SP, DB } from './config.js';
import { get, put, remove } from './store.js';
import * as C from './core.js';
import * as T from './texts.js';
import { $, el, toast, twoTap } from './ui.js';
import { reward } from './bones.js';
import { mountDevNotes } from './devnotes.js';

const KEYS = ['p1', 'p2', 'p3'];
const CUR = 'kolong-sasang-cur';
// screen: null = decide from the person ('start' | 'quiz' | 'result'). adding: drawing start for a new person.
export const view = { screen: null, tab: 'result', pick: null, q: '', cat: '', adding: false, scoped: false };
const DEV = C.isDev(location.search); // ?dev=1: the developer tab and small food details; otherwise nothing changes
let devOpen = false; // one fold state for every screen's panel, so typing in search does not close it
// ?dev=1 only: the same folding panel on every screen (rows from core.devRows), and an empty slot for the shared notes module
function devPanel(rows) {
  if (!DEV || !rows.length) return null;
  return el('details', { className: 'devpanel', open: devOpen, ontoggle: e => { devOpen = e.target.open; } }, el('summary', {}, T.DEV.panel.title),
    el('dl', {}, ...rows.flatMap(([k, v, tag]) => [el('dt', {}, T.DEV.panel[k], ' ', el('small', { className: 'dtag' }, T.DEV.tag[tag])), el('dd', {}, v)])));
}
// shared developer notes (devnotes.js), mounted only with ?dev=1, under the screen; render() refreshes it per screen
let screenNow = 'start';
const notes = DEV ? mountDevNotes($('view').insertAdjacentElement('afterend', el('div', { id: 'devNotes' })),
  { app: '사상', screen: () => T.DEV.screen[screenNow] || T.TABS[screenNow] }) : null;
const bonesPaid = () => { try { const b = JSON.parse(localStorage.getItem('kolong-bones')) || {}; return [...(b.paid || []), ...(b.pending || []).map(r => r.id)].includes('sasang:first'); } catch (e) { return false; } };

const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) { /* private mode */ } };
const people = () => KEYS.filter(k => get('people', k));
const curKey = () => { const k = lsGet(CUR); return k && get('people', k) ? k : people()[0] || null; };
const setCur = k => lsSet(CUR, k);
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);
const nameOf = k => get('people', k).name || (k === 'p1' ? T.UI.me : fill(T.UI.person, { n: KEYS.indexOf(k) + 1 }));
const tname = k => T.TYPE[k].name;
// key of the 작용 line for one answer: statements by id, single choices by id:option
const actionKey = e => (C.qById[e.id].part === 'mind' ? e.id : `${e.id}:${e.opt}`);

function buddy(face, say) {
  return el('div', { className: 'hello', 'aria-hidden': 'true' }, el('img', { src: SP[face], alt: '' }), el('p', { className: 'say' }, say));
}
// **text** -> one bold+underlined conclusion
function verdict(s) {
  const [a, b = '', c = ''] = s.split('**');
  return el('p', { className: 'verdict' }, a, el('strong', {}, el('u', {}, b)), c);
}
function go(patch) { Object.assign(view, patch); render(); scrollTo(0, 0); }

/* ---------- people bar ---------- */
function drawPeople() {
  const cur = curKey(), list = people();
  const chips = list.map(k => el('button', { type: 'button', className: 'person', 'aria-pressed': String(k === cur && !view.adding),
    onclick: () => { setCur(k); go({ screen: null, adding: false, pick: null }); } }, nameOf(k)));
  if (list.length && list.length < KEYS.length) chips.push(el('button', { type: 'button', className: 'person add', onclick: () => go({ screen: 'start', adding: true }) }, T.UI.add));
  $('people').hidden = !list.length;
  $('people').replaceChildren(...chips);
}

/* ---------- start ---------- */
function drawStart(key, p) {
  const fresh = view.adding || !p;
  const name = el('input', { type: 'text', maxLength: 12, placeholder: T.START.namePh, value: fresh ? '' : p.name || '' });
  const begin = keep => {
    const k = fresh ? KEYS.find(x => !get('people', x)) : key;
    if (!k) { toast(T.UI.full); return; }
    put('people', k, { name: name.value.trim(), answers: keep ? p.answers : {}, at: keep ? p.at || 0 : 0, done: false });
    setCur(k); go({ screen: 'quiz', adding: false, pick: null });
  };
  const half = !fresh && !p.done && C.answeredCount(p.answers || {}) > 0;
  const acts = half
    ? [el('button', { type: 'button', className: 'btn', onclick: () => begin(true) }, T.START.resume),
      el('button', { type: 'button', className: 'btn plain', onclick: () => begin(false) }, T.START.restart)]
    : [el('button', { type: 'button', className: 'btn', onclick: () => begin(false) }, T.START.go)];
  return [buddy('front', T.SAY.start),
    el('section', { className: 'card' },
      ...T.START.lines.map(t => el('p', {}, t)),
      el('div', { className: 'fields' }, el('label', {}, T.START.name, name)),
      el('div', { className: 'row' }, ...acts),
      el('div', { className: 'row' }, el('button', { type: 'button', className: 'linkbtn', onclick: () => go({ screen: 'result', tab: 'search', adding: false }) }, T.UI.searchOnly)))];
}

/* ---------- questions ---------- */
function quizSay(i) {
  const n = C.QUESTIONS.length, mind = C.QUESTIONS.findIndex(q => q.part === 'mind');
  return T.SAY.quiz[i < n / 2 ? 0 : i < mind ? 1 : i < n - 3 ? 2 : 3];
}
function drawQuiz(key, p) {
  const n = C.QUESTIONS.length, i = Math.min(p.at || 0, n - 1), q = C.QUESTIONS[i], mine = (p.answers || {})[q.id];
  const pick = idx => {
    const answers = { ...p.answers, [q.id]: idx }, done = i + 1 >= n;
    put('people', key, { ...p, answers, at: done ? i : i + 1, done: done || p.done });
    if (!done) return go({});
    if (C.judge(answers).status === 'ok' && reward('sasang:first', 30, T.UI.bonesWhy)) toast(T.UI.bones, 3.5);
    go({ screen: 'result', tab: 'result' });
  };
  const back = () => { if (i === 0) return go({ screen: 'start' }); put('people', key, { ...p, at: i - 1 }); go({}); };
  const bar = el('div', { className: 'prog', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(n), 'aria-valuenow': String(i + 1) }, el('i', { style: { width: `${((i + 1) / n) * 100}%` } }));
  return [buddy(i === 0 ? 'front' : 'curious', quizSay(i)),
    el('section', { className: 'card quiz' },
      el('div', { className: 'qtop' }, el('span', {}, T.PART[q.part]), el('b', {}, fill(T.UI.progress, { i: i + 1, n }))),
      bar,
      el('h2', { className: 'qtext' }, q.q),
      el('div', { className: 'opts' }, ...q.opts.map((o, idx) => el('button', { type: 'button', className: 'opt' + (o.unknown ? ' unknown' : ''),
        'aria-pressed': String(mine === idx), onclick: () => pick(idx) }, o.t))),
      el('div', { className: 'row' }, el('button', { type: 'button', className: 'linkbtn', onclick: back }, i === 0 ? T.UI.toStart : T.UI.back)))];
}

/* ---------- result ---------- */
// kind: 'ok' (type found) | 'held' (judged but no type: none or hold, so no foods tab) | null (nothing answered yet)
function drawTabs(kind) {
  const tabs = kind === 'ok' ? ['result', 'foods', 'search', ...(DEV ? ['dev'] : [])] : kind ? ['result', 'search', ...(DEV ? ['dev'] : [])] : ['search'];
  return el('div', { className: 'seg ttabs', role: 'group' }, ...tabs.map(t => el('button', { type: 'button', 'aria-pressed': String(view.tab === t), onclick: () => go({ tab: t }) }, T.TABS[t])));
}
function drawResult(key, p, j) {
  // the swallowing answer gets the see-a-doctor line whatever the verdict (논리검증.md 6장)
  const swallow = (p.answers || {}).digest === C.qById.digest.opts.findIndex(o => o.w.ty > 0) ? el('p', { className: 'note' }, T.RESULT_NOTE.swallow) : null;
  // again, fix and delete stay on every verdict, held ones too, so a full list of people can always be cleared
  const tail = () => {
    const del = el('button', { type: 'button', className: 'linkbtn danger' });
    twoTap(del, T.UI.del, T.UI.delArmed, () => { remove('people', key); setCur(null); toast(T.UI.deleted); go({ screen: null, pick: null }); });
    return [el('p', { className: 'muted center disclaimer' }, T.DISCLAIMER),
      el('div', { className: 'row center' },
        el('button', { type: 'button', className: 'btn plain', onclick: () => { put('people', key, { ...p, answers: {}, at: 0, done: false }); go({ screen: 'quiz' }); } }, T.UI.again),
        el('button', { type: 'button', className: 'linkbtn', onclick: () => fix(key, p) }, T.UI.fix)),
      el('div', { className: 'row center' }, del)];
  };
  if (j.status !== 'ok') return [buddy('tired', j.status === 'none' ? T.SAY.none : T.SAY.hold),
    el('section', { className: 'card' }, j.status === 'hold' ? verdict(T.CONCLUDE.hold) : null,
      el('p', {}, j.status === 'none' ? T.RESULT_NOTE.none : fill(T.RESULT_NOTE.hold[j.hold], { n: j.support, m: C.SUPPORT_MIN })), swallow), ...tail()];
  const both = j.border && !j.secondHold; // the 2nd type gets its own answers, 할 일 and foods only when it passes holdReason too
  const face = j.border ? 'curious' : 'main-hearts';
  const say = j.border ? T.SAY.border : T.SAY.ok[j.first];
  const concl = fill(j.border ? T.CONCLUDE.border : T.CONCLUDE.one, { a: tname(j.first), b: j.second ? tname(j.second) : '' });
  const notes = [T.RESULT_NOTE.bars, j.border && T.RESULT_NOTE.border, j.rare && T.RESULT_NOTE.rare].filter(Boolean);
  const evid = list => el('div', { className: 'evid' }, ...list.map(e => el('span', { className: 'chip-a' }, el('small', {}, e.short), e.answer)));
  const acts = list => el('ul', { className: 'acts' }, ...list.map(e => el('li', {}, T.ACTION[actionKey(e)])));
  const bars = el('div', { className: 'bars', 'aria-label': T.HEAD.bars }, ...C.TYPES.map(k => el('div', { className: 'tbar', dataset: { k } },
    el('span', {}, tname(k)), el('i', {}, el('em', { style: { width: j.pct[k] + '%' } })), el('b', {}, j.pct[k] + '%'),
    el('small', {}, k === j.first ? T.UI.first : k === j.second ? T.UI.second : ''))));
  const t = T.TYPE[j.first];
  const out = [buddy(face, say),
    el('section', { className: 'card verdictcard' }, verdict(concl), el('h3', {}, T.HEAD.bars), bars, ...notes.map(s => el('p', { className: 'note' }, s))),
    el('section', { className: 'card' },
      el('h3', {}, T.HEAD.evidence), evid(j.evidence),
      el('h3', {}, T.HEAD.action), acts(j.evidence),
      ...(both ? [el('h3', {}, fill(T.HEAD.evidence2, { b: tname(j.second) })), evid(j.evidence2), acts(j.evidence2)] : []), swallow),
    el('section', { className: 'card typecard', dataset: { k: j.first } },
      el('h3', {}, t.name, el('small', {}, `${t.organ}, ${t.organPlain}`)),
      el('p', {}, t.one), el('p', {}, t.body), el('p', {}, t.mind),
      el('h3', {}, T.HEAD.todo),
      el('ol', { className: 'todo-list' }, ...t.todo.map(x => el('li', {}, x))),
      el('div', { className: 'row' }, el('button', { type: 'button', className: 'btn', onclick: () => go({ tab: 'foods', pick: j.first }) }, T.UI.foodsBtn)))];
  if (j.second && (j.border || j.rare)) {
    const s = T.TYPE[j.second];
    out.push(j.secondHold ? el('section', { className: 'card typecard', dataset: { k: j.second } }, el('h3', {}, T.HEAD.second),
      el('h4', {}, s.name), el('p', {}, fill(T.RESULT_NOTE.secondHold, { b: s.name })))
    : el('section', { className: 'card typecard', dataset: { k: j.second } }, el('h3', {}, T.HEAD.second),
      el('h4', {}, s.name, ' ', el('small', {}, `${s.organ}, ${s.organPlain}`)), el('p', {}, s.one), el('p', {}, s.body),
      ...(both ? [el('h3', {}, fill(T.HEAD.todo2, { b: s.name })), el('ol', { className: 'todo-list' }, ...s.todo.map(x => el('li', {}, x))),
        el('div', { className: 'row' }, el('button', { type: 'button', className: 'btn plain', onclick: () => go({ tab: 'foods', pick: j.second }) }, T.UI.foodsBtn))] : [])));
  }
  out.push(...tail());
  return out;
}
/* ---------- developer tab (?dev=1): core.trace() laid out, nothing computed here ---------- */
const n1 = x => (Number.isInteger(x) ? String(x) : String(Number(x.toFixed(2))));
function drawDev(p) {
  const t = C.trace(p.answers || {}), j = t.judge, D = T.DEV, tg = D.tag;
  const tag = s => el('small', { className: 'dtag' }, s);
  const head = () => el('div', { className: 'drow dhead' }, el('span', {}, D.col.q), ...C.TYPES.map(k => el('b', { dataset: { k } }, tname(k).slice(0, 2))));
  const line = (label, f, s) => el('div', { className: 'drow dsum' }, el('span', {}, label, ' ', tag(s)), ...C.TYPES.map(k => el('i', {}, f(k))));
  const rows = t.rows.map(r => el('div', { className: 'drow' + (r.unknown ? ' dunk' : '') },
    el('span', {}, el('b', {}, r.short), ' ', r.src ? tag(tg[r.src]) : null, el('small', {}, r.answer || D.col.none),
      r.factor !== null ? el('small', {}, fill(D.col.factor, { f: r.factor })) : null),
    ...C.TYPES.map(k => el('i', {}, r.w ? n1(r.w[k]) : '-'))));
  const sums = [line(D.line.raw, k => n1(j.raw[k]), tg.app), line(D.line.max, k => String(t.max[k]), tg.app),
    line(D.line.norm, k => j.norm[k].toFixed(3), tg.app)];
  const low = el('li', {}, fill(t.unknown > t.unknownLimit ? D.low.yes : D.low.no, { n: t.unknown, m: t.unknownLimit }), ' ', tag(tg.app));
  const holdLine = el('li', {}, fill(D.hold[j.hold || 'none'], { n: j.support, m: t.supportMin }), ' ', tag(tg.app));
  const verdicts = j.status === 'none' ? [el('li', {}, D.none, ' ', tag(tg.app)), low] : [
    el('li', {}, fill(D.rank, { a: tname(j.first), b: j.second ? tname(j.second) : '-', gap: (j.gap * 100).toFixed(2) }), ' ', tag(tg.app)), holdLine,
    el('li', {}, fill(j.border ? D.border.yes : D.border.no, { b: t.border * 100 }), ' ', tag(tg.app)), low,
    el('li', {}, j.rare && j.status === 'ok' ? D.rare.yes : D.rare.no, ' ', tag(tg.trad), tag(tg.app))];
  const out = [el('p', { className: 'muted' }, D.intro),
    el('section', { className: 'card dev' }, el('h3', {}, D.head.rows), head(), ...rows),
    el('section', { className: 'card dev' }, el('h3', {}, D.head.sums), head(), ...sums,
      ...(j.status !== 'none' ? [line(D.line.ratio, k => (j.ratio[k] * 100).toFixed(1) + '%', tg.app)] : [])),
    el('section', { className: 'card dev' }, el('h3', {}, D.head.judge), el('ul', { className: 'dlist' }, ...verdicts))];
  if (j.status !== 'none') out.push(el('section', { className: 'card dev' }, el('h3', {}, D.head.evidence), el('p', { className: 'muted' }, D.leanWhy),
    el('ul', { className: 'dlist' }, ...j.evidence.map(e => el('li', {}, el('b', {}, e.short), ` ${e.answer} `, tag(fill(D.lean, { v: n1(e.lean) })),
      el('small', {}, T.ACTION[actionKey(e)], ' ', tag(tg.show)))))));
  return out;
}

function fix(key, p) { put('people', key, { ...p, at: 0 }); go({ screen: 'quiz' }); }

/* ---------- foods ---------- */
const guess = f => (f.basis === 'app' ? el('small', { className: 'guess' }, T.FOOD_HEAD.guess) : null);
function foodChip(f, fromSuggestion = false) {
  return el('button', { type: 'button', className: 'fchip', onclick: () => go({ tab: 'search', q: f.n, cat: '', scoped: fromSuggestion === true }) }, f.n, guess(f),
    DEV ? el('small', { className: 'dtag' }, `${f.nat} ${T.DEV.tag[f.basis]}`) : null);
}
// ?dev=1 only: the raw table fields of one food
function devFood(f) {
  const names = ks => ks.map(tname).join(', ') || T.DEV.food.empty;
  return el('p', { className: 'devline' }, `${f.cat} | ${f.nat} | ${T.DEV.food.good} ${names(f.good)} | ${T.DEV.food.bad} ${names(f.bad)} | ${f.basis} ${T.DEV.tag[f.basis]}`);
}
function typePick(k) {
  return el('div', { className: 'seg tpick', role: 'group', 'aria-label': T.UI.pick },
    ...C.TYPES.map(x => el('button', { type: 'button', 'aria-pressed': String(x === k), onclick: () => go({ pick: x }) }, tname(x))));
}
function drawFoods(j) {
  const k = view.pick || j.first, by = C.foodsFor(T.FOODS, k);
  const side = s => el('section', { className: 'card fside', dataset: { s } }, el('h3', {}, T.FOOD_HEAD[s]),
    ...Object.entries(by[s]).flatMap(([c, list]) => [el('h4', {}, c), el('div', { className: 'fchips' }, ...list.map(foodChip))]));
  return [buddy('love', T.SAY.foods), typePick(k), side('good'), side('bad'), el('p', { className: 'muted' }, T.FOOD_NOTE), el('p', { className: 'muted' }, T.SEARCH.risk)];
}

/* ---------- food search ---------- */
function fitRow(f, k, mine) {
  const r = C.foodFit(f, k);
  return el('li', { className: 'fit', dataset: { fit: r.fit, mine: String(!!mine) } },
    el('b', {}, tname(k)), el('span', { className: 'fitw' }, T.FIT_WORD[r.fit]), el('p', {}, r.reason),
    DEV ? el('small', { className: 'dtag' }, `${T.DEV.food.from[r.from]} ${r.from === 'why' ? T.DEV.tag.show : T.DEV.tag.app}`) : null);
}
function foodCard(f, first) {
  // a safety line belongs to the food, not to one type: it shows before any per-type row
  const head = el('h3', {}, f.n, guess(f), el('small', {}, `${f.cat}, ${fill(T.FOOD_HEAD.nat, { nat: T.NAT_WORD[f.nat] })}`));
  const safe = f.safe ? el('p', { className: 'note' }, f.safe) : null;
  const dev = DEV ? devFood(f) : null;
  if (!first) return el('article', { className: 'card food' }, head, safe, dev, el('ul', { className: 'fits' }, ...C.TYPES.map(k => fitRow(f, k))));
  return el('article', { className: 'card food' }, head, safe, dev, el('ul', { className: 'fits' }, fitRow(f, first, true)),
    el('details', { className: 'unfold' }, el('summary', {}, T.FOOD_HEAD.all), el('ul', { className: 'fits' }, ...C.TYPES.filter(k => k !== first).map(k => fitRow(f, k)))));
}
function searchBody(first) {
  const q = view.q.trim();
  if (view.cat && !q) return [el('h3', { className: 'sub' }, view.cat), el('div', { className: 'fchips' }, ...T.FOODS.filter(f => f.cat === view.cat).map(foodChip))];
  if (!q) return [];
  const tr = C.searchTrace(T.FOODS, q), pn = tr.part;
  // shared scope line whenever the search is not fully understood or names a risk (W1s, 10차 B)
  const risk = C.showScope(T.FOODS, q, view.scoped) ? el('p', { className: 'note' }, T.SEARCH.risk) : null;
  return [risk, ...searchRest(first, q, tr, pn)].filter(Boolean); // never hand null to replaceChildren (10차 5)
}
function searchRest(first, q, tr, pn) {
  if (pn) return [el('p', { className: 'note' }, fill(T.SEARCH.notFood, { q: pn.name, n: pn.food.n })), pn.food.safe ? el('p', { className: 'note' }, pn.food.safe) : null];
  const herbs = tr.herbs.map(h => el('p', { className: 'note' }, fill(T.SEARCH.herb, { q: h.name, n: h.food.n }))); // one note per herb
  const found = C.searchFoods(T.FOODS, q);
  if (found.length && herbs.length) return [...herbs, ...found.slice(0, 12).map(f => foodCard(f, first))];
  if (found.length) return [el('p', { className: 'muted' }, fill(T.UI.found, { n: found.length })), ...found.slice(0, 12).map(f => foodCard(f, first))];
  const like = C.similarFoods(T.FOODS, q);
  return [el('p', { className: 'empty' }, T.SEARCH.none),
    like.length
      ? el('div', {}, el('h3', { className: 'sub' }, T.SEARCH.similar), el('div', { className: 'fchips' }, ...like.map(f => foodChip(f, true))))
      : el('p', { className: 'muted center' }, T.SEARCH.cats)]; // the category chips sit right above in the search card
}
function drawSearch(first) {
  const panel = () => [devPanel(C.devRows('search', { q: view.q, foods: T.FOODS }))].filter(Boolean);
  const box = el('div', { id: 'found' }, ...searchBody(first), ...panel());
  const input = el('input', { type: 'search', value: view.q, placeholder: T.SEARCH.ph, 'aria-label': T.UI.searchLabel,
    oninput: e => { view.q = e.target.value; view.cat = ''; view.scoped = false; box.replaceChildren(...searchBody(first), ...panel()); } });
  return [buddy('curious', T.SAY.search),
    el('section', { className: 'card' }, el('div', { className: 'fields' }, el('label', {}, T.UI.searchLabel, input)),
      first ? null : el('p', { className: 'muted' }, T.SEARCH.noResult),
      el('div', { className: 'fchips cats' }, ...C.CATS.map(c => el('button', { type: 'button', className: 'fchip', 'aria-pressed': String(view.cat === c && !view.q.trim()),
        onclick: () => go({ q: '', cat: c }) }, c)))),
    box];
}

/* ---------- render ---------- */
const show = (...nodes) => { $('view').replaceChildren(...nodes.filter(Boolean)); notes?.refresh(); }; // dev-only parts are null otherwise
export function render() {
  drawPeople();
  const key = curKey(), p = key && get('people', key);
  const j = p && p.done ? C.judge(p.answers || {}) : null;
  let screen = view.screen || (p && p.done ? 'result' : 'start');
  if (screen === 'quiz' && !p) screen = 'start';
  if (view.adding) screen = 'start';
  screenNow = screen === 'result' ? view.tab : screen;
  if (screen === 'start') return show(...drawStart(key, p),
    devPanel(C.devRows('start', { people: people().length, limit: KEYS.length, paid: bonesPaid(), db: DB })));
  if (screen === 'quiz') return show(...drawQuiz(key, p),
    devPanel(C.devRows('quiz', { i: Math.min(p.at || 0, C.QUESTIONS.length - 1), answers: p.answers || {} })));
  const hasResult = !!(j && j.status === 'ok');
  const kind = hasResult ? 'ok' : j ? 'held' : null;
  if (!hasResult && view.tab !== 'search' && !(j && (view.tab === 'result' || (DEV && view.tab === 'dev')))) view.tab = j ? 'result' : 'search';
  const body = view.tab === 'result' ? drawResult(key, p, j) : view.tab === 'dev' && DEV ? drawDev(p) : view.tab === 'foods' && hasResult ? drawFoods(j) : drawSearch(hasResult ? j.first : null);
  const extra = !j ? [el('div', { className: 'row center' }, el('button', { type: 'button', className: 'linkbtn', onclick: () => go({ screen: 'start', tab: 'result' }) }, T.UI.toStart))] : [];
  const panel = view.tab === 'foods' && hasResult ? devPanel(C.devRows('foods', { k: view.pick || j.first, foods: T.FOODS })) : null;
  show(drawTabs(kind), ...body, ...extra, panel);
}
