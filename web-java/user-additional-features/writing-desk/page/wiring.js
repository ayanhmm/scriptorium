
// the writing desk's own buttons and keys
// pinch (and ctrl + scroll) changes the text size on the writing desk
$('#wrExit').addEventListener('click', leaveWriting);
$('#wrJump').addEventListener('click', function () { openWrJump(this); });
$('#wrSideClose').addEventListener('click', function () {
  WSIDE = null;
  WHIST = [];
  WFWD = [];
  buildWrSide();
});
$('#wrSideBack').addEventListener('click', wrBack);
$('#wrSideFwd').addEventListener('click', wrForward);
$('#wrOrder').addEventListener('change', function () { setStory($('#wrOrder').value === 'chrono'); });
(function () {
  pinchZoom($('#detail'), { get: wrZ, set: function (z, ev) { wrZoomTo(z, ev.clientY); }, pow: 1.6, k: 0.012, when: function () { return !!WR; } });
  $('#wrZoomIn').addEventListener('click', function () { wrZoomBy(1.1); }); $('#wrZoomOut').addEventListener('click', function () { wrZoomBy(1 / 1.1); });
  $('#wrZoomLbl').addEventListener('click', function () { S.wrZoom = 1; applyWrZoom(); persistPrefs(); });
  document.addEventListener('mousedown', function (ev) {   // whole script: pressing anywhere outside the scene being edited goes back to reading
    if (!WR || !WR.all || !WRE) return; var t = ev.target; if (!t || !t.closest) return;
    if (t.closest('.ncard.wr.editing, #colPop, dialog, #ask, #toast, #tip, #pFormat, #pScene, #sceneBar, #wrSide, #writeBar')) return;
    setScriptEdit(null);
  }, true);
})();
$('#wrAll').addEventListener('change', function () {
  S.wrAll = $('#wrAll').checked;
  persistPrefs();
  if (WR) {
    blurActive();
    enterWriting(WR.mid, WR.sid, true);
  }
});
$('#wrPrev').addEventListener('click', function () { writingStep(-1); });
$('#wrNext').addEventListener('click', function () { writingStep(1); });
document.addEventListener('keydown', function (ev) {
  var tg = ev.target;   // (an Esc that Search or a text box already used, closing itself, does not also leave the desk: review 2026-12-09 mac/web #33)
  if (ev.defaultPrevented || (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || (tg.closest && tg.closest('#search'))))) return;
  if (WR && ev.key === 'Escape' && !document.querySelector('#colPop, dialog[open]')) {
    ev.preventDefault();
    leaveWriting();
  }
});
