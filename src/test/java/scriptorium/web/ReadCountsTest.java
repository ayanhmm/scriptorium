package scriptorium.web;

import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.TestServer;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Test group: read_counts. No typical request may read more files than the saved counts (src/test/resources/read-counts.txt). */
public final class ReadCountsTest {
    private ReadCountsTest() {}

    /** name → {address, body or null for a GET}. */
    private static Map<String, String[]> requests() {
        Map<String, String[]> r = new LinkedHashMap<>();
        r.put("stories screen", new String[] {"/", null});
        r.put("open a story", new String[] {"/story/tale/chart", null});
        r.put("front page", new String[] {"/homepage", null});
        r.put("read one file", new String[] {"/api/call/tale", "{\"op\":\"read\",\"path\":\"data.json\"}"});
        r.put("file stamps", new String[] {"/api/call/tale", "{\"op\":\"stamps\",\"paths\":[\"data.json\",\"index/cast.json\"]}"});
        r.put("lost-save checks", new String[] {"/api/call/tale", "{\"op\":\"checks\"}"});
        r.put("presence", new String[] {"/api/call/tale", "{\"op\":\"presence\",\"me\":{\"id\":\"counting1\",\"name\":\"Tester\"}}"});
        r.put("history list", new String[] {"/api/versions/tale", "{\"paths\":[\"index/places.json\"]}"});
        r.put("map symbols", new String[] {"/api/maps/symbols", null});
        r.put("AI suggestions", new String[] {"/api/call/tale", "{\"op\":\"suggestions\"}"});
        return r;
    }

    public static void run(Checks c) throws Exception {
        Path saved = AppFolder.HOME.resolve("src/test/resources/read-counts.txt");
        Map<String, Long> most = new LinkedHashMap<>();
        if (Files.exists(saved)) {
            for (String line : Files.readAllLines(saved)) {
                if (line.isBlank() || line.startsWith("#")) continue;
                int eq = line.lastIndexOf('=');
                most.put(line.substring(0, eq).strip(), Long.parseLong(line.substring(eq + 1).strip()));
            }
        }
        Path stories = AppFolder.scratch();
        AppFolder.copy(AppFolder.HOME.resolve("src/test/resources/stories"), stories);
        List<String> seen = new ArrayList<>();
        try (TestServer s = new TestServer(stories)) {
            for (Map.Entry<String, String[]> r : requests().entrySet()) {
                String address = r.getValue()[0], body = r.getValue()[1];
                s.ask(address, body);   // the first time may make a story's card; the second is the everyday request
                long before = reads(s);
                s.ask(address, body);
                long read = reads(s) - before;
                seen.add(r.getKey() + " = " + read);
                if (!Boolean.getBoolean("write.counts")) {
                    c.check("\"" + r.getKey() + "\" reads no more files than saved", most.containsKey(r.getKey()) && read <= most.get(r.getKey()),
                            "read " + read + ", saved " + most.get(r.getKey()));
                }
            }
        } finally {
            AppFolder.delete(stories);
        }
        if (Boolean.getBoolean("write.counts")) {
            Files.writeString(saved, "# How many files each typical request reads (the second time it is made). Lower is fine; more fails the read_counts group.\n"
                    + String.join("\n", seen) + "\n");
            c.check("the counts were saved", true);
        }
    }

    private static long reads(TestServer s) throws Exception {
        Matcher m = Pattern.compile("\\d+").matcher(s.ask("/api/test/reads", null));
        if (!m.find()) throw new IllegalStateException("no count");
        return Long.parseLong(m.group());
    }
}
