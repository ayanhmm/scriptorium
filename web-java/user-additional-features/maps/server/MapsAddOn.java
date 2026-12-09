package scriptorium;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The maps add-on's server part (built with the app by run.sh): the map symbol packs. Each pack is one .json file in the
 * add-on's own user-map-symbols/ folder, read fresh each time the map desk asks (drop a pack in, open the desk again: no
 * restart), as Pixel Studios' drawing desk reads its ready-made shapes. GET /api/maps/symbols answers {packs: [{file, text}],
 * skipped: [names]}: each pack's text as it is (the page reads it and keeps only plain shapes from it, checked part by part),
 * a file that is a shortcut, too large or not a .json file left out and named.
 */
public final class MapsAddOn implements AddOns.Server {
    private static final long MAX_PACK = 4_000_000;   // one pack's size, in bytes
    private App app;
    private Path dir;

    @Override
    public void start(App app) {
        this.app = app;
        AddOns.AddOn me = app.addOns.installed.get("maps");
        this.dir = me == null ? null : me.dir().resolve("user-map-symbols");
    }

    @Override
    public boolean route(Http h, String body) throws IOException {
        if (!h.method.equals("GET") || !h.path.equals("/api/maps/symbols")) return false;
        List<Map<String, Object>> packs = new ArrayList<>();
        List<String> skipped = new ArrayList<>();
        if (dir != null && !Files.isSymbolicLink(dir)) {
            for (String n : Disk.names(dir)) {
                if (n.startsWith(".")) continue;
                Path f = dir.resolve(n);
                if (!n.endsWith(".json") || !Disk.isFile(f) || Files.size(f) > MAX_PACK) {   // (Disk.isFile never follows a shortcut)
                    skipped.add(n);
                    continue;
                }
                String text = Disk.readText(f);
                if (text == null) {
                    skipped.add(n);
                    continue;
                }
                Map<String, Object> p = new LinkedHashMap<>();
                p.put("file", n);
                p.put("text", text);
                packs.add(p);
            }
        }
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("packs", packs);
        r.put("skipped", skipped);
        h.json(200, r);
        return true;
    }
}
