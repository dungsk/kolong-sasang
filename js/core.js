// Pure rules of the 사상 self check: questions, weights, scoring, the 경계형 rule, evidence, food lookups.
// No screen, storage or network. The weight table here is the one 사상-원리.md prints (tools in _orca/sasang).
import { NAT_WORD, FIT_REASON, PART, TYPE, DEV } from './texts.js';

export const TYPES = ['ty', 'te', 'sy', 'se']; // 태양인 태음인 소양인 소음인
export const BORDER = 0.05;                     // 1st and 2nd ratio closer than 5%p -> 경계형
const W = (ty = 0, te = 0, sy = 0, se = 0) => ({ ty, te, sy, se });
const UNKNOWN = { t: '잘 모르겠어요', w: W(), unknown: true };
// statements are answered 그렇다 / 보통 / 아니다; 보통 counts half (app's choice, see 사상-원리.md 3장)
export const AGREE = [['그렇다', 1], ['보통', 0.5], ['아니다', 0]];

// part: body (몸) | life (생리) | mind (마음). src on each option: trad = 원전(동의수세보원)에서 찾을 수 있는 특징,
// later = 후대 설문과 안내서 수준의 특징, app = 앱이 미루어 정함. The numbers themselves are always the app's choice.
// Cross weights (one option scoring two types) are kept only where the source names both types (W1h, 논리검증.md 1, 2장).
const RAW = [
  { id: 'build', part: 'body', short: '몸집', q: '내 몸집은 어느 쪽에 가까워요?', opts: [
    { t: '뼈대가 굵고 살집이 있는 편이에요', w: W(0, 3), src: 'trad' },
    { t: '마르고 체구가 작은 편이에요', w: W(0, 0, 0, 3), src: 'trad' },
    { t: '군살 없이 다부지고 날렵한 편이에요', w: W(0, 0, 2), src: 'app' }] },
  { id: 'frame', part: 'body', short: '위아래 균형', q: '몸에서 어디가 더 실한 편이에요?', opts: [
    { t: '가슴과 어깨가 넓고 엉덩이는 작은 편', w: W(0, 0, 3), src: 'trad' },
    { t: '엉덩이와 아랫배가 실하고 가슴은 좁은 편', w: W(0, 0, 0, 3), src: 'trad' },
    { t: '허리가 굵고 몸통이 전체로 두툼한 편', w: W(0, 3), src: 'trad' },
    { t: '목덜미와 머리 쪽이 크고 허리 아래는 가는 편', w: W(3), src: 'trad' }] },
  { id: 'face', part: 'body', short: '얼굴 인상', q: '얼굴 인상은 어떤 말을 자주 들어요?', opts: [
    { t: '이목구비가 크고 윤곽이 뚜렷하다', w: W(0, 2), src: 'app'},
    { t: '이목구비가 오밀조밀하고 얌전해 보인다', w: W(0, 0, 0, 2), src: 'app'},
    { t: '턱이 뾰족하고 입술이 얇아 날렵해 보인다', w: W(0, 0, 2), src: 'app'},
    { t: '인상이 강해서 한 번 보면 기억에 남는다', w: W(1, 0, 1), src: 'app' }] },
  { id: 'eyes', part: 'body', short: '눈빛', q: '눈빛은 어느 쪽이에요?', opts: [
    { t: '눈이 반짝이고 눈동자가 빨리 움직여요', w: W(0, 0, 2), src: 'app'},
    { t: '눈빛이 날카롭게 쏘아본다는 말을 들어요', w: W(1, 0, 1), src: 'app' },
    { t: '눈매가 순하고 차분해요', w: W(0, 0, 0, 2), src: 'app'},
    { t: '눈이 크고 점잖아 보여요', w: W(0, 2), src: 'app'}] },
  { id: 'skin', part: 'body', short: '피부', q: '피부는 어떤 편이에요?', opts: [
    { t: '두툼하고 땀구멍이 커서 조금 거칠어요', w: W(0, 3), src: 'app'},
    { t: '얇고 부드러운데 땀이 잘 안 나요', w: W(0, 0, 0, 3), src: 'app'},
    { t: '매끈하고 열이 오르면 금방 붉어져요', w: W(0, 0, 2), src: 'app' }] },
  { id: 'hands', part: 'body', short: '손발 온도', q: '손발은 어때요?', opts: [
    { t: '손발이 차서 겨울이 힘들어요', w: W(0, 0, 0, 3), src: 'later' },
    { t: '손발이 따뜻하거나 화끈거려요', w: W(0, 0, 3), src: 'later' },
    { t: '보통인데 손발이 잘 부어요', w: W(0, 2), src: 'app' }] },
  { id: 'voice', part: 'body', short: '목소리', q: '목소리는 어느 쪽에 가까워요?', opts: [
    { t: '맑고 높은 편이고 빨라요', w: W(0, 0, 2), src: 'app'},
    { t: '낮고 굵게 울려요', w: W(0, 2), src: 'app'},
    { t: '작고 조용해서 다시 묻는 사람이 있어요', w: W(0, 0, 0, 2), src: 'app'},
    { t: '크고 시원해서 멀리까지 들려요', w: W(1), src: 'app' }] },
  { id: 'talk', part: 'body', short: '말투', q: '말할 때 나는 어떤 편이에요?', opts: [
    { t: '생각보다 말이 먼저 나가고 빨라요', w: W(0, 0, 3), src: 'later' },
    { t: '말수가 적고 조리 있게 차분히 해요', w: W(0, 0, 0, 2), src: 'later' },
    { t: '천천히 무게 있게 해요', w: W(0, 2), src: 'later' },
    { t: '거침없이 핵심부터 꺼내요', w: W(1, 0, 1), src: 'app' }] },
  { id: 'walk', part: 'body', short: '걸음', q: '걸음걸이는 어때요?', opts: [
    { t: '빠르고 가볍게 앞으로 쏠리듯 걸어요', w: W(0, 0, 3), src: 'later' },
    { t: '무게 있게 천천히 걸어요', w: W(0, 2), src: 'later' },
    { t: '얌전하고 조용하게 걸어요', w: W(0, 0, 0, 2), src: 'later' },
    { t: '오래 걷거나 서 있으면 다리 힘이 금방 풀려요', w: W(3), src: 'trad' }] },
  { id: 'sweat', part: 'life', short: '땀', q: '땀을 흘리고 나면 어때요?', opts: [
    { t: '땀을 쭉 흘리면 몸이 개운해요', w: W(0, 3), src: 'trad' },
    { t: '땀을 많이 흘리면 기운이 빠지고 지쳐요', w: W(0, 0, 0, 3), src: 'trad' },
    { t: '땀은 보통인데 머리와 가슴 쪽에 많이 나요', w: W(0, 0, 1), src: 'app' }] },
  { id: 'digest', part: 'life', short: '소화', q: '소화는 어떤 편이에요?', opts: [
    { t: '잘 체하고 소화가 느려요', w: W(0, 0, 0, 3), src: 'trad' },
    { t: '빨리 먹어도 소화가 잘 돼요', w: W(0, 0, 2), src: 'app' },
    { t: '뭐든 잘 먹고 잘 삭혀요', w: W(0, 2), src: 'app' },
    { t: '먹은 게 잘 안 넘어가거나 도로 올라오는 느낌이 자주 있어요', w: W(2), src: 'trad' }] },
  { id: 'stool', part: 'life', short: '대변', q: '화장실 일은 어때요?', opts: [
    { t: '하루라도 못 보면 답답하고 불편해요', w: W(0, 0, 3), src: 'trad' },
    { t: '며칠 못 봐도 괜찮은데 설사하면 기운이 쭉 빠져요', w: W(0, 0, 0, 3), src: 'trad' },
    { t: '굵고 양이 많은 편이에요', w: W(0, 2), src: 'later' }] },
  { id: 'sleep', part: 'life', short: '잠', q: '잠은 어떤 편이에요?', opts: [
    { t: '눕기만 하면 잘 자고 잠이 많은 편', w: W(0, 2), src: 'app' },
    { t: '예민해서 작은 소리에도 깨요', w: W(0, 0, 0, 2), src: 'app' },
    { t: '덥게 자면 못 자서 이불을 차고 자요', w: W(0, 0, 2), src: 'app' }] },
  { id: 'heat', part: 'life', short: '더위 추위', q: '더위와 추위 중 뭐가 더 힘들어요?', opts: [
    { t: '더위가 힘들고 추위는 견딜 만해요', w: W(0, 0, 3), src: 'later' },
    { t: '추위가 훨씬 힘들어요', w: W(0, 0, 0, 3), src: 'later' },
    { t: '더위를 타고 땀이 많은 편이에요', w: W(0, 2), src: 'app' }] },
  { id: 'cold', part: 'life', short: '찬 음식', q: '찬 음식과 따뜻한 음식 중에서는요?', opts: [
    { t: '찬물, 찬 음식이 좋고 먹어도 탈이 없어요', w: W(0, 0, 3), src: 'later' },
    { t: '따뜻한 게 좋고 찬 걸 먹으면 배가 아파요', w: W(0, 0, 0, 3), src: 'later' },
    { t: '가리지 않고 다 잘 먹어요', w: W(0, 2), src: 'app' }] },
  { id: 'appetite', part: 'life', short: '먹는 양', q: '식욕과 먹는 양은 어때요?', opts: [
    { t: '식욕이 좋고 많이 먹는 편이에요', w: W(0, 3), src: 'later' },
    { t: '입이 짧고 조금만 먹어도 배불러요', w: W(0, 0, 0, 3), src: 'later' },
    { t: '빨리 먹고 양은 보통이에요', w: W(0, 0, 2), src: 'app' }] },
  { id: 'weak', part: 'life', short: '자주 불편한 곳', q: '평소에 자주 불편한 곳은 어디예요?', opts: [
    { t: '목과 기관지, 숨 쉬는 쪽', w: W(0, 2), src: 'later' },
    { t: '배가 차고 더부룩한 소화기 쪽', w: W(0, 0, 0, 2), src: 'later' },
    { t: '얼굴로 열이 오르고 입이 마르는 쪽', w: W(0, 0, 2), src: 'later' },
    { t: '허리 아래와 다리 힘이 약한 쪽', w: W(2), src: 'later' }] },
  { id: 'bold', part: 'mind', short: '먼저 나서기', q: '처음 해 보는 일에도 겁 없이 먼저 나서요.', w: W(2), src: 'app' },
  { id: 'own', part: 'mind', short: '내 판단대로', q: '남들과 생각이 달라도 내 판단대로 밀고 나가요.', w: W(2), src: 'app' },
  { id: 'start', part: 'mind', short: '벌이기와 마무리', q: '일을 벌이는 건 빠른데 마무리는 아쉬울 때가 많아요.', w: W(0, 0, 2), src: 'later' },
  { id: 'help', part: 'mind', short: '남 돕기', q: '남의 일에 잘 나서서 돕는다는 말을 들어요.', w: W(0, 0, 2), src: 'later' },
  { id: 'steady', part: 'mind', short: '꾸준함', q: '한번 시작한 일은 오래 걸려도 끝까지 해요.', w: W(0, 2), src: 'later' },
  { id: 'same', part: 'mind', short: '하던 대로', q: '새로운 일보다 하던 일을 그대로 하는 게 편해요.', w: W(0, 2), src: 'later' },
  { id: 'careful', part: 'mind', short: '꼼꼼함', q: '생각이 많고 작은 일도 꼼꼼히 챙겨요.', w: W(0, 0, 0, 2), src: 'app' },
  { id: 'shy', part: 'mind', short: '낯가림', q: '처음 보는 사람 앞에서는 말수가 줄고 조심스러워요.', w: W(0, 0, 0, 2), src: 'app' },
  { id: 'dwell', part: 'mind', short: '곱씹기', q: '마음에 걸리는 일이 있으면 오래 곱씹어요.', w: W(0, 0, 0, 2), src: 'app' },
];

