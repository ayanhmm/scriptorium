package scriptorium.story;

import testsupport.Answer;
import testsupport.Checks;
import testsupport.Kit;
import testsupport.Py;
import testsupport.PyJson;
import testsupport.StoryFixtures;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;

import static scriptorium.story.ServerScenario.Saved;
import static scriptorium.story.ServerScenario.TL;
import static scriptorium.story.ServerScenario.at;
import static scriptorium.story.ServerScenario.exists;
import static scriptorium.story.ServerScenario.isDir;
import static scriptorium.story.ServerScenario.load;
import static scriptorium.story.ServerScenario.names;
import static scriptorium.story.ServerScenario.num;
import static scriptorium.story.ServerScenario.str;
import static testsupport.Py.asList;
import static testsupport.Py.asMap;
import static testsupport.Py.map;
import static testsupport.Py.truthy;
import static testsupport.StoryFixtures.detailFile;
import static testsupport.StoryFixtures.diskStamp;
import static testsupport.StoryFixtures.save4;
import static testsupport.StoryFixtures.with;
import static testsupport.StoryFixtures.writeJson;

/** Part of group "server": saves into pieces, only what changed, earlier versions, files someone else changed, names refused, the card, pictures. */
final class ServerScenarioSaves {
    static final String PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

    private ServerScenarioSaves() {}

