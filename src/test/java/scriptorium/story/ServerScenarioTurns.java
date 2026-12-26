package scriptorium.story;

import testsupport.Answer;
import testsupport.Checks;
import testsupport.PyJson;
import testsupport.StoryFixtures;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.regex.Pattern;

import static scriptorium.story.ServerScenario.at;
import static scriptorium.story.ServerScenario.exists;
import static scriptorium.story.ServerScenario.fpx;
import static scriptorium.story.ServerScenario.isDir;
import static scriptorium.story.ServerScenario.load;
import static scriptorium.story.ServerScenario.names;
import static scriptorium.story.ServerScenario.parse;
import static scriptorium.story.ServerScenario.read;
import static scriptorium.story.ServerScenario.str;
import static testsupport.Py.asList;
import static testsupport.Py.asMap;
import static testsupport.Py.list;
import static testsupport.Py.map;
import static testsupport.Py.truthy;
import static testsupport.StoryFixtures.diskStamp;
import static testsupport.StoryFixtures.with;

/** Part of group "server": saving file by file (begin, read, write, remove, end), saves taking turns, fingerprints, and lost saves. */
final class ServerScenarioTurns {
    private static final Pattern TIME = Pattern.compile("^\\d\\d:\\d\\d:\\d\\d$");
    private static final String CAST = "index/cast.json";

    private ServerScenarioTurns() {}

