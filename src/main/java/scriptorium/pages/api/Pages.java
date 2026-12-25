package scriptorium.pages.api;

import java.util.Map;

/** The pages of the app, put together when the server starts, and again after an add-on is turned on or off. */
public interface Pages {
    /** The product's name, as the page says it. */
    String product();

    /** The guide for AI agents. */
    String aiGuide();

    /** The stories screen with its data. */
    String homeWith(Map<String, Object> library);

    /** Site Settings; about: the product's name, the stories folder and this computer's user, which it tells. */
    String settingsWith(Map<String, Object> about);

    /** The user's guide, /guide; about: the product's name, the guide's parts and the part to show, which it tells. */
    String guideWith(Map<String, Object> about);

    /** The names of a story's pages, one for each view, as in /story/&lt;name&gt;/&lt;view&gt;. */
    java.util.Set<String> views();

    /** (item 30) The only view when one add-on runs on its own (its start.sh), else null. */
    String aloneView();

    /** One page of a story with the story in it; server: what the page needs to talk to this server. */
    String storyPage(String view, Object data, Map<String, Object> server);

    /** The read-only copy: one file with every view and the story in it, which needs no server. */
    String copyWith(Object data);

    /** The page behind /story/&lt;name&gt;, which goes on to the view chosen in Site Settings. */
    String openStory(String name);

    /** One of the app's icons by file name, or null. */
    byte[] icon(String name);
}
