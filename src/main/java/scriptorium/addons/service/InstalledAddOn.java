package scriptorium.addons.service;

import scriptorium.addons.plugin.AddOnServer;

import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/** One installed add-on; page: for each kind (js, css, html), the text of each of its parts, read and checked when it was loaded. */
record InstalledAddOn(String id, String name, String what, Path dir, Map<String, List<String>> page, AddOnServer server) {}