// every question ends up as {id, part, short, q, opts:[{t, w, src, unknown?}]}: one shape for scoring
export const QUESTIONS = RAW.map(r => r.opts
  ? { ...r, opts: [...r.opts, UNKNOWN] }
  : { id: r.id, part: r.part, short: r.short, q: r.q, opts: AGREE.map(([t, f]) => ({ t, w: scale(r.w, f), src: r.src })) });
function scale(w, f) { return Object.fromEntries(TYPES.map(k => [k, w[k] * f])); }
export const qById = Object.fromEntries(QUESTIONS.map(q => [q.id, q]));

// the most each type can collect: types with fewer questions would otherwise always lose
export const MAX = Object.fromEntries(TYPES.map(k => [k, QUESTIONS.reduce((s, q) => s + Math.max(...q.opts.map(o => o.w[k])), 0)]));

// answers: {questionId: option index}. Missing or out-of-range answers count as unknown.
const chosen = answers => QUESTIONS.map(q => ({ q, o: q.opts[answers[q.id]] })).filter(x => x.o);
export function scores(answers) {
  const s = Object.fromEntries(TYPES.map(k => [k, 0]));
  for (const { o } of chosen(answers)) for (const k of TYPES) s[k] += o.w[k];
  return s;
}
export const answeredCount = answers => chosen(answers).length;
export const unknownCount = answers => QUESTIONS.length - chosen(answers).filter(x => !x.o.unknown).length;

