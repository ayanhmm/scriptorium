// 11 (fourth review): applying agent suggestions, then saving, writes only what changed (texts read for the comparison are not let go while the window is open)
const T = window.__tlTest;
try {
await wait(400);
T.keepTexts(1);   // (as in a long story: only one text kept in memory)
window.__tlMenu('suggestions'); await until(() => q('#dlgSug'));
qa('#dlgSug .sugset')[0].click(); await until(() => q('#dlgSugSet'), 8000);
await wait(500);
qa('#dlgSugSet .sugrow input[type=checkbox]').forEach(c => { if (c.checked) c.click(); });   // nothing ticked but one addition
const elda = qa('#dlgSugSet .sugrow').find(r => /Add .*Elda/.test(r.textContent)); if (elda) elda.querySelector('input').click();
q('#sugApply').click(); await wait(500);
T.save(); await saved();
ck('after applying one suggestion and saving, the save went through', !T.dirty());
} catch (e) { ck('ERROR ' + e.message, false); }
note();
