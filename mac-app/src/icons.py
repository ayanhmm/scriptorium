"""The icon of Scriptorium, drawn in code (Pillow), in many designs. The chosen one is named in icon.txt (one word).

    python3 mac-app/src/icons.py             # writes docs/icons/<name>.png and the option sheets docs/icons/options*.png
    python3 mac-app/src/icons.py <name>      # writes just that design

Each design draws a 1024x1024 macOS-style icon: a rounded square on a transparent canvas. build.py uses render() for the Mac app's
icon and for the web version's tab and home-screen icons.
"""
import math, os, sys

K, S = 2, 1024          # drawn at twice the size, then reduced, so edges are smooth
W = S * K
HERE = os.path.dirname(os.path.abspath(__file__))
PAL = [(57, 135, 229), (217, 89, 38), (25, 158, 112), (201, 133, 0), (213, 81, 129), (144, 133, 233)]   # blue, orange, green, amber, pink, violet
NAMES = ["braid", "quill", "book", "ribbon", "chart", "stars"]
MORE = ["scroll", "quilllight", "rosette", "nib", "weave", "fork", "waves", "booklight"]
MORE2 = ["scrolldark", "scrollthreads", "scrollthreadsdark", "page", "scrollroll", "quillteal", "quillsepia", "quillblue", "quillflourish"]
MORE3 = ["combo1", "combo2", "combo3", "combo4", "combo5"]
MORE4 = ["better1", "better2", "better3", "better4", "better5", "better6"]
TITLES = {
    "braid": "Braid (the original, refined)", "quill": "Quill", "book": "Open book", "ribbon": "Ribbon S", "chart": "Chart", "stars": "Constellation",
    "scroll": "Scroll", "quilllight": "Quill, light", "rosette": "Rosette", "nib": "Pen nib", "weave": "Weave", "fork": "Fork", "waves": "Waves", "booklight": "Open book, light",
    "scrolldark": "7a. Scroll, on dark blue", "scrollthreads": "7b. Scroll, lines become threads", "scrollthreadsdark": "7c. Same, on dark slate", "page": "7d. A single page",
    "scrollroll": "7e. Scroll unrolling", "quillteal": "8a. Quill, teal", "quillsepia": "8b. Quill, burgundy on gold", "quillblue": "8c. Quill, white on blue", "quillflourish": "8d. Quill, looping handwriting",
    "combo1": "9a. Scroll and teal quill", "combo2": "9b. Scroll and gold quill, on dark blue", "combo3": "9c. Page and gold quill, on blue", "combo4": "9d. Unrolling scroll and coral quill", "combo5": "9e. Scroll and burgundy quill, on gold",
    "better1": "10a. Page and navy quill", "better2": "10b. Page, gold quill, dark blue", "better3": "10c. Scroll and teal quill", "better4": "10d. Page, pale quill behind", "better5": "10e. Scroll, quill behind, blue", "better6": "10f. Same, burgundy on gold",
}


def _imports():
    from PIL import Image, ImageDraw, ImageFilter
    return Image, ImageDraw, ImageFilter


def lerp(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(len(a)))


def bez(p0, p1, p2, p3, n=240):
    for k in range(n + 1):
        t = k / n
        u = 1 - t
        yield (u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0],
               u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1])


class Canvas:
    """A rounded square with a vertical gradient; draw in 1024-space with the helpers, call .finish() for the icon."""

    def __init__(self, top, bottom, glow=None):
        Image, ImageDraw, ImageFilter = _imports()
        self.Image, self.ImageDraw, self.ImageFilter = Image, ImageDraw, ImageFilter
        self.m, self.size, self.r = 100 * K, W - 200 * K, 185 * K
        self.img = Image.new("RGBA", (W, W), (0, 0, 0, 0))
        grad = Image.new("RGBA", (self.size, self.size))
        gd = ImageDraw.Draw(grad)
        for y in range(self.size):
            gd.line([(0, y), (self.size, y)], fill=tuple(int(c) for c in lerp(top, bottom, y / self.size)) + (255,))
        if glow:   # a soft light from one corner
            cx, cy, rad, col, alpha = glow
            layer = Image.new("RGBA", grad.size, (0, 0, 0, 0))
            ImageDraw.Draw(layer).ellipse([(cx - rad) * K, (cy - rad) * K, (cx + rad) * K, (cy + rad) * K], fill=col + (alpha,))
            grad = Image.alpha_composite(grad, layer.filter(ImageFilter.GaussianBlur(rad * K / 2.2)))
        self.mask = Image.new("L", (self.size, self.size), 0)
        ImageDraw.Draw(self.mask).rounded_rectangle([0, 0, self.size - 1, self.size - 1], radius=self.r, fill=255)
        self.img.paste(grad, (self.m, self.m), self.mask)
        self.d = ImageDraw.Draw(self.img)

    # -- drawing in 1024-space. A colour with an alpha below 255 is blended over what is there (ImageDraw would overwrite it).
    def _blend(self, fn, fill):
        if len(fill) == 4 and fill[3] < 255:
            layer = self.Image.new("RGBA", (W, W), (0, 0, 0, 0))
            fn(self.ImageDraw.Draw(layer))
            self.img = self.Image.alpha_composite(self.img, layer)
            self.d = self.ImageDraw.Draw(self.img)
        else:
            fn(self.d)

    def dot(self, x, y, r, fill):
        self._blend(lambda d: d.ellipse([(x - r) * K, (y - r) * K, (x + r) * K, (y + r) * K], fill=fill), fill)

    def stroke(self, pts, width, color):   # a thick line with round ends, along many points
        pts = list(pts); col = color + (255,) if len(color) == 3 else color
        self._blend(lambda d: [d.ellipse([(x - width / 2) * K, (y - width / 2) * K, (x + width / 2) * K, (y + width / 2) * K], fill=col) for (x, y) in pts], col)

    def poly(self, pts, fill):
        self._blend(lambda d: d.polygon([(x * K, y * K) for (x, y) in pts], fill=fill), fill)

    def line(self, pts, width, fill):
        self._blend(lambda d: d.line([(x * K, y * K) for (x, y) in pts], fill=fill, width=int(width * K), joint="curve"), fill)

    def node(self, x, y, color, ring=(24, 24, 27, 255), ro=25, ri=17):
        self.dot(x, y, ro, ring)
        self.dot(x, y, ri, color + (255,))

    def shadow(self, draw_fn, blur=14, dy=10, alpha=110):   # a soft shadow under whatever draw_fn draws
        layer = self.Image.new("RGBA", (W, W), (0, 0, 0, 0))
        saved = self.d
        self.d = self.ImageDraw.Draw(layer)
        draw_fn()
        self.d = saved
        a = layer.split()[3].point(lambda v: int(v * alpha / 255))
        sh = self.Image.new("RGBA", (W, W), (0, 0, 0, 0)); sh.putalpha(a)
        sh = sh.filter(self.ImageFilter.GaussianBlur(blur * K))
        moved = self.Image.new("RGBA", (W, W), (0, 0, 0, 0)); moved.paste(sh, (0, dy * K))
        self.img = self.Image.alpha_composite(self.img, moved)
        self.d = self.ImageDraw.Draw(self.img)

    def sub(self, draw_fn, angle=0, center=(512, 512), shadow=True, blur=14, dy=12, alpha=130):
        """Draw with draw_fn on a layer of its own (opaque colours only), turn that layer by `angle` degrees (counter-clockwise) about
        `center`, and lay it on the icon with a soft shadow."""
        layer = self.Image.new("RGBA", (W, W), (0, 0, 0, 0))
        saved = self.d
        self.d = self.ImageDraw.Draw(layer)
        draw_fn()
        self.d = saved
        if angle:
            layer = layer.rotate(angle, center=(center[0] * K, center[1] * K), resample=self.Image.BICUBIC)
        if shadow:
            a = layer.split()[3].point(lambda v: int(v * alpha / 255))
            sh = self.Image.new("RGBA", (W, W), (0, 0, 0, 0)); sh.putalpha(a)
            sh = sh.filter(self.ImageFilter.GaussianBlur(blur * K))
            moved = self.Image.new("RGBA", (W, W), (0, 0, 0, 0)); moved.paste(sh, (0, dy * K))
            self.img = self.Image.alpha_composite(self.img, moved)
        self.img = self.Image.alpha_composite(self.img, layer)
        self.d = self.ImageDraw.Draw(self.img)

    def finish(self):
        # keep everything inside the rounded square, add a thin light rim
        clip = self.Image.new("L", (W, W), 0)
        clip.paste(self.mask, (self.m, self.m))
        out = self.Image.new("RGBA", (W, W), (0, 0, 0, 0)); out.paste(self.img, (0, 0), clip)
        rim = self.Image.new("RGBA", (W, W), (0, 0, 0, 0))
        self.ImageDraw.Draw(rim).rounded_rectangle([self.m, self.m, self.m + self.size - 1, self.m + self.size - 1], radius=self.r, outline=(255, 255, 255, 46), width=3 * K)
        out = self.Image.alpha_composite(out, rim)
        return out.resize((S, S), self.Image.LANCZOS)


