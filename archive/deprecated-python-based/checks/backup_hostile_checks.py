"""Part of group "backup": a zip that is hostile is refused whole, before anything is unpacked, and nothing changes; a damaged
story is named and the others are still read back."""
import os
import shutil
import warnings
import tempfile
import zlib

from backup_kit import GOOD, damaged, files_of, link_entry, lying_sizes, read_back, send, stored_zip, zip_of
from storyfixtures import story, write_layout4

CASES = {
    "a path that leaves its folder (../)": [("stories/a/data.json", GOOD), ("stories/a/../../evil.json", "{}")],
    "a path that climbs out of the stories": [("stories/../evil/data.json", GOOD)],
    "an absolute path": [("/stories/a/data.json", GOOD)],
    "a Windows absolute path": [("C:/stories/a/data.json", GOOD)],
    "a Windows-style path": [("stories\\a\\data.json", GOOD)],
    "a symbolic link": [("stories/a/data.json", GOOD), link_entry("stories/a/index/chapters.json", "/etc/passwd")],
    "a name Windows keeps for a device": [("stories/a/data.json", GOOD), ("stories/a/entries/con.json", "{}")],
    "a name with a character Windows refuses": [("stories/a/data.json", GOOD), ("stories/a/entries/x:y.json", "{}")],
    "a name ending in a dot": [("stories/a./data.json", GOOD)],
    "two names that differ only by case": [("stories/a/data.json", GOOD), ("stories/a/DATA.json", GOOD)],
    "two stories whose folders differ only by case": [("stories/Tale/data.json", GOOD), ("stories/tale/data.json", GOOD)],
    "the same name twice": [("stories/a/data.json", GOOD), ("stories/a/data.json", GOOD)],
    "a file outside stories/ and the settings": [("stories/a/data.json", GOOD), ("run.sh", "rm -rf ~")],
    "a settings file it doesn't know": [("settings/secret.txt", "x")],
    "a zip bomb (packed far too tightly)": [("stories/a/data.json", GOOD), ("stories/a/images/big.png", b"\0" * (40 << 20))],
}

REASON = {"a path that leaves its folder (../)": "leaves its folder", "a path that climbs out of the stories": "leaves its folder", "an absolute path": "absolute path", "a Windows absolute path": "absolute path",
          "a Windows-style path": "Windows-style path", "a symbolic link": "symbolic link", "a name Windows keeps for a device": "Windows can't use", "a name with a character Windows refuses": "Windows can't use",
          "a name ending in a dot": "Windows can't use", "two names that differ only by case": "capital letters", "two stories whose folders differ only by case": "capital letters", "the same name twice": "capital letters",
          "a file outside stories/ and the settings": "outside stories/", "a settings file it doesn't know": "settings file", "a zip bomb (packed far too tightly)": "zip bomb"}


def hostile(Server, prefix, ck):
    lib, home = tempfile.mkdtemp(prefix=prefix), tempfile.mkdtemp(prefix=prefix)
    os.makedirs(f"{home}/.Trash")
    write_layout4(f"{lib}/tale", story("Tale"))
    before = files_of(lib)
    s = Server(lib, env={"HOME": home})
    try:
        for what, entries in CASES.items():
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")   # (zipfile warns of the same name twice: that is the point)
                st, r = send(s, zip_of(entries))
            ck["refused: " + what] = st == 400 and r.get("ok") is False and "can't be read back" in r.get("error", "") and REASON[what] in r.get("error", "")
        bomb = lying_sizes(zip_of([("stories/a/data.json", GOOD), ("stories/a/entries/e.json", b"x" * 300000)]), "stories/a/entries/e.json", 100)
        st, r = send(s, bomb)
        ck["refused: a file that unpacks to more than its list says"] = st == 400 and "more than its list says" in r.get("error", "")
        st, r = send(s, zip_of([("stories/a/data.json", GOOD)], manifest=False))
        ck["refused: a zip that isn't a Scriptorium backup"] = st == 400 and "isn't a Scriptorium backup" in r.get("error", "")
        st, r = send(s, b"PK\x03\x04 not really a zip" + os.urandom(200))
        ck["refused: a file that isn't a zip"] = st == 400 and r.get("ok") is False
        st, r = send(s, b"")
        ck["refused: nothing sent"] = st == 400 and r.get("ok") is False
        st, r = s.post("/api/backup/read", {"token": "../../tale", "choices": {}})
        ck["refused: a token that isn't one"] = st == 400 and r.get("ok") is False
        ck["nothing changed after any of them, and nothing is left waiting"] = files_of(lib, skip=(".settings",)) == {k: v for k, v in before.items() if not k.startswith(".settings/")} \
            and not os.listdir(f"{lib}/.settings/backup-incoming") and not os.path.exists(f"{lib}/evil.json") and not os.path.exists(f"{lib}/../evil")
        ck["(a ratio check, not just size: the bomb is small in the zip)"] = len(zlib.compress(b"\0" * (40 << 20))) < (1 << 20)
    finally:
        s.stop()
        shutil.rmtree(lib, ignore_errors=True)
        shutil.rmtree(home, ignore_errors=True)


def damaged_story(Server, prefix, ck):
    lib = tempfile.mkdtemp(prefix=prefix)
    data = damaged(stored_zip([("stories/good/data.json", GOOD), ("stories/hurt/data.json", GOOD), ("stories/hurt/entries/e.json", '{"a": "some words here"}'), ("stories/nodata/entries/e.json", "{}")]), "stories/hurt/entries/e.json")
    s = Server(lib)
    try:
        st, p = send(s, data)
        rows = {x["folder"]: x for x in p.get("stories", [])}
        ck["a damaged story is named in the preview, the others are not"] = st == 200 and "entries/e.json" in rows.get("hurt", {}).get("damaged", "") and rows.get("good", {}).get("damaged") == "" and "data.json" in rows.get("nodata", {}).get("damaged", "")
        r = read_back(s, p.get("token"))
        done = {x["folder"]: x["done"] for x in r.get("stories", [])}
        ck["the others are still read back; the damaged one is not"] = done == {"good": "added", "hurt": "damaged", "nodata": "damaged"} and os.path.isfile(f"{lib}/good/data.json") and not os.path.exists(f"{lib}/hurt")
    finally:
        s.stop()
        shutil.rmtree(lib, ignore_errors=True)
