package scriptorium.store;

import scriptorium.util.Computer;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.attribute.BasicFileAttributes;

/**
 * Shortcuts: symbolic links, and on Windows the folder shortcuts called junctions, which Java takes for plain folders.
 * Always ask here, never Files.isSymbolicLink: a junction missed is a folder outside the story read, or emptied.
 */
public final class Links {
    private Links() {}

    public static boolean isShortcut(Path p) { return Files.isSymbolicLink(p) || (Computer.WINDOWS && isJunction(p)); }

    /** Is p a shortcut, or does anything inside it, at any depth, lead elsewhere? (What Restore offers and copies in must hold none.) */
    public static boolean anyIn(Path p) {
        if (isShortcut(p)) return true;
        if (isFolder(p)) for (String n : Disk.names(p)) if (anyIn(p.resolve(n))) return true;
        return false;
    }

    /** A real folder, not a shortcut to one. */
    public static boolean isFolder(Path p) { return Files.isDirectory(p, LinkOption.NOFOLLOW_LINKS) && !isShortcut(p); }

    /** OneDrive marks its own folders in the same way as a junction ("other"), so where the folder really is decides. */
    private static boolean isJunction(Path p) {
        try {
            BasicFileAttributes a = Files.readAttributes(p, BasicFileAttributes.class, LinkOption.NOFOLLOW_LINKS);
            return a.isOther() && a.isDirectory() && leadsElsewhere(p);
        } catch (IOException e) {
            return false;   // (not there)
        }
    }

    /** Is the folder really somewhere else than where it stands? One that leads nowhere counts too. */
    static boolean leadsElsewhere(Path p) {
        try {
            Path whole = p.toAbsolutePath();
            return !whole.toRealPath().equals(whole.getParent().toRealPath().resolve(whole.getFileName()));
        } catch (IOException e) {
            return true;
        }
    }
}
