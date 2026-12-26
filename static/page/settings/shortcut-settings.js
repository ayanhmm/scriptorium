/* ---------- Site Settings ▸ Shortcuts: each shortcut's keys, which can be changed (as in Pixel Studios). The shortcuts themselves are in core/shortcuts.js ---------- */
var KEYS_TAKEN = ['mod+c', 'mod+x', 'mod+v', 'mod+a', 'tab', 'shift+tab', 'enter', 'space', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'backspace', 'delete'];   // what a page needs for itself
var FIXED_KEYS = [['Bold, italic, underline, while writing', ['mod+b', 'mod+i', 'mod+u']], ['Close what is open', ['escape']]];
function shortcutLines(redraw) {   // [words, its keys], for the settings window's list
  var out = SHORTCUTS.map(function (s) { return [s.what, shortcutKeys(s, redraw)]; });
  return out.concat(FIXED_KEYS.map(function (f) { return [f[0], h('span', { 'class': 'ss-keys' }, f[1].map(function (c) { return h('kbd', { text: comboShow(c) }); }).concat([h('span', { 'class': 'ss-fixed', text: 'always' })]))]; }));
}
function shortcutKeys(s, redraw) {
  var keys = keysOf(s), box = h('span', { 'class': 'ss-keys', 'data-keys': s.cmd }), again = function () { KEYCAPTURE = null; redraw('keys:' + s.cmd); };
  keys.forEach(function (c) {
    var x = h('button', { type: 'button', 'class': 'ss-keyx', 'aria-label': 'Remove ' + comboShow(c) + ' from ' + s.what, title: 'Remove this key', text: '✕' });
    x.addEventListener('click', function () { setKeys(s.cmd, keys.filter(function (k) { return k !== c; })); again(); });
    box.appendChild(h('kbd', {}, [h('span', { text: comboShow(c) }), x]));
  });
  if (!keys.length) box.appendChild(h('span', { 'class': 'ss-fixed', text: 'no key' }));
  var said = h('span', { 'class': 'ss-keysaid', role: 'status' }), add = h('button', { type: 'button', 'class': 'ss-addkey', 'aria-label': 'Add a key for ' + s.what, text: '＋ Add key' });
  add.addEventListener('click', function () {
    if (KEYCAPTURE) { again(); return; }
    add.textContent = 'Press the keys…'; add.classList.add('on'); said.textContent = '';
    KEYCAPTURE = function (c) {
      if (!c || keys.indexOf(c) >= 0) { again(); return; }
      var other = keysUsedBy(c, s.cmd), taken = KEYS_TAKEN.indexOf(c) >= 0;
      if (other || taken) { add.textContent = '＋ Add key'; add.classList.remove('on'); said.textContent = comboShow(c) + (taken ? ' is needed by the page itself' : ' is taken: ' + other.what); return; }
      setKeys(s.cmd, keys.concat([c])); again();
    };
  });
  add.addEventListener('blur', function () { if (KEYCAPTURE) { KEYCAPTURE = null; add.textContent = '＋ Add key'; add.classList.remove('on'); } });
  box.appendChild(add);
  if (KEYMAP.hasOwnProperty(s.cmd)) {
    var own = h('button', { type: 'button', 'class': 'ss-keyback', 'aria-label': 'Give ' + s.what + ' its own keys back', title: 'Back to ' + (s.keys.map(comboShow).join(', ') || 'no key'), text: '↺' });
    own.addEventListener('click', function () { setKeys(s.cmd, null); again(); });
    box.appendChild(own);
  }
  box.appendChild(said);
  return box;
}
SITE_SETTINGS.push({ id: 'shortcuts', group: 'shortcuts', heading: 'Shortcuts', when: function () { return !!SITE.server; },   // (a read-only copy has no shortcuts to change)
  tip: 'Every shortcut can have other keys, or several. Press ＋ Add key, then the keys you want (Esc cancels); ✕ takes one away, ↺ gives the first ones back.\n\nA browser keeps a few keys for itself, such as those for a new tab or a new window: those never reach the page. A single letter without ' + (ON_MAC ? '⌘ or ⌥' : 'Ctrl or Alt') + ' works too, except while you type in a box.\n\nThey are kept in this browser, for every story.',
  rows: function (redraw) { return shortcutLines(redraw); } });
