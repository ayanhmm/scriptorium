package scriptorium.addons.api;

import java.util.Set;

/** What the installed add-ons put into the pages. */
public interface AddOnPage {
    /**
     * The page with each add-on's parts in their places (an add-on not installed leaves its places empty), and what the
     * page needs to know: ADDONS = {id: true} for each installed one.
     */
    String intoPage(String page);

    /** The ids of the installed add-ons. */
    Set<String> ids();
}
