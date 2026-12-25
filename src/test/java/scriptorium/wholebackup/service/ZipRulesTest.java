package scriptorium.wholebackup.service;

import scriptorium.store.dao.backup.ZipListing;
import testsupport.Checks;

import java.io.BufferedOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/**
 * Test group: zip_rules. What a backup read back may hold (Site Settings ▸ Storage ▸ Read a backup back), from its list alone:
 * each hostile kind refused with its reason, the limits (files, size in all, one file, how tightly packed), and a zip of more
 * than 65,535 files (ZIP64) listed whole.
 */
public final class ZipRulesTest {
    private ZipRulesTest() {}

    private static final Pattern FOLDER = Pattern.compile("^[^./\\\\:\\x00-\\x1f][^/\\\\:\\x00-\\x1f]{0,119}$");
    private static final List<String> SETTINGS = List.of("configs/server.json", "configs/addresses.json", "feature-flags.json");

    private static ZipListing.Entry e(String name) { return new ZipListing.Entry(name, 10, 8, false); }

    private static List<ZipListing.Entry> with(ZipListing.Entry... more) {
        List<ZipListing.Entry> out = new ArrayList<>(List.of(e(ZipRules.MANIFEST), e("stories/tale/data.json")));
        out.addAll(List.of(more));
        return out;
    }

    public static void run(Checks c) throws IOException {
        ZipRules r = new ZipRules(new ZipRules.Limits(10, 10_000_000, 5_000_000, 100), FOLDER, SETTINGS);
        c.check("a plain backup passes", r.refusal(with(e("stories/café/data.json"), e("stories/物語/entries/a.json"), e("settings/configs/server.json"))) == null);
        c.check("no list of its own: not a backup", String.valueOf(r.refusal(List.of(e("stories/tale/data.json")))).contains("isn't a Scriptorium backup"));
        String[][] bad = {{"stories/tale/../../x", "leaves its folder"}, {"../x", "leaves its folder"}, {"/etc/passwd", "absolute"}, {"C:/x", "absolute"}, {"stories\\tale\\x", "Windows-style"},
            {"stories/tale/nul.json", "Windows can't use"}, {"stories/tale/a*b.json", "Windows can't use"}, {"stories/tale/x ", "Windows can't use"}, {"stories//data.json", "empty part"},
            {"stories/tale/./x", "empty part"}, {"other/x", "outside stories/"}, {"settings/secret.txt", "settings file"}, {"stories/.hidden/data.json", "can't have"}};
        for (String[] b : bad) c.check("refused: " + b[0], String.valueOf(r.refusal(with(e(b[0])))).contains(b[1]), r.refusal(with(e(b[0]))));
        c.check("refused: a symbolic link", String.valueOf(r.refusal(with(new ZipListing.Entry("stories/tale/x.json", 5, 5, true)))).contains("symbolic link"));
        c.check("refused: names that differ only by case", String.valueOf(r.refusal(with(e("stories/tale/DATA.json")))).contains("capital letters"));
        c.check("refused: names that differ only by how an accent is written", String.valueOf(r.refusal(with(e("stories/caf\u00e9/a.json"), e("stories/cafe\u0301/a.json")))).contains("capital letters"));
        List<ZipListing.Entry> many = with();
        for (int i = 0; i < 9; i++) many.add(e("stories/tale/entries/e" + i + ".json"));
        c.check("refused: too many files", String.valueOf(r.refusal(many)).contains("too many files"));
        c.check("refused: one file too large", String.valueOf(r.refusal(with(new ZipListing.Entry("stories/tale/big.png", 6_000_000, 6_000_000, false)))).contains("too large"));
        c.check("refused: too large in all", String.valueOf(r.refusal(with(new ZipListing.Entry("stories/tale/a.png", 4_000_000, 4_000_000, false), new ZipListing.Entry("stories/tale/b.png", 4_000_000, 4_000_000, false), new ZipListing.Entry("stories/tale/c.png", 4_000_000, 4_000_000, false)))).contains("in all"));
        c.check("refused: packed far too tightly (a zip bomb)", String.valueOf(r.refusal(with(new ZipListing.Entry("stories/tale/z.json", 4_000_000, 1_000, false)))).contains("zip bomb"));
        c.check("a small file may be packed tightly", r.refusal(with(new ZipListing.Entry("stories/tale/z.json", 900_000, 100, false))) == null);
        c.check("refused: a size the zip can't have", r.refusal(with(new ZipListing.Entry("stories/tale/z.json", -1, 10, false))) != null);
        c.check("the usual limits allow a large library (768 MB, 100,000 files)", ZipRules.Limits.USUAL.total() > 768L << 20 && ZipRules.Limits.USUAL.entries() >= 100_000);
        Path zip = Files.createTempFile("scriptorium-zip64-", ".zip");
        try {
            try (OutputStream raw = Files.newOutputStream(zip); ZipOutputStream z = new ZipOutputStream(new BufferedOutputStream(raw))) {
                for (int i = 0; i < 70_000; i++) {
                    z.putNextEntry(new ZipEntry("stories/tale/entries/e" + i + ".json"));
                    z.write('1');
                    z.closeEntry();
                }
            }
            List<ZipListing.Entry> listed = ZipListing.read(zip, 100_000);
            c.check("a zip of more than 65,535 files (ZIP64) is listed whole", listed.size() == 70_000 && listed.get(69_999).name().equals("stories/tale/entries/e69999.json") && listed.get(5).size() == 1, listed.size());
            boolean refused = false;
            try {
                ZipListing.read(zip, 1000);
            } catch (ZipListing.Bad b) {
                refused = b.getMessage().contains("too many");
            }
            c.check("too many files is refused before the list is read", refused);
            Files.write(zip, "not a zip at all".getBytes());
            boolean notZip = false;
            try {
                ZipListing.read(zip, 1000);
            } catch (ZipListing.Bad b) {
                notZip = true;
            }
            c.check("a file that isn't a zip is refused", notZip);
        } finally {
            Files.deleteIfExists(zip);
        }
    }
}
