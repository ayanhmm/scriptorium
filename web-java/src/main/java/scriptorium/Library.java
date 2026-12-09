package scriptorium;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * The stories: one folder each in the stories folder (web-java/user-data/), the same layout the Mac app and the web
 * version use. Each story has a small card.json with what its card on the stories screen shows (title, chapters), so the
 * screen never opens a story to list it.
 */
public final class Library {
    final Path root;
    final Rules rules;
    final Versions versions;
    private final Map<String, String> cardKnown = new ConcurrentHashMap<>();   // folder -> "title\0chapters" the card holds, so a save rewrites it only when one of them changed
    private final Map<String, Long> cardSaved = new ConcurrentHashMap<>();   // folder -> when its card says it was last saved (ms)

    Library(Path root, Rules rules, Versions versions) {
        this.root = root;
        this.rules = rules;
        this.versions = versions;
    }

    Path path(String folder) { return root.resolve(folder); }

    /** A folder name a story may have (checked in its NFC form), with a data.json in it. */
    boolean isStory(String folder) {
        if (folder == null) return false;
        if (!rules.storyFolder.matcher(Normalizer.normalize(folder, Normalizer.Form.NFC)).matches()) return false;
        if (Files.isSymbolicLink(root.resolve(folder))) return false;   // (review 2026-12-09 #21: a story folder that is a shortcut is not a story)
        return Disk.isFile(root.resolve(folder).resolve("data.json"));
    }

    /** A folder name from a title: plain letters and digits, dashes between, 40 characters at most ("story" when nothing is left). */
    static String slug(String title) {
        String s = Normalizer.normalize(title, Normalizer.Form.NFKD).replaceAll("[^\\x00-\\x7F]", "").toLowerCase(java.util.Locale.ROOT);   // (review 2026-12-09 #24: the same on every Mac, whatever its language)
        s = s.replaceAll("[^a-z0-9]+", "-").replaceAll("^-+|-+$", "");
        if (s.length() > 40) s = s.substring(0, 40);
        s = s.replaceAll("^-+|-+$", "");
        return s.isEmpty() ? "story" : s;
    }

    String unique(String title) {
        String slugged = slug(title);
        String base = slugged.equals(rules.suggestionsFolder) || slugged.equals("deleted-stories") ? slugged + "-story" : slugged;   // never the agent-suggestions folder (a story there became every story's suggestions folder: review 2026-12-09 mac/web #38)
        return Disk.freePath(path(base), n -> path(base + "-" + n)).getFileName().toString();
    }

    Map<String, Object> read(String folder) { return Disk.readObject(path(folder).resolve("data.json")); }

    static String cardTitle(Map<String, Object> o) {
        Map<String, Object> meta = o == null ? null : Json.map(o.get("meta"));
        Object t = meta == null ? null : meta.get("title");
        String s = t == null || Boolean.FALSE.equals(t) || "".equals(t) ? "" : (t instanceof String ? (String) t : String.valueOf(t)).strip();
        return s.isEmpty() ? "Untitled story" : s;
    }

    String title(String folder) { return cardTitle(read(folder)); }

    /** [title, chapters] from the story's card.json, or null when it is missing or unusable (damaged, another version, or copied in from another folder). */
    Object[] cardRead(String folder) {
        Map<String, Object> c = Disk.readObject(path(folder).resolve("card.json"));
        if (c != null && Long.valueOf(1).equals(c.get("v")) && folder.equals(c.get("folder")) && c.get("title") instanceof String && c.get("chapters") instanceof Long) {
            if (c.get("saved") instanceof Number) cardSaved.put(folder, ((Number) c.get("saved")).longValue());
            else cardSaved.remove(folder);
            return new Object[] {c.get("title"), ((Long) c.get("chapters")).intValue()};
        }
        return null;
    }

    void cardWrite(String folder, String title, int chapters) {
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("v", 1);
        c.put("folder", folder);
        c.put("title", title);
        c.put("chapters", chapters);
        long now = System.currentTimeMillis();
        c.put("saved", now);   // when: the stories screen shows the last save's time (data.json is rarely written by a save of a story in pieces: review 2026-12-09 mac/web #39)
        try {
            Disk.writeAtomic(path(folder).resolve("card.json"), Json.file(c) + "\n");
            cardKnown.put(folder, title + "\0" + chapters);
            cardSaved.put(folder, now);
        } catch (IOException ignored) {
            // (the card is made again from the story next time)
        }
    }

