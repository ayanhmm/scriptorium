package scriptorium.guide.service;

import scriptorium.guide.api.Guide;
import scriptorium.store.dao.app.GuideFilesDao;
import scriptorium.util.Computer;

import java.io.IOException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * The guide's parts, read from docs/guide/ each time (an edit shows on the next load). A name is only ever letters, digits,
 * "-", "_" and inner dots: no folder, no "..", nothing hidden. The folder's README.md is its table of contents on GitHub, not a part.
 */
public final class GuideService implements Guide {
    private static final Pattern NAME = Pattern.compile("[A-Za-z0-9][A-Za-z0-9_-]*(\\.[A-Za-z0-9_-]+)*");
    private static final Map<String, String> PICTURES = Map.of("png", "image/png", "jpg", "image/jpeg", "jpeg", "image/jpeg", "webp", "image/webp", "gif", "image/gif");   // (no SVG: it can hold a script)
    private final GuideFilesDao files;

    public GuideService(GuideFilesDao files) { this.files = files; }

    /** A name the guide may read: no folder, no "..", no hidden file, not too long. */
    public static boolean safeName(String name) { return name != null && name.length() <= 120 && NAME.matcher(name).matches(); }

    @Override
    public List<Map<String, Object>> parts() throws IOException {
        List<Map<String, Object>> out = new ArrayList<>();
        for (String file : files.mdNames()) {
            String name = file.substring(0, file.length() - 3);
            if (name.equals("README") || !safeName(name)) continue;
            String text = files.text(file);
            if (text == null) continue;
            text = Computer.words(text.replace("\r\n", "\n"));
            Map<String, Object> p = new LinkedHashMap<>();
            p.put("name", name);
            p.put("title", title(text, name));
            p.put("text", text);
            out.add(p);
        }
        return out;
    }

    /** Its first "# " line, else its name. */
    static String title(String text, String name) {
        for (String line : text.split("\n", 20)) if (line.startsWith("# ")) return line.substring(2).strip();
        return name;
    }

    @Override
    public boolean has(String name) {
        if (!safeName(name) || name.equals("README")) return false;
        return files.mdNames().contains(name + ".md");
    }

    @Override
    public byte[] picture(String name) throws IOException {
        return pictureType(name) == null ? null : files.picture(name);
    }

    @Override
    public String pictureType(String name) {
        if (!safeName(name)) return null;
        int dot = name.lastIndexOf('.');
        return dot < 0 ? null : PICTURES.get(name.substring(dot + 1).toLowerCase(Locale.ROOT));
    }
}
