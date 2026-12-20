// 체질 회식: ten scenes at a grill house, then a table friends join through a link. The sums are in core.js.
import { $, el, copyText } from './ui.js';
import { partyJudge, packTable, readTable, tableFoods, TABLE_MAX, TYPES } from './core.js';
import { TYPE, FOODS } from './texts.js';
import { SCENE, ROLE, MISSING, CROWD, FULL, DISH } from './party-texts.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches, NAME = 'kolong-balance-name', TABLE = 'kolong-party-table', INK = '#14294a', TINT = { ty: '#ffd54a', te: '#c9a27a', sy: '#ff8a73', se: '#8fc4ff' };
const show = id => { for (const s of ['start', 'play', 'done']) $(s).hidden = s !== id; $(id).focus({ preventScroll: true }); scrollTo(0, 0); };
const kept = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window */ } };
const fromLink = () => { try { return location.hash.startsWith('#t=') ? readTable(decodeURIComponent(location.hash.slice(3))) : []; } catch { return []; } };
const foods = DISH.map(n => FOODS.find(f => f.n === n)), plain = k => TYPE[k].name;
let guests = fromLink(), name = '나', picks = [], run = 0, skip = null, R = null, people = [];

function start() {
  run++; show('start'); const n = kept(NAME); $('name').value = typeof n === 'string' ? n : ''; $('table0').hidden = !guests.length; $('go').textContent = guests.length ? '나도 앉기' : '고깃집 들어가기';
  if (guests.length) { $('lead').textContent = `${guests.map(p => p.n).join(', ')}${guests.length > 1 ? ' 다 같이' : ''} 자리 맡아 놨어요. 어디 앉을지는 하는 짓을 보고 정해요.`; $('table0').ariaLabel = guests.map(p => `${p.n} ${plain(p.k)}`).join(', '); paint($('table0'), guests); }
}
$('who').addEventListener('submit', e => { e.preventDefault(); document.activeElement?.blur(); name = $('name').value.trim().replace(/[.,]/g, ' ') || '나'; keep(NAME, name === '나' ? '' : name); run++; picks = []; $('grill').replaceChildren(...SCENE.map(() => el('li'))); show('play'); try { count('party'); } catch { /* counter blocked */ } scene(); });
for (const b of ['quit', 'again']) $(b).addEventListener('click', start);

function scene() {
  const i = picks.length, [title, lead, lines] = SCENE[i], ks = Object.keys(lines); for (let j = ks.length - 1; j > 0; j--) { const r = Math.floor(Math.random() * (j + 1)); [ks[j], ks[r]] = [ks[r], ks[j]]; }
  $('step').textContent = `${i + 1} / 10`; $('scene').textContent = title; $('lead2').textContent = lead; $('memo').textContent = ''; $('spy').className = '';
  $('opts').replaceChildren(...ks.map(k => el('button', { type: 'button', textContent: lines[k][0], onclick: e => pick(k, e.currentTarget) })));
}
async function pick(k, b) {
  if (picks.length !== Number($('step').textContent.split(' ')[0]) - 1) return; const my = run, i = picks.length; picks.push(k); b.className = 'on'; $('opts').className = 'shut'; $('grill').children[i].className = 'done'; $('memo').textContent = SCENE[i][2][k][1]; $('spy').className = 'up'; navigator.vibrate?.(25);
  await new Promise(ok => { const t = setTimeout(ok, still ? 900 : 1500); skip = () => { clearTimeout(t); ok(); }; }); skip = null; if (my !== run) return; $('opts').className = ''; if (picks.length < 10) scene(); else finish();
}
$('play').addEventListener('click', e => { if (!e.target.closest('button')) skip?.(); });

