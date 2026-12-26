#!/usr/bin/env python3
"""The page checks of Scriptorium in Java: each test starts the Java server on a scratch stories folder (a copy of the small invented story in
src/test/checks/fixtures/salt-road.json), opens the page in a headless Google Chrome (src/test/checks/browser-run.js), runs the scripts in src/test/checks/scripts/ inside it,
and reads back what they found and what ended up on disk. Your own stories are never touched.

    python3 src/test/checks/page_test.py --changed   only the tests of the files changed since they last passed (everything once in a while)
    python3 src/test/checks/page_test.py             everything
    python3 src/test/checks/page_test.py -k stories  only the tests whose name contains "stories"
    python3 src/test/checks/page_test.py --keep      keep the scratch folders (their paths are printed)
    python3 src/test/checks/page_test.py --files a b …   the tests page-map.json gives these files (GitHub's runs on a PR; --list only says which)

Needs Node 22 and Google Chrome. The server's own checks are src/test/run.sh server (src/test/java/scriptorium/ServerTests.java).
"""
import copy, glob, hashlib, json, os, re, shutil, socket, subprocess, sys, tempfile, time


from page_kit import ROOT, SCRIPTS   # noqa: E402
CHROME = os.environ.get("SCRIPTORIUM_CHROME") or "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
CLASSES = os.path.join(tempfile.gettempdir(), "scriptorium-java-classes-page")   # this runner's own build (review 2026-12-09 #10: the server's checks build their own, so the two never swap each other's)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from testkit import map_entry   # noqa: E402
import restore_page_checks   # noqa: E402  (Settings ▸ Restore a previous version… in a browser)
from storyfixtures import FIXTURE, AREAS, detail_file, split3, split4, disk_stamp, write_layout4, save4, pieces, load_json, pt, story, write_json, write_layout3, write_layout2   # noqa: E402,F401  (one copy of the story helpers: review 2026-12-09 #33)
from page_story_setups import (   # noqa: E402
    setup_without, verify_saved_without, verify_saved_without_storylines, setup_alone, verify_alone,
    setup_story, setup_bad_colour, setup_maps_hand, setup_maps_without, verify_maps1, verify_maps3,
    verify_maps_without, setup_maps_realm, setup_maps_packs, verify_maps4, verify_maps5, setup_stale_copy,
    verify_viewcopy, setup_pieces, verify_pieces, setup_lazy, verify_lazy, verify_paras,
    setup_turns, setup_found, verify_found, setup_pieces4, verify_merge4, setup_presence,
    verify_presence, setup_guide, setup_snaps, verify_snaps, setup_suggest, verify_suggest,
    verify_autosave, setup_crowd)
from page_menus_setups import setup_menus_lib   # noqa: E402
from page_review_setups import (   # noqa: E402
    setup_review, verify_review, DAMAGED_M3, setup_review2, verify_review2, verify_review3,
    setup_review5, verify_review5, DAMAGED_CHART, setup_review6, verify_review6, verify_fix_merge,
    setup_fix_open, verify_fix_open, verify_fix_sugg, setup_old_fix1, verify_old_fix1, setup_lost_scene,
    setup_two_windows, verify_two_windows, setup_layout2,
    verify_layout2, setup_split_library, verify_split_library, setup_split, setup_old_column, setup_library,
    setup_empty_library, folders, verify_library, setup_cards, verify_cards, verify_savebtn,
    verify_new)


