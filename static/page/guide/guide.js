/* ---------- the page /guide (static/guide.html): the user's guide, docs/guide/*.md, one part at a time. /guide/<part> opens that part; ?back= is where it was
   opened from (a story's page, Site Settings or Home), and its Back goes there. The parts come with the page (window.__LIB.parts: name, title, text) and are
   shown by the guide's own Markdown reader (markdown.js), as text: nothing in a .md ever runs. A story's unsaved edits wait for its page, as for Site Settings. ---------- */
var SERVER = true, LIB = window.__LIB, PARTS = LIB.parts || [], asked = new URLSearchParams(location.search), GUIDE = { part: '' };
var back = (function (b) {   // only ever a page of a story, Site Settings or Home
  return /^\/story\/[^\\]*$/.test(b) || /^\/settings(\?[^\\]*)?$/.test(b) ? b : '/';
})(asked.get('back') || '');
function guidePart(name) { return PARTS.filter(function (p) { return p.name === name; })[0] || null; }
function guideHref(name, hash) { return '/guide/' + encodeURIComponent(name) + (back !== '/' ? '?back=' + encodeURIComponent(back) : '') + (hash || ''); }
function guideLink(href) {   // a link in a part: another part (05-….md, #a place), a place in this part, or a web address; else null (its words only)
  var m = /^([A-Za-z0-9][\w.-]*?)\.md(#[\w-]+)?$/.exec(href || '');
  if (m) return guidePart(m[1]) ? { href: guideHref(m[1], m[2] ? '#' + mdSlug(m[2].slice(1).replace(/-/g, ' ')) : ''), part: m[1] } : null;
  if (/^#[\w-]+$/.test(href || '')) return { href: '#' + mdSlug(href.slice(1).replace(/-/g, ' ')) };
  if (/^https?:\/\/[^\s"'<>]+$/.test(href || '')) return { href: href };
  return null;
}
function guidePic(src) {   // one of the guide's own pictures (docs/guide/pictures/), never anything else
  var m = /^(?:\.\/)?(?:pictures\/)?([A-Za-z0-9][\w-]*(?:\.[\w-]+)*\.(?:png|jpe?g|webp|gif))$/i.exec(src || '');
  return m ? '/guide/pictures/' + encodeURIComponent(m[1]) : null;
}
function showPart(name, hash) {
  var p = guidePart(name) || PARTS[0], art = $('#guidePart');
  if (!p) { art.replaceChildren(h('p', { 'class': 'muted', text: 'The guide has no parts here (docs/guide/ is empty).' })); return; }
  GUIDE.part = p.name;
  art.replaceChildren(h('h2', { 'class': 'gd-title', id: 'gdTitle', text: p.title }), mdRender(p.text.replace(/^# .*\n+/, ''), { link: guideLink, pic: guidePic }));
  Array.prototype.forEach.call(document.querySelectorAll('#guideParts a'), function (a) {
    var on = a.getAttribute('data-part') === p.name; a.classList.toggle('on', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  document.title = p.title + ' · Guide · ' + LIB.name;
  var u = guideHref(p.name, hash || '');
  if (u !== location.pathname + location.search + location.hash) history.replaceState(history.state, '', u);   // (replaced, not added: the browser's Back still leaves the guide)
  var at = hash && document.getElementById(hash.slice(1));
  if (at) at.scrollIntoView(); else window.scrollTo(0, 0);
}
function listParts(q) {   // the parts on the left; with a search, only those that have it, each with the line that has it
  var ol = $('#guideParts'), words = (q || '').trim().toLowerCase();
  ol.replaceChildren();
  PARTS.forEach(function (p) {
    var at = words ? p.text.toLowerCase().indexOf(words) : 0;
    if (at < 0) return;
    var a = h('a', { href: guideHref(p.name), 'data-part': p.name, text: p.title }), li = h('li', {}, [a]);
    if (words) {
      var from = Math.max(0, at - 40), bit = p.text.slice(from, at + words.length + 60).replace(/\s+/g, ' ');
      li.appendChild(h('span', { 'class': 'gd-found', text: (from ? '…' : '') + bit + '…' }));
    }
    ol.appendChild(li);
  });
  if (!ol.children.length) ol.appendChild(h('li', { 'class': 'muted', text: 'Nothing in the guide has “' + q.trim() + '”.' }));
  Array.prototype.forEach.call(ol.querySelectorAll('a[data-part]'), function (a) { a.classList.toggle('on', a.getAttribute('data-part') === GUIDE.part); });
}
SITE = { server: true, root: LIB.root, writer: LIB.writer, threads: showThreads, setTheme: keepMode,
  here: function () { return back; }, guide: function (part) { showPart(part || GUIDE.part); },
  leave: function (to) { GUIDE.going = true; location.href = to; } };
$('#backLink').href = back;
if (back !== '/') $('#backLink span').textContent = back.indexOf('/settings') === 0 ? 'Back to Site Settings' : 'Back to your story';
buildSideMenu([[{ key: 'home', name: 'Home', title: 'Home: all your stories', img: '/icon-192.png', href: '/' }]]);
$('#settingsBtn').addEventListener('click', function () { openRailMenu(this, 'Settings', settingsMenu()); });
wireShortcuts('guide', function (cmd) { if (cmd === 'settings') openSettings(); else if (cmd === 'helpbuttons') showHelpButtons(siteChoice('help') === 'off'); else if (cmd === 'hovernames') showHoverNames(siteChoice('hover') === 'off'); else return false; });
(function (b) { var title = $('#guideTitle'), line = h('div', { 'class': 'help-line gd-head' }); title.replaceWith(line); line.append(title, b); })(helpButton('The guide to Scriptorium, part by part. Pick a part on the left, or search them all. Links in a part go to the other parts; Back returns to where you were.', { label: 'How the guide works' }));
$('#guideFind').addEventListener('input', function () { listParts(this.value); });
document.addEventListener('click', function (ev) {   // a part, from the list or a link in a part: shown here, the address follows
  var a = ev.target.closest && ev.target.closest('a[data-part]');
  if (!a || !plainClick(ev)) return;
  ev.preventDefault();
  var hash = (a.getAttribute('href').split('#')[1] || '');
  showPart(a.getAttribute('data-part'), hash ? '#' + hash : '');
  $('#guidePart').focus({ preventScroll: !!hash });
});
$('#guidePart').setAttribute('tabindex', '-1');
listParts('');
showPart(LIB.part, location.hash);
/* The story it was opened from may have edits not saved yet (as for Site Settings): closing the tab asks first; going back does not. */
(function () {
  var wait = false, going = false, story = /^\/story\//.test(back) || /[?&]back=%2Fstory/.test(back);
  try { wait = story && sessionStorage.getItem('scriptorium:unsaved') === '1'; } catch (e) {}
  if (!wait) return;
  $('#backLink').addEventListener('click', function (ev) { going = plainClick(ev); });
  window.addEventListener('beforeunload', function (ev) { if (!going && !GUIDE.going) { ev.preventDefault(); ev.returnValue = ''; } });
  if (!history.state) history.pushState({ guide: true }, '');   // the browser's own Back comes here first, so that it need not ask either
  window.addEventListener('popstate', function () { going = true; location.replace(back); });
})();
