/* ---------- scenes: the helpers every view uses (the scene board itself is an add-on: user-additional-features/scene-board/) ---------- */
function planTab() { return tabsFor('episode').filter(function (x) { return x.type === 'plot'; })[0]; }
function sceneSnippet(sc) { return stripLinks(sc.text || '').replace(/\s*\n\s*/g, '  ·  ').trim(); }
function openChapterScene(mid, sid) {
  var pt = planTab();
  openDetail('episode', mid);
  if (pt) {
    DT.closed.delete(sid);
    DT.flashScene = sid;
    selectTab(pt.id);
  }
}
