package scriptorium.history.api;

import java.io.IOException;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/** Every kept version of a story's files, and the saves that got lost. */
public interface History {
    /** The fingerprint a removed file's last version has. */
    String tombFingerprint();

    /** The versions a file says it was built on. */
    List<String> parentsOf(byte[] data);

    /** Keeps a saved version of a file; its name says what it was built on. */
    void log(Path story, String rel, byte[] data, String fp, List<String> parents) throws IOException;

    /** Keeps the version on disk if it never was (data null: read it). Answers its fingerprint, or null when there is no file. */
    String keepUnlogged(Path story, String rel, byte[] data) throws IOException;

    /** Saves of this file that no later save was built on and that are not in the version in use (current null: read it). */
    List<Map<String, Object>> lostSaves(Path story, String rel, byte[] current);

    /** The name of the newest kept version of this file with this fingerprint, or null. */
    String newestKept(Path story, String rel, String fp);

    /** The History window: the kept versions of these files, newest first. */
    List<Map<String, Object>> versionList(Path story, Object paths);

    /** One kept version's text, or null. */
    String version(Path story, Object path, Object name);
}
