package scriptorium.story;

import testsupport.Checks;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

import static scriptorium.story.ServerScenario.at;
import static scriptorium.story.ServerScenario.exists;
import static scriptorium.story.ServerScenario.fpx;
import static scriptorium.story.ServerScenario.names;
import static scriptorium.story.ServerScenario.parse;
import static scriptorium.story.ServerScenario.read;
import static scriptorium.story.ServerScenario.str;
import static testsupport.Py.asList;
import static testsupport.Py.asMap;
import static testsupport.Py.list;
import static testsupport.Py.map;
import static testsupport.Py.truthy;
import static testsupport.StoryFixtures.detailFile;
import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeJson;

/** Part of group "server": a syncing service's conflicted copies, who has the story open (presence), agent suggestions, and a file that is not UTF-8. */
final class ServerScenarioCopies {
    private ServerScenarioCopies() {}

    static void run(Checks c, ServerScenario x) throws IOException {
        Path sr = x.sr, lib = x.lib;
        // a syncing service's conflicted copies
        String mb = detailFile("char:Mira").replaceAll("\\.json$", "");
        String miraNow = read(sr.resolve("bodies/" + mb + ".json"));
        Map<String, Object> cd = parse(miraNow);
        cd.put("_parent", fpx(miraNow));
        asMap(cd.get("text")).put("premise", "From the other computer");
        writeJson(sr.resolve("bodies/" + mb + " 2.json"), cd);
        Map<String, Object> ed = parse(read(sr.resolve("entries/" + mb + ".json")));
        ed.put("role", "COPY-ONLY-FIELD");
        writeJson(sr.resolve("entries/" + mb + " (Sam's conflicted copy 2026-11-23).json"), ed);
        String pg = x.get("/story/the-salt-road/chart").text();
        Map<String, Object> r = x.call(map("op", "checks"));
        List<Object> cps = asList(r.get("copies"));
        c.check("a syncing service's conflicted copy is never read as part of the story", !pg.contains("COPY-ONLY-FIELD"));
        c.check("checks finds conflicted copies (iCloud's x 2.json, Dropbox's conflicted copy), with the file each is a copy of", cps.stream().anyMatch(o -> ("bodies/" + mb + " 2.json").equals(at(o, "copy")) && ("bodies/" + mb + ".json").equals(at(o, "path")) && "@current".equals(at(o, "base"))) && cps.stream().anyMatch(o -> ("entries/" + mb + ".json").equals(at(o, "path")) && str(at(o, "copy")).contains("conflicted copy")), cps);
        r = x.call(map("op", "readCopy", "copy", "bodies/" + mb + " 2.json"));
        Map<String, Object> r2 = x.call(map("op", "dropCopy", "copy", "bodies/" + mb + " 2.json"));
        Map<String, Object> r3 = x.call(map("op", "readCopy", "copy", "../data.json"));
        Path kept = sr.resolve("versions/bodies/" + mb);
        boolean keptCopy = names(kept).stream().anyMatch(n -> read(kept.resolve(n)).contains("From the other computer"));
        c.check("a copy can be read, and taken away once merged (it is kept with the file's versions first); nothing else can", truthy(r.get("ok")) && str(r.get("text")).contains("From the other computer") && truthy(r2.get("ok")) && !exists(sr.resolve("bodies/" + mb + " 2.json")) && keptCopy && !truthy(r3.get("ok")));
        x.call(map("op", "end", "lock", x.lock));

        // who has the story open: one small file each in .presence/
        Map<String, Object> pa = x.call(map("op", "presence", "me", map("id", "winA1234", "name", "Sam", "editing", list("episode:m1"), "open", "char:Mira", "saved", null)));
        Map<String, Object> pb = x.call(map("op", "presence", "me", map("id", "winB5678", "name", "Priya", "editing", list(), "saved", "2026-11-26T10:00:00Z")));
        Map<String, Object> bad = x.call(map("op", "presence", "me", map("id", "../x", "name", "Bad")));
        List<String> who = new ArrayList<>();
        for (Object p : asList(pb.get("people"))) who.add(str(at(p, "name")));
        who.sort(null);
        Path presence = sr.resolve(".presence");
        c.check("presence: each window writes its own small file, and gets everyone's (who, what they change, what they have open, when they saved)", truthy(pa.get("ok")) && truthy(pb.get("ok")) && who.equals(List.of("Priya", "Sam")) && pb.get("now") instanceof Long && asList(pb.get("people")).stream().anyMatch(p -> "Sam".equals(at(p, "name")) && List.of("episode:m1").equals(at(p, "editing")) && "char:Mira".equals(at(p, "open"))) && names(presence).equals(List.of("winA1234.json", "winB5678.json")), pb);
        Map<String, Object> lv = x.call(map("op", "leave", "me", map("id", "winA1234")));
        c.check("presence: a bad id writes nothing, and leaving takes the window's file away", truthy(bad.get("ok")) && !exists(sr.resolve("x.json")) && truthy(lv.get("ok")) && names(presence).equals(List.of("winB5678.json")));
        Path old = presence.resolve("winB5678.json");
        Files.setLastModifiedTime(old, FileTime.fromMillis(System.currentTimeMillis() - 7_200_000L));
        Map<String, Object> pc = x.call(map("op", "presence"));
        c.check("presence: files an hour old are cleared away", truthy(pc.get("ok")) && List.of().equals(pc.get("people")) && !exists(old));

        // what AI agents suggest lives in agent-suggestions/ beside the stories
        Map<String, Object> s0 = ask(x, "suggestions", map());
        Path sets = lib.resolve("agent-suggestions");
        writeJson(sets.resolve("the-salt-road/salt-plan/data.json"), story("Salt Plan"));
        writeJson(sets.resolve("the-salt-road/salt-plan/about.json"), map("summary", "Added a cellar."));
        writeJson(sets.resolve("the-salt-road/salt-plan/index/cast.json"), map("entities", list()));
        writeJson(sets.resolve("harbour-notes/decoy/data.json"), story("Decoy"));   // another story's: never listed for this one
        writeJson(sets.resolve("loose/data.json"), story("Loose"));   // in no story's folder
        Map<String, Object> s1 = ask(x, "suggestions", map());
        Map<String, Object> s2 = ask(x, "suggestion", map("name", "salt-plan"));
        Map<String, Object> s3 = ask(x, "suggestion", map("name", "../the-salt-road"));
        Map<String, Object> s4 = ask(x, "suggestion", map("name", "decoy"));
        String home = x.get("/").text();
        List<Object> listed = new ArrayList<>();
        for (Object o : asList(s1.get("sets"))) listed.add(Arrays.asList(at(o, "name"), at(o, "title"), at(o, "about")));
        List<String> files = new ArrayList<>(asMap(s2.get("files")).keySet());
        files.sort(null);
        c.check("agent suggestions: listed from agent-suggestions/ beside the stories (title, summary, time), read with their files; nothing outside it can be read", truthy(s0.get("ok")) && List.of().equals(s0.get("sets")) && truthy(s1.get("ok")) && listed.equals(List.of(List.of("salt-plan", "Salt Plan", "Added a cellar."))) && at(s1, "sets", 0, "at") instanceof Long && truthy(s2.get("ok")) && files.equals(List.of("about.json", "data.json", "index/cast.json")) && str(at(s2, "files", "data.json")).contains("Salt Plan") && Boolean.FALSE.equals(s3.get("ok")) && "the-salt-road".equals(s1.get("folder")), s1);
        c.check("agent suggestions are kept per story: another story's sets, and sets in no story's folder, are never listed or read", Boolean.FALSE.equals(s4.get("ok")) && asList(s1.get("sets")).stream().noneMatch(o -> List.of("Decoy", "Loose").contains(str(at(o, "title")))));
        Path broken = sr.resolve("bodies/zz-broken.json");
        byte[] head = "{\"key\": \"char:X\", \"t\": \"".getBytes(StandardCharsets.US_ASCII);
        byte[] raw = Arrays.copyOf(head, head.length + 4);
        raw[head.length] = (byte) 0xff;
        raw[head.length + 1] = (byte) 0xfe;
        raw[head.length + 2] = '"';
        raw[head.length + 3] = '}';
        Files.write(broken, raw);
        Map<String, Object> rb = x.call(map("op", "read", "path", "bodies/zz-broken.json"));
        Map<String, Object> rm = x.call(map("op", "read", "path", "bodies/zz-not-there.json"));
        Files.delete(broken);
        c.check("a file that is not UTF-8 text answers an error, never \"no such file\" (as the Mac app)", Boolean.FALSE.equals(rb.get("ok")) && str(rb.get("error")).contains("not readable") && Boolean.TRUE.equals(rm.get("ok")) && rm.get("text") == null, rb);
        c.check("agent-suggestions/ is never listed as a story", !home.contains("Salt Plan") && !home.contains("\"folder\": \"agent-suggestions\"") && !home.contains("\"folder\":\"agent-suggestions\""));
    }

    /** A request to one of the story's addons. */
    private static Map<String, Object> ask(ServerScenario x, String name, Map<String, Object> m) { return x.post("/api/stories/the-salt-road/addons/" + name, m).obj(); }
}