// An answer is evidence for k only when, on the same max-normalized scale the ranking uses, it raised k more than
// any other type. lean = that margin in %p of the normalized score, so an answer that helped a rival more never shows.
const share = (w, k) => w[k] / MAX[k];
const lean = (w, k) => 100 * (share(w, k) - Math.max(...TYPES.filter(x => x !== k).map(x => share(w, x))));
export function evidence(answers, k, n = 5) {
  return chosen(answers).map(({ q, o }) => ({ id: q.id, short: q.short, part: q.part, src: o.src, answer: o.t, opt: q.opts.indexOf(o), lean: lean(o.w, k) }))
    .filter(e => e.lean > 0).sort((a, b) => b.lean - a.lean || QUESTIONS.indexOf(qById[a.id]) - QUESTIONS.indexOf(qById[b.id])).slice(0, n);
}

// Hold rule (app's choice, W1h): a type and its foods are shown only when enough answers really point at it.
// low: more than half unknown or unanswered | few: under SUPPORT_MIN answers for the first type |
// narrow: those answers all come from one part (몸, 생리 or 마음) | weak: none of them is a 원전 (trad) sign.
export const SUPPORT_MIN = 5;
export function holdReason(answers, first) {
  const all = evidence(answers, first, Infinity);
  if (unknownCount(answers) > QUESTIONS.length / 2) return 'low';
  if (all.length < SUPPORT_MIN) return 'few';
  if (new Set(all.map(e => e.part)).size < 2) return 'narrow';
  if (!all.some(e => e.src === 'trad')) return 'weak';
  return null;
}
// status: 'none' (nothing points anywhere) | 'hold' (see holdReason) | 'ok'.
// second is null when it scored 0: a 0% type is never named as 2순위. evidence2 lists the second type's own answers.
export function judge(answers) {
  const raw = scores(answers);
  const norm = Object.fromEntries(TYPES.map(k => [k, raw[k] / MAX[k]]));
  const total = TYPES.reduce((s, k) => s + norm[k], 0);
  const lowData = unknownCount(answers) > QUESTIONS.length / 2;
  if (total === 0) return { status: 'none', raw, norm, lowData: true, support: 0 };
  const ratio = Object.fromEntries(TYPES.map(k => [k, norm[k] / total]));
  const r = rank(ratio);
  if (ratio[r.second] === 0) Object.assign(r, { second: null, border: false });
  const hold = holdReason(answers, r.first);
  return { status: hold ? 'hold' : 'ok', hold, raw, norm, ratio, pct: pctOf(ratio), ...r, lowData, rare: r.first === 'ty',
    support: evidence(answers, r.first, Infinity).length, evidence: evidence(answers, r.first), evidence2: r.second ? evidence(answers, r.second) : [],
    // the 2nd type must pass the same rule before its own 할 일 and foods are offered (W1i, 재검증 새 1)
    secondHold: r.second ? holdReason(answers, r.second) : null };
}
// The developer tab (?dev=1) shows how judge() got there. Nothing is decided here: judge() is reused as is.
export const isDev = search => new URLSearchParams(search || '').get('dev') === '1';
export function trace(answers) {
  const rows = QUESTIONS.map(q => {
    const i = answers[q.id], o = q.opts[i];
    return { id: q.id, short: q.short, part: q.part, answer: o ? o.t : null, unknown: !o || !!o.unknown,
      w: o ? o.w : null, src: o && !o.unknown ? o.src : null, factor: q.part === 'mind' && o ? AGREE[i][1] : null };
  });
  const j = judge(answers);
  return { rows, max: MAX, border: BORDER, unknown: unknownCount(answers), unknownLimit: QUESTIONS.length / 2, supportMin: SUPPORT_MIN, hold: j.hold ?? null, judge: j };
}
// ties keep the TYPES order; 1e-9 keeps an exact 5%p gap out of the border case despite float noise
export function rank(ratio) {
  const order = [...TYPES].sort((a, b) => ratio[b] - ratio[a] || TYPES.indexOf(a) - TYPES.indexOf(b));
  const [first, second] = order, gap = ratio[first] - ratio[second];
  return { order, first, second, gap, border: gap < BORDER - 1e-9 };
}
// whole percents that add up to 100 (largest remainder)
export function pctOf(ratio) {
  const base = TYPES.map(k => ({ k, v: ratio[k] * 100, f: Math.floor(ratio[k] * 100) }));
  let left = 100 - base.reduce((s, b) => s + b.f, 0);
  for (const b of [...base].sort((x, y) => (y.v - y.f) - (x.v - x.f))) { if (left <= 0) break; b.f++; left--; }
  return Object.fromEntries(base.map(b => [b.k, b.f]));
}

