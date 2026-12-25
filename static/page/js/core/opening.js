(function () {
'use strict';
var EMBEDDED = JSON.parse(document.getElementById('data').textContent), PIECES_IN = null;
var ADDONS = __ADDONS__;   // the add-ons whose parts the server put into this page (user-additional-features/)
var ADDON_VIEWS = [];   // main views an add-on brings (the Maps add-on's map desk): each says itself what it is, so the View menu, the address, undo and redrawing need no add-on named in the core (addOnView in views/switching.js)
var ADDON_NAMES = { 'timeline-chart': 'The timeline chart', 'writing-desk': 'The writing desk', 'scene-board': 'The scene board', storylines: 'Storylines', connections: 'The connections page', 'ai-agents': 'AI agents', pictures: 'Pictures', maps: 'Maps' };
function onOtherPage(id) { return Object.keys(VIEWS_OF).some(function (k) { return VIEWS_OF[k].addon === id && k !== PAGE; }); }   // installed, but its view is another page
function missingAddon(id) {   // why a place that needs this add-on is empty, or ''
  var what = ADDON_NAMES[id] || 'This feature', low = what.charAt(0).toLowerCase() + what.slice(1);
  if (ADDONS[id] || onOtherPage(id)) return '';
  if (SERVER === null) return 'This copy was made without ' + (id === 'ai-agents' ? what : low) + '.';   // (a viewable copy has no administrator of its own: review 2026-12-09 #27)
  if (SERVER && (SERVER.off || []).indexOf(id) >= 0) return what + (/s$/.test(what) ? ' are' : ' is') + ' turned off here. Turn it on in Site Settings ▸ Feature flags.';
  return what + ' cannot connect. Contact the app administrator to get it.';
}
function needAddon(id) {   // a place that needs an add-on that isn't installed: says so, as Pixel Studios does ("Contact the app administrator to get it.")
  if (ADDONS[id] || onOtherPage(id)) return true;
  var msg = missingAddon(id);
  if (typeof toast === 'function') toast(msg); else alert(msg);
  return false;
}
var META_F = { _by: 1, _at: 1, _parent: 1, _merged: 1 };   // what each file says about itself (who saved it, when, which version it was built on): not part of the story
var BODY_LOADED = {}, SNAPS_LOADED = {}, SCACHE = {}, PATHKEY = {}, PARAS = {}, FP = {}, MERGED = {}, WROTE = {}, FORCE = {}, DROPS = [];   // FP: each file's fingerprint as read or written; MERGED: lost saves merged in, noted on the next write; WROTE: what this page wrote, rechecked a moment later; FORCE: files to write even if unchanged; DROPS: conflicted copies to take away once merged and saved   // per entry: false = its text / snapshots are on disk but not read yet; cached word counts and previews of unread scenes; file path -> entry
var KEY_OK = /^(episode|char|weapon|place):./;   // an entry's key in its files (a key like __proto__ never becomes a property of every object); here, before the story is put together
if (EMBEDDED && EMBEDDED.__pieces === 4) {   // a story kept in layout 4 arrives as its files: put it together (the files' text is kept below as what is on disk)
  PIECES_IN = EMBEDDED;
  var pcs0 = {};
  FP = Object.assign({}, PIECES_IN.fps || {});
  Object.keys(PIECES_IN.files || {}).forEach(function (p) {
    try { pcs0[p] = JSON.parse(PIECES_IN.files[p]); } catch (e) {}
  });
  Object.keys(pcs0).forEach(function (p) {
    if (p.indexOf('entries/') === 0 && typeof pcs0[p].key === 'string' && KEY_OK.test(pcs0[p].key)) {
      var k = pcs0[p].key, nm = p.slice(8);
      PATHKEY[p] = k;
      PATHKEY['bodies/' + nm] = k;
      PATHKEY['snaps/' + nm] = k;
    if (('bodies/' + nm) in (PIECES_IN.stamps || {}) && !(('bodies/' + nm) in pcs0)) BODY_LOADED[k] = false;
    if (('snaps/' + nm) in (PIECES_IN.stamps || {}) && !(('snaps/' + nm) in pcs0)) SNAPS_LOADED[k] = false; } });
  EMBEDDED = fromPieces(pcs0); EMBEDDED.meta.layout = 4;
}
var APP_NAME = 'Scriptorium';   // the name of the product (the build takes the app's name from here); the name of the STORY is data (meta.title in data.json)
var SERVER = __SERVER__;   // the server's page: { story, img, view, … }; null in a read-only copy opened from a file
var PAGE = (SERVER && SERVER.view) || '', VIEWS_OF = (SERVER && SERVER.views) || {};   // PAGE: the view this page is ('' in a read-only copy, one page with every view); VIEWS_OF: the views the add-ons bring, each on a page of its own: { key: { addon, name, icon, tint, data } }
var APP = !!SERVER;   // can this page edit and save? (a read-only copy opened from a file cannot)
var PREFS = {};
if (SERVER) {
  try { PREFS = JSON.parse(localStorage.getItem('scriptorium:prefs:' + SERVER.story) || '{}') || {}; } catch (e) { PREFS = {}; }
}
function imgUrl(f) { return SERVER ? SERVER.img + encodeURIComponent(f) : ''; }
function download(name, text, type) {
  var a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' }));
  a.href = u;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
}
function saveText(name, ext, text) { download(name, text, ext === 'html' ? 'text/html' : 'text/markdown'); }
// a request that waits and asks again when the server says too many requests in a minute (429, Retry-After): what was typed stays on the page meanwhile, so nothing is lost
function fetchKept(url, opts, tries) {
  return fetch(url, opts).then(function (r) {
    serverAnswered(true);   // (the error box: "Scriptorium isn't answering" goes)
    if (r.status !== 429 || (tries || 0) >= 20) return r;
    var wait = Math.min(60, Math.max(1, parseInt(r.headers.get('Retry-After'), 10) || 5));
    return new Promise(function (ok) { setTimeout(ok, wait * 1000); }).then(function () { return fetchKept(url, opts, (tries || 0) + 1); });
  }, function (e) { serverAnswered(false); throw e; });   // it could not be reached: the error box says so until it answers
}
function serverPost(url, body, headers) { return fetchKept(url, { method: 'POST', credentials: 'same-origin', headers: Object.assign({ 'X-TL': '1', 'Content-Type': 'text/plain;charset=utf-8' }, headers || {}), body: body }); }   // a request to the local server (its answer as it came)
// a request about this story: GET, or POST when there is a body. Always answered: { ok: false, error } when the server can't be reached
var STORY_AT = SERVER ? '/api/stories/' + encodeURIComponent(SERVER.story) : '';
function askStory(path, body, method) {
  return fetchKept(STORY_AT + path, { method: method || (body === undefined ? 'GET' : 'POST'), credentials: 'same-origin', headers: { 'X-TL': '1', 'Content-Type': 'text/plain;charset=utf-8' }, body: body === undefined ? undefined : JSON.stringify(body) })
    .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'the server answered with something unexpected' }; }); }, function () { return { ok: false, error: 'the local server cannot be reached (is it still running?)' }; });
}
function readFileOf(path) { return askStory('/files/' + path.split('/').map(encodeURIComponent).join('/')); }   // one of the story's files as it is on disk: { ok, text (null: no such file), stamp, fp }
var NS = 'http://www.w3.org/2000/svg';
function $(s, r) { return (r || document).querySelector(s); }
function qa(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function sv(tag, attrs, parent) {
  var n = document.createElementNS(NS, tag);
  if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });   // own keys only
  if (parent) parent.appendChild(n);
  return n;
}
// something clicked with the mouse that the keyboard reaches too: in the Tab order, said to be a button, and Enter or Space does what a click does
function keyable(el, act) {
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
  if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
  el.addEventListener('keydown', function (ev) { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target === el) { ev.preventDefault(); act(ev); } });
  return el;
}
function h(tag, attrs, kids) {
  var n = document.createElement(tag);
  if (attrs) Object.keys(attrs).forEach(function (k) {   // own keys only
    if (k === 'text') n.textContent = attrs[k];
    else if (k === 'value') n.value = attrs[k];
    else if (k === 'checked') n.checked = !!attrs[k];
    else n.setAttribute(k, attrs[k]);
  });
  (kids || []).forEach(function (c) { n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
  return n;
}
function byName(a, b) { var x = a.name.toLowerCase(), y = b.name.toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function rand(n) { var s = ''; while (s.length < n) s += Math.floor(Math.random() * 16).toString(16); return s; }
function localISO() {
  var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}
function clock() {
  var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
  return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}

