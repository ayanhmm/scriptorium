/* ---------- start ---------- */
buildEditBar(); applyCollapsed(); derive(); buildStoryBtn(); updateViewBtn(); renderAll(); renderArmed();
// in a browser: open on the view the address names, and follow Back / Forward
if (SERVER) {
  window.addEventListener('popstate', applyViewAddress);
  if (viewOfAddress() !== 'chart') setTimeout(applyViewAddress, 0);
  else {
    try { if (new URLSearchParams(location.search).get('view') !== 'chart') history.replaceState({ tlView: 'chart' }, '', viewHref('chart')); } catch (e) {} NAV = false;
  }
}
if (APP && PREFS.edit) setEdit(true);
})();