# ---------------------------------------------------------------------------------------------------------------------------
def braid():
    """Six lines pulled together through one knot and out again: the story threads of the chart."""
    c = Canvas((38, 38, 44), (14, 14, 17))
    starts = [300 + i * 85 for i in range(6)]
    bundle = [512 + (i - 2.5) * 30 for i in range(6)]
    ends = [300 + p * 85 for p in (4, 1, 5, 0, 3, 2)]
    xl, xm, xr = 190, 512, 834
    for i, col in enumerate(PAL):
        for (xa, ya, xb, yb) in ((xl, starts[i], xm, bundle[i]), (xm, bundle[i], xr, ends[i])):
            dx = (xb - xa) * 0.5
            c.stroke(bez((xa, ya), (xa + dx, ya), (xb - dx, yb), (xb, yb)), 26, col)
    for i, col in enumerate(PAL):
        for (px, py) in ((xl, starts[i]), (xm, bundle[i]), (xr, ends[i])):
            c.node(px, py, col, ring=(20, 20, 23, 255), ro=27, ri=18)
    return c.finish()


QUILL_THEMES = {   # background (top, bottom, glow colour), then the feather's colours: left vane, right vane, left barbs, right barbs, shaft near, shaft far
    "dark": ((52, 44, 112), (18, 16, 44), (110, 100, 220), [(252, 246, 232, 255), (226, 216, 194, 255), (212, 200, 176, 255), (204, 190, 162, 255), (196, 176, 140), (176, 156, 122)]),
    "light": ((247, 241, 227), (226, 216, 193), (255, 255, 255), [(46, 50, 98, 255), (30, 33, 70, 255), (96, 100, 156, 255), (80, 84, 140, 255), (36, 38, 76, 255), (28, 30, 60, 255)]),
    "teal": ((244, 246, 240), (214, 226, 222), (255, 255, 255), [(22, 104, 112, 255), (14, 76, 86, 255), (70, 150, 156, 255), (50, 126, 134, 255), (10, 60, 70), (8, 48, 58)]),
    "sepia": ((242, 218, 166), (212, 176, 112), (255, 240, 200), [(110, 34, 58, 255), (80, 24, 44, 255), (160, 78, 98, 255), (140, 62, 82, 255), (66, 18, 36), (52, 14, 30)]),
    "blue": ((70, 124, 220), (30, 62, 148), (160, 200, 255), [(255, 252, 244, 255), (226, 232, 246, 255), (206, 214, 236, 255), (196, 206, 232, 255), (170, 182, 214), (150, 164, 200)]),
    "gold": ((46, 40, 92), (16, 14, 38), (120, 104, 230), [(246, 208, 112, 255), (214, 170, 78, 255), (255, 232, 160, 255), (196, 150, 60, 255), (150, 108, 40), (120, 84, 30)]),
    "coral": ((30, 72, 62), (10, 34, 30), (70, 190, 150), [(238, 110, 88, 255), (202, 80, 62, 255), (252, 154, 134, 255), (228, 124, 104, 255), (150, 52, 42), (120, 40, 32)]),
}


def quill(theme="dark", flourish=False):
    """A quill writing six lines of colour."""
    top, bottom, glowc, ink = QUILL_THEMES[theme]
    c = Canvas(top, bottom, glow=(780, 210, 340, glowc, 140 if theme != "dark" else 120))
    nib = (292, 766)
    if flourish:   # one looping line of handwriting, in six colours side by side
        cen = [(296 + 500 * t - 70 * math.sin(2 * math.pi * 2 * t), 790 - 90 * t - 62 * math.cos(2 * math.pi * 2 * t) + 62) for t in [k / 400 for k in range(401)]]
        for i, col in enumerate(PAL):
            off = (i - 2.5) * 10
            pts = []
            for k, (x, y) in enumerate(cen):
                a, b = cen[max(0, k - 1)], cen[min(len(cen) - 1, k + 1)]
                dx, dy = b[0] - a[0], b[1] - a[1]
                L = math.hypot(dx, dy) or 1
                pts.append((x - dy / L * off, y + dx / L * off))
            c.stroke(pts, 11, col)
    else:
        for i, col in enumerate(PAL):   # the lines it has just written: they start together at the nib and spread out to the right
            off = (i - 2.5) * 7
            c.stroke(bez((nib[0] + 6, nib[1] + 4 + off), (430, 840 + i * 6), (560, 700 + i * 22), (806, 706 + i * 24 + (i % 2) * 5)), 17, col)

    def feather():
        n = 120
        spine = list(bez(nib, (400, 640), (560, 430), (800, 190), n))
        left, right = [], []
        for k, (x, y) in enumerate(spine):
            t = k / n
            dx, dy = (spine[1][0] - x, spine[1][1] - y) if k == 0 else (x - spine[k - 1][0], y - spine[k - 1][1])
            L = math.hypot(dx, dy) or 1
            nx, ny = -dy / L, dx / L
            u = max(0.0, (t - 0.16) / 0.84)
            w = 138 * (math.sin(math.pi * u) ** 0.62) * (1.0 - 0.18 * u) if u > 0 else 0
            ripple = 1 + 0.05 * math.sin(k * 1.3)   # a slightly ragged edge
            left.append((x + nx * w * 0.78 * ripple, y + ny * w * 0.78 * ripple))
            right.append((x - nx * w * 1.0 * ripple, y - ny * w * 1.0 * ripple))
        c.poly(left + spine[::-1], ink[0])
        c.poly(right + spine[::-1], ink[1])
        for k in range(int(n * 0.2), n - 4, 3):   # barbs, leaning toward the tip
            x, y = spine[k]
            for side, col in ((left, ink[2]), (right, ink[3])):
                px, py = side[k]
                c.line([(x, y), (x + (px - x) * 0.96 + 10, y + (py - y) * 0.96 - 10)], 3, col)
        c.stroke(spine[:int(n * 0.55)], 11, ink[4][:3])
        c.stroke(spine[int(n * 0.55):], 7, ink[5][:3])
    c.shadow(feather, blur=16, dy=12, alpha=120)
    feather()
    c.poly([(nib[0] + 10, nib[1] - 14), (nib[0] - 6, nib[1] + 18), (nib[0] - 12, nib[1] + 26), (nib[0] - 4, nib[1] + 2)], (58, 50, 44, 255))
    c.dot(nib[0] - 8, nib[1] + 22, 8, (255, 232, 170, 255))
    return c.finish()


