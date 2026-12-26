"""Group "restore_repair" of api_test.py: what a restore leaves when it fails, or when the program stops dead part way. A failure
at each of steps c (copying the backup in), d (keeping the current version) and e (the swap, moving out or in) leaves every story
file byte for byte as it was; a stop at each point is put right when the server next starts. SCRIPTORIUM_RESTORE_FAULT makes
the failure or the stop happen (running as any user, so no file permissions are needed)."""
import os
import shutil
import tempfile
import time

from restore_checks import chapters, files_of, op, page_mark
from storyfixtures import load_json, write_json, write_layout4

TEMPS = (".restoring", ".restoring-old", ".restoring-done")
BACKUP = "data-20261101-090000"


def make(lib, folder):
    """A story kept in pieces, with one folder copy to restore (fewer chapters, another title)."""
    write_layout4(f"{lib}/{folder}", chapters("Now", 8))
    write_layout4(f"{lib}/{folder}/backups/{BACKUP}", chapters("Earlier", 2))
    return f"{lib}/{folder}"


def no_temps(path):
    return not any(os.path.lexists(f"{path}/{t}") for t in TEMPS)


def kept_before(path):
    return [n for n in os.listdir(f"{path}/backups") if "-before-restore" in n]


def restore_repair_group(Server, prefix):
    ck = {}
    lib = tempfile.mkdtemp(prefix=prefix)
    fails = (("stage", "step c, copying the backup in", "couldn"), ("backup", "step d, keeping the current version", "kept"), ("out-1", "step e, moving the first file out", "swapped"),
             ("out-3", "step e, moving the third file out", "swapped"), ("in-1", "step e, moving the first file in", "swapped"), ("in-2", "step e, moving the second file in", "swapped"),
             ("lost", "the save turn lost before the swap", "turn"))
    for fault, where, word in fails:
        path = make(lib, "f-" + fault)
        before = files_of(path)
        s = Server(lib, env={"SCRIPTORIUM_RESTORE_FAULT": fault})
        r = op(s, "f-" + fault, {"op": "restore", "name": BACKUP})
        s.stop()
        ck[f"a failure at {where}: refused with the reason, every story file byte for byte the same, nothing temporary left"] = r.get("ok") is False and word in (r.get("error") or "") and files_of(path) == before and no_temps(path)
        if fault in ("stage", "backup"):
            ck[f"a failure at {where}: no copy of the current version was made"] = kept_before(path) == []
    crashes = (("crash-staged", "after copying the backup in"), ("crash-out-1", "with the manifest written, nothing moved"), ("crash-out-3", "halfway through moving out"),
               ("crash-in-1", "with everything moved out, nothing in"), ("crash-in-2", "halfway through moving in"), ("crash-done", "just after the swap"))
    was, midway = {}, {}
    for fault, where in crashes:   # each stops dead on a server of its own, then one start puts them all right
        path = make(lib, "c-" + fault)
        was[fault] = files_of(f"{path}/backups/{BACKUP}") if fault == "crash-done" else files_of(path)
        crashed(Server, lib, "c-" + fault, fault)
        midway[fault] = any(os.path.lexists(f"{path}/{t}") for t in TEMPS)
    s = Server(lib)   # (the stopped restores' own save turns lapse first: the start waits for them)
    for fault, where in crashes[:-1]:
        path = f"{lib}/c-{fault}"
        ck[f"stopped dead {where}: the next start puts the story back byte for byte, and cleans up"] = midway[fault] and files_of(path) == was[fault] and no_temps(path) and s.get("/story/c-" + fault)[0] == 200
    path = f"{lib}/c-crash-done"
    ck["stopped dead just after the swap: the next start finishes the restore (the backup's files, the card, the mark, no lost saves)"] = midway["crash-done"] and files_of(path) == was["crash-done"] and no_temps(path) and load_json(f"{path}/card.json", {}).get("title") == "Earlier" and page_mark(s, "c-crash-done") not in (None, "") and op(s, "c-crash-done", {"op": "checks"}).get("lost") == []
    s.stop()
    not_put_back(Server, lib, ck)
    held_and_links(Server, lib, ck)
    shutil.rmtree(lib, ignore_errors=True)
    return ck


def crashed(Server, lib, folder, fault):
    """A restore on a server that stops dead at that point (it never answers)."""
    s = Server(lib, env={"SCRIPTORIUM_RESTORE_FAULT": fault})
    try:
        op(s, folder, {"op": "restore", "name": BACKUP})
    except OSError:
        pass   # (the server stopped: no answer)
    for _ in range(50):
        if s.proc.poll() is not None:
            break
        time.sleep(0.1)
    s.stop()


def not_put_back(Server, lib, ck):
    """The swap fails and so does putting the story back: the answer must not say it was put back, and the next start does it."""
    path = make(lib, "stuck")
    before = files_of(path)
    s = Server(lib, env={"SCRIPTORIUM_RESTORE_FAULT": "back"})
    r = op(s, "stuck", {"op": "restore", "name": BACKUP})
    s.stop()
    ck["the swap and the putting back both fail: it says so, where the files are, and to start again"] = r.get("ok") is False and ".restoring-old" in (r.get("error") or "") and "start it again" in r["error"] and files_of(path) != before
    s = Server(lib)
    ck["and the next start puts the story back byte for byte"] = files_of(path) == before and no_temps(path)
    s.stop()


def held_and_links(Server, lib, ck):
    """The repair waits for a story whose save turn someone else holds, and never goes through a shortcut."""
    path = make(lib, "held")
    before = files_of(path)
    crashed(Server, lib, "held", "crash-out-3")
    write_json(f"{path}/.saving", {"token": "abc", "by": "Robin", "until": int(time.time() * 1000) + 600000, "at": "2026-12-24T10:00:00"})
    s = Server(lib)
    ck["at start, a story whose save turn someone else holds is left as it is"] = os.path.isdir(f"{path}/.restoring-old") and files_of(path) != before
    s.stop()
    os.remove(f"{path}/.saving")
    s = Server(lib)
    ck["and put right at the next start once the turn is free"] = files_of(path) == before and no_temps(path)
    s.stop()
    path = make(lib, "linked")
    os.makedirs(f"{lib}/outside/data.json")
    write_json(f"{lib}/outside/keep.json", {"keep": True})
    os.symlink(f"{lib}/outside", f"{path}/.restoring-old")
    s = Server(lib)
    ck["at start, a .restoring-old that is a shortcut is never followed: nothing it points at is touched"] = os.path.islink(f"{path}/.restoring-old") and load_json(f"{lib}/outside/keep.json") == {"keep": True} and os.path.isdir(f"{lib}/outside/data.json")
    r = op(s, "linked", {"op": "restore", "name": BACKUP})
    ck["and a restore of that story is refused"] = r.get("ok") is False
    s.stop()
