package scriptorium.flags.service;

import scriptorium.flags.api.Flags;
import scriptorium.http.Reply;
import scriptorium.store.dao.app.FlagsDao;
import scriptorium.util.Json;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

/** The person's switches on top of what the settings file allows. */
public final class FlagsService implements Flags {
    private final FlagsDao dao;
    private final Map<String, Object> known;
    private final List<String> builtIns;
    private volatile Set<String> turnedOff;
    private Set<String> installed = Set.of();

    public FlagsService(FlagsDao dao) {
        this.dao = dao;
        Map<String, Object> file = dao.allowed(), addOns = file == null ? null : Json.map(file.get("addons"));
        this.known = addOns == null ? Map.of() : addOns;
        Map<String, Object> own = file == null ? null : Json.map(file.get("builtin"));
        List<String> allowedHere = new ArrayList<>();
        if (own != null) own.forEach((id, about) -> { Map<String, Object> m = Json.map(about); if (m != null && Boolean.TRUE.equals(m.get("allowed"))) allowedHere.add(id); });
        this.builtIns = List.copyOf(allowedHere);
        this.turnedOff = Set.copyOf(dao.turnedOff());
    }

    /** Told once, when the add-ons are loaded. */
    public void installed(Collection<String> ids) { installed = new LinkedHashSet<>(ids); }

    @Override
    public boolean on(String addOn) { return allowed(addOn) && !turnedOff.contains(addOn); }

    @Override
    public List<String> off() { return installed.stream().filter(id -> !on(id)).toList(); }

    @Override
    public List<String> builtIns() { return builtIns; }

    @Override
    public Map<String, Object> list() {
        Set<String> ids = new LinkedHashSet<>(known.keySet());
        ids.addAll(installed);   // (one the file does not know is listed too)
        List<Object> rows = new ArrayList<>();
        for (String id : ids) {
            Map<String, Object> says = says(id), row = new LinkedHashMap<>();
            row.put("id", id);
            row.put("name", says.get("name") instanceof String s ? s : id);
            row.put("what", says.get("what") instanceof String s ? s : "An add-on in user-additional-features.");
            row.put("present", installed.contains(id));
            row.put("locked", !allowed(id));
            row.put("on", installed.contains(id) && on(id));
            rows.add(row);
        }
        return Map.of("addons", rows);
    }

    @Override
    public synchronized Reply change(Map<String, Object> request) {
        Object id = request == null ? null : request.get("id"), on = request == null ? null : request.get("on");
        if (!(id instanceof String name) || !(on instanceof Boolean want)) return Reply.error(400, "Say which part, and on or off.");
        if (!installed.contains(name)) return Reply.error(404, "That part is not installed here.");
        if (!allowed(name)) return Reply.error(403, "That part is off for good on this copy.");
        Set<String> now = new TreeSet<>(turnedOff);
        if (want) now.remove(name); else now.add(name);
        try {
            dao.keep(now);
        } catch (IOException e) {
            return Reply.error(500, "That could not be kept: " + e.getMessage());
        }
        turnedOff = Set.copyOf(now);
        return Reply.ok(list());
    }

    private Map<String, Object> says(String id) {
        Map<String, Object> m = Json.map(known.get(id));
        return m == null ? Map.of() : m;
    }

    private boolean allowed(String id) { return !Boolean.FALSE.equals(says(id).get("allowed")); }
}