    static void run(Checks c, ServerScenario x) throws IOException {
        Path sr = x.sr;
        c.check("a file-by-file request needs the page's own header", x.req("POST", "/api/test/call/the-salt-road", PyJson.dumps(map("op", "end")), Map.of(), true, null).status() == 403);
        Map<String, Object> pcs = StoryFixtures.split4(x.d);
        String castStamp = diskStamp(sr, CAST);
        Answer a = x.callAnswer(map("op", "begin", "paths", list(CAST), "bases", map(CAST, "1:1")));
        Map<String, Object> r = a.obj();
        c.check("begin checks every file's stamp first: one someone else changed comes back, with nothing written", a.status() == 200 && Objects.equals(at(r, "conflicts", CAST), castStamp) && !truthy(r.get("ok")), r);
        r = x.call(map("op", "read", "path", CAST));
        c.check("read gives a file's text and stamp, to merge it", truthy(r.get("ok")) && Objects.equals(r.get("stamp"), castStamp) && str(r.get("text")).contains("\"entities\""));
        Path backups = sr.resolve("backups");
        long nb = names(backups).stream().filter(n -> n.startsWith("data-2")).count();
        r = x.call(map("op", "begin", "paths", list(CAST), "bases", map(CAST, castStamp), "backup", true));
        Object firstLock = r.get("lock");
        List<String> snapsNow = names(backups).stream().filter(n -> n.startsWith("data-2") && isDir(backups.resolve(n))).toList();
        c.check("begin with a matching stamp goes ahead, and a backup is a folder copy of the story's files made by the server (nothing large sent)", truthy(r.get("ok")) && truthy(r.get("backedUp")) && snapsNow.size() == 1 && exists(backups.resolve(snapsNow.get(0)).resolve(CAST)) && names(backups).stream().filter(n -> n.startsWith("data-2")).count() == nb + 1, r);
        Map<String, Object> castDoc = with(with(asMap(pcs.get(CAST)), "_by", "Tester"), "_at", "2026-11-22T12:00:00");
        asMap(asList(castDoc.get("groups")).get(0)).put("label", "Crew, renamed");
        r = x.call(map("op", "write", "path", CAST, "text", PyJson.dumps(castDoc), "base", "1:1"));
        c.check("write checks that one file's stamp again: changed by someone else a moment ago, it is refused", Boolean.TRUE.equals(r.get("conflict")) && !"Crew, renamed".equals(at(load(sr.resolve(CAST)), "groups", 0, "label")));
        r = x.call(map("op", "write", "path", CAST, "text", PyJson.dumps(castDoc), "base", castStamp));
        c.check("write with the right stamp writes that one file, keeps the one it replaced, and answers its new stamp", truthy(r.get("ok")) && Objects.equals(r.get("stamp"), diskStamp(sr, CAST)) && "Crew, renamed".equals(at(load(sr.resolve(CAST)), "groups", 0, "label")) && isDir(sr.resolve("versions/index/cast")));
        r = x.call(map("op", "write", "path", "../escape.json", "text", "{}"));
        Map<String, Object> r2 = x.call(map("op", "write", "path", "data.json", "text", "{}"));
        c.check("write refuses unsafe names, and a data.json that is not a story", !truthy(r.get("ok")) && !truthy(r2.get("ok")) && !exists(x.lib.resolve("escape.json")));
        String extra = "chart/zz9.json";
        StoryFixtures.writeJson(sr.resolve(extra), map("keys", list(), "wkeys", list()));
        r = x.call(map("op", "remove", "path", extra, "base", "1:1"));
        r2 = x.call(map("op", "remove", "path", extra, "base", diskStamp(sr, extra)));
        c.check("remove checks the stamp too, then removes the file (keeping it as an earlier version)", Boolean.TRUE.equals(r.get("conflict")) && truthy(r2.get("ok")) && !exists(sr.resolve(extra)) && isDir(sr.resolve("versions/chart/zz9")));
        r = x.call(map("op", "end", "card", map("title", "Edited In The Browser", "chapters", 8L)));
        c.check("end answers the time", truthy(r.get("ok")) && TIME.matcher(str(r.get("time"))).find());

        // saves take turns: the story's lock file .saving
        Path saving = sr.resolve(".saving");
        r = x.call(map("op", "unlock", "lock", firstLock));
        c.check("a save that ends early lets go of its turn", truthy(r.get("ok")) && !exists(saving));
        Map<String, Object> a1 = x.call(map("op", "begin", "paths", list(), "bases", map(), "writer", "Priya"));
        Map<String, Object> b1 = x.call(map("op", "begin", "paths", list(), "bases", map(), "writer", "Sam"));
        c.check("saves take turns: while one saves, the next is told who is saving, and waits", truthy(a1.get("ok")) && truthy(a1.get("lock")) && !truthy(b1.get("ok")) && "Priya".equals(at(b1, "busy", "by")) && "Priya".equals(load(saving).get("by")));
        r = x.call(map("op", "write", "path", CAST, "text", read(sr.resolve(CAST)), "lock", "not-the-turn"));
        c.check("a write that does not hold the turn is refused", Boolean.TRUE.equals(r.get("lockLost")));
        x.call(map("op", "end", "lock", a1.get("lock")));
        Map<String, Object> c1 = x.call(map("op", "begin", "paths", list(), "bases", map(), "writer", "Sam"));
        c.check("when that save ends, the next one gets its turn", truthy(c1.get("ok")) && "Sam".equals(load(saving).get("by")));
        x.call(map("op", "end", "lock", c1.get("lock")));
        StoryFixtures.writeJson(saving, map("token", "old", "by", "Gone", "until", System.currentTimeMillis() - 1000.0));
        Map<String, Object> d5 = x.call(map("op", "begin", "paths", list(), "bases", map(), "writer", "Sam"));
        c.check("a turn that lapsed (a save that stopped halfway) is taken over", truthy(d5.get("ok")) && "Sam".equals(load(saving).get("by")));
        x.lock = d5.get("lock");

        // fingerprints, and every saved version kept with the version it was built on
        Path versions = sr.resolve("versions/index/cast");
        String curText = read(sr.resolve(CAST)), curFp = fpx(curText), zeros = "0".repeat(16);
        r = x.call(map("op", "read", "path", CAST));
        r2 = x.call(map("op", "stamps", "paths", list(CAST)));
        c.check("read answers a file's fingerprint (the first 16 hex digits of its SHA-256), and stamps answers stamps", curFp.equals(r.get("fp")) && Objects.equals(at(r2, "stamps", CAST), diskStamp(sr, CAST)));
        Map<String, Object> doc = parse(curText);
        asMap(asList(doc.get("groups")).get(0)).put("label", "Crew again");
        doc.put("_parent", zeros);
        r = x.call(map("op", "write", "path", CAST, "text", PyJson.dumps(doc), "base", diskStamp(sr, CAST), "parent", zeros, "lock", x.lock));
        c.check("a write is refused if the file is not the version it was built on, even when its stamp matches", Boolean.TRUE.equals(r.get("conflict")) && !read(sr.resolve(CAST)).contains("Crew again"));
        doc.put("_parent", curFp);
        String t2 = PyJson.dumps(doc), newFp = fpx(t2);
        r = x.call(map("op", "write", "path", CAST, "text", t2, "base", diskStamp(sr, CAST), "parent", curFp, "lock", x.lock));
        c.check("with the right fingerprint it is written, and kept under a name saying its fingerprint and the version it was built on", truthy(r.get("ok")) && newFp.equals(r.get("fp")) && names(versions).stream().anyMatch(n -> n.endsWith("-" + newFp + "-" + curFp + ".json")) && List.of().equals(r.get("lost")), r);
        // a lost save: two saves built on the same version, one replaced the other (as a syncing service can leave it)
        Map<String, Object> ld = parse(curText);
        asMap(asList(ld.get("groups")).get(0)).put("label", "Crew (lost)");
        ld.put("_parent", curFp);
        String lt = PyJson.dumps(ld), lfp = fpx(lt);
        Files.writeString(versions.resolve("20260101-000000-" + lfp + "-" + curFp + ".json"), lt, StandardCharsets.UTF_8);
        r = x.call(map("op", "checks"));
        List<Object> lost = lostFor(r, CAST);
        c.check("checks finds a save no later save was built on, and the version it was built on", lost.size() == 1 && str(at(lost.get(0), "name")).endsWith("-" + lfp + "-" + curFp + ".json") && str(at(lost.get(0), "base")).contains("-" + curFp + "-"), lost);
        Map<String, Object> d6 = parse(t2);
        d6.put("_parent", newFp);
        d6.put("_merged", list(lfp));
        String t3 = PyJson.dumps(d6);
        r = x.call(map("op", "write", "path", CAST, "text", t3, "base", diskStamp(sr, CAST), "parent", newFp, "merged", list(lfp), "lock", x.lock));
        r2 = x.call(map("op", "checks"));
        c.check("once a save merges it in (and says so), it is no longer lost", truthy(r.get("ok")) && lostFor(r2, CAST).isEmpty() && names(versions).stream().anyMatch(n -> n.endsWith("-" + newFp + "+" + lfp + ".json")));
        String removedMark = "-" + fpx("{\"_removed\":true}") + "-";
        c.check("a removed file's versions are history, not lost saves: its last version is a removal mark", lostFor(r2, "chart/zz9.json").isEmpty() && names(sr.resolve("versions/chart/zz9")).stream().anyMatch(n -> n.contains(removedMark)));
    }

    /** The lost saves checks found for one file. */
    private static List<Object> lostFor(Map<String, Object> r, String path) {
        return asList(r.get("lost")).stream().filter(l -> path.equals(at(l, "path"))).toList();
    }
}
