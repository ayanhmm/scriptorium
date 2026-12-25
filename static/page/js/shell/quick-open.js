/* ---------- ⌘K (Ctrl+K): go to any page, story, chapter, character or setting, or do any command, by typing a few letters (after Pixel Studios' js/ui/command-palette.js).
   On every page that wears the shell. It has no list of its own: it reads the same lists as the left menu, the File, Elements and Settings menus, SHORTCUTS, SETTINGS_GROUPS and the guide,
   afresh each time it opens, so what is added there is found here. What can't be done now (a part turned off, Undo with nothing to undo) is not in it.
   A page says what is particular to it in SITE: quick() its own entries, can(command) false for a shortcut that has nothing to do now, away(address) how it is left (a story asks about unsaved edits),
   find(words) the search of its text (the box's last line). An entry: { key: for "Last used", group, label, note, icon, cmd: its shortcut, go: an address or what it does }. ---------- */
var QUICK = { el: null, all: [], shown: [], at: 0, stories: null, parts: null, failed: false }, QUICK_PER_GROUP = 8, QUICK_USED = 6, QUICK_PAGE = null;   // QUICK_PAGE: { page, run } from wireShortcuts
function quickRank(x, words) {   // how well an entry fits the words typed: lower is better, -1 not at all (pure: checked under node)
  var name = foldText(x.label), more = foldText(x.group + ' ' + (x.note || '') + ' ' + (x.also || '')), q = foldText(words).trim().replace(/\s+/g, ' '), each = q.split(' ');
  if (!q) return 0;
  if (!each.every(function (w) { return name.indexOf(w) >= 0 || more.indexOf(w) >= 0; })) return -1;
  if (name === q) return 0;
  if (name.indexOf(q) === 0) return 1;
  if ((' ' + name.replace(/[^a-z0-9\u0080-\uffff]+/g, ' ')).indexOf(' ' + q) >= 0) return 2;
  if (name.indexOf(q) >= 0) return 3;
  return each.every(function (w) { return name.indexOf(w) >= 0; }) ? 4 : name.indexOf(each[0]) >= 0 ? 5 : 6;
}
function quickFind(all, words, most) {   // the entries that fit, group by group: the group with the best match first, the best first in each, no more than `most` of a group (pure)
  var groups = [], at = {};
  all.forEach(function (x, i) {
    var r = quickRank(x, words); if (r < 0) return;
    if (!at.hasOwnProperty(x.group)) { at[x.group] = groups.length; groups.push({ name: x.group, best: r, n: groups.length, list: [] }); }
    var g = groups[at[x.group]]; g.best = Math.min(g.best, r); g.list.push({ x: x, r: r, i: i });
  });
  groups.sort(function (a, b) { return a.best - b.best || a.n - b.n; });
  return groups.map(function (g) {
    g.list.sort(function (a, b) { return a.r - b.r || a.i - b.i; });
    return { name: g.name, items: g.list.slice(0, most).map(function (o) { return o.x; }), more: Math.max(0, g.list.length - most) };
  });
}
function quickAway(to) { if (SITE.away) SITE.away(to); else location.href = to; }
function quickItems() {
  var out = SITE.quick ? SITE.quick() : [], back = document.querySelector('#backLink'), add = function (o) { out.push(o); };
  if (back && back.getAttribute('href') !== '/') add({ key: 'back', group: 'Pages', label: back.textContent.replace('←', '').trim(), icon: 'view', go: function () { back.click(); } });
  if (SITE.server && !SITE.alone && location.pathname !== '/') add({ key: 'home', group: 'Pages', label: 'Home', note: 'all your stories', icon: 'home', go: '/' });
  if (SITE.server && !SITE.alone) add({ key: 'tour', group: 'Pages', label: 'Take the tour', icon: 'tour', go: '/homepage' });
  SHORTCUTS.forEach(function (s) {
    if (s.cmd === 'quickopen' || s.cmd === 'settings' || !QUICK_PAGE || s.on && s.on !== QUICK_PAGE.page || SITE.can && !SITE.can(s.cmd)) return;
    if (!SITE.server && ['helpbuttons', 'hovernames'].indexOf(s.cmd) < 0) return;   // (a read-only copy)
    add({ key: 'do:' + s.cmd, group: 'Commands', label: s.what, cmd: s.cmd, icon: 'keyboard', go: function () { QUICK_PAGE.run(s.cmd); } });
  });
  if (!SITE.alone) (QUICK.stories || []).forEach(function (s) {
    if (s.folder === SITE.story) return;
    add({ key: 'story:' + s.folder, group: 'Stories', label: s.title || 'Untitled story', icon: 'file', go: '/story/' + encodeURIComponent(s.folder) });
  });
  SETTINGS_GROUPS.forEach(function (g) {
    if (!SITE.server && !SITE_SETTINGS.some(function (s) { return s.group === g[0] && settingShown(s); })) return;
    add({ key: 'set:' + g[0], group: 'Site Settings', label: g[2], icon: 'settings', also: 'settings', go: function () { openSettings(g[0]); } });
  });
  (QUICK.parts || []).forEach(function (p) { add({ key: 'guide:' + p.name, group: 'Guide', label: p.title, icon: 'help', also: 'help', go: function () { openGuide(p.name); } }); });
  return out;
}
/* the last entries used, on this page's story or elsewhere: their keys only, in this browser */
function quickUsedAt() { return 'quick' + (SITE.story ? ':' + SITE.story : ''); }
function quickUsed() { try { var l = JSON.parse(siteChoice(quickUsedAt()) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
function drawQuick() {
  var q = QUICK.el.querySelector('.qo-q').value, list = QUICK.el.querySelector('.qo-list'), typed = !!q.trim(), groups;
  if (typed) groups = quickFind(QUICK.all, q, QUICK_PER_GROUP);
  else {
    var ofGroup = function (n) { return QUICK.all.filter(function (x) { return x.group === n && used.indexOf(x) < 0; }); }, used = quickUsed().map(function (k) { return QUICK.all.filter(function (x) { return x.key === k; })[0]; }).filter(Boolean);
    groups = [{ name: 'Last used', items: used }, { name: 'Pages', items: ofGroup('Pages') }, { name: 'Stories', items: SITE.story ? [] : ofGroup('Stories').slice(0, QUICK_PER_GROUP) }].filter(function (g) { return g.items.length; });
  }
  if (typed && SITE.find) groups.push({ name: '', items: [{ label: 'Search the story for “' + q.trim() + '”', icon: 'search', cmd: 'search', go: function () { SITE.find(q.trim()); } }] });
  QUICK.shown = []; list.replaceChildren();
  groups.forEach(function (g, gi) {
    var box = h('div', { role: 'group', 'class': 'qo-group' });
    if (g.name) { box.setAttribute('aria-labelledby', 'qoG' + gi); box.appendChild(h('div', { 'class': 'qo-g', id: 'qoG' + gi, text: g.name })); }
    g.items.forEach(function (x) {
      var i = QUICK.shown.push(x) - 1, row = h('div', { role: 'option', 'class': 'qo-i', id: 'qo' + i }), side = keyHint(x.cmd) || x.note || (!typed && g.name === 'Last used' ? x.group : '');
      row.appendChild(lineIcon(x.icon || 'view', 18)); row.appendChild(h('span', { 'class': 'qo-l', text: x.label }));
      if (side) row.appendChild(h('span', { 'class': 'qo-n', text: side }));
      row.addEventListener('mousemove', function () { if (QUICK.at !== i) quickAt(i); });
      row.addEventListener('click', function () { quickPick(i); });
      box.appendChild(row);
    });
    if (g.more) box.appendChild(h('div', { 'class': 'qo-more', text: g.more + ' more: type another word' }));
    list.appendChild(box);
  });
  if (typed && !QUICK.shown.some(function (x) { return x.key; })) list.insertBefore(h('div', { 'class': 'qo-none', text: 'Nothing is called that. Try fewer letters.' }), list.firstChild);
  if (QUICK.failed) list.appendChild(h('div', { 'class': 'qo-more', text: 'Your other stories or the guide could not be read just now, so they are not listed.' }));
  quickAt(Math.min(QUICK.at, QUICK.shown.length - 1));
}
function quickAt(i) {
  QUICK.at = Math.max(0, i);
  Array.prototype.forEach.call(QUICK.el.querySelectorAll('.qo-i'), function (r, k) { r.classList.toggle('on', k === QUICK.at); r.setAttribute('aria-selected', String(k === QUICK.at)); });
  var on = document.getElementById('qo' + QUICK.at), q = QUICK.el.querySelector('.qo-q');
  if (on) { q.setAttribute('aria-activedescendant', on.id); on.scrollIntoView({ block: 'nearest' }); } else q.removeAttribute('aria-activedescendant');
}
function quickPick(i) {
  var x = QUICK.shown[i]; if (!x) return;
  QUICK.el.close();   // (the browser puts the keyboard back where it was; what is opened takes it from there)
  if (x.key) siteChoice(quickUsedAt(), JSON.stringify([x.key].concat(quickUsed().filter(function (k) { return k !== x.key; })).slice(0, QUICK_USED)));
  if (typeof x.go === 'string') quickAway(x.go); else x.go();
}
function quickRead(path, keep) {   // the other stories, the guide's parts: read while the box is open, and drawn when they come
  fetch(path, { credentials: 'same-origin', headers: { 'X-TL': '1' } }).then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then(keep, function () { QUICK.failed = true; }).then(function () {
    if (!QUICK.el.open) return;
    var on = QUICK.shown[QUICK.at], moved = QUICK.at > 0; QUICK.all = quickItems(); drawQuick();
    if (moved && on) QUICK.shown.some(function (x, i) { if (x.key !== on.key) return false; quickAt(i); return true; });   // (what was lit stays lit)
  });
}
function openQuick() {
  var d = QUICK.el;
  if (d && d.open) { d.close(); return; }
  if (document.querySelector('dialog[open]')) return;   // (a window asks for something first)
  if (!d) {
    var q = h('input', { type: 'search', 'class': 'qo-q', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'qoList', 'aria-autocomplete': 'list', 'aria-label': 'Go to a page or do a command', placeholder: 'Go to…', autocomplete: 'off', spellcheck: 'false' });
    d = QUICK.el = h('dialog', { id: 'quickOpen', 'aria-label': 'Go to anything' }, [
      h('div', { 'class': 'qo-top' }, [q, helpButton('Type a few letters of a page, a story, a chapter, a scene, a character, a belonging, a location, a setting, a part of the guide or a command. Accents don’t matter.\n\n↑ and ↓ choose, Enter opens, Esc closes. With nothing typed it shows the pages and what you used last.', { label: 'How this box works' })]),
      h('div', { 'class': 'qo-list', id: 'qoList', role: 'listbox', 'aria-label': 'Matches' })]);
    q.addEventListener('input', function () { QUICK.at = 0; drawQuick(); });
    q.addEventListener('keydown', function (ev) {
      var n = QUICK.shown.length;
      if (ev.isComposing) return;
      if (ev.key === 'Enter') { ev.preventDefault(); quickPick(QUICK.at); return; }
      if (!n || ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
      ev.preventDefault(); quickAt((QUICK.at + (ev.key === 'ArrowDown' ? 1 : n - 1)) % n);
    });
    d.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); d.close(); } });   // (at once, also with words typed)
    d.addEventListener('mousedown', function (ev) { if (ev.target === d) d.close(); });   // (beside the box)
    document.body.appendChild(d);
  }
  if (typeof closePop === 'function') closePop();
  closeRailMenu();
  QUICK.at = 0; QUICK.failed = false; d.querySelector('.qo-q').value = ''; QUICK.all = quickItems(); drawQuick();
  d.showModal(); d.querySelector('.qo-q').focus();
  if (!SITE.server) return;
  if (!SITE.alone) quickRead('/api/stories', function (j) { QUICK.stories = j.stories || []; });
  if (!QUICK.parts) quickRead('/api/guide', function (j) { QUICK.parts = j.parts || []; });
}
