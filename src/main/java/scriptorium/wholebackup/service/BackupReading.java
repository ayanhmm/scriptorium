package scriptorium.wholebackup.service;

import scriptorium.store.dao.backup.ZipListing;
import scriptorium.util.Json;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.ZipFile;

/**
 * A backup that was sent, looked at whole before anything is put back: its list must pass ZipRules, its own list of stories
 * must be Scriptorium's, and every file is unpacked once (to nowhere) to check it. A file that is damaged marks its story
 * damaged, by name; the other stories are still read. A file that unpacks larger than its list said refuses the whole backup.
 */
final class BackupReading {
    /** The backup is refused as a whole; the message says why. */
    static final class Refused extends IOException {
        private static final long serialVersionUID = 1L;

        Refused(String why) { super(why); }
    }

    /** What is in a backup: its own list, each story's entries (by folder, in the zip's order), why a story is damaged, the settings files. */
    record Contents(Map<String, Object> manifest, Map<String, List<ZipListing.Entry>> stories, Map<String, String> damaged, List<ZipListing.Entry> settings, boolean settingsDamaged) {}

    private final ZipRules rules;

    BackupReading(ZipRules rules) { this.rules = rules; }

    Contents examine(Path file, ZipFile zip) throws IOException {
        List<ZipListing.Entry> entries;
        try {
            entries = ZipListing.read(file, rules.limits().entries());
        } catch (ZipListing.Bad bad) {
            throw new Refused("It isn't a zip this can read (" + bad.getMessage() + ").");
        }
        String no = rules.refusal(entries);
        if (no != null) throw new Refused(no);
        Map<String, List<ZipListing.Entry>> stories = new LinkedHashMap<>();
        Map<String, String> damaged = new LinkedHashMap<>();
        List<ZipListing.Entry> settings = new ArrayList<>();
        boolean settingsDamaged = false;
        Map<String, Object> manifest = null;
        for (ZipListing.Entry e : entries) {
            String folder = ZipRules.folderOf(e.name());
            if (folder != null) stories.computeIfAbsent(folder, k -> new ArrayList<>()).add(e);
            else if (e.name().startsWith(ZipRules.SETTINGS)) settings.add(e);
            try {
                if (e.name().equals(ZipRules.MANIFEST)) {
                    byte[] t = Unpacking.small(zip, e.name(), e.size(), 64L << 20);
                    manifest = t == null ? null : Json.object(new String(t, StandardCharsets.UTF_8));
                } else if (!e.name().endsWith("/")) {
                    Unpacking.copy(zip, e.name(), e.size(), null);
                }
            } catch (Unpacking.TooLarge big) {
                throw new Refused("One file in it unpacks to more than its list says (a zip bomb): " + e.name() + ".");
            } catch (IOException bad) {
                if (folder != null) damaged.putIfAbsent(folder, "A file in it is damaged: " + ZipRules.inStory(e.name()) + ".");
                else settingsDamaged = true;
            }
        }
        if (manifest == null || !"Scriptorium".equals(manifest.get("app")) || !Long.valueOf(1).equals(manifest.get("v"))) throw new Refused("It isn't a Scriptorium backup (its list of stories can't be read).");
        for (Map.Entry<String, List<ZipListing.Entry>> s : stories.entrySet()) {
            if (damaged.containsKey(s.getKey())) continue;
            ZipListing.Entry data = s.getValue().stream().filter(e -> e.name().equals(ZipRules.STORIES + s.getKey() + "/data.json")).findFirst().orElse(null);
            byte[] t = data == null ? null : Unpacking.small(zip, data.name(), data.size(), 64L << 20);
            if (t == null || Json.object(new String(t, StandardCharsets.UTF_8)) == null) damaged.put(s.getKey(), "Its data.json is missing or can't be read, so it isn't a story the app can open.");
        }
        return new Contents(manifest, stories, damaged, settings, settingsDamaged);
    }

    /** What the page shows before anything is read back. exists: is a story (or anything) here already called this? */
    static List<Map<String, Object>> preview(Contents c, java.util.function.Predicate<String> exists) {
        Map<String, Map<String, Object>> said = new LinkedHashMap<>();
        for (Object o : Json.listOrEmpty(c.manifest().get("stories"))) {
            Map<String, Object> m = Json.map(o);
            if (m != null && m.get("folder") instanceof String) said.put((String) m.get("folder"), m);
        }
        List<Map<String, Object>> out = new ArrayList<>();
        for (String folder : c.stories().keySet()) {
            Map<String, Object> m = said.getOrDefault(folder, Map.of());
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("folder", folder);
            row.put("title", m.get("title") instanceof String && !((String) m.get("title")).isBlank() ? m.get("title") : folder);
            row.put("saved", m.get("saved") instanceof String ? m.get("saved") : "");
            row.put("exists", exists.test(folder));
            row.put("damaged", c.damaged().getOrDefault(folder, ""));
            out.add(row);
        }
        return out;
    }
}
