package scriptorium.store;

import scriptorium.util.Computer;

import java.awt.Desktop;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.HashSet;
import java.util.Set;
import java.util.function.Predicate;

/** Where a deleted story goes: the Mac's Trash, Windows' Recycle Bin, or a folder beside the stories. Never deleted outright. */
public final class Trash {
    /** Beside the stories, for a story the Recycle Bin can't take (NewStories gives no story this folder). */
    public static final String KEPT = "deleted-stories";

    private Trash() {}

    /** False when there is no Trash to move it to (the story stays). */
    public static boolean take(Path folder) throws IOException {
        if (!Computer.WINDOWS) return toMacTrash(folder);
        Path root = folder.toAbsolutePath().getRoot();
        if (!recycle(folder, root.resolve("$Recycle.Bin"), Trash::send)) keepBeside(folder);
        return true;
    }

    private static boolean toMacTrash(Path folder) throws IOException {
        String home = System.getenv("HOME");
        Path trash = Path.of(home == null || home.isEmpty() ? System.getProperty("user.home") : home, ".Trash");
        if (!Files.isDirectory(trash)) return false;
        Path dest = free(trash, folder);
        try {
            Files.move(folder, dest, StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException e) {
            FileTrees.copyTree(folder, dest);   // (another disk: copied, then the story's folder goes)
            FileTrees.deleteTree(folder);
        }
        return true;
    }

    /**
     * Sends the folder to the Recycle Bin; false when it did not go. Windows deletes for good, without a word, what the bin
     * can't take (it is full, or turned off), so a copy is kept beside the stories until the folder is seen in the bin.
     */
    static boolean recycle(Path folder, Path bin, Predicate<Path> send) throws IOException {
        if (!Files.isDirectory(bin)) return false;   // (a network drive, a memory stick)
        Set<Path> before = binned(bin);
        Path copy = free(folder.resolveSibling(KEPT), folder);
        Disk.mkdirs(copy.getParent());
        try {
            FileTrees.copyTree(folder, copy);
        } catch (IOException e) {
            FileTrees.deleteTree(copy);
            return false;
        }
        send.test(folder);
        boolean gone = !Files.exists(folder);
        Set<Path> now = binned(bin);
        now.removeAll(before);
        if (gone ? now.stream().anyMatch(p -> Disk.isFile(p.resolve("data.json"))) : FileTrees.sameNames(folder, copy)) FileTrees.deleteTree(copy);
        if (Files.isDirectory(copy.getParent()) && Disk.names(copy.getParent()).isEmpty()) Disk.delete(copy.getParent());
        return gone;
    }

    static void keepBeside(Path folder) throws IOException {
        Path kept = folder.resolveSibling(KEPT);
        Disk.mkdirs(kept);
        Disk.move(folder, free(kept, folder));
    }

    private static Path free(Path in, Path folder) { return Disk.freePath(in.resolve(folder.getFileName()), n -> in.resolve(folder.getFileName() + " " + n)); }

    /** What is in the bin: one folder for each of the computer's users (only one's own can be read), and in it $R… for each thing deleted. */
    private static Set<Path> binned(Path bin) {
        Set<Path> out = new HashSet<>();
        for (String user : Disk.names(bin)) for (String n : Disk.names(bin.resolve(user))) if (n.startsWith("$R")) out.add(bin.resolve(user).resolve(n));
        return out;
    }

    private static boolean send(Path folder) {
        try {
            return Desktop.isDesktopSupported() && Desktop.getDesktop().isSupported(Desktop.Action.MOVE_TO_TRASH) && Desktop.getDesktop().moveToTrash(folder.toFile());
        } catch (RuntimeException | LinkageError e) {
            return false;   // (a Windows without a desktop)
        }
    }
}
