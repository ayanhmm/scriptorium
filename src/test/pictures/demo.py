"""The invented story the pictures are taken of: the tests' own (checks/fixtures/salt-road.json), with a map and a few more scenes, so that no part of
the app looks empty. Nothing here comes from a real story."""
import json, os, time

HERE = os.path.dirname(os.path.abspath(__file__))
FIXTURE = os.path.join(os.path.dirname(HERE), "checks", "fixtures", "salt-road.json")

SCENES = {   # chapter: [title, location, storylines, status, text]
    "m3": [["Counting exits", "p2", ["pl2"], "draft", "Hale's lanterns come up over the flats like a second set of stars. Tomas kicks sand across the fire.\n\n“How long?” says Mira.\n\n“Long enough to be sorry,” he says."]],
    "m4": [["The question", "p3", ["pl1", "pl2"], "draft", "“Whose compass is it?” asks Sister Ione.\n\nMira opens her mouth to say *mine*, and cannot."]],
    "m5": [["What the knife cuts", "p4", ["pl3"], "outlined", "The rope that holds the ferry has never been cut. Tomas looks at it for a long time."]],
    "m6": [["A seat at the table", "p5", ["pl2"], "written", "There are two chairs. Lady Corvane has had both of them made by the same carpenter, twenty years apart."],
           ["Captain Hale's advice", "p5", ["pl2", "pl3"], "draft", "“Eat,” says Hale. “She is kinder to people who eat.”"]],
    "m7": [["The unlit lamp", "p6", ["pl1"], "written", "The glass is cold now. Mira sets the lantern where the lamp used to be, and every gull on the rock turns to look."],
           ["Tomas pays", "p6", ["pl3"], "outlined", "The Ferryman holds out his hand. This time it is empty, and that is the point."]],
    "m8": [["Low water", "p1", ["pl1", "pl2"], "idea", "The tide goes out further than anyone has seen it go, and leaves the harbour's oldest boat standing upright in the sand."]],
}
WHERE = {   # who is where in each of the 8 chapters: a location's number, 100 not born, 101 dead, 0 as before
    "Mira": [1, 1, 2, 3, 4, 5, 6, 1], "Tomas": [1, 1, 2, 2, 4, 3, 6, 6], "Pip": [0, 1, 2, 3, 3, 5, 6, 1], "Brann": [1, 1, 1, 3, 3, 4, 6, 101],
    "Sister Ione": [3, 3, 3, 3, 3, 3, 5, 3], "Lady Corvane": [5, 5, 5, 5, 5, 5, 6, 5], "Captain Hale": [5, 5, 5, 2, 4, 5, 5, 4], "The Ferryman": [4, 4, 4, 4, 4, 2, 6, 4]}
CARRIED = {"Silver compass": [0, 1, 2, 3, 4, 5, 6, 1], "Salt-iron knife": [1, 1, 2, 2, 4, 4, 4, 4]}


def shape(i, layer, **o):
    return dict({"id": i, "l": layer, "fill": "none", "stroke": "#333333", "sw": 0}, **o)


def line(i, layer, pts, look, colour, width, closed=False, fill="none"):
    return shape(i, layer, k="path", p=pts, c=closed, s=True, st=look, stroke=colour, sw=width, fill=fill)


