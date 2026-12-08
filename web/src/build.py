#!/usr/bin/env python3
"""Rebuilds everything in the Scriptorium folder from the sources in this folder:

    scriptorium.py                          the command-line tool, with the page embedded
    web/                                    the static web version (plain files, no server; stories live in a folder on the author's computer)
    <Product name>.app                   the app (a window around the page, saving straight into user-data/data.json)

The product name is APP_NAME in the page (page/js/00-opening.js); the name of the story is data (meta.title in user-data/data.json).
Your own files (data.json, backups/, images/) live in user-data/; this script never touches them.

Run:  python3 app-src/build.py        (needs the Xcode command line tools: swiftc, codesign, iconutil)
Sources: page/ (the page: page.html joins style.css, ai-guide.md and js/*.js in order), main.swift (the app), scriptorium.src.py (the command-line tool).
"""
import glob, math, os, plistlib, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.abspath(__file__))
TL = os.path.dirname(SRC)                                   # the Scriptorium folder
PAGE_DIR = os.path.join(SRC, "page")
INCLUDE = re.compile(r"<!--#include ([\w./-]+)-->\n")


def page_html():
    """The story page, one file as every version serves it: page/page.html with each <!--#include part--> line replaced by that part
    (style.css, ai-guide.md, js/NN-*.js). The parts are small files to edit; the page they make is the same single page as before."""
    def part(m):
        f = os.path.join(PAGE_DIR, m.group(1))
        if not os.path.isfile(f) or os.path.dirname(os.path.abspath(f)).find(PAGE_DIR) != 0:
            raise SystemExit(f"page/page.html includes {m.group(1)}, which is not a file in page/")
        text = open(f, encoding="utf-8").read()
        if not text.endswith("\n"):
            raise SystemExit(f"page/{m.group(1)} must end with a line break")
        return text
    html = INCLUDE.sub(part, open(os.path.join(PAGE_DIR, "page.html"), encoding="utf-8").read())
    listed = set(INCLUDE.findall(open(os.path.join(PAGE_DIR, "page.html"), encoding="utf-8").read()))
    stray = [f for f in sorted(glob.glob(os.path.join(PAGE_DIR, "js", "*.js"))) if os.path.relpath(f, PAGE_DIR) not in listed]
    if stray:   # a part that is not in the page would silently do nothing
        raise SystemExit("These files in page/js/ are not included by page/page.html: " + ", ".join(os.path.basename(f) for f in stray))
    return html


PRODUCT = re.search(r"var APP_NAME = '([^']+)'", page_html()).group(1)   # the product's name lives in the page
APP = os.path.join(TL, PRODUCT + ".app")
NAME = re.sub(r"[^A-Za-z0-9]", "", PRODUCT) or "Scriptorium"


def step(msg):
    print(f"- {msg}")


def check_css():
    """A stray or unclosed rule in the page's stylesheet silently breaks every rule after it (it once turned the chart black), so refuse to build one."""
    css = re.sub(r"/\*[\s\S]*?\*/", "", open(os.path.join(PAGE_DIR, "style.css"), encoding="utf-8").read())
    if css.count("{") != css.count("}"):
        raise SystemExit("CSS problem: the braces of the page's stylesheet do not balance (a rule is left open or closed twice)")


def embed_script():
    s = open(f"{SRC}/scriptorium.src.py", encoding="utf-8").read()
    tpl = page_html()
    marker = "PAGE = None  # __PAGE__ (filled in when this script is packaged)"
    home = home_html(inline_icon=True)
    demo = open(f"{SRC}/demo-story.json", encoding="utf-8").read()
    assert "'''" not in home and "'''" not in demo
    assert s.count(marker) == 1 and "\'\'\'" not in tpl
    s = s.replace(marker, "# The editor page (HTML + CSS + JS). __TOKEN__ and __DATA__ are filled in when the page is written or served.\nPAGE = r\'\'\'" + tpl + "\'\'\'")
    s = s.replace("HOME = None  # __HOME__ (the stories screen, filled in when this script is packaged)", "HOME = r'''" + home + "'''").replace("DEMO = None  # __DEMO__ (the names-only example story, filled in when this script is packaged)", "DEMO = r'''" + demo + "'''")
    s = s.replace('PRODUCT_NAME = "Scriptorium"', f"PRODUCT_NAME = {PRODUCT!r}")
    icon_b64 = (icon_data_uri(192) or ",").split(",", 1)[1]   # the icon, for the browser version's tab
    s = s.replace("ICON = None  # __ICON__ (the app icon as base64 PNG, filled in when this script is packaged)", f'ICON = "{icon_b64}"')
    open(f"{TL}/scriptorium.py", "w", encoding="utf-8").write(s)


