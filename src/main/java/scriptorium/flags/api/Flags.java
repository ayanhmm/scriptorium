package scriptorium.flags.api;

import scriptorium.http.Reply;

import java.util.List;
import java.util.Map;

/** Which add-ons are on. */
public interface Flags {
    /** Is this add-on on? (Whether it is installed is the add-ons' business.) */
    boolean on(String addOn);

    /** The installed add-ons that are off, for the pages to say so. */
    List<String> off();

    /** The app's own parts that the settings file allows ("builtin": {id: {allowed: true}}), such as developer-tools. One it does not mark allowed: true is not offered. */
    List<String> builtIns();

    /** Every switch, as Site Settings shows them: {addons: [{id, name, what, present, locked, on}]}. */
    Map<String, Object> list();

    /** Moves one switch: {id, on}. Answers the list as it is now. */
    Reply change(Map<String, Object> request);
}