/* ---------- foods ---------- */
export const CATS = ['곡류', '육류', '해산물', '채소', '과일', '음료', '양념'];
export function foodFit(food, k) {
  const fit = food.good.includes(k) ? 'good' : food.bad.includes(k) ? 'bad' : 'mid';
  const own = food.why && food.why[k];
  const reason = own || FIT_REASON[fit].replace('{nat}', NAT_WORD[food.nat] || '무난한');
  return { fit, reason, from: own ? 'why' : 'nat' };
}
export function foodsFor(foods, k) {
  const out = { good: {}, bad: {} };
  for (const side of ['good', 'bad']) for (const c of CATS) {
    const list = foods.filter(f => f.cat === c && f[side].includes(k));
    if (list.length) out[side][c] = list;
  }
  return out;
}
const norm = s => String(s || '').replace(/\s+/g, '').toLowerCase();
// W1o, W1p (재검증 6차, 7차): every search function first runs the query through this one cleaner, so the card search
// and the safety check see the same text. Full-width signs become plain (NFKC), spaces, punctuation and symbols become
// spaces (not \s: it counts U+FEFF as a space), then only Hangul, Latin letters, digits and spaces stay (an allow list,
// so any invisible mark such as U+200B, U+FE0F or U+034F goes). W1q (8차 1): Hangul means only syllables U+AC00-D7A3 and
// compatibility jamo U+3131-318E (after NFC joins plain jamo into syllables), so tone marks U+302E/F and old jamo go,
// and so does the invisible Hangul filler U+3164.
export const normQuery = q => String(q || '').normalize('NFKC').normalize('NFC').replace(/[\p{White_Space}\p{P}\p{S}]/gu, ' ')
  .replace(/[\u3164]/g, '').replace(/[^\uAC00-\uD7A3\u3131-\u318E\p{Script=Latin}0-9 ]/gu, '')
  .toLowerCase().replace(/\s+/g, ' ').trim();
