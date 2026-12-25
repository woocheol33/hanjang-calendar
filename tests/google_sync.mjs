// 구글에 보내고 고치기를 순서를 바꿔 가며 되풀이해 본다. 구글 캘린더를 흉내 내어, 화면의 안내대로만 하면 달력과 같아지는지 맞춘다
import path from 'path'; import { fileURLToPath } from 'url'; import { load, expand, shown } from './calendar_days.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), NOW = '2026-12-24', END = '2027-12-24';
const J = x => JSON.parse(JSON.stringify(x)), dash = s => s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8);
const K = (d, t, title, place) => [d, t || '', title, place || ''].join(' | '), kor = d => +d.slice(5, 7) + '월 ' + +d.slice(8) + '일';
export class World {
  constructor(C, raw) { this.C = C; this.it = C.tidy(raw); this.box = {}; this.google = []; this.undo = []; this.bad = []; this.said = []; }
  edit(f) { this.undo.push(J(this.it)); const x = J(this.it); f(x); this.it = this.C.tidy(x); this.look(); }
  back() { if (this.undo.length) this.it = this.undo.pop(); this.look(); }
  check() { return this.C.gcalCheck(this.it, this.C.gcalPlan(this.it, NOW), NOW, this.box); }
  tell() { return this.C.gcalTell(this.it, this.C.gcalPlan(this.it, NOW), NOW, this.box); }
  look() { if (Object.keys(this.box).length) this.C.gcalTold(this.it, NOW, this.box); } // 창을 열어 안내를 보았다
  send() { // '보내기'와 '다시 보내기'를 모두 누르고 구글에서 저장한다
    for (const e of this.C.gcalPlan(this.it, NOW).events) {
      if (this.check().rows[e.id] === 'same') continue;
      const q = new URL(e.link).searchParams, a = q.get('dates').split('/')[0];
      this.google.push({ id: e.id, d: dash(a), t: a.length > 8 ? a.slice(9, 11) + ':' + a.slice(11, 13) : '', rule: q.get('recur') || '', title: q.get('text'), place: q.get('location') || '', cut: [] });
      this.C.gcalSent(this.it, e, NOW, this.box); this.box = J(this.box);
    }
    this.look();
  }
  days(g) { return expand(g.d, g.rule, END).filter(d => !g.cut.includes(d)); }
  follow(done) { // 안내대로 지운다. 화면에 적힌 날과 시간으로 찾을 수 있어야 한다
    const c = this.check(), text = this.tell().join('\n'); this.said.push(text);
    for (const x of c.cut) if (!x.yet) {
      if (!text.includes(kor(x.d)) || x.t && !text.includes(this.C.korT(x.t) + ' 것만')) this.bad.push('안내에 날이나 시간이 없음 ' + x.d + ' ' + text);
      const g = this.google.filter(g => g.rule && g.id === x.id && g.t === (x.t || '') && expand(g.d, g.rule, x.d).includes(x.d)); // 지운 뒤에 또 보일 수 있으니 지운 날까지 센다
      if (!g.length) { this.bad.push('구글에 없는 모임을 지우라고 함 ' + x.d + ' ' + text); continue; } g.at(-1).cut.push(x.d);
    }
    for (const x of c.del) {
      const last = this.google.findLast(g => g.id === x.id), i = this.google.findIndex(g => !(x.past && g === last) && g.id === x.id && g.d === x.m.d && g.t === (x.m.t || '') && !!g.rule === !!x.m.r);
      if (x.past && !/남아 있으면.*다시 보낸 것은 그대로/.test(text)) this.bad.push('이미 지웠을 수 있는데 단정함 ' + text);
      if (i < 0) { if (!this.gone || !this.gone.includes(x.id + x.m.d)) this.bad.push('구글에 없는 것을 지우라고 함 ' + x.id); continue; }
      if (!text.includes(kor(x.m.d))) this.bad.push('안내에 날이 없음 ' + text);
      this.google.splice(i, 1); (this.gone = this.gone || []).push(x.id + x.m.d);
    }
    if (done) { this.C.gcalTold(this.it, NOW, this.box, true); const r = this.check(); if (r.del.length || r.cut.some(x => !x.yet)) this.bad.push('지웠다고 했는데 또 지우라고 함'); }
  }
  same() {
    const g = this.google.flatMap(g => this.days(g).filter(d => d >= NOW && d <= END).map(d => K(d, g.t, g.title, g.place))).sort(), w = shown(this.C, this.it, NOW, END).filter(x => !x.startsWith('free '));
    if (JSON.stringify(g) !== JSON.stringify(w)) this.bad.push('다름. 구글에만 ' + g.filter(x => !w.includes(x)).slice(0, 3) + ' / 달력에만 ' + w.filter(x => !g.includes(x)).slice(0, 3) + (g.length !== w.length ? ' (' + g.length + ':' + w.length + ')' : ''));
  }
}
const meet = o => Object.assign({ id: 'a', kind: 'meet', title: '영어 스터디', date: '2026-12-26', time: '10:00', end: '12:00', place: '강남', repeat: 'weekly' }, o);
const D = ['2026-12-26', '2027-01-02', '2027-01-09'];
const EDITS = {
  첫날옮김: x => { x.moves[D[0]] = { date: D[0], time: '11:00', place: '신논현' }; }, 장소만: x => { x.moves[D[0]] = { date: D[0], time: x.time, place: '신논현' }; },
  다른날로: x => { x.moves[D[1]] = { date: '2027-01-03', time: '15:00' }; }, 다시옮김: x => { x.moves[D[0]] = { date: '2026-12-27', time: '13:00' }; },
  첫날지움: x => { delete x.moves[D[0]]; x.skips.push(D[0]); }, 가운데지움: x => { delete x.moves[D[2]]; x.skips.push(D[2]); },
  모두두시: x => { x.time = '14:00'; x.end = '16:00'; }, 이름바꿈: x => { x.title += '!'; }, 끝정함: x => { x.until = '2027-02-06'; }, 날되살림: x => { x.skips = []; x.moves = {}; },
};
const SUB = { 요금인상: x => { x.raise = { from: '2027-02-05', was: x.amount }; x.amount = 13900; }, 끊음: x => { x.cancelled = '2027-03-01'; }, 바로끊음: x => { x.cancelled = NOW; }, 체험: x => { x.trialEnds = '2027-01-04'; }, 되살림: x => { x.cancelled = null; x.trialEnds = null; } };
export function run(file) {
  const C = load(file || path.join(root, 'src/core.js')), out = { cases: 0, bad: [] };
  const go = (raw, E, steps) => { // steps: 고치기 이름, send, follow, done, back
    const w = new World(C, raw); out.cases++;
    for (const s of steps.concat('send', 'follow')) s === 'send' ? w.send() : s === 'follow' || s === 'done' ? w.follow(s === 'done') : s === 'back' ? w.back() : w.edit(E[s]);
    w.same(); if (w.bad.length) out.bad.push(raw.repeat + ' ' + steps.join('>') + ': ' + w.bad[0]); return w;
  };
  for (const [raws, E] of [[[meet({}), meet({ until: '2027-01-09' }), meet({ repeat: 'monthlyNth' }), meet({ repeat: 'none' }), meet({ time: null, end: null })], EDITS], [[{ id: 'b', kind: 'sub', title: '영상', amount: 9900, date: '2026-12-05', repeat: 'monthly' }], SUB]]) for (const raw of raws) {
    const n = Object.keys(E).filter(k => raw.repeat === 'weekly' || !/첫|가운데|다른|다시|장소/.test(k) || raw.repeat !== 'none' && !/다른|가운데/.test(k));
    for (const a of n) {
      go(raw, E, [a]); // 고치고 보내기
      for (const f of ['follow', 'done']) { go(raw, E, ['send', a]); go(raw, E, ['send', a, f]); go(raw, E, ['send', a, 'back']); go(raw, E, ['send', a, 'send', f, 'back']); go(raw, E, ['send', a, f, 'back']); go(raw, E, ['send', a, f, 'send', f, 'back', 'send', a]); }
      for (const b of n) for (const s of [[a, 'send', b], ['send', a, b], ['send', a, 'send', b], ['send', a, 'follow', 'send', b, 'done'], ['send', a, 'done', b, 'back'], [a, 'send', b, 'send', 'back', 'back']]) go(raw, E, s);
    }
  }
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const r = run(); r.bad.slice(0, 15).forEach(x => console.log(x)); console.log('구글과 맞추기 ' + r.cases + '가지, 다른 것 ' + r.bad.length + '가지'); process.exit(r.bad.length ? 1 : 0); }
