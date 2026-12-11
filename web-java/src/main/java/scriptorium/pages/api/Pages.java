package scriptorium.pages.api;

import java.util.Map;

/** The pages of the app, put together once when the server starts. */
public interface Pages {
    /** The product's name, as the page says it. */
    String product();

    /** The guide for AI agents. */
    String aiGuide();

    /** The stories screen with its data. */
    String homeWith(Map<String, Object> library);

    /** The story page with the story in it; server: what the page needs to talk to this server (null: a read-only copy, with no server and no tab icon). */
    String storyWith(Object data, Map<String, Object> server);

    /** One of the app's icons by file name, or null. */
    byte[] icon(String name);
}
