#!/usr/bin/env python3
"""src/의 조각을 파일 하나로 묶는다.
  skills/hanjang-calendar/assets/index.html  Claude가 자료를 넣어 건네는 달력 (인터넷 요청 없음)
  docs/index.html                            주소로 여는 달력 (홈 화면에 추가, 인터넷 없이 열기)
쓰는 법: python3 tools/build.py        --check 를 붙이면 지금 파일이 최신인지 확인만 한다."""
import argparse
import hashlib
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
# 주소로 여는 달력은 자기 주소 말고는 아무 데도 요청을 보내지 못하게 브라우저에도 못 박아 둔다
CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src 'self' data: blob:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'"
# 주소를 붙였을 때 뜨는 미리보기. 그림은 tools/og.html을 1200x630으로 찍은 것이다
HOME = "https://woocheol33.github.io/hanjang-calendar/"
OG = {"type": "website", "url": HOME, "title": "한장달력: 모임 가는 날, 구독료 나가는 날을 한 장에", "description": "단톡방 공지나 결제 문자를 붙이면 알아서 들어갑니다. 가입도 설치도 없어요.", "image": HOME + "og.png", "image:width": "1200", "image:height": "630", "image:alt": "한장달력 화면과 공지를 형광펜으로 읽은 모습", "locale": "ko_KR"}
PWA = f'<meta http-equiv="Content-Security-Policy" content="{CSP}">\n' + '<meta name="hanjang-pwa" content="1">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="icon-180.png">\n<link rel="icon" href="icon-192.png">\n' + ''.join(f'<meta property="og:{k}" content="{v}">\n' for k, v in OG.items()) + '<meta name="twitter:card" content="summary_large_image">'


# 글자열, 정규식, 설명은 통째로 집어 그대로 두고, 그 밖에서 부호 옆 빈칸과 ; { , ( 뒤의 줄바꿈만 뺀다
JS = re.compile(r"""'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`|/\*.*?\*/|//[^\n]*|(?P<re>/(?![/*])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\[\n])+/[a-z]*)|(?P<sp>[ \t]+)|(?P<w>[\w$]+)|(?P<p>.)""", re.S)


def called(out):
    """끝의 괄호가 if (…), for (…), while (…)이 아니라 함수를 부른 괄호인가"""
    n, i = 0, len(out) - 2
    while i >= 0:
        n += (out[i] == ")") - (out[i] == "(")
        if n == 0:
            break
        i -= 1
    return i > 0 and bool(re.search(r"[\w$)\]]$", out[i - 1])) and out[i - 1] not in ("if", "for", "while", "with")


def squeeze(s):
    out, prev, i = [], "", 0  # prev: 바로 앞의 빈칸 아닌 조각
    while i < len(s):
        m = JS.match(s, i)
        if m.group("re") and (re.match(r"[\w$)\]]", prev[-1:]) and prev not in ("return", "typeof", "case", "in", "of")):
            tok = "/"  # 나누기
        elif m.group("sp"):
            i = m.end()
            if not (prev[-1:] in tuple(",;:=(){}[]?|&<>!*") or s[i:i + 1] in tuple(",;:=(){}[]?|&<>*") or any(prev == c != s[i:i + 1] or prev != c == s[i:i + 1] != s[i + 1:i + 2] for c in "+-")):  # a + +b는 붙이지 않는다
                out.append(" ")
            continue
        elif m.group(0).startswith(("//", "/*")):  # 설명은 src에만 둔다
            i = m.end()
            continue
        elif m.group(0) == "\n" and (prev in ("", "\n") or prev in tuple(";{,(")):  # 문장이 끝났거나 아직 안 끝난 것이 분명한 줄바꿈
            i = m.end()
            continue
        else:
            tok = m.group(0)
        if tok == "}":  # 닫는 괄호 앞의 줄바꿈과 마지막 세미콜론은 없어도 된다. if (a); 같은 빈 문장일 수 있는 자리는 둔다
            while out and out[-1] == "\n":
                out.pop()
            if len(out) > 1 and out[-1] == ";" and (re.search(r"[\w$'\"\]]$", out[-2]) and out[-2] not in ("else", "do") or out[-2] == ")" and called(out)):
                out.pop()
        out.append(tok)
        prev, i = tok, i + len(tok)
    out = arrows(inner(shorten(out)))
    return "".join({"true": "!0", "false": "!1"}.get(x, x) if x in ("true", "false") and not is_key(out, i) else x for i, x in enumerate(out))


def is_key(out, i):
    """x.이름 이거나 {이름: …} 의 이름인가. 이런 이름은 밖에서도 부르니 바꾸지 않는다"""
    a = next((x for x in reversed(out[max(0, i - 3):i]) if x.strip()), "")
    b = next((x for x in out[i + 1:i + 4] if x.strip()), "")
    return a == "." or b == ":" and a in ("{", ",")


