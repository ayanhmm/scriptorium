package scriptorium;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Deque;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.regex.Matcher;

/**
 * Every saved version of a story's file is kept (versions/&lt;path&gt;/&lt;time&gt;-&lt;fingerprint&gt;-&lt;parents&gt;.json, newest 30), the one
 * in use too, and its name says which versions it was built on. So a save is never lost, even when two land at the same
 * moment: a version no later one was built on, and that the version in use doesn't come from, is a lost save, offered
 * to merge back. The same rules as the Mac app's and the web version's.
 */
public final class Versions {
    final Rules rules;
    final String tombFp;

    Versions(Rules rules) {
        this.rules = rules;
        this.tombFp = fingerprint(rules.removedMark.getBytes(StandardCharsets.UTF_8));
    }

    /** A logged version: its file name, the fingerprint of what it holds, and what it was built on. */
    record Logged(String name, String fp, List<String> parents) {}

    /** The first 16 hex digits of the SHA-256 of the exact bytes (every version works it out the same way). */
    public static String fingerprint(byte[] data) {
        try {
            byte[] h = MessageDigest.getInstance("SHA-256").digest(data);
            StringBuilder b = new StringBuilder();
            for (int i = 0; i < 8; i++) b.append(String.format("%02x", h[i]));
            return b.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    public static String fingerprint(String text) { return fingerprint(text.getBytes(StandardCharsets.UTF_8)); }

    /** The versions a file says it was built on: its _parent and the lost saves it merged in (_merged); five at most. */
    List<String> parentsOf(byte[] data) {
        List<String> out = new ArrayList<>();
        Map<String, Object> o = Json.object(Disk.utf8(data));
        if (o == null) return out;
        Object p = o.get("_parent");
        if (p instanceof String && rules.fingerprint.matcher((String) p).matches()) out.add((String) p);
        List<Object> merged = Json.list(o.get("_merged"));
        if (merged != null) {
            for (Object x : merged) {
                if (x instanceof String && rules.fingerprint.matcher((String) x).matches() && !out.contains(x)) out.add((String) x);
            }
        }
        return out.size() > 5 ? new ArrayList<>(out.subList(0, 5)) : out;
    }

    static Path versionDir(Path story, String rel) { return story.resolve("versions").resolve(rel.substring(0, rel.length() - 5)); }

    /** The kept versions of one file that say what they were built on. */
    List<Logged> logged(Path vdir) {
        List<Logged> out = new ArrayList<>();
        for (String n : Disk.names(vdir)) {
            Matcher m = rules.loggedVersion.matcher(n);
            if (m.matches()) out.add(new Logged(n, m.group(2), m.group(3).equals("0") ? List.of() : Arrays.asList(m.group(3).split("\\+"))));
        }
        return out;
    }

    /** Keeps a saved version of a file (newest 30); its name says what it was built on. */
    void log(Path story, String rel, byte[] data, String fp, List<String> parents) throws IOException {
        Path vdir = versionDir(story, rel);
        Disk.mkdirs(vdir);
        List<String> ps = parents.size() > 5 ? parents.subList(0, 5) : parents;
        String name = Disk.utcTimeName() + "-" + fp + "-" + (ps.isEmpty() ? "0" : String.join("+", ps)) + ".json";
        if (!Files.exists(vdir.resolve(name), LinkOption.NOFOLLOW_LINKS)) Disk.writeAtomic(vdir.resolve(name), data);
        Disk.keepNewest(vdir, rules.versionsKept, x -> x.endsWith(".json"));
    }

    /** Before a file is replaced or removed: the version on disk is kept if it never was (written before every version was kept, or by hand). Answers its fingerprint. */
    String keepUnlogged(Path story, String rel, byte[] data) throws IOException {
        if (data == null) data = Disk.readBytes(story.resolve(rel));
        if (data == null) return null;
        String fp = fingerprint(data);
        for (Logged e : logged(versionDir(story, rel))) if (e.fp().equals(fp)) return fp;
        log(story, rel, data, fp, parentsOf(data));
        return fp;
    }

    /** Every file of a story kept in pieces (data.json and its piece folders), as exact bytes. Shortcuts are left out. */
    Map<String, byte[]> pieceBytes(Path story) {
        Map<String, byte[]> out = new LinkedHashMap<>();
        List<String> rels = new ArrayList<>(List.of("data.json"));
        for (String d : rules.pieceDirs) for (String n : Disk.names(story.resolve(d))) rels.add(d + "/" + n);
        for (String rel : rels) {
            Path f = story.resolve(rel);
            if (rules.piecePath.matcher(rel).matches() && Disk.isFile(f)) {
                byte[] data = Disk.readBytes(f);
                if (data != null) out.put(rel, data);
            }
        }
        return out;
    }

    /**
     * After a story's files were replaced at once (adopting a copy, a restore): each file now in place is kept as a version
     * built on the one it replaced, and each that is gone as removed, as a save would. Otherwise the versions they replaced
     * look like saves nobody merged, and the next opening brings them back.
     */
    void recordReplaced(Path story, Map<String, byte[]> before) throws IOException {
        Map<String, byte[]> after = pieceBytes(story);
        for (Map.Entry<String, byte[]> e : after.entrySet()) {
            String fp = fingerprint(e.getValue());
            String old = before.containsKey(e.getKey()) ? keepUnlogged(story, e.getKey(), before.get(e.getKey())) : null;
            if (!fp.equals(old)) log(story, e.getKey(), e.getValue(), fp, old == null ? List.of() : List.of(old));
        }
        byte[] tomb = rules.removedMark.getBytes(StandardCharsets.UTF_8);
        for (Map.Entry<String, byte[]> e : before.entrySet()) {
            if (!after.containsKey(e.getKey())) log(story, e.getKey(), tomb, tombFp, List.of(keepUnlogged(story, e.getKey(), e.getValue())));
        }
    }

    /**
     * Saves of this file that no later save was built on and that are not in the version in use (two saves landed at the
     * same moment, or a syncing service kept only one): [{path, name, base}], base being the kept version it was built on.
     */
    List<Map<String, Object>> lostSaves(Path story, String rel, byte[] current) {
        List<Logged> entries = logged(versionDir(story, rel));
        byte[] data = current != null ? current : Disk.readBytes(story.resolve(rel));
        List<Map<String, Object>> out = new ArrayList<>();
        if (entries.isEmpty() || data == null) return out;   // a removed file: its versions are history, not lost saves
        Map<String, List<Logged>> byFp = new TreeMap<>();   // (in a set order, as Python's dict keeps the order they were found: the page sorts them anyway)
        Set<String> hasChild = new HashSet<>();
        for (Logged e : entries) {
            byFp.computeIfAbsent(e.fp(), k -> new ArrayList<>()).add(e);
            hasChild.addAll(e.parents());
        }
        Set<String> seen = new HashSet<>();
        Deque<String> todo = new ArrayDeque<>();
        todo.add(fingerprint(data));
        todo.addAll(parentsOf(data));
        while (!todo.isEmpty()) {
            String f = todo.pop();
            if (seen.add(f)) for (Logged e : byFp.getOrDefault(f, List.of())) todo.addAll(e.parents());
        }
        for (Map.Entry<String, List<Logged>> kv : byFp.entrySet()) {
            String fp = kv.getKey();
            if (seen.contains(fp) || hasChild.contains(fp) || fp.equals(tombFp)) continue;
            Logged e = newest(kv.getValue());
            String base = null;
            for (String q : e.parents()) {
                if (byFp.containsKey(q)) {
                    base = newest(byFp.get(q)).name();
                    break;
                }
            }
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("path", rel);
            m.put("name", e.name());
            m.put("base", base);
            out.add(m);
        }
        return out;
    }

    private static Logged newest(List<Logged> es) {
        Logged best = null;
        for (Logged e : es) if (best == null || e.name().compareTo(best.name()) > 0) best = e;
        return best;
    }

    /** Keeps the file at rel as an earlier version (versions/&lt;path&gt;/&lt;time&gt;.json, newest 30) before the older one-request save replaces or removes it. */
    void keepPlain(Path story, String rel) throws IOException {
        Path src = story.resolve(rel);
        if (!Disk.isFile(src)) return;
        Path vdir = versionDir(story, rel);
        Disk.mkdirs(vdir);
        String base = Disk.utcTimeName();
        Path dest = Disk.freePath(vdir.resolve(base + ".json"), n -> vdir.resolve(base + "-" + n + ".json"));
        Files.copy(src, dest, java.nio.file.StandardCopyOption.COPY_ATTRIBUTES);
        Disk.keepNewest(vdir, rules.versionsKept, x -> x.endsWith(".json"));
    }
}
