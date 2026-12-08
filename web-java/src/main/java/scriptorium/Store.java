package scriptorium;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.FileAlreadyExistsException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;

/**
 * What the page asks of one story, file by file, while it saves (the same requests the Mac app and the web store answer):
 * begin (take the story's turn), read, write, remove, end; and unlock, stamps, checks (lost saves and conflicted copies),
 * readCopy and dropCopy, presence and leave, suggestions and suggestion. Plus the older one-request save, folder backups,
 * History, and pictures.
 */
public final class Store {
    final Library lib;
    final Rules rules;
    final Versions versions;
    private static final SecureRandom RANDOM = new SecureRandom();

    final AddOns addOns;

    Store(Library lib, AddOns addOns) {
        this.lib = lib;
        this.addOns = addOns;
        this.rules = lib.rules;
        this.versions = lib.versions;
    }

    static String hex(int bytes) {
        byte[] b = new byte[bytes];
        RANDOM.nextBytes(b);
        return HexFormat.of().formatHex(b);
    }

    private static Map<String, Object> ok() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("ok", true);
        return m;
    }

    private static Map<String, Object> no(String key, Object v) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("ok", false);
        m.put(key, v);
        return m;
    }

    boolean okPath(Object p) { return p instanceof String && rules.piecePath.matcher((String) p).matches(); }

    // ----- the turn to save: the story's lock file

    /** The story's lock: null if there is none, an empty map if it can't be read (being written this instant, or damaged). */
    Map<String, Object> readLock(Path story) {
        Path lp = story.resolve(rules.lockFile);
        if (!Files.exists(lp, LinkOption.NOFOLLOW_LINKS)) return null;
        Map<String, Object> o = Disk.readObject(lp);
        return o == null ? new LinkedHashMap<>() : o;
    }

    /**
     * Saves take turns. A save starts by making the story's lock file, which the file system makes only if it isn't there (one
     * step, so only one save can), saying who is saving and until when; it lapses after lockMs unless the save keeps going.
     * Answers [token, null], or [null, {by, until}] while someone else saves.
     */
    Object[] takeLock(Path story, Object by) throws IOException {
        Path lp = story.resolve(rules.lockFile);
        for (int i = 0; i < 4; i++) {
            long now = System.currentTimeMillis();
            String token = hex(12);
            Map<String, Object> lock = new LinkedHashMap<>();
            lock.put("token", token);
            String who = by == null ? "" : String.valueOf(by);
            lock.put("by", who.length() > 80 ? who.substring(0, 80) : who);
            lock.put("until", now + rules.lockMs);
            lock.put("at", Disk.isoNow());
            try (OutputStream o = Files.newOutputStream(lp, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE, LinkOption.NOFOLLOW_LINKS)) {
                o.write(Json.write(lock).getBytes(StandardCharsets.UTF_8));
                return new Object[] {token, null};
            } catch (FileAlreadyExistsException e) {
                Map<String, Object> cur = readLock(story);
                if (cur == null) continue;   // let go a moment ago
                Object until = cur.get("until");
                if (!(until instanceof Number)) {   // unreadable: someone is making it right now, unless it is old
                    try {
                        if (now - Files.getLastModifiedTime(lp).toMillis() < rules.lockMs) return new Object[] {null, busy("", now + 1000)};
                    } catch (IOException gone) {
                        continue;
                    }
                } else if (((Number) until).doubleValue() > now) {
                    return new Object[] {null, busy(cur.get("by") == null ? "" : String.valueOf(cur.get("by")), until)};
                }
                Path aside = lp.resolveSibling(rules.lockFile + ".stale-" + hex(4));   // lapsed: moved aside (only one save can move it), then made again
                try {
                    Files.move(lp, aside, StandardCopyOption.ATOMIC_MOVE);
                    Map<String, Object> moved = Disk.readObject(aside);
                    Object mt = moved == null ? null : moved.get("token");
                    if (mt == null ? cur.get("token") != null : !mt.equals(cur.get("token"))) Files.move(aside, lp, StandardCopyOption.ATOMIC_MOVE);   // taken again in between: given back
                    else Files.deleteIfExists(aside);
                } catch (IOException ignored) {
                    // (someone else moved it first)
                }
            }
        }
        return new Object[] {null, busy("", System.currentTimeMillis() + 1000)};
    }

    private static Map<String, Object> busy(String by, Object until) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("by", by);
        m.put("until", until);
        return m;
    }

    /** Is this save still the one holding the lock? If so it is kept for another lockMs (each file written keeps a long save going). */
    boolean holdLock(Path story, Object token) {
        Map<String, Object> cur = readLock(story);
        if (cur == null || cur.isEmpty() || token == null || !token.equals(cur.get("token"))) return false;
        cur.put("until", System.currentTimeMillis() + rules.lockMs);
        try {
            Disk.writeAtomic(story.resolve(rules.lockFile), Json.write(cur));
        } catch (IOException ignored) {
            // (it still holds it)
        }
        return true;
    }

    void dropLock(Path story, Object token) {
        Map<String, Object> cur = readLock(story);
        if (cur != null && token != null && token.equals(cur.get("token"))) {
            try {
                Files.deleteIfExists(story.resolve(rules.lockFile));
            } catch (IOException ignored) {
                // (it lapses by itself)
            }
        }
    }

    // ----- one request from the page

    /** One request from the page. A file error answers {ok: false, error} instead of dropping the connection, as the Mac app does. */
    Map<String, Object> call(String folder, Map<String, Object> m) {
        try {
            return callOrThrow(folder, m);
        } catch (IOException | RuntimeException e) {
            return no("error", "The story's files could not be used (" + e.getClass().getSimpleName() + ": " + e.getMessage() + ").");
        }
    }

    private Map<String, Object> callOrThrow(String folder, Map<String, Object> m) throws IOException {
        Path path = lib.path(folder);
        Object op = m.get("op"), token = m.get("lock");
        if (("write".equals(op) || "remove".equals(op)) && token != null && !holdLock(path, token)) return no("lockLost", true);   // its turn lapsed: it starts again
        if ("begin".equals(op)) {
            List<Object> paths = m.get("paths") == null ? List.of() : Json.list(m.get("paths"));
            Map<String, Object> bases = m.get("bases") == null ? Map.of() : Json.map(m.get("bases"));
            if (paths == null || bases == null || !paths.stream().allMatch(this::okPath)) return no("error", "That is not a story file.");
            List<String> links = lib.links(path);
            if (!links.isEmpty()) return no("error", String.format(Library.LINK_REFUSED, links.get(0)));
            Object[] t = takeLock(path, m.get("writer"));
            if (t[0] == null) return no("busy", t[1]);
            try {
                return begin(folder, path, m, paths, bases, (String) t[0]);
            } catch (IOException | RuntimeException e) {
                dropLock(path, t[0]);   // the turn is let go whatever went wrong
                throw e;
            }
        }
        if ("read".equals(op)) {
            Object p = m.get("path");
            if (!okPath(p)) return no("error", "No such file.");
            byte[] data = Disk.readBytes(path.resolve((String) p));
            String text = Disk.utf8(data);
            if (data != null && text == null) return no("error", "The file " + p + " is not readable text.");   // never taken for "no such file" (as the Mac app)
            Map<String, Object> r = ok();
            r.put("text", text);
            r.put("stamp", Disk.stamp(path.resolve((String) p)));
            r.put("fp", data == null ? null : Versions.fingerprint(data));
            return r;
        }
        if ("write".equals(op)) return write(path, m);
        if ("remove".equals(op)) return remove(path, m);
        if ("end".equals(op)) {
            if (token != null) dropLock(path, token);
            lib.applyCard(folder, m.get("card"));
            Library.dropOldCopies(path);
            Map<String, Object> r = ok();
            r.put("time", Disk.clock());
            return r;
        }
        if ("unlock".equals(op)) {
            if (token != null) dropLock(path, token);
            return ok();
        }
        if ("stamps".equals(op)) {
            Map<String, Object> stamps = new LinkedHashMap<>();
            for (Object p : Json.list(m.get("paths")) == null ? List.of() : Json.list(m.get("paths"))) if (okPath(p)) stamps.put((String) p, Disk.stamp(path.resolve((String) p)));
            Map<String, Object> r = ok();
            r.put("stamps", stamps);
            return r;
        }
        if ("checks".equals(op)) {   // saves that were lost (two at the same moment) and syncing services' conflicted copies, to merge back in
            List<Map<String, Object>> lost = new ArrayList<>();
            for (String rel : allPieces(path).keySet()) lost.addAll(versions.lostSaves(path, rel, null));
            Map<String, Object> r = ok();
            r.put("lost", lost);
            r.put("copies", syncCopies(path));
            return r;
        }
        if ("suggestions".equals(op)) {   // what AI agents suggested, in agent-suggestions/ beside the stories
            Map<String, Object> r = ok();
            r.put("sets", suggestionSets(path));
            r.put("folder", path.getFileName().toString());
            return r;
        }
        if ("suggestion".equals(op)) {
            Map<String, Object> files = suggestionFiles(path, m.get("name"));
            if (files == null) return no("error", "There is no such set of suggestions.");
            Map<String, Object> r = ok();
            r.put("files", files);
            return r;
        }
        if ("presence".equals(op) || "leave".equals(op)) {   // who else has the story open (each window says so every minute or so), and leaving it
            List<Map<String, Object>> people = presence(path, m.get("me"), "leave".equals(op));
            Map<String, Object> r = ok();
            r.put("now", System.currentTimeMillis());
            r.put("people", people);
            return r;
        }
        if ("readCopy".equals(op) || "dropCopy".equals(op)) {
            Object c = m.get("copy");
            String rel = copyOk(c);
            if (rel == null) return no("error", "No such file.");
            Path cp = path.resolve((String) c);
            byte[] data = Disk.readBytes(cp);
            if ("readCopy".equals(op)) {
                if (data != null && Disk.utf8(data) == null) return no("error", "That copy is not readable text.");
                Map<String, Object> r = ok();
                r.put("text", Disk.utf8(data));
                r.put("path", rel);
                return r;
            }
            if (data != null) {
                versions.keepUnlogged(path, rel, data);   // kept with the file's versions before it goes
                try {
                    Files.deleteIfExists(cp);
                } catch (IOException ignored) {
                    // (said below)
                }
            }
            if (Files.exists(cp, LinkOption.NOFOLLOW_LINKS)) return no("error", "That copy could not be removed.");
            return ok();
        }
        for (AddOns.AddOn a : addOns.installed.values()) {   // an add-on's own requests
            Map<String, Object> r = a.server() == null || !(op instanceof String) ? null : a.server().call(path, (String) op, m);
            if (r != null) return r;
        }
        return no("error", "Unknown request.");
    }

    /** The rest of begin, once this save holds the story's turn (its caller lets the turn go if anything here fails). */
    private Map<String, Object> begin(String folder, Path path, Map<String, Object> m, List<Object> paths, Map<String, Object> bases, String token) throws IOException {
        if (!Json.truthy(m.get("fresh"))) {
            Map<String, Object> conflicts = new LinkedHashMap<>();
            for (Object p : paths) {
                String now = Disk.stamp(path.resolve((String) p));
                Object base = bases.get(p);
                if (now == null ? base != null : !now.equals(base)) conflicts.put((String) p, now);
            }
            if (!conflicts.isEmpty()) {
                dropLock(path, token);
                return no("conflicts", conflicts);
            }
        }
        if (Json.truthy(m.get("migrate"))) {
            String whole = lib.wholeText(path);
            if (whole != null) {
                Disk.mkdirs(path.resolve("backups"));
                Disk.writeAtomic(path.resolve("backups").resolve("data-" + Disk.timeName() + "-before-split.json"), whole);
            }
        }
        boolean backed = Json.truthy(m.get("backup")) && snapshotBackup(folder, "");
        if (Json.truthy(m.get("fresh"))) lib.clearOldPieces(path);   // an older layout: nothing of it may stay
        Map<String, Object> r = ok();
        r.put("backedUp", backed);
        r.put("lock", token);
        return r;
    }

    private Map<String, Object> write(Path path, Map<String, Object> m) throws IOException {
        Object p = m.get("path"), t = m.get("text");
        Map<String, Object> o = t instanceof String && ((String) t).getBytes(StandardCharsets.UTF_8).length <= rules.maxFileSize ? Json.object((String) t) : null;   // (bytes, as the Mac app counts)
        if (!okPath(p) || o == null || ("data.json".equals(p) && !(o.get("version") instanceof Long && (Long) o.get("version") >= 3))) return no("error", "That is not a story file.");
        boolean fresh = Json.truthy(m.get("fresh"));
        Path dest = path.resolve((String) p);
        if (!fresh && m.containsKey("base")) {
            String now = Disk.stamp(dest);
            Object base = m.get("base");
            if (now == null ? base != null : !now.equals(base)) return no("conflict", true);
        }
        byte[] cur = Disk.readBytes(dest);
        String curFp = cur == null ? null : Versions.fingerprint(cur);
        if (!fresh && m.containsKey("parent")) {
            Object parent = m.get("parent");
            if (curFp == null ? parent != null : !curFp.equals(parent)) return no("conflict", true);   // its words changed since it was read, even if its time stamp did not say so
        }
        Disk.mkdirs(dest.getParent());
        if (!fresh && cur != null) versions.keepUnlogged(path, (String) p, cur);
        byte[] data = ((String) t).getBytes(StandardCharsets.UTF_8);
        Disk.writeAtomic(dest, data);
        String fp = Versions.fingerprint(data);
        Object declared = m.containsKey("parent") ? m.get("parent") : curFp;   // a write that doesn't say what it was built on was built on what was there
        List<String> parents = new ArrayList<>();
        List<Object> all = new ArrayList<>();
        all.add(declared);
        if (Json.list(m.get("merged")) != null) all.addAll(Json.list(m.get("merged")));
        for (Object x : all) if (x instanceof String && rules.fingerprint.matcher((String) x).matches()) parents.add((String) x);
        versions.log(path, (String) p, data, fp, parents);
        Map<String, Object> r = ok();
        r.put("stamp", Disk.stamp(dest));
        r.put("fp", fp);
        r.put("lost", versions.lostSaves(path, (String) p, data));
        return r;
    }

    private Map<String, Object> remove(Path path, Map<String, Object> m) throws IOException {
        Object p = m.get("path");
        if (!okPath(p)) return no("error", "No such file.");
        Path f = path.resolve((String) p);
        if (m.containsKey("base")) {
            String now = Disk.stamp(f);
            Object base = m.get("base");
            if (now == null ? base != null : !now.equals(base)) return no("conflict", true);
        }
        byte[] cur = Disk.readBytes(f);
        if (m.containsKey("parent") && m.get("parent") != null && (cur == null || !Versions.fingerprint(cur).equals(m.get("parent")))) return no("conflict", true);
        if (cur != null) {
            byte[] tomb = rules.removedMark.getBytes(StandardCharsets.UTF_8);
            versions.log(path, (String) p, tomb, versions.tombFp, List.of(versions.keepUnlogged(path, (String) p, cur)));
        }
        try {
            Files.deleteIfExists(f);
        } catch (IOException ignored) {
            // (said below)
        }
        if (Files.exists(f, LinkOption.NOFOLLOW_LINKS)) return no("error", "The file " + p + " could not be removed.");   // never "gone" while it is still there
        return ok();
    }

    // ----- a story kept in pieces, for the page

    /** Every file of a story kept in pieces (layout 4): data.json and the JSON files in its piece folders, as {path: text}. A syncing service's "x 2.json" is not a story file; unreadable files are skipped. */
    Map<String, String> allPieces(Path story) {
        Map<String, String> out = new LinkedHashMap<>();
        List<String> rels = new ArrayList<>(List.of("data.json"));
        for (String d : rules.pieceDirs) for (String n : Disk.names(story.resolve(d))) if (rules.piecePath.matcher(d + "/" + n).matches()) rels.add(d + "/" + n);
        for (String rel : rels) {
            String t = Disk.readText(story.resolve(rel));
            if (t != null) out.put(rel, t);
        }
        return out;
    }

    /**
     * A story in layout 4 goes to the page as its files and their stamps; the page puts it together. lazy: the text (bodies/)
     * and snapshots (snaps/) aren't sent (their stamps say they are there): the page reads each when it is needed.
     */
    Map<String, Object> piecesForPage(Path story, boolean lazy) {
        Map<String, String> files = allPieces(story);
        Map<String, Object> stamps = new LinkedHashMap<>(), fps = new LinkedHashMap<>(), sent = new LinkedHashMap<>();
        for (Map.Entry<String, String> e : files.entrySet()) {
            stamps.put(e.getKey(), Disk.stamp(story.resolve(e.getKey())));
            fps.put(e.getKey(), Versions.fingerprint(e.getValue()));
            if (!lazy || !(e.getKey().startsWith("bodies/") || e.getKey().startsWith("snaps/"))) sent.put(e.getKey(), e.getValue());
        }
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("__pieces", 4);
        r.put("files", sent);
        r.put("stamps", stamps);
        r.put("fps", fps);
        r.put("lazy", lazy);
        return r;
    }

    // ----- lost saves' cousins: syncing services' conflicted copies

    /** A conflicted copy's path: a copy of a story file, in the story folder or one of its piece folders. Answers the file it is a copy of. */
    String copyOk(Object c) {
        if (!(c instanceof String)) return null;
        String s = (String) c;
        if (s.chars().filter(ch -> ch == '/').count() > 1) return null;
        String d = s.contains("/") ? s.substring(0, s.indexOf('/')) : "", n = s.contains("/") ? s.substring(s.indexOf('/') + 1) : s;
        Matcher m = rules.conflictedCopy.matcher(n);
        if (!m.matches() || (!d.isEmpty() && !rules.pieceDirs.contains(d)) || rules.piecePath.matcher(s).matches()) return null;
        String rel = (d.isEmpty() ? "" : d + "/") + m.group(1) + ".json";
        return rules.piecePath.matcher(rel).matches() ? rel : null;
    }

    /** Conflicted copies a syncing service left next to a story's files: [{path, copy, base}]. */
    List<Map<String, Object>> syncCopies(Path story) {
        List<Map<String, Object>> out = new ArrayList<>();
        List<String> dirs = new ArrayList<>(List.of(""));
        dirs.addAll(rules.pieceDirs);
        for (String d : dirs) {
            Path dd = d.isEmpty() ? story : story.resolve(d);
            String pre = d.isEmpty() ? "" : d + "/";
            for (String n : Disk.names(dd)) {
                Matcher m = rules.conflictedCopy.matcher(n);
                if (!m.matches() || rules.piecePath.matcher(pre + n).matches() || !rules.piecePath.matcher(pre + m.group(1) + ".json").matches() || !Disk.isFile(dd.resolve(n))) continue;
                String rel = pre + m.group(1) + ".json";
                byte[] copy = Disk.readBytes(dd.resolve(n));
                List<String> par = versions.parentsOf(copy == null ? new byte[0] : copy);
                String base = null;
                if (!par.isEmpty()) {
                    base = versions.logged(Versions.versionDir(story, rel)).stream().filter(e -> e.fp().equals(par.get(0))).map(Versions.Logged::name).max(Comparator.naturalOrder()).orElse(null);
                    byte[] cur = Disk.readBytes(story.resolve(rel));
                    if (cur != null && cur.length > 0 && Versions.fingerprint(cur).equals(par.get(0))) base = "@current";   // built on the version in use: that is what it changed
                }
                Map<String, Object> r = new LinkedHashMap<>();
                r.put("path", rel);
                r.put("copy", pre + n);
                r.put("base", base);
                out.add(r);
            }
        }
        return out;
    }

    // ----- who else has the story open

    /** me: {id, name, editing, open, saved} of the window asking; its file .presence/&lt;id&gt;.json is written (or, leave, removed). Answers everyone's files. */
    List<Map<String, Object>> presence(Path story, Object meObj, boolean leave) throws IOException {
        Path pd = story.resolve(rules.presenceFolder);
        long now = System.currentTimeMillis();
        List<Map<String, Object>> out = new ArrayList<>();
        if (Files.isSymbolicLink(pd)) return out;   // a shortcut in place of the presence folder: nothing is written or cleared through it
        Map<String, Object> me = Json.map(meObj);
        String mid = me != null && me.get("id") instanceof String && rules.presenceId.matcher((String) me.get("id")).matches() ? (String) me.get("id") : null;
        if (mid != null && leave) {
            try {
                Files.deleteIfExists(pd.resolve(mid + ".json"));
            } catch (IOException ignored) {
                // (it goes stale by itself)
            }
            return out;
        }
        if (mid != null) {
            List<Object> editing = new ArrayList<>();
            List<Object> ed = Json.list(me.get("editing"));
            if (ed != null) for (Object k : ed) if (k instanceof String && editing.size() < 40) editing.add(cut((String) k, 200));
            Map<String, Object> o = new LinkedHashMap<>();
            o.put("id", mid);
            o.put("name", cut(me.get("name") == null ? "" : String.valueOf(me.get("name")), 80));
            o.put("editing", editing);
            o.put("open", cut(me.get("open") == null ? "" : String.valueOf(me.get("open")), 200));
            o.put("saved", me.get("saved") instanceof String ? cut((String) me.get("saved"), 25) : null);
            o.put("t", now);
            Disk.mkdirs(pd);
            Disk.writeAtomic(pd.resolve(mid + ".json"), Json.file(o));
        }
        for (String n : Disk.names(pd)) {
            if (!n.endsWith(".json")) continue;
            Path f = pd.resolve(n);
            if (Files.isSymbolicLink(f)) continue;
            try {
                if (now - Files.getLastModifiedTime(f).toMillis() > rules.presenceStaleSeconds * 1000) {
                    Files.deleteIfExists(f);
                    continue;
                }
            } catch (NoSuchFileException e) {
                continue;
            }
            Map<String, Object> o = Disk.readObject(f);
            if (o != null && o.get("t") instanceof Number) out.add(o);
        }
        return out;
    }

    private static String cut(String s, int n) { return s.length() > n ? s.substring(0, n) : s; }

    // ----- what AI agents suggested (agent-suggestions/<story folder>/<set>/ beside the stories)

    private Path suggestionsDir(Path story) { return story.getParent().resolve(rules.suggestionsFolder).resolve(story.getFileName().toString()); }

    /** The sets of suggestions for this story: each a folder with a data.json (a whole story, or a story's own small files). Another story's are never listed. */
    List<Map<String, Object>> suggestionSets(Path story) throws IOException {
        Path sd = suggestionsDir(story);
        List<Map<String, Object>> out = new ArrayList<>();
        for (String n : Disk.names(sd)) {
            Path dj = sd.resolve(n).resolve("data.json");
            if (!rules.suggestionSetName.matcher(n).matches() || !Files.isRegularFile(dj)) continue;
            Map<String, Object> d = Disk.readObject(dj), meta = d == null ? null : Json.map(d.get("meta"));
            Map<String, Object> about = Disk.readObject(sd.resolve(n).resolve("about.json"));
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("name", n);
            r.put("title", cut(meta != null && Json.truthy(meta.get("title")) ? String.valueOf(meta.get("title")) : "", 120));
            r.put("about", cut(about != null && Json.truthy(about.get("summary")) ? String.valueOf(about.get("summary")) : "", 2000));
            r.put("at", Files.getLastModifiedTime(dj).toMillis());
            out.add(r);
        }
        return out;
    }

    /** One of this story's sets, as text: data.json (and about.json), and the story's small files if it holds them. Null if this story has no such set. */
    Map<String, Object> suggestionFiles(Path story, Object name) {
        if (!(name instanceof String) || !rules.suggestionSetName.matcher((String) name).matches()) return null;
        Path base = suggestionsDir(story).resolve((String) name);
        if (!Files.isRegularFile(base.resolve("data.json"))) return null;
        List<String> rels = new ArrayList<>(List.of("data.json", "about.json"));
        for (String sub : rules.pieceDirs) for (String n : Disk.names(base.resolve(sub))) if (n.endsWith(".json")) rels.add(sub + "/" + n);
        Map<String, Object> files = new LinkedHashMap<>();
        long total = 0;
        for (String rel : rels) {
            byte[] data = Disk.readBytes(base.resolve(rel));
            if (data == null) continue;
            total += data.length;
            if (total > rules.maxSaveSize) break;
            files.put(rel, new String(data, StandardCharsets.UTF_8));
        }
        return files;
    }

    // ----- backups, the older one-request save, History, pictures

    /**
     * A copy of the story as it is on disk now (data.json and every piece folder) in backups/data-&lt;time&gt;&lt;tag&gt;/, for a story
     * kept in pieces: made here, so no whole story has to travel from the page. A copy that fails part way is taken away.
     */
    boolean snapshotBackup(String folder, String tag) throws IOException {
        Path path = lib.path(folder);
        if (!Long.valueOf(4).equals(lib.layoutOf(path))) return false;
        Path bdir = path.resolve("backups");
        String base = "data-" + Disk.timeName() + tag;
        Path dest = Disk.freePath(bdir.resolve(base), n -> bdir.resolve(base + "-" + n));
        Disk.mkdirs(dest);
        try {
            Files.copy(path.resolve("data.json"), dest.resolve("data.json"), StandardCopyOption.COPY_ATTRIBUTES);
            for (String sub : rules.pieceDirs) if (Files.isDirectory(path.resolve(sub), LinkOption.NOFOLLOW_LINKS)) Disk.copyTree(path.resolve(sub), dest.resolve(sub));
        } catch (IOException e) {
            Disk.deleteTree(dest);   // a half copy is never left for Restore to offer
            return false;
        }
        Disk.keepNewest(bdir, rules.backupsKept, x -> x.startsWith("data-2") && Files.isDirectory(bdir.resolve(x)));   // the newest 60 folder copies (whole-story files are trimmed on their own)
        return true;
    }

    /**
     * The older one-request save: the pieces the page sends (layout 4), each checked against the stamp the page read it with.
     * If someone else changed or removed one since, nothing is written and the current files go back to be merged (409).
     * Answers [status, answer].
     */
    Object[] save(String folder, String text) throws IOException {
        if (text.getBytes(StandardCharsets.UTF_8).length > rules.maxSaveSize) return new Object[] {413, Map.of("error", "The story is larger than 60 MB, which looks wrong.")};
        Object[] bad = {400, Map.of("error", "That is not a story file.")};
        Map<String, Object> m = Json.object(text);
        if (m == null || !m.containsKey("files")) return bad;
        Map<String, Object> files = Json.map(m.get("files"));
        List<Object> removed = m.get("removed") == null || Boolean.FALSE.equals(m.get("removed")) ? List.of() : Json.list(m.get("removed"));
        Map<String, Object> bases = m.get("bases") == null ? Map.of() : Json.map(m.get("bases"));
        Object backup = m.get("backup");
        if (files == null || removed == null || bases == null || !(backup == null || backup instanceof String)) return bad;
        for (String p : files.keySet()) if (!okPath(p)) return bad;
        for (Object p : removed) if (!okPath(p)) return bad;
        for (Map.Entry<String, Object> e : files.entrySet()) {
            if (!(e.getValue() instanceof String)) return bad;
            Map<String, Object> j = Json.object((String) e.getValue());
            if (j == null || ((String) e.getValue()).getBytes(StandardCharsets.UTF_8).length > rules.maxFileSize) return bad;
            if (e.getKey().equals("data.json") && !(j.get("version") instanceof Long && (Long) j.get("version") >= 3)) return bad;
        }
        Path path = lib.path(folder);
        List<String> touched = new ArrayList<>(files.keySet());
        for (Object p : removed) touched.add((String) p);
        if (!Json.truthy(m.get("fresh"))) {
            Map<String, Object> conflicts = new LinkedHashMap<>();
            for (String p : touched) {
                String now = Disk.stamp(path.resolve(p));
                Object base = bases.get(p);
                if (now == null ? base != null : !now.equals(base)) {
                    Map<String, Object> c = new LinkedHashMap<>();
                    c.put("text", Disk.readText(path.resolve(p)));
                    c.put("stamp", now);
                    conflicts.put(p, c);
                }
            }
            if (!conflicts.isEmpty()) {
                Map<String, Object> r = new LinkedHashMap<>();
                r.put("ok", false);
                r.put("error", "Someone else changed this story.");
                r.put("conflicts", conflicts);
                return new Object[] {409, r};
            }
        }
        Path bdir = path.resolve("backups");
        if (Json.truthy(m.get("migrate"))) {
            String whole = lib.wholeText(path);
            if (whole != null) putBackup(bdir, whole, "-before-split");   // the story as it was, whole, whatever older layout it was in
        }
        if (backup != null) putBackup(bdir, (String) backup, "");
        Disk.keepNewest(bdir, rules.backupsKept, n -> n.startsWith("data-2") && n.endsWith(".json"));   // the newest 60 whole-story files (folder copies are trimmed on their own)
        if (Json.truthy(m.get("fresh"))) lib.clearOldPieces(path);
        List<String> order = new ArrayList<>();
        for (String p : files.keySet()) if (!p.equals("data.json")) order.add(p);
        if (files.containsKey("data.json")) order.add("data.json");   // data.json last
        for (String p : order) {
            Path dest = path.resolve(p);
            Disk.mkdirs(dest.getParent());
            if (!Json.truthy(m.get("fresh"))) versions.keepPlain(path, p);
            Disk.writeAtomic(dest, (String) files.get(p));
        }
        for (Object p : removed) {
            versions.keepPlain(path, (String) p);
            try {
                Files.deleteIfExists(path.resolve((String) p));
            } catch (IOException ignored) {
                // (as the other versions: what can't go stays)
            }
        }
        lib.applyCard(folder, m.get("card"));
        Library.dropOldCopies(path);
        Map<String, Object> stamps = new LinkedHashMap<>();
        for (String p : touched) stamps.put(p, Disk.stamp(path.resolve(p)));
        Map<String, Object> r = ok();
        r.put("time", Disk.clock());
        r.put("stamps", stamps);
        return new Object[] {200, r};
    }

    private static void putBackup(Path bdir, String text, String tag) throws IOException {
        Disk.mkdirs(bdir);
        String base = "data-" + Disk.timeName() + tag;
        Disk.writeNew(Disk.freePath(bdir.resolve(base + ".json"), n -> bdir.resolve(base + "-" + n + ".json")), text.getBytes(StandardCharsets.UTF_8));
    }

    /** History: the kept versions of these files, newest first: [{path, name, by, at, fp}] (a removal isn't listed). */
    List<Map<String, Object>> versionList(String folder, Object paths) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Object p : Json.list(paths) == null ? List.of() : Json.list(paths)) {
            if (!okPath(p)) continue;
            Path vdir = Versions.versionDir(lib.path(folder), (String) p);
            for (String n : Disk.names(vdir)) {
                if (!rules.versionName.matcher(n).matches()) continue;
                Map<String, Object> o = Disk.readObject(vdir.resolve(n));
                if (o == null) o = Map.of();
                Matcher lm = rules.loggedVersion.matcher(n);
                boolean logged = lm.matches();
                if (logged && lm.group(2).equals(versions.tombFp)) continue;
                Map<String, Object> v = new LinkedHashMap<>();
                v.put("path", p);
                v.put("name", n);
                v.put("by", Json.truthy(o.get("_by")) ? String.valueOf(o.get("_by")) : "");
                v.put("at", Json.truthy(o.get("_at")) ? String.valueOf(o.get("_at")) : "");
                v.put("fp", logged ? lm.group(2) : null);
                out.add(v);
            }
        }
        out.sort(Comparator.comparing((Map<String, Object> v) -> (String) v.get("at")).thenComparing(v -> (String) v.get("name")).reversed());
        return out;
    }

    /** One kept version's text, or null (not one of this file's, or not UTF-8 text). */
    String version(String folder, Object p, Object name) {
        if (!okPath(p) || !(name instanceof String) || !rules.versionName.matcher((String) name).matches()) return null;
        return Disk.readText(Versions.versionDir(lib.path(folder), (String) p).resolve((String) name));
    }

    /** A picture added to the story (png, jpg, gif, webp), saved in its images/ folder under a new name; answers the name, or null. */
    String addImage(String folder, Object extObj, Object b64Obj) throws IOException {
        String ext = String.valueOf(extObj).toLowerCase();
        if (ext.equals("jpeg")) ext = "jpg";
        String b64 = b64Obj instanceof String ? (String) b64Obj : "";
        if (!List.of("png", "jpg", "gif", "webp").contains(ext) || b64.length() > 14_000_000) return null;
        byte[] raw;
        try {
            raw = Base64.getDecoder().decode(b64);
        } catch (IllegalArgumentException e) {
            return null;
        }
        Path imgs = lib.path(folder).resolve("images");
        Disk.mkdirs(imgs);
        String name = "img-" + System.currentTimeMillis() + "-" + hex(2) + "." + ext;
        Disk.writeNew(imgs.resolve(name), raw);
        return name;
    }
}
