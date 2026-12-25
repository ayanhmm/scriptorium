# http

`Http`: one request and its answer, shared by `web` and the add-ons. Uses only `util`.

**Files the browser may keep (item 12, after Pixel Studios):** `Http.sendTagged` gives a file an `ETag` from its content and answers `304` with no body when the browser already has it (`If-None-Match`). Website pages, `/config.js` and `/site.js` say `no-cache` (asked each time, so an update shows on the next load); pictures, clips and icons keep their max-age; a story's pictures are `private, no-cache`. Anything made fresh for each request (the stories screen, a story's pages, Site Settings, everything under `/api/`) keeps `send()`'s `no-store`, with no tag.

**Large files (item 19):** `Http.sendStream` sends a file a little at a time (a backup of everything), and `bodyLength` gives a request's Content-Length, for a route that reads its body itself.