def shorten(out):
    """파일 안에서만 쓰는 긴 함수와 말 목록 이름을 짧게 바꾼다. 원래 이름은 src에 있다"""
    names = [out[i + 2] for i in range(len(out) - 3) if out[i] == "function" and out[i + 1] == " " and out[i + 3] == "(" and len(out[i + 2]) > 3]
    names += [x for i, x in enumerate(out) if re.fullmatch(r"[A-Z][A-Z_0-9]{3,}", x) and out[max(0, i - 2)] == "var" and out[i + 1:i + 2] == ["="]]  # 대문자로 적은 말 목록 이름도
    have, new, n = set(out), {}, 0
    for k in sorted(set(names), key=lambda k: (-out.count(k), k)):
        while True:
            s, q = "", n
            while True:
                s, q = "abcdefghijklmnopqrstuvwxyz"[q % 26] + s, q // 26 - 1
                if q < 0:
                    break
            n += 1
            if "$" + s not in have:
                break
        new[k] = "$" + s
    return [new[x] if x in new and not is_key(out, i) else x for i, x in enumerate(out)]


# 브라우저가 이미 쓰는 이름. 안에서 같은 이름을 변수로 썼더라도 건드리지 않는다
TAKEN = set("name top self parent status event open close closed find stop history length screen origin location focus blur print scroll frames external window document navigator console undefined arguments this null true false typeof void new var let const function return".split())