    /** After a save, the page's {title, chapters}: the story's card is rewritten only when one of them changed. */
    void applyCard(String folder, Object card) {
        Map<String, Object> c = Json.map(card);
        if (c == null || !(c.get("title") instanceof String) || !(c.get("chapters") instanceof Long)) return;
        String t = ((String) c.get("title")).strip();
        if (t.isEmpty()) t = "Untitled story";
        int ch = ((Long) c.get("chapters")).intValue();
        Object[] now = cardRead(folder);
        boolean stale = System.currentTimeMillis() - cardSaved.getOrDefault(folder, 0L) > 60000;   // (the card also says when it was last saved, kept to the minute)
        if ((!(t + "\0" + ch).equals(cardKnown.get(folder)) && !(now != null && now[0].equals(t) && (int) now[1] == ch)) || stale) cardWrite(folder, t, ch);
    }

    /**
     * What a story's card shows, from its card.json (the story isn't opened). A missing or unusable card (a new story, one
     * copied in by hand, an older version's) is made from the story once.
     */
    Map<String, Object> info(String folder) throws IOException {
        long mod = Files.getLastModifiedTime(path(folder).resolve("data.json")).toMillis();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("folder", folder);
        Object[] c = cardRead(folder);
        if (c != null) {
            out.put("title", c[0]);
            out.put("chapters", c[1]);
        } else {
            Map<String, Object> o = read(folder);
            String title = cardTitle(o);
            List<Object> moments = o == null ? null : Json.list(o.get("moments"));
            int chapters = moments == null ? 0 : moments.size();
            Map<String, Object> meta = o == null ? null : Json.map(o.get("meta"));
            if (meta != null && Long.valueOf(4).equals(meta.get("layout"))) {
                Map<String, Object> ix = Disk.readObject(path(folder).resolve("index").resolve("chapters.json"));
                List<Object> ms = ix == null ? null : Json.list(ix.get("moments"));
                if (ms != null) chapters = ms.size();
            }
            if (o != null) cardWrite(folder, title, chapters);
            out.put("title", title);
            out.put("chapters", chapters);
        }
        out.put("modified", Math.max(mod, cardSaved.getOrDefault(folder, 0L)));
        return out;
    }

    /** Every story, the one changed last first. */
    List<Map<String, Object>> list() {
        List<Map<String, Object>> out = new ArrayList<>();
        for (String n : Disk.names(root)) {
            if (n.startsWith(".") || !isStory(n)) continue;
            try {
                out.add(info(n));
            } catch (IOException | RuntimeException ignored) {
                // (gone between listing and reading, or not a story this version can read: the others are still listed, review 2026-12-09 mac/web #28)
            }
        }
        out.sort(Comparator.comparingLong(m -> -((Long) m.get("modified"))));
        return out;
    }

    /** One story kept directly in the stories folder (the layout before there were several) is moved into a folder of its own. */
    String migrateLegacy() throws IOException {
        if (!Disk.isFile(root.resolve("data.json"))) return null;
        Map<String, Object> o = Disk.readObject(root.resolve("data.json"));
        Map<String, Object> meta = o == null ? null : Json.map(o.get("meta"));
        String title = meta != null && meta.get("title") != null ? String.valueOf(meta.get("title")) : "";
        String folder = unique(title.isEmpty() ? "story" : title);
        Files.createDirectories(path(folder));
        for (String name : List.of("data.json", "backups", "images")) {
            Path src = root.resolve(name);
            if (Files.exists(src, LinkOption.NOFOLLOW_LINKS)) Files.move(src, path(folder).resolve(name));
        }
        dropOldCopies(root);
        return folder;
    }

