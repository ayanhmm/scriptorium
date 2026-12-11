package scriptorium.addons.plugin;

import scriptorium.config.StorageRules;
import scriptorium.library.api.Stories;
import scriptorium.library.api.StoryFiles;

import java.nio.file.Path;

/** What the app lets an add-on's server part use. */
public interface AddOnHost {
    StorageRules rules();

    Stories stories();

    StoryFiles storyFiles();

    /** The story folder a request names (URL-encoded), when it is a story; null otherwise. */
    String story(String encoded);

    /** The folder of an installed add-on, or null. */
    Path addOnFolder(String id);
}