def book():
    """An open book with the story's threads rising from the page."""
    c = Canvas((18, 62, 100), (8, 26, 52), glow=(512, 300, 330, (60, 150, 230), 90))
    tops = [(262, 262), (338, 214), (430, 188), (594, 188), (686, 214), (762, 262)]
    for col, t in zip(PAL, tops):
        c.stroke(bez((512, 560), (512, 430), (t[0], t[1] + 150), t), 20, col)
        c.node(t[0], t[1], col, ring=(8, 26, 52, 255), ro=24, ri=16)

    def pages():
        L = [(512, 560)] + list(bez((512, 560), (440, 520), (330, 510), (200, 548), 40)) + [(200, 800)] + list(bez((200, 800), (330, 762), (440, 772), (512, 826), 40))
        R = [(512, 560)] + list(bez((512, 560), (584, 520), (694, 510), (824, 548), 40)) + [(824, 800)] + list(bez((824, 800), (694, 762), (584, 772), (512, 826), 40))
        c.poly([(x, y + 22) for (x, y) in L], (196, 186, 164, 255))
        c.poly([(x, y + 22) for (x, y) in R], (176, 166, 144, 255))
        c.poly(L, (252, 246, 230, 255))
        c.poly(R, (240, 232, 212, 255))
    c.shadow(pages, blur=12, dy=10, alpha=110)
    pages()
    c.line([(512, 560), (512, 826)], 5, (170, 156, 128, 255))
    for i in range(4):   # a few lines of text
        y = 600 + i * 38
        c.line([(250, y + 8 - i * 1), (470, y + 24)], 7, (205, 195, 172, 255))
        c.line([(554, y + 24), (774, y + 8 - i * 1)], 7, (205, 195, 172, 255))
    return c.finish()


def ribbon():
    """The letter S made of the six threads, side by side."""
    c = Canvas((46, 40, 66), (16, 14, 26), glow=(300, 250, 320, (150, 110, 240), 70))
    r, d, w = 150, 16.5, 16.5
    ctop, cbot = (512, 360), (512, 660)

    def arc(center, rad, a0, a1, n=160):
        for k in range(n + 1):
            a = math.radians(a0 + (a1 - a0) * k / n)
            yield (center[0] + rad * math.cos(a), center[1] + rad * math.sin(a))
    for i, col in enumerate(PAL):
        s = (i - 2.5) * d
        top = list(arc(ctop, r + s, -30, -270))
        bot = list(arc(cbot, r - s, -90, 210))
        c.stroke(top + bot, w, col)
    return c.finish()


def chart():
    """The timeline chart itself: rows are places, columns are chapters, lines are characters."""
    c = Canvas((34, 38, 48), (14, 16, 22))
    cols = [236 + i * 110 for i in range(6)]
    rows = [290, 405, 520, 635, 750]
    for k, y in enumerate(rows):
        if k % 2 == 0:
            c.poly([(190, y - 56), (834, y - 56), (834, y + 56), (190, y + 56)], (255, 255, 255, 14))
    for x in cols:
        c.line([(x, 230), (x, 810)], 3, (255, 255, 255, 40))
    paths = [(PAL[0], [0, 0, 1, 2, 2, 3]), (PAL[1], [3, 3, 3, 2, 1, 1]), (PAL[2], [4, 3, 3, 4, 4, 4]), (PAL[3], [1, 2, 2, 2, 0, 0]), (PAL[5], [2, 1, 0, 0, 2, 2])]
    for col, seq in paths:
        pts = [(cols[i], rows[r] + (hash(col) % 5 - 2) * 4) for i, r in enumerate(seq)]
        c.stroke([p for a, b in zip(pts, pts[1:]) for p in [(a[0] + (b[0] - a[0]) * t / 30, a[1] + (b[1] - a[1]) * t / 30) for t in range(30)]] + [pts[-1]], 17, col)
        for (x, y) in pts:
            c.node(x, y, col, ring=(18, 20, 26, 255), ro=21, ri=13)
    return c.finish()


def stars():
    """A constellation: the people and places of a story, joined."""
    c = Canvas((22, 30, 70), (6, 9, 26), glow=(512, 480, 380, (70, 90, 220), 110))
    import random
    rnd = random.Random(7)
    for _ in range(70):   # faint background stars
        x, y = rnd.uniform(160, 864), rnd.uniform(160, 864)
        c.dot(x, y, rnd.uniform(1.5, 4), (255, 255, 255, rnd.randint(40, 120)))
    pts = [(250, 640, PAL[4]), (330, 410, PAL[0]), (470, 560, PAL[2]), (560, 330, PAL[3]), (690, 470, PAL[1]), (780, 640, PAL[5]), (470, 760, PAL[0]), (640, 700, PAL[4])]
    edges = [(0, 1), (1, 2), (1, 3), (2, 3), (2, 6), (3, 4), (4, 5), (2, 7), (7, 5), (4, 7), (0, 6)]
    for a, b in edges:
        A, B = pts[a], pts[b]
        n = 40
        for k in range(n + 1):
            t = k / n
            col = tuple(int(v) for v in lerp(A[2], B[2], t))
            c.dot(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, 5, col + (210,))
    glowl = c.Image.new("RGBA", (W, W), (0, 0, 0, 0))
    gd = c.ImageDraw.Draw(glowl)
    for (x, y, col) in pts:
        gd.ellipse([(x - 40) * K, (y - 40) * K, (x + 40) * K, (y + 40) * K], fill=col + (150,))
    c.img = c.Image.alpha_composite(c.img, glowl.filter(c.ImageFilter.GaussianBlur(26 * K)))
    c.d = c.ImageDraw.Draw(c.img)
    for (x, y, col) in pts:
        c.dot(x, y, 26, (255, 255, 255, 255))
        c.dot(x, y, 17, col + (255,))
    return c.finish()


def quilllight():
    return quill("light")


def quillteal():
    return quill("teal")


def quillsepia():
    return quill("sepia")


def quillblue():
    return quill("blue")


def quillflourish():
    return quill("light", flourish=True)


