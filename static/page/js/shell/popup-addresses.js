/* ---------- a pop-up window is in the address too: ?popup=chapters, or ?popup=settings.saving (after the dot: which part, or which thing, it shows).
   Opening such an address opens that window again. Each page lists its own windows in POPUPS; a window that asks a question about this moment
   (Save the changes?, a merge) is not listed, as it means nothing later. ---------- */
var POPUPS = {};   // name in the address -> { el: the window's id, open(part) }. The window's data-part says the part; data-popup its name, when one window serves two.
function popupShows(id) { var e = document.getElementById(id); return !!e && (e.tagName === 'DIALOG' ? e.open : !e.hidden); }
function popupNow() {   // the pop-up on screen, as the address says it, or ''
  var out = '';
  Object.keys(POPUPS).forEach(function (name) {
    var id = POPUPS[name].el; if (!popupShows(id)) return;
    var e = document.getElementById(id), as = e.getAttribute('data-popup');
    if (!as || as === name) out = name + (e.getAttribute('data-part') ? '.' + e.getAttribute('data-part') : '');
  });
  return out;
}
function openPopup(want) {   // from an address; a name nobody knows does nothing
  var i = (want || '').indexOf('.'), name = i < 0 ? want || '' : want.slice(0, i), part = i < 0 ? '' : want.slice(i + 1);
  if (POPUPS.hasOwnProperty(name)) POPUPS[name].open(part);
}
function popupPart(id, part) { var e = document.getElementById(id); if (part) e.setAttribute('data-part', part); else e.removeAttribute('data-part'); }
function watchPopups(changed) {   // changed() after any window opens, closes or shows another part
  new MutationObserver(changed).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open', 'data-part'] });
  new MutationObserver(changed).observe(document.body, { childList: true });   // (one made for one use is taken off the page when it closes)
}
