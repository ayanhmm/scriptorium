/* ---------- start ---------- */
openDraft();
applyMenuAddress(); buildStoryMenu(); buildEditBar(); applyCollapsed(); derive(); buildStoryBtn(); updateViewBtn(); if (PAGE) openOwnView();
renderAll(); renderArmed();
if (SERVER) setTimeout(leftLook, 1000);   // edits a closed window left
if (SERVER) setTimeout(openFromAddress, 0);   // what else the address names
if (APP && PREFS.edit) setEdit(true);
})();
