package testsupport;

import scriptorium.util.Json;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;
import java.util.regex.Pattern;

import static testsupport.Py.asList;
import static testsupport.Py.asMap;
import static testsupport.Py.truthy;

/**
 * The invented story every server check starts from (src/test/checks/fixtures/salt-road.json), and the story layouts as
 * the page makes them, for setting up scratch folders: storyfixtures.py in Java. It writes the same bytes as the Python
 * one for each layout (proved once: docs/creation-context/restructure/server-tests-in-java.md).
 */
public final class StoryFixtures {
    private StoryFixtures() {}

    private static final Map<String, Object> FIXTURE = load();
    private static final Pattern SIMPLE = Pattern.compile("[A-Za-z0-9_-]{1,20}");
    private static final Pattern LINK = Pattern.compile("\\[([^\\[\\]\\n]{1,600})\\]\\(#[^)]*\\)");
    private static final Pattern LINE = Pattern.compile("\\s*\\n\\s*", Pattern.UNICODE_CHARACTER_CLASS);
    /** The index files of layout 4 and the fields each holds. */
    public static final List<Map.Entry<String, List<String>>> AREAS = List.of(
            Map.entry("index/chapters.json", List.of("moments", "arcs", "subarcs")), Map.entry("index/cast.json", List.of("groups", "entities")),
            Map.entry("index/places.json", List.of("places")), Map.entry("index/belongings.json", List.of("weapons")),
            Map.entry("index/storylines.json", List.of("plotlines")), Map.entry("index/links.json", List.of("links", "relations", "relpos")));

    private static Map<String, Object> load() {
        try {
            return Json.object(Files.readString(Kit.HOME.resolve("src/test/checks/fixtures/salt-road.json"), StandardCharsets.UTF_8));
        } catch (IOException e) {
            throw new IllegalStateException("the test story can't be read", e);
        }
    }

    /** A fresh copy of the test story, with another title and changes when given. */
    public static Map<String, Object> story() { return story(null, null); }

    public static Map<String, Object> story(String title) { return story(title, null); }

    public static Map<String, Object> story(String title, Consumer<Map<String, Object>> mutate) {
        Map<String, Object> d = Py.copy(FIXTURE);
        if (title != null) asMap(d.get("meta")).put("title", title);
        if (mutate != null) mutate.accept(d);
        return d;
    }

    /** The file a detail entry is kept in (the same name the page makes). */
    public static String detailFile(String key) {
        int c = key.indexOf(':');
        String kind = c < 0 ? key : key.substring(0, c), i = c < 0 ? "" : key.substring(c + 1);
        String enc = SIMPLE.matcher(i).matches() ? i : percent(i);
        return kind + "--" + enc + ".json";
    }

    /** urllib.parse.quote(i, safe="") with ! ' ( ) * ~ . written as %XX too: only letters, digits, _ and - stay. */
    private static String percent(String s) {
        StringBuilder b = new StringBuilder();
        for (byte x : s.getBytes(StandardCharsets.UTF_8)) {
            int v = x & 0xff;
            if ((v >= 'A' && v <= 'Z') || (v >= 'a' && v <= 'z') || (v >= '0' && v <= '9') || v == '_' || v == '-') b.append((char) v);
            else b.append('%').append(String.format("%02X", v));
        }
        return b.toString();
    }

    /** A whole story in layout 3, as the page splits it: the index (each detail entry as a description, no text) and {"bodies/…json" | "snaps/…json": text}. */
    public static Split split3(Map<String, Object> story) { return split3(story, true); }

    public record Split(Map<String, Object> index, Map<String, String> files) {}

