/* ---------- shortcuts, all of them in this one list, as in Pixel Studios. Each can be given other keys, or several, in Site Settings ▸ Shortcuts (page/settings/shortcut-settings.js); the choice is
   this browser's. The one listener (wireShortcuts), the menus, the buttons' hover texts and the hints all read this list, so a shortcut shown is a shortcut that works.
   A combination is written "mod+shift+z": mod is ⌘ on a Mac and Ctrl elsewhere, alt is ⌥ or Alt; then the key itself. ---------- */
var SHORTCUTS = [   // cmd: what it runs (MENU_CMDS; on Home, its own list); what: in words; keys: before anyone changes them; text: in a text box these keys type a character (é, –), so they are left alone there; notInBox: a box has its own; on: only on that page
  { cmd: 'quickopen', what: 'Go to anything: a page, a story, a character, a command', keys: ['mod+k'] },
  { cmd: 'save', what: 'Save the story', keys: ['mod+s'], on: 'story' }, { cmd: 'search', what: 'Search the story', keys: ['mod+f'], on: 'story' },
  { cmd: 'undo', what: 'Undo', keys: ['mod+z'], notInBox: true, on: 'story' }, { cmd: 'redo', what: 'Redo', keys: ['mod+shift+z'], notInBox: true, on: 'story' },
  { cmd: 'edit', what: 'Edit on or off, on the chart', keys: ['alt+e'], text: true, on: 'story' },
  { cmd: 'chart', what: 'Timeline Chart', keys: [], on: 'story' }, { cmd: 'board', what: 'Scene Board, or back to the chart', keys: ['alt+j'], on: 'story' }, { cmd: 'connections', what: 'Connections', keys: [], on: 'story' },
  { cmd: 'table', what: 'Table View, or back to the chart', keys: ['alt+t'], on: 'story' }, { cmd: 'writing', what: 'Writing Desk, or leave it', keys: ['alt+w'], on: 'story' }, { cmd: 'map', what: 'Map', keys: [], on: 'story' },
  { cmd: 'blackout', what: 'Selected character: black out, or its colour back', keys: ['alt+b'], on: 'story' }, { cmd: 'hide', what: 'Selected character: hide or show', keys: ['alt+h'], on: 'story' },
  { cmd: 'focus', what: 'Show or hide the panels', keys: ['alt+f'], on: 'story' },
  { cmd: 'zoomin', what: 'Zoom in', keys: ['alt++'], text: true, on: 'story' }, { cmd: 'zoomout', what: 'Zoom out', keys: ['alt+-'], text: true, on: 'story' }, { cmd: 'zoomfit', what: 'Fit the view in the window', keys: ['alt+0'], text: true, on: 'story' },
  { cmd: 'newstory', what: 'New story, on Home', keys: ['mod+n'], on: 'home' },
  { cmd: 'settings', what: 'Site Settings', keys: ['alt+,'], text: true }, { cmd: 'helpbuttons', what: 'Show or hide the ? buttons', keys: ['mod+shift+k'] },
  { cmd: 'hovernames', what: 'Show or hide the names on hover', keys: ['mod+shift+l'] }
];
var ON_MAC = /Mac|iPhone|iPad/.test(navigator.platform || ''), KEYCAPTURE = null, ON_KEYS = [];   // ON_KEYS: called after a change of keys, for what shows them elsewhere than in a hover text; KEYCAPTURE: while Site Settings waits for the next keys: function (combo)
var KEYMAP = (function () { try { var m = JSON.parse(siteChoice('keys') || '{}'); return m && typeof m === 'object' ? m : {}; } catch (e) { return {}; } })();   // cmd -> [combinations], only for those changed
function shortcut(cmd) { return SHORTCUTS.filter(function (s) { return s.cmd === cmd; })[0]; }
function keysOf(s) { var k = KEYMAP.hasOwnProperty(s.cmd) && KEYMAP[s.cmd]; return Array.isArray(k) ? k.filter(function (c) { return typeof c === 'string' && c; }) : s.keys; }
function setKeys(cmd, combos) {   // null: back to its own
  if (combos) KEYMAP[cmd] = combos; else delete KEYMAP[cmd];
  siteChoice('keys', JSON.stringify(KEYMAP)); showKeysOnButtons(); ON_KEYS.forEach(function (f) { f(); });
}
function keysUsedBy(combo, cmd) { return SHORTCUTS.filter(function (s) { return s.cmd !== cmd && keysOf(s).indexOf(combo) >= 0; })[0]; }
var KEY_CODES = { Equal: '+', NumpadAdd: '+', Minus: '-', NumpadSubtract: '-', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: '\'', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backquote: '`' };
function comboOf(ev) {   // the keys pressed, as a combination; '' for a lone ⌘, ⌥, ⇧
  if (!ev.key || /^(Meta|Control|Shift|Alt|AltGraph|CapsLock|Dead|Process)$/.test(ev.key) && !ev.altKey || /^(Meta|Control|Shift|Alt)/.test(ev.code || '')) return '';
  var key = ev.key.toLowerCase(), code = ev.code || '', m = /^(?:Key|Digit|Numpad)([A-Z0-9])$/.exec(code);
  if (ev.altKey || !/^[\x20-\x7e]$/.test(key) && key.length === 1) key = m ? m[1].toLowerCase() : KEY_CODES[code] || key;   // (with ⌥ held the key types something else: the key itself counts)
  if (key === '=') key = '+'; if (key === ' ') key = 'space';
  var sign = key.length === 1 && !/[a-z0-9]/.test(key);   // ⇧ is part of how ? or + is typed
  return (ev.metaKey || ev.ctrlKey ? 'mod+' : '') + (ev.altKey ? 'alt+' : '') + (ev.shiftKey && !sign ? 'shift+' : '') + key;
}
function comboShow(c) {   // as written: ⌥E, or Alt+E away from a Mac
  var m = /^(mod\+)?(alt\+)?(shift\+)?(.+)$/.exec(c), names = { '-': '−', space: 'Space', escape: 'Esc', enter: ON_MAC ? '↵' : 'Enter', arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→' };
  var key = names[m[4]] || (m[4].length === 1 ? m[4].toUpperCase() : m[4].charAt(0).toUpperCase() + m[4].slice(1));
  if (ON_MAC) return (m[2] ? '⌥' : '') + (m[3] ? '⇧' : '') + (m[1] ? '⌘' : '') + key;
  return (m[1] ? 'Ctrl+' : '') + (m[2] ? 'Alt+' : '') + (m[3] ? 'Shift+' : '') + key;
}
function keyHint(cmd) {   // the shortcut as written; '' when it has no keys, or where shortcuts do not work (a read-only copy)
  var s = SERVER ? shortcut(cmd) : null, k = s ? keysOf(s) : [];
  return k.length ? comboShow(k[0]) : '';
}
function keyNote(cmd) { var k = keyHint(cmd); return k ? ' (' + k + ')' : ''; }
function undoKey() { return keyHint('undo') || 'Undo'; }   // for "… undoes it"
function showKeysOnButtons() {   // a button's hover text ends with its shortcut (data-key="its command")
  Array.prototype.forEach.call(document.querySelectorAll('[data-key]'), function (b) {
    if (!b.hasAttribute('data-says')) b.setAttribute('data-says', b.title);
    b.title = b.getAttribute('data-says') + keyNote(b.getAttribute('data-key'));
  });
}
function shortcutOf(ev, page) {   // the command a key press asks for on this page ('story' or 'home'), or null
  var c = ev.isComposing ? '' : comboOf(ev); if (!c) return null;
  var el = ev.target, typing = !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !/^(checkbox|radio|button)$/.test(el.type) || el.isContentEditable);
  var s = SHORTCUTS.filter(function (x) { return (!x.on || x.on === page) && keysOf(x).indexOf(c) >= 0; })[0];
  if (!s) return null;
  // while typing: never a plain key, and an ⌥ key only where it is the shortcut's own and types nothing of use
  if (typing && (s.notInBox || (c.indexOf('mod+') !== 0 && (c.indexOf('alt+') !== 0 || s.text || s.keys.indexOf(c) < 0)))) return null;
  return s.cmd;
}
function wireShortcuts(page, run) {   // run(command) answers false when it has nothing to do with it
  QUICK_PAGE = { page: page, run: run };   // (the ⌘K box does the same commands: shell/quick-open.js)
  document.addEventListener('keydown', function (ev) {
    if (!KEYCAPTURE) return;
    var c = comboOf(ev); ev.preventDefault(); ev.stopImmediatePropagation(); if (!c) return;
    var done = KEYCAPTURE; KEYCAPTURE = null; done(c === 'escape' ? '' : c);
  }, true);
  document.addEventListener('keydown', function (ev) {
    if (ev.defaultPrevented) return;
    var cmd = shortcutOf(ev, page);
    if (cmd === 'quickopen') { ev.preventDefault(); openQuick(); return; }
    if (cmd && run(cmd) !== false) ev.preventDefault();
  });
  showKeysOnButtons();
}