function finish() {
  run++; R = partyJudge(picks); const k = R.first, [role, stamp, like, warn] = ROLE[k], seen = picks.map((p, i) => [p, i]).filter(x => x[0] === k);
  const before = guests.length ? guests : readTable(kept(TABLE)); people = [...before.filter(p => p.n !== name), { n: name, k }].slice(-TABLE_MAX); keep(TABLE, packTable(people)); if (guests.length) { guests = []; history.replaceState(null, '', location.pathname); }
  show('done'); document.body.style.setProperty('--tint', TINT[k]); $('caught').textContent = `열 번 중 ${seen.length}번 들켰어요`; $('role').textContent = role; $('kind').textContent = `${plain(k)}, ${stamp}`;
  $('pct').replaceChildren(...[...TYPES].sort((a, b) => R.pct[b] - R.pct[a] || (b === k) - (a === k)).map(t => { const i = el('i'); i.style.width = R.pct[t] + '%'; i.style.background = TINT[t]; return el('li', {}, el('b', {}, plain(t)), el('span', {}, i), el('em', {}, R.pct[t] + '%')); }));
  const part = (h, ...x) => el('article', {}, el('h3', {}, h), ...x.map(s => (typeof s === 'string' ? el('p', {}, s) : s))), eat = foods.filter(f => f.good.includes(k)).slice(0, 4), skipIt = foods.filter(f => f.bad.includes(k)).slice(0, 3), dish = l => el('ul', {}, ...l.map(f => el('li', {}, el('b', {}, f.n + '. '), f.why[k] || f.note)));
  $('mine').replaceChildren(part('회식에서 나는', like), part('코롱이 수첩', el('ul', {}, ...seen.slice(0, 5).map(([, i]) => el('li', {}, SCENE[i][2][k][1])))), ...(R.second ? [part('몰래 섞인 체질', `${plain(R.second)}도 ${R.pct[R.second]}% 있어요. 피곤하면 ${ROLE[R.second][0]} 쪽으로 변해요.`)] : []), part('다음 회식 때', warn), part('불판에 올릴 것', dish(eat)), ...(skipIt.length ? [part('젓가락 덜 갈 것', dish(skipIt))] : []));
  table();
}
function table() {
  const n = Object.fromEntries(TYPES.map(k => [k, people.filter(p => p.k === k).length])), none = TYPES.filter(k => !n[k]), many = TYPES.find(k => n[k] > 2), menu = tableFoods(foods, people).slice(0, 3);
  $('table').ariaLabel = people.map(p => `${p.n} ${plain(p.k)}`).join(', '); paint($('table'), people); $('clear').hidden = people.length < 2;
  $('mood').textContent = people.length === 1 ? '아직 혼자예요. 친구한테 보내면 이 자리에 한 명씩 앉아요.' : !none.length ? FULL : many ? `${plain(many)}만 ${n[many]}명이에요. ${CROWD[many]}` : MISSING[none[0]];
  $('menu').replaceChildren(el('h3', {}, people.length > 1 ? '다 같이 먹기 좋은 것' : '무난하게 시킬 것'), el('p', {}, menu.map(x => x.f.n).join(', ')), ...(people.length > 1 ? [el('small', {}, `여기 앉은 ${people.length}명 중 덜 맞는 사람이 없는 것만 골랐어요.`)] : []));
}
$('clear').addEventListener('click', () => { people = [{ n: name, k: R.first }]; keep(TABLE, packTable(people)); table(); });

