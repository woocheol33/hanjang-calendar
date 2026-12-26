// 새로 쓴 글을 화면 쪽 읽기가 얼마나 맞게 읽는지 잰다. 쓰는 법: node tests/accuracy.mjs [-v]
// 맞음: 모든 칸이 정답과 같다. 되물음: 틀린 값은 없고, 비워 두거나 물어본다. 틀림: 틀린 값을 채우거나, 있는 것을 말없이 빠뜨리거나, 없는 것을 넣는다.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SET1, SET2, SET3, SET4, SET5, SET6, SET7, SET8, SET9, SET10, SET11, SET12, SET13, SET14, SET15, SET16, SET17, SET18, SET19, SET20, SET21, SET22, SET23, SET24, SET25, SET26, SET27, SET28 } from './accuracy_cases.mjs';

export const NOW = '2026-12-24T22:00:00+09:00', SETS = [SET1, SET2, SET3, SET4, SET5, SET6, SET7, SET8, SET9, SET10, SET11, SET12, SET13, SET14, SET15, SET16, SET17, SET18, SET19, SET20, SET21, SET22, SET23, SET24, SET25, SET26, SET27, SET28];
const plain = x => (x || '').replace(/['"]/g, '').trim();
const hit = (want, got) => want instanceof RegExp ? want.test(got || '') : want.map(x => x === null ? '' : plain(x)).includes(plain(got));
export function judge(C, text, want) {
  const r = C.parseAll(text, NOW);
  // 시즌으로 묶은 모임은 회차 날짜로 펼쳐서 하나씩 견준다. 날짜가 하나라도 다르거나 남으면 그대로 틀림이다
  if (r.season && want.length > 1) r.items = r.items.flatMap(x => C.occ({ ...x, id: 'x', skips: [], moves: {} }, x.date, x.until).map(o => ({ ...x, date: o.date, repeat: 'none', until: null })));
  return judgeItems(r.items, r.onlyOne || r.items.some(x => (x.notes || []).some(n => /하나만/.test(n.t))), want);
}
export function judgeItems(items, told, want) { // told: 빠뜨린 것이 있다고 알렸는가. Claude의 답도 같은 자로 잰다
  const left = items.map(x => Object.assign({}, x, { ask: x.ask || [] })), bad = [], ask = [];
  for (const w of want) {
    const same = [x => w.date && x.date === w.date && hit(w.name, x.title), x => hit(w.name, x.title), x => w.date && x.date === w.date, () => true];
    let i = -1; for (const f of same) if (i < 0) i = left.findIndex(x => x.kind === w.k && f(x));
    if (i < 0) { (told ? ask : bad).push('빠짐'); continue; }
    const x = left.splice(i, 1)[0];
    if (!hit(w.name, x.title)) (x.title ? bad : ask).push('이름 ' + x.title);
    const cell = (f, v, g = null) => { if (v !== undefined && g !== v) (g === null ? ask : bad).push(`${f} ${g}≠${v}`); };
    cell('날짜', w.date, x.date); if (w.k === 'meet') cell('시간', w.time, x.time);
    cell('금액', w.amount, x.amount); cell('체험 끝', w.trial, x.trialEnds); cell('준비 마감', w.due, x.prepDue); cell('회비', w.fee, x.fee); cell('되풀이', w.repeat, x.repeat);
    if (w.until && w.until !== x.until) bad.push('끝나는 날 ' + (x.until || null) + '≠' + w.until); // 비우면 끝난 뒤에도 달력에 남으므로 틀린 것이다
    if (w.k === 'sub' && !w.trial && x.trialEnds) bad.push('없는 체험');
    if (w.place && !hit(w.place, x.place)) (x.place ? bad : ask).push('장소 ' + x.place);
    if (w.prep && !w.prep.test(x.prep || '')) ask.push('준비 ' + x.prep);
    for (const f of w.ask || []) if (!x.ask.some(a => a.f === f)) bad.push('묻지 않음 ' + f);
  }
  for (const x of left) (x.ask.some(a => a.f === 'date') ? ask : bad).push('더 넣음 ' + x.title);
  return { v: bad.length ? '틀림' : ask.length ? '되물음' : '맞음', why: bad.concat(ask).join('; '), bad: bad.join('; ') };
}
// 틀렸을 때 화면이 그 자리를 짚어 주었는가. 빠진 것은 '글에는 있는데 넣지 않은 것' 알림, 틀린 칸은 그 칸의 물음이나 안내, "맞나요?" 표시가 있어야 센다.
// 틀린 칸이 여럿이면 모두 짚어야 '알려 줌'이다. 다른 칸에 붙은 표시는 세지 않는다.
const FIELD = { 이름: 'title', 날짜: 'date', 시간: 'time', 금액: 'amount', 체험: 'trialEnds', '없는': 'trialEnds', 준비: 'prepDue', 끝나는: 'until', 회비: 'fee', 되풀이: 'repeat', 장소: 'place', 묻지: '-', 더: '*' };
export function warned(C, text, why) {
  const r = C.parseAll(text, NOW), ev = C.evidence(text, r.items, NOW.slice(0, 10)), lost = !r.items.length || r.onlyOne || ev.unread.length > 0 || ev.missed.length > 0 || r.items.some(x => x.mixed);
  const said = f => r.items.some(x => (x.check || []).some(c => f === '*' || c === f) || (x.ask || []).some(a => f === '*' || a.f === f) || (x.notes || []).some(n => !n.info && (f === '*' || n.f === f)));
  return why.split('; ').every(w => w.startsWith('빠짐') || w.startsWith('끝나는 날 null') && !said('until') ? lost : said(FIELD[w.split(' ')[0]]));
}
// 값이 맞든 틀리든 "맞나요?"를 띄운 글인가. 맞았는데 띄운 수가 잦으면 아무도 안 보게 되므로 따로 센다
export const marked = (C, text) => C.parseAll(text, NOW).items.some(x => (x.check || []).length || (x.notes || []).some(n => n.weak));
export function measure(C, verbose) {
  return SETS.map((set, n) => {
    const c = { 맞음: 0, 되물음: 0, 틀림: 0, 알림: 0, 표시: 0 };
    for (const [kind, text, want] of set) { const j = judge(C, text, want); c[j.v]++; const say = j.v === '틀림' && warned(C, text, j.bad); if (say) c.알림++; if (j.v === '맞음' && marked(C, text)) c.표시++; if (verbose && j.v !== '맞음') console.log(`${n + 1}묶음 [${kind}] ${j.v}${say ? '(알려 줌)' : ''}: ${j.why}\n    ${text.replace(/\n/g, ' / ')}`); }
    return c;
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ctx = { console, TextEncoder, TextDecoder, btoa, atob, Blob, Response, CompressionStream, DecompressionStream, Uint8Array, module: {} };
  vm.createContext(ctx);
  vm.runInContext(readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/core.js'), 'utf8') + ';this.Core=Core;', ctx);
  measure(ctx.Core, process.argv.includes('-v')).forEach((c, i) => console.log(`${i + 1}묶음 ${SETS[i].length}개: 맞음 ${c.맞음}, 되물음 ${c.되물음}, 틀림 ${c.틀림} (알려 준 것 ${c.알림}, 말없이 ${c.틀림 - c.알림}) / 맞았는데 "맞나요?"를 띄운 것 ${c.표시}`));
}
