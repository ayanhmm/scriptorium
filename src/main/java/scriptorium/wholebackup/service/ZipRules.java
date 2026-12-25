package scriptorium.wholebackup.service;

import scriptorium.store.dao.backup.ZipListing;
import scriptorium.util.FileNames;

import java.text.Normalizer;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * What a backup that is read back may hold, checked from its list before anything is unpacked. Refused: a path that leaves
 * its folder (".."), an absolute or Windows path, a shortcut (symbolic link), a name Windows can't use, two names that
 * differ only by case (or by how an accent is written), anything outside stories/ and the settings, too many files, and a
 * zip bomb (too large in all, one file too large, or packed too tightly).
 */
final class ZipRules {
    static final String MANIFEST = "scriptorium-backup.json", STORIES = "stories/", SETTINGS = "settings/";

    /** The limits: entries, bytes in all, bytes in one file, and how many times larger than packed a file over 1 MB may be. */
    record Limits(long entries, long total, long one, long ratio) {
        static final Limits USUAL = new Limits(500_000, 16L << 30, 1L << 30, 200);
    }

    private final Limits limits;
    private final Pattern storyFolder;
    private final List<String> settings;

    ZipRules(Limits limits, Pattern storyFolder, List<String> settings) {
        this.limits = limits;
        this.storyFolder = storyFolder;
        this.settings = settings;
    }

    Limits limits() { return limits; }

    /** Why the backup is refused, or null when its list is fine. */
    String refusal(List<ZipListing.Entry> entries) {
        if (entries.size() > limits.entries()) return "It holds too many files (" + entries.size() + "; at most " + limits.entries() + ").";
        Set<String> seen = new HashSet<>();
        long total = 0;
        boolean manifest = false;
        for (ZipListing.Entry e : entries) {
            String name = e.name(), why = pathProblem(name);
            if (why != null) return "It holds " + why + ": " + shown(name) + ".";
            if (e.link()) return "It holds a shortcut (symbolic link), which could point anywhere on this computer: " + shown(name) + ".";
            if (!seen.add(Normalizer.normalize(name, Normalizer.Form.NFC).toLowerCase(Locale.ROOT))) return "It holds two files whose names differ only by capital letters (or not at all), which Windows and a Mac keep as one: " + shown(name) + ".";
            if (e.size() < 0 || e.packed() < 0 || e.size() > limits.one()) return "One file in it is too large to read back: " + shown(name) + ".";
            if (e.size() > (1 << 20) && e.size() / Math.max(1, e.packed()) > limits.ratio()) return "One file in it unpacks to far more than it takes in the zip (a zip bomb): " + shown(name) + ".";
            total += e.size();
            if (total > limits.total()) return "It unpacks to more than " + (limits.total() >> 20) + " MB in all.";
            manifest |= name.equals(MANIFEST);
            String place = placeProblem(name);
            if (place != null) return place + ": " + shown(name) + ".";
        }
        return manifest ? null : "It isn't a Scriptorium backup (it has no " + MANIFEST + ").";
    }

    /** A path that leaves its folder, an absolute one, or one with a name Windows can't use; null when the path is fine. */
    static String pathProblem(String name) {
        if (name.isEmpty()) return "a file with no name";
        if (name.startsWith("/") || name.startsWith("\\")) return "an absolute path";
        if (name.contains("\\")) return "a Windows-style path";
        if (name.length() > 1 && name.charAt(1) == ':') return "an absolute path";
        String bare = name.endsWith("/") ? name.substring(0, name.length() - 1) : name;
        for (String part : bare.split("/", -1)) {
            if (part.equals("..")) return "a path that leaves its folder (..)";
            if (part.isEmpty() || part.equals(".")) return "a path with an empty part";
            if (!FileNames.fineOnWindows(part)) return "a name Windows can't use";
        }
        return null;
    }

    private String placeProblem(String name) {
        if (name.equals(MANIFEST)) return null;
        if (name.startsWith(SETTINGS)) return settings.contains(name.substring(SETTINGS.length())) ? null : "It holds a settings file Scriptorium doesn't know";
        if (!name.startsWith(STORIES)) return "It holds a file outside stories/ and the settings";
        String folder = folderOf(name);
        if (folder == null || !storyFolder.matcher(Normalizer.normalize(folder, Normalizer.Form.NFC)).matches()) return "It holds a story folder with a name a story can't have";
        return null;
    }

    /** The story folder of an entry under stories/ (null for stories/ itself or a file directly in it). */
    static String folderOf(String name) {
        if (!name.startsWith(STORIES)) return null;
        int slash = name.indexOf('/', STORIES.length());
        return slash <= STORIES.length() ? null : name.substring(STORIES.length(), slash);
    }

    /** The path inside its story folder ("" for the folder's own entry). */
    static String inStory(String name) {
        String folder = folderOf(name);
        return folder == null ? null : name.substring(STORIES.length() + folder.length() + 1);
    }

    private static String shown(String name) { return name.length() > 120 ? name.substring(0, 120) + "…" : name; }
}