SETTINGS = os.path.join(TL, "settings.txt")   # the host's own settings (not in git); web-settings.txt is the template it is made from
SETTING_KEYS = ("googleClientId", "feedbackUrl", "contactEmail", "googleSignInScript", "googleDriveApi", "googleDriveUpload")


def read_settings(path):
    """Reads settings.txt (name = value per line, # for notes). Returns (settings, notes about anything ignored). A missing file is made from the template."""
    if not os.path.exists(path):
        shutil.copyfile(f"{SRC}/web-settings.txt", path)
    cfg, notes = {k: "" for k in SETTING_KEYS}, []
    for n, line in enumerate(open(path, encoding="utf-8").read().splitlines(), 1):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        k, eq, v = line.partition("=")
        k, v = k.strip(), v.strip()
        if not eq or k not in SETTING_KEYS:
            notes.append(f"line {n} ignored (not a known setting: {line[:40]})")
        elif k in ("feedbackUrl", "googleSignInScript", "googleDriveApi", "googleDriveUpload") and v and not re.fullmatch(r"https://[^\s\"'<>]+", v):
            notes.append(f"{k} ignored (it must be an https:// address)")
        elif k == "contactEmail" and v and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", v):
            notes.append("contactEmail ignored (not an email address)")
        elif k == "googleClientId" and v and not re.fullmatch(r"[\w.-]+", v):
            notes.append("googleClientId ignored (it should look like 123-abc.apps.googleusercontent.com)")
        else:
            cfg[k] = v
    return cfg, notes


def config_js(cfg):
    """The runtime settings file the pages load: window.SCRIPTORIUM_CONFIG, written from settings.txt."""
    import json
    body = ",\n".join(f"  {k}: {json.dumps(cfg[k]).replace('<', chr(92) + 'u003c')}" for k in SETTING_KEYS)
    feedback = ("  // the feedback form's address, only if it is a plain https link ('' when none is set): the one check every page uses\n"
                "  feedback: function () { var u = this.feedbackUrl; return typeof u === 'string' && /^https:\\/\\/[^\\s\"'\\u003c>]+$/.test(u) ? u : ''; }")
    return "/* Written by build.py from settings.txt. Edit settings.txt, not this file: a rebuild replaces it. */\nwindow.SCRIPTORIUM_CONFIG = {\n" + body + ",\n" + feedback + "\n};\n"


def make_section_pages(out):
    """Named addresses: /homepage/features, /privacy/google-drive and so on. Each is a real file (so any static host serves it, no rewrite rules) that is the same page,
    which the page itself scrolls to that section when it opens. They are marked noindex so search engines list the page once."""
    for gone in ("app.html",):   # names an earlier build used
        if os.path.exists(f"{out}/{gone}"):
            os.remove(f"{out}/{gone}")
    for d in ("homepage", "privacy"):   # forget the pages of an earlier build
        shutil.rmtree(f"{out}/{d}", ignore_errors=True)
    for base, page in (("homepage", "index.html"), ("privacy", "privacy.html")):
        html = open(f"{out}/{page}", encoding="utf-8").read()
        copy = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="robots" content="noindex">', 1)
        routes = re.findall(r'data-route="([\w-]+)"', html)
        if base == "homepage":
            open(f"{out}/homepage.html", "w", encoding="utf-8").write(copy)   # /homepage is the front page too
        os.makedirs(f"{out}/{base}", exist_ok=True)
        for r in routes:
            open(f"{out}/{base}/{r}.html", "w", encoding="utf-8").write(copy)


