/* ---------- the "?" of the top bar: what the view on screen is for and how to use it. A view that is an add-on says its own (VIEW_HELP.<key> in its folder). ---------- */
var VIEW_HELP = {   // the view's name in the address -> its words (a function: the keys in them follow Site Settings ▸ Shortcuts)
  chart: function () {
    var zoom = keyHint('zoomin') ? ' (' + keyHint('zoomin') + ' and ' + keyHint('zoomout') + ')' : '';
    return 'Who was where, chapter by chapter. Rows are locations, columns are chapters, and every line is a character. Dashed lines are belongings.\n\nPoint at a mark to see who is there; click a line or a name to pick it out from the others. Click a chapter or a location to open its details.\n\nPinch to zoom, or use − and +' + zoom + '. Drag a location by its name to move its row.'
      + (APP ? '\n\nTo change where someone is: press Edit, pick them in the Cast list, then click the chart.' : '');
  },
  table: function () { return 'The story as text. Where everyone is: each chapter with the locations used in it and who is there.\n\nOr pick one column (Premise, Notes…) to read it side by side for every character, location or chapter. Click a row to open it.'; }
};
function viewHelp() { var f = VIEW_HELP[viewKey()]; return f ? f() : 'Use the left menu to go to another view of the same story.'; }
function viewHelpLinks() {
  var out = [];
  if (viewKey() === 'chart') out.push(['What the lines and marks mean →', function () { openHelp('legend'); }]);
  if (SERVER) out.push(['Shortcuts →', function () { openSettings('shortcuts'); }]);
  return out;
}
(function () {
  $('#barTitle').after(helpButton(viewHelp, { id: 'capBtn', label: 'How this view works', links: viewHelpLinks }));
  $('#wrChap').parentNode.appendChild(helpButton(viewHelp, { label: 'How the writing desk works', links: viewHelpLinks }));
})();
function emptyNote(words, help) { return withHelp(h('span', { 'class': 'muted', text: words }), help); }   // nothing here yet, in a few words; how to begin is behind the "?"
