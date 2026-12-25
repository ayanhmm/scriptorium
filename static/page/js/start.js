/* ---------- start ---------- */
openDraft();
buildStoryMenu(); buildEditBar(); applyCollapsed(); derive(); buildStoryBtn(); updateViewBtn(); renderAll(); renderArmed();
// in a browser: open on what the address names, and follow Back / Forward
if (SERVER) { window.addEventListener('popstate', applyViewAddress); setTimeout(openFromAddress, 0); }
if (APP && PREFS.edit) setEdit(true);
})();
