/* ---------- writing mode: one scene, everything else out of the way ---------- */
var WR = null, wrTimer = 0;
function wrUpdate() {
  var bar = $('#writeBar');
  if (!WR || !bar) return;
  var sc = scenesOfChapter(WR.mid).filter(function (x) { return x.id === WR.sid; })[0];
  if (!sc) return;
  var wel = $('#wrWords');
  if (!wel) return;
  var n = wordCount(sc.text), txt = n + ' word' + (n === 1 ? '' : 's');
  if (WR.all) {
    var tot = 0;
    flatScenes().forEach(function (f) { tot += wordCount(f.sc.text); });
    txt += ' here · ' + tot + ' in the script';
  } wel.textContent = txt;
}
function viewName() { return WR ? 'Writing Desk' : S.rel ? 'Connections' : S.board ? 'Scene Board' : S.table ? 'Table View' : 'Timeline Chart'; }
// “Legend and help” explains the chart's lines and marks, so only the timeline chart shows it
function updateViewBtn() {
  var b = $('#viewBtn');
  if (b) b.textContent = 'View: ' + viewName() + ' ▾';
  var cb = $('#capBar');
  if (cb) cb.hidden = !!(WR || S.rel || S.board || S.table);
  scheduleViewUrl();
}
