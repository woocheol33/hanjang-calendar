#!/usr/bin/env python3
"""한장달력: 구독과 모임을 한 장에 모아 보는 플래너. 인터넷을 쓰지 않는다.

쓰는 법 (자료 파일 기본값: ./한장달력.json)
  calendar_tool.py add --json '[...]'    하나 또는 여럿을 더하거나 고친다(id가 같으면 고침)
  calendar_tool.py add     < 파일.json    파일이나 입력으로 넘겨도 된다
  calendar_tool.py remove  ID [ID ...]
  calendar_tool.py list    [--달 2026-12]  그 달 모임과 나갈 돈
  calendar_tool.py google  [ID ...]        구글 캘린더에 넣을 내용(되풀이 규칙과 눌러서 넣는 주소)
  calendar_tool.py people                 사람마다 마지막으로 본 날과 다음 약속, 요즘 못 본 사람
  calendar_tool.py cut                    안 쓰는 구독과 1년에 나가는 돈
  calendar_tool.py year    [--해 2026]     한 해 동안 다녀온 횟수, 남긴 한 줄, 해 보고 싶은 것
  calendar_tool.py html    [--out 한장달력.html]
  calendar_tool.py ics     [--out 한장달력.ics]
  calendar_tool.py import  < 내보낸파일.json    화면에서 바꾼 내용을 합친다
공통: --data 파일, --rate 원(1달러가 몇 원인지), --오늘 2026-12-24(시험할 때)
"""
import calendar
import datetime as dt
import hashlib
import json
import os
import pathlib
import re
import sys
import tempfile
import urllib.parse

HERE = pathlib.Path(__file__).resolve().parent
TEMPLATE = HERE.parent / "assets" / "index.html"
SEED = re.compile(r'(<script type="application/json" id="seed">)(.*?)(</script>)', re.S)
MEET = {"type": "etc", "time": None, "end": None, "place": "", "repeat": "none", "until": None, "prep": "", "prepDue": None,
        "fee": None, "memo": "", "with": [], "host": False, "skips": [], "moves": {}, "went": {}, "came": {}, "notes": {}, "got": {}}
SUB = {"currency": "KRW", "repeat": "monthly", "trialEnds": None, "cancelled": None, "used": {}, "memo": "", "color": None}
TYPES = {"book", "run", "study", "meal", "talk", "etc"}
MEET_REPEATS = ("none", "weekly", "biweekly", "monthlyDate", "monthlyNth", "monthlyLast")
WEEK = "월화수목금토일"
TIME = re.compile(r"([01]\d|2[0-3]):[0-5]\d")


class Bad(Exception):
    pass


def day(value, name, empty=False):
    if value in (None, "") and empty:
        return None
    try:
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
            raise ValueError
        return dt.date.fromisoformat(value).isoformat()
    except (TypeError, ValueError):
        raise Bad(f"{name}은 2026-12-26처럼 적어 주세요. 받은 값: {value!r}")


def number(value, name, empty=False):
    if value is None and empty:
        return None
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not 0 <= value < 1e12:
        raise Bad(f"{name}은 0보다 큰 숫자로 적어 주세요. 받은 값: {value!r}")
    return value


def names(value, name):
    if value in (None, ""):
        return []
    if isinstance(value, str):
        value = [value]
    if not isinstance(value, list) or not all(isinstance(x, str) for x in value):
        raise Bad(f'{name}은 ["지수","민호"]처럼 이름 목록으로 적어 주세요.')
    out = []
    for x in value:
        x = " ".join(x.split())[:20]
        if x and x not in out:
            out.append(x)
    return out


