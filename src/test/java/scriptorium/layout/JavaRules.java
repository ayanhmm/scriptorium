package scriptorium.layout;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** The layout's rules about the Java: packages and which may use which. Each answers its breaks, one line each. */
final class JavaRules {
    private JavaRules() {}

    private static final Set<String> BOTTOM = Set.of("scriptorium.util", "scriptorium.config", "scriptorium.http", "scriptorium.fields");
    private static final Set<String> FOR_API = Set.of("scriptorium.util", "scriptorium.http", "scriptorium.fields");
    private static final Pattern PATH_BUILT = Pattern.compile("\\.resolve(Sibling)?\\(|\\bPath\\.of\\(|\\bPaths\\.get\\(");
    private static final Pattern ROUTE = Pattern.compile("\\.path\\.(startsWith|equals)\\(\"/|\\bcase \"/");
    private static final Pattern DAO = Pattern.compile("\\b([A-Z]\\w*Dao)\\b");
    private static final Pattern STATIC_FIELD = Pattern.compile("\\bpublic\\s+static\\s+(final\\s+)?(?!class\\b|record\\b|interface\\b|enum\\b|final\\b)([\\w.]+(?:\\s*<[^;=(){}]*>)?(?:\\s*\\[\\])*)\\s+(\\w+(?:\\s*,\\s*\\w+)*)\\s*(=\\s*([^;]*))?;");
    private static final Pattern CHANGEABLE = Pattern.compile("^(?:\\w+\\.)*(Map|List|Set|Collection|Deque|Queue|StringBuilder|HashMap|ArrayList|LinkedHashMap|ConcurrentHashMap|Atomic\\w+)\\b|\\[\\]");

    /** Which feature each DAO in store/dao belongs to: only that feature may use it. A DAO added there is added here. */
    private static final Map<String, String> DAO_OWNER = Map.ofEntries(
            Map.entry("StoryFolderDao", "library"), Map.entry("StoryDao", "library"), Map.entry("OldLayoutDao", "library"), Map.entry("CardDao", "library"), Map.entry("SeedDao", "library"),
            Map.entry("LockDao", "turns"), Map.entry("VersionDao", "history"), Map.entry("BackupDao", "history"), Map.entry("PieceDao", "saving"), Map.entry("DraftDao", "draft"),
            Map.entry("PresenceDao", "sharing"), Map.entry("SyncCopyDao", "sharing"), Map.entry("StaticFilesDao", "pages"), Map.entry("GuideFilesDao", "guide"), Map.entry("ExportDao", "pages"),
            Map.entry("SiteFilesDao", "website"), Map.entry("AddOnFolderDao", "addons"), Map.entry("FlagsDao", "flags"), Map.entry("BackupReadDao", "restore"), Map.entry("RestoreDao", "restore"),
            Map.entry("WholeBackupDao", "wholebackup"), Map.entry("SecretLinkDao", "link"));

    static List<String> check(List<Source> core, List<Source> addOns) {
        List<String> out = new ArrayList<>();
        Map<String, Set<String>> uses = new TreeMap<>();
        Map<String, String> addOnClass = new TreeMap<>();
        for (Source s : addOns) addOnClass.put(s.name(), s.addOn());
        List<Source> all = new ArrayList<>(core);
        all.addAll(addOns);
        for (Source s : all) {
            if (!s.declared().equals(s.expected())) out.add("package is not its folder: " + s.path() + " (should be " + s.expected() + ")");
            uses.computeIfAbsent(s.declared(), k -> new TreeSet<>()).addAll(s.uses());
            for (String other : s.uses()) {
                if (BOTTOM.contains(s.declared()) && !BOTTOM.contains(other)) out.add("a bottom package uses one above it: " + s.path() + " uses " + other);
                if (s.declared().endsWith(".api") && !FOR_API.contains(other)) out.add("an api package may only use util, http and fields: " + s.path() + " uses " + other);
                if (s.addOn() != null && other.startsWith("scriptorium.addon.") && !other.startsWith("scriptorium.addon." + s.addOn().replace("-", ""))) out.add("an add-on uses another add-on: " + s.path() + " uses " + other);
            }
            String bare = Source.strip(s.code(), false);
            if (s.addOn() != null) {
                for (Map.Entry<String, String> e : addOnClass.entrySet()) {
                    if (!e.getValue().equals(s.addOn()) && Pattern.compile("\\b" + e.getKey() + "\\b").matcher(bare).find()) out.add("an add-on uses another add-on: " + s.path() + " uses " + e.getKey());
                }
            }
            boolean knowsFolders = s.addOn() != null ? s.name().endsWith("Dao") : s.declared().startsWith("scriptorium.store") || s.declared().equals("scriptorium.config");
            if (!knowsFolders && PATH_BUILT.matcher(bare).find()) out.add("a storage path is built outside the DAOs: " + s.path());
            if (s.addOn() == null && !s.declared().equals("scriptorium.web") && !s.declared().startsWith("scriptorium.web.") && ROUTE.matcher(s.code()).find()) out.add("a route is outside web: " + s.path());
            daoRules(s, bare, out);
            Matcher f = STATIC_FIELD.matcher(bare);
            while (f.find()) {
                boolean fixed = f.group(1) != null, readOnly = f.group(5) != null && f.group(5).matches("(?s)(List|Map|Set)\\.(of|ofEntries|copyOf)\\(.*");
                if (!fixed || (CHANGEABLE.matcher(f.group(2)).find() && !readOnly)) out.add("a public static field can be changed: " + s.path() + " " + f.group(3));
            }
        }
        for (String a : uses.keySet()) {
            for (String b : uses.get(a)) if (a.compareTo(b) < 0 && uses.getOrDefault(b, Set.of()).contains(a)) out.add("two packages use each other: " + a + " and " + b);
        }
        Map<String, Integer> size = new TreeMap<>();
        for (Source s : all) size.merge(s.declared(), 1, Integer::sum);
        size.forEach((p, n) -> { if (n > 15) out.add("more than 15 classes in one package: " + p); });
        return out;
    }

    /** A DAO is used only by its own feature (and by store, and by web's wiring in App and Main). */
    private static void daoRules(Source s, String bare, List<String> out) {
        if (s.addOn() != null) return;
        if (s.declared().startsWith("scriptorium.store.dao") && s.name().endsWith("Dao") && !DAO_OWNER.containsKey(s.name())) out.add("a DAO with no owning feature in the layout guard: " + s.path());
        if (s.declared().startsWith("scriptorium.store") || s.declared().equals("scriptorium")) return;
        String[] parts = s.declared().split("\\.");
        Matcher m = DAO.matcher(bare);
        Set<String> seen = new TreeSet<>();
        while (m.find()) {
            String owner = DAO_OWNER.get(m.group(1));
            if (owner != null && !owner.equals(parts[1]) && seen.add(m.group(1))) out.add("a feature uses another feature's DAO: " + s.path() + " uses " + m.group(1));
        }
    }
}
