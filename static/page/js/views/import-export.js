/* ---------- Settings ▸ Import and export…: one small window over the page, as Site Settings is. Export and Import each have a list of what there is, a line that says
   what the chosen one does, and one button. (The File menu of the top bar held these until 2026-12-26.) ---------- */
var TRANSFER = [   // id, the heading, its button's word, and the list: [name, what it does, act(), can it be done here? (else ⌘K leaves it out)]
  { id: 'export', title: 'Export', word: 'Export', icon: 'exporting', tip: 'Makes a file from this story as it is on the page now, edits not saved yet too. Nothing is sent anywhere: this browser downloads it.', list: [
    ['A copy of the story', 'The whole story in one file (.json), to keep or to import on another computer. Pictures are not in it.', function () { exportCopy(); }],
    ['A viewable copy', 'One web page (.html) with the whole story in it. It opens with a double-click, without Scriptorium, and cannot be edited.', function () { exportViewable(); }],
    ['Story Bible or script…', 'A document to read, print or give to an AI assistant. The next window asks what to put in it.', function () { openBible(); }],
    ['Manuscript, in reading order', 'Only the scenes’ text, chapter by chapter, as readers meet it (.md).', function () { compileManuscript('read'); }],
    ['Manuscript, in chronological order', 'Only the scenes’ text, in the order things happen in the story (.md).', function () { compileManuscript('chrono'); }]] },
  { id: 'import', title: 'Import', word: 'Import…', icon: 'importing', tip: 'Brings something into this story. Nothing is written until you press Save, and Undo takes it back.', list: [
    ['A copy of a story', 'A file made with Export, or a whole-story backup (.json). It takes the place of what is in this story.', function () { $('#fileIn').click(); }],
    ['Agent suggestions', 'What an AI agent suggests for this story, as a list of changes. You tick the ones to keep.', function () { if (needAddon('ai-agents')) openSuggestions(); }, function () { return !missingAddon('ai-agents'); }]] }
];
function transferRow(part, done) {
  var pick = h('select', { id: 'tr-' + part.id, 'aria-label': 'What to ' + part.id }, part.list.map(function (x, i) { return h('option', { value: String(i), text: x[0] }); }));
  var says = h('p', { 'class': 'ss-said', 'aria-live': 'polite' }), go = h('button', { type: 'button', 'class': 'btn primary', 'data-transfer': part.id }, [lineIcon(part.icon, 16), h('span', { text: part.word })]);
  var show = function () { says.textContent = part.list[pick.value][1]; };
  pick.addEventListener('change', show); show();
  go.addEventListener('click', function () { var act = part.list[pick.value][2]; done(); act(); });
  return h('section', { 'class': 'tr-part', 'aria-label': part.title }, [h('div', { 'class': 'help-line' }, [h('b', { text: part.title }), helpButton(part.tip, { label: 'About: ' + part.title })]), h('div', { 'class': 'tr-line' }, [pick, go]), says]);
}
function openTransfer() {
  if (!SERVER) return;   // (a read-only copy has nothing to export from or import into)
  closePop();
  var d = $('#dlgTransfer');
  if (!d) {
    d = h('dialog', { id: 'dlgTransfer', 'class': 'ss-win', 'aria-labelledby': 'trTitle' });
    siteWindow(d, 'trTitle', 'Import and export');
    TRANSFER.forEach(function (part) { d.appendChild(transferRow(part, function () { d.close(); })); });
    document.body.appendChild(d);
  }
  if (!d.open) d.showModal();
  d.querySelector('select').focus();
}
function transferCommands() {   // for the ⌘K box: [words, act, can it be done now?]
  var out = [['See unsaved changes', openReview, function () { return dirty; }], ['Import and export…', openTransfer], ['Restore a previous version…', openRestore]];
  TRANSFER.forEach(function (part) { part.list.forEach(function (x) { out.push([part.title + ': ' + x[0], x[2], x[3]]); }); });
  return out;
}
