package scriptorium.layout;

import testsupport.AppFolder;
import testsupport.Checks;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;

/**
 * Test group: layout_guard. Reads the source files only, so the layout can't quietly slip back. While the code is being
 * restructured, today's breaks are listed in src/test/resources/layout-known-breaks.txt: a new break fails, and so does a
 * listed one that has been mended (take its line out), so the list only ever gets shorter.
 */
public final class LayoutGuardTest {
    private LayoutGuardTest() {}

    public static void run(Checks c) throws IOException {
        List<Source> core = Source.core(), addOns = Source.addOns();
        c.check("the sources were found", core.size() >= 10 && addOns.size() >= 3, core.size() + " and " + addOns.size());
        c.check("the guard reads references the way javac would: comments and text don't count, a full name does",
                new Source("", null, "A", "scriptorium.a", "", """
                        import scriptorium.util.U;
                        // import scriptorium.commented.Out;
                        class A { String s = "scriptorium.quoted.Text"; Object o = scriptorium.http.Req.class; }
                        """).uses().equals(Set.of("scriptorium.http", "scriptorium.util")));
        c.check("the length rule covers the test files too (the runners, their group files, the page scripts)", FileRules.testFilesRead() >= 50
                && Files.exists(AppFolder.HOME.resolve("src/test/java/scriptorium/ServerTests.java")) && Files.exists(AppFolder.HOME.resolve("src/test/checks/page_test.py")), FileRules.testFilesRead() + " test files");
        List<String> broken = new ArrayList<>(JavaRules.check(core, addOns));
        broken.addAll(FileRules.check(core, addOns));
        Set<String> now = new TreeSet<>(broken);
        Path list = AppFolder.HOME.resolve("src/test/resources/layout-known-breaks.txt");
        if (Boolean.getBoolean("write.known")) {
            Files.writeString(list, "# Breaks of the layout that are still to be mended. This list only gets shorter.\n" + String.join("\n", now) + (now.isEmpty() ? "" : "\n"));
        }
        Set<String> known = new TreeSet<>();
        if (Files.exists(list)) for (String l : Files.readAllLines(list)) if (!l.isBlank() && !l.startsWith("#")) known.add(l);
        Set<String> fresh = new TreeSet<>(now), mended = new TreeSet<>(known);
        fresh.removeAll(known);
        mended.removeAll(now);
        c.check("nothing breaks the layout that wasn't already listed", fresh.isEmpty(), String.join("\n       ", fresh));
        c.check("every listed break is still there (take mended ones out of the list)", mended.isEmpty(), String.join("\n       ", mended));
        System.out.println("     (" + known.size() + " known breaks left)");
        fieldNames(c, core, addOns);
    }

    /** The stored fields' names are written only in scriptorium.fields; the places that stay are listed, each with its reason, and the list only shrinks. */
    private static void fieldNames(Checks c, List<Source> core, List<Source> addOns) throws IOException {
        c.check("the field-name rule finds a stored field's name written out as text, and not one in package fields",
                FieldRules.check(List.of(new Source("A.java", null, "A", "scriptorium.a", "", "class A { Object o = m.get(\"moments\"); String t = \"title\"; }"),
                        new Source("F.java", null, "F", "scriptorium.fields", "", "class F { String S = \"scenes\"; }"))).equals(Set.of("A.java \"moments\"")));
        List<Source> all = new ArrayList<>(core);
        all.addAll(addOns);
        Set<String> now = FieldRules.check(all), kept = new TreeSet<>();
        Path list = AppFolder.HOME.resolve("src/test/resources/field-names-kept.txt");
        for (String l : Files.readAllLines(list)) if (!l.isBlank() && !l.startsWith("#")) kept.add(l.replaceAll("\\s+#.*$", ""));
        Set<String> fresh = new TreeSet<>(now), gone = new TreeSet<>(kept);
        fresh.removeAll(kept);
        gone.removeAll(now);
        c.check("no stored field's name is written out as text outside package fields (use its constant)", fresh.isEmpty(), String.join("\n       ", fresh));
        c.check("every place listed as keeping a field's name as text still does (take the others out of the list)", gone.isEmpty(), String.join("\n       ", gone));
    }
}
