"""Group "limit" of api_test.py: the request limit on a running server, set low by the owner's server.json. What comes without the
secret never uses up the owner's number, a page is always given its unsaved edits back, and a refusal says when to ask again."""
import json
import os
import tempfile

from storyfixtures import story, write_layout4


def limit_group(Server, prefix):
    ck = {}
    lib = tempfile.mkdtemp(prefix=prefix)
    write_layout4(f"{lib}/tale", story())
    os.makedirs(f"{lib}/.settings/configs")
    with open(f"{lib}/.settings/configs/server.json", "w", encoding="utf-8") as f:
        json.dump({"requestsPerMinute": 25}, f)
    s = Server(lib)
    st, _, body = s.req("POST", "/api/stories/tale/people", {}, headers={"X-TL": "1"}, cookie=False)
    ck["a page from before a restart is told how to go on, not only that it is not allowed"] = st == 403 and b"started again since this page was opened" in body
    without = [s.get("/favicon.png", cookie=False)[0] for _ in range(40)]
    ck["what comes without the secret is limited too"] = without[0] == 200 and without[-1] == 429
    ck["and never uses up the owner's own number"] = s.get("/api/stories")[0] == 200
    own = [s.get("/api/stories") for _ in range(30)]
    st, hd, body = own[-1]
    ck["over the limit the answer is 429, with Retry-After and a plain sentence"] = st == 429 and 1 <= int(hd.get("retry-after", 0)) <= 60 and b"Nothing was changed" in body
    ck["a page that opens is never refused its unsaved edits (here there are none: 404, not 429)"] = s.get("/api/stories/tale/drafts/0123456789abcdef")[0] == 404
    s.stop()
    return ck
