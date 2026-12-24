/* ---------- which view is showing (the writing desk itself is an add-on: user-additional-features/writing-desk/) ---------- */
var WR = null, wrTimer = 0, WR_TOTAL = { key: '', n: 0 };
function viewName() { var xv = addonView(); return WR ? 'Writing Desk' : xv ? xv.name : S.rel ? 'Connections' : S.board ? 'Scene Board' : S.table ? 'Table View' : 'Timeline Chart'; }
// “Legend and help” explains the chart's lines and marks, so only the timeline chart shows it
function updateViewBtn() {
  showEditHint();
  var v = storyViews().filter(function (x) { return x.key === viewKey(); })[0];
  sideMenuAt(viewKey());
  $('#viewTitle').textContent = v.title;
  $('#viewPic').className = 'rail-pic tint' + v.tint; $('#viewPic').replaceChildren(lineIcon(v.icon, 16));
  $('#capBtn').hidden = v.key !== 'chart';
  scheduleViewUrl();
}