// how a food matches the normalized query n: 0 same name, 1 name starts with it, 2 contains it, 9 no match
const foodRank = (f, n) => Math.min(...[f.n, ...(f.aka || [])].map(norm).map(x => (x === n ? 0 : x.startsWith(n) ? 1 : x.includes(n) ? 2 : 9)));
// name or alias, part of the word, spaces ignored. Exact first, then prefix, then the rest.
// A food may list parts people do not eat (notFood: 살구씨) and herb or prescription names (herb: 쌍화탕).
// partNote says which one the query names. A notFood query never links to the edible food (W1i, 논리검증 재검증 6).
// A name counts only as a whole word of the query (W1k, 재검증 2차 1, 3): 복어 간 and 복어간이 yes, 복어 간장 no,
// 인삼 inside 인삼차 no. A part written after its food may have spaces or 의 between (살구의 씨 = 살구씨).
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PARTICLE = '(?:으로|은|는|이|가|을|를|도|만|과|와|에|의|로)?';
function wordIn(q, name, bases = []) {
  const x = String(name).replace(/\s+/g, '');
  const base = bases.map(b => b.replace(/\s+/g, '')).find(b => x.startsWith(b) && x.length > b.length);
  const body = base ? esc(base) + '\\s*(?:의\\s*)?' + esc(x.slice(base.length)) : x.split('').map(esc).join('\\s*');
  return new RegExp('(?:^|[^가-힣a-z0-9])' + body + PARTICLE + '(?=$|[^가-힣a-z0-9])').test(String(q).toLowerCase());
}
const namesOf = f => [f.n, ...(f.aka || [])];
// W1n (재검증 5차 1, 2): block by allow list, not by a growing deny list.
// a. A notFood word that does not start with the food's name (행인) blocks wherever it sits, spaces ignored (행인가루).
// b. When the query names a food with parts people do not eat (f.parts: 살구, 은행, 복어, 복숭아, 매실, 자두, 앵두), by name, alias or stem
//    (은행나무), or by a one-letter alias at the start of a word (복 알찜), every word left after taking out the food's
//    names, particles and punctuation must be an ordinary cooking or plain word (SAFE_WORDS). Anything else (간, 쓸개,
//    장조림, 알려줘) turns the query into a part query. Harmless sentences can get the note too; that is the chosen side.
// c. Queries naming none of these foods are not touched.
const SAFE_WORDS = ['구이', '볶음', '찜', '탕', '국', '회', '지리', '매운탕', '튀김', '잼', '죽', '요리', '효능', '간장', '알밤', '간식',
  '조림', '무침', '전', '주스', '샐러드', '즙', '청', '장아찌', '통조림', '추천', '제철', '칼로리', '생선'];
