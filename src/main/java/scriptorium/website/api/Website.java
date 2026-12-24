package scriptorium.website.api;

import java.io.IOException;

/**
 * The website's pages, put together once at start. They are served to anyone on this computer (they hold nothing private).
 */
public interface Website {
    String landing();

    String privacy();

    String importGuide();

    String notFound();

    /** The settings the pages use. */
    String configJs();

    String siteJs();

    /** The guide for AI agents, as a skill file. */
    String aiGuide();

    /** The page for /homepage/&lt;section&gt; or /privacy/&lt;section&gt; (this is its path), or null. */
    String section(String path);

    /** One of the front page's pictures (kind "img") or clips ("video"), or null. */
    Asset asset(String kind, String name) throws IOException;

    /** A picture or clip. */
    record Asset(byte[] bytes, String type) {}
}