def ai_guide():
    """The guide for AI agents, as Markdown (page/ai-guide.md; the page shows it under Legend and help)."""
    return open(os.path.join(PAGE_DIR, "ai-guide.md"), encoding="utf-8").read().strip() + "\n"


_MASTER = []


def master_icon():
    """The app's icon at full size (drawn once per build, from the design named in icon.txt; None without Pillow)."""
    if not _MASTER:
        sys.path.insert(0, SRC)
        try:
            import icons
            _MASTER.append(icons.render())
        except ImportError:
            _MASTER.append(None)
    return _MASTER[0]


def icon_data_uri(px=96):
    """The app icon as a data: address, for pages with no icon file beside them (the Mac app and the local server)."""
    try:
        import base64, io
        from PIL import Image
        master = master_icon()
        if master is None:
            return None
        buf = io.BytesIO(); master.resize((px, px), Image.LANCZOS).save(buf, "PNG")
        return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()
    except ImportError:
        return None


def home_html(inline_icon=False):
    """The stories screen, with the AI guide put in (its "Import a story" window offers it). inline_icon: the app icon is put in the page itself (the Mac app and
    the local server have no icon file beside the page; the website has icon-192.png)."""
    home = open(f"{SRC}/home.html", encoding="utf-8").read()
    g = ai_guide()
    assert home.count("<!--__AIGUIDE__-->") == 1 and "</script" not in g.lower() and "'''" not in g
    home = home.replace("<!--__AIGUIDE__-->", g)
    if inline_icon:
        uri = icon_data_uri()
        assert home.count('src="icon-192.png"') == 1
        home = home.replace('src="icon-192.png"', f'src="{uri}"' if uri else 'src="" hidden')
    return home


def md_html(md):
    """The little Markdown the guide uses (headings, paragraphs, lists, tables, code blocks, `code`, **bold**), as HTML for the website's import page."""
    import html as H
    md = re.sub(r"\A---\n.*?\n---\n", "", md, flags=re.S)   # the skill's header is for agents
    def inline(t):
        t = H.escape(t, quote=False)
        t = re.sub(r"`([^`]+)`", lambda m: "<code>" + m.group(1) + "</code>", t)
        return re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", t)
    out, lines, i = [], md.split("\n"), 0
    while i < len(lines):
        ln = lines[i]
        if ln.startswith("```"):
            j = i + 1
            while j < len(lines) and not lines[j].startswith("```"):
                j += 1
            out.append("<pre><code>" + H.escape("\n".join(lines[i + 1:j]), quote=False) + "</code></pre>"); i = j + 1; continue
        m = re.match(r"(#{1,3}) (.*)", ln)
        if m:
            out.append(f"<h{len(m.group(1))}>{inline(m.group(2))}</h{len(m.group(1))}>"); i += 1; continue
        if ln.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                cells = [c.strip() for c in re.split(r"(?<!\\)\|", lines[i].strip()[1:-1])]
                if not all(re.fullmatch(r":?-+:?", c) for c in cells):
                    rows.append(cells)
                i += 1
            out.append('<div class="tbl"><table><tr>' + "".join(f"<th>{inline(c)}</th>" for c in rows[0]) + "</tr>" + "".join("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>" for r in rows[1:]) + "</table></div>")
            continue
        m = re.match(r"(\s*)(-|\d+\.) (.*)", ln)
        if m:
            tag = "ol" if m.group(2)[0].isdigit() else "ul"; items = []
            while i < len(lines):
                m2 = re.match(r"(\s*)(-|\d+\.) (.*)", lines[i])
                if not m2:
                    break
                items.append(("  " if m2.group(1) else "") + inline(m2.group(3))); i += 1
            html_items, nested = [], []
            for it in items:   # one level of nesting, as the guide uses
                if it.startswith("  "):
                    nested.append(it[2:])
                else:
                    if nested:
                        html_items[-1] += "<ul>" + "".join(f"<li>{x}</li>" for x in nested) + "</ul>"; nested = []
                    html_items.append(it)
            if nested:
                html_items[-1] += "<ul>" + "".join(f"<li>{x}</li>" for x in nested) + "</ul>"
            out.append(f"<{tag}>" + "".join(f"<li>{x}</li>" for x in html_items) + f"</{tag}>"); continue
        if ln.strip():
            para = [ln]; i += 1
            while i < len(lines) and lines[i].strip() and not re.match(r"(#{1,3} |```|\||\s*(-|\d+\.) )", lines[i]):
                para.append(lines[i]); i += 1
            out.append("<p>" + inline(" ".join(para)) + "</p>"); continue
        i += 1
    return "\n".join(out)


