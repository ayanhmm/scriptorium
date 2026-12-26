/* ---------- Site Settings: the categories on the left, a category's settings on the right, a search box on top. A pop-up over the page you are on, every page's
   the same; its address is ?popup=settings.<category> (the old /settings leads there). Everything in it comes from one list, SITE_SETTINGS:
     { id, group, title, tip, options: [[value, words, tip], …], pick: true for a drop-down list, get(), set(value), when(): show it here? }
     or { id, group, title, tip, text(): only told }, or { id, group, heading, tip, rows(redraw): [[words, what it says or an element], …], before(): an element or null } for a list.
   A tip is an instruction, so it is behind the "?" beside the title. More of the list: page/settings/.
   Each page says what is particular to it in SITE. The choices are this browser's, for every story. ---------- */
var SITE = {};   // server: is there one? here(): this page's address, to come back to; leave(address): goes to another page; again(): this page anew; setTheme(mode), autosave(), setAutosave(minutes), root, writer, threads(), menus()
function siteChoice(key, value) {   // read or keep one choice in the browser ('' when there is none, or the browser keeps nothing)
  try {
    if (value === undefined) return localStorage.getItem('scriptorium:' + key) || '';
    localStorage.setItem('scriptorium:' + key, value);
  } catch (e) {}
  return value || '';
}
function showBoxes() { var b = siteChoice('boxes') || 'quiet', e = document.documentElement; if (/^(quiet|plain|bar)$/.test(b)) e.setAttribute('data-boxes', b); else e.removeAttribute('data-boxes'); }
showBoxes(); document.documentElement.classList.toggle('hide-help', siteChoice('help') === 'off');
var SETTINGS_GROUPS = [['appearance', '🎨', 'Appearance'], ['saving', '💾', 'Saving'], ['stories', '📖', 'Opening stories'], ['storage', '🗂', 'Storage'], ['menus', '☰', 'Page menus'], ['shortcuts', '🎹', 'Shortcuts'], ['flags', '🚩', 'Feature flags']];
var SITE_SETTINGS = [
  { id: 'theme', group: 'appearance', title: 'Light or dark', tip: 'For every page: always light, always dark, or the same as your computer.',
    options: [['system', '◐ Auto', 'The same as your computer, and changes with it'], ['light', '☀ Light', 'Always light'], ['dark', '☾ Dark', 'Always dark']],
    get: function () { return document.documentElement.getAttribute('data-theme') || 'system'; }, set: function (v) { SITE.setTheme(v); } },
  { id: 'boxes', group: 'appearance', title: 'Text boxes', tip: 'How the boxes you type in and the drop-down lists look, on every page.\n\nQuiet mix: a list has a faint fill, a text box a dotted line under it; the box itself shows when you point at it or type.\nClassic: a box with a border around every one.\nPlain until hover: it looks like ordinary text until you point at it.\nSide bar: no box, only a thin bar on the left.\n\nSearch boxes never change.',
    options: [['', 'Quiet mix', 'A faint fill or a dotted line; the box shows on hover'], ['classic', 'Classic', 'A border around every box'], ['plain', 'Plain until hover', 'Looks like text until you point at it'], ['bar', 'Side bar', 'A thin bar on the left']],
    get: function () { return siteChoice('boxes'); }, set: function (v) { siteChoice('boxes', v); showBoxes(); } },
  { id: 'help', group: 'appearance', title: '? buttons', tip: 'Every instruction is behind a ? like this one: point at it, or click it to keep it open. Once you know your way around, you can hide them all.', options: [['', 'Show', 'A ? wherever there is something to explain'], ['off', 'Hide', 'No ? anywhere']],
    get: function () { return siteChoice('help'); }, set: function (v) { showHelpButtons(!v); } },
  { id: 'hover', group: 'appearance', title: 'Names on hover', tip: 'Point at a button or a symbol and a small label says its name and what it does. Once you know them, you can hide the labels.', options: [['', 'Show', 'A label with the name of what you point at'], ['off', 'Hide', 'No labels']],
    get: function () { return siteChoice('hover'); }, set: function (v) { showHoverNames(!v); } },
  { id: 'threads', group: 'appearance', title: 'Threads behind your stories', tip: 'The coloured lines drawn behind the cards on the Home page, and behind the guide.', when: function () { return !!SITE.server; },
    options: [['', 'Show', 'Draw them'], ['off', 'Hide', 'A plain background']], get: function () { return siteChoice('threads'); }, set: function (v) { siteChoice('threads', v); if (SITE.threads) SITE.threads(); } },
  { id: 'autosave', group: 'saving', title: 'Autosave', tip: 'Save by itself some minutes after a change, or only when you press Save.', when: function () { return !!SITE.setAutosave; },
    options: [[0, 'Off', 'Only when you press Save'], [2, '2 min', '2 minutes after a change'], [5, '5 min', '5 minutes after a change'], [10, '10 min', '10 minutes after a change']],
    get: function () { return SITE.autosave(); }, set: function (v) { SITE.setAutosave(v); } },
  { id: 'writer', group: 'saving', title: 'Your name on saves', tip: 'Taken from this computer’s account. Others who share a story’s folder see it beside what you saved.', when: function () { return !!SITE.writer; }, text: function () { return SITE.writer; } },
  { id: 'openview', group: 'stories', title: 'Open a story on', tip: 'The view you see first. A link that names a view still opens that one.', pick: true, when: function () { return !!SITE.server; },
    options: [['', 'Timeline Chart'], ['scenes', 'Scene Board'], ['connections', 'Connections'], ['table', 'Table View'], ['writing', 'Writing Desk'], ['last', 'The view I left it on']],
    get: function () { return siteChoice('openview'); }, set: function (v) { siteChoice('openview', v); } },
  { id: 'root', group: 'storage', title: 'Your stories', tip: 'The folder they are kept in, each story in a folder of its own.', when: function () { return !!SITE.root; }, text: function () { return SITE.root; } },
  { id: 'pagemenus', group: 'menus', heading: 'Page menus', tip: 'Which options the Filters, Sort and Contents menus of each page offer. Turn off the ones you never use.\n\nA filter you turn off stops filtering at once (nothing is filtered where you cannot see it); an order you turn off goes back to where the list starts; a card part you turn off shows again. Options of add-ons that are turned off are not listed.',
    before: function () { return menuRestoreButton(); }, rows: function (redraw) { return menuSettingRows(redraw); } },
  { id: 'deleted', group: 'storage', title: 'Deleted stories', tip: 'Go to the Trash with their backups and pictures. You can put them back from there.', when: function () { return !!SITE.root; }, text: function () { return 'In the Trash'; } }
];
var SETT = { group: 'appearance', q: '' };
function settingShown(s) { return !s.when || s.when(); }
function settingRow(s, redraw) {
  if (s.rows) {
    var kids = s.heading ? [h('div', { 'class': 'help-line ss-heading' }, [h('b', { text: s.heading }), helpButton(s.tip)])] : [], first = s.before && s.before();
    if (first) kids.push(first);
    return h('div', { 'class': 'ss-list', 'data-setting': s.id }, kids.concat(s.rows(redraw).map(function (r) {
      return h('div', { 'class': 'ss-line' }, [typeof r[0] === 'string' ? h('span', { text: r[0] }) : r[0], typeof r[1] === 'string' ? h('span', { 'class': 'ss-said', text: r[1] }) : r[1]]);
    })));
  }
  var side;
  if (s.text) side = h('span', { 'class': 'ss-said', text: s.text() });
  else if (s.pick) {
    side = h('select', { 'aria-label': s.title }, s.options.map(function (o) { return h('option', { value: o[0], text: o[1] }); }));
    side.value = s.get(); side.addEventListener('change', function () { s.set(side.value); });
  } else {
    side = h('div', { 'class': 'seg', role: 'group', 'aria-label': s.title }, s.options.map(function (o, i) {
      var on = String(s.get()) === String(o[0]), b = h('button', { type: 'button', 'class': on ? 'on' : '', 'aria-pressed': String(on), title: o[2] || o[1], text: o[1] });
      b.addEventListener('click', function () { s.set(o[0]); redraw(s.id, i); });
      return b;
    }));
  }
  return h('div', { 'class': 'ss-row', 'data-setting': s.id }, [h('div', { 'class': 'help-line ss-what' }, [h('b', { text: s.title }), helpButton(s.tip, { label: 'About: ' + s.title })]), side]);
}
function drawSettings(focusId, focusAt) {   // focusId, focusAt: the button just pressed, which keeps the keyboard's place when the row is drawn again
  var d = $('#siteSettings'), nav = d.querySelector('.ss-nav'), pane = d.querySelector('.ss-pane'), words = SETT.q.trim().toLowerCase();
  var groups = SETTINGS_GROUPS.filter(function (g) { return SITE_SETTINGS.some(function (s) { return s.group === g[0] && settingShown(s); }); });
  if (!groups.some(function (g) { return g[0] === SETT.group; })) SETT.group = groups[0][0];
  popupPart('siteSettings', SETT.group);
  nav.replaceChildren.apply(nav, groups.map(function (g) {
    var on = !words && g[0] === SETT.group, b = h('button', { type: 'button', 'class': 'ss-cat' + (on ? ' on' : ''), 'data-group': g[0] }, [h('span', { 'aria-hidden': 'true', text: g[1] }), h('span', { text: g[2] })]);
    if (on) b.setAttribute('aria-current', 'true');
    b.addEventListener('click', function () { SETT.group = g[0]; SETT.q = ''; d.querySelector('.ss-q').value = ''; drawSettings(); d.querySelector('.ss-cat.on').focus(); });
    return b;
  }));
  var has = function (t) { return t.toLowerCase().indexOf(words) >= 0; }, list = SITE_SETTINGS.filter(settingShown), out;
  if (words) {   // a search looks through every category, and through the lists line by line
    out = [];
    list.forEach(function (s) {
      if (!s.rows) { if (has(s.title + ' ' + s.tip + ' ' + (s.options || []).map(function (o) { return o[1]; }).join(' '))) out.push(settingRow(s, drawSettings)); return; }
      var rows = s.rows(drawSettings).filter(function (r) { return has(typeof r[0] === 'string' ? r[0] : r[0].textContent); });
      if (rows.length) out.push(settingRow({ id: s.id, rows: function () { return rows; } }));
      else if (s.heading && !s.rows(drawSettings).length && has(s.heading + ' ' + s.tip)) out.push(settingRow(s, drawSettings));   // (one with buttons and no lines: Your link, the backups)
    });
    if (!out.length) out = [h('p', { 'class': 'ss-none', text: 'Nothing is called that.' })];
  } else out = list.filter(function (s) { return s.group === SETT.group; }).map(function (s) { return settingRow(s, drawSettings); });
  pane.replaceChildren.apply(pane, out);
  if (!focusId) { pane.scrollTop = 0; return; }
  var b = focusId.indexOf('keys:') === 0 ? pane.querySelector('[data-keys="' + focusId.slice(5) + '"] .ss-addkey') : pane.querySelectorAll('[data-setting="' + focusId + '"] .seg button')[focusAt];
  if (b) b.focus({ preventScroll: true });
}
function siteWindow(d, id, title) {   // the head of a window opened from the Settings menu, and its two ways to close beside Esc
  var x = h('button', { type: 'button', 'class': 'ss-x', 'aria-label': 'Close', title: 'Close', text: '✕' });
  x.addEventListener('click', function () { d.close(); });
  d.appendChild(h('div', { 'class': 'ss-head' }, [h('h2', { id: id, text: title }), x]));
  d.addEventListener('mousedown', function (ev) {   // a press on the dimmed page behind it (not on the window's own edge)
    var r = d.getBoundingClientRect();
    if (ev.target === d && (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom)) d.close();
  });
}
function settingsParts() {
  var qIn = h('input', { type: 'search', 'class': 'ss-q', placeholder: 'Search settings…', 'aria-label': 'Search settings' });
  qIn.addEventListener('input', function () { SETT.q = qIn.value; drawSettings(); });
  return [qIn, h('div', { 'class': 'ss-wrap' }, [h('nav', { 'class': 'ss-nav', 'aria-label': 'Settings categories' }), h('div', { 'class': 'ss-pane' })])];
}
function openSettings(group) {
  if (SETTINGS_GROUPS.some(function (g) { return g[0] === group; })) SETT.group = group; else group = '';
  var d = $('#siteSettings');
  if (typeof FLAGS === 'object' && !(d && d.open)) FLAGS.rows = null;   // (read anew: another tab may have moved a switch)
  SETT.q = '';
  if (!d) {
    d = h('dialog', { id: 'siteSettings', 'class': 'ss-win', 'aria-labelledby': 'ssTitle' });
    siteWindow(d, 'ssTitle', 'Site Settings');
    settingsParts().forEach(function (e) { d.appendChild(e); });
    document.body.appendChild(d);
  }
  d.querySelector('.ss-q').value = '';
  if (typeof closePop === 'function') closePop();
  drawSettings(); if (!d.open) d.showModal();
  d.querySelector('.ss-cat.on').focus();
}
function openGuide(part) {   // the user's guide, a page of its own: /guide (static/guide.html, page/guide/); its Back returns here, and a story's unsaved edits wait
  if (!SITE.server) return;   // (a read-only copy has no server, so no guide)
  if (SITE.guide) { SITE.guide(part); return; }   // (on the guide's own page: that part)
  var to = '/guide' + (part ? '/' + encodeURIComponent(part) : '');
  SITE.leave(to + '?back=' + encodeURIComponent(SITE.here()));
}
POPUPS.settings = { el: 'siteSettings', open: openSettings };
