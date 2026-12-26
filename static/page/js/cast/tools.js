/* ---------- the Cast list ---------- */
function setHint(text) { var el = $('#editbar .hint'); if (el) el.textContent = text; }
function hintText() {   // where things stand, in a few words; how it is done is behind the "?" beside it (editHelp)
  if (!APP) return 'This is a read-only copy.';
  var e = S.armed && entOf(S.armed);
  return e ? 'Placing ' + e.name + ': click the chart where they are.' : 'Pick someone in the Cast list, then click the chart.';
}
function editHelp() {
  return 'Pick someone in the Cast list on the left, or click their line. Then click the chart: the column is the chapter, the row is where they were. Until you place them again, they stay there. The bottom row means gone from there on.\n\nYou can also drag a name from the Cast list onto the chart, or drag a mark to move that position. ' + (ON_MAC ? '⌥' : 'Alt') + '-click a solid mark to remove it.\n\nFor a belonging, click a row for where it was, or a character’s mark to say who holds it.'
    + (keyHint('undo') ? '\n\n' + keyHint('undo') + ' takes back the last change.' : '');
}
function updateHint() { setHint(hintText()); }
function toggleFollow(id) { S.sel = id; openCastGroupOf(id); if (S.follow.has(id)) S.follow.delete(id); else S.follow.add(id); render(); buildCast(); }
var visWords = { show: 'Shown', black: 'Shown, blacked out', hide: 'Hidden', out: 'Not in the filter' };
function visState(id) { return S.hiddenEnt.has(id) ? 'hide' : (S.blackEnt.has(id) ? 'black' : 'show'); }   // blacked-out and hidden are separate flags; hidden wins
var toastTimer = null;
function toast(msg) {
  var n = $('#toast');
  n.textContent = msg;
  n.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { n.hidden = true; }, Math.min(15000, Math.max(1900, 1900 + 55 * (String(msg).length - 30))));   // long enough to read: a longer message stays longer (review 2026-12-09 mac/web #36)
}
function selected(key) {
  var e = S.sel ? entOf(S.sel) : null;
  if (!e) toast('Click a character’s line (or a name in the Cast list) first, then press ' + key + '.');
  return e;
}
function afterVisChange(e) { persistPrefs(); derive(); renderAll(); }
function toggleBlackSelected() {   // ⌥B: blacked out <-> in colour
  var e = selected(keyHint('blackout')); if (!e) return;
  if (S.hiddenEnt.has(e.id)) { S.hiddenEnt.delete(e.id); S.blackEnt.add(e.id); }
  else if (S.blackEnt.has(e.id)) S.blackEnt.delete(e.id); else S.blackEnt.add(e.id);
  afterVisChange(e); toast(e.name + (S.blackEnt.has(e.id) ? ': blacked out' : ': back in colour'));
}
function toggleHideSelected() {   // ⌥H: hidden <-> shown (a blacked-out character comes back blacked out)
  var e = selected(keyHint('hide')); if (!e) return;
  if (S.hiddenEnt.has(e.id)) S.hiddenEnt.delete(e.id); else S.hiddenEnt.add(e.id);
  afterVisChange(e); toast(e.name + (S.hiddenEnt.has(e.id) ? ': hidden' : (S.blackEnt.has(e.id) ? ': shown, blacked out' : ': shown')));
}
function cycleVis(id) {   // the box in the Cast list: shown -> blacked out -> hidden -> shown
  var s = visState(id);
  if (s === 'show') S.blackEnt.add(id); else if (s === 'black') S.hiddenEnt.add(id); else { S.hiddenEnt.delete(id); S.blackEnt.delete(id); }
  persistPrefs(); derive(); renderAll();
}