    /** A new story, empty or with the example's names (the demo); answers its folder. */
    String create(String title, boolean demo, String demoText) throws IOException {
        String t = title == null ? "" : title.strip();
        t = Disk.cut(t, 120);   // (whole characters: review 2026-12-09 #25)
        if (t.isEmpty()) t = "Untitled story";
        String folder = unique(t);
        Map<String, Object> data = demo && demoText != null ? Json.object(demoText) : null;
        if (data == null) {
            data = new LinkedHashMap<>();
            data.put("version", 4L);
            data.put("meta", new LinkedHashMap<>());
            for (String k : List.of("groups", "places", "entities", "weapons", "moments", "keys", "wkeys", "filters")) data.put(k, new ArrayList<>());
        }
        Map<String, Object> meta = Json.map(data.get("meta")) == null ? new LinkedHashMap<>() : new LinkedHashMap<>(Json.map(data.get("meta")));
        meta.put("nextId", meta.containsKey("nextId") ? meta.get("nextId") : 1L);
        meta.put("saved", "");
        meta.put("id", "");
        meta.put("rev", "");
        meta.put("source", "");
        meta.put("title", t);
        data.put("meta", meta);
        Files.createDirectories(path(folder));
        Disk.writeNew(path(folder).resolve("data.json"), Json.file(data).getBytes(StandardCharsets.UTF_8));
        List<Object> moments = Json.list(data.get("moments"));
        cardWrite(folder, t, moments == null ? 0 : moments.size());
        return folder;
    }

    /** A copy of a story, named "… copy" (refused while its folder holds a shortcut: nothing is copied through one). */
    String duplicate(String folder) throws IOException {
        Map<String, Object> o = read(folder);
        if (o == null || !links(path(folder)).isEmpty()) return null;
        String title = title(folder) + " copy";
        String copy = unique(title);
        Map<String, Object> meta = Json.map(o.get("meta")) == null ? new LinkedHashMap<>() : new LinkedHashMap<>(Json.map(o.get("meta")));
        meta.put("title", title);
        meta.put("id", "");
        meta.put("rev", "");
        o.put("meta", meta);
        Files.createDirectories(path(copy));
        Disk.writeNew(path(copy).resolve("data.json"), Json.file(o).getBytes(StandardCharsets.UTF_8));
        Object[] old = cardRead(folder);   // a story kept in pieces has no chapters in data.json: its card knows them
        List<Object> moments = Json.list(o.get("moments"));
        cardWrite(copy, title, old != null ? (int) old[1] : (moments == null ? 0 : moments.size()));
        if (Files.isDirectory(path(folder).resolve("images"))) Disk.copyTree(path(folder).resolve("images"), path(copy).resolve("images"));
        for (String sub : rules.oldPieceDirs) {   // the pieces of a story kept in pieces
            Path from = path(folder).resolve(sub);
            if (Files.isDirectory(from) && !Files.exists(path(copy).resolve(sub))) Disk.copyTree(from, path(copy).resolve(sub));
        }
        return copy;
    }

    /** A new title (the folder keeps its name). The title's earlier version is kept, and the new one is logged as built on it, as a save's is. */
    boolean rename(String folder, String title) throws IOException {
        byte[] was = Disk.readBytes(path(folder).resolve("data.json"));   // review 2026-12-09 #5: the title is changed in exactly the bytes that were read, and the new version is logged as built on those
        Map<String, Object> o = Json.object(Disk.utf8(was));
        String t = title == null ? "" : title.strip();
        t = Disk.cut(t, 120);   // (whole characters: review 2026-12-09 #25)
        if (o == null || t.isEmpty()) return false;
        Path story = path(folder), bdir = story.resolve("backups");
        Files.createDirectories(bdir);
        String whole = wholeText(story);
        if (whole != null) {   // an older layout: the whole story, in one file (named uniquely, the newest 60 kept: review 2026-12-09 mac/web #26)
            Store.putBackup(bdir, whole, "-before-rename");
            Disk.keepNewest(bdir, rules.backupsKept, n -> n.startsWith("data-2") && n.endsWith(".json"));
        }
        String oldFp = versions.keepUnlogged(story, "data.json", was);
        Map<String, Object> meta = Json.map(o.get("meta")) == null ? new LinkedHashMap<>() : new LinkedHashMap<>(Json.map(o.get("meta")));
        meta.put("title", t);
        o.put("meta", meta);
        if (oldFp != null) o.put("_parent", oldFp);
        Disk.writeAtomic(story.resolve("data.json"), Json.file(o));
        byte[] now = Disk.readBytes(story.resolve("data.json"));
        if (oldFp != null && now != null) versions.log(story, "data.json", now, Versions.fingerprint(now), List.of(oldFp));
        Object[] card = cardRead(folder);
        List<Object> moments = Json.list(o.get("moments"));
        cardWrite(folder, t, card != null ? (int) card[1] : (moments == null ? 0 : moments.size()));
        return true;
    }

