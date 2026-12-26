# web

All the addresses. `RequestExecutor` takes every request (this computer only; errors still get an answer); `Router` asks each `Route` in turn; `Routes` puts them in order. A route reads the request, calls a feature's `api`, and sends the answer. The `/api/stories/…` addresses are in [stories/](stories/README.md); the user's guide, `/guide`, in [guide/](guide/README.md); `Route` itself is in `http`, so both can use it. `TestRoute` is there only for the checks (`SCRIPTORIUM_CHECKS=1`).
- RequestExecutor.SlowRequests: a request slower than server.json's `slowRequestMs` (1000; 0 = off) writes one line to the log file (A2).
- RateLimit.java: how many requests one caller may make in a minute (all, and heavy work); over it, 429 with Retry-After.
- backup/: Site Settings ▸ Storage's /api/backup/… ([backup/README.md](backup/README.md)); the backup sent back in is read a little at a time, as Router's "streaming" routes.
With one add-on on its own (item 30), `StoriesScreenRoute` sends `/` to that tool on the story changed last (making the example story when there is none), and `StoryRoute` sends any other view's page to it.
