/* ---------- which view is showing (the writing desk itself is an add-on: user-additional-features/writing-desk/) ---------- */
var WR = null, wrTimer = 0, WR_TOTAL = { key: '', n: 0 };
function viewName() { var xv = addonView(); return WR ? 'Writing Desk' : xv ? xv.name : S.rel ? 'Connections' : S.board ? 'Scene Board' : S.table ? 'Table View' : 'Timeline Chart'; }
function updateViewBtn() {
  showEditHint();
  var v = storyViews().filter(function (x) { return x.key === viewKey(); })[0];
  sideMenuAt(viewKey());
  $('#viewTitle').textContent = v.title;
  updateTitle();   // (the tab's title names the view too)
  $('#viewPic').className = 'rail-pic tint' + v.tint; $('#viewPic').replaceChildren(lineIcon(v.icon, 16));
  closeHelpPop(); showBarFor(v.key);
  scheduleViewUrl();
}