TESTS = [
    ("top bar, menus and help", "story", setup_story, ["topbar.js"], None),
    ("filters and cast dropdowns", "story", setup_story, ["filters_cast.js"], None),
    ("side panels and Cast groups start folded, choices kept, older saved choices fold once", "story", setup_story, ["b2_folds1.js"], None),
    ("side panels and Cast groups start folded on a phone", "story", setup_story, ["b2_narrow1.js"], None),
    ("writing desk and entire script", "story", setup_story, ["writing.js"], None),
    ("folding sections start folded: scenes and side notes in the panel, the entire script", "story", setup_story, ["fold1.js"], None),
    ("one order for the chart, the scenes board and the writing desk", "story", setup_split, ["order.js"], None),
    ("a story kept in pieces opens whole and saves only what changed", "story", setup_pieces, ["pieces1.js"], verify_pieces),
    ("lazy loading: text is read when needed, never written or lost unread", "story", setup_lazy, ["lazy1.js"], verify_lazy),
    ("texts not used for 10 minutes are let go (not on screen, not changed)", "story", setup_pieces4, ["idle1.js"], None),
    ("autosave every 2, 5 or 10 minutes, when chosen, and a warning when it fails", "story", setup_pieces4, ["autosave1.js"], verify_autosave),
    ("lazy loading: texts not used lately are let go, undo history has a size limit", "story", setup_pieces4, ["lazy2.js"], None),
    ("several people: merging, conflicts, undo of your own changes, ids, history", "story", setup_pieces4, ["merge4.js"], verify_merge4),
    ("paragraphs: ids that follow the words, paragraph merges, reviewing your changes", "story", setup_pieces4, ["paras1.js"], verify_paras),
    ("compare: any saved version with the text now or another version, snapshots line by line", "story", setup_pieces4, ["compare1.js"], None),
    ("who else has the story open: faces in the top bar, marked chapters, a warning in the details panel", "story", setup_presence, ["presence1.js"], verify_presence),
    ("the AI import guide: its example story opens as written, and Help has the guide", "story", setup_guide, ["guide1.js"], None),
    ("snapshots: read when needed, saved with Save, let go and read back intact, never let go while unsaved", "story", setup_snaps, ["snaps1.js"], verify_snaps),
    ("agent suggestions: every change listed to keep or leave, texts line by line, nothing written until Save", "story", setup_suggest, ["suggest1.js"], verify_suggest),
    ("fixes from the code review: a damaged text file is never written over, own <words> kept in exports, ⌘J leaves the writing desk", "story", setup_review, ["review1.js"], verify_review),
    ("fixes from the third review: renaming an unread entry keeps its text, a damaged text stays unread, long texts are never cut", "story", setup_review2, ["review2.js"], verify_review2),
    ("fixes from the third review: Import a Copy, then undo, then save keeps texts never opened", "story", setup_pieces4, ["review3.js"], verify_review3),
    ("fixes from the fourth review: delete then undo keeps the text, renaming onto a deleted name, renaming by capitals only, limits refuse instead of cutting", "story", setup_review5, ["review5.js"], verify_review5),
    ("fixes from the fourth review (medium): undo across Import a Copy, a damaged chart file, a key that is not an entry’s", "story", setup_review6, ["review6.js"], verify_review6),
    ("tests for the fourth review's merge fixes: no save while the merge window is open, comments survive, a text changed since opening, an automatic merge does not stop leaving", "story", setup_pieces4, ["fix_merge1.js", "fix_merge2.js"], verify_fix_merge),
    ("tests for the fourth review's fixes with a damaged text: no endless reads, the refusal says what and why, a premise not read yet", "story", setup_review2, ["fix_damaged1.js"], None),
    ("tests for the fourth review's page fixes: limits refuse, colours, a queued leave, one report, four reads at a time, the note limit, no reading again, keyboard and screen readers", "story", setup_pieces4, ["fix_page1.js"], None),
    ("tests for the fourth review: a story past a limit opens with saving off", "story", setup_fix_open, ["fix_open1.js"], verify_fix_open),
    ("tests for the fourth review: applying agent suggestions writes only what changed", "story", setup_suggest, ["fix_sugg1.js"], verify_fix_sugg),
    ("tests for the 2026-12-01 review's fixes: <!--<script> in a text, a long name, the other writer's order, menus and the board by keyboard", "story", setup_old_fix1, ["old_fix1.js"], verify_old_fix1),   # (it runs here too: review 2026-12-09 #28)
    ("tests for the 2026-12-01 review: a whole copy with a damaged text refuses", "story", setup_review2, ["old_fix2.js"], None),
    ("tests for the 2026-12-01 review: a lost save that renamed a scene counts as a change", "story", setup_lost_scene, ["old_fix3.js"], None),
    ("saves take turns, and a save replaced at the same moment is merged back", "story", setup_turns, ["turns1.js"], None),
    ("lost saves and conflicted copies are found on opening and merged back", "story", setup_found, ["found1.js"], verify_found),
    ("a story in the older pieces layout is converted by its first save", "story", setup_layout2, ["layout2.js"], verify_layout2),
    ("copying and renaming a story kept in pieces", "lib", setup_split_library, ["splitlib1.js", "splitlib2.js", "splitlib3.js"], verify_split_library),
    ("saving only when the Save button is pressed", "story", setup_story, ["savebtn.js"], verify_savebtn),
    ("review 2026-12-09 #1: a new story saved from two windows keeps both windows' work", "story", setup_two_windows, ["review_fresh1.js"], verify_two_windows),
    ("without the scene board add-on: its places say to contact the app administrator, the rest works", "story", setup_without("scene-board"), ["noaddon_board.js"], verify_saved_without),
    ("without the connections page add-on: its places say to contact the app administrator, the rest works", "story", setup_without("connections"), ["noaddon_connections.js"], verify_saved_without),
    ("without the writing desk add-on: its places say to contact the app administrator, the rest works", "story", setup_without("writing-desk"), ["noaddon_writing.js"], verify_saved_without),
    ("without the storylines add-on: its places say to contact the app administrator, the rest works", "story", setup_without("storylines"), ["noaddon_storylines.js"], verify_saved_without_storylines),
    ("without the pictures add-on: its places say to contact the app administrator, the rest works", "story", setup_without("pictures"), ["noaddon_pictures.js"], verify_saved_without),
    ("without the AI agents add-on: its places say to contact the app administrator, the rest works", "story", setup_without("ai-agents"), ["noaddon_ai.js"], verify_saved_without),
    ("without the AI agents add-on, on the stories screen: Import a story says to contact the app administrator", "lib", setup_without("ai-agents", lib=True), ["noaddon_ai_lib.js"], None),
    ("without the timeline chart add-on: its place says to contact the app administrator, the rest works", "story", setup_without("timeline-chart"), ["noaddon_chart.js"], verify_saved_without),
    ("locations reorder only when asked (toolbar button)", "story", setup_story, ["rowsbtn.js"], None),
    ("light or dark from Site Settings", "story", setup_story, ["theme1.js"], None),
    ("the Save button alone says what is saved, and See changes opens the review", "story", setup_story, ["savebtn2.js"], None),
    ("Settings > Import and export, in place of the File button", "story", setup_story, ["transfer1.js"], None),
    ("the map's Shape menu has the landmarks: rivers, roads, mountains, towns", "story", setup_story, ["maps_landmarks.js"], None),
    ("Site Settings > Storage: Your link, and Make a new link", "story", setup_story, ["link_page1.js"], None),
    ("Site Settings > Storage: Back up everything, and Read a backup back with its preview", "story", setup_story, ["backup_page1.js"], None),
    ("legend and help only on the chart", "story", setup_story, ["legend.js"], None),
    ("viewable copy, no automatic story.html", "story", setup_stale_copy, ["viewcopy.js"], verify_viewcopy),
    ("pictures: captions first, fetched on Fetch image", "story", setup_story, ["pictures.js"], None),
    ("split scene wise (chart)", "story", setup_split, ["split.js"], None),
    ("old column name is upgraded", "story", setup_old_column, ["migration.js"], None),
    ("maps: the map desk: a new map, every tool, fill, move, reshape, layers, undo and redo, saved as index/maps.json", "story", setup_story, ["maps1.js"], verify_maps1),
    ("maps: a hand-written index/maps.json is checked: colours, unknown shapes, a label's markup, a picture's name", "story", setup_maps_hand, ["maps2.js"], None),
    ("maps: Trace a picture: a large picture is made smaller, kept in images/, and laid under the map", "story", setup_story, ["maps3.js"], verify_maps3),
    ("maps: Places: pins dragged on, one per location on each map, renamed with the location, moved, opened; a pin that opens another map, and back", "story", setup_story, ["maps4.js"], verify_maps4),
    ("maps: Symbols from the packs, cleaned; your own pieces kept and stamped", "story", setup_maps_packs, ["maps5.js"], verify_maps5),
    ("maps: Journeys: the characters move chapter by chapter, along a road drawn between two pins, as the chart shows them", "story", setup_maps_realm, ["maps6.js"], None),
    ("maps: ⬇ SVG and ⬇ PNG save the map as a picture", "story", setup_maps_realm, ["maps7.js"], None),
    ("the left menu, Site Settings and the addresses in a story", "story", setup_story, ["shell1.js"] + ["shell3.js"] * 17, None),
    ("names on hover, columns that fold, dragging scenes, menus that follow their card, named formatting tools", "story", setup_story, ["ui25.js"], None),
    ("the ? buttons, the text boxes, the shortcuts' keys and the feature flags in a story", "story", setup_story, ["help1.js", "help2.js"], None),
    ("the ? buttons, the text boxes and the keys on the stories screen", "lib", setup_library, ["help3.js"], None),
    ("the left menu, Site Settings and the addresses on the stories screen", "lib", setup_library, ["shell2.js"], None),
    ("the ⌘K box in a story: pages, people, scenes, commands, the keys, unsaved edits asked about", "story", setup_story, ["quick1.js"], None),
    ("the ⌘K box on Home and in the guide", "lib", setup_library, ["quick2.js"], None),
    ("without the maps add-on: the left menu has no Map, and the story keeps its maps when it saves", "story", setup_maps_without, ["noaddon_maps.js"], verify_maps_without),
    ("stories screen cards come from card.json", "lib", setup_cards, ["cards.js"], verify_cards),
    ("Sort on Home: by last change, newest, oldest, name; remembered; only from two stories; unknown dates last", "lib", setup_menus_lib, ["menus_sort1.js"], None),
    ("Sort in a story: the cast list and the table by name, the story's own order unchanged", "story", setup_story, ["menus_sort2.js"], None),
    ("Contents on Home: the parts a story card shows, kept, hidden parts take no space", "lib", setup_menus_lib, ["menus_contents1.js"], None),
    ("Contents on the scene board: places, storylines, status colour; dragging still works", "story", setup_story, ["menus_contents2.js"], None),
    ("filters and order in the address: links, reload, Back, unknown ids left out, the story untouched", "story", setup_story, ["menus_address1.js"], None),
    ("Home's order in the address", "lib", setup_menus_lib, ["menus_address2.js"], None),
    ("Site Settings, Page menus: each option on or off, Restore defaults, on Home", "lib", setup_menus_lib, ["menus_settings1.js"], None),
    ("Site Settings, Page menus: a filter turned off is not offered and filters nothing", "story", setup_story, ["menus_settings2.js"], None),
    ("stories screen", "lib", setup_library, [f"stories{i}.js" for i in range(1, 7)], verify_library),
    ("new story and examples", "lib", setup_empty_library, [f"newstory{i}.js" for i in range(1, 5)], verify_new),
    ("tests for the 2026-12-24 review: deleted twice, Undo still brings the text back", "story", setup_pieces4, ["dec24_undo1.js"], None),
    ("tests for the 2026-12-24 review: the map desk (double-click, cancelled drags, a traced picture's map, long lines)", "story", setup_story, ["dec24_maps1.js"], None),
    ("item 30: the scene board on its own (its start.sh): only it and Settings in the left menu, Undo and Save work", "story", setup_alone("scene-board"), ["alone1.js"], verify_alone),
    ("the writing desk on its own with a story that has no scenes: it says so and starts the first one", "story", setup_alone("writing-desk", scenes=False), ["alone2.js"], None),
    ("a phone: panels lie over the view, nothing runs out of the window, the writing desk, the table and the map can be used", "story", setup_maps_realm, ["narrow1.js"], None),
    ("tests for the 2026-12-24 review: the shortcuts shown are the ones that work", "story", setup_story, ["dec24_keys1.js"], None),
    ("tests for the 2026-12-24 review: away from a Mac the shortcuts are written with Alt (Linux)", "story", setup_story, ["dec24_keys2.js"], None),
    ("tests for the 2026-12-24 review: away from a Mac the shortcuts are written with Alt (Windows)", "story", setup_story, ["dec24_keys3.js"], None),
    ("tests for the 2026-12-24 review: what is removed leaves nothing pointing at it", "story", setup_story, ["dec24_removed1.js"], None),
    ("tests for the 2026-12-24 review: storylines, scenes moved between chapters, ＋ Scene on an unread chapter", "story", setup_pieces4, ["dec24_scenes1.js"], None),
    ("each view of a story is a page of its own (pages and APIs, step 4)", "story", setup_pieces4, ["pages1.js"], None),
    ("unsaved edits and Undo go along from page to page (pages and APIs, step 4)", "story", setup_pieces4, ["draft_page1.js"] * 7, None),
    ("the same for a story still kept in one file", "story", setup_story, ["draft_page2.js"] * 3, None),
    ("edits a closed window left are offered back: brought back, kept for later, thrown away", "story", setup_pieces4, ["left1.js"] * 6, None),
    ("reading a story by its addresses (/api/stories/…) tells it as the page has it", "story", setup_pieces4, ["api_read1.js"], None),
    ("tests for the 2026-12-24 review: removing a column counts unread texts, Save pressed twice", "story", setup_pieces4, ["dec24_unread1.js"], None),
    ("tests for the 2026-12-24 review: smaller ones (a cancelled card drag, a filter that is gone, a pin after an undo)", "story", setup_story, ["dec24_small1.js"], None),
    ("tests for the 2026-12-24 review: seen by hand (the map fits its window, menu lines, the Editing strip, a narrow window)", "story", setup_story, ["dec24_look1.js"], None),
    ("item 4: long lists show 10 rows with a thin scroll bar (cast groups, filter lists, menus), the keyboard and dragging scroll them", "story", setup_crowd, ["lists1.js"], None),
    ("item 5: drop-downs with more than 12 choices are searchable (keys, é matches e, the real select underneath, dialogs, window edges)", "story", setup_story, ["select1.js"], None),
    ("tests for the 2026-12-24 review: see-through pictures, and closing the large picture", "story", setup_story, ["dec24_pictures1.js"], None),
    ("tests for the 2026-12-09 mac/web review #2: a merge window keeps a text read while it was open", "story", setup_pieces4, ["review_merge_now1.js"], None),
    ("tests for the 2026-12-09 mac/web review #5: Apply refuses when the story changed while the suggestions were open", "story", setup_suggest, ["review_sugg_now1.js"], None),
    ("tests for the 2026-12-09 mac/web review #6: moving a chapter in Chapters… keeps every arc", "story", setup_story, ["review_chap_move1.js"], None),
    ("tests for the 2026-12-09 mac/web review #7: undo with the Chapters window open does not cut it off from the story", "story", setup_story, ["review_undo_dlg1.js"], None),
    ("tests for the 2026-12-09 mac/web review #8: names and lines like \"constructor\" save", "story", setup_story, ["review_proto1.js"], None),
    ("tests for the 2026-12-09 mac/web review #10: unchecked arc and mini-icon colours never reach a style", "story", setup_bad_colour, ["review_colour1.js"], None),
    ("tests for the 2026-12-09 mac/web review #19: a link and a scene move made from the keyboard", "story", setup_story, ["review_keyboard1.js"], None),
    ("tests for the 2026-12-09 mac/web review #21: the suggestions list names each change and keeps the keyboard in place", "story", setup_suggest, ["review_sugg_a11y1.js"], None),
    ("tests for the 2026-12-09 mac/web review #37: names for screen readers (icon buttons, search, cast rows)", "story", setup_story, ["review_a11y1.js"], None),
    ("tests for the 2026-12-09 mac/web review #30, #33, #34, #36: long links refused, Esc in Search, the desk without its chapter, long messages", "story", setup_story, ["review_page_low1.js"], None),
    ("the error box: a red box under the top bar for failures, counted, copied without secrets, until the server answers again (item 6)", "story", setup_story, ["errbox1.js"], None),
    ("item 8: the skip link, windows named by their headings, the tab's title (<page> · <story>) in a story and Site Settings", "story", setup_story, ["access1.js"] * 2, None),
    ("the error box on the stories screen and in Site Settings (item 6)", "lib", setup_library, ["errbox2.js"], None),
    ("item 8: the skip link and named windows on the stories screen", "lib", setup_library, ["access2.js"], None),
    ("Site Settings > Developer tools: Alt+Shift+click names what you click, Copy page state, errors on screen (item 29)", "story", setup_story, ["devtools1.js"], None),
    ("item 9: the guide page: from Settings and a ?, its parts, search, links and pictures, Back keeps unsaved edits", "story", setup_story, ["guide_page1.js"] * 4, None),
] + restore_page_checks.TESTS


