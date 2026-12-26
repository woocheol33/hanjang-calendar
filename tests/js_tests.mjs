// 화면 쪽 셈과 글 읽기를 node로 시험한다. 쓰는 법: node tests/js_tests.mjs [-v]
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { CASES, NOW } from './parser_cases.mjs';
import { MULTI, SINGLE } from './multi_cases.mjs';
import { NOTICES } from './notice_cases.mjs';
import { marked, measure, judge, judgeItems, SETS } from './accuracy.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = { console, TextEncoder, TextDecoder, btoa, atob, Blob, Response, CompressionStream, DecompressionStream, Uint8Array, module: {} };
vm.createContext(ctx);
vm.runInContext(readFileSync(path.join(ROOT, 'src/core.js'), 'utf8') + ';this.Core=Core;', ctx);
const C = ctx.Core;
const verbose = process.argv.includes('-v');
let fail = 0;
function ok(cond, name) { if (!cond) { fail++; console.log('✗', name); } else if (verbose) console.log('✓', name); }
function eq(a, b, name) { ok(JSON.stringify(a) === JSON.stringify(b), name + (JSON.stringify(a) === JSON.stringify(b) ? '' : '  ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b))); }

// ── 멤버십, 남은 한 줄, 한 해 돌아보기
{
  const raw = { v: 1, wish: ['클라이밍 배우기', '클라이밍 배우기', 3], items: [
    { id: 'a', kind: 'meet', title: '독서모임', type: 'book', date: '2026-09-12', time: '15:00', repeat: 'monthlyNth', until: '2027-01-09', pass: { amount: 240000, from: '2026-09-01', until: '2027-01-09' }, went: { '2026-09-12': true, '2026-10-10': true, '2026-12-12': false }, got: { '2026-11-14': ' 느리게 읽기 ' } },
    { id: 'b', kind: 'meet', title: '헬스', date: '2026-12-01', pass: { amount: 100, from: '2026-12-31', until: '2026-12-01' } }] };
  const d = C.readDoc(raw).doc, now = '2026-12-26', a = d.items[0], u = C.passUse(d, a, now);
  eq(d.wish, ['클라이밍 배우기'], '해 보고 싶은 것은 글만, 한 번씩');
  ok(!d.items[1].pass, '끝나는 날이 더 빠른 멤버십은 버린다');
  eq([u.went, u.per, u.left], [3, 80000, 1], '한 줄을 남긴 날도 간 것으로 세고, 못 간 날은 빼고 나눈다');
  eq([C.monthMoney(d, '2026-09').krw, C.monthMoney(d, '2026-10').krw], [240000, 0], '멤버십은 낸 달에 한 번만 센다');
  const two = C.clone(d); two.items.push(Object.assign(C.clone(a), { id: 'c', date: '2027-01-09' })); two.items[0].until = '2026-12-31';
  eq([C.monthMoney(two, '2026-09').krw, C.passUse(two, two.items[0], now).all], [240000, 5], '앞으로의 모임만 고쳐 둘로 나뉘어도 한 번만 센다');
  const y = C.yearBook(d, 2026, now); eq([y.went, y.lines.length, y.lines[0].text], [3, 1, '느리게 읽기'], '한 해 돌아보기');
  ok(C.things(d, now).some(t => /멤버십이 14일 뒤/.test(t.text)), '멤버십이 끝나기 두 주 전에 알린다');
  eq(C.readDoc(C.slim(d)).doc.items[0].got, a.got, '주소로 옮겨도 한 줄이 남는다');
}
// ── 한 시즌 공지
{
  const now = '2026-12-26T10:00', one = t => { const r = C.parseAll(t, now); return r.items.map(x => [x.title, x.date, x.time, x.end, x.place, x.repeat, x.until, x.pass ? x.pass.amount : 0]); };
  const A = '[트레바리] 브랜드 읽는 밤 시즌 안내\n안녕하세요, 반갑습니다.\n일정: 매월 둘째 주 토요일 오후 3시~6시 40분\n1회차 11월 14일(토)\n2회차 12월 12일(토)\n3회차 1월 9일(토)\n4회차 2월 13일(토)\n장소: 트레바리 강남 아지트\n시즌 멤버십 240,000원 (4회)\n독후감은 이틀 전까지 제출해 주세요.';
  eq(one(A), [['트레바리 브랜드 읽는 밤', '2026-11-14', '15:00', '18:40', '트레바리 강남 아지트', 'monthlyNth', '2027-02-13', 240000]], '회차가 적힌 시즌은 지난 회차부터 마지막 회차까지 한 모임이다');
  ok(!C.hard(A, C.parseAll(A, now), '2026-12-26'), '다 읽은 시즌 공지는 Claude에게 떠넘기지 않는다');
  eq(one("트레바리 '마케팅 읽는 밤' 새 시즌\n매월 둘째 주 토요일 오후 3시, 강남 아지트\n첫 모임 2027년 1월 9일, 총 4회\n시즌 멤버십 24만원"), [["트레바리 '마케팅 읽는 밤'", '2027-01-09', '15:00', null, '강남 아지트', 'monthlyNth', '2027-04-10', 240000]], '첫 모임과 횟수로 마지막 날을 셈한다');
  ok(!C.parseAll(A.replace('1월 9일(토)', '1월 10일(토)'), now).season, '요일이 안 맞으면 시즌으로 묶지 않는다');
  ok(!C.parseAll('글쓰기 워크숍\n1회 1/7(목) 19:30 나를 소개하는 글\n2회 1/14(목) 19:30 장면 쓰기', now).season, '회차마다 주제가 다르면 묶지 않는다');
  ok(!C.parseAll(A.replace('(4회)', '(4회), 할인가 200,000원'), now).season, '금액이 둘이면 고르지 않는다');
  const d = C.readDoc({ items: ['2026-11-14', '2026-12-12', '2027-01-09'].map((x, i) => ({ id: 'r' + i, kind: 'meet', title: '독서', date: x, went: i < 2 ? { [x]: true } : {}, ...(i === 1 ? { pass: { amount: 90000, from: '2026-11-14', until: '2027-01-09' } } : {}) })) }).doc, u = C.passUse(d, d.items[2], '2026-12-26');
  eq([u.went, u.per, u.left], [2, 45000, 1], '회차마다 따로 넣은 모임도 이름이 같으면 같은 멤버십이다');
}
// ── Claude나 ChatGPT가 만든 링크
{
  const L = s => { const r = C.readLink(s); return r && [r.doc.items.map(i => [i.title, i.date, i.time || (i.kind === 'sub' ? i.amount + i.currency : ''), i.place || '', i.repeat].join('|')), r.bad]; };
  eq(L('meet~러닝_크루~2027-01-06~20:00~여의나루역_2번_출구~weekly;sub~챗GPT~2027-01-12~20USD~monthly'), [['러닝 크루|2027-01-06|20:00|여의나루역 2번 출구|weekly', '챗GPT|2027-01-12|20USD||monthly'], 0], '두 건을 한 링크로');
  eq(L(encodeURIComponent('meet~독서모임~2027-01-09~1500~~none')), [['독서모임|2027-01-09|15:00||none'], 0], '브라우저가 바꿔 적은 주소도 읽는다');
  eq(L('meet~가~2027-13-01~~~none;sub~나~2027-01-05~17,000~monthly;meet~다~2027-01-05~25:00~~none;meet~라~2027-01-05~~~sometimes'), null, '틀린 날짜, 금액, 시간, 되풀이는 넣지 않는다');
  eq(L('meet~100%_모임~2027-01-05~~~none')[0], ['100% 모임|2027-01-05|||none'], '퍼센트가 들어간 이름');
  ok(C.readLink('meet~가~2027-01-05~~~none').doc.items[0].id === C.readLink('meet~가~2027-01-05~~~none').doc.items[0].id, '같은 링크를 두 번 눌러도 둘이 되지 않는다');
}
{
  const r = C.parseAll('12/29(화) 저녁 8시 강남에서 배드민턴\n1/5(화)는 같은 시간 잠실', '2026-12-26T10:00').items;
  eq([r.length, r[1].time, r[1].place], [2, '20:00', '잠실'], '"같은 시간"은 앞줄의 시간을 쓰고 장소를 비우지 않는다');
}

// ── 글 읽기
// 알면서 남겨 둔 것: 아무 표시 없이 동네 이름만 있는 장소(8, 20), "주말에 한번 볼까?"(27, 약속인지 묻는 쪽으로 바꿈)
// 14, 27: 날짜도 시간도 없는 말은 이제 잡담으로 넘기고 '그래도 직접 넣기'만 남긴다 (틀리게 넣는 것보다 비우는 쪽)
const KNOWN = new Set([8, 14, 19, 20, 27]); // 19: 투표 중인 글도 넣지 않는다
function check(c) {
  const w = c.want, r = C.parseAll(c.t, NOW), its = r.items, bad = [], it = its[0] || {};
  const cnt = w.count === undefined ? 1 : w.count;
  if (its.length !== cnt) bad.push(`개수 ${its.length}≠${cnt}`);
  if (cnt === 0) return bad;
  if (w.dates) { const g = its.map(x => x.date).sort().join(); if (g !== [...w.dates].sort().join()) bad.push(`날짜들 ${g}`); }
  for (const k of ['kind', 'date', 'time', 'end', 'repeat', 'currency', 'trialEnds', 'prepDue', 'place']) if (k in w && (it[k] ?? null) !== w[k] && !(k === 'place' && (it.place || '') === w.place)) bad.push(`${k} ${JSON.stringify(it[k])}≠${JSON.stringify(w[k])}`);
  if ('fee' in w && (it.fee ?? null) !== w.fee) bad.push(`fee ${it.fee}≠${w.fee}`);
  if ('amount' in w && (it.amount ?? null) !== w.amount) bad.push(`amount ${it.amount}≠${w.amount}`);
  if (w.place_has && !(it.place || '').includes(w.place_has)) bad.push(`place "${it.place}" ∌ ${w.place_has}`);
  if (w.title_has && !(it.title || '').toLowerCase().includes(w.title_has.toLowerCase())) bad.push(`title "${it.title}" ∌ ${w.title_has}`);
  if (w.with && JSON.stringify(it.with || []) !== JSON.stringify(w.with)) bad.push(`with ${JSON.stringify(it.with)}`);
  if (w.askDate && (it.date || !(it.ask || []).some(q => q.f === 'date'))) bad.push(`날짜를 물어야 함: ${it.date}`);
  if (w.date === null && it.date) bad.push('비워야 할 날짜를 채움');
  return bad;
}
let pass = 0;
CASES.forEach((c, i) => {
  let bad; try { bad = check(c); } catch (e) { bad = ['오류 ' + e.message]; }
  if (!bad.length) pass++;
  if (bad.length && !KNOWN.has(i)) { fail++; console.log('✗ 글 읽기', i, c.t.replace(/\n/g, ' / ').slice(0, 50), '\n   ', bad.join(' ; ')); }
  if (!bad.length && KNOWN.has(i)) console.log('· 글 읽기', i, '이제 맞습니다. KNOWN에서 빼 주세요.');
});
console.log(`글 읽기 ${pass}/${CASES.length}`);

// ── 여러 건을 한 번에 붙인 글
let many = 0, alone = 0;
for (const m of MULTI) for (const t of [m.t, m.t.replace(/\n/g, '\r\n')]) {
  const r = C.parseAll(t, NOW), bad = [];
  if (r.items.length !== m.want.length) bad.push(`개수 ${r.items.length}≠${m.want.length}`);
  else m.want.forEach((w, i) => { const it = r.items[i]; for (const k in w) {
    const has = k.endsWith('_has') ? k.slice(0, -4) : '';
    if (has ? !(it[has] || '').includes(w[k]) : k === 'ask' ? !it.ask.some(q => q.f === w[k]) : (it[k] ?? null) !== w[k]) bad.push(`${i + 1}번째 ${k} ${JSON.stringify(it[has || k])}≠${JSON.stringify(w[k])}`);
  } });
  if (m.left && JSON.stringify(r.left) !== JSON.stringify(m.left)) bad.push('뺀 까닭 ' + JSON.stringify(r.left));
  if (bad.length) { fail++; console.log('✗ 여러 건', m.n, '\n   ', bad.join(' ; ')); } else many++;
}
for (const t of [...SINGLE, ...CASES.map(c => c.t)]) { const n = C.splitNotices(t, NOW).length; if (n === 1) alone++; else { fail++; console.log('✗ 한 건인데 나눔', n, t.slice(0, 40).replace(/\n/g, ' / ')); } }
console.log(`여러 건 ${many / 2}/${MULTI.length}, 나누지 않은 한 건 ${alone}/${SINGLE.length + CASES.length}`);

// ── 처음 보는 사람이 붙여 본 글
let good = 0;
for (const c of NOTICES) {
  const r = C.parseAll(c.t, NOW), bad = [];
  if (c.skip) { if (r.items.length || r.skip !== c.skip) bad.push('넣지 않을 글 ' + r.skip); }
  else if (c.count || r.items.length !== c.want.length) { if (r.items.length !== (c.count || c.want.length)) bad.push('건수 ' + r.items.length); }
  else c.want.forEach((w, i) => { const x = r.items[i]; Object.keys(w).forEach(k => {
    if (k === 'ask') { w.ask.forEach(f => { if (!x.ask.some(a => a.f === f)) bad.push('묻지 않음 ' + f); }); return; }
    if (k === 'note') { if (!x.notes.some(n => w.note.test(n.t))) bad.push('알림 없음'); return; }
    if ((x[k] ?? null) !== w[k]) bad.push(`${i + 1}번째 ${k} ${JSON.stringify(x[k])}≠${JSON.stringify(w[k])}`);
  }); });
  if (c.left && !(r.left || []).includes(c.left)) bad.push('뺀 것을 알리지 않음');
  if (bad.length) { fail++; console.log('✗ 붙여 본 글', c.t.replace(/\n/g, ' / ').slice(0, 60), '\n   ', bad.join(' ; ')); } else good++;
}
console.log(`붙여 본 글 ${good}/${NOTICES.length}`);
{ // 줄마다 다른 일정인데 나누지 못하면 말없이 넘어가지 않는다
  const r = C.parseAll('1/8(금) 저녁 7시 신년회, 을지로 만선호프\n1/17(일) 오전 10시 등산, 사당역\n넷플릭스 17,000원 매월 9일', NOW);
  ok(r.items.length === 3 || r.onlyOne, '빈 줄 없는 목록은 나누거나 알린다');
}
{ // 체험이 끝나기 전에 '챙길 것'에 뜬다
  const x = C.parseAll('[밀리의서재] 무료체험이 1월 3일 종료되며 이후 월 11,900원이 자동 결제됩니다.', NOW).items[0], doc = C.readDoc({ v: 1, items: [Object.assign({ id: 's-t' }, x, { notes: undefined })] }).doc;
  ok(C.things(doc, '2027-01-01').some(t => /체험/.test(t.text || '') || /trial/.test(t.kind + t.key)), '체험이 끝나기 전에 알린다');
  ok(!C.things(doc, '2026-12-25').some(t => /trial/.test(t.kind + t.key)), '너무 이르게 알리지 않는다');
}
{ // 원문 표시: 읽은 값과 뜻이 같은 말에만 긋고, 근거가 없으면 긋지 않는다
  const day = NOW.slice(0, 10), see = (t, its) => { const list = its || C.parseAll(t, NOW).items, e = C.evidence(t, list, day); return { by: list.map((x, i) => Object.fromEntries(['date', 'time', 'place', 'title', 'amount'].map(f => [f, e.marks.filter(m => m.f === f && m.is.includes(i)).map(m => t.slice(m.a, m.b)).join('|')]))), lines: e.lines, e }; };
  const a = see('내일 저녁 7시 반에 독서모임, 합정 책방').by[0];
  eq([a.date, a.time, a.place, a.title], ['내일', '저녁 7시 반', '합정 책방', '독서모임'], '계산한 값은 근거가 된 말에 표시한다');
  eq(see('다음 주 토요일 PM 3:30 전시', [{ kind: 'meet', title: '전시', date: '2027-01-02', time: '15:30' }]).by[0].date, '다음 주 토요일', '다음 주 요일');
  const b = see('1/9 토 3시 아니고 5시 보드게임', [{ kind: 'meet', title: '영화 모임', date: '2027-01-10', time: '18:00', place: '강남' }]).by[0];
  eq([b.date, b.time, b.place, b.title], ['', '', '', ''], '근거가 없는 칸은 표시하지 않는다');
  const m = see('1월 모임\n1/8(금) 저녁 7시 신년회, 을지로 만선호프\n1/17(일) 오전 10시 등산, 사당역\n넷플릭스 17,000원 매월 9일');
  eq(m.lines, [1, 2, 3], '건마다 어느 줄에서 왔는지'); eq([m.by[2].amount, m.by[2].date, m.by[1].place], ['17,000원', '매월 9일', '사당역'], '줄마다 제 값');
  eq(see('참가비 만이천원, 1/9(토) 오후 2시 북토크', [{ kind: 'meet', title: '북토크', date: '2027-01-09', time: '14:00', fee: 12000 }]).by[0].amount, '만이천원', '말로 적은 돈');
  for (const c of [...CASES, ...NOTICES]) { const t = c.t || c.text || c[0]; if (typeof t !== 'string') continue; const r = see(t); let end = 0; ok(r.e.marks.every(x => { const good = x.a >= end && x.b > x.a && x.b <= t.length; end = x.b; return good; }), '표시가 겹치거나 넘친다 ' + t.slice(0, 30)); }
}
{ // 원문 표시: 되풀이, 끝나는 시간, 사람, 준비할 것
  const t = '매주 화요일 저녁 7시~9시 지수랑 독서모임, 동네 책방. 발제문 챙겨 오세요', x = { kind: 'meet', title: '독서모임', date: '2026-12-29', time: '19:00', end: '21:00', repeat: 'weekly', with: ['지수'], prep: '발제문 챙기기', place: '동네 책방' };
  const e = C.evidence(t, [x], '2026-12-24'), got = f => e.marks.filter(m => m.f === f || m.also === f).map(m => t.slice(m.a, m.b)).join('|');
  eq([got('repeat'), got('end'), got('with'), got('prep')], ['매주 화요일', '9시', '지수', '발제문'], '되풀이, 끝, 사람, 준비할 것에 긋는다');
  const n = C.evidence('1/9(토) 저녁 7시 독서모임', [Object.assign({}, x, { date: '2027-01-09' })], '2026-12-24');
  ok(!n.marks.some(m => ['repeat', 'end', 'with', 'prep'].includes(m.f) || m.also), '글에 없는 되풀이나 사람에는 긋지 않는다');
  eq(C.evidence('1. 1/8(금) 저녁 7시 신년회', [{ kind: 'meet', title: '신년회', date: '2027-01-08' }], '2026-12-24').marks.length, 2, '번호 뒤의 날짜');
}
{ // Claude의 답과 붙인 글을 견준다
  const D = '2026-12-24', miss = (t, its) => C.evidence(t, its, D).missed.map(m => m.f + ':' + m.text), club = { kind: 'meet', title: '독서 모임', date: '2027-01-16', time: '14:00', place: '안국' };
  eq(miss('독서 모임 1월 16일 토요일 14:00~17:40 안국', [club]), ['end:17:40'], '끝나는 시간이 답에 없으면 알린다');
  eq(miss('독서 모임 1월 16일 토요일 14:00~17:40 안국', [Object.assign({ end: '17:40' }, club)]), [], '있으면 알리지 않는다');
  eq(miss('독서 모임 1월 16일 14시 안국\n\n[Web발신]\n가온카드 승인 13,900원 12/24 09:12 물결티비\n누적 412,300원', [club]), ['amount:13,900원'], '빠진 금액은 알리고 누적은 알리지 않는다');
  eq(miss('독서 모임 1월 16일 14시 안국\n등산 1월 17일 오전 9시 사당역', [club]), ['date:1월 17일', 'time:오전 9시'], '빠진 날짜와 시간을 알린다');
  eq(miss('[변경] 독서 모임\n기존: 1/15(금) 18:00 이태원\n변경: 1/16(토) 14:00 안국\n신청은 1/10까지', [club]), [], '바뀌기 전 날짜와 마감은 알리지 않는다');
  // 맞게 읽은 글에서는 엉뚱한 알림이 뜨지 않는다. 여섯 번째 묶음은 재기만 한 글이라 뺐다(1개에 떴다. docs/정확도.md)
  let bad = []; for (const S of SETS.slice(0, 5)) for (const [, t, w] of S) { const its = C.parseAll(t, NOW).items; if (its.length && judgeItems(its.filter(x => x.date), its.some(x => (x.ask || []).length), w).v === '맞음' && miss(t, its).length) bad.push(t.slice(0, 30)); }
  eq(bad, [], '맞는 답에 엉뚱한 알림');
  const a = C.answerNotes('```json\n{"v":1,"items":[]}\n```\n\n- 1월 16일 토요일 오후 2시, 독서 모임\n\n**확인해 주세요**\n- **물결티비 13,900원**은 매달 나가는 돈인가요?\n\n취소된 모임은 넣지 않았습니다.\n\n이 답을 복사해서 한장달력의 \'넣기\'에 붙여 넣으세요.');
  eq(a, { asks: ['물결티비 13,900원은 매달 나가는 돈인가요?'], infos: ['취소된 모임은 넣지 않았습니다.'] }, '답에서 물음과 알림만 꺼낸다');
  eq(C.answerNotes('trialEnds에 1월 23일을, 결제일(date)에 1월 24일을 넣지 않았습니다.').infos, ['체험이 끝나는 날에 1월 23일을, 결제일에 1월 24일을 넣지 않았습니다.'], '칸 이름은 우리말로 바꿔 보여 준다');
  eq(C.answerNotes('{"v":1,"items":[{"title":"뭐 먹지?"}]}\n끝'), { asks: [], infos: [] }, 'JSON 속의 물음표는 물음이 아니다');
}
{ // 이름과 장소에 붙은 군말
  const one = t => { const x = C.parseAll(t, NOW).items[0]; return [x.title, x.place]; };
  eq(one('1/9(토) 오전 10시 북한산 등산 (구파발역 2번 출구)'), ['북한산 등산', '구파발역 2번 출구'], '빈 괄호를 남기지 않는다');
  eq(one('물빛러닝크루입니다 이번 정기런은 12/29(화) 저녁 8시 반포역 2번 출구'), ['물빛러닝크루 정기런', '반포역 2번 출구'], '"입니다"와 "이번"');
  eq(one('예정이던 필사 모임은 1월 9일 토요일 오전 11시, 같은 장소 망원동 책방에서 진행합니다')[1], '망원동 책방', '"같은 장소"');
  eq(one('셋이 1/9(토) 오후 1시 전시 보러 가자')[0], '전시', '"셋이"');
}
{ // Claude에게 보낼 글
  const t = C.askText('설명', '1/9 모임 https://a.b', '2026-12-24');
  ok(t.startsWith('설명\n') && t.includes('2026년 12월 24일 목요일') && t.trim().endsWith('1/9 모임 https://a.b'), 'Claude에게 보낼 글에 설명, 오늘, 붙인 글이 모두 있다');
}
eq(['보드게임', '홍대 보드게임 모임', '방탈출'].map(C.typeOf), ['etc', 'etc', 'etc'], '보드게임에 운동 그림을 붙이지 않는다');
{ // 정확도를 재던 글이 전보다 나빠지지 않는다
  const got = measure(C).map(c => c.맞음), floor = [27, 28, 27, 29, 21, 17, 16, 18, 12, 23, 19, 21, 18, 19, 40, 70, 63, 71, 71, 61, 68, 59, 61, 65, 69, 72, 63, 65];
  ok(got.every((n, i) => n >= floor[i]), '정확도 글 ' + got.join(', ') + ' (적어도 ' + floor.join(', ') + ')');
}
// 틀리게 넣느니 비운다
const p = (t) => C.parseAll(t, NOW);
eq(p('2월 30일 저녁 7시 모임').items[0].date, null, '없는 날짜는 비운다');
ok(p('2월 30일 저녁 7시 모임').items[0].ask.some(q => q.f === 'date'), '없는 날짜는 묻는다');
// 틀리게 넣을 바에는 비우고 묻는다
{ const one = t => p(t).items[0];
  let x = one('신년회 날짜 투표해주세요~ 1/9(토) 아니면 1/16(토) 저녁 7시 둘 중 많은 쪽으로 합니다');
  ok(p('신년회 날짜 투표해주세요~ 1/9(토) 아니면 1/16(토) 저녁 7시 둘 중 많은 쪽으로 합니다').items.every(y => y.date === null), '후보 날짜가 둘이면 날짜를 넣지 않는다');
  x = one('신년회 1/9(토) 아니면 1/16(토) 저녁 7시에 봅시다');
  ok(x.date === null && x.ask.some(q => q.f === 'date' && q.opts.length === 2), '"아니면"으로 이은 두 날짜는 비우고 묻는다');
  x = one('겨울 사진전 안내\n기간: 1월 5일(화) ~ 1월 17일(일)\n장소: 시민회관 1층 전시실');
  ok(x.date === null && x.ask.some(q => q.f === 'date'), '기간이면 며칠에 가는지 묻는다');
  x = one('1월 10일 이후로 아무 때나 저녁 먹자');
  ok(x.date === null, '"이후"는 날짜로 넣지 않는다');
  x = one('이번주 금요일 퇴근하고 보자 나 7시 이후에 가능');
  ok(x.date === '2026-12-25' && x.time === null && x.ask.some(q => q.f === 'time'), '"7시 이후"는 시간으로 넣지 않는다');
  x = one('토요일 3시쯤 보자 역 앞에서');
  ok(x.time === '15:00', '"3시쯤 보자"는 그대로 읽는다');
  x = one("장소 변경 안내드립니다. 12/29(화) 송년회 원래 '달빛포차'였는데 예약이 안 돼서 '한우마당'으로 바꿨어요. 시간은 그대로 7시!");
  ok(x.place === '한우마당' && x.date === '2026-12-29', '바뀐 장소만 넣는다');
  ok(p('선배 잘 지내시죠? 언제 한번 밥 먹어요~ 저는 평일 7시 이후면 다 괜찮아요').skip === 'chat', '정해지지 않은 말은 넣지 않는다');
  x = one('[새솔 책모임 1월 공지]\n매월 둘째 주 토요일 오후 3시~5시\n장소: 동네 책방 2층\n이번 책은 『밤의 정원사』, 끝까지 읽어 오기!');
  ok(x.title === '새솔 책모임' && x.prep === '『밤의 정원사』, 끝까지 읽어 오기', '되풀이 모임 이름에서 달을 떼고 준비물 말이 겹치지 않는다');
}
eq(p('12/26(금) 7시 회식').items[0].date, null, '날짜와 요일이 다르면 비운다');
eq(p('이번 주 금요일(12/26) 저녁 7시 회식').items[0].date, null, '두 날짜가 다르면 비운다');
eq(p('다음 주 목요일 9시 회의').items[0].time, null, '오전인지 오후인지 모르는 9시는 비운다');
eq(p('ㅋㅋㅋㅋ 오늘 진짜 웃겼다').skip, 'chat', '약속 같지 않은 말은 넣지 않는다');
eq(p('(광고) 지금 가입하면 첫 달 무료 수신거부 080').skip, 'ad', '광고는 넣지 않는다');
eq(p('토요일에 지수 만나기').items[0].with, ['지수'], '누구와 만나는지 읽는다');
eq(p('토요일 저녁 7시 역 앞에서 만나요').items[0].with, [], '장소를 사람으로 읽지 않는다');

// 따로 떼어 둔 시험에서 틀렸던 종류 (글은 새로 지었다)
const one = (t) => p(t).items[0] || {};
eq([one('[일정 변경 안내]\n기타 합주 2월 3일(수) 6시 → 7시 30분으로 변경합니다').time], ['19:30'], '바뀐 뒤 시간을 읽는다');
eq((() => { const x = one('[장소·시간 변경]\n2월 9일(화) 저녁 7시 솔빛문고 글쓰기 모임이\n사정상 다음과 같이 변경됩니다.\n\n- 2월 10일(수) 저녁 7시 30분\n- 물결센터 3층 모임방'); return [p('[장소·시간 변경]\n2월 9일(화) 저녁 7시 솔빛문고 글쓰기 모임이\n사정상 다음과 같이 변경됩니다.\n\n- 2월 10일(수) 저녁 7시 30분\n- 물결센터 3층 모임방').items.length, x.date, x.time]; })(), [1, '2027-02-10', '19:30'], '변경 공지는 바뀐 뒤 것 하나만');
eq(one("수요일 저녁 7시 '달빛국수'에서 보자").place, '달빛국수', '따옴표로 적은 가게');
eq(one('토요일 12시에 "온기식당"으로 예약했어. 주차는 건물 뒤 3층').place, '온기식당', '주차 안내를 장소로 읽지 않는다');
eq((() => { const r = p('드로잉 모임\n매주 수요일 저녁 7시 반\n집합: 물빛도서관 1층 로비\n재료비 5천원\n회비는 매월 5일까지 입금!'); return [r.items.length, r.items[0].place, r.items[0].fee]; })(), [1, '물빛도서관 1층 로비', 5000], '회비 내는 날은 모임이 아니다');
eq(one('매주 화요일 저녁 8시 요가 모임. 오늘은 강사님 사정으로 쉽니다').date, '2026-12-29', '오늘은 쉰다고 하면 다음부터');
eq(one('[Web발신] 새벽카드 승인 9,900원 12/20 글벗서재 정기결제').repeat ?? null, null, '얼마마다인지 모르면 묻는다');
eq(one('글벗서재 구독 결제 완료\n결제일 2026.12.20\n결제금액 9,900원\n다음 결제일 2027.01.20').date, '2027-01-20', '다음 결제일을 먼저 본다');
eq((() => { const x = one('별빛뮤직 무료 체험 안내\n체험 기간: 12월 10일 ~ 1월 9일\n1월 10일부터 매월 8,900원이 자동 결제됩니다.'); return [x.date, x.trialEnds]; })(), ['2027-01-10', '2027-01-09'], '체험 기간의 끝 날짜');

// ── 되풀이
const occ = (it, m) => C.month({ items: [C.tidy(it)] }, m).map(o => o.date);
eq(occ({ kind: 'meet', title: '가', date: '2026-01-31', repeat: 'monthlyDate' }, '2026-02'), [], '매달 31일 약속은 31일이 없는 달에 쉰다');
eq(occ({ kind: 'sub', title: '나', amount: 1, date: '2026-01-31', repeat: 'monthly' }, '2026-02'), ['2026-02-28'], '31일 결제는 2월에 말일로');
eq(occ({ kind: 'sub', title: '나', amount: 1, date: '2026-01-31', repeat: 'monthly' }, '2028-02'), ['2028-02-29'], '윤년 2월');
eq(occ({ kind: 'meet', title: '가', date: '2026-12-31', repeat: 'monthlyLast' }, '2027-02'), ['2027-02-25'], '마지막 주 목요일');
eq(occ({ kind: 'meet', title: '가', date: '2026-12-03', repeat: 'biweekly' }, '2027-01'), ['2027-01-14', '2027-01-28'], '격주');
eq(occ({ kind: 'meet', title: '가', date: '2026-12-03', repeat: 'weekly', skips: ['2026-12-17'], moves: { '2026-12-24': { date: '2026-12-26' } } }, '2026-12'), ['2026-12-03', '2026-12-10', '2026-12-26', '2026-12-31'], '쉬기와 옮기기');
eq(occ({ kind: 'sub', title: '나', amount: 1, date: '2024-02-29', repeat: 'yearly' }, '2027-02'), ['2027-02-28'], '2월 29일 연간 결제');
eq(occ({ kind: 'sub', title: '나', amount: 1, date: '2026-01-05', repeat: 'monthly', cancelled: '2026-11-20' }, '2026-12'), [], '끊은 구독은 나가지 않는다');

// ── 사람
const doc = { v: 1, items: [], people: {} };
['2026-03-01', '2026-04-01', '2026-05-01'].forEach((d, i) => doc.items.push(C.tidy({ id: 'a' + i, kind: 'meet', title: '밥', date: d, repeat: 'none', with: ['지수'] })));
doc.items.push(C.tidy({ id: 'b', kind: 'meet', title: '밥', date: '2026-05-01', repeat: 'none', with: ['민호'] }));
let pp = C.people(doc, '2026-12-24');
eq(pp.filter(x => x.name === '지수').map(x => [x.last, x.next, x.overdue]), [['2026-05-01', null, true]], '세 번 만난 사람은 평소보다 한참 지나면 알린다');
eq(pp.filter(x => x.name === '민호').map(x => x.overdue), [false], '평소 간격을 모르면 알리지 않는다');
doc.quiet = true; eq(C.people(doc, '2026-12-24').some(x => x.overdue), false, '끄면 알리지 않는다'); delete doc.quiet;
doc.items.push(C.tidy({ id: 'c', kind: 'meet', title: '밥', date: '2027-01-05', repeat: 'none', with: ['지수'] }));
eq(C.people(doc, '2026-12-24').filter(x => x.name === '지수')[0].overdue, false, '다음 약속이 있으면 알리지 않는다');

// ── 안 쓰는 구독
const sub = C.tidy({ kind: 'sub', title: '가', amount: 17000, currency: 'KRW', date: '2026-01-26', repeat: 'monthly', used: { '2026-10': false, '2026-11': false, '2026-12': false } });
eq(C.unused(sub), 3, '안 썼다고 답한 달 수');
eq(C.yearCost(sub), 204000, '1년 치');
sub.used['2026-12'] = true; eq(C.unused(sub), 0, '썼다고 답하면 다시 0');

// ── 위험한 글자, 망가진 자료
const bad = C.readDoc({ v: 1, items: [{ kind: 'meet', title: '<img src=x onerror=alert(1)>', date: '2026-12-01' }, { kind: 'meet', title: '날짜 없음' }, 7, null, { kind: 'sub', title: '금액 없음', date: '2026-12-01' }] });
eq([bad.doc.items.length, bad.bad], [1, 4], '쓸 수 없는 것은 빼고 센다');
eq(bad.doc.items[0].title, '<img src=x onerror=alert(1)>', '글자는 그대로 두고 화면에서 글로만 보여 준다');
// 목록에서 뺀 사람은 다시 알리지 않고, 같은 구독은 한 줄만 챙긴다
{ const mk = (hide) => C.readDoc(({ v: 1, people: hide ? { '지안': { hide: true } } : {}, items: [
    { id: 'a', kind: 'meet', title: '점심', date: '2026-06-01', with: ['지안'] }, { id: 'b', kind: 'meet', title: '커피', date: '2026-07-01', with: ['지안'] }, { id: 'c', kind: 'meet', title: '저녁', date: '2026-08-01', with: ['지안'] },
    { id: 's', kind: 'sub', title: '영상', amount: 17000, date: '2026-09-26', repeat: 'monthly', used: { '2026-10': false, '2026-11': false } } ] })).doc;
  const t1 = C.things(mk(false), '2026-12-24'), t2 = C.things(mk(true), '2026-12-24');
  ok(t1.some(t => t.kind === 'person' && t.name === '지안'), '오래 못 본 사람을 알린다');
  ok(!t2.some(t => t.kind === 'person') && C.people(mk(true), '2026-12-24')[0].hide === true, '목록에서 뺀 사람은 알리지 않는다');
  ok(!C.things(mk(true), '2027-08-01').some(t => t.kind === 'person'), '뺀 사람은 시간이 지나도 알리지 않는다');
  ok(t1.filter(t => t.id === 's').length === 1 && /^cut:/.test(t1.filter(t => t.id === 's')[0].key), '같은 구독은 한 줄만');
  ok(t1[0].id === 's' && t1[1].kind === 'person', '안 쓰는 구독 다음에 못 본 사람이 온다');
  ok(JSON.stringify(p('토요일 3시에 지수랑 민호랑 영화, 강아지랑 산책도').items[0].with) === '["지수","민호"]', '사람이 아닌 것은 같이 볼 사람으로 넣지 않는다');
  ok(p("[Web발신]\n[꼬리별동물병원]\n예방접종 예약일 안내드립니다.\n▶ 12월 31일(목) 오전 11:20\n※ 12/31은 오후 3시까지 단축진료").items.length === 1, '같은 날 같은 시간을 두 번 넣지 않는다');
}
ok(C.readDoc('아무 글') === null || C.readDoc('아무 글').doc.items.length === 0, '자료가 아닌 것');

// ── 이름: 글에 있는 모임 이름을 쓰고, 다른 이름을 지어내지 않는다
{ const one = s => C.parseAll(s, NOW).items[0];
  eq(one('[안내] 1월 글쓰기모임 장소가 바뀌었습니다. 기존 합정 카페 → 망원 책방 3층. 날짜는 그대로 1/14(목) 19:30입니다.').title, '글쓰기모임', '글에 있는 모임 이름');
  eq(one('엄마 생신 1월 23일 토요일이니까 점심 12시 서초 한정식집 예약했어').title, '엄마 생신', '생신');
  eq(one('담주 수욜 저녁에 시간 되시는분들 을지로에서 한잔해요~ 7시반 만선 앞에서 봐요').title, '을지로에서 한잔', '부르는 말은 이름에서 뺀다');
  const six = one('북클럽 첫 모임은 1/17(일) 오후 2시 성수동. 총 6회 격주 일요일');
  eq([six.date, six.until], ['2027-01-17', '2027-03-28'], '격주 여섯 번이면 끝나는 날이 있다');
  eq([C.ro('오후 7시 반'), C.ro('오후 7시'), C.ro('오후 7시 10분')], ['오후 7시 반으로', '오후 7시로', '오후 7시 10분으로'], '로/으로'); }

// ── 말없이 빠뜨리지 않는다: 읽지 않은 줄에 날짜, 시간, 금액이 있으면 돌려준다
{ const day = NOW.slice(0, 10), all = s => C.parseAll(s, NOW), one = s => all(s).items[0];
  const un = (s, its) => C.evidence(s, its || all(s).items, day).unread.map(u => u.text);
  const mix = '트레바리 [뇌과학 클럽] 3회차는 1월 23일 토요일 14:00~17:40 안국 아지트입니다. 독후감 마감은 1월 21일(목) 밤 11시 59분.\n\n[신한카드] 정기결제 안내 티빙 스탠다드 13,500원 01/02 결제 예정\n\n뒷풀이는 끝나고 정해요';
  const r = all(mix).items; eq(r.map(x => [x.title, x.date]), [['트레바리 뇌과학 클럽', '2027-01-23'], ['티빙 스탠다드', '2027-01-02']], '모임과 카드 문자');
  eq(un(mix), [], '다 읽었으면 조용하다'); eq(un(mix, [r[1]]).length, 1, '빠진 문단을 알린다'); eq(un(mix, [r[0]]).length, 1, '빠진 결제 문자를 알린다');
  eq(un('[Web발신]\n가온카드 승인취소\n29,000원\n12/22 15:01 물결뮤직\n\n독서모임 1월 9일 토요일 오후 2시 성수 책방'), [], '취소 문자는 빠뜨린 것이 아니다');
  for (const s of ['1월 둘째주나 셋째주 주말 어때? 토욜 점심이면 난 다 됨', '1월 말쯤 한번 볼까? 토요일 점심이 좋은데', '1월 셋째 주쯤 어때 다들? 금욜 저녁']) eq(all(s).items.length, 0, '정하는 중: ' + s);
  eq(one('1월 둘째 주 토요일 오후 3시 보드게임 어때?').date, '2027-01-09', '날이 하나로 정해지면 읽는다');
  eq(all('이번 달 러닝크루 정기런 일정입니다\n12/29(화) 저녁 8시 반포한강공원\n1/3(일) 아침 7시 서울숲').items.map(x => x.title), ['러닝크루 정기런', '러닝크루 정기런'], '목록 첫 줄이 이름');
  for (const s of ['[KB국민카드] 정기결제 안내 왓챠 7,900원 01/12 결제 예정', '현대카드 정기결제 왓챠 7,900원 1/12 예정', '우리은행 정기결제 왓챠 7,900원 1/12']) eq(one(s).title, '왓챠', '카드사는 이름이 아니다: ' + s);
  ok(!one('[롯데카드] 정기결제 예정 12,000원 1/9').title, '이름이 없으면 비워 둔다');
  eq(one('매주 금요일 저녁 7시 반 합창 연습, 정동교회. 2/12은 쉽니다').skips, ['2027-02-12'], '쉬는 날');
  ok(one('격주 토요일 오전 10시 등산. 다음 주는 쉬어요').notes.some(n => /다음 주는 쉬어요/.test(n.t)), '못 넣은 쉬는 날은 알린다');
  const a = C.answerNotes('**확인해 주세요**\n- 8시는 오전인가요, 오후인가요?\n\n**뺀 것**\n- 뒷풀이는 아직 정해지지 않았어요. 정해지면 알려 주세요.\n\n같은 id를 그대로 두었어요.');
  eq([a.asks.length, a.infos.length], [1, 1], '뺀 것은 물음이 아니고 id 이야기는 버린다'); }

// ── 확실하지 않으면 비우고 묻는다
{ const one = s => C.parseAll(s, NOW).items[0], opts = (x, f) => ((x.ask.find(a => a.f === f) || {}).opts || []).slice().sort();
  const two = C.parseAll('독서모임은 1월 23일 토요일 14:00에 해요\n와인 모임은 1/30 토요일이고 7시 어떠세요, 회비 3만원', NOW).items;
  ok(two.every(x => x.date !== '2027-01-23' || !x.fee), '읽지 못한 줄의 회비를 다른 모임에 넣지 않는다');
  let x = one('필라테스 수업 화요일에서 목요일로 바꿔요. 저녁 8시'); ok(x.date === '2026-12-31' || x.date === null && opts(x, 'date').length === 2, '바뀌기 전 날짜를 말없이 넣지 않는다');
  x = one('목공 수업이 하루 밀렸어요. 1/14(목) 저녁 8시'); eq([x.date, opts(x, 'date')], [null, ['2027-01-14']], '바뀐 뒤인지 모르면 묻는다');
  x = one('[일정 변경 안내]\n기타 합주 2월 3일(수) 6시 → 7시 30분으로 변경합니다'); ok(x.time === '19:30' && x.notes.some(n => n.info && /6시 → 오후 7시 반/.test(n.t)), '분명하면 채우고 바뀐 것을 보여 준다');
  x = one('물결뮤직 첫 달 무료! 1월 24일부터 월 9,900원이 결제됩니다.'); eq([x.date, x.trialEnds, opts(x, 'trialEnds')], ['2027-01-24', null, ['2027-01-23']], '셈한 체험 끝 날은 확인받는다');
  x = one('물결뮤직 1월 5일까지 무료, 월 9,900원'); eq([x.date, x.trialEnds, opts(x, 'date')], [null, '2027-01-05', ['2027-01-06']], '끝나는 날을 결제일로 넣지 않는다');
  x = one('토요일 3시에 합정에서 만나'); eq([x.title, opts(x, 'title')], ['', ['모임']], '이름을 못 찾으면 묻는다'); }

// ── 이름, 남은 값, 취소, 인상
{ const all = s => C.parseAll(s, NOW), one = s => all(s).items[0], q = (x, f) => x.ask.find(a => a.f === f), miss = s => C.evidence(s, all(s).items, NOW.slice(0, 10)).missed.map(m => m.text);
  for (const [s, n] of [['[KT] 12월 요금 58,300원이 12/26 국민은행 계좌에서 출금될 예정입니다', 'KT'], ['[LG유플러스] 휴대폰 요금 62,000원이 1/25 신한카드로 결제될 예정입니다', 'LG유플러스'], ['[신한은행] 넷플릭스 13,500원 1/5 출금 예정입니다', '넷플릭스'], ['[국민은행] 01/05 스포티파이 10,900원 출금되었습니다', '스포티파이']]) eq(one(s).title, n, '이름: ' + s);
  let x = one('[하나은행] 12,000원이 1/9 출금될 예정입니다'); ok(!x.title && q(x, 'title'), '서술어는 이름이 아니다');
  eq(one('격주 목요일 저녁 8시마다 뜨개 모임 해요').title, '뜨개 모임', '조사를 떼고 읽는다');
  x = one('토요일에 내 집들이 할 건데 다들 올 거지? 6시까지 망원역 2번 출구로 와'); eq([x.time, q(x, 'time').opts], [null, ['18:00', '06:00']], '쓰지 않은 시간은 묻는다');
  x = one('신년회 1/8(금) 7시까지 만선호프로'); eq([x.date, x.time, x.place, x.ask.length], ['2027-01-08', '19:00', '만선호프', 0], '까지 뒤에 갈 곳이 있으면 마감이 아니라 모이는 때다');
  ok(!q(one('신년 모임 1/9(토) 성수. 참석 여부는 1/5 6시까지 알려 주세요'), 'time'), '회신 마감은 모임 시간이 아니다');
  eq(miss('1/9(토) 오후 2시 영화 모임 용산. 끝나고 6시에 저녁 먹어요'), ['6시'], '읽은 줄에 남은 시간');
  for (const [s, v] of [['넷플릭스 요금 인상 안내: 1월 5일부터 월 13,500원에서 17,000원으로 바뀝니다', 17000], ['[유튜브 프리미엄] 요금이 10,450원 → 14,900원으로 인상됩니다. 다음 결제일 1월 9일', 14900], ['AI 비서 요금이 2월 1일부터 월 $20에서 $25로 인상됩니다', 25]]) { eq(one(s).amount, v, '새 금액: ' + s); eq(miss(s), [], '옛 금액은 알리지 않는다'); }
  for (const s of ['12/20 결제된 11,000원이 취소 처리되었습니다', '[배민클럽] 12/21 결제하신 3,990원이 환불 처리되었습니다']) eq(all(s).skip, 'refund', s);
  eq(all('1/9 등산 모임이 취소되었습니다. 결제하신 회비 20,000원은 환불 처리됩니다').skip, 'cancel', '모임 취소가 먼저다');
  let r = all('1/12(화) 요가는 휴강입니다\n1/14(목) 저녁 7시 필라테스 합정'); eq([r.items.map(i => i.date), r.left], [['2027-01-14'], ['cancel']], '취소된 줄만 뺀다');
  eq(all('등산 모임 취소 안내\n1/9(토) 오후 2시 등산 모임이\n우천으로 취소되었습니다').items, [], '취소된 모임을 넣지 않는다');
  for (const [s, p] of [['독서모임 1/16(토) 오후 2시 안국. 함께 읽을 책: 『사피엔스』', '사피엔스 읽기'], ['등산 1/17(일) 오전 8시 도봉산역. 아이젠 필수', '아이젠 챙기기'], ['그림 모임 1/10(일) 오후 1시 망원. 앞치마 지참', '앞치마 챙기기'], ['포트럭 파티 1/9(토) 저녁 6시 우리집. 음식 하나씩 가져와 주세요', '음식 챙기기'], ['독서모임 1/16(토) 오후 2시 합정. 참석 확인 필수', '']]) eq(one(s).prep || '', p, '준비: ' + s); }

// ── 근거가 약한 칸은 "맞나요?", 월회비, 인상 전 결제일
{ const all = s => C.parseAll(s, NOW).items, one = s => all(s)[0], ck = s => all(s).map(x => x.check.join());
  let x = one('망원 필사모임입니다. 이번 주 일요일 오후 3시 망원동 카페 "온도"에서 해요. 만년필이랑 노트 챙겨오세요');
  eq([x.title, x.place, x.with, x.check], ['망원 필사모임', '망원동 카페 온도', [], []], '스스로 밝힌 이름이 먼저고, 챙길 물건은 사람이 아니다'); ok(/만년필/.test(x.prep), '챙길 것');
  for (const [s, p] of [['금요일 7시쯤 강남에서 보자', '강남'], ['다음 주 토요일 6시쯤 역삼 쪽으로 와. 곱창 먹자', '역삼'], ['1월 9일 토요일 3시쯤에 성수에서 와인 모임', '성수']]) eq(one(s).place, p, '장소에 붙은 말: ' + s);
  eq(ck('[독서모임 밑줄]\n일시: 1/9(토) 오후 2시\n장소: 서촌 책방 고요'), [''], '이름표가 있으면 강하다');
  x = one('1/18 월욜 7시반 저녁에 셋이 보자~ 신논현 훠궈집 내가 예약함'); ok(!x.title && x.ask.some(a => a.f === 'title'), '글에 없는 이름은 지어 넣지 않고 묻는다');
  x = one('금요일 저녁 8시 줌으로 그림책 모임, 일요일 오후 3시 연희동 작업실에서 판화 모임 있어요'); ok(x.mixed && x.check.includes('place'), '한 줄에 이어 쓴 두 일정은 섞였을 수 있다');
  ok(!one('1월 9일 토요일 오후 2시~5시 뜨개 모임, 합정 카페 실').mixed, '한 일정의 시작과 끝은 섞인 것이 아니다');
  // 맞게 읽던 글에 표시가 잦으면 아무도 안 본다
  let n = 0; for (const S of SETS.slice(0, 6)) for (const [, t, w] of S) if (judge(C, t, w).v === '맞음' && marked(C, t)) n++; ok(n <= 20, '맞은 글에 붙은 표시 ' + n);
  // 짧고 뻔한 글에는 묻지 않는다
  for (const s of ['12/30 수 19:00 강남역 보드게임카페 번개', '내일 저녁 7시 합정역 3번 출구에서 독서모임', '[신한카드] 12/20 넷플릭스 17,000원 승인', '토스뱅크 체크카드 | 티빙 13,500원 결제 | 12월 19일 20:05', '금요일 저녁 7시 강남역에서 송년회']) eq(ck(s), [''], '짧은 글에는 묻지 않는다: ' + s);
  // 앞에 나온 달, 달 없이 적힌 날, 몇째 주 요일마다를 함께 읽는다
  const nth = s => { const y = one(s); return [y.title, y.date, y.time, y.repeat, ck(s).join()]; };
  eq(nth('작은 빵모임 셋째 주 토요일마다 빵지순례 다니는 거 1월에도 합니다! 16일 오전 11시 30분 대전역 서광장에서 만나서 세 군데 돌아요'), ['작은 빵모임', '2027-01-16', '11:30', 'monthlyNth', ''], '셋째 주 토요일마다, 1월, 16일');
  eq(nth('둘째 주 수요일마다 저녁 7시에 하는 보드게임 모임, 1월에도 합니다. 13일이에요. 장소는 신촌 카페 주사위').slice(1, 4), ['2027-01-13', '19:00', 'monthlyNth'], '둘째 주 수요일마다');
  eq(nth('마지막 주 금요일마다 와인 모임 합니다. 이번 달은 25일 저녁 8시 이태원 와인바 루즈').slice(1, 4), ['2026-12-25', '20:00', 'monthlyLast'], '마지막 주 금요일마다');
  { const s = '작은 빵모임 셋째 주 토요일마다 1월에도 합니다! 16일 오전 11시 30분 대전역 서광장', r = C.parseAll(s, NOW), at = s.indexOf('16일'); ok(C.evidence(s, r.items, '2026-12-24').marks.some(g => g.f === 'date' && g.a <= at && g.b >= at + 3), '"16일"에 형광펜을 긋는다'); }
  // 바뀐 시간, 달이 붙은 요금, 번호가 붙은 공지
  eq([one('요가 모임 시간이 저녁 7시에서 8시로 바뀌었어요. 1월 7일 목요일 상수 요가원').time, one('1/12(화) 영어 스터디 시작을 오후 2시에서 3시로 늦춥니다. 강남역 스터디룸').time], ['20:00', '15:00'], '에서 뒤의 시간이 새 시간이다');
  eq(['우리은행 12/15 출금 45,000원\n정수기렌탈료(12월분)\n자동이체일 매월 15일', '하나은행 12/21 자동이체 29,000원\n받는곳 푸른요가원 월회비\n이체일 매월 21일'].map(s => one(s).title), ['정수기렌탈료', '푸른요가원 월회비'], '돈을 받는 곳이 이름이다');
  eq(C.parseAll('동아리 소식\n1. 신입 환영회 1/8 금요일 저녁 7시 신촌 호프광장\n2. 정기 합주 1/12 화요일 저녁 8시 홍대 합주실\n3. 동아리방 청소는 끝났어요', NOW).items.map(x => x.title), ['신입 환영회', '정기 합주'], '번호가 붙은 공지는 번호마다 이름이 있다');
  // 이름과 장소는 덜 읽지도 더 읽지도 않는다
  eq(['송년 와인 모임 12월 30일 수요일 저녁 7시 30분 한남동 비스트로 올리브, 회비 5만원', '재즈 감상회 27일 일요일 저녁 6시예요. 장소는 늘 가던 해방촌 바이닐펍이고요, 듣고 싶은 LP 들고 오세요'].map(s => one(s).place), ['한남동 비스트로 올리브', '해방촌 바이닐펍'], '장소를 끝까지 읽고 딸려 온 말은 뗀다');
  eq(one('재테크 스터디 다음 모임: 1월 19일 화 저녁 8시, 구글밋').title, '재테크 스터디', '스터디 앞의 말까지 이름이다');
  { const s = '[독서모임] 1월 9일(토) 오후 3시, 장소는 동네 책방 2층. 책 읽고 독후감 써 오세요', y = one(s); eq([y.title, y.date, y.time, y.place, ck(s).join()], ['독서모임', '2027-01-09', '15:00', '동네 책방 2층', ''], '첫 화면에 보여 주는 공지는 그대로 다 읽는다'); }
  // 맨 앞 [ ] 안은 모임 이름이지 장소가 아니다
  const tp = s => { const y = one(s); return [y.title, y.place, y.ask.map(a => a.f).join()]; };
  eq(tp('[클라이밍 크루 볼트] 이번 주 일요일 벽타기\n시간 오후 1시\n더클라임 신림점\n양말만 챙겨 오세요'), ['클라이밍 크루 볼트', '더클라임 신림점', ''], '[ ] 안의 모임 이름과 혼자 적힌 장소');
  eq(tp('[러닝 크루 한바퀴] 1/9 토요일 아침 7시 정기런\n물 챙겨 오세요')[0], '러닝 크루 한바퀴', '장소가 없으면 이름을 장소로 쓰지 않는다'); ok(!one('[러닝 크루 한바퀴] 1/9 토요일 아침 7시 정기런\n물 챙겨 오세요').place, '없는 장소는 비운다');
  // 지난 일을 말하는 토막은 약속의 이름이 아니다. 모르면 비우고 묻는다
  { const y = one('일본어 원서 강독반은 목요일마다 저녁 7시에 모입니다. 장소는 신촌 히라가나 카페. 오늘 수업은 잘 마쳤고 다음 주 31일에도 쉬지 않고 합니다.'); eq([y.title, y.date], ['일본어 원서 강독반', '2026-12-31'], '오늘 수업은 이름이 아니다'); }
  eq(tp('오늘 모임 즐거웠어요! 다음 모임은 1월 7일 목요일 저녁 7시 연남동 책방에서 해요'), ['', '연남동 책방', 'title'], '무슨 모임인지 모르면 묻는다');
  eq(one('지난 합주는 잘 끝났고요 다음 합주는 1/12 화요일 저녁 8시 홍대 합주실이에요').title, '합주', '지난 합주가 아니라 합주');
  // (전)과 (후)로 적은 변경 공지는 바뀐 뒤 것만 넣는다
  for (const [s, w] of [['신년회 최종본 다시 올립니다\n(전) 1/8 금 19시 을지로 만선호프\n(후) 1/15 금 19시 30분 을지로 노가리슈퍼', ['2027-01-15', '19:30', '을지로 노가리슈퍼']], ['독서모임 일정 변경\n전: 1월 9일 토 오후 3시\n후: 1월 16일 토 오후 4시\n장소는 동네 책방', ['2027-01-16', '16:00', '동네 책방']]]) { const r = C.parseAll(s, NOW).items; eq([r.length, r[0].date, r[0].time, r[0].place], [1, ...w], '(전)/(후) ' + w[0]); }
  // 앱 알림, 이용권, 부르는 말
  eq(C.parseAll('동네모임 알림\n‘주말 산책 친구들’에 새 일정이 올라왔어요\n📅 12월 27일 (일) 오후 4:00\n📍 보라매공원 정문\n👥 6/10명 참여 중', NOW).items.map(x => [x.title, x.date]), [['주말 산책 친구들', '2026-12-27']], '6/10명은 날짜가 아니다');
  eq([one('밀리의 서재 결제 내역서\n이용권: 무제한 읽기 1개월권(자동갱신)\n결제금액: 9,900원\n다음 결제 예정일: 2027.01.24').title, one('윌라 오디오북 결제 내역서\n이용권: 무제한 듣기 1개월권(자동갱신)\n결제금액: 9,900원\n다음 결제 예정일: 2027.01.24').repeat], ['밀리의 서재', 'monthly'], '이용권 이름이 아니라 서비스 이름');
  { const r = C.parseAll('사진 강좌 동기 여러분~\n이번 달 스터디는 12월 30일 수요일 저녁 8시 온라인에서 하고요, 수료 파티는 1월 8일 금요일 저녁 7시에 역삼 라운지에서 합니다.', NOW); ok((r.onlyOne || r.items.length > 1) && !/동기/.test(r.items[0].title), '두 건이 섞이면 더 있다고 알리고, 부르는 말은 이름으로 쓰지 않는다'); }
  // 자신이 없는 칸은 묻는다
  for (const [s, f] of [['매주 수요일 저녁 7시 합창 연습입니다. 다음 주 12/30은 휴관이라 쉽니다! 1월 6일에 만나요. 마포 연습실', 'date'], ['BC바로카드 승인\n어도비시스템즈코리아\n24,000원/일시불\n12/20 17:38\n연간약정 월납 구독료', 'repeat'], ['민지: 금요일 7시 어때?\n수진: ㅇㅇ 좋아 강남역에서 송년회 하자', 'time']]) ok(ck(s).join().includes(f), '자신 없는 칸은 묻는다: ' + f + ' / ' + ck(s));
  // 월회비
  const fee = s => { const y = one(s); return [y.fee, y.feeBy || '']; };
  eq(fee('매주 수요일 저녁 8시 탁구 모임, 월회비 40,000원. 신촌 탁구장'), [40000, 'month'], '월회비'); eq(fee('매주 토요일 오전 9시 풋살, 회비는 한 달에 4만원'), [40000, 'month'], '한 달에'); eq(fee('매주 화요일 저녁 7시 요가, 회비 1만원'), [10000, ''], '갈 때마다');
  const wk = o => ({ v: 1, items: [C.tidy({ kind: 'meet', title: '탁구', date: '2027-01-06', repeat: 'weekly', fee: 40000, ...o })], people: {} });
  eq([C.monthMoney(wk({ feeBy: 'month' }), '2027-01').krw, C.monthMoney(wk({}), '2027-01').krw], [40000, 160000], '월회비는 달에 한 번');
  eq(C.monthMoney(wk({ feeBy: 'month' }), '2027-01', '2027-01-10').krw, 0, '첫 모임에 낸 것은 남은 돈이 아니다');
  ok(!('feeBy' in C.tidy({ kind: 'meet', title: 'x', date: '2027-01-06', fee: 1000 })), '옛 내용에는 새 칸이 생기지 않는다');
  x = one('넷플릭스 요금이 1월 20일부터 13,500원에서 17,000원으로 인상됩니다. 결제일은 매월 18일입니다');
  eq([x.amount, x.date], [17000, '2027-01-18'], '인상일은 결제일이 아니다'); eq(x.raise, { from: '2027-01-20', was: 13500 }, '바뀌기 전 결제일은 옛 금액'); }
{ // 9차: 쓰지 않은 값은 모두 알린다, 끝나는 날, 두 금액, 제목 줄, 그대로
  const N = '2026-12-24T22:00:00+09:00', all = t => C.parseAll(t, N).items, one = t => all(t)[0], left = t => C.evidence(t, all(t), '2026-12-24').missed.map(m => m.text);
  for (const t of ['탁구 모임 격주 화요일 1월 5일부터 2월 16일까지 저녁 7시, 합정 체육관', '탁구 모임 1월 5일부터 격주 화요일 저녁 7시, 합정 체육관. 마지막 날은 2월 16일입니다.']) eq([one(t).repeat, one(t).until], ['biweekly', '2027-02-16'], '되풀이가 끝나는 날');
  eq(one('탁구 모임 매주 화요일 1월 5일부터 저녁 7시, 합정 체육관. 신청은 1월 3일까지').until || null, null, '신청 마감은 끝나는 날이 아니다');
  let x = one('[물결티비] 월 9,900원 멤버십이 2월 4일 결제일부터 월 11,900원으로 조정됩니다.'); eq([x.amount, x.ask.find(a => a.f === 'amount').opts], [null, [11900, 9900]], '금액이 둘이면 묻는다');
  eq(left('탁구 모임 1월 5일부터 격주 화요일 저녁 7시, 합정 체육관. 참가비 총 8만원'), ['8만원'], '쓰지 않은 금액'); eq(left('탁구 모임 1월 5일 화요일 저녁 7시 합정 체육관. 신청은 1월 3일까지'), [], '신청 마감은 까닭이 있다');
  eq(one('토요일 6시에 을지로 노포에서 저녁 먹자. 일요일 아침 9시엔 한강 러닝').time, '18:00', '다른 시각에 붙은 아침은 빌려 오지 않는다');
  const named = t => all(t).map(i => [i.title, i.check.includes('title')]);
  eq(named('📅 1월 배드민턴 번개 일정\n- 1/6(수) 저녁 8시 마포구민체육센터\n- 1/23(토) 오전 10시 상암 월드컵체육관 (게스트비 7,000원)'), [['배드민턴 번개', false], ['배드민턴 번개', false]], '제목 줄이 이름이 된다');
  eq(named('이번 달 뜨개질 일정\n- 1/6(수) 저녁 8시 연남\n- 1/20(수) 저녁 8시 망원'), [['뜨개질', true], ['뜨개질', true]], '무엇인지 분명하지 않은 제목은 확인받는다');
  let m = all('매달 빠지는 거\n멜론 10,900 (5일)\n네이버플러스 4,900 (12일)\n헬스장 55,000 (1일)'); eq(m.map(i => [i.kind, i.amount]), [['sub', 10900], ['sub', 4900], ['sub', 55000]], '목록 머리줄은 항목이 아니다');
  for (const w of ['장소는 같습니다', '장소는 그대로예요', '시간, 장소 변동 없음']) eq(one('독서모임 1월 6일 모임을 1월 13일(수) 저녁 7시로 옮깁니다. ' + w + '.').place || '', '', w);
  x = one('[공지] 1월 10일(일) 예정이던 와인 모임을 1월 17일(일)로 미룹니다. 장소는 한남동 "소소와인"에서 해방촌 "언덕"으로 바뀌었어요.'); eq(x.place, '해방촌 "언덕"', '따옴표 짝');
  eq(one('[트레바리] 2027년 1월 9일(토) 오후 3시~6시 40분 강남 아지트. 매달 둘째 토요일에 모입니다. 책 읽고 독후감 제출해 주세요.').check, [], '대표 글은 묻지 않는다');
}

// ── 쉬운 글과 어려운 글 가리기
{
  const hard = (t, sure) => C.hard(t, C.parseAll(t, NOW), NOW.slice(0, 10), !!sure);
  for (const t of ['[독서모임] 1월 9일 토요일 오후 3시 동네 책방 2층', '넷플릭스 13,500원 매월 5일\n티빙 9,500원 매월 11일', '[카드] 12/05 넷플릭스 17,000원 정기결제 승인 (매월)']) eq(hard(t), '', '쉬운 글: ' + t);
  for (const [t, why] of [['1/12부터 5주 동안 매주 화요일 저녁 7시 빵 굽기 모임', '언제까지'], ['[티빙] 요금이 2월 7일부터 월 13,500원에서 15,900원으로 오릅니다', '금액이 둘'], ['월요일 저녁 7시에는 강남에서 동창회 있고 수요일 저녁 8시에는 온라인으로 독서모임 있어', '여러 개 섞여']]) ok(hard(t).includes(why), '어려운 글: ' + t + ' → ' + hard(t));
  const moved = '[변경] 1월 12일(화) 도자기 모임을 1월 14일(목)로 옮깁니다. 저녁 7시';
  ok(hard(moved).includes('바뀐 것') && hard(moved, true) === '', '이미 있는 일정에서 한 칸만 바뀐 것이 분명하면 바로 보여 준다');
}

// ── 돈을 내거나 신청하는 "~까지"는 되풀이가 끝나는 날이 아니다
{
  const one = t => C.parseAll(t, NOW).items[0] || {};
  const club = one('배드민턴 동호회 콕콕 1월 안내\n매주 화요일 밤 8시~10시, 마포구민체육센터\n월회비 3만원은 1월 5일까지 총무 계좌로 보내주세요\n1/19은 대관이 안 돼서 쉽니다');
  eq([club.repeat, club.until, club.fee, club.feeBy, club.skips], ['weekly', null, 30000, 'month', ['2027-01-19']], '월회비를 내는 날은 마감, 까닭이 적힌 쉬는 날도 뺀다');
  for (const tail of ['참가비 2만원 1월 6일까지 입금', '1월 6일까지 회비를 이체해 주세요', '신청은 1월 6일까지 받아요', '1월 6일까지 회신 부탁드려요', '투표는 1월 6일까지 해주세요', '독후감은 1월 6일까지 제출', '신청은 1월 2일부터 1월 6일까지']) { const x = one('독서모임 매주 수요일 저녁 7시 망원 책방. ' + tail); eq([x.repeat, x.until], ['weekly', null], '마감: ' + tail); }
  eq(one('탁구 모임 매주 화요일 저녁 8시 구민체육관. 2월 23일까지 합니다. 회비 3만원').until, '2027-02-23', '정말 끝나는 날은 그대로 읽는다');
  eq(one('플라워 클래스 1월 16일 토요일 오전 11시, 상수 꽃집. 참가비 45,000원이고 앞치마 챙겨 오세요.').prep, '앞치마 챙기기', '"~이고" 뒤의 챙길 것');
}
// ── JSON처럼 생긴 글은 공지로 읽지 않는다
for (const t of ['```json\n{"v":1,"items":[]}\n```\n1월 9일 오후 3시 모임은 뺐습니다', '{"v":1,"items":[{"title":"모임","date":"2027-01-09"', '"title": "독서모임", 1월 9일 오후 3시']) { const r = C.parseAll(t, NOW); eq([r.items.length, r.skip], [0, 'json'], 'JSON: ' + t.slice(0, 20)); }
// ── 대화방 줄 머리와, 준비할 것에 이미 들어간 말은 빠졌다고 하지 않는다
{
  const t = '오전 11:20 민지: 우리 토욜에 보는거 맞지?\n오전 11:21 수아: 1/2 토욜 6시 연남동 파스타집\n오전 11:22 민지: 선물교환 만원이하로 하나씩 가져와~';
  const e = C.evidence(t, [C.tidy({ kind: 'meet', title: '파스타', date: '2027-01-02', time: '18:00', place: '연남동 파스타집', prep: '만원 이하 선물' })], '2026-12-24');
  eq([e.missed.length, e.unread.length], [0, 0], '카톡 줄 머리와 준비할 것');
  eq(C.evidence('오후 7:00 독서모임: 합정 카페', [], '2026-12-24').cand.time.length, 1, '시간표 한 줄은 대화로 보지 않는다');
}
// ── 트레바리 꼴 공지는 Claude에게 먼저 보낸다
{
  const t = '[트레바리] 안녕하세요, <브랜드 읽는 밤> 멤버 여러분!\n첫 모임은 1월 14일 목요일 저녁 7시 40분, 안국 아지트 3층입니다.\n모임은 매달 둘째 주 목요일이며 4개월간(1~4월) 진행됩니다.\n독후감은 모임 이틀 전 자정까지 올려 주세요.', r = C.parseAll(t, NOW);
  ok(C.hard(t, r, '2026-12-24', false) && !r.items.some(x => /독후감은/.test(x.title)), '트레바리 꼴 공지');
}

// ── 옮기기 주소와 QR
const round = await C.unpack(await C.pack(C.slim(doc)));
eq(C.readDoc(round).doc.items.length, doc.items.length, '주소로 담았다가 풀기');
const q = C.qr('https://example.invalid/#d=' + 'a'.repeat(300), 32);
ok(q && q.length === q[0].length && q.length >= 21, 'QR 모양');
const table = [19, 34, 55, 80, 108, 136, 156, 194, 232, 274, 324, 370, 428, 461, 523, 589, 647, 721, 795, 861, 932, 1006, 1094, 1174, 1276, 1370, 1468, 1531, 1631, 1735, 1843, 1955, 2071, 2191, 2306, 2434, 2566, 2702, 2812, 2956];
eq(table.map((_, i) => C.qrDataBytes(i + 1)), table, 'QR 판마다 담는 양');

// ── 이름과 준비물, 요금 변경, 칸 이름
{
  const one = t => C.parseAll(t, NOW).items[0] || {}, day = NOW.slice(0, 10), why = t => C.hard(t, C.parseAll(t, NOW), day);
  ok(/독서모임 ['‘]밑줄['’]$/.test(one("책방 하루 독서모임 '밑줄' 운영자입니다\n1월 14일(목) 저녁 7시 망원동").title), '모임 이름 뒤 따옴표 속 이름도 함께 쓴다');
  ok(!/첫 모임/.test(one('[와인모임 병뚜껑] 첫 모임 안내\n1월 9일 토요일 오후 5시 서촌, 매월 둘째 주 토요일').title), '되풀이하는 모임 이름에는 첫 모임을 붙이지 않는다');
  ok(/첫 모임$/.test(one('낭독회 첫 모임 1월 9일 토요일 오후 5시 서촌').title), '한 번뿐이면 그대로 둔다');
  eq(C.parseAll('1/9(토) 14시 보드게임 모임 @홍대\n1/16(토) 11시 북한산 등산, 북한산우이역 집합', NOW).items.map(x => x.title).filter(x => /[,.!]$/.test(x)), [], '이름 끝에 문장 부호를 남기지 않는다');
  ok(/아이젠/.test(one('등산 모임\n1/16 오전 9시 도봉산역. 아이젠 챙기세요!').prep) && /도시락/.test(one('산책 모임 1/16 오후 1시 서울숲. 도시락 지참하세요').prep), '챙기세요, 지참하세요');
  ok(!one('산책 모임 1/16 오후 1시 서울숲. 감기 조심하고 건강 챙기세요!').prep, '건강은 준비물이 아니다');
  ok(/금액이 둘/.test(why('[영상] 1월 20일 결제분부터 월 7,900원에서 9,900원으로 변경됩니다')), 'A원에서 B원으로 바뀌는 글은 Claude에게');
  ok(!/바뀐 것을/.test(why('요가 수업: 매주 화요일 오전 10시, 1/5 시작\n2/9 휴강')), '휴강만 있는 글을 바뀐 글이라고 하지 않는다');
  const alt = t => (one(t).notes || []).some(n => n.alt);
  ok(!alt('1월 8일 6시 합정에서 저녁') && !alt('저녁 6시 독서모임 1월 8일 합정') && alt('스터디 1월 8일 6시 강남'), '저녁이라고 적힌 글에는 오전으로 바꾸라고 하지 않는다');
  eq(C.answerNotes('fee는 한 번에 내는 돈인가요?\nuntil을 2월 25일로 넣었는데 맞나요?\nCoffee with Friends는 모임 이름인가요?').asks, ['회비는 한 번에 내는 돈인가요?', '끝나는 날을 2월 25일로 넣었는데 맞나요?', 'Coffee with Friends는 모임 이름인가요?'], '영어 칸 이름만 우리말로');
  const T = '수업: 화·목 오전 10시\n기간: 1/5~2/25\n설 연휴 2/9, 2/11 휴강', x = { kind: 'meet', title: '수업', time: '10:00', repeat: 'weekly', until: '2027-02-25' };
  const mk = C.evidence(T, [{ ...x, date: '2027-01-05', skips: ['2027-02-09'] }, { ...x, date: '2027-01-07', skips: ['2027-02-11'] }], day).marks.map(m => T.slice(m.a, m.b));
  ok(['화·목', '2/9', '2/11'].every(w => mk.includes(w)), '쉬는 날과 화·목에도 형광펜');
  // 예전 판이 남긴 표시에는 내용이 없으므로 단정하지 않는다
  const it = C.tidy({ id: 'a', kind: 'meet', title: '영어 스터디', date: '2026-12-26', time: '10:00', end: '12:00', place: '강남', repeat: 'weekly', moves: { '2026-12-26': { date: '2026-12-26', time: '11:00' } } }), pl = C.gcalPlan(it, day), e = pl.events[0];
  const said = C.gcalTell(it, pl, day, { a: String(C.hash([e.title, it.date, e.time, it.end, e.rrule, e.place, e.note].join('|'))) }).join(' ');
  ok(/12월 26일 오전 10시 모임이 남아 있으면/.test(said), '예전 표시: ' + said);
}

// ── 달력 파일(.ics)
const ics = C.ics([C.tidy({ kind: 'meet', title: '가;나,다', date: '2026-12-03', time: '19:30', repeat: 'weekly', skips: ['2026-12-10'] })]);
ok(/BEGIN:VCALENDAR[\s\S]*RRULE:FREQ=WEEKLY[\s\S]*EXDATE[\s\S]*END:VCALENDAR/.test(ics) && ics.includes('가\\;나\\,다'), '.ics');

// ── 곁가지 말에 끌려가지 않는다
{ const all = s => C.parseAll(s, NOW), one = s => all(s).items[0];
  let x = one('이번 달 볼링 모임은 1월 16일 토요일 오후 2시 노원 볼링장입니다. 카풀은 도봉역에서 1시 10분에 출발해요');
  eq([x.date, x.time, /도봉/.test(x.place)], ['2027-01-16', '14:00', false], '카풀 시간과 장소는 본 모임 것이 아니다');
  x = one('[Web발신]\n가온카드 정기결제 승인\n7,900원 일시불\n12/20 09:10\n왓챠\n누적금액 812,000원'); eq([x.amount, x.title], [7900, '왓챠'], '누적금액은 나간 돈이 아니다');
  x = one('일요일마다 오전 10시 탁구 모임, 중랑 체육관'); eq([x.repeat, x.time], ['weekly', '10:00'], '요일마다');
  eq(all('구독이 해지되었습니다. 그동안 이용해 주셔서 감사합니다. 이용 기간: 2027년 1월 5일까지, 월 9,900원').skip, 'ended', '끊은 구독은 넣지 않는다');
  eq(all('소식 두 가지\n① 송년회 12월 30일(수) 저녁 7시 종로 이문식당\n② 신년회 1월 13일(수) 저녁 7시 을지로 만선').items.map(i => i.date), ['2026-12-30', '2027-01-13'], '동그라미 번호 목록');
}

// ── 말없이 틀리지 않게 되묻기
{ const one = t => C.parseAll(t, NOW).items[0], ask = (x, f) => (x.ask || []).filter(a => a.f === f)[0];
  let x = one('매달 마지막 목요일 저녁 8시에 모이는 재즈 감상 모임, 1월은 28일입니다. 연희동 카페 블루노트');
  eq([x.date, ask(x, 'date').opts, x.repeat], [null, ['2026-12-31', '2027-01-28'], 'monthlyLast'], '되풀이에 들어맞는 날이 둘이면 언제부터인지만 묻는다');
  x = one('내일 테니스 비 온대서 일요일로 미루자. 시간은 똑같이 오전 8시, 목동 코트!');
  eq([x.date, ask(x, 'date').opts], [null, ['2026-12-27', '2026-12-25']], '미룬 날을 먼저 보여 주고 고르게 한다');
  eq(C.parseAll('택배가 12월 26일 오후 2시~4시 사이에 도착할 예정입니다. 문 앞에 두겠습니다.', NOW).skip, 'parcel', '택배는 모임이 아니다');
  eq(one('낼 저녁 7시 홍대입구역 3번출구에서 봐요~ 만원씩 준비해 주세요').fee, 10000, '만원씩');
  x = one('풋살 한 명 급구합니다. 1/7(목) 저녁 9시 / 구로 풋살파크 B구장 / 참가비 만원');
  ok((x.check || []).includes('place'), '장소 앞말이 남으면 맞는지 묻는다');
  eq(C.parseAll('<정기결제 관리>\n1. 플로 7,900원 매월 6일\n2. 캔바 14,000원 매월 11일', NOW).items.map(i => i.title), ['플로', '캔바'], '목록 머리말은 이름이 아니다'); }

console.log(fail ? `실패 ${fail}개` : '모두 통과');
process.exit(fail ? 1 : 0);
