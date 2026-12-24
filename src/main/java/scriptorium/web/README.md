# web

All the addresses. `RequestExecutor` takes every request (this computer only; errors still get an answer); `Router` asks each `Route` in turn; `Routes` puts them in order. A route reads the request, calls a feature's `api`, and sends the answer.
