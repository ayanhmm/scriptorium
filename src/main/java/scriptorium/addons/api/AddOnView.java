package scriptorium.addons.api;

import java.util.Map;

/**
 * A view of the story an add-on brings: key is its place in the address (/story/&lt;name&gt;/&lt;key&gt;); about is what
 * addon.json says of it (name, icon and tint for the left menu, data: the part of the story it changes).
 */
public record AddOnView(String key, String addOn, Map<String, Object> about) {}
