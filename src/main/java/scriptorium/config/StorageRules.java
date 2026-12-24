package scriptorium.config;

import scriptorium.util.Json;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * The story format's rules (src/main/resources/configs/storage-rules.json), read once at start: which files make up a story, how kept
 * versions are named, the lock, the limits. The same rules as the Mac app's and the web version's own copies.
 */
public final class StorageRules {
    public final List<String> pieceDirs, oldPieceDirs;
    public final Pattern piecePath, versionName, loggedVersion, fingerprint, conflictedCopy, suggestionSetName, storyFolder, imageName, presenceId;
    public final String lockFile, removedMark, suggestionsFolder, presenceFolder;
    public final long lockMs, presenceStaleSeconds, maxFileSize, maxSaveSize;
    public final int versionsKept, backupsKept, maxScenes, maxText, maxNotes, maxNoteText;
    /** The file as it was read (the tests compare its limits with the page's). */
    public final Map<String, Object> raw;

    public StorageRules(Path file) throws IOException {
        Map<String, Object> r = Json.object(Files.readString(file, StandardCharsets.UTF_8));
        if (r == null) throw new IOException("storage-rules.json is not JSON");
        raw = r;
        pieceDirs = strings(r.get("pieceDirs"));
        oldPieceDirs = strings(r.get("oldPieceDirs"));
        piecePath = Pattern.compile(s(r, "piecePath"));
        versionName = Pattern.compile(s(r, "versionName"));
        loggedVersion = Pattern.compile(s(r, "loggedVersion"));
        fingerprint = Pattern.compile(s(r, "fingerprint"));
        conflictedCopy = Pattern.compile(s(r, "conflictedCopy"), Pattern.CASE_INSENSITIVE);
        suggestionSetName = Pattern.compile(s(r, "suggestionSetName"));
        storyFolder = Pattern.compile(s(r, "storyFolder"));
        imageName = Pattern.compile(s(r, "imageName"));
        presenceId = Pattern.compile(s(r, "presenceId"));
        lockFile = s(r, "lockFile");
        removedMark = s(r, "removedMark");
        suggestionsFolder = s(r, "suggestionsFolder");
        presenceFolder = s(r, "presenceFolder");
        lockMs = n(r, "lockMs");
        presenceStaleSeconds = n(r, "presenceStaleSeconds");
        maxFileSize = n(r, "maxFileSize");
        maxSaveSize = n(r, "maxSaveSize");
        versionsKept = (int) n(r, "versionsKept");
        backupsKept = (int) n(r, "backupsKept");
        maxScenes = (int) n(r, "maxScenes");
        maxText = (int) n(r, "maxText");
        maxNotes = (int) n(r, "maxNotes");
        maxNoteText = (int) n(r, "maxNoteText");
    }

    /** Is this the path of one of a story's own files? */
    public boolean isPiece(Object p) { return p instanceof String && piecePath.matcher((String) p).matches(); }

    private static String s(Map<String, Object> r, String k) throws IOException {
        Object v = r.get(k);
        if (!(v instanceof String)) throw new IOException("storage-rules.json has no " + k);
        return (String) v;
    }

    private static long n(Map<String, Object> r, String k) throws IOException {
        Object v = r.get(k);
        if (!(v instanceof Number)) throw new IOException("storage-rules.json has no " + k);
        return ((Number) v).longValue();
    }

    private static List<String> strings(Object v) {
        List<String> out = new ArrayList<>();
        for (Object o : Json.listOrEmpty(v)) if (o instanceof String) out.add((String) o);
        return List.copyOf(out);
    }
}
