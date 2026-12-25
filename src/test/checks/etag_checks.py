"""Group "etag" of api_test.py: files the server sends carry an ETag made from their content, and a browser that already has that
version gets 304 with no body (If-None-Match). Website pages, /config.js, /site.js, pictures, clips and icons are no-cache (asked each time, so an update shows
on the next load); part requests still work. Pages made fresh for each request (the
stories screen, a story, Site Settings) and every answer under /api/ stay no-store, with no tag."""
import base64
import os
import tempfile

from storyfixtures import story, write_layout4

PNG = base64.b64encode(bytes.fromhex("89504e470d0a1a0a0000000d4948445200000001000000010806000000" "1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082")).decode()


def again(s, path, tag, **k):
    return s.get(path, headers={"If-None-Match": tag}, **k)


def etag_group(Server, prefix):
    ck = {}
    lib = tempfile.mkdtemp(prefix=prefix)
    write_layout4(f"{lib}/tale", story())
    s = Server(lib)
    for path, cache in (("/homepage", "no-cache"), ("/privacy", "no-cache"), ("/config.js", "no-cache"), ("/site.js", "no-cache"), ("/favicon.png", "no-cache"), ("/img/chart.webp", "no-cache")):
        st, hd, body = s.get(path, cookie=False)
        tag = hd.get("etag", "")
        st2, hd2, body2 = again(s, path, tag, cookie=False)
        ck[f"{path} carries a tag from its content and says {cache}"] = st == 200 and tag.startswith('"') and len(tag) == 18 and hd.get("cache-control") == cache
        ck[f"{path} a second time, with its tag, is 304 with no body"] = st2 == 304 and body2 == b"" and hd2.get("etag") == tag
        ck[f"{path} with an old tag is sent whole again"] = again(s, path, '"0000000000000000"', cookie=False)[0] == 200
    st, hd, body = s.get("/homepage", cookie=False, headers={"If-None-Match": 'W/"x", ' + s.get("/homepage", cookie=False)[1]["etag"]})
    ck["a list of tags and weak tags are understood"] = st == 304
    vids = sorted(os.listdir(os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))), "static", "video")))
    if vids:
        whole = s.get("/video/" + vids[0], cookie=False)
        st, hd, part = s.get("/video/" + vids[0], cookie=False, headers={"Range": "bytes=0-99"})
        ck["a part of a clip is still sent (206) and carries the whole clip's tag"] = st == 206 and len(part) == 100 and hd.get("etag") == whole[1].get("etag") and part == whole[2][:100]
        old = s.get("/video/" + vids[0], cookie=False, headers={"Range": "bytes=0-99", "If-Range": '"0000000000000000"'})
        now = s.get("/video/" + vids[0], cookie=False, headers={"Range": "bytes=0-99", "If-Range": whole[1]["etag"]})
        ck["a part is only sent of the clip the browser already has (If-Range): of an older one it gets the whole new clip"] = old[0] == 200 and old[2] == whole[2] and now[0] == 206
    for path in ("/", "/story/tale/chart", "/settings", "/api/stories"):
        st, hd, _ = s.get(path)
        ck[f"{path} is made fresh for each request: no-store and no tag"] = st == 200 and hd.get("cache-control") == "no-store" and "etag" not in hd
    st, a = s.post("/api/image/tale", {"ext": "png", "data": PNG})
    name = a.get("name", "x") if isinstance(a, dict) else "x"
    st, hd, body = s.get(f"/img/tale/{name}")
    tag = hd.get("etag", "")
    ck["a story's picture carries a tag, private, asked each time"] = st == 200 and tag and hd.get("cache-control") == "private, no-cache" and again(s, f"/img/tale/{name}", tag)[0] == 304
    with open(f"{lib}/tale/images/{name}", "ab") as f:
        f.write(b"changed")
    st, hd, body = again(s, f"/img/tale/{name}", tag)
    ck["a changed file is sent again, with a new tag"] = st == 200 and body.endswith(b"changed") and hd.get("etag") not in ("", tag)
    ck["a picture needs the secret, tag or not"] = s.get(f"/img/tale/{name}", cookie=False, headers={"If-None-Match": tag})[0] in (401, 404)
    return ck