def write_ai_guide(*dirs):
    """The guide for AI agents (how a story is kept, and how to import one word for word) lives in the page, which shows it under Legend and help; it is also written
    out as a ready-made skill file next to the app and in the web version."""
    g = ai_guide()
    for d in dirs:
        with open(os.path.join(d, "AI-IMPORT-SKILL.md"), "w", encoding="utf-8") as f:
            f.write(g)


def doc_page(name):
    """A text page of the website (/privacy, /import) with the look they share (web-doc.css) put into its <style>."""
    page = open(f"{SRC}/{name}", encoding="utf-8").read()
    assert page.count("/*__DOC_CSS__*/") == 1, name
    return page.replace("/*__DOC_CSS__*/\n", open(f"{SRC}/web-doc.css", encoding="utf-8").read().split("\n", 1)[1])


RULES_BEGIN, RULES_END = "rules: begin", "rules: end"
RULE_REGEXES = ("piecePath", "versionName", "loggedVersion", "fingerprint", "conflictedCopy", "suggestionSetName", "imageName", "presenceId", "storyFolder")


def rules_blocks():
    """The storage rules (storage-rules.json) as each engine writes them: Python, JavaScript (the web store) and Swift (the Mac app)."""
    import json
    r = json.load(open(f"{SRC}/storage-rules.json", encoding="utf-8"))
    for k in RULE_REGEXES:
        assert '"' not in r[k] and "#" not in r[k], k   # safe inside a Python r"…" and a Swift #"…"# string
    icase = {"conflictedCopy"}
    py_names = {"piecePath": "PIECE_OK", "versionName": "VERSION_OK", "loggedVersion": "LOGGED", "fingerprint": "FP_OK", "conflictedCopy": "COPY_OF", "suggestionSetName": "SUGGEST_OK", "imageName": "IMAGE_OK", "presenceId": "PRESENCE_ID", "storyFolder": "FOLDER_OK"}
    head = "{c} " + RULES_BEGIN + " (build.py writes this block from storage-rules.json: change the rules there, not here)"
    py = [head.format(c="#"),
          f"PIECE_DIRS = {tuple(r['pieceDirs'])!r}",
          f"OLD_PIECE_DIRS = {tuple(r['oldPieceDirs'])!r}"]
    py += [f'{py_names[k]} = re.compile(r"{r[k]}"' + (", re.I)" if k in icase else ")") for k in RULE_REGEXES]
    py += [f"LOCK_NAME, LOCK_MS = {r['lockFile']!r}, {r['lockMs']}",
           f"TOMB = {r['removedMark'].encode()!r}",
           f"SUGGEST_DIR, PRESENCE_DIR, PRESENCE_OLD = {r['suggestionsFolder']!r}, {r['presenceFolder']!r}, {r['presenceStaleSeconds']}",
           f"VERSIONS_KEPT, BACKUPS_KEPT, MAX_FILE, MAX_SAVE = {r['versionsKept']}, {r['backupsKept']}, {r['maxFileSize']}, {r['maxSaveSize']}",
           f"MAX_SCENES, MAX_TEXT, MAX_NOTES, MAX_NOTE = {r['maxScenes']}, {r['maxText']}, {r['maxNotes']}, {r['maxNoteText']}",
           "# " + RULES_END]
    page = [head.format(c="//"),
            f"var MAX_SCENES = {r['maxScenes']}, MAX_TEXT = {r['maxText']}, MAX_NOTES = {r['maxNotes']}, MAX_NOTE = {r['maxNoteText']};   // how much a story may hold: never cut, a save past one is refused",
            "// " + RULES_END]
    q = lambda s: "'" + s.replace("\\", "\\\\").replace("'", "\\'") + "'"
    lit = lambda k: "/" + r[k].replace("/", "\\/") + "/" + ("i" if k in icase else "")
    js = ["  " + head.format(c="//"),
          "  var PIECE_DIRS = [" + ", ".join(q(x) for x in r["pieceDirs"]) + "], OLD_PIECE_DIRS = [" + ", ".join(q(x) for x in r["oldPieceDirs"]) + "];"]
    js += [f"  var {py_names[k]} = {lit(k)};" for k in RULE_REGEXES]
    js += [f"  var LOCK = {q(r['lockFile'])}, LOCK_MS = {r['lockMs']}, TOMB = {q(r['removedMark'])};",
           f"  var SUGGEST_DIR = {q(r['suggestionsFolder'])}, PRESENCE_DIR = {q(r['presenceFolder'])}, PRESENCE_OLD_MS = {r['presenceStaleSeconds'] * 1000};",
           f"  var VERSIONS_KEPT = {r['versionsKept']}, BACKUPS_KEPT = {r['backupsKept']}, MAX_FILE = {r['maxFileSize']}, MAX_SAVE = {r['maxSaveSize']};",
           "  // " + RULES_END]
    sq = lambda s: '"' + s.replace("\\", "\\\\").replace('"', '\\"') + '"'
    sw = [head.format(c="//"),
          "enum Rules {",
          "    static let pieceDirs = [" + ", ".join(sq(x) for x in r["pieceDirs"]) + "]",
          "    static let oldPieceDirs = [" + ", ".join(sq(x) for x in r["oldPieceDirs"]) + "]"]
    sw += [f'    static let {k} = #"{r[k]}"#' for k in RULE_REGEXES]   # (Swift uses the rules' own names)
    sw += [f"    static let lockFile = {sq(r['lockFile'])}, lockMs = {float(r['lockMs'])}",
           f"    static let removedMark = {sq(r['removedMark'])}",
           f"    static let suggestionsFolder = {sq(r['suggestionsFolder'])}, presenceFolder = {sq(r['presenceFolder'])}, presenceStaleSeconds = {float(r['presenceStaleSeconds'])}",
           f"    static let versionsKept = {r['versionsKept']}, backupsKept = {r['backupsKept']}, maxFileSize = {r['maxFileSize']}, maxSaveSize = {r['maxSaveSize']}",
           "}",
           "// " + RULES_END]
    return {"scriptorium.src.py": "\n".join(py), "webstore.js": "\n".join(js), "main.swift": "\n".join(sw), "page/js/02-arcs.js": "\n".join(page)}