def tidy(raw):
    if not isinstance(raw, dict):
        raise Bad("하나하나는 { } 모양이어야 합니다.")
    kind = raw.get("kind")
    if kind not in ("meet", "sub"):
        raise Bad('kind는 약속이면 "meet", 구독이면 "sub"입니다.')
    title = raw.get("title")
    if not isinstance(title, str) or not title.strip():
        raise Bad("title(이름)이 비어 있습니다.")
    base = MEET if kind == "meet" else SUB
    item = {**json.loads(json.dumps(base)), **raw, "title": title.strip()}
    item["date"] = day(item.get("date"), "date")
    if kind == "meet":
        if item["type"] not in TYPES:
            raise Bad(f"type은 {', '.join(sorted(TYPES))} 중 하나입니다.")
        for key in ("time", "end"):
            if item[key] is not None and not TIME.fullmatch(str(item[key])):
                raise Bad(f"{key}은 15:00처럼 적어 주세요. 모르면 null로 둡니다.")
        if item["repeat"] not in MEET_REPEATS:
            raise Bad("약속의 repeat은 " + ", ".join(MEET_REPEATS) + " 중 하나입니다.")
        item["until"] = day(item["until"], "until", True)
        item["prepDue"] = day(item["prepDue"], "prepDue", True)
        item["fee"] = number(item["fee"], "fee", True)
        if item.get("feeBy") not in (None, "month"):
            raise Bad("feeBy는 month(한 달에 한 번)만 적습니다. 갈 때마다 내면 뺍니다.")
        if not item["fee"] or not item.get("feeBy"):
            item.pop("feeBy", None)
        ps = item.pop("pass", None)  # 멤버십: 한 번에 내고 정한 날까지 다닌다
        if ps is not None:
            if not isinstance(ps, dict):
                raise Bad('pass는 {"amount": 240000, "from": "2027-01-09", "until": "2027-04-30"}처럼 적어 주세요.')
            ps = {"amount": number(ps.get("amount"), "pass의 amount"), "from": day(ps.get("from"), "pass의 from"), "until": day(ps.get("until"), "pass의 until")}
            if ps["until"] < ps["from"]:
                raise Bad("pass의 until이 from보다 빠릅니다.")
            if ps["amount"]:
                item["pass"] = ps
        item["got"] = {day(k, "got의 날짜"): str(v).strip()[:300] for k, v in (item.get("got") or {}).items() if str(v).strip()}
        item["with"] = names(item.get("with"), "with")
        item["host"] = item.get("host") is True
        item["came"] = {day(k, "came의 날짜"): names(v, "came") for k, v in (item.get("came") or {}).items()}
    else:
        item["amount"] = number(item.get("amount"), "amount")
        if item["currency"] not in ("KRW", "USD"):
            raise Bad("currency는 KRW나 USD입니다.")
        if item["repeat"] not in ("monthly", "yearly"):
            raise Bad("구독의 repeat은 monthly나 yearly입니다.")
        item["trialEnds"] = day(item["trialEnds"], "trialEnds", True)
        item["cancelled"] = day(item["cancelled"], "cancelled", True)
        up = item.pop("raise", None)
        if up is not None:
            if not isinstance(up, dict):
                raise Bad('raise는 {"from": "2027-02-01", "was": 13500}처럼 적어 주세요.')
            up = {"from": day(up.get("from"), "raise의 from"), "was": number(up.get("was"), "raise의 was")}
            if up["was"] != item["amount"]:
                item["raise"] = up
    if not item.get("id"):
        key = f"{kind}|{item['title']}|{item['date']}|{item.get('time')}"
        item["id"] = ("m" if kind == "meet" else "s") + hashlib.sha1(key.encode()).hexdigest()[:10]
    item["id"] = str(item["id"])
    return item


def load(path):
    if not path.exists():
        return {"v": 1, "rev": "", "usdKrw": None, "items": []}
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict) or data.get("v") != 1 or not isinstance(data.get("items"), list):
        raise Bad(f"{path}는 한장달력 자료가 아닙니다. 덮어쓰지 않았습니다.")
    return data


def write(path, text):
    """쓰다가 멈춰도 원래 파일이 남게, 옆에 다 쓴 뒤 바꿔 넣는다."""
    path = pathlib.Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, name = tempfile.mkstemp(dir=path.parent, prefix=".hanjang-")
    with os.fdopen(fd, "w", encoding="utf-8", newline="") as f:
        f.write(text)
    os.chmod(name, 0o600)
    os.replace(name, path)


def save(path, data):
    data["rev"] = hashlib.sha1(json.dumps([data.get("usdKrw"), data["items"]], sort_keys=True).encode()).hexdigest()[:12]
    write(path, json.dumps(data, ensure_ascii=False, indent=1) + "\n")


# ── 언제 있는가 (화면의 셈과 똑같아야 한다. tests/test_same_dates.mjs가 견준다)
def nth(year, month, weekday, n):
    first = dt.date(year, month, 1)
    d = 1 + (weekday - first.weekday()) % 7 + (n - 1) * 7
    return dt.date(year, month, d) if d <= calendar.monthrange(year, month)[1] else None


def last_weekday(year, month, weekday):
    n = calendar.monthrange(year, month)[1]
    d = dt.date(year, month, n)
    return d - dt.timedelta(days=(d.weekday() - weekday) % 7)


