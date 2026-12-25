// 달력에 보이는 날과 구글 주소, .ics로 가는 날을 열두 달치 맞춰 본다. 규칙(RRULE)은 core.js와 따로, 여기서 새로 풀어 센다
import fs from 'fs'; import path from 'path'; import vm from 'vm'; import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export function load(file) { const c = { console, TextEncoder, TextDecoder, URL, module: { exports: {} } }; vm.createContext(c); vm.runInContext(fs.readFileSync(file, 'utf8') + ';this.Core=Core;', c); return c.Core; }
const DAY = 864e5, U = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)), S = t => new Date(t).toISOString().slice(0, 10), WD = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const dash = s => s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8);
export function expand(start, rule, to) { // 시작한 날과 RRULE로 나오는 날들
  if (!rule) return [start];
  const r = Object.fromEntries(rule.replace(/^RRULE:/, '').split(';').map(x => x.split('='))), until = r.UNTIL ? dash(r.UNTIL) : to, end = until < to ? until : to, out = [], step = +(r.INTERVAL || 1);
  if (r.UNTIL && r.UNTIL.length > 8 && !/T145959Z$/.test(r.UNTIL)) throw new Error('UNTIL ' + r.UNTIL);
  for (let t = U(start); S(t) <= end; t += DAY) {
    const d = new Date(t), y = d.getUTCFullYear(), m = d.getUTCMonth(), n = d.getUTCDate(), last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), s0 = new Date(U(start));
    let ok;
    if (r.FREQ === 'WEEKLY') ok = (t - U(start)) / DAY % (7 * step) === 0;
    else if (r.FREQ === 'YEARLY' && r.BYMONTH) ok = m + 1 === +r.BYMONTH && n === last;
    else if (r.FREQ === 'YEARLY') ok = m === s0.getUTCMonth() && n === s0.getUTCDate();
    else if (r.BYDAY) { const k = /^(-?\d)(..)$/.exec(r.BYDAY); ok = WD[d.getUTCDay()] === k[2] && (k[1] === '-1' ? n + 7 > last : Math.ceil(n / 7) === +k[1]); }
    else if (r.BYSETPOS === '-1') ok = n === Math.max(...r.BYMONTHDAY.split(',').map(Number).filter(x => x <= last));
    else ok = n === s0.getUTCDate();
    if (ok) out.push(S(t));
  }
  if (out[0] !== start) throw new Error('시작하는 날이 규칙과 다르다 ' + start + ' ' + rule);
  return out;
}
const key = (d, t, title, place) => [d, t || '', title, place || ''].join(' | ');
/* 달력 화면에 보이는 것 */
export function shown(C, it, from, to) {
  return C.range({ items: [it], people: {} }, from, to).map(o => o.kind === 'meet' ? key(o.date, o.time, it.title, o.place) : o.kind === 'trial' ? key(o.date, '', it.title + ' 무료 체험 끝나는 날') : o.free ? 'free ' + o.date : key(o.date, '', it.title + ' ' + C.money(o.amount, it.currency) + ' 결제')).sort();
}
const inside = (d, from, to) => d >= from && d <= to;
export function google(C, it, from, to) {
  const p = C.gcalPlan(it, from), out = [];
  for (const e of p.events) {
    const q = new URL(e.link).searchParams, [a] = q.get('dates').split('/'), start = dash(a), time = a.length > 8 ? a.slice(9, 11) + ':' + a.slice(11, 13) : '';
    for (const d of expand(start, q.get('recur') || '', to)) if (inside(d, from, to)) out.push(key(d, time, q.get('text'), q.get('location')));
  }
  return { days: out.sort(), gaps: p.gaps, free: p.free, tell: C.gcalTell(it, p, from).join(' ') };
}
export function icsDays(C, it, from, to) {
  const txt = C.ics([it], new Date(0)).replace(/\r\n /g, ''), out = [];
  for (const v of txt.split('BEGIN:VEVENT').slice(1)) {
    const g = k => (new RegExp('^' + k + '[^:\\n]*:(.*)\\r?$', 'm').exec(v) || [])[1] || '', un = s => s.replace(/\\([;,\\])/g, '$1'), st = g('DTSTART'), time = st.length > 8 ? st.slice(9, 11) + ':' + st.slice(11, 13) : '', ex = [...v.matchAll(/^EXDATE[^:]*:(\d{8})(T\d{6})?/gm)].map(m => { if ((m[2] ? m[2].slice(1, 5) : '') !== time.replace(':', '')) throw new Error('EXDATE 시간'); return dash(m[1]); });
    const all = expand(dash(st), /^RRULE:(.*?)\r?$/m.test(v) ? RegExp.$1 : '', to); for (const x of ex) if (x <= to && !all.includes(x)) throw new Error('EXDATE가 되풀이에 없는 날이다 ' + x);
    for (const d of all) if (!ex.includes(d) && inside(d, from, to)) out.push(key(d, time, un(g('SUMMARY')), un(g('LOCATION'))));
  }
  return out.sort();
}
/* 다른 것이 있으면 까닭을 돌려준다 */
export function compare(C, raw, from) {
  const it = C.tidy(raw), to = S(U(from) + 365 * DAY), all = shown(C, it, from, to), want = all.filter(x => !x.startsWith('free ')), free = all.filter(x => x.startsWith('free ')).map(x => x.slice(5)), bad = [], same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const g = google(C, it, from, to), gaps = g.gaps.filter(d => inside(d, from, to)), left = g.days.slice(), more = [];
  for (const w of want) { const i = left.indexOf(w); if (i >= 0) left.splice(i, 1); else bad.push('구글에 없음 ' + w); }
  for (const l of left) more.push(l.slice(0, 10));
  if (!same(more.sort(), gaps.slice().sort())) bad.push('구글에만 있음 ' + more + ' / 알린 날 ' + gaps);
  if (g.gaps.length && !/그대로 나와요/.test(g.tell) || g.free.length && !/무료 체험 중/.test(g.tell)) bad.push('차이를 화면에 적지 않음');
  if (!same(free, g.free.filter(d => inside(d, from, to)))) bad.push('체험 중인 날 ' + free);
  const c = icsDays(C, it, from, to); if (!same(c, want)) bad.push('.ics ' + JSON.stringify(c.filter(x => !want.includes(x))) + ' 빠짐 ' + JSON.stringify(want.filter(x => !c.includes(x))));
  return bad;
}
const meet = o => Object.assign({ id: 'a', kind: 'meet', title: '고전읽기', date: '2027-01-20', time: '19:30', end: '21:00', place: '은평, 3층' }, o), sub = o => Object.assign({ id: 'b', kind: 'sub', title: '영상', amount: 17000, date: '2026-12-31', repeat: 'monthly' }, o);
export const CASES = [
  ['셋째 수요일을 27일로 옮김', meet({ repeat: 'monthlyNth', moves: { '2027-01-20': { date: '2027-01-27', time: '19:30' } } })],
  ['가운데 회차를 옮김', meet({ repeat: 'monthlyNth', moves: { '2027-03-17': { date: '2027-03-24', time: null } } })],
  ['하루만 지움', meet({ repeat: 'weekly', skips: ['2027-02-03'] })], ['첫 회차를 지움', meet({ repeat: 'weekly', skips: ['2027-01-20'] })],
  ['하루만 시간이 바뀜', meet({ repeat: 'weekly', moves: { '2027-02-03': { date: '2027-02-03', time: '18:00' } } })], ['하루만 장소가 바뀜', meet({ repeat: 'weekly', moves: { '2027-02-03': { date: '2027-02-03', time: '19:30', place: '구립도서관' } } })],
  ['끝나는 날', meet({ repeat: 'biweekly', until: '2027-03-03' })], ['끝나는 날에 시간이 없음', meet({ repeat: 'weekly', time: null, end: null, until: '2027-02-17' })], ['끝 회차를 지움', meet({ repeat: 'biweekly', until: '2027-03-03', skips: ['2027-03-03'] })], ['한 번만 남음', meet({ repeat: 'weekly', until: '2027-01-21' })], ['모두 옮김', meet({ repeat: 'weekly', until: '2027-01-27', moves: { '2027-01-20': { date: '2027-01-21' }, '2027-01-27': { date: '2027-01-28' } } })],
  ['끝난 되풀이의 마지막을 뒤로 옮김', meet({ date: '2026-11-25', repeat: 'weekly', until: '2026-12-23', moves: { '2026-12-23': { date: '2026-12-30', time: '20:00' } } })], ['앞으로 옮김', meet({ repeat: 'weekly', moves: { '2027-01-20': { date: '2027-01-10', time: '10:00' } } })],
  ['31일마다', meet({ date: '2026-12-31', repeat: 'monthlyDate' })], ['다섯째 주', meet({ date: '2027-01-30', repeat: 'monthlyNth' })], ['마지막 주', meet({ date: '2027-01-27', repeat: 'monthlyLast', skips: ['2027-02-24'] })], ['밤 11시', meet({ time: '23:10', end: null, repeat: 'weekly' })], ['한 번', meet({ repeat: 'none' })], ['한 번을 옮김', meet({ repeat: 'none', moves: { '2027-01-20': { date: '2027-01-22' } } })],
  ['말일 구독', sub({})], ['해마다', sub({ repeat: 'yearly', date: '2024-02-29' })], ['끊은 구독', sub({ cancelled: '2026-12-20', date: '2026-10-05' })], ['끊을 날이 정해진 구독', sub({ cancelled: '2027-04-10', date: '2026-10-05' })],
  ['체험 뒤 첫 결제', sub({ date: '2027-01-24', trialEnds: '2027-01-23' })], ['체험 중에 결제일이 낌', sub({ date: '2027-01-05', trialEnds: '2027-02-20' })], ['체험만 하고 끊음', sub({ date: '2027-01-24', trialEnds: '2027-01-23', cancelled: '2027-01-20' })],
  ['요금이 바뀜', sub({ date: '2027-01-18', raise: { from: '2027-02-01', was: 13500 } })], ['바뀌기 전 결제가 여러 번', sub({ date: '2026-10-05', raise: { from: '2027-04-05', was: 13500 } })], ['이미 바뀐 요금', sub({ date: '2026-10-05', raise: { from: '2026-12-01', was: 13500 } })], ['체험 뒤에 요금이 바뀜', sub({ date: '2027-01-05', trialEnds: '2027-01-20', raise: { from: '2027-04-01', was: 9900 } })], ['바뀌고 끊음', sub({ date: '2026-12-05', raise: { from: '2027-03-01', was: 9900 }, cancelled: '2027-06-01' })],
];
function random(C, n) { // 무작위로 만든 것들
  let s = 11; const rnd = k => (s = (s * 1103515245 + 12345) % 2147483648) % k, add = (d, k) => S(U(d) + k * DAY), out = [];
  for (let i = 0; i < n; i++) {
    const date = add('2026-06-01', rnd(300)), t = rnd(3) ? '19:00' : null;
    if (rnd(3)) {
      const it = meet({ date, time: t, end: rnd(2) ? '21:00' : null, repeat: ['none', 'weekly', 'biweekly', 'monthlyDate', 'monthlyNth', 'monthlyLast'][rnd(6)], until: rnd(3) ? null : add(date, rnd(400)) }), days = C.occ(C.tidy(it), date, add(date, 300)).map(o => o.date);
      it.skips = days.filter(() => !rnd(7)); it.moves = {}; days.filter(() => !rnd(7)).forEach(d => { it.moves[d] = { date: add(d, rnd(20) - 9), time: rnd(2) ? '10:30' : null }; if (!rnd(3)) it.moves[d].place = '다른 곳'; }); if (!rnd(5)) it.skips.push(add(date, rnd(100)));
      out.push(['무작위 ' + i, it]);
    } else out.push(['무작위 ' + i, sub({ date, repeat: rnd(4) ? 'monthly' : 'yearly', currency: rnd(3) ? 'KRW' : 'USD', trialEnds: rnd(3) ? null : add(date, rnd(60) - 20), cancelled: rnd(4) ? null : add(date, rnd(400)), raise: rnd(3) ? undefined : { from: add(date, rnd(300)), was: 5000 } })]);
  }
  return out;
}
export function run(file) {
  const C = load(file || path.join(root, 'src/core.js')), out = { cases: 0, bad: [] };
  for (const [name, it] of CASES.concat(random(C, 400))) for (const from of name.startsWith('무작위') ? ['2026-12-25'] : ['2026-12-25', '2027-02-10']) { out.cases++; let b; try { b = compare(C, it, from); } catch (e) { b = [e.message]; } if (b.length) out.bad.push(name + ' (' + from + '): ' + b.join('; ')); }
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const r = run(); r.bad.slice(0, 12).forEach(x => console.log(x)); console.log('열두 달 맞추기 ' + r.cases + '개, 다른 것 ' + r.bad.length + '개'); process.exit(r.bad.length ? 1 : 0); }
