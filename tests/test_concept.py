"""못 본 사람, 안 쓰는 구독, 묶인 화면 파일, 화면 쪽 시험(node)을 확인한다."""
import datetime as dt
import importlib.util
import io
import json
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from contextlib import redirect_stdout

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("cal", ROOT / "skills/hanjang-calendar/scripts/calendar_tool.py")
cal = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cal)
TODAY = dt.date(2026, 12, 24)


def meet(**k):
    return cal.tidy({"kind": "meet", "title": "밥", "date": "2026-12-26", **k})


def run(*args, stdin=""):
    out = io.StringIO()
    with redirect_stdout(out):
        code = cal.main(list(args), io.StringIO(stdin))
    return code, out.getvalue()


class People(unittest.TestCase):
    def data(self):
        return {"items": [meet(id=f"a{i}", date=d, **{"with": ["지수"]}) for i, d in enumerate(["2026-03-01", "2026-04-01", "2026-05-01"])]
                + [meet(id="b", date="2026-05-01", **{"with": ["민호"]})]}

    def test_overdue_needs_usual_gap(self):
        p = cal.people(self.data(), TODAY)
        self.assertEqual((p["지수"]["last"], p["지수"]["next"], p["지수"]["overdue"]), ("2026-05-01", None, True))
        self.assertFalse(p["민호"]["overdue"])  # 한 번 만난 사람은 평소 간격을 모른다

    def test_next_meeting_stops_nudge(self):
        d = self.data()
        d["items"].append(meet(id="c", date="2027-01-05", **{"with": ["지수"]}))
        self.assertFalse(cal.people(d, TODAY)["지수"]["overdue"])

    def test_not_gone_does_not_count(self):
        d = {"items": [meet(id="x", date="2026-12-01", went={"2026-12-01": False}, **{"with": ["지수"]})]}
        self.assertIsNone(cal.people(d, TODAY).get("지수", {}).get("last"))

    def test_host_counts_only_who_came(self):
        came = {d: ["지수"] for d in ("2026-12-05", "2026-12-12", "2026-12-19")}
        it = meet(id="h", date="2026-12-05", repeat="weekly", host=True, came=came, **{"with": ["지수", "민호"]})
        p = cal.people({"items": [it]}, TODAY)
        self.assertEqual(p["지수"]["last"], "2026-12-19")
        self.assertIsNone(p.get("민호", {}).get("last"))  # 이름은 있어도 온 적이 없으면 만난 것으로 세지 않는다

    def test_old_data_without_people_opens(self):
        it = cal.tidy({"kind": "meet", "title": "독서모임", "date": "2026-12-26"})
        self.assertEqual(it["with"], [])
        self.assertEqual(cal.people({"items": [it]}, TODAY), {})

    def test_command(self):
        with tempfile.TemporaryDirectory() as t:
            f = str(pathlib.Path(t) / "d.json")
            run("--data", f, "add", "--json", json.dumps(self.data()["items"], ensure_ascii=False))
            code, out = run("--data", f, "--오늘", "2026-12-24", "people")
            self.assertEqual(code, 0)
            self.assertIn("지수", out.split("\n")[0])


class Subs(unittest.TestCase):
    def test_unused_streak_and_year_cost(self):
        s = cal.tidy({"kind": "sub", "title": "구름영상", "amount": 17000, "date": "2026-01-26", "used": {"2026-10": False, "2026-11": False, "2026-12": False}})
        self.assertEqual(cal.unused(s), 3)
        text = cal.cut_text({"items": [s]}, TODAY)
        self.assertIn("204,000원", text)
        s["used"]["2026-12"] = True
        self.assertEqual(cal.unused(s), 0)

    def test_cancelled_stops_paying(self):
        s = cal.tidy({"kind": "sub", "title": "가", "amount": 1000, "date": "2026-01-05", "cancelled": "2026-11-20"})
        self.assertEqual(cal.in_month(s, 2026, 12), [])
        self.assertEqual(len(cal.in_month(s, 2026, 11)), 1)

    def test_last_week_repeat(self):
        it = meet(date="2026-12-31", repeat="monthlyLast")
        self.assertEqual([d for d, _ in cal.in_month(it, 2027, 2)], ["2027-02-25"])


