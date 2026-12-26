"""Page checks of Settings ▸ Restore a previous version… (static/page/js/saving/restore.js), run by page_test.py in a headless Chrome against the Java server.
Each story has two backups: a whole-story file from January 1 (the story without its last character) and a folder copy from January 2."""
import os
from storyfixtures import load_json, story, write_json, write_layout4

WHOLE, FOLDER = "data-20260101-120000.json", "data-20260102-090000"


def setup_restore_web(tmp):   # a story kept in pieces, an older whole-story backup and a newer folder copy of it
    write_layout4(f"{tmp}/story", story())
    write_json(f"{tmp}/story/backups/{WHOLE}", story("Old Version", lambda d: d["entities"].pop()))
    write_layout4(f"{tmp}/story/backups/{FOLDER}", story("Middle Version"))


def kept_before(tmp):
    return sorted(n for n in os.listdir(f"{tmp}/story/backups") if "before-restore" in n)


def verify_restore_web1(tmp):   # the page restored nothing itself: the story on disk is the folder copy that the check restored from outside the page
    data = load_json(f"{tmp}/story/data.json", {})
    return {"after Cancel, a refused restore and a failed save, the story on disk is the folder copy restored from outside, not the page's unsaved change": data.get("meta", {}).get("title") == "Middle Version",
            "only the restore that the check made from outside the page kept a before-restore copy": len(kept_before(tmp)) == 1,
            "nothing half restored is left beside the story": not any(os.path.lexists(f"{tmp}/story/{t}") for t in (".restoring", ".restoring-old", ".restoring-done"))}


def verify_restore_web2(tmp):   # the unsaved change was saved, kept as the version before the restore, then the whole-story backup was put back
    data = load_json(f"{tmp}/story/data.json", {})
    kept = kept_before(tmp)
    before = f"{tmp}/story/backups/{kept[0]}" if len(kept) == 1 else ""
    return {"data.json is the restored whole-story backup (no layout mark)": data.get("meta", {}).get("title") == "Old Version" and "layout" not in data.get("meta", {}),
            "the version kept before the restore holds the change that Save and go back saved": bool(before) and os.path.isdir(before) and load_json(f"{before}/data.json", {}).get("meta", {}).get("title") == "Edited Before Restore",
            "the story's card shows the restored title": load_json(f"{tmp}/story/card.json", {}).get("title") == "Old Version",
            "nothing half restored is left beside the story": not any(os.path.lexists(f"{tmp}/story/{t}") for t in (".restoring", ".restoring-old", ".restoring-done")),
            "the restore left a mark that the next window's saves are checked against": bool(open(f"{tmp}/story/.restored", encoding="utf-8").read().strip()) if os.path.exists(f"{tmp}/story/.restored") else False}


TESTS = [
    ("restore a previous version in a browser: the list, Cancel, the keyboard, a failed save stops it, a refused restore keeps the page", "story", setup_restore_web, ["restore_web1.js"], verify_restore_web1),
    ("restore a previous version in a browser: unsaved changes are saved first, then the backup is put back and the story opens again", "story", setup_restore_web, ["restore_web2.js", "restore_web3.js"], verify_restore_web2),
]