    public static Split split3(Map<String, Object> story, boolean cache) {
        Map<String, Object> d = Py.copy(story);
        Map<String, Object> det = asMap(d.containsKey("details") ? d.remove("details") : new LinkedHashMap<>());
        d.put("meta", with(asMap(d.get("meta")), "layout", 3L));
        Map<String, Object> meta = new LinkedHashMap<>();
        Map<String, String> files = new LinkedHashMap<>();
        for (Map.Entry<String, Object> en : det.entrySet()) {
            String k = en.getKey();
            Map<String, Object> e = asMap(en.getValue());
            Map<String, Object> m = without(e, "text", "notes", "scenes");
            Object text = truthy(e.get("text")) ? e.get("text") : new LinkedHashMap<>();
            Map<String, Object> body = Py.map("key", k, "text", text, "notes", new LinkedHashMap<>(), "scenes", new LinkedHashMap<>());
            Map<String, Object> sn = Py.map("key", k, "scenes", new LinkedHashMap<>());
            boolean hasBody = truthy(text), hasSn = false;
            List<Object> notes = new ArrayList<>();
            m.put("notes", notes);
            for (Object no : asList(truthy(e.get("notes")) ? e.get("notes") : null)) {
                Map<String, Object> n = asMap(no);
                notes.add(without(n, "text", "comments"));
                Map<String, Object> nb = Py.map("text", n.containsKey("text") ? n.get("text") : "");
                if (n.containsKey("comments")) nb.put("comments", n.get("comments"));
                asMap(body.get("notes")).put(String.valueOf(n.get("id")), nb);
                hasBody = true;
            }
            Map<String, Object> scenes = new LinkedHashMap<>();
            m.put("scenes", scenes);
            for (Map.Entry<String, Object> t : asMap(truthy(e.get("scenes")) ? e.get("scenes") : null).entrySet()) {
                String tid = t.getKey();
                List<Object> out = new ArrayList<>();
                scenes.put(tid, out);
                for (Object so : asList(t.getValue())) {
                    Map<String, Object> sc = asMap(so);
                    Map<String, Object> o = without(sc, "text", "snaps");
                    Object st = sc.containsKey("text") ? sc.get("text") : "";
                    if (cache) {
                        String plain = LINK.matcher(String.valueOf(st)).replaceAll("$1");
                        o.put("words", (long) Py.split(plain).size());
                        o.put("preview", Py.head(Py.strip(LINE.matcher(plain).replaceAll("  ·  ")), 300));
                    }
                    out.add(o);
                    Map<String, Object> bs = asMap(body.get("scenes"));
                    if (!bs.containsKey(tid)) bs.put(tid, new LinkedHashMap<>());
                    asMap(bs.get(tid)).put(String.valueOf(sc.get("id")), st);
                    hasBody = true;
                    if (truthy(sc.get("snaps"))) {
                        Map<String, Object> ss = asMap(sn.get("scenes"));
                        if (!ss.containsKey(tid)) ss.put(tid, new LinkedHashMap<>());
                        asMap(ss.get(tid)).put(String.valueOf(sc.get("id")), sc.get("snaps"));
                        hasSn = true;
                    }
                }
            }
            meta.put(k, m);
            if (hasBody) files.put("bodies/" + detailFile(k), PyJson.dumps(body));
            if (hasSn) files.put("snaps/" + detailFile(k), PyJson.dumps(sn));
        }
        d.put("details", meta);
        return new Split(d, files);
    }

    /** A whole story in layout 4, as the page splits it: {path: object}. */
    public static Map<String, Object> split4(Map<String, Object> story) {
        Map<String, Object> d = Py.copy(story);
        Split s = split3(d);
        Map<String, Object> out = new LinkedHashMap<>();
        List<String> used = new ArrayList<>(List.of("details", "keys", "wkeys", "meta", "version"));
        Map<String, Object> m = new LinkedHashMap<>();
        asMap(d.get("meta")).forEach((k, v) -> { if (List.of("id", "title", "source").contains(k) && !"".equals(v)) m.put(k, v); });
        m.put("layout", 4L);
        Map<String, Object> data = Py.map("version", d.get("version"), "meta", m);
        for (Map.Entry<String, List<String>> a : AREAS) {
            Map<String, Object> o = new LinkedHashMap<>();
            for (String f : a.getValue()) if (d.containsKey(f)) o.put(f, d.get(f));
            out.put(a.getKey(), o);
            used.addAll(a.getValue());
        }
        d.forEach((f, v) -> { if (!used.contains(f)) data.put(f, v); });
        out.put("data.json", data);
        for (String kind : List.of("keys", "wkeys")) {
            for (Object ko : asList(truthy(d.get(kind)) ? d.get(kind) : null)) {
                Map<String, Object> k = asMap(ko);
                String path = "chart/" + pyStr(k.get("m")) + ".json";
                if (!out.containsKey(path)) out.put(path, Py.map("keys", new ArrayList<>(), "wkeys", new ArrayList<>()));
                asList(asMap(out.get(path)).get(kind)).add(k);
            }
        }
        for (Map.Entry<String, Object> e : asMap(s.index().get("details")).entrySet()) {
            Map<String, Object> o = Py.map("key", e.getKey());
            o.putAll(asMap(e.getValue()));
            out.put("entries/" + detailFile(e.getKey()), o);
        }
        for (Map.Entry<String, String> f : s.files().entrySet()) out.put(f.getKey(), Json.object(f.getValue()));
        return out;
    }

    /** f"{v}" for a JSON value. */
    static String pyStr(Object v) {
        if (v == null) return "None";
        if (v instanceof Boolean b) return b ? "True" : "False";
        if (v instanceof Double x) return PyJson.pyFloat(x);
        return String.valueOf(v);
    }

