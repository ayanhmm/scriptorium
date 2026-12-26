/* ---------- the error box, as in Pixel Studios: a red box under the top bar when something failed (a save, a request, a file that could not be read). Ordinary notices stay toasts.
   It goes by itself after ERRBOX.seconds (8), waits while the pointer is on it or the keyboard is in it, and × closes it. The same error again is shown once, with a count (×2).
   "Copy full error" copies what failed, the request, the status, the server's answer, the time and the page: never the secret (its cookie, or a ?… in an address) and never the
   story's text (no request body; of an answer only its error message). "Scriptorium isn't answering" stays until the server answers again (this page asks every few seconds).
   On every page (story, Home, Site Settings); a read-only copy has no server, so it never asks. Developer tools ▸ Show errors on screen puts page errors here too (shell/dev-tools.js). ---------- */
var ERRBOX_KEEP = 3, ERRBOX_SEEN = 10;
var ERRBOX = { seconds: 8, after: 3, list: [], seen: [], timer: null, held: false, down: false, ping: null, watch: null, drawn: '' };   // list: shown now, newest first [{ msg, n, at, detail }]; seen: the last few, for Copy page state; watch(msg, detail): Developer tools
function errorPath(p) { return String(p == null ? '' : p).split(/[?#]/)[0]; }   // an address without its ?… and #…, where a secret could be
function errorAnswer(a) {   // of the server's answer only what it said went wrong: never a story's text
  if (a == null || a === '') return '';
  var j = a;
  if (typeof a === 'string') { try { j = JSON.parse(a); } catch (e) { j = null; } }
  if (j && typeof j === 'object') return typeof j.error === 'string' ? j.error.slice(0, 500) : '';
  return /^\s*</.test(a) ? '(a page, not an answer)' : String(a).slice(0, 200);
}
function errorText(e) {   // the whole error as text, for Copy full error
  var d = e.detail || {}, ans = errorAnswer(d.answer), lines = ['Scriptorium error: ' + e.msg + (e.n > 1 ? ' (' + e.n + ' times)' : '')];
  if (d.path) lines.push('Request: ' + (d.method || 'GET') + ' ' + errorPath(d.path));
  if (d.status != null) lines.push('Status: ' + d.status);
  if (ans && ans !== e.msg) lines.push('Answer: ' + ans);
  if (d.stack) lines.push('Where: ' + String(d.stack).split('\n').slice(0, 4).map(function (l) { return errorPath(l.trim()); }).join(' | '));
  lines.push('Time: ' + new Date(e.at).toISOString() + ' (' + new Date(e.at).toLocaleString() + ')');
  lines.push('Page: ' + errorPath(typeof location === 'object' ? location.pathname : ''));
  return lines.join('\n');
}
function errorNoted(msg, detail) {   // into the lists; the same message again counts up, and keeps what was known of the request
  var now = Date.now(), same = null;
  ERRBOX.list = ERRBOX.list.filter(function (e) { if (e.msg !== msg) return true; same = e; return false; });
  if (same) { same.n++; same.at = now; if (Object.keys(detail).length) same.detail = detail; } else same = { msg: msg, n: 1, at: now, detail: detail };
  ERRBOX.list.unshift(same); ERRBOX.list.length = Math.min(ERRBOX.list.length, ERRBOX_KEEP);
  ERRBOX.seen = [same].concat(ERRBOX.seen.filter(function (e) { return e !== same; })).slice(0, ERRBOX_SEEN);
  return same;
}
function showError(msg, detail) {   // detail: { method, path, status, answer, stack } where known
  msg = String(msg == null || msg === '' ? 'Something did not work.' : msg).slice(0, 600); detail = detail || {};
  if (ERRBOX.watch) { try { ERRBOX.watch(msg, detail); } catch (x) {} }
  errorNoted(msg, detail);
  errorDraw(); errorLater(ERRBOX.seconds);
}
function errorUnsaved() { try { return typeof dirty !== 'undefined' && !!dirty; } catch (e) { return false; } }   // (the story page's own: edits not saved yet)
function errorCopy(text, btn) {
  var said = function (ok) { if (!btn) return; btn.textContent = ok ? 'Copied' : 'Could not copy'; setTimeout(function () { btn.textContent = 'Copy full error'; }, 1500); };
  var old = function () {
    var ta = document.createElement('textarea'), ok = false; ta.value = text; ta.style.cssText = 'position:fixed;left:-9999px'; document.body.appendChild(ta); ta.select();
    try { ok = document.execCommand('copy'); } catch (e) {} ta.remove(); said(ok);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { said(true); }, old); else old();
}
function errorLater(sec) {
  clearTimeout(ERRBOX.timer);
  if (ERRBOX.held) return;
  ERRBOX.timer = setTimeout(function () { ERRBOX.list = []; errorDraw(); }, sec * 1000);
}
function errorEl(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
function errorButton(cls, text, title, act) { var b = errorEl('button', cls, text); b.type = 'button'; b.title = title; b.addEventListener('click', act); return b; }
function errorPlace(box) {   // over Site Settings while it is open (what is behind a window can't be pressed), else on the page
  var d = document.getElementById('siteSettings'), at = d && d.open ? d : document.body;
  if (box.parentNode === at) return;
  at.appendChild(box);
  if (at === d) d.addEventListener('close', function () { errorPlace(box); }, { once: true });
}
function errorDraw() {
  var box = document.getElementById('errbox'), unsaved = errorUnsaved();
  var key = (ERRBOX.down ? 'down' + unsaved : '') + ERRBOX.list.map(function (e) { return e.msg + e.n; }).join('|');
  if (!ERRBOX.down && !ERRBOX.list.length) { if (box) box.hidden = true; ERRBOX.drawn = ''; ERRBOX.held = false; return; }
  if (!box) {
    box = errorEl('div'); box.id = 'errbox'; box.setAttribute('role', 'alert'); box.setAttribute('aria-live', 'assertive'); box.setAttribute('data-name', 'Error box');
    box.addEventListener('mouseenter', function () { ERRBOX.held = true; clearTimeout(ERRBOX.timer); });
    box.addEventListener('mouseleave', function () { if (!box.contains(document.activeElement)) { ERRBOX.held = false; errorLater(ERRBOX.after); } });
    box.addEventListener('focusin', function () { ERRBOX.held = true; clearTimeout(ERRBOX.timer); });
    box.addEventListener('focusout', function (ev) { if (!box.contains(ev.relatedTarget) && !box.matches(':hover')) { ERRBOX.held = false; errorLater(ERRBOX.after); } });
  }
  errorPlace(box);
  var bar = document.querySelector('#bar, #topbar'), r = bar && bar.getBoundingClientRect();
  box.style.top = ((r && r.bottom > 0 ? r.bottom : 0) + 8) + 'px';
  box.hidden = false;
  if (key === ERRBOX.drawn) return;   // nothing new: not read out again
  ERRBOX.drawn = key;
  var kids = [];
  if (ERRBOX.down) {
    var t = errorEl('div', 'eb-txt'); t.appendChild(errorEl('b', '', 'Scriptorium isn’t answering.'));
    t.appendChild(errorEl('span', '', 'It may have stopped, or the computer was asleep. This page tries again by itself.' + (unsaved ? ' Your edits are still on this page: press Save once it answers.' : '')));
    var row = errorEl('div', 'eb-item eb-down'); row.setAttribute('data-err', 'down'); row.appendChild(errorEl('span', 'eb-ic', '!')); row.appendChild(t); kids.push(row);
  }
  ERRBOX.list.forEach(function (e) {
    var t = errorEl('div', 'eb-txt'), row = errorEl('div', 'eb-item');
    t.appendChild(errorEl('b', '', 'That didn’t work')); t.appendChild(errorEl('span', 'eb-msg', e.msg));
    if (e.n > 1) t.appendChild(errorEl('span', 'eb-n', '×' + e.n));
    row.setAttribute('data-err', e.msg); row.appendChild(errorEl('span', 'eb-ic', '!')); row.appendChild(t);
    row.appendChild(errorButton('eb-copy', 'Copy full error', 'Copy the whole error (what failed, the request, the status, the answer, the time and the page) to paste somewhere', function () { errorCopy(errorText(e), this); }));
    row.appendChild(errorButton('eb-x', '×', 'Close', function () {
      ERRBOX.list = ERRBOX.list.filter(function (x) { return x !== e; }); var had = box.contains(document.activeElement); errorDraw();
      if (had && !box.hidden) { var next = box.querySelector('button'); if (next) next.focus(); } else if (had) ERRBOX.held = false;
    }));
    row.lastChild.setAttribute('aria-label', 'Close');
    kids.push(row);
  });
  box.replaceChildren.apply(box, kids);
}
/* the server: a request that could not reach it says so here (serverAnswered(false)); while it is gone this page asks again every few seconds, and the box goes once it answers */
function serverAnswered(ok) {
  if (ok === !ERRBOX.down) return;
  ERRBOX.down = !ok;
  clearInterval(ERRBOX.ping); ERRBOX.ping = null;
  if (!ok && typeof fetch === 'function') ERRBOX.ping = setInterval(function () { errorDraw(); fetch('/favicon.png', { cache: 'no-store', credentials: 'same-origin' }).then(function () { serverAnswered(true); }, function () {}); }, 4000);
  ERRBOX.drawn = ''; errorDraw();
  if (ok && typeof toast === 'function') toast('Scriptorium is answering again.');
}