def with_prelude(tmp, name):
    """A test script as the app runs it, one file for each page it visits: the shared helpers (src/test/checks/prelude.js) first, then the script inside its own block
    (so it may define its own variant of a helper). A script that goes from page to page has a line "// ==== next page" between the parts, each ending by going on;
    what stands above a line "// ==== on every page" goes in front of each part."""
    text, helpers = open(f"{SCRIPTS}/{name}", encoding="utf-8").read(), open(f"{ROOT}/src/test/checks/prelude.js", encoding="utf-8").read()
    head, mark, rest = text.partition("// ==== on every page\n")
    if not mark:
        head, rest = "", text
    made = []
    for i, part in enumerate(rest.split("// ==== next page\n")):
        made.append(f"{tmp}/_{i}_{name}")
        with open(made[-1], "w", encoding="utf-8") as f:
            f.write(helpers + "{\n" + head + part + "\n}\n")
    return made


# Checks of the keys the page shows, which differ with the kind of computer: each says which one the page takes this one for (navigator.platform),
# so it finds the same on a Mac, on Linux (GitHub) and on Windows.
PLATFORM = {"dec24_keys1.js": "MacIntel", "dec24_keys2.js": "Linux x86_64", "dec24_keys3.js": "Win32"}
SIZE = {"narrow1.js": [375, 812], "b2_narrow1.js": [375, 812]}   # a phone


