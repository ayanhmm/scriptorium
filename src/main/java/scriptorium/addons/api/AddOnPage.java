package scriptorium.addons.api;

import java.util.Set;

/** What the installed add-ons that are on put into the pages. */
public interface AddOnPage {
    /**
     * The page of one view (null: one page with every view, the read-only copy) with the add-ons' parts in their places. An
     * add-on not installed, or off, or all about another view, leaves its places empty. The page is told which are in it:
     * ADDONS = {id: true}.
     */
    String intoPage(String page, String view);

    /** The views brought by the installed add-ons that are on now. */
    java.util.List<AddOnView> views();

    /** The ids of the installed add-ons that are on now. */
    Set<String> ids();

    /** (item 30) The add-on running on its own (an add-on's start.sh), or null for the whole app. */
    String alone();

    /** (item 30) The key of that add-on's view, the only one there is then, or null for the whole app. */
    String aloneView();

    /** The ids of those installed but turned off. */
    java.util.List<String> off();
}
