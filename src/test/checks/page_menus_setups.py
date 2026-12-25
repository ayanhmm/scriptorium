"""Setups of the page checks of the page menus (Sort, Contents, filters in the address, Site Settings ▸ Page menus): page_test.py's TESTS."""
import os
import time

from storyfixtures import story, write_json


def setup_menus_lib(tmp):   # three stories on Home: Alpha made first, Bravo made later, Charlie changed last and made before cards kept the time
    now = int(time.time() * 1000)
    for name, title, created, saved in (("alpha", "Alpha", now - 9 * 86400000, now - 3 * 86400000), ("bravo", "Bravo", now - 2 * 86400000, now - 2 * 86400000), ("charlie", "Charlie", None, now - 60000)):
        write_json(f"{tmp}/lib/{name}/data.json", story(title))
        card = {"v": 1, "folder": name, "title": title, "chapters": 8, "saved": saved}
        if created:
            card["created"] = created
        write_json(f"{tmp}/lib/{name}/card.json", card)
        for f in ("data.json", "card.json", ""):   # (Home reads when it was changed from the files too)
            os.utime(f"{tmp}/lib/{name}/{f}".rstrip("/"), (saved / 1000, saved / 1000))
