package scriptorium;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Add-ons (2026-12-09, the owner, as in Pixel Studios): bigger features not every owner needs live in folders of their own,
 * directly in {@code web-java/user-additional-features/<folder>}. A folder there is used; one that isn't leaves the app
 * without that feature, and its places say "… cannot connect. Contact the app administrator to get it." Read once at
 * start: add or remove a folder, then restart (./run.sh builds its server part).
 *
 * <p>A folder has {@code addon.json}: {@code {id, name, what, page?: {js?: [paths], css?: [paths], html?: [paths]}, server?: "<class>"}}.
 * Everything of an add-on is in its folder, including the code that puts it into the app. The page is one script, so an
 * add-on's page parts go into it where the page marks their place ({@code <!--#addon <id> js|css|html-->} in
 * static/page/page.html); the core asks {@code ADDONS.<id>} before it uses one. Its {@code server/*.java} is built with the
 * app, in this package; the class named {@code server} implements {@link Server}.
 */
public final class AddOns {
    /** An add-on's server part. */
    public interface Server {
        /** Started once, with the app (its library and store). */
        default void start(App app) {}
        /** Answers one of its own addresses (GET or POST), or false when the request isn't one of them. */
        default boolean route(Http h, String body) throws IOException { return false; }
        /** Answers one of its own save-time requests (/api/call ops), or null when the op isn't one of them. */
        default Map<String, Object> call(Path story, String op, Map<String, Object> m) throws IOException { return null; }
    }

    /** One installed add-on; page: for each kind (js, css, html), the text of each of its parts, read and checked when it was loaded. */
    public record AddOn(String id, String name, String what, Path dir, Map<String, List<String>> page, Server server) {}

    private static final Pattern ID = Pattern.compile("[a-z][a-z0-9-]{0,40}");
    private static final Pattern PART = Pattern.compile("[A-Za-z0-9][A-Za-z0-9._/-]{0,120}");
    static final Pattern MARK = Pattern.compile("<!--#addon ([a-z][a-z0-9-]{0,40}) (js|css|html)-->\n?");

    final Map<String, AddOn> installed = new LinkedHashMap<>();
    final List<String> notes = new ArrayList<>();

    AddOns(Path dir) {
        for (String n : Disk.names(dir)) {
            Path f = dir.resolve(n);
            if (!Files.isDirectory(f, LinkOption.NOFOLLOW_LINKS) || !Disk.isFile(f.resolve("addon.json"))) continue;   // (only folders directly in user-additional-features/ count)
            Map<String, Object> j = Disk.readObject(f.resolve("addon.json"));
            String id = j == null ? null : Json.str(j.get("id"));
            if (id == null || !ID.matcher(id).matches() || installed.containsKey(id)) {
                notes.add(n + "/addon.json ignored (it needs an id of lowercase letters, digits and dashes, used once)");
                continue;
            }
            boolean whole = true;   // review 2026-12-09 #2: an add-on with a part or its server missing is left out (its places then say "cannot connect"), never half installed
            Map<String, List<String>> page = new LinkedHashMap<>();
            Map<String, Object> pg = Json.map(j.get("page"));
            for (String kind : List.of("js", "css", "html")) {
                List<String> parts = new ArrayList<>();
                java.util.Set<String> seen = new java.util.HashSet<>();
                for (Object o : Json.listOrEmpty(pg == null ? null : pg.get(kind))) {
                    if (!(o instanceof String && PART.matcher((String) o).matches() && !((String) o).contains("..") && Disk.isFile(f.resolve((String) o)))) {
                        notes.add(n + ": the page part " + o + " is not a file in its folder");
                        whole = false;
                        continue;
                    }
                    if (!seen.add((String) o)) {   // (review 2026-12-09 #19: a part named twice would run twice)
                        notes.add(n + ": the page part " + o + " is listed twice; it goes in once");
                        continue;
                    }
                    String t = Disk.readText(f.resolve((String) o)), why = t == null ? "it is not UTF-8 text" : partProblem(kind, t);
                    if (why != null) {   // (review 2026-12-09 #18, #20: checked here, so a bad part leaves its add-on out instead of stopping the app)
                        notes.add(n + ": the page part " + o + " can't go into the page (" + why + ")");
                        whole = false;
                        continue;
                    }
                    parts.add(t.endsWith("\n") ? t : t + "\n");
                }
                page.put(kind, parts);
            }
            Server server = null;
            String cls = Json.str(j.get("server"));
            if (cls != null) {
                try {
                    server = (Server) Class.forName(cls).getDeclaredConstructor().newInstance();
                } catch (ReflectiveOperationException | ClassCastException | LinkageError e) {
                    notes.add(n + ": its server part " + cls + " could not be loaded (" + e.getClass().getSimpleName() + "); run ./run.sh to build it");
                    whole = false;
                }
            }
            if (!whole) {
                notes.add(n + ": left out until it is complete (its places say it cannot connect)");
                continue;
            }
            String name = Json.str(j.get("name")), what = Json.str(j.get("what"));
            installed.put(id, new AddOn(id, name == null ? id : name, what == null ? "" : what, f, page, server));
        }
    }

    boolean has(String id) { return installed.containsKey(id); }

    /** What would break the page if this part went into it, or null. A script goes inside the page's one script, styles inside its one style. */
    static String partProblem(String kind, String t) {
        String low = t.toLowerCase();
        if (kind.equals("js") && low.contains("</script")) return "a script part may not hold </script";
        if (kind.equals("js") && low.contains("<!--")) return "a script part may not hold <!-- (the page's script would not end where it should)";
        if (kind.equals("css") && low.contains("</style")) return "a style part may not hold </style";
        if (kind.equals("css")) {
            String css = t.replaceAll("/\\*[\\s\\S]*?\\*/", "");
            if (css.chars().filter(c -> c == '{').count() != css.chars().filter(c -> c == '}').count()) return "its braces don't balance, which would break every style after it";
        }
        return null;
    }

    /** An add-on whose server part failed to start is left out (review 2026-12-09 #18), with a note. */
    void drop(String id, String why) {
        AddOn a = installed.remove(id);
        if (a != null) notes.add(a.dir().getFileName() + ": left out (" + why + ")");
    }

    /**
     * The page with each add-on's parts in their places (an add-on not installed leaves its places empty), and what the
     * page needs to know: ADDONS = {id: true} for each installed one.
     */
    String intoPage(String page) throws IOException {
        Matcher m = MARK.matcher(page);
        StringBuilder out = new StringBuilder();
        while (m.find()) {
            AddOn a = installed.get(m.group(1));
            StringBuilder parts = new StringBuilder();
            if (a != null) {
                for (String t : a.page().getOrDefault(m.group(2), List.of())) parts.append(t);   // (read and checked when it was loaded)
            }
            m.appendReplacement(out, Matcher.quoteReplacement(parts.toString()));
        }
        m.appendTail(out);
        Map<String, Object> on = new LinkedHashMap<>();
        for (String id : installed.keySet()) on.put(id, true);
        return out.toString().replace("__ADDONS__", Json.write(on));
    }

    /** What the stories screen and the pages get to know: each installed add-on's id and name. */
    List<Map<String, Object>> list() {
        List<Map<String, Object>> out = new ArrayList<>();
        for (AddOn a : installed.values()) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", a.id());
            m.put("name", a.name());
            m.put("what", a.what());
            out.add(m);
        }
        return out;
    }
}