    /** Moves the story to the Mac's Trash (never deletes it outright). */
    boolean trash(String folder) throws IOException {
        String home = System.getenv("HOME");
        Path trash = Path.of(home == null || home.isEmpty() ? System.getProperty("user.home") : home, ".Trash");
        if (!Files.isDirectory(trash)) return false;
        Path dest = Disk.freePath(trash.resolve(folder), n -> trash.resolve(folder + " " + n));
        try {
            Files.move(path(folder), dest, StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException e) {
            Disk.copyTree(path(folder), dest);   // (another disk: copied, then the story's folder goes)
            Disk.deleteTree(path(folder));
        }
        return true;
    }

    // ----- a story's files as a whole

    /** The story's layout (meta.layout of data.json), or null. */
    Long layoutOf(Path story) {
        Map<String, Object> o = Disk.readObject(story.resolve("data.json"));
        Map<String, Object> meta = o == null ? null : Json.map(o.get("meta"));
        Object l = meta == null ? null : meta.get("layout");
        return l instanceof Long ? (Long) l : null;
    }

    private List<Map<String, Object>> pieceFiles(Path story, String sub) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (String n : Disk.names(story.resolve(sub))) {
            if (!n.endsWith(".json") || n.startsWith(".")) continue;
            Map<String, Object> j = Disk.readObject(story.resolve(sub).resolve(n));
            if (j != null && j.get("key") instanceof String) out.add(j);
        }
        return out;
    }

    /**
     * The whole story. A story in the old single data.json comes as it is; layout 3 (data.json an index, the text in
     * bodies/, snapshots in snaps/) and layout 2 (one file per entry in details/) have their pieces put back in.
     */
    Map<String, Object> readWhole(Path story) {
        Map<String, Object> o = Disk.readObject(story.resolve("data.json"));
        if (o == null) return null;
        Map<String, Object> meta = Json.map(o.get("meta"));
        Object layout = meta == null ? null : meta.get("layout");
        if (Long.valueOf(2).equals(layout)) {
            Map<String, Object> det = new LinkedHashMap<>();
            for (Map<String, Object> j : pieceFiles(story, "details")) if (j.containsKey("entry")) det.put((String) j.get("key"), j.get("entry"));
            o.put("details", det);
            return o;
        }
        if (!Long.valueOf(3).equals(layout)) return o;
        Map<String, Object> det = Json.map(o.get("details")) == null ? new LinkedHashMap<>() : Json.map(o.get("details"));
        for (Map<String, Object> b : pieceFiles(story, "bodies")) {
            Map<String, Object> e = Json.map(det.computeIfAbsent((String) b.get("key"), k -> new LinkedHashMap<>()));
            if (e == null) continue;
            if (Json.truthy(b.get("text"))) e.put("text", b.get("text"));
            Map<String, Object> notes = Json.map(b.get("notes"));
            for (Object no : Json.listOrEmpty(e.get("notes"))) {
                Map<String, Object> n = Json.map(no);
                Map<String, Object> nb = n == null || notes == null ? null : Json.map(notes.get(String.valueOf(n.get("id"))));
                if (nb != null) {
                    n.put("text", nb.getOrDefault("text", ""));
                    if (nb.containsKey("comments")) n.put("comments", nb.get("comments"));
                }
            }
            putScenes(e, Json.map(b.get("scenes")), "text");
        }
        for (Map<String, Object> sn : pieceFiles(story, "snaps")) {
            Map<String, Object> e = Json.map(det.get((String) sn.get("key")));
            if (e != null) putScenes(e, Json.map(sn.get("scenes")), "snaps");
        }
        for (Object ev : det.values()) {
            Map<String, Object> e = Json.map(ev);
            if (e == null) continue;
            e.putIfAbsent("text", new LinkedHashMap<>());
            for (Object no : Json.listOrEmpty(e.get("notes"))) {
                Map<String, Object> n = Json.map(no);
                if (n != null) n.putIfAbsent("text", "");
            }
            Map<String, Object> scenes = Json.map(e.get("scenes"));
            for (Object lst : scenes == null ? List.of() : scenes.values()) {
                for (Object so : Json.listOrEmpty(lst)) {
                    Map<String, Object> sc = Json.map(so);
                    if (sc == null) continue;
                    sc.remove("words");
                    sc.remove("preview");
                    sc.putIfAbsent("text", "");
                }
            }
        }
        o.put("details", det);
        return o;
    }

