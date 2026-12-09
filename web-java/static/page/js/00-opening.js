(function () {
'use strict';
var EMBEDDED = JSON.parse(document.getElementById('data').textContent), PIECES_IN = null;
var ADDONS = __ADDONS__;   // the add-ons installed (web-java/user-additional-features/): the server puts each one's parts into this page and says which are here
var ADDON_NAMES = { 'timeline-chart': 'The timeline chart', 'writing-desk': 'The writing desk', 'scene-board': 'The scene board', storylines: 'Storylines', connections: 'The connections page', 'ai-agents': 'AI agents', pictures: 'Pictures' };
function needAddon(id) {   // a place that needs an add-on that isn't installed: says so, as Pixel Studios does ("Contact the app administrator to get it.")
  if (ADDONS[id]) return true;
  var what = ADDON_NAMES[id] || 'This feature', msg = SERVER === null ? 'This copy was made without ' + what.charAt(0).toLowerCase() + what.slice(1) + '.' : what + ' cannot connect. Contact the app administrator to get it.';   // (a viewable copy has no administrator of its own: review 2026-12-09 #27)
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
var SERVER = __SERVER__;   // in a browser: { story, img } from `scriptorium.py --serve`, or { web: true, story } from the static web version (folder on the author's device); otherwise null
var NATIVE = !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.tl);   // inside the Mac app
var APP = NATIVE || !!SERVER;   // can this page edit and save? (a read-only copy opened from a file cannot)
var PREFS = {};
if (SERVER) {
  try { PREFS = JSON.parse(localStorage.getItem('scriptorium:prefs:' + SERVER.story) || '{}') || {}; } catch (e) { PREFS = {}; }
} else if (NATIVE) PREFS = window.__TL_PREFS || {};
function imgUrl(f) { return SERVER ? (SERVER.web ? window.WS.imgUrl(SERVER.story, f) : SERVER.img + encodeURIComponent(f)) : 'tlimg://x/' + f; }
function download(name, text, type) {
  var a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' }));
  a.href = u;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
}
function serverPost(url, body, headers) { return fetch(url, { method: 'POST', credentials: 'same-origin', headers: Object.assign({ 'X-TL': '1', 'Content-Type': 'text/plain;charset=utf-8' }, headers || {}), body: body }); }   // a request to the local server (its answer as it came)
function serverApi(url, body, headers) {
  return serverPost(url, body, headers)
    .then(function (r) { return r.json().catch(function () { return { error: 'The server answered with something unexpected.' }; }); });
}
function hideReauth() { var b = document.getElementById('reauthBar'); if (b) b.remove(); }
function askReauth(msg) {   // Google Drive: the sign-in ran out (about an hour); nothing is lost, the page asks once and saves again
  if (document.getElementById('reauthBar')) return;
  if (window.WS && window.WS.prepareDrive) window.WS.prepareDrive();   // ready before the click, so the sign-in window is not blocked
  var bar = document.createElement('div'); bar.id = 'reauthBar'; bar.setAttribute('role', 'alert');
  bar.style.cssText = 'position:fixed;left:50%;bottom:58px;transform:translateX(-50%);z-index:200;display:flex;gap:12px;align-items:center;max-width:92vw;padding:10px 14px;border-radius:12px;background:var(--surface-1);color:var(--text-primary);border:1px solid var(--critical);box-shadow:0 8px 30px rgba(0,0,0,.35);font:13.5px/1.4 system-ui,sans-serif';
  var t = document.createElement('span'); t.textContent = 'Your Google sign-in has run out, so your last change is not saved yet.'; bar.appendChild(t);
  var b = document.createElement('button');
  b.type = 'button';
  b.textContent = 'Sign in again';
  b.className = 'btn';
  b.style.cssText = 'font-weight:600;white-space:nowrap';
  b.addEventListener('click', function () {
    window.WS.reauth(SERVER.story.split('/')[0]).then(function () {
      hideReauth();
      toApp(msg);
    }, function (e) { t.textContent = e && e.name === 'AbortError' ? 'The sign-in was closed before it finished. Press Sign in again.' : ((e && e.message) || 'Signing in did not work. Try again.'); });
  });
  bar.appendChild(b); document.body.appendChild(bar);
}
function toApp(msg) {   // everything the page asks of its host: save, pictures, files to keep, settings, going back to the stories
  if (SERVER) {   // both browser versions: files are downloaded, settings kept by the browser
    if (msg.type === 'export') { download(msg.name, msg.json, 'application/json'); return true; }
    if (msg.type === 'exportText') { download(msg.name, msg.text, msg.ext === 'html' ? 'text/html' : 'text/markdown'); return true; }
    if (msg.type === 'prefs') { try { localStorage.setItem('scriptorium:prefs:' + SERVER.story, msg.json); } catch (e) {} return true; }
  }
  if (SERVER && SERVER.web) {   // the static web version: the story lives in a folder on the author's computer, read and written by webstore.js
    switch (msg.type) {
      case 'save': window.WS.ready().then(function () { return window.WS.save(SERVER.story, msg); }).then(function (j) {
        if (j.ok) {
          hideReauth();
          window.__tlSaved(true, '', j.time, j);
        } else {
          window.__tlSaved(false, j.error || 'the story could not be saved', '', j);
          if (j.reauth) askReauth(msg);
        }
      }, function () { window.__tlSaved(false, 'the folder could not be used', ''); });
      return true;
      case 'image': window.WS.ready().then(function () { return window.WS.addImage(SERVER.story, msg.ext, msg.data); }).then(function (j) { window.__tlImage(msg.token, !!j.ok, j.ok ? j.name : (j.error || 'failed')); }, function () { window.__tlImage(msg.token, false, 'the folder could not be used'); });
      return true;
      case 'versions': window.WS.versions(SERVER.story, msg.paths).then(function (l) { window.__tlVersions(msg.token, l); }, function () { window.__tlVersions(msg.token, []); });
      return true;
      case 'version': window.WS.readVersion(SERVER.story, msg.path, msg.name).then(function (t) { window.__tlVersion(msg.token, t); }, function () { window.__tlVersion(msg.token, null); });
      return true;
      case 'exportView': window.WS.viewableCopy(msg.json).then(function (html) {
        if (html) download(msg.name, html, 'text/html');
        else toast('The viewable copy could not be made.');
      });
      return true;
      case 'home': confirmLeave(function () { location.href = location.pathname; }); return true;
      case 'resave': saveToApp(); return true;
      default: return true;
    }
  }
  if (SERVER) {
    var enc = encodeURIComponent(SERVER.story);
    switch (msg.type) {
      case 'save': serverApi('/api/save/' + enc, JSON.stringify(msg)).then(function (j) {
        if (j.ok) { window.__tlSaved(true, '', j.time, j); } else window.__tlSaved(false, j.error || 'the story could not be saved', '', j);
      }, function () { window.__tlSaved(false, 'the local server cannot be reached (is it still running?)', ''); });
      return true;
      case 'image': serverApi('/api/image/' + enc, JSON.stringify({ ext: msg.ext, data: msg.data })).then(function (j) { window.__tlImage(msg.token, !!j.ok, j.ok ? j.name : (j.error || 'failed')); }, function () { window.__tlImage(msg.token, false, 'the local server cannot be reached'); });
      return true;
      case 'versions': serverApi('/api/versions/' + enc, JSON.stringify({ paths: msg.paths })).then(function (j) { window.__tlVersions(msg.token, j.versions || []); }, function () { window.__tlVersions(msg.token, []); });
      return true;
      case 'version': serverApi('/api/version/' + enc, JSON.stringify({ path: msg.path, name: msg.name })).then(function (j) { window.__tlVersion(msg.token, typeof j.text === 'string' ? j.text : null); }, function () { window.__tlVersion(msg.token, null); });
      return true;
      case 'exportView': serverPost('/api/viewable/' + enc, msg.json).then(function (r) {
        if (!r.ok) throw new Error('no');
        return r.text();
      }).then(function (html) { download(msg.name, html, 'text/html'); }, function () { toast('The viewable copy could not be made.'); });
      return true;
      case 'home': confirmLeave(function () { location.href = '/'; }); return true;
      default: return true;
    }
  }
  try { window.webkit.messageHandlers.tl.postMessage(msg); return true; } catch (e) { return false; }
}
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

