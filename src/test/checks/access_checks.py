"""Group "access" of api_test.py: reading the pages without sight or a mouse (item 8, after Pixel Studios' page-access.js). Every page
starts with the skip link ("Skip to the page") as Tab's first stop: the stories screen, a story's page, Site Settings and the website's
pages (/homepage, /privacy, /import, the 404 page); the app's pages carry the script that moves the focus and names the open windows,
and each website page has the main part (id="main") the link leads to."""
import re
import tempfile

from storyfixtures import story, write_layout4

SKIP = '<a class="skip-link" href="#{}">Skip to the page</a>'


def first_in_body(html):
    """The first tag after <body …> (scripts that only set a class are passed over)."""
    rest = html[html.index("<body"):]
    rest = rest[rest.index(">") + 1:]
    for tag in re.finditer(r"<(?!script|/script)[^>]+>[^<]*(?:</a>)?", rest):
        return tag.group(0)
    return ""


def access_group(Server, prefix):
    ck = {}
    lib = tempfile.mkdtemp(prefix=prefix)
    write_layout4(f"{lib}/tale", story())
    s = Server(lib)
    for path, target in (("/", "main"), ("/settings", "main"), ("/story/tale/chart", "app"), ("/story/tale/scenes", "app")):
        st, _, body = s.get(path)
        html = body.decode("utf-8")
        ck[f"{path}: the skip link is the first thing on the page"] = st == 200 and first_in_body(html).startswith(SKIP.format(target))
        ck[f"{path}: its script moves the focus to the page and names the open windows by their heading"] = "function skipToPage" in html and "aria-labelledby" in html and ".skip-link:focus" in html
    for path in ("/homepage", "/privacy", "/import", "/no-such-page"):
        st, _, body = s.get(path, cookie=path == "/no-such-page")   # (an unknown address shows the 404 page only to the browser with the secret)
        html = body.decode("utf-8")
        ck[f"{path}: the skip link comes first and leads to the main part"] = first_in_body(html).startswith(SKIP.format("main")) and '<main id="main" tabindex="-1">' in html and ".skip-link:focus" in html
    st, _, body = s.get("/story/tale/chart")
    html = body.decode("utf-8")
    ck["a story page's tab title says the page, then the story (Scenes · <story>)"] = "page ? page + ' · ' : ''" in html and "function pageName()" in html
    return ck
