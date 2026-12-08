/* ---------- validation (version 4 of the data file; version 3 is upgraded) ---------- */
var FIELD_CSS = 'background:var(--surface-1);border:1px solid var(--ring);border-radius:8px;padding:4px 8px';   // the look of a small text box made in code
function safeColor(c, dflt) { return typeof c === 'string' && (HEXRE.test(c) || /^var\(--[a-z0-9-]+\)$/.test(c)) ? c : (dflt || 'var(--text-secondary)'); }   // a colour written into a style: never anything else (an address there would make the app contact a server)
var HEXRE = /^#[0-9a-f]{6}$/i;   // a colour as #rrggbb (used everywhere a colour is checked)
var DLRE = /^(?:\u27e6dn\u27e7([^\n]*?)\u27e6\/dn\u27e7|\u27e6d:([^\u27e7\n]{1,80})\u27e7)/;   // a dialogue line: ⟦dn⟧name⟦/dn⟧speech (the older ⟦d:Name⟧speech still reads)
var ID_RE = /^[A-Za-z0-9_-]{1,20}$/;
var DEFAULT_TABS = {   // the "columns" of the details panel; the author can rename, reorder, remove and add more
  episode: [{ id: 'premise', label: 'Premise', type: 'text' }, { id: 'plot', label: 'Plot', type: 'plot' }, { id: 'appears', label: 'Appearances', type: 'appearances' }, { id: 'foreshadow', label: 'Callbacks', type: 'foreshadow' }, { id: 'sidenotes', label: 'Side notes', type: 'notes' }],
  char: [{ id: 'premise', label: 'Premise', type: 'text' }, { id: 'aliases', label: 'Aliases', type: 'aliases' }, { id: 'appearance', label: 'Appearance', type: 'text' }, { id: 'abilities', label: 'Belongings & abilities', type: 'weapons' }, { id: 'backstory', label: 'Backstory', type: 'text' }, { id: 'notes', label: 'Notes', type: 'text' }, { id: 'sidenotes', label: 'Side notes', type: 'notes' }, { id: 'images', label: 'Pictures', type: 'images' }],
  weapon: [{ id: 'premise', label: 'Premise', type: 'text' }, { id: 'aliases', label: 'Aliases', type: 'aliases' }, { id: 'appearance', label: 'Appearance', type: 'text' }, { id: 'powers', label: 'Powers', type: 'text' }, { id: 'owners', label: 'Owners', type: 'owners' }, { id: 'notes', label: 'Notes', type: 'text' }, { id: 'sidenotes', label: 'Side notes', type: 'notes' }, { id: 'images', label: 'Pictures', type: 'images' }],
  place: [{ id: 'premise', label: 'Premise', type: 'text' }, { id: 'aliases', label: 'Aliases', type: 'aliases' }, { id: 'appearance', label: 'Appearance', type: 'text' }, { id: 'history', label: 'History', type: 'text' }, { id: 'notes', label: 'Notes', type: 'text' }, { id: 'sidenotes', label: 'Side notes', type: 'notes' }, { id: 'images', label: 'Pictures', type: 'images' }]
};
var TAB_TYPES = ['text', 'plot', 'notes', 'images', 'appearances', 'aliases', 'weapons', 'owners', 'foreshadow'], DKINDS = ['episode', 'char', 'weapon', 'place'];
var DEFAULT_GROUPS = [   // only for a file that has none: from then on the groups are part of the story's data (edit them in Groups…)
  { id: 'main', label: 'Main characters', kind: 'char', slot: 1, color: '', icon: 'circle' },
  { id: 'support', label: 'Supporting characters', kind: 'char', slot: 2, color: '', icon: 'square' },
  { id: 'antag', label: 'Antagonists', kind: 'char', slot: 3, color: '', icon: 'invtriangle' },
  { id: 'other', label: 'Others', kind: 'char', slot: 8, color: '', icon: 'ring' }
];
