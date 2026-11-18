#!/usr/bin/env python3
"""Rebuilds everything in the Scriptorium folder from the sources in this folder:

    scriptorium.py                          the command-line tool, with the page embedded
    <Product name>.app                   the app (a window around the page, saving straight into user-data/data.json)

The product name is APP_NAME in template.html; the name of the story is data (meta.title in user-data/data.json).
Your own files (data.json, backups/, the read-only story.html copy) live in user-data/; this script never touches them
except to refresh the read-only copy.

Run:  python3 app-src/build.py        (needs the Xcode command line tools: swiftc, codesign, iconutil)
Sources: template.html (the page), main.swift (the app), scriptorium.src.py (the command-line tool).
"""
import math, os, plistlib, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.abspath(__file__))
TL = os.path.dirname(SRC)                                   # the Scriptorium folder
PRODUCT = re.search(r"var APP_NAME = '([^']+)'", open(f"{SRC}/template.html", encoding="utf-8").read()).group(1)   # the product's name lives in the page
APP = os.path.join(TL, PRODUCT + ".app")
NAME = re.sub(r"[^A-Za-z0-9]", "", PRODUCT) or "Scriptorium"


def step(msg):
    print(f"- {msg}")


def check_css():
    """A stray or unclosed rule in the page's stylesheet silently breaks every rule after it (it once turned the chart black), so refuse to build one."""
    import re
    tpl = open(f"{SRC}/template.html", encoding="utf-8").read()
    css = re.sub(r"/\*[\s\S]*?\*/", "", re.search(r"<style>([\s\S]*?)</style>", tpl).group(1))
    if css.count("{") != css.count("}"):
        raise SystemExit("CSS problem: the braces of the page's stylesheet do not balance (a rule is left open or closed twice)")


def embed_script():
    s = open(f"{SRC}/scriptorium.src.py", encoding="utf-8").read()
    tpl = open(f"{SRC}/template.html", encoding="utf-8").read()
    marker = "PAGE = None  # __PAGE__ (filled in when this script is packaged)"
    home = open(f"{SRC}/home.html", encoding="utf-8").read()
    demo = open(f"{SRC}/demo-story.json", encoding="utf-8").read()
    assert "'''" not in home and "'''" not in demo
    assert s.count(marker) == 1 and "\'\'\'" not in tpl
    s = s.replace(marker, "# The editor page (HTML + CSS + JS). __TOKEN__ and __DATA__ are filled in when the page is written or served.\nPAGE = r\'\'\'" + tpl + "\'\'\'")
    s = s.replace("HOME = None  # __HOME__ (the stories screen, filled in when this script is packaged)", "HOME = r'''" + home + "'''").replace("DEMO = None  # __DEMO__ (the names-only example story, filled in when this script is packaged)", "DEMO = r'''" + demo + "'''")
    s = s.replace('PRODUCT_NAME = "Scriptorium"', f"PRODUCT_NAME = {PRODUCT!r}")
    open(f"{TL}/scriptorium.py", "w", encoding="utf-8").write(s)
    subprocess.run([sys.executable, f"{TL}/scriptorium.py", "--build"], check=True, stdout=subprocess.DEVNULL)


def make_icon(iconset):
    try:
        from PIL import Image, ImageDraw
    except ImportError:
        return False
    K, S = 2, 1024
    W = S * K
    img = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    m, size, r = 100 * K, W - 200 * K, 185 * K
    grad = Image.new("RGBA", (size, size))
    gd = ImageDraw.Draw(grad)
    for y in range(size):
        t = y / size
        gd.line([(0, y), (size, y)], fill=(int(36 - 20 * t), int(36 - 20 * t), int(40 - 22 * t), 255))
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=r, fill=255)
    img.paste(grad, (m, m), mask)
    d = ImageDraw.Draw(img)
    cols = [(57, 135, 229), (217, 89, 38), (25, 158, 112), (201, 133, 0), (213, 81, 129), (144, 133, 233)]
    starts = [300 + i * 85 for i in range(6)]
    bundle = [512 + (i - 2.5) * 30 for i in range(6)]
    ends = [300 + p * 85 for p in (4, 1, 5, 0, 3, 2)]
    xl, xm, xr = 190, 512, 834

    def bez(p0, p1, p2, p3, n=260):
        for k in range(n + 1):
            t = k / n
            u = 1 - t
            yield (u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0],
                   u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1])

    for i, c in enumerate(cols):
        for (xa, ya, xb, yb) in ((xl, starts[i], xm, bundle[i]), (xm, bundle[i], xr, ends[i])):
            dx = (xb - xa) * 0.5
            for (px, py) in bez((xa, ya), (xa + dx, ya), (xb - dx, yb), (xb, yb)):
                rr = 12 * K
                d.ellipse([px * K - rr, py * K - rr, px * K + rr, py * K + rr], fill=c + (255,))
    for i, c in enumerate(cols):
        for (px, py) in ((xl, starts[i]), (xm, bundle[i]), (xr, ends[i])):
            ro, ri = 25 * K, 17 * K
            d.ellipse([px * K - ro, py * K - ro, px * K + ro, py * K + ro], fill=(24, 24, 27, 255))
            d.ellipse([px * K - ri, py * K - ri, px * K + ri, py * K + ri], fill=c + (255,))
    master = img.resize((S, S), Image.LANCZOS)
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
                    "-framework", "Cocoa", "-framework", "WebKit", "-framework", "UniformTypeIdentifiers"], check=True)
    assert APP.endswith(".app") and os.path.dirname(APP) == TL
    if os.path.exists(APP):
        shutil.rmtree(APP)
    os.makedirs(f"{APP}/Contents/MacOS")
    os.makedirs(f"{APP}/Contents/Resources")
    shutil.copy2(f"{work}/{NAME}", f"{APP}/Contents/MacOS/{NAME}")
    shutil.copy2(f"{SRC}/template.html", f"{APP}/Contents/Resources/template.html")
    shutil.copy2(f"{SRC}/home.html", f"{APP}/Contents/Resources/home.html")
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
    step("writing scriptorium.py and user-data/story.html from the page source")
    check_css()
    embed_script()
    build_app()
    print(f"\nDone: {APP}\nThe app finds its data in the user-data folder next to it.")
