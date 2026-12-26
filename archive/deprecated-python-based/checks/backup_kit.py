"""What the "backup" group's checks share: making a backup, sending one back in, reading it back, and zips made by hand
(hostile ones too) for Site Settings > Storage > Back up everything / Read a backup back."""
import io
import json
import os
import struct
import zipfile


def make(s, old_versions=True, settings=False):
    """Back up everything: answers (answer, the zip's bytes or None)."""
    st, r = s.post("/api/backup/make", {"oldVersions": old_versions, "settings": settings})
    if st != 200 or not isinstance(r, dict) or not r.get("ok"):
        return r, None
    st, hd, data = s.get("/api/backup/file?name=" + r["name"])
    return r, data if st == 200 and hd.get("content-type") == "application/zip" else None


def send(s, data, **k):
    """Read a backup back, step one: the zip as the body. Answers (status, answer)."""
    st, _, body = s.req("POST", "/api/backup/inspect", data, headers={"Content-Type": "application/zip", "X-TL": "1"}, **k)
    try:
        return st, json.loads(body or b"{}")
    except ValueError:
        return st, {}


def read_back(s, token, choices=None, settings=False):
    st, r = s.post("/api/backup/read", {"token": token, "choices": choices or {}, "settings": settings})
    return r if isinstance(r, dict) else {}


def files_of(folder, skip=()):
    """Every file under a folder, {path with /: bytes} (nothing under the names in skip)."""
    out = {}
    for d, dirs, fs in os.walk(folder):
        dirs[:] = [x for x in dirs if os.path.relpath(os.path.join(d, x), folder).replace(os.sep, "/") not in skip]
        for n in fs:
            rel = os.path.relpath(os.path.join(d, n), folder).replace(os.sep, "/")
            out[rel] = open(os.path.join(d, n), "rb").read()
    return out


MANIFEST = json.dumps({"app": "Scriptorium", "v": 1, "made": "2026-12-25T10:00:00", "stories": [], "oldVersions": True, "settings": False})
GOOD = json.dumps({"meta": {"title": "Made by hand", "layout": 2}, "moments": [], "details": {}})


def zip_of(entries, manifest=True):
    """A zip from [(name, bytes) or (ZipInfo, bytes)], with Scriptorium's list unless manifest is False."""
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED) as z:
        if manifest:
            z.writestr("scriptorium-backup.json", MANIFEST)
        for name, data in entries:
            z.writestr(name, data)
    return b.getvalue()


def link_entry(name, target):
    """An entry a Unix zip marks as a symbolic link."""
    i = zipfile.ZipInfo(name)
    i.create_system = 3
    i.external_attr = (0o120777 << 16)
    return i, target


def lying_sizes(data, name, said):
    """The zip with one entry's sizes (in its list and its local header) changed to say `said` bytes: it unpacks to more."""
    raw = bytearray(data)
    n = name.encode("utf-8")
    at = raw.find(b"PK\x01\x02" + b"")
    while at >= 0:
        ln = struct.unpack_from("<H", raw, at + 28)[0]
        if bytes(raw[at + 46:at + 46 + ln]) == n:
            struct.pack_into("<I", raw, at + 24, said)
            local = struct.unpack_from("<I", raw, at + 42)[0]
            struct.pack_into("<I", raw, local + 22, said)
        at = raw.find(b"PK\x01\x02", at + 4)
    return bytes(raw)


def damaged(data, name):
    """The zip with one byte of one stored entry's data changed: its checksum no longer matches."""
    raw = bytearray(data)
    n = name.encode("utf-8")
    at = raw.find(b"PK\x03\x04")
    while at >= 0:
        nl, xl = struct.unpack_from("<HH", raw, at + 26)
        if bytes(raw[at + 30:at + 30 + nl]) == n:
            raw[at + 30 + nl + xl + 2] ^= 0x55
            break
        at = raw.find(b"PK\x03\x04", at + 4)
    return bytes(raw)


def stored_zip(entries):
    """As zip_of, every file stored (not packed), so one byte can be damaged on purpose."""
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w", zipfile.ZIP_STORED) as z:
        z.writestr("scriptorium-backup.json", MANIFEST)
        for name, data in entries:
            z.writestr(name, data)
    return b.getvalue()
