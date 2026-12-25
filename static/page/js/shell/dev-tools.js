/* ---------- Site Settings ▸ Developer tools (item 29, after Pixel Studios' dev/ tools). Offered only where the settings file allows the built-in part "developer-tools"
   (src/main/resources/configs/features/feature-flags.json, "builtin"; the server tells each page in SERVER.builtin or __LIB.builtin; a read-only copy has neither). Three switches,
   each off at first, kept in this browser (siteChoice dev-naming, dev-pagestate, dev-errors), on every page:
   - naming:    ⌥⇧-click (Alt+Shift+click) anything to see its name (page > section > element), with Copy name and Copy as a prompt. While it is on, ⌥⇧-click does
                nothing else (the chart's ⌥-click on a mark is not reached). No shortcut in core/shortcuts.js is a click, so no key is taken.
   - pagestate: Copy page state, in the Settings menu of the left menu and in the name's pop-up: the address, pop-up, focus, unsaved edits, the last 10 requests
                (method, address without its ?…, status) and the last errors.
   - errors:    Show errors on screen: the page's own script errors and failed promises go to the error box (shell/error-box.js) too.
   A tool that is off adds no listener and keeps nothing. Nothing copied holds the secret (no cookie, no ?… of an address) or the story's text: no text box, written
   text, request body or answer is read. ---------- */