// ---- the table from above, everyone a Korong with the thing they always do
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; }); let dog = null;
async function paint(c, list, title = '') {
  const [img] = await Promise.all([dog ||= load('sprites/main.webp'), document.fonts?.load("900 40px 'Pretendard Variable'", '회식').catch(() => {})]), top = title ? 150 : 0, H = 1080 + top; c.width = 1080; c.height = H; const g = c.getContext('2d'); g.lineJoin = g.lineCap = 'round';
  const disc = (x, y, r, f, w = 8, ry = r) => { g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, 7); g.fillStyle = f; g.fill(); if (w) { g.lineWidth = w; g.strokeStyle = INK; g.stroke(); } }, line = (pts, w, color = INK) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.lineWidth = w; g.strokeStyle = color; g.stroke(); };
  const say = (s, x, y, size, color, max) => { g.font = `900 ${size}px 'Pretendard Variable',Pretendard,sans-serif`; const m = g.measureText(s).width; if (m > max) g.font = `900 ${size * max / m}px 'Pretendard Variable',Pretendard,sans-serif`; g.textAlign = 'center'; g.fillStyle = color; g.fillText(s, x, y); };
  g.fillStyle = '#1f7a55'; g.fillRect(0, 0, 1080, H); if (title) say(title, 540, 110, 74, '#fff', 1000); g.translate(0, top);
  disc(540, 540, 318, '#d8a15f', 10); disc(540, 540, 176, '#c9d0d6', 10); disc(540, 540, 148, '#3a3f49', 8); for (let i = -4; i < 5; i++) line([[540 + i * 30, 540 - Math.sqrt(1 - (i / 5) ** 2) * 138], [540 + i * 30, 540 + Math.sqrt(1 - (i / 5) ** 2) * 138]], 6, '#8d95a1');
  for (const [x, y, r, f] of [[490, 500, .3, '#b5603a'], [590, 520, -.4, '#d98672'], [520, 600, -.1, '#b5603a'], [606, 606, .5, '#d98672']]) { g.save(); g.translate(x, y); g.rotate(r); g.beginPath(); g.roundRect(-44, -20, 88, 40, 14); g.fillStyle = f; g.fill(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); line([[-26, -2], [26, -2]], 5, '#f7d9c8'); g.restore(); }
  const seats = Math.max(4, list.length), size = seats > 6 ? 150 : 190;
  for (let i = 0; i < seats; i++) {
    const a = -Math.PI / 2 + i * 2 * Math.PI / seats, x = 540 + Math.cos(a) * 396, y = 528 + Math.sin(a) * 392, p = list[i];
    if (!p) { g.setLineDash([16, 18]); disc(x, y, size * .52, '#ffffff22', 6); g.setLineDash([]); say('빈자리', x, y + 12, 36, '#fff', 160); continue; }
    disc(x, y, size * .6, TINT[p.k], 8); const h = size, w = h * img.width / img.height; g.drawImage(img, x - w / 2, y - h * .6, w, h); const s = size / 190, X = x + 74 * s, Y = y + 4 * s;
    if (p.k === 'ty') { line([[X - 26 * s, Y + 44 * s], [X, Y]], 16 * s); disc(X + 6 * s, Y - 12 * s, 21 * s, '#8b94a5', 6); } else if (p.k === 'sy') { line([[X - 10 * s, Y + 50 * s], [X - 14 * s, Y - 42 * s]], 11 * s); line([[X - 10 * s, Y + 50 * s], [X + 26 * s, Y - 36 * s]], 11 * s); } else if (p.k === 'te') { disc(X - 2 * s, Y - 4 * s, 34 * s, '#fff', 6, 17 * s); g.beginPath(); g.arc(X - 2 * s, Y, 34 * s, 0, Math.PI); g.closePath(); g.fillStyle = '#e8eef4'; g.fill(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); } else { g.beginPath(); g.roundRect(x - 46 * s, y + 18 * s, 92 * s, 24 * s, 12 * s); g.fillStyle = '#e2513c'; g.fill(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); line([[x + 26 * s, y + 42 * s], [x + 30 * s, y + 72 * s]], 18 * s, '#e2513c'); }
    const tag = `${p.n}, ${plain(p.k)}`; g.font = "900 34px 'Pretendard Variable',Pretendard,sans-serif"; const m = Math.min(220, g.measureText(tag).width) + 36; g.beginPath(); g.roundRect(x - m / 2, y + size * .46, m, 54, 27); g.fillStyle = '#fffdf6'; g.fill(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); say(tag, x, y + size * .46 + 39, 34, INK, 220);
  }
  return c;
}
$('send').addEventListener('click', async () => {
  const b = $('send'), label = b.textContent, tell = s => { b.textContent = s; setTimeout(() => { b.textContent = label; }, 2000); }, seats = people.map(p => (p.n === '나' ? { ...p, n: '친구' } : p)), url = `${location.origin}${location.pathname}#t=${encodeURIComponent(packTable(seats))}`, say = `나는 회식 때 "${ROLE[R.first][0]}"래(${plain(R.first)}). 자리 맡아 놨으니까 너도 앉아 봐`;
  try {
    const c = await paint(el('canvas'), seats, people.length > 1 ? `우리 자리, ${people.length}명` : ROLE[R.first][0]), blob = await new Promise(ok => c.toBlob(ok, 'image/png')), pic = new File([blob], 'party.png', { type: 'image/png' });
    if (navigator.share) { const d = { text: `${say}\n${url}` }; if (navigator.canShare?.({ files: [pic] })) d.files = [pic]; await navigator.share(d); return; }
    tell(await copyText(`${say}\n${url}`) ? '글과 링크를 복사했어요' : '화면을 캡처해서 보내 주세요');
  } catch (e) { if (e.name !== 'AbortError') tell('화면을 캡처해서 보내 주세요'); }
});
addEventListener('hashchange', () => { guests = fromLink(); start(); });
start();
