/* ---------- shortcuts: Option (Alt) and a key, the ones a browser leaves free. The handler (views/startup-wiring.js), the menus, the buttons' hover texts and
   the hints all read this one list, so a shortcut shown is a shortcut that works. ⌘S, ⌘F and ⌘Z are beside what they do. ---------- */
var SHORTCUTS = [   // the menu command (MENU_CMDS), the keys as pressed, the key as written; what: in words, for Site Settings; text: in a text box the key types a character of its own (é, –), so it is left alone there
  { cmd: 'edit', what: 'Edit on or off, on the chart', codes: ['KeyE'], name: 'E', text: true }, { cmd: 'board', what: 'Scene Board, or back to the chart', codes: ['KeyJ'], name: 'J' }, { cmd: 'table', what: 'Table View, or back to the chart', codes: ['KeyT'], name: 'T' },
  { cmd: 'writing', what: 'Writing Desk, or leave it', codes: ['KeyW'], name: 'W' }, { cmd: 'blackout', what: 'Selected character: black out, or its colour back', codes: ['KeyB'], name: 'B' }, { cmd: 'hide', what: 'Selected character: hide or show', codes: ['KeyH'], name: 'H' }, { cmd: 'focus', what: 'Show or hide the panels', codes: ['KeyF'], name: 'F' },
  { cmd: 'zoomin', what: 'Zoom in', codes: ['Equal', 'NumpadAdd'], name: '+', text: true, shift: true }, { cmd: 'zoomout', what: 'Zoom out', codes: ['Minus', 'NumpadSubtract'], name: '−', text: true }, { cmd: 'zoomfit', what: 'Fit the view in the window', codes: ['Digit0', 'Numpad0'], name: '0', text: true },
  { cmd: 'settings', what: 'Site Settings', codes: ['Comma'], name: ',', text: true }
];
var ON_MAC = /Mac|iPhone|iPad/.test(navigator.platform || '');
function keyHint(cmd) {   // the shortcut as written (⌥E, or Alt+E away from a Mac); '' where shortcuts do not work (a read-only copy)
  var s = SERVER ? SHORTCUTS.filter(function (x) { return x.cmd === cmd; })[0] : null;
  return s ? (ON_MAC ? '⌥' : 'Alt+') + s.name : '';
}
function keyNote(cmd) { var k = keyHint(cmd); return k ? ' (' + k + ')' : ''; }
function shortcutOf(ev) {   // the command a key press asks for, or null
  if (!ev.altKey || ev.metaKey || ev.ctrlKey) return null;
  var el = ev.target, typing = !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);
  var s = SHORTCUTS.filter(function (x) { return x.codes.indexOf(ev.code) >= 0; })[0];
  return !s || (ev.shiftKey && !s.shift) || (typing && s.text) ? null : s.cmd;
}
