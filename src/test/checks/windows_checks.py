"""Group "windows" of api_test.py: the app as someone on Windows gets it. SCRIPTORIUM_COMPUTER=windows makes any computer give
Windows' words and choices, so this runs on a Mac too; on a real Windows it is simply the app."""
import json
import os
import re
import shutil
import subprocess
import tempfile

from testkit import ON_WINDOWS
from storyfixtures import load_json, story, write_json


def stories(home):
    m = re.search(r"window.__LIB=(.*?);window.__TL_SERVER", home)
    return json.loads(m.group(1))["stories"]


def windows_group(Server, prefix):
    ck = {}
    lib = tempfile.mkdtemp(prefix=prefix)
    write_json(f"{lib}/tale/data.json", story("⌘Z in the Trash on this Mac"))
    s = Server(lib, env={"SCRIPTORIUM_COMPUTER": "windows"})
    home, page = (s.get(p)[2].decode("utf-8") for p in ("/", "/story/tale/chart"))
    own = "".join(s.get("/story/tale/" + v)[2].decode("utf-8") for v in ("chart", "scenes", "connections", "table", "writing", "map")).replace("⌘Z in the Trash on this Mac", "")
    left = re.findall(r".{0,30}[⌘⌥⇧⌃].{0,20}", own)
    ck["no key of a Mac's keyboard is left on a story's pages" + (": " + left[0] if left else "")] = not left
    ck["the keys are said as Windows says them (Ctrl+B, Ctrl+Shift+X, Alt-click; the shortcuts that can be changed say theirs in the page: dec24_keys3.js)"] = all(x in own for x in ("Ctrl+B while writing here", "Ctrl+Shift+X", "Alt-click", "Shift-click"))
    ck["the stories screen says where a deleted story goes on Windows"] = "to the Recycle Bin?" in home and "deleted-stories folder beside your stories" in home and "the Trash" not in home.replace("Z in the Trash on this Mac", "")
    ck["what the writer wrote is left exactly as it is"] = "⌘Z in the Trash on this Mac" in page and stories(home)[0]["title"] == "⌘Z in the Trash on this Mac"
    script = re.findall(r"<script>(.*?)</script>", page, re.S)
    f = f"{lib}/page.js"
    open(f, "w", encoding="utf-8").write(max(script, key=len))
    ck["the page's script still reads as a script with Windows' words in it"] = subprocess.run(["node", "--check", f], capture_output=True).returncode == 0
    os.remove(f)
    api = s.shelf
    for title, folder in (("Con", "con-story"), ("AUX!", "aux-story"), ("Com1", "com1-story"), ("Console", "console")):
        st, a = api({"type": "new", "title": title})
        ck[f"a story called {title} gets a folder Windows takes ({folder}), and opens"] = a == {"open": folder} and load_json(f"{lib}/{folder}/data.json", {}).get("meta", {}).get("title") == title and s.get(f"/story/{folder}/chart")[0] == 200
    odd = [s.get("/story/" + n + "/chart")[0] for n in ("tale.", "tale%20", "a%3Fb", "a%7Cb", "con")]
    ck["a name Windows can't hold is no story: the answer is 404, not an error"] = odd == [404] * 5
    if not ON_WINDOWS:   # (a pretend Windows has no Recycle Bin, as a network drive has none)
        for _ in range(2):
            api({"type": "delete", "folder": "console"})
            api({"type": "new", "title": "Console"})
        kept = f"{lib}/deleted-stories"
        ck["with no Recycle Bin a deleted story is kept whole in deleted-stories, a second one of the name beside it"] = all(load_json(f"{kept}/{n}/data.json", {}).get("meta", {}).get("title") == "Console" for n in ("console", "console 2"))
        ck["and is not listed as a story"] = sorted(x["folder"] for x in stories(s.get("/")[2].decode("utf-8"))) == ["aux-story", "com1-story", "con-story", "console", "tale"]
    else:
        st, a = api({"type": "delete", "folder": "console"})
        ck["a deleted story leaves the stories folder"] = a == {"ok": True} and not os.path.exists(f"{lib}/console")
    s.stop()
    s = Server(lib, env={"SCRIPTORIUM_COMPUTER": "mac"})
    page = s.get("/story/tale/chart")[2].decode("utf-8")
    ck["on a Mac the words stay a Mac's"] = "⌘B while writing here" in page and "Ctrl+B while writing here" not in page
    s.stop()
    shutil.rmtree(lib, ignore_errors=True)
    return ck
