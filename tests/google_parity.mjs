// 구글 캘린더 주소가 화면(core.js)과 도구(calendar_tool.py)에서 같은지 견준다
import fs from 'fs'; import os from 'os'; import path from 'path'; import vm from 'vm'; import { execFileSync } from 'child_process'; import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), ctx = { module: { exports: {} }, console, TextEncoder, TextDecoder, URL }; ctx.window = ctx; ctx.globalThis = ctx;
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, 'src/core.js'), 'utf8') + '\n;this.__C = (typeof Core !== "undefined" ? Core : (typeof C !== "undefined" ? C : module.exports));', ctx);
const C = ctx.__C, tmp = path.join(os.tmpdir(), 'hanjang-google-' + process.pid + '.json'), today = '2026-12-25', items = [];
let n = 0; const M = o => items.push(Object.assign({ id: 'g' + n++, kind: 'meet', title: "모임 (둘째) & '책'", type: 'book', time: null, repeat: 'none' }, o));
for (const repeat of ['none', 'weekly', 'biweekly', 'monthlyDate', 'monthlyNth', 'monthlyLast']) for (const date of ['2026-11-12', '2026-12-25', '2026-12-31', '2027-01-30']) { M({ repeat, date }); M({ repeat, date, time: '23:10', place: '강남', prep: '읽기', fee: 30000 }); M({ repeat, date, time: '15:00', end: '18:40', until: '2027-06-30', memo: '가\n나' }); }
M({ repeat: 'weekly', date: '2026-12-03', time: '19:00', skips: ['2026-12-31'], moves: { '2027-01-07': { date: '2027-01-09', time: '11:00' } } }); M({ repeat: 'weekly', date: '2026-12-24', time: '19:00', moves: { '2026-12-31': { date: '2026-12-30', time: '18:00' } } }); M({ date: '2026-12-24', time: '19:00', moves: { '2026-12-24': { date: '2026-12-28', time: '20:00' } } });
for (const repeat of ['monthly', 'yearly']) for (const date of ['2026-10-31', '2026-12-05', '2028-02-29', '2026-12-25']) for (const currency of ['KRW', 'USD']) items.push({ id: 'g' + n++, kind: 'sub', title: '영상', amount: currency === 'USD' ? 9.99 : 17000, currency, date, repeat });
items.push({ id: 'r1', kind: 'sub', title: '영상', amount: 17000, date: '2026-10-05', repeat: 'monthly', raise: { from: '2027-03-01', was: 13500 } }, { id: 'r2', kind: 'sub', title: '글', amount: 9900, date: '2027-01-05', repeat: 'monthly', trialEnds: '2027-02-20', cancelled: '2027-08-01' });
const { CASES } = await import('./calendar_days.mjs'); CASES.forEach(([, it], i) => items.push(Object.assign({}, it, { id: 'c' + i, notes: it.kind === 'meet' ? { [Object.keys(it.moves || {})[0] || it.date]: '이번 책' } : undefined })));
const doc = C.readDoc({ v: 1, items }).doc; fs.writeFileSync(tmp, JSON.stringify(doc));
const tool = (...a) => execFileSync('python3', ['-B', path.join(root, 'skills/hanjang-calendar/scripts/calendar_tool.py'), ...a, '--data', tmp, '--오늘', today], { encoding: 'utf8' });
const py = JSON.parse(tool('google')), js = doc.items.flatMap(it => C.gcalPlan(it, today).events), out = tmp + '.ics'; tool('ics', '--out', out);
let bad = 0; if (py.length !== js.length) { bad++; console.log('개수', js.length, py.length); }
js.forEach((e, i) => { const q = py[i] || {}; if (e.link !== q.link || e.id !== q.id) { bad++; if (bad < 6) console.log('화면', e.id, decodeURIComponent(e.link), '\n도구', q.id, decodeURIComponent(q.link || '')); } });
const same = s => s.replace(/DTSTAMP:.*/g, ''), a = same(C.ics(doc.items)), b = same(fs.readFileSync(out, 'utf8')); if (a !== b) { bad++; const x = a.split('\r\n'), y = b.split('\r\n'), k = x.findIndex((l, i) => l !== y[i]); console.log('.ics가 다르다', x.slice(k - 6, k + 2), y.slice(k - 6, k + 2)); }
fs.unlinkSync(tmp); fs.unlinkSync(out);
console.log('구글 주소 ' + js.length + '개, 다른 것 ' + bad + '개'); process.exit(bad ? 1 : 0);