const TAIL = /(으로|에서|에는|은|는|이|가|을|를|도|만|과|와|에|의|로)$/;
const safeWord = t => !t || SAFE_WORDS.includes(t) || SAFE_WORDS.includes(t.replace(TAIL, '')) || !t.replace(TAIL, '');
function partHit(foods, f, q, c) {
  const stems = [...namesOf(f), ...(f.stems || [])].map(norm).filter(s => s.length >= 2).sort((a, b) => b.length - a.length);
  for (const x of f.notFood || []) if (!stems.some(s => norm(x).startsWith(s)) && c.includes(norm(x))) return x;
  if (!(f.parts || []).length) return null;
  // 6차 1: the name is in the spaceless query but split by a space (살 구 씨, 백 과 잎): the part, no allow list
  const toks = q.split(' ').filter(Boolean);
  const others = foods.filter(g => g !== f).flatMap(namesOf).map(norm);
  // W1q: a name made only of pieces of other foods' names (감자 두부 holds 자두) is not this food
  const has = (str, x) => { const cov = new Array(str.length).fill(false);
    for (const o of others) if (o.length > 1) for (let k = str.indexOf(o); k >= 0; k = str.indexOf(o, k + 1)) cov.fill(true, k, k + o.length);
    for (let k = str.indexOf(x); k >= 0; k = str.indexOf(x, k + 1)) if (cov.slice(k, k + x.length).includes(false)) return true;
    return false; };
  if (stems.some(x => has(c, x) && !toks.some(t => has(t, x)))) {
    const p = f.parts.find(w => c.includes(norm(w)));
    return (p && (f.notFood || []).find(x => norm(x).includes(p))) || (f.notFood || []).slice(0, 3).join(', ');
  }
  const ones = namesOf(f).map(norm).filter(s => s.length === 1);
  let named = false;
  const left = toks.map(t => {
    if (stems.some(x => has(t, x))) { named = true; return stems.reduce((s, x) => s.split(x).join(''), t); }
    // 7차 1: a one-letter alias anywhere in a word names the food (참복, 자주복의, 까치복), unless it only sits inside
    // another food's name (복숭아, 전복, 복분자). What comes after it must pass the allow list.
    for (const o of ones) {
      const u = [...others.filter(x => x.length > 1 && x.includes(o)), ...NOT_RISK.filter(x => x.includes(o))].sort((a, b) => b.length - a.length).reduce((s, x) => s.split(x).join(' '), t);
      if (u.includes(o)) { named = true; return u.slice(u.lastIndexOf(o) + o.length).trim(); }
    }
    return t;
  });
  if (!named) return null;
  const bad = left.filter(t => !safeWord(t));
  if (!bad.length) return null;
  const p = (f.parts || []).find(w => bad.some(t => t.includes(w)));
  return (p && (f.notFood || []).find(x => norm(x).includes(p))) || (f.notFood || []).slice(0, 3).join(', ');
}
// W1l (재검증 3차 2): a herb word counts on its own, apart from food matches, unless that spot is inside a food name
// the query also holds (인삼 inside 인삼차 효능).
function herbIn(foods, h, c) {
  const covers = foods.flatMap(namesOf).map(norm).filter(x => x !== h && x.includes(h))
    .flatMap(x => { const out = []; for (let i = c.indexOf(x); i >= 0; i = c.indexOf(x, i + 1)) out.push([i, i + x.length]); return out; });
  for (let i = c.indexOf(h); i >= 0; i = c.indexOf(h, i + 1)) if (!covers.some(([a, b]) => a <= i && i + h.length <= b)) return true;
  return false;
}
// What the search saw in the query: part (food, name), herbs [(food, name)], and foods named inside it. The dev panel shows this too.
export function searchTrace(foods, q) {
  q = normQuery(q);
  const c = norm(q);
  const out = { part: null, herbs: [], words: [] };
  if (!c || foods.some(f => foodRank(f, c) === 0)) return out;
  for (const f of foods) { const name = !out.part && partHit(foods, f, q, c); if (name) out.part = { food: f, name }; }
  if (out.part) return out;
  for (const f of foods) for (const x of f.herb || []) if (herbIn(foods, norm(x), c)) out.herbs.push({ food: f, name: x }); // 홍삼과 쌍화탕: both
  // W1r (9차 3): a name counts at the start of a word only, so 아오리 is not 오리고기
  const toks = q.split(' ');
  out.words = foods.filter(f => namesOf(f).some(x => (norm(x).length >= 2 ? toks.some(t => t.startsWith(norm(x))) : wordIn(q, x))));
  return out;
}
// W1r (재검증 9차): this app sorts foods by type; it does not judge food safety. Any query that mentions how a food is
// eaten raw, a part such as seeds or innards, mould, sprouts, wild plants or a baby gets one shared line pointing to
// public guidance, and no suggestions. One-letter signals count at the start of a word (생고사리, 날콩) unless the word
// starts with a food name or an ordinary word (생강, 회향, 피망, 독일); longer ones count anywhere; phrases at a word start.
const RISK_SHORT = ['생', '날', '회', '피', '씨', '싹', '독', '잎'];
const RISK_LONG = ['생식', '육회', '미숙', '비살균', '새싹', '녹색', '초록', '씨앗', '혈액', '내장', '침샘', '타액선', '곰팡이', '독초',
  '독버섯', '자리공', '패류독소', '가열용', '가열조리용', '아기', '영아', '상온', '방치', '쓴맛'];
const RISK_PHRASE = ['안 익힌', '안 데친', '덜 익은', '덜 익힌', '살균 안 한', '채취 금지', '돌 전', '돌 이전', '1세 미만'];
const NOT_RISK = ['생강', '생선', '생각', '생일', '생활', '생리', '생수', '날씨', '회향', '회복', '회사', '피망', '피자', '피로', '피부', '피곤',
  '독일', '독감', '독소', '독서', '독특', '씨름', '날개', '행복', '축복', '복지', '복잡', '복습'];