    private static void putScenes(Map<String, Object> entry, Map<String, Object> byTrack, String field) {
        if (byTrack == null) return;
        Map<String, Object> scenes = Json.map(entry.get("scenes"));
        for (Map.Entry<String, Object> t : byTrack.entrySet()) {
            Map<String, Object> m = Json.map(t.getValue());
            List<Object> lst = scenes == null ? null : Json.list(scenes.get(t.getKey()));
            if (m == null || lst == null) continue;
            for (Object so : lst) {
                Map<String, Object> sc = Json.map(so);
                if (sc != null && sc.get("id") != null && m.containsKey(String.valueOf(sc.get("id")))) sc.put(field, m.get(String.valueOf(sc.get("id"))));
            }
        }
    }

    /** The whole story as the single-file text a backup is kept in (no layout mark, so a restored backup is read as a whole story); null for layout 4 (only the page puts that together). */
    String wholeText(Path story) {
        if (Long.valueOf(4).equals(layoutOf(story))) return null;
        Map<String, Object> o = readWhole(story);
        if (o == null) return null;
        Map<String, Object> meta = Json.map(o.get("meta"));
        if (meta != null) {
            Map<String, Object> m = new LinkedHashMap<>(meta);
            m.remove("layout");
            o.put("meta", m);
        }
        return Json.file(o);
    }

    /** Shortcuts (symbolic links) among a story's own files and folders, as paths inside it. Scriptorium never reads, copies, writes or removes through one. */
    List<String> links(Path story) {
        List<String> out = new ArrayList<>();
        List<String> tops = new ArrayList<>(List.of("data.json", "card.json", rules.lockFile, rules.presenceFolder, "images", "versions", "backups"));
        for (String d : rules.pieceDirs) if (!tops.contains(d)) tops.add(d);
        for (String d : rules.oldPieceDirs) if (!tops.contains(d)) tops.add(d);
        for (String top : tops) {
            Path p = story.resolve(top);
            if (Files.isSymbolicLink(p)) {
                out.add(top);
                continue;
            }
            if (top.equals("backups")) continue;   // (each backup is checked when it is restored, never written through: review 2026-12-09 mac/web #25)
            if (top.equals("versions")) {   // versions/<area>/<file>/: only its folders can be written through (each version file is new, and read with no shortcut followed)
                for (String a : Disk.names(p)) {
                    Path ap = p.resolve(a);
                    if (Files.isSymbolicLink(ap)) {
                        out.add("versions/" + a);
                        continue;
                    }
                    for (String n : Disk.names(ap)) if (Files.isSymbolicLink(ap.resolve(n))) out.add("versions/" + a + "/" + n);
                }
                continue;
            }
            if (Files.isDirectory(p, LinkOption.NOFOLLOW_LINKS)) walkLinks(story, p, out);
        }
        return out;
    }

    /** Is the story kept in pieces (layout 4)? A data.json that can't be read this instant, beside the pieces' folders, still counts (review 2026-12-09 mac/web #22: a first save would otherwise clear them). */
    boolean split(Path story) {
        Long l = layoutOf(story);
        if (l != null) return l == 4;
        for (String d : List.of("index", "entries", "chart")) if (Files.isDirectory(story.resolve(d), LinkOption.NOFOLLOW_LINKS)) return true;
        return false;
    }

    private static void walkLinks(Path story, Path dir, List<String> out) {
        for (String n : Disk.names(dir)) {
            Path p = dir.resolve(n);
            if (Files.isSymbolicLink(p)) out.add(story.relativize(p).toString());
            else if (Files.isDirectory(p, LinkOption.NOFOLLOW_LINKS)) walkLinks(story, p, out);
        }
    }

    static final String LINK_REFUSED = "This story's folder holds a shortcut (symbolic link): %s. Scriptorium does not read or write through one, because it could point anywhere on this computer. Remove it, then try again.";

    /** Older versions kept an automatic read-only copy of the page in each story folder; it is gone, and a stale one would only mislead. */
    static void dropOldCopies(Path folder) {
        for (String old : List.of("story.html", "timeline.html")) {
            try {
                Files.deleteIfExists(folder.resolve(old));
            } catch (IOException ignored) {
                // (stays)
            }
        }
    }

    /** An older layout's folders (and a story kept in pieces' own), all cleared: before a fresh save or a restore writes the story again. */
    void clearOldPieces(Path story) {
        for (String sub : rules.oldPieceDirs) Disk.deleteTree(story.resolve(sub));
    }
}
