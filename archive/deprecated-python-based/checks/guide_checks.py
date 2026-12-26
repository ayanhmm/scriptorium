"""Groups "guide" and "guide_reader" of api_test.py: the user's guide at /guide (item 9). "guide": a part is served with the page, every
part listed; only files right in docs/guide/ are read (a name with ../ or an escaped slash, a shortcut out of the folder, README.md, a hidden
or unknown name: the 404 page); a .md's HTML reaches the page only as text inside its data; pictures only from pictures/ and never an SVG; it
needs the secret, as /settings does. It runs on a guide folder of its own (SCRIPTORIUM_GUIDE), then once on the real docs/guide/.
"guide_reader": the page's own Markdown reader, in node (src/test/checks/markdown_check.js)."""
import base64
import json
import os
import re
import subprocess
import tempfile

PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkAAIAAAoAAv/lxKUAAAAASUVORK5CYII=")
HERE = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))), "src", "test", "checks")   # (archived: the Node script stays there)


def boot(html):
    """What the page was told: window.__LIB."""
    m = re.search(r"window\.__LIB=(\{.*?\});</script>", html, re.S)
    return json.loads(m.group(1)) if m else {}


def guide_group(Server, prefix):
    ck = {}
    root = tempfile.mkdtemp(prefix=prefix)
    g, out = f"{root}/guide", f"{root}/outside"
    os.makedirs(f"{g}/pictures")
    os.makedirs(out)
    open(f"{g}/01-first.md", "w", encoding="utf-8").write("# The first part\n\nHello <script>alert(1)</script></script><img src=x onerror=alert(2)> and [the second](02-second.md).\n")
    open(f"{g}/02-second.md", "w", encoding="utf-8").write("# The second part\n\nSecond words.\n")
    open(f"{g}/README.md", "w", encoding="utf-8").write("# Contents\n\nNot a part.\n")
    open(f"{g}/.hidden.md", "w", encoding="utf-8").write("# Hidden\n")
    open(f"{g}/pictures/pic.png", "wb").write(PNG)
    open(f"{g}/pictures/draw.svg", "w", encoding="utf-8").write("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>")
    open(f"{out}/secret.md", "w", encoding="utf-8").write("# Outside\n\nSECRET-WORDS-OUTSIDE\n")
    open(f"{out}/secret.png", "wb").write(PNG + b"SECRET")
    open(f"{root}/beside.md", "w", encoding="utf-8").write("# Beside\n\nSECRET-WORDS-BESIDE\n")
    linked = True
    try:
        os.symlink(f"{out}/secret.md", f"{g}/03-out.md")
        os.symlink(f"{out}/secret.png", f"{g}/pictures/out.png")
    except (OSError, NotImplementedError):
        linked = False   # (Windows without the right to make one: the name checks below still run)
    s = Server(env={"SCRIPTORIUM_GUIDE": g})
    st, hd, body = s.get("/guide/01-first")
    html = body.decode("utf-8")
    b = boot(html)
    ck["/guide/<part> serves that part as a page, with every part listed (README.md, a hidden file and a shortcut left out)"] = st == 200 and hd.get("content-type", "").startswith("text/html") and b.get("part") == "01-first" and [p["name"] for p in b.get("parts", [])] == ["01-first", "02-second"] and b["parts"][0]["title"] == "The first part"
    ck["the part's words reach the page whole (its HTML too, as text)"] = b.get("parts") and "Hello <script>alert(1)</script></script><img src=x onerror=alert(2)>" in b["parts"][0]["text"]
    ck["HTML in a .md never stands in the page as HTML: every < in its data is \\u003c"] = "alert(1)</script>" not in html and "<img src=x onerror" not in html and "\\u003cscript>alert(1)\\u003c/script>" in html
    ck["the page has the guide's own Markdown reader and the skip link"] = "function mdRender" in html and "function mdParse" in html and 'class="skip-link"' in html
    st, hd, body = s.get("/api/guide")
    ck["/api/guide gives the parts' names and titles only, not their text (the ⌘K box)"] = st == 200 and json.loads(body) == {"parts": [{"name": "01-first", "title": "The first part"}, {"name": "02-second", "title": "The second part"}]}
    st, _, body = s.get("/guide")
    ck["/guide opens the first part"] = st == 200 and boot(body.decode("utf-8")).get("part") == "01-first"
    ck["another part by its name"] = s.get("/guide/02-second")[0] == 200
    for bad in ("/guide/../settings", "/guide/..%2F..%2Fbeside", "/guide/..%2Fbeside", "/guide/%2e%2e%2Fbeside", "/guide/..%5Cbeside", "/guide/a/b", "/guide/README", "/guide/.hidden",
                "/guide/01-first.md", "/guide/nothing-here", "/guide/03-out", "/guide/pictures/..%2F01-first.md", "/guide/pictures/../01-first.md", "/guide/pictures/out.png", "/guide/pictures/draw.svg", "/guide/pictures/none.png"):
        st, _, body = s.get(bad)
        ck[f"{bad} is refused (404), and nothing from outside the folder is sent"] = st == 404 and b"SECRET" not in body and b"Hello" not in body
    for p in ("/guide", "/guide/02-second"):
        ck[f"{p}: nothing of a file outside the folder is in it"] = b"SECRET" not in s.get(p)[2]
    if linked:
        ck["a shortcut (symbolic link) to a file outside docs/guide/ is never read, as a part or a picture"] = s.get("/guide/03-out")[0] == 404 and s.get("/guide/pictures/out.png")[0] == 404
    st, hd, body = s.get("/guide/pictures/pic.png")
    ck["a picture in pictures/ is sent, as a picture, kept private"] = st == 200 and body == PNG and hd.get("content-type") == "image/png" and hd.get("cache-control") == "private, no-cache" and hd.get("x-content-type-options") == "nosniff"
    for p in ("/guide", "/guide/01-first", "/guide/pictures/pic.png"):
        st, _, body = s.get(p, cookie=False)
        ck[f"{p} needs the secret, as /settings does"] = st == 401 and b"Hello" not in body
    s.stop()
    real = Server()
    st, _, body = real.get("/guide/02-the-chart")
    b = boot(body.decode("utf-8"))
    ck["the real guide: docs/guide/'s parts, in order, each with its title"] = st == 200 and b.get("part") == "02-the-chart" and len(b.get("parts", [])) >= 10 and b["parts"][0]["name"] == "01-opening-and-files" and any(p["title"] == "The chart: placing people" for p in b["parts"])
    ck["the real guide says where the guide page is and what the skip link does"] = "/guide" in json.dumps(b) and "Skip to the page" in json.dumps(b)
    st, hd, body = real.get("/guide/pictures/chart.webp")
    ck["the real guide's picture is sent"] = st == 200 and hd.get("content-type") == "image/webp" and len(body) > 1000
    real.stop()
    return ck


def guide_reader_group(prefix):
    r = subprocess.run(["node", os.path.join(HERE, "markdown_check.js")], capture_output=True, text=True, timeout=60)
    try:
        found = json.loads(r.stdout.strip().splitlines()[-1])
    except (ValueError, IndexError):
        return {"the Markdown reader's node checks ran (node " + (r.stderr.strip()[-300:] or "gave nothing") + ")": False}
    return {"the guide's Markdown reader: " + k: v for k, v in found.items()}