class Built(unittest.TestCase):
    asset = ROOT / "skills/hanjang-calendar/assets/index.html"
    site = ROOT / "docs/index.html"

    def test_fresh(self):
        r = subprocess.run([sys.executable, "-B", str(ROOT / "tools/build.py"), "--check"], capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_no_logos_and_notices(self):
        """다른 회사의 로고를 담지 않고, 빌려 쓴 것의 저작권 표시를 묶은 파일에 남긴다"""
        app = (ROOT / "src/app.js").read_text(encoding="utf-8")
        for w in ("BRAND", "GCAL", "Simple Icons", "simpleicons"):
            self.assertNotIn(w, app)
        for f in ("docs/index.html", "skills/hanjang-calendar/assets/index.html"):
            t = (ROOT / f).read_text(encoding="utf-8")
            for w in ("The Unbounded Project Authors", "Project Nayuki", "각 회사의 상표"):
                self.assertIn(w, t, f)
        self.assertIn("connect-src 'self'", (ROOT / "docs/index.html").read_text(encoding="utf-8"))
        self.assertEqual(sorted(p.name for p in (ROOT / "licenses").iterdir() if not p.name.startswith(".")), ["QR-Code-generator-MIT.txt", "Unbounded-OFL.txt"])

    def test_single_file_rules(self):
        t = self.asset.read_text(encoding="utf-8")
        self.assertLess(len(t.encode()), 500_000)
        self.assertEqual(t.count('<script type="application/json" id="seed">null</script>'), 1)
        # 밖에서 불러오는 것이 없어야 한다
        self.assertEqual(re.findall(r'<(?:script|link|img|iframe)[^>]+(?:src|href)=', t), [])
        self.assertNotIn("@import", t)
        self.assertNotIn("fetch(", t)
        self.assertNotIn("XMLHttpRequest", t)
        self.assertNotIn("hanjang-pwa", t.split("<body")[0])

    def test_build_does_not_write_on_help_or_typo(self):
        files = [ROOT / "docs/index.html", ROOT / "docs/sw.js", ROOT / "skills/hanjang-calendar/assets/index.html"]
        before = [(f.stat().st_mtime_ns, f.read_bytes()) for f in files]
        for arg, code in (("--help", 0), ("-h", 0), ("--chek", 2), ("--che", 2), ("docs", 2)):
            r = subprocess.run([sys.executable, "-B", str(ROOT / "tools/build.py"), arg], capture_output=True, text=True)
            self.assertEqual(r.returncode, code, arg)
            self.assertIn("모르는 인자" if code else "--check", r.stdout + r.stderr)
        self.assertEqual(before, [(f.stat().st_mtime_ns, f.read_bytes()) for f in files])

    def test_gif_ends_on_january(self):
        # 그림을 찍을 때 마지막 화면에 적힌 글을 gif의 설명 칸에 함께 적어 둔다
        last = (ROOT / "docs/use.gif").read_bytes().split("마지막 화면: ".encode())
        self.assertEqual(len(last), 2, "마지막 화면을 적지 않은 gif")
        self.assertTrue(last[1].decode("utf-8", "ignore").startswith("1월 모임 1번"))

    def test_guide_is_embedded(self):
        """'Claude에게 읽히기'가 복사하는 설명은 붙여넣기.md와 한 글자도 다르지 않아야 한다."""
        guide = json.dumps((ROOT / "붙여넣기.md").read_text(encoding="utf-8"), ensure_ascii=False)
        for p in (self.asset, self.site):
            t = p.read_text(encoding="utf-8")
            self.assertEqual(t.count("GUIDE=" + guide), 1, p.name)
            self.assertNotIn("/*GUIDE*/", t)
            # 글을 주소에 싣지 않고, 새 탭으로만 연다
            self.assertEqual(re.findall(r"https://claude\.ai[^'\"\s]*", t), ["https://claude.ai/new"])
            self.assertIn("href:AIS.claude.url,target:'_blank',rel:'noopener noreferrer'", t)
        self.assertEqual(re.findall(r"https://chatgpt\.com[^'\"\s]*", t), [], "답을 확인하지 못한 길은 두지 않는다")

    def test_link_preview(self):
        t = self.site.read_text(encoding="utf-8")
        self.assertIn('property="og:image" content="https://woocheol33.github.io/hanjang-calendar/og.png"', t)
        for k in ("og:title", "og:description", "og:url", "twitter:card"):
            self.assertIn(f'"{k}"', t)
        png = (ROOT / "docs/og.png").read_bytes()
        self.assertEqual((int.from_bytes(png[16:20], "big"), int.from_bytes(png[20:24], "big")), (1200, 630))
        self.assertLess(len(png), 600_000)
        self.assertNotIn("og:image", self.asset.read_text(encoding="utf-8"))  # 내려받아 쓰는 달력은 바깥 주소를 부르지 않는다

    def test_site_is_installable(self):
        t = self.site.read_text(encoding="utf-8")
        self.assertIn('rel="manifest"', t)
        m = json.loads((ROOT / "docs/manifest.webmanifest").read_text(encoding="utf-8"))
        for icon in m["icons"]:
            self.assertTrue((ROOT / "docs" / icon["src"]).exists())
        self.assertTrue((ROOT / "docs/sw.js").exists())
        self.assertTrue((ROOT / "docs/.nojekyll").exists())

    def test_no_private_strings(self):
        bad = re.compile(r"/Users/|@gmail|@naver|sk-ant|api[_-]?key", re.I)
        for p in list(ROOT.glob("*.md")) + list(ROOT.glob("src/*")) + list(ROOT.glob("skills/**/*.*")) + list(ROOT.glob("tests/*.*")) + list(ROOT.glob("tools/*.py")):
            if p.is_file() and p.suffix != ".png" and p.name != "test_concept.py":
                self.assertIsNone(bad.search(p.read_text(encoding="utf-8")), p.name)


@unittest.skipUnless(shutil.which("node"), "node가 없으면 화면 쪽 시험은 건너뜁니다")
class Screen(unittest.TestCase):
    def test_parser_and_core(self):
        g = subprocess.run(["node", str(ROOT / "tests/google_parity.mjs")], capture_output=True, text=True)
        self.assertEqual(g.returncode, 0, g.stdout + g.stderr)
        y = subprocess.run(["node", str(ROOT / "tests/calendar_days.mjs")], capture_output=True, text=True)
        self.assertEqual(y.returncode, 0, y.stdout[-3000:] + y.stderr[-2000:])
        z = subprocess.run(["node", str(ROOT / "tests/google_sync.mjs")], capture_output=True, text=True)
        self.assertEqual(z.returncode, 0, z.stdout[-3000:] + z.stderr[-2000:])
        r = subprocess.run(["node", str(ROOT / "tests/js_tests.mjs")], capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stdout[-3000:] + r.stderr[-2000:])

    def test_dates_match_the_tool(self):
        r = subprocess.run([sys.executable, "-B", str(ROOT / "tests/parity.py"), "11", "200"], capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stdout[-3000:] + r.stderr[-2000:])


if __name__ == "__main__":
    unittest.main()
