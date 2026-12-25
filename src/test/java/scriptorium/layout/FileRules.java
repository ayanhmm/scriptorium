package scriptorium.layout;

import testsupport.AppFolder;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;

/** The layout's rules about files: none too long, and a README in every folder of Java. */
final class FileRules {
    private FileRules() {}

    private static final int MOST_LINES = 500;
    private static final List<String> LOOKED_IN = List.of("src", "static", "user-additional-features", "tools");

    /** The test files the length rule reads (the runners and group files in src/test/checks, the page scripts, the Java groups): never none. */
    static int testFilesRead() throws IOException {
        int n = 0;
        for (Path f : AppFolder.files(AppFolder.HOME.resolve("src/test"))) if (f.toString().matches(".*\\.(java|js|py|sh|bat|ps1)")) n++;
        return n;
    }

    static List<String> check(List<Source> core, List<Source> addOns) throws IOException {
        List<String> out = new ArrayList<>();
        for (String top : LOOKED_IN) {
            for (Path f : AppFolder.files(AppFolder.HOME.resolve(top))) {
                if (!f.toString().matches(".*\\.(java|js|css|html|py|sh|bat|ps1)")) continue;
                if (Files.readAllLines(f).size() > MOST_LINES) out.add("longer than " + MOST_LINES + " lines: " + AppFolder.inside(AppFolder.HOME, f));
            }
        }
        Set<String> folders = new TreeSet<>();
        for (Source s : core) folders.add(AppFolder.inside(AppFolder.HOME, AppFolder.HOME.resolve(s.path()).getParent()));
        for (Source s : addOns) folders.add(AppFolder.inside(AppFolder.HOME, AppFolder.HOME.resolve(s.path()).getParent()));
        for (Path f : AppFolder.files(AppFolder.HOME.resolve("src/test/java"))) {
            if (f.toString().endsWith(".java")) folders.add(AppFolder.inside(AppFolder.HOME, f.getParent()));
        }
        for (String d : folders) if (!Files.exists(AppFolder.HOME.resolve(d).resolve("README.md"))) out.add("a folder of Java with no README: " + d);
        return out;
    }
}
