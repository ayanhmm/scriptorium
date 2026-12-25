package scriptorium.website.service;

import scriptorium.util.Json;

import java.util.List;
import java.util.Map;

/** /config.js: the settings the pages use (window.SCRIPTORIUM_CONFIG), from addresses.json (built-in, then an older settings.txt, then the owner's copy in .settings/configs/). */
final class ConfigScript {
    private ConfigScript() {}

    /** Every "<" is escaped, so nothing in a setting can close a script. */
    static String of(List<String> keys, Map<String, String> settings) {
        StringBuilder b = new StringBuilder("/* Written by the server from the settings when it starts: user-data/.settings/configs/addresses.json (or an older settings.txt). Change it there, then restart. */\nwindow.SCRIPTORIUM_CONFIG = {\n");
        for (String k : keys) b.append("  ").append(k).append(": ").append(Json.write(settings.getOrDefault(k, ""))).append(",\n");
        b.append("  // the feedback form's address, only if it is a plain https link ('' when none is set): the one check every page uses\n");
        b.append("  feedback: function () { var u = this.feedbackUrl; return typeof u === 'string' && /^https:\\/\\/[^\\s\"'\\u003c>]+$/.test(u) ? u : ''; }\n};\n");
        return b.toString();
    }
}
