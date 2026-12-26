/* 한장달력 · 셈과 읽기 (화면 없이도 돌아가는 부분)
   날짜는 모두 'YYYY-MM-DD' 글자로 다룬다. 시간대에 흔들리지 않게 UTC 자정으로만 셈한다. */
var Core = (function () {
  'use strict';

  // ───────────────────────── 날짜
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function iso(y, m, d) { return y + '-' + pad2(m) + '-' + pad2(d); }
  function parts(s) { return [+s.slice(0, 4), +s.slice(5, 7), +s.slice(8, 10)]; }
  function toUTC(s) { var p = parts(s); return Date.UTC(p[0], p[1] - 1, p[2]); }
  function fromUTC(t) { var d = new Date(t); return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); }
  function addDays(s, n) { return fromUTC(toUTC(s) + n * 864e5); }
  function diffDays(a, b) { return Math.round((toUTC(b) - toUTC(a)) / 864e5); } // b - a
  function dow(s) { return new Date(toUTC(s)).getUTCDay(); } // 0 일 … 6 토
  function dim(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
  function validDate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var p = parts(s); return p[1] >= 1 && p[1] <= 12 && p[2] >= 1 && p[2] <= dim(p[0], p[1]);
  }
  function validTime(s) { return typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s); }
  function ym(s) { return s.slice(0, 7); }
  function shiftYM(m, n) { var y = +m.slice(0, 4), mo = +m.slice(5, 7) - 1 + n; y += Math.floor(mo / 12); mo = ((mo % 12) + 12) % 12; return y + '-' + pad2(mo + 1); }
  function today() { var d = new Date(); return iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
  function nthOf(y, m, wd, n) { // 그 달의 n번째 wd요일. 없으면 null
    var first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    var d = 1 + ((wd - first + 7) % 7) + (n - 1) * 7;
    return d <= dim(y, m) ? iso(y, m, d) : null;
  }
  function lastOf(y, m, wd) { // 그 달의 마지막 wd요일
    var n = dim(y, m), last = new Date(Date.UTC(y, m - 1, n)).getUTCDay();
    return iso(y, m, n - ((last - wd + 7) % 7));
  }

  // ───────────────────────── 자료 모양 (v1)
  var MEET_REPEATS = ['none', 'weekly', 'biweekly', 'monthlyDate', 'monthlyNth', 'monthlyLast'];
  var SUB_REPEATS = ['monthly', 'yearly'];
  var TYPES = ['book', 'run', 'study', 'meal', 'talk', 'etc'];
  function isObj(x) { return x && typeof x === 'object' && !Array.isArray(x); }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function cleanNames(a) {
    var out = [];
    (Array.isArray(a) ? a : []).forEach(function (n) {
      if (typeof n !== 'string') return;
      n = n.replace(/\s+/g, ' ').trim().slice(0, 20);
      if (n && out.indexOf(n) < 0) out.push(n);
    });
    return out;
  }
  function dateMap(o, fn) { // 날짜가 열쇠인 묶음에서 바른 것만 남긴다
    var out = {};
    if (isObj(o)) Object.keys(o).forEach(function (k) { if (validDate(k)) { var v = fn(o[k]); if (v !== undefined) out[k] = v; } });
    return out;
  }
  var uidN = 0;
  function uid(kind) { return (kind === 'sub' ? 's' : 'm') + Date.now().toString(36) + (uidN++).toString(36) + Math.random().toString(36).slice(2, 6); }

  /* 하나를 바른 모양으로 고친다. 못 쓰면 null. 모르는 칸은 그대로 둔다. */
  function tidy(raw) {
    if (!isObj(raw)) return null;
    var it = clone(raw);
    if (it.kind !== 'meet' && it.kind !== 'sub') return null;
    if (typeof it.title !== 'string' || !it.title.trim()) return null;
    it.title = it.title.trim().slice(0, 80);
    if (!validDate(it.date)) return null;
    it.id = (it.id === undefined || it.id === null || it.id === '') ? uid(it.kind) : String(it.id).slice(0, 80);
    if (it.kind === 'meet') {
      it.type = TYPES.indexOf(it.type) >= 0 ? it.type : 'etc';
      it.time = validTime(it.time) ? it.time : null;
      it.end = validTime(it.end) && it.time ? it.end : null;
      it.place = typeof it.place === 'string' ? it.place.trim().slice(0, 80) : '';
      it.repeat = MEET_REPEATS.indexOf(it.repeat) >= 0 ? it.repeat : 'none';
      it.until = validDate(it.until) ? it.until : null;
      it.prep = typeof it.prep === 'string' ? it.prep.trim().slice(0, 200) : '';
      it.prepDue = validDate(it.prepDue) ? it.prepDue : null;
      it.fee = typeof it.fee === 'number' && isFinite(it.fee) && it.fee > 0 ? it.fee : null;
      if (!it.fee || it.feeBy !== 'month') delete it.feeBy; // 'month'면 한 달에 한 번 내는 회비다. 없으면 갈 때마다 내는 돈
      it.memo = typeof it.memo === 'string' ? it.memo.slice(0, 500) : '';
      it.with = cleanNames(it.with);
      it.host = it.host === true;
      it.skips = (Array.isArray(it.skips) ? it.skips : []).filter(validDate);
      it.moves = dateMap(it.moves, function (v) { if (!isObj(v) || !validDate(v.date)) return undefined; var o = { date: v.date, time: validTime(v.time) ? v.time : null }; if (typeof v.place === 'string' && v.place.trim()) o.place = v.place.trim().slice(0, 80); return o; }); // place는 그날만 다른 장소
      it.went = dateMap(it.went, function (v) { return typeof v === 'boolean' ? v : undefined; });
      it.came = dateMap(it.came, function (v) { return Array.isArray(v) ? cleanNames(v) : undefined; });
      it.notes = dateMap(it.notes, function (v) { return typeof v === 'string' && v.trim() ? v.slice(0, 200) : undefined; });
      it.got = dateMap(it.got, function (v) { return typeof v === 'string' && v.trim() ? v.trim().slice(0, 300) : undefined; }); // 다녀와서 남긴 한 줄
      var ps = it.pass; delete it.pass; // 멤버십: 한 번에 내고 정한 날까지 다닌다 (트레바리 한 시즌, 헬스 석 달)
      if (isObj(ps) && typeof ps.amount === 'number' && isFinite(ps.amount) && ps.amount > 0 && validDate(ps.from) && validDate(ps.until) && ps.until >= ps.from) it.pass = { amount: ps.amount, from: ps.from, until: ps.until };
    } else {
      if (typeof it.amount !== 'number' || !isFinite(it.amount) || it.amount < 0) return null;
      it.currency = it.currency === 'USD' ? 'USD' : 'KRW';
      it.repeat = SUB_REPEATS.indexOf(it.repeat) >= 0 ? it.repeat : 'monthly';
      it.trialEnds = validDate(it.trialEnds) ? it.trialEnds : null;
      it.cancelled = validDate(it.cancelled) ? it.cancelled : null;
      var up = it.raise; delete it.raise; // 요금이 바뀌는 날과 그 전 금액. 없으면 늘 amount
      if (isObj(up) && validDate(up.from) && typeof up.was === 'number' && isFinite(up.was) && up.was >= 0 && up.was !== it.amount) it.raise = { from: up.from, was: up.was };
      it.memo = typeof it.memo === 'string' ? it.memo.slice(0, 500) : '';
      var used = {};
      if (isObj(it.used)) Object.keys(it.used).forEach(function (k) { if (/^\d{4}-\d{2}$/.test(k) && typeof it.used[k] === 'boolean') used[k] = it.used[k]; });
      it.used = used;
    }
    it.color = typeof it.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(it.color) ? it.color : null;
    return it;
  }

  /* 파일이나 붙여 넣은 글에서 온 것을 읽는다. {doc, bad} */
  function readDoc(raw) {
    var items = null, src = {};
    if (Array.isArray(raw)) items = raw;
    else if (isObj(raw) && Array.isArray(raw.items)) { items = raw.items; src = raw; }
    else if (isObj(raw) && raw.kind) items = [raw];
    if (!items) return null;
    var doc = { v: 1, rev: typeof src.rev === 'string' ? src.rev : '', usdKrw: typeof src.usdKrw === 'number' && src.usdKrw > 0 ? src.usdKrw : null, items: [], people: {} }, bad = 0, seen = {};
    items.forEach(function (r) {
      var it = tidy(r);
      if (!it) { bad++; return; }
      if (seen[it.id]) it.id = uid(it.kind);
      seen[it.id] = 1; doc.items.push(it);
    });
    if (isObj(src.people)) Object.keys(src.people).slice(0, 500).forEach(function (n) {
      var p = src.people[n]; if (!isObj(p)) return;
      doc.people[n] = { every: typeof p.every === 'number' && p.every > 0 ? Math.round(p.every) : null, mute: p.mute === true || p.hide === true, hide: p.hide === true };
    });
    if (Array.isArray(src.wish)) { var ws = []; src.wish.forEach(function (w) { if (typeof w === 'string' && w.trim() && ws.indexOf(w.trim().slice(0, 80)) < 0) ws.push(w.trim().slice(0, 80)); }); if (ws.length) doc.wish = ws.slice(0, 30); } // 내년에 해 보고 싶은 것
    if (src.quiet === true) doc.quiet = true;
    if (src.example === true) doc.example = true;
    return { doc: doc, bad: bad };
  }

  /* 새로 온 것을 지금 달력에 더한다. 같은 id는 고치되, 다녀온 기록은 합친다. */
  function mergeItems(doc, incoming) {
    var at = {}, added = 0, changed = 0;
    doc.items.forEach(function (x, i) { at[x.id] = i; });
    incoming.forEach(function (n) {
      if (at[n.id] === undefined) { at[n.id] = doc.items.length; doc.items.push(n); added++; return; }
      var o = doc.items[at[n.id]], m = Object.assign({}, o, n);
      ['went', 'came', 'notes', 'got', 'moves', 'used'].forEach(function (k) { if (isObj(o[k]) || isObj(n[k])) m[k] = Object.assign({}, o[k] || {}, n[k] || {}); });
      if (o.skips || n.skips) m.skips = (o.skips || []).concat(n.skips || []).filter(function (d, i, a) { return a.indexOf(d) === i; });
      doc.items[at[n.id]] = m; changed++;
    });
    return { added: added, changed: changed };
  }

  // ───────────────────────── 언제 있는가
  /* 한 가지가 a~b 사이(둘 다 포함)에 있는 날들.
     [{date, time, orig, item, kind:'meet'|'pay'|'trial', free}] */
  function occ(it, a, b) {
    var out = [], p = parts(it.date), y, m, d, s, k;
    function push(orig) {
      if (orig < it.date) return;
      if (it.kind === 'meet') {
        if (it.until && orig > it.until) return;
        if (it.skips.indexOf(orig) >= 0 || it.moves[orig]) return;
        if (orig >= a && orig <= b) out.push({ date: orig, time: it.time, orig: orig, item: it, kind: 'meet', place: it.place });
      } else {
        if (it.cancelled && orig >= it.cancelled) return;
        if (orig >= a && orig <= b) out.push({ date: orig, time: null, orig: orig, item: it, kind: 'pay', amount: priceOn(it, orig), free: !!(it.trialEnds && orig <= it.trialEnds) });
      }
    }
    var rep = it.repeat;
    if (it.kind === 'meet' && rep === 'none') push(it.date);
    else if (rep === 'weekly' || rep === 'biweekly') {
      var step = rep === 'weekly' ? 7 : 14, n0 = Math.max(0, Math.ceil(diffDays(it.date, a) / step));
      for (s = addDays(it.date, n0 * step); s <= b; s = addDays(s, step)) push(s);
    } else {
      var ya = +a.slice(0, 4), ma = +a.slice(5, 7), yb = +b.slice(0, 4), mb = +b.slice(5, 7);
      var wd = dow(it.date), nth = Math.floor((p[2] - 1) / 7) + 1;
      for (y = ya, m = ma; y < yb || (y === yb && m <= mb); m === 12 ? (y++, m = 1) : m++) {
        if (rep === 'yearly' && m !== p[1]) continue;
        if (rep === 'monthlyDate') s = p[2] <= dim(y, m) ? iso(y, m, p[2]) : null;
        else if (rep === 'monthlyNth') s = nthOf(y, m, wd, nth);
        else if (rep === 'monthlyLast') s = lastOf(y, m, wd);
        else s = iso(y, m, Math.min(p[2], dim(y, m))); // 구독: 말일로 당긴다
        if (s) push(s);
      }
    }
    if (it.kind === 'meet') for (k in it.moves) { // 옮긴 날
      var mv = it.moves[k];
      if (k >= it.date && (!it.until || k <= it.until) && it.skips.indexOf(k) < 0 && mv.date >= a && mv.date <= b && isOrig(it, k))
        out.push({ date: mv.date, time: mv.time || it.time, orig: k, item: it, kind: 'meet', place: mv.place || it.place, moved: true });
    }
    if (it.kind === 'sub' && it.trialEnds && it.trialEnds >= a && it.trialEnds <= b && !(it.cancelled && it.trialEnds >= it.cancelled))
      out.push({ date: it.trialEnds, time: null, orig: it.trialEnds, item: it, kind: 'trial' });
    return out;
  }
  function priceOn(it, d) { return it.raise && d < it.raise.from ? it.raise.was : it.amount; }
  /* 그날만 시작이 바뀌었으면 끝나는 시간도 같은 길이만큼 옮긴다. 자정을 넘으면 모르는 것으로 둔다 */
  function endAt(it, t) {
    if (!t || !it.end || !it.time) return null;
    var m = function (s) { return +s.slice(0, 2) * 60 + +s.slice(3); }, e = m(t) + m(it.end) - m(it.time); if (m(it.end) <= m(it.time)) return null;
    return e < 1440 ? pad2(Math.floor(e / 60)) + ':' + pad2(e % 60) : null;
  }
  function isOrig(it, d) { // d가 되풀이 규칙에 맞는 원래 날인가
    if (d < it.date) return false;
    var p = parts(it.date), q = parts(d), rep = it.repeat;
    if (rep === 'none') return d === it.date;
    if (rep === 'weekly') return diffDays(it.date, d) % 7 === 0;
    if (rep === 'biweekly') return diffDays(it.date, d) % 14 === 0;
    if (rep === 'monthlyDate') return q[2] === p[2];
    if (rep === 'monthlyNth') return nthOf(q[0], q[1], dow(it.date), Math.floor((p[2] - 1) / 7) + 1) === d;
    if (rep === 'monthlyLast') return lastOf(q[0], q[1], dow(it.date)) === d;
    return false;
  }
  function sortOcc(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.time || '99') < (b.time || '99') ? -1 : (a.time || '99') > (b.time || '99') ? 1 : 0; }
  function range(doc, a, b) {
    var out = [];
    doc.items.forEach(function (it) { out = out.concat(occ(it, a, b)); });
    return out.sort(sortOcc);
  }
  function month(doc, m) { var p = m.split('-'); return range(doc, m + '-01', iso(+p[0], +p[1], dim(+p[0], +p[1]))); }
  function nextOf(it, from) { var r = occ(it, from, addDays(from, 800)).filter(function (o) { return o.kind !== 'trial'; }).sort(sortOcc); return r[0] || null; }

  // ───────────────────────── 돈
  function won(n) { return Math.round(n).toLocaleString('en-US') + '원'; }
  function usd(n) { return '$' + (Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
  function money(n, cur) { return cur === 'USD' ? usd(n) : won(n); }
  /* 그 달에 나가는 돈. from이 있으면 그날부터만. {krw, usd, fee, n} */
  function monthMoney(doc, m, from, to) {
    var t = { krw: 0, usd: 0, fee: 0, n: 0 }, paid = {};
    month(doc, m).forEach(function (o) {
      if (o.kind === 'meet' && o.item.fee && o.item.feeBy && o.item.went[o.orig] !== false) { // 월회비는 그 달 첫 모임에 한 번만 센다. 날짜를 나눠 적은 같은 모임도 한 번이다
        var k = o.item.title + '|' + o.item.fee; if (paid[k]) return; paid[k] = 1;
      }
      if ((from && o.date < from) || (to && o.date > to)) return;
      if (o.kind === 'pay' && !o.free) { t[o.item.currency === 'USD' ? 'usd' : 'krw'] += o.amount; t.n++; }
      else if (o.kind === 'meet' && o.item.fee && o.item.went[o.orig] !== false) { t.krw += o.item.fee; t.fee += o.item.fee; }
    });
    passes(doc).forEach(function (p) { // 멤버십은 낸 날에 한 번만 센다
      if (ym(p.from) !== m || (from && p.from < from) || (to && p.from > to)) return;
      t.krw += p.amount; t.fee += p.amount;
    });
    return t;
  }
  /* 멤버십 목록. 앞으로의 모임을 고치면 같은 멤버십이 둘로 나뉘어 적히므로 이름과 기간이 같으면 하나로 본다 */
  function passes(doc) {
    var seen = {}, out = [];
    doc.items.forEach(function (it) {
      if (it.kind !== 'meet' || !it.pass) return;
      var k = [it.title, it.pass.from, it.pass.until, it.pass.amount].join('|');
      if (seen[k]) { seen[k].items.push(it); return; }
      out.push(seen[k] = { title: it.title, amount: it.pass.amount, from: it.pass.from, until: it.pass.until, items: [it] });
    });
    return out;
  }
  function attended(it, d) { return it.went[d] === true || !!(it.came && it.came[d]) || !!(it.got && it.got[d]); }
  /* 이 멤버십으로 지금까지 몇 번 있었고 몇 번 갔는가. per는 간 횟수로 나눈 돈 */
  function passUse(doc, it, now) {
    var ps = it.kind === 'meet' ? passes(doc).filter(function (x) { return x.title === it.title; }).sort(function (a, b) { return a.from < b.from ? 1 : -1; }) : [], p = ps.filter(function (x) { return x.from <= now && x.until >= now; })[0] || ps[0]; if (!p) return null; // 회차마다 따로 넣은 모임도 이름이 같으면 같은 멤버십이다
    var name = it.title, all = range({ items: doc.items.filter(function (x) { return x.kind === 'meet' && x.title === name; }) }, p.from, p.until), past = all.filter(function (o) { return o.date < now; }), went = all.filter(function (o) { return attended(o.item, o.orig); }).length;
    return { amount: p.amount, from: p.from, until: p.until, all: all.length, past: past.length, left: all.length - past.length, went: went, per: went ? Math.round(p.amount / went) : null, over: p.until < now, days: diffDays(now, p.until) };
  }
  /* 한 해 돌아보기. 직접 확인한 것만 센다: {went, clubs[], lines[], subs, saved} */
  function yearBook(doc, y, now) {
    var a = y + '-01-01', b = y + '-12-31', by = {}, lines = [], went = 0, saved = 0, cut = 0;
    doc.items.forEach(function (it) {
      if (it.kind === 'sub') {
        if (it.cancelled && it.cancelled.slice(0, 4) === String(y) && it.cancelled <= now) { cut++; if (it.currency !== 'USD') saved += yearCost(it); else if (doc.usdKrw) saved += yearCost(it) * doc.usdKrw; }
        return;
      }
      occ(it, a, b).forEach(function (o) {
        if (o.date > now || !attended(it, o.orig)) return;
        var c = by[it.title] || (by[it.title] = { title: it.title, type: it.type, item: it, went: 0, lines: 0, first: o.date, last: o.date });
        c.went++; went++; if (o.date < c.first) c.first = o.date; if (o.date >= c.last) { c.last = o.date; c.item = it; }
        if (it.got[o.orig]) { c.lines++; lines.push({ date: o.date, orig: o.orig, id: it.id, title: it.title, note: it.notes[o.orig] || '', text: it.got[o.orig] }); }
      });
    });
    lines.sort(function (x, z) { return x.date < z.date ? 1 : -1; });
    return { year: +y, went: went, clubs: Object.keys(by).map(function (k) { return by[k]; }).sort(function (x, z) { return z.went - x.went || (x.title < z.title ? -1 : 1); }), lines: lines, cut: cut, saved: Math.round(saved) };
  }
  function yearCost(it) { return it.repeat === 'yearly' ? it.amount : it.amount * 12; }

  // ───────────────────────── 사람
  function whoAt(it, orig) { return it.came && it.came[orig] ? it.came[orig] : (it.with || []); }
  /* 이름마다 {name, last, next, dates[], usual, since, quiet} */
  function people(doc, now) {
    var by = {}, far = addDays(now, 400), back = addDays(now, -1500);
    doc.items.forEach(function (it) {
      if (it.kind !== 'meet') return;
      var names = {}; (it.with || []).forEach(function (n) { names[n] = 1; });
      if (it.came) Object.keys(it.came).forEach(function (d) { it.came[d].forEach(function (n) { names[n] = 1; }); });
      if (!Object.keys(names).length) return;
      occ(it, back, far).forEach(function (o) {
        var past = o.date < now;
        if (past && it.went[o.orig] === false) return;
        whoAt(it, o.orig).forEach(function (n) {
          var p = by[n] || (by[n] = { name: n, past: [], next: null, nextItem: null });
          if (past) { if (p.past.indexOf(o.date) < 0) p.past.push(o.date); }
          else if (!p.next || o.date < p.next) { p.next = o.date; p.nextItem = it; }
        });
      });
    });
    return Object.keys(by).sort(function (a, b) { return a.localeCompare(b, 'ko'); }).map(function (n) {
      var p = by[n], set = (doc.people && doc.people[n]) || {};
      p.past.sort();
      p.last = p.past.length ? p.past[p.past.length - 1] : null;
      p.since = p.last ? diffDays(p.last, now) : null;
      var gaps = [], i; for (i = 1; i < p.past.length; i++) gaps.push(diffDays(p.past[i - 1], p.past[i]));
      gaps.sort(function (a, b) { return a - b; });
      p.usual = set.every || (gaps.length >= 2 ? gaps[Math.floor(gaps.length / 2)] : null); // 세 번은 만나야 평소 간격을 안다
      p.every = set.every || null; p.mute = !!set.mute || !!set.hide; p.hide = !!set.hide;
      // 다음 약속이 없고, 평소보다 한참 지났을 때만 조용히 알린다
      p.overdue = !!(!p.mute && !doc.quiet && !p.next && p.usual && p.since !== null && p.since >= Math.max(21, Math.round(p.usual * 1.5)));
      return p;
    });
  }
  /* 되풀이 모임에서 요즘 안 보이는 사람: 남긴 기록에서 세 번 내리 빠진 사람 */

  // ───────────────────────── 구독을 쓰는가
  /* 내리 안 쓴 달 수. 마지막 답이 '썼어요'면 0 */
  function unused(it) {
    var ks = Object.keys(it.used || {}).sort().reverse(), n = 0;
    for (var i = 0; i < ks.length; i++) { if (it.used[ks[i]] === false) n++; else break; }
    return n;
  }
  function active(it, now) { return it.kind === 'sub' && !(it.cancelled && it.cancelled <= now); }

  /* 지난 달 돌아보기. 확인된 기록만 센다. */
  function recap(doc, m, now) {
    var met = {}, went = 0, cut = 0, saved = { krw: 0, usd: 0 };
    month(doc, m).forEach(function (o) {
      if (o.kind !== 'meet' || o.date >= now) return;
      var it = o.item, ok = attended(it, o.orig);
      if (!ok) return;
      went++; whoAt(it, o.orig).forEach(function (n) { met[n] = 1; });
    });
    doc.items.forEach(function (it) {
      if (it.kind === 'sub' && it.cancelled && ym(it.cancelled) === m && it.cancelled <= now) { cut++; saved[it.currency === 'USD' ? 'usd' : 'krw'] += yearCost(it); }
    });
    return { people: Object.keys(met).length, went: went, cut: cut, saved: saved };
  }

  // ───────────────────────── 붙여 넣은 글 읽기
  /* 원칙: 틀리게 넣느니 비워 두고 묻는다. 읽은 값마다 왜 그렇게 읽었는지 남긴다.
     parseAll(글, 지금) → { items:[…], skip:까닭|null }
     item = 자료 모양 + ask:[{f,q}] (물어볼 것) + notes:[{f,t,alt}] (이렇게 넣었다는 말) */
  var WD = { '일': 0, '월': 1, '화': 2, '수': 3, '목': 4, '금': 5, '토': 6 };
  var KNUM = { '한': 1, '두': 2, '세': 3, '네': 4, '다섯': 5, '여섯': 6, '일곱': 7, '여덟': 8, '아홉': 9, '열': 10, '열한': 11, '열두': 12 };
  var ORD = { '첫': 1, '둘': 2, '셋': 3, '넷': 4, '다섯': 5, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5 };
  var ENMON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  var EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}\u{25A0}-\u{25FF}\u{2190}-\u{21FF}\u{3030}\u{2022}\u{203B}\u{E0020}-\u{E007F}]/gu;
  // 사람 이름이 아닌 말(누구인지 알 수 없는 말)
  var NOT_NAME = /^(친구|친구들|가족|가족들|애들|얘들|동기|동기들|팀원|팀원들|팀|회사|사람|사람들|다들|모두|우리|너|나|저|누구|여러분|선배|후배|분들|같이|다같이|동네|학교|회원|멤버|신입|지인|사람들이|동창|동창들|동료|동료들|그|이|저희|혼자|아무|손님|고객|회원님|고객님|집|밖|안|여기|거기)$/;
  // 무엇을 하는지 알려 주는 말. 이름을 고를 때 쓴다.
  var WHAT = '무슨 모임인지 못 찾았어요. 이름을 적어 주세요.', RXQ = /[.*+?^${}()|[\]\\\/]/g;
  function gap(x) { return new Array(x.length + 1).join(' '); }
  var ACT = /(꽃꽂이|원데이\s?클래스|클래스|모임|동호회|동아리|정모|스터디|회식|송별회|환영회|송년회|신년회|망년회|집들이|결혼식|돌잔치|생일|생신|감상회|상영회|낭독회|산악회|음악회|발표회|토론회|시음회|대회|파티|등산|러닝|달리기|정기런|런$|런\s|산행|등반|라이딩|하이킹|트레킹|북토크|북콘서트|산책|수영|요가|필라테스|헬스|풋살|축구|농구|테니스|배드민턴|클라이밍|볼링|골프|전시|영화|공연|연주회|콘서트|뮤지컬|연극|여행|캠핑|워크숍|워크샵|세미나|강의|강연|수업|레슨|특강|회의|미팅|면접|상담|치과|병원|진료|검진|미용실|봉사|플리마켓|밥|저녁|점심|아침|브런치|식사|커피|카페|술|한잔|맥주|데이트|약속|북클럽|독서|낭독|글쓰기|보드게임|게임|코딩|공부|회화|수료식|OT|MT|엠티|총회|동창회|해돋이|김장|이사|소개팅|번개|벙개|발표|리허설|합주|연습|촬영|피크닉|소풍|나들이|장보기|플로깅|칠순|환갑|팔순|백일잔치|카운트다운|다이빙|서핑|탁구|배구|야구|스키|마라톤|드로잉|도예|베이킹|바둑|체스|시사회|네트워킹|밋업|해커톤|컨퍼런스|설명회|간담회|오리엔테이션|동문회|반상회|상견례|출사|버스킹|플리마켓|바자회)/;
  var STRONG = /(클래스|강좌|동호회|합주|클라이밍|풋살|워크숍|워크샵|스터디|정모|모임|회식|송별회|환영회|송년회|신년회|집들이|결혼식|돌잔치|감상회|상영회|낭독회|산악회|음악회|발표회|토론회|시음회|등산|산행|러닝|라이딩|하이킹|트레킹|북토크|북클럽|전시|영화|공연|세미나|강의|수업|회의|미팅|치과|병원|여행|봉사|독서|글쓰기|보드게임|수영|요가|해돋이|레슨|연습|플로깅|다이빙|마라톤|밋업|설명회|간담회|동문회|출사)/;
  var PLACE_END = /(아지트|역|출구|카페|식당|공원|시네마|요가원|학원|문화원|수목원|식물원|동물원|호수|숲|볼링장|탁구장|당구장|풋살장|축구장|야구장|농구장|테니스장|배드민턴장|스케이트장|스키장|썰매장|공연장|전시장|예식장|구장|회의실|합주실|연습실|강의실|세미나실|유원지|스터디룸|스터디카페|책방|서점|갤러리|홀|센터|체육관|수영장|광장|정문|후문|북문|남문|동문|서문|의문|분수대|도서관|극장|영화관|공간|라운지|호텔|교회|성당|학교|운동장|경기장|맛집|고깃집|국수집|파스타집|순환로|산책로|둘레길|사거리|삼거리|해변|해수욕장|빌딩|타워|백화점|대교|캠핑장|휴게소|베이커리|다방|비스트로|레스토랑|스튜디오|작업실|공방|코트|술집|밥집|분식집|횟집|빵집|찻집|치킨집|포차|호프|이자카야|삼겹살|곱창|국밥|주점|펍|바|집|층|호|동|룸|관|점|대극장|소극장|강당|로비|입구|주차장|정류장|터미널|공항|한강|둔치|사무실|아트홀|컨벤션)$/;
  var VENUE = /(카페|책방|서점|식당|비스트로|레스토랑|술집|와인바|바|펍|빵집|베이커리|갤러리|스튜디오|공방|다방|라운지|작업실|화실|합주실|연습실|감상실|스터디룸|만화방|주점|찻집|포차|이자카야|파스타집|고깃집|국밥집|로스터리|양조장|요가원)$/;
  // 동네 이름으로 시작하는 말은 장소로 본다 ("을지로 만선호프", "홍대 레드버튼")
  var AREA = '(?:홍대|합정|망원|연남|연희|상수|신촌|이대|성수|건대|강남|역삼|선릉|삼성동|잠실|송파|을지로|종로|광화문|안국|서촌|북촌|익선동|이태원|한남|해방촌|용산|여의도|영등포|문래|신림|사당|노원|혜화|대학로|동대문|명동|충무로|왕십리|판교|분당|수원|일산|부천|인천|부산|서면|해운대|광안리|대구|대전|광주|전주|제주|홍제|부암동|신사동|압구정|청담|가로수길|양재|교대|서초|방배|이수|구로|마포|공덕|뚝섬|서울숲|신도림|천호|강릉|속초|경주|춘천)(?:동|역|입구역|입구)?';
  // 끝의 '로'가 조사가 아니라 길 이름인 것
  var ROAD = /(순환로|산책로|대로|도로|을지로|종로|구로|퇴계로|충무로|테헤란로|대학로|가로수로|세로수로|세종로)$/;
  function dropJosa(v) { v = v.replace(/(이고요|이구요|이고|인데요|인데|이며)$/, '').replace(/(에서|에)$/, ''); return ROAD.test(v) ? v : v.replace(/(으로|로)$/, ''); }
  var PLACE_STOP = /^(모집|수집|번호|신호|보호|집결|집합|입장|행동|활동|운동|이동|감동|자동|수동|주관|상관|습관|관점|장점|단점|시점|요점|중점|초점|관|점|동|호|집|바|층|매주|격주|모임|정모|출구|역|회동|협동|공동|합동)$/;

  // "8시 반", "8시 반에"의 '반'만 30분이다. "8시 반포한강공원"처럼 다른 말이 이어지면 30분이 아니다.
  var HALF = '반(?=$|[^가-힣]|에|부터|까지|쯤|경|정도|시작|집합|집결|출발|도착|입장|오픈|모임|모여|모이|만나|보자|봐|봬|예요|입니|으로|이고|이야|이요|이라|이었|이후|이면|이나|이지|인데|이니|보다|(?:은|이|도|께|임|엔|로|요|전|즈음|정각|만|의)(?![가-힣]))';
  // 바뀌었다는 말
  var MOVED = '(?:장소를?\\s?|시간을?\\s?|날짜를?\\s?|일정을?\\s?|급히\\s?|하루\\s?|부득이\\s?|부득이하게\\s?)?(?:변경|바뀌|바뀝|바뀐|바뀜|바꿨|바꿉|바꿔|바꾸|바꿈|옮|이동(?:합|했|해)|조정|미뤄|미뤘|미룹|미룸|미루|당겨|당깁|당겼|당기|당길|늦춰|늦췄|늦춥|늦출|미룰|바꿀|밀렸|밀려|연기)';
  var D_SRC = '(?:(?:20\\d{2}\\s?[년.\\/-]\\s?)?\\d{1,2}\\s?(?:월\\s?|[\\/.])\\d{1,2}(?:\\s?일)?(?!\\d|\\s?(?:시|원|명|층|만))|(?:이번|다음|담)\\s?주\\s?[월화수목금토일](?:요일|욜)|\\d{1,2}\\s?일(?![가-힣]*(?:간|차))|[월화수목금토일]요일|오늘|내일|모레)(?:\\s?\\(\\s?[월화수목금토일](?:요일)?\\s?\\)|\\s[월화수목금토일]요일)?';
  var T_SRC = '(?:(?:오전|오후|저녁|아침|낮|밤|새벽|점심)\\s?)?(?:\\d{1,2}|열한|열두|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\\s?(?:시(?!\\s?간|작|즌)(?:\\s?\\d{1,2}\\s?분|\\s?' + HALF + ')?|:\\d{2})'; // '시즌 3 시작'은 세 시가 아니다

  function parseWon(s) { // '3만 5천원' '1.5만원' '15,000원' '2만' → 숫자. 못 읽으면 null
    s = s.replace(/[\s,]/g, '');
    var m = /^(\d+(?:\.\d+)?)만(?:(\d+)천)?(\d{1,4})?원?$/.exec(s);
    if (m) return Math.round(+m[1] * 10000) + (m[2] ? +m[2] * 1000 : 0) + (m[3] ? +m[3] : 0);
    m = /^(\d+)천(\d{1,3})?원?$/.exec(s); if (m) return +m[1] * 1000 + (m[2] ? +m[2] : 0);
    m = /^(\d+)원$/.exec(s); if (m) return +m[1];
    return null;
  }
  var WON_RE = '(?:\\d+(?:\\.\\d+)?\\s*만\\s*(?:\\d+\\s*천)?\\s*(?:\\d{1,4})?\\s*원?|\\d+\\s*천\\s*(?:\\d{1,3})?\\s*원?|\\d{1,3}(?:,\\d{3})+\\s*원|\\d+\\s*원)';

  // 대화방 줄 머리: "2026년 12월 5일 오후 3:12, 지수 :", "[지수] [오후 3:12]", "오전 11:20 지수:"
  var CHAT = /^(?:20\d\d(?:년|\.)\s?\d{1,2}(?:월|\.)\s?\d{1,2}(?:일|\.)\s)?(?:오전|오후)\s\d{1,2}:\d{2},\s[^:\n]{1,20}\s:|^\s*\[[^\]\n]+\]\s*\[(?:오전|오후)\s\d{1,2}:\d{2}\]/, CHAT2 = /^\s*(?:오전|오후)\s\d{1,2}:\d{2}\s([^:\d\n]{1,14}?)\s?:/;
  function chatHead(L, T) { // 이름만 붙은 꼴은 시간표와 닮아서, 두 줄 넘게 이어지고 활동 이름이 아닐 때만 대화로 본다
    var m = CHAT.exec(L); if (m) return m; m = CHAT2.exec(L);
    return m && !ACT.test(m[1]) && T.split('\n').filter(function (x) { return CHAT2.test(x); }).length > 1 ? m : null;
  }
  // 돈을 내거나 신청, 회신, 제출하는 말. 이런 말과 한 토막에 있는 "~까지"는 마감이지 모임이 끝나는 날이 아니다
  var DUE = /신청|접수|모집|등록|회비|참가비|수강료|입금|송금|이체|납부|결제|보내|(?:^|\s)내\s?(?:주|세요|셔야|야|면)|회신|답장|제출|투표|알려|댓글|참석\s?(?:여부|확인)|마감|읽|완독|독후감|과제|올려/;
  function clauseAt(L, a, b) { var i = Math.max.apply(null, [',', '.', '!', '?', '·'].map(function (q) { for (var k = a - 1; k >= 0; k--) if (L.charAt(k) === q && !(/\d/.test(L.charAt(k - 1)) && /\d/.test(L.charAt(k + 1)))) return k; return -1; })) + 1, z = L.slice(b).search(/[,!?·]|\.(?!\d)/); return L.slice(i, z < 0 ? L.length : b + z); }
  /* Claude의 답이나 저장한 파일처럼 생긴 글. 공지로 읽지 않는다 */
  function jsonish(t) { t = String(t || ''); return /^\s*(?:```|\{\s*["}]|\[\s*[\]{])/.test(t) || /"[A-Za-z]\w*"\s*:\s*(?:["[{\d-]|null|true|false)/.test(t); }
  function normalize(t) {
    t = String(t || '').replace(/\r\n?/g, '\n').replace(/[\u00A0\u3000\u200B\u2060\uFEFF]/g, ' ');
    t = t.replace(/[\u2460-\u2473]\s*/g, function (c) { return (c.charCodeAt(0) - 0x245F) + '. '; }); // ① → 1.
    t = t.replace(/[ㄱ-ㅎㅏ-ㅣ]{2,}/g, ' '); // ㅋㅋ, ㅠㅠ
    try { t = t.normalize('NFKC'); } catch (e) {}
    t = t.replace(/(^|[\n ])(1[0-2]|0?[1-9])\.([0-3]?\d) ?([월화수목금토일])(?=\s|$|요일)(?:요일)?/g, '$1$2/$3($4)'); // 1.15 금
    t = t.split('\n').map(function (l) { return CHAT2.test(l) && chatHead(l, t) ? l.replace(CHAT2, '') : l; }).join('\n');
    t = t.replace(/[〜～∼]/g, '~').replace(/[–—―]/g, '-').replace(/[‘’`´]/g, "'").replace(/[“”]/g, '"');
    // "(전) … (후) …"나 "전: … / 후: …"로 적은 변경 공지는 이름표를 풀어 적어 바뀌기 전 것을 읽지 않게 한다
    var ba = /(^|\n)([^가-힣A-Za-z0-9\n]*)(전|후)\s?([)\]:>|])/g, bi = /[(\[<]\s?(전|후)\s?[)\]>]\s*[:：]?/g, both = function (re) { var g = t.match(re) || []; return g.some(function (x) { return /전/.test(x); }) && g.some(function (x) { return /후/.test(x); }); };
    if (both(bi)) t = t.replace(bi, function (x, w) { return '\n변경 ' + w + ': '; }); else if (both(ba)) t = t.replace(ba, '$1변경 $3: ');
    t = t.replace(/(^|\s)해가?\s?바뀌(?:고|면|어서)(?=\s)/g, '$1새해'); // 일정이 바뀐 것이 아니다
    t = t.replace(/\d+\s?\/\s?(\d+)\s?(?=명)/g, '$1'); // "6/10명 참여 중"은 6월 10일이 아니다
    // 그림 글자가 이름표 노릇을 할 때는 말로 바꿔 둔다
    t = t.replace(/(^|\n)\s*[\u{1F5D3}\u{1F4C5}\u{1F4C6}]\uFE0F?\s*(?![^\n]*[:：])(?=[^\n]*(?:\d\s?일|\d\s?[\/.]\s?\d|요일|오늘|내일|주말))/gu, '$1날짜: ')
      .replace(/(^|\n)\s*[\u{23F0}\u{1F550}-\u{1F567}\u{231A}\u{23F1}]\uFE0F?\s*(?![^\n]*[:：])/gu, '$1시간: ')
      .replace(/(^|\n)\s*[\u{1F4CD}\u{1F3E0}\u{1F5FA}\u{1F4CC}]\uFE0F?\s*(?![^\n]*[:：])/gu, '$1장소: ')
      .replace(/(^|\n)\s*[\u{1F4B0}\u{1F4B8}\u{1F4B5}\u{1F4B3}]\uFE0F?\s*(?![^\n]*[:：])/gu, '$1회비: ');
    t = t.replace(/[\u2192\u21D2\u27A1\u279C\u2794]\uFE0F?/g, '->');
    t = t.replace(/(\d{4})\.\s+(\d{1,2})\.\s+(\d{1,2})/g, '$1.$2.$3').replace(/(^|[^\d.])(\d{1,2})\.\s+(\d{1,2})(?=\s*(\(|일|부터|까지|~))/g, '$1$2.$3');
    t = t.replace(/(^|\n)([^가-힣A-Za-z0-9\n]*)때\s*[:：]\s*/g, '$1$2일시: ').replace(/(^|\n)([^가-힣A-Za-z0-9\n]*)곳\s*[:：]\s*/g, '$1$2장소: ');
    // '장 소 :', '일 시 :'처럼 띄어 쓴 이름표, 👉 손가락도 화살표로
    t = t.replace(/(^|\n)([^가-힣\n]*)(일|장|회|시)\s+(시|소|비|간)\s*(?=[:：])/g, '$1$2$3$4').replace(/\u{1F449}/gu, '->');
    t = t.replace(new RegExp('(니다|[어아해세예에네까게]요|[^\\s]다)[ \\t]*(?:' + EMOJI.source + ')+[ \\t]*(?=[가-힣A-Za-z0-9])', 'gu'), '$1. '); // "쉽니다❄️ 다음 모임은": 그림 글자가 마침표 노릇을 한다
    t = t.replace(EMOJI, ' ');
    // 만오천원 → 15,000원
    t = t.replace(/(^|[^가-힣\d])(?:([일이삼사오육칠팔구]?)(만))?\s?(?:([일이삼사오육칠팔구]?)(천))?\s?원(?=$|[^가-힣]|이|은|을|입|정|씩|만|으|에)/g, function (all, pre, a, man, b, chun) {
      if (!man && !chun) return all;
      var N = '일이삼사오육칠팔구', v = (man ? (a ? N.indexOf(a) + 1 : 1) * 10000 : 0) + (chun ? (b ? N.indexOf(b) + 1 : 1) * 1000 : 0);
      return pre + v.toLocaleString('en-US') + '원';
    });
    t = t.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim();
    // "토요일(12/26)"은 "12/26(토)"와 같은 말이다
    t = t.replace(/(?:(?:이번|다음|담|이번달)\s?주?\s?)?([월화수목금토일])요일\s?\(\s?(\d{1,2})\s?(?:[\/.]|월\s?)\s?(\d{1,2})\s?일?\s?\)/g, '$2/$3($1)');
    t = attendance(t);
    // "장소 해방촌 카페"처럼 쌍점 없이 적은 이름표가 두 줄 넘게 있으면 쌍점을 붙인다
    var LB = /^([^가-힣A-Za-z0-9\n]*)(일시|날짜|시간|장소|곳|회비|참가비|준비물) (?=\S)/, lbs = t.split('\n');
    if (lbs.filter(function (x) { return LB.test(x) && !/[:：]\s/.test(x.slice(0, 12)); }).length >= 2) t = lbs.map(function (x) { return /[:：]\s/.test(x.slice(0, 12)) ? x : x.replace(LB, '$1$2: ').replace(/^([^가-힣]*)곳: /, '$1장소: '); }).join('\n');
    // "유튜브 14,900"처럼 원을 빼고 적은 구독료
    t = t.replace(new RegExp('((?:' + KNOWN_SUB.source + ')[가-힣A-Za-z ]{0,8}[ :])(\\d{1,3},\\d{3})(?![\\d,]|\\s?(?:원|달러|명|점))', 'gi'), '$1$2원');
    // 그런 줄이 있는 목록이면 다른 줄의 "헬스장 55,000 (1일)"도 금액이다
    var BARE = /(^|[^\d,.$₩])(\d{1,3},\d{3})(?=\s*(?:$|[(\/·]|매|월|\d{1,2}\s?일))/, KS = new RegExp(KNOWN_SUB.source + '[^\\n]*\\d,?\\d{3}\\s?원', 'i');
    if (KS.test(t) && t.indexOf('\n') > 0 && !/발신\]|누적|승인/.test(t)) t = t.split('\n').map(function (x) { return /\d\s?(?:원|달러|명|점|보|p)(?![가-힣])|[$₩]/i.test(x) ? x : x.replace(BARE, '$1$2원'); }).join('\n');
    // "12/29 저녁 8시 강남, 1/5는 같은 시간 잠실": 앞에 적힌 시간을 그대로 옮겨 적고 줄을 나눈다. 앞 시간이 하나일 때만
    t = t.replace(/^([^\n]*?((?:오전|오후|저녁|밤|아침|낮)?\s?\d{1,2}(?:시(?:\s?(?:반|\d{1,2}분))?|:\d{2}))[^\n]*?)(?:\s*[,.]\s*|\n)(\d{1,2}\s?(?:\/|월\s?)\s?\d{1,2}일?\s?(?:\([월화수목금토일]\))?)\s?(?:은|는|에는|엔)?\s?같은\s?시간(?:에)?(?=\s+[가-힣A-Za-z])/m, function (all, a, tm, d) { return (a.match(/\d{1,2}(?:시|:\d{2})/g) || []).length === 1 ? a + '\n' + d + ' ' + tm.trim() : all; });
    return t;
  }
  /* 갈지 말지 묻는 참석 투표는 날짜를 정하는 투표가 아니다 */
  function attendance(t) {
    if (!/투표/.test(t) || /후보|날짜\s?(투표|조사|정)|(되는|가능한|좋은|편한|괜찮은)\s?(날|요일|시간)|언제|골라|중에|둘\s?중|셋\s?중|일\s?중\s|시\s?중\s|\)\s?중\s/.test(t)) return t;
    return t.replace(/[^\n.!?]*투표[^\n.!?]*/g, function (x) {
      return /참석|참여|참가|참불|불참|출석|인원|(갈|가실|올|오실|오는|가는|못\s?오는)\s?(사람|분|멤버|회원)/.test(x) && (x.match(new RegExp(D_SRC, 'g')) || []).length < 2 ? x.replace(/투표/g, '체크') : x;
    });
  }
  function blank(s, a, b) { return s.slice(0, a) + new Array(b - a + 1).join(' ') + s.slice(b); }
  function hasBatchim(ch) { var c = ch.charCodeAt(0) - 0xAC00; return c >= 0 && c <= 11171 && c % 28 !== 0; }

  /* 날짜로 보이는 곳을 모두 찾는다. 찾은 자리는 work에서 빈칸으로 바꾼다. */
  function scanDates(S, now, mode) {
    var out = [], y0 = +now.slice(0, 4), t = S.work;
    function take(m, o) { o.s = m.index; o.e = m.index + m[0].length; o.raw = m[0]; out.push(o); t = blank(t, o.s, o.e); }
    function each(re, fn) { var m, snap = t; re.lastIndex = 0; while ((m = re.exec(snap))) { if (/^ +$/.test(t.slice(m.index, m.index + m[0].length))) continue; if (t.slice(m.index, m.index + m[0].length) !== m[0]) continue; fn(m); } }
    function prev(i) { return i > 0 ? t.charAt(i - 1) : ''; }
    function wdOf(m, from) { for (var i = from; i < m.length; i++) if (m[i]) return WD[m[i]]; return null; }
    var WDTAIL = '(?:\\s*\\(\\s*([월화수목금토일])(?:요일)?\\s*\\)|\\s*([월화수목금토일])(?:요일|욜)|\\s+([월화수목금토일])(?=[\\s,)~]|$))?';
    function resolve(y, mo, d, wd) { // 해가 없는 날짜의 해를 정한다
      var o = { wd: wd };
      if (mo < 1 || mo > 12 || d < 1 || d > 31) { o.date = null; o.invalid = true; return o; }
      if (y) { if (d > dim(y, mo)) { o.date = null; o.invalid = true; } else o.date = iso(y, mo, d); }
      else {
        var c = [y0 - 1, y0, y0 + 1].filter(function (yy) { return d <= dim(yy, mo); }).map(function (yy) { return iso(yy, mo, d); });
        if (!c.length) { o.date = null; o.invalid = true; return o; }
        var pick;
        if (mode === 'past') pick = c.filter(function (x) { return x <= addDays(now, 1); }).pop();
        else pick = c.filter(function (x) { return x >= addDays(now, -45); })[0];
        if (wd !== null && wd !== undefined && pick && dow(pick) !== wd) { // 요일로 해를 다시 고른다
          var alt = c.filter(function (x) { return dow(x) === wd && Math.abs(diffDays(now, x)) < 330; })[0];
          if (alt && mode !== 'past' && alt >= addDays(now, -45)) pick = alt;
        }
        o.date = pick || c[c.length - 1]; o.noYear = true;
      }
      if (o.date && wd !== null && wd !== undefined && dow(o.date) !== wd) o.wdBad = true;
      return o;
    }
    // 2027년 1월 16일 · 2027.1.16 · 2027-01-16
    each(new RegExp('(\\d{4})\\s*(?:년|[.\\-/])\\s*(\\d{1,2})\\s*(?:월|[.\\-/])\\s*(\\d{1,2})\\s*일?\\.?' + WDTAIL, 'g'), function (m) {
      if (/[\d\-]/.test(prev(m.index))) return;
      var y = +m[1]; if (y < 2000 || y > 2100) return;
      take(m, Object.assign({ type: 'abs' }, resolve(y, +m[2], +m[3], wdOf(m, 4))));
    });
    // January 3, 2027
    each(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?/gi, function (m) {
      take(m, Object.assign({ type: 'abs' }, resolve(m[3] ? +m[3] : 0, ENMON[m[1].toLowerCase()], +m[2], null)));
    });
    // 2027년 5월 (날이 없음)
    each(/(\d{4})\s*년\s*(\d{1,2})\s*월(?!\s*\d)/g, function (m) { take(m, { type: 'ym', date: null, month: +m[2], year: +m[1] }); });
    // 1월 둘째 주 토요일 · 다음 달 첫째 주 금요일
    each(/(?:(\d{1,2})\s*월|(이번\s?달|다음\s?달|담달))\s*(첫|둘|셋|넷|다섯|[1-5])\s*(?:번)?째?\s*주\s*([월화수목금토일])(?:요일|욜)?/g, function (m) {
      if (/매$|매\s$/.test(t.slice(Math.max(0, m.index - 2), m.index))) return;
      var mo, y = y0, n = ORD[m[3]], cur = +now.slice(5, 7);
      if (m[1]) { mo = +m[1]; if (mo < cur) y++; } else if (/이번/.test(m[2])) mo = cur; else { mo = cur + 1; if (mo > 12) { mo = 1; y++; } }
      if (mo < 1 || mo > 12) return;
      var d = nthOf(y, mo, WD[m[4]], n);
      take(m, { type: 'abs', date: d, invalid: !d });
    });
    // 1월 16일
    each(new RegExp('(\\d{1,2})\\s*월\\s*(\\d{1,2})\\s*일' + WDTAIL, 'g'), function (m) {
      if (/\d/.test(prev(m.index))) return;
      take(m, Object.assign({ type: 'abs' }, resolve(0, +m[1], +m[2], wdOf(m, 3))));
    });
    // 1/16 · 1/16(토)
    each(new RegExp('(\\d{1,2})\\s?/\\s?(\\d{1,2})(?![\\d/])' + WDTAIL, 'g'), function (m) {
      if (/[\d/.]/.test(prev(m.index))) return;
      var a = +m[1], b = +m[2]; if (a < 1 || a > 12 || b < 1 || b > 31) return;
      take(m, Object.assign({ type: 'abs' }, resolve(0, a, b, wdOf(m, 3))));
    });
    // 1.9 토요일 (요일이 붙었을 때만) · 12-29 10:00 (바로 뒤에 시간이 있을 때만)
    each(/(\d{1,2})\.(\d{1,2})\.?(?:\s*\(\s*([월화수목금토일])(?:요일)?\s*\)|\s*([월화수목금토일])(?:요일|욜))/g, function (m) {
      if (/[\d.]/.test(prev(m.index))) return;
      var a = +m[1], b = +m[2]; if (a < 1 || a > 12 || b < 1 || b > 31) return;
      take(m, Object.assign({ type: 'abs' }, resolve(0, a, b, wdOf(m, 3))));
    });
    each(/(\d{1,2})-(\d{1,2})(?=\s+\d{1,2}:\d{2})/g, function (m) {
      if (/[\d\-]/.test(prev(m.index))) return;
      var a = +m[1], b = +m[2]; if (a < 1 || a > 12 || b < 1 || b > 31) return;
      take(m, Object.assign({ type: 'abs' }, resolve(0, a, b, null)));
    });
    // 다음 달 3일 · 이번 달 28일
    each(/(이번\s?달|다음\s?달|담달)\s*(\d{1,2})\s*일/g, function (m) {
      var mo = +now.slice(5, 7), y = y0; if (!/이번/.test(m[1])) { mo++; if (mo > 12) { mo = 1; y++; } }
      take(m, Object.assign({ type: 'abs' }, resolve(y, mo, +m[2], null)));
    });
    // 오늘 내일 모레
    each(/(내일\s?모레|낼\s?모레|오늘|내일|낼(?=[\s,]|$)|모레|글피)/g, function (m) {
      if (/[가-힣]/.test(prev(m.index)) && !/[은는도]/.test(prev(m.index))) return;
      var w = m[1].replace(/\s/g, ''), n = w === '오늘' ? 0 : (w === '내일' || w === '낼') ? 1 : w === '글피' ? 3 : 2;
      take(m, { type: 'rel', date: addDays(now, n) });
    });
    // 이번 주 토요일 · 다음 주 수욜 · 담주 수
    each(/(이번|요번|금|다담|다음|담|다다음)\s?주\s*(?:(?:에|의)\s*)?([월화수목금토일])(?:요일|욜)/g, function (m) {
      var k = /다다음|다담/.test(m[1]) ? 2 : /다음|담/.test(m[1]) ? 1 : 0;
      var mon = addDays(now, -((dow(now) + 6) % 7));
      take(m, { type: 'rel', date: addDays(mon, k * 7 + ((WD[m[2]] + 6) % 7)) });
    });
    // 크리스마스 · 새해 첫날
    each(/(크리스마스|성탄절|새해\s?첫\s?날|신정)/g, function (m) {
      var x = /크리|성탄/.test(m[1]) ? iso(y0, 12, 25) : iso(y0 + 1, 1, 1);
      if (x < now) x = iso(+x.slice(0, 4) + 1, +x.slice(5, 7), +x.slice(8));
      take(m, { type: 'abs', date: x });
    });
    S.work = t;
    return out;
  }

  /* 되풀이: 매주 화/목 · 격주 일요일 · 매월 둘째, 넷째 주 목요일 · 매달 마지막 주 금요일 · 매월 21일 */
  function scanRepeats(S) {
    var out = [], t = S.work, m, re;
    function take(o) { out.push(o); t = blank(t, o.s, o.e); }
    re = /매(?:월|달)\s*((?:(?:(?:첫|둘|셋|넷|다섯)\s*(?:번)?째?|[1-5]\s*(?:번)?째)\s*(?:주)?\s*(?:[,/·&]|와|과|랑)?\s*)+|마지막\s*)주?\s*([월화수목금토일])(?:요일|욜|(?![가-힣]))/g;
    while ((m = re.exec(S.work))) {
      var nths = [], mm, r2 = /(첫|둘|셋|넷|다섯|[1-5])/g; if (!/째|주/.test(m[0]) && !/(?:첫|마지막)\s*[월화수목금토일](?:요일|욜)/.test(m[0])) continue;
      if (/마지막/.test(m[1])) nths = [-1]; else while ((mm = r2.exec(m[1]))) nths.push(ORD[mm[1]]);
      take({ s: m.index, e: m.index + m[0].length, kind: 'nth', nths: nths, wds: [WD[m[2]]] });
    }
    // "셋째 주 토요일마다": 매월이라는 말이 없어도 몇째 주인지와 '마다'가 있으면 달마다 모인다
    re = /(^|[^가-힣\d])(첫|둘|셋|넷|[1-4]|마지막)\s?(?:번째|째)?\s*(?:주\s*)?([월화수목금토일])(?:요일|욜)\s?마다/g;
    while ((m = re.exec(t))) take({ s: m.index + m[1].length, e: m.index + m[0].length, kind: 'nth', nths: [m[2] === '마지막' ? -1 : ORD[m[2]]], wds: [WD[m[3]]] });
    re = /(?:격주|2주에\s?(?:한|1)\s?번|2주마다|이주마다|두\s?주에\s?한\s?번)\s*(?:씩\s*)?(?:([월화수목금토일])(?:요일|욜|(?![가-힣])))?/g;
    while ((m = re.exec(t))) take({ s: m.index, e: m.index + m[0].length, kind: 'biweekly', wds: m[1] ? [WD[m[1]]] : [] });
    re = /매주\s*((?:[월화수목금토일](?:요일|욜|(?![가-힣]))\s*(?:[,/·&]|와|과|랑)?\s*)*)/g;
    while ((m = re.exec(t))) { var wds = []; (m[1].replace(/요일|욜/g, ' ').match(/[월화수목금토일]/g) || []).forEach(function (c) { if (wds.indexOf(WD[c]) < 0) wds.push(WD[c]); }); take({ s: m.index, e: m.index + m[0].length, kind: 'weekly', wds: wds }); }
    // "월요일마다", "화·목요일마다". 지난 일 이야기("화요일마다 병원 다니느라")는 아래 dateRole이 거른다
    re = /((?:[월화수목금토일](?:요일|욜)?\s?[,/·&]\s?)*[월화수목금토일])(?:요일|욜)\s?마다(?![^\n.!?]{0,24}(?:느라|았|었|였|했|갔|왔))/g;
    while ((m = re.exec(t))) { if (/[가-힣]/.test(t.charAt(m.index - 1))) continue; var w2 = []; (m[1].replace(/요일|욜/g, '').match(/[월화수목금토일]/g) || []).forEach(function (c) { if (w2.indexOf(WD[c]) < 0) w2.push(WD[c]); }); take({ s: m.index, e: m.index + m[0].length, kind: 'weekly', wds: w2 }); }
    re = /(?:매(?:월|달)|달마다|다달이)\s*(?:(\d{1,2})\s*일|(말일|말))/g;
    while ((m = re.exec(t))) take({ s: m.index, e: m.index + m[0].length, kind: 'mdate', day: m[1] ? +m[1] : 31 });
    S.work = t;
    return out;
  }

  /* 요일만 있는 날짜, 날만 있는 날짜 (다른 것을 다 찾은 뒤에) */
  function scanLoose(S, now, dates) {
    var t = S.work, m, re, out = [];
    function take(o) { out.push(o); t = blank(t, o.s, o.e); }
    // 28일 (앞에 나온 달을 따른다)
    re = /(\d{1,2})\s*일(?!\s*(?:간|동안|전|후|뒤|째|차|마다|이내|치|정|\s*\d|[가-힣]*권))/g;
    while ((m = re.exec(S.work))) {
      if (/[\d.,박]/.test(S.work.charAt(m.index - 1)) || /^ +$/.test(t.slice(m.index, m.index + m[0].length))) continue;
      var d = +m[1]; if (d < 1 || d > 31) continue;
      var ctx = null; dates.concat(S.months).forEach(function (x) { if (x.s < m.index && (!ctx || x.s > ctx.s)) ctx = x; });
      var y = +now.slice(0, 4), mo = +now.slice(5, 7), guess = false;
      if (ctx && ctx.date) { y = +ctx.date.slice(0, 4); mo = +ctx.date.slice(5, 7); }
      else if (ctx && ctx.month) { mo = ctx.month; if (mo < +now.slice(5, 7)) y++; }
      else if (d < +now.slice(8, 10)) { mo++; if (mo > 12) { mo = 1; y++; } guess = true; }
      take({ s: m.index, e: m.index + m[0].length, raw: m[0], type: 'day', date: d <= dim(y, mo) ? iso(y, mo, d) : null, invalid: d > dim(y, mo), guess: guess });
    }
    // 토요일 · 수욜
    re = /([월화수목금토일])(?:요일|욜)/g;
    while ((m = re.exec(t))) {
      var n = (WD[m[1]] - dow(now) + 7) % 7, same = n === 0; if (same) n = 7;
      take({ s: m.index, e: m.index + m[0].length, raw: m[0], type: 'wd', date: addDays(now, n), sameDay: same });
    }
    // 다음 주에(요일 없음), 주말, 다음 달쯤: 날짜를 정할 수 없다는 표시만 남긴다
    re = /(이번|다담|다음|담|다다음)\s?(주|달)(?!\s*\d)|주말|조만간|언제\s?한\s?번|나중에/g;
    while ((m = re.exec(t))) out.push({ s: m.index, e: m.index + m[0].length, raw: m[0], type: 'vague', date: null });
    S.work = t;
    return out;
  }

  /* 시간으로 보이는 곳 */
  function scanTimes(S) {
    var out = [], t = S.work, m, re;
    function mer(w) { if (!w) return null; w = w.toLowerCase(); return /오전|아침|새벽|am/.test(w) ? 'am' : /오후|저녁|pm/.test(w) ? 'pm' : /밤/.test(w) ? 'night' : /낮|점심/.test(w) ? 'noon' : null; }
    function take(m, h, mi, w, lead0) { var lead = m[0].search(/\S/), full = m[0]; m = { index: m.index + lead, 0: full.trim() }; out.push({ s: m.index, e: m.index + m[0].length, raw: m[0], h: h, m: mi, mer: mer(w), word: w || '', lead0: !!lead0 }); t = blank(t, m.index, m.index + m[0].length); }
    re = /(오전|오후|저녁|밤|아침|낮|새벽|점심|AM|PM|am|pm)?\s*(\d{1,2}):(\d{2})(?![\d:])\s*(AM|PM|am|pm)?/g;
    while ((m = re.exec(S.work))) { if (/[\d:]/.test(S.work.charAt(m.index + m[0].search(/\S/) - 1) || '') && !m[1]) continue; if (+m[2] > 24 || +m[3] > 59) continue; take(m, +m[2], +m[3], m[1] || m[4], m[2].length === 2 && m[2].charAt(0) === '0'); }
    re = new RegExp('(오전|오후|저녁|밤|아침|낮|새벽|점심|AM|PM|am|pm)?\\s*(?:(\\d{1,2})|(열한|열두|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열))\\s*시(?!\\s?간|작|즌|[가-힣]*적)\\s*(?:(' + HALF + ')|(\\d{1,2})\\s*분)?', 'g');
    while ((m = re.exec(t))) {
      var before = t.charAt(m.index + m[0].search(/\S/) - 1) || '';
      if (m[2] && /[\d.]/.test(before) && !m[1]) continue;
      if (m[3] && /[가-힣]/.test(before) && !m[1]) continue;
      var h = m[2] ? +m[2] : KNUM[m[3]]; if (h > 24) { t = blank(t, m.index, m.index + m[0].length); continue; }
      take(m, h, m[4] ? 30 : m[5] ? +m[5] : 0, m[1]);
    }
    re = /\b(\d{1,2})\s?(am|pm|AM|PM)\b/g;
    while ((m = re.exec(t))) take(m, +m[1], 0, m[2]);
    re = /(정오|자정)/g;
    while ((m = re.exec(t))) { out.push({ s: m.index, e: m.index + m[0].length, raw: m[0], h: m[1] === '정오' ? 12 : 0, m: 0, mer: 'exact', word: m[1] }); t = blank(t, m.index, m.index + 2); }
    t = t.replace(/(오전|오후|저녁|밤|아침|낮|새벽|점심)(에|엔|에는)(?=\s|$)/g, gap); // '저녁에'는 때를 말한 것
    out.sort(function (a, b) { return a.s - b.s; });
    // 오전 오후를 정한다
    out.forEach(function (x) {
      var h = x.h; x.sure = true;
      if (x.mer === 'exact') { x.hh = h; return; }
      if (h > 12 || x.lead0 || (h === 0)) { x.hh = h % 24; return; }
      if (x.mer === 'am') x.hh = h === 12 ? 0 : h;
      else if (x.mer === 'pm') x.hh = h === 12 ? 12 : h + 12;
      else if (x.mer === 'night') x.hh = h === 12 ? 0 : h <= 4 ? h : h + 12;
      else if (x.mer === 'noon') x.hh = h <= 5 ? h + 12 : h;
      else { x.sure = false; x.hh = null; }
    });
    // 2시~4시처럼 이어진 시간
    for (var i = 0; i + 1 < out.length; i++) {
      var a = out[i], b = out[i + 1], gap = S.work.slice(a.e, b.s).replace(/ /g, '');
      if (/^(~|-|부터|에서|to)$/i.test(gap)) { a.end = b; b.isEnd = true; if (!b.sure && a.sure && a.hh !== null) { b.hh = b.h + (a.hh >= 12 && b.h < 12 ? 12 : 0); if (b.hh * 60 + b.m <= a.hh * 60 + a.m && b.hh < 12) b.hh += 12; b.sure = true; b.borrow = true; } }
    }
    S.work = t;
    return out;
  }

  function lineOf(S, i) { var a = S.text.lastIndexOf('\n', i - 1) + 1, b = S.text.indexOf('\n', i); if (b < 0) b = S.text.length; return { a: a, b: b, text: S.text.slice(a, b) }; }
  function labelOf(line) { var m = /^[^가-힣A-Za-z0-9]*([가-힣A-Za-z][가-힣A-Za-z ]{0,11}?)\s*[:：]/.exec(line); return m ? m[1].replace(/\s/g, '') : ''; }
  function sentenceOf(S, i) { // 그 자리가 든 문장
    var a = i, b = i, t = S.text;
    while (a > 0 && !/[.?!\n]/.test(t.charAt(a - 1))) a--;
    while (b < t.length && !/[?!\n]/.test(t.charAt(b)) && !(t.charAt(b) === '.' && !/\d/.test(t.charAt(b + 1) || ''))) b++;
    return { a: a, b: b };
  }

  // "9시까지 왕십리역으로 오세요"의 까지는 마감이 아니라 모이는 때다
  function gather(after) { return /^[^\n.!?]{0,16}까지\s*[^\n.!?]{0,24}(?:으로|로|에)\s?(?:[!~.]|$|와\s?주|오세요|오시|와요|모여|모이|모입|집합|집결)/.test(after) && !/신청|접수|투표|입금|제출|회신|댓글|마감/.test(after); }
  function dateRole(S, d) {
    var L = lineOf(S, d.s), before = L.text.slice(0, d.s - L.a), after = L.text.slice(d.e - L.a), lab = labelOf(L.text);
    if (/작성|공지일|등록|게시/.test(lab)) return 'skip';
    if (/^\s*(은|는|엔|에는|마다)?\s*(휴관|휴무|휴진|휴일|휴강|쉬어|쉽니다|쉼|제외|정기\s?휴)/.test(L.text.slice(d.e - L.a))) return 'skip';
    if (/(지난|저번|어제|그저께|지난번)\s*$/.test(before) || /^\s*(에\s*)?(모임|정모)?\s*(사진|후기)/.test(after)) return 'past';
    if (/과제|준비|숙제|미션|읽/.test(lab) && /까지/.test(after)) return 'prep';
    if (/신청|모집|접수|마감|투표|입금|회신|기한|환불|RSVP|apply/i.test(lab)) return 'deadline';
    var rangeEnd = /([\d일)]\s*(~|-)|부터)\s*$/.test(before) && !/^[^가-힣A-Za-z0-9]*$/.test(before); // 줄 머리의 '-'는 글머리표
    if (!rangeEnd && gather(after.replace(/^\s*\([^)]*\)/, ''))) return 'plain';
    if (/^\s*(자정|밤|오전|오후|저녁|아침|낮)?\s*(\d{1,2}\s*시)?\s*(\d{1,2}\s*분|반)?\s*(전|이전)?\s*까지/.test(after) && !rangeEnd) return 'deadline';
    // "화요일마다 병원 다니느라 바빴소": 지난 일 이야기
    if (/^\s*마다[^\n.!?]{0,24}(느라|았|었|였|했|갔|왔)/.test(after)) return 'past';
    if (/^.{0,14}까지.{0,14}(신청|투표|입금|회신|댓글|제출|올리|알려|연락|참석\s?여부|눌러|답)/.test(after)) return 'deadline';
    if (/(신청|접수|모집)\s*$/.test(before) && !labelOf(L.text) && new RegExp('^\\s*(\\([^)]{1,4}\\))?\\s*' + T_SRC).test(after) && !/마감|까지/.test(after)) return 'plain'; // "클래스 신청 1/16 오후 2시"
    if (/^\s*(에\s*)?(마감|접수\s?마감|신청\s?마감)/.test(after) || /(마감|신청|접수|모집)\s*(은|는|일|기간)?\s*[:：]?\s*$/.test(before)) return 'deadline';
    if (rangeEnd) return 'rangeEnd';
    if (/일시|날짜|일자|언제|일정|모임일|when|date/i.test(lab)) return 'event';
    if (/(첫\s?모임|다음\s?모임|다음\s?정모|다음\s?번|개강|첫\s?수업)\s*(은|는|이|:|：)?\s*$/.test(before)) return 'first';
    if (/^\s*부터/.test(after)) return 'from';
    if (/^\s*(\([^)\n]{1,5}\))?\s?(에|날|부로)?\s?(개강|개시|시작|스타트|첫\s?(모임|수업|시간|날))/.test(after)) return 'first';
    if (/^\s*(\([^)\n]{1,5}\))?\s?(~|-)\s?\d{1,2}\s?(월|일|[\/.]\s?\d)/.test(after) && /매주|격주|마다|매달|매월/.test(S.text)) return 'from'; // "1/5 ~ 2/23, 매주 화요일"의 앞 날
    return 'plain';
  }
  function timeRole(S, x) {
    if (x.isEnd) return 'end';
    var L = lineOf(S, x.s), before = L.text.slice(0, x.s - L.a), after = L.text.slice(x.e - L.a);
    if (/^\s*(쯤|경)?\s*말고/.test(after)) return 'neg';
    if (gather(after)) return 'start';
    if (!x.end && /^\s*(쯤|경)?\s*(전|이전)?\s*까지/.test(after)) return 'deadline';
    if (/^\s*(쯤|경)?\s*(에|에는)?\s*(공지|입장|마감|오픈|알려|연락|결정)/.test(after) || /(입장|마감|공지|오픈|접수)\s*(은|는|:)?\s*$/.test(before)) return 'other';
    var lab = labelOf(L.text);
    if (/신청|모집|접수|마감|투표|입금/.test(lab)) return 'deadline';
    if (/^\s*(쯤|경)?\s*(에\s*)?(시작|집결|집합|출발|모여|모입|만나|봅|보자|봬)/.test(after) || /시간|일시/.test(lab)) return 'start';
    return 'plain';
  }

  function fmtT(hh, mi) { return pad2(hh) + ':' + pad2(mi); }
  function korT(s) { if (!s) return ''; var h = +s.slice(0, 2), m = +s.slice(3); return (h < 12 ? '오전 ' : '오후 ') + (h % 12 === 0 ? 12 : h % 12) + '시' + (m === 30 ? ' 반' : m ? ' ' + m + '분' : ''); }
  /* 조사 로/으로: "7시로", "7시 반으로" */
  function ro(w) { var c = w.charCodeAt(w.length - 1) - 0xAC00, b = c >= 0 && c < 11172 ? c % 28 : 0; return w + (b && b !== 8 ? '으로' : '로'); }
  function korD(s) { var p = parts(s); return p[1] + '월 ' + p[2] + '일 ' + DOW[dow(s)] + '요일'; }

  function guessKind(t) {
    var sub = 0, meet = 0;
    if (/\[Web발신\]|\[국외발신\]/.test(t)) sub += 2;
    if (/승인|출금|일시불|누적|잔액/.test(t)) sub += /잔액|누적|CMS/.test(t) ? 4 : 2;
    if (/은행|뱅크|농협|카드/.test(t) && /자동\s?이체|출금|승인/.test(t) && /\d\s?원/.test(t)) sub += 3;
    if (/정기\s?결제|자동\s?결제|자동이체|구독|갱신|요금제|멤버십|무료\s?체험|청구|연회비|결제일|결제\s?완료|결제\s?예정|요금이|이용료|씩 보내|receipt|billing|subscription|invoice|renew|plan\b/i.test(t)) sub += 3;
    if (/매(월|달)\s*(\d{1,2}일|말일)[^\n]*원|원[^\n]*매(월|달)\s*(\d{1,2}일|말일)/.test(t)) sub += 2;
    if (/[$₩]\s?\d|\d\s?(달러|USD)|USD\s?\d|\/\s?월/.test(t)) sub += 1;
    if (/연회비|구독료|이용료|월정액/.test(t)) sub += 2;
    if (/결제\s?수단|자동으로\s?결제/.test(t)) sub += 3;
    if (/무료\s?(이용|기간)|(첫|한)\s?달\s?(은\s?|간\s?|동안\s?)?무료/.test(t) && /\d\s?[만천]?\s?원|달러|\$/.test(t)) sub += 3;
    if (/원(이|을|씩)?\s?[^\n\d]{0,8}((결제|청구|출금)(됩|될|돼|된|되)|나가|나간|나감|빠져|빠짐)|원(이|은)?\s[^\n]{0,30}(결제|청구|출금|이체|납부)(됩|될|\s?예정)/.test(t)) sub += 3;
    if (/원[^\n]{0,6}결제\s?(했|함|완료)/.test(t)) sub += 2;
    if (/월\s?[\d,]+\s?원/.test(t)) sub += 2;
    if (/카드[^\n]{0,16}승인|승인[^\n]{0,10}원/.test(t) && /\d\s?원/.test(t)) sub += 4;
    if (/자동\s?(연장|갱신)/.test(t) || /원\s?(?:\([^)\n]*\))?\s?(?:이|을)?\s?(?:자동으로\s?)?(?:결제|청구|출금)(?:됩|될|돼)/.test(t)) sub += 3;
    if (/체험(판|기간)?/.test(t) && /\d\s?[만천]?\s?원|달러|\$/.test(t) && !/체험\s?(수업|클래스|모임|프로그램|비)/.test(t)) sub += 3;
    if (/일시\s*[:：]|장소\s*[:：]|시간\s*[:：]|모임|집결|집합|정모|스터디|보자|봅시다|봐요|초대|회비|참가비|참석|오세요|만나|모집|같이|먹자|갈 사람|가실 분|회식|송년회|신년회/.test(t)) meet += 3;
    if (/(오전|오후|저녁|아침)\s*\d{1,2}\s*시/.test(t)) meet += 1;
    if (/예약(이|을|일|\s?안내|\s?확정|\s?완료|\s?시간)|진료|시술|검진|내원|방문\s?예정|체크인|레슨|수업일/.test(t) && !/정기\s?결제|자동\s?결제|구독|멤버십/.test(t)) meet += 5;
    return sub > meet ? 'sub' : 'meet';
  }

  function typeOf(t) {
    if (/보드게임|방탈출|마작|영화|전시|공연|뮤지컬|콘서트/.test(t) && !/스터디|독서/.test(t)) return 'etc';
    if (/독서|북클럽|낭독|서재|(^|[^산])책(?!임|상)|읽/.test(t)) return 'book';
    if (/러닝|달리기|정기런|런\b|런$|등산|수영|운동|산책|요가|헬스|풋살|축구|클라이밍|필라테스|테니스|배드민턴|농구|하이킹|걷기|자전거|라이딩|^[가-힣]{1,3}산$/.test(t)) return 'run';
    if (/스터디|공부|코딩|영어|회화|세미나|워크숍|워크샵|수업|강의|특강|글쓰기|자격증/.test(t)) return 'study';
    if (/밥|곱창|삼겹살|치킨|피자|초밥|떡볶이|갈비|저녁|점심|식사|회식|술|브런치|커피|송년회|신년회|맛집|집들이|한잔|맥주|고기|파스타|국수|카페/.test(t)) return 'meal';
    if (/수다|대화|모임|동호회|회의|미팅|정모|총회|동창/.test(t)) return 'talk';
    return 'etc';
  }

  function typeFor(title, t) { // 이름에서 먼저 정하고, 이름만으로 모르면 글 전체를 본다
    var a = typeOf(title); if (a !== 'etc' && a !== 'talk' || /보드게임|방탈출|마작|영화|전시|공연|뮤지컬|콘서트/.test(title)) return a;
    var b = typeOf(t); return a === 'talk' && b === 'meal' ? 'talk' : b;
  }

  function pairUp(s) { // 짝이 맞지 않는 묶음표를 뗀다
    [['[', ']'], ['【', '】'], ['(', ')'], ['<', '>'], ['《', '》'], ['「', '」'], ['『', '』']].forEach(function (p) {
      var open = [], drop = {}, i, c;
      for (i = 0; i < s.length; i++) { c = s.charAt(i); if (c === p[0]) open.push(i); else if (c === p[1]) { if (open.length) open.pop(); else drop[i] = 1; } }
      open.forEach(function (k) { drop[k] = 1; });
      s = s.split('').filter(function (x, k) { return !drop[k]; }).join('');
    });
    return s;
  }
  var HELLO = /((?:다들\s|모두\s)?새해\s?복\s?많이\s?받(?:아요|으세요|자|으십시오)|안녕하세요|안녕하십니까|안녕하세용|(?:[가-힣]{1,6}(?:원|님|멤버|회원|크루)들?\s)?여러분|반갑습니다|반가워요|얘들아)(?![가-힣])[!~.,\s]*/g;
  /* 이름과 장소에 붙어 온 군말을 뗀다. 떼고 남는 말이 모임 이름일 때만 뗀다("다음 소희" 같은 제목은 그대로) */
  var GROUP_END = /(크루|클럽|모임|동호회|동아리|소모임|독서회|팀|스튜디오|카페|책방|서점|센터|아지트|공방|러너스)$/;
  function trimTitle(s) {
    var o = String(s || ''), p;
    s = o.replace(/[(\[<《「『【]\s*[)\]>》」』】]/g, ' ').replace(/\s+/g, ' ').trim();
    // "성수러닝크루입니다 이번 정기런": 앞은 보낸 곳이다. 모임 이름이면 남기고, 사람 소개면 뗀다
    s = s.replace(/^([^\n]{2,24}?)(?:입니다|이에요|예요)[.!~\s]+(?=[가-힣A-Za-z])/, function (all, w) { return GROUP_END.test(w) ? w + ' ' : ''; });
    do {
      p = s;
      s = s.replace(/^(예정이던|예정이었던|예정됐던|예정된|예정되어\s?있던|하기로\s?(?:한|했던)|잡아\s?둔)\s+(?=\S)/, '').replace(/^(둘이|셋이|넷이|다섯이|여섯이|여럿이|다\s?같이|우리끼리)(서)?\s+(?=\S)/, '');
      s = s.replace(/(^|\s)(이번|다음|지난|저번)(?:\s?(?:주|달|번|회차))?(?:에|엔|에는)?\s+(\S.*)$/, function (all, a, b, rest) { return typeOf(rest) !== 'etc' || GROUP_END.test(rest) ? a + rest : all; });
      s = s.replace(/^(?:독후감|서평|과제|발제|회비|월회비|참가비|신청|장소|시간|일시|날짜|준비물|문의|투표|참석|첫\s?모임)[은는]\s+(?=\S)/, '');
      s = s.replace(/^(지난주|저번주|이번주|다음주)(?:에|엔)?\s+(\S.*)$/, function (all, a, rest) { return typeOf(rest) !== 'etc' || /^예정/.test(rest) ? rest : all; });
    } while (s !== p);
    s = s.trim();
    return s.length > 1 || !o ? s : o;
  }
  /* 모임 이름 바로 뒤의 따옴표 속 이름은 함께 쓰고, 되풀이하는 모임에서는 "첫 모임"을 떼고, 끝에 남은 문장 부호를 지운다 */
  function tidyName(T, s, rep) {
    var but = /^.{2,20}\s말고\s(.{2,24})$/.exec(s); if (but && STRONG.test(but[1].split(' ').pop())) s = but[1]; // "결혼식 스냅 모임 말고 청첩장 모임"
    var cut = s.replace(/^(?:그리고|새해부터(?:\s저희)?|오빠|언니|얘들아|(?:회원님,?\s)?(?:신청하신|예약하신)|일정\s한꺼번에\s\S+)\s+(?=\S{2})/, '').replace(/(?:에서\s(?:새\s?일정|알려).*|에\s(?:신청해|초대합|오신).*|\s?일정\s?(?:떴|나왔|정해|잡혔|정리해).*|\s\d{1,2}\s?[~-]\s?\d{1,2}월|\s일정이\s.*|\s(?:모임명|다음\s일정이요|인원\s?(?:확정|확인|모집|체크)|참가\s?확정))$/, ''); cut = cut.replace(/([’'"」』\]])\s(?:새해|신년)$/, '$1').replace(/(잔치|모임|파티|식)에$/, '$1'); if (cut.length > 1 && !PLAIN_NAME.test(cut)) s = cut;
    if (/^(?:스터디|모임|수업|클래스|정모|번개|파티|강습|레슨|연습|합주|세미나|공방)$/.test(s)) { var one = new RegExp('(?:^|[\\n.!?,\\]:]\\s*|\\s)([가-힣A-Za-z]{2,8}) ' + s + '(?![가-힣]{2}|룸|원)').exec(T); if (one && !LEAD.test(one[1]) && !PLACE_END.test(one[1]) && !/^(?:근처|안녕|여러분|회원|저희|우리|추가|신규|기존|보강|취소|공지|진행|준비|새로운|신청)|[은는던한할며서고]$/.test(one[1])) s = one[1] + ' ' + s; }
    if (/[가-힣]의$/.test(s)) { var ev0 = new RegExp(s.replace(RXQ, '\\$&') + '\\s?(밤|날|시간|아침|오후)(?=[^가-힣]|입|이|에|은|을)').exec(T); if (ev0) s += ' ' + ev0[1]; } // "영화의 밤"
    if (/(?:^|\s)요$/.test(s) && T.indexOf(s + '가') >= 0) s += '가'; // 요가의 '가'는 조사가 아니다
    if (s.length > 14 && /[가-힣](?:습니|합니|됩니|입니|립니|룹니|깁니|십니)$/.test(s.replace(/[다\s.!~]+$/, ''))) return ''; // "…일주일 미룹니다" 같은 문장 토막은 이름이 아니다
    if (rep && rep !== 'none') { var c = s.replace(/(?:^|\s)(?:시즌\s?)?첫\s?(?:번째\s?)?(?:모임|정모|수업|시간)(?:[\s!~.,]+(?=\S)|[\s!~.,]*$)/, ' ').trim(); if (c.length > 1) s = c; }
    s = s.replace(/(['"’”])\s(?:운영자|운영진|모임장|클럽장|총무|회장)$/, '$1').replace(/[\s,.!?~·:;、…]+$/, '');
    var i = s ? T.indexOf(s) : -1, m = i >= 0 && /(?:모임|클럽|크루|동호회|동아리|스터디|영화|강좌|수업|합창단)$/.test(s) && /^\s?(['"‘“])([^'"‘’“”\n]{2,20})['"’”]/.exec(T.slice(i + s.length));
    return m ? s + ' ‘' + m[2].trim() + '’' : s;
  }
  function trimPlace(s) {
    var o = String(s || ''), p;
    s = o.replace(/[(\[]\s*[)\]]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(.{2,40}?)(?:입니다|이에요|예요|이고요|이구요)(?:[.!~,]+\s?.*|\s.*)?$/, '$1');
    do { p = s; s = s.replace(/^(?:같은\s)?(?:장소|위치)\s?(?:는|은|[:：])?\s+(?=\S)/, '').replace(/^(?:이번(?:에는|엔|에|에도)?|다음(?:에는|엔)?)\s+(?=\S)/, '').replace(/^(?:예정이던|예정된|바뀐|변경된|새로운)\s+(?:장소는?\s+)?(?=\S)/, ''); } while (s !== p);
    return s.trim();
  }
  /* 장소 앞뒤에 딸려 온 말을 떼고("늘 가던 해방촌 바이닐펍이고요, 듣고 싶은"), 덜 읽은 가게 이름은 끝까지 읽는다("한남동 비스트로" 다음의 "올리브") */
  function fixPlace(T, x) {
    var s = x.place, p; if (!s || x.kind !== 'meet' || /^온라인/.test(s)) return;
    s = s.replace(/^(?:같은\s)?곳\s(?=\S+\s?\S)/, '').replace(/(센터|카페|공원|도서관|광장|출구|식당|책방)(?:야|로)$/, '$1').replace(/^[가-힣]{1,4}\s?[:：]\s*/, '').replace(/^(?:아침|점심|저녁|밤|낮|오전|오후)에\s/, '').replace(/(\S{2})에서\s.*$/, '$1');
    s = s.replace(new RegExp('^(?:행사\\s?|모임\\s?)?' + (/^where/i.test(s) ? 'where' : '(?:장\\s?소|위\\s?치)') + '\\s*[:：|]?\\s*(?=[가-힣A-Za-z0-9])', 'i'), '').replace(/^(?:늘\s|항상\s|그대로\s|똑같이\s)?(?:그렇듯|가던|하던\s?대로|하러)\s+(?=\S{2})/, '').replace(/^(?:늘|항상|똑같이|그대로)\s+(?=\S{2})/, '');
    s = s.replace(/([가-힣A-Za-z0-9]{2})(?:이고요?|이구요?|이며|인데요?|이야(?=$|[.,!]))(?:[\s,.!].*)?$/, '$1').replace(/[\s.,!~]+$/, '').replace(/,\s?(?:문|주차|늦|도착|입장|[^,]*(?:시|요|다|시간|분)$).*$/, '').trim();
    s = s.replace(/^[^가-힣A-Za-z0-9\[(]+/, '').replace(/(?:으로|로)\s(?:같|동일|그대로|변함).*$/, ''); if (s.length < 2) s = x.place;
    var spot0 = /장소(?:는|은|:)\s?(?:늘\s|항상\s)?(?:가던\s)?([가-힣A-Za-z0-9][^\n.,!?"“]{2,24}?)(?:이고|이에요|예요|입니다|에서|으로|[.,!\n]|$)/.exec(T), qt = T.indexOf('"' + s + '"') >= 0 || T.indexOf('“' + s + '”') >= 0; if (spot0 && qt && spot0[1].indexOf(s) < 0) s = spot0[1];
    if (/(?:주제|글감|책|영화|이름)[는은이가]?\s?[:：]?\s?$/.test(T.slice(0, Math.max(0, T.indexOf(s) - 1)).slice(-8))) s = spot0 ? spot0[1] : s;
    var lab = /장소\s?\(([^)\n]{2,30})\)/.exec(T); if (lab && s.replace(/\s/g, '').indexOf('장소' + lab[1].replace(/\s/g, '')) >= 0) s = lab[1];
    var flat = function (v) { return v.replace(/[()\[\]"'“”‘’\s]+/g, ' ').trim(); }, FT = flat(T), ws = flat(s).split(' '), k;
    if (FT.indexOf(ws.join(' ')) < 0) { // 떨어진 말을 이어 붙였으면 글에 붙어 있는 쪽만 남긴다
      var part = [0, 1].map(function (z) { for (k = 1; k < ws.length; k++) { var h = (z ? ws.slice(k) : ws.slice(0, -k)).join(' '); if (h.length > 5 && FT.indexOf(h) >= 0 && (z || !/확정|예약|아니|[요야다]$/.test(h))) return h; } return ''; }), tail0 = part[0] ? ws.join(' ').slice(part[0].length + 1) : '', at0 = FT.indexOf(part[0]) + part[0].length, gap = tail0 ? FT.slice(at0, at0 + 9 + tail0.length).indexOf(tail0) : -1;
      s = gap >= 0 ? part[0] + FT.slice(at0, at0 + gap + tail0.length) : part[0] || part[1] || s;
    }
    var i = T.indexOf(s), a = i < 0 ? '' : T.slice(Math.max(0, i - 40), i), b = i < 0 ? '' : T.slice(i + s.length);
    if (i >= 0 && FIRM_AT.test(a)) {
      var m = /^((?: [가-힣A-Za-z0-9&]{1,10}?){1,3}?)(?=(?:은|는|이고|이에요|예요|입니다|에서|으로|로|이고요|이요|요)?\s*(?:[.,!?~\n(\/]|$)|(?:은|는|이고|이에요|예요|입니다|에서|으로|로(?=\s(?:예약|오|와|잡|옮|모|갑|가)))\s)/.exec(b);
      if (m && m[1].trim().split(' ').every(function (w, n, l) { return (!TAIL.test(w) || /^(?:앞|근처|\d+(?:층|호|번|관|코트|번출구))$/.test(w) || n < l.length - 1 && /^[가-힣]{2,4}[다고]$/.test(w) && PLACE_END.test(l[l.length - 1])) && !/^(?:이름|내가|제가|삼|천천히|미리|쪽|그대로?|주소|정산.*|대관이?|청년회|.*[세말]|.*기)$/.test(w) && !/^(?:모두|전부|매주|매월|매달|오전|오후|저녁|아침|같이|함께|그리고|그럼|꼭)$|요일|\d(?:시|일|월|분)|[가-힣](?:에서|까지|부터|마다)$/.test(w) && !STRONG.test(w) && !ACT.test(w) && !/^\d+$/.test(w) && !/[ㄱ-ㅎ]/.test(w) && !/^(?:입실|퇴실|입장|지참|필수|필참|사람|인원|공사|점검|재료|물감|준비물?|선착순|현장|무료|유료|별도|포함|대여|제공|주차|각자|개인|예약함|추천|환영|가능|불가|헬멧|라켓|장갑|옷|표|탈|총|약|정원|최대|누구나|초보)$|(?:비|료|값|원|명)$/.test(w) && (x.title || '').indexOf(w) < 0 && (x.with || []).indexOf(w) < 0; })) s += m[1];
    }
    // 앞이 잘렸으면("잠실 풋살파크 B구장"의 "B구장") 줄 맨 앞이나 시간 바로 뒤까지 되돌린다
    i = T.indexOf(s); a = i < 0 ? '' : T.slice(Math.max(0, i - 60), i);
    if (i > 0 && !FIRM_AT.test(a)) for (k = 1; k < 4; k++) {
      var g = new RegExp('((?:[가-힣A-Za-z0-9]{1,8} ){' + k + '})$').exec(a); if (!g) break;
      if (!FIRM_AT.test(a.slice(0, g.index)) || g.index === 0) continue;
      if (g[1].trim().split(' ').every(function (w) { return !LEAD.test(w) && !STRONG.test(w.replace(/클라임/, '')) && !ACT.test(w) && !/[ㄱ-ㅎ]|[은는때야던]$|^(?:늘|항상|그|옆|크리스마스|집|결)$/.test(w) && (x.title || '').indexOf(w) < 0 && (x.with || []).indexOf(w) < 0; })) s = g[1] + s;
      break;
    }
    x.place = s;
  }
  var SPOT = '(?:집결\\s?장소|집결지|오시는\\s?곳|어디|집\\s?결|집합|모이는\\s?곳|모임\\s?장소|행사\\s?장소|교육\\s?장소|장\\s*소|위\\s*치|곳|구\\s?장|아지트|합주실|연습실|대국장|강의실|화실|where|place|location)';
  /* 묻지 않아도 될 만큼 분명한 장소: 이름표나 날짜·시간 바로 뒤, 줄 맨 앞, 괄호 안에서 시작해 조사나 부호로 끝난다 */
  function firmPlace(T, x) {
    var s = x.place, i = -1; if (!s || !(PLACE_END.test(s) || VENUE.test(s) || new RegExp('^' + AREA + '(?:\\s|$)').test(s) || /\d\s?(?:층|호|관|번)|[가-힣]점$|^온라인|우리\s?집/.test(s) || new RegExp(s.replace(RXQ, '\\$&') + '(?:에서|\\s?(?:앞|입구))').test(T) || new RegExp(SPOT + '[^\\n가-힣]{0,4}(?:[는은]\\s)?[^가-힣A-Za-z0-9\\n]*' + s.replace(RXQ, '\\$&')).test(T)) || /^(?:드디어|이번|우리들|모두|다들|벌써|역시|혹시|그냥|일단|크루|클럽|팀)\s|크루|클럽|동호회/.test(s) || /\d\s?시|요일|일정|정리|안내|공지|니다|날짜|[:：,，]|(?:모임|수업|강의|체험|생일|생신)$/.test(s) || /^(?:근처|체육관|카페|공방|식당|스튜디오|도서관|학교|회사|성당|교회|강의실|연습실|세미나실|(?!우리집)[가-힣]*집)$/.test(s)) return false;
    while ((i = T.indexOf(s, i + 1)) >= 0) {
      var a = T.slice(Math.max(0, i - 40), i), b = T.slice(i + s.length, i + s.length + 24);
      if (!FIRM_AT.test(a) || /(?:카페|식당|바|펍|책방|서점|공방|갤러리|스튜디오|극장|홀|집)$/.test(s) && /^ (?!(?:앞|뒤|옆|안|입구|정문|후문|근처|주차장|그대로)(?:에서)?(?:\s|$))[가-힣A-Za-z0-9]{1,8}(?:에서|\s*(?:\n|$))/.test(b)) continue;
      if (/^\s?(?:앞|입구|로비|정문|지하|안)?(?:에서|으로|로|에|은|는|이고|이며|입니|이에요|예요|이요|요)?\s*(?:[.,!?~()\n\/|"]|$|(?:그대로|동일|변함|집결|집합|시작|출발|모입|모여|만나|봐|봬|보자|잡|도착)|[^가-힣A-Za-z0-9\s])/.test(b) || /^(?:에서|으로|로|은|는|이고요?|입니다|이에요|예요|이요)\s/.test(b) || /\s/.test(s) && PLACE_END.test(s) && /^\s(?!앞|옆|[A-Z\d]|지하|별관|본관)/.test(b)) return true;
    }
    return false;
  }
  var FIRM_AT = new RegExp('(?:^|\\n)[^가-힣A-Za-z0-9\\n]*$|(?:^|[^가-힣])' + SPOT + '(?:[^:：\\n]{0,4}[:：|→)(]|[는은]|\\s)\\s*(?:(?:늘|항상|그대로|똑같이)\\s|(?:늘\\s)?(?:그렇듯|가던)\\s)?$|(?:' + T_SRC + ')\\)?\\s*(?:에|부터|까지)?[\\s,/·|(~.!-]+$|(?:요일|[월화수목금토일]욜|일)\\)?[\\s,(]+$|(?:→|->|@|📍|에서|말고|[.!?~])\\s*$|[-–|]\\s$', 'i');
  /* 묻지 않아도 될 만큼 분명한 이름: 활동 이름으로 끝나고, 글이나 문장의 맨 앞(또는 날짜·시간 뒤)에서 시작하며, 그 뒤에 이름이 더 이어지지 않는다 */
  /* 줄 맨 앞(또는 "○○님의" 다음)에 적히고 바로 뒤에 구독이나 결제 말이 오는 이름 */
  function firmSub(T, s) {
    var f = function (v) { return v.replace(/[()\[\]"'“”‘’ ]+/g, ' ').trim(); };
    if (new RegExp('(?:from|Your) ' + s.replace(RXQ, '\\$&'), 'i').test(T)) return true;
    return !/카드|페이|Play|모임|내역|주문|안내|알림|에서|영수증|청구|이용자|[!,\/|]|님/.test(s) && T.split('\n').some(function (l) { l = f(l).replace(/^[^가-힣A-Za-z]+/, '').replace(/^.{0,12}님의?,?\s/, ''); return l.indexOf(s) === 0 && /^(?:$|[을를이가의은는에:：,]|\s?(?:개인|월|연|년|\d|정기|구독|결제|자동|멤버십|무료|회비|이용|갱신|플랜|30일|안내|요금|회원님|을|를|한\s?달|첫\s?달|[₩$]))/.test(l.slice(s.length)); });
  }
  var FIRM_ON = new RegExp('(?:^|\\n)[^가-힣A-Za-z0-9\\n]*$|(?:' + T_SRC + ')\\)?\\s*(?:에|부터)?[\\s,/·|-]+$|(?:요일|[월화수목금토일]욜|\\d일|\\d\\s?월)\\)?[\\s,:]+$|[\\]】.!?~:]\\s*$|(?:우리|저희|에서|에|은|는|여러분|안녕하세요|잡았던|예정이던|하시는|하던|하는|하신|그리고|먼저|다음|이번|온라인|오프라인|정기|새해부터|크리스마스|신년|연말)\\s$|,\\s$');
  function firmTitle(T, x) {
    var s = x.title || '', i = -1, w = s.split(' ').pop(); T = T.replace(/(\S\s)(?:다음|이번)\s(?=모임|정모|수업)/g, '$1').replace(/[‘’'"“”「」]/g, ''); s = s.replace(/[‘’'"“”「」]/g, ''); if (s.length > 24 || PLAIN_NAME.test(s) || !(STRONG.test(w) || ACT.test(w) || /모임|클럽|크루|식사|잔치|제사/.test(s)) || /^(?:모임|스터디|수업|회의|연습|운동|클래스|강의|레슨|체험|행사|저녁|점심|아침|밥|모임일|동아리|동호회|클럽|크루|파티|일정|공연|발표)$|^(?:아침|점심|저녁)\s/.test(s) || /[가-힣]며\s|[가-힣]{2}(?:가|은|는|을|를|에|도|만|요|서|고|다|한|된)\s/.test(s) || /^(?:첫|새해|드디어|빠진|다녀온|갔던|하던|마시는|이번|기존|원래|새해부터|저희|진행하던)\s|말고|(?:^|\s)첫\s?(?:모임|수업)|예약|확정/.test(s)) return false;
    while ((i = T.indexOf(s, i + 1)) >= 0) {
      if (!FIRM_ON.test(T.slice(Math.max(0, i - 30), i))) continue;
      var b = T.slice(i + s.length, i + s.length + 16);
      if (/^(?:은|는|이|가|을|를|의|에|도|이고|이며|입니다|이에요|예요|합니다|해요|하기로|있)?(?:$|[^가-힣A-Za-z0-9])/.test(b) && !/^\s(?:모임|크루|클럽|동호회|동아리|번개|수업|스터디|클래스|대회|파티|교실|강좌|회의|연습|레슨|뒤풀이|준비|예약)/.test(b)) return true;
    }
    return false;
  }
  /* "2/12은 쉽니다": 되풀이하는 모임이 하나면 그날만 뺀다. 모이는 날이 아니면 손대지 않고 마지막 확인이 알린다 */
  var REST = '\\s?(?:은|는|엔|에는|만)?\\s?(?:한\\s?번\\s?)?(?:쉽니다|쉬어요|쉬어|쉬고|쉬는|쉼|쉰|휴강|휴무|모임\\s?(?:이\\s?)?없)';
  function restDays(t, items) {
    var x = items.filter(function (y) { return y.kind === 'meet' && y.repeat && y.repeat !== 'none' && validDate(y.date); }), says = new RegExp('(?:^|[\\n.,!~])\\s*([^\\n.,!~]{2,24}?' + REST + ')').exec(t);
    if (x.length !== 1 || items.length !== 1) return; x = x[0];
    var D = '(?:20\\d{2}\\s?[년.\\/-]\\s?)?\\d{1,2}\\s?(?:월\\s?|[\\/.]\\s?)\\d{1,2}\\s?일?\\s?(?:\\([^)\\n]{1,4}\\)|[월화수목금토일]요일)?\\)?', re = new RegExp('((?:' + D + '\\s?(?:,|·|과|와|하고|그리고)\\s?)*' + D + ')(?:\\s?(?:은|는|엔|에는)\\s[^\\n.,!?\\d]{2,18}?\\s)?' + REST, 'g'), m, got = [];
    var full = tidy(Object.assign({}, x, { id: 'x', title: 'x' })), all = full ? occ(full, x.date, addDays(x.date, 400)) : [];
    while ((m = re.exec(t))) (m[1].match(/\d{1,2}\s?(?:월\s?|[\/.]\s?)\d{1,2}/g) || []).forEach(function (s) {
      var n = s.match(/\d{1,2}/g), o = all.filter(function (q) { var p = parts(q.date); return p[1] === +n[0] && p[2] === +n[1]; })[0]; if (o && got.indexOf(o.date) < 0) got.push(o.date);
    });
    if (!got.length) { if (says && !/\d\s?[\/.월]\s?\d/.test(says[1])) x.notes = (x.notes || []).concat({ f: 'date', t: '“' + says[1].trim() + '”는 넣지 못했어요. 넣은 뒤 그날 것만 지워 주세요' }); return; }
    x.skips = got; x.notes = (x.notes || []).concat({ f: 'date', t: got.map(korD).join(', ') + '은 쉬는 날로 빼 뒀어요', info: true });
  }
  /* 읽은 값이 확실한지 마지막으로 따진다. 더 맞히려는 것이 아니라, 확실하지 않은 칸을 비우고 묻거나 확인 표시를 붙인다 */
  var CHANGED = /변경|바뀌|바뀝|바뀐|바뀜|바꿔|바꿨|바꿉|바꾸|바꿀|옮기|옮겨|옮깁|옮겼|미뤄|미룹|미뤘|미룰|밀렸|밀려|밀립|연기|늦[춰췄출춥추춘]|미[루룬]|당[겨겼깁기긴]|정정|수정|→|->|=>/;
  /* 줄을 나누지 않고 두 일정을 이어 쓴 글: 한 줄에 서로 다른 날이 둘 이상이고 때나 이름도 여럿이면, 이름과 장소가 서로 바뀌어 들어갔을 수 있다 */
  function mixedLines(T, ev, items) {
    var out = {};
    if (CHANGED.test(T) || items.some(function (x) { return x.changed; })) return out;
    T.split('\n').forEach(function (L, n) {
      var on = function (g) { return g.filter(function (c) { return c.ln === n && !c.due && !c.end && !/[가-힣]/.test(T.charAt(c.a - 1)); }); }, sep = function (g, all) { var k = []; g.forEach(function (c) { if (!k.some(function (q) { return Math.abs(q.a - c.a) < 9 || !all && T.slice(q.a, q.b) === T.slice(c.a, c.b); })) k.push(c); }); return k.length; };
      if (/후보|투표|신청|마감|결제|\d\s?원|부터[^\n]{0,16}까지|쉽니다|휴강|제외/.test(L.replace(/(회비|참가비|입장료)[^\d\n]{0,4}[\d,]+\s?원/g, ''))) return;
      if (sep(on(ev.cand.day)) > 1 && (sep(on(ev.cand.time), true) > 1 || items.length > 1) || sep(on(ev.cand.time)) > 1 && items.filter(function (x) { return x.kind === 'meet'; }).length === 1 && /(?:하고|이고|있고|,)\s/.test(L)) out[n] = 1;
    });
    return out;
  }
  function doubt(T, items, now) {
    var ev = evidence(T, items, now), mix = mixedLines(T, ev, items), L = T.split('\n'), st = [], p = 0; L.forEach(function (x) { st.push(p); p += x.length + 1; });
    items.forEach(function (x, n) {
      x.ask = x.ask || []; x.notes = x.notes || [];
      var one = items.length === 1, ln = ev.lines[n], lo = one || ln < 0 ? 0 : st[ln], hi = one || ln < 0 ? T.length : lo + L[ln].length, area = T.slice(lo, hi);
      var asks = function (f) { return x.ask.some(function (a) { return a.f === f; }); }, note = function (f, t, info) { if (!x.notes.some(function (m) { return m.f === f && !m.info === !info; })) x.notes.push({ f: f, t: t, info: info || undefined }); };
      var inside = function (g) { return g.filter(function (c) { return c.a >= lo && c.b <= hi; }); };
      if (x.kind === 'meet') {
        if (CHANGED.test(area) && (one || ln >= 0)) changed(x, inside, asks, note, area, lo);
        if (x.made && x.title === x.made && T.replace(/\s/g, '').indexOf(x.title.replace(/\s/g, '')) < 0) { x.ask.push({ f: 'title', q: WHAT, opts: nameHints(area).concat(x.title) }); x.title = ''; } delete x.made; // 글에 없는데 종류만 보고 지은 이름은 채우지 않는다
        x.title = String(x.title || '').replace(/([가-힣](?:회|모임|클럽|크루))\s?(?:총무|회장|운영진|매니저|담당자?|방장)(?:입니다|이에요|예요|\s?드림)?$/, '$1');
        x.title = String(x.title || '').replace(/^(?:마다|에서|부터|에는|에)\s+(?=[가-힣A-Za-z]{2})/, ''); // "8시마다 뜨개 모임"의 조사
        var cut1 = /^(.{2,}?(?:니다|요))[.!~]+\s/.exec(x.title); if (cut1) x.title = cleanTitle(cut1[1]) || x.title; // 이름에 다음 문장이 딸려 왔다
        if (x.title === '모임' || !x.title || !solid(T, x.title) && /^(?:에|에서|으로|로|을|를|이|가|은|는|께서)\s|(?:나요|나자|봐요|봬요|만나|보자|합니다|해요|어요|아요)$/.test(x.title)) { // 이름을 못 찾았으면 지어내지 않고 묻는다
          var act = /(체험|수업|클래스|레슨|강의|강연|공연|전시|모임|파티|대회)$/.test(x.place || '') ? x.place : '';
          x.title = ''; if (act) x.place = '';
          if (!asks('title')) x.ask.push({ f: 'title', q: WHAT, opts: (act ? [act] : nameHints(area)).concat('모임') });
        }
      } else if (x.trialEnds || /무료|체험|\bfree\b|\btrial\b/i.test(area)) trial(x, inside, asks, area);
      if (x.kind === 'sub') x.title = String(x.title || '').replace(/^[\s|]+|[\s|]+$/g, '').replace(/^.*(?:카드|뱅크)\s\|\s(?=\S)/, '').replace(/\s매월\s?자동(?:납부|이체|결제)$/, '').replace(/^(?:받는\s?곳|상품|가맹점)?\s?[:：]\s?|^님의?,?\s/, '').replace(/([가-힣A-Za-z]{2})\s?(?:영수증|알림|(?:구독)?자?\s?님께?|[를에])$/, '$1');
      if (x.kind === 'sub' && one && x.title && (broken(T, x.title) || /(?:니다|어요|아요|해요|예요|돼요)(?:[.!~]|\s|$)/.test(x.title))) { // "유튜브 프리미엄 가격이 오릅니다. 지금", "클래스101 구독 결제 예정이에요"
        var kn = one && KNOWN_SUB.exec(area), ln0 = T.slice(lo, hi).split('\n').map(function (l) { return l.replace(/^[^가-힣A-Za-z]*(?:\*+님\S*\s?|고객님\S*\s?|회원님\S*\s?)?[^가-힣A-Za-z]*/, ''); }).filter(function (l) { return /(?:구독|멤버십|이용권|요금제|영수증|결제|갱신|요금|가격)/.test(l); })[0] || '', pre0 = ln0.split(/\s?(?:정기|유료|월간|연간|월|연)?\s?(?:구독|멤버십|이용권|요금제|영수증|결제|갱신|요금|가격)/)[0].replace(/\s(?:개인|기본|베이직|스탠다드|프리미엄)$/, '').trim(), pick0 = pre0.length > 1 && pre0.length < 20 && /[가-힣A-Za-z]{2}/.test(pre0) && !/\d\s?(?:월|일|원|시)|[.!?,]|^(?:안녕|다음|이번|지난)|(?:은|는|을|를|이|가|에|에서)$/.test(pre0) ? pre0 : kn ? kn[0] : '';
        if (pick0) { x.title = pick0; x.ask = x.ask.filter(function (a) { return a.f !== 'title'; }); }
      }
      if (x.title && broken(T, x.title)) { // 서술어이거나 낱말 중간에서 잘린 말은 이름이 아니다
        x.title = ''; if (!asks('title')) x.ask.push(x.kind === 'sub' ? { f: 'title', q: '무슨 구독인가요?' } : { f: 'title', q: WHAT, opts: nameHints(area).concat('모임') });
      }
      if (x.kind === 'meet') leftTime(x, inside, asks);
      fixPlace(T, x); if (x.kind === 'meet' && x.title && /[가-힣]\s?(?:체험|수업|강의|모임|클래스)$/.test(x.place || '') && x.title.length < 9 && !ACT.test(x.title)) { var sw = x.title; x.title = x.place; x.place = sw; } x.check = weakOf(T, x, now, one ? 0 : lo, one ? T.length : hi); if (x.headed && x.check.indexOf('title') < 0) x.check.unshift('title'); delete x.headed;
      cross(x, one, area, asks); if (one) second(x, asks);
      if (x.kind === 'meet' && (mix[ln] || one && Object.keys(mix).length)) { x.mixed = true; ['title', 'place', 'time'].forEach(function (f) { if (x[f] && x.check.indexOf(f) < 0) x.check.push(f); }); }
    });
    /* 다른 눈으로 한 번 더: 읽은 규칙과 상관없이, 고른 값이 글에서 제 노릇을 하는 말인지 본다. 아니면 채우지 않고 묻는다 */
    function second(x, asks) {
      var sent = function (c) { var a = Math.max.apply(null, ['\n', '. ', '! ', '? ', '~ '].map(function (q) { return T.lastIndexOf(q, c.a - 1); })), b = T.slice(c.b).search(/\n|[.!?~]\s/); return [a, b < 0 ? T.length : c.b + b]; }, uniq = function (l) { return l.filter(function (v, i) { return v && l.indexOf(v) === i; }); };
      if (x.kind === 'sub') {
        var kw = KNOWN_SUB.exec(T); if (x.title && !asks('title') && x.check.indexOf('title') < 0 && (nameless(x.title) || kw && !KNOWN_SUB.test(x.title) && !/페이|스토어/.test(T.slice(kw.index, kw.index + kw[0].length + 4)))) x.check.push('title');
        // 0) "결제금액 52,000원"이라고 적혀 있는데 다른 숫자를 골랐다
        var la = /(?:결제|납부|청구|출금|승인|이용|갱신)\s?(?:예정\s?)?(?:금액|액|요금)\s*[:：]?\s*(?:월\s?|연\s?|매월\s?)?(\d{1,3}(?:,\d{3})+|\d+)\s?원/g, lm, lv = []; while ((lm = la.exec(T))) lv.push(+lm[1].replace(/,/g, '')); lv = uniq(lv);
        if (x.amount && x.currency !== 'USD' && !x.raise && !asks('amount') && lv.length === 1 && lv[0] !== x.amount) x.amount = lv[0];
        // "매월 16일에 결제"인데 다른 날을 골랐다
        var md = /매(?:월|달)\s?(\d{1,2})\s?일/.exec(T);
        if (md && x.date && !x.trialEnds && !asks('date') && x.repeat !== 'yearly' && +x.date.slice(8) !== +md[1] && +md[1] <= 28) { var nd = now.slice(0, 8) + pad2(+md[1]); if (nd < now) nd = +now.slice(5, 7) === 12 ? iso(+now.slice(0, 4) + 1, 1, +md[1]) : iso(+now.slice(0, 4), +now.slice(5, 7) + 1, +md[1]); x.ask.push({ f: 'date', q: '글에 날짜가 둘 이상 있어요. 언제 결제되나요?', opts: uniq([nd, x.date]) }); x.date = null; }
        // 1) 돈이 나가는 날이라고 적힌 날이 따로 있는데 다른 날을 골랐다
        var BILL_A = /^\.?\s*(?:\([^)]*\))?\s*(?:에|부터|자로)?\s?[^\n.\d]{0,14}(?:결제|청구|갱신|출금|이체|빠져|나가|나갑)/, BILL_B = /(?:결제|청구|갱신|출금|이체|납부)[^\n.\d]{0,14}$/, bill = ev.cand.day.filter(function (c) { return BILL_A.test(T.slice(c.b, c.b + 40)) || BILL_B.test(T.slice(Math.max(0, c.a - 20), c.a)); });
        if (x.date && !x.trialEnds && !x.raise && !asks('date') && bill.length && !bill.some(function (c) { return c.ok(x.date); })) {
          var days = uniq([x.date].concat(bill.map(dateOf))); if (days.length > 1) { x.ask.push({ f: 'date', q: '글에 날짜가 둘 이상 있어요. 언제 결제되나요?', opts: days.sort().slice(0, 3) }); x.date = null; }
        }
        if (x.date && asks('amount') && !asks('date') && /인상|인하|오르|오릅|올라|변경|바뀌|바뀝/.test(T) && ev.cand.day.some(function (c) { return c.ok(x.date) && /^\s?(?:\([^)]*\))?\s?부터/.test(T.slice(c.b)); })) x.check.push('date'); // 값이 바뀌는 날이지 다음 결제일이 아닐 수 있다
        // 2) 고른 금액이 쌓인 돈이나 남은 돈이다
        var amt = scanMoney(T); if (x.amount && !asks('amount') && amt.some(function (m) { return m.v === x.amount; }) && amt.every(function (m) { return m.v !== x.amount || NOTPAY.test(T.slice(Math.max(0, m.s - 14), m.s)); })) { x.ask.push({ f: 'amount', q: '얼마가 나가나요?', opts: uniq(amt.map(function (m) { return m.v; })).slice(0, 3) }); x.amount = null; }
        return;
      }
      // 3) 날짜가 적힌 문장에 다른 시간이 있는데, 딴 문장의 시간을 골랐다
      if (x.date && x.time && !x.changed && x.repeat === 'none' && !asks('time')) {
        var ds = ev.cand.day.filter(function (c) { return c.ok(x.date) && !c.due; }).map(sent), ts = ev.cand.time.filter(function (c) { return !c.end && !c.due; }), near = ts.filter(function (c) { return ds.some(function (z) { return c.a > z[0] && c.b <= z[1]; }); });
        if (near.length && !near.some(function (c) { return c.ok(x.time); })) { x.ask.push({ f: 'time', q: '글에 시간이 둘 이상 있어요. 몇 시인가요?', opts: uniq([timeOf(near[0]), x.time]) }); x.time = null; x.end = null; }
      }
      // 글에 그대로 없는 장소는 앞뒤 말을 잘못 이어 붙인 것이다
      // 무엇을 하는 모임인지 드러나는 말이 하나도 없는 이름은 근거가 약하다. 이름표나 따옴표로 적은 이름은 그대로 믿는다
      if (x.title && !asks('title') && x.check.indexOf('title') < 0 && !ACT.test(x.title) && !STRONG.test(x.title) && !/모임|클럽|크루|동호회|스터디|세미나|워크숍|특강|강연|강의|수업|교육|행사|회의|미팅|총회|축제|공연|전시|[가-힣](?:회|반|\d기|산|밤|날|데이|클래스|파티|투어|캠프|페어|콘서트)$/.test(x.title) && T.split('\n')[0].trim() !== x.title && !new RegExp('[\\[<「『"\'【(]\\s?' + x.title.split(' ')[0].replace(RXQ, '\\$&')).test(T) && !new RegExp('(?:이름|제목|행사|모임|클래스|수업|명)\\s*[:：]\\s*' + x.title.split(' ')[0].replace(RXQ, '\\$&')).test(T)) x.check.push('title');
      // 4) [ ]로 따로 적은 이름을 쓰지 않았다
      var tg = (T.match(/\[([^\]\n]{2,20})\]/g) || []).map(function (g) { return g.slice(1, -1).trim(); }).filter(function (g) { return !TAG_PLAIN.test(g) && !TAG_PART.test(g) && !/발신|공지|안내|알림|변경|취소|\d/.test(g) && /[가-힣A-Za-z]{2}/.test(g); }), flat = function (s) { return String(s || '').replace(/\s/g, ''); };
      if (x.title && !asks('title') && tg.some(function (g) { return !flat(g).split(/[^가-힣A-Za-z0-9]/).some(function (w) { return w.length > 1 && (flat(x.title + x.place).indexOf(w) >= 0 || w.indexOf(flat(x.title)) >= 0); }); })) x.check.push('title');
    }
    function inside0(d) { return ev.cand.day.some(function (c) { return c.ok(d); }); }
    /* 말없이 틀리지 않게: 글에 적힌 말과 고른 값이 어긋나면 둘 다 보여 주고 되묻는다 */
    function cross(x, one, area, asks) {
      var meet = x.kind === 'meet', ex = x.notes.filter(function (q) { return q.also; })[0], m, v;
      var moved = /미루|미뤄|미룹|미룰|옮기|옮겨|옮긴|옮길|바꾸|바꿔|바뀌|바뀐|당기|당겨|연기|늦추|늦춰|말고|대신/.test(area), rep = x.repeat === 'none' && /(?:매주|격주|매달|매월|마다)/.test(area);
      if (one && !x.changed && (moved || rep)) ['date', 'time'].forEach(function (f) {
        if (!x[f] || asks(f) || f === 'time' && !meet) return;
        var g = ev.missed.filter(function (q) { return q.f === f; }).map(function (q) { var c = ev.cand[f === 'date' ? 'day' : f].filter(function (c) { return c.a === q.a; })[0]; return c && (f === 'date' ? dateOf(c) : timeOf(c, x.time)); }).filter(function (q) { return q && q !== x[f] && (f === 'time' || q >= now && diffDays(now, q) < 300); });
        if (f === 'date' && ex) g = [ex.also];
        if (!g.length || f === 'date' && x.repeat !== 'none' && !ex) return;
        var opts = [x[f]].concat(g).filter(function (q, i, l) { return l.indexOf(q) === i; }).sort().slice(0, 3), to = f === 'date' && ev.cand.date.filter(function (c) { c.to = /^\s?(?:으로|로)\s?\S{0,6}?(?:미루|미뤄|미룹|옮|바꾸|바꿔|변경|당기|당겨|연기|하자|해요)[가-힣]*/.exec(T.slice(c.b)); return c.to && opts.indexOf(dateOf(c)) >= 0; })[0]; // "일요일로 미루자"의 일요일을 먼저 권한다
        if (to) opts.sort(function (a, b) { return (b === dateOf(to)) - (a === dateOf(to)); });
        x.ask.push({ f: f, q: to ? said(T.slice(to.a, to.b + to.to[0].length)) + ' 적혀 있어요. 며칠인가요?' : (f === 'date' ? '글에 날짜가' : '글에 시간이') + ' 둘 이상 있어요. 언제인가요?', opts: opts });
        x[f] = null; if (f === 'time') x.end = null; x.notes = x.notes.filter(function (q) { return q.f !== f || q.info; });
      });
      if (!meet) return;
      if (one && x.date && x.repeat && x.repeat !== 'none' && !x.changed && !asks('date') && !inside0(x.date)) { // 되풀이 말만 보고 셈한 첫 날이 글에 적힌 날과 다르다
        v = ev.cand.day.filter(function (c) { return !c.due && /월|\/|\./.test(T.slice(c.a, c.b)) && !/^[^\n.]{0,12}(?:쉬|쉽|휴|까지|빼고|제외)/.test(T.slice(c.b)); }).map(dateOf).filter(function (q) { return q && q > x.date && q !== x.until && (x.skips || []).indexOf(q) < 0 && diffDays(x.date, q) < 70; })[0];
        if (v) { x.ask.push({ f: 'date', q: '처음 가는 날이 언제인가요?', opts: [x.date, v] }); x.date = null; }
      }
      if (x.repeat === 'none' && !asks('repeat') && (m = /(격주|2주\s?(?:마다|에\s?한))|((?:매달|매월|달마다)(?!\s?(?:회비|[\d,.]+\s?(?:원|만|천)))(?:[^\n.,]{0,8}?(마지막|[첫둘셋넷]째|첫(?=\s)|\d\s?번째)(?:\s?주)?(?:\s?[월화수목금토일]요일)?)?)|(매주|주마다|[월화수목금토일]요일마다|매번\s?[월화수목금토일]요일)/.exec(area)))
        x.ask.push({ f: 'repeat', meet: 1, q: said(m[0]) + ' 적혀 있어요. 되풀이하는 모임인가요?', opts: [m[1] ? 'biweekly' : m[4] ? 'weekly' : /마지막/.test(m[2]) ? 'monthlyLast' : /째|첫/.test(m[2]) ? 'monthlyNth' : 'monthlyDate', 'none'] });
      // 물어볼 날이 모두 '매달 마지막 목요일'에 들어맞으면, 되풀이는 묻지 않고 언제부터인지만 묻는다
      var qd = asks('date') && x.ask.filter(function (a) { return a.f === 'date' && (a.opts || []).length > 1; })[0], qr = x.ask.filter(function (a) { return a.f === 'repeat' && a.meet; })[0];
      if (one && qd && qr && !moved) {
        var ds = qd.opts.slice().sort(), all = occ(tidy({ kind: 'meet', id: 'x', title: 'x', date: ds[0], repeat: qr.opts[0] }), ds[0], ds[ds.length - 1]).map(function (o) { return o.date; });
        if (ds.every(function (v) { return all.indexOf(v) >= 0; })) { x.repeat = qr.opts[0]; x.ask.splice(x.ask.indexOf(qr), 1); qd.q = '되풀이하는 모임이에요. 언제부터 갈까요?'; }
      }
      if (x.repeat && x.repeat !== 'none' && !x.until && x.date && (m = /(\d{1,2}|한|두|세|네|다섯|여섯|일곱|여덟|열)\s?(주|개월|달|회|번)\s?(?:동안|간(?![가-힣])|과정|코스|만\s|진행)|(?:총|모두|전부|딱|매주|격주로?|[월화수목금토일]요일(?:마다|에)?)\s?(\d{1,2}|한|두|세|네|다섯|여섯|일곱|여덟|열)\s?(회|번|차례|주)|(?:\d{1,2}월\s?)?(?:말|초|중순|마지막\s?주|봄|여름|가을|겨울|방학)\s?까지/.exec(area))) {
        var n = +(m[1] || m[3]) || { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 열: 10 }[m[1] || m[3]], u = m[2] || m[4], o = [];
        if (n) { o = occ(tidy(Object.assign({}, x, { id: 'x', title: 'x', notes: {} })), x.date, addDays(x.date, u === '주' ? n * 7 - 1 : /월|달/.test(u) ? n * 31 - 8 : 500)); v = o[/회|번|차례/.test(u) ? n - 1 : o.length - 1]; o = v ? [v.date] : []; }
        x.ask.push({ f: 'until', q: said(m[0]) + ' 적혀 있어요. ' + (o.length ? korD(o[0]) + '까지인가요?' : '마지막 날은 언제인가요?'), opts: o });
      }
    }
    function said(w) { w = w.trim(); return '‘' + w + '’' + (hasBatchim(w.slice(-1)) ? '이라고' : '라고'); }
    function dateOf(c) { for (var i = /^\s?(?:[월화수목금토일]요?일?|[월화수목금토일]욜)$/.test(T.slice(c.a, c.b)) ? 1 : 0; i < 370; i++) if (c.ok(addDays(now, i))) return addDays(now, i); return null; }
    function timeOf(c, like) { var g = [], h, m; for (h = 0; h < 24; h++) for (m = 0; m < 60; m += 5) if (c.ok(pad2(h) + ':' + pad2(m))) g.push(pad2(h) + ':' + pad2(m)); return g.length < 2 ? g[0] || null : g.filter(function (v) { return like && (v < '12:00') === (like < '12:00'); })[0] || g[+g[0].slice(0, 2) < 8 ? 1 : 0]; }
    /* "6시까지 망원역으로 와": 마감처럼 적혀 비워 둔 날짜와 시간은, 신청 마감이 아니면 그 값을 보기로 주고 묻는다 */
    function leftTime(x, inside, asks) {
      var free = function (c) { var a = Math.max.apply(null, ['\n', '.', '!', '?'].map(function (s) { return T.lastIndexOf(s, c.a - 1); })) + 1, b = T.slice(c.b).search(/[\n.!?]/); return !DEADL.test(T.slice(a, b < 0 ? T.length : c.b + b)); };
      var uniq = function (g, f) { return g.filter(free).map(f).filter(function (v, i, q) { return v && q.indexOf(v) === i; }); };
      if (!x.time && !asks('time')) {
        var g = inside(ev.cand.time), t = uniq(g, function (c) { return timeOf(c); });
        if (t.length === 1) { var h = +t[0].slice(0, 2), o = pad2((h + 12) % 24) + t[0].slice(2), both = (h >= 5 && h <= 11 || h >= 17 && h <= 23) && g.some(function (c) { return c.ok(t[0]) && c.ok(o); }); x.ask.push({ f: 'time', q: korT(t[0]) + '인가요?', opts: both ? [t[0], o] : t }); }
      }
      var a = x.ask.filter(function (q) { return q.f === 'date' && !(q.opts && q.opts.length) && /마감|찾지 못/.test(q.q); })[0];
      if (a && !x.date) { var d = uniq(inside(ev.cand.date), dateOf); if (d.length === 1 && diffDays(now, d[0]) < 200) { a.q = korD(d[0]) + '이 맞나요?'; a.opts = d; x.notes = x.notes.filter(function (n) { return !/^마감/.test(n.t); }); } }
    }
    /* "그다음 주 토요일 9일로 미루자": 날이 적혀 있으면 "다음 주"보다 그 날이 분명하다 */
    function dayCands() {
      var by = function (q, c) { return q.ln === c.ln && (c.a >= q.b ? c.a - q.b < 3 : q.a - c.b < 3 && q.a >= c.b); }, bare = ev.cand.day.filter(function (c) { return ev.cand.date.indexOf(c) < 0 && !/매월|매달/.test(T.slice(c.a, c.b)); });
      bare = bare.filter(function (c) { return !ev.cand.date.some(function (q) { return /\d/.test(T.slice(q.a, q.b)) && by(q, c); }); });
      return ev.cand.date.filter(function (q) { return /\d/.test(T.slice(q.a, q.b)) || !bare.some(function (c) { return by(q, c); }); }).concat(bare).sort(function (a, b) { return a.a - b.a; });
    }
    /* 변경 공지: 후보가 둘 이상이면 어느 쪽이 새 값인지 글에 드러난 때만 채운다 */
    function changed(x, inside, asks, note, area, lo) {
      var MV = '(?:변경|바뀌|바뀝|바뀐|바꿔|바꿨|바꿉|바꾸|옮|미뤄|미룹|미뤘|미루|미룰|밀|연기|늦|당|앞당|조정)', piv = [], m, re = /→|->|=>|➡|에서(?=\s)|(?:이었|였|했|하기로\s?했|이라고\s?했|라고\s?했)(?:는데|지만|으나|던\s?(?:거|것|걸|건))|이던|(?:말고|대신)(?=\s)/g;
      while ((m = re.exec(area))) piv.push({ a: lo + m.index, b: lo + m.index + m[0].length, w: m[0] });
      var turn = /(?:아래|다음)(?:와|과)?\s?같이[^\n]*/.exec(area), at = turn && turn.index > 4 ? lo + turn.index : -1; // "다음과 같이 변경됩니다"의 앞은 옛것, 뒤는 새것
      x.changed = true; x.was = { date: [], time: null };
      [['date', inside(dayCands())], ['time', inside(ev.cand.time)]].forEach(function (z) {
        var f = z[0], seen = [], g = z[1].filter(function (c) {
          if (c.due || c.end && !/에서\s*$/.test(T.slice(Math.max(0, c.a - 5), c.a)) || /(기존|원래)?\s?공지|신청|마감|회신|투표/.test(T.slice(c.b, c.b + 8)) && f === 'date') return false;
          c.v = f === 'date' ? x.date && c.ok(x.date) ? x.date : dateOf(c) : timeOf(c, x.time);
          return c.v && c.v !== x.prepDue && c.v !== x.until && (x.skips || []).indexOf(c.v) < 0;
        });
        g.forEach(function (c) {
          var pre = T.slice(Math.max(0, c.a - 16), c.a), post = T.slice(c.b, c.b + 22), eol = T.indexOf('\n', c.b), sib = function (q) { return q !== c && q.v !== c.v; };
          c.old = /(기존|원래|당초|이전|종전|변경\s?전|바뀌기\s?전)[^\n,.→]{0,12}$/.test(pre) || /^(?:\s?\([^)]*\))?\s?(?:이었|였|예정이던|예정이었|이던)/.test(post);
          c.neu = new RegExp('^(?:\\s?\\([^)]*\\))?' + (f === 'date' ? '(?:에|\\s?(?:같은\\s?시간)?\\s?\\(?' + T_SRC + '\\)?)?(?:(?![월화수목금토일]요일|내일|모레)[^\\n,.\\d]){0,14}?' : '') + '\\s?(?:으로|로)\\s?(?:하루|일주일|한\\s?시간|[\\d]+분)?\\s?' + MV).test(post) || /(변경\s?후|바뀐\s?(날짜|시간|일정)|변경)\s*[:：]\s*[^\n]{0,14}$/.test(pre);
          var lh = /^[^가-힣\n]*(?:(기존|변경\s?전|바뀌기\s?전|원래|당초|종전|이전)|(변경(?:\s?후)?|바뀐\s?(?:뒤|일정)|조정|새\s?일정))\s*[:：]/.exec(T.slice(T.lastIndexOf('\n', c.a - 1) + 1, c.a)); if (lh && g.some(sib)) { if (lh[1]) c.old = true; else c.neu = true; }
          if (at >= 0 && g.some(sib)) { if (c.b <= at) c.old = true; else c.neu = true; }
          piv.forEach(function (k) { // 돌림점 앞은 옛것, 뒤는 새것
            if (T.slice(Math.min(k.a, c.a), Math.max(k.b, c.b)).indexOf('\n') >= 0) return;
            if (c.b <= k.a && k.a - c.b < 14 && g.some(function (q) { return sib(q) && q.a >= k.b && q.a - k.b < 20; })) c.old = true;
            if (c.a >= k.b && c.a - k.b < 20 && g.some(function (q) { return sib(q) && q.b <= k.a && k.a - q.b < 14; })) c.neu = true;
          });
        });
        var uniq = function (l) { return l.map(function (c) { return c.v; }).filter(function (v, i, q) { return q.indexOf(v) === i; }); }, all = uniq(g), neu = uniq(g.filter(function (c) { return c.neu && !c.old; })), old = uniq(g.filter(function (c) { return c.old && !c.neu; })).filter(function (v) { return neu.indexOf(v) < 0; });
        if (x.repeat !== 'none' && f === 'date') { if (old.length) x.was.date = old; return; }
        var kor = f === 'date' ? korD : korT, name = f === 'date' ? '날짜' : '시간';
        if (all.length < 2) { // 후보가 하나뿐인데 "하루 밀렸어요"만 적혀 있으면 그 하나가 새 값인지 알 수 없다
          var sh = f === 'date' ? /(하루|이틀|사흘|일주일|한\s?주|\d+일)(?:씩|를|을)?\s?(?:더\s)?(밀|늦|당|미뤄|미룹|앞|연기)/ : /(\d+|한|두|세|반)\s?(시간|분)(?:씩|을)?\s?(?:더\s)?(반\s)?(밀|늦|당|미뤄|미룹|앞|연기)/;
          if (x[f] && sh.test(area) && !asks(f)) { x.ask.push({ f: f, q: '바뀐 ' + name + (f === 'date' ? '가' : '이') + ' 안 적혀 있어요. ' + kor(x[f]) + (f === 'date' ? '이' : '가') + ' 바뀐 뒤인가요?', opts: [x[f]] }); x[f] = null; if (f === 'time') x.end = null; }
          return;
        }
        if (!neu.length && old.length && all.length - old.length === 1) neu = all.filter(function (v) { return old.indexOf(v) < 0; }); // 옛것이 분명하면 남은 하나가 새것이다
        if (neu.length === 1 && x[f] === neu[0]) {
          var from = old.length ? old : all.filter(function (v) { return v !== neu[0]; });
          if (f === 'date') x.was.date = from; else x.was.time = from[0];
          if (from.length === 1) note(f, kor(from[0]) + ' → ' + ro(kor(neu[0])) + ' 바뀐 것으로 읽었어요', true);
          return;
        }
        if (f === 'date') x.was.date = all;
        if (asks(f)) { x.ask.forEach(function (a) { if (a.f === f && a.opts && neu.length) a.opts.sort(function (p, q) { return (neu.indexOf(q) >= 0) - (neu.indexOf(p) >= 0); }); }); return; } // 바뀐 뒤로 보이는 쪽을 먼저 권한다
        x.ask.push({ f: f, q: '바뀐 ' + name + (f === 'date' ? '가' : '이') + ' 어느 쪽인지 골라 주세요.', opts: neu.concat(all.filter(function (v) { return neu.indexOf(v) < 0; })).slice(0, 3) });
        x[f] = null; if (f === 'time') x.end = null;
        x.notes = x.notes.filter(function (q) { return q.f !== f; });
      });
      if (x.place) { // 장소
        var e = x.place.replace(RXQ, '\\$&'), to = new RegExp(e + '[^\\n가-힣]{0,3}(?:에서\\s|→|->|=>)\\s?([^\\n,.!?]{2,24}?)(?:(?:으로|로)\\s|\\n|$|[,.!?])').exec(area);
        if (to && (/→|->|=>/.test(to[0]) || new RegExp('(?:으로|로)\\s?[^\\n]{0,6}' + MV).test(area.slice(to.index + x.place.length))) && !/\d\s?(시|일|월|:|\/)|요일/.test(to[1])) {
          x.ask.push({ f: 'place', q: '바뀐 장소가 어느 쪽인지 골라 주세요.', opts: [to[1].trim(), x.place] }); x.place = ''; x.notes = x.notes.filter(function (q) { return q.f !== 'place'; });
        } else {
          var fr = new RegExp('([가-힣A-Za-z0-9][^\\n,.!?:→]{1,22}?)\\s?(?:에서|→|->|=>)\\s?' + e).exec(area); if (fr && !/\d\s?(시|분|일|월|:|\/)|요일|[시분일]$/.test(fr[1])) note('place', fr[1].replace(/^.*(?:장소|위치)(?:가|는|를|은)?\s/, '').trim() + ' → ' + x.place + ', 이렇게 바뀐 것으로 읽었어요', true);
        }
      }
    }
    /* 무료 체험: 글에 그대로 적히지 않은 끝나는 날과 결제일은 셈한 값이라 확인받는다 */
    function trial(x, inside, asks, area) {
      var lit = inside(ev.cand.day), said = function (v) { var q = v && parts(v); return v && new RegExp('(^|[^\\d])0?' + q[1] + '\\s?[.\\/월-]\\s?0?' + q[2] + '(?!\\d)').test(area) || v && lit.some(function (c) { return c.ok(v) && !/^\s?오늘/.test(T.slice(c.a, c.b)); }); };
      if (!x.trialEnds && x.date && lit.some(function (c) { return c.ok(x.date); }) && lit.every(function (c) { return !c.ok(x.date) || /^(?:\s?\([^)]*\))?\s?(?:까지|에\s?(?:끝|종료|만료))/.test(T.slice(c.b, c.b + 12)); })) { x.trialEnds = x.date; x.date = addDays(x.date, 1); } // "1월 5일까지 무료"의 5일은 결제일이 아니라 끝나는 날이다
      var end = x.trialEnds, d = x.date, okE = !end || said(end), okD = !d || said(d);
      if (okE && okD) return;
      // 끝나는 날이 적혀 있고 그 뒤에 결제된다는 말까지 있으면 묻지 않고, 셈한 날이라고만 적어 둔다
      if (okE && end && d === addDays(end, 1) && /(다음\s?날|이후|종료\s?후|만료\s?후|그\s?(?:뒤|후|다음)|끝나(?:면|고)|안\s?(?:하|끊)|않으면|해지|after|then|renew)/i.test(area)) { if (!x.notes.some(function (q) { return /체험/.test(q.t); })) x.notes.push({ f: 'date', t: '무료 체험이 끝난 다음 날인 ' + korD(d) + '부터로 셈했어요', info: true }); return; }
      if (!okD) {
        var other = lit.map(dateOf).filter(function (v, i, q) { return v && v > now && v !== end && q.indexOf(v) === i; });
        x.date = null; x.ask = x.ask.filter(function (a) { return a.f !== 'date'; });
        var o = (okE && end ? [d] : other.length ? other : [d]).slice(0, 3);
        x.ask.push({ f: 'date', q: o.length > 1 ? '언제부터 결제되나요?' : korD(o[0]) + '부터 결제되는 게 맞나요?', opts: o, also: okE ? undefined : { trialEnds: addDays(o[0], -1) } });
        if (!okE) x.trialEnds = null;
      } else { x.trialEnds = null; if (!asks('trialEnds')) x.ask.push({ f: 'trialEnds', q: '무료 체험은 ' + korD(end) + '까지가 맞나요?', opts: [end] }); }
      x.notes = x.notes.filter(function (q) { return q.f !== 'date' && q.f !== 'trialEnds' && !/체험/.test(q.t); });
    }
  }
  /* 근거가 약한 칸을 고른다. 이름표("장소: …"), 스스로 밝힌 이름("○○모임입니다"), 머리말 [ ], 아는 구독 이름은 강한 근거다.
     그 밖에는 글에 붙어 있는 그대로이고, 앞뒤가 부호·조사·다른 칸으로 막혀 있어야 강하다. 옆에 쓰이지 않은 말이 남아 있으면 이름이나 장소가 덜 잘렸거나 잘못 잘린 것일 수 있다 */
  var LEAD = /^(?:(?:모두|전부|이번|다음|지난|오는|매주|매월|매달|격주|정기|오전|오후|저녁|아침|점심|낮|밤|새벽|정각|반|쯤|경|온라인|오프라인|우리|저희|같이|함께|그리고|그럼|일단|또|및|첫|둘째|셋째|넷째|마지막|주|달|당일|안내|공지|확정|예약|신년|송년|새해|올해|내년|혹시|드디어)|.*\d.*|.*요일|.*욜|.*(?:은|는|이|가|을|를|에|에서|의|도|고|서|로|와|과|랑|야|아|요|다|까지|부터|마다|님|네|면|만))$/;
  var TAIL = /^(?:(?:모두|전부|그대로|자리|분들|로요|앞|근처|안내|공지|일정|시간|장소|날짜|변경|수정|확정|예약|신청|모집|참석|참가|준비|회비|참가비|매주|매월|매달|격주|오전|오후|저녁|아침|점심|낮|밤|이번|다음|오는|같이|함께|꼭|있어|있음|있습|합니|해요|했|하기|하자|할|갈|가자|볼|보기|보러|먹|만나|모여|모임|시작|집결|집합|출발|끝|취소|월|연|이고|이며|입니|이에|예요|ㄱ|ㅎ|ㅋ|~)|\d|[가-힣]*(?:요일|시|분|요|다|자|함|음|까|죠|세요|니다|어|해|고|서|며)(?:[.!~?,]|$))/;
  function edge(T, v, side) { // 글에 붙어 있는 v의 앞뒤가 막혀 있는가. 붙어 있지 않으면 null
    var p = new RegExp(String(v).trim().split(/[\s'"‘’“”()\[\],·]+/).filter(Boolean).map(function (w) { return w.replace(RXQ, '\\$&'); }).join('[\\s\'"‘’“”()\\[\\],·]*'), 'g'), m, ok = null;
    while ((m = p.exec(T)) && ok !== true) {
      if (!m[0]) break;
      var a = /([^\s,.!?~()\[\]:：\/|"'“”‘’·•-]+)[ ]+$/.exec(T.slice(Math.max(0, m.index - 20), m.index)), rest = T.slice(m.index + m[0].length, m.index + m[0].length + 24), j = new RegExp('^' + JOSA + '(?=[^가-힣]|$)').exec(rest), b = j ? null : /^ +([^\s,.!?~()\[\]:：\/|"'“”‘’·•-]+[.!~?,]?)/.exec(rest);
      if (/^[가-힣A-Za-z]/.test(rest) && !j && !/^(?:으?로요|이래|였|이었)/.test(rest)) { ok = ok || false; continue; }
      ok = (!a || LEAD.test(a[1]) || side(a[1])) && (!b || TAIL.test(b[1]) || side(b[1]));
    }
    return ok;
  }
  function weakOf(T, x, now, lo, hi) {
    var A = T.slice(lo, hi), out = [], asks = function (f) { return x.ask.some(function (a) { return a.f === f; }); };
    var esc = function (s) { return s.replace(RXQ, '\\$&'); }, words = function (v) { return String(v || '').split(/\s+/); };
    var near = function () { var w = [].concat(words(x.title), words(x.place), x.with || []).filter(function (s) { return s.length > 1; }); return function (t) { return w.some(function (s) { return t.indexOf(s) === 0; }); }; }();
    var label = function (k, v) { return new RegExp('(?:^|\\n)[^가-힣A-Za-z\\n]*(?:' + k + ')[^\\n:：]{0,6}[:：][^\\n]*' + esc(words(v)[0])).test(T); };
    if (x.title && !asks('title')) {
      var tag = (T.match(/[\[【<《]([^\]】>》\n]{2,24})[\]】>》]/g) || []).join(' '), self = clubName(T), t = x.title;
      var strong = x.kind === 'sub' ? solid(T, t) : tag && solid(tag, t) || self && t.indexOf(self) >= 0 || label('모임명|제목|행사명|회의명|클래스|수업명|이름', t);
      if (!strong && tag) words(t).forEach(function (w) { if (tag.indexOf(w) >= 0) t = t.replace(w, '').trim(); }); // 머리말과 문장에서 이어 붙인 이름은 문장에서 온 쪽만 본다
      if (!strong && tag && t !== x.title && (/^독서\s?모임$/.test(t) ? /책|독후감|읽/ : /^운동$/.test(t) ? /러닝|달리|운동|풋살|등산/ : /^(?:모임|스터디)$/.test(t) ? /모임|모입|모여|스터디|공부/ : /^\b$/).test(T)) strong = true; // "[트레바리]"에 무엇을 하는 모임인지만 붙인 이름
      // 첫 줄 제목에서 달이나 회차만 빼고 가져온 이름 ("산악회 상반기 산행" → "산악회 산행")
      if (!strong && words(t).length > 1 && !/\d\s?(?:시|:\d)/.test(T.split('\n')[0]) && T.indexOf('\n') > 0) strong = new RegExp(words(t).map(esc).join('.*')).test(T.split('\n')[0]);
      var odd = /^(?:총|전체|모두|빠진|못\s?한|밀린|취소된|기존|원래|남은|다른|새로운)\s|(?:두|세|네|\d)\s?(?:개|가지)(?=\s|요|$)|일정|정리|안내|예약|확정|있더라|^그리고|이고\s|(?:^|\s)첫\s?(?:모임|수업)|^(?:원데이\s?)?(?:클래스|수업|체험|강의|레슨)$|[가-힣](?:고|면서|어서|아서|해서)\s|[가-힣]{2}(?:의|을|를|에서|으로)$/.test(t); odd = odd && x.kind === 'meet'; if (odd) strong = false; // "전시 보고 밥"은 이름이 아니라 문장이다
      if (!strong && t && (edge(T, t, near) !== true || odd || x.kind === 'meet' && PLACE_END.test(t) && !STRONG.test(t)) && !(x.kind === 'meet' && !odd && firmTitle(T, x))) out.push('title');
    }
    // 구독 이름은 아는 이름이거나, [ ]나 이름표에 적혔거나, 스스로 밝힌 이름일 때만 그대로 믿는다. 나머지는 확인받는다
    if (x.kind === 'sub') {
      if (x.title) x.title = x.title.replace(/\s?(?:완료!?|D-\d+|중이신|(?:안내)?\s?드려요|드립니다|알림톡|\/?\s?(?:이체일|결제일|출금일)|\/)$/, '') || x.title;
      var dg = x.title && /^[A-Za-z]/.test(x.title) && new RegExp('(?:^|[^\\d,.])(\\d)' + esc(x.title)).exec(T); if (dg) x.title = dg[1] + x.title;
      var nv = x.title === '네이버' && /네이버\s?플러스\s?멤버십/.exec(T); if (nv) x.title = nv[0];
      if (/^(?:연장|현재|변경|기존|갱신|만료|요금|금액|자동|상품|이용|다음|월|연)$/.test(x.title || '')) { var nm = /도메인/.test(T) ? ['', '도메인'] : /([가-힣A-Za-z0-9+]{2,12}(?:\s[가-힣A-Za-z0-9+]{2,8})?)\s?(?:멤버십|이용권|구독|요금제|정기)/.exec(T); x.title = nm ? nm[1] : x.title; if (!nm) out.push('title'); }
      if (x.title && !out.length && !asks('title') && !KNOWN_SUB.test(x.title) && !BILL.test(x.title) && !/^[^,.:|]{2,14}(?:회비|이용료|렌탈료|구독료|정기권|멤버십|정기배송|이용권)$/.test(x.title) && !firmSub(T, x.title) && !solid((T.match(/\[([^\]\n]{2,24})\]/g) || []).filter(function (g) { return !/발신|카드|은행|뱅크/.test(g); }).join(' '), x.title) && !label('상품|구독|서비스|이용권|멤버십|항목|앱|가맹점|받는|이용처', x.title) && T.split('\n').map(function (l) { return l.trim(); }).indexOf(x.title) < 0 && !new RegExp('(?:^|\\n[^가-힣A-Za-z\\n]*|, ?)' + esc(x.title) + '\\s(?:월\\s?\\d|연\\s?\\d|\\$|매월|매달|매년|한\\s?달|첫\\s?달|무료|\\d)').test(T) && !new RegExp('(?:^|[\\s\\d])' + esc(x.title) + '\\s{1,2}[\\d,]+\\s?원').test(T) && !new RegExp(esc(x.title) + '\\s?(?:입니다|이에요|예요)|(?:^|\\n)[^가-힣A-Za-z]*(?:님,?\\s*)?' + esc(x.title) + '\\s?(?:정기|구독|멤버십|무료|프리미엄|이용)').test(T)) out.push('title');
      return out;
    }
    if (x.title && out.indexOf('title') < 0 && !asks('title') && (x.title.length > 20 && !/[\[<‘'"]/.test(x.title) || /[ㅠㅜㅋㅎ]|게요|습니다|합니다|드려|알려|바뀌|바뀐|미뤄|다는\s|못\s|급하게|[두세네]\s?개(?:\s|$)/.test(x.title))) out.push('title');
    if (/^(?:근처|근방|주변|그\s?근처)$/.test(x.place || '') && !asks('place')) out.push('place');
    if (x.place && !asks('place') && !/^온라인/.test(x.place) && !firmPlace(T, x) && (/[:,，]|(?:체험|수업|강의|생신|생일|모임)(?:이래|이고)?(?=\s|$)/.test(x.place) || !label('장소|위치|곳|집결|집합|모이는|어디|where|place|location', x.place) && edge(T, x.place, near) !== true)) out.push('place');
    // '연희동 카페 토요일에서'처럼 뒤에 이름이 더 붙어 있는데 앞만 읽었을 수 있다
    if (x.place && out.indexOf('place') < 0 && !asks('place') && (function () { var i = A.indexOf(x.place); return i >= 0 && /(?:카페|식당|바|펍|책방|서점|공방|갤러리|스튜디오|극장|홀)$/.test(x.place) && /^\s(?!(?:앞|뒤|옆|안|입구|정문|후문|근처|주차장)(?:에서)?(?:\s|$))[가-힣A-Za-z0-9]{1,8}(?:에서|\s*(?:\n|$))/.test(A.slice(i + x.place.length)) && !(x.title && A.slice(i + x.place.length + 1).indexOf(x.title) === 0); })()) out.push('place');
    // "지수랑 저녁"의 지수는 사람이지만, 뒤에 만나거나 먹는 말이 없으면 물건일 수도 있다
    if (!/먹|만나|봐|보자|보기|약속|온대|같이|함께/.test(T)) x.with = (x.with || []).filter(function (n) { return !(!/^(엄마|아빠|언니|오빠|누나|형|동생|할머니|할아버지|이모|삼촌|고모)$/.test(n) && !new RegExp(esc(n) + '(?:님|씨|이)?(?:(?:이랑|랑|하고|과|와|,|·|을|를)?\\s?(?:같이|함께|둘이|셋이|만나|만날|밥|저녁|점심|아침|커피|술|한잔|영화|보|놀|[가-힣]{2,4}(?:이랑|랑|하고|$|[,\\n]))|아[\\s,!~]|야[\\s,!~])').test(T) && !label('참석|멤버|함께|인원|with', n)); });
    if (x.fee && !asks('fee')) { var m = scanMoney(A).filter(function (c) { return !/(보증금|벌금|지각|결석|노쇼)[^\d\n]{0,6}$/.test(A.slice(0, c.s)); }), kinds = m.map(function (c) { return c.v; }).filter(function (v, i, l) { return l.indexOf(v) === i; }); if (kinds.length > 1) out.push('fee'); }
    return out;
  }
  /* 글에 낱말 그대로 적혀 있는가. "스포티파이"에서 "스포티파"만 가져온 것처럼 낱말이 끊기면 근거가 약하다 */
  var JOSA = '(?:은|는|이|가|을|를|에|의|도|로|으로|와|과|랑|이랑|에서|에게|부터|까지|만|이나|나|하고|이고|이며|입니다|이에요|예요|이야|야|합니다|해요|하자|할|하는|한|했|되|됩|님|때|날|및|앞|점|요|인|엔|이라|라|시작|안내|공지|일정|시간|장소|변경|결제|구독|요금|취소|확정|예약|참석|신청|회비|정기|월|연|무료)';
  var DEADL = /신청|접수|마감|회신|투표|제출|입금|답장|답\s?주|연락|알려|등록|모집|댓글|기한|예약|선착순|체크|결제|송금|확인|취소|변경|환불|주문|올려|보내|작성|완독|읽어/;
  /* 이름을 못 정했을 때 보기로 줄 말: "연탄 나눔 봉사를", "스페인어 왕초보반"처럼 하는 일을 가리키는 토막. 채우지는 않고 고르게만 한다 */
  function nameHints(T) {
    var out = [], re = new RegExp('(?:^|[\\n.,!?~"\'()\\s])((?:[가-힣A-Za-z]{1,8} ){0,2}[가-힣A-Za-z]{0,8}(?:' + STRONG.source.slice(1, -1) + '|번개|데이|챌린지|교실|초급반|중급반|고급반|초보반|[가-힣]{2}반))(?=(?:을|를|은|는|이|가|에|의|도|입니다|이에요|예요|시간)?(?:[\\s,.!~):]|$))', 'g'), m;
    while ((m = re.exec(T)) && out.length < 2) {
      var w = m[1].split(/\s+/); while (w.length > 1 && (LEAD.test(w[0]) || /(하신|하는|드린|[가-힣]된)$/.test(w[0]))) w.shift();
      var v = trimTitle(w.join(' ')); if (v.length > 1 && v.length < 21 && !LEAD.test(v) && !PLAIN_NAME.test(v) && !/요일|\d|^(?:오전|오후|일반|절반|초반|후반|동반|기반)/.test(v) && out.indexOf(v) < 0) out.push(v);
    }
    return out;
  }
  function broken(T, v) {
    if (/^(?:죄송|미안|안녕|감사|급|긴급|그리고|또|및|그다음|이번|매월|오늘|나머지|관리|정리|목록|내역|현황)$/.test(v)) return true;
    if (/(?:님|언니|형|오빠|누나|친구|선배|후배|학생|회원|어머니|어머님|학부모)들(?:\s|$|아$)|(?:총무|회장|운영진|매니저|담당자?|강사|원장|반장|방장)(?:\s?(?:입니다|이에요|예요)|\s?드림|$)|(?:입니다|\^\^)|^(?:from|to|re|fw|subject)\b/i.test(v) && !/모임$/.test(v)) return true;
    if (/(?:니다|니까|세요|어요|아요|해요|예요|에요|까요|네요|나요|습니당|는가|던가|으냐|느냐|더라|구나|군요|잖아|거든|[가-힣](?:었|았|했)(?:네|어|지|다|음))$/.test(v) && !new RegExp('[\\[\'"‘“<「『【]\\s?' + v.replace(RXQ, '\\$&')).test(T)) return true;
    var w = String(v).split(/\s/)[0], i = T.indexOf(w); if (i < 0) return false;
    for (; i >= 0; i = T.indexOf(w, i + 1)) if (!/[가-힣A-Za-z]/.test(T.charAt(i - 1))) return false;
    return true;
  }
  function solid(T, v) {
    return String(v).split(/[\s,·()\[\]]+/).filter(function (w) { return w.length > 1; }).every(function (w) {
      var i = -1; while ((i = T.indexOf(w, i + 1)) >= 0) { if (!/[가-힣A-Za-z]/.test(T.charAt(i - 1)) && new RegExp('^(?:' + JOSA + '|[^가-힣A-Za-z]|$)').test(T.slice(i + w.length))) return true; } return false;
    });
  }
  function trimItem(x) { if (x.kind !== 'meet') return x; x.title = trimTitle(x.title); x.place = trimPlace(x.place); return x; }
  /* "1월 배드민턴 번개 일정" 아래에 날짜만 적힌 줄이 이어지면, 제목 줄의 말이 이름이다 */
  function headName(T, items) {
    if (items.length < 2) return;
    var h = T.split('\n')[0].replace(/^[^가-힣A-Za-z0-9\[【]+/, ''); if (h.length > 40 || new RegExp(T_SRC).test(h) || /[?？]|(?:요|니다|죠|까)[.!~\s]*$/.test(h)) return;
    h = trimTitle(h.replace(/^[\[【]\s*(?:공지|안내|알림|일정)\s*[\]】]\s*/, '').replace(/[\[\]【】]/g, ' ').replace(/(?:20\d\d\s?년\s?)?\d{1,2}\s?월(?:\s?(?:달|중))?(?=\s|$)|(?:이번|다음|새)\s?(?:달|주)(?=\s|$)|(?:상|하)반기/g, ' ').replace(/(?:\s*(?:세부|전체|정기)?\s?(?:일정표?|안내|공지|스케줄|시간표|목록|정리|공유|입니다|드려요|드립니다))+[\s:：.!~]*$/, '').replace(/\s+/g, ' ').trim());
    if (h.length < 2 || h.length > 24 || /\d\s?(?:\/|일)|요일|^(?:공지|안내|모임|일정)$|(?:거|것|돈)$/.test(h)) return;
    var no = items.filter(function (x) { return x.kind === 'meet' && (!x.title || x.title === '모임' || x.title === h && !ACT.test(h.replace(/번개/g, '')) && T.slice(T.indexOf('\n')).indexOf(h) < 0); }); // 모임이나 러닝처럼 무엇인지 분명한 말이 없으면 확인받는다
    if (no.length < 2) return;
    no.forEach(function (x) { x.title = h; x.headed = true; x.ask = (x.ask || []).filter(function (a) { return a.f !== 'title'; }); });
  }
  /* 되풀이가 끝나는 날: "1월 5일부터 2월 16일까지", "마지막 날은 2월 16일", "3월까지" */
  function tillDay(T, x, n, day) {
    if (x.kind !== 'meet' || !x.repeat || x.repeat === 'none' || !validDate(x.date)) return;
    var D = '(?:(20\\d{2})\\s?[년.\\/-]\\s?)?(\\d{1,2})\\s?(?:월\\s?|[\\/.])\\s?(\\d{1,2})\\s?일?(?:\\s?\\([^)\\n]{1,5}\\)|\\s?[월화수목금토일]요일)?', END = '(?:마지막|끝나는|종강|종료|끝)\\s?(?:\\d{1,2}\\s?(?:주차|회차|회|주)|날|일|모임|수업|회차|시간|연습|레슨|주)?(?:짜)?\\s?(?:은|는|이|:|：)?\\s*', got = null, m;
    T.split('\n').forEach(function (L) {
      if (got || n > 1 && (!x.title || L.indexOf(x.title.split(' ')[0]) < 0)) return;
      var tries = [new RegExp('(?:부터|~|-|에서)\\s*' + D + '\\s?(?:까지|종료|(?=[\\s,.]|$))'), new RegExp(END + D), new RegExp(D + '\\s?(?:이|에|가)?\\s?(?:마지막|종강|종료|끝)(?!\\s?주)'), new RegExp(D + '\\s?까지')];
      for (var i = 0; i < tries.length && !got; i++) {
        m = tries[i].exec(L); if (!m) continue;
        if (DUE.test(clauseAt(L, m.index, m.index + m[0].length))) continue;
        var y = +(m[1] || x.date.slice(0, 4)), v = iso(y, +m[2], +m[3]); if (!m[1] && v < x.date) v = iso(y + 1, +m[2], +m[3]);
        if (validDate(v) && v > x.date && diffDays(x.date, v) < 500) got = v;
      }
      if (!got && (m = /(\d{1,2})월\s?(말|중순)?\s?까지/.exec(L)) && !DUE.test(clauseAt(L, m.index, m.index + m[0].length)) && m[2] !== '중순' && +m[1] > 0 && +m[1] < 13) { var q = +x.date.slice(0, 4), z = iso(q, +m[1], dim(q, +m[1])); if (z < x.date) z = iso(q + 1, +m[1], dim(q + 1, +m[1])); if (diffDays(x.date, z) < 400) got = z; }
    });
    if (!got) return;
    if (x.until && x.until !== got) x.notes = (x.notes || []).concat({ f: 'date', t: '횟수로 세면 ' + korD(x.until) + '에 끝나요. 글에 적힌 ' + korD(got) + '로 넣었어요' });
    x.until = got; var p = parts(got), dd = new RegExp('(^|\\D)' + p[1] + '월 ' + p[2] + '일');
    x.notes = (x.notes || []).filter(function (q) { return q.f !== 'date' || !/마감|하나만 읽었/.test(q.t) || !dd.test(q.t); });
  }
  /* "매월 둘째 일요일" 아래에 날짜가 죽 적혀 있고 모두 그 규칙에 맞으면 적힌 마지막 날까지만 되풀이한다 */
  function listedEnd(T, x) {
    if (x.kind !== 'meet' || !x.repeat || x.repeat === 'none' || x.until || !validDate(x.date)) return;
    var ds = [], prev = x.date, ok = true, y = +x.date.slice(0, 4);
    T.split('\n').forEach(function (L) {
      var m = /^[^가-힣A-Za-z0-9]*(\d{1,2})\s?(?:월\s?|\/)(\d{1,2})\s?일?(?=[\s(:：,]|$)/.exec(L); if (!m || DUE.test(L)) return;
      var v = +m[1] > 0 && +m[1] < 13 && +m[2] > 0 && +m[2] <= dim(y, +m[1]) ? iso(y, +m[1], +m[2]) : null;
      if (v && v < prev) { y++; v = +m[2] <= dim(y, +m[1]) ? iso(y, +m[1], +m[2]) : null; }
      if (!v || ds.length && v <= prev) { ok = false; return; } ds.push(v); prev = v;
    });
    if (!ok || ds.length < 2 || ds[0] !== x.date) return;
    var end = ds[ds.length - 1], all = occ(tidy({ kind: 'meet', title: 'x', date: x.date, repeat: x.repeat }), x.date, end).map(function (o) { return o.date; });
    if (all.join() === ds.join()) x.until = end;
  }
  /* "6시 40분까지 응봉산 팔각정으로! 뛰고 나서 근처 국밥집에서": 모이는 곳은 뒤풀이 장소가 아니라 까지 뒤에 적힌 곳이다 */
  function meetSpot(T, x) {
    var m = x.kind === 'meet' && x.time && /(?:\d\s?(?:시|분)|반|:\d\d)\s?까지\s+([^\n.!?,]{2,22}?)(?:으로|로|에)\s?(?=[!~.]|$|\n|와\s?주|오세요|오시|와요|모여|모이|모입|집합|집결)/.exec(T);
    if (!m || !(PLACE_END.test(m[1]) || /(정자|팔각정|앞|산|탑|다리|나루)$/.test(m[1])) || x.place && (m[1].indexOf(x.place) >= 0 || x.place.indexOf(m[1]) >= 0)) return;
    if (!x.place || T.indexOf(x.place) > m.index) x.place = m[1].trim();
  }
  /* "테니스는 취소! 다음 정기 모임은 …": 이름이 '정기 모임'뿐이면 취소된 쪽에서 무슨 모임인지 이어받고 확인받는다 */
  function afterCancel(T, x) {
    if (x.kind !== 'meet' || !/^(?:다음\s?)?(?:정기\s?)?(?:모임|정모)$/.test(x.title || '')) return;
    var c = T.split(/[\n.!?]/).filter(function (l) { return /취소|휴강/.test(l); })[0], m = c && STRONG.exec(c.replace(/모임|정모/g, ' ')) || c && ACT.exec(c.replace(/모임|정모/g, ' '));
    if (m) { x.title = m[0].trim() + ' ' + x.title; if (typeOf(x.title) !== 'etc') x.type = typeOf(x.title); x.check = (x.check || []).concat('title'); }
  }
  /* 한 시즌 공지: "1회차 11월 14일 … 4회차 2월 13일"이나 "첫 모임 1월 9일, 매월 둘째 토요일, 총 4회".
     모임 하나로 묶고 마지막 날과 한 번에 내는 돈까지 읽는다. 조금이라도 안 맞으면 null을 내고 원래 읽던 대로 읽는다. */
  function season(text, nowISO) {
    var T = normalize(text), day = (nowISO || today()).slice(0, 10), Y = +day.slice(0, 4), L = T.split('\n'), m;
    if (T.length > 3000 || /취소|휴강|보강|변경|바뀌|바뀝|바뀐|연기|투표|후보|미정|미뤄/.test(T)) return null;
    var DT = '(?:(20\\d{2})\\s?[년.\\/-]\\s?)?(\\d{1,2})\\s?(?:월\\s?|[\\/.-])\\s?(\\d{1,2})(?!\\d)\\s?일?(?:\\s?\\(?([월화수목금토일])(?:요일)?\\)?(?![가-힣]))?', NO = /(?:^|[^\d])(\d{1,2})\s?(?:회차|번째(?:\s?모임)?|회|차)(?!\s?(?:원|비))/;
    function days(raw) { // 해를 안 적은 날짜들. 요일이 맞고, 차례대로이고, 마지막 날이 아직 안 지난 가장 이른 해
      for (var y0 = Y - 1; y0 <= Y + 1; y0++) {
        var y = y0, prev = '', out = [], ok = raw.every(function (d) {
          if (d[1]) y = +d[1]; var v = +d[2] >= 1 && +d[2] <= 12 && +d[3] >= 1 && +d[3] <= dim(y, +d[2]) ? iso(y, +d[2], +d[3]) : null;
          if (v && prev && v <= prev && !d[1]) { y++; v = +d[3] <= dim(y, +d[2]) ? iso(y, +d[2], +d[3]) : null; }
          if (!v || prev && (v <= prev || diffDays(prev, v) > 100) || d[4] && WD[d[4]] !== dow(v)) return false;
          prev = v; out.push(v); return true;
        });
        if (ok && prev >= day) return out;
      }
      return null;
    }
    var rows = [], rest = [], times = {}, dates = null, rep = null, MO = /(?:매월|매달)\s?(첫|둘|셋|넷|두|세|네|[1-4]|마지막)\s?(?:번?째)?\s?(?:주)?\s?([월화수목금토일])(?:요일)?|(매주|격주)\s?([월화수목금토일])(?:요일)?/;
    L.forEach(function (x) {
      var n = NO.exec(x), all = x.match(new RegExp(DT, 'g')) || [];
      if (n && all.length === 1 && !/마감|까지\s?(?:제출|신청)|접수/.test(x)) { rows.push({ n: +n[1], d: new RegExp(DT).exec(x), rest: x.replace(NO, ' ').replace(new RegExp(DT), ' ').trim() }); return; }
      rest.push(x);
    });
    var head = rest.join('\n'), rule = MO.exec(head);
    if (rows.length >= 2) {
      if (!rows.every(function (x, i) { return x.n === i + 1; })) return null;
      rows.forEach(function (x) { times[(new RegExp(T_SRC).exec(x.rest) || [''])[0].replace(/\s/g, '')] = 1; }); if (Object.keys(times).length > 1) return null;
      if (rows.some(function (x) { return /[가-힣A-Za-z]{2}/.test(x.rest.replace(new RegExp(T_SRC, 'g'), ' ')); })) return null; // 회차마다 주제나 장소가 다르면 하나씩 넣어야 안 잃는다
      dates = days(rows.map(function (x) { return x.d; })); if (!dates) return null;
      if (new RegExp(DT).test(head.replace(/[^\n]*(?:마감|까지|신청|접수|입금|제출)[^\n]*/g, ''))) return null; // 회차 밖에 다른 날이 있으면 섞지 않는다
    } else {
      var cnt = /(?:총|전체|모두)\s?(\d{1,2})\s?(?:회|번)|\(\s?(\d{1,2})\s?(?:회|번)\s?\)/.exec(T), st = new RegExp('(?:첫\\s?(?:번째\\s?)?(?:모임|날|수업|시간|회차)|시작일?|개강일?)\\s?(?:은|는|:)?\\s*' + DT).exec(T);
      if (!cnt || !st || !rule || (T.match(new RegExp(DT, 'g')) || []).length !== 1) return null;
      var one = days([st.slice(0)]), N = +(cnt[1] || cnt[2]); if (!one || N < 2 || N > 60) return null;
      rep = rule[3] === '매주' ? 'weekly' : rule[3] === '격주' ? 'biweekly' : rule[1] === '마지막' ? 'monthlyLast' : 'monthlyNth';
      if (WD[rule[4] || rule[2]] !== dow(one[0]) || rep === 'monthlyNth' && ({ 첫: 1, 둘: 2, 두: 2, 셋: 3, 세: 3, 넷: 4, 네: 4 }[rule[1]] || +rule[1]) !== Math.floor((+one[0].slice(8) - 1) / 7) + 1 || rep === 'monthlyLast' && lastOf(+one[0].slice(0, 4), +one[0].slice(5, 7), dow(one[0])) !== one[0]) return null;
      dates = occ(tidy({ kind: 'meet', title: 'x', date: one[0], repeat: rep }), one[0], addDays(one[0], 400 + N * 31)).slice(0, N).map(function (o) { return o.date; });
      rows = [{ rest: '' }]; head = head.replace(st[0], ' ').replace(cnt[0], ' ');
    }
    function gen(k) { return occ(tidy({ kind: 'meet', title: 'x', date: dates[0], repeat: k }), dates[0], dates[dates.length - 1]).map(function (o) { return o.date; }); }
    var moves = {};
    if (!rep) rep = ['monthlyNth', 'monthlyLast', 'biweekly', 'weekly', 'monthlyDate'].filter(function (k) { return gen(k).join() === dates.join(); })[0];
    if (!rep) return null; // 들쭉날쭉한 날은 하나씩 넣는 쪽이 정확하다
    // 한 번에 내는 돈: 멤버십, 시즌, 수강료처럼 전체 값이라고 적힌 줄에 금액이 하나일 때만
    var pay = null, ML = head.split('\n').filter(function (x) { return /멤버십|시즌|수강료|이용료|등록비|전체\s?(?:회비|참가비|금액)|\d\s?회\s?(?:회비|참가비|금액)/.test(x) && scanMoney(x).length; });
    if (ML.length === 1 && scanMoney(ML[0]).length === 1 && !/회당|1회|한\s?번에|매달|매월|월\s?회비|보증금|할인/.test(ML[0])) pay = scanMoney(ML[0])[0].v;
    if (!pay && scanMoney(head).length) return null;
    var body = head.split('\n').filter(function (x) { return !pay || x !== ML[0]; }).join('\n').replace(MO, ' ').replace(/(^|\n)\s*[,.·]+\s*/g, '$1');
    var r = parseAll0(body + '\n일시: ' + iso.apply(null, parts(dates[0])).replace(/^(\d+)-(\d+)-(\d+)$/, '$1년 $2월 $3일') + ' ' + rows[0].rest, nowISO); // 첫날 하나짜리 공지로 바꿔 이름, 시간, 장소를 읽는다
    if (r.items.length !== 1 || r.items[0].kind !== 'meet') return null;
    var x = r.items[0]; x.date = dates[0]; x.repeat = rep; x.until = dates[dates.length - 1]; x.moves = moves;
    trimItem(x); x.title = tidyName(T, x.title || '', rep).replace(/\s*(?:새\s?)?시즌(?:\s?\d+)?(?:\s?(?:안내|공지|일정))?$|\s새$/, ''); if (!x.title) return null;
    x.ask = (x.ask || []).filter(function (a) { return a.f !== 'date' && a.f !== 'repeat' && a.f !== 'until' && a.f !== 'fee'; }); x.notes = (x.notes || []).filter(function (a) { return a.f !== 'date' && a.f !== 'repeat'; });
    if (pay) x.pass = { amount: pay, from: dates[0], until: x.until };
    x.type = typeOf(T) !== 'etc' && x.type === 'etc' ? typeOf(T) : x.type; r.season = dates.length; r.onlyOne = false; r.left = [];
    return r;
  }
  /* "매월 둘째 일요일 … 첫 봉사는 1월 10일"은 모임 하나다. 되풀이 모임과, 그 규칙에 맞는 '첫' 날로 읽힌 것을 합친다 */
  function joinFirst(T, r) {
    var rep = r.items.filter(function (x) { return x.kind === 'meet' && x.repeat && x.repeat !== 'none' && validDate(x.date); }); if (rep.length !== 1) return; rep = rep[0];
    r.items = r.items.filter(function (y) {
      if (y === rep || y.kind !== 'meet' || y.repeat !== 'none') return true;
      if (!y.date && !y.time && !y.place && /휴관|휴무|휴강|쉬는|쉽니다|수업\s?없|모임\s?없/.test(T)) return false;
      if (!validDate(y.date) || !new RegExp('(?:첫|시작|개강)[^\\n.]{0,16}?0?' + parts(y.date)[1] + '\\s?(?:월|[\\/.])\\s?0?' + parts(y.date)[2] + '(?!\\d)').test(T)) return true;
      var a = tidy(Object.assign({}, rep, { id: 'x', title: 'x', until: null })), hit = a && occ(a, rep.date, addDays(rep.date, 200)).some(function (o) { return o.date === y.date; });
      if (!hit || y.time && rep.time && y.time !== rep.time) return true;
      ['time', 'end', 'place', 'fee', 'prep'].forEach(function (f) { if (!rep[f] && y[f]) { rep[f] = y[f]; rep.ask = (rep.ask || []).filter(function (q) { return q.f !== f; }); } });
      rep.date = y.date; return false;
    });
  }
  function placeBefore(T) { var m = /(?:^|[\n.,!?] ?)((?:[가-힣A-Za-z0-9]+ ){0,2}[가-힣A-Za-z0-9]+)에서(?=\s)/.exec(T); return m && PLACE_END.test(m[1]) ? m[1] : ''; }
  function parseAll(text, nowISO) { var r = parse1(text, nowISO); if (r.items.length) unsure(normalize(text), r, (nowISO || today()).slice(0, 10)); return r; }
  /* 자신 없음 알아채기: 무엇이 맞는지 정하지 않는다. 고른 값과 다투는 말이 글에 남아 있거나 고른 까닭이 드러나지 않으면 그 칸에 "맞나요?"를 단다.
     후보가 하나뿐인 짧은 글에는 다툴 말이 없어서 저절로 조용하다 */
  /* 지난 일을 말하는 토막("오늘 수업은 잘 마쳤고")인가. 거기에만 나온 말은 약속의 이름이 아니다 */
  var PAST = /마쳤|마무리(?:했|됐|되었)|끝났|끝냈|다녀왔|즐거웠|재[미밌]있?었|좋았(?!던)|고생|수고|감사했|반가웠|뵀|만났|모였|참석해\s?주셔/;
  function selfName(T) { return clubName(T) || (/(?:^|[\n.!~]\s*)((?:[가-힣A-Za-z0-9]{1,8}\s){0,2}[가-힣A-Za-z0-9]{0,8}(?:반|모임|클럽|크루|스터디|동호회|동아리|교실))(?:은|는|이|가)\s[^\n.]*(?:요일|마다|매[주월])/.exec(T) || [])[1]; } // "○○반은 목요일마다 …"
  function pastOnly(T, v) {
    var i = -1, n = 0; if (!v) return false;
    while ((i = T.indexOf(v, i + 1)) >= 0) { n++; if (!PAST.test(T.slice(i + v.length).split(/[.!?~\n]|고요?,?\s(?=\S+\s)|는데요?\s/)[0] + (/^[^.!?~\n]*?(?:쳤|났|냈|왔|웠|었|았|했|셨)고/.exec(T.slice(i + v.length)) || [''])[0])) return false; }
    return n > 0;
  }
  /* 말없이 틀리기 쉬운 이름과 장소를 마지막으로 바로잡는다. 바로잡을 근거가 없으면 비우고 묻는다 */
  function rename(T, r) {
    var its = r.items, head = /^[^가-힣A-Za-z0-9\[【]*[\[【]([^\]】\n]{2,24})[\]】]/.exec(T), L = T.split('\n');
    // "‘산책 친구들’에 새 일정이 올라왔어요": 앱 이름이 아니라 따옴표 안이 모임이다
    var app = /['"\[「『<]([^'"\]」』>\n]{2,24})['"\]」』>]\s?(?:모임|채널|그룹)?(?:에서|에)\s(?:새로운\s|새\s?)?(?:일정|정모|모임|번개|이벤트)/.exec(T);
    its.forEach(function (x) {
      x.check = x.check || []; x.ask = x.ask || [];
      var ask = function (f, q, opts) { x[f] = ''; x.check = x.check.filter(function (c) { return c !== f; }); if (!x.ask.some(function (a) { return a.f === f; })) x.ask.push({ f: f, q: q, opts: opts || [] }); };
      if (x.kind !== 'meet') {
        // "윌라 오디오북 결제 내역서" 아래의 "이용권: 무제한 듣기 1개월권"은 상품 이름이다
        var h = /^[^가-힣A-Za-z0-9\n]*([가-힣A-Za-z0-9+][^\n:|\[\]]{1,18}?)\s(?:정기\s?)?(?:결제|구독|이용|구매)\s?(?:내역서?|영수증|명세서|안내|확인서)\s*$/.exec(L[0]), one = /(?:이용권|상품|요금제|플랜)[^:：\n]{0,4}[:：]\s*([^\n]+)/.exec(T);
        if (its.length === 1 && h && one && x.title && L[0].indexOf(x.title) < 0 && one[1].replace(/\s/g, '').indexOf(x.title.split(' ')[0]) >= 0 && !/카드|은행|뱅크|페이|스토어|고객|회원|정기|자동|월/.test(h[1])) x.title = h[1];
        if (/(?:^|[^\d])1개월\s?(?:권|이용권)?\s?[(\[]?\s?(?:자동|정기)/.test(T) && !x.repeat) { x.repeat = 'monthly'; x.ask = x.ask.filter(function (a) { return a.f !== 'repeat'; }); }
        return;
      }
      if (app && its.length === 1 && !/^(?:공지|안내|알림)$/.test(app[1]) && (x.title || '').indexOf(app[1]) < 0) { x.title = app[1].trim(); }
      // 맨 앞 [ ] 안은 모임 이름이다. 장소로 읽었으면 이름으로 돌리고, 장소는 혼자 적힌 줄에서만 다시 찾는다
      if (head && x.place && x.place.length > 1 && head[1].indexOf(x.place) >= 0 && T.indexOf(x.place, head[0].length) < 0) {
        var spot = L.slice(1).map(function (l) { return l.replace(/^[^가-힣A-Za-z0-9]+|[\s.!~]+$/g, ''); }).filter(function (l) { return l.length > 1 && l.length < 24 && (PLACE_END.test(l) || /점$/.test(l) || new RegExp('^' + AREA + '(?:\\s|$)').test(l)) && !/\d\s?(?:시|일|원)|[:：]|(?:요|다)$/.test(l); }), club = /크루|클럽|모임|동호회|동아리|스터디|팀/.test(head[1]);
        if (spot.length === 1) x.place = spot[0]; else if (club) ask('place', '어디서 모이나요?'); else x.check.push('place');
        if (club) x.title = head[1].trim(); else if (x.check.indexOf('title') < 0) x.check.push('title');
      }
      // 지난 일을 말하는 토막에서 온 이름
      var ago = /^(?:오늘|어제|그제|엊그제|지난(?:번|주|달)?|저번(?:주|달)?)\s+(?=\S)/;
      if (x.title && (ago.test(x.title) || pastOnly(T, x.title))) {
        var v = x.title.replace(ago, ''), self = selfName(T);
        if (self) { x.title = self; if (x.check.indexOf('title') < 0) x.check.push('title'); }
        else if (v !== x.title && v.length > 1 && !PLAIN_NAME.test(v) && !/^(?:모임|수업|정모|일정|번개|행사|클래스|강의|레슨|저녁|점심|아침)$/.test(v)) { x.title = v; if (pastOnly(T, v) || T.split(v).length < 3) x.check.push('title'); }
        else ask('title', WHAT, nameHints(T).filter(function (s) { return !ago.test(s); }).concat('모임'));
      }
      if (!x.title && !x.mixed && its.length === 1 && x.repeat && x.repeat !== 'none') { var me = selfName(T); if (me && !PLAIN_NAME.test(me)) { x.title = me; x.ask = x.ask.filter(function (a) { return a.f !== 'title'; }); x.check.push('title'); } }
      if (/[가-힣](?:요|니다|라서|어서|아서|해서|는데)[.,!]?\s/.test((x.title || '').replace(/^[월화수목금토일]요\s/, '')) && x.check.indexOf('title') < 0) x.check.push('title'); // 문장이 딸려 온 이름
      if (/^다음\s\S{2}/.test(x.title || '') && !PLAIN_NAME.test(x.title.slice(3)) && !/^(?:수업|정모|번개)$/.test(x.title.slice(3))) x.title = x.title.slice(3);
      // "○○ 동기 여러분~": 부르는 말은 이름이 아니다
      if (x.title && new RegExp('(?:^|\\n)[^가-힣A-Za-z0-9\\n]*' + x.title.replace(RXQ, '\\$&') + '\\s?(?:여러분|분들|님들|가족들|식구들)').test(T) && T.split(x.title).length === 2 && !GROUP_END.test(x.title) && !/[회반부]$/.test(x.title)) ask('title', WHAT, nameHints(T).concat('모임'));
    });
    its.forEach(function (x) {
      var esc = function (s) { return s.replace(RXQ, '\\$&'); }, doubt = function (f) { if (x[f] && x.check.indexOf(f) < 0 && !x.ask.some(function (a) { return a.f === f; })) x.check.push(f); };
      if (x.kind !== 'meet') { // 문장이나 "무료 체험"은 구독 이름이 아니다
        if (x.title && KNOWN_SUB.test(x.title) && /(?:요|\s다)$/.test(x.title)) doubt('title');
        else if (x.title && (/(?:요|[니었았된한]다|니까|는데)[\s.!~]*$/.test(x.title) || /^(?:무료|체험|\d+일)(?:\s|$)/.test(x.title))) {
          var f = /(?:^|\n)[^가-힣A-Za-z0-9\n]*([가-힣A-Za-z][^\n:.,!?]{1,20}?)\s(?:\d+\s?(?:일|주|개월|달)(?:간)?\s)?무료/.exec(T); x.title = '';
          if (f && !/[요다은는을를]$/.test(f[1])) { x.title = f[1]; x.check.push('title'); } else x.ask.push({ f: 'title', q: '무슨 구독인가요?' });
        }
        return;
      }
      // "드디어 초등학교 동창회": 뒤에 모임을 가리키는 말이 붙은 곳은 장소가 아니라 이름의 앞부분이다
      if (x.place && new RegExp(esc(x.place) + '\\s(?:동창회|동문회|동기회|모임|동호회|반창회|학부모)').test(T) && !new RegExp(esc(x.place) + '(?:에서|으로|\\s?[,.\\n]|$)').test(T)) {
        var all = new RegExp('(' + esc(x.place.split(' ').pop()) + '\\s(?:동창회|동문회|동기회|반창회))').exec(T); if (all && !x.title) { x.title = all[1]; x.ask = x.ask.filter(function (a) { return a.f !== 'title'; }); }
        x.place = ''; if (!x.ask.some(function (a) { return a.f === 'place'; })) x.ask.push({ f: 'place', q: '어디서 모이나요?', opts: [] });
      }
      // "강의실 301호로 오지 마세요", "강의실 말고 줌으로"
      if (x.place && !/^온라인/.test(x.place) && new RegExp(esc(x.place) + '(?:으?로|에)?\\s?(?:(?:오|가|모이)지\\s?(?:마|않|말)|말고|아니[고라]|대신)').test(T)) {
        x.place = ''; if (/구글\s?(?:밋|미트)|줌|zoom|온라인|화상|디스코드|게더/i.test(T)) x.place = '온라인'; else x.ask.push({ f: 'place', q: '어디서 모이나요?', opts: [] });
        doubt('place');
      }
      if (x.title && /^(?:새해|올해|내년|드디어|눈\s|비\s|\d+월\s)/.test(x.title) && !/^새해\s?(?:맞이|해돋이|파티|복)/.test(x.title)) doubt('title');
      if (x.title && new RegExp('^(?:아침|점심|저녁|밤|공연|발표|연습|수업|강의)$').test(x.title) && (T.length > 60 || new RegExp(x.title + '[을를]').test(T))) doubt('title');
      if (!validDate(x.date)) return;
      // "1월, 2월, 3월 마지막 주 수요일": 달을 죽 적은 것은 매달 같은 때 되풀이한다는 말이다
      var y = +x.date.slice(0, 4), late = function (m) { return m < +x.date.slice(5, 7) ? y + 1 : y; }, ml = /((?:\d{1,2}월(?:\s?[,·와과]\s?|\s)){1,}\d{1,2}월)\s?(마지막|첫째|둘째|셋째|넷째)\s?주?\s?([월화수목금토일])요일/.exec(T);
      if (ml && (!x.repeat || x.repeat === 'none')) {
        var mm = ml[1].match(/\d+/g).map(Number), e = mm[mm.length - 1], n = { 첫째: 1, 둘째: 2, 셋째: 3, 넷째: 4 }[ml[2]], w = '일월화수목금토'.indexOf(ml[3]), end = n ? nthOf(late(e), e, w, n) : nthOf(late(e), e, w, 5) || nthOf(late(e), e, w, 4);
        if (mm.every(function (q, i) { return !i || q === mm[i - 1] % 12 + 1; }) && end > x.date) { x.repeat = n ? 'monthlyNth' : 'monthlyLast'; x.until = end; }
      }
      if (x.repeat && x.repeat !== 'none') {
        var o = tidy(Object.assign({}, x, { id: 'x', title: 'x', notes: {} })), at = function (a) { return iso(late(+a[1]), +a[1], +a[2]); };
        // "2월 25일 공연으로 마무리"
        var fin = /(\d{1,2})월\s?(\d{1,2})일[^\n.!?]{0,14}(?:마무리|마지막|종강|종료|끝)/.exec(T);
        if (fin && !x.until && validDate(at(fin)) && at(fin) > x.date) { x.until = at(fin); }
        // 끝나는 달만 적혔어도 날짜를 다 적어 두었으면 적힌 마지막 날에 끝난다
        if (x.until && o) { var days = occ(Object.assign({}, o, { until: x.until }), x.date, x.until), z = days.length && days[days.length - 1].date; if (z && z < x.until && days.length > 1 && new RegExp('(?:^|\\D)' + +z.slice(5, 7) + '(?:\\/|\\.|월\\s?)' + +z.slice(8) + '(?!\\d)').test(T)) x.until = z; }
      }
    });
    its.forEach(function (x) { if (x.kind === 'meet' && x.title && /^(?:다음|이번)\s(?:모임|수업|정모|번개|일정)$/.test(x.title)) { x.title = ''; x.check = x.check.filter(function (c) { return c !== 'title'; }); x.ask.push({ f: 'title', q: WHAT, opts: ['모임'] }); } });
    // 한 건만 읽었는데 "이번 달 스터디는 … 하고요, 수료 파티는 …"처럼 날짜와 시간이 붙은 토막이 둘이면 더 있다고 알린다
    if (its.length === 1 && its[0].kind === 'meet' && !CHANGED.test(T) && (T.match(new RegExp('\\d{1,2}\\s?(?:월\\s?|\\/)\\d{1,2}[^\\n.!?\\d]{0,12}?' + T_SRC, 'g')) || []).length > 1 && /[은는]\s[^\n]*(?:하고요?|이고요?|있고요?),?\s[^\n]*[은는]\s/.test(T)) r.onlyOne = true;
  }
  function unsure(T, r, now) {
    rename(T, r);
    var its = r.items, ev = evidence(T, its, now), L = T.split('\n'), many = its.length > 1, cd = ev.cand;
    var talk = L.filter(function (l) { return /[?？]|[ㅋㅎㅇㅠ]{2}/.test(l); }).length > 0 && L.filter(function (l) { return /^\s*(?:\[?[가-힣A-Za-z]{1,6}\]?\s?[:：]\s*)?(?:[ㅇㄴㄱㅋ]{2,}|그럼|그래|좋아|좋지|굿|오케이|ok|콜|넵|네[ ,!~]|응|아 |오 |헐|나도|나는|난 )/i.test(l); }).length > 0; // 여럿이 주고받은 말
    var turn = /쉬|쉽니|휴[강관무]|빼고|제외|말고|대신|늦[춰추췄출]|미[뤄루룹뤘룰]|당[겨기깁]|옮[기겨깁긴길]|바[뀌뀐뀝꿔]|변경|원래|기존|취소|아니[고라]|만\s?(?:예외|특별)/.test(T.replace(/(?:비|우천|눈|폭우)(?:가|이)?\s?(?:오|시)[^\n.]*/g, '')), off = /취소(?:해야|할|하자|해\s?줘|돼|되어|되었|됐|합니다|해요)|(?:열리|진행되|진행하|모이)지\s?(?:않|못)|않게\s?되|못\s?(?:하게|열|모이|합)|안\s?(?:합니다|해요|모여|열)|무산|미달|환불|없던\s?(?:일|걸)/.test(T);
    if (L.filter(function (l, i) { return /^\s*(?:[①-⑳]|\d\s?[.)]\s|[-•■▶▪*]\s)/.test(l) && /[매격]\s?[주월달]|\d/.test(l) && (cd.date.concat(cd.day).some(function (c) { return c.ln === i && !c.due; }) || /매[주월달]|격주/.test(l)) && (cd.time.some(function (c) { return c.ln === i && !c.due; }) || scanMoney(l).length); }).length > its.length) r.onlyOne = true; // 줄마다 일정이 있는데 덜 읽었다
    its.forEach(function (x, n) {
      x.check = x.check || []; x.ask = x.ask || [];
      var meet = x.kind === 'meet', ln = ev.lines[n], O = many && ln >= 0 ? L[ln] : T, was = x.was || {}, rep = x.repeat && x.repeat !== 'none', W = function (c) { return T.slice(c.a, c.b); }, pre = function (c, k) { return T.slice(Math.max(0, c.a - k), c.a); }, post = function (c, k) { return T.slice(c.b, c.b + k); };
      var asked = function (f) { return x.ask.some(function (a) { return a.f === f; }); }, doubtful = function (f) { if (x[f] && !(Array.isArray(x[f]) && !x[f].length) && !asked(f) && x.check.indexOf(f) < 0) x.check.push(f); };
      var ones = many && !meet && cd.date.every(function (c) { return c.ln === cd.date[0].ln; }), own = function (c) { return !many || c.ln === ln || ones; }, tag = function (c, k) { return new RegExp('^[^가-힣A-Za-z]*(?:' + k + ')[^:：\\n]{0,6}[:：]').test(L[c.ln]); };
      var gone = function (c) { for (var k = 1; k < 100; k++) if (/월|[.\/]|[a-z]/i.test(W(c)) && c.ok(addDays(now, -k))) return true; }; // 지난 날
      if (meet && x.place) fixPlace(T, x);
      if (meet && !x.mixed && !talk) x.check = x.check.filter(function (f) { return !(f === 'title' && (!/\[[^\]\n]{2,}\]/.test(T) || T.indexOf('[' + x.title) >= 0 || !x.title.indexOf((/\[([^\]\n]{2,})\]/.exec(T) || [])[1])) && firmTitle(T, x) || f === 'place' && x.place && firmPlace(T, x)); });
      if (off || turn && many && its.some(function (y) { return y !== x && y.title === x.title; })) ['title', 'date'].forEach(doubtful);
      if (talk) ['title', 'date', 'time', 'place'].forEach(doubtful);
      // 날짜: 고른 날과 맞지 않는 날이 남았다
      var days = cd.date.concat(cd.day.filter(function (c) { return cd.date.indexOf(c) < 0; })).filter(function (c) { return own(c) && !c.due && !/^\s?오늘/.test(W(c)); }), mine = [x.until, x.prepDue, x.trialEnds].concat(x.skips || [], meet && rep && x.date && days.some(function (c) { return c.ok(x.date) && /\d/.test(W(c)); }) ? occ(tidy(Object.assign({}, x, { id: 'x', title: 'x', notes: {} })), x.date, addDays(x.date, 200)).map(function (o) { return o.date; }) : []).filter(Boolean);
      var odd = !x.date ? [] : days.filter(function (c) { return !gone(c) && !(was.date || []).some(c.ok) && !c.ok(x.date) && !mine.some(c.ok) && !(x.raise && x.raise.from && c.ok(x.raise.from)) && !(many && its.some(function (y) { return y !== x && y.date && c.ok(y.date); })) && !/^\s?(?:\([^)]*\)|[월화수목금토일]요일)?\s?(?:은|는|엔|에|까지|도)?\s?(?:쉬|쉽|휴[강무]|마감|도착|출발|발송|배송|끝|체험|무료|전까지)/.test(post(c, 24)) && !/(?:주문|가입|신청|시작|접수|배송|마감)\s?(?:날짜|일자|일)?\s*[:：]?\s*$/.test(pre(c, 12)); });
      var turn0 = off || /(?:에서|→|->|대신|말고|아니고|미[뤄룹루]|연기|변경)/.test(T);
      if (x.date && odd.length && !(!meet && x.trialEnds && x.date === addDays(x.trialEnds, 1)) && !(days.some(function (c) { return c.ok(x.date) && (tag(c, '일\\s*시|날짜|일자|때|언제|(?:첫\\s?|다음\\s?)?결제일|결제\\s?예정일|다음\\s?결제') || meet && /(?:다음\s|첫\s|첫날|개강|시작)[^\d\n.!?]{0,14}$/.test(pre(c, 20)) && !turn0 || !meet && /(?:다음|예정|갱신|next|renews?)[^\d\n]{0,14}$/i.test(pre(c, 22))); }))) doubtful('date');
      if (x.date && (!days.some(function (c) { return c.ok(x.date) || x.trialEnds; }) || days.some(function (c) { return c.ok(x.date) && /^[^\n.!?]{0,20}(?:쉬|쉽|휴[강관무])|^\s?말고/.test(post(c, 24)); }) || rep && turn && !days.some(function (c) { return c.ok(x.date) && /\d/.test(W(c)); }))) doubtful('date');
      if (meet) {
        // 되풀이: 되풀이한다는 말이 남았거나, 몇째 주라는 말과 고른 주기가 다르다
        var often = /매\s?[주월달]|격주|[가-힣]요일마다|주마다|달마다|every\s|weekly|monthly|biweekly/i.test(O), nth = /(?:첫|둘|셋|넷|\d)째\s?주?|마지막\s?(?:주|[월화수목금토일]요일)/.test(O);
        if (often && !rep || rep && nth && !/^monthly/.test(x.repeat)) doubtful('repeat');
        // 이름: 시키는 말이거나 문장이 잘린 것이다
        if (/(?:[해하]|하며|하고|니다|세요|까지|부터|에서|마다|[은는을를])$|^[@#|]|니다|\d\s?(?:월|일|시|원)|^[가-힣]{1,4}[는던]\s/.test(x.title.replace(/(^|[\s\]»)])\d{1,2}월(?=\s(?:첫\s|정기\s?)?[가-힣]*(?:모임|산행|출사|상영회|시음회|감상회|세미나|독서|합평|정모|마지막\s출사)|$)/, '$1'))) doubtful('title');
        if (/^(?:모임일|행사일|공연|발표|아침|동아리|동호회|클럽|크루|소모임|모임명|일정)$/.test(x.title)) doubtful('title');
        if (many && ln >= 0 && L[ln].indexOf(x.title) < 0 && /^[^가-힣A-Za-z\n]*[가-힣][^|\d]*\|/.test(L[ln])) doubtful('title');
        if (x.place && /니다|날짜|안내/.test(x.place)) doubtful('place');
        // 시간도 장소도 없으면 모임이 아닐 수 있다
        if (!x.time && !x.place) ['title', 'date'].forEach(doubtful);
        if (/(?:실|장|역|관|홀|센터|카페|층|파크|공원)$/.test(x.title) && !/교실$|모임|클럽|크루|동호회/.test(x.title)) ['title', 'place'].forEach(doubtful); // 이름이 아니라 곳이다
        var ts = cd.time.filter(function (c) { return own(c) && !c.due && !c.end && !/마감|제출/.test(L[c.ln]) && !/^\s?(?:말고|아니[고라]|\d*분?(?:부터|에)\s?(?:다시\s?)?(?:입장|문|톡|공지|올|엽))/.test(post(c, 14)) && !/(?:일출|일몰|입장|문)[이은]?\s?$/.test(pre(c, 6)); });
        if (x.time && ts.some(function (c) { return !c.ok(x.time) && !(x.end && c.ok(x.end)) && !(was.time && c.ok(was.time)); }) && !ts.some(function (c) { return c.ok(x.time) && tag(c, '일시|시간|때|언제'); })) doubtful('time');
        if (x.place && !/^온라인/.test(x.place) && !firmPlace(O, x)) { // 이름표가 있거나, "…에서"이거나, 날짜와 시간 바로 뒤에 혼자 한 토막으로 적혔을 때만 믿는다
          var NQ = function (s) { return s.replace(/["'“”‘’]/g, ''); };
          var alone = new RegExp('(?:^|[\\n,./:|·)!~]\\s*|\\n[^가-힣A-Za-z0-9\\n]*|(?:장소|위치|곳)(?:는|은)\\s?|' + T_SRC + '\\s*(?:에|부터)?\\s+|요일\\s+|일\\s+' + (x.title ? '|' + x.title.split(' ').pop().replace(RXQ, '\\$&') + '\\s+' : '') + ')' + x.place.replace(RXQ, '\\$&') + (/\s\S*(?:카페|[가-힣](?:장|실|관|점|홀)|센터|도서관|책방|공방|식당)$/.test(x.place) ? '(?=\\s|$|[\\n,./(!~?|·)])' : '\\s?(?:앞|입구)?\\s*(?=$|[\\n,./(!~?|·)]' + (x.title ? '|' + x.title.replace(RXQ, '\\$&') + '(?=\\s|$|[.,!~])' : '') + ')')).test(NQ(O));
          var B = NQ(O).indexOf(x.place) < 0 ? NQ(T) : NQ(O), pi = B.indexOf(x.place), pl = pi < 0 ? '' : L[(B === NQ(O) && many && ln >= 0 ? ln : 0) + B.slice(0, pi).split('\n').length - 1], after = pi < 0 ? '' : B.slice(pi + x.place.length, pi + x.place.length + 8);
          if (/\d\s?시|요일|일정|정리|안내|공지/.test(x.place) || !/^[^가-힣A-Za-z]*(?:(?:집결|모임|행사)?\s?장\s*소|위치|곳|어디|구장|모이는\s?곳|집결지)(?:[^:：\n]{0,6}[:：|]|\s)/.test(pl) && !/^(?:\s?\([^)]*\))?\s?(?:에서|으로|로\s|에\s|입니다|이에요|예요|집결|집합|입구로)/.test(after) && !/[@📍]/.test(pl) && !alone || many && ln >= 0 && pl !== L[ln] && !/장소|에서/.test(pl)) doubtful('place');
        }
        if (rep && !x.until && !asked('until') && /마지막(?!\s?(?:주|[월화수목금토일]요))|종강|총\s?\d|\d\s?회차|한\s?달\s?(?:동안|간)|시즌|마무리|까지/.test(T.replace(/[^\n]*(?:신청|접수|마감|입금|회신|댓글|올려|제출|보내)[^\n]*/g, ''))) x.ask.push({ f: 'until', q: '언제까지 하는 모임인가요?', opts: [] });
      } else {
        if (!x.amount && cd.time.some(own)) { r.onlyOne = true; ['title', 'date'].forEach(doubtful); } // 금액은 없고 시간이 있으면 결제가 아니라 모임일 수 있다
        var won = scanMoney(T).filter(function (m) { return !NOTPAY.test(T.slice(Math.max(0, m.s - 14), m.s)) && !/(?:누적|잔액|남은\s?돈)[^\d]{0,4}$/.test(T.slice(Math.max(0, m.s - 9), m.s)); }), vs = won.map(function (m) { return m.v; }).filter(function (v, i, l) { return l.indexOf(v) === i; });
        if (!many && vs.length > 1 && !x.raise && !(vs.length === 2 && won.some(function (m) { return m.v === x.amount && /(?:에서|→|->|변경(?:\s?후)?|결제\s?금액|인상)\s*[:：]?\s*(?:월|연)?\s*[₩$]?\s?$/.test(T.slice(Math.max(0, m.s - 14), m.s)); }))) doubtful('amount');
        if (/은행|뱅크|카드|페이|농협|신협|증권|금고|[|:]|\d\s?(?:월|일|원)|영수증|주문|안내|알림|결제|출금|이체|에서|니다/.test(x.title)) doubtful('title');
        if ((/연\s?[\d,]+\s?(?:원|만)|연간|매년|year|annual|\/\s?년|[^\d]1년|12개월/i.test(O) ? 'yearly' : 'monthly') !== x.repeat || /연간|연\s?\d|매년|1년/.test(O) && /월\s?\d[\d,]*\s?(?:원|만)|매월|매달|월납|다달이/.test(O)) doubtful('repeat');
        if (x.date && x.date <= now && /매[월달]\s?\d|다음|예정/.test(T)) doubtful('date');
      }
    });
  }
  /* "오늘 모임 다들 고생 많으셨어요!", "지난주 토요일에 다녀왔는데 …": 지난 일을 말하는 토막을 지운다 */
  function dropPast(t) { // 앞으로의 날짜가 남을 때만. 다 지난 이야기면 원래대로 읽어 넣지 않는다
    var gone = false, a = String(t || '').split(/(\n|[.!?~]+(?=\s)|(?:고요?|는데요?),?(?= ))/), rest = a.map(function (s, i) { // 짝수는 토막, 홀수는 그 끝
      if (i % 2) { var g = gone; gone = false; return g && s !== '\n' ? ' ' : s; }
      gone = /^[^가-힣A-Za-z0-9\[]*(?:오늘|어제|그제|엊그제|지난\s?(?:번|주|달)?|저번\s?(?:주|달)?)\s?[가-힣]/.test(s) && PAST.test(s + (a[i + 1] || '')); return gone ? '' : s;
    }).join('');
    return /\d\s?(?:월|일|\/\s?\d)|요일|내일|모레/.test(rest) && new RegExp(T_SRC).test(rest) ? rest : t;
  }
  function parse1(text, nowISO) {
    if (!jsonish(text)) text = dropPast(text);
    if (jsonish(text)) return { items: [], skip: 'json' };
    var sn = season(text, nowISO); if (sn) { sn.items.forEach(function (x) { if (x.place && !/^온라인/.test(x.place) && (broken(normalize(text), x.place.split(' ')[0]) || normalize(text).indexOf(x.place) < 0)) x.place = placeBefore(normalize(text)); }); return sn; }
    var r = parseAll0(text, nowISO), T = normalize(text), day = (nowISO || today()).slice(0, 10);
    // "1/12 레슨은 휴강입니다"와 다른 날 모임이 한 글에 있으면 취소된 줄만 떼고 읽는다
    if (!r.items.length && r.skip === 'cancel') {
      var CL = /취소|휴강|쉽니다|쉬어/, TS = T.replace(/([.!?~])[ \t]+(?=\S)/g, '$1\n'), cl = TS.split('\n').filter(function (x) { return CL.test(x); }), cd = evidence(cl.join('\n'), [], day).cand.date, rest = T.split('\n').map(function (l) { return CL.test(l) ? l.replace(/([.!?~])[ \t]+(?=\S)/g, '$1\n').split('\n').filter(function (x) { return !CL.test(x); }).join(' ') : l; }).join('\n').trim();
      var q0 = cd.length && rest ? parseAll0(rest, nowISO) : r;
      if (q0.items.length && q0.items.every(function (x) { return x.title && x.date && (x.kind === 'sub' || x.time) && !cd.some(function (c) { return c.ok(x.date); }); })) { r = q0; r.left = (r.left || []).concat('cancel'); }
    }
    // 읽지 못한 줄이 있으면 그 줄을 떼고 다시 읽는다. 넣지 않는다고 알릴 줄의 회비나 이름이 다른 일정에 섞이지 않게 한다
    var un = r.items.length ? evidence(T, r.items, day).unread : [], off = {}; un.forEach(function (u) { off[u.ln] = 1; });
    if (un.length) {
      var a = parseAll0(T.split('\n').map(function (x, i) { return off[i] ? '' : x; }).join('\n'), nowISO), same = a.items.length === r.items.length && a.items.every(function (x, i) { return x.kind === r.items[i].kind && (!r.items[i].date || x.date === r.items[i].date || x.kind === 'sub' && x.amount === r.items[i].amount); });
      if (same) {
        r.items = a.items;
        if (a.items.length === 1 && a.items[0].kind === 'sub' && /\n\s*\n/.test(T)) {
          var b = parseAll0(un.map(function (u) { return u.text; }).join('\n'), nowISO), y = b.items.length === 1 && b.items[0];
          if (y && y.kind === 'meet' && y.date && y.time && y.title) r.items = [y].concat(r.items);
        }
      }
    }
    var sm = /(\d{1,2})\s?(?:월|\/)\s?\d{1,2}(?:(?!\d{1,2}\s?(?:월|\/)\s?\d)[\s\S])*?같은\s?달\s?(\d{1,2})일/.exec(T); // "1월 16일 … 같은 달 28일"
    if (sm) r.items.forEach(function (x) { if (validDate(x.date) && +x.date.slice(8) === +sm[2] && +x.date.slice(5, 7) !== +sm[1]) { var yy = +day.slice(0, 4) + (+sm[1] < +day.slice(5, 7) ? 1 : 0); if (+sm[2] <= dim(yy, +sm[1])) { x.date = iso(yy, +sm[1], +sm[2]); x.notes = (x.notes || []).filter(function (n) { return n.f !== 'date'; }); } } });
    joinFirst(T, r); var nbs = numbered(T); if (nbs && r.items.length && nbs.length > r.items.length) r.onlyOne = true;
    if (/(?:^|[^\d])(\d|두|세|네)\s?(?:건|가지|개)(?:요|이|가|의|를|예요|입니다|\s|[.!~]|$)/.test(T.split('\n').slice(0, 3).join('\n')) && /공지|일정|모임|결제|안내|소식/.test(T.split('\n').slice(0, 3).join('\n'))) { var said = /(\d|두|세|네)\s?(?:건|가지|개)/.exec(T), many = said && (+said[1] || { 두: 2, 세: 3, 네: 4 }[said[1]]); if (many > r.items.length && r.items.length) r.onlyOne = true; } // "이번 주 결제가 2건"인데 하나만 읽었다
    restDays(normalize(text), r.items); r.items.forEach(trimItem);
    r.items.forEach(function (x) { ['title', 'place'].forEach(function (f) { var v = x[f] || ''; if (v.split('"').length % 2) return; x[f] = T.indexOf(v + '"') >= 0 ? v + '"' : v.replace(/"/g, '').trim(); }); }); // 따옴표는 짝을 맞춘다
    headName(T, r.items); r.items.forEach(function (x) { if (x.kind !== 'meet') return; x.title = tidyName(T, x.title || '', x.repeat); var q = /['"‘“]([^'"‘’“”]{2,20})['"’”]$/.exec(x.title); if (q && x.place && x.place.slice(-q[1].length - 1) === ' ' + q[1]) x.place = x.place.slice(0, -q[1].length - 1); }); r.items.forEach(function (x) { tillDay(T, x, r.items.length, day); if (r.items.length === 1) { listedEnd(T, x); meetSpot(T, x); afterCancel(T, x); } });
    r.items.forEach(function (x) { if (x.kind === 'meet' && /역\s?\d+번$/.test(x.place || '')) { var q = T.indexOf(x.place); if (q >= 0 && /^\s?출구/.test(T.slice(q + x.place.length))) x.place += ' 출구'; } });
    var bare = r.items.filter(function (x) { return x.kind === 'meet' && x.title === '모임'; }), tg = (T.match(/(?:[가-힣A-Za-z]{2,12}\s)?\[[^\]\n]{2,20}\]/g) || []).filter(function (x) { x = /\[([^\]]+)\]/.exec(x)[1].trim(); return GROUP_END.test(x) && !PLAIN_NAME.test(x) && !TAG_PLAIN.test(x); });
    if (bare.length === 1 && tg.length === 1) bare[0].title = tg[0].replace(/[\[\]]/g, '').replace(/\s+/g, ' ').trim(); // "트레바리 [뇌과학 클럽] 3회차"
    if (r.items.length) doubt(T, r.items, day);
    if (r.onlyOne) r.items.forEach(function (x) { if (x.kind === 'sub' && r.items.length > 1) ['date', 'amount'].forEach(function (f) { if (x[f] && x.check.indexOf(f) < 0) x.check.push(f); }); });
    (r.maybe || []).forEach(trimItem); return r; }
  function cleanTitle(s) {
    s = s.replace(/\[\s*(Web발신|국외발신|국제발신)\s*\]/g, ' ');
    // 맨 앞 꼬리표는 속말만 남긴다: "[그먼드] 안녕하세요, 와인 모임" → "그먼드 와인 모임"
    s = s.replace(/^[^가-힣A-Za-z0-9\[【]*[\[【]\s*([^\]】\n]{1,24}?)\s*[\]】]\s*/, function (all, x) { return TAG_PLAIN.test(x.trim()) || TAG_PART.test(x.trim()) || /변경|취소|수정/.test(x) ? '' : x + ' '; }).replace(HELLO, '');
    s = pairUp(s);
    s = s.replace(/\s*(결제\s?영수증|영수증|결제\s?완료|예약\s?(?:확정|확인|완료)|예약이\s?확정되었습니다)\s*/g, ' ').replace(/^([^\[\]]*)\]\s*$/, '$1').replace(/^([^\[\]]{2,})\]\s+/, '$1 ');
    s = s.replace(/^[\s\[\]【】<>《》「」『』()#*\-=~·|:,.!?'"▶▷◆◇■□●○★☆✓✔]+|[\s\[\]【】<>《》「」『』(#*\-=~·|:,.!?"▶▷◆◇■□●○★☆]+$/g, '');
    s = s.replace(/^\s*(공지|필독|안내|알림|모집|긴급|중요)\s*[\]】>)]\s*/, '').replace(/^(변경|재|긴급|수정|일정\s?변경|장소\s?변경|시간\s?변경)\s?(공지|안내)\s*[^가-힣A-Za-z0-9]*$/, '').replace(/^\s*(안녕하세요|안녕하십니까|여러분)[!~.,\s]*/, '');
    s = s.replace(/^\d{1,2}월에\s+(?=[가-힣])/, '');
    var prevS;
    do {
      prevS = s;
      s = s.replace(/\s*(공유\s?드려요|공유\s?드립니다|공유\s?(?:합니다|해요|할게요|해\s?드려요|해\s?드립니다)|공지\s?드립니다|공지\s?합니다|공지\s?드려요|안내\s?드립니다|안내\s?드려요|초대\s?합니다|모집\s?합니다|투표\s?합니다|날짜\s?투표|입니다|합니다|해요|할게요|예요|이에요|드립니다|드려요)[.!~\s]*$/, '');
      s = s.replace(/\s*(신청|접수|모집|참가)(을|를)?\s?(받아요|받습니다|받고\s?있어요|해요|합니다|중|중이에요|중입니다|시작)$/, '');
      s = s.replace(/\s*(같이\s?)?(가실|갈|하실|할|오실|올|드실|먹을|보러\s?갈|보실|볼|참여하실)\s?(분|사람|분들)[~!?.\s]*(구해요|모집|있나요|계신가요)?$/, '');
      s = s.replace(/\s*(안내|공지|모집|알림|초대|일정|날짜|일정\s?공유|일정표|시간표|상영표|스케줄|계획표?|정리|모음|신청|접수|등록|(?:(?:시간|장소|날짜|일정|요일|일시)\s?(?:(?:및|[·,\/&])\s?)?){0,2}(?:변경|수정|조정|이동|연기))\s*$/, '').replace(/(모임|스터디|클럽|크루|정모|회식)(이요|요|이구요)$/, '$1').replace(/([^\s])\s+(시즌|정기)$/, '$1').replace(/^(만나는|모이는|하는|여는|열리는|함께\s?하는|같이\s?하는|진행하는|잡았던|잡혔던|예정된|예정됐던)\s+(?=[가-힣A-Za-z])/, '').replace(/[\s~!?.,:·\-]+$/, '').replace(/^[\s~!?.,:·\-]+/, '');
    } while (s !== prevS);
    if (/^(회비|참가비|입장료|[가-힣]{2,4}비)\s?[\d,]+\s?(원|만|천)/.test(s)) return ''; // 돈 이야기는 이름이 아니다
    s = s.replace(/([가-힣]{2,})\s(한|두|세|네|다섯|\d{1,2})\s?번$/, '$1');
    s = s.replace(/\s*(?:일정|안내|목록|계획)?\s?(?:정리|공유)(?:해|하여|했어|합니다|드립니다|드려요|해드려요)*$/, '');
    s = s.replace(/\s+(신청|참여|참석|참가)(하신|하시는|하실|한)\s?(분|회원|멤버).*$/, '');
    s = s.replace(/\s+(치자|하자|가자|보자|먹자|놀자|뛰자)$/, '');
    s = s.replace(/[ㄱ-ㅎㅏ-ㅣ]{2,}/g, ' ').replace(/\s+/g, ' ').trim();
    return pairUp(s).trim().slice(0, 40);
  }
  /* 조사나 말끝이 남아 이름으로 볼 수 없는 말 ("저녁이면", "모임인데") */
  var TAIL_BAD = /(이면|라면|으면|하면|는데|은데|인데|한데|텐데|니까|지만|거나|든지|아서|어서|해서|하게|하러|보다|처럼|라도|이라|까지|부터|에는|에서|으로|하고|이나|인가|할까|을까|먹지|하지|가지|좋겠|같아|싶어|있어|없어|어요|아요|네요|군요|세요|구요|고요|했다|한다|된다|이다)$/;
  /* 어느 모임에나 붙는 말이라 이름이 되지 못하는 것 ("이번 시즌 두 번째 모임", "다음 모임") */
  var PLAIN_NAME = /^(?:(?:이번|다음|지난|저희|우리|새해|올해|내년|첫|마지막|시즌|이번\s?달|이번\s?시즌|(?:첫|두|세|네|다섯|여섯|일곱|여덟|아홉|열|\d{1,3})\s?(?:번째|번|회차|회|차|기)?|\d{1,2}월|달|주|오프라인|온라인|본|챙길|정리|내)\s*)*(?:할\s?일|것|목록|모음|약속\s?모음|계획|계획표|캘린더|달력|스케줄|약속|모임|만남|시즌|일정|행사|모임\s?날|모임\s?일정)?$/;

  /* 사람 이름: 확실할 때만 */
  function findPeople(S) {
    var out = [], t = S.work, m, re;
    // 사람이 아닌 것("고기랑 술", "강아지랑 산책", "운동이랑 저녁")은 넣지 않는다. 틀린 사람을 넣느니 비운다.
    var THING = /^(고기|술|밥|커피|케이크|영화|운동|산책|강아지|고양이|댕댕이|저녁|점심|아침|맥주|소주|와인|막걸리|치킨|피자|라면|떡볶이|국밥|파스타|초밥|회|디저트|빵|차|음료|안주|공부|쇼핑|노래|게임|등산|수영|요가|청소|빨래|숙제|회의|일|과제|책|선물|꽃|사진|짐|장보기|여행|드라이브|카페|전시|공연|콘서트|야구|축구|농구|볼링|당구|낚시|캠핑|수다|이거|그거|저거|이것|그것|뭐|누구|[가-힣]+들)$/;
    function add(n, s, e) { if (THING.test(n)) return; if (n.length < 2 || n.length > 4 || NOT_NAME.test(n) || ACT.test(n) && !/^(엄마|아빠)$/.test(n)) return; if (out.indexOf(n) < 0) out.push(n); if (s !== undefined) t = blank(t, s, e); }
    // 참석: 지수, 민호
    re = /(?:^|\n)[^가-힣\n]*(참석자|참석\s?인원|멤버|함께|같이\s?가는\s?사람|with)\s*[:：]\s*([^\n]+)/gi;
    while ((m = re.exec(S.text))) { if (/\d\s*명/.test(m[2])) continue; m[2].split(/[,、·/]|\s+/).forEach(function (n) { n = n.replace(/[^가-힣]/g, ''); if (n) add(n); }); t = blank(t, m.index, m.index + m[0].length); }
    // 지수랑 민호랑 · 서연이랑 · 엄마하고
    re = /([가-힣]{2,5}?)(이랑|랑|하고)(?=[\s,]|$)/g;
    while ((m = re.exec(S.work))) {
      var n = m[1];
      if (/^[^\n.!?~]{0,24}?(챙겨|챙기|가져|가지고|지참|들고|준비|싸\s?오|필요)/.test(S.work.slice(m.index + m[0].length))) continue; // "만년필이랑 노트 챙겨 오세요"
      if (m[2] === '하고' && !/^\s*(같이|함께|밥|저녁|점심|커피|술|한잔|만나|보기|약속|[가-힣]{2,4}(이랑|랑|하고)\s)/.test(S.work.slice(m.index + m[0].length))) continue;
      if (m[2] === '랑' && /이$/.test(n) && n.length >= 3 && hasBatchim(n.charAt(n.length - 2))) n = n.slice(0, -1);
      if (m[2] === '이랑' && !hasBatchim(n.charAt(n.length - 1))) continue;
      if (m[2] === '랑' && hasBatchim(n.charAt(n.length - 1))) continue;
      if (NOT_NAME.test(n) || n.length > 4) continue;
      add(n, m.index, m.index + m[0].length);
    }
    // 지수 만나기 · 민호를 만나요
    re = /(?:^|[\s,])([가-힣]{2,3})(?:을|를)?\s?만(?:나|날|남)/g;
    while ((m = re.exec(S.work))) { if (!/(에|에서|때|쯤|으로|이랑|랑|하고|같이|함께|다시|자주|직접|먼저|잠깐|그때|한번|요일|에게|한테|서로|처음|오늘|내일|모레|주말|저녁|점심|아침|이따)$/.test(m[1]) && !/(을|를)$/.test(m[1])) add(m[1]); }
    // 서연아, 지수야 (글 맨 앞에서 부를 때)
    m = /^\s*([가-힣]{2,3})(아|야)(?=[\s,!~])/.exec(S.work);
    if (m && ((m[2] === '아') === hasBatchim(m[1].charAt(m[1].length - 1)))) add(m[1], m.index, m.index + m[0].length);
    S.work = t;
    return out;
  }

  /* 회비 */
  function findFee(S) {
    // "월회비 4만원", "회비는 한 달에 4만원", "회비 월 40,000원"은 갈 때마다가 아니라 한 달에 한 번 내는 돈이다
    function feeBy(m) { return /(월|매달|달마다|한\s?달(?:에|치)?)\s?$/.test(S.work.slice(Math.max(0, m.index - 6), m.index)) || /(월|매달|매월|한\s?달(?:에)?)\s?[\d일이삼사오육칠팔구만]/.test(m[0]) || /^\s?\(?\s?(\/\s?월|매달|매월|한\s?달)/.test(S.work.slice(m.index + m[0].length)) ? 'month' : undefined; }
    var re = new RegExp('(회비|참가비|참석비|참여비|간식비|다과비|재료비|연습실비|대관비|장소비|강습비|수업료|레슨비|교재비|이용료|등록비|가입비|활동비|식비|밥값|비용|입장료|전석|티켓|가격|금액|수강료|대관료)\\s*(?:은|는)?\\s*[:：]?\\s*(?:일단|우선|회당|1회|한\\s?번에|매회|매달|매월|한\\s?달에?|월|1인|인당|1인당|각)?\\s*(' + WON_RE + ')', 'g'), m, got = null;
    var re0 = /(회비|참가비|참석비|참여비|비용|입장료)\s*(?:은|는)?\s*[:：]?\s*(무료|없음|없어요|없습니다|X|0원)/;
    while ((m = re.exec(S.work))) {
      var v = parseWon(m[2]);
      if (v === null) continue;
      if (!/원|만|천/.test(m[2])) continue;
      if (/(보증금|벌금|지각|결석|노쇼)\s*$/.test(S.work.slice(Math.max(0, m.index - 6), m.index))) continue;
      if (got === null) got = { v: v, raw: m[0], by: feeBy(m) };
      S.work = blank(S.work, m.index, m.index + m[0].length);
    }
    if (!got) { // 회비는 만원
      m = /(회비|참가비|참석비|참여비|간식비|식비|비용|입장료)\s*(?:은|는)?\s*[:：]?\s*(?:1회|회당|인당|1인)?\s*(만|오천|천)\s?원/.exec(S.work);
      if (m) { got = { v: m[2] === '만' ? 10000 : m[2] === '오천' ? 5000 : 1000, raw: m[0], by: feeBy(m) }; S.work = blank(S.work, m.index, m.index + m[0].length); }
    }
    if (!got) { // 1인 3만 5천원
      m = new RegExp('(?:1인|인당|1인당)\\s*(' + WON_RE + ')').exec(S.work);
      if (!m) m = new RegExp('(' + WON_RE + ')\\s?씩').exec(S.work); // 만원씩
      if (m && parseWon(m[1]) !== null) { got = { v: parseWon(m[1]), raw: m[0] }; S.work = blank(S.work, m.index, m.index + m[0].length); }
    }
    var z = re0.exec(S.work); if (z) S.work = blank(S.work, z.index, z.index + z[0].length);
    // 남은 돈 이야기(보증금, 벌금, 계좌)는 이름에 섞이지 않게 지운다
    S.work = S.work.replace(new RegExp('(보증금|벌금|지각|결석|노쇼비?)\\s*[:：]?\\s*' + WON_RE, 'g'), gap);
    return got;
  }

  /* 장소 */
  function findPlace(S, mainLine) { // 앞뒤에 딸려 온 "쯤", "에서", "쪽으로"를 다듬고, 남는 말이 없으면 비운다
    return findPlace0(S, mainLine).replace(/^(?:(?:쯤|경|즈음|정도|에|에서|으로|로|까지|부터|은|는|이|가)(?:에|엔|에는)?(?:\s+|$))+/, '').replace(/\s?(?:쪽|근처|부근)?(?:으로|에서)$|\s쪽$/, '').trim().replace(new RegExp('^(?:(?:기존|이전|전|원래)(?:과|와)?\\s?)?' + SAME + '$'), '').replace(/^.*(?:휴관|휴무|공사|누수|정전|폭설|한파|(?:내부|개인|운영)\s?사정)$/, ''); // "도서관 휴관으로"는 까닭이지 장소가 아니다
  }
  var SAME = '(?:같(?:습니다|아요|음|고요?|이\\s?진행[가-힣]*)|똑같[가-힣]*|동일[가-힣]*|그대로(?:입니다|이에요|예요|이고요?|고요?|요|임)?(?=\\s*(?:[.,!~\\n)]|$))|변[동경](?:\\s?사항)?(?:은|이)?\\s?없[가-힣]*)'; // "장소는 같습니다", "시간 변동 없음"은 안 바뀌었다는 말이다
  function findPlace0(S, mainLine) {
    S.work = S.work.replace(new RegExp('(?:(?:시간|장소|위치|날짜|요일|회비)(?:은|는|도|와|과|이랑)?\\s?(?:[,·]\\s?)?){1,3}(?:모두|전부|다|기존과|이전과|전과|원래와|원래)?\\s?' + SAME, 'g'), gap);
    var TELL = /['"‘“]?[^\s'"‘’“”]{1,14}['"’”]?에서\s?(?=(?:알립|알려|알린|안내|공지|인사|전해|전합|모집))/g; S.work = S.work.replace(TELL, gap); // "봉사단 온기에서 알립니다"는 말한 쪽이다
    var m, t = S.work, TXT = S.live || S.text; // live: 바뀌기 전 것을 지운 글
    if (S.newPlace) return S.newPlace;
    if (S.askPlace) return '';
    function cut(v) {
      v = pairUp(v.replace(/^[^\[【]*[\]】]\s*/, '')).replace(/^\s*(장소|위치)\s*[:：]\s*/, '');
      v = v.replace(/\s*[,/·]\s*(?=(회비|참가비|입장료|준비물|시간|일시|날짜|인원|문의)(\s|[:：은는]|\d)).*$/, '').replace(/^\s*(모두|전부|매번|늘|항상|다|역시|이번에도|똑같이|그대로)\s+/, '').replace(/\s+(그대로|동일|같음)(입니다|이에요|예요|해요)?[.!~\s]*$/, '');
      v = v.replace(/^\s*(?:오전|오후|저녁|아침|낮|밤)?\s?\d{1,2}(?:\s?시(?:\s?\d{1,2}\s?분|\s?반)?|:\d{2})(?:에)?\s+/, '').replace(/\((?:[^)]{14,})\)/g, '').replace(/\s*(입니다|이에요|예요|에서\s?만나요|에서\s?봬요)[.!~]*$/, '').replace(/(호|층|동|점|역|앞|집|실|홀|관)(이야|야|임|요)[.!~]*$/, '$1').replace(/^[\s:：\-·]+|[\s,.\-·!~]+$/g, '');
      return /^(동일|미정|추후|나중|그대로|같은|TBD|내가|제가)/.test(v) ? '' : v.slice(0, 60);
    }
    m = /(?:^|\n)[^가-힣A-Za-z\n]*(장소|위치|어디서|모이는\s?곳|집결지|집결\s?장소|집결|집합\s?장소|집합|모임\s?장소|만나는\s?곳|where|place|location)\s*[:：]\s*([^\n]+)/i.exec(TXT);
    if (m) { S.work = blank(S.work, m.index, m.index + m[0].length); var v = cut(m[2].replace(/^\s*(당일\s*)?(오전|오후|저녁|아침|낮|밤)?\s?\d{1,2}\s?시(\s?\d{1,2}\s?분|\s?반(?![가-힣]))?(까지|에)?\s+/, '')); if (v) return v; return ''; }
    // 바뀐 장소: '달빛포차'였는데 ... '한우마당'으로 바꿨어요 → 한우마당 · 장소는 그대로 등산로 입구 주차장입니다
    m = /['"‘“]([^'"‘’“”\n]{2,20})['"’”]\s?(?:으로|로)\s?(?:바꿨|바뀌|바뀝|변경|옮겼|옮깁|옮겨|이동)/.exec(S.text);
    if (m) {
      S.work = blank(S.work, m.index, m.index + m[0].length);
      var om = /['"‘“][^'"‘’“”\n]{2,20}['"’”]\s?(?:였|이었|에서|이\s?아니)/.exec(S.text); if (om) S.work = blank(S.work, om.index, om.index + om[0].length);
      return m[1].trim();
    }
    m = /(?:장소|위치)(?:는|은|도)\s(?:변동\s?없이|그대로|동일하게|똑같이|전과\s?같이|예전처럼)\s+([^\n.!?~,]{2,30}?)(?:입니다|이에요|예요|에요|임|에서|[.!?~,\n]|$)/.exec(S.text);
    if (m) { S.work = blank(S.work, m.index, m.index + m[0].length); var v0 = cut(m[1]); if (v0) return v0; }
    m = /(?:장소|위치)(?:는|은)?\s?(?:동일|그대로|같음|변동\s?없음|변경\s?없음)\s?\(([^)\n]{2,30})\)/.exec(S.text); // "장소 동일(합정 붓방)"
    if (m) { S.work = blank(S.work, m.index, m.index + m[0].length); return m[1].trim(); }
    // 3번 출구 '솥뚜껑국밥'
    m = /((?:[가-힣A-Za-z0-9]+역\s?)?\d+번\s?출구)\s?(?:앞\s?)?['"‘“]([^'"‘’“”\n]{2,20})['"’”]/.exec(S.work);
    if (m) { S.work = blank(S.work, m.index, m.index + m[0].length); return (m[1] + ' ' + m[2]).replace(/\s+/g, ' ').trim(); }
    // 따옴표로 적은 가게 이름: 장소는 늘 가던 '필름다방' 지하 1층 · '들꽃한정식'으로 예약 · '숯불마당' ㄱㄱ
    var QO = "['\"‘“]", QC = "['\"’”]";
    var q1 = new RegExp('(?:장소|위치)(?:는|은|도)\\s[^\\n]{0,14}?' + QO + '([^\'"‘’“”\\n]{2,20})' + QC + '((?:\\s?(?:지하\\s?)?[A-Z]?\\d+\\s?(?:층|호|번방|관))*)').exec(S.text);
    var q2 = q1 ? null : new RegExp(QO + '([^\'"‘’“”\\n]{2,20})' + QC + '((?:\\s?(?:지하\\s?)?[A-Z]?\\d+\\s?(?:층|호|번방|관))*)\\s?(?:(?:으로|로)\\s?(?:예약|와|오세요|오면|모여|모입|가자|갑니다|가요|정했|잡았)|에서\\s?(?!\\s*(?:\\d|알립|알려|알린|안내|공지|인사|전해|전합|모집))|\\s?ㄱㄱ|\\s?(?:집결|집합))').exec(S.text);
    var qm = q1 || q2;
    if (qm) {
      var moved = /(\d+\s?(?:번방|층|호|관))에서\s?(\d+\s?(?:번방|층|호|관))(?:으로|로)\s?(?:바뀝|바뀌|변경|옮)/.exec(S.text.slice(qm.index, qm.index + qm[0].length + 30));
      var kd = q1 ? null : /(?:^|[\s,])((?:[가-힣A-Za-z0-9]{1,8}(?:동|역|구|가|길)\s)?[가-힣]{0,6}(?:카페|책방|서점|식당|술집|와인바|펍|빵집|베이커리|갤러리|스튜디오|공방|다방|라운지))\s?$/.exec(S.work.slice(0, qm.index)); // 망원동 카페 "온도"
      if (kd) { S.work = blank(S.work, kd.index, qm.index); qm[1] = kd[1] + ' ' + qm[1]; }
      S.work = blank(S.work, qm.index, qm.index + qm[0].length);
      return (qm[1].trim() + (moved ? ' ' + moved[2] : qm[2] || '')).replace(/\s+/g, ' ').slice(0, 60);
    }
    // '장소는 ○○' (쌍점 없이)
    m = /(?:^|\n|[.!?~,]\s)[^가-힣A-Za-z\n]*(?:장소|위치|주소)(?:는|은)\s+(?:늘\s?가던\s|저번에\s?그\s|지난번\s?그?\s?|이번엔\s|이번에는\s)?([^\n.!?~]{2,30}?)(?:입니다|이에요|예요|에요|임|으로\s|에서\s|[.!?~\n]|$)/.exec(S.text);
    if (m && !/^(동일|미정|추후|나중|그대로|같은|같아|같습|같음|같고|똑같|변동|변경|기존|이전과|다시|따로|아직)/.test(m[1].trim())) { S.work = blank(S.work, m.index, m.index + m[0].length); var v1 = cut(m[1]); if (v1) return v1; }
    m = /@\s*([가-힣A-Za-z0-9][^\n,]{1,30})/.exec(t);
    if (m && !/\.(com|kr|net)/.test(m[1])) { S.work = blank(S.work, m.index, m.index + m[0].length); return cut(m[1]); }
    var online = /(온라인|비대면|줌\b|줌으로|zoom|구글\s?밋|google\s?meet|디스코드|discord|게더타운|화상)/i.exec(S.text);
    m = new RegExp('(?:^|[\\s,])((?:' + AREA + '|[가-힣A-Za-z0-9]{1,8}역)(?:\\s\\d+번\\s?출구)?)\\s?(?:쪽|근처|부근)(?:으로|에서)(?=[\\s,.!?~]|$)').exec(S.work); // "역삼 쪽으로 와"
    if (m) { S.work = blank(S.work, m.index, m.index + m[0].length); return m[1]; }
    // 낱말로 쪼개서 장소처럼 끝나는 말을 찾는다
    var best = null, lines = mainLine ? [mainLine] : [];
    S.text.split('\n').forEach(function (ln, i) { var a = S.lineStart[i]; if (!mainLine || a !== mainLine.a) lines.push({ a: a, b: a + ln.length }); });
    var home = /((우리|내|저희|[가-힣]{2,4}네)\s?집)(?=으로|에서|에|\s|$)/.exec(t);
    if (home) { S.work = blank(S.work, home.index, home.index + home[0].length); return home[1]; }
    var GENERIC = /^(카페|식당|공원|집|술집|밥집|맛집|서점|책방|회의실|사무실|도서관|극장|영화관|호텔|학교|교회|역|출구|공간|센터|홀|관|점|룸|동|호|층|바|펍|곱창|삼겹살|국밥)$/;
    function bareOf(w) { w = w.replace(/["']/g, '').replace(/[!~.]+$/, ''); w = w.replace(/(이고요|이구요|이고|인데요|인데|이며)$/, '').replace(/(카페|센터|스튜디오|캠퍼스|학교|아지트)(고|고요|구요)$/, '$1'); if (ROAD.test(w)) return w; var b = w.replace(/(에서|에|입니다|이에요|예요)$/, ''); return ROAD.test(b) ? b : w.replace(/(으로|로|에서|에|입니다|이에요|예요|이야|야|임|[!~.])+$/, ''); }
    function placey(w) { var b = bareOf(w); if (/^\d+\s?(점|개|명|인|장|권|동안|집|바|관)$/.test(b) && !/^\d{3,4}(동|호)$/.test(b) && /^(\d+)(점|개|명|인|장|권|집|바|관)$/.test(b)) return false; return (PLACE_END.test(b) && !PLACE_STOP.test(b) && b.length >= 2) || /^[A-Z]?\d+(층|호|동|룸)$/.test(b); }
    // "물결분식 앞에서 보자", "느티나무카페 창가 자리에서 만나요": 만나는 곳을 바로 말한 글
    var mt = /((?:[가-힣A-Za-z0-9'’]{1,14}\s){0,3}[가-힣A-Za-z0-9'’]{1,14})에서\s?(보자|봐요|봐|보는|보기로|만나|모여|모입|모이|봅시다|봅니다|뵙|뵈|기다릴)/.exec(S.work);
    if (mt) {
      var tk = mt[1].split(/\s+/);
      while (tk.length && (/^(쯤|경|즈음)(에|엔)?$/.test(tk[0]) || /(은|는|이|가|에|도|요|고|때|날|께|랑|하고|나서|까지|부터|서|면|만|엔|로)$/.test(tk[0]) && !/(카페|가게|마을|회관|공원|역)$/.test(tk[0]) || /^\d+\s?(시|분|일|월|명|인|차)|^\d+$|^(반|정각|그럼|우리|다들|일단|내일|오늘|모레|저녁|점심|아침|새벽|오전|오후|이번|다음|주|주말|평일|그날|거기|여기|매주|매월|매달|격주|[월화수목금토일]요일)$/.test(tk[0]) || NOT_NAME.test(tk[0]) || ACT.test(tk[0]))) tk.shift();
      var pv = tk.join(' ');
      if (pv && !/^(창가|자리|안|쪽|앞|입구|로비|집|거기|여기|\s)+$/.test(pv) && !(tk.length === 1 && GENERIC.test(pv)) && /[가-힣A-Za-z]{2}/.test(pv)) {
        var ps = mt.index + mt[1].length - pv.length; S.work = blank(S.work, ps, ps + pv.length); return pv.slice(0, 60);
      }
    }
    lines.forEach(function (L, li) {
      var seg = S.work.slice(L.a, L.b), re = /[^\s,/|()]+/g, toks = [], k;
      var park = /주차|화장실|엘리베이터|흡연/.exec(seg); if (park) seg = seg.slice(0, park.index) + new Array(seg.length - park.index + 1).join(' ');
      while ((k = re.exec(seg))) toks.push({ w: k[0], s: L.a + k.index, e: L.a + k.index + k[0].length });
      for (var i = 0; i < toks.length; i++) {
        var w = toks[i].w, bw = bareOf(w);
        var isPlace = placey(w) || /^\d+번출구/.test(bw) || bw === '출구' && i > 0 && /^\d+번$/.test(toks[i - 1].w) || (/에서$/.test(w) && bw.length >= 2 && !ACT.test(bw) && !NOT_NAME.test(bw) && /^[가-힣A-Za-z0-9]+$/.test(bw));
        if (!isPlace) continue;
        var a = i, b = i, score = 1;
        while (b + 1 < toks.length && toks[b + 1].s - toks[b].e <= 2 && !/[.!?]$/.test(toks[b].w) && !/(에서|으로)$/.test(toks[b].w)) { // 뒤로 잇기
          var nb = bareOf(toks[b + 1].w);
          // "카페 결", "책방 숨": 가게 갈래 바로 뒤의 짧은 말은 가게 이름이다 (거기서 말이 끝날 때만)
          if (VENUE.test(bareOf(toks[b].w)) && S.work.slice(toks[b].e, toks[b + 1].s) === ' ' && /^[가-힣A-Za-z]{1,7}$/.test(nb) && (!ACT.test(nb) || nb === '아침' && b + 2 === toks.length) && !NOT_NAME.test(nb) && !(/(요|다|자|까|함|해|어|아|고|서|며|죠|만|는)$/.test(nb) || nb.length > 2 && /[을를]$/.test(nb)) && !/^(예약|앞|근처|옆|안|안쪽|건너편|창가|자리|집결|집합|입구|도착|출발|확정|미정|예정)$/.test(nb) && (/(에서|이고요?|이구요|이며|인데요?)$/.test(toks[b + 1].w) || /^(\s{2,}|\s*$|\s*[\n,.()!?~\/])/.test(S.work.slice(toks[b + 1].e, L.b)))) { b++; score++; break; }
          if (placey(toks[b + 1].w) || /^([A-Z]|\d{1,2})$/.test(nb) && /(실|룸|홀|코트|구장)$/.test(bareOf(toks[b].w)) || /^(출구|\d+번|\d+번출구|앞|근처|옆|건너편|뒤|맞은편|안|쪽|도보|\d+분|[A-Z]룸|[A-Z]홀|B\d|대극장|소극장)$/.test(nb) || /^['"]/.test(toks[b + 1].w) || (/^['"]/.test(toks[b].w) && !/['"]$/.test(toks[b].w)) || (/^[가-힣A-Za-z0-9]{2,10}(실|홀|룸|방)$/.test(nb) && /(층|호|동|관)$/.test(bareOf(toks[b].w)))) { b++; score++; } else break;
        }
        while (a > 0 && toks[a].s - toks[a - 1].e <= 2 && i - a < 3) { // 앞으로 잇기
          var pw = toks[a - 1].w, pb = bareOf(pw);
          if (/[.!?~]$/.test(pw) || /^\d+차$/.test(pw) || /(하신|했던|하던|말한|드린|주신|이래|이래요|래요|대요|거든|니까)$/.test(pw) || ACT.test(pw) && !(PLACE_END.test(pb) && pb.length >= 4) || NOT_NAME.test(pb) && pb !== '우리' && pb !== '회사' && pb !== '학교' && pb !== '동네') break;
          if (/(은|는|을|를|랑|하고|에서|까지|부터|도|만|요|다|자|에|고|면|서)$/.test(pw) && !new RegExp('^' + AREA + '$').test(pw) && !/(앞|근처|옆|건너편|역|출구|마을)$/.test(pw)) break;
          if (/^(-|보기|가기|하기|관람|구경)$/.test(pw)) break;
          if (/^(그럼|그리고|그러면|이번엔|일단|그|저|이|그대로|똑같이|동일하게|역시|이번에도|늘|항상|원래|새로|다시)$/.test(pw)) { if (pw === '그') a--; break; }
          a--; score += 0.5;
        }
        if (a === b && GENERIC.test(bw)) continue; // '카페' 한마디만으로는 어디인지 알 수 없다
        if (li === 0) score += 0.6;
        if (/^\s*[(（※]/.test(S.text.slice(L.a, L.b))) score -= 1.2; // (누리역 7번 출구 셔틀 운행) 같은 덧붙임
        if (/역|출구|층|호/.test(toks[i].w)) score += 0.3;
        if (!best || score > best.score) best = { a: a, b: b, toks: toks, score: score };
        i = b;
      }
    });
    if (best) {
      var s = best.toks[best.a].s, e = best.toks[best.b].e, line = lineOf(S, s);
      // 역이나 출구로 시작하면 그 줄 끝까지가 가는 길 안내인 때가 많다
      var rest = S.work.slice(e, line.b);
      if (/(역|출구)/.test(S.work.slice(s, e)) && /^[\s,]*(도보|['"]|\d+번|앞|근처)/.test(rest)) { var stop = rest.search(/[.!?]|\s{3,}| (집합|집결|에서|으로)/); e += stop < 0 ? rest.length : stop; }
      // 층·호 뒤에 방 이름이 한두 마디 더 붙고 줄이 끝나면 거기까지 ("101동 1층 경로당")
      var tailW = S.work.slice(e, line.b);
      if (/(층|호|동|관|출구|역)$/.test(S.work.slice(s, e)) && !tailW.trim().split(/\s+/).some(function (w0) { var ax = ACT.exec(w0); return ax && ax[0].trim() === w0 || /(모임|회식|회)$/.test(w0); }) && /^\s[가-힣A-Za-z0-9'’]{2,10}(\s[가-힣A-Za-z0-9'’]{1,8})?\s*$/.test(tailW) && !/(요|다|죠|음|함|임|까지|부터|집결|집합|출발|만남|모임|쪽|근처|앞|에서|으로)\s*$/.test(tailW)) e = line.b - (tailW.length - tailW.replace(/\s+$/, '').length);
      var v = S.text.slice(s, e), qn = /['"‘“]([^'"‘’“”\n]{2,16})['"’”]/.exec(S.text.slice(line.a, line.b));
      if (qn && v.indexOf(qn[1]) < 0 && !/\d\s?시/.test(qn[1])) v = dropJosa(v) + ' ' + qn[1];
      // 가게나 건물 이름 없이 "2층", "창가 자리", "4층 2진료실"뿐이면 어디인지 알 수 없다. 틀리게 넣느니 비운다.
      if (!/\d{3,4}호/.test(v) && dropJosa(v).split(/\s+/).every(function (w0) { return /^(지하|(지하\s?)?[A-Z]?\d+\s?(층|호|동|관|번방|호실)|[A-Z]?\d*번?\s?출구|창가|자리|안쪽|앞|옆|입구|로비|\d+[가-힣]{0,5}(실|룸|관|홀)|[A-Z](룸|홀|코트|관|동))$/.test(w0); })) return '';
      S.work = blank(S.work, s, e);
      v = cut(dropJosa(v).replace(/^(그|저|이)\s+/, ''));
      if (online && v.indexOf(online[1]) < 0 && !/링크/.test(v)) return v;
      return v;
    }
    // 가게 갈래를 몰라도 동네 이름으로 시작하고 거기서 말이 끝나면 장소다
    if (!online) for (var li2 = 0; li2 < lines.length; li2++) {
      var L2 = lines[li2], sg = S.work.slice(L2.a, L2.b), ar = new RegExp('(^|[\\s,|/(@:-])((?:[A-Za-z]{2,10} )?' + AREA + '(?: (?!그대로)[가-힣A-Za-z0-9]{1,10}){0,2})(?=\\s*(?:그대로|동일|$|[,|/)!~.]| -|\\s{2}))', 'g'), am;
      while ((am = ar.exec(sg))) {
        var ws = am[2].split(' ');
        if (ws.slice(1).some(function (w) { return ACT.test(w) || NOT_NAME.test(w) || /(요|다|자|까|함|해|서|며|죠|는|[^마]을|를|쪽|갈)$/.test(w) || /^\d+$|^(근처|쪽|갈|가자|투어|나들이|집결|집합|확정|미정|예정|아니고|말고)$/.test(w) && w !== '근처'; }) || li2 > 0 && lines.length > 1 && ws.length < 2) { ar.lastIndex = am.index + am[1].length + am[2].length; continue; }
        var p2 = L2.a + am.index + am[1].length; S.work = blank(S.work, p2, p2 + am[2].length); return am[2];
      }
    }
    if (online) { var ol = lineOf(S, online.index), par = /\(([^)]{1,14})\)/.exec(ol.text.slice(online.index - ol.a)); S.work = blank(S.work, online.index, online.index + online[0].length); return '온라인' + (/줌|zoom/i.test(online[1]) ? ' (줌)' : /구글|google/i.test(online[1]) ? ' (구글밋)' : /디스코드|discord/i.test(online[1]) ? ' (디스코드)' : par && !/링크|공유/.test(par[1]) ? ' (' + par[1] + ')' : ''); }
    return '';
  }

  /* 준비할 것 */
  function findPrep(S, dates) {
    var m = /(?:^|\n)[^가-힣A-Za-z\n]*(준비물|준비|과제|숙제|미션|챙길\s?것|가져올\s?것|읽어\s?올\s?책|(?:함께|같이)?\s?읽을\s?책|이번\s?책|이달의\s?책|(?:지정|선정)\s?도서|[0-9]{1,2}월\s?책|책|도서|지참)\s*(?:은|는)?\s*[:：]\s*([^\n]+)/.exec(S.text), due = null, text = '';
    if (m) {
      text = m[2].replace(/\s+/g, ' ').trim().slice(0, 80);
      if (/책|도서/.test(m[1]) && !/읽/.test(text)) text = text.replace(/^[『「《<"]([^』」》>"]+)[』」》>"].*$/, '$1') + ' 읽기';
      dates.forEach(function (d) { if (d.role === 'prep' && d.date) due = d.date; });
      S.work = blank(S.work, m.index, m.index + m[0].length);
    } else {
      var parts2 = [], BK = '(?:이번\\s?(?:달\\s?|시즌\\s?|모임\\s?)?|함께\\s?읽을\\s?|같이\\s?읽을\\s?|읽을\\s?|이달의\\s?|\\d{1,2}월\\s?|다음\\s?|지정\\s?)?(?:책|도서)';
      // 묶음표로 적은 책 이름이 먼저고, 없으면 "이번 책은 ○○입니다"
      m = new RegExp(BK + '[은는이가도을를]?\\s[^\\n.!?『「《<"]{0,14}[『「《<"]([^』」》>"\\n]{1,40})[』」》>"]').exec(S.text) || new RegExp(BK + '[은는이가]?\\s*[:：]?\\s*[『「《<"]([^』」》>"\\n]{1,40})[』」》>"]').exec(S.text) ||
        /[『「《<"]([^』」》>"\n]{1,40})[』」》>"][을를]?\s?(?:함께\s?|같이\s?|끝까지\s?|미리\s?|다\s?)?읽/.exec(S.text);
      var m1 = m ? null : /(?:이번\s?(?:달\s?|시즌\s?|모임\s?)?|함께\s?읽을\s?|같이\s?읽을\s?|읽을\s?|이달의\s?|\d{1,2}월\s?|지정\s?|(?:^|[\n.!?,])\s*)(?:책은|도서는|(?:책|도서)\s?[:：])\s*([^\n.!?,]{2,40}?)\s*(?:입니다|이에요|예요|이고|이며|[.!,\n]|$)/.exec(S.text);
      if (!m && !m1) m = /(?:^|\n)\s*(?:📖|📚|📕|📗|📘|📙)\s*[『「《<"]([^』」》>"\n]{1,40})[』」》>"]/.exec(S.text);
      if (m1 && /(그대로|같아|같은|동일|골라|정해|미정|투표|추천|아직|각자|자유|추후|없)/.test(m1[1])) m1 = null;
      var m0 = /이번\s?책은\s*([^\n.!]*읽[^\n.!]*?)\s*(?:[.!\n]|$)/.exec(S.text); // "이번 책은 『○○』, 끝까지 읽어 오기"
      if (m0) { m = null; m1 = null; parts2.push(m0[1].trim().slice(0, 60)); S.work = blank(S.work, m0.index, m0.index + m0[0].length); }
      if (m || m1) { var mb = m || m1; parts2.push(mb[1].trim().slice(0, 60) + ' 읽기'); S.work = blank(S.work, mb.index, mb.index + mb[0].length); }
      // "책 읽고 독후감 제출해 주세요"
      var m2 = /(?:^|[\n.!?]\s*)([^\n.!?\d]{0,30}독후감[^\n.!?\d]{0,6}?제출)\s?(?:해\s?주세요|해\s?주시|부탁|바랍니다|해야|하기)/.exec(S.text);
      if (m2 && !parts2.length) parts2.push(m2[1].trim());
      else {
        // "독후감은 1월 22일 자정까지"
        var hw = /(독후감|서평|감상문|발제문|발제|논제|원고|초고|발표\s?자료|과제|숙제)(?:은|는|을|를|도)?(?=[\s:：])/.exec(S.text);
        if (hw && !/(없|안\s?내|안\s?써|자유|선택|면제)/.test(S.text.slice(hw.index, hw.index + 24))) parts2.push(hw[1] + (/독후감|서평|감상문|발제|논제|원고|초고/.test(hw[1]) ? ' 쓰기' : /자료/.test(hw[1]) ? ' 준비' : ''));
      }
      // "물 꼭 챙겨 오세요"
      var bring = /(?:^|[\n.!?,~]\s*|(?:이고|이며|이구요|이고요|있고|없고)\s+)([가-힣A-Za-z][가-힣A-Za-z, ]{0,24}?)(?:은|는|을|를|도)?\s?(?:꼭\s?|각자\s?|하나씩\s?|개인적으로\s?)*(?:(?:챙겨|가져|가지고|들고|싸|지참해?)\s?(?:오세요|오셔요|오시길|오기|와\s?주세요|와\s?주시|와요|와|주세요|주시|오시면|바랍니다|부탁)|(?:챙기|지참하)(?:세요|셔요|시길|시면\s?(?:돼|됩|좋)|시기))/.exec(S.text);
      if (bring && !ACT.test(bring[1]) && !/분들|(?:^|\s)(?:분|사람|시간|마음|그대로|거|것|건강|몸|끼니|감기|식사|컨디션|하루|서로|자신)$|[게잘히]$/.test(bring[1])) parts2.push(bring[1].replace(/^.*(?:이고|이며|이구요|이고요|있고|없고)\s+/, '').replace(/\s?(꼭|각자|하나씩)$/, '').trim() + ' 챙기기');
      var own = /(?:^|[\n.!?,~(]\s*)([가-힣A-Za-z][가-힣A-Za-z, ]{0,18}?)(?:은|는)?\s(?:(?:필수\s?|꼭\s?|필히\s?|각자\s?)?지참|필수)(?=\s*(?:[,.!~\n)]|$|필수|입니다|이에요|예요))/.exec(S.text);
      if (own && /필수$/.test(own[0]) && /(예약|신청|참석|참가|참여|사전|입금|등록|회신|답장|투표|확인|댓글|시간|엄수|출석|동의|선택|가입|인증|연락|문의|결제|완독|정독|발표|제출|작성)$/.test(own[1])) own = null;
      if (own && !ACT.test(own[1]) && !(bring && bring[0].indexOf(own[1]) >= 0)) parts2.push(own[1].trim() + ' 챙기기');
      text = parts2.join(', ').slice(0, 80);
    }
    if (text && !/독후감/.test(text) && /독후감\s?(은|는|을|를|마감|제출)/.test(S.text) && !/독후감[^\n]{0,10}(없|자유|선택)/.test(S.text)) text = (text + ', 독후감 쓰기').slice(0, 80);
    // 독후감·과제를 언제까지 내는지
    if (text) dates.forEach(function (d) {
      if (due || !d.date || d.role !== 'deadline' && d.role !== 'prep') return;
      var HWK = '(독후감|서평|감상문|발제문|발제|논제|원고|초고|발표\\s?자료|과제|숙제|준비물|미션)', sd = sentenceOf(S, d.s);
      if (new RegExp(HWK + '[^\\n.!?]{0,16}$').test(S.text.slice(sd.a, d.s)) || new RegExp('^[^\\n.!?,]{0,12}까지\\s[^\\n.!?,]{0,8}' + HWK).test(S.text.slice(d.e, sd.b)) || d.role === 'prep') due = d.date;
    });
    return { text: text, due: due };
  }

  function pickTime(S, times, line, ask, notes) {
    var c = times.filter(function (x) { return x.role === 'start' || x.role === 'plain'; });
    if (!c.length) return null;
    var onLine = line ? c.filter(function (x) { return x.s >= line.a && x.s <= line.b; }) : [];
    var x = (onLine.filter(function (y) { return y.role === 'start'; })[0]) || onLine[0] || c.filter(function (y) { return y.role === 'start'; })[0] || c[0];
    var hh = x.hh, L = lineOf(S, x.s), sent = S.text.slice(sentenceOf(S, x.s).a, sentenceOf(S, x.s).b);
    if (!x.sure) {
      var h = x.h, other = function (s) { return CHANGED.test(sent) ? s : s.replace(new RegExp('(오전|오후|저녁|아침|낮|밤|새벽|점심)(?=\\s?(?:\\d{1,2}|열한|열두|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\\s?(?:시|:\\d))', 'g'), ' '); }, ctx = other(sent) + ' ' + other(L.text); // 다른 시각에 붙은 '아침 9시'의 아침은 빌려 오지 않는다
      var pm = /저녁|퇴근|회식|술|한잔|맥주|야간|밤|야경|송년회|신년회|뒤풀이|디너/.test(ctx), am = /아침|새벽|오전|조식|모닝|해돋이|출근\s?전|브런치|조깅/.test(other(sent));
      if (h === 12) { hh = 12; }
      else if (h >= 5 && h <= 7 && !am && !pm && /등산|산행|러닝|정기런|달리기|라이딩|출사|낚시/.test(times.filter(function (y) { return y !== x && !y.isEnd; }).reduce(function (s, y) { var e = sentenceOf(S, y.s); return x.s >= e.a && x.s <= e.b ? s : blank(s, e.a, e.b); }, S.text))) { ask.push({ f: 'time', q: h + '시가 오전인가요, 오후인가요?', opts: [fmtT(h, x.m), fmtT(h + 12, x.m)] }); return { time: null, end: null, src: x }; } // 아침에도 저녁에도 하는 모임
      else if (h >= 1 && h <= 7) { if (h < 5 && !/새벽|오전/.test(ctx)) am = false; hh = am && !pm ? h : h + 12; if (!(am && !pm) && !/점심|낮/.test(ctx) && !(pm && !am && h > 4)) notes.push({ f: 'time', t: '오전·오후가 없어서 ' + ro(korT(fmtT(hh, x.m))) + ' 읽었어요', alt: fmtT(h, x.m) }); }
      else if (h === 10 || h === 11) { hh = pm && !am ? h + 12 : h; notes.push({ f: 'time', t: '오전·오후가 없어서 ' + ro(korT(fmtT(hh, x.m))) + ' 읽었어요', alt: fmtT(hh === h ? h + 12 : h, x.m) }); }
      else if (h === 8 || h === 9) {
        if (pm && !am) hh = h + 12; else if (am && !pm) hh = h;
        else { ask.push({ f: 'time', q: h + '시가 오전인가요, 오후인가요?', opts: [fmtT(h, x.m), fmtT(h + 12, x.m)] }); return { time: null, end: null, src: x }; }
      } else hh = h % 24;
    }
    var out = { time: fmtT(hh, x.m), end: null, src: x };
    if (x.end) {
      var eh = x.end.hh; if (eh === null || !x.end.sure || x.end.borrow) { eh = x.end.h + (hh >= 12 && x.end.h < 12 ? 12 : 0); if (eh * 60 + x.end.m <= hh * 60 + x.m && eh < 12) eh += 12; }
      if (eh < 24 && eh * 60 + x.end.m > hh * 60 + x.m) out.end = fmtT(eh, x.end.m);
    }
    return out;
  }

  /* 이름 고르기 */
  function pickTitle(S, head, area) {
    if (head) return head;
    var segs = [], re = /[^\n,/|()!?~]+/g, m, piece = S.work.slice(area.a, area.b);
    piece.split(/ {2,}|[\n,/|()!?~]|\.(?!\d)/).forEach(function (s) { s = s.trim(); if (s) segs.push(s); });
    function tidySeg(s) {
      s = s.replace(/^.*?(되시는|되는|되신|가능하신|가능한|괜찮으신)\s?(분들?|사람들?)(은|는|만|끼리)?\s+/, '');
      s = s.replace(/^(에서|에는|에|은|는|이|가|도|로|으로|부터|까지|쯤|경|의)\s+/, '').replace(/\s+(에서|에는|에|은|는|이|가|도|로|으로)$/, '');
      var w = s.split(/\s+/);
      while (w.length > 1 && !ACT.test(w[w.length - 1])) w.pop(); // 무엇을 하는지 알려 주는 말에서 끊는다
      while (w.length > 1 && /^(저희는|우리는|여기는|그럼|그러면|일단|혹시|우리|이번엔|이번에는|그날|그때|같이|다같이|한번|다시|그|언제|퇴근하고|퇴근\s?후)$/.test(w[0])) w.shift();
      for (var wi = 0; wi < w.length - 1; wi++) if (/[은는이가을를]$/.test(w[wi]) && w[wi].length > 2 && ACT.test(w[wi].slice(0, -1)) && !/(하는|보는|읽는|가는|먹는|있는|없는|같이)$/.test(w[wi])) { w = w.slice(0, wi + 1); break; } // "북클럽은 카페 사정으로" → 북클럽
      s = w.join(' ').replace(/(입니다|이에요|예요|합니다|해요|하자|할래|이고|이야|이며|인데|이래|이래요|이라고)$/, '').replace(/(을|를|이|가|은|는|도|에|에서)$/, function (x, p, o, full) { return full.length > 2 && ACT.test(full.slice(0, -x.length)) ? '' : x; });
      s = cleanTitle(s.replace(/(으로|로)$/, function (x, g, p, full) { return ACT.test(full.slice(0, p)) ? '' : x; }));
      if (s && TAIL_BAD.test(s)) { S.badName = true; return ''; }
      return PLAIN_NAME.test(s) ? '' : s;
    }
    for (var i = 0; i < segs.length; i++) if (ACT.test(segs[i]) && (!/[:：]$/.test(segs[i]) || STRONG.test(segs[i]) && /^[가-힣 ]{2,12}\s?[:：]$/.test(segs[i]) && !/(일시|장소|시간|날짜|비|신청|참석|첫|다음|예약|회의)/.test(segs[i]))) { var x = tidySeg(segs[i]); if (x && x.length <= 30) return x; }
    // 그 문장에 없으면 글 전체에서 모임을 뜻하는 말이 든 토막을 찾는다
    var all = S.work.split(/ {2,}|[\n,/|()!?~]|\.(?!\d)/).map(function (x) { return x.trim(); }).filter(Boolean);
    for (i = 0; i < all.length; i++) if (STRONG.test(all[i]) && !/[:：]$/.test(all[i])) { var y = tidySeg(all[i]); if (y && y.length <= 30) return y; }
    return '';
  }

  /* 바뀐 공지에서 바뀌기 전 날짜·시간·장소를 지우고, 바뀐 장소를 S.newPlace에 남긴다. 어디로 바뀌었는지 모르면 S.askPlace */
  function findMoved(S, T, wipe) {
    var hit = false, m, re, DT = '(?:' + D_SRC + '(?:에|의|,)?(?:\\s?' + T_SRC + ')?|' + T_SRC + ')';
    var hasDay = function (s) { return new RegExp(D_SRC + '|' + T_SRC).test(s); }, hasNum = function (s) { return /\d\s?(시|일|월|:|\/)|요일|[한두세네]\s?시/.test(s); }, same = /같은\s?시(간|각)|시간(은|도)?\s?(그대로|동일|같)/.test(T), isPl = function (s) { return s.trim().split(/\s+/).some(function (w) { return PLACE_END.test(dropJosa(w)) && !PLACE_STOP.test(w) || VENUE.test(w); }); };
    var LV = /^(?:지하\s?)?[A-Z]?\d+\s?(?:층|호|번방|관|호실)(?:\s?[A-Z]?룸)?$/;
    // "1월 10일 오후 2시로 예정됐던 모임을"
    re = new RegExp(DT + '(?:으로|로|에)?\\s?(?:예정|계획|잡혀|잡혔|잡았|하기로|보기로|모이기로|만나기로|하려|공지|안내|열릴|있을)[가-힣 ]{0,8}?(?:던|된|했으나|으나|지만|는데)(?=[\\s,])|' + DT + '(?:이었던|였던|이던)(?=[\\s,])', 'g');
    while ((m = re.exec(T))) if (hasDay(T.slice(m.index + m[0].length))) {
      var rest0 = T.slice(m.index + m[0].length), oT = new RegExp(T_SRC).exec(m[0]), oD = new RegExp(D_SRC).exec(m[0]);
      if (oT && !oD && !new RegExp(T_SRC).test(rest0)) continue;
      var keepT = oT && (same || !new RegExp(T_SRC).test(rest0)), keepD = oD && !new RegExp(D_SRC).test(rest0); // "같은 시간으로", "한 시간 늦춰 8시에"
      var spans = [[m.index, m.index + m[0].length]];
      [keepD && oD, keepT && oT].forEach(function (k) { if (!k) return; var a = m.index + k.index, b = a + k[0].length, o = []; spans.forEach(function (p) { if (b <= p[0] || a >= p[1]) o.push(p); else { if (p[0] < a) o.push([p[0], a]); if (b < p[1]) o.push([b, p[1]]); } }); spans = o; });
      spans.forEach(function (p) { wipe(p[0], p[1]); });
      if (keepT && !same) S.keptTime = true;
      hit = true;
    }
    // "장소: 망원동 책방 → 연남동 카페 결"
    m = /(?:장소|위치)[^\n:：]{0,6}[:：]\s*([^\n:：]*?)\s*(?:→|->|=>)\s*([^\n(（]{2,40})/.exec(T);
    if (m) { S.newPlace = m[2].trim(); wipe(m.index, m.index + m[0].length); return true; }
    m = /(?:^|\n)[^가-힣\n]*(?:변경\s?(?:된\s?|후\s?)?|바뀐\s?|새\s?|새로운\s?)(?:장소|위치)\s*[:：]\s*([^\n]{2,40})/.exec(T);
    if (m) { S.newPlace = m[1].trim(); wipe(m.index, m.index + m[0].length); return true; }
    // "토요일 등산은 취소하고 일요일 실내 클라이밍으로 바꿉니다"
    m = new RegExp('([^\\n.!?]*?\\s?(?:취소하고|취소하는\\s?대신|안\\s?하고|접고))\\s+(?=[^\\n.!?]*' + MOVED + ')').exec(T);
    if (m) { wipe(m.index, m.index + m[0].length); return true; }
    // "홍대 연습실 말고 신촌 연습실 B룸으로 오세요"
    m = /([^\n.!?,]{2,20}?)\s?(?:말고|아니고|아니라)\s([^\n.!?,]{2,24}?)(?:으로|로|에서)\s?(?:오|와|모여|모입|모이|만나|봐|보|가|갑|변경|바)/.exec(T);
    if (m && !hasNum(m[1]) && !hasNum(m[2]) && (isPl(m[1]) || isPl(m[2]))) { S.newPlace = m[2].trim(); wipe(m.index, m.index + m[0].length); hit = true; }
    // "망원동 책방에서 연남동 카페 결로 바뀌었어요"
    re = new RegExp('([^\\n.!?]*?)(?:에서|→|->)\\s*([^\\n.!?,]{1,30}?)(?:으로|로)\\s?' + MOVED, 'g');
    while ((m = re.exec(T))) {
      var cutA = m[1].search(/(?:은|는|이|가|도|만|을|를|고|서|,)\s+(?!.*(?:은|는|이|가|도|만|을|를|고|서|,)\s)/), a = m[1], b = m[2].trim(), off = 0, k;
      if (cutA >= 0) { k = /^(?:은|는|이|가|도|만|을|를|고|서|,)\s+/.exec(a.slice(cutA)); off = cutA + k[0].length; a = a.slice(off); }
      if (hasNum(a) || hasNum(b)) continue;
      a = a.trim(); if (!a || !b || !(isPl(a) || isPl(b) || /(장소|위치)/.test(m[1]))) continue;
      if (LV.test(b)) { var base = a.replace(/\s*(?:지하\s?)?[A-Z]?\d+\s?(?:층|호|번방|관|호실)\s*$/, '').trim(); if (base && base !== a) b = base + ' ' + b; else { S.askPlace = true; } }
      if (!S.askPlace) S.newPlace = b.replace(/^['"‘“]|['"’”]$/g, '');
      wipe(m.index + off, m.index + m[0].length); hit = true;
    }
    // 한 줄에 "성수 카페 무드 → 뚝섬 카페 온"만 적힌 것
    m = S.newPlace || S.askPlace ? null : /(?:^|\n)\s*([^\n:：→]{2,30}?)\s*(?:→|->|=>)\s*([^\n:：→(]{2,30}?)\s*(?=\n|$)/g;
    if (m) for (var pm; (pm = m.exec(T));) if (!hasNum(pm[1]) && !hasNum(pm[2]) && (isPl(pm[1]) || isPl(pm[2]) || new RegExp('^' + AREA).test(pm[2]))) { S.newPlace = pm[2].trim(); wipe(pm.index, pm.index + pm[0].length); hit = true; break; }
    // "장소 바뀝니다! 홍대 카페에서 신촌 라운지로요"
    m = S.newPlace || S.askPlace ? null : new RegExp('(?:장소|위치)[가는은도만를]?\\s?(?:도\\s)?' + MOVED + '[^\\n.!?~]{0,8}[\\n.!?~]+\\s*([^\\n.!?]{2,24}?)(?:에서|→|->)\\s*([^\\n.!?,]{2,30}?)(?:으로|로)(?:요|입니다|이에요)?\\s*(?=[.!?~\\n,]|$)').exec(T);
    if (m && !hasNum(m[1]) && !hasNum(m[2])) { S.newPlace = m[2].trim(); wipe(m.index, m.index + m[0].length); hit = true; }
    if (!S.newPlace && !S.askPlace) {
      // "장소가 연남동 카페 결로 바뀌었어요"
      m = new RegExp('(?:장소|위치|모이는\\s?곳|집결지)(?:가|는|은|도|만|를)?\\s+([^\\n.!?:：]{2,30}?)(?:으로|로)\\s?' + MOVED).exec(T);
      if (m && !hasNum(m[1]) && !/['"‘“]/.test(m[1]) && !/사정$/.test(m[1])) { S.newPlace = m[1].trim(); wipe(m.index, m.index + m[0].length); hit = true; }
    }
    // "장소 변경합니다. 예약이 안 돼서 을지로 중식당 만리향으로 가요"
    if (!S.newPlace && new RegExp('(?:장소|위치)[가는은도만를]?\\s?' + MOVED).test(T)) {
      m = /(?:서|,|[.!?~\n])\s*([^\n.!?,]{2,24}?)(?:으로|로)\s?(?:가요|갑니다|가겠|갈게|모여|모입|모일|오세요|와\s?주세요|예약했|잡았|정했)/.exec(T);
      if (m && !hasNum(m[1]) && isPl(m[1].replace(/\s\S+$/, '')) | isPl(m[1])) { S.newPlace = m[1].replace(/^.*[가-힣](?:서|니까|니|라)\s+(?=\S)/, '').trim(); S.askPlace = false; wipe(m.index, m.index + m[0].length); hit = true; }
    }
    // "토요일 모임을 일요일로 옮깁니다": 바뀐 쪽에 적힌 것(날짜, 시간)만 앞의 것을 지운다
    re = new RegExp('(' + DT + ')(?:으로|로)\\s?[가-힣 ]{0,10}?' + MOVED, 'g');
    while ((m = re.exec(T))) {
      var se = sentenceOf(S, m.index), pre = T.slice(se.a, m.index), nd = new RegExp(D_SRC).test(m[1]), nt = new RegExp(T_SRC).test(m[1]), q, x;
      if (S.newPlace && S.newPlace.slice(-m[1].length) === m[1]) continue; // 가게 이름의 끝이 날짜처럼 보일 때
      if (/^\s*(에서|→|->|=>)?\s*$/.test(pre.slice(-3)) && new RegExp(T_SRC + '\\s?(?:에서|→|->|=>)\\s*$').test(pre) && !nd) continue; // "7시에서 8시로"는 아래에서 오전·오후를 이어받는다
      if (nd) { q = new RegExp(D_SRC, 'g'); while ((x = q.exec(pre))) { wipe(se.a + x.index, se.a + x.index + x[0].length); hit = true; } }
      if (nt) { q = new RegExp(T_SRC, 'g'); while ((x = q.exec(pre))) { wipe(se.a + x.index, se.a + x.index + x[0].length); hit = true; } }
      else if (nd && new RegExp(T_SRC).test(pre)) S.keptTime = true;
    }
    // 장소가 바뀌었다는데 어디로인지 못 찾았다
    if (!S.newPlace && new RegExp('(?:장소|위치)(?:가|는|은|도|만|를)?[^\\n.!?]{0,24}' + MOVED).test(T) && !/(변경|변동)\s?(사항\s?)?(은\s|이\s)?없/.test(T) && !/['"‘“][^'"‘’“”\n]{2,20}['"’”]/.test(T) && !/(?:^|\n)[^가-힣A-Za-z\n]*(변경|바뀐|장소|위치)[^\n:：]{0,8}[:：]/.test(S.live)) S.askPlace = true;
    return hit;
  }

  function parseMeet(S, now, nowTime) {
    var ask = [], notes = [], it = { kind: 'meet', title: '', type: 'etc', date: null, time: null, end: null, place: '', repeat: 'none', until: null, prep: '', prepDue: null, fee: null, with: [] };
    var T = S.text, oldTitle = '';
    S.work = S.work.replace(/[가-힣]{1,6}(?:원|님|멤버|회원|크루)들?\s여러분/g, gap); // "스터디원 여러분"은 모임 이름이 아니다
    S.work = S.work.replace(/(요일\s?)(저녁|오후|오전|아침|밤|낮)(이고|이며|이에요|입니다|이구요|이고요)/g, function (x, a) { return a + new Array(x.length - a.length + 1).join(' '); });
    var SIDE = /카풀|픽업|셔틀|대절|뒤풀이|뒷풀이|2차는|동승/, cuts = T.replace(/([.!?~])[ \t]+(?=\S)/g, function (x, a) { return a + new Array(x.length).join('\u0001'); }).replace(/\u0001+/g, function (x) { return new Array(x.length).join(' ') + '\n'; }).split('\n'), sp = 0, side = [], mainS = '';
    cuts.forEach(function (c) { if (SIDE.test(c) && !/[:：]/.test(c) && new RegExp(T_SRC).test(c)) side.push([sp, sp + c.length]); else mainS += c + '\n'; sp += c.length + 1; });
    if (side.length && new RegExp(D_SRC).test(mainS) && new RegExp(T_SRC).test(mainS)) side.forEach(function (z) { S.work = blank(S.work, z[0], z[1]); });
    // "이번 주는 쉽니다. 다음 모임은 1월 2일 7시": 쉬는 날이 적힌 문장은 읽지 않는다
    var OFF = /쉽니다|쉬어요|쉽시다|쉬어\s?갑|쉬겠|쉴게|휴강|취소(?:됐|되|합|입|해|예|요)/, DTX = new RegExp(D_SRC), off = 0, offs = [], onS = false;
    cuts.forEach(function (c) { if (DTX.test(c)) { if (OFF.test(c) && !/매주|격주|매달|매월|마다/.test(c)) offs.push([off, off + c.length]); else if (new RegExp(T_SRC).test(c)) onS = true; } off += c.length + 1; });
    if (onS && offs.length === 1) offs.forEach(function (z) { S.work = S.work.slice(0, z[0]) + S.work.slice(z[0], z[1]).replace(/[^\n]/g, ' ') + S.work.slice(z[1]); });
    var work0 = S.work;
    S.tag = tagName(T.split('\n')[0]); S.club = clubName(T);
    [S.tag, S.club].forEach(function (nm) { // 이름에 든 요일("책읽는수요일")은 날짜가 아니다
      if (!nm || !/요일|오늘|내일|\d/.test(nm)) return; var at = S.work.indexOf(nm); if (at >= 0) S.work = blank(S.work, at, at + nm.length);
    });
    // 변경 공지: "…가 아래와 같이 바뀝니다" 앞에 적힌 것은 바뀌기 전 것이라 읽지 않는다
    var chg = /(아래와\s?같이|다음과\s?같이|아래처럼|다음으로)[^\n]{0,12}(바뀝|바뀌|바꿉|변경|옮깁|옮겨|조정)[^\n]*(\n|$)/.exec(T);
    if (chg && /\d/.test(T.slice(chg.index + chg[0].length))) {
      var pre = T.slice(0, chg.index + chg[0].length);
      var ot = /((?:(?![가-힣]*(?:요일|저녁|오전|오후|아침)\s)[가-힣A-Za-z]{2,10}\s)?(?:정기\s?회의|정기\s?모임|회의|모임|스터디|수업|연습|합주|산행|회식|강의|세미나|총회|레슨|훈련|미팅|정모|독서모임))/.exec(pre.replace(/[^\n]*(공지|안내)[^\n]*\n/, ''));
      if (ot) oldTitle = ot[1].trim();
      S.work = new Array(pre.length + 1).join(' ').replace(/ /g, function (c, i) { return pre.charAt(i) === '\n' ? '\n' : ' '; }) + S.work.slice(pre.length);
      S.changed = pre.length;
    }
    // 변경 공지의 바뀌기 전 것: "기존: …", "변경 전: …" 줄과 "12시라고 했는데 … 1시로 미룸"의 앞부분은 읽지 않는다
    var changeish = /변경|바뀌|바뀝|바뀜|바뀐|바꿨|바꿉|바꿈|미룸|미뤄|미룹|미뤘|옮겼|옮겨|옮깁|당겨|당깁|당겼|늦춰|늦췄|늦출|미룰|바꿀|당길|옮길|조정|(?:으로|로)\s?(?:급히\s?)?연기/.test(T);
    if (changeish) {
      var gone = [];
      S.live = T;
      var wipe = function (a, b) { gone.push(T.slice(a, b)); S.live = S.live.slice(0, a) + T.slice(a, b).replace(/[^\n]/g, ' ') + S.live.slice(b); S.work = S.work.slice(0, a) + T.slice(a, b).replace(/[^\n]/g, ' ') + S.work.slice(b); };
      var oldRe = /(^|\n)[^가-힣A-Za-z0-9\n]*(기존|변경\s?전|바뀌기\s?전|원래|이전|종전|당초|before)\s*(일정|시간|장소|날짜|일시)?\s*[:：)\]>→-][^\n]*/gi, om2, hadOld = false;
      while ((om2 = oldRe.exec(T))) { wipe(om2.index, om2.index + om2[0].length); hadOld = true; }
      var arRe = /(^|\n)([^\n]*?\d[^\n]*?)(→|->|=>|➡|▶)(?=[^\n]*\d)/g, am;
      var DX = /\d{1,2}\s?[\/.]\s?\d{1,2}|\d{1,2}\s?월\s?\d{1,2}\s?일|\d{1,2}\s?일(?![가-힣])/, TX = /(오전|오후|저녁|아침|낮|밤)?\s?\d{1,2}\s?(시|:\d{2})/;
      while ((am = arRe.exec(T))) {
        var a0 = am.index + am[1].length, a1 = am.index + am[0].length, preA = T.slice(a0, a1), le = T.indexOf('\n', a1), postA = T.slice(a1, le < 0 ? T.length : le);
        var fx = DX.test(postA) ? DX.exec(preA) : null; if (!fx && TX.test(postA)) fx = TX.exec(preA);
        wipe(fx ? a0 + fx.index : a0, a1); hadOld = true;
      }
      // "원래 12/28(월) 저녁 7시 '책갈피' 3층이었는데"
      var ow = /원래[^\n]*?(이?었는데|였는데|했는데|였으나|이었으나|였지만|이었지만)/g, owm;
      while ((owm = ow.exec(T))) { wipe(owm.index, owm.index + owm[0].length); hadOld = true; }
      var cueRe = /(이?라고\s?(했|말했|공지했|안내했|알렸)|(이?었|였|했|하기로\s?했)는데|예정이었(는데|으나|지만)|이었으나|였으나)/g, cm;
      while ((cm = cueRe.exec(T))) {
        var se0 = sentenceOf(S, cm.index);
        var pre0 = T.slice(se0.a, cm.index), ov = /((오전|오후|저녁|아침|낮|밤)?\s?\d{1,2}\s?시(\s?\d{1,2}\s?분|\s?반(?![가-힣]))?|\d{1,2}\s?[\/.월]\s?\d{1,2}\s?일?(\s?\([^)]{1,3}\))?(\s?[월화수목금토일]요일)?)\s*$/.exec(pre0);
        if (ov && /\d/.test(T.slice(cm.index + cm[0].length))) { wipe(se0.a + ov.index, cm.index + cm[0].length); hadOld = true; }
      }
      // "변경 전: 상수 카페 밀 / 변경 후: 상수 북카페 여름"
      var aft0 = /(?:^|\n)[^가-힣A-Za-z0-9\n]*(?:변경\s?후|바뀐\s?뒤|바뀐\s?곳|변경)\s*[:：]\s*([^\n]{2,40})/.exec(T);
      if (aft0 && /장소|위치/.test(T) && !/\d\s?(시|일|월|:|\/)|요일/.test(aft0[1])) { S.newPlace = aft0[1].trim(); wipe(aft0.index, aft0.index + aft0[0].length); }
      hadOld = findMoved(S, T, wipe) || hadOld;
      // 바뀌기 전 장소 이름이 뒤에 다시 나와도("파스타집 예약 꽉 찼대") 장소로 읽지 않는다
      gone.join(' ').split(/[^가-힣A-Za-z0-9]+/).forEach(function (w) {
        if (w.length < 3 || new RegExp('^' + AREA + '$').test(w) || /^\d/.test(w) || /요일$|출구$/.test(w)) return;
        var at = -1; while ((at = S.work.indexOf(w, at + 1)) >= 0) S.work = blank(S.work, at, at + w.length);
      });
      // 모임 이름이 바뀌기 전 토막에만 적혀 있을 때 ("1/20 북클럽 → 1/27로 변경")
      gone.join(' ').split(/[^가-힣A-Za-z0-9]+/).forEach(function (w) { w = w.replace(/([가-힣]{2,})(은|는|이|가|을|를)$/, '$1'); if (!S.goneName && w.length > 1 && !/^\d/.test(w) && (STRONG.test(w) || /클럽|크루|합주|정기런/.test(w)) && !PLACE_END.test(w)) S.goneName = w; });
      S.changedSoft = true;
    }
    // "토요일 말고 일요일", "오늘 대신 내일"
    var notRe = new RegExp('(?:' + D_SRC + '(?:에|\\s?' + T_SRC + ')?)(?:이|가)?\\s?(?:말고|아니고|아니라|대신)(?=[\\s,])', 'g'), nm;
    while ((nm = notRe.exec(T))) if (new RegExp(D_SRC).test(T.slice(nm.index + nm[0].length))) S.work = S.work.slice(0, nm.index) + nm[0].replace(/[^\n]/g, ' ') + S.work.slice(nm.index + nm[0].length);
    var notT = new RegExp('(' + T_SRC + ')\\s?(?:말고|아니고|아니라|대신)\\s*(?=' + T_SRC + ')', 'g'), nt0; // "3시 아니고 5시"
    while ((nt0 = notT.exec(T))) { S.work = blank(S.work, nt0.index, nt0.index + nt0[0].length); }
    // "비 오면 쉽니다", "1/19는 쉽니다"는 모임을 모두 취소한다는 말이 아니다
    var CX = /취소|휴강|휴무|쉬어|쉽니다|쉬어요|쉬고/, TC = T.replace(/(우천|비|눈|미달|인원)[가-힣 ]{0,8}(오면|올\s?때|시|이면|되면|경우)[^\n.!]{0,16}/g, function (x) { return CX.test(x) ? ' ' : x; }), DL = new RegExp(D_SRC);
    if (T.split('\n').filter(function (l) { return DL.test(l) && !CX.test(l); }).length >= 2) T.split('\n').forEach(function (l, i) {
      if (!DL.test(l) || !CX.test(l) || /매주|매달|매월/.test(l)) return; var a = S.lineStart[i]; S.work = blank(S.work, a, a + l.length); TC = TC.replace(l, ' ');
    });
    // 취소 알림
    if (/연기/.test(T) && new RegExp('(?:' + D_SRC + '|' + T_SRC + ')[^\\n.!?]{0,18}?(?:으로|로)\\s?[가-힣 ]{0,6}?연기').test(T)) TC = TC.replace(/연기/g, ' ');
    if (/(취소\s?(되었|됐|됩니다|합니다|입니다|됨|할게|하겠|완료|돼요|했어요|했습니다|요(?=[^가-힣]|$)|이요|에요|예요|[!~]|\s*(?=\n|$))|(?:모자라|부족해|못\s?채워)[^\n.]{0,12}(?:열지\s?(?:않|못)|안\s?열|못\s?열)|휴강|쉬어\s?갑니다|쉬어\s?가겠|쉽니다|연기\s?(되었|됐|합니다))/.test(TC) && !/(우천|비\s?오면|미달)\s?시?\s?취소|취소\s?(시|는|하실|하려면|불가)/.test(T.replace(/(우천|비\s?오면|미달)[^\n.]{0,6}취소[^\n.]*/g, ''))) {
      var later = /(부터\s*(다시|재개|시작)|다음\s?[가-힣]{1,8}?\s?(은|는|:)?\s*\d|다시\s?만나|다시\s?시작|매주|매월|매달|격주)/.test(T);
      if (!later) return { items: [], skip: 'cancel' };
    }
    S.months = [];
    var mre = /(\d{1,2})\s*월(?!\s*\d)/g, mm; while ((mm = mre.exec(S.work))) if (+mm[1] >= 1 && +mm[1] <= 12) S.months.push({ s: mm.index, e: mm.index + mm[0].length, month: +mm[1], from: /^\s*부터/.test(S.work.slice(mm.index + mm[0].length)) });
    var reps = scanRepeats(S).filter(function (r) {
      var L0 = lineOf(S, r.s), after = S.text.slice(r.e, Math.min(L0.b, r.e + 8)), ln = S.text.slice(L0.a, L0.b);
      if (/^\s*(일\s*)?(까지|전까지|이전|마감)/.test(after)) return false; // 매달 1일까지
      if (/(회비|입금|납부|송금|이체|정산|결제)/.test(ln) && !/(모임|모여|만나|진행|집결|집합|시작)/.test(ln) && (r.kind === 'mdate' || (ln = clauseAt(S.text.slice(L0.a, L0.b), r.s - L0.a, r.e - L0.a), /(까지|마감)/.test(ln) && DUE.test(ln)))) return false;
      return true;
    });
    var dates = scanDates(S, now, 'future');
    dates = dates.concat(scanLoose(S, now, dates)).sort(function (a, b) { return a.s - b.s; });
    // "7시 → 8시로 변경": 바뀐 뒤 시간만 남긴다. 앞 시간이 오후였으면 뒤 시간도 오후다.
    S.work = S.work.replace(/((?:오전|오후|저녁|밤|아침|낮)?\s?(\d{1,2})\s?시(?:\s?\d{1,2}\s?분|\s?반)?)(\s*(?:→|->|=>|에서)\s*)(?=(?:오전|오후|저녁|밤|아침|낮)?\s?\d{1,2}\s?시(?:\s?\d{1,2}\s?분|\s?반)?(?:부터)?[^\n]{0,14}?(?:으로|로)?\s*(?:변경|바[뀌뀝뀜뀐뀔꿨꿉꿈꿀꿔]|옮|늦[춰출췄춥춤추]|당[길겨깁긴김기]|미[뤄룰룸룹뤘루]|밀[렸려립]|조정|연기)|(?:오전|오후|저녁|밤|아침|낮)?\s?\d{1,2}\s?시(?:\s?\d{1,2}\s?분|\s?반)?(?:으로|로)(?:요|입니다|이에요)?\s*(?:[!.~,\n]|$))/g, function (all, t1, h1) {
      var mer = /오전|아침/.test(t1) ? '오전' : /오후|저녁|밤|낮/.test(t1) || +h1 <= 7 ? '오후' : '';
      var pad = new Array(all.length + 1).join(' ');
      return mer && all.length >= 3 ? pad.slice(0, all.length - 3) + mer + ' ' : pad;
    });
    var times = scanTimes(S), allTimes = times;
    dates.forEach(function (d) { d.role = d.type === 'vague' ? 'vague' : dateRole(S, d); });
    times.forEach(function (x) { x.role = timeRole(S, x); });
    // 요일로만 적힌 날이 이미 찾은 날짜와 같은 줄에서 설명으로 붙은 것이면 뺀다 (1/12 화요일 자정까지)
    var real = dates.filter(function (d) { return d.type !== 'vague'; });
    var people = findPeople(S);
    var fee = findFee(S);
    var prep = findPrep(S, dates);
    var ev = real.filter(function (d) { return d.role === 'event' || d.role === 'first' || d.role === 'from' || d.role === 'plain'; });
    // 후보 날짜를 놓고 투표하는 글
    var listy = T.split('\n').filter(function (ln) { return /^\s*\(?\d{1,2}\s*[).]\s*\S*\d/.test(ln); }).length;
    var weeks = /(첫|둘|셋|넷|마지막)째?\s?주[^\n]{0,4}(이나|나|랑|또는|아니면|든)\s?[^\n]{0,6}(첫|둘|셋|넷|마지막|다다음|다음)/.test(T) || /(첫|둘|셋|넷|마지막)째?\s?주(?!\s?[월화수목금토일](?:요일|욜|[\s,]|$))/.test(T) && !/매달|매월|마다/.test(T) && /어때|어떰|어떠|볼까|언제|괜찮|될까|되는|가능/.test(T)
      || /(\d{1,2}월\s?(초|말|중순|중(?!\s?\d))|연초|연말|월초|월말|(다음|이번|담)\s?달\s?(초|말|중순|중|에|쯤))/.test(T) && !/매달|매월|마다|매주|격주/.test(T) && /어때|어떰|어떠|볼까|보자|언제|괜찮|좋[아은을]|될까|되는|가능/.test(T);
    var vote = weeks && !ev.some(function (d) { return d.type !== 'wd' && d.date; }) || /투표|어때|언제가\s?좋|되는\s?날|가능한\s?날|중에/.test(T) && (listy >= 2 || ev.length >= 2 && /투표/.test(T));
    // 한 줄에 날짜 하나씩 적힌 일정표
    var dateLines = [];
    T.split('\n').forEach(function (ln, i) {
      var a = S.lineStart[i], b = a + ln.length, ds = ev.filter(function (d) { return d.s >= a && d.s < b; });
      var tl0 = times.filter(function (y) { return y.s >= a && y.s < b; });
      if (tl0.length && !tl0.some(function (y) { return y.role === 'start' || y.role === 'plain'; })) return; // "12/31은 오후 3시까지 단축 진료"
      if (ds.length && /^[^가-힣A-Za-z]*\d|^[^가-힣A-Za-z0-9]*(\d+\s*(회차|차|주차)|[가-힣]+\s*:)?\s*\d/.test(ln) && S.text.slice(a, ds[0].s).replace(/[^가-힣A-Za-z]/g, '').length <= 4) dateLines.push({ a: a, b: b, d: ds[0], n: ds.length });
    });
    var head = '', first = T.split('\n')[0], firstHas = dates.concat(times).some(function (d) { return d.s < first.length && !(d.type === 'vague' && dateLines.length > 1); }) || reps.some(function (r) { return r.s < first.length; });
    var labeled = /(^|\n)[^가-힣A-Za-z\n]*(일시|날짜|시간|장소|회비|참가비|위치|언제|어디서)\s*[:：]/.test(T);
    var tl = /(?:^|\n)[^가-힣A-Za-z\n]*(모임명|제목|행사명|회의명|모임\s?이름|클래스명?|수업명|강좌명|프로그램명|예약\s?상품|상품명)\s*[:：]\s*([^\n]+)/.exec(T);
    if (tl) head = cleanTitle(tl[2]);
    else if (!firstHas && T.indexOf('\n') > 0 && !labelOf(first) && first.length <= 60) { head = cleanTitle(first.replace(/#\S+/g, '')); if (head && !ACT.test(head) && !labeled && dateLines.length < 2 && head.length > 14) head = ''; if (/^[^가-힣A-Za-z0-9]*(안녕하세요|안녕하십니까)/.test(first) && /(입니다|이에요|예요|에요)[^가-힣A-Za-z0-9]*$/.test(first)) head = S.club;
      else if (S.club && HELLO.test(first)) { HELLO.lastIndex = 0; head = cleanTitle(first.slice(first.indexOf(S.club) + S.club.length).replace(/^\s?(입니다|이에요|예요|에요)[\s.,!~]*/, '')); } HELLO.lastIndex = 0; }
    if (head && (TAIL_BAD.test(head) || head === S.club)) head = '';
    if (head && (PLAIN_NAME.test(head) && dateLines.length < 2 || /^(가족|친구|친구들|회사|개인|우리집)$/.test(head))) head = '';

    var ch = !head && /^[^가-힣A-Za-z0-9\[【]*([^\n:：\d\[\]]{2,24}?)\s*(?:(?:일정|시간|장소|날짜|요일)\s?)?(?:변경|수정|연기)\s?(?:안내|공지)?\s*[:：]/.exec(first);
    if (ch && ACT.test(ch[1])) head = cleanTitle(ch[1]);
    if (S.changed) head = oldTitle;

    function finish(o, d, lineArea, ts) {
      var times = ts || allTimes;
      var x = Object.assign({}, it, o), a2 = ask.slice(), n2 = notes.slice();
      x.with = people.slice(); x.fee = fee ? fee.v : null; if (fee && fee.by) x.feeBy = fee.by; x.prep = prep.text; x.prepDue = prep.due;
      if (d) {
        if (d.invalid) { x.date = null; a2.push({ f: 'date', q: '달력에 없는 날짜예요(' + d.raw.trim() + '). 언제인가요?' }); }
        else if (d.wdBad) { x.date = null; a2.push({ f: 'date', q: d.raw.trim() + ': 날짜와 요일이 서로 달라요. ' + korD(d.date) + '이 맞나요?', opts: [d.date] }); }
        else {
          x.date = d.date;
          // "이번 주 금요일(12/26)"처럼 붙여 쓴 두 날짜가 서로 다르면 묻는다
          var twin = dates.filter(function (d2) { return d2 !== d && d2.date && !d2.invalid && d2.date !== d.date && /^\s*[(（]\s*$/.test(d2.s >= d.e ? T.slice(d.e, d2.s) : d.s >= d2.e ? T.slice(d2.e, d.s) : 'x'); })[0];
          // 틀리게 넣을 바에는 비우고 묻는다: 후보 날짜, 기간, "~ 이후"
          var gap = function (d2) { return d2.s >= d.e ? T.slice(d.e, d2.s) : d.s >= d2.e ? T.slice(d2.e, d.s) : 'x'; };
          var others = real.filter(function (d2) { return d2 !== d && d2.date && !d2.invalid && d2.date !== d.date; });
          var alt = others.filter(function (d2) { return /^[\s)(（）월화수목금토일요저녁오전후]{0,12}(아니면|또는|혹은|이나|나|or|\/|,)\s*$/i.test(gap(d2)) && !/\n/.test(gap(d2)); })[0];
          var span = x.repeat === 'none' && others.filter(function (d2) { return d2.role === 'rangeEnd' && d2.s > d.e && d2.s - d.e < 16 && !/\n/.test(gap(d2)); })[0];
          var aft = /^\s*(\([^)]{0,6}\))?\s*(이후|지나서|지나고|넘어서|전후|즈음|쯤|경에|부터\s*아무)/.exec(T.slice(d.e, d.e + 14));
          if (twin) { x.date = null; a2.push({ f: 'date', q: '날짜가 두 가지로 적혀 있어요. 어느 날인가요?', opts: [d.date, twin.date].sort() }); }
          else if (S.changedSoft && x.repeat === 'none' && others.filter(function (d2) { return d2.role !== 'deadline' && d2.role !== 'prep' && d2.role !== 'skip' && d2.role !== 'past'; }).length) { x.date = null; a2.push({ f: 'date', q: '바뀐 날짜가 어느 쪽인지 모르겠어요. 어느 날인가요?', opts: [d.date].concat(others.filter(function (d2) { return d2.role !== 'deadline' && d2.role !== 'prep'; }).map(function (d2) { return d2.date; })).sort().slice(0, 3) }); }
          else if (x.repeat === 'none' && others.filter(function (d2) { return d2.role === 'plain' || d2.role === 'event'; }).length && (/\?/.test(T) && /(이|가)\s?(좋아|좋을까|나아|낫|편해)|어때|어떠|언제가|둘\s?중|vs|답\s?좀|생각\s?중|되는\s?날|가능한\s?날/.test(T) || /후보|골라\s?주|골라줘|정하려고|정하자|정해\s?봅|투표/.test(T))) { x.date = null; a2.push({ f: 'date', q: '날짜가 아직 정해지지 않은 것 같아요. 어느 날인가요?', opts: [d.date].concat(others.map(function (d2) { return d2.date; })).sort().slice(0, 3) }); x.undecided = true; }
          else if (alt) { x.date = null; a2.push({ f: 'date', q: '날짜가 아직 정해지지 않은 것 같아요. 어느 날인가요?', opts: [d.date, alt.date].sort() }); }
          else if (span) { x.date = null; a2.push({ f: 'date', q: korD(d.date) + '부터 ' + korD(span.date) + '까지예요. 며칠에 가나요?', opts: [d.date, span.date] }); }
          else if (aft && x.repeat === 'none') { x.date = null; a2.push({ f: 'date', q: '“' + T.slice(d.s, d.e + aft[0].length).trim() + '”' + (hasBatchim(aft[2].trim().slice(-1)) ? '이' : '') + '라고만 적혀 있어요. 며칠인가요?', opts: [d.date] }); }
          else {
          if (d.type === 'wd' && d.sameDay) n2.push({ f: 'date', t: '오늘이 같은 요일이라 다음 주 ' + korD(d.date) + '로 읽었어요', alt: now });
          if (d.type === 'day' && d.guess) n2.push({ f: 'date', t: '이미 지난 날이라 다음 달 ' + korD(d.date) + '로 읽었어요' });
          if (d.date < now && x.repeat === 'none') n2.push({ f: 'date', t: '이미 지난 날짜예요' });
          if (S.keptTime) n2.push({ f: 'time', t: '바뀐 시간이 안 적혀 있어서 전에 적힌 시간을 그대로 뒀어요' });
          }
        }
      }
      var tm = pickTime(S, times, lineArea, a2, n2);
      if (tm) { x.time = tm.time; x.end = tm.end; }
      if (x.undecided) { delete x.undecided; if (tm && times.filter(function (y) { return y.role === 'start' || y.role === 'plain'; }).length > 1) { x.time = null; x.end = null; tm = null; } }
      if (S.changedSoft && tm && tm.time) { // 바뀐 것과 바뀌기 전 것을 가르지 못했으면 묻는다
        var cand = times.filter(function (y) { return (y.role === 'start' || y.role === 'plain') && (y.h !== tm.src.h || y.m !== tm.src.m); });
        if (cand.length) { var o2 = [tm.time]; cand.forEach(function (y) { var v2 = fmtT(y.hh !== null && y.hh !== undefined && y.sure ? y.hh : (y.h <= 7 ? y.h + 12 : y.h), y.m); if (o2.indexOf(v2) < 0) o2.push(v2); }); a2.push({ f: 'time', q: '바뀐 시간이 어느 쪽인지 모르겠어요. 몇 시인가요?', opts: o2.slice(0, 3) }); x.time = null; x.end = null; tm = null; }
      }
      // "7시 이후", "3시쯤부터 가능"은 정해진 시간이 아니다
      if (tm && tm.time && tm.src) {
        var tail = T.slice(tm.src.e, tm.src.e + 16), lead = T.slice(Math.max(0, tm.src.s - 8), tm.src.s);
        if (/^\s*(쯤|경|정도)?\s*(이후|넘어서|지나서|지나야|부터\s*(는\s*)?(가능|괜찮|돼|됩|시간|비어)|까지는?\s*(가능|괜찮|돼|됩)|(에|엔|에는|이면|면)?\s*(가능|될\s?듯|될\s?것))/.test(tail) || /(빨라야|늦어도|일러도)\s*$/.test(lead)) {
          a2.push({ f: 'time', q: '시간이 아직 정해지지 않은 것 같아요. 몇 시인가요?', opts: [tm.time] }); x.time = null; x.end = null;
        }
      }
      a2.forEach(function (q) { if (q.opts) q.opts = q.opts.filter(function (v, i, a) { return a.indexOf(v) === i; }); });
      n2 = n2.filter(function (n) { return !(n.alt || /읽었어요/.test(n.t)) || !a2.some(function (q) { return q.f === n.f; }); }); // 묻는 칸에 짐작한 값을 함께 보이지 않는다
      return { x: x, ask: a2, notes: n2 };
    }
    var out = [];
    function pushItem(r, area) {
      var x = r.x;
      x.place = x.place || place;
      var org = /예약|진료|내원|시술|검진|방문/.test(T) ? /(?:^|\n)\s*\[([^\]\n]{2,16})\]/.exec(T.replace(/\[\s*(Web발신|국외발신|국제발신|광고)\s*\]/g, '')) : null;
      if (org && (/공지|안내|알림|발신|원데이|클래스/.test(org[1]) || /(모임|스터디|수업|강의|레슨)$/.test(org[1]))) org = null;
      if (org && x.place && x.place.indexOf(org[1].trim()) < 0 && x.place.length <= 14) x.place = org[1].trim() + ' ' + x.place;
      else if (org && !x.place) x.place = org[1].trim();
      var sent = area || { a: 0, b: T.length };
      x.title = r.title || (r.row === undefined ? pickTitle(S, head, sent) : '') || '';
      if (!x.title) { var mt = /([가-힣]{1,3}산)(?:에|을|으로)?\s?(?:같이\s?|함께\s?)?(?:갈|가자|가요|가실|갑시다|오를|오르)/.exec(T); if (mt && !/^(우산|재산|계산|예산|생산|부산|울산|마산|군산|안산|아산|서산|오산|일산|익산|경산|논산)$/.test(mt[1])) x.title = mt[1]; } // "관악산 갈 사람?"
      if (x.title && !r.title && (TAIL_BAD.test(x.title) || PLAIN_NAME.test(x.title))) x.title = '';
      // 되풀이하는 모임 이름에 붙은 달·회차는 다음 달에도 그대로 남으므로 뗀다 ("새솔 책모임 1월" → "새솔 책모임")
      if (x.repeat !== 'none' && x.title) { var bare = x.title.replace(/(^|\s)(\d{1,2}월|\d{1,3}(회차|번째|회|차))(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim(); if (bare.length >= 2) x.title = bare; }
      if (org && (!x.title || x.title === org[1].trim())) x.title = org[1].trim() + ' 예약';
      if (!x.title && S.goneName) x.title = S.goneName;
      var noName = !x.title;
      if (noName) { // 이름 붙일 말이 없으면 종류로
        var TT = r.row === undefined ? T : r.row; // 일정표에서는 다른 줄의 이름을 빌려 오지 않는다
        var own = /(?:^|[\s\d\]])((?:(?:엄마|아빠|어머니|아버지|할머니|할아버지|장모님|장인어른|시어머니|시아버지|[가-힣]{2,4})\s)?(?:생신|생일|돌잔치|결혼식)|(?!이번|다음|우리|저희|첫|정기)[가-힣]{2,8}(?:모임|클럽|스터디|크루|동아리))(?=[\s,.!\]은는이가을를의에도]|$)/.exec(TT);
        // 시간을 말한 '저녁 8시'나 가게 이름의 '책방', '카페'만 보고 식사나 독서모임이라 짓지 않는다
        var ty = typeOf(TT.replace(/(저녁|점심|아침)(에)?\s*(?=\d{1,2}\s?[시:]|이고|이며|이에요|입니다)/g, '').replace(/[가-힣A-Za-z]*(책방|서점|도서관|카페|서재|식당|한강공원|운동장)/g, '')); x.title = own ? own[1].trim() : { book: /트레바리/.test(TT) ? '트레바리 독서모임' : '독서모임', run: '운동', study: '스터디', meal: '식사', talk: '모임', etc: '모임' }[ty];
        if (!own && !S.tag && !S.club) x.made = x.title;
        if (S.badName && !own && !S.tag && !S.club) { x.title = ''; r.ask.push({ f: 'title', q: '무슨 모임인가요?' }); } // 이름 같지 않은 말뿐이면 비워 두고 묻는다
      }
      // 어느 모임인지는 맨 앞 꼬리표나 인사말이 알려 준다: "[그먼드]", "안녕하세요 트레바리입니다"
      var who = org ? '' : S.tag || S.club;
      if (who && x.title.replace(/\s/g, '').indexOf(who.replace(/\s/g, '')) < 0) {
        if (who.replace(/\s/g, '').indexOf(x.title.replace(/\s/g, '')) >= 0) x.title = who;
        else if (noName && (/(모임|클럽|스터디|크루|동아리|정모)$/.test(who) || !/모임|스터디/.test(x.title))) x.title = who;
        else x.title = (who + ' ' + x.title).slice(0, 40);
      }
      if (x.repeat !== 'none') x.title = x.title.replace(/(^|\s)\d{1,2}월(?=\s)/g, '').trim();
      if (S.askPlace && !x.place) r.ask.push({ f: 'place', q: '장소가 바뀌었다는데 어디인지 못 찾았어요. 어디인가요?' });
      // 시간도 장소도 사람도 없는 짧은 말은 약속인지 알 수 없다 (예: "오늘 진짜 웃겼다")
      if (noName && !x.time && !r.ask.some(function (q) { return q.f === 'time'; }) && !x.place && !x.with.length && !x.fee && x.repeat === 'none' && T.length < 40 && !dates.some(function (d) { return d.type !== 'rel' && d.date && d.date === x.date; })) x.weak = true;
      // 시간도 장소도 없이 묻기만 하는 말은 아직 일정이 아니다 ("오늘 점심 뭐 먹지", "토요일에 영화 볼래?")
      if (!x.time && !x.place && !x.with.length && !x.fee && x.repeat === 'none' && T.length < 60 && !r.ask.some(function (q) { return q.f === 'time'; }) && /(\?|(뭐|뭘|어디|언제|누구|무슨)[^\n]{0,14}(지|까|냐|니|래|나|가|해)|(할까|볼까|갈까|먹을까|만날까|할래|볼래|갈래|먹을래|어때|어떨까))[\s~!?.ㅋㅎㅠ]*$/.test(T)) x.weak = true;
      // 이미 끝난 일을 이야기하는 말 ("오늘 회식 진짜 재밌었다")
      if (!x.time && !x.place && !x.fee && x.repeat === 'none' && T.length < 60 && /[가-힣](었|았|했|웠|였)(다|어|어요|음|네|네요|지|죠|습니다)(?=[\s.!~,ㅋㅎㅠ]|$)|수고\s?(하셨|했|많)|조심히\s?(들어가|가)/.test(T) && !/(잡았|정했|예약했|바뀌었|바꿨|옮겼)/.test(T) && !(x.date && x.date > now)) x.weak = true;
      if (!x.time && x.repeat === 'none' && /지난\s?(?:주|번|달|[월화수목금토일]요일)|어제|그저께/.test(T) && /[가-힣](?:었|았|했|웠|였)(?:다|어요|습니다|네|음|죠)|(?:수고|고생)[^\n.]{0,4}\s?(?:하셨|많)/.test(T) && !/다음\s?(?:주|달|모임|번)|이번\s?주|내일|모레|예정|만나요|봬요|오세요/.test(T)) x.weak = true;
      // 날짜도 시간도 정해지지 않은 말("언제 한번 밥 먹어요")은 아직 약속이 아니다
      if (!x.date && !x.time && x.repeat === 'none' && dates.every(function (d) { return d.type === 'vague' || !d.date; }) && /언제\s?(한\s?번|밥|봐|보|만나|시간)|조만간|한번\s?(봐|보자|모이|만나|밥)|시간\s?(될|되면|날)\s?때/.test(T)) x.weak = true;
      x.type = typeFor(x.title, T);
      if (!x.date && !r.ask.some(function (q) { return q.f === 'date'; })) r.ask.push({ f: 'date', q: '날짜를 찾지 못했어요. 언제인가요?' });
      if (!out.length) real.filter(function (y) { return y.role === 'deadline' && y.date && y.date >= now && y.date !== x.prepDue && y.date !== x.date && !/^\s*(\([^)]*\))?\s*(부터|~|-)/.test(T.slice(y.e)); }).slice(0, 2).forEach(function (y) {
        var ys = sentenceOf(S, y.s), WH = /신청|접수|모집|입금|투표|회신|예약|제출|댓글|답장|환불|취소|과제|체크/, bf = T.slice(ys.a, y.s).split(/까지/).pop(), what = WH.exec(bf) || WH.exec(T.slice(y.e, ys.b)); // 넣지 않은 마감은 말해 준다
        r.notes.push({ f: 'date', t: (what ? (what[0] === '체크' ? '참석 확인' : what[0]) + ' ' : '') + '마감 ' + korD(y.date) + '은 따로 넣지 않았어요', info: true });
      });
      x.ask = r.ask; x.notes = r.notes;
      out.push(x);
    }
    var place = '';
    // ── 되풀이
    // "매주 화 8시 풋살 / 매주 토 9시 축구"처럼 줄마다 요일과 시간이 따로 있으면 줄마다 한 건이다
    if (reps.length > 1 && reps.some(function (r) { return r.wds && r.wds.length; })) reps = reps.filter(function (r) { return r.kind !== 'weekly' || r.wds && r.wds.length; }); // "매주 모입니다"는 요일이 적힌 줄을 되풀이한 말이다
    var segL = []; if (reps.length > 1 && !vote) T.split('\n').forEach(function (ln, i) { var a = S.lineStart[i]; ln.split(/([,\/]\s*(?=매주|격주|매월|매달))/).forEach(function (p, k) { if (k % 2 === 0) segL.push({ a: a, b: a + p.length }); a += p.length; }); });
    var repLines = segL.filter(function (L) { var on = function (y) { return y.s >= L.a && y.s < L.b; }; return reps.some(on) && times.some(function (y) { return on(y) && (y.role === 'start' || y.role === 'plain'); }); });
    if (repLines.length >= 2) {
      var topR = head.replace(/(^|\s)\d{1,2}월(?=\s|$)/g, ' ').trim(); if (!coreName(topR) || PLAIN_NAME.test(topR)) topR = '';
      var restT = T; repLines.forEach(function (L) { restT = blank(restT, L.a, L.b); });
      var shared = findPlace({ raw: '', text: restT, work: restT, lineStart: S.lineStart, months: [] }, null);
      repLines.forEach(function (L) {
        var one = T.slice(L.a, L.b), named = ACT.test(one.replace(/(저녁|점심|아침)\s*(?=\d)/g, ''));
        parseMeet({ raw: one, text: one, work: work0.slice(L.a, L.b), lineStart: [0], months: [] }, now, nowTime).items.forEach(function (x) {
          x.title = !named && topR ? topR : topR && x.title.indexOf(topR) < 0 && topR.indexOf(x.title) < 0 ? topR + ' ' + x.title : x.title && topR.indexOf(x.title) >= 0 ? topR : x.title;
          x.place = x.place || shared; if (fee && x.fee === null) { x.fee = fee.v; if (fee.by) x.feeBy = fee.by; } if (!x.prep) { x.prep = prep.text; x.prepDue = prep.due; }
          x.type = typeFor(x.title, one); delete x.weak; out.push(x);
        });
      });
      return { items: out, skip: null };
    }
    if (reps.length && !vote) {
      var startD = null;
      real.forEach(function (d) { if (d.date && (d.role === 'first' || d.role === 'from' || d.role === 'event') && (!startD || d.role === 'first')) startD = d; });
      if (!startD) real.forEach(function (d) { if (d.date && d.role === 'plain' && d.type === 'abs' && d.date >= now && !startD && /(다음|부터|시작|첫)/.test(lineOf(S, d.s).text)) startD = d; });
      var fromMonth = S.months.filter(function (x) { return x.from; })[0];
      var start = startD ? startD.date : fromMonth ? iso(+now.slice(0, 4) + (fromMonth.month < +now.slice(5, 7) ? 1 : 0), fromMonth.month, 1) : now;
      if (start < now) start = now;
      if (start === now && /(오늘|금일)[^\n]{0,28}(쉽니다|쉬어|쉬겠|쉴게|휴무|휴강|없습니다|없어요|취소|건너뜁|건너뛰)/.test(T)) start = addDays(now, 1);
      if (start === now && /이번\s?주[^\n]{0,20}(쉽니다|쉬어|쉬겠|쉴게|휴무|휴강|없습니다|없어요|취소|건너뜁|건너뛰)/.test(T)) start = addDays(now, 7 - ((dow(now) + 6) % 7));
      var total = /총\s*(\d{1,2})\s*(회|번|주)/.exec(T);
      var mainL = lineOf(S, reps[0].s);
      place = findPlace(S, mainL);
      reps.forEach(function (r) {
        var base = finish({}, null, mainL), tm = base.x.time;
        function firstOn(make) { // start부터 처음 오는 날. 오늘인데 시간이 지났으면 그다음
          var c = make(start);
          if (c === now && tm && nowTime && tm <= nowTime) c = make(addDays(now, 1));
          return c;
        }
        var wds = r.wds && r.wds.length ? r.wds : (startD ? [dow(startD.date)] : []);
        if (r.kind === 'weekly' || r.kind === 'biweekly') {
          var fromD = ev.filter(function (d) { return d.date && !d.invalid && !d.wdBad && d.date >= now; })[0];
          if (!wds.length && fromD && (r.kind === 'weekly' || r.kind === 'biweekly')) { pushItem(finish({ repeat: r.kind }, fromD, mainL), mainL); return; }
          if (!wds.length) { var b0 = finish({ repeat: r.kind }, null, mainL); b0.ask.push({ f: 'date', q: '무슨 요일인지 찾지 못했어요. 처음 모이는 날이 언제인가요?' }); pushItem(b0, mainL); return; }
          wds.forEach(function (wd) {
            var b1 = finish({ repeat: r.kind }, null, mainL);
            var d0 = firstOn(function (from) { return addDays(from, (wd - dow(from) + 7) % 7); });
            if (startD && r.kind === 'biweekly' && dow(startD.date) === wd) d0 = startD.date;
            b1.x.date = d0;
            if (total && r.kind === 'weekly') b1.x.until = addDays(d0, 7 * (+total[1] - 1));
            else if (total && r.kind === 'biweekly' && total[2] !== '주') b1.x.until = addDays(d0, 14 * (+total[1] - 1));
            if (r.kind === 'biweekly' && !startD) b1.notes.push({ f: 'date', t: '격주의 첫날을 ' + korD(d0) + '로 읽었어요. 다르면 고쳐 주세요' });
            pushItem(b1, mainL);
          });
        } else if (r.kind === 'nth') {
          r.nths.forEach(function (n) {
            var b2 = finish({ repeat: n < 0 ? 'monthlyLast' : 'monthlyNth' }, null, mainL);
            b2.x.date = firstOn(function (from) {
              var y = +from.slice(0, 4), mo = +from.slice(5, 7);
              for (var k = 0; k < 14; k++) { var c = n < 0 ? lastOf(y, mo, r.wds[0]) : nthOf(y, mo, r.wds[0], n); if (c && c >= from) return c; mo++; if (mo > 12) { mo = 1; y++; } }
              return null;
            });
            pushItem(b2, mainL);
          });
        } else if (r.kind === 'mdate') {
          var b3 = finish({ repeat: 'monthlyDate' }, null, mainL);
          b3.x.date = firstOn(function (from) { var y = +from.slice(0, 4), mo = +from.slice(5, 7); for (var k = 0; k < 14; k++) { if (r.day <= dim(y, mo) && iso(y, mo, r.day) >= from) return iso(y, mo, r.day); mo++; if (mo > 12) { mo = 1; y++; } } return null; });
          pushItem(b3, mainL);
        }
      });
      return { items: out, skip: null };
    }
    // ── 일정표 (줄마다 날짜)
    var rowFee = false;
    if (dateLines.length >= 2 && !vote) {
      if (fee && dateLines.some(function (L) { return new RegExp(WON_RE).test(T.slice(L.a, L.b)); })) fee = null, rowFee = true;
      // 이름은 머리글로 통일하고, 장소와 시간은 그 줄에 적힌 것만 쓴다. 표 밖에 따로 적힌 것은 모든 줄에 쓴다.
      var top = head.replace(/(^|\s)(\d{4}년|\d{1,2}월|새해|이번\s?달|다음\s?달|상반기|하반기)(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
      if (!coreName(top) || PLAIN_NAME.test(top)) top = '';
      var rowsL = dateLines.map(function (L) {
        var SEP = function (x) { return x.replace(/[\/|·]/g, ' '); }, s0 = L.d.e, w0 = S.work.slice(s0, L.b).replace(/\(?\s*시간[^)\n]*\)?/, gap).replace(/^\s*[)\]]/, gap);
        w0 = SEP(w0); var S2 = { raw: '', text: SEP(T.slice(s0, L.b)), work: w0, lineStart: [0], months: [] }, pl = findPlace(S2, { a: 0, b: w0.length });
        S.work = S.work.slice(0, L.a) + T.slice(L.a, L.b).replace(/[^\n]/g, ' ') + S.work.slice(L.b);
        return { L: L, place: pl, rest: cleanTitle(S2.work) };
      });
      var common = findPlace({ raw: '', text: maskLines(T), work: S.work, lineStart: S.lineStart, live: S.live && maskLines(S.live), newPlace: S.newPlace, askPlace: S.askPlace, months: [] }, null), anyPlace = rowsL.some(function (y) { return y.place; });
      function maskLines(t) { dateLines.forEach(function (L) { t = t.slice(0, L.a) + new Array(L.b - L.a + 1).join(' ') + t.slice(L.b); }); return t; }
      var outside = times.filter(function (y) { return !dateLines.some(function (L) { return y.s >= L.a && y.s < L.b; }); });
      rowsL.forEach(function (y) {
        var L = y.L, mine = times.filter(function (z) { return z.s >= L.a && z.s < L.b; }), r = finish({}, L.d, L, mine.some(function (z) { return z.role === 'start' || z.role === 'plain'; }) ? mine : outside), rest = y.rest, nm = '';
        rest = rest.replace(/(^|\s)(집결|집합|해산|출발|도착|종료|시작|휴식|미정|추후\s?공지)(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
        if (rest && !y.place && top && !ACT.test(rest) && anyPlace && rest.length <= 20) { y.place = rest; r.notes.push({ f: 'place', t: "'" + rest + "'을(를) 장소로 읽었어요" }); rest = ''; }
        if (rest && !y.place && !common && top && !ACT.test(rest) && typeOf(top) === 'run' && rest.length <= 20) { y.place = rest; r.notes.push({ f: 'place', t: "'" + rest + "'을(를) 장소로 읽었어요" }); rest = ''; }
        if (rest && top && !ACT.test(rest)) { r.x.memo = rest; rest = ''; }
        nm = !rest ? top : !top || rest.indexOf(top) >= 0 ? rest : top.indexOf(rest) >= 0 ? top : top + ' ' + rest;
        if (rowFee) { var fo = findFee({ work: T.slice(L.a, L.b) }); r.x.fee = fo ? fo.v : null; if (fo && fo.by) r.x.feeBy = fo.by; else delete r.x.feeBy; }
        if (!nm) r.row = T.slice(L.a, L.b);
        nm = nm.replace(/\s+[-–—|·]+$/, '');
        r.title = nm; r.x.place = y.place || common; place = '';
        pushItem(r, L);
      });
      return { items: out, skip: null };
    }
    // ── 한 번 만나는 약속
    var d = null;
    if (!vote) d = ev.filter(function (x) { return x.role === 'event'; })[0] || ev.filter(function (x) { return x.role === 'first'; })[0] || ev.filter(function (x) { return timesOnLine(x); })[0] || ev[0] || null;
    function timesOnLine(x) { var L = lineOf(S, x.s); return times.some(function (tm) { return tm.s >= L.a && tm.s <= L.b && (tm.role === 'plain' || tm.role === 'start'); }); }
    var area = d ? sentenceOf(S, d.s) : null, lineA = d ? lineOf(S, d.s) : null;
    place = findPlace(S, lineA);
    var r = finish({}, d, lineA);
    if (vote) { r.ask.push({ f: 'date', q: '아직 날짜를 정하는 글 같아요. 정해지면 날짜를 넣어 주세요.' }); r.x.time = null; r.x.end = null; }
    else if (!d && dates.some(function (x) { return x.type === 'vague'; })) r.ask.push({ f: 'date', q: '날짜가 아직 뚜렷하지 않아요. 정해지면 넣어 주세요.' });
    else if (!d && real.some(function (x) { return x.role === 'deadline'; })) r.ask.push({ f: 'date', q: '마감 날짜만 보여요. 모이는 날은 언제인가요?' });
    if (!head && !area) area = { a: 0, b: T.length };
    if (!r.x.place && !place && T.indexOf('\n') < 0) { // 한 줄짜리 글에서 남은 짧은 말은 장소로 본다
      var segs = S.work.split(/ {2,}|[,/|()!?~]|\.(?!\d)/).map(function (s) { return s.trim(); }).filter(Boolean);
      var loose = segs.filter(function (s) { return !ACT.test(s) && /^[가-힣]{2,5}( [가-힣]{2,5})?$/.test(s) && !/(요|다|자|음|함|까|해|줘|게|로|서|고|면|데|네|지|어|아)$/.test(s) && !NOT_NAME.test(s); });
      if (loose.length === 1 && segs.length <= 2 && T.split(/\s+/).length <= 6 && !/^(만나|보자|봐|봬|가자|와|오세요|모여|먹자|출발|도착|집결|집합|시작|예정|확정|참석|불참|가능|필참|콜|오케이|나중|시간|장소|그럼|일단|알겠어|확인)/.test(loose[0])) { place = loose[0]; S.work = S.work.replace(loose[0], new Array(loose[0].length + 1).join(' ')); r.notes.push({ f: 'place', t: "'" + place + "'을(를) 장소로 읽었어요" }); }
    }
    // 다른 날 다른 시간의 일정이 더 보이는데 나누지 못했으면 말해 준다
    if (d && !vote && r.x.date) {
      var extra = real.filter(function (x) { return x !== d && x.date && x.date !== d.date && !x.invalid && (x.role === 'event' || x.role === 'plain' || x.role === 'first') && x.date >= now && timesOnLine(x); })[0];
      if (extra) r.notes.push({ f: 'date', t: '글에 ' + korD(extra.date) + '도 있는데 하나만 읽었어요. 필요하면 따로 넣어 주세요', also: extra.date });
    }
    pushItem(r, area);
    return { items: out, skip: null };
  }
  function tagName(line) { // 맨 앞 꼬리표에서 모임 이름만
    if (/^\s*\[[^\]\n]+\]\s?\[(오전|오후|AM|PM)?\s?\d/i.test(line)) return ''; // 카톡에서 복사한 보낸 사람 이름
    var g = tagOf(line).replace(/(\s*(공지|안내|모집|알림|초대|일정|일정\s?안내|공지사항))+$/, '').replace(/(^|\s)\d{1,2}월(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
    return !g || g.length > 16 || TAG_PLAIN.test(g) || PLAIN_NAME.test(g) || /임박|급구|재공지|이벤트|오늘|내일|변경|취소|발신|D-\d/.test(g) ? '' : g;
  }
  function clubName(T) { // "망원 필사모임입니다"는 스스로 밝힌 이름이다
    var s = /(?:^|[\n.!~]\s*)[^가-힣A-Za-z0-9\n]*(?:안녕하세요[!~.,\s]*)?(?:저희는\s|여기는\s|우리는\s)?((?:[가-힣A-Za-z0-9]{1,10}\s){0,2}[가-힣A-Za-z0-9]{0,10}(?:모임|클럽|크루|스터디|동호회|동아리|소모임|북클럽|독서회))\s?(?:입니다|이에요|예요|에요)(?=[\s.,!~]|$)/.exec(T), w = s ? s[1].trim() : '';
    if (w && w.length <= 20 && !PLAIN_NAME.test(w) && !/(은|는|이|가|을|를|도|에|에서|의|할|하는|된|있는)\s|요일|\d\s?(시|일|월|분)|^(이번|다음|오늘|내일|모레|첫|새|좋은|마지막|정기|신년|송년)/.test(w)) return w;
    return clubName0(T);
  }
  function clubName0(T) { // "안녕하세요 트레바리입니다" → 트레바리. 사람 이름일 수 있는 짧은 말은 쓰지 않는다
    var m = /^[^가-힣A-Za-z0-9]*(?:안녕하세요|안녕하십니까|반갑습니다)[!~.,\s]*(?:저희는\s|여기는\s)?([가-힣A-Za-z0-9][가-힣A-Za-z0-9 '"]{1,24}?)\s?(?:입니다|이에요|예요|에요)(?=[\s.,!~]|$)/.exec(T);
    if (!m) return '';
    var g = m[1].split(/\s?(?:운영진|운영팀|클럽장|모임장|크루장|파트너|매니저|총무|리더|공지|안내)/)[0].trim();
    if (g.length < 4 && !/(클럽|크루|모임|북스)$/.test(g) || g.length > 20 || /(님|회장|원장|팀장|실장|과장|부장|점장|관장|담당자|사무소|은행|카드|병원|치과|센터)$/.test(g) || PLAIN_NAME.test(g) || TAIL_BAD.test(g)) return '';
    return g;
  }

  // ── 구독·결제 글
  function oldPrice(T, e) { return new RegExp('^\\s*(?:에서|→|->|=>|➡)[^\\n\\d]{0,8}(?:[$₩]\\s?\\d|\\d[\\d,.]*\\s?(?:원|만|천|달러|불))').test(T.slice(e, e + 40)); } // "13,500원에서 17,000원으로"의 앞 금액은 옛 금액이다
  function scanMoney(t) {
    var out = [], m, re;
    re = /(?:USD|US\$|\$)[ \t]?(\d[\d,]*(?:\.\d+)?)|(\d[\d,]*(?:\.\d+)?)[ \t]?(?:달러|불(?![가-힣])|USD)/g; // 줄을 넘어 붙이면 '02:41' 다음 줄의 USD를 41달러로 읽는다
    while ((m = re.exec(t))) out.push({ s: m.index, e: m.index + m[0].length, v: +(m[1] || m[2]).replace(/,/g, ''), cur: 'USD' });
    re = /(?:₩|KRW)\s?(\d[\d,]*)/g;
    while ((m = re.exec(t))) out.push({ s: m.index, e: m.index + m[0].length, v: +m[1].replace(/,/g, ''), cur: 'KRW' });
    re = new RegExp(WON_RE, 'g');
    while ((m = re.exec(t))) { if (!/원|만|천/.test(m[0]) || /[\d.]/.test(t.charAt(m.index - 1) || '')) continue; if (!/원/.test(m[0]) && !/만/.test(m[0])) continue; var v = parseWon(m[0]); if (v !== null && !out.some(function (o) { return m.index >= o.s && m.index < o.e; })) out.push({ s: m.index, e: m.index + m[0].length, v: v, cur: 'KRW' }); }
    return out.sort(function (a, b) { return a.s - b.s; });
  }
  // 낸 돈이 취소되거나 환불됐다는 글. 모임이 취소됐다는 말이 함께 있으면 모임 쪽으로 읽는다
  function refunded(T) {
    if (/취소\s?(하려면|하실|방법|는|를\s?원)|해지/.test(T)) return false;
    if (/승인\s?취소|결제\s?취소|취소\s?완료|취소\s?승인|환불\s?(완료|처리|되었)|취소되었습니다/.test(T)) return true;
    return /(결제|승인|주문|구매|구독료|이용료|요금|\d\s?원|\d달러)[^\n.]{0,24}(취소|환불)\s?(처리|접수|됐|되었|됨|돼)/.test(T) && !(ACT.test(T) && !/결제|승인/.test(T));
  }
  var NOTPAY = /(누적|잔액|잔여|한도|포인트|적립|이용\s?가능)\s?(?:금액|이용금액|이용|사용|승인|합계|은|는|이|액)*\s*[:：]?\s*$/; // 쓴 돈이 아니라 쌓이거나 남은 돈
  function parseSub(S, now, hint, name) {
    var from = null, was = null;
    /* 인상일(from)과 옛 값(was)을 찾고, 결제일이 따로 적혀 있으면 인상일을 결제일로 읽지 않는다 */
    function raise() {
      was = scanMoney(T).filter(function (x) { return oldPrice(T, x.e) || /(기존|현재|원래|종전|이전)[^\n\d]{0,8}$/.test(T.slice(Math.max(0, x.s - 12), x.s)); })[0]; if (!was) return;
      var e = dates.filter(function (d) { return d.date && d.type !== 'ym' && !/(결제일|청구일|납부일)[^\n]{0,8}$/.test(T.slice(Math.max(0, d.s - 12), d.s)) && /^\s*(\([^)]{0,4}\))?\s*(이후\s|결제분?|청구분?)*\s?(부터|부로|이후|에\s?[^\n.]{0,20}(인상|인하|변경|오르|오릅|바뀌|바뀝))/.test(T.slice(d.e, d.e + 40)); })[0];
      if (!e) return; from = e.date;
      if (reps.some(function (r) { return r.kind === 'mdate'; })) next = null;
      else { var o = dates.filter(function (d) { return d !== e && d.date && /(결제|청구|납부|갱신)[^\n]{0,10}$/.test(T.slice(Math.max(0, d.s - 14), d.s)); })[0]; if (o && o.date >= now) next = o.date; }
    }
    var T = S.text, ask = [], notes = [], it = { kind: 'sub', title: '', amount: null, currency: 'KRW', date: null, repeat: null, trialEnds: null, memo: '' };
    if (refunded(T)) return { items: [], skip: 'refund' };
    if (/(?:구독|이용권|멤버십|정기\s?결제|요금제|상품|서비스)[^\n.]{0,14}(?:해지|취소)(?:가|이|를|을)?\s?(?:정상적?으?로?\s?)?(?:완료|되었|됐|처리|했)/.test(T) && !/해지(?:되|하)지\s?않/.test(T)) return { items: [], skip: 'ended' };
    // 한 번만 낸 돈은 구독이 아니다
    if (/단건|일회성|\d+\s?개월\s?권|회원권|수강권|회수권|1회\s?(결제|권|이용권)|한\s?번만\s?결제|원데이|1일권|일일권|입장권|예매/.test(T) && !/정기|매월|매달|구독|자동\s?결제|갱신|멤버십/.test(T)) return { items: [], skip: 'once' };
    if (/(?:예약|신청|수강|예매|참가)\s?취소\s?(?:가\s?)?(?:완료|접수|확정|처리|되었|됐)/.test(T) && !/다음|대신|변경/.test(T)) return { items: [], skip: 'cancel' };
    var isSms = /\[Web발신\]|\[국외발신\]|승인|출금|일시불/.test(T);
    if (isSms && !hint && !/정기|매월|매달|구독|자동|갱신|멤버십|월간|연간|이용권|회비/.test(T) && !KNOWN_SUB.test(T.replace(/스타벅스/g, '')) && !BILL.test(T) && T.split(/\n|\s{2,}/).some(function (l) { return /(?:[가-힣]점|마트|편의점|주유소|약국|택시|주차장|미용실|올리브영|다이소|스타벅스|GS25|CU|세븐일레븐|배달의민족|요기요)\s*$/i.test(l.replace(/(?:누적|잔액)[^\n]*/, '')); })) return { items: [], skip: 'once' }; // 가게 지점 이름만 있는 승인 문자는 한 번 산 것이다
    // 금액
    var sums = scanMoney(T).filter(function (x) {
      var before = T.slice(Math.max(0, x.s - 8), x.s), after = T.slice(x.e, x.e + 6);
      if (NOTPAY.test(T.slice(Math.max(0, x.s - 14), x.s))) return false;
      if (oldPrice(T, x.e)) return false;
      return x.v > 0;
    });
    var pay = sums.filter(function (x) { return /(결제|청구|승인|요금|갱신|금액|월|amount|total|paid)/i.test(T.slice(Math.max(0, x.s - 14), x.s)) || /^\s*(이|가|을|를)?\s*(결제|청구|자동|일시불|씩|\/\s?월)/.test(T.slice(x.e, x.e + 12)); })[0] || sums[0];
    if (pay) { it.amount = pay.v; it.currency = pay.cur; }
    else ask.push({ f: 'amount', q: '금액을 찾지 못했어요. 얼마인가요?' });
    // 주기
    if (/연간|매년|연회비|12개월|(?:^|\s)연\s?[\d$₩]|\(?1년\)?|년마다|annual|yearly|per year|\/\s?년/i.test(T)) it.repeat = 'yearly';
    else if (/매월|매달|[^\d]1개월|월\s?단위|월정액|\(월\)|\/\s?월|monthly|per month|\/\s?mo(nth)?\b|(다음\s?달|\d월)부터[^\n]{0,20}씩|월\s?정기|정기\s?구독|월간|자동이체|요금제|체험|씩 보내|월\s?[\d$₩]|통신요금|관리비|월\s?회비|월\s?이용료|한\s?달/i.test(T) && !/\d\s?개월\s*\d|\d\s?개월권/.test(T)) it.repeat = 'monthly';
    // 날짜
    var reps = scanRepeats(S);
    S.months = [];
    var dates = scanDates(S, now, isSms && !/예정/.test(T) ? 'past' : 'future');
    dates = dates.concat(scanLoose(S, now, dates).filter(function (d) { return d.type === 'day'; })).sort(function (a, b) { return a.s - b.s; });
    var TRY = /체험|trial|무료\s?(이용|기간|사용)|공짜|(첫|한)\s?달\s?(은\s?|간\s?|동안\s?)?(무료|0원)/i, trial = null, next = null, nextStrong = false, paid = null, spare = null, y0 = +now.slice(0, 4);
    // "무료 체험 기간: 12.24 ~ 1.07": 뒤 날짜가 체험이 끝나는 날이다
    if (TRY.test(T)) dates.forEach(function (d, i) {
      var e = dates[i + 1]; if (!e || !d.date || !e.date || d.skip || e.type === 'day' && !/^\s*까지/.test(T.slice(e.e)) || !/^\s*(\([^)]{0,4}\))?\s*(부터|에서|~|-)\s*$/.test(T.slice(d.e, e.s))) return;
      var pre = T.slice(Math.max(0, d.s - 34), d.s), post = T.slice(e.e, e.e + 20);
      if (/(결제|청구|구독|유료)\s?(기간|주기)[^\n]{0,4}$/.test(pre) || !/체험|무료|기간|trial|free/i.test(pre + post)) return;
      d.skip = e.skip = true; if (!trial) { trial = e.date; if (trial < d.date) { var q = parts(trial); trial = iso(q[0] + 1, q[1], Math.min(q[2], dim(q[0] + 1, q[1]))); } }
    });
    dates.forEach(function (d) {
      if (d.type === 'ym' || d.skip) return;
      if (d.type === 'day' && /(체험|무료|이용)\s*(기간)?\s*[:：]?\s*$/.test(T.slice(Math.max(0, d.s - 10), d.s)) && !/^\s*(에|까지|부터|자로|종료|끝|만료)/.test(T.slice(d.e, d.e + 8))) return; // "무료 체험 14일"은 길이다
      var se = sentenceOf(S, d.s), before = T.slice(Math.max(se.a, d.s - 22), d.s), after = T.slice(d.e, Math.min(se.b, d.e + 26));
      after = after.replace(/^\s*\.(?=\s*(?:에|부터|까지|자로|$))/, '');
      // 물건이 오가는 날, 산 날, 해지를 접수한 날은 돈이 나가는 날이 아니다. 다른 날이 적혀 있을 때만 거른다
      if (dates.length > 1 && (/^\s*(\([^)]{0,4}\))?\s*(에|부터|까지)?\s*(출발|배송|도착|발송|수령|배달|출고)/.test(after) || /(주문|접수|가입|배송|해지|신청|발행|작성)\s?(날짜|일자|일시|일|접수일)\s*[:：]?\s*$/.test(before))) { if (!spare) spare = d.date; return; }
      if (/(결제|청구|출금|자동이체)(는|은|일은|가)\s[^\n.\d]{0,14}$/.test(before)) { if (!nextStrong) { nextStrong = true; next = d.date && d.noYear && d.date < now ? iso(+d.date.slice(0, 4) + 1, +d.date.slice(5, 7), +d.date.slice(8)) : d.date; } return; }
      var fut = d.date;
      if (d.noYear && fut && fut < now) { var p = parts(fut); if (p[2] <= dim(p[0] + 1, p[1])) fut = iso(p[0] + 1, p[1], p[2]); }
      if (/^\s*(\([^)]{0,4}\))?\s*(부터\s*(20)?\d|(부터)?\s*[~\-]\s*\d)/.test(after) && /(체험|trial|기간)/i.test(before)) return; // 체험 기간의 시작 날짜
      if (fut !== d.date && diffDays(now, fut) > 200) fut = d.date; // 해가 없는 지난 날짜를 내년으로 넘기면 엉뚱한 날이 된다
      if (TRY.test(T) && /^\s*(\([^)]{0,4}\))?\s*(부터|에)?\s*[^\n.]{0,12}(체험|무료|시작|가입)/.test(after) && !/^[^\n.]{0,14}(종료|끝|만료|결제|까지)/.test(after) && !/(종료|끝나는|만료)[^\n]{0,6}$/.test(before)) return; // 체험을 시작한 날
      if (TRY.test(T) && /^\s*(\([^)]{0,4}\))?\s*(부터|에)\s*[^\n.\d]{0,8}(결제|청구|출금|나가|나간|빠져)/.test(after) && !/(종료|끝나는|만료)[^\n]{0,6}$/.test(before)) { if (!nextStrong) { nextStrong = true; next = fut || d.date; } return; } // "3월 20일부터 결제"
      if (TRY.test(T) && (d.date === now || /^\s*부터/.test(after)) && !/(결제|청구|출금|빠져|나가|나간|나감|원씩|\d원)/.test(after.split(/[.!\n]/)[0]) && !/^\s*(에|까지)?\s*(종료|끝|만료)/.test(after)) return; // "무료체험 신청함, 오늘부터"
      if (TRY.test(T) && /(ends?|expires?|ending)\s?(on\s?)?$/i.test(before)) { if (!trial) trial = fut || d.date; return; }
      // "무료체험이 1월 3일 종료되며 이후 월 11,900원 자동 결제": 바로 뒤에 끝난다는 말이 있으면 결제일이 아니라 체험이 끝나는 날이다
      if (TRY.test(T) && !/결제[^\n]{0,4}$/.test(before) && (/^\s*(\([^)]{0,4}\))?\s*(에|까지|부로|자로|자정에?|부)?\s*(무료\s?)?(체험|이용|기간)?\s*(이|가|은|는)?\s*(모두\s?)?(종료|끝|만료|마감)/.test(after) || /(종료|만료|끝나는)\s?(일|날|일자)?\s*(은|:|：)?\s*$/.test(before) || /^\s*(\([^)]{0,4}\))?\s*까지\s?[^\n.]{0,6}(해지|취소|탈퇴)/.test(after) || /(체험|무료\s?이용|무료\s?기간|무료)[^\n]{0,12}$/.test(before) && /^\s*(\([^)]{0,4}\))?\s*까지/.test(after) || /^\s*(\([^)]{0,4}\))?\s*까지\s?(는\s?)?(무료|체험)/.test(after))) { if (!trial) trial = fut || d.date; return; }
      if (/^\s*(\([^)]{0,4}\))?\s*(에|부터|부로|에는)?\s*[^\n.]{0,44}(자동\s?결제|결제됩|결제될|결제가\s?시작|청구됩|청구될|출금됩|출금될)/.test(T.slice(d.e, Math.min(se.b, d.e + 60)))) { if (!nextStrong) { nextStrong = true; next = fut || d.date; } return; }
      if (/^\s*(\([^)]{0,4}\))?\s*(에|자로)?\s*[^\n.\d]{0,24}((결제|출금|이체|납부|청구)(될)?\s?예정|(출금|이체|납부|청구)(됩|될))/.test(T.slice(d.e, Math.min(se.b, d.e + 40)))) { if (!nextStrong) { nextStrong = true; next = fut || d.date; } return; }
      if (/(체험|trial)[^\n]{0,22}$/i.test(before) && !/결제/.test(before.slice(-6)) || /^\s*(에|까지|부로)?\s*(무료\s?)?(체험)?\s*(종료|끝|만료)/.test(after) && /체험|trial/i.test(T)) { if (!trial) trial = fut || d.date; return; }
      if (/^[^\n]{0,18}(실패|취소)/.test(after) && !/다시|재시도/.test(after.slice(0, 8))) return;
      if (/((?:다음|차기|차회)\s?(결제|출금|이체|납부|청구|후원|갱신)|(결제|출금|이체|납부|청구)\s?예정|next billing|renews?)[^\n]{0,12}$/i.test(before)) { if (!nextStrong) { nextStrong = true; next = fut || d.date; } return; }
      if (/(다음\s?결제|결제\s?예정|갱신|만료|next billing|renew|다음\s?청구|결제일|청구일)[^\n]{0,10}$/i.test(before) || /^\s*(에|부터|부로|에는)?\s*[^\n]{0,14}(자동\s?결제|갱신|청구|다시\s?결제|결제될|결제\s?예정|인상|변경|만료|부터)/.test(after)) { if (!next) next = fut || d.date; return; }
      if (!paid) paid = d.date;
    });
    if (/인상|인하|변경|오릅|오르|오른|올라|올립|조정|바뀝|바뀌/.test(T)) raise(); // 값이 바뀐다는 글
    if (!paid && !next && spare) paid = spare;
    var tryAsk = false, rel = /(\d{1,2})\s*일\s*(후|뒤)[^\n]{0,8}(종료|끝|만료)/.exec(T);
    if (!trial && rel && /체험|trial/i.test(T)) trial = addDays(now, +rel[1]);
    var md = reps.filter(function (r) { return r.kind === 'mdate'; })[0];
    // "체험이 끝나고 1월 10일부터 결제": 끝나는 날이 안 적혔으면 결제 전날까지로 본다
    if (!trial && next && next > now && TRY.test(T) && /(체험|무료)[^\n]{0,20}(끝|종료|만료|후|뒤|중)|(첫|한)\s?달/.test(T)) { trial = addDays(next, -1); notes.push({ f: 'date', t: '무료 체험은 결제 전날(' + korD(trial) + ')까지로 읽었어요' }); }
    var mv = /(?:변경\s?후|바뀐|새)[^\n:：\d]{0,10}[:：]?\s*(?:매[월달]\s*)?(\d{1,2})일(?!\s?(?:까지|이내))|\d{1,2}일에서\s?(?:매[월달]\s*)?(\d{1,2})일로/.exec(/결제일|출금일|이체일|납부일/.test(T) ? T : ''), moved = null;
    if (mv) { var dd = +(mv[1] || mv[2]), m0 = +now.slice(5, 7), y1 = y0; if (dd < +now.slice(8, 10)) { m0++; if (m0 > 12) { m0 = 1; y1++; } } if (dd >= 1 && dd <= 28) moved = iso(y1, m0, dd); }
    if (!trial && !next && !md && TRY.test(T)) { paid = null; tryAsk = true; } // 체험을 시작한 날은 결제일이 아니다
    if (trial) {
      if (next && next === trial) trial = addDays(next, -1);
      it.trialEnds = trial;
      it.date = next && next > trial ? next : addDays(trial, 1);
      if (!(next && next > trial)) notes.push({ f: 'date', t: '체험이 끝난 다음 날(' + korD(it.date) + ')부터 결제되는 것으로 읽었어요' });
      if (!it.repeat) it.repeat = 'monthly';
    } else if (moved) it.date = moved;
    else if (next) it.date = next;
    else if (md) {
      var y = y0, mo = +now.slice(5, 7), k, c;
      for (k = 0; k < 3; k++) { c = iso(y, mo, Math.min(md.day, dim(y, mo))); if (c >= now) break; mo++; if (mo > 12) { mo = 1; y++; } }
      it.date = iso(y, mo, Math.min(md.day, 28)) < c && md.day > 28 ? iso(y, mo, Math.min(md.day, dim(y, mo))) : c;
      if (md.day > 28) it.date = lastDayAnchor(c, md.day);
      if (!it.repeat) it.repeat = 'monthly';
    } else if (paid && isSms && diffDays(paid, now) > 300) { ask.push({ f: 'date', q: '결제한 날이 언제인지 모르겠어요. 며칠에 나가나요?' }); }
    else if (paid) it.date = paid;
    else {
      var ymOnly = dates.filter(function (d) { return d.type === 'ym'; })[0];
      ask.push({ f: 'date', q: tryAsk ? '체험이 끝나고 처음 결제되는 날을 찾지 못했어요. 언제인가요?' : ymOnly ? ymOnly.month + '월 며칠에 결제되나요?' : '결제일을 찾지 못했어요. 며칠에 나가나요?' });
    }
    if (dates.some(function (d) { return d.invalid; }) && !it.date && !ask.some(function (q) { return q.f === 'date'; })) ask.push({ f: 'date', q: '달력에 없는 날짜예요. 며칠에 나가나요?' });
    if (!it.repeat && hint === 'monthly') { it.repeat = 'monthly'; notes.push({ f: 'repeat', t: '매달 나가는 것으로 읽었어요' }); }
    if (!it.repeat) ask.push({ f: 'repeat', q: '매달 나가는 돈인가요?', opts: ['monthly', 'yearly'] });
    // 새 값을 내는 날보다 앞선 결제일은 아직 옛 값이다
    if (from && was && pay && was.v !== pay.v && was.cur === pay.cur && it.date && it.date >= now && it.date < from) { it.raise = { from: from, was: was.v }; notes.push({ f: 'amount', t: korD(from) + ' 전에 나가는 것은 ' + money(was.v, was.cur) + ', 그 뒤로는 ' + money(pay.v, pay.cur) + '으로 넣어요', info: true }); }
    // 낼 만한 금액이 둘 이상이면 고르지 않고 묻는다
    var vals = sums.filter(function (x) { return x.cur === (pay && pay.cur) && !/(부가세|할인|쿠폰|캐시백|수수료|배송비|정가|최대|총|합계|누적|취소|환불)[^\d\n]{0,8}$/.test(T.slice(Math.max(0, x.s - 14), x.s)) && !/^\s?(할인|적립|쿠폰|이상|캐시백|환불|취소)/.test(T.slice(x.e, x.e + 8)); }).map(function (x) { return x.v; }).filter(function (v, i, l) { return l.indexOf(v) === i; });
    if (pay && !it.raise && vals.length > 1) { it.amount = null; ask.unshift({ f: 'amount', q: '금액이 ' + vals.length + '개 적혀 있어요. 지금부터 얼마가 나가나요?', opts: vals.slice(-4).reverse() }); }
    it.title = subTitle(T, isSms, pay, name);
    if (/^(베이직|스탠다드|스탠더드|프리미엄|광고형|기본|개인|학생|가족)(\s?(요금제|플랜|형))?$/.test(it.title)) { // 요금표만 있고 서비스 이름이 없다
      it.title = ''; if (sums.length > 1) { it.amount = null; ask.unshift({ f: 'amount', q: '요금이 여러 가지예요. 얼마짜리를 쓰나요?' }); }
    }
    if (!it.title) ask.push({ f: 'title', q: '무슨 구독인가요?' });
    var url = /https?:\/\/[^\s)]+/.exec(S.raw); if (url && /해지|취소|cancel|unsubscribe|manage/i.test(S.raw)) it.memo = url[0].slice(0, 200);
    it.ask = ask; it.notes = notes;
    return { items: [it], skip: null };
  }
  function lastDayAnchor(c, day) { // 말일 결제는 31일로 적어 둬야 달마다 말일로 당겨진다
    var p = parts(c);
    for (var k = 0; k < 12; k++) { var mo = p[1] - k, y = p[0]; while (mo < 1) { mo += 12; y--; } if (dim(y, mo) >= day) return iso(y, mo, day) <= c ? (k === 0 ? iso(y, mo, day) : c) : c; }
    return c;
  }
  /* 결제 문자에 늘 붙는 말을 걷어 내고도 남는 것이 있어야 이름이다. "총", "월", "1년마다 자동 갱신", "입 통장", "전일까지"는 남는 것이 없다 */
  var BILL_W = /\d+\s?(?:년|개월|달|월|일|건|회|차)?|(?:매|격)?(?:년|월|달)(?:마다|간)?|연간?|총|누적|잔액|합계|자동|정기|갱신|연장|결제|출금|입금|입출|입|통장|계좌|체크|신용|카드|승인|이체|납부|납입|청구|전일|전날|당일|까지|부터|마다|확인|안내|알림|내역|예정일?|완료|정상|처리|이용|사용|금액|요금|고객|회원권?|님|및|외|건|일시불|할부|잔여|한도|web|발신|cms|해외|국내|본인|가족|에서|으로|로|이|가|은|는|을|를|에|[^가-힣A-Za-z]/gi;
  function nameless(v) { return String(v || '').replace(BILL_W, '').length < 1; }
  function subTitle(T0, isSms, pay, hintName) {
    // 카드사와 은행은 돈을 낸 곳이 아니라 알려 준 곳이다. 떼고 남는 말에서 이름을 찾는다
    var T = T0.replace(/\[[^\]\n]*(?:카드|은행|뱅크|페이)\s?(?:\([^)]*\))?\s?(?:결제|알림|안내|승인)?\s?\]/g, ' ').replace(/\[\s?(?:신한|국민|KB|KB국민|우리|하나|삼성|현대|롯데|농협|NH|NH농협|비씨|BC|IBK|기업|SC|SC제일|씨티|수협|신협|새마을금고|우체국|토스|카카오)\s?(?:체크|승인|결제|출금)?\s?\]/g, ' ').replace(/(^|\n)\s*(?:[가-힣A-Za-z]{1,8}(?:은행|뱅크)\s?(?:체크\s?)?카드|[가-힣A-Za-z]{1,8}(?:카드|은행|뱅크))\s+(?=(?:정기|자동|결제|승인|출금|이용|안내|\d))/g, '$1').replace(/(결제|출금|이체|승인|갱신)\s?예정(?:일|입니다)?/g, '$1').replace(/^\s+/, '');
    // 이름이 아닌 것에 붙은 이름표 줄과 "(12월분)"은 버리고, 돈을 받는 곳에 붙은 이름표는 이름표만 뗀다
    var PAYEE = /(^|\n)[^가-힣A-Za-z\n]*(?:받는\s?(?:곳|분|사람)|가맹점명?|이용처|사용처|이체처|적요|내역|내용)\s*[:：]?\s+(?=[^\n]*[가-힣A-Za-z])/;
    T = T.replace(/\(\s?\d{1,2}\s?월\s?(?:분|납부분|청구분)?\s?\)/g, ' ').replace(/(^|\n)[^가-힣A-Za-z\n]*(?:결제\s?(?:수단|방법|방식|계좌)|(?:자동\s?)?(?:이체|결제|출금|납부|청구|승인|이용|거래)\s?(?:일시|일자|시각|시간|일|주기)|구분|일시|일자|승인\s?번호|(?:이체|출금)\s?계좌|나간\s?날|나간\s?돈|금액|잔액|남은\s?돈)(?=[\s:：])[^\n]*/g, function (x, a) { return KNOWN_SUB.test(x) ? x : a; });
    var py = PAYEE.exec(T), pn = py && T.slice(py.index + py[0].length).split('\n')[0].replace(/\([^)]*\)|(?:월\s?)?정기\s?(?:구독|결제)|자동\s?(?:이체|결제|납부)|[\d,]+\s?원.*$/g, ' ').replace(/\s+/g, ' ').trim(); if (pn && pn.length >= 2 && pn.length <= 24 && !/은행|뱅크|\d{3}|\*|님$/.test(pn)) return pn;
    if (!/[가-힣A-Za-z]/.test(T)) T = T0;
    var m, GEN = /((?:요금|가격|구독료)\s?(?:인상|인하|변경)|인상(?=\s|$)|구독료|정기\s?구독|구독|월\s?회비|이용권|자동\s?결제|카드\s?결제|요금제|요금이|요금|실패|한도\s?초과|연간|월간|정기\s?결제|결제\s?안내|안내|결제\s?완료|결제|무료\s?체험|무료\s?이용(?:\s?기간)?|무료\s?기간|체험판|체험|갱신\s?안내|갱신|이용료|자동이체|매월|매달|회원님의|회원님|고객님의|고객님|프리미엄\s?멤버십이?|멤버십이?|계정\s?공유)/g;
    function clean(s) { return s.replace(/[\[\]<>【】()'"*]/g, ' ').replace(/\s+/g, ' ').replace(/^[\s:\-·,.]+|[\s:\-·,.]+$/g, '').replace(/(\s+(한\s?달|첫\s?달|\d+일|체험판|정기|자동|카드|월|연|이번\s?달|이번|및|과|와|의|이|가|은|는))+$/, '').slice(0, 30); }
    if (isSms) {
      // 맨 앞 [ ] 안의 회사 이름이 먼저다. 카드사와 은행은 위에서 이미 뗐다
      m = /^\s*(?:\[[^\]]*발신\]\s*)*\[([^\]\n]{2,20})\]/.exec(T); if (m && /[가-힣A-Za-z]/.test(m[1]) && !/공지|안내|광고|발신|알림|승인|결제|출금|문자|(?:카드|체크|은행|뱅크|페이|통장)$/.test(m[1])) return clean(m[1]);
      var s = T.replace(/\[[^\]\n]*(?:체크|통장)\s?\]/g, ' ').replace(/\[[^\]]*(발신|은행|카드)[^\]]*\]/g, ' ').replace(/[^\s]*카드\s?(\(\d+\))?[^\s]*/g, ' ').replace(/\(\d{3,4}\)|\b\d{4}\b(?=\s*승인)|\((?:월간|연간|정기|매월|매달)?\s?(?:구독|결제|이용권|멤버십|월간|연간)\)/g, ' ')
        .replace(/[가-힣A-Za-z]*(?:은행|뱅크)?\s?계좌(?:에서|로)?/g, ' ').replace(/[가-힣]\*[가-힣]+|[가-힣]{2}\*/g, ' ').replace(/(누적|잔액|잔여|한도|이용가능)[^\n]*/g, ' ').replace(/고객님|회원님|\(?\s?끝자리\s?\d+\s?\)?|정상(?=\s)/g, ' ').replace(/(결제|승인|출금|이체)(?:이|가)?\s?(?:완료)?되었습니다\.?/g, '$1')
        .replace(/(?:USD|US\$|\$)\s?\d[\d,.]*|\d[\d,.]*\s?(원|달러|USD)(?:[이가을를은는](?=\s))?|₩\s?[\d,]+/g, ' ').replace(/\d{1,2}\/\d{1,2}|\d{1,2}:\d{2}|\d{1,2}월\s?\d{1,2}일|(?:매월|매달)\s?\d{1,2}일에?/g, ' ')
        .replace(/(?:해외승인|승인|일시불|할부|출금|입금|체크|신용|자동\s?이체|자동\s?결제|정기\s?결제|정기\s?구독|\d+개월|SUBSCRIPTION|\bSUBS?\b|결제|이용|사용)(?:(?:될|된|됩|되|됐|했|합|하)[가-힣]*)?(?:\s?예정(?:입니다|이에요|일)?)?/gi, ' ').replace(/[\[\]()]/g, ' ');
      var c = s.split(/\n|\s{2,}/).map(function (x) { return x.trim(); }).filter(function (x) { return x && /[가-힣A-Za-z]/.test(x) && !/^(매월|매달|매년|월간|연간|정기)$/.test(x) && !nameless(x); });
      var ks = c.filter(function (x) { return KNOWN_SUB.test(x); }); if (ks.length) c = ks; else { var am = T.split('\n').filter(function (l) { return scanMoney(l).length && !NOTPAY.test(l.slice(0, scanMoney(l)[0].s)); }).join('\n'), ca = c.filter(function (x) { return am.indexOf(x.split(' ')[0]) >= 0; }); if (ca.length && c.length > 1 && /까지|주세요|바랍|니다/.test(c[c.length - 1])) c = ca; }
      return c.length ? clean(c[c.length - 1] === '' ? c[0] : c.sort(function (a, b) { return 0; })[c.length - 1]) : '';
    }
    m = /^\s*\[([^\]]{1,20})\]/.exec(T); if (m && !/공지|안내|광고|발신/.test(m[1])) return clean(m[1]);
    m = /(?:^|\n)\s*\[([^\]]{2,20})\]/.exec(T); if (m && !/공지|안내|광고|발신/.test(m[1])) return clean(m[1]);
    var lb = /(?:^|\n)[^가-힣A-Za-z\n]*(?:(?:상품명?|구독\s?상품|구독|서비스명?|앱|항목|이용권|멤버십)\s*[:：]|(?:상품명|서비스명)\s)\s*([^\n]*[가-힣A-Za-z][^\n]*)/.exec(T);
    var shop = /(?:^|\n)[^가-힣A-Za-z\n]*(?:가맹점|서비스|판매자|이용처|사용처)\s?명?\s*[:：]\s*([^\n]*[가-힣A-Za-z][^\n]*)/.exec(T), sv = shop && (clean(shop[1].replace(GEN, ' ')) || clean(shop[1])); if (sv && sv.length >= 2) return sv; // 판 곳이 적혀 있으면 상품 이름보다 먼저다
    if (lb && /^[^(]*이용권\s*\(([^)\d][^)]{1,24})\)/.test(lb[1])) return clean(/\(([^)]*)\)/.exec(lb[1])[1].split(/\s-\s|[:：]/)[0]); // "월간 이용권 (달빛수면 - …)"
    if (lb && !/^\s*[\d₩$]/.test(lb[1])) { var lv = clean(lb[1].replace(/\([^)]*\)/g, ' ').replace(/\d+\s?(?:개월|년|일)\s?/g, ' ').replace(GEN, ' ')); if (lv.length >= 2) return lv; }
    m = /안녕하(?:세요|십니까)[\s,.!~]*([^\n.,!:：\d]{2,20}?)(?:입니다|이에요|예요)/.exec(T); if (m && !/고객|회원|안내|센터|담당/.test(m[1])) return clean(m[1]); // "안녕하세요, 웹호스팅 둥지입니다"
    m = /(?:trial (?:of|for)|subscription (?:to|for)|membership (?:to|for))\s+(?:your\s)?([A-Z][\w.&+-]*(?:\s[A-Z][\w.&+-]*){0,2})/.exec(T); if (m) return clean(m[1].replace(/[.,]+$/, ''));
    m = /\byour\s+([A-Z][\w.&+-]*(?:\s[A-Z][\w.&+-]*){0,2})\s+(?:(?:annual|monthly|yearly)\s+)?(?:plan|subscription|membership)/.exec(T); if (m) return clean(m[1]);
    m = /receipt from ([A-Za-z0-9][\w .&-]{0,24})/i.exec(T); if (m) return clean(m[1]);
    m = /(?:^|\n)\s*-\s*([^\n]{1,20}?)\s*(팀\s*)?(드림|올림)/.exec(T); if (m) return clean(m[1]);
    if (hintName) return clean(hintName.replace(GEN, ' ')) || clean(hintName);
    var first = T.split('\n')[0], cutAt = first.search(/[$₩]|(?:^|[\s([:：,])\d|\d[\d,.]*\s?(?:원|달러|일|월|\/)|매월|매달|무료|체험|(?:첫|한)\s?달|\bfree\b|\btrial\b|\b(?:ends|renews|will|is)\b/i);
    var head = (cutAt > 0 ? first.slice(0, cutAt) : cutAt === 0 ? '' : first).split(/[:：]/)[0];
    var g = clean(head.replace(GEN, ' ').replace(/\s(이|가|은|는|의|월)\s*$/, ' ').trim().replace(/([가-힣])([이가은는])$/, function (x, p, j) { // 받침에 맞는 조사만 뗀다: 스포티파이, 요가는 이름이다
      return ((p.charCodeAt(0) - 0xAC00) % 28 > 0) === /[이은]/.test(j) && x !== '요가' ? p : x; }));
    // 앱스토어 영수증의 첫 줄은 산 것이 아니라 가게 이름이다
    if (/^(?:apple|app\s?store|google\s?play)/i.test(g)) { var ap = T.split('\n').map(function (x) { return x.trim(); }).filter(function (x) { return x && !/[:：₩$]|\d/.test(x) && !/^(?:apple|app\s?store|google\s?play|영수증|주문|합계|receipt)/i.test(x); })[0]; g = ap ? clean(ap.replace(GEN, ' ')) : ''; }
    var known = KNOWN_SUB.exec(T);
    if (/^(?:토스|카카오페이|네이버페이|페이코|삼성페이|앱스토어)?\s?(?:확인|완료|접수|등록|예정|알림|정보|상세|내역|영수증|주문|이용|상품|서비스|\s)+$/.test(g)) { g = T.split('\n').slice(1).map(function (x) { return x.trim(); }).filter(function (x) { return x && x.length <= 24 && !/[:：\d₩$]|(?:니다|요|다)[.!~]*$/.test(x); }).map(function (x) { return clean(x.replace(GEN, ' ')); }).filter(function (x) { return x.length > 1; })[0] || ''; } // "구독 확인"은 제목이고 이름은 그 아래 줄이다
    if (nameless(g)) g = '';
    if (/^(전까지|이전|오늘|내일|이번|다음|매번|첫|이후|무료|한\s?달|정리|목록|총|합계|안녕|hi\b|hello\b|dear\b|your\b|you\b|thank|\d)/i.test(g) || /까지|부터/.test(g)) g = '';
    if (g.length >= 2) return g;
    var sign = /\s-\s?([가-힣A-Za-z][가-힣A-Za-z ]{1,14})\s*$/.exec(T); if (sign && !known) return clean(sign[1]); // 끝에 적은 서비스 이름 "- 윌라"
    var lastW = /[.!\n]\s*([가-힣A-Za-z]{2,12})\s*$/.exec(T); if (lastW && !known && !/(요|다|죠|음|함|기|길|세요)$/.test(lastW[1])) return clean(lastW[1]);
    if (known) return known[0] === '밀리의' ? '밀리의서재' : known[0];
    var gen = /(연회비|구독료|통신요금|관리비|도메인|보험료|회비)/.exec(first); if (gen) return gen[1];
    var bef = /(?:^|\n)[^가-힣A-Za-z\n]*([가-힣A-Za-z][^\d\n₩$:：]{1,22}?)\s*(?:\(?(?:월간|연간|월|연)\)?\s*)?[₩$]?\s?\d[\d,]*\s?원/.exec(T); if (bef && !nameless(clean(bef[1].replace(GEN, ' ')))) return clean(bef[1].replace(GEN, ' ')); // 금액 바로 앞에 적힌 말
    var segs = T.split(/[·|\n]/).map(function (x) { return x.trim(); }).filter(function (x) { return x && !/\d/.test(x); });
    return segs.length ? clean(segs[segs.length - 1]) : '';
  }

  function parseOne(text, nowISO, force) { // force: {kind:'sub', repeat} 목록에서 떼어 낸 구독 한 줄
    // 한 건(또는 일정표 한 장)
    var nowS = typeof nowISO === 'string' && /^\d{4}-\d{2}-\d{2}/.test(nowISO) ? nowISO : null;
    var now = nowS ? nowS.slice(0, 10) : today(), nowTime = nowS && nowS.length >= 16 ? nowS.slice(11, 16) : (nowS ? null : (function () { var d = new Date(); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); })());
    var raw = String(text || ''), t = normalize(raw);
    if (!t) return { items: [], skip: 'empty' };
    if (/^\s*[\[{]/.test(t) && /"(kind|items|v)"\s*:/.test(t)) return { items: [], skip: 'json' };
    if (/(?:택배|배송|배달|상품|물품)[^\n]{0,40}(?:도착|배송|배달|수령|출발|맡겨|방문)/.test(t) && !/모임|스터디|클럽|수업|클래스|정모|만나|만날|봐요|보자|결제|구독/.test(t)) return { items: [], skip: 'parcel' };
    if (/인증\s?(?:번호|코드)/.test(t) && !scanMoney(t).length) return { items: [], skip: 'ad' }; // 인증번호 문자
    if (/^\s*(?:\[[^\]\n]*발신\]\s*)?\(광고\)|무료\s?수신\s?거부|수신거부|무료\s?거부/.test(t)) return { items: [], skip: 'ad' };
    var blocks = t.split(/(?=\[Web발신\])/).filter(function (b) { return b.trim(); });
    if (blocks.length < 2) blocks = [t];
    var items = [], skip = null;
    blocks.forEach(function (b) {
      if (!force && /결제|승인|구독|주문/.test(b) && refunded(b) && scanMoney(b).length && !new RegExp(ACT.source + '[^\\n.\\d원]{0,12}(취소|휴강)').test(b)) { skip = 'refund'; return; }
      // 전화번호, 계좌번호, 주소, 페이스처럼 날짜로 잘못 읽기 쉬운 숫자는 미리 가린다
      var work = b.replace(/https?:\/\/\S+/g, gap)
        .replace(/\b0\d{1,2}[-.\s]\d{3,4}[-.\s]\d{4}\b/g, gap)
        .replace(/\d{2,6}-\d{2,6}-\d{2,8}(-\d+)?/g, function (x) { return /^\d{4}-\d{1,2}-\d{1,2}$/.test(x) ? x : new Array(x.length + 1).join(' '); })
        .replace(/\d+'\d+"?/g, gap)
        .replace(/\d+\s?(km|k|키로|쪽|페이지|p)\b/gi, gap)
        .replace(/\d+\s*시간(짜리|씩|동안|\s?정도)?/g, gap);
      var S = { raw: raw, text: b, work: work, lineStart: [], months: [] }, off = 0;
      b.split('\n').forEach(function (ln) { S.lineStart.push(off); off += ln.length + 1; });
      var r = force || guessKind(b) === 'sub' ? parseSub(S, now, force && force.repeat, force && force.name) : parseMeet(S, now, nowTime);
      items = items.concat(r.items); if (r.skip) skip = r.skip;
    });
    if (items.length && items.every(function (x) { return x.weak; })) { items.forEach(function (x) { delete x.weak; }); return { items: [], skip: 'chat', maybe: items }; }
    items.forEach(function (x) { delete x.weak; });
    items = items.filter(function (x, i) { return !items.slice(0, i).some(function (y) { return y.kind === x.kind && x.kind === 'meet' && y.date && y.date === x.date && y.time === x.time && y.repeat === x.repeat; }); });
    // 날짜가 아직 정해지지 않았고 고를 후보도 없으면 넣을 것이 없다 (투표 중인 글, "1월 중에 한번")
    if (items.length && items.every(function (x) { return x.kind === 'meet' && !x.date && x.repeat === 'none' && !(x.ask || []).some(function (q) { return q.f === 'date' && q.opts && q.opts.length; }) && (x.ask || []).some(function (q) { return q.f === 'date' && /정해지면|정하는/.test(q.q); }); })) return { items: [], skip: 'later', maybe: items };
    return { items: items, skip: items.length ? null : skip };
  }
  // ── 여러 건을 한 번에 붙인 글
  /* 줄 묶음마다 홀로 설 수 있는 글인지(이름, 날짜, 금액) 보고, 이웃한 두 건이 서로 다른 글이라는 표시가 있을 때만 나눈다.
     조금이라도 애매하면 나누지 않고 예전처럼 한 건으로 읽는다. */
  var TAG = /^\s*(?:\d{1,2}[.)]?\s+|[-*·]\s*)?[\[【]\s*([^\]】\n]{1,24}?)\s*[\]】]/;
  var TAG_PLAIN = /^(중요|긴급|필독|전체)?\s*(공지|안내|알림|모집|초대|필독|공지사항|일정\s?안내|모임\s?안내|모임\s?공지|카드|은행|결제|결제\s?알림|결제\s?안내|구독|모임|문자|Web발신|국외발신|국제발신)$/; // 이름은 아니지만 새 글의 머리가 되는 말
  var TAG_PART = /^(일시|날짜|시간|장소|위치|오시는\s?길|찾아오시는\s?길|회비|참가비|비용|금액|준비|준비물|지참물|신청|접수|마감|문의|연락처|주의|유의|참고|프로그램|일정|일정표|세부\s?일정|순서|진행|코스|환불|취소|뒤풀이|뒷풀이|대상|정원|인원|모집|책|도서|과제|숙제|규칙|후보|투표|주차|교통|식사|아침|점심|저녁|숙소|집결|출발|도착|해산|기존|변경|원래|현재|이전|이후|바뀌는|바뀐|오전|오후|주말|평일|초급|중급|고급|본\s?모임|본\s?행사|사전|추가|선택|필수|온라인|오프라인|옵션|첫째|둘째|셋째|첫\s?날|마지막|다음|지난|이번|링크|메모|비고|특전|혜택|결제일|재료비|수강료|보증금)(?=$|[\s\/·,&]|(안내|공지|방법|기간|사항|장소|시간|금액|내역|반|조|팀|비|날)$)|^(결제|다음\s?결제)\s?(금액|내역|일|수단)|^[\d\s.\/월일()요~-]+$|^제?\s?\d|^(day|step|part|[a-z가나다라])\s?\d*(\s?(안|반|조|팀|코스))?$|(변경|취소)\s?(전|후)$/i;
  var AUX = /^[^가-힣A-Za-z0-9]*(그리고|단[,\s]|다만|참고|추가|또한?\s|신청|접수|모집|마감|환불|취소|입금|회비|참가비|문의|주차|준비|투표|뒤풀이|뒷풀이|리허설|사전|답사|다음(?!\s?주|\s?달\s?\d)|지난|이번(?!\s?주)|첫\s?날|첫째|둘째|셋째|마지막|day\s?\d|\d+\s?(일차|부|차|회차|주차|기|조|안|회)|우천|비가?\s?오|눈이?\s?오|발표|결과|만약|혹시|원래|기존|변경|장소|시간|일시|날짜|대신|못\s?오|늦)/i;
  var SPLIT_NO = /투표|후보|어때|어떠|아니면|또는|둘\s?중|골라\s?(줘|주)|언제가|되는\s?날|가능한\s?날|변경|바뀌|바뀝|바뀜|바뀐|바꿨|바꿉|연기|미뤄|미룹|미룸|기존|원래|당초|대신|옮겨|옮깁|옮겼|보강|취소/;
  var PAY = /\[(Web|국외|국제)발신\]|승인|정기\s?결제|자동\s?결제|구독|멤버십|요금제|결제\s?(완료|예정|될|됩)|receipt|subscription/i;
  var SMS = /\[(Web|국외|국제)발신\]|승인/;
  var BILL = /통신비|통신요금|보험료|관리비|월세|인터넷|가스비|가스요금|전기세|전기요금|수도세|수도요금|헬스장|정수기|렌탈|후원/;
  var KNOWN_SUB = /넷플릭스|넷플(?!릭)|유튜브|스포티파이|멜론|지니뮤직|벅스|디즈니|티빙|웨이브|왓챠|쿠팡|네이버|애플|아이클라우드|구글|노션|피그마|챗\s?GPT|클로드|제미나이|어도비|밀리의|드롭박스|netflix|youtube|spotify|disney|icloud|notion|figma|chatgpt|claude|gemini|adobe/i;
  var RULE_LINE = /^[\s\-=_*~#ㅡ─━═.·+]{3,}$/;

  function tagOf(ln) { var m = TAG.exec(ln); return m && !TAG_PART.test(m[1]) && !/["{}]/.test(m[1]) ? m[1].replace(/\s+/g, ' ') : ''; }
  function coreName(s) { // 이름에서 어디에나 붙는 말을 뺀 알맹이
    return String(s || '').replace(/\d+\s*(월|일|회차|회|차|기|번째|주차)?/g, ' ').replace(/정기\s?모임|정기런|정모|모임|행사|안내|공지|일정|이번|다음|지난|새해|첫|정기|우리|저희|같이|함께|주말|평일|만나|시작|진행|장소|시간/g, function (x) { return x === '정기런' ? '런' : ' '; }).replace(/[^가-힣A-Za-z]/g, '').toLowerCase();
  }
  function unlike(a, b) { return !!a && !!b && a !== b && a.indexOf(b) < 0 && b.indexOf(a) < 0; }
  function payName(text) { // 결제 줄 맨 앞의 서비스 이름
    var h = text.replace(TAG, ' ').replace(/^\s*(\d{1,2}[.)]\s|[-*·])\s*/, '').replace(/^\s*(매월|매달)?\s*\d{1,2}\s?([\/.월]\s?\d{1,2})?\s?일?\s*(에|마다|부터|까지)?\s*[:：]?\s*/, '');
    h = h.replace(/^(지금|현재|요즘|요새)?\s*(내가|제가)?\s*(쓰는|보는|듣는|이용하는|이용\s?중인|구독\s?중인|내는|나가는)\s*(구독|거|게|건|것|돈)?\s*(이|은|는|가)?\s+/, '');
    h = h.split('\n')[0].split(/[$₩:：(]|(?:^|\s)\d(?!\d{1,2}\s+(?:연|월|매))|\d[\d,.]*\s?(?:원|달러|일|월|\/)|매월|매달|매년|월\s?정|연간|다음/)[0].replace(/(정기\s?결제|자동\s?결제|정기\s?구독|구독료|구독|멤버십|요금제|이용권|결제|승인|안내|갱신|완료|예정|요금)/g, ' ').replace(/[^가-힣A-Za-z0-9 ]/g, ' ').replace(/\s(이|가|은|는|의|월|을|를)\s*$/, ' ').replace(/\s+/g, ' ').trim();
    if (/^(모임|회원|저희|우리|기본|부가|추가|가족|옵션|할인|첫|총|합계|이번|지난|월(?!세|간)|연|수업|레슨|회비|참가|이용|금액|정가|부가세|상품|서비스|인상|이후|계좌|입금|보증|재료|대관|무료|체험|고객|안녕|스탠다드|프리미엄|베이직|광고형|개인|학생|단체|amount|total|plan|date|next|payment)/i.test(h)) return '';
    h = h.replace(/^.*(?:쓰는데|보는데|듣는데|인데|는데|이랑|하고)\s+(?=[가-힣A-Za-z])/, '').replace(/([가-힣]{2,})(은|는)$/, '$1');
    return h.length >= 2 && h.length <= 24 ? h : '';
  }
  /* 글 토막이 홀로 설 수 있는지 본다 */
  function look(text, nowISO) {
    var r = parseOne(text, nowISO), it = r.items[0], first = text.split('\n')[0], tag = tagOf(first), k = {
      text: text, tag: tag, own: tag && !TAG_PLAIN.test(tag) ? tag : '', web: /^\s*\[(Web|국외|국제)발신\]/.test(text), sms: SMS.test(text), items: r.items, full: false, kind: null, name: '' };
    if (!it) { // 결제 취소, 광고처럼 넣지 않을 글도 따로 온 글이면 한 건이다
      if ((tag || k.web) && (r.skip === 'refund' || r.skip === 'once' && PAY.test(text)) || r.skip === 'ad' && /^\s*\(광고\)/.test(text)) { k.full = true; k.kind = 'none'; }
      return k;
    }
    k.kind = it.kind;
    var asked = function (f) { return (it.ask || []).some(function (q) { return q.f === f && q.opts && q.opts.length; }); };
    if (it.kind === 'sub') {
      k.name = payName(text) || k.own || (k.sms ? it.title : ''); k.date = it.date;
      var dues = /회비|참가비|수강료|입금|계좌|보증금|재료비|대관료/.test(text) && !k.sms;
      k.full = typeof it.amount === 'number' && !dues && !(!tag && !k.web && AUX.test(text)) && (k.sms || PAY.test(text) && !!(tag || k.name) && (!!it.date || !!tag) || !!k.name && (!!it.date && /매월|매달|매년|월\s?\d|연간|갱신|\/\s?월/.test(text) || KNOWN_SUB.test(k.name)));
      return k;
    }
    k.date = it.date; k.time = it.time; k.repeat = it.repeat;
    k.hasDate = !!it.date || asked('date') || (it.ask || []).some(function (q) { return q.f === 'date' && /달력에 없는/.test(q.q); });
    k.hasTime = !!it.time || asked('time');
    var last = (it.title || '').split(' ').pop();
    k.name = k.own || (ACT.test(it.title) && last && text.replace(/\s/g, '').indexOf(last.replace(/\s/g, '')) >= 0 ? it.title : '');
    k.full = k.hasDate && (k.hasTime || !!it.place && !!tag) && !!coreName(k.name) && !AUX.test(tag ? text.replace(TAG, '') .replace(/^\s*(장소|시간|일시|날짜|다음|이번|첫\s?날|마지막)/, '') : text) && !(it.date && it.date < (nowISO || today()).slice(0, 10) && it.repeat === 'none');
    if (/리허설|뒤풀이|뒷풀이|오리엔테이션|답사|예행|전야/.test(text.split(/[\n.]\s/)[0]) && !tag) k.full = false; // 본 모임에 딸린 일
    k.plain = k.hasTime && !/^\s*[^가-힣A-Za-z0-9\n]*(일시|날짜|시간)\s*[:：]/.test(text); // 머리글 없이도 한 건인가
    k.headed = !tag && text.indexOf('\n') > 0 && !/\d\s?(시|일|:|\/)|요일|매주|매달|매월|내일|오늘|모레/.test(first);
    return k;
  }
  function apart(a, b, how) { // 이웃한 두 건이 정말 서로 다른 글인가. how: 'line' 줄 목록, 'chat' 따로 보낸 말
    if (a.web && b.web) return true;
    if (!a.full || !b.full) return false;
    if (a.kind === 'none' || b.kind === 'none') return true;
    if (a.kind !== b.kind) { var m = a.kind === 'meet' ? a : b, s = m === a ? b : a; return (m.plain || m.headed) && !!(s.sms || s.tag || s.name); }
    if (a.kind === 'sub') {
      var w1 = a.name.split(' ')[0], w2 = b.name.split(' ')[0];
      if (a.sms && b.sms) return a.name !== b.name || a.tag && b.tag || a.date !== b.date;
      return !!a.name && !!b.name && unlike(w1.toLowerCase(), w2.toLowerCase());
    }
    var no = a.headed && b.headed ? /후보|날짜\s?투표|아니면|골라\s?(줘|주)|되는\s?날/.test(a.text + b.text) : [a, b].some(function (x) { return SPLIT_NO.test(x.text.replace(/참(석|가|여)\s?여부\s?투표|(우천|비\s?오면)\s?시?\s?취소/g, ' ')); }), same = a.date === b.date && a.repeat === b.repeat;
    if (a.tag && b.tag) {
      if (a.own && b.own && unlike(coreName(a.own) || a.own, coreName(b.own) || b.own)) return !(same && a.time === b.time);
      return !no && !same;
    }
    if (no || same && a.date || !a.hasTime || !b.hasTime) return false;
    if (how !== 'chat' && a.headed && !b.headed && !b.tag) return false; // 앞의 머리글이 뒤의 것까지 묶는 일정표일 수 있다
    if (how === 'line' && (a.headed || b.headed)) return false;
    return unlike(coreName(a.name), coreName(b.name));
  }
  function hello(ln) { return ln.length <= 40 && !/\d\s?(시|일|:|\/|원)/.test(ln) && (/^[^가-힣A-Za-z0-9]*(안녕하세요|안녕하십니까)/.test(ln) || /(공유|안내|공지|초대|투표|모집)\s?(드려요|드립니다|합니다|해요)[.!~\s]*$/.test(ln) && !AUX.test(ln)); } // 새 글의 첫인사
  function headLine(ln) { // "달빛러너스 정기런 안내"처럼 새 공지의 머리로 보이는 줄
    return ln.length <= 40 && !/\d\s?(시|:|\/|원)|[:：]/.test(ln) && !AUX.test(ln) && !/(요|다|죠|니다|까)[.!?~\s]*$/.test(ln) && ACT.test(ln) && /(안내|공지|모집|초대|모임|정모|스터디|클럽|크루|정기런|러닝|회식|송년회|신년회|워크숍|세미나|동창회|등산|산행|수업|특강)[^가-힣A-Za-z0-9]*$/.test(ln);
  }
  function strip(t) { // 가름줄과 번호를 뗀다
    var L = t.split('\n'); while (L.length && (!L[0].trim() || RULE_LINE.test(L[0]))) L.shift(); while (L.length && (!L[L.length - 1].trim() || RULE_LINE.test(L[L.length - 1]))) L.pop();
    return L.join('\n').replace(/^\s*(\d{1,2}[.)]\s+(?!\d{1,2}[.)\s])|[-*·]\s+)/, '').trim();
  }
  function chatLog(t) { // 카톡 '대화 내보내기'와 컴퓨터에서 복사한 대화 → [{t, now}]
    var out = [], day = null, cur = null, n = 0;
    t.split('\n').forEach(function (ln) {
      var m = /^[\s-]*(\d{4})\s?[년.]\s?(\d{1,2})\s?[월.]\s?(\d{1,2})\s?일?\.?(?:\s+[월화수목금토일]요일)?\s*(?:-{3,}|$)/.exec(ln), h, name;
      if (m) { day = iso(+m[1], +m[2], +m[3]); cur = null; return; }
      if ((m = /^(\d{4})\s?[년.]\s?(\d{1,2})\s?[월.]\s?(\d{1,2})\s?일?\.?\s+(오전|오후|AM|PM)?\s?(\d{1,2}):(\d{2}),?\s*(?:([^:\n]{1,24}?) : ?)?(.*)$/i.exec(ln))) { day = iso(+m[1], +m[2], +m[3]); h = [m[4], +m[5], m[6]]; name = m[7]; ln = m[8]; if (!name) { cur = null; return; } }
      else if ((m = /^\[([^\]\n]{1,24})\] ?\[(오전|오후|AM|PM)?\s?(\d{1,2}):(\d{2})\] ?(.*)$/i.exec(ln))) { h = [m[2], +m[3], m[4]]; ln = m[5]; }
      if (h) { n++; var hh = h[1] % 12 + (/오후|PM/i.test(h[0] || '') ? 12 : 0); if (!h[0]) hh = h[1]; cur = { t: ln, now: validDate(day) ? day + 'T' + pad2(Math.min(hh, 23)) + ':' + h[2] : null }; out.push(cur); }
      else if (cur) cur.t += '\n' + ln;
    });
    return n >= 2 ? out : null;
  }
  function splitNotices(text, nowISO) { // → [{t, now}]. 한 건이면 길이가 1이다
    var t = normalize(text), one = [{ t: t, now: nowISO }];
    if (!t || t.length > 40000 || /^\s*[\[{]/.test(t) && /"(kind|items|v)"\s*:/.test(t)) return one;
    var log = chatLog(t);
    if (log) {
      if (log.length > 400) return one;
      var base = nowISO || today(), got = [];
      log.forEach(function (x) { var nw = x.now && x.now.slice(0, 10) <= base.slice(0, 10) ? x.now : nowISO; splitNotices(x.t, nw).forEach(function (y) { if (y.t) got.push({ t: y.t, now: y.now, k: look(y.t, y.now) }); }); });
      var rest = got.filter(function (x) { return !x.k.full; }), use = got.filter(function (x) { return x.k.full; });
      if (use.length < 2 || rest.some(function (x) { return SPLIT_NO.test(x.t); })) return one;
      for (var i = 0; i < use.length; i++) for (var j = 0; j < i; j++) if (!apart(use[j].k, use[i].k, 'chat')) return one;
      return use.map(function (x) { return { t: x.t, now: x.now }; });
    }
    var nb = numbered(t); // "① 송년회 … ② 신년회 …"
    if (nb && !SPLIT_NO.test(t.replace(/(우천|비\s?오면)\s?시?\s?취소/g, ' '))) {
      var nk = nb.map(function (x) { return look(x, nowISO); });
      if (nk.every(function (k) { return k.items.length === 1 && k.items[0].title && (k.items[0].kind === 'sub' ? k.items[0].amount !== null : k.hasTime || k.items[0].place) && (k.items[0].date || (k.items[0].ask || []).some(function (a) { return a.f === 'date'; })); })) return nb.map(function (x) { return { t: x, now: nowISO }; });
    }
    // 1) 새 글이 시작될 만한 자리에서 자른다
    var units = [], gap = true;
    t.replace(/([^\n])(?=\[Web발신\])/g, '$1\n').split('\n').forEach(function (ln) {
      if (!ln.trim() || RULE_LINE.test(ln)) { gap = true; if (units.length) units[units.length - 1].t += '\n' + ln; return; }
      var web = /^\[Web발신\]/.test(ln), start = web || tagOf(ln) ? 'tag' : headLine(ln) || gap && hello(ln) ? 'head' : gap ? 'gap' : '';
      if (start || !units.length) units.push({ t: ln, start: start, web: web }); else units[units.length - 1].t += '\n' + ln;
      gap = false;
    });
    if (units.length > 200) return one;
    // 2) 앞 토막이 홀로 설 수 있고 이 토막이 새 글의 머리일 때만 새 건을 연다
    var blocks = [], cur = null;
    units.forEach(function (u, i) {
      var before = units[i - 1], lone = before && (before.start === 'head' || before.start === 'tag') && strip(before.t).indexOf('\n') < 0 && !/\d\s?(시|원|:)/.test(before.t); // 머리글 한 줄 바로 뒤는 그 글의 몸이다
      var starts = lone && u.start !== 'tag' ? false : u.start === 'gap' ? look(strip(u.t), nowISO).full : !!u.start;
      if (cur && (u.web || starts && look(strip(cur), nowISO).full)) { blocks.push(cur); cur = u.t; }
      else cur = cur === null ? u.t : cur + '\n' + u.t;
    });
    if (cur !== null) blocks.push(cur);
    // 3) 홀로 서지 못하거나 이웃과 갈라놓을 까닭이 없으면 다시 붙인다
    var kept = [];
    blocks.forEach(function (b) {
      var p = kept[kept.length - 1], k = look(strip(b), nowISO);
      // 이미 붙여 둔 토막이 있으면 그 토막 하나하나와도 갈라져야 나눈다
      if (p && !(apart(look(strip(p.t), nowISO), k) && p.parts.every(function (x) { return apart(x, k); }))) { p.t += '\n' + b; p.parts.push(k); } else kept.push({ t: b, parts: [k] });
    });
    // 4) 줄마다 한 건씩 적은 목록
    var out = [];
    kept.forEach(function (x) { pullSubs(strip(x.t)).forEach(function (y) { if (y.force) { out.push(y); return; } var by = byLine(y.t, nowISO); if (by.length > 1) by.forEach(function (z) { out.push({ t: z }); }); else out = out.concat(byRow(y.t, nowISO, t)); }); });
    var fin = [];
    (out.length ? out : [{ t: t }]).forEach(function (o) { if (o.force || o.more) { fin.push({ t: o.t, now: nowISO, force: o.force, more: o.more }); return; } var x = o.t, l = subList(x, nowISO); if (l.length > 1) l.forEach(function (y) { fin.push({ t: y.t, now: nowISO, force: y.force }); }); else fin.push({ t: x, now: nowISO }); });
    return fin.length > 1 || fin[0].more ? fin : one;
  }
  /* 돈이 적힌 줄마다 다른 구독 이름이 있으면 구독 목록이다. 하나라도 이름이 없거나 요금표·영수증 같으면 나누지 않는다 */
  function subRows(b) {
    if (/\[(Web|국외|국제)발신\]/.test(b)) return null;
    var L = b.split('\n').map(strip).filter(function (x) { return x && !RULE_LINE.test(x); }), rows = [], other = [];
    L.forEach(function (ln) {
      var lab = /^([^:：\d]{1,16})[:：]\s*(?=[가-힣A-Za-z])/.exec(ln); // "구독 정리: 넷플릭스 17,000원 / …"
      if (lab && /구독|정리|목록|돈|결제|지출|리스트/.test(lab[1])) { other.push(lab[1]); ln = ln.slice(lab[0].length); }
      // 한 줄에 쉼표나 빗금으로 이어 적은 것도 나눈다
      var bits = ln.replace(/(\d),(?=\d{3})/g, '$1\u0001').split(/\s*[,;\/|·]\s*|\s+(?:그리고|그다음에?)\s+/).map(function (x) { return x.replace(/\u0001/g, ','); }), withMoney = bits.filter(function (x) { return scanMoney(x).length; });
      if (withMoney.length > 1 && withMoney.every(function (x) { return subName(x) && scanMoney(x).length === 1; })) {
        var acc = null; bits.forEach(function (x) { if (scanMoney(x).length) { acc = { t: x }; rows.push(acc); } else if (acc) acc.t += ' ' + x; else other.push(x); });
      } else if (scanMoney(ln).length) rows.push({ t: ln }); else other.push(ln);
    });
    rows.forEach(function (r) { r.name = subName(r.t); r.known = KNOWN_SUB.test(r.t) || BILL.test(r.t); r.day = /(^|[^\d월\/.])\d{1,2}일|말일/.test(r.t.replace(/\d+일\s?(간|무료)/g, '')); });
    var whole = rows.length > 1 && L.length === 1 && /(매달|매월)(?!\s?\d)/.test(b); // "넷플릭스 17,000원, 멜론 10,900원 매달 나가요"
    rows = rows.filter(function (r) { return !/^(합계|총합|총액|총|모두|전부|토탈|계)(?=[\s:：\d])/.test(r.t); });
    return { rows: rows, other: other, whole: whole };
  }
  /* "정기결제 2건 승인" 아래에 이름과 금액이 줄마다 적힌 문자. 줄마다 머리말을 붙여 한 건짜리 문자로 나눈다 */
  function smsRows(b) {
    if (!/\[(Web|국외|국제)발신\]/.test(b) || !/정기\s?결제|자동\s?(?:결제|이체)|구독/.test(b)) return null;
    var L = b.split('\n').map(strip).filter(Boolean), DAY = /\d{1,2}\/\d{1,2}|\d{1,2}월\s?\d{1,2}일/, SUM = /합계|총액|누적|잔액|한도|할인|취소/;
    var rows = L.filter(function (x) { return scanMoney(x).length && !SUM.test(x); }), head = L.filter(function (x) { return rows.indexOf(x) < 0 && !SUM.test(x); }).join('\n').replace(/\d+\s?건/g, ' ');
    if (rows.length < 2 || rows.length > 20) return null;
    var dated = rows.filter(function (x) { return DAY.test(x); }).length, names = rows.map(function (x) { return subName(x.replace(DAY, ' ').trim()); });
    if (dated && dated < rows.length || !dated && !DAY.test(head)) return null;
    if (rows.some(function (x, i) { return scanMoney(x).length !== 1 || !names[i] || names.indexOf(names[i]) !== i; })) return null;
    if (dated) head = head.replace(new RegExp(DAY.source, 'g'), ' ');
    return rows.map(function (x, i) { return { t: head + '\n' + x, force: { kind: 'sub', name: names[i], repeat: 'monthly' } }; });
  }
  function subName(x) { x = x.replace(/^[^:：\d]{2,12}(은|는|:|：)\s+(?=[가-힣A-Za-z][^\d]*\d)/, function (y) { return KNOWN_SUB.test(y) ? y : /구독|결제|매달|매월/.test(y) ? '' : y; }); return payName(x); }
  function subList(b, nowISO) {
    var none = [{ t: b }], many = smsRows(b); if (many) return many;
    var g = subRows(b); if (!g || g.rows.length < 2 || g.rows.length > 30) return none;
    var daily = g.rows.every(function (r) { return r.day; }); // 모두 "25일"처럼 날만 적혀 있으면 매달 나가는 돈이다
    if (guessKind(b) !== 'sub' && !g.rows.some(function (r) { return r.known; })) return none;
    var names = [], head = g.other[0] || '', isList = /구독|정기\s?결제|자동\s?결제|매달|매월|나가는\s?돈|나갈\s?돈|고정\s?지출|요금|자동\s?이체/.test(g.other.join(' '));
    for (var i = 0; i < g.rows.length; i++) {
      var r = g.rows[i], w = r.name.split(' ')[0].toLowerCase();
      if (!r.name || scanMoney(r.t).length !== 1 || /합계|총액|총\s|할인|부가세|회비|참가비|보증금|입장료|재료비|간식비|대관료|에서\s.*(인상|변경)/.test(r.t.replace(/월\s?회비/g, ''))) return none;
      if (names.some(function (n) { return n === r.name.toLowerCase() || !r.known && !unlike(n.split(' ')[0], w); })) return none;
      names.push(r.name.toLowerCase());
      if (!r.known && !isList && !/매월|매달|매년|구독|정기|자동|연간|\d+\s?개월\s?권|이용권|\/\s?월|월\s?[\d$₩]/.test(r.t)) return none;
    }
    // 돈이 안 적힌 줄에 날짜나 시간이 있으면 어느 구독의 것인지 알 수 없다
    if (g.other.some(function (x) { return /\d\s?(일|시|:|\/\s?\d)/.test(x) && !/매(월|달)\s?\d{1,2}\s?일/.test(x); })) return none;
    var day = g.other.map(function (x) { var m = /매(?:월|달)\s?(?:\d{1,2}\s?일|말일)/.exec(x); return m && !/해지|취소/.test(x) ? m[0] : ''; }).filter(Boolean)[0] || (/(?:전부|모두|다|각각)\s*((?:매월|매달)\s?\d{1,2}\s?일)/.exec(b) || [])[1] || ''; // "모두 매달 25일에 나가요"
    var monthly = g.whole || daily || isList && !/연간|매년/.test(g.other.join(' ')) || /매달|매월|월/.test(head);
    return g.rows.map(function (r) { return { t: (monthly && !/매월|매달|월\s?\d{1,2}\s?일/.test(r.t) ? r.t.replace(/(^|[^\d])(\d{1,2}\s?일)(?![가-힣]*(간|무료))/, '$1매월 $2') : r.t) + (day && !/\d\s?일|\d\/\d/.test(r.t) ? ' ' + day : ''), force: { kind: 'sub', name: r.name, repeat: monthly ? 'monthly' : null } }; });
  }
  /* 번호를 매겨 적은 일정이나 결제. 번호마다 날짜(되풀이)가 있을 때만 건으로 본다: "1. 일시 / 2. 장소"는 한 건이다. {parts, n} */
  function numbered(t) {
    var L = t.split('\n'), at = [], MK = /^\s*\(?(\d{1,2})\s?[.)]\s+(?=\S)/, WHEN = new RegExp(D_SRC + '|(?:매주|격주|매월|매달)\\s?\\S');
    L.forEach(function (x, i) { var m = MK.exec(x); if (m && +m[1] === at.length + 1) at.push(i); });
    var LB = /^[^가-힣]*(?:일\s?시|날짜|일자|시간|언제|장소|어디|위치|책|도서|회비|참가비|준비|신청|참석|참여|문의|주제|발제|대상|정원)/;
    if (at.length > 2) { // 일정이 둘 이상이면 날짜가 없는 번호(전하는 말)는 빼고 본다
      var ln1 = at.map(function (a) { return L[a].replace(MK, ''); }), ok = at.filter(function (a, i) { return WHEN.test(ln1[i]); });
      if (ok.length > 1 && ok.length < at.length && !ln1.some(function (x) { return LB.test(x); })) { at.forEach(function (a, i) { if (ok.indexOf(a) < 0) for (var k = a; k < (at[i + 1] || L.length); k++) L[k] = ''; }); at = ok; }
    }
    if (at.length < 2) { // "· 레벨테스트 1월 6일(수) 오후 5시 …"처럼 점을 찍어 적은 것. 날짜와 시간이 다 있는 줄만 건으로 본다
      var dl = L.filter(function (x) { return /^\s*[·•■□▶*-]\s*[가-힣A-Za-z]/.test(x) && !/[:：]\s/.test(x.slice(0, 9)) && new RegExp(D_SRC).test(x) && new RegExp(T_SRC).test(x); });
      return dl.length > 1 ? dl.map(function (x) { return x.replace(/^\s*[·•■□▶*-]\s*/, ''); }) : null;
    }
    var bl = at.map(function (a, k) { var x = L.slice(a, at[k + 1] === undefined ? L.length : at[k + 1]), g = x.findIndex(function (y, i) { return i && !y.trim(); }); return (g > 0 ? x.slice(0, g) : x).join('\n').replace(MK, ''); });
    if (bl.filter(function (x) { return WHEN.test(x); }).length < bl.length || bl.some(function (x) { return new RegExp('^[^가-힣]*(?:일시|날짜|일자|시간|장소|회비|준비물?|신청|문의)\\s*[:：]').test(x) && at.length < 3; })) return null;
    return bl;
  }
  /* 붙은 줄 하나가 홀로 선 일정이나 구독인지 가볍게 본다 */
  function rowOf(ln) {
    var s = strip(ln), y = s.replace(/^\s*\d{1,2}[.)]\s*(?=\d)/, '').replace(/\d+\s일정/g, '일정'), money = scanMoney(y), hasT = new RegExp(T_SRC).test(y);
    if (!y || /^[^가-힣A-Za-z0-9]*(일시|날짜|시간|장소|위치|회비|참가비|준비물?|문의|비고|책)\s*[:：]/.test(y)) return null;
    if (money.length === 1 && !hasT && !/회비|참가비|수강료|입금|계좌|보증금|재료비|대관료/.test(y.replace(/월\s?회비/g, '')) && (/(매월|매달|매년|연간|갱신|결제|\/\s?월)/.test(y) && /\d\s?일|말일|\d\s?\/\s?\d/.test(y) || (KNOWN_SUB.test(y) || BILL.test(y)) && /매월|매달|매년|월\s?[\d$₩]|\d\s?일|말일/.test(y)) && !ACT.test(y.replace(/헬스장|월\s?회비/g, ''))) { var n = subName(y); if (n) return { k: 'sub', name: n, t: y }; }
    if (new RegExp('^\\s*(?:' + KNOWN_SUB.source + ')', 'i').test(y) && !hasT && money.length < 2 && !ACT.test(y) && (money.length || /(매월|매달)\s?\d{1,2}\s?일/.test(y))) return { k: 'sub', name: subName(y) || KNOWN_SUB.exec(y)[0], t: y };
    if (AUX.test(y) || /까지|마감|입금|제외|휴무|쉽니다|쉬어요|리허설|뒤풀이|뒷풀이|오리엔테이션|답사|예행|전야|만료|오픈/.test(y)) return null;
    var hasD = new RegExp(D_SRC).test(y) || /(매주|격주|매달|매월)[^\n]{0,10}[월화수목금토일](요일|\s|,|·)/.test(y);
    if (!hasD) return null;
    var bare = y.replace(new RegExp(D_SRC, 'g'), ' ').replace(new RegExp(T_SRC, 'g'), ' ').replace(/(저녁|점심|아침)(?=\s*$|\s*\d)/g, ' '), act = ACT.exec(bare);
    return hasT || act ? { k: 'meet', name: act ? coreName(act[0]) || act[0].trim() : '', time: hasT, t: y } : null;
  }
  function pullSubs(b) { // 모임 줄 사이에 섞인 구독 줄을 먼저 떼어 낸다 → [{t, force}]
    var one = [{ t: b }]; if (/\[(Web|국외|국제)발신\]|승인/.test(b)) return one;
    var L = b.split('\n').filter(function (x) { return x.trim() && !RULE_LINE.test(x); }), R = L.map(rowOf);
    if (L.length < 2 || !R.some(function (r) { return r && r.k === 'sub'; }) || !R.some(function (r) { return r && r.k === 'meet'; })) return one;
    var firstMeet = R.findIndex(function (r) { return r && r.k === 'meet'; }), pre = [], post = [], rest = [];
    R.forEach(function (r, i) { if (r && r.k === 'sub') (i < firstMeet ? pre : post).push({ t: r.t, force: { kind: 'sub', name: r.name, repeat: /매년|연간|연\s?\d/.test(r.t) ? null : 'monthly' } }); else rest.push(L[i]); });
    return pre.concat([{ t: rest.join('\n') }], post);
  }
  function byRow(b, nowISO, full) { // 날짜가 있는 줄이 여럿인데 한꺼번에 못 읽었으면 줄 단위로 나눈다. 못 나누면 첫 줄만 읽고 more로 알린다
    var one = [{ t: b }], L = b.split('\n').filter(function (x) { return x.trim() && !RULE_LINE.test(x); });
    if (L.length < 2 || L.length > 60 || /\[(Web|국외|국제)발신\]/.test(b) || SPLIT_NO.test(b.replace(/(우천|비\s?오면)\s?시?\s?취소/g, ' '))) return one;
    var R = L.map(rowOf), at = [], LAB = /^[^가-힣A-Za-z0-9]*(장소|위치|시간|회비|참가비|준비물?|책)\s*[:：]/;
    R.forEach(function (r, i) { if (r && r.k === 'meet') at.push(i); });
    if (at.length < 2) return one;
    for (var g = 1; g < at.length; g++) { // 빈 줄로 띄운 문단은 앞 글에 딸린 말일 때가 많아 줄 목록으로 보지 않는다
      var p0 = full.indexOf(L[at[g - 1]]), p1 = full.indexOf(L[at[g]], p0 + 1); if (p0 >= 0 && p1 > p0 && /\n\s*\n/.test(full.slice(p0, p1))) return one;
    }
    var nameAt = function (i) { var x = strip(L[i] || ''); return x.length <= 16 && !/\d|[:：]/.test(x) && STRONG.test(x) && !/(안내|공지|일정|공유|요|다)[^가-힣]*$/.test(x) ? x : ''; };
    var titled = at.every(function (i) { return i > 0 && !R[i].name && nameAt(i - 1); }); // 이름 줄 아래에 날짜 줄이 오는 꼴
    var between = at.slice(0, -1).some(function (i, k) { return L.slice(i + 1, at[k + 1]).some(function (x) { return LAB.test(x); }); });
    var got = parseOne(b, nowISO);
    if (!titled && !between && (got.items.length >= at.length || !got.items.length && got.skip !== 'later')) return one;
    var start = at.map(function (i) { return titled ? i - 1 : i; }), head = L.slice(0, start[0]), end = [];
    if (!between && !titled) { var last = at[at.length - 1]; end = L.slice(last + 1); L = L.slice(0, last + 1); }
    var headName = head.filter(function (x) { return ACT.test(x) && !/\d\s?시/.test(x); })[0] || '';
    var parts = start.map(function (i, k) { return (R[at[k]].name || titled || !headName ? [] : [headName]).concat(L.slice(i, start[k + 1] === undefined ? L.length : start[k + 1]), end).join('\n'); });
    if (at.every(function (i) { return R[i].name || titled || headName; }) && parts.every(function (x) { return parseOne(x, nowISO).items.length; })) return parts.map(function (x) { return { t: x }; });
    // 못 나눴다: 다른 줄의 값이 섞이지 않게 첫 줄과 공통 줄만 남긴다
    return [{ t: head.concat(L.slice(start[0], start[1]), end).join('\n'), more: at.length - 1 }];
  }
  function byLine(b, nowISO) {
    var L = b.split('\n').filter(function (x) { return x.trim() && !RULE_LINE.test(x); }), ks;
    if (L.length < 2 || L.length > 40 || /\[(Web|국외|국제)발신\]/.test(b)) return [b];
    ks = L.map(function (x) { return look(strip(x), nowISO); });
    if (L.length > 2 && !ks[0].full && !/\d/.test(L[0]) && ks.slice(1).every(function (k) { return k.full && k.kind === 'sub'; })) ks.shift(); // "내 구독 목록" 같은 머리글
    if (!ks.every(function (k) { return k.full; })) return [b];
    if (ks.filter(function (k) { return k.kind === 'meet' && /^[^가-힣A-Za-z]*\d/.test(k.text); }).length > 1) return [b]; // 날짜로 시작하는 줄이 이어지면 일정표로 읽는다
    for (var i = 1; i < ks.length; i++) for (var j = 0; j < i; j++) if (!apart(ks[j], ks[i], 'line')) return [b];
    return ks.map(function (k) { return k.text; });
  }
  /* 붙인 글 전체. 두 건 이상이면 many(찾은 글 수)와 left(넣지 않은 글의 까닭들)를 함께 돌려준다 */
  function parseAll0(text, nowISO) {
    var bl = splitNotices(text, nowISO);
    if (bl.length < 2) {
      var only = parseOne(bl[0].more ? bl[0].t : text, nowISO), rows = only.items.length === 1 && only.items[0].kind === 'sub' && !SMS.test(normalize(text)) ? subRows(normalize(text)) : null, nm = {};
      if (rows) { rows.rows.forEach(function (r) { if (r.name) nm[r.name.split(' ')[0]] = 1; }); if (Object.keys(nm).length > 1) only.onlyOne = true; } // 구독이 더 있어 보이는데 못 나눴다
      if (bl[0].more) only.onlyOne = true;
      if (only.items.length === 1 && only.items[0].kind === 'meet' && only.items[0].title) { // 날짜 없이 시간과 이름만 적힌 줄이 하나 더 있으면 다른 모임일 수 있다
        var extra = normalize(text).split('\n').map(strip).filter(function (x) { return new RegExp('^(?:' + T_SRC + ')').test(x) && !AUX.test(x) && STRONG.test(x) && !/[12]차|까지|집결|집합/.test(x) && unlike(coreName(STRONG.exec(x)[0]) || STRONG.exec(x)[0], coreName(only.items[0].title) || only.items[0].title); });
        if (extra.length === 1) only.onlyOne = true;
      }
      return only;
    }
    if (bl.length === 2 && /부터/.test(bl[1].t) && !KNOWN_SUB.test(bl[1].t) && !BILL.test(bl[1].t) && normalize(text).indexOf('\n') < 0 && bl.every(function (b) { var y = parseOne(b.t, b.now, b.force).items; return y.length === 1 && y[0].kind === 'sub'; })) return parseOne(text, nowISO);
    if (bl.length === 2 && scanMoney(normalize(text)).length === 1 && bl.every(function (b) { var y = parseOne(b.t, b.now, b.force).items; return y.length === 1 && y[0].kind === 'sub'; })) return parseOne(text, nowISO);
    var items = [], left = [], last = null, more = bl.some(function (b) { return b.more; });
    bl.forEach(function (b) {
      var r = parseOne(b.t, b.now, b.force), tag = tagName(b.t.split('\n')[0]);
      if (tag) r.items.forEach(function (x) { // 어느 모임인지는 꼬리표가 알려 준다
        if (x.kind === 'meet' && x.title.replace(/\s/g, '').indexOf(tag.replace(/\s/g, '')) < 0 && tag.replace(/\s/g, '').indexOf(x.title.replace(/\s/g, '')) < 0) x.title = (tag + ' ' + x.title).slice(0, 40);
      });
      items = items.concat(r.items); if (!r.items.length) { last = r.skip; left.push(r.skip); } });
    items = items.filter(function (x, i) { return !items.slice(0, i).some(function (y) { return y.kind === x.kind && x.kind === 'meet' && y.date && y.date === x.date && y.time === x.time && y.repeat === x.repeat && y.title === x.title; }); });
    if (items.length > 1 && items.every(function (x) { return x.kind === 'sub'; }) && scanMoney(normalize(text)).length > items.length && items.some(function (x) { return !x.title || x.amount === null; })) more = true; // 이름이나 금액을 못 붙인 것이 있고 돈은 더 적혀 있다: 짝을 잘못 지었을 수 있다
    return { items: items, skip: items.length ? null : last, many: bl.length, left: left, onlyOne: more };
  }
  /* 읽어 낸 값이 붙인 글의 어느 말에서 왔는지 찾는다. 글을 다시 읽지 않고, 값과 뜻이 같은 말만 고른다.
     못 찾은 칸은 돌려주지 않는다. {marks: [{a, b, f, is}], lines: [건마다 몇 번째 줄인지, 모르면 -1]} */
  /* Claude의 답에서 JSON을 뺀 말 가운데 묻는 것과 알려 준 것만 고른다. 넣은 일정을 되풀이해 적은 줄은 버린다 */
  var EASY = { trialEnds: '체험이 끝나는 날', prepDue: '준비 마감', feeBy: '회비 내는 주기', monthlyNth: '매달 같은 주 같은 요일', monthlyDate: '매달 같은 날', monthlyLast: '매달 마지막 주', biweekly: '격주', date: '날짜', time: '시작 시간', end: '끝나는 시간', until: '끝나는 날', repeat: '되풀이', fee: '회비', amount: '금액', title: '이름', place: '장소', with: '함께하는 사람', prep: '준비할 것', skips: '쉬는 날', moves: '옮긴 날', notes: '그날 메모', memo: '메모', raise: '바뀌는 요금', currency: '통화', type: '종류', kind: '갈래', host: '내가 여는 모임', cancelled: '끊은 날', weekly: '매주', monthly: '매달', month: '한 달에 한 번', from: '바뀌는 날', yearly: '매년', none: '한 번', null: '빈칸' };
  /* Claude의 말에 섞인 영어 칸 이름을 우리말로 바꾸고 뒤의 조사도 맞춘다. 영어 이름 속 낱말("Prime time")은 두고, 우리말 조사나 부호가 붙은 것만 바꾼다 */
  function easy(l) {
    var K = Object.keys(EASY).join('|');
    return l.replace(new RegExp('\\s?\\([`"\']?(?:' + K + ')[`"\']?(?:\\s?[:=]\\s?[\\w."\'-]+)?\\)', 'g'), '')
      .replace(new RegExp('[`"\'‘“]?(' + K + ')(?![A-Za-z])[`"\'’”]?(?=\\s?(?:[은는이가을를로도에의와과만인칸값란:=,(]|으로|또는|$))(은|는|이(?![가-힣])|가|을|를|으로|로|와|과)?', 'g'), function (all, k, j, at, src) {
        if (/[A-Za-z0-9]\s?$|[.@\/_-]$/.test(src.slice(0, at)) && !/^[`"']/.test(all)) return all;
        var w = EASY[k], b = hasBatchim(w.slice(-1)), P = { 은: '은는', 는: '은는', 이: '이가', 가: '이가', 을: '을를', 를: '을를', 와: '과와', 과: '과와' };
        return w + (!j ? '' : P[j] ? P[j].charAt(b ? 0 : 1) : ro(w).slice(w.length));
      }).replace(/([가-힣]{2,})\(\1\)/g, '$1');
  }
  function answerNotes(answer) {
    var s = String(answer || ''), a, b, out = { asks: [], infos: [] };
    s = s.replace(/```[\s\S]*?(```|$)/g, '\n');
    a = s.search(/\{\s*"/); b = s.lastIndexOf('}'); if (a >= 0 && b > a) s = s.slice(0, a) + '\n' + s.slice(b + 1);
    var gone = false;
    s.split('\n').forEach(function (l) {
      var h0 = l.replace(/[*#_\s:：]/g, ''); if (/^(뺀것|뺀항목|넣지않은것|제외한것)$/.test(h0)) { gone = true; return; } if (/^(확인해주세요|확인할것|넣은것|물어볼것|알려주세요)$/.test(h0)) { gone = false; return; }
      l = easy(l).replace(/\*\*|__|`/g, '').replace(/^[\s>#]*(?:[-*•·]\s+|\d{1,2}[.)]\s+)?/, '').trim();
      l = (l.match(/[^.!?。？]+(?:[.!?。？](?!\s|$)[^.!?。？]*)*[.!?。？]*["”’)]*/g) || []).map(function (x) { return x.trim(); }).filter(function (x) { return x && !/복사해서|복사해\s?(?:두|주)|붙여\s?넣으(?:세요|시면)|붙여\s?넣을\s?(?:항목|글|내용)|만들어\s?드|(^|[^A-Za-z])id(?![A-Za-z])|JSON|코드\s?칸|items/i.test(x); }).join(' ');
      if (l.replace(/[^가-힣A-Za-z0-9]/g, '').length < 9) return;
      if (l.length > 220) l = l.slice(0, 217) + '…';
      if (gone || /^(?:뺀|넣지\s?않은|제외한)\s?(?:것|항목)/.test(l)) out.infos.push(l.replace(/^뺀\s?것\s?[:：]\s?/, ''));
      else if (/[?？]|알려\s?(?:주세요|주시)|말씀해|확인해\s?(?:주세요|주시)|골라\s?주|답해\s?주/.test(l)) out.asks.push(l);
      else if (/넣지\s?않|뺐|빼고|뺍니다|빼\s?두|제외|(?:으로|로)\s?(?:넣었|읽었|두었|뒀|보았|봤)|비워|직접\s?지워|가정/.test(l)) out.infos.push(l);
    });
    out.asks = out.asks.slice(0, 6); out.infos = out.infos.slice(0, 4);
    return out;
  }
  function evidence(text, items, now) {
    var T = String(text || ''), starts = [0], i, KN = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10, 열한: 11, 열두: 12 };
    for (i = 0; i < T.length; i++) if (T.charAt(i) === '\n') starts.push(i + 1);
    function lineAt(p) { var n = starts.length - 1; while (n > 0 && starts[n] > p) n--; return n; }
    function scan(src, re, make) { var out = [], m, rest = src; re.lastIndex = 0; while ((m = re.exec(src))) { if (!m[0]) { re.lastIndex++; continue; } var t = make(m); if (t) { var a = m.index + (m[0].length - m[0].replace(/^\s+/, '').length), b = m.index + m[0].replace(/\s+$/, '').length; out.push({ a: a, b: b, ok: t, ln: lineAt(a), end: /(~|-|–|—|부터|에서)\s*$/.test(src.slice(Math.max(0, a - 5), a)) && /[\d가-힣)]\s*(~|-|–|—|부터|에서)\s*$/.test(T.slice(Math.max(0, a - 7), a)), due: /^\s?(\([^)]*\)\s?)?[^\n가-힣]{0,8}(자정|밤|저녁)?\s?(까지|마감)/.test(src.slice(b, b + 22)) || /(마감|기한)\s?[:：]?\s?$/.test(src.slice(Math.max(0, a - 6), a)) }); rest = rest.slice(0, a) + new Array(b - a + 1).join('\u0001') + rest.slice(b); } } return { out: out, rest: rest }; }
    // 날짜
    var EN = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' '), W = '일월화수목금토', TAIL = '(?:\\s?\\(\\s?[월화수목금토일](?:요일)?\\s?\\)|\\s[월화수목금토일](?:요일|(?=\\s|$)))?';
    function md(y, mo, d) { mo = +mo; d = +d; return mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? function (v) { var p = parts(v); return p[1] === mo && p[2] === d && (!y || +y === p[0]); } : null; }
    var r1 = scan(T, new RegExp('(?:(20\\d{2})\\s?[년.\\/-]\\s?)?(\\d{1,2})\\s?(?:월(?:은|엔|에는)?\\s?|[\\/.-]\\s?)(\\d{1,2})(?![\\d:]|,\\d|\\/\\d|\\s?(?:시|원|명|층|만|개))(?:\\s?일(?!요일|욜))?' + TAIL, 'g'), function (m) { return /[\d.,:]/.test(T.charAt(m.index - 1)) ? null : md(m[1], m[2], m[3]); });
    var r2 = scan(r1.rest, /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s(\d{1,2})(?:,?\s(20\d{2}))?/gi, function (m) { return md(m[3], EN.indexOf(m[1].toLowerCase()) + 1, m[2]); });
    var r3 = scan(r2.rest, /(이번|다음|담|다담|다다음)\s?주\s?([월화수목금토일])(?:요일|욜)?|(오늘|내일|낼|모레|글피)(?![가-힣]{0,1}[부])/g, function (m) {
      var mon = addDays(now, -((dow(now) + 6) % 7)), d = m[3] ? addDays(now, { 오늘: 0, 내일: 1, 낼: 1, 모레: 2, 글피: 3 }[m[3]]) : addDays(mon, (/^이번/.test(m[1]) ? 0 : /^다(담|다음)/.test(m[1]) ? 14 : 7) + (W.indexOf(m[2]) + 6) % 7);
      return function (v) { return v === d; };
    });
    var r4 = scan(r3.rest, new RegExp('(?:(?:매월|매달)\\s?)?(\\d{1,2})\\s?일(?!정|반|[가-힣]*(?:간|차)|\\s?무료)' + TAIL + '|(?:매월|매달)\\s?말일', 'g'), function (m) { return m[1] ? +m[1] <= 31 && +m[1] ? function (v) { return parts(v)[2] === +m[1]; } : null : function (v) { var p = parts(v); return p[2] === dim(p[0], p[1]); }; });
    var r5 = scan(r4.rest, /(?:매주|격주|2주마다|매달\s?(?:첫째|둘째|셋째|넷째|마지막)(?:\s?주)?)?\s?([월화수목금토일])(?:요일|욜)|(?:매주|격주)\s?([월화수목금토일])(?=[\s,]|$)/g, function (m) { return function (v) { return dow(v) === W.indexOf(m[1] || m[2]); }; });
    var DATES = [r1.out.concat(r2.out, r3.out), r4.out, r5.out];
    // 시간
    var TIMES = [scan(r4.rest, /(?:(오전|오후|저녁|아침|낮|밤|새벽|점심|AM|PM|am|pm)\s?)?(?:(\d{1,2})\s?:\s?(\d{2})(?:\s?(AM|PM|am|pm))?|(\d{1,2}|열한|열두|다섯|여섯|일곱|여덟|아홉|한|두|세|네|열)\s?시(?!\s?간|[가-힣]{0,1}작)(?:\s?(\d{1,2})\s?분|\s?(반)(?=$|[^가-힣]|에|부터|까지|으로|시작|쯤|이|엔|은|도))?)/g, function (m) {
      if (/[가-힣]/.test(T.charAt(m.index - 1)) && !m[1] && m[5] && !/\d/.test(m[5])) return null;
      var hh = +(m[2] || KN[m[5]] || m[5]), mm = +(m[3] || m[6] || (m[7] ? 30 : 0)), p = m[1] || m[4] || '', pm = /오후|저녁|밤|낮|점심|pm/i.test(p), am = /오전|아침|새벽|am/i.test(p);
      return hh > 24 || mm > 59 ? null : function (v) { var x = +v.slice(0, 2), y = +v.slice(3); return y === mm && (x === hh % 24 && !(pm && hh < 12 && hh > 4) || !am && hh < 12 && x === hh + 12 || am && hh === 12 && x === 0); };
    }).out.concat(scan(T, /정오/g, function () { return function (v) { return v === '12:00'; }; }).out)];
    // 금액
    var MONEY = [scan(T, new RegExp(WON_RE + '|(?:US)?\\$\\s?\\d[\\d,]*(?:\\.\\d+)?|\\d+(?:\\.\\d+)?\\s?(?:달러|불)|₩\\s?\\d[\\d,]*|(?:[일이삼사오육칠팔구]?만\\s?)?(?:[일이삼사오육칠팔구]?천\\s?)?원|\\d{1,3}(?:,\\d{3})+', 'g'), function (m) {
      var s = m[0].trim(), n = /\$|달러|불/.test(s) ? parseFloat(s.replace(/[^\d.]/g, '')) : /^[₩\d,\s]+$/.test(s) ? +s.replace(/[^\d]/g, '') : parseWon((/\d/.test(s) ? s : normalize(s)).trim());
      return n ? function (v) { return Math.abs(v - n) < 0.001; } : null;
    }).out];
    function find(s) { // 띄어쓰기와 따옴표만 다른 것은 같은 말로 본다
      var cs = String(s || '').replace(/[\s'"‘’“”]/g, ''); if (cs.length < 2) return [];
      return scan(T, new RegExp(cs.split('').map(function (c) { return /[-–—]/.test(c) ? '[-–—]' : c.replace(RXQ, '\\$&'); }).join('[\\s\'"‘’“”]*'), 'g'), function () { return function () { return true; }; }).out;
    }
    var WD = '\\s?(?:[월화수목금토일](?:(?:요일|욜)|(?![가-힣]))(?:\\s?[,·\\/]\\s?[월화수목금토일](?:(?:요일|욜)|(?![가-힣])))*)?', NTH = '(?:\\s?(?:첫\\s?번?째|첫|둘째|두\\s?번째|셋째|세\\s?번째|넷째|네\\s?번째|마지막|[1-5]\\s?(?:째|번째))\\s?주?)?';
    var MON = '(?:매월|매달|다달이|(?:한\\s?)?달마다|월마다)' + NTH + WD + '|(?:월\\s?1회|한\\s?달에\\s?한\\s?번)|월\\s?(?=[$₩]?\\s?[\\d,]+)(?=[^\\n]{0,12}(?:원|\\$|₩|달러))|다음\\s?달부터|\\/\\s?(?:월|month|mo(?![a-z]))|monthly|per month|every month';
    var REP = { weekly: '(?:매주|주마다)' + WD + '|[월화수목금토일]요일마다|(?:주\\s?1회|일주일에\\s?한\\s?번)|weekly|every week', biweekly: '(?:격주|2주(?:에\\s?한\\s?번|마다|\\s?간격)|이\\s?주마다)' + WD, monthly: MON, monthlyDate: MON, monthlyNth: MON + '|' + NTH + WD + '\\s?마다', monthlyLast: MON + '|' + NTH + WD + '\\s?마다', yearly: '매년|해마다|1년마다|연간|년마다|1년에\\s?한\\s?번|연회비|연\\s?(?=[$₩]?\\s?[\\d,]+)(?=[^\\n]{0,12}(?:원|\\$|₩|달러))|\\/\\s?(?:년|year|yr)|annual(?:ly)?|yearly|per year' };
    var all = items.map(function (x) {
      var o = {}, pick = function (tiers, v) { if (v === null || v === undefined || v === '') return []; for (var k = 0; k < tiers.length; k++) { var g = tiers[k].filter(function (c) { return c.ok(v); }); if (g.length) return g; } return []; };
      o.date = validDate(x.date) ? pick(DATES, x.date) : [];
      o.asked = o.date.length ? [] : [].concat.apply([], (x.ask || []).map(function (a) { return a.f === 'date' ? (a.opts || []).map(function (v) { return pick(DATES, v); }) : []; })); // 아직 고르지 않았으면 보기로 준 날의 말
      o.trial = x.trialEnds && validDate(x.trialEnds) ? pick(DATES.slice(0, 2), x.trialEnds) : [];
      if (o.trial.length && !DATES[0].some(function (c) { return o.date.indexOf(c) >= 0; })) o.date = o.trial;
      o.time = validTime(x.time) ? pick(TIMES, x.time) : [];
      o.amount = pick(MONEY, x.kind === 'sub' ? x.amount : x.fee || null);
      if (x.raise) o.raise = [pick(MONEY, x.raise.was), pick(DATES.slice(0, 2), x.raise.from)];
      o.place = find(x.place); o.title = find(x.title); o.words = [];
      if (!o.title.length) String(x.title || '').split(/\s+/).forEach(function (w) { var g = find(w); if (g.length) o.words.push(g); });
      if (x.kind === 'meet') {
        o.end = validTime(x.end) ? pick(TIMES, x.end).filter(function (c) { return c.end; }) : [];
        o.with = cleanNames(x.with).map(function (n) { return find(n).filter(function (c) { return !/[가-힣]/.test(T.charAt(c.a - 1)) && /^(이랑|랑|하고|이하고|과|와|이|가|은|는|을|를|님|씨|야|아|네|도|에게|한테)?([^가-힣]|$)/.test(T.slice(c.b, c.b + 4)); }); });
        o.prep = String(x.prep || '').split(/[\s,·()]+/).map(function (w) { if (/\d|^(마감|까지|꼭|미리)$/.test(w)) return []; var g = find(w); if (!g.length && w.length > 2) g = find(w.replace(/(을|를|은|는|과|와|이|가)$/, '')); return g; });
        o.prepDue = validDate(x.prepDue) ? pick(DATES.slice(0, 2), x.prepDue) : [];
      }
      o.repeat = REP[x.repeat] ? scan(T, new RegExp(REP[x.repeat], 'g'), function () { return function () { return true; }; }).out : [];
      if (x.kind === 'meet' && x.repeat && x.repeat !== 'none') {
        if (validDate(x.until)) o.until = pick(DATES.slice(0, 2), x.until);
        o.skips = (x.skips || []).map(function (d) { return pick(DATES.slice(0, 2), d); });
        if (!o.repeat.length && validDate(x.date)) o.repeat = scan(T, /[월화수목금토일](?:요일)?(?:\s?[·,\/&]\s?[월화수목금토일](?:요일)?)+(?![가-힣])/g, function (m) { return !/[가-힣]/.test(T.charAt(m.index - 1)) && m[0].replace(/요일/g, '').indexOf(W.charAt(dow(x.date))) >= 0 ? function () { return true; } : null; }).out; // "화·목 오전 10시"
      }
      return o;
    });
    // 건마다 어느 줄에서 왔는지: 그 줄에서 확인되는 칸이 가장 많은 줄
    var WT = { date: 3, title: 3, amount: 3, time: 2, place: 2 }, used = {};
    var lines = all.map(function (o) {
      var sc = {}; Object.keys(WT).forEach(function (f) { var seen = {}; (f === 'title' && !o.title.length ? [].concat.apply([], o.words) : o[f]).forEach(function (c) { if (!seen[c.ln]) { seen[c.ln] = 1; sc[c.ln] = (sc[c.ln] || 0) + WT[f] - (c.due ? 1.5 : 0); } }); });
      var best = -1, bs = 2.4; Object.keys(sc).map(Number).sort(function (a, b) { return a - b; }).forEach(function (n) { var v = sc[n] - (used[n] || 0) * 0.5; if (v > bs) { bs = v; best = n; } });
      if (best >= 0) used[best] = (used[best] || 0) + 1; return best;
    });
    var marks = [];
    all.forEach(function (o, n) {
      function put(f, g) {
        g = g.filter(function (c) { return f === 'skips' || c.ln === lines[n] || lines.indexOf(c.ln) < 0 || f === 'title' && marks.some(function (m) { return m.f === f && m.a === c.a && m.b === c.b; }); }); if (!g.length) return; // 다른 건의 줄에서는 빌려 오지 않는다
        g.sort(function (p, q) { return Math.abs(p.ln - lines[n]) + (p.due ? 40 : 0) - Math.abs(q.ln - lines[n]) - (q.due ? 40 : 0) || p.a - q.a; });
        for (var k = 0; k < g.length; k++) {
          var c = g[k], hit = marks.filter(function (m) { return m.a < c.b && m.b > c.a; });
          if (!hit.length) { marks.push({ a: c.a, b: c.b, f: f, is: [n] }); return; }
          if (f === 'repeat' && hit.some(function (m) { return m.f === 'date'; })) { if (hit.some(function (m) { return m.is.indexOf(n) >= 0; })) { hit.forEach(function (m) { if (m.f === 'date') m.also = f; }); return; } continue; } // "매주 화요일"은 날짜이면서 되풀이다
          if (hit.length === 1 && hit[0].a === c.a && hit[0].b === c.b && hit[0].f === f) { if (hit[0].is.indexOf(n) < 0) hit[0].is.push(n); return; }
        }
      }
      put('date', o.date); o.asked.forEach(function (g) { put('date', g); }); if (o.trial.length) { if (o.trial !== o.date) put('trialEnds', o.trial); else marks.forEach(function (m) { if (m.f === 'date' && m.is.indexOf(n) >= 0) m.also = 'trialEnds'; }); }
      put('time', o.time); put('amount', o.amount); (o.raise || []).forEach(function (g, i) { put(i ? 'date' : 'amount', g); }); put('place', o.place); put('title', o.title); o.words.forEach(function (g) { put('title', g); });
      put('end', o.end || []); put('repeat', o.repeat); if (o.until) put('until', o.until); (o.skips || []).forEach(function (g) { put('skips', g); }); (o.with || []).forEach(function (g) { put('with', g); }); (o.prep || []).forEach(function (g) { put('prep', g); }); put('prepDue', o.prepDue || []);
    });
    marks.sort(function (a, b) { return a.a - b.a; });
    return { marks: marks, lines: lines, missed: missed(), unread: unread(), cand: { date: DATES[0].concat(r5.out), day: DATES[0].concat(r4.out), time: TIMES[0].filter(function (c) { return !sentAt(c); }) } };
    function sentAt(c) { var m = chatHead(T.slice(starts[c.ln], starts[c.ln + 1] || T.length), T); return !!m && c.a < starts[c.ln] + m[0].length; } // 대화방에서 보낸 때
    /* 마지막 확인: 읽은 줄이 아닌데 날짜, 시간, 금액이 있고 그 값이 결과 어디에도 없으면 까닭과 상관없이 돌려준다 */
    function unread() {
      var out = [], opts = [].concat.apply([], items.map(function (x) { return (x.ask || []).filter(function (a) { return a.f === 'date'; }).map(function (a) { return a.opts || []; }); }).map(function (a) { return [].concat.apply([], a); }));
      var noDate = items.some(function (x) { return !validDate(x.date); }), moved = /변경|바뀌|바뀝|바뀐|바꿨|옮|미뤄|미룹|연기|늦춰|당겨|취소/.test(T);
      var DS = r1.out.concat(r2.out, r3.out, r4.out, r5.out);
      starts.forEach(function (a, n) {
        if (lines.indexOf(n) >= 0) return;
        var L = T.slice(a, starts[n + 1] || T.length), hd = chatHead(L, T), on = function (g) { return g.filter(function (c) { return c.ln === n && c.a >= a + (hd ? hd[0].length : 0); }); }; // 대화방에서 보낸 때는 일정이 아니다
        var ar = L.trim() ? around({ a: a }) : ''; if (/승인\s?취소|취소\s?완료|취소\s?승인|환불/.test(ar) || /요금(?:제|표)?\s?(?:안내|비교|표)/.test(ar)) return; // 뺐다고 따로 알린다
        if (!L.trim() || /누적|잔액|이용\s?가능|한도/.test(L) && !/승인|결제/.test(L) || /^[\s-]*20\d\d년 \d{1,2}월 \d{1,2}일 [월화수목금토일]요일[\s-]*$/.test(L)) return; // 누적 금액, 대화방의 날짜 줄
        if (moved && /기존|변경\s?전|원래|당초|이전|취소/.test(L) || /휴강/.test(L)) return; // 바뀌기 전 것
        if (on(DS).some(function (c) { return c.due && has(c); })) return; // 준비 마감으로 읽은 줄
        var d = on(DS).filter(function (c) { return !(c.due && /신청|접수|모집|등록|입금|투표|회신|기한|마감|알려|댓글|까지/.test(L)); }), t = on([].concat.apply([], TIMES)).filter(function (c) { return !c.due; }), m = on(MONEY[0]).filter(function (c) { return !/누적|잔액|한도|보증금|벌금|지각|할인|적립/.test(T.slice(Math.max(a, c.a - 10), c.a)); });
        var had = d.length; d = d.filter(function (c) { for (var i = 1; i < 60; i++) if (r1.out.concat(r2.out).indexOf(c) >= 0 && c.ok(addDays(now, -i))) return false; return true; });
        if (had && !d.length && !m.length) return; // 지난 날
        if (d.length && !t.length && !m.length && d.every(function (c) { return /^\s?오늘/.test(T.slice(c.a, c.b)); })) d = [];
        var dOk = d.filter(function (c) { return has(c) || opts.some(c.ok); }), sub = dOk.length && (/마감|까지/.test(L) || !items.some(function (x) { return x.kind === 'meet'; }));
        var tOk = t.some(function (c) { return items.some(function (x) { return x.time && c.ok(x.time) || x.end && c.ok(x.end) || (x.ask || []).some(function (q) { return q.f === 'time'; }); }); });
        var mOk = m.some(function (c) { return inWords(c) || items.some(function (x) { return c.ok(x.kind === 'sub' ? x.amount : x.fee || -1) || x.pass && c.ok(x.pass.amount); }); });
        if (d.length && !dOk.length && !(noDate && items.length === 1) || t.length && !tOk && !sub || m.length && !mOk) out.push({ ln: n, a: a, text: L.trim() });
      });
      return out;
    }
    function inWords(c) { var w = T.slice(c.a, c.b).replace(/\s/g, ''); return items.some(function (x) { return w.length > 1 && [x.prep, x.memo, x.title].join('|').replace(/\s/g, '').indexOf(w) >= 0; }); } // 준비할 것이나 메모에 이미 적힌 말
    function around(c) { var a = T.lastIndexOf('\n\n', c.a), b = T.indexOf('\n\n', c.a); return T.slice(a < 0 ? 0 : a, b < 0 ? T.length : b); }
    function has(c) {
      return items.some(function (x) {
        if ([x.date, x.trialEnds, x.prepDue, x.until, x.cancelled].concat(x.skips || [], Object.keys(x.moves || {}), Array.isArray(x.notes) ? [] : Object.keys(x.notes || {}), Object.keys(x.moves || {}).map(function (k) { return x.moves[k].date; })).some(function (v) { return validDate(v) && c.ok(v); })) return true;
        var y = x.repeat && x.repeat !== 'none' ? tidy(Object.assign({}, x, { id: 'x', title: x.title || 'x' })) : null;
        return !!y && occ(y, x.date, addDays(x.date, 400)).some(function (o) { return c.ok(o.date); });
      });
    }
    /* 원칙: 글에 적힌 날짜, 시각, 금액은 모두 결과에 쓰였거나, 아래 목록의 까닭이 있어야 한다. 그 밖은 하나도 빠짐없이 돌려준다. */
    function missed() {
      var out = [], seen = {}, says = items.map(function (x) { return (x.ask || []).map(function (q) { return q.q; }).concat(Array.isArray(x.notes) ? x.notes.map(function (q) { return q.t; }) : []).join(' '); }).join(' ');
      var opts = function (f) { return [].concat.apply([], items.map(function (x) { return [].concat.apply([], (x.ask || []).filter(function (q) { return q.f === f; }).map(function (q) { return q.opts || []; })); })); }, meets = items.filter(function (x) { return x.kind === 'meet'; });
      var CALL = /신청|접수|모집|등록|입금|송금|납부|이체|보내\s?(?:주|세|요)|(?:^|\s)내\s?(?:주세요|세요)|투표|회신|답장|답\s?주|참석\s?(?:여부|확인|체크)|댓글|알려|연락|문의|예약|취소|환불|제출|기한|완독|해지|탈퇴|끊|마감/, BY = /^\s?(?:\([^)]*\)\s?)?[^\n가-힣]{0,8}(?:자정|밤|저녁|오전|오후)?\s?(?:까지|마감|전에|전까지|부터)|^[^\n.!?]{0,14}까지/;
      function at(c) { var s = starts[c.ln], L = T.slice(s, starts[c.ln + 1] || T.length), i = c.a - s, j = c.b - s, a = Math.max.apply(null, ['.', '!', '?', '~ '].map(function (q) { var k = L.lastIndexOf(q, i - 1); return k > 0 && /\d/.test(L.charAt(k - 1)) && /\d/.test(L.charAt(k + 1)) ? -1 : k; })) + 1, b = L.slice(j).search(/[!?\n]|\.(?!\d)/); return { line: L, pre: L.slice(Math.max(0, i - 16), i), post: L.slice(j, j + 26), sent: L.slice(a, b < 0 ? L.length : j + b), word: T.slice(c.a, c.b).trim() }; }
      function days(c) { var v = []; for (var i = -60; i < 370; i++) if (c.ok(addDays(now, i))) v.push(addDays(now, i)); return v; }
      var tillish = /^\s?(?:\([^)]*\)\s?|[월화수목금토일]요일\s?)?(?:까지|에\s?(?:끝|종료|종강|마지막)|(?:이|가)?\s?(?:마지막|종강))/, tillPre = /(?:마지막|종강|종료|끝나는)[^\n.\d]{0,8}$/;
      // 넣지 않아도 되는 까닭. 여기 없으면 알린다
      var WHY = {
        '대화방에서 보낸 때': function (c) { return sentAt(c) || /^[\s-]*20\d\d년 \d{1,2}월 \d{1,2}일 [월화수목금토일]요일[\s-]*$/.test(at(c).line); },
        '이미 물었거나 안내에 적은 것': function (c, f, w) { return opts(f === 'amount' ? 'amount' : f).some(c.ok) || says.replace(/\s/g, '').indexOf(w.word.replace(/\s/g, '')) >= 0 || f === 'date' && days(c).some(function (v) { return new RegExp('(^|\\D)' + parts(v)[1] + '월 ' + parts(v)[2] + '일').test(says); }) || f === 'time' && opts('time').length && meets.every(function (x) { return !x.time; }); },
        '신청이나 입금 마감': function (c, f, w) { return f !== 'amount' && CALL.test(w.sent) && (c.due || BY.test(w.post) || /마감|기한/.test(w.sent)); },
        '글을 쓴 날': function (c, f, w) { return f === 'date' && (/(?:작성|공지|등록|게시|발표|발송|안내)일?\s?[:：]?\s?$/.test(w.pre) || /^\s?(?:\([^)]*\)\s?)?(?:자|일자)?\s?(?:공지|작성|발표)/.test(w.post)); },
        '오늘이라는 말': function (c, f, w) { return f === 'date' && /^오늘/.test(w.word); },
        '지난 날': function (c, f, w) { if (f !== 'date' || /20\d\d/.test(w.word)) return f === 'date' && !days(c).some(function (v) { return v >= now; }); if (/(?:지난|저번|어제|그저께)\s?(?:주\s?)?$/.test(w.pre)) return true; var v = days(c); return /\d/.test(w.word) && v.length > 0 && v.every(function (q) { return q < now || diffDays(now, q) > 300; }); },
        '결제한 때': function (c, f, w) { return f !== 'amount' && /승인|출금|일시불|결제\s?완료|이체|Web발신/.test(around(c)) && !/예정|다음/.test(w.sent) && (f === 'time' || /^[^\n]{0,8}\d{1,2}:\d{2}/.test(w.post) || items.some(function (x) { return x.kind === 'sub'; }) && !meets.length); },
        '바뀌기 전 값': function (c, f, w) { return f === 'amount' ? oldPrice(T, c.b) && items.some(function (x) { return x.kind === 'sub'; }) : items.some(function (x) { return x.was && (f === 'date' ? (x.was.date || []).some(c.ok) : x.was.time && c.ok(x.was.time)); }) || /(?:기존|원래|당초|이전|종전|변경\s?전)[^\n,.]{0,12}$/.test(w.pre) || /^\s?(?:\([^)]*\)\s?)?(?:에서\s?(?:\d|매주|격주|매달|오전|오후|저녁|아침|[월화수목금토일]요일)|이던|이었|였|말고|대신|아니|예정이(?:던|었)|\s?(?:->|→|=>))/.test(w.post); },
        '쉬는 날': function (c, f, w) { return f === 'date' && new RegExp('^' + REST + '|^[^\\n.]{0,14}(?:휴관|휴무|휴강)').test(w.post) && !meets.some(function (x) { return x.repeat && x.repeat !== 'none'; }); },
        '체험을 시작한 날': function (c, f, w) { return f === 'date' && items.some(function (x) { return x.trialEnds; }) && /체험|무료|가입|이용|구독|기간|trial|free/i.test(w.sent) && /^\s?(?:\([^)]*\)\s?)?(?:부터|에?\s?시작|~|-|에?\s?가입|에?\s?신청)/.test(w.post); },
        '이용 기간': function (c, f, w) { return f === 'date' && !meets.length && /(?:이용|구독|청구|사용)\s?기간/.test(w.line); },
        '영업시간': function (c, f, w) { return f === 'time' && /영업|운영\s?시간|이용\s?시간|상담\s?시간|입장\s?(?:가능|마감)|문의/.test(w.sent); },
        '며칠 앞뒤라는 말': function (c, f, w) { return f === 'date' && /^\d{1,2}\s?일$/.test(w.word) && /^\s?(?:전|후|뒤|동안|이내|안에|치|내로|무료|체험)/.test(w.post); },
        '모임에 내는 돈이 아닌 것': function (c, f, w) { return f === 'amount' && (/누적|잔액|잔여|한도|보증금|벌금|지각|결석|노쇼|할인|적립|포인트|캐시백|쿠폰|정가|수수료|환불|취소|이상|미만|상당/.test(w.pre.slice(-12) + ' ' + w.post.slice(0, 12)) || /요금(?:제|표)?\s?(?:안내|비교|표)/.test(around(c)) && !/(?:인상|인하|변경|조정|바뀌|바뀝|오르|오릅)/.test(T)); },
        '더한 금액': function (c, f, w) { return f === 'amount' && /총|합계|합쳐|모두|전부|다\s?하면/.test(w.pre) && c.ok(items.reduce(function (n, x) { return n + (x.kind === 'sub' ? x.amount || 0 : 0); }, 0)); }
      };
      function used(c, f, w) {
        if (inWords(c)) return true;
        if (f === 'date' && meets.some(function (x) { return x.repeat && x.repeat !== 'none'; }) && /^[^\n.,!?\d]{0,22}(?:쉽니다|쉬어요|쉬어\s?갑|휴강|휴무|쉴게)/.test(w.post)) return meets.some(function (x) { return (x.skips || []).some(c.ok); }); // 쉬는 날은 정말 뺐을 때만 읽은 것이다
        if (f === 'amount') return items.some(function (x) { return c.ok(x.kind === 'sub' ? x.amount === null || x.amount === undefined ? -1 : x.amount : x.fee || -1) || x.pass && c.ok(x.pass.amount) || x.raise && c.ok(x.raise.was); });
        if (f === 'time') return meets.some(function (x) { return x.time && c.ok(x.time) || x.end && c.ok(x.end); });
        if ((tillish.test(w.post) || tillPre.test(w.pre)) && meets.some(function (x) { return x.repeat && x.repeat !== 'none'; })) return items.some(function (x) { return [x.date, x.until, x.prepDue, x.trialEnds].some(function (v) { return validDate(v) && c.ok(v); }); });
        return has(c);
      }
      function look(f) { return function (c) {
        var w = at(c), k; if (used(c, f, w)) return;
        for (k in WHY) if (WHY[k](c, f, w)) return;
        var s = w.word.replace(/\s+/g, ' '), nx = /(담날|다음\s?날)\s?$/.exec(w.pre); if (nx) s = nx[1] + ' ' + s;
        if (seen[f + s]) return; seen[f + s] = 1; out.push({ f: f, text: s, a: c.a, ln: c.ln });
      }; }
      items.forEach(function (x, n) { // 시작 시간 바로 뒤에 "~5시 40분"이 있으면 끝나는 시간이다
        if (x.kind !== 'meet' || !x.time || x.end) return;
        TIMES.forEach(function (g) { g.forEach(function (c) { if (!c.end || c.due || c.ok(x.time)) return; if (all[n].time.some(function (q) { return q.b <= c.a && c.a - q.b <= 8 && q.ln === c.ln; })) { var s = T.slice(c.a, c.b).replace(/\s+/g, ' ').trim(); seen['time' + s] = 1; out.push({ f: 'end', text: s, a: c.a, ln: c.ln }); } }); });
      });
      r1.out.concat(r2.out, r3.out, r4.out, r5.out).forEach(look('date'));
      if (meets.length) TIMES[0].forEach(look('time'));
      MONEY[0].forEach(look('amount'));
      return out.sort(function (p, q) { return p.a - q.a; });
    }
  }
  /* 화면이 자주 틀리는 글인가. 그렇다면 왜 Claude에게 먼저 권하는지 한 줄로, 아니면 ''. sure: 이미 있는 일정에서 한 칸만 바뀐 것이 분명하다 */
  function hard(text, r, now, sure) {
    var its = r.items || []; if (!its.length || r.season) return '';
    var T = normalize(text), ev = evidence(T, its, now), n = 0, seen = {}, x0 = its[0], lost = ev.unread.length + ev.missed.length, meets = its.some(function (x) { return x.kind === 'meet'; }), END = ' Claude에게 맡기는 편이 정확해요';
    // 바뀌기 전과 뒤가 이름표나 화살표로 갈라져 있고 남은 것이 없으면 화면도 잘 읽는다
    if (its.length === 1 && x0.was && x0.repeat === 'none' && x0.title && x0.date && x0.time && !(x0.ask || []).length && !(x0.check || []).length && !lost && /(?:변경|바뀌기)\s?(?:전|후)\s?[:：]|->|→|에서[^\n.]{1,24}로\s/.test(T)) sure = true;
    // "1/12는 쉽니다" 한 문장만 따로 있고 나머지를 빠짐없이 읽었으면 바로 보여 준다
    var RS = T.replace(new RegExp('(^|[.!?~\\n])\\s*' + D_SRC + '\\s?(?:은|는|엔|에는)\\s?(?:한\\s?번\\s?)?(?:쉽니다|쉬어요|쉬어\\s?갑니다)[.!~]*(?=\\s|$)', 'g'), '$1');
    if (RS !== T && its.length === 1 && x0.kind === 'meet' && x0.repeat === 'none' && x0.title && x0.date && x0.time && !(x0.ask || []).length && !(x0.check || []).length && !hard(RS, { items: its, left: [] }, now)) return '';
    if (!sure && meets && (its.some(function (x) { return x.changed; }) || CHANGED.test(T) || (r.left || []).indexOf('cancel') >= 0 || /휴강|보강/.test(T))) return (its.some(function (x) { return x.changed; }) || CHANGED.test(T) || /취소|보강/.test(T) ? '바뀐 것을 알리는 글이라' : '쉬는 날이 적혀 있어') + END;
    if (its.some(function (x) { return x.kind === 'sub' && (x.raise || (x.ask || []).some(function (a) { return a.f === 'amount' && (a.opts || []).length > 1; })); }) || its.some(function (x) { return x.kind === 'sub'; }) && (/인상|인하|조정|오릅|올라|올랐/.test(T) || scanMoney(T).some(function (x) { return oldPrice(T, x.e); }))) return '금액이 둘 이상 적혀 있어' + END;
    if (meets && !(lost === 0 && its.length > 1) && /(?:\d+|한|두|세|네|다섯|여섯)\s?(?:주|개월|달|회|번)\s?(?:동안|간|과정|만\s|진행|코스)|(?:총|모두|전부|딱|매주|격주로?|요일(?:마다|에)?)\s?(?:\d+|한|두|세|네|다섯|여섯|일곱|여덟|열)\s?(?:회|번|차례|주)|\d+\s?주\s?(?:차\s)?(?:수업|프로그램)|(?:말|초|중순|봄|여름|가을|겨울|방학)\s?까지/.test(T)) return '언제까지 하는지 말로 적혀 있어' + END;
    if (its.some(function (x, i) { return x.kind === 'meet' && its.slice(0, i).some(function (y) { return y.title === x.title && y.date === x.date; }); })) return '한 모임이 두 번 읽혀서' + END;
    if (meets && /\d\s?개월\s?(?:간|동안|과정|코스)/.test(T)) return '언제까지 하는지 말로 적혀 있어' + END;
    if (r.onlyOne || its.some(function (x) { return x.mixed; }) || its.length > 1 && (meets || lost) && ev.lines.some(function (l, i) { return l >= 0 && ev.lines.indexOf(l) !== i; })) return '일정이 여러 개 섞여 있어' + END;
    if (its.some(function (x) { return (x.check || []).length > 3; })) return '이름이나 장소가 분명하지 않아' + END;
    if (its.length > 1 && ev.marks.some(function (m) { return /^(date|amount|time)$/.test(m.f) && ev.lines.indexOf(T.slice(0, m.a).split('\n').length - 1) < 0; })) return '한 줄에 하나씩 적힌 목록이 아니라' + END;
    its.forEach(function (x) { (x.ask || []).concat((x.notes || []).filter(function (q) { return !q.info; })).forEach(function (q) { if (!seen[q.f]) { seen[q.f] = 1; n++; } }); }); // 여러 건에 같은 것을 물으면 하나로 센다
    if (its.length === 1 && !lost && (x0.ask || []).every(function (a) { return (a.opts || []).length > 0 || a.f === 'title' || a.f === 'time'; })) return ''; // 보기만 누르면 되는 물음은 화면에서 바로 묻는다
    n += ev.unread.length + ev.missed.filter(function (m) { return !ev.unread.some(function (u) { return u.ln === m.ln; }); }).length;
    return n > 1 ? '못 읽은 것이 여러 개 있어' + END : '';
  }
  /* Claude에게 그대로 붙여 넣을 글: 설명(붙여넣기.md) + 오늘 날짜 + 붙인 글 */
  function askText(guide, text, now) {
    var p = parts(now);
    return String(guide).trim() + '\n\n---\n\n오늘은 ' + p[0] + '년 ' + p[1] + '월 ' + p[2] + '일 ' + '일월화수목금토'.charAt(dow(now)) + '요일입니다.\n\n아래가 제가 붙여 넣는 글입니다.\n\n' + String(text).trim() + '\n';
  }

  function parse(text, nowISO) { // 하나만 필요할 때
    var r = parseAll(text, nowISO);
    return r.items[0] || { kind: 'meet', title: '', date: null, time: null, place: '', skip: r.skip, ask: [], notes: [] };
  }

  // ───────────────────────── 지금 챙길 것
  function dayWord(now, d) { var n = diffDays(now, d); return n === 0 ? '오늘' : n === 1 ? '내일' : n === 2 ? '모레' : n > 0 ? n + '일 뒤' : n === -1 ? '어제' : (-n) + '일 전'; }
  function sinceWord(n) { // 얼마나 됐는지 말로
    if (n < 14) return n + '일';
    if (n < 60) return Math.round(n / 7) + '주';
    if (n < 365) return ['두', '석', '넉', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한'][Math.min(9, Math.round(n / 30) - 2)] + ' 달';
    return Math.floor(n / 365) + '년';
  }
  function monthsWord(n) { return ['', '한', '두', '석', '넉', '다섯', '여섯'][Math.min(n, 6)] + ' 달'; }
  /* 차례대로: 급한 돈 → 오늘 약속 → 답할 것 → 못 본 사람. [{key, kind, text, id?, orig?, name?}] */
  function things(doc, now) {
    var out = [], soon = addDays(now, 3), m = ym(now);
    var up = range(doc, now, soon);
    up.forEach(function (o) {
      var it = o.item;
      if (o.kind === 'trial') out.push({ p: 1, key: 'trial:' + it.id + ':' + o.date, kind: 'sub', id: it.id, text: it.title + ' 무료 체험이 ' + dayWord(now, o.date) + ' 끝나요' });
    });
    up.forEach(function (o) {
      var it = o.item;
      if (o.kind === 'pay' && !o.free && unused(it) >= 2) out.push({ p: 2, key: 'cut:' + it.id + ':' + o.date, kind: 'sub', id: it.id, text: monthsWord(unused(it)) + '째 안 쓴 ' + it.title + ', ' + dayWord(now, o.date) + ' ' + money(o.amount, it.currency) + ' 나가요' });
    });
    up.forEach(function (o) {
      var it = o.item;
      if (o.kind === 'meet' && o.date === now) out.push({ p: 3, key: 'today:' + it.id + ':' + o.orig, kind: 'meet', id: it.id, orig: o.orig, text: '오늘 ' + (o.time ? korT(o.time) + ' ' : '') + it.title });
    });
    // 지난 모임에 누가 왔는지 (내가 여는 모임만, 일주일 안)
    range(doc, addDays(now, -7), addDays(now, -1)).reverse().forEach(function (o) {
      var it = o.item;
      if (o.kind === 'meet' && it.host && it.with.length && !(it.came && it.came[o.orig]) && it.went[o.orig] !== false)
        out.push({ p: 4, key: 'came:' + it.id + ':' + o.orig, kind: 'meet', id: it.id, orig: o.orig, text: dayWord(now, o.date) + ' ' + it.title + ', 누가 왔나요?' });
    });
    up.forEach(function (o) {
      var it = o.item;
      if (o.kind === 'meet' && o.date === addDays(now, 1)) out.push({ p: 5, key: 'tom:' + it.id + ':' + o.orig, kind: 'meet', id: it.id, orig: o.orig, text: '내일 ' + (o.time ? korT(o.time) + ' ' : '') + it.title + (it.prep ? ' · ' + it.prep : '') });
      if (o.kind === 'pay' && !o.free && unused(it) < 2) out.push({ p: 6, key: 'pay:' + it.id + ':' + o.date, kind: 'sub', id: it.id, text: dayWord(now, o.date) + ' ' + it.title + ' ' + money(o.amount, it.currency) + ' 나가요' });
    });
    passes(doc).forEach(function (p) { // 멤버십이 끝나기 두 주 전부터, 이어 갈지 정할 때
      var n = diffDays(now, p.until), it = p.items[p.items.length - 1];
      if (n >= 0 && n <= 14) out.push({ p: 1.5, key: 'pass:' + it.id + ':' + p.until, kind: 'meet', id: it.id, text: it.title + ' 멤버십이 ' + dayWord(now, p.until) + ' 끝나요. 이어 갈까요?' });
    });
    var ago = range(doc, addDays(now, -5), addDays(now, -1)).reverse().filter(function (o) { return o.kind === 'meet' && !(o.item.host && o.item.with.length) && o.item.went[o.orig] !== false && !o.item.got[o.orig]; })[0]; // 가장 가까운 하나만 묻는다
    if (ago) out.push({ p: 4.5, key: 'got:' + ago.item.id + ':' + ago.orig, kind: 'meet', id: ago.item.id, orig: ago.orig, text: dayWord(now, ago.date) + ' ' + ago.item.title + ', 한 줄 남겨 둘까요?' });
    // 이번 달에 썼는지 아직 답하지 않은 구독 (결제일이 일주일 안이거나 지났을 때)
    doc.items.forEach(function (it) {
      if (!active(it, now) || it.used[m] !== undefined || (it.trialEnds && it.trialEnds >= now)) return;
      if (out.some(function (t) { return t.id === it.id && t.kind === 'sub'; })) return; // 같은 구독은 한 줄만
      var n = nextOf(it, addDays(now, -20));
      if (n && n.date <= addDays(now, 7) && it.date <= now) out.push({ p: 7, key: 'used:' + it.id + ':' + m, kind: 'sub', id: it.id, text: it.title + ', 이번 달에 썼어요?' });
    });
    var seen = 0; // 가장 오래 못 본 한 사람은 앞쪽에, 나머지는 뒤에
    people(doc, now).forEach(function (p) {
      if (p.overdue) out.push({ p: seen++ ? 8 : 2.5, key: 'see:' + p.name + ':' + p.last, kind: 'person', name: p.name, text: p.name + ' 님 본 지 ' + sinceWord(p.since) + ' 됐어요' });
    });
    return out.sort(function (a, b) { return a.p - b.p; });
  }

  // ───────────────────────── 보낼 글
  function whenText(o) { // 1월 16일 토요일 오후 2시~4시
    var s = korD(o.date);
    if (o.time) s += ' ' + korT(o.time) + (endAt(o.item, o.time) ? '~' + korT(endAt(o.item, o.time)).replace(/^(오전|오후) /, function (x) { return korT(o.time).indexOf(x) === 0 ? '' : x; }) : '');
    return s;
  }
  function repeatText(it) {
    var w = DOW[dow(it.date)] + '요일', d = parts(it.date)[2];
    if (it.kind === 'sub') return it.repeat === 'yearly' ? '해마다 ' + parts(it.date)[1] + '월 ' + d + '일' : '매달 ' + (d >= 29 ? d + '일(없는 달은 말일)' : d + '일');
    return { none: '', weekly: '매주 ' + w, biweekly: '2주마다 ' + w, monthlyDate: '매달 ' + d + '일', monthlyNth: '매달 ' + ['첫째', '둘째', '셋째', '넷째', '다섯째'][Math.floor((d - 1) / 7)] + ' ' + w, monthlyLast: '매달 마지막 ' + w }[it.repeat] || '';
  }
  function monthText(doc, m) {
    var L = [(+m.slice(5)) + '월 일정'];
    month(doc, m).forEach(function (o) {
      if (o.kind !== 'meet') return;
      L.push(parts(o.date)[1] + '/' + parts(o.date)[2] + '(' + DOW[dow(o.date)] + ') ' + (o.time ? o.time + ' ' : '') + o.item.title + (o.place ? ' · ' + o.place : ''));
    });
    return L.length > 1 ? L.join('\n') : '';
  }

  // ───────────────────────── 휴대폰 캘린더 파일(.ics)
  function icsEsc(t) { return String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r/g, '').replace(/\n/g, '\\n'); }
  function icsFold(line) { // 한 줄은 75바이트까지
    var out = [], cur = '', n = 0;
    Array.from(line).forEach(function (ch) {
      var c = ch.codePointAt(0), b = c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
      if (n + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; n = 0; }
      cur += ch; n += b;
    });
    out.push(cur);
    return out.join('\r\n ');
  }
  function ruleOf(it) { // 되풀이 규칙(RFC 5545). 되풀이하지 않으면 빈 글자
    var p = parts(it.date), rep = it.repeat, r = '', BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'], k, days = [];
    if (rep === 'weekly') r = 'FREQ=WEEKLY';
    else if (rep === 'biweekly') r = 'FREQ=WEEKLY;INTERVAL=2';
    else if (rep === 'monthlyDate') r = 'FREQ=MONTHLY';
    else if (rep === 'monthlyNth') r = 'FREQ=MONTHLY;BYDAY=' + (Math.floor((p[2] - 1) / 7) + 1) + BY[dow(it.date)];
    else if (rep === 'monthlyLast') r = 'FREQ=MONTHLY;BYDAY=-1' + BY[dow(it.date)];
    else if (rep === 'monthly') { if (p[2] > 28) { for (k = 28; k <= p[2]; k++) days.push(k); r = 'FREQ=MONTHLY;BYMONTHDAY=' + days.join(',') + ';BYSETPOS=-1'; } else r = 'FREQ=MONTHLY'; }
    else if (rep === 'yearly') r = 'FREQ=YEARLY' + (p[1] === 2 && p[2] === 29 ? ';BYMONTH=2;BYMONTHDAY=-1' : '');
    return r;
  }
  /* 하나를 캘린더에 넣을 일정들로 나눈다. 구글 주소와 .ics가 같이 쓴다.
     되풀이 규칙 하나로 못 담는 것(그날만 옮긴 모임, 오르기 전 요금, 체험 끝)은 "한 번"짜리로 따로 만든다.
     events[0]부터 차례대로 {key, sort, date, time, end, place, amount, rule, orig}, gaps: 규칙대로면 나오지만 실제로는 없는 날, free: 체험 중이라 돈이 안 나가는 날 */
  function sendPlan(it, from) {
    var meet = it.kind === 'meet', r = ruleOf(it), ev = [], gaps = [], free = [], far = addDays(from, 800), last = meet ? it.until : it.cancelled ? addDays(it.cancelled, -1) : null;
    function to(s) { return last && last > s ? last : s; }
    function run(key, sort, list, end, extra) { // 이어지는 날들 하나. 끝이 있으면 마지막 날까지만
      if (!list.length) return;
      var f = list[0], fin = end ? list[list.length - 1].date : null;
      ev.push(Object.assign({ key: key, sort: sort, date: f.date, time: f.time, end: meet ? endAt(it, f.time) : null, place: f.place || '', amount: f.amount, orig: f.orig, rule: r && fin !== f.date ? 'RRULE:' + r + (fin ? ';UNTIL=' + fin.replace(/-/g, '') + (f.time ? 'T145959Z' : '') : '') : '' }, extra));
    }
    if (meet) {
      var keys = Object.keys(it.moves), end = keys.reduce(function (m, k) { return it.moves[k].date > m ? it.moves[k].date : m; }, to(far)), all = occ(it, from, end), reg = all.filter(function (o) { return !o.moved; }).sort(sortOcc);
      run('', r ? 'series' : 'once', reg, !!last);
      if (reg.length && r) gaps = it.skips.concat(keys).filter(function (d, i, q) { return q.indexOf(d) === i && d > reg[0].date && isOrig(it, d) && !(last && d > reg[reg.length - 1].date); }).sort();
      all.filter(function (o) { return o.moved; }).sort(sortOcc).forEach(function (o) { ev.push({ key: r ? '-' + o.orig : '', sort: r ? o.date === o.orig ? 'changed' : 'moved' : 'once', date: o.date, time: o.time, end: endAt(it, o.time), place: o.place || '', orig: o.orig, rule: '' }); });
    } else {
      var pays = occ(it, from, to(it.raise && it.raise.from > far ? addDays(it.raise.from, 800) : far)).filter(function (o) { return o.kind === 'pay'; }).sort(sortOcc), up = it.raise && it.raise.from, paid = pays.filter(function (o) { return !o.free; });
      free = pays.filter(function (o) { return o.free; }).map(function (o) { return o.date; });
      var old = paid.filter(function (o) { return up && o.date < up; }), now = paid.filter(function (o) { return !up || o.date >= up; });
      run(up ? '-new' : '', 'series', now, !!last); var main = ev.pop();
      if (old.length) run('', 'old', old, true);
      if (main) ev.push(main);
      if (it.trialEnds && it.trialEnds >= from && !(it.cancelled && it.trialEnds >= it.cancelled)) ev.push({ key: '-trial', sort: 'trial', date: it.trialEnds, time: null, end: null, place: '', orig: it.trialEnds, rule: '' });
    }
    return { events: ev, gaps: gaps, free: free };
  }
  function sendTitle(it, e) { return it.kind === 'meet' ? it.title : e.sort === 'trial' ? it.title + ' 무료 체험 끝나는 날' : it.title + ' ' + money(e.amount, it.currency) + ' 결제'; }
  /* 구글 캘린더의 일정 만들기 화면을 채워서 여는 주소들. 누를 때만 열리고, 저장은 사용자가 구글에서 한다. */
  function gcalPlan(it, now) {
    var meet = it.kind === 'meet', p = sendPlan(it, now);
    p.events = p.events.map(function (x) {
      var d = x.date, t = x.time, te = null, de = d, id = it.id + x.key;
      if (t) { if (x.end) te = x.end; else { var h2 = +t.slice(0, 2) + 2; if (h2 > 23) { h2 -= 24; de = addDays(d, 1); } te = pad2(h2) + t.slice(2); } }
      var e = { id: id, sort: x.sort, orig: x.orig, title: sendTitle(it, x), date: d, time: t, endDate: t ? de : addDays(d, 1), endTime: te, guess: !!t && !x.end, rrule: x.rule, place: x.place,
        note: [meet && it.prep ? '준비: ' + it.prep : '', meet && it.fee ? (it.feeBy ? '월회비 ' : '회비 ') + won(it.fee) : '', !x.rule && it.notes && it.notes[x.orig] || '', it.memo, '한장달력 ' + id].filter(Boolean).join('\n') };
      e.link = gcalLink(e); return e;
    });
    return p;
  }
  function gcalLink(e) {
    var f = function (d, t) { return d.replace(/-/g, '') + (t ? 'T' + t.replace(':', '') + '00' : ''); };
    var q = { action: 'TEMPLATE', text: e.title, dates: f(e.date, e.time) + '/' + f(e.endDate, e.endTime), ctz: 'Asia/Seoul', details: e.note, location: e.place, recur: e.rrule };
    return 'https://calendar.google.com/calendar/render?' + Object.keys(q).filter(function (k) { return q[k]; }).map(function (k) { return k + '=' + encodeURIComponent(q[k]); }).join('&');
  }
  function hash(s) { var x = 2166136261, i; for (i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619); x ^= x >>> 15; x = Math.imul(x, 2246822519); return (x >>> 13) >>> 0; }
  /* 구글에 보낸 것의 기록(box). 보낼 때의 날짜와 시간, 되풀이를 그대로 남겨 두어야 구글에 무엇이 남았는지 말할 수 있다.
     {s 내용, k 갈래, d 첫날, t 시간, r 되풀이, b 되풀이의 기준 날, u 마지막 날, x 지우라고 알린 날(2면 지웠다고 한 날), z 통째로 지우라고 알림, o 그 전에 보낸 것들}. 예전 판은 글자 하나만 남겼다 */
  function gMark(it, e) {
    var u = /UNTIL=(\d{4})(\d\d)(\d\d)/.exec(e.rrule);
    return { s: hash([e.title, e.time, e.guess ? '' : e.endTime, e.place, e.note].join('|')), k: e.sort === 'trial' ? 'trial' : it.kind, d: e.date, t: e.time || null, r: e.rrule ? it.repeat : '', b: it.date, u: u ? u.slice(1).join('-') : null, x: {}, o: [] };
  }
  function gDays(m, now) { // 보낸 것이 구글에 나오는 날들
    if (!m.r) return m.d >= now ? [m.d] : [];
    return occ({ kind: m.k, date: m.b, repeat: m.r, until: m.u, cancelled: m.u ? addDays(m.u, 1) : null, skips: [], moves: {} }, m.d > now ? m.d : now, addDays(now, 800)).map(function (o) { return o.date; });
  }
  function gOld(it, e) { return String(hash([e.title, e.sort === 'series' ? it.date : e.date, e.time, it.end, e.rrule, e.place, e.note].join('|'))); }
  /* 지금 달력과 구글에 보낸 것을 견준다. rows: 줄마다 new·same·stale, cut: 되풀이에서 그날만 지울 것, del: 통째로 지울 것 */
  function gcalCheck(it, p, now, box) {
    var R = { rows: {}, cut: [], del: [] }, ids = {}, off = function (d) { return it.kind === 'meet' && it.repeat !== 'none' && (it.skips.indexOf(d) >= 0 || !!it.moves[d]); };
    function stale(id, m, past) { if (typeof m === 'string') R.del.push({ id: id, unsure: true }); else if (gDays(m, now).some(function (d) { return m.x[d] !== 2; })) R.del.push({ id: id, m: m, past: past }); else return false; return true; }
    p.events.forEach(function (e) {
      var was = box[e.id], m = gMark(it, e), have = gDays(m, now).filter(function (d) { return e.sort !== 'series' || p.gaps.indexOf(d) < 0; }), cut = [], st = 'new';
      ids[e.id] = 1;
      if (typeof was === 'string') {
        st = was === gOld(it, e) ? 'same' : 'stale';
        if (st === 'stale') stale(e.id, was);
        else if (e.sort === 'series') it.skips.concat(Object.keys(it.moves || {})).filter(function (d, i, q) { return q.indexOf(d) === i && d >= now && isOrig(it, d) && !(it.until && d > it.until); }).sort().forEach(function (d) { cut.push({ id: e.id, d: d, t: e.time, unsure: true }); });
      } else if (was) {
        var all = gDays(was, now), left = all.filter(function (d) { return !was.x[d]; }), more = all.filter(function (d) { return have.indexOf(d) < 0; });
        if (!was.z && was.s === m.s && have.every(function (d) { return left.indexOf(d) >= 0; }) && more.every(off)) { st = 'same'; more.forEach(function (d) { if (was.x[d] !== 2) cut.push({ id: e.id, d: d, t: was.t }); }); }
        else st = stale(e.id, was) ? 'stale' : 'new';
        was.o.forEach(function (o) { stale(e.id, o, st === 'same'); });
      }
      if (st !== 'same' && e.sort === 'series' && it.kind === 'meet') p.gaps.forEach(function (d) { cut.push({ id: e.id, d: d, t: e.time, yet: true }); });
      R.rows[e.id] = st; R.cut = R.cut.concat(cut);
    });
    Object.keys(box).forEach(function (k) { // 보냈는데 이제 달력에는 없는 것
      if (ids[k] || !(k === it.id || k.indexOf(it.id + '-') === 0 && /^-(\d{4}-\d\d-\d\d|new|trial)$/.test(k.slice(it.id.length)))) return;
      stale(k, box[k]); (box[k].o || []).forEach(function (o) { stale(k, o); });
    });
    return R;
  }
  function gcalSent(it, e, now, box) { // 하나를 보냈다고 적는다
    var was = box[e.id], st = gcalCheck(it, gcalPlan(it, now), now, box).rows[e.id];
    if (was && st === 'same') return;
    var m = gMark(it, e);
    if (was) { m.o = (was.o || []).concat(st === 'stale' ? [was] : []); delete was.o; }
    box[e.id] = m;
  }
  function gcalTold(it, now, box, done) { // 지우라고 알렸거나(1), 지웠다고 했다(2)
    var p = gcalPlan(it, now), c = gcalCheck(it, p, now, box);
    c.cut.forEach(function (x) { var m = box[x.id]; if (x.yet) return; if (typeof m !== 'string') m.x[x.d] = done ? 2 : m.x[x.d] || 1; else if (done) box[x.id] = gMark(it, p.events.filter(function (e) { return e.id === x.id; })[0]); });
    if (!done) c.del.forEach(function (x) { if (x.m) x.m.z = 1; }); // 되돌려도 구글에서는 이미 지웠을 수 있다
    else c.del.forEach(function (x) { if (c.rows[x.id] === 'same') box[x.id].o = []; else delete box[x.id]; });
  }
  function gName(m, past) { // 구글에서 지울 것을 부르는 말
    var q = parts(m.d), d = q[1] + '월 ' + q[2] + '일', w = m.k === 'sub' ? '결제' : '모임';
    if (m.k === 'trial') w = '무료 체험 끝나는 날';
    return (m.r ? d + '부터 ' + repeatText({ kind: m.k, repeat: m.r, date: m.b }) : d) + (m.t ? ' ' + korT(m.t) : '') + ' ' + w + (w === '결제' ? past ? '가' : '는' : past ? '이' : '은') + (past ? ' 아직 남아 있으면' : '') + (m.r ? ' 모두' : '');
  }
  /* 구글 주소로는 담을 수 없는 것과 구글에서 지울 것. 화면에 그대로 적는다 */
  function gcalTell(it, plan, now, box) {
    var L = [], list = function (a) { return a.map(function (d) { var q = parts(d); return q[1] + '월 ' + q[2] + '일'; }).join(', '); }, few = function (a) { return list(a.slice(0, 4)) + (a.length > 4 ? ' 등 ' + a.length + '번' : ''); };
    var c = gcalCheck(it, plan, now, box || {}), cut = c.cut;
    if (cut.length) {
      var ds = cut.map(function (x) { return x.d; }), t = cut[0].t ? ' ' + korT(cut[0].t) : '', twin = plan.events.some(function (e) { return e.sort !== 'series' && e.time === cut[0].t && ds.indexOf(e.date) >= 0; });
      L.push((cut[0].unsure ? '구글에 ' + list(ds) + t + ' 모임이 남아 있으면 ' : (cut[0].yet ? '보내면 ' : '') + '구글에는 ' + list(ds) + t + ' 모임도 그대로 나와요. ' + (cut[0].yet ? '보낸 뒤 ' : '') + '구글에서 ') + (ds.length > 1 ? '그 날짜의' : '그날') + t + ' 것만 지워 주세요.' + (twin ? ' 바뀐 내용으로 따로 보낸 것은 그대로 두세요.' : ''));
    }
    c.del.forEach(function (x) { L.push(x.unsure ? '전에 구글에 보낸 ' + (/-\d\d$/.test(x.id) ? '“' + few([x.id.slice(-10)]) + '에서 바뀐 모임”이' : '것이') + ' 남아 있으면 지워 주세요.' : '고치기 전에 구글에 보낸 ' + gName(x.m, x.past) + ' 지워 주세요.' + (x.past ? ' 다시 보낸 것은 그대로 두세요.' : '')); });
    if (plan.free.length) L.push(few(plan.free) + '은 무료 체험 중이라 보내지 않아요.');
    var memo = it.kind === 'meet' && it.repeat !== 'none' ? Object.keys(it.notes).filter(function (d) { return d >= now && isOrig(it, d) && it.skips.indexOf(d) < 0 && !it.moves[d] && !(it.until && d > it.until); }).sort() : [];
    if (memo.length) L.push(few(memo) + '에 적은 이번 모임 메모는 구글로 가지 않아요.');
    if (plan.events.some(function (e) { return e.guess; })) L.push('끝나는 시간을 몰라서 2시간짜리로 보내요. 구글에서 고칠 수 있어요.');
    return L;
  }
  function ics(items, stampDate) {
    var d = stampDate || new Date(), stamp = d.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//hanjang-calendar//KO', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:한장달력',
      'BEGIN:VTIMEZONE', 'TZID:Asia/Seoul', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0900', 'TZOFFSETTO:+0900', 'TZNAME:KST', 'END:STANDARD', 'END:VTIMEZONE'];
    function when(name, dd, t) { var y = dd.replace(/-/g, ''); return t ? name + ';TZID=Asia/Seoul:' + y + 'T' + t.replace(':', '') + '00' : name + ';VALUE=DATE:' + y; }
    items.forEach(function (it) {
      var first = Object.keys(it.moves || {}).reduce(function (m, k) { return it.moves[k].date < m ? it.moves[k].date : m; }, it.trialEnds && it.trialEnds < it.date ? it.trialEnds : it.date), p = sendPlan(it, first); // 지난 것까지 모두 담는다
      p.events.forEach(function (e) {
        var title = sendTitle(it, e), note = (it.kind === 'meet' ? [it.prep, !e.rule && it.notes[e.orig] || '', it.memo] : [it.memo]).filter(Boolean).join('\n');
        L.push('BEGIN:VEVENT', 'UID:' + it.id + e.key + '@hanjang-calendar', 'DTSTAMP:' + stamp, when('DTSTART', e.date, e.time));
        if (e.time) L.push(e.end ? when('DTEND', e.date, e.end) : 'DURATION:PT2H');
        if (e.rule) { L.push(e.rule); p.gaps.forEach(function (g) { L.push(when('EXDATE', g, e.time)); }); }
        L.push('SUMMARY:' + icsEsc(title));
        if (e.place) L.push('LOCATION:' + icsEsc(e.place));
        if (note) L.push('DESCRIPTION:' + icsEsc(note));
        L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc(title), 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT');
      });
    });
    L.push('END:VCALENDAR');
    return L.map(icsFold).join('\r\n') + '\r\n';
  }

  // ───────────────────────── 주소에 담아 옮기기
  /* 자료를 줄여서 주소 뒤(#)에 붙인다. # 뒤는 서버로 가지 않는다. */
  function slim(doc) {
    var d = { v: 1, items: doc.items.map(function (it) {
      var o = {}, base = tidy({ kind: it.kind, title: 'x', date: '2000-01-01', amount: 0 });
      Object.keys(it).forEach(function (k) { if (JSON.stringify(it[k]) !== JSON.stringify(base[k]) || k === 'kind' || k === 'title' || k === 'date' || k === 'amount') o[k] = it[k]; });
      return o;
    }) };
    if (doc.usdKrw) d.usdKrw = doc.usdKrw;
    if (doc.wish && doc.wish.length) d.wish = doc.wish;
    if (doc.people && Object.keys(doc.people).length) d.people = doc.people;
    return d;
  }
  function b64url(bytes) { var s = '', i; for (i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64url(s) { s = atob(s.replace(/-/g, '+').replace(/_/g, '/')); var b = new Uint8Array(s.length), i; for (i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }
  function pipe(bytes, stream) { return new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
  function pack(obj) {
    var raw = new TextEncoder().encode(JSON.stringify(obj));
    if (typeof CompressionStream === 'undefined') return Promise.resolve('0.' + b64url(raw));
    return pipe(raw, new CompressionStream('deflate-raw')).then(function (z) { return '1.' + b64url(z); }, function () { return '0.' + b64url(raw); });
  }
  function unpack(s) {
    var m = /^([01])\.([A-Za-z0-9_-]+)$/.exec(s || '');
    if (!m || m[2].length > 400000) return Promise.reject(new Error('bad'));
    var bytes; try { bytes = unb64url(m[2]); } catch (e) { return Promise.reject(e); }
    var p = m[1] === '1' ? (typeof DecompressionStream === 'undefined' ? Promise.reject(new Error('old')) : pipe(bytes, new DecompressionStream('deflate-raw'))) : Promise.resolve(bytes);
    return p.then(function (b) { if (b.length > 2e6) throw new Error('big'); return JSON.parse(new TextDecoder().decode(b)); });
  }

  // ───────────────────────── QR 그림 (글자 → 점 배열). 오류 정정 L, 바이트 방식.
  // 표와 셈식은 Project Nayuki의 QR Code generator(MIT)와 같다. licenses/QR-Code-generator-MIT.txt
  var QR_EC = [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30];
  var QR_BLOCKS = [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25];
  function qrRaw(v) { var r = (16 * v + 128) * v + 64; if (v >= 2) { var n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; }
  function qrDataBytes(v) { return Math.floor(qrRaw(v) / 8) - QR_EC[v - 1] * QR_BLOCKS[v - 1]; }
  function qr(text, maxV) {
    var data = Array.from(new TextEncoder().encode(text)), v, i, j;
    for (v = 1; v <= (maxV || 40); v++) if (data.length + (v < 10 ? 2 : 3) <= qrDataBytes(v)) break;
    if (v > (maxV || 40)) return null;
    var cap = qrDataBytes(v), bits = [];
    function put(val, n) { for (var k = n - 1; k >= 0; k--) bits.push((val >>> k) & 1); }
    put(4, 4); put(data.length, v < 10 ? 8 : 16); data.forEach(function (b) { put(b, 8); });
    put(0, Math.min(4, cap * 8 - bits.length)); while (bits.length % 8) bits.push(0);
    var cw = []; for (i = 0; i < bits.length; i += 8) { var b = 0; for (j = 0; j < 8; j++) b = (b << 1) | bits[i + j]; cw.push(b); }
    for (i = 0; cw.length < cap; i++) cw.push(i % 2 ? 0x11 : 0xEC);
    // 리드 솔로몬
    var EXP = [], LOG = [], x = 1; for (i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11D; }
    function mul(a, b2) { return a && b2 ? EXP[(LOG[a] + LOG[b2]) % 255] : 0; }
    var ecLen = QR_EC[v - 1], gen = [1]; for (i = 0; i < ecLen; i++) { var g2 = []; for (j = 0; j <= gen.length; j++) g2[j] = (j < gen.length ? mul(gen[j], EXP[i]) : 0) ^ (j > 0 ? gen[j - 1] : 0); gen = g2; }
    gen.reverse(); // 높은 차수부터
    function rs(block) { var rem = new Array(ecLen).fill(0); block.forEach(function (d) { var f = d ^ rem.shift(); rem.push(0); for (var k = 0; k < ecLen; k++) rem[k] ^= mul(gen[k + 1], f); }); return rem; }
    var nb = QR_BLOCKS[v - 1], total = Math.floor(qrRaw(v) / 8), shortLen = Math.floor(total / nb) - ecLen, nShort = nb - total % nb, blocks = [], ecs = [], pos = 0;
    for (i = 0; i < nb; i++) { var len = shortLen + (i < nShort ? 0 : 1), blk = cw.slice(pos, pos + len); pos += len; blocks.push(blk); ecs.push(rs(blk)); }
    var seq = [];
    for (i = 0; i <= shortLen; i++) blocks.forEach(function (bk) { if (i < bk.length) seq.push(bk[i]); });
    for (i = 0; i < ecLen; i++) ecs.forEach(function (e) { seq.push(e[i]); });
    // 판 그리기
    var n = v * 4 + 17, M = [], F = [];
    for (i = 0; i < n; i++) { M.push(new Array(n).fill(0)); F.push(new Array(n).fill(0)); }
    function set(r, c, val) { if (r >= 0 && r < n && c >= 0 && c < n) { M[r][c] = val ? 1 : 0; F[r][c] = 1; } }
    function finder(r, c) { for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) { var d2 = Math.max(Math.abs(dx), Math.abs(dy)); set(r + dy, c + dx, d2 !== 2 && d2 !== 4); } }
    finder(3, 3); finder(3, n - 4); finder(n - 4, 3);
    for (i = 0; i < n; i++) { if (!F[6][i]) set(6, i, i % 2 === 0); if (!F[i][6]) set(i, 6, i % 2 === 0); }
    var al = [];
    if (v >= 2) { var na = Math.floor(v / 7) + 2, step = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (na * 2 - 2)) * 2; for (i = 0, x = n - 7; i < na - 1; i++, x -= step) al.unshift(x); al.unshift(6); }
    al.forEach(function (r, ri) { al.forEach(function (c, ci) { if ((ri === 0 && ci === 0) || (ri === 0 && ci === al.length - 1) || (ri === al.length - 1 && ci === 0)) return; for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) set(r + dy, c + dx, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }); });
    function format(mask) {
      var d5 = (1 << 3) | mask, rem = d5; for (var k = 0; k < 10; k++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      var f = ((d5 << 10) | rem) ^ 0x5412, bit = function (k2) { return (f >>> k2) & 1; };
      for (k = 0; k <= 5; k++) set(k, 8, bit(k)); set(7, 8, bit(6)); set(8, 8, bit(7)); set(8, 7, bit(8)); for (k = 9; k < 15; k++) set(8, 14 - k, bit(k));
      for (k = 0; k < 8; k++) set(8, n - 1 - k, bit(k)); for (k = 8; k < 15; k++) set(n - 15 + k, 8, bit(k)); set(n - 8, 8, 1);
    }
    format(0);
    if (v >= 7) { var rem = v; for (i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25); var vb = (v << 12) | rem; for (i = 0; i < 18; i++) { var bt = (vb >>> i) & 1, a = n - 11 + i % 3, b3 = Math.floor(i / 3); set(a, b3, bt); set(b3, a, bt); } }
    var bi = 0, total8 = seq.length * 8;
    for (var right = n - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (var vert = 0; vert < n; vert++) for (j = 0; j < 2; j++) { var cx = right - j, up = ((right + 1) & 2) === 0, cy = up ? n - 1 - vert : vert; if (!F[cy][cx] && bi < total8) { M[cy][cx] = (seq[bi >>> 3] >>> (7 - (bi & 7))) & 1; bi++; } } }
    var MASKS = [function (r, c) { return (r + c) % 2 === 0; }, function (r) { return r % 2 === 0; }, function (r, c) { return c % 3 === 0; }, function (r, c) { return (r + c) % 3 === 0; }, function (r, c) { return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0; }, function (r, c) { return (r * c) % 2 + (r * c) % 3 === 0; }, function (r, c) { return ((r * c) % 2 + (r * c) % 3) % 2 === 0; }, function (r, c) { return ((r + c) % 2 + (r * c) % 3) % 2 === 0; }];
    function apply(mk) { for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (!F[r][c] && MASKS[mk](r, c)) M[r][c] ^= 1; }
    function penalty() {
      var p = 0, r, c, run, dark = 0;
      for (r = 0; r < n; r++) { for (c = 1, run = 1; c < n; c++) { if (M[r][c] === M[r][c - 1]) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
      for (c = 0; c < n; c++) { for (r = 1, run = 1; r < n; r++) { if (M[r][c] === M[r - 1][c]) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
      for (r = 0; r < n - 1; r++) for (c = 0; c < n - 1; c++) { var q = M[r][c]; if (q === M[r][c + 1] && q === M[r + 1][c] && q === M[r + 1][c + 1]) p += 3; }
      for (r = 0; r < n; r++) for (c = 0; c < n; c++) dark += M[r][c];
      return p + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
    }
    var best = 0, bestP = Infinity;
    for (i = 0; i < 8; i++) { apply(i); format(i); var pp = penalty(); if (pp < bestP) { bestP = pp; best = i; } apply(i); }
    apply(best); format(best);
    return M;
  }

  /* Claude가 만들어 준 주소. 누르면 바로 넣기 화면이 열린다.
     한 건은 칸을 ~로, 여러 건은 ;로 나눈다. 빈칸은 _로 적는다.
     meet~이름~2027-01-09~15:00~장소~monthlyNth   sub~이름~2027-01-05~17000~monthly */
  function readLink(s) {
    try { s = decodeURIComponent(String(s).replace(/%(?![0-9A-Fa-f]{2})/g, '%25')); } catch (e) { return null; }
    var bad = 0, items = [];
    s.split(';').slice(0, 40).forEach(function (one) {
      if (!one.trim()) return;
      var f = one.split('~').map(function (x) { return x.replace(/_/g, ' ').trim(); }), o = null;
      if (f[0] === 'meet') o = { kind: 'meet', title: f[1], type: typeOf(f[1] || ''), date: f[2], time: /^\d{4}$/.test(f[3] || '') ? f[3].slice(0, 2) + ':' + f[3].slice(2) : f[3] || null, place: f[4] || '', repeat: f[5] || 'none' };
      else if (f[0] === 'sub' && /^\d+(\.\d+)?(USD)?$/.test(f[3] || '')) o = { kind: 'sub', title: f[1], date: f[2], amount: parseFloat(f[3]), currency: /USD$/.test(f[3]) ? 'USD' : 'KRW', repeat: f[4] || 'monthly' };
      if (o && (o.kind === 'meet' && (MEET_REPEATS.indexOf(o.repeat) < 0 || o.time && !validTime(o.time)) || o.kind === 'sub' && SUB_REPEATS.indexOf(o.repeat) < 0)) o = null; // 모르는 말이면 짐작해 넣지 않는다
      o = o && tidy(o); if (o) { o.id = 'l' + hash([o.kind, o.title, o.date, o.time || ''].join('|')).toString(36); items.push(o); } else bad++;
    });
    return items.length ? { doc: { v: 1, items: items }, bad: bad } : null;
  }

  return {
    readLink: readLink, passes: passes, passUse: passUse, attended: attended, yearBook: yearBook,
    DOW: DOW, pad2: pad2, iso: iso, parts: parts, addDays: addDays, diffDays: diffDays, dow: dow, dim: dim, ym: ym, shiftYM: shiftYM, today: today, validDate: validDate, validTime: validTime, nthOf: nthOf, lastOf: lastOf,
    tidy: tidy, readDoc: readDoc, mergeItems: mergeItems, clone: clone, uid: uid, isObj: isObj, cleanNames: cleanNames,
    occ: occ, range: range, month: month, nextOf: nextOf, isOrig: isOrig, sortOcc: sortOcc,
    won: won, usd: usd, money: money, monthMoney: monthMoney, yearCost: yearCost,
    people: people, whoAt: whoAt, unused: unused, active: active, recap: recap, things: things,
    parseAll: parseAll, weakOf: weakOf, parse: parse, askText: askText, evidence: evidence, answerNotes: answerNotes, splitNotices: splitNotices, parseWon: parseWon, typeOf: typeOf,
    korT: korT, ro: ro, korD: korD, dayWord: dayWord, sinceWord: sinceWord, monthsWord: monthsWord, whenText: whenText, repeatText: repeatText, monthText: monthText, hasBatchim: hasBatchim,
    jsonish: jsonish, hard: hard, gcalPlan: gcalPlan, gcalTell: gcalTell, gcalCheck: gcalCheck, gcalSent: gcalSent, gcalTold: gcalTold, hash: hash, priceOn: priceOn, endAt: endAt, ics: ics, slim: slim, pack: pack, unpack: unpack, qr: qr, qrDataBytes: qrDataBytes, qrRaw: qrRaw
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Core;
