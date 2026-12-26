/* ---------- the left menu: Home on top, the page's own places in the middle (a picture above its name), Saved and Settings at the bottom ---------- */
function plainClick(ev) { return !(ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button); }   // (with a key held, the browser opens the link in its own tab or window)
function sideItem(o) {   // o: { key, name (caption), title, icon or img, tint: 1–7, href, go: what a click does here, view: is it one of the story's views, cmd: its shortcut }
  var el = h(o.href ? 'a' : 'button', { 'class': 'rail-item', title: o.title || o.name });
  if (o.href) el.setAttribute('href', o.href); else el.setAttribute('type', 'button');
  if (o.id) el.id = o.id;
  if (o.cmd) { el.setAttribute('data-says', o.title); el.setAttribute('data-key', o.cmd); el.title = o.title + keyNote(o.cmd); }   // (its shortcut, whatever it is now)
  if (o.view) el.setAttribute('data-view', o.key);
  el.setAttribute('data-place', o.key);
  var pic = h('span', { 'class': 'rail-pic tint' + (o.tint || 1) });
  if (o.img) { pic.className = 'rail-pic img'; pic.appendChild(h('img', { src: o.img, alt: '' })); } else pic.appendChild(lineIcon(o.icon, 18));
  el.appendChild(pic); el.appendChild(h('span', { 'class': 'rail-cap', text: o.name }));
  if (o.go) el.addEventListener('click', function (ev) { if (!plainClick(ev)) return; ev.preventDefault(); o.go(el); });
  return el;
}
function buildSideMenu(groups) {   // groups of places, a line between them
  var nav = $('#railNav'); nav.replaceChildren();
  groups.filter(function (g) { return g.length; }).forEach(function (g, i) {
    if (i) nav.appendChild(h('div', { 'class': 'rail-sep' }));
    g.forEach(function (o) { nav.appendChild(sideItem(o)); });
  });
  $('#settingsBtn .rail-ic').replaceChildren(lineIcon('settings', 22));
}
function sideMenuAt(key) {   // the place that is open
  Array.prototype.forEach.call(document.querySelectorAll('#railNav [data-place]'), function (b) {
    var on = b.getAttribute('data-place') === key;
    b.classList.toggle('on', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
}
function showSaveButton(state, word, says, at) {   // state: saved (only its picture, and the time of the last save when there was one), unsaved, failed or busy (these say so in words too); says: the whole message, on hover
  var b = $('#saveBtn'), time = b.querySelector('.save-at');
  if (b.getAttribute('data-state') !== state) b.querySelector('.rail-ic').replaceChildren(lineIcon(state === 'busy' ? 'unsaved' : state, 22));
  b.setAttribute('data-state', state);
  b.querySelector('.save-txt').textContent = word || 'Saved';
  if (time) time.textContent = at || '';
  if (says) { b.setAttribute('data-says', says); b.title = says + (state === 'busy' ? '' : keyNote('save')); }
}
/* the small menu Settings opens, beside its button */
var RAILMENU = null;
function closeRailMenu(back) {
  if (!RAILMENU) return;
  var m = RAILMENU; RAILMENU = null;
  m.el.remove(); m.btn.setAttribute('aria-expanded', 'false');
  document.removeEventListener('mousedown', m.outside, true); document.removeEventListener('keydown', m.key, true);
  if (back) m.btn.focus();
}
function openRailMenu(btn, name, items) {   // items: [icon, words, what it does or an address], null for a line
  if (RAILMENU) { closeRailMenu(true); return; }
  if (name === 'Settings' && typeof devMenuItems === 'function') items = items.concat(devMenuItems());   // (Developer tools ▸ Copy page state, when it is on: shell/dev-tools.js)
  var el = h('div', { id: 'railMenu', role: 'menu', 'aria-label': name });
  items.forEach(function (it) {
    if (!it) { el.appendChild(h('div', { 'class': 'rail-sep', role: 'separator' })); return; }
    var link = typeof it[2] === 'string', b = h(link ? 'a' : 'button', { role: 'menuitem', 'class': 'rm-item' });
    if (link) b.setAttribute('href', it[2]); else b.setAttribute('type', 'button');
    b.appendChild(lineIcon(it[0], 18)); b.appendChild(h('span', { text: it[1] }));
    b.addEventListener('click', function () { closeRailMenu(!link); if (!link) it[2](); });
    el.appendChild(b);
  });
  document.body.appendChild(el);
  var r = btn.getBoundingClientRect();
  el.style.left = Math.round($('#rail').getBoundingClientRect().right + 8) + 'px';
  el.style.top = Math.max(8, Math.min(innerHeight - el.offsetHeight - 8, r.bottom - el.offsetHeight)) + 'px';
  var m = RAILMENU = { el: el, btn: btn };
  m.outside = function (ev) { if (!el.contains(ev.target) && !btn.contains(ev.target)) closeRailMenu(); };
  m.key = function (ev) {
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); closeRailMenu(true); return; }
    if (ev.key === 'Tab') { closeRailMenu(true); return; }
    if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
    ev.preventDefault(); ev.stopPropagation();
    var l = Array.prototype.slice.call(el.querySelectorAll('.rm-item')), i = l.indexOf(document.activeElement);
    l[(i + (ev.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length].focus();
  };
  document.addEventListener('mousedown', m.outside, true); document.addEventListener('keydown', m.key, true);
  btn.setAttribute('aria-expanded', 'true');
  el.querySelector('.rm-item').focus();
}
