package scriptorium.wholebackup;

import testsupport.Answer;
import testsupport.Py;
import testsupport.PyJson;
import testsupport.TestServer;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.nio.file.FileVisitResult;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.SimpleFileVisitor;
import java.nio.file.attribute.BasicFileAttributes;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * What the "backup" group's checks share: making a backup, sending one back in, reading it back, the files of a folder, and
 * zips made by hand (hostile ones too, see {@link HandZip}) for Site Settings > Storage > Back up everything / Read a backup back.
 */
final class BackupKit {
    private BackupKit() {}

    static final String MANIFEST = PyJson.dumps(Py.map("app", "Scriptorium", "v", 1L, "made", "2026-12-25T10:00:00", "stories", new ArrayList<>(), "oldVersions", true, "settings", false));
    static final String GOOD = PyJson.dumps(Py.map("meta", Py.map("title", "Made by hand", "layout", 2L), "moments", new ArrayList<>(), "details", new LinkedHashMap<>()));

    /** Back up everything: its answer, and the zip's bytes (null when there is none). */
    record Made(Map<String, Object> answer, byte[] data) {}

    static Made make(TestServer s, boolean oldVersions, boolean settings) throws IOException {
        Answer a = s.post("/api/backup/make", Py.map("oldVersions", oldVersions, "settings", settings));
        Map<String, Object> r = a.obj();
        if (a.status() != 200 || !Py.truthy(r.get("ok"))) return new Made(r, null);
        Answer f = s.get("/api/backup/file?name=" + r.get("name"));
        return new Made(r, f.status() == 200 && f.header("content-type").equals("application/zip") ? f.body() : null);
    }

    static Made make(TestServer s) throws IOException { return make(s, true, false); }

    /** Read a backup back, step one: the zip as the body. Its status and answer ({} when it isn't JSON). */
    record Sent(int status, Map<String, Object> answer) {
        String error() { return answer.get("error") instanceof String e ? e : ""; }
    }

    static Sent send(TestServer s, byte[] data, boolean cookie) throws IOException {
        Answer a = s.req("POST", "/api/backup/inspect", data, Map.of("Content-Type", "application/zip", "X-TL", "1"), cookie, null);
        return new Sent(a.status(), a.obj());
    }

    static Sent send(TestServer s, byte[] data) throws IOException { return send(s, data, true); }

    static Map<String, Object> readBack(TestServer s, Object token, Map<String, Object> choices, boolean settings) throws IOException {
        return s.post("/api/backup/read", Py.map("token", token, "choices", choices == null ? new LinkedHashMap<>() : choices, "settings", settings)).obj();
    }

    static Map<String, Object> readBack(TestServer s, Object token) throws IOException { return readBack(s, token, null, false); }

    /** A list of rows ({folder: …}) by folder. */
    static Map<String, Map<String, Object>> byFolder(Object rows) {
        Map<String, Map<String, Object>> out = new LinkedHashMap<>();
        for (Object x : Py.asList(rows)) out.put(String.valueOf(Py.get(x, "folder", "")), Py.asMap(x));
        return out;
    }

    /** Every file under a folder, {path with /: its bytes as Latin-1 text, so maps compare by content} (nothing under the paths in skip). */
    static Map<String, String> filesOf(Path folder, String... skip) throws IOException {
        Map<String, String> out = new TreeMap<>();
        if (!Files.isDirectory(folder)) return out;
        List<String> no = List.of(skip);
        Files.walkFileTree(folder, new SimpleFileVisitor<>() {
            @Override
            public FileVisitResult preVisitDirectory(Path d, BasicFileAttributes a) {
                return !d.equals(folder) && no.contains(rel(folder, d)) ? FileVisitResult.SKIP_SUBTREE : FileVisitResult.CONTINUE;
            }

            @Override
            public FileVisitResult visitFile(Path f, BasicFileAttributes a) throws IOException {
                out.put(rel(folder, f), new String(Files.readAllBytes(f), StandardCharsets.ISO_8859_1));
                return FileVisitResult.CONTINUE;
            }
        });
        return out;
    }

    private static String rel(Path folder, Path p) { return folder.relativize(p).toString().replace('\\', '/'); }

    /** A copy without the paths that start with any of these. */
    static Map<String, String> without(Map<String, String> files, String... starts) {
        Map<String, String> out = new TreeMap<>(files);
        out.keySet().removeIf(k -> { for (String s : starts) if (k.startsWith(s)) return true; return false; });
        return out;
    }

    /** The names in a folder (null when it isn't there: the Python checks stopped there). */
    static List<String> names(Path dir) {
        if (!Files.isDirectory(dir)) return null;
        try (var s = Files.list(dir)) {
            return s.map(p -> p.getFileName().toString()).sorted().toList();
        } catch (IOException e) {
            return null;
        }
    }

    /** The files of a zip the server made, {name: bytes}, in its order (none for null or what can't be read). */
    static Map<String, byte[]> unzip(byte[] data) {
        Map<String, byte[]> out = new LinkedHashMap<>();
        if (data == null) return out;
        try (ZipInputStream z = new ZipInputStream(new ByteArrayInputStream(data), StandardCharsets.UTF_8)) {
            for (ZipEntry e; (e = z.getNextEntry()) != null; ) out.put(e.getName(), z.readAllBytes());
        } catch (IOException bad) {
            return out;
        }
        return out;
    }

    static boolean contains(byte[] hay, byte[] needle) { return find(hay, needle, 0) >= 0; }

    static int find(byte[] hay, byte[] needle, int from) {
        outer:
        for (int i = Math.max(0, from); i + needle.length <= hay.length; i++) {
            for (int j = 0; j < needle.length; j++) if (hay[i + j] != needle[j]) continue outer;
            return i;
        }
        return -1;
    }

    /** The zip with one entry's sizes (in its list and its local header) changed to say `said` bytes: it unpacks to more. */
    static byte[] lyingSizes(byte[] data, String name, int said) {
        byte[] raw = data.clone();
        ByteBuffer b = ByteBuffer.wrap(raw).order(ByteOrder.LITTLE_ENDIAN);
        byte[] n = name.getBytes(StandardCharsets.UTF_8), central = {'P', 'K', 1, 2};
        for (int at = find(raw, central, 0); at >= 0; at = find(raw, central, at + 4)) {
            int ln = b.getShort(at + 28) & 0xffff;
            if (at + 46 + ln <= raw.length && java.util.Arrays.equals(raw, at + 46, at + 46 + ln, n, 0, n.length)) {
                b.putInt(at + 24, said);
                b.putInt(b.getInt(at + 42) + 22, said);
            }
        }
        return raw;
    }

    /** The zip with one byte of one stored entry's data changed: its checksum no longer matches. */
    static byte[] damaged(byte[] data, String name) {
        byte[] raw = data.clone();
        ByteBuffer b = ByteBuffer.wrap(raw).order(ByteOrder.LITTLE_ENDIAN);
        byte[] n = name.getBytes(StandardCharsets.UTF_8), local = {'P', 'K', 3, 4};
        for (int at = find(raw, local, 0); at >= 0; at = find(raw, local, at + 4)) {
            int nl = b.getShort(at + 26) & 0xffff, xl = b.getShort(at + 28) & 0xffff;
            if (at + 30 + nl <= raw.length && java.util.Arrays.equals(raw, at + 30, at + 30 + nl, n, 0, n.length)) {
                raw[at + 30 + nl + xl + 2] ^= 0x55;
                break;
            }
        }
        return raw;
    }
}