def inner(out):
    """함수 안에서만 쓰는 변수와 받는 값의 이름을 두 글자로 바꾼다. 같은 이름은 파일 전체에서 똑같이 바꾸므로 뜻이 달라지지 않는다"""
    names = set()
    for i, x in enumerate(out):
        if not re.fullmatch(r"[a-z][\w$]{2,}", x) or x in TAKEN or is_key(out, i):
            continue
        a, b = out[i - 1] if i else "", out[i + 1] if i + 1 < len(out) else ""
        if b == "=" and out[i + 2] != "=" and a != "." or a == " " and out[i - 2] == "var":
            names.add(x)
        elif a in ("(", ",") and b in (",", ")"):  # function (받는 값, …) 인지 앞으로 거슬러 확인한다
            k = i - 1
            while k >= 0 and (out[k] == "," or out[k] == " " or re.fullmatch(r"[\w$]+", out[k])):
                k -= 1
            if k >= 0 and out[k] == "(" and any("function" == y for y in out[max(0, k - 3):k]):
                names.add(x)
    have, new, n = set(out), {}, 0
    abc = "abcdefghijklmnopqrstuvwxyz"
    for k in sorted(names, key=lambda k: (-out.count(k), k)):
        while True:
            s = abc[n // 62 % 26] + (abc + abc.upper() + "0123456789")[n % 62]
            n += 1
            if n > 26 * 62:
                return out
            if s not in have and s not in ("do", "if", "in", "of", "as", "is"):
                break
        new[k] = s
    return [new[x] if x in new and not is_key(out, i) else x for i, x in enumerate(out)]


def arrows(out):
    """값만 돌려주는 이름 없는 함수를 짧게 적는다: function (a) { return a.b; } → a=>a.b
    this나 arguments를 쓰는 함수, 앞뒤가 괄호나 쉼표로 막히지 않은 함수는 그대로 둔다"""
    pair, open_ = {}, []
    for i, x in enumerate(out):
        if x in ("(", "[", "{"):
            open_.append(i)
        elif x in (")", "]", "}"):
            pair[open_.pop()] = i
    out, at = list(out), len(out)
    for i in range(at - 1, -1, -1):
        if out[i] != "function" or i + 1 >= at or out[i + 1] not in ("(", " "):
            continue
        a = i + 1 if out[i + 1] == "(" else i + 2
        if out[a] != "(" or not i or out[i - 1] not in ("(", ",", "=", ":"):
            continue
        z = pair[a]
        b = z + 1 if out[z + 1] == "{" else z + 2
        if out[b] != "{":
            continue
        e = pair[b]
        after = next((x for x in out[e + 1:] if x), "")
        if after not in (")", ",", ";", "]", "}") or "this" in out[b:e] or "arguments" in out[b:e]:
            continue
        args = [x for x in out[a + 1:z] if x.strip()]
        head = args if len(args) == 1 else ["("] + args + [")"]
        body = [k for k in range(b + 1, e) if out[k].strip()]
        n, plain = 0, bool(body) and out[body[0]] == "return" and len(body) > 1
        for k in body:
            n += (out[k] in ("(", "[", "{")) - (out[k] in (")", "]", "}"))
            if n == 0 and out[k] in (";", ","):
                plain = False
        if plain and out[body[1]] != "{" and "\n" not in out[b:e]:
            new = head + ["=>"] + out[body[1]:e]
        else:
            new = head + ["=>"] + out[b:e + 1]
        # 자리 번호가 어긋나지 않게 빈 조각으로 길이를 맞춘다
        out[i:e + 1] = new + [""] * (e + 1 - i - len(new))
    return [x for x in out if x]


def page(pwa):
    t = (SRC / "index.template.html").read_text(encoding="utf-8")
    parts = {"/*FONTS*/": "fonts.css", "/*CSS*/": "style.css", "/*CORE*/": "core.js", "/*APP*/": "app.js"}
    for mark, name in parts.items():
        body = (SRC / name).read_text(encoding="utf-8").rstrip()
        if name == "style.css":  # 여러 건 목록 모양은 따로 두고 뒤에 이어 붙인다
            body += "\n" + (SRC / "multi.css").read_text(encoding="utf-8").rstrip()
        if name != "fonts.css":  # 설명만 적힌 줄은 src에 두고 묶은 파일에서는 뺀다
            body = re.sub(r"^[ \t]*(//[^\n]*|/\*(?:(?!\*/)[^\n])*\*/[ \t]*)\n", "", body, flags=re.M)
            if name.endswith(".js"):  # 여러 줄 설명도 src에만 둔다
                body = re.sub(r"^[ \t]*/\*(?:(?!\*/)[\s\S])*\*/[ \t]*\n", "", body, flags=re.M)
            body = re.sub(r"^[ \t]+", "", body, flags=re.M)  # 줄 앞 빈칸도 뺀다. 여러 줄에 걸친 글자열은 쓰지 않는다
        if name == "style.css":  # 중괄호와 세미콜론 옆 빈칸은 없어도 같은 모양이다
            body = re.sub(r"[ \t]*([{};])[ \t]+", r"\1", body)
            body = re.sub(r"[ \t]+\{", "{", body)
            body = re.sub(r"(?<![\w.])0(?=\.\d)", "", body)  # 0.5 → .5
            body = body.replace(";}", "}")  # 마지막 세미콜론은 없어도 된다
            body = re.sub(r"(\"[^\"\n]*\"|'[^'\n]*')|([:,])[ \t]+", lambda m: m.group(1) or m.group(2), body)  # 따옴표 안은 그대로 둔다
        if name.endswith(".js"):  # 줄 끝 설명도 뺀다. 따옴표가 있으면 글자열일 수 있어, 한글 설명일 때만 뺀다
            body = re.sub(r"(?<=[;{},)]) // [^\n'\"`]*$", "", body, flags=re.M)
            body = re.sub(r"(?<=[;{},)]) // (?=[\"“]?[가-힣])[^\n]*$", "", body, flags=re.M)  # 한글로 시작하는 줄 끝 설명
            body = squeeze(body)
        if name == "app.js":  # Claude에게 보낼 설명글은 붙여넣기.md 하나만 고치면 되게 한다
            if body.count("'/*GUIDE*/'") != 1:
                raise SystemExit("app.js에 GUIDE 자리가 꼭 하나여야 합니다.")
            body = body.replace("'/*GUIDE*/'", json.dumps((ROOT / "붙여넣기.md").read_text(encoding="utf-8"), ensure_ascii=False))
        if "</script" in body.lower() or "</style" in body.lower():
            raise SystemExit(f"{name} 안에 닫는 태그가 들어 있습니다.")
        t = t.replace(mark, body, 1)
    t = t.replace("<!--PWA-->", PWA if pwa else "", 1)
    if t.count('<script type="application/json" id="seed">null</script>') != 1:
        raise SystemExit("seed 태그는 꼭 하나여야 합니다.")
    return t


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter, add_help=False, allow_abbrev=False)
    ap.add_argument("--check", action="store_true", help="묶지 않고, 지금 파일이 최신인지 확인만 한다")
    ap.add_argument("-h", "--help", action="help", help="이 도움말만 보여 준다")
    args, unknown = ap.parse_known_args()
    if unknown:  # 모르는 말이 섞이면 아무것도 쓰지 않는다
        ap.exit(2, "모르는 인자입니다: " + " ".join(unknown) + "\n아무것도 묶지 않았습니다. 쓰는 법은 --help를 보세요.\n")
    check = args.check
    asset, site = page(False), page(True)
    sw = (SRC / "sw.js").read_text(encoding="utf-8").replace("__VERSION__", hashlib.sha1(site.encode()).hexdigest()[:10])
    outs = {ROOT / "skills/hanjang-calendar/assets/index.html": asset, ROOT / "docs/index.html": site, ROOT / "docs/sw.js": sw}
    stale = []
    for path, text in outs.items():
        if check:
            if not path.exists() or path.read_text(encoding="utf-8") != text:
                stale.append(str(path.relative_to(ROOT)))
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text, encoding="utf-8")
            print(f"{path.relative_to(ROOT)}  {len(text.encode()):,}바이트")
    if stale:
        raise SystemExit("src를 고친 뒤 python3 tools/build.py 를 돌리지 않았습니다: " + ", ".join(stale))
    if len(asset.encode()) > 500_000:  # 붙여넣기.md 전문과 원문 표시가 들어가며 460KB에서 올렸다
        raise SystemExit("index.html이 500KB를 넘었습니다.")


if __name__ == "__main__":
    main()
