"""Group "flags" of api_test.py: Site Settings > Feature flags (/api/feature-flags). A part turned off is gone from the page and its requests
are not answered, the story keeps what was written with it, and the switch is kept."""
import json
import os
import re
import shutil
import tempfile

from storyfixtures import story, write_layout4


def flags_group(Server, prefix):
    ck, lib = {}, tempfile.mkdtemp(prefix=prefix)
    write_layout4(f"{lib}/tale", story())

    def ask(s, change=None, **k):
        st, _, data = s.req("POST" if change is not None else "GET", "/api/feature-flags", change, **k)
        try:
            return st, {r["id"]: r for r in json.loads(data).get("addons", [])}
        except ValueError:
            return st, {}

    def page(s):
        return s.get("/story/tale/scenes")[2].decode("utf-8")
    s = Server(lib)
    try:
        st, rows = ask(s)
        ck["every add-on has a switch, on at first"] = st == 200 and len(rows) == 8 and all(r["on"] and r["present"] and not r["locked"] and r["name"] and r["what"] for r in rows.values())
        ck["the page has the part while it is on"] = "function buildBoard(" in page(s)
        st, rows = ask(s, {"id": "scene-board", "on": False})
        ck["a switch turns a part off"] = st == 200 and not rows["scene-board"]["on"] and rows["connections"]["on"]
        p = page(s)
        ck["the page is then made without it, and told why"] = "function buildBoard(" not in p and '"off": ["scene-board"]' in p.replace('"off":["', '"off": ["')
        ask(s, {"id": "ai-agents", "on": False})
        call = s.post("/api/stories/tale/addons/suggestions", {})
        ck["the server does not answer for a part that is off"] = "Unknown request" in str(call)
        ck["a switch that is unclear or for nothing is refused"] = ask(s, {"id": "scene-board"})[0] == 400 and ask(s, {"id": "nope", "on": True})[0] == 404
        ck["a stranger can neither read nor move the switches"] = ask(s, cookie=False)[0] in (401, 403) and ask(s, {"id": "maps", "on": False}, cookie=False)[0] in (401, 403)
        ck["another site cannot move them"] = ask(s, {"id": "maps", "on": False}, headers={"X-TL": ""})[0] in (400, 403) and ask(s)[1]["maps"]["on"]
        shipped = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "src", "main", "resources", "configs", "features", "feature-flags.json"), encoding="utf-8"))
        ck["the flag file ships Developer tools allowed (item 29)"] = shipped.get("builtin", {}).get("developer-tools", {}).get("allowed") is True
        lib_boot = json.loads(re.search(r"window.__LIB=(.*?);window.__TL_SERVER", s.get("/")[2].decode("utf-8")).group(1))
        set_boot = json.loads(re.search(r"window.__LIB=(.*?);</script>", s.get("/settings")[2].decode("utf-8")).group(1))
        ck["Home, Site Settings and a story's page are told Developer tools are allowed (item 29)"] = lib_boot.get("builtin") == ["developer-tools"] and set_boot.get("builtin") == ["developer-tools"] and re.search(r'"builtin": ?\["developer-tools"\]', page(s)) is not None
        ck["the folder with the switches is not taken for a story"] = os.path.exists(f"{lib}/.settings/feature-flags.json") and [x["folder"] for x in json.loads(re.search(r"window.__LIB=(.*?);window.__TL_SERVER", s.get("/")[2].decode("utf-8")).group(1))["stories"]] == ["tale"]
    finally:
        s.stop()
    s = Server(lib)
    try:
        ck["the switches are kept for the next start"] = not ask(s)[1]["scene-board"]["on"] and "function buildBoard(" not in page(s)
        st, rows = ask(s, {"id": "scene-board", "on": True})
        ck["turned on again, it is back"] = rows["scene-board"]["on"] and "function buildBoard(" in page(s)
    finally:
        s.stop()
        shutil.rmtree(lib, ignore_errors=True)
    return ck
