/* ---------- drop-downs with more than 12 choices are searchable (item 5, after Pixel Studios' js/dialogs/list-search.js) ----------
   Pressing such a <select> (or Space, Enter, Alt+Down or a letter on it) opens a list with a search box on top instead of the plain
   menu. Typing narrows it (é matches e, and the other way round); the arrows, Page Up/Down, Home and End move, Enter picks, Escape
   or Tab closes. The real <select> stays underneath: picking sets its value and sends "input" and "change", so all the code wired to
   it keeps working. Inside a dialog the list opens inside it; it opens upward when there is more room above, and is never wider
   than the window (a phone). A select with data-plain, multiple or size keeps the plain menu. textMatches() is the search the
   connections page's Add menu uses too. */
var SEL_SEARCH_MIN = 12;   // more than 12 choices: the searchable list
var FOLD_MORE = { 'ø': 'o', 'æ': 'ae', 'œ': 'oe', 'ß': 'ss', 'đ': 'd', 'ł': 'l', 'ı': 'i', 'þ': 'th', 'ð': 'd' };
function foldText(s) {   // lower case without accents: "Élise" → "elise" (pure: checked under node)
  return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[øæœßđłıþð]/g, function (c) { return FOLD_MORE[c]; });
}
function textMatches(q, text) {   // every word typed is somewhere in the text, accents and capitals aside
  var t = foldText(text);
  return foldText(q).split(/\s+/).filter(Boolean).every(function (w) { return t.indexOf(w) >= 0; });
}
// a key in the open list: where the highlight goes (at, of n shown) and what happens ('pick', 'close', 'tab' or '')
function selPopKey(key, at, n, page) {
  page = page || 10;
  var last = Math.max(0, n - 1), go = function (i) { return { at: n ? Math.max(0, Math.min(last, i)) : 0, act: '' }; };
  if (key === 'ArrowDown') return go(at + 1);
  if (key === 'ArrowUp') return go(at - 1);
  if (key === 'PageDown') return go(at + page);
  if (key === 'PageUp') return go(at - page);
  if (key === 'Home') return go(0);
  if (key === 'End') return go(last);
  if (key === 'Enter') return { at: at, act: n ? 'pick' : '' };
  if (key === 'Escape') return { at: at, act: 'close' };
  if (key === 'Tab') return { at: at, act: 'tab' };
  return null;   // anything else is typing
}
// where the list goes for a select at r ({top, bottom, left, width}) in a window vw × vh: below unless there is more room above
function selPlace(r, vw, vh) {
  var below = vh - r.bottom - 8, above = r.top - 8, up = below < 240 && above > below;
  var width = Math.min(Math.max(r.width, 240), vw - 12), left = Math.max(6, Math.min(r.left, vw - width - 6));
  return { up: up, left: left, width: width, top: up ? null : r.bottom + 2, bottom: up ? vh - r.top + 2 : null, maxHeight: Math.max(120, Math.min(380, up ? above : below)) };
}
function selSearchable(sel) { return !!sel && sel.tagName === 'SELECT' && !sel.multiple && !sel.disabled && !(sel.size > 1) && sel.dataset.plain == null && sel.options.length > SEL_SEARCH_MIN; }
var SEL_POP = null;
function closeSelPop(back) { var p = SEL_POP; if (!p) return; SEL_POP = null; p.el.remove(); p.sel.setAttribute('aria-expanded', 'false'); if (back) p.sel.focus(); }
function openSelPop(sel, typed) {
  closeSelPop();
  var opts = Array.prototype.map.call(sel.options, function (o) { return { v: o.value, t: o.textContent.trim(), g: o.parentElement.tagName === 'OPTGROUP' ? o.parentElement.label : '', dis: o.disabled || (o.parentElement.tagName === 'OPTGROUP' && o.parentElement.disabled), hid: o.hidden }; }).filter(function (o) { return !o.hid; });
  var named = sel.getAttribute('aria-label') || (sel.labels && sel.labels[0] && sel.labels[0].textContent.trim()) || sel.title || 'the choices', uid = 'selpop' + Date.now();
  var q = h('input', { type: 'search', 'class': 'sel-q', placeholder: 'Search ' + opts.length + ' choices…', 'aria-label': 'Search ' + named, role: 'combobox', 'aria-expanded': 'true', 'aria-autocomplete': 'list', 'aria-controls': uid, autocomplete: 'off', spellcheck: 'false' });
  var list = h('div', { 'class': 'sel-list no-cap', id: uid, role: 'listbox', 'aria-label': named });
  var el = h('div', { 'class': 'sel-pop' }, [q, list]);
  (sel.closest('dialog') || document.body).appendChild(el);
  var at = 0, shown = [];
  var place = function () {
    var p = selPlace(sel.getBoundingClientRect(), window.innerWidth, window.innerHeight);
    el.style.left = p.left + 'px'; el.style.width = p.width + 'px'; el.style.maxHeight = p.maxHeight + 'px';
    el.style.top = p.up ? '' : p.top + 'px'; el.style.bottom = p.up ? p.bottom + 'px' : '';
    el.classList.toggle('up', p.up);
  };
  var draw = function () {
    shown = opts.filter(function (o) { return textMatches(q.value, o.t + ' ' + o.g); });
    at = Math.max(0, Math.min(at, shown.length - 1));
    list.replaceChildren(); var g = null;
    shown.forEach(function (o, i) {
      if (o.g && o.g !== g) list.appendChild(h('div', { 'class': 'sel-g', role: 'presentation', text: o.g }));
      g = o.g;
      var d = h('div', { 'class': 'sel-o' + (o.v === sel.value ? ' cur' : '') + (i === at ? ' at' : '') + (o.dis ? ' dis' : ''), role: 'option', id: uid + 'o' + i, 'aria-selected': i === at ? 'true' : 'false', 'data-i': String(i), text: o.t || ' ' });
      if (o.dis) d.setAttribute('aria-disabled', 'true');
      list.appendChild(d);
    });
    if (!shown.length) list.appendChild(h('div', { 'class': 'sel-none muted', text: 'Nothing matches.' }));
    if (shown.length) q.setAttribute('aria-activedescendant', uid + 'o' + at); else q.removeAttribute('aria-activedescendant');
    var cur = list.querySelector('.at'); if (cur) { var b = list.getBoundingClientRect(), r = cur.getBoundingClientRect(); if (r.top < b.top) list.scrollTop -= b.top - r.top; else if (r.bottom > b.bottom) list.scrollTop += r.bottom - b.bottom; }
  };
  var pick = function (o) {
    if (!o || o.dis) return;
    closeSelPop(true);
    if (sel.value !== o.v) { sel.value = o.v; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); }
  };
  at = Math.max(0, opts.findIndex(function (o) { return o.v === sel.value; }));
  if (typed) { q.value = typed; at = 0; }
  place(); draw();
  list.addEventListener('mousedown', function (ev) { ev.preventDefault(); var d = ev.target.closest('[data-i]'); if (d) pick(shown[Number(d.getAttribute('data-i'))]); });
  q.addEventListener('input', function () { at = 0; draw(); });
  var key = function (ev) {   // (called by the page's first keydown listener below, before any other: Escape closes only this list, not a dialog or menu under it)
    var k = selPopKey(ev.key, at, shown.length); if (!k) return;
    if (k.act === 'tab') { closeSelPop(false); sel.focus(); return; }   // (Tab then moves on from the select, as it would from the menu)
    ev.preventDefault(); ev.stopPropagation();
    if (k.act === 'pick') pick(shown[k.at]);
    else if (k.act === 'close') closeSelPop(true);
    else { at = k.at; draw(); }
  };
  sel.setAttribute('aria-expanded', 'true');
  SEL_POP = { el: el, sel: sel, place: place, key: key };
  q.focus({ preventScroll: true });
  if (typed) q.setSelectionRange(typed.length, typed.length);
  return el;
}
document.addEventListener('mousedown', function (ev) {
  var sel = ev.target.closest && ev.target.closest('select');
  if (SEL_POP && !(ev.target.closest && ev.target.closest('.sel-pop'))) { var same = SEL_POP.sel === sel; closeSelPop(false); if (same) { ev.preventDefault(); return; } }
  if (!selSearchable(sel) || ev.button !== 0) return;
  ev.preventDefault();   // not the plain menu
  sel.focus();
  openSelPop(sel);
}, true);
document.addEventListener('keydown', function (ev) {   // on a long drop-down: Space, Enter, Alt+Down or F4 open the searchable list; a letter opens it with that letter typed
  if (SEL_POP && SEL_POP.el.contains(ev.target)) { SEL_POP.key(ev); return; }
  var sel = ev.target; if (!selSearchable(sel) || ev.ctrlKey || ev.metaKey || SEL_POP) return;
  var typed = !ev.altKey && ev.key.length === 1 && ev.key !== ' ' ? ev.key : '';
  if (ev.key === ' ' || ev.key === 'Enter' || ev.key === 'F4' || (ev.altKey && ev.key === 'ArrowDown') || typed) { ev.preventDefault(); ev.stopPropagation(); openSelPop(sel, typed); }
}, true);
window.addEventListener('scroll', function (ev) { if (SEL_POP && !(ev.target.closest && ev.target.closest('.sel-pop'))) closeSelPop(false); }, true);
window.addEventListener('resize', function () { if (SEL_POP) SEL_POP.place(); });
document.addEventListener('focusin', function (ev) { if (SEL_POP && !SEL_POP.el.contains(ev.target) && ev.target !== SEL_POP.sel) closeSelPop(false); });
