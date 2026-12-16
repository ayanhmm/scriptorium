package scriptorium.library.api;

import scriptorium.http.Reply;

import java.util.Map;

/** The stories screen's requests: new (with or without the example's names), rename, duplicate, delete (to the Trash). */
public interface Shelf {
    Reply ask(Map<String, Object> request);
}