def rule_day(item, year, month):
    """그 달에 되풀이 규칙으로 생기는 날들(쉬기, 옮기기, 끝나는 날을 보기 전)."""
    start = dt.date.fromisoformat(item["date"])
    last = calendar.monthrange(year, month)[1]
    rep, out = item["repeat"], []
    if rep == "none":
        out = [start] if (start.year, start.month) == (year, month) else []
    elif rep in ("weekly", "biweekly"):
        step = 7 if rep == "weekly" else 14
        d = dt.date(year, month, 1)
        gap = (d - start).days
        d = start if gap <= 0 else start + dt.timedelta(days=-(-gap // step) * step)
        while (d.year, d.month) == (year, month):
            out.append(d)
            d += dt.timedelta(days=step)
    elif rep == "monthlyDate":
        out = [dt.date(year, month, start.day)] if start.day <= last else []
    elif rep == "monthlyNth":
        d = nth(year, month, start.weekday(), (start.day - 1) // 7 + 1)
        out = [d] if d else []
    elif rep == "monthlyLast":
        out = [last_weekday(year, month, start.weekday())]
    elif rep == "monthly":
        out = [dt.date(year, month, min(start.day, last))]
    elif rep == "yearly":
        out = [dt.date(year, month, min(start.day, last))] if month == start.month else []
    return [d for d in out if d >= start]


def is_rule_day(item, iso):
    try:
        d = dt.date.fromisoformat(iso)
    except ValueError:
        return False
    return d in rule_day(item, d.year, d.month)


def in_month(item, year, month):
    """그 달에 실제로 있는 날짜들. [(날짜, 시간)]  구독은 결제일(무료 체험 중인 날도 들어 있다)."""
    days = [d.isoformat() for d in rule_day(item, year, month)]
    if item["kind"] == "sub":
        end = item.get("cancelled")
        return sorted((d, None) for d in days if not (end and d >= end))
    until, skips, moves = item.get("until"), item.get("skips") or [], item.get("moves") or {}
    out = [(d, item.get("time")) for d in days if not (until and d > until) and d not in skips and d not in moves]
    prefix = f"{year:04d}-{month:02d}"
    for old, m in moves.items():
        if str(m.get("date", "")).startswith(prefix) and old not in skips and not (until and old > until) and is_rule_day(item, old):
            out.append((m["date"], m.get("time") or item.get("time")))
    return sorted(out, key=lambda x: (x[0], x[1] or "99"))


def happened(item, today, back=1500, ahead=400):
    """[(실제 날짜, 원래 날짜)] 지난 것과 다가올 것 모두."""
    out, start = [], dt.date.fromisoformat(item["date"])
    a, b = today - dt.timedelta(days=back), today + dt.timedelta(days=ahead)
    until, skips, moves = item.get("until"), item.get("skips") or [], item.get("moves") or {}
    y, m = max(a, start).year, max(a, start).month
    while (y, m) <= (b.year, b.month):
        for d in rule_day(item, y, m):
            o = d.isoformat()
            if (until and o > until) or o in skips:
                continue
            real = moves[o]["date"] if o in moves else o
            if a.isoformat() <= real <= b.isoformat():
                out.append((real, o))
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    return sorted(out)


def money(n, cur):
    return f"${n:,.2f}".replace(".00", "") if cur == "USD" else f"{n:,.0f}원"


def listing(data, year, month):
    rows, total, meets, paid = [], {"KRW": 0, "USD": 0}, 0, set()
    for it in data["items"]:
        for d, t in in_month(it, year, month):
            w = WEEK[dt.date.fromisoformat(d).weekday()]
            if it["kind"] == "meet":
                meets += 1
                fee = it.get("fee") or 0
                key = (it["title"], fee) if it.get("feeBy") else None  # 월회비는 한 달에 한 번만 센다
                if key not in paid:
                    total["KRW"] += fee
                if key:
                    paid.add(key)
                who = f" · {', '.join(it['with'])}" if it.get("with") else ""
                rows.append((d, t or "", f"{d}({w}) {t or '시간 모름'} 약속 {it['title']}" + (f" · {it['place']}" if it["place"] else "") + who + (f" · {'월회비' if it.get('feeBy') else '회비'} {money(fee, 'KRW')}" if fee else "") + f"  [{it['id']}]"))
            else:
                free = it.get("trialEnds") and d <= it["trialEnds"]
                if not free:
                    total[it["currency"]] += price_on(it, d)
                rows.append((d, "", f"{d}({w}) 구독 {it['title']} {money(price_on(it, d), it['currency'])}" + (" (무료 체험 중)" if free else "") + f"  [{it['id']}]"))
    seen = set()
    for it in data["items"]:  # 멤버십은 낸 날에 한 번만 센다
        ps = it.get("pass")
        if it["kind"] == "meet" and ps and ps["from"][:7] == f"{year}-{month:02d}" and (it["title"], *ps.values()) not in seen:
            seen.add((it["title"], *ps.values()))
            total["KRW"] += ps["amount"]
            rows.append((ps["from"], "", f"{ps['from']} 멤버십 {it['title']} {money(ps['amount'], 'KRW')} ({ps['until']}까지)  [{it['id']}]"))
    pay = money(total["KRW"], "KRW")
    if total["USD"]:
        rate = data.get("usdKrw")
        pay = money(total["KRW"] + total["USD"] * rate, "KRW") + f" (1달러 {rate:g}원으로 셈)" if rate else pay + " + " + money(total["USD"], "USD")
    return "\n".join([f"{year}년 {month}월: 약속 {meets}번, 나갈 돈 {pay}"] + [r[2] for r in sorted(rows)])


# ── 사람: 마지막으로 본 날과 다음 약속
def people(data, today):
    """{이름: {"past": [날짜], "next": 날짜|None, "last": 날짜|None, "since": 일수|None, "usual": 일수|None, "overdue": bool}}"""
    by, now = {}, today.isoformat()
    for it in data["items"]:
        if it["kind"] != "meet":
            continue
        came = it.get("came") or {}
        if not it.get("with") and not came:
            continue
        for real, orig in happened(it, today):
            past = real < now
            if past and (it.get("went") or {}).get(orig) is False:
                continue
            for n in came.get(orig, it.get("with") or []):
                p = by.setdefault(n, {"past": [], "next": None})
                if past:
                    if real not in p["past"]:
                        p["past"].append(real)
                elif p["next"] is None or real < p["next"]:
                    p["next"] = real
    conf = data.get("people") or {}
    for n, p in by.items():
        p["past"].sort()
        p["last"] = p["past"][-1] if p["past"] else None
        p["since"] = (today - dt.date.fromisoformat(p["last"])).days if p["last"] else None
        gaps = sorted((dt.date.fromisoformat(b) - dt.date.fromisoformat(a)).days for a, b in zip(p["past"], p["past"][1:]))
        every = (conf.get(n) or {}).get("every")
        p["usual"] = every or (gaps[len(gaps) // 2] if len(gaps) >= 2 else None)  # 세 번은 만나야 평소 간격을 안다
        p["hide"] = (conf.get(n) or {}).get("hide") is True  # 목록에서 뺀 사람: 보이지도, 알리지도 않는다
        mute = (conf.get(n) or {}).get("mute") is True or p["hide"] or data.get("quiet") is True
        p["overdue"] = bool(not mute and not p["next"] and p["usual"] and p["since"] is not None and p["since"] >= max(21, int(p["usual"] * 1.5 + 0.5)))
    return dict(sorted(by.items()))


def people_text(data, today):
    rows, ps = [], people(data, today)
    ps = {n: p for n, p in ps.items() if not p.get("hide")}
    for n, p in ps.items():
        last = f"마지막 {p['last']}({p['since']}일 전)" if p["last"] else "아직 만난 기록 없음"
        nxt = f"다음 약속 {p['next']}" if p["next"] else "다음 약속 없음"
        usual = f", 평소 {p['usual']}일에 한 번" if p["usual"] else ""
        rows.append(f"{n}: {last}, {nxt}{usual}" + ("  ← 요즘 못 봤어요" if p["overdue"] else ""))
    if not rows:
        return "함께한 사람을 적은 약속이 아직 없습니다. 약속에 with를 넣으면 사람마다 마지막으로 본 날을 알 수 있습니다."
    late = [n for n, p in ps.items() if p["overdue"]]
    head = "요즘 못 본 사람: " + (", ".join(late) if late else "없음") + " (다음 약속이 없고 평소보다 한참 지난 사람만 알립니다)"
    return "\n".join([head] + rows)


# ── 구독: 쓰고 있는가
def unused(item):
    n = 0
    for k in sorted(item.get("used") or {}, reverse=True):
        if item["used"][k] is False:
            n += 1
        else:
            break
    return n


def cut_text(data, today):
    now, rows, total = today.isoformat(), [], {"KRW": 0, "USD": 0}
    for it in data["items"]:
        if it["kind"] != "sub" or (it.get("cancelled") and it["cancelled"] <= now):
            continue
        year = it["amount"] if it["repeat"] == "yearly" else it["amount"] * 12
        n = unused(it)
        mark = f"  ← {n}달째 안 썼어요" if n >= 2 else ("  (지난 답: 안 썼어요)" if n == 1 else "")
        if n >= 2:
            total[it["currency"]] += year
        rows.append((-n, f"{it['title']}: {money(it['amount'], it['currency'])} {'매년' if it['repeat'] == 'yearly' else '매달'}, 1년이면 {money(year, it['currency'])}{mark}  [{it['id']}]"))
    if not rows:
        return "적어 둔 구독이 없습니다."
    save_ = " + ".join(money(v, c) for c, v in total.items() if v)
    head = f"끊으면 1년에 {save_} 아낍니다." if save_ else "두 달 내리 안 쓴 구독은 없습니다. 썼는지는 달력 화면에서 한 번 눌러 답합니다."
    return "\n".join([head] + [r[1] for r in sorted(rows)])


def year_text(data, year, today):
    """한 해 돌아보기. 다녀왔다고 적은 것만 센다. 화면의 yearBook과 같은 셈이다."""
    now, count, lines = today.isoformat(), {}, []
    for it in data["items"]:
        if it["kind"] != "meet":
            continue
        for real, orig in happened(it, today):
            if real[:4] != str(year) or real > now:
                continue
            line = (it.get("got") or {}).get(orig)
            if (it.get("went") or {}).get(orig) is not True and orig not in (it.get("came") or {}) and not line:
                continue
            count[it["title"]] = count.get(it["title"], 0) + 1
            if line:
                lines.append((real, it["title"], line))
    out = [f"{year}년에 모임 {sum(count.values())}번 나갔습니다."] if count else [f"{year}년에 다녀왔다고 적은 모임이 없습니다. 달력 화면에서 지난 모임을 열어 '다녀왔어요'를 누르면 셉니다."]
    out += [f"  {t} {n}번" for t, n in sorted(count.items(), key=lambda x: (-x[1], x[0]))]
    if lines:
        out += ["남긴 한 줄"] + [f"  {d} {t}: {x}" for d, t, x in sorted(lines, reverse=True)]
    if data.get("wish"):
        out += ["해 보고 싶은 것"] + [f"  {w}" for w in data["wish"]]
    return "\n".join(out)


def esc(t):
    return str(t).replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\r", "").replace("\n", "\\n")


def fold(line):
    out, cur = [], b""
    for ch in line:
        b = ch.encode()
        if len(cur) + len(b) > (75 if not out else 74):
            out.append(cur)
            cur = b""
        cur += b
    out.append(cur)
    return "\r\n ".join(x.decode() for x in out)


def rrule(it):
    d0, rep = dt.date.fromisoformat(it["date"]), it["repeat"]
    by = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"][d0.weekday()]
    if rep == "weekly":
        r = "FREQ=WEEKLY"
    elif rep == "biweekly":
        r = "FREQ=WEEKLY;INTERVAL=2"
    elif rep == "monthlyDate":
        r = "FREQ=MONTHLY"
    elif rep == "monthlyNth":
        r = f"FREQ=MONTHLY;BYDAY={(d0.day - 1) // 7 + 1}{by}"
    elif rep == "monthlyLast":
        r = f"FREQ=MONTHLY;BYDAY=-1{by}"
    elif rep == "monthly":
        r = "FREQ=MONTHLY" + (";BYMONTHDAY=" + ",".join(map(str, range(28, d0.day + 1))) + ";BYSETPOS=-1" if d0.day > 28 else "")
    elif rep == "yearly":
        r = "FREQ=YEARLY" + (";BYMONTH=2;BYMONTHDAY=-1" if (d0.month, d0.day) == (2, 29) else "")
    else:
        r = ""
    return r


def price_on(it, iso):
    """그날 나가는 돈. 요금이 바뀌는 날(raise.from) 전에는 옛 금액이다."""
    up = it.get("raise")
    return up["was"] if up and iso < up["from"] else it["amount"]


def end_at(it, t):
    """그날만 시작이 바뀌었으면 끝나는 시간도 같은 길이만큼 옮긴다. 자정을 넘으면 None."""
    if not t or not it.get("end") or not it.get("time") or it["end"] <= it["time"]:
        return None
    m = lambda s: int(s[:2]) * 60 + int(s[3:])
    e = m(t) + m(it["end"]) - m(it["time"])
    return f"{e // 60:02d}:{e % 60:02d}" if e < 1440 else None


def plus(iso, n):
    return (dt.date.fromisoformat(iso) + dt.timedelta(days=n)).isoformat()


def send_plan(it, start):
    """하나를 캘린더에 넣을 일정들로 나눈다. src/core.js의 sendPlan과 같은 값이 나와야 한다."""
    meet, r, far, out, gaps, free = it["kind"] == "meet", rrule(it), plus(start, 800), [], [], []
    last = it.get("until") if meet else plus(it["cancelled"], -1) if it.get("cancelled") else None
    moves, skips = (it.get("moves") or {}) if meet else {}, (it.get("skips") or []) if meet else []

    def rules(a, b):
        y, m = map(int, max(a, it["date"])[:7].split("-"))
        while f"{y:04d}-{m:02d}" <= b[:7]:
            for d in rule_day(it, y, m):
                if a <= d.isoformat() <= b and not (last and d.isoformat() > last):
                    yield d.isoformat()
            y, m = (y + 1, 1) if m == 12 else (y, m + 1)

    def run(key, sort, days, end, amount=None):
        if not days:
            return
        d, fin, t = days[0], days[-1] if end else None, it.get("time") if meet else None
        rule = ("RRULE:" + r + (";UNTIL=" + fin.replace("-", "") + ("T145959Z" if t else "") if fin else "")) if r and fin != d else ""
        out.append({"key": key, "sort": sort, "date": d, "time": t, "end": end_at(it, t) if meet else None, "place": it.get("place") or "", "amount": amount, "orig": d, "rule": rule})

    if meet:
        reg = [d for d in rules(start, max(far, last or "")) if d not in skips and d not in moves]
        run("", "series" if r else "once", reg, bool(last))
        if reg and r:
            gaps = sorted(d for d in set(skips) | set(moves) if d > reg[0] and is_rule_day(it, d) and not (last and d > reg[-1]))
        there = [(m["date"], m.get("time") or it.get("time"), k, m.get("place") or it.get("place") or "") for k, m in moves.items() if m["date"] >= start and k not in skips and not (last and k > last) and is_rule_day(it, k)]
        for d, t, k, place in sorted(there, key=lambda x: (x[0], x[1] or "99")):
            out.append({"key": "-" + k if r else "", "sort": ("changed" if d == k else "moved") if r else "once", "date": d, "time": t, "end": end_at(it, t), "place": place, "orig": k, "rule": ""})
    else:
        up = (it.get("raise") or {}).get("from")
        pays = list(rules(start, max(plus(up, 800) if up and up > far else far, last or "")))
        free = [d for d in pays if it.get("trialEnds") and d <= it["trialEnds"]]
        paid = [d for d in pays if d not in free]
        if up:
            run("", "old", [d for d in paid if d < up], True, it["raise"]["was"])
        run("-new" if up else "", "series", [d for d in paid if not up or d >= up], bool(last), it["amount"])
        if it.get("trialEnds") and it["trialEnds"] >= start and not (it.get("cancelled") and it["trialEnds"] >= it["cancelled"]):
            out.append({"key": "-trial", "sort": "trial", "date": it["trialEnds"], "time": None, "end": None, "place": "", "orig": it["trialEnds"], "rule": ""})
    return out, gaps, free


def send_title(it, e):
    return it["title"] if it["kind"] == "meet" else f"{it['title']} 무료 체험 끝나는 날" if e["sort"] == "trial" else f"{it['title']} {money(e['amount'], it['currency'])} 결제"


def google_events(it, today):
    """구글 캘린더에 넣을 것들. 끝난 것은 빈 목록. src/core.js의 gcalPlan과 같은 값이 나와야 한다."""
    meet, out, now = it["kind"] == "meet", [], today.isoformat()
    events, gaps, free = send_plan(it, now)
    for x in events:
        d, t, te, de, uid = x["date"], x["time"], None, plus(x["date"], 1), it["id"] + x["key"]
        if t:
            h = int(t[:2]) + 2
            te, de = (x["end"], d) if x["end"] else (f"{h % 24:02d}{t[2:]}", de if h > 23 else d)
        note = [f"준비: {it['prep']}" if meet and it.get("prep") else "", f"{'월회비' if it.get('feeBy') else '회비'} {money(it['fee'], 'KRW')}" if meet and it.get("fee") else "", (it.get("notes") or {}).get(x["orig"]) if meet and not x["rule"] else "", it.get("memo"), f"한장달력 {uid}"]
        e = {"id": uid, "title": send_title(it, x), "date": d, "time": t, "endDate": de, "endTime": te, "rrule": x["rule"], "place": x["place"], "note": "\n".join(n for n in note if n)}
        f = lambda a, b: a.replace("-", "") + (f"T{b.replace(':', '')}00" if b else "")
        q = {"action": "TEMPLATE", "text": e["title"], "dates": f(d, t) + "/" + f(de, te), "ctz": "Asia/Seoul", "details": e["note"], "location": e["place"], "recur": e["rrule"]}
        e["link"] = "https://calendar.google.com/calendar/render?" + "&".join(f"{k}={urllib.parse.quote(v, safe=chr(126) + '!*()' + chr(39))}" for k, v in q.items() if v)
        if x["sort"] == "series" and gaps:
            e["skips"] = gaps  # 되풀이에서 빼야 하는 날. 주소에는 담을 수 없다
        if x["sort"] == "series" and free:
            e["free"] = free  # 무료 체험 중이라 보내지 않는 결제일
        if t and not x["end"]:
            e["guess"] = "끝나는 시간을 몰라 2시간으로 넣음"
        out.append(e)
    return out


def ics(data, now=None):
    stamp = (now or dt.datetime.now(dt.timezone.utc)).strftime("%Y%m%dT%H%M%SZ")
    L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//hanjang-calendar//KO", "CALSCALE:GREGORIAN", "X-WR-CALNAME:한장달력",
         "BEGIN:VTIMEZONE", "TZID:Asia/Seoul", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0900", "TZOFFSETTO:+0900", "TZNAME:KST", "END:STANDARD", "END:VTIMEZONE"]

    def when(name, d, t):
        ymd = d.replace("-", "")
        return f"{name};TZID=Asia/Seoul:{ymd}T{t.replace(':', '')}00" if t else f"{name};VALUE=DATE:{ymd}"

    for it in data["items"]:
        meet = it["kind"] == "meet"
        first = min([it["date"], it.get("trialEnds") or it["date"]] + [m["date"] for m in (it.get("moves") or {}).values()])
        events, gaps, _free = send_plan(it, first)
        for e in events:
            d, t, title = e["date"], e["time"], send_title(it, e)
            note = "\n".join(x for x in ((it.get("prep"), (it.get("notes") or {}).get(e["orig"]) if not e["rule"] else "", it.get("memo")) if meet else (it.get("memo"),)) if x)
            L.extend(["BEGIN:VEVENT", f"UID:{it['id']}{e['key']}@hanjang-calendar", f"DTSTAMP:{stamp}", when("DTSTART", d, t)])
            if t:
                L.append(when("DTEND", d, e["end"]) if e["end"] else "DURATION:PT2H")
            if e["rule"]:
                L.extend([e["rule"]] + [when("EXDATE", g, t) for g in gaps])
            L.append(f"SUMMARY:{esc(title)}")
            if e["place"]:
                L.append(f"LOCATION:{esc(e['place'])}")
            if note:
                L.append(f"DESCRIPTION:{esc(note)}")
            L.extend(["BEGIN:VALARM", "ACTION:DISPLAY", f"DESCRIPTION:{esc(title)}", "TRIGGER:-P1D", "END:VALARM", "END:VEVENT"])
    L.append("END:VCALENDAR")
    return "\r\n".join(fold(x) for x in L) + "\r\n"


def html(data, template=None):
    page = template if template is not None else TEMPLATE.read_text(encoding="utf-8")
    if len(SEED.findall(page)) != 1:
        raise Bad("달력 화면 파일이 바뀌어 자료를 넣지 못했습니다.")
    blob = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    return SEED.sub(lambda m: m.group(1) + blob + m.group(3), page)


def merge(data, new):
    at = {x["id"]: i for i, x in enumerate(data["items"])}
    added = changed = 0
    for it in new:
        if it["id"] in at:
            data["items"][at[it["id"]]] = it
            changed += 1
        else:
            at[it["id"]] = len(data["items"])
            data["items"].append(it)
            added += 1
    return added, changed


def main(argv, stdin=sys.stdin):
    opt, rest, i = {"--data": "한장달력.json"}, [], 0
    names_ = ("--json", "--data", "--out", "--rate", "--달", "--month", "--오늘", "--today", "--해", "--year")
    while i < len(argv):
        if argv[i] in names_:
            if i + 1 >= len(argv):
                raise Bad(f"{argv[i]} 뒤에 값을 적어 주세요.")
            opt[argv[i]] = argv[i + 1]
            i += 2
        else:
            rest.append(argv[i])
            i += 1
    if not rest or rest[0] in ("-h", "--help", "help"):
        print(__doc__.strip())
        return 0
    cmd, path = rest[0], pathlib.Path(opt["--data"])
    data = load(path)
    today = dt.date.fromisoformat(day(opt.get("--오늘") or opt.get("--today"), "오늘")) if (opt.get("--오늘") or opt.get("--today")) else dt.date.today()
    if "--rate" in opt:
        try:
            data["usdKrw"] = number(float(opt["--rate"]), "rate")
        except ValueError:
            raise Bad("--rate 뒤에는 숫자를 적어 주세요.")
    if cmd in ("add", "import"):
        raw = json.loads(opt["--json"]) if "--json" in opt else json.load(stdin)
        if isinstance(raw, dict) and isinstance(raw.get("items"), list):
            if raw.get("usdKrw") and "--rate" not in opt:
                data["usdKrw"] = number(raw["usdKrw"], "usdKrw")
            if isinstance(raw.get("people"), dict):
                data["people"] = {**(data.get("people") or {}), **raw["people"]}
            if isinstance(raw.get("wish"), list):
                data["wish"] = list(dict.fromkeys([*(data.get("wish") or []), *(str(w).strip()[:80] for w in raw["wish"] if str(w).strip())]))[-30:]
            raw = raw["items"]
        raw = raw if isinstance(raw, list) else [raw]
        olds = {x["id"]: x for x in data["items"]}
        new = [tidy({**olds.get(str(x.get("id")), {}), **x} if isinstance(x, dict) else x) for x in raw]
        added, changed = merge(data, new)
        save(path, data)
        print(f"{added}개 더하고 {changed}개 고쳤습니다. 모두 {len(data['items'])}개입니다.")
        for x in new:
            print(f"  {x['date']} {x.get('time') or ''} {x['title']} [{x['id']}]")
    elif cmd == "remove":
        ids = set(rest[1:])
        missing = ids - {x["id"] for x in data["items"]}
        if not ids or missing:
            raise Bad(f"없는 번호입니다: {', '.join(sorted(missing)) or '번호를 적어 주세요'}")
        data["items"] = [x for x in data["items"] if x["id"] not in ids]
        save(path, data)
        print(f"{len(ids)}개를 뺐습니다. {len(data['items'])}개 남았습니다.")
    elif cmd == "list":
        ym = opt.get("--달") or opt.get("--month") or today.strftime("%Y-%m")
        if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", ym):
            raise Bad("달은 2026-12처럼 적어 주세요.")
        print(listing(data, *map(int, ym.split("-"))))
    elif cmd == "google":
        missing = set(rest[1:]) - {x["id"] for x in data["items"]}
        if missing:
            raise Bad(f"없는 번호입니다: {', '.join(sorted(missing))}")
        evs = [e for x in data["items"] if not rest[1:] or x["id"] in rest[1:] for e in google_events(x, today)]
        print(json.dumps(evs, ensure_ascii=False, indent=1))
    elif cmd == "people":
        print(people_text(data, today))
    elif cmd == "year":
        y = opt.get("--해") or opt.get("--year") or str(today.year)
        if not re.fullmatch(r"\d{4}", y):
            raise Bad("해는 2026처럼 적어 주세요.")
        print(year_text(data, int(y), today))
    elif cmd == "cut":
        print(cut_text(data, today))
    elif cmd in ("html", "ics"):
        if "--rate" in opt:
            save(path, data)
        out = pathlib.Path(opt.get("--out", f"한장달력.{cmd}"))
        write(out, html(data) if cmd == "html" else ics(data))
        print(f"{out.resolve()}")
    else:
        raise Bad(f"모르는 명령입니다: {cmd}")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except (Bad, OSError, json.JSONDecodeError) as e:
        print(f"멈췄습니다. {e}", file=sys.stderr)
        sys.exit(2)
