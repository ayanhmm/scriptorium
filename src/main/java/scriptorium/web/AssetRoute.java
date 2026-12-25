package scriptorium.web;

import scriptorium.http.Http;
import scriptorium.http.Route;
import scriptorium.website.api.Website;

import java.io.IOException;
import java.util.Arrays;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** The front page's pictures and clips. */
final class AssetRoute implements Route {
    private static final Pattern RANGE = Pattern.compile("bytes=(\\d*)-(\\d*)");
    private static final Pattern ASSET = Pattern.compile("/(img|video)/([A-Za-z0-9][A-Za-z0-9._-]{0,80})");

    private final Website website;

    AssetRoute(Website website) { this.website = website; }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        Matcher m = ASSET.matcher(h.path);
        if (!m.matches()) return false;
        Website.Asset asset = website.asset(m.group(1), m.group(2));
        if (asset == null) return false;
        byte[] all = asset.bytes();
        String type = asset.type();
        Matcher r = RANGE.matcher(String.valueOf(h.header("Range")));
        String part = h.header("If-Range");   // a part only of the file the browser already has: after an update it gets the whole new one
        if (r.matches() && (part == null || part.equals(Http.tagOf(all))) && (!r.group(1).isEmpty() || !r.group(2).isEmpty())) {
            if (r.group(1).length() > 18 || r.group(2).length() > 18) {   // too big for a number: nothing of the file can be meant
                h.send(416, new byte[0], type, Map.of("Content-Range", "bytes */" + all.length, "Accept-Ranges", "bytes"));
                return true;
            }   // part of a clip, as Safari asks for one (review 2026-12-09 #26)
            long first, last;
            if (r.group(1).isEmpty()) { first = Math.max(0, all.length - Long.parseLong(r.group(2))); last = all.length - 1; }
            else { first = Long.parseLong(r.group(1)); last = r.group(2).isEmpty() ? all.length - 1 : Math.min(Long.parseLong(r.group(2)), all.length - 1); }
            if (first > last || first >= all.length) {
                h.send(416, new byte[0], type, Map.of("Content-Range", "bytes */" + all.length, "Accept-Ranges", "bytes"));
                return true;
            }
            h.sendTagged(206, Arrays.copyOfRange(all, (int) first, (int) last + 1), Http.tagOf(all), type, "public, max-age=3600", Map.of("Accept-Ranges", "bytes", "Content-Range", "bytes " + first + "-" + last + "/" + all.length));
            return true;
        }
        h.sendTagged(200, all, null, type, "public, max-age=3600", Map.of("Accept-Ranges", "bytes"));
        return true;
    }
}
