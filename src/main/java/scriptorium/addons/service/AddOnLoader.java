package scriptorium.addons.service;

import scriptorium.addons.api.AddOnView;
import scriptorium.addons.plugin.AddOnServer;
import scriptorium.store.dao.app.AddOnFolderDao;
import scriptorium.util.Computer;
import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Reads the add-on folders. Review 2026-12-09 #2: an add-on with a part or its server missing is left out (its places then
 * say "cannot connect"), never half installed.
 */
final class AddOnLoader {
    private static final Pattern ID = Pattern.compile("[a-z][a-z0-9-]{0,40}");
    private static final Pattern PART = Pattern.compile("[A-Za-z0-9][A-Za-z0-9._/-]{0,120}");

    private final AddOnFolderDao folders;
    private final Map<String, InstalledAddOn> installed;
    private final List<String> notes;

    AddOnLoader(AddOnFolderDao folders, Map<String, InstalledAddOn> installed, List<String> notes) {
        this.folders = folders;
        this.installed = installed;
        this.notes = notes;
    }

    void loadAll() {
        for (String n : folders.withManifest()) load(n);
    }

    private void load(String n) {
        Map<String, Object> j = folders.manifest(n);
        String id = j == null ? null : Json.str(j.get("id"));
        if (id == null || !ID.matcher(id).matches() || installed.containsKey(id)) {
            notes.add(n + "/addon.json ignored (it needs an id of lowercase letters, digits and dashes, used once)");
            return;
        }
        boolean whole = true;
        Map<String, List<String>> page = new LinkedHashMap<>();
        Map<String, Object> pg = Json.map(j.get("page"));
        for (String kind : List.of("js", "css", "html")) {
            List<String> parts = new ArrayList<>();
            whole &= parts(n, kind, Json.listOrEmpty(pg == null ? null : pg.get(kind)), parts);
            page.put(kind, parts);
        }
        AddOnServer server = null;
        String cls = Json.str(j.get("server"));
        if (cls != null) {
            try {
                server = (AddOnServer) Class.forName(cls).getDeclaredConstructor().newInstance();
            } catch (ReflectiveOperationException | ClassCastException | LinkageError e) {
                notes.add(n + ": its server part " + cls + " could not be loaded (" + e.getClass().getSimpleName() + "); run " + Computer.RUN + " to build it");
                whole = false;
            }
        }
        if (!whole) {
            notes.add(n + ": left out until it is complete (its places say it cannot connect)");
            return;
        }
        String name = Json.str(j.get("name")), what = Json.str(j.get("what"));
        installed.put(id, new InstalledAddOn(id, name == null ? id : name, what == null ? "" : what, folders.folder(n), view(id, Json.map(j.get("view"))), page, server));
    }

    /** The view it is about ("view" in addon.json: {key, and for one the core has no name for: name, icon, tint, data}), or null. */
    private static AddOnView view(String id, Map<String, Object> said) {
        String key = said == null ? null : Json.str(said.get("key"));
        return key == null || !ID.matcher(key).matches() ? null : new AddOnView(key, id, said);
    }

    /** Reads the listed parts of one kind into {@code into}. False when one can't be used. */
    private boolean parts(String n, String kind, List<Object> listed, List<String> into) {
        boolean whole = true;
        Set<String> seen = new HashSet<>();
        for (Object o : listed) {
            if (!(o instanceof String && PART.matcher((String) o).matches() && !((String) o).contains("..") && folders.isPart(n, (String) o))) {
                notes.add(n + ": the page part " + o + " is not a file in its folder");
                whole = false;
                continue;
            }
            if (!seen.add((String) o)) {   // (review 2026-12-09 #19: a part named twice would run twice)
                notes.add(n + ": the page part " + o + " is listed twice; it goes in once");
                continue;
            }
            String t = folders.part(n, (String) o), why = t == null ? "it is not UTF-8 text" : PagePartCheck.problem(kind, t);
            if (why != null) {   // (review 2026-12-09 #18, #20: checked here, so a bad part leaves its add-on out instead of stopping the app)
                notes.add(n + ": the page part " + o + " can't go into the page (" + why + ")");
                whole = false;
                continue;
            }
            into.add(t.endsWith("\n") ? t : t + "\n");
        }
        return whole;
    }
}
