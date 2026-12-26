package scriptorium.store.dao.app;

import scriptorium.store.Disk;
import scriptorium.util.Json;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.attribute.PosixFilePermission;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

/**
 * The secret of the link, kept between starts: {@code <stories>/.settings/secret-link.json}, which only this computer's
 * user may read. Never in a backup (WholeBackupDao names what is) and never in the log.
 */
public final class SecretLinkDao {
    private static final Set<PosixFilePermission> MINE = Set.of(PosixFilePermission.OWNER_READ, PosixFilePermission.OWNER_WRITE);
    private final Path file;

    public SecretLinkDao(Path library) { this.file = library.resolve(".settings").resolve("secret-link.json"); }

    /** The secret as it was kept; "" when there is none, or when others on this computer could have read it. */
    public String kept() {
        if (!Disk.isFile(file) || !onlyMine()) return "";
        Map<String, Object> m = Disk.readObject(file);
        return m != null && m.get("secret") instanceof String s ? s : "";
    }

    private boolean onlyMine() {
        try {
            return MINE.containsAll(Files.getPosixFilePermissions(file, LinkOption.NOFOLLOW_LINKS));
        } catch (UnsupportedOperationException windows) {
            return true;   // (there the user's own folder keeps others out)
        } catch (IOException e) {
            return false;
        }
    }

    public void keep(String secret) throws IOException {
        Disk.mkdirs(file.getParent());
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("about", "The secret in Scriptorium's link. Don't share it. Site Settings > Storage > Make a new link changes it.");
        m.put("secret", secret);
        Path t = Files.createTempFile(file.getParent(), ".secret-link-", ".tmp");   // (made readable by this user only)
        try {
            Files.write(t, (Json.write(m) + "\n").getBytes(StandardCharsets.UTF_8));
            Disk.move(t, file);
        } finally {
            Files.deleteIfExists(t);
        }
    }
}