var DEVT = { applied: { naming: false, pagestate: false, errors: false }, pop: null, closer: null, calls: [], fetch: null, wrapped: null };
var DEV_CLICK = ON_MAC ? '⌥⇧-click' : 'Alt+Shift+click';
var DEV_TOOLS = [
  ['naming', DEV_CLICK + ' names what you click', DEV_CLICK + ' anything, pop-ups too, to see its name (page > section > element) and a CSS selector, with Copy name and Copy as a prompt (a ready sentence for an AI agent). While this is on, ' + DEV_CLICK + ' does nothing else. What you wrote in the story is never read or copied.'],
  ['pagestate', 'Copy page state', 'Adds Copy page state to the Settings menu in the left menu: the address, the open pop-up, unsaved edits, the last 10 requests (method, address and status only) and the last errors, for a bug report. Never the story’s text or the secret link.'],
  ['errors', 'Show errors on screen', 'The page’s own script errors, which usually go only to the browser’s console, show in the red error box too, with Copy full error.']
];
function devAllowed() { var b = (typeof SERVER === 'object' && SERVER && SERVER.builtin) || (window.__LIB && window.__LIB.builtin) || []; return b.indexOf('developer-tools') >= 0; }
function devToolOn(k) { return devAllowed() && siteChoice('dev-' + k) === 'on'; }
function devToolsApply() {
  DEV_TOOLS.forEach(function (t) {
    var k = t[0], want = devToolOn(k);
    if (DEVT.applied[k] === want) return;
    DEVT.applied[k] = want;
    if (k === 'naming') devNamingOn(want); else if (k === 'pagestate') devPageStateOn(want); else devErrorsOn(want);
  });
}
function devCopy(text, btn) {
  var said = function (ok) { if (!btn) return; var was = btn.getAttribute('data-label') || btn.textContent; btn.setAttribute('data-label', was); btn.textContent = ok ? 'Copied' : 'Could not copy'; setTimeout(function () { btn.textContent = was; }, 1500); };
  var old = function () { var ta = document.createElement('textarea'), ok = false; ta.value = text; ta.style.cssText = 'position:fixed;left:-9999px'; document.body.appendChild(ta); ta.select(); try { ok = document.execCommand('copy'); } catch (e) {} ta.remove(); said(ok); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { said(true); }, old); else old();
}
/* ---- naming: page > sections > element */
var DEV_STORY = '[contenteditable], textarea, input, select, .rich, .rte, .ncard, .dl, #dBody';   // the story's own words are here: never read
var DEV_ACTIVE = 'button, a[href], input, select, textarea, summary, label, [role=button], [role=tab], [role=menuitem], [role=checkbox], [role=switch]';
var DEV_SHOWN = 'img, svg, canvas, h1, h2, h3, h4, th, td, li, [aria-label], [title]';
function devClean(t, max) { var s = String(t == null ? '' : t).replace(/\s+/g, ' ').replace(/^[^\p{L}\p{N}"'(]+/u, '').trim(); max = max || 48; return s.length > max ? s.slice(0, max - 1).trim() + '…' : s; }
function devKindOf(el) {
  var role = el.getAttribute('role'), tag = el.tagName;
  if (role === 'tab') return 'tab'; if (/^menuitem/.test(role || '')) return 'menu item'; if (role === 'switch' || role === 'checkbox') return 'switch';
  if (tag === 'INPUT') return ({ checkbox: 'checkbox', radio: 'choice', range: 'slider', search: 'search box', button: 'button', submit: 'button' })[el.type] || 'field';
  if (tag === 'BUTTON' || role === 'button' || tag === 'SUMMARY') return 'button';
  return ({ A: 'link', SELECT: 'drop-down', TEXTAREA: 'text box', IMG: 'picture', svg: 'drawing', CANVAS: 'drawing', LABEL: 'label', TH: 'column heading', TD: 'table cell', LI: 'list item', H1: 'heading', H2: 'heading', H3: 'heading', H4: 'heading' })[tag] || (el.isContentEditable ? 'text box' : '');
}
function devLabelOf(el) {
  var t = devClean(el.getAttribute('aria-label')), story = !!el.closest(DEV_STORY);
  if (!t && el.getAttribute('aria-labelledby')) t = devClean(el.getAttribute('aria-labelledby').split(/\s+/).map(function (id) { var x = document.getElementById(id); return x && !x.closest(DEV_STORY) ? x.textContent : ''; }).join(' '));
  if (!t && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && el.labels && el.labels[0] && !el.labels[0].closest('.rich, .rte, #dBody')) { var l = el.labels[0].cloneNode(true); Array.prototype.forEach.call(l.querySelectorAll('input, select, textarea'), function (x) { x.remove(); }); t = devClean(l.textContent); }
  if (!t && !story && (/^(BUTTON|A|LABEL|SUMMARY|TH|LI|H1|H2|H3|H4)$/.test(el.tagName) || /^(tab|button|menuitem)/.test(el.getAttribute('role') || ''))) t = devClean(el.textContent);
  if (!t) t = devClean(el.getAttribute('placeholder') || el.getAttribute('title') || el.getAttribute('alt') || '');
  return t;
}
function devTargetOf(node) {
  var el = node && node.nodeType === 1 ? node : node && node.parentElement; if (!el) return null;
  if (el.ownerSVGElement) el = el.ownerSVGElement.closest('[aria-label]') || el.ownerSVGElement;
  return el.closest(DEV_ACTIVE) || el.closest(DEV_SHOWN) || el;
}
function devElementPart(el) { var t = devLabelOf(el), k = devKindOf(el); return t ? '"' + t.replace(/"/g, '\'') + '"' + (k ? ' ' + k : '') : 'unnamed ' + (k || el.tagName.toLowerCase() + ' box'); }
function devSectionsOf(el) {
  var out = [];
  for (var box = el.parentElement; box && box !== document.body && box !== document.documentElement; box = box.parentElement) {
    var s = '', head = box.querySelector(':scope > .ph .t, :scope > h1, :scope > h2, :scope > h3');
    if (box.id === 'rail') s = 'Left menu'; else if (box.id === 'bar' || box.id === 'topbar') s = 'Top bar';
    else if (box.tagName === 'DIALOG') { var h2 = box.querySelector('h1, h2, h3'); s = 'Pop-up' + (h2 && !h2.closest(DEV_STORY) ? ' "' + devClean(h2.textContent) + '"' : ''); }
    else if (box.getAttribute('role') === 'menu') s = (devClean(box.getAttribute('aria-label')) || 'A') + ' menu';
    else if (box.classList.contains('ss-row') || box.classList.contains('ss-list')) { var b = box.querySelector('b'); if (b) s = 'Setting "' + devClean(b.textContent) + '"'; }
    else if (/^(SECTION|ASIDE|NAV|MAIN)$/.test(box.tagName) || box.getAttribute('role') === 'region') s = devClean(box.getAttribute('aria-label')) || (head && !head.closest(DEV_STORY) && box.tagName !== 'MAIN' ? devClean(head.textContent) + ' panel' : '');
    if (s && s !== out[out.length - 1]) out.push(s);
  }
  return out.reverse();
}
function devPageName() { return devClean(String(document.title || '').split(' · ').reverse().join(' · '), 60) || 'Scriptorium'; }
function devNameOf(node, count) {
  var el = devTargetOf(node); if (!el) return '';
  var name = [devPageName()].concat(devSectionsOf(el).slice(-4), [devElementPart(el)]).join(' > ');
  if (count === false) return name;
  var same = Array.prototype.slice.call(document.getElementsByTagName(el.tagName), 0, 2000).filter(function (x) { return x === el || (devElementPart(x) === devElementPart(el) && devNameOf(x, false) === name); });
  return same.length > 1 ? name + ' (' + (same.indexOf(el) + 1) + ' of ' + same.length + ')' : name;
}
function devSelectorOf(node) {
  var el = devTargetOf(node); if (!el) return '';
  var one = function (sel) { try { return document.querySelectorAll(sel).length === 1; } catch (e) { return false; } }, parts = [];
  for (var x = el; x && x.nodeType === 1 && x !== document.documentElement; x = x.parentElement) {
    var p;
    if (x.id && one('#' + CSS.escape(x.id))) p = '#' + CSS.escape(x.id);
    else {
      p = x.tagName.toLowerCase() + Array.prototype.slice.call(x.classList).filter(function (c) { return !/^(on|open|show|sel|collapsed)$/.test(c); }).slice(0, 2).map(function (c) { return '.' + CSS.escape(c); }).join('');
      var sibs = x.parentElement ? Array.prototype.filter.call(x.parentElement.children, function (y) { return y.tagName === x.tagName; }) : [];
      if (sibs.length > 1) p += ':nth-of-type(' + (sibs.indexOf(x) + 1) + ')';
    }
    parts.unshift(p);
    if (p.charAt(0) === '#' || (parts.length >= 2 && one(parts.join(' > '))) || parts.length >= 7) break;
  }
  return parts.join(' > ');
}
function devPromptOf(node) {
  var el = devTargetOf(node), parts = devNameOf(el).split(' > '), what = parts.pop();
  return 'In Scriptorium, on ' + (parts.join(' > ') || devPageName()) + ', the ' + what + ' (selector ' + devSelectorOf(el) + ', page ' + location.pathname + '): <write what to change here>';
}
function devNameClose() {
  if (!DEVT.pop) return;
  DEVT.pop.remove(); DEVT.pop = null;
  if (DEVT.closer) { document.removeEventListener('pointerdown', DEVT.closer, true); document.removeEventListener('keydown', DEVT.closer, true); DEVT.closer = null; }
}
function devNameShow(node, x, y) {
  devNameClose();
  var el = devTargetOf(node); if (!el) return;
  var name = devNameOf(el), sel = devSelectorOf(el), pop = document.createElement('div'), mk = function (tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  pop.id = 'devNamePop'; pop.className = 'dev-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'The name of what you clicked');
  var head = mk('div', 'dev-head'), x0 = mk('button', 'dev-x', '×'); x0.type = 'button'; x0.title = 'Close (Esc)'; x0.setAttribute('aria-label', 'Close'); x0.addEventListener('click', devNameClose);
  head.appendChild(mk('b', '', 'Name')); head.appendChild(x0); pop.appendChild(head);
  pop.appendChild(mk('div', 'dev-name', name));
  var meta = mk('div', 'dev-meta'); meta.appendChild(mk('span', 'dev-muted', 'Selector ')); meta.appendChild(mk('code', 'dev-sel', sel)); pop.appendChild(meta);
  var row = mk('div', 'dev-btns');
  [['name', 'Copy name', 'Copy the name'], ['prompt', 'Copy as a prompt', 'Copy a ready sentence with the name, the selector and the page, for a prompt to an AI agent']].concat(devToolOn('pagestate') ? [['state', 'Copy page state', 'Copy the page’s state for a bug report']] : []).forEach(function (b) {
    var btn = mk('button', '', b[1]); btn.type = 'button'; btn.title = b[2]; btn.setAttribute('data-dev-copy', b[0]);
    btn.addEventListener('click', function () { devCopy(b[0] === 'name' ? name : b[0] === 'prompt' ? devPromptOf(el) : devPageStateText(), btn); });
    row.appendChild(btn);
  });
  pop.appendChild(row);
  document.body.appendChild(pop);
  var r = pop.getBoundingClientRect();
  pop.style.left = Math.max(8, Math.min(x + 12, innerWidth - r.width - 8)) + 'px'; pop.style.top = Math.max(8, Math.min(y + 12, innerHeight - r.height - 8)) + 'px';
  DEVT.pop = pop;
  DEVT.closer = function (e) {
    if (e.type === 'keydown') { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); devNameClose(); } return; }
    if (!pop.contains(e.target) && !(e.shiftKey && e.altKey)) devNameClose();
  };
  document.addEventListener('pointerdown', DEVT.closer, true); document.addEventListener('keydown', DEVT.closer, true);
  row.firstChild.focus();
}
function devShiftClick(e) {   // ⌥⇧-click: names the thing and does nothing else (the press, the click and what ⌥-click alone would do are all stopped first)
  if (!e.shiftKey || !e.altKey || e.button !== 0 || e.metaKey || e.ctrlKey) return;
  if (DEVT.pop && DEVT.pop.contains(e.target)) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.type === 'click') devNameShow(e.target, e.clientX, e.clientY);
}
var DEV_CLICK_EVENTS = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'dblclick', 'auxclick'];
function devNamingOn(on) { DEV_CLICK_EVENTS.forEach(function (t) { if (on) window.addEventListener(t, devShiftClick, true); else window.removeEventListener(t, devShiftClick, true); }); if (!on) devNameClose(); }
/* ---- page state */
function devPageStateOn(on) {   // the requests: window.fetch is watched only while this is on (method, address without its ?…, status)
  if (on) {
    DEVT.fetch = window.fetch;
    DEVT.wrapped = function (url, opts) {
      var m = (opts && opts.method) || 'GET', p = errorPath(typeof url === 'string' ? url : url && url.url), seen = function (st) { DEVT.calls.push({ at: Date.now(), method: m, path: p, status: st }); if (DEVT.calls.length > 10) DEVT.calls.shift(); };
      return DEVT.fetch.apply(window, arguments).then(function (r) { seen(r.status); return r; }, function (e) { seen('not answered'); throw e; });
    };
    window.fetch = DEVT.wrapped;
  } else {
    if (DEVT.wrapped && window.fetch === DEVT.wrapped) window.fetch = DEVT.fetch;
    DEVT.wrapped = null; DEVT.fetch = null; DEVT.calls = [];
  }
}
function devPageStateText() {
  var t = function (ms) { return new Date(ms).toLocaleTimeString(); }, q = new URLSearchParams(location.search), kept = [];
  ['view', 'popup', 'part'].forEach(function (k) { if (q.get(k)) kept.push(k + '=' + q.get(k)); });   // only these: a ?t=… is the secret
  var open = Array.prototype.filter.call(document.querySelectorAll('dialog'), function (d) { return d.open; })[0], f = document.activeElement;
  var lines = ['Scriptorium page state (copied ' + new Date().toLocaleString() + ')', 'Page: ' + devPageName(), 'Address: ' + location.pathname + (kept.length ? ' (' + kept.join(', ') + ')' : '')];
  var oh = open && open.querySelector('h1, h2, h3');
  lines.push('Open pop-up: ' + (open ? (oh && !oh.closest(DEV_STORY) ? devClean(oh.textContent) : 'untitled') : 'none'));
  if (f && f !== document.body && f !== document.documentElement) lines.push('Focus: ' + devNameOf(f, false));
  lines.push('Unsaved edits: ' + (errorUnsaved() ? 'yes' : 'no') + '; Scriptorium ' + (ERRBOX.down ? 'isn’t answering' : 'answers'));
  lines.push('Window: ' + innerWidth + '×' + innerHeight + ', theme ' + (document.documentElement.getAttribute('data-theme') || 'auto'));
  lines.push('Developer tools on: ' + DEV_TOOLS.filter(function (x) { return devToolOn(x[0]); }).map(function (x) { return x[1]; }).join(', '));
  lines.push(DEVT.calls.length ? 'Last ' + DEVT.calls.length + ' requests (oldest first):' : 'Requests: none since Copy page state was turned on');
  DEVT.calls.forEach(function (c) { lines.push('  ' + t(c.at) + '  ' + c.method + ' ' + c.path + '  ' + c.status); });
  lines.push(ERRBOX.seen.length ? 'Recent errors (newest first):' : 'Recent errors: none');
  ERRBOX.seen.forEach(function (e) { lines.push('  ' + t(e.at) + '  ' + e.msg + (e.n > 1 ? ' (×' + e.n + ')' : '') + (e.detail && e.detail.path ? '  [' + (e.detail.method || 'GET') + ' ' + errorPath(e.detail.path) + (e.detail.status != null ? ' ' + e.detail.status : '') + ']' : '')); });
  return lines.join('\n');
}
function devMenuItems() { return devToolOn('pagestate') ? [null, ['file', 'Copy page state', function () { devCopy(devPageStateText()); if (typeof toast === 'function') toast('The page state is copied.'); }]] : []; }   // (the Settings menu of the left menu: shell/side-menu.js)
/* ---- errors on screen */
function devOnError(e) { if (e && e.message) showError('Page error: ' + e.message, { stack: (e.error && e.error.stack) || (e.filename ? e.filename + ':' + e.lineno + ':' + e.colno : '') }); }
function devOnRejection(e) { var r = e && e.reason; showError('A promise failed: ' + ((r && r.message) || String(r)), { stack: r && r.stack }); }
function devErrorsOn(on) {
  if (on) { window.addEventListener('error', devOnError); window.addEventListener('unhandledrejection', devOnRejection); }
  else { window.removeEventListener('error', devOnError); window.removeEventListener('unhandledrejection', devOnRejection); }
}
/* ---- in Site Settings: a category of its own, before Feature flags, only where it is allowed */
SETTINGS_GROUPS.splice(Math.max(0, SETTINGS_GROUPS.map(function (g) { return g[0]; }).indexOf('flags')), 0, ['devtools', '🛠', 'Developer tools']);
DEV_TOOLS.forEach(function (t) {
  SITE_SETTINGS.push({ id: 'dev-' + t[0], group: 'devtools', title: t[1], tip: t[2], when: devAllowed, options: [['', 'Off', 'Turn it off'], ['on', 'On', 'Turn it on']],
    get: function () { return siteChoice('dev-' + t[0]); }, set: function (v) { siteChoice('dev-' + t[0], v); devToolsApply(); } });
});
SITE_SETTINGS.push({ id: 'dev-copy-state', group: 'devtools', heading: 'Copy page state now', tip: 'Copies the state of this page (Site Settings). On another page, it is in the Settings menu of the left menu.', when: function () { return devToolOn('pagestate'); },
  rows: function () { var b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = 'Copy page state'; b.title = 'Copy the page’s state for a bug report'; b.addEventListener('click', function () { devCopy(devPageStateText(), b); }); return [[b, '']]; } });
devToolsApply();
