/* ---------- the top bar's buttons: their pictures, how many filters are on, and which buttons the view on screen has a use for ---------- */
function barButton(id, icon) {   // its picture: in front of its words, or alone (.sym: its name is its aria-label and hover text)
  var b = $(id); if (!b.querySelector('.line-ic')) b.insertBefore(lineIcon(icon, b.classList.contains('sym') ? 18 : 16), b.firstChild);
}
function filtersOnNow() { return S.hidden.size + S.filterOn.size + S.plotOn.size + (S.chapFocus ? 1 : 0); }
function showFiltersButton() {
  var b = $('#filtersBtn'), n = filtersOnNow(), open = !UI.collapsed.filters, old = b.querySelector('.n');
  if (old) old.remove();
  if (n) b.appendChild(h('span', { 'class': 'n', text: String(n), title: n + (n === 1 ? ' filter is on' : ' filters are on') }));
  b.classList.toggle('on', n > 0); b.setAttribute('aria-expanded', String(open));
}
function showBarFor(view) {   // the order of the scenes means something only where scenes or chapters are in a row
  if (view !== 'map') document.body.classList.toggle('nofilters', view === 'connections');   // (the filters change nothing there; the map says so itself)
  $('#storyBtn').hidden = ['chart', 'scenes', 'writing'].indexOf(view) < 0;
}
(function () {
  barButton('#searchBtn', 'search'); barButton('#filtersBtn', 'filter'); barButton('#fileBtn', 'file');
  $('#filtersBtn').addEventListener('click', function () { $('#pFilters .ph').click(); });
})();