def sync_rules(check=False):
    """Writes the storage rules into the three engines (between their 'rules: begin' and 'rules: end' lines). check: only answer which are out of step."""
    stale = []
    for name, block in rules_blocks().items():
        text = open(f"{SRC}/{name}", encoding="utf-8").read()
        a = text.index(RULES_BEGIN); a = text.rindex("\n", 0, a) + 1
        b = text.index(RULES_END, a); b = text.index("\n", b)
        if text[a:b] != block:
            stale.append(name)
            if not check:
                open(f"{SRC}/{name}", "w", encoding="utf-8").write(text[:a] + block + text[b:])
                print(f"  {name}: storage rules brought in step with storage-rules.json")
    return stale


FP_BEGIN, FP_END = "/* fingerprint: begin", "/* fingerprint: end */"


def sync_fingerprint():
    """The SHA-256 fingerprint code lives once, in the page (page/js/16-fingerprints.js); the web store (webstore.js) gets a copy of that block, so the two always agree."""
    tpl = page_html()
    i, j = tpl.index(FP_BEGIN), tpl.index(FP_END) + len(FP_END)
    block = "".join("  " + ln if ln.strip() else ln for ln in tpl[i:j].splitlines(True))
    ws = open(f"{SRC}/webstore.js", encoding="utf-8").read()
    a, b = ws.index("  " + FP_BEGIN), ws.index(FP_END) + len(FP_END)
    if ws[a:b] != block:
        open(f"{SRC}/webstore.js", "w", encoding="utf-8").write(ws[:a] + block + ws[b:])
        print("  webstore.js: fingerprint code brought in step with the page")