    /** "ms:size", the stamp every host gives a file; null when it isn't there. */
    public static String diskStamp(Path folder, String rel) {
        try {
            Path p = folder.resolve(rel);
            if (!Files.exists(p)) return null;
            return Math.floorDiv(nanos(p), 1_000_000L) + ":" + Files.size(p);
        } catch (IOException e) {
            return null;
        }
    }

    private static long nanos(Path p) throws IOException {
        java.time.Instant t = Files.getLastModifiedTime(p).toInstant();
        return t.getEpochSecond() * 1_000_000_000L + t.getNano();
    }

    /** A story kept in pieces (layout 4), each file signed by `by` at `at`. */
    public static void writeLayout4(Path path, Map<String, Object> d) throws IOException { writeLayout4(path, d, "Someone", "2026-11-01T10:00:00"); }

    public static void writeLayout4(Path path, Map<String, Object> d, String by, String at) throws IOException {
        for (Map.Entry<String, Object> e : split4(d).entrySet()) writeJson(path.resolve(e.getKey()), with(with(asMap(e.getValue()), "_by", by), "_at", at));
    }

    /** A story kept in pieces (layout 3): data.json is the index, the text in bodies/, snapshots in snaps/. */
    public static void writeLayout3(Path path, Map<String, Object> d) throws IOException {
        Split s = split3(d);
        writeJson(path.resolve("data.json"), s.index());
        for (Map.Entry<String, String> f : s.files().entrySet()) writeJson(path.resolve(f.getKey()), Json.object(f.getValue()));
    }

    /** The layout before that: data.json is the index, one file per entry in details/. */
    public static void writeLayout2(Path path, Map<String, Object> story) throws IOException {
        Map<String, Object> d = Py.copy(story);
        Map<String, Object> det = asMap(d.containsKey("details") ? d.remove("details") : null);
        d.put("meta", with(asMap(d.get("meta")), "layout", 2L));
        writeJson(path.resolve("data.json"), d);
        for (Map.Entry<String, Object> e : det.entrySet()) writeJson(path.resolve("details").resolve(detailFile(e.getKey())), Py.map("key", e.getKey(), "entry", e.getValue()));
    }

    /** A JSON file as storyfixtures.write_json wrote it (characters kept as they are). */
    public static void writeJson(Path path, Object data) throws IOException {
        Files.createDirectories(path.toAbsolutePath().getParent());
        Files.writeString(path, PyJson.dumps(data, false), StandardCharsets.UTF_8);
    }

    /** A JSON file, or otherwise when it is missing or cannot be read. */
    public static Object loadJson(Path path, Object otherwise) { return Kit.load(path, otherwise); }

    public static Map<String, Object> loadJson(Path path) { return asMap(Kit.load(path, null)); }

    /** A text in bodies/: paragraphs [{id, t}] (or plain text in older files) to plain text; null for anything else. */
    public static String pt(Object v) {
        if (v instanceof List<?> l) {
            List<String> parts = new ArrayList<>();
            for (Object x : l) parts.add(String.valueOf(Py.get(x, "t", "")));
            return String.join("\n", parts);
        }
        return v instanceof String s ? s : null;
    }

    /** A save message the way the page sends it (layout 4): see {@link Save}. */
    public static Save save4(Path folder, Map<String, Object> d) { return new Save(folder, d); }

    /** A save message in layout 3 (the index and the piece files, all or those in only), as JSON text. */
    public static String pieces(Map<String, Object> d, boolean fresh, boolean migrate, Object backup, Collection<String> only, List<String> removed) {
        Split s = split3(d);
        Map<String, Object> files = new LinkedHashMap<>();
        s.files().forEach((n, t) -> { if (only == null || only.contains(n)) files.put(n, t); });
        return PyJson.dumps(Py.map("index", PyJson.dumps(s.index()), "files", files, "removed", new ArrayList<>(removed), "backup", backup, "fresh", fresh, "migrate", migrate));
    }

    public static String pieces(Map<String, Object> d) { return pieces(d, false, false, null, null, List.of()); }

    /** dict(m, k=v): a copy with one value set (in its place if it was there, else at the end). */
    public static Map<String, Object> with(Map<String, Object> m, String k, Object v) {
        Map<String, Object> o = new LinkedHashMap<>(m);
        o.put(k, v);
        return o;
    }

    /** A copy without these fields. */
    public static Map<String, Object> without(Map<String, Object> m, String... fields) {
        Map<String, Object> o = new LinkedHashMap<>(m);
        for (String f : fields) o.remove(f);
        return o;
    }
}