def scroll():
    """A parchment scroll with six lines of writing, each in a thread's colour."""
    c = Canvas((248, 240, 222), (228, 212, 182), glow=(300, 240, 340, (255, 255, 255), 150))

    def body():
        c.poly([(250, 292), (774, 292), (774, 735), (250, 735)], (252, 247, 234, 255))
        for y0 in (236, 718):   # the two rolls
            c.d.rounded_rectangle([210 * K, y0 * K, 814 * K, (y0 + 82) * K], radius=41 * K, fill=(214, 190, 150, 255))
            c.d.rounded_rectangle([210 * K, (y0 + 6) * K, 814 * K, (y0 + 40) * K], radius=20 * K, fill=(232, 212, 176, 255))
            for xx in (214, 810):
                c.dot(xx, y0 + 41, 38, (200, 172, 130, 255)); c.dot(xx, y0 + 41, 20, (236, 218, 184, 255))
    c.shadow(body, blur=14, dy=12, alpha=100)
    body()
    for i, col in enumerate(PAL):
        y = 372 + i * 54
        x1 = 740 - (i % 3) * 60 - (i // 3) * 20
        c.node(296, y, col, ring=(252, 247, 234, 255), ro=15, ri=10)
        c.stroke(bez((296, y), (400, y - 16), (560, y + 16), (x1, y)), 14, col)
    return c.finish()


def rosette():
    """Six overlapping rings in the six colours: threads that cross and meet."""
    c = Canvas((36, 34, 48), (13, 13, 19), glow=(512, 512, 360, (120, 100, 220), 70))
    R, off, w = 188, 96, 22
    for i, col in enumerate(PAL):
        a = math.radians(-90 + i * 60)
        cx, cy = 512 + off * math.cos(a), 512 + off * math.sin(a)
        pts = [(cx + R * math.cos(t / 300 * 2 * math.pi), cy + R * math.sin(t / 300 * 2 * math.pi)) for t in range(301)]
        c.stroke(pts, w, col + (232,))
    return c.finish()


def nib():
    """A fountain-pen nib, with the six threads running out of its tip."""
    c = Canvas((44, 38, 92), (14, 13, 34), glow=(512, 300, 330, (120, 100, 230), 100))
    for i, col in enumerate(PAL):   # the threads
        x = 470 + i * 17.5
        c.stroke(bez((x, 640), (x, 720), (270 + i * 97, 760), (270 + i * 97, 856)), 15, col)

    def shape():
        L = list(bez((512, 650), (470, 560), (330, 470), (336, 330), 60)) + list(bez((336, 330), (342, 250), (440, 200), (512, 200), 40))
        return L + [(1024 - x, y) for (x, y) in L[::-1]]

    def draw_nib():
        c.poly(shape(), (240, 196, 92, 255))
        c.poly(shape()[:100] + [(512, 200), (512, 650)], (252, 218, 128, 255))   # the lit half
    c.shadow(draw_nib, blur=14, dy=12, alpha=130)
    draw_nib()
    c.stroke([(512, 450 + k * 4) for k in range(51)], 10, (60, 46, 30))   # the slit
    c.dot(512, 440, 30, (60, 46, 30, 255)); c.dot(512, 440, 22, (30, 24, 40, 255))   # the breather hole
    c.line([(380, 360), (450, 300)], 6, (255, 240, 190, 140))
    return c.finish()


def weave():
    """A basket weave of the six colours."""
    c = Canvas((38, 36, 50), (14, 13, 20))
    x0, y0, cell, gap = 212, 212, 100, 12
    for i in range(6):
        for j in range(6):
            x, y = x0 + j * cell, y0 + i * cell
            horizontal = (i + j) % 2 == 0
            col = PAL[i] if horizontal else PAL[j]
            if horizontal:
                box = [x + gap / 2, y + gap / 2 + 8, x + cell - gap / 2, y + cell - gap / 2 - 8]
            else:
                box = [x + gap / 2 + 8, y + gap / 2, x + cell - gap / 2 - 8, y + cell - gap / 2]
            c.d.rounded_rectangle([v * K for v in box], radius=22 * K, fill=col + (255,))
    return c.finish()


def fork():
    """One thread that branches into six: a story's possible roads."""
    c = Canvas((20, 44, 58), (8, 20, 30), glow=(512, 780, 380, (40, 170, 150), 90))
    tops = [250, 350, 450, 574, 674, 774]
    for col, t in zip(PAL, tops):
        c.stroke(bez((512, 830), (512, 640), (t, 560), (t, 300)), 22, col)
    c.stroke([(512, 830 - k * 3) for k in range(40)], 30, (245, 240, 225))
    for col, t in zip(PAL, tops):
        c.node(t, 280, col, ring=(8, 20, 30, 255), ro=27, ri=18)
    c.node(512, 830, (245, 240, 225), ring=(8, 20, 30, 255), ro=30, ri=20)
    return c.finish()


def waves():
    """Six ribbons of colour, flowing."""
    c = Canvas((30, 28, 40), (12, 12, 18))
    for i, col in enumerate(PAL):
        y = 250 + i * 104
        pts = [(150 + x, y + 46 * math.sin((x / 300.0) * math.pi + i * 0.7)) for x in range(0, 725, 3)]
        c.stroke(pts, 98, col)
    return c.finish()


def booklight():
    """The open book on a light page."""
    c = Canvas((250, 246, 236), (226, 220, 204), glow=(512, 300, 330, (255, 255, 255), 160))
    tops = [(262, 262), (338, 214), (430, 188), (594, 188), (686, 214), (762, 262)]
    for col, t in zip(PAL, tops):
        c.stroke(bez((512, 560), (512, 430), (t[0], t[1] + 150), t), 20, col)
        c.node(t[0], t[1], col, ring=(250, 246, 236, 255), ro=24, ri=16)

    def pages():
        L = [(512, 560)] + list(bez((512, 560), (440, 520), (330, 510), (200, 548), 40)) + [(200, 800)] + list(bez((200, 800), (330, 762), (440, 772), (512, 826), 40))
        R = [(512, 560)] + list(bez((512, 560), (584, 520), (694, 510), (824, 548), 40)) + [(824, 800)] + list(bez((824, 800), (694, 762), (584, 772), (512, 826), 40))
        c.poly([(x, y + 22) for (x, y) in L], (28, 52, 92, 255)); c.poly([(x, y + 22) for (x, y) in R], (22, 42, 78, 255))
        c.poly(L, (38, 72, 126, 255)); c.poly(R, (32, 62, 112, 255))
    c.shadow(pages, blur=12, dy=10, alpha=90)
    pages()
    c.line([(512, 560), (512, 826)], 5, (14, 30, 60, 255))
    for i in range(4):
        y = 600 + i * 38
        c.line([(250, y + 8 - i), (470, y + 24)], 7, (120, 156, 210, 255))
        c.line([(554, y + 24), (774, y + 8 - i)], 7, (120, 156, 210, 255))
    return c.finish()


# ---- variations of the scroll
def _scroll_themed(bg, glow, dark, threads=False):
    c = Canvas(bg[0], bg[1], glow=glow)
    x0, x1 = (232, 640) if threads else (250, 774)
    rl, rr = (206, 668) if threads else (210, 814)

    def body():
        c.poly([(x0, 292), (x1, 292), (x1, 735), (x0, 735)], (252, 247, 234, 255))
        for y0 in (236, 718):
            c.d.rounded_rectangle([rl * K, y0 * K, rr * K, (y0 + 82) * K], radius=41 * K, fill=(214, 190, 150, 255))
            c.d.rounded_rectangle([rl * K, (y0 + 6) * K, rr * K, (y0 + 40) * K], radius=20 * K, fill=(232, 212, 176, 255))
            for xx in (rl + 4, rr - 4):
                c.dot(xx, y0 + 41, 38, (200, 172, 130, 255)); c.dot(xx, y0 + 41, 20, (236, 218, 184, 255))
    c.shadow(body, blur=14, dy=12, alpha=140 if dark else 100)
    body()
    for i, col in enumerate(PAL):
        y = 372 + i * 54
        if threads:   # each line runs off the page and carries on as a thread
            c.node(284, y, col, ring=(252, 247, 234, 255), ro=15, ri=10)
            c.stroke(bez((284, y), (420, y - 14), (520, y + 14), (x1 - 10, y)), 14, col)
            c.stroke(bez((x1 - 10, y), (720, y - 30 + i * 4), (790, y + 40 - i * 10), (846, y + (i - 2.5) * 30)), 14, col)
        else:
            c.node(296, y, col, ring=(252, 247, 234, 255), ro=15, ri=10)
            c.stroke(bez((296, y), (400, y - 16), (560, y + 16), (740 - (i % 3) * 60 - (i // 3) * 20, y)), 14, col)
    return c.finish()


def scrolldark():
    return _scroll_themed(((46, 40, 92), (16, 14, 38)), glow=(300, 240, 340, (120, 104, 230), 110), dark=True)


def scrollthreads():
    return _scroll_themed(((248, 240, 222), (228, 212, 182)), glow=(300, 240, 340, (255, 255, 255), 150), dark=False, threads=True)


def scrollthreadsdark():
    return _scroll_themed(((40, 52, 70), (14, 20, 32)), glow=(300, 240, 340, (90, 140, 220), 100), dark=True, threads=True)


def page():
    """A single sheet with a turned corner, on a blue desk."""
    c = Canvas((88, 136, 196), (38, 70, 120), glow=(300, 220, 340, (170, 210, 255), 120))

    def sheet():
        c.poly([(262, 214), (762, 214), (762, 736), (692, 816), (262, 816)], (252, 248, 238, 255))
    c.shadow(sheet, blur=14, dy=14, alpha=130)
    sheet()
    c.poly([(762, 736), (692, 816), (692, 744)], (214, 206, 186, 255))   # the turned corner
    c.stroke([(330 + k * 4, 300) for k in range(0, 60)], 24, (60, 64, 80))   # a heading
    for i, col in enumerate(PAL):
        y = 380 + i * 62
        c.node(318, y, col, ring=(252, 248, 238, 255), ro=15, ri=10)
        c.stroke(bez((318, y), (420, y - 14), (560, y + 14), (700 - (i % 3) * 56 - (i // 3) * 30, y)), 14, col)
    return c.finish()


def scrollroll():
    """A scroll coming unrolled: the page flat at the top, curling up into a roll at the bottom."""
    c = Canvas((30, 72, 62), (10, 34, 30), glow=(300, 240, 340, (70, 190, 150), 100))

    def body():
        c.poly([(262, 230), (762, 230), (762, 640), (262, 640)], (252, 247, 234, 255))
        c.d.rounded_rectangle([240 * K, 214 * K, 784 * K, 252 * K], radius=19 * K, fill=(214, 190, 150, 255))   # the top rod
        c.d.rounded_rectangle([240 * K, 628 * K, 784 * K, 800 * K], radius=86 * K, fill=(244, 232, 206, 255))   # the roll
        c.d.rounded_rectangle([240 * K, 628 * K, 784 * K, 700 * K], radius=36 * K, fill=(252, 247, 234, 255))
        for k in range(5):   # the curl's layers, seen from the end
            c.d.ellipse([(240 + 4 + k * 8) * K, (700 + 6 + k * 7) * K, (240 + 96 - k * 8) * K, (800 - 6 - k * 5) * K], outline=(214, 190, 150, 255), width=3 * K)
    c.shadow(body, blur=14, dy=12, alpha=140)
    body()
    for i, col in enumerate(PAL):
        y = 300 + i * 52
        c.node(306, y, col, ring=(252, 247, 234, 255), ro=13, ri=9)
        c.stroke(bez((306, y), (400, y - 14), (560, y + 14), (730 - (i % 3) * 50 - (i // 3) * 18, y)), 13, col)
    return c.finish()


# ---- scroll and quill together: the quill is writing the last of the six lines
def _feather(c, nib, tip, ink, wmax):
    n = 120
    dx, dy = tip[0] - nib[0], tip[1] - nib[1]
    ln = math.hypot(dx, dy)
    px, py = -dy / ln, dx / ln
    c1 = (nib[0] + dx * 0.33 + px * ln * 0.05, nib[1] + dy * 0.33 + py * ln * 0.05)
    c2 = (nib[0] + dx * 0.66 - px * ln * 0.03, nib[1] + dy * 0.66 - py * ln * 0.03)

    def draw():
        spine = list(bez(nib, c1, c2, tip, n))
        left, right = [], []
        for k, (x, y) in enumerate(spine):
            t = k / n
            ddx, ddy = (spine[1][0] - x, spine[1][1] - y) if k == 0 else (x - spine[k - 1][0], y - spine[k - 1][1])
            L = math.hypot(ddx, ddy) or 1
            nx, ny = -ddy / L, ddx / L
            u = max(0.0, (t - 0.16) / 0.84)
            w = wmax * (math.sin(math.pi * u) ** 0.62) * (1.0 - 0.18 * u) if u > 0 else 0
            ripple = 1 + 0.05 * math.sin(k * 1.3)
            left.append((x + nx * w * 0.78 * ripple, y + ny * w * 0.78 * ripple))
            right.append((x - nx * w * ripple, y - ny * w * ripple))
        c.poly(left + spine[::-1], ink[0])
        c.poly(right + spine[::-1], ink[1])
        for k in range(int(n * 0.2), n - 4, 3):
            x, y = spine[k]
            for side, col in ((left, ink[2]), (right, ink[3])):
                px2, py2 = side[k]
                c.line([(x, y), (x + (px2 - x) * 0.96 + 8, y + (py2 - y) * 0.96 - 8)], 3, col)
        c.stroke(spine[:int(n * 0.55)], 10, ink[4][:3])
        c.stroke(spine[int(n * 0.55):], 6, ink[5][:3])
    c.shadow(draw, blur=14, dy=10, alpha=140)
    draw()
    c.poly([(nib[0] + 9, nib[1] - 12), (nib[0] - 5, nib[1] + 15), (nib[0] - 10, nib[1] + 22), (nib[0] - 3, nib[1] + 2)], (58, 50, 44, 255))


def _combo(bg, glow, theme, x0=236, x1=700, page=False, unroll=False, tip=(852, 190), wmax=78):
    c = Canvas(bg[0], bg[1], glow=glow)
    ink = QUILL_THEMES[theme][3]
    dark = bg[0][0] < 120
    rl, rr = x0 - 28, x1 + 28

    def body():
        if page:
            c.poly([(x0, 214), (x1, 214), (x1, 736), (x1 - 70, 816), (x0, 816)], (252, 248, 238, 255))
        elif unroll:
            c.poly([(x0 + 14, 230), (x1 - 14, 230), (x1 - 14, 640), (x0 + 14, 640)], (252, 247, 234, 255))
            c.d.rounded_rectangle([x0 * K, 214 * K, x1 * K, 252 * K], radius=19 * K, fill=(214, 190, 150, 255))
            c.d.rounded_rectangle([x0 * K, 628 * K, x1 * K, 800 * K], radius=86 * K, fill=(244, 232, 206, 255))
            c.d.rounded_rectangle([x0 * K, 628 * K, x1 * K, 700 * K], radius=36 * K, fill=(252, 247, 234, 255))
        else:
            c.poly([(x0, 292), (x1, 292), (x1, 735), (x0, 735)], (252, 247, 234, 255))
            for y0 in (236, 718):
                c.d.rounded_rectangle([rl * K, y0 * K, rr * K, (y0 + 82) * K], radius=41 * K, fill=(214, 190, 150, 255))
                c.d.rounded_rectangle([rl * K, (y0 + 6) * K, rr * K, (y0 + 40) * K], radius=20 * K, fill=(232, 212, 176, 255))
                for xx in (rl + 4, rr - 4):
                    c.dot(xx, y0 + 41, 38, (200, 172, 130, 255)); c.dot(xx, y0 + 41, 20, (236, 218, 184, 255))
    c.shadow(body, blur=14, dy=12, alpha=140 if dark else 100)
    body()
    ys = [300 + i * 52 for i in range(6)] if unroll else ([380 + i * 62 for i in range(6)] if page else [372 + i * 54 for i in range(6)])
    nibp = None
    for i, col in enumerate(PAL):
        y = ys[i]
        xs = x0 + 46
        c.node(xs, y, col, ring=(252, 248, 238, 255), ro=14, ri=9)
        end = (xs + (x1 - xs) * 0.52) if i == 5 else (x1 - 44 - (i % 3) * 52 - (i // 3) * 16)
        c.stroke(bez((xs, y), (xs + 100, y - 14), (end - 120, y + 14), (end, y)), 14, col)
        if i == 5:
            nibp = (end + 4, y)
    _feather(c, nibp, tip, ink, wmax)
    c.dot(nibp[0], nibp[1], 7, PAL[5] + (255,))
    return c.finish()


def combo1():   # light scroll, teal quill
    return _combo(((248, 240, 222), (228, 212, 182)), (300, 240, 340, (255, 255, 255), 150), "teal")


def combo2():   # the same on dark blue, gold quill
    return _combo(((46, 40, 92), (16, 14, 38)), (300, 240, 340, (120, 104, 230), 110), "gold")


def combo3():   # a page and a gold quill on blue
    return _combo(((88, 136, 196), (38, 70, 120)), (300, 220, 340, (170, 210, 255), 120), "gold", page=True)


def combo4():   # a scroll coming unrolled, coral quill, on green
    return _combo(((30, 72, 62), (10, 34, 30)), (300, 240, 340, (70, 190, 150), 100), "coral", unroll=True)


def combo5():   # cream scroll, burgundy quill, on gold
    return _combo(((242, 218, 166), (212, 176, 112)), (300, 240, 340, (255, 240, 200), 140), "sepia")


# ---- better combinations: the quill beside the page, or standing behind it
def _feather2(c, base, tip, ink, wmax, nib=True, shade=True, alpha=255, text=False, roll=False, soft=1.0):
    """A more natural quill: asymmetric vane that peaks toward the tip, a few split notches in the edges, a clear shaft."""
    n = 140
    dx, dy = tip[0] - base[0], tip[1] - base[1]
    ln = math.hypot(dx, dy)
    px, py = -dy / ln, dx / ln
    c1 = (base[0] + dx * 0.30 + px * ln * 0.07, base[1] + dy * 0.30 + py * ln * 0.07)
    c2 = (base[0] + dx * 0.68 - px * ln * 0.03, base[1] + dy * 0.68 - py * ln * 0.03)

    def with_alpha(col, a=None):
        return col[:3] + ((a if a is not None else alpha),)

    def draw():
        spine = list(bez(base, c1, c2, tip, n))
        left, right = [], []
        for k, (x, y) in enumerate(spine):
            t = k / n
            ddx, ddy = (spine[1][0] - x, spine[1][1] - y) if k == 0 else (x - spine[k - 1][0], y - spine[k - 1][1])
            L = math.hypot(ddx, ddy) or 1
            nx, ny = -ddy / L, ddx / L
            u = max(0.0, (t - 0.14) / 0.86)
            w = wmax * (math.sin(math.pi * u ** 0.78) ** 0.75) if u > 0 else 0
            left.append([x + nx * w * 0.8, y + ny * w * 0.8])
            right.append([x - nx * w * 1.0, y - ny * w * 1.0])
        for side, notches in ((right, ((54, 7, 0.42), (86, 7, 0.46), (114, 6, 0.38))), (left, ((70, 7, 0.32), (100, 7, 0.36)))):
            for kc, kw, depth in notches:   # a split in the vane: the edge pulled in toward the shaft
                for k in range(kc - kw, kc + kw + 1):
                    f = (1 - abs(k - kc) / kw) * depth * soft
                    side[k][0] += (spine[k][0] - side[k][0]) * f
                    side[k][1] += (spine[k][1] - side[k][1]) * f
        L2 = [tuple(p) for p in left]; R2 = [tuple(p) for p in right]
        c.poly(L2 + spine[::-1], with_alpha(ink[0]))
        c.poly(R2 + spine[::-1], with_alpha(ink[1]))
        if text:   # lines of writing, in black ink, running along the vane
            for f in (0.34, 0.62, 0.86):
                for side in (L2, R2):
                    c.line([(spine[k][0] + (side[k][0] - spine[k][0]) * f, spine[k][1] + (side[k][1] - spine[k][1]) * f) for k in range(int(n * 0.3), n - 14, 2)], 5, (36, 34, 44, 255))
        else:
            for k in range(int(n * 0.22), n - 8, 4):
                x, y = spine[k]
                for side, col in ((L2, ink[2]), (R2, ink[3])):
                    qx, qy = side[k]
                    c.line([(x, y), (x + (qx - x) * 0.94 + 6, y + (qy - y) * 0.94 - 6)], 3, with_alpha(col, min(alpha, 255)))
        c.stroke(spine[:int(n * 0.6)], 9, ink[4][:3] + ((alpha,) if alpha < 255 else ()))
        c.stroke(spine[int(n * 0.6):], 5, ink[5][:3] + ((alpha,) if alpha < 255 else ()))
    if shade:
        c.shadow(draw, blur=14, dy=10, alpha=140)
    draw()
    if roll:   # the foot of the feather is a rolled scroll
        ux, uy = dx / ln, dy / ln
        pts = [(base[0] + ux * k * 3, base[1] + uy * k * 3) for k in range(0, 52)]
        c.stroke(pts, 66, (214, 190, 150)); c.stroke(pts, 52, (244, 232, 206))
        c.dot(base[0], base[1], 34, (214, 190, 150, 255)); c.dot(base[0], base[1], 27, (244, 232, 206, 255))
        for r in (20, 13, 7):
            c.d.ellipse([(base[0] - r) * K, (base[1] - r) * K, (base[0] + r) * K, (base[1] + r) * K], outline=(190, 160, 118, 255), width=3 * K)
    if nib:
        c.poly([(base[0] + 9, base[1] - 12), (base[0] - 5, base[1] + 15), (base[0] - 10, base[1] + 22), (base[0] - 3, base[1] + 2)], (58, 50, 44, 255))


def _paper_side(c, kind, x0, x1, dark):
    """The sheet itself, left of centre, leaving room for the quill on the right."""
    def body():
        if kind == "page":
            c.poly([(x0, 214), (x1, 214), (x1, 740), (x1 - 70, 816), (x0, 816)], (252, 248, 238, 255))
        else:
            c.poly([(x0, 292), (x1, 292), (x1, 735), (x0, 735)], (252, 247, 234, 255))
            for y0 in (236, 718):
                c.d.rounded_rectangle([(x0 - 28) * K, y0 * K, (x1 + 28) * K, (y0 + 82) * K], radius=41 * K, fill=(214, 190, 150, 255))
                c.d.rounded_rectangle([(x0 - 28) * K, (y0 + 6) * K, (x1 + 28) * K, (y0 + 40) * K], radius=20 * K, fill=(232, 212, 176, 255))
                for xx in (x0 - 24, x1 + 24):
                    c.dot(xx, y0 + 41, 38, (200, 172, 130, 255)); c.dot(xx, y0 + 41, 20, (236, 218, 184, 255))
    c.shadow(body, blur=14, dy=12, alpha=140 if dark else 100)
    body()


def _side(bg, glow, theme, kind, x0=196, x1=628):
    c = Canvas(bg[0], bg[1], glow=glow)
    dark = bg[0][0] < 120
    _paper_side(c, kind, x0, x1, dark)
    ys = [380 + i * 62 for i in range(6)] if kind == "page" else [372 + i * 54 for i in range(6)]
    nibp = None
    for i, col in enumerate(PAL):
        y = ys[i]
        xs = x0 + 44
        end = (x1 - 118) if i == 5 else (x1 - 40 - (i % 3) * 30 - (i // 3) * 10)
        c.node(xs, y, col, ring=(252, 248, 238, 255), ro=14, ri=9)
        c.stroke(bez((xs, y), (xs + 90, y - 12), (end - 100, y + 12), (end, y)), 14, col)
        if i == 5:
            nibp = (end + 4, y)
    _feather2(c, nibp, (842, 196), QUILL_THEMES[theme][3], 74)
    c.dot(nibp[0], nibp[1], 7, PAL[5] + (255,))
    return c.finish()


def _behind(bg, glow, ghost, theme, horizontal=False):
    """The quill stands behind the sheet, like a pen in a holder."""
    c = Canvas(bg[0], bg[1], glow=glow)
    dark = bg[0][0] < 120
    if ghost:   # tone on tone: a pale feather printed on the background
        g = [(150, 170, 255, 70), (130, 150, 240, 50), (190, 205, 255, 90), (170, 186, 250, 70), (200, 212, 255, 110), (200, 212, 255, 110)]
        _feather2(c, (330, 900), (850, 176), g, 120, nib=False, shade=False, alpha=100)
    else:
        _feather2(c, (420, 760) if horizontal else (250, 860), (846, 186), QUILL_THEMES[theme][3], 96 if horizontal else 110, nib=False)
    if horizontal:
        def body():
            c.d.rounded_rectangle([214 * K, 590 * K, 810 * K, 800 * K], radius=34 * K, fill=(252, 247, 234, 255))
            for xx in (214, 810):   # the two rolled ends
                c.d.rounded_rectangle([(xx - 34) * K, 574 * K, (xx + 34) * K, 816 * K], radius=34 * K, fill=(214, 190, 150, 255))
                c.d.rounded_rectangle([(xx - 24) * K, 584 * K, (xx + 10) * K, 806 * K], radius=24 * K, fill=(232, 212, 176, 255))
                c.dot(xx, 695, 14, (196, 164, 120, 255))
        c.shadow(body, blur=14, dy=12, alpha=140 if dark else 100)
        body()
        for i, col in enumerate(PAL):
            y = 628 + i * 27
            end = 770 - (i % 3) * 44 - (i // 3) * 14
            c.stroke(bez((286, y), (400, y - 6), (end - 120, y + 6), (end, y)), 11, col)
    else:
        def body():
            c.poly([(226, 230), (706, 230), (706, 736), (636, 816), (226, 816)], (252, 248, 238, 255))
        c.shadow(body, blur=14, dy=14, alpha=140 if dark else 100)
        body()
        c.poly([(706, 736), (636, 816), (636, 744)], (214, 206, 186, 255))
        for i, col in enumerate(PAL):
            y = 330 + i * 70
            c.node(282, y, col, ring=(252, 248, 238, 255), ro=15, ri=10)
            c.stroke(bez((282, y), (390, y - 14), (520, y + 14), (650 - (i % 3) * 52 - (i // 3) * 22, y)), 15, col)
    return c.finish()


def better1():   # page left, navy quill right, on warm light
    return _side(((248, 240, 222), (228, 212, 182)), (300, 240, 340, (255, 255, 255), 150), "light", "page")


def better2():   # the same on dark blue, gold quill
    return _side(((46, 40, 92), (16, 14, 38)), (300, 240, 340, (120, 104, 230), 110), "gold", "page")


def better3():   # scroll left, teal quill right, on cream
    return _side(((246, 242, 232), (222, 226, 218)), (300, 240, 340, (255, 255, 255), 150), "teal", "scroll")


def better4():   # a ghost of a quill printed on the background, page in front
    return _behind(((30, 36, 66), (10, 12, 28)), (300, 240, 360, (90, 110, 230), 110), True, None)


def better5():   # a scroll in front, a quill standing behind it, on blue
    return _behind(((70, 124, 220), (30, 62, 148)), (780, 200, 340, (160, 200, 255), 130), False, "blue", horizontal=True)


def better6():   # the same on gold with a burgundy quill
    return _behind(((242, 218, 166), (212, 176, 112)), (780, 200, 340, (255, 240, 200), 140), False, "sepia", horizontal=True)


# ---- fusions: the quill and the scroll made into one thing; the writing is black
INK = (36, 34, 44, 255)
PAPER = (252, 247, 234, 255)
ROLL = (214, 190, 150, 255)


def _scroll_upright(c, cx, cy, w, h, lines=4, rod=1.0):
    """A rolled-at-both-ends scroll, upright, centred on (cx, cy), with black writing."""
    x0, x1, y0, y1 = cx - w / 2, cx + w / 2, cy - h / 2, cy + h / 2
    c.poly([(x0, y0 + 40), (x1, y0 + 40), (x1, y1 - 40), (x0, y1 - 40)], PAPER)
    for yy in (y0, y1 - 82):
        c.d.rounded_rectangle([(x0 - 26) * K, yy * K, (x1 + 26) * K, (yy + 82) * K], radius=41 * K, fill=ROLL)
        c.d.rounded_rectangle([(x0 - 26) * K, (yy + 6) * K, (x1 + 26) * K, (yy + 40) * K], radius=20 * K, fill=(232, 212, 176, 255))
        for xx in (x0 - 22, x1 + 22):
            c.dot(xx, yy + 41, 38, (200, 172, 130, 255)); c.dot(xx, yy + 41, 20, (236, 218, 184, 255))
    gap = (h - 82 * 2 - 70) / max(1, lines - 1)
    for i in range(lines):
        y = y0 + 82 + 36 + i * gap
        end = x1 - 40 - (i % 2) * 50 - (30 if i == lines - 1 else 0)
        c.stroke([(x0 + 40 + k * 4, y) for k in range(int((end - x0 - 40) / 4))], 13, INK[:3])


def fusion1():   # a scroll and a quill, crossed, on cream
    c = Canvas((248, 240, 222), (228, 212, 182), glow=(300, 240, 340, (255, 255, 255), 150))
    c.sub(lambda: _scroll_upright(c, 512, 512, 290, 560, lines=7), angle=28, center=(512, 512))
    _feather2(c, (250, 850), (800, 200), QUILL_THEMES["light"][3], 76)
    return c.finish()


def fusion2():   # the same, on dark blue with a gold quill
    c = Canvas((46, 40, 92), (16, 14, 38), glow=(300, 240, 340, (120, 104, 230), 110))
    c.sub(lambda: _scroll_upright(c, 512, 512, 290, 560, lines=7), angle=28, center=(512, 512), alpha=160)
    _feather2(c, (322, 786), (730, 268), QUILL_THEMES["gold"][3], 60)
    return c.finish()


def fusion3():   # a feather made of parchment, written on
    c = Canvas((46, 40, 92), (16, 14, 38), glow=(780, 200, 340, (120, 104, 230), 110))
    ink = [PAPER, (232, 220, 192, 255), None, None, (120, 90, 60), (96, 70, 46)]
    _feather2(c, (252, 842), (800, 176), ink, 150, text=True, soft=0.55)
    return c.finish()


def fusion4():   # a feather made of parchment whose foot is a rolled scroll
    c = Canvas((30, 72, 62), (10, 34, 30), glow=(780, 200, 340, (70, 190, 150), 100))
    ink = [PAPER, (232, 220, 192, 255), None, None, (120, 90, 60), (96, 70, 46)]
    _feather2(c, (262, 828), (806, 180), ink, 150, nib=False, text=True, roll=True, soft=0.55)
    return c.finish()


def fusion5():   # a scroll that hangs from a quill: the quill is its rod
    c = Canvas((244, 246, 240), (214, 226, 222), glow=(300, 240, 340, (255, 255, 255), 150))

    def hanging():
        c.poly([(286, 300), (738, 300), (738, 760), (286, 760)], PAPER)
        c.d.rounded_rectangle([262 * K, 726 * K, 762 * K, 800 * K], radius=37 * K, fill=ROLL)
        c.d.rounded_rectangle([262 * K, 732 * K, 762 * K, 770 * K], radius=19 * K, fill=(232, 212, 176, 255))
        for xx in (266, 758):
            c.dot(xx, 763, 34, (200, 172, 130, 255)); c.dot(xx, 763, 18, (236, 218, 184, 255))
        for i in range(5):
            y = 390 + i * 62
            end = 700 - (i % 2) * 60 - (40 if i == 4 else 0)
            c.stroke([(330 + k * 4, y) for k in range(int((end - 330) / 4))], 13, INK[:3])
    c.shadow(hanging, blur=14, dy=12, alpha=100)
    hanging()
    _feather2(c, (170, 330), (860, 250), QUILL_THEMES["teal"][3], 62, nib=False)
    return c.finish()


def fusion6():   # the hanging scroll again, on dark blue with a gold quill as its rod
    c = Canvas((46, 40, 92), (16, 14, 38), glow=(300, 240, 340, (120, 104, 230), 110))

    def hanging():
        c.poly([(286, 300), (738, 300), (738, 760), (286, 760)], PAPER)
        c.d.rounded_rectangle([262 * K, 726 * K, 762 * K, 800 * K], radius=37 * K, fill=ROLL)
        c.d.rounded_rectangle([262 * K, 732 * K, 762 * K, 770 * K], radius=19 * K, fill=(232, 212, 176, 255))
        for xx in (266, 758):
            c.dot(xx, 763, 34, (200, 172, 130, 255)); c.dot(xx, 763, 18, (236, 218, 184, 255))
        for i in range(5):
            y = 390 + i * 62
            end = 700 - (i % 2) * 60 - (40 if i == 4 else 0)
            c.stroke([(330 + k * 4, y) for k in range(int((end - 330) / 4))], 13, INK[:3])
    c.shadow(hanging, blur=14, dy=12, alpha=150)
    hanging()
    _feather2(c, (170, 330), (860, 250), QUILL_THEMES["gold"][3], 62, nib=False, soft=0.7)
    return c.finish()


def fusion7():   # the paper feather, on bright blue
    c = Canvas((70, 124, 220), (30, 62, 148), glow=(780, 200, 340, (160, 200, 255), 130))
    ink = [PAPER, (232, 220, 192, 255), None, None, (120, 90, 60), (96, 70, 46)]
    _feather2(c, (252, 842), (800, 176), ink, 150, text=True, soft=0.55)
    return c.finish()


MORE5 = ["fusion1", "fusion2", "fusion3", "fusion4", "fusion5", "fusion6", "fusion7"]
TITLES.update({"fusion1": "11a. Scroll and quill, crossed", "fusion2": "11b. Crossed, gold quill on dark", "fusion3": "11c. A feather made of paper", "fusion4": "11d. Paper feather, rolled foot",
               "fusion5": "11e. Scroll hanging from a quill", "fusion6": "11f. Same, on dark blue, gold quill", "fusion7": "11g. Paper feather, on blue"})

DRAW = {n: globals()[n] for n in NAMES + MORE + MORE2 + MORE3 + MORE4 + MORE5 if n not in ("quill",)}
DRAW["quill"] = quill


def chosen():
    try:
        n = open(os.path.join(HERE, "icon.txt"), encoding="utf-8").read().strip().lower()
    except OSError:
        n = ""
    return n if n in DRAW else "braid"


def render(name=None):
    """The 1024x1024 icon of that design (the chosen one by default); None when Pillow is not installed."""
    try:
        return DRAW[name or chosen()]()
    except ImportError:
        return None


def sheet(out_dir, names=None, fname="options.png", cols=3, first=1):
    """Designs on one picture, labelled, so one can be chosen."""
    names = names or NAMES
    Image, ImageDraw, _ = _imports()
    from PIL import ImageFont
    cell, pad, lab = 400, 34, 54
    rows = (len(names) + cols - 1) // cols
    img = Image.new("RGB", (cols * (cell + pad) + pad, rows * (cell + lab + pad) + pad), (236, 236, 232))
    d = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 26)
    except OSError:
        font = None
    for i, n in enumerate(names):
        ic = render(n)
        ic.save(os.path.join(out_dir, n + ".png"))
        x, y = pad + (i % cols) * (cell + pad), pad + (i // cols) * (cell + lab + pad)
        small = ic.resize((cell, cell), Image.LANCZOS)
        img.paste(small, (x, y), small)
        d.text((x + 6, y + cell + 10), TITLES[n] if first is None else f"{first + i}. {TITLES[n]}", fill=(30, 30, 30), font=font)
    img.save(os.path.join(out_dir, fname))


if __name__ == "__main__":
    out = os.path.join(os.path.dirname(HERE), "docs", "icons")
    os.makedirs(out, exist_ok=True)
    if len(sys.argv) > 1 and sys.argv[1] in DRAW:
        render(sys.argv[1]).save(os.path.join(out, sys.argv[1] + ".png"))
    else:
        sheet(out)
        sheet(out, MORE, "options2.png", cols=4, first=len(NAMES) + 1)
        sheet(out, MORE2, "options3.png", cols=3, first=None)
        sheet(out, MORE3, "options4.png", cols=3, first=None)
        sheet(out, MORE4, "options5.png", cols=3, first=None)
        sheet(out, MORE5, "options6.png", cols=3, first=None)
    print("wrote", out)
