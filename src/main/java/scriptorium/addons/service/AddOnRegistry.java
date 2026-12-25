package scriptorium.addons.service;

import scriptorium.addons.api.AddOnPage;
import scriptorium.addons.api.AddOnRoutes;
import scriptorium.addons.api.AddOnView;
import scriptorium.addons.plugin.AddOnHost;
import scriptorium.flags.api.Flags;
import scriptorium.http.Http;
import scriptorium.store.dao.app.AddOnFolderDao;
import scriptorium.util.Json;

import java.io.IOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Add-ons (2026-12-09, the owner, as in Pixel Studios): bigger features not every owner needs live in folders of their own,
 * directly in {@code user-additional-features/<folder>}. A folder there is used; one that isn't leaves the app
 * without that feature, and its places say "… cannot connect. Contact the app administrator to get it." Read once at
 * start: add or remove a folder, then restart (./run.sh builds its server part). One turned off (Site Settings ▸ Feature
 * flags) is left out in the same way, at once.
 *
 * <p>A folder has {@code addon.json}: {@code {id, name, what, view?: {key, name?, icon?, tint?, data?}, page?: {js?: [paths], css?: [paths], html?: [paths]}, server?: "<class>"}}.
 * Everything of an add-on is in its folder, including the code that puts it into the app. A page is one script, so an
 * add-on's page parts go into it where the page marks their place ({@code <!--#addon <id> js|css|html-->} in
 * static/page/page.html); the core asks {@code ADDONS.<id>} before it uses one.
 */
public final class AddOnRegistry implements AddOnRoutes, AddOnPage {
    private static final Pattern MARK = Pattern.compile("<!--#addon ([a-z][a-z0-9-]{0,40}) (js|css|html)-->\n?");

    private final Map<String, InstalledAddOn> installed = new LinkedHashMap<>();
    private final List<String> notes = new ArrayList<>();
    private final Flags flags;
    /** (item 30) The add-on running on its own, or "" for the whole app. */
    private String alone = "";

    /** Reads every add-on in the folder. */
    public AddOnRegistry(AddOnFolderDao folders, Flags flags) {
        this.flags = flags;
        new AddOnLoader(folders, installed, notes).loadAll();
    }

    /**
     * (item 30, an add-on's start.sh) Only this add-on's view, and the add-ons that bring no view of their own (the chart,
     * storylines, pictures, AI agents), are used from now on; the other views' add-ons are left out as if their folders
     * were not here. Answers its view's key, or null when no add-on with that id and a view of its own is installed
     * (then nothing changes). Called before {@link #start}.
     */
    public String only(String id) {
        InstalledAddOn a = id == null ? null : installed.get(id);
        if (a == null || a.view() == null) return null;
        alone = id;
        return a.view().key();
    }

    /** Whether an installed add-on is used here: always, unless another add-on's view runs on its own. */
    private boolean used(InstalledAddOn a) { return alone.isEmpty() || a.id().equals(alone) || a.view() == null; }

    @Override
    public String aloneView() {
        InstalledAddOn a = alone.isEmpty() ? null : installed.get(alone);
        return a == null ? null : a.view().key();
    }

    @Override
    public String alone() { return alone.isEmpty() ? null : alone; }

    /**
     * Each add-on's server part starts before the page is put together: one that fails is left out, never the whole app
     * (review 2026-12-09 #18).
     */
    public void start(AddOnHost host) {
        for (InstalledAddOn a : new ArrayList<>(installed.values())) {
            if (a.server() == null || !used(a)) continue;
            try {
                a.server().start(host);
            } catch (RuntimeException | LinkageError e) {
                installed.remove(a.id());
                notes.add(a.dir().getFileName() + ": left out (its server part failed to start: " + e.getClass().getSimpleName() + ")");
            }
        }
    }

    /** What was left out, and why. */
    public List<String> notes() { return List.copyOf(notes); }

    /** The ids of all that are installed, on or off. */
    public Set<String> installed() { return java.util.Collections.unmodifiableSet(installed.keySet()); }

    /** The folder of an installed add-on, or null. */
    public Path folder(String id) {
        InstalledAddOn a = installed.get(id);
        return a == null ? null : a.dir();
    }

    @Override
    public boolean route(Http h, String body) throws IOException {
        for (InstalledAddOn a : installed.values()) if (a.server() != null && used(a) && flags.on(a.id()) && a.server().route(h, body)) return true;
        return false;
    }

    @Override
    public Map<String, Object> call(Path story, String op, Map<String, Object> m) throws IOException {
        for (InstalledAddOn a : installed.values()) {
            Map<String, Object> r = a.server() == null || !used(a) || !flags.on(a.id()) ? null : a.server().call(story, op, m);
            if (r != null) return r;
        }
        return null;
    }

    @Override
    public Set<String> ids() {
        Set<String> on = new java.util.LinkedHashSet<>();
        for (InstalledAddOn a : installed.values()) if (used(a) && flags.on(a.id())) on.add(a.id());
        return on;
    }

    @Override
    public List<String> off() { return flags.off(); }

    @Override
    public List<AddOnView> views() {
        List<AddOnView> all = new ArrayList<>();
        for (InstalledAddOn a : installed.values()) if (a.view() != null && used(a) && flags.on(a.id())) all.add(a.view());
        return all;
    }

    @Override
    public String intoPage(String page, String view) {
        Set<String> ids = new java.util.LinkedHashSet<>();
        for (String id : ids()) {
            AddOnView of = installed.get(id).view();
            if (view == null || of == null || of.key().equals(view)) ids.add(id);
        }
        Matcher m = MARK.matcher(page);
        StringBuilder out = new StringBuilder();
        while (m.find()) {
            InstalledAddOn a = ids.contains(m.group(1)) ? installed.get(m.group(1)) : null;
            StringBuilder parts = new StringBuilder();
            if (a != null) {
                for (String t : a.page().getOrDefault(m.group(2), List.of())) parts.append(t);   // (read and checked when it was loaded)
            }
            m.appendReplacement(out, Matcher.quoteReplacement(parts.toString()));
        }
        m.appendTail(out);
        Map<String, Object> on = new LinkedHashMap<>();
        for (String id : ids) on.put(id, true);
        return out.toString().replace("__ADDONS__", Json.write(on));
    }
}
