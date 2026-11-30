/* The website's shared script (/site.js), for its pages with named addresses (the front page, /privacy). */
// named addresses: /<page>/<section> is that page opened at that section; links to them scroll smoothly without reloading
function siteRoutes(PAGE) {
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function target(path) { var m = /^\/([a-z]+)\/([\w-]+)\/?$/.exec(path); return m && m[1] === PAGE ? document.getElementById(m[2]) : null; }
  function go(el, smooth) { if (el && !el.hidden) el.scrollIntoView({ behavior: smooth && !calm ? 'smooth' : 'instant', block: 'start' }); }
  var t0 = target(location.pathname);
  if (t0) window.addEventListener('load', function () { go(t0); setTimeout(function () { go(t0); }, 600); });   // again once pictures above it have their size
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[href]'); if (!a || ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.shiftKey || a.target) return;
    var u = new URL(a.href, location.href); if (u.origin !== location.origin) return;
    var el = target(u.pathname); if (!el) return;
    ev.preventDefault(); history.pushState({}, '', u.pathname); go(el, true);
  });
  window.addEventListener('popstate', function () { var el = target(location.pathname); if (el) go(el, true); else window.scrollTo(0, 0); });
}