def build_web():
    """The static web version: a folder of plain files (no server) that can be put on any free static host. Stories are kept in a folder on the author's own computer."""
    out = os.path.join(TL, "web")
    os.makedirs(out, exist_ok=True)
    # everything is made again from the sources, so nothing left in web/ (a test file, a debug copy) is ever published; the pictures, clips and icons
    # are tidied by their own steps below (they need Pillow or recorded clips, so they are kept when those are missing)
    for old in os.listdir(out):
        if old in ("img", "video", "favicon.png", "apple-touch-icon.png", "icon-192.png", "icon-512.png"):
            continue
        p = os.path.join(out, old)
        shutil.rmtree(p) if os.path.isdir(p) and not os.path.islink(p) else os.remove(p)
    for src, dst in (("web-landing.html", "index.html"), ("web-shell.html", "choose-story.html"), ("web-headers.txt", "_headers"), ("web-404.html", "404.html"), ("webstore.js", "webstore.js"), ("web-site.js", "site.js"), ("webdrive.js", "webdrive.js"), ("demo-story.json", "demo-story.json")):
        shutil.copyfile(f"{SRC}/{src}", f"{out}/{dst}")
    open(f"{out}/story-page.html", "w", encoding="utf-8").write(page_html())
    open(f"{out}/home-page.html", "w", encoding="utf-8").write(home_html())
    open(f"{out}/privacy.html", "w", encoding="utf-8").write(doc_page("web-privacy.html"))
    open(f"{out}/import.html", "w", encoding="utf-8").write(doc_page("web-import.html").replace("<!--__GUIDE__-->", md_html(ai_guide())))   # /import: how to bring a story in with an AI assistant, and the guide itself
    make_section_pages(out)
    write_ai_guide(out, TL)
    shots = {"chart": "22-chart", "connections": "18-relationships", "callbacks": "16-callbacks", "export": "13-export", "light": "15-light-theme"}
    try:   # the front page's pictures: the guide's screenshots, as light WebP files
        from PIL import Image
        os.makedirs(f"{out}/img", exist_ok=True)
        for old in glob.glob(f"{out}/img/*"):   # pictures a page no longer uses
            if os.path.basename(old)[:-5] not in shots:
                os.remove(old)
        for name, src in shots.items():
            im = Image.open(f"{TL}/docs/screenshots/{src}.png").convert("RGB")
            assert im.size == (1500, 937), (src, im.size)   # the page gives these sizes to the browser, so layout does not jump
            im.save(f"{out}/img/{name}.webp", "WEBP", quality=86, method=6)
    except ImportError:
        print("  (Pillow is missing: the front page's pictures were not made)")
    clips = sorted(glob.glob(f"{TL}/docs/videos/*.mp4"))   # the short feature clips (recorded by tests/make-videos.py) and their posters
    if clips:
        os.makedirs(f"{out}/video", exist_ok=True)
        for old in glob.glob(f"{out}/video/*"):
            os.remove(old)
        for f in clips:
            shutil.copyfile(f, f"{out}/video/{os.path.basename(f)}")
            shutil.copyfile(f.replace(".mp4", "-poster.webp"), f"{out}/video/{os.path.basename(f).replace('.mp4', '-poster.webp')}")
    else:
        print("  (no clips in docs/videos: run python3 tests/make-videos.py to record them)")
    master = master_icon()   # the same icon as the Mac app: tab icon and home-screen icons
    if master is not None:
        from PIL import Image
        for name, px in (("favicon.png", 64), ("apple-touch-icon.png", 180), ("icon-192.png", 192), ("icon-512.png", 512)):
            master.resize((px, px), Image.LANCZOS).save(f"{out}/{name}")
    cfg, notes = read_settings(SETTINGS)   # every outside address and host-specific value comes from settings.txt, never from the code
    for n in notes:
        step("settings.txt: " + n)
    open(f"{out}/config.js", "w", encoding="utf-8").write(config_js(cfg))
    step("wrote web/ (the static web version: upload this folder to any static host)")