def run_java(tmp, kind, scripts):
    """Runs the scripts in the page in a headless Chrome, against the Java server on the test's own folder:
    a story test serves tmp (the story folder "story", and agent-suggestions/ beside it); a library test serves tmp/lib. Downloads go into the story's folder."""
    import re as _re
    data = tmp if kind == "story" else f"{tmp}/lib"
    os.makedirs(f"{tmp}/_home/.Trash", exist_ok=True)
    sk = socket.socket(); sk.bind(("127.0.0.1", 0)); port = sk.getsockname()[1]; sk.close()
    env = dict(os.environ, SCRIPTORIUM_DATA_DIR=data, SCRIPTORIUM_CLASSES=CLASSES, SCRIPTORIUM_WRITER="Tester", SCRIPTORIUM_CHECKS="1", HOME=f"{tmp}/_home")
    if os.path.isdir(f"{tmp}/_addons"):   # a test that lays out its own add-ons folder (one taken out, say) runs with it
        env["SCRIPTORIUM_ADDONS"] = f"{tmp}/_addons"
    if os.path.isfile(f"{tmp}/_tool"):   # (item 30) one add-on on its own, as its start.sh starts it
        env["SCRIPTORIUM_TOOL"] = open(f"{tmp}/_tool", encoding="utf-8").read().strip()
    proc = subprocess.Popen([f"{ROOT}/run.sh", "--port", str(port), "--no-open"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env=env)
    token = ""
    while True:
        line = proc.stdout.readline()
        if not line:
            return {}, "the Java server did not start"
        m = _re.search(r":(\d+)/\?t=([\w-]+)", line)
        if m:   # (the port the server really took, from its link: review 2026-12-09 #32)
            port, token = int(m.group(1)), m.group(2)
            break
    try:
        os.makedirs(f"{tmp}/_downloads", exist_ok=True)
        job = {"chrome": CHROME, "origin": f"http://127.0.0.1:{port}", "token": token, "start": "/story/story" if kind == "story" else "/",
               "scripts": [p for s in scripts for p in with_prelude(tmp, s)], "downloads": f"{tmp}/_downloads", "platform": PLATFORM.get(scripts[0]), "size": SIZE.get(scripts[0]), "timeout": 120}
        if os.environ.get("SCRIPTORIUM_PAGE_TRACE"):   # make_map.py: which page files had a function run (map_trace.py)
            job.update(trace=os.path.join(os.environ["SCRIPTORIUM_PAGE_TRACE"], f"{os.path.basename(tmp)}.json"), trace_scripts=list(scripts))
        write_json(f"{tmp}/_job.json", job)
        try:
            out = subprocess.run(["node", f"{ROOT}/src/test/checks/browser-run.js", f"{tmp}/_job.json"], capture_output=True, text=True, timeout=150).stdout
        except subprocess.TimeoutExpired:
            return {}, "timed out"
    finally:
        proc.terminate()
        try:
            proc.wait(5)
        except subprocess.TimeoutExpired:
            proc.kill()
    for n in os.listdir(f"{tmp}/_downloads"):   # what the page downloaded (exports, copies) goes into the story's folder
        if not n.endswith(".crdownload") and kind == "story" and os.path.isdir(f"{tmp}/story"):
            shutil.move(f"{tmp}/_downloads/{n}", f"{tmp}/story/{n}")
    found, problem = {}, None
    for line in out.splitlines():
        if line.startswith("NOTE "):
            try:
                found.update(json.loads(line[5:]))
            except ValueError:
                pass
    i = out.rfind("success(")
    if i >= 0:
        body = out[i + len("success("):].split("\n", 1)[0].rstrip().rstrip(")")
        try:
            found.update(json.loads(body).get("checks", {}))
        except ValueError:
            pass   # a script that ended by leaving the page returns plain text
    for bad in ("TEST SCRIPT FAILED", "FATAL", "TIMEOUT"):
        if bad in out:
            problem = next(l for l in out.splitlines() if bad in l)
    return found, problem


FULL_EVERY_RUNS, FULL_EVERY_DAYS = 10, 7   # the owner: mostly only the tests of what changed, everything once in a while (after 10 such runs, or a week)
LAST_PASS = f"{ROOT}/src/test/checks/.page-last-pass.json"   # each source file's fingerprint when the tests last passed with it (not in git)
LAST_FULL = f"{ROOT}/src/test/checks/.page-last-full.json"   # when everything last ran, and how many --changed runs since (not in git)


def source_files():
    """The files whose changes the page checks cover: the page (static/), the server (src/) and these tests, as {relative path: sha256}."""
    import hashlib
    out = {}
    for top in ("src", "static", "user-additional-features"):
        for d, dirs, files in os.walk(f"{ROOT}/{top}"):
            dirs[:] = [x for x in dirs if x not in ("__pycache__", "img", "video", "icons", "user-data")]   # (review 2026-12-09 #13: src/test/checks/fixtures/ counts: every test starts from it)
            for n in files:
                if n.startswith(".") or n.endswith((".pyc", ".png", ".jpg", ".mp4", ".webp")):
                    continue
                full = os.path.join(d, n)
                out[os.path.relpath(full, ROOT)] = hashlib.sha256(open(full, "rb").read()).hexdigest()
    out["run.sh"] = hashlib.sha256(open(f"{ROOT}/run.sh", "rb").read()).hexdigest()   # (it builds and starts every server the tests use)
    return out


def changed_selection(now):
    """--changed: what to run for the files changed since the tests last passed (now: the files as fingerprinted before anything ran). Answers (changed files,
    scripts to run, groups to run, run everything?)."""
    last = load_json(LAST_PASS, None)
    if not isinstance(last, dict):
        return sorted(now), set(), set(), True   # never passed here yet: everything
    changed = sorted(p for p in set(now) | set(last) if now.get(p) != last.get(p))
    return (changed,) + selection_for(changed)


def selection_for(changed):
    """(scripts, groups, everything?) for these changed files, from page-map.json. A file the map does not know runs everything."""
    tm = load_json(f"{ROOT}/src/test/checks/page-map.json", {})
    groups, files = tm.get("groups", {}), tm.get("files", {})
    scripts, flags, full = set(), set(), False
    def add(v):
        nonlocal full
        if v == "@all":
            full = True
        elif v.startswith("@"):
            flags.add(v[1:])
        elif v in groups:
            for x in groups[v]:
                add(x)
        else:
            scripts.add(v)
    for p in changed:
        if p.startswith("src/test/checks/scripts/") and p.endswith(".js"):
            scripts.add(os.path.basename(p))
        elif map_entry(p, files) is not None:   # (review 2026-12-09 #8: an empty entry means nothing to run, never a crash)
            for v in map_entry(p, files):
                add(v)
        else:
            full = True   # a file the map does not know: everything, so nothing is skipped by accident
    return scripts, flags, full


def write_record(failed_scripts):
    """GitHub's runs keep the scripts of the tests that failed, so the next push to the same PR reruns them (SCRIPTORIUM_TEST_RECORD: the folder)."""
    d = os.environ.get("SCRIPTORIUM_TEST_RECORD")
    if d:
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, "page-failed.txt"), "w", encoding="utf-8").write("".join(f"src/test/checks/scripts/{x}\n" for x in sorted(set(failed_scripts))))


