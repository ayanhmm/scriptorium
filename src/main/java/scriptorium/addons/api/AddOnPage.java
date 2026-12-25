package scriptorium.addons.api;

import java.util.Set;

/** What the installed add-ons put into the pages. */
public interface AddOnPage {
    /**
     * The page of one view (null: one page with every view, the read-only copy) with the add-ons' parts in their places. An
     * add-on not installed or all about another view, leaves its places empty. The page is told which are in it:
     * ADDONS = {id: true}.
     */
    String intoPage(String page, String view);

    /** The views brought by the installed add-ons. */
    java.util.List<AddOnView> views();

    /** The ids of the installed add-ons. */
    Set<String> ids();
}
