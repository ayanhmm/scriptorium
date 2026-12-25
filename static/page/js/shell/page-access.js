/* ---------- reading the page without sight or a mouse (after Pixel Studios' js/ui/page-access.js), on every page that wears the shell:
     1. the skip link ("Skip to the page"): the first stop of Tab, so the left menu and the top bar don't come first; it puts the focus on the page itself
     2. every open window (<dialog>) is named by its heading (aria-labelledby), whoever made it and whatever it shows now
   The tab's title of a story page ("Scenes · <story>") is set with the story's name (saving/undo.js: updateTitle). ---------- */
function mainOfPage() {   // what the page is: the main part on screen (a story has one for each view; only one shows), else a part marked data-skip-to (the table, the writing desk's panel)
  var all = Array.prototype.slice.call(document.querySelectorAll('main')).concat(Array.prototype.slice.call(document.querySelectorAll('[data-skip-to]')));
  for (var i = 0; i < all.length; i++) if (!all[i].hidden && all[i].getClientRects().length) return all[i];
  return document.getElementById('app') || document.querySelector('main');
}
function skipToPage(ev) {   // a plain #… link would change the address a story's page reads, so the focus is moved here
  if (ev) ev.preventDefault();
  var m = mainOfPage(); if (!m) return;
  if (!m.hasAttribute('tabindex')) m.setAttribute('tabindex', '-1');
  m.focus();
}
(function () {
  var skip = document.querySelector('.skip-link');
  if (skip) skip.addEventListener('click', skipToPage);
  var pending = false;
  function nameDialogs() {   // aria-labelledby wins over the aria-label a window was made with, so the name follows what it shows
    pending = false;
    Array.prototype.forEach.call(document.querySelectorAll('dialog[open]'), function (d) {
      var hd = d.querySelector('h1, h2, h3');
      if (!hd) { d.removeAttribute('aria-labelledby'); return; }
      if (!hd.id) hd.id = 'dlgTitle' + Math.random().toString(36).slice(2, 8);
      if (d.getAttribute('aria-labelledby') !== hd.id) d.setAttribute('aria-labelledby', hd.id);
    });
  }
  function soon() { if (!pending) { pending = true; requestAnimationFrame(nameDialogs); } }
  new MutationObserver(function (muts) {   // (a window's insides are drawn again while it stays open)
    for (var i = 0; i < muts.length; i++) {
      var t = muts[i].target;
      if (muts[i].type === 'attributes' || (t instanceof Element && t.closest('dialog[open]'))) { soon(); return; }
    }
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
  nameDialogs();
})();
