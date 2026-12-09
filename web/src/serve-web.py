#!/usr/bin/env python3
"""Serves the built website (web/site/) on this computer the way Cloudflare Pages does, so the clean addresses work while you try it:
/choose-story is choose-story.html, /privacy/google-drive is privacy/google-drive.html, an address with .html or a closing slash goes to the clean one,
and an unknown address shows 404.html. Only this computer can reach it (127.0.0.1).

    python3 web/src/serve-web.py [port]        default port 8792; open http://scriptorium.localhost:8792/ (any name ending in .localhost is this computer)
"""
import http.server, os, sys, urllib.parse

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "site")


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")   # always ask again, as Cloudflare Pages does for pages: a rebuilt page shows up at once instead of an old copy from the browser's cache
        super().end_headers()

    def _redirect(self, to):
        self.send_response(308)
        self.send_header("Location", to)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def _resolve(self):
        """The file for this address, or None. A page's own name wins over a folder of the same name (/homepage is homepage.html)."""
        u = urllib.parse.urlsplit(self.path)
        path = urllib.parse.unquote(u.path)
        fs = os.path.normpath(os.path.join(ROOT, path.lstrip("/")))
        if fs != ROOT and not fs.startswith(ROOT + os.sep):
            return None, u
        return fs, u

    def do_GET(self):
        fs, u = self._resolve()
        if fs is None:
            return self.send_error(404)
        path = urllib.parse.unquote(u.path)
        q = ("?" + u.query) if u.query else ""
        if path.endswith(".html") and path not in ("/404.html",) and os.path.isfile(fs):
            clean = path[:-len("index.html")] if path.endswith("/index.html") else path[:-5]   # /index.html -> /, /privacy.html -> /privacy
            return self._redirect("/" + (clean or "/").lstrip("/") + q)   # (one slash: "//privacy" would send the browser to a host called privacy, review 2026-12-09 mac/web #28)
        if path != "/" and path.endswith("/") and os.path.isfile(fs.rstrip(os.sep) + ".html"):
            return self._redirect("/" + path.strip("/") + q)
        if path != "/" and not path.endswith("/") and os.path.isfile(fs + ".html"):
            self.path = urllib.parse.quote(path) + ".html" + q
        return super().do_GET()

    def send_error(self, code, message=None, explain=None):
        page = os.path.join(ROOT, "404.html")
        if code == 404 and os.path.isfile(page):
            body = open(page, "rb").read()
            self.send_response(404)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(body)
            return
        super().send_error(code, message, explain)

    def list_directory(self, path):   # a folder with no index page is "not found", as on the real host (never a list of its files)
        self.send_error(404)
        return None

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8792
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"Serving {ROOT} at http://scriptorium.localhost:{srv.server_address[1]}/   (Ctrl+C to stop)", flush=True)   # (the port it really took: 0 asks for any free one)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
