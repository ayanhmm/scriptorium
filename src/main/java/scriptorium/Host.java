package scriptorium;

import scriptorium.addons.plugin.AddOnHost;
import scriptorium.addons.service.AddOnRegistry;
import scriptorium.config.StorageRules;
import scriptorium.http.Http;
import scriptorium.library.api.Stories;
import scriptorium.library.api.StoryFiles;

import java.nio.file.Path;

/** What the app gives its add-ons. */
record Host(StorageRules rules, Stories stories, StoryFiles storyFiles, AddOnRegistry addOns) implements AddOnHost {
    @Override
    public String story(String encoded) {
        String folder = Http.decode(encoded);
        return stories.isStory(folder) ? folder : null;
    }

    @Override
    public Path addOnFolder(String id) { return addOns.folder(id); }
}
