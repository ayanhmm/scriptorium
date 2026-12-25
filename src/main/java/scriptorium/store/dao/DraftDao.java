package scriptorium.store.dao;

import scriptorium.store.Disk;
import scriptorium.store.Links;
import scriptorium.util.Texts;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.List;

/** The drafts, in a folder of their own beside the stories (.drafts/&lt;story&gt;/&lt;id&gt;.log): one line of JSON for each change, added at the end. */
public final class DraftDao {
    private final Path root;

    public DraftDao(Path library) { this.root = library.resolve(".drafts"); }

    private Path dir(String folder) { return root.resolve(folder); }

    private Path file(String folder, String id) { return dir(folder).resolve(id + ".log"); }

    /** The ids of a story's drafts. */
    public List<String> ids(String folder) { return Disk.names(dir(folder)).stream().filter(n -> n.endsWith(".log")).map(n -> n.substring(0, n.length() - 4)).toList(); }

    /** The draft's lines; empty when there is none. */
    public List<String> lines(String folder, String id) {
        String text = Texts.utf8(Disk.readBytes(file(folder, id)));
        return text == null ? List.of() : text.lines().filter(l -> !l.isEmpty()).toList();
    }

    /** Each begins on a line of its own, even after one that was cut short. */
    public void add(String folder, String id, String line) throws IOException {
        if (Links.isShortcut(root) || Links.isShortcut(dir(folder)) || Links.isShortcut(file(folder, id))) throw new IOException("the drafts folder is a shortcut");
        Disk.mkdirs(dir(folder));
        Files.write(file(folder, id), ("\n" + line).getBytes(StandardCharsets.UTF_8), StandardOpenOption.CREATE, StandardOpenOption.APPEND);
    }

    /** Its lines are these now. */
    public void replace(String folder, String id, List<String> lines) throws IOException {
        if (Links.isShortcut(root) || Links.isShortcut(dir(folder)) || Links.isShortcut(file(folder, id))) throw new IOException("the drafts folder is a shortcut");
        Disk.writeAtomic(file(folder, id), String.join("\n", lines));
    }

    public void delete(String folder, String id) throws IOException { Disk.delete(file(folder, id)); }
}
