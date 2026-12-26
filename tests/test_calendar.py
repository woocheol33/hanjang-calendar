import datetime as dt
import importlib.util
import io
import json
import pathlib
import sys
import tempfile
import unittest
from contextlib import redirect_stdout

ROOT = pathlib.Path(__file__).resolve().parents[1]
P = ROOT / "skills/hanjang-calendar/scripts/calendar_tool.py"
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("cal", P)
cal = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cal)
NOW = dt.datetime(2026, 12, 24, tzinfo=dt.timezone.utc)


def meet(**k):
    return cal.tidy({"kind": "meet", "title": "독서모임", "date": "2026-12-26", "time": "15:00", **k})


def sub(**k):
    return cal.tidy({"kind": "sub", "title": "영상 구독", "amount": 17000, "date": "2026-12-21", **k})


def days(it, y, m):
    return [d for d, _ in cal.in_month(it, y, m)]


class Dates(unittest.TestCase):
    def test_repeat(self):
        self.assertEqual(days(meet(repeat="weekly"), 2027, 1), ["2027-01-02", "2027-01-09", "2027-01-16", "2027-01-23", "2027-01-30"])
        self.assertEqual(days(meet(repeat="monthlyNth"), 2027, 1), ["2027-01-23"])
        fifth = meet(date="2027-01-30", repeat="monthlyNth")
        self.assertEqual(days(fifth, 2027, 2), [])
        self.assertEqual(days(fifth, 2027, 5), ["2027-05-29"])
        self.assertEqual(days(meet(date="2027-01-31", repeat="monthlyDate"), 2027, 2), [])
        self.assertEqual(days(meet(repeat="weekly"), 2026, 11), [])

    def test_subscription_end_of_month(self):
        s = sub(date="2026-12-31")
        self.assertEqual(days(s, 2027, 2), ["2027-02-28"])
        self.assertEqual(days(s, 2028, 2), ["2028-02-29"])
        self.assertEqual(days(sub(date="2026-12-21", repeat="yearly"), 2027, 11), [])
        self.assertEqual(days(sub(cancelled="2027-01-10"), 2027, 1), [])

    def test_skip_and_move(self):
        m = meet(repeat="weekly", skips=["2027-01-02"], moves={"2027-01-09": {"date": "2027-02-10", "time": "19:00"}})
        self.assertEqual(days(m, 2027, 1), ["2027-01-16", "2027-01-23", "2027-01-30"])
        self.assertIn(("2027-02-10", "19:00"), cal.in_month(m, 2027, 2))


class Rules(unittest.TestCase):
    def test_rejects(self):
        for bad in ({"date": "12/26"}, {"date": "2026-02-30"}, {"time": "25:00"}, {"title": " "}, {"kind": "x"}, {"repeat": "daily"}, {"type": "x"}):
            with self.assertRaises(cal.Bad, msg=bad):
                meet(**bad)
        for bad in ({"amount": "17000"}, {"amount": -1}, {"amount": True}, {"currency": "EUR"}):
            with self.assertRaises(cal.Bad, msg=bad):
                sub(**bad)

    def test_money(self):
        d = {"usdKrw": None, "items": [sub(), sub(title="AI", amount=20, currency="USD"), meet(fee=30000)]}
        self.assertIn("약속 1번, 나갈 돈 47,000원 + $20", cal.listing(d, 2026, 12))
        d["usdKrw"] = 1400
        self.assertIn("75,000원", cal.listing(d, 2026, 12))
        d["items"] = [sub(trialEnds="2026-12-25")]
        self.assertIn("나갈 돈 0원", cal.listing(d, 2026, 12))

    def test_monthly_fee(self):
        """월회비는 매주 모여도 한 달에 한 번만 센다."""
        k = {"date": "2027-01-06", "repeat": "weekly", "fee": 40000}
        self.assertIn("약속 4번, 나갈 돈 40,000원", cal.listing({"usdKrw": None, "items": [meet(feeBy="month", **k)]}, 2027, 1))
        self.assertIn("약속 4번, 나갈 돈 160,000원", cal.listing({"usdKrw": None, "items": [meet(**k)]}, 2027, 1))
        self.assertNotIn("feeBy", meet(**k))
        with self.assertRaises(cal.Bad):
            meet(feeBy="week", **k)


