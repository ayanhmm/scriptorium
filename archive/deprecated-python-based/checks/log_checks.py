"""Group "log" of api_test.py: the running server keeps a log in the stories folder's .settings/logs/ (util/Log). It never holds the
secret link, a story's text or a request's body; an unexpected error is written with its stack trace, the method and the path without
its query; the log folder is never listed as a story; and a log that can't be written never stops the app."""
import glob
import json
import os
import tempfile
import time

from storyfixtures import story, write_layout4


def log_text(lib):
    return "".join(open(f, encoding="utf-8", errors="replace").read() for f in sorted(glob.glob(f"{lib}/.settings/logs/scriptorium.*.log")))


def log_group(Server, prefix):
    ck = {}
    lib = tempfile.mkdtemp(prefix=prefix)
    write_layout4(f"{lib}/tale", story("A Secret Title Nobody Logs"))
    s = Server(lib, env={"SCRIPTORIUM_CHECKS": "1"})
    ck["the terminal still shows the link first, as before"] = s.link.startswith("Scriptorium is running in your browser: http://") and not any("started on port" in l for l in s.lines)
    st, _, body = s.get("/")
    _, _, listed = s.get("/api/stories")
    ck["the log folder is never listed as a story"] = st == 200 and b"A Secret Title Nobody Logs" in body and b".settings" not in listed and b"logs" not in listed
    s.post("/api/stories/tale/save", {"files": {"bodies/char--Mira.json": json.dumps({"key": "char:Mira", "text": {"premise": "WORDS OF THE STORY"}})}})
    st, hd, body = s.req("POST", "/api/test/fail?t=" + s.token + "&q=QUERYPART", {"note": "A REQUEST BODY"})
    time.sleep(0.3)
    text = log_text(lib)
    ck["an unexpected error is answered with 500 and a plain message"] = st == 500 and b"Something went wrong" in body
    ck["the log is written in .settings/logs/ of the stories folder"] = os.path.isfile(f"{lib}/.settings/logs/scriptorium.0.log") and "started on port" in text
    ck["an unexpected error is logged with its stack trace, the method and the path"] = "ERROR Unexpected error answering POST /api/test/fail" in text and "IllegalStateException" in text and "\tat " in text
    ck["the log never holds the secret, a query, a request body or a story's words"] = s.token not in text and "QUERYPART" not in text and "A REQUEST BODY" not in text and "WORDS OF THE STORY" not in text and "A Secret Title Nobody Logs" not in text
    import socket
    import struct
    for _ in range(8):   # a page that is closed before its answer arrives
        k = socket.create_connection(("127.0.0.1", s.port))
        k.setsockopt(socket.SOL_SOCKET, socket.SO_LINGER, struct.pack("ii", 1, 0))
        k.sendall(f"GET /story/tale/chart HTTP/1.1\r\nHost: 127.0.0.1:{s.port}\r\nCookie: tl{s.port}={s.token}\r\n\r\n".encode())
        k.close()
    time.sleep(0.8)
    ck["a page closed before its answer arrives is not logged as an error"] = log_text(lib).count("Unexpected error") == 1 and s.get("/")[0] == 200
    s.stop()
    blocked = tempfile.mkdtemp(prefix=prefix)
    write_layout4(f"{blocked}/tale", story())
    os.makedirs(f"{blocked}/.settings")
    open(f"{blocked}/.settings/logs", "w").write("a file where the log folder should be")
    try:
        s2 = Server(blocked)
        ok = s2.get("/")[0] == 200
        s2.stop()
    except RuntimeError:
        ok = False
    ck["a log that can't be written never stops the app"] = ok
    return ck
