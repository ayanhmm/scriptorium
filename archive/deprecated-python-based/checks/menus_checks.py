"""Group "menus" of api_test.py: the page menus (Sort, Contents, filters in the address, Site Settings ▸ Page menus), outside a browser:
their logic in node (menus/menu-logic.mjs), and what Home's Sort needs from the server (item 2). Each story's card.json says when the story was made
("created"), written once when the story is made or copied and kept by every later rewrite of the card; a story made before cards kept
it has none, and the stories screen is given none for it (Newest and Oldest put it last: the date is never guessed)."""
import json
import os
import subprocess
import tempfile
import time

from storyfixtures import story, load_json, write_json
from server_kit import stories_listed


def menus_group(Server, prefix):
    ck = {}
    lib = tempfile.mkdtemp(prefix=prefix)
    home = tempfile.mkdtemp(prefix=prefix)
    os.makedirs(f"{home}/.Trash")
    write_json(f"{lib}/older/data.json", story("An older story"))   # made before cards kept the time
    s = Server(lib, env={"HOME": home})
    t0 = int(time.time() * 1000)
    st, a = s.shelf({"type": "new", "title": "Made Now"})
    card = load_json(f"{lib}/made-now/card.json", {})
    ck["a new story's card says when it was made"] = st == 200 and isinstance(card.get("created"), int) and t0 - 2000 <= card["created"] <= int(time.time() * 1000) + 2000
    listed = {x["folder"]: x for x in stories_listed(s).get("stories", [])}
    ck["the stories screen is told when a story was made"] = listed.get("made-now", {}).get("created") == card.get("created")
    ck["a story made before cards kept the time has none: nothing is guessed"] = "older" in listed and "created" not in listed["older"] and "created" not in load_json(f"{lib}/older/card.json", {})
    made = card.get("created")
    time.sleep(0.05)
    s.shelf({"type": "rename", "folder": "made-now", "title": "Made Now, renamed"})
    ck["renaming keeps the time it was made"] = load_json(f"{lib}/made-now/card.json", {}).get("created") == made and load_json(f"{lib}/made-now/card.json", {}).get("title") == "Made Now, renamed"
    s.shelf({"type": "duplicate", "folder": "older"})
    cp = load_json(f"{lib}/an-older-story-copy/card.json", {})
    ck["a copy is a new story: its card says when it was made"] = isinstance(cp.get("created"), int) and cp["created"] >= t0
    write_json(f"{lib}/older/card.json", dict(load_json(f"{lib}/older/card.json", {}), created="yesterday"))
    ck["a time that is not a number is not passed on"] = "created" not in {x["folder"]: x for x in stories_listed(s).get("stories", [])}.get("older", {"created": 1})
    s.stop()
    ck.update(logic())
    return ck


def logic():
    """The menus' own logic, run in node (menus/menu-logic.mjs): sorting with dates that aren't known, what is kept, the address."""
    r = subprocess.run(["node", os.path.join(os.path.dirname(os.path.abspath(__file__)), "menus", "menu-logic.mjs")], capture_output=True, text=True, encoding="utf-8")
    try:
        found = json.loads(r.stdout)
    except ValueError:
        return {"the menus' logic runs in node: " + (r.stderr or r.stdout)[-400:]: False}
    return dict({"the menus' logic runs in node": r.returncode == 0}, **{"logic: " + k: v for k, v in found.items()})