    static void run(Checks c, ServerScenario x) throws IOException {
        Path sr = x.sr, lib = x.lib;
        Map<String, Object> d = x.d;
        String text = PyJson.dumps(d);
        Saved sv = x.postSave("the-salt-road", save4(sr, d).fresh(true).migrate(true).text());
        Map<String, Object> ans = sv.answer(), onDisk = load(sr.resolve("data.json"));
        c.check("a save is written, says who saved each file and when, and answers with each file's new stamp", sv.status() == 200 && truthy(ans.get("ok")) && "Edited In The Browser".equals(at(onDisk, "meta", "title")) && "Tester".equals(onDisk.get("_by")) && Objects.equals(at(ans, "stamps", "data.json"), diskStamp(sr, "data.json")), ans);
        c.check("after a save the stories screen shows the new title", x.get("/").text().contains("Edited In The Browser"));
        List<String> bks = names(sr.resolve("backups"));
        Map<String, Object> oldCopy = bks.size() == 1 ? load(sr.resolve("backups").resolve(bks.get(0))) : Map.of();
        c.check("the first save of an old single-file story keeps that file as a backup (before-split), whole, with its details inside", bks.size() == 1 && bks.get(0).contains("before-split") && "The Salt Road".equals(at(oldCopy, "meta", "title")) && truthy(oldCopy.get("details")), bks);
        List<String> areas = new ArrayList<>();
        for (Map.Entry<String, List<String>> e : StoryFixtures.AREAS) areas.add(e.getKey().split("/")[1]);
        c.check("the story is now kept in pieces (layout 4): data.json holds only the title and settings; every area, chapter chart, description and text is its own file", num(at(onDisk, "meta", "layout"), 4) && List.of("moments", "entities", "keys", "details").stream().noneMatch(onDisk::containsKey) && names(sr.resolve("index")).equals(sorted(areas)) && names(sr.resolve("bodies")).equals(detailFiles(d)) && !names(sr.resolve("chart")).isEmpty());
        Answer a = x.get("/story/the-salt-road/chart");
        String again = a.text();
        c.check("the story opens as its files with their stamps, for the page to put together, and with who is saving", a.status() == 200 && again.contains("\"__pieces\": 4") && again.contains("Silver compass") && again.contains("\"stamps\"") && again.contains("\"writer\""));
        c.check("a save writes no story.html, and removes an old one", !exists(sr.resolve("story.html")));
        a = x.post("/api/viewable/the-salt-road", text);
        c.check("a viewable copy is made from what the page sends: the story inside, no server settings, nothing written to the folder", a.status() == 200 && a.text().contains("Edited In The Browser") && !exists(sr.resolve("story.html")));
        c.check("a viewable copy needs the page's own header, a real story and a real story folder", x.req("POST", "/api/viewable/the-salt-road", text, Map.of(), true, null).status() == 403 && x.post("/api/viewable/the-salt-road", "[1]").status() == 400 && x.post("/api/viewable/nope", text).status() == 400);

        // only what changed is written, and each replaced file is kept as an earlier version
        String mira = "bodies/" + detailFile("char:Mira"), m2 = "bodies/" + detailFile("episode:m2");
        writeJson(sr.resolve(m2), with(load(sr.resolve(m2)), "marker", "untouched"));
        Map<String, Object> d2 = Py.copy(d);
        asMap(at(d2, "details", "char:Mira", "text")).put("premise", "Changed premise");
        sv = x.postSave("the-salt-road", save4(sr, d2).only(mira).text());
        Path miraVersions = sr.resolve("versions/bodies/char--Mira");
        List<String> vers = names(miraVersions);
        c.check("a save writes only the files that changed; another is left exactly as it was", sv.status() == 200 && "Changed premise".equals(at(load(sr.resolve(mira)), "text", "premise")) && "untouched".equals(load(sr.resolve(m2)).get("marker")));
        boolean keptOld = false;   // (every saved version is kept, the new one too)
        for (String v : vers) {
            Map<String, Object> o = load(miraVersions.resolve(v));
            if ("Tester".equals(o.get("_by")) && !"Changed premise".equals(at(o, "text", "premise"))) keptOld = true;
        }
        c.check("the file it replaced is kept as an earlier version, saying who saved that one", keptOld);
        String hist = "/api/stories/the-salt-road/history/" + mira;
        a = x.get(hist);
        List<Object> vl = asList(Py.get(a.obj(), "versions", List.of()));
        List<Object> older = new ArrayList<>();
        for (Object v : vl) if (!orChanged(x.get(hist + "/" + at(v, "name")).obj().get("text")).contains("Changed premise")) older.add(v);
        Answer a2 = x.get(hist + "/" + (older.isEmpty() ? "" : str(at(older.get(0), "name"))));
        c.check("the earlier versions can be listed (who, when) and read, and nothing outside the story can be asked for", a.status() == 200 && !vl.isEmpty() && vl.stream().allMatch(v -> "Tester".equals(at(v, "by"))) && a2.status() == 200 && !orChanged(a2.obj().get("text")).contains("Changed premise") && Map.of("versions", List.of()).equals(x.get("/api/stories/the-salt-road/history/..%2F..%2Fetc.json/x.json").json()));

        // a file someone else changed since it was read is never overwritten unseen
        String stale = diskStamp(sr, mira);
        Map<String, Object> theirs = load(sr.resolve(mira));
        asMap(theirs.get("text")).put("premise", "Their premise");
        theirs.put("_by", "Priya");
        Kit.sleep(0.01);
        writeJson(sr.resolve(mira), theirs);
        Map<String, Object> d3 = Py.copy(d2);
        asMap(at(d3, "details", "char:Mira", "text")).put("premise", "My premise");
        sv = x.postSave("the-salt-road", save4(sr, d3).only(mira).bases(map(mira, stale)).text());
        Map<String, Object> cf = asMap(sv.answer().get("conflicts"));
        c.check("a file someone else changed since it was read is refused, nothing is written, and their file and stamp come back to be merged", sv.status() == 409 && cf.containsKey(mira) && str(at(cf, mira, "text")).contains("Their premise") && Objects.equals(at(cf, mira, "stamp"), diskStamp(sr, mira)) && "Their premise".equals(at(load(sr.resolve(mira)), "text", "premise")), sv);
        sv = x.postSave("the-salt-road", save4(sr, d3).only(mira).bases(map(mira, at(cf, mira, "stamp"))).text());
        c.check("with their stamp (after merging) the save goes through", sv.status() == 200 && "My premise".equals(at(load(sr.resolve(mira)), "text", "premise")));
        sv = x.postSave("the-salt-road", save4(sr, d3).only().removed(m2).bases(map(m2, "1:1")).text());
        c.check("removing a file someone else changed is refused too", sv.status() == 409 && exists(sr.resolve(m2)));
        sv = x.postSave("the-salt-road", save4(sr, d3).only().removed(m2).text());
        c.check("a file the page says is gone is deleted (and kept as an earlier version)", sv.status() == 200 && !exists(sr.resolve(m2)) && isDir(sr.resolve("versions/bodies/episode--m2")));
        Files.createDirectories(sr.resolve("details"));
        Files.writeString(sr.resolve("details/stray.json"), "{}");
        sv = x.postSave("the-salt-road", save4(sr, d).fresh(true).text());
        // (web-java, review 2026-12-09 #1: this story is already in pieces, so a "fresh" save is refused and clears nothing; the Python scenario expected it to go through)
        c.check("a \"fresh\" save on a story already in pieces is refused and clears nothing (web-java, review 2026-12-09 #1)", sv.status() == 409 && exists(sr.resolve("details/stray.json")) && isDir(sr.resolve("bodies")));
        Path old = lib.resolve("older-layout");
        StoryFixtures.writeLayout3(old, d);
        Files.createDirectories(old.resolve("details"));
        Files.writeString(old.resolve("details/stray.json"), "{}");
        sv = x.postSave("older-layout", save4(old, d).fresh(true).text());
        c.check("a first save into pieces (fresh) clears the older layout's folders, then writes every file", sv.status() == 200 && !exists(old.resolve("details")) && names(old.resolve("bodies")).equals(detailFiles(d)));
        List<Integer> bad = new ArrayList<>();
        for (String nm : List.of("../x.json", "bodies/a.txt", "sub/x.json", "bodies/.hidden.json", "char--Mira.json", "bodies/../x.json", "index/other.json", "chart/../x.json")) {
            bad.add(x.postSave("the-salt-road", PyJson.dumps(map("files", map(nm, PyJson.dumps(map("key", "a:b"))), "bases", map()))).status());
        }
        c.check("files with unsafe or unknown names are refused", bad.equals(List.of(400, 400, 400, 400, 400, 400, 400, 400)) && !exists(lib.resolve("the-salt-road/x.json")), bad);
        c.check("a file that is not a JSON object is refused, and data.json must be a story", x.postSave("the-salt-road", PyJson.dumps(map("files", map(mira, "[1]"), "bases", map(mira, diskStamp(sr, mira))))).status() == 400 && x.postSave("the-salt-road", PyJson.dumps(map("files", map("data.json", "{}"), "bases", map("data.json", diskStamp(sr, "data.json"))))).status() == 400);
        c.check("a save that changes the title rewrites the card", "Edited In The Browser".equals(load(x.cardp).get("title")));
        x.putCard(with(load(x.cardp), "marker", "untouched"));
        sv = x.postSave("the-salt-road", save4(sr, d).only("data.json").text());
        c.check("a following save works", sv.status() == 200);
        c.check("a save that changes neither the title nor the number of chapters leaves the card alone", "untouched".equals(load(x.cardp).get("marker")));
        c.check("rubbish is refused", x.postSave("the-salt-road", "not json").status() == 400);

        // pictures
        a = x.req("POST", "/api/image/the-salt-road", PyJson.dumps(map("ext", "png", "data", PNG)), TL, true, null);
        String name = str(a.obj().get("name"));
        Answer got = x.get("/img/the-salt-road/" + name);
        c.check("a picture can be added and fetched", a.status() == 200 && name.endsWith(".png") && got.status() == 200 && "image/png".equals(got.header("Content-Type")));
        c.check("pictures cannot reach other files", x.get("/img/the-salt-road/..%2Fdata.json").status() == 404 && x.get("/img/the-salt-road/data.json").status() == 404);
    }

    /** Python's (text or "Changed premise"). */
    private static String orChanged(Object t) { return truthy(t) ? String.valueOf(t) : "Changed premise"; }

    /** The files of the story's details, sorted. */
    static List<String> detailFiles(Map<String, Object> d) {
        List<String> out = new ArrayList<>();
        for (String k : asMap(d.get("details")).keySet()) out.add(detailFile(k));
        return sorted(out);
    }

    static List<String> sorted(List<String> l) {
        List<String> out = new ArrayList<>(l);
        out.sort(null);
        return out;
    }
}