def main():
    keep = "--keep" in sys.argv
    pick = sys.argv[sys.argv.index("-k") + 1].lower() if "-k" in sys.argv else ""
    tested = source_files()   # the files as they are tested: what a pass records (review 2026-12-09 #11)
    given = [a for a in sys.argv[sys.argv.index("--files") + 1:] if not a.startswith("--")] if "--files" in sys.argv else None
    if given is not None:   # GitHub's runs on a pull request: the tests page-map.json gives its changed files (--list: only say which)
        scripts, flags, full = selection_for(given)
        names = [t[0] for t in TESTS if ("app" in flags or set(t[3]) & scripts)]
        print(f"Files ({len(given)}): " + ", ".join(given[:12]) + (" …" if len(given) > 12 else ""))
        print("Page checks: " + ("everything (a shared file, or one page-map.json does not know)" if full else (f"{len(names)}: " + ", ".join(names) if names else "none for these files")))
        if "--list" in sys.argv:
            return 0
        if not full and not names:
            write_record([])
            return 0
    r = subprocess.run([f"{ROOT}/run.sh", "--build-only"], capture_output=True, text=True, env=dict(os.environ, SCRIPTORIUM_CLASSES=CLASSES))
    if r.returncode != 0:
        sys.exit("The Java did not build:\n" + r.stdout + r.stderr)
    only = None   # --changed or --files: (scripts, groups) to run; None runs what -k picks (or everything)
    if given is not None:
        only = None if full else (scripts, flags)
    elif "--changed" in sys.argv:
        changed, scripts, flags, full = changed_selection(tested)
        lf = load_json(LAST_FULL, {}) or {}
        due = lf.get("runs", 0) >= FULL_EVERY_RUNS or time.time() - lf.get("at", 0) > FULL_EVERY_DAYS * 86400
        if not changed and not due:
            print("Nothing changed since the tests last passed: nothing to run.")
            return 0
        if due and not full:
            full = True
            print(f"Time for a full run (everything runs once in a while: after {FULL_EVERY_RUNS} runs of only the changed files' tests, or {FULL_EVERY_DAYS} days).")
        print(f"Changed since the tests last passed ({len(changed)}): " + ", ".join(changed[:12]) + (" …" if len(changed) > 12 else ""))
        if full:
            print("Running everything (a shared file changed, or one the test map does not know).\n")
        else:
            only = (scripts, flags)
            print("Running only their tests: " + ", ".join(sorted(scripts) + ["@" + f for f in sorted(flags)]) + "\n")
    wanted = lambda group, word: (only is None and (not pick or word in pick)) or (only is not None and (group in only[1] or "app" in only[1] and group == "app"))
    failed = total = 0
    for d in glob.glob(os.path.join(tempfile.gettempdir(), "scriptorium-test-*")) + glob.glob(os.path.join(tempfile.gettempdir(), "scriptorium-chrome-*")):
        if time.time() - os.path.getmtime(d) > 600:   # what earlier runs left behind (stopped part way): review 2026-12-09 #31
            subprocess.run(["chmod", "-R", "u+rwx", d], capture_output=True)
            shutil.rmtree(d, ignore_errors=True)
    failed_scripts = []
    for name, kind, setup, scripts, verify in TESTS:
        if only is None and pick and pick not in name.lower():
            continue
        if only is not None and "app" not in only[1] and not (set(scripts) & only[0]):
            continue
        tmp = tempfile.mkdtemp(prefix="scriptorium-test-")
        try:   # (the scratch folder goes whatever happens, unless --keep: review 2026-12-09 #31)
            setup(tmp)
            found, problem = run_java(tmp, kind, scripts)
            if verify:
                try:
                    found.update({"on disk: " + k: v for k, v in verify(tmp).items()})
                except (OSError, ValueError, KeyError, IndexError, TypeError) as e:   # what the page left is not what the check expects: a failure, not a stop
                    found["on disk: the checks could read what the page left (" + type(e).__name__ + ": " + str(e)[:120] + ")"] = False
        except BaseException:
            if not keep:
                subprocess.run(["chmod", "-R", "u+rwx", tmp], capture_output=True)
                shutil.rmtree(tmp, ignore_errors=True)
            raise
        bad = [k for k, v in found.items() if not v]
        if problem or not found:
            bad.append(problem or "no results came back")
        total += len(found); failed += len(bad)
        if bad:
            failed_scripts += scripts
        print(("PASS " if not bad else "FAIL ") + f"{name}  ({len(found)} checks)")
        for b in bad:
            print("     ✗ " + b)
        if keep:
            print("     kept: " + tmp)
        else:
            subprocess.run(["chmod", "-R", "u+rwx", tmp], capture_output=True)
            shutil.rmtree(tmp, ignore_errors=True)
    if only is None and given is None and (not pick or "runner" in pick):   # the runner itself (review 2026-12-09 #12): a script error is reported, whatever its words
        tmp = tempfile.mkdtemp(prefix="scriptorium-test-")
        try:
            setup_story(tmp)
            open(f"{SCRIPTS}/_runner_error.js", "w").write("throw new Error(\"Cannot read properties of null (reading 'getContext')\");\n")
            found, problem = run_java(tmp, "story", ["_runner_error.js"])
        finally:
            os.remove(f"{SCRIPTS}/_runner_error.js")
            shutil.rmtree(tmp, ignore_errors=True)
        bad = [] if problem and "TEST SCRIPT FAILED" in problem and "getContext" in problem else ["#12 a script error whose words mention a context is reported as a failure, not taken for a page change"]
        total += 1; failed += len(bad)
        print(("PASS " if not bad else "FAIL ") + "the runner reports every script error  (1 check)")
        for b in bad:
            print("     ✗ " + b)
    print(f"\n{total - failed} of {total} checks passed" + ("" if not failed else f", {failed} failed"))
    write_record(failed_scripts)
    if given is not None:   # a pick from given files proves too little to count as "passed" here
        return 1 if failed else 0
    # all passed: remembered, so --changed next time runs only what changed after this (a run picked with -k proves too little to count)
    if not failed and total and not pick:
        now, last = tested, load_json(LAST_PASS, None)
        if only is None or not isinstance(last, dict):
            keep_hashes = now
        else:
            keep_hashes = dict(last); keep_hashes.update({p: now[p] for p in changed if p in now}); [keep_hashes.pop(p, None) for p in changed if p not in now]
        json.dump(keep_hashes, open(LAST_PASS, "w"), indent=0, sort_keys=True)
    if not pick and total:   # counted for "once in a while": a full run starts the count again, a partial one adds to it
        lf = load_json(LAST_FULL, {}) or {}
        json.dump({"at": time.time(), "runs": 0} if only is None and not failed else {"at": lf.get("at", 0), "runs": lf.get("runs", 0) + 1}, open(LAST_FULL, "w"))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