// W1s (10차 4): the same ordinary words also keep the one-letter alias rule quiet (피로 회복 is not 복어).
const RAW_NAME = ['생간']; // a food alias that itself means raw liver keeps its signal
// W1s (재검증 10차 A, B): a search is understood only when every word splits, from the front, into food names, herb
// names, plain words (SAFE_WORDS) and particles with nothing left over (감자조림 = 감자 + 조림; 아오리씨 has 씨 left only
// after 사과's alias, 닭고기미가열 has 미가열 left). Anything not understood, or any risk word, gets the scope line.
const PARTICLES = ['으로', '에서', '에는', '은', '는', '이', '가', '을', '를', '도', '만', '과', '와', '에', '의', '로'];
export function understood(foods, q) {
  const toks = normQuery(q).split(' ').filter(Boolean);
  const vocab = new Set([...foods.flatMap(f => [...namesOf(f), ...(f.herb || [])]).map(norm), ...SAFE_WORDS]);
  const splits = t => { const ok = [true];
    for (let i = 1; i <= t.length; i++) { ok[i] = false;
      for (let j = 0; j < i && !ok[i]; j++) if (ok[j] && (vocab.has(t.slice(j, i)) || (j > 0 && PARTICLES.includes(t.slice(j, i))))) ok[i] = true; }
    return ok[t.length]; };
  return toks.length > 0 && toks.every(splits);
}
export const searchScope = (foods, q) => !understood(foods, q) || riskWords(foods, q).length > 0;
// W1t (11차 1): suggestions appear only under the scope line, so a card opened from a suggestion keeps that line too
export const showScope = (foods, q, fromSuggestion = false) => fromSuggestion || searchScope(foods, q);
export function riskWords(foods, q) {
  q = normQuery(q);
  const c = norm(q), toks = q.split(' ').filter(Boolean);
  const cover = [...foods.flatMap(namesOf).map(norm).filter(x => x.length >= 2 && !RAW_NAME.includes(x)), ...NOT_RISK];
  // a signal glued after a food name counts too (사과씨, 장어피)
  const afterName = t => { const x = cover.filter(n => t.startsWith(n) && !NOT_RISK.includes(n)).sort((a, b) => b.length - a.length)[0]; return x ? t.slice(x.length) : ''; };
  const hits = [
    ...RISK_PHRASE.filter(p => new RegExp('(^| )' + p.split(' ').join(' ?')).test(q)),
    ...RISK_LONG.filter(w => c.includes(w)),
    ...RISK_SHORT.filter(s => toks.some(t => [t, afterName(t)].some(u => u.startsWith(s) && !cover.some(x => u.startsWith(x))))),
  ];
  return [...new Set(hits)];
}
// partNote: {kind, food, name} where name is only the part or herb word the query used, never the whole query (first herb only).
export function partNote(foods, q) {
  const t = searchTrace(foods, q);
  return t.part ? { kind: 'notFood', ...t.part } : t.herbs.length ? { kind: 'herb', ...t.herbs[0] } : null;
}
export function searchFoods(foods, q) {
  const n = norm(normQuery(q));
  if (!n) return [];
  const t = searchTrace(foods, q);
  if (t.part) return [];
  const hit = foods.map(f => ({ f, r: foodRank(f, n) })).filter(x => x.r < 9).sort((a, b) => a.r - b.r).map(x => x.f);
  if (hit.length) return hit;
  return [...new Set([...t.words, ...t.herbs.map(h => h.food)])]; // 인삼과 꿀 -> 꿀, 인삼차
}

/* ---------- developer panel (?dev=1) ----------
   Rows [label key in DEV.panel, value, tag in DEV.tag] for one screen. Only values core already has; nothing decided here. */
