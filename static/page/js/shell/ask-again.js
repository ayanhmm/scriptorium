/* ---------- asking the server, on every page of the site (Home, Site Settings, a story) ---------- */
// a request that waits and asks again when the server says too many requests in a minute (429, Retry-After): what was typed stays on the page meanwhile, so nothing is lost
function fetchKept(url, opts, tries) {
  return fetch(url, opts).then(function (r) {
    serverAnswered(true);   // (the error box: "Scriptorium isn't answering" goes)
    if (r.status !== 429 || (tries || 0) >= 20) return r;
    var wait = Math.min(60, Math.max(1, parseInt(r.headers.get('Retry-After'), 10) || 5));
    return new Promise(function (ok) { setTimeout(ok, wait * 1000); }).then(function () { return fetchKept(url, opts, (tries || 0) + 1); });
  }, function (e) { serverAnswered(false); throw e; });   // it could not be reached: the error box says so until it answers
}
