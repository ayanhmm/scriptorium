package scriptorium.util;

import java.util.LinkedHashMap;
import java.util.Map;

/** The shape of the answers to the page's small requests. */
public final class Replies {
    private Replies() {}

    /** {ok: true}, for more to be added. */
    public static Map<String, Object> ok() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("ok", true);
        return m;
    }

    /** {ok: false, key: v}. */
    public static Map<String, Object> no(String key, Object v) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("ok", false);
        m.put(key, v);
        return m;
    }
}