def make_icon(iconset):
    """The Mac app's icon, from the design named in icon.txt (see icons.py)."""
    master = master_icon()
    if master is None:
        return False
    from PIL import Image
    os.makedirs(iconset, exist_ok=True)
    for base in (16, 32, 128, 256, 512):
        master.resize((base, base), Image.LANCZOS).save(f"{iconset}/icon_{base}x{base}.png")
        master.resize((base * 2, base * 2), Image.LANCZOS).save(f"{iconset}/icon_{base}x{base}@2x.png")
    return True


def build_app():
    work = tempfile.mkdtemp(prefix="scriptorium-build-")
    swift = open(f"{SRC}/main.swift", encoding="utf-8").read()
    open(f"{work}/main.swift", "w", encoding="utf-8").write(swift)
    step("compiling the app (Swift, system frameworks only)")
    subprocess.run(["swiftc", "-swift-version", "5", "-O", "-target", "arm64-apple-macos12.0", "-o", f"{work}/{NAME}", f"{work}/main.swift",
                    "-framework", "Cocoa", "-framework", "WebKit", "-framework", "UniformTypeIdentifiers", "-framework", "CryptoKit"], check=True)
    assert APP.endswith(".app") and os.path.dirname(APP) == TL
    if os.path.exists(APP):
        shutil.rmtree(APP)
    os.makedirs(f"{APP}/Contents/MacOS")
    os.makedirs(f"{APP}/Contents/Resources")
    shutil.copy2(f"{work}/{NAME}", f"{APP}/Contents/MacOS/{NAME}")
    open(f"{APP}/Contents/Resources/template.html", "w", encoding="utf-8").write(page_html())
    open(f"{APP}/Contents/Resources/home.html", "w", encoding="utf-8").write(home_html(inline_icon=True))
    shutil.copy2(f"{SRC}/demo-story.json", f"{APP}/Contents/Resources/demo-story.json")   # the example story offered by "New story"
    plist = {
        "CFBundleName": PRODUCT, "CFBundleDisplayName": PRODUCT,
        "CFBundleIdentifier": "local.scriptorium", "CFBundleExecutable": NAME, "CFBundlePackageType": "APPL",
        "CFBundleShortVersionString": "1.0", "CFBundleVersion": "1", "LSMinimumSystemVersion": "12.0",
        "NSHighResolutionCapable": True, "NSPrincipalClass": "NSApplication",
        "LSApplicationCategoryType": "public.app-category.productivity",
        "NSSupportsSuddenTermination": False, "NSSupportsAutomaticTermination": False,
        "NSDesktopFolderUsageDescription": "Your stories are kept in the user-data folder next to the app, if that folder is on the Desktop.",
        "NSDocumentsFolderUsageDescription": "Your stories are kept in the user-data folder next to the app.",
    }
    iconset = f"{work}/AppIcon.iconset"
    if make_icon(iconset) and subprocess.run(["iconutil", "-c", "icns", iconset, "-o", f"{APP}/Contents/Resources/AppIcon.icns"]).returncode == 0:
        plist["CFBundleIconFile"] = "AppIcon"
        step("drew the app icon")
    else:
        step("no icon (Pillow missing): the app keeps the default one")
    with open(f"{APP}/Contents/Info.plist", "wb") as f:
        plistlib.dump(plist, f)
    step("signing (ad-hoc, so macOS will run it)")
    subprocess.run(["codesign", "--force", "--deep", "--sign", "-", APP], check=True, stderr=subprocess.DEVNULL)
    subprocess.run(["codesign", "--verify", "--deep", "--strict", APP], check=True)
    shutil.rmtree(work)


if __name__ == "__main__":
    sync_rules()
    sync_fingerprint()
    if "--web" in sys.argv:   # only the static web version (no app rebuild)
        check_css()
        build_web()
        raise SystemExit(0)
    step("writing scriptorium.py from the page source")
    check_css()
    embed_script()
    build_web()
    build_app()
    print(f"\nDone: {APP}\nThe app finds its data in the user-data folder next to it.")