const r2 = x => String(Number(x.toFixed(2)));
const perType = f => TYPES.map(k => `${TYPE[k].name.slice(0, 2)} ${f(k)}`).join(', ');
function foodStats(foods) {
  return [['cats', CATS.map(c => `${c} ${foods.filter(f => f.cat === c).length}`).join(', '), 'app'],
    ['basis', `trad ${foods.filter(f => f.basis === 'trad').length}, app ${foods.filter(f => f.basis === 'app').length}`, 'app']];
}
export function devRows(screen, c = {}) {
  const P = DEV.panel;
  if (screen === 'start') return [
    ['questions', `${QUESTIONS.length} (${['body', 'life', 'mind'].map(p => `${PART[p]} ${QUESTIONS.filter(q => q.part === p).length}`).join(', ')})`, 'app'],
    ['border', `${BORDER * 100}%p`, 'app'], ['lowLimit', `> ${QUESTIONS.length / 2}`, 'app'], ['max', perType(k => MAX[k]), 'app'],
    ['people', `${c.people} / ${c.limit}`, 'app'], ['bones', c.paid ? P.yes : P.no, 'app'], ['db', String(c.db), 'app']];
  if (screen === 'quiz') {
    const q = QUESTIONS[c.i], j = trace(c.answers).judge;
    return [['qid', `${q.id} (${c.i + 1} / ${QUESTIONS.length})`, 'app'], ['part', PART[q.part], 'app'],
      ...q.opts.map((o, i) => ['opt', `${i + 1}. ${o.t}: ${perType(k => r2(o.w[k]))}${q.part === 'mind' ? ` (x${AGREE[i][1]})` : ''}`, o.src || 'app']),
      ['answered', `${answeredCount(c.answers)} / ${QUESTIONS.length}`, 'app'], ['raw', perType(k => r2(j.raw[k])), 'app'],
      ['ratio', j.status === 'ok' ? perType(k => (j.ratio[k] * 100).toFixed(1) + '%') : P.none, 'app']];
  }
  if (screen === 'foods') {
    const by = foodsFor(c.foods, c.k), n = side => Object.values(by[side]).reduce((s, l) => s + l.length, 0);
    return [['type', TYPE[c.k].name, 'app'], ['fit', `${n('good')} / ${n('bad')}`, 'trad'], ...foodStats(c.foods)];
  }
  if (screen === 'search') {
    const n = norm(normQuery(c.q)), kinds = [0, 1, 2].map(r => (n ? c.foods.filter(f => foodRank(f, n) === r).length : 0));
    const t = searchTrace(c.foods, c.q || '');
    return [['query', n || P.empty, 'app'], ['match', P.kinds.map((w, i) => `${w} ${kinds[i]}`).join(', '), 'app'],
      ['part', t.part ? `${t.part.name} (${t.part.food.n})` : P.none2, 'app'], ['herb', t.herbs.length ? t.herbs.map(h => `${h.name} (${h.food.n})`).join(', ') : P.none2, 'app'],
      ['words', t.words.length ? t.words.map(f => f.n).join(', ') : P.none2, 'app'], ...foodStats(c.foods)];
  }
  return [];
}
// nothing found: foods whose name sits inside the query (찹쌀떡 -> 찹쌀), else ones sharing two letters in a row.
// W1p (재검증 7차 1): the same safety check comes first, and foods with uneaten parts (살구, 은행, 복어) are never
// suggested; their card opens only when the name itself is searched.
export function similarFoods(foods, q, n = 5) {
  const s = norm(normQuery(q));
  if (!s) return [];
  if (partNote(foods, q)?.kind === 'notFood' || riskWords(foods, q).length) return [];
  if (normQuery(q).includes(' ')) return []; // W1s (10차 C): suggestions only for a one-word typo
  if (understood(foods, q)) return []; // W1t: and only when not understood, so they always sit under the scope line
  foods = foods.filter(f => !(f.parts || []).length);
  const inside = foods.filter(f => [f.n, ...(f.aka || [])].some(x => norm(x).length >= 1 && s.includes(norm(x))));
  if (inside.length) return inside.slice(0, n);
  const grams = new Set([...Array(Math.max(0, s.length - 1)).keys()].map(i => s.slice(i, i + 2)));
  return foods.filter(f => [f.n, ...(f.aka || [])].some(x => [...grams].some(g => norm(x).includes(g)))).slice(0, n);
}

/* ---------- 체질 회식 ---------- */
// picks = the type of the line chosen in each scene. Scenes about sweat, cold drinks and digestion come from the old book, so they count twice
export const PARTY_HEAVY = [2, 5, 9];
export function partyJudge(picks) {
  const n = Object.fromEntries(TYPES.map(k => [k, 0])); picks.forEach((k, i) => { n[k] += PARTY_HEAVY.includes(i) ? 2 : 1; });
  const total = Object.values(n).reduce((a, b) => a + b, 0), order = ['te', 'se', 'sy', 'ty'].sort((a, b) => n[b] - n[a]);
  return { pct: pctOf(Object.fromEntries(TYPES.map(k => [k, n[k] / total]))), first: order[0], second: n[order[1]] ? order[1] : null };
}
// the people at one table, sent in a link: name.type,name.type
export const TABLE_MAX = 8;
export const packTable = people => people.map(p => `${p.n.replace(/[.,]/g, ' ')}.${p.k}`).join(',');
export const readTable = s => String(s || '').split(',').map(x => x.split('.')).filter(([n, k, more]) => n && TYPES.includes(k) && more === undefined).slice(0, TABLE_MAX).map(([n, k]) => ({ n: n.slice(0, 8), k }));
// foods nobody at the table should skip, the ones that suit most people first
export const tableFoods = (foods, people) => foods.filter(f => !people.some(p => f.bad.includes(p.k))).map(f => ({ f, n: people.filter(p => f.good.includes(p.k)).length })).filter(x => x.n).sort((a, b) => b.n - a.n);