class Files(unittest.TestCase):
    def test_every_two_weeks_over_new_year(self):
        it = meet(date="2026-12-26", repeat="biweekly")
        self.assertEqual([d for d, _ in cal.in_month(it, 2026, 12)], ["2026-12-26"])
        self.assertEqual([d for d, _ in cal.in_month(it, 2027, 1)], ["2027-01-09", "2027-01-23"])
        self.assertIn("RRULE:FREQ=WEEKLY;INTERVAL=2", cal.ics({"items": [it]}, NOW))

    def test_ics(self):
        t = cal.ics({"items": [meet(title="책, 그리고; 밤" * 9, repeat="weekly", skips=["2027-01-02"], until="2027-02-01"), sub(date="2026-12-31")]}, NOW)
        flat = t.replace("\r\n ", "")
        self.assertTrue(all(len(x.encode()) <= 75 for x in t.split("\r\n")))
        self.assertIn("책\\, 그리고\\; 밤", flat)
        self.assertIn("RRULE:FREQ=WEEKLY;UNTIL=20270130T145959Z", flat)
        self.assertIn("EXDATE;TZID=Asia/Seoul:20270102T150000", flat)
        self.assertIn("BYMONTHDAY=28,29,30,31;BYSETPOS=-1", flat)
        self.assertEqual(flat.count("BEGIN:VEVENT"), 2)

    def test_html_escape(self):
        page = '<body><script type="application/json" id="seed">null</script><script>1</script>'
        out = cal.html({"v": 1, "items": [{"title": "</script><img src=x onerror=1>\\1"}]}, page)
        self.assertEqual(out.count("</script>"), 2)
        self.assertNotIn("<img", out)
        blob = cal.SEED.search(out).group(2)
        self.assertEqual(json.loads(blob)["items"][0]["title"], "</script><img src=x onerror=1>\\1")
        with self.assertRaises(cal.Bad):
            cal.html({}, "<body>")

    def run_it(self, args, data=""):
        o = io.StringIO()
        with redirect_stdout(o):
            cal.main(args, io.StringIO(data))
        return o.getvalue()

    def test_commands_keep_unknown_and_edit(self):
        with tempfile.TemporaryDirectory() as d:
            f = str(pathlib.Path(d) / "a.json")
            self.assertIn("1개 더하고", self.run_it(["add", "--data", str(pathlib.Path(d) / "b.json"), "--json", '{"kind":"meet","title":"가","date":"2026-12-26"}']))
            self.run_it(["add", "--data", f], json.dumps({"kind": "sub", "title": "음악", "amount": 10900, "date": "2026-12-05", "id": "s1", "note2": "x"}))
            self.run_it(["add", "--data", f], json.dumps([{"id": "s1", "amount": 11900}]))
            saved = json.loads(pathlib.Path(f).read_text(encoding="utf-8"))
            self.assertEqual((len(saved["items"]), saved["items"][0]["amount"], saved["items"][0]["note2"]), (1, 11900, "x"))
            before = pathlib.Path(f).read_text(encoding="utf-8")
            with self.assertRaises(cal.Bad):
                self.run_it(["add", "--data", f], json.dumps([{"kind": "sub", "title": "새것", "amount": 1, "date": "2026-12-01"}, {"kind": "x"}]))
            self.assertEqual(before, pathlib.Path(f).read_text(encoding="utf-8"))
            with self.assertRaises(cal.Bad):
                self.run_it(["remove", "nope", "--data", f])
            self.assertIn("0개 남았", self.run_it(["remove", "s1", "--data", f]))

    def test_same_notice_twice_is_one(self):
        self.assertEqual(meet()["id"], meet()["id"])

    def test_does_not_overwrite_other_json(self):
        with tempfile.TemporaryDirectory() as d:
            f = pathlib.Path(d) / "other.json"
            f.write_text('{"hello":1}')
            with self.assertRaises(cal.Bad):
                self.run_it(["add", "--data", str(f)], '{"kind":"meet","title":"a","date":"2026-12-26"}')
            self.assertEqual(f.read_text(), '{"hello":1}')



class Year(unittest.TestCase):
    def test_pass_got_year(self):
        with tempfile.TemporaryDirectory() as t:
            f = str(pathlib.Path(t) / "d.json")
            it = {"id": "a", "kind": "meet", "title": "독서모임", "date": "2026-09-12", "repeat": "monthlyNth", "pass": {"amount": 240000, "from": "2026-09-01", "until": "2027-01-09"},
                  "went": {"2026-09-12": True, "2026-12-12": False}, "got": {"2026-11-14": "느리게 읽기"}}
            for args in (["add", "--json", json.dumps({"items": [it], "wish": ["클라이밍 배우기"]}, ensure_ascii=False)],):
                self.assertEqual(cal.main(["--data", f, *args]), 0)
            out = cal.year_text(cal.load(pathlib.Path(f)), 2026, dt.date(2026, 12, 26))
            self.assertIn("모임 2번", out)
            self.assertIn("느리게 읽기", out)
            self.assertIn("클라이밍 배우기", out)
            self.assertIn("240,000원", cal.listing(cal.load(pathlib.Path(f)), 2026, 9))
            self.assertNotIn("멤버십", cal.listing(cal.load(pathlib.Path(f)), 2026, 10))

    def test_bad_pass(self):
        with self.assertRaises(cal.Bad):
            cal.tidy({"kind": "meet", "title": "가", "date": "2026-12-26", "pass": {"amount": 1, "from": "2026-12-26", "until": "2026-12-01"}})


if __name__ == "__main__":
    unittest.main()
