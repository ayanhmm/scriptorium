/* ---------- Site Settings ▸ Storage ▸ Your link: the link that opens Scriptorium is the same at every start; Make a new link changes it (POST /api/link/new).
   The page is never told the link: it stands in the window Scriptorium runs in. This browser gets the new secret in its cookie, so open pages go on. ---------- */
var LINK = { busy: false, said: '' };
function linkMake(redraw) {
  if (LINK.busy) return;
  var drawn = function () { redraw(); var b = document.querySelector('#siteSettings [data-setting="link"] .bk-btn'); if (b) b.focus({ preventScroll: true }); };   // (the keyboard keeps its place)
  LINK.busy = true; LINK.said = 'Making a new link…'; drawn();
  fetchKept('/api/link/new', { method: 'POST', credentials: 'same-origin', headers: { 'X-TL': '1', 'Content-Type': 'text/plain;charset=utf-8' }, body: '{}' })
    .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.ok) throw new Error(j.error || 'That could not be done. Is Scriptorium still running?'); }); })
    .then(function () { LINK.said = 'Done. The old link no longer works. The new one is in the window Scriptorium runs in; this browser goes on as it is.'; }, function (e) { LINK.said = e.message; })
    .then(function () { LINK.busy = false; drawn(); });
}
function linkPanel(redraw) {
  var b = h('button', { type: 'button', 'class': 'bk-btn', title: 'The old link stops working at once', text: 'Make a new link' });
  b.addEventListener('click', function () { linkMake(redraw); });
  return h('div', { 'class': 'bk-panel' }, [h('div', { 'class': 'bk-acts' }, [b]), h('p', { 'class': 'bk-said', role: 'status', text: LINK.said })]);
}
SITE_SETTINGS.push({ id: 'link', group: 'storage', heading: 'Your link', when: function () { return !!SITE.server; },
  tip: 'The link that opens Scriptorium holds a secret, so only a browser that opened it can read your stories. It stays the same each time you start Scriptorium, so you can bookmark it.\n\nMake a new link if someone else may have seen it. The old one stops working at once: this browser goes on, any other browser has to open the new link.',
  before: function () { return linkPanel(function () { drawSettings('link', 0); }); }, rows: function () { return []; } });
