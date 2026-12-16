#!/usr/bin/env python3
"""Rebuilds the Mac app in the mac-app folder from the sources in this folder (mac-app/src/):

    <Product name>.app                   the app (a window around the page, saving into the story folders in mac-app/user-data/)
    AI-IMPORT-SKILL.md                   the guide for AI agents, as a ready-made skill file next to the app

The product name is APP_NAME in the page (page/js/00-opening.js); the name of a story is data (meta.title in its data.json).
Your own files live in mac-app/user-data/ (one folder per story); this script never touches them.
This folder is the Mac app only: the website (and the local browser tool) is built from web/, which has its own copy of the page.

Run:  python3 mac-app/src/build.py        (needs the Xcode command line tools: swiftc, codesign, iconutil; Pillow for the icon)
Sources: page/ (the page: page.html joins style.css, ai-guide.md and js/*.js in order), main.swift (the app), storage-rules.json (the story format's rules).
"""
import glob, math, os, plistlib, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.abspath(__file__))
TL = os.path.dirname(SRC)                                   # the mac-app folder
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
    """The app icon as a data: address, for pages with no icon file beside them (the app's pages)."""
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


def home_html():
    """The stories screen, with the AI guide put in (its "Import a story" window offers it) and the app icon put in the page itself (the app has no icon file beside it)."""
    home = open(f"{SRC}/home.html", encoding="utf-8").read()
    g = ai_guide()
    assert home.count("<!--__AIGUIDE__-->") == 1 and "</script" not in g.lower() and "'''" not in g
    home = home.replace("<!--__AIGUIDE__-->", g)
    uri = icon_data_uri()
    assert home.count('src="icon-192.png"') == 1
    home = home.replace('src="icon-192.png"', f'src="{uri}"' if uri else 'src="" hidden')
    return home


def write_ai_guide(*dirs):
    """The guide for AI agents (how a story is kept, and how to import one word for word) lives in the page, which shows it under Legend and help; it is also written
    out as a ready-made skill file next to the app."""
    g = ai_guide()
    for d in dirs:
        with open(os.path.join(d, "AI-IMPORT-SKILL.md"), "w", encoding="utf-8") as f:
            f.write(g)


RULES_BEGIN, RULES_END = "rules: begin", "rules: end"
RULE_REGEXES = ("piecePath", "versionName", "loggedVersion", "fingerprint", "conflictedCopy", "suggestionSetName", "imageName", "presenceId", "storyFolder")


def rules_blocks():
    """The storage rules (storage-rules.json) as the Mac app writes them (Swift) and as the page reads its limits (JavaScript)."""
    import json
    r = json.load(open(f"{SRC}/storage-rules.json", encoding="utf-8"))
    for k in RULE_REGEXES:
        assert '"' not in r[k] and "#" not in r[k], k   # safe inside a Python r"…" and a Swift #"…"# string
    head = "{c} " + RULES_BEGIN + " (build.py writes this block from storage-rules.json: change the rules there, not here)"
    page = [head.format(c="//"),
            f"var MAX_SCENES = {r['maxScenes']}, MAX_TEXT = {r['maxText']}, MAX_NOTES = {r['maxNotes']}, MAX_NOTE = {r['maxNoteText']};   // how much a story may hold: never cut, a save past one is refused",
            "// " + RULES_END]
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
    return {"main.swift": "\n".join(sw), "page/js/02-arcs.js": "\n".join(page)}


def sync_rules(check=False):
    """Writes the storage rules into the app and the page (between their 'rules: begin' and 'rules: end' lines). check: only answer which are out of step."""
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
    open(f"{APP}/Contents/Resources/home.html", "w", encoding="utf-8").write(home_html())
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
    check_css()
    write_ai_guide(TL)
    build_app()
    print(f"\nDone: {APP}\nThe app finds its stories in the user-data folder next to it (mac-app/user-data).")
