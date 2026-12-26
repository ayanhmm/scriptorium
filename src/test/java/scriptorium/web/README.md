# web (tests)

Checks of requests against the running server. `ReadCountsTest` fails when a typical request starts reading more files.

`LimitTest` (group `limit`): the request limit: a refusal is 429 with Retry-After, and a page's unsaved edits are never refused. `EdgesTest` + `EdgesTest2` (group `edges`): shortcuts in a story folder, "<" in a story, sizes in bytes, damaged versions, a backup that fails part way, the lock. `EtagTest` (group `etag`): ETags, 304s and no-cache/no-store. `AccessTest` (group `access`): the skip link first on every page.
