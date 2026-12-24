/* ---------- panels, focus, zoom, buttons ---------- */
function applyCollapsed() {
  qa('.panel').forEach(function (p) {
    var name = p.getAttribute('data-name'); p.classList.toggle('collapsed', !!UI.collapsed[name]);
    var b = p.querySelector('.ph'); if (b) b.setAttribute('aria-expanded', UI.collapsed[name] ? 'false' : 'true');
  });
}
qa('.panel > .ph').forEach(function (b) {
  b.addEventListener('click', function () {
    var name = b.parentNode.getAttribute('data-name');
    UI.collapsed[name] = !UI.collapsed[name];
    applyCollapsed();
    persistPrefs();
  });
});
// the View menu's Focus Chart shows the tick
function setFocus(on) {
  UI.focus = on;
  document.body.classList.toggle('focus', on);
  $('#focusBtn2').textContent = on ? '⤡' : '⤢';
  toApp({ type: 'state', focus: on });
}
function setEdit(on) {
  if (!APP) return;
  S.edit = on; $('#editBtn2').setAttribute('aria-pressed', String(on)); document.body.classList.toggle('editing', on);
  showEditHint(); buildEditBar(); renderArmed(); render(); buildCast(); persistPrefs();
}
function showEditHint() { $('#pEdit').hidden = !S.edit || !!(S.board || S.rel || S.table || S.xview); }   // the Editing strip is about the chart: it shows only there
