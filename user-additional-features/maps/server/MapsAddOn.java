package scriptorium.addon.maps;

import scriptorium.addons.plugin.AddOnHost;
import scriptorium.addons.plugin.AddOnServer;
import scriptorium.http.Http;

import java.io.IOException;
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
public final class MapsAddOn implements AddOnServer {
    private SymbolPackDao packs;

    @Override
    public void start(AddOnHost app) { this.packs = new SymbolPackDao(app.addOnFolder("maps")); }

    @Override
    public boolean route(Http h, String body) throws IOException {
        if (!h.method.equals("GET") || !h.path.equals("/api/maps/symbols")) return false;
        List<Map<String, Object>> found = new ArrayList<>();
        List<String> skipped = new ArrayList<>();
        for (String n : packs.names()) {
            String text = packs.read(n);
            if (text == null) {
                skipped.add(n);
                continue;
            }
            Map<String, Object> p = new LinkedHashMap<>();
            p.put("file", n);
            p.put("text", text);
            found.add(p);
        }
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("packs", found);
        r.put("skipped", skipped);
        h.json(200, r);
        return true;
    }
}
