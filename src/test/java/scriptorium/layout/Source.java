package scriptorium.layout;

import testsupport.AppFolder;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** One Java source of the app or of an add-on: where it sits, the package it says it is in, and its code without comments or text. */
record Source(String path, String addOn, String name, String declared, String expected, String code) {
    private static final Pattern PACKAGE = Pattern.compile("^\\s*package\\s+([\\w.]+)\\s*;", Pattern.MULTILINE);
    private static final Pattern USE = Pattern.compile("\\bscriptorium((?:\\.[a-z]\\w*)*)\\.[A-Z]\\w*");
    private static final Pattern NOT_CODE = Pattern.compile("\"\"\"[\\s\\S]*?\"\"\"|\"(?:\\\\.|[^\"\\\\\\n])*\"|'(?:\\\\.|[^'\\\\\\n])+'|//[^\\n]*|/\\*[\\s\\S]*?\\*/");

    /** The code with comments taken out, and every text made empty unless keepText. */
    static String strip(String java, boolean keepText) {
        Matcher m = NOT_CODE.matcher(java);
        StringBuilder out = new StringBuilder();
        while (m.find()) {
            String t = m.group();
            String to = t.startsWith("/") ? " " : keepText ? t : "\"\"";
            m.appendReplacement(out, Matcher.quoteReplacement(to));
        }
        m.appendTail(out);
        return out.toString();
    }

    /** The app's packages this code names (imports and full names), as "scriptorium" or "scriptorium.x.y". */
    Set<String> uses() {
        Set<String> out = new TreeSet<>();
        Matcher m = USE.matcher(strip(code, false));
        while (m.find()) out.add("scriptorium" + m.group(1));
        out.remove(declared);
        return out;
    }

    static List<Source> core() throws IOException {
        Path root = AppFolder.HOME.resolve("src/main/java");
        List<Source> out = new ArrayList<>();
        for (Path f : AppFolder.files(root)) {
            if (f.toString().endsWith(".java")) out.add(of(f, null, root.relativize(f.getParent()).toString().replace('/', '.')));
        }
        return out;
    }

    /** An add-on's server/ folder is the package scriptorium.addon.<its folder's name without dashes>. */
    static List<Source> addOns() throws IOException {
        Path root = AppFolder.HOME.resolve("user-additional-features");
        List<Source> out = new ArrayList<>();
        for (Path f : AppFolder.files(root)) {
            Path rel = root.relativize(f);
            if (!f.toString().endsWith(".java") || rel.getNameCount() < 3 || !rel.getName(1).toString().equals("server")) continue;
            String id = rel.getName(0).toString();
            String below = root.resolve(id).resolve("server").relativize(f.getParent()).toString().replace('/', '.');
            out.add(of(f, id, "scriptorium.addon." + id.replace("-", "") + (below.isEmpty() ? "" : "." + below)));
        }
        return out;
    }

    private static Source of(Path f, String addOn, String expected) throws IOException {
        String text = Files.readString(f);
        Matcher p = PACKAGE.matcher(text);
        String name = f.getFileName().toString().replace(".java", "");
        return new Source(AppFolder.HOME.relativize(f).toString(), addOn, name, p.find() ? p.group(1) : "", expected, strip(text, true));
    }
}