def the_map():
    coast = [[150, 330], [330, 190], [620, 130], [900, 170], [1130, 110], [1400, 230], [1490, 470], [1390, 700], [1180, 790], [960, 880], [700, 830], [470, 900], [260, 770], [190, 560]]
    pins = {"p1": (.17, .52), "p2": (.36, .60), "p3": (.44, .27), "p4": (.57, .56), "p5": (.76, .34), "p6": (.85, .66)}
    label = lambda i, x, y, t, size, colour: shape(i, "labels", k="label", x=x, y=y, t=t, fs=size, fill=colour)
    return {"id": "realm", "name": "The Salt Coast", "w": 1600, "h": 1000, "pins": [{"id": "pin" + k, "place": k, "x": x, "y": y} for k, (x, y) in pins.items()],
            "shapes": [shape("sea", "water", k="rect", x=0, y=0, w=1600, h=1000, fill="#9cc7dd"),
                       line("coast", "land", coast, "", "#7d9b62", 4, True, "#cfdcae"),
                       line("flats", "terrain", [[430, 560], [620, 510], [800, 560], [770, 690], [580, 730], [440, 670]], "", "#d9cfae", 2, True, "#efe7cf"),
                       line("river", "routes", [[1010, 200], [960, 330], [905, 440], [912, 560], [880, 700], [900, 850]], "river", "#3f7fbf", 7),
                       line("road1", "routes", [[272, 520], [420, 590], [576, 600]], "road", "#8a6a45", 5),
                       line("road2", "routes", [[576, 600], [610, 440], [704, 270]], "road", "#8a6a45", 5),
                       line("road3", "routes", [[704, 270], [820, 430], [912, 560]], "road", "#8a6a45", 5),
                       line("road4", "routes", [[912, 560], [1060, 480], [1216, 340]], "road", "#8a6a45", 5),
                       line("path5", "routes", [[1216, 340], [1330, 500], [1360, 660]], "path", "#8a6a45", 4),
                       line("border", "borders", [[1060, 130], [1040, 380], [1090, 600], [1060, 830]], "border", "#8e3b46", 3),
                       label("t1", 1230, 910, "The Grey Sea", 44, "#3c6f8d"), label("t2", 640, 705, "The salt flats", 30, "#8a7a4c"), label("t3", 1130, 250, "Corvane", 34, "#7a3a44")]}


def positions(kind, table):
    return [{kind: who, "m": f"m{i + 1}", "p": f"p{p}"} for who, row in table.items() for i, p in enumerate(row) if p]


def salt_road(with_map=True):
    d = json.load(open(FIXTURE, encoding="utf-8"))
    d["meta"]["title"] = "The Salt Road"
    n = 100
    for m, scenes in SCENES.items():
        plot = d["details"]["episode:" + m]["scenes"].setdefault("plot", [])
        for title, place, lines, status, text in scenes:
            n += 1
            plot.append({"id": f"s{n}", "title": title, "place": place, "plotlines": lines, "status": status, "text": text, "t": len(plot) + 1})
    for e in d["entities"]:
        if e["id"] == "Mira":
            e["aliases"] = [a for a in e["aliases"] if a["name"] != "Mira"]
            e["aliases"].append({"name": "The net-mender", "m": "m1", "to": "m2"})
    d["keys"] = positions("e", WHERE)
    d["wkeys"] = positions("w", CARRIED)
    if with_map:
        d["maps"] = [the_map()]
    return d


def write(folder, d, days=0):
    os.makedirs(folder, exist_ok=True)
    with open(os.path.join(folder, "data.json"), "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False)
    then = time.time() - days * 86400
    for f in (os.path.join(folder, "data.json"), folder):
        os.utime(f, (then, then))


def other(title, chapters):   # a shorter story for the Home page
    d = salt_road(False)
    d["meta"]["title"], d["moments"] = title, d["moments"][:chapters]
    keep = {m["id"] for m in d["moments"]}
    for k in ("keys", "wkeys"):
        d[k] = [x for x in d[k] if x["m"] in keep]
    d["arcs"], d["subarcs"], d["links"] = [], [], []
    d["details"] = {k: v for k, v in d["details"].items() if not k.startswith("episode:") or k[8:] in keep}
    for x in d["entities"]:
        x.pop("aliases", None)
    return d


def library(top, clips):
    """The stories folder: for the pictures the story and four shorter ones (the Home page); for the clips one each, that of "place" with an empty chart."""
    write(f"{top}/the-salt-road", salt_road(), .1)
    if clips:   # each clip has a story of its own, so that none sees what another one changed
        for name in ("split", "board", "writing", "map", "search", "go", "save"):
            write(f"{top}/{name}", salt_road())
        bare = salt_road(False)
        bare["keys"], bare["wkeys"] = [], []
        write(f"{top}/place", bare)
        return
    for title, chapters, days in (("Harbour Notes", 3, 2), ("A Quiet Ending", 6, 9), ("The Ferryman's Daughter", 5, 21), ("Glass Weather", 4, 40)):
        write(f"{top}/{title.lower().replace(' ', '-').replace(chr(39), '')}", other(title, chapters), days)
