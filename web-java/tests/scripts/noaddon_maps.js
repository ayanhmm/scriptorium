// The maps add-on taken out (user-additional-features/maps/ missing): View has no Map, ?view=map shows the chart, and the story keeps its maps when it saves.
const T = window.__tlTest;
try {
await wait(400);
const addonsLine = (Array.from(document.scripts).map(s => s.textContent).join('\n').match(/var ADDONS = (\{[^;]*\});/) || [])[1] || '';
ck('the page is told maps are not installed (and the others are)', addonsLine !== '' && !/"maps"/.test(addonsLine) && /"scene-board"/.test(addonsLine));
ck('the story still has its map (nothing is taken out of it)', (T.data().maps || []).length === 1 && T.data().maps[0].shapes.length === 2);
q('#viewBtn').click(); await wait(200);
ck('View has no Map', !qa('#colPop .mi, #colPop button, #colPop [role=menuitem]').some(x => /Map/.test(x.textContent) && !/Timeline/.test(x.textContent)));
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(100);
ck('none of the maps add-on\'s code is in the page', !Array.from(document.scripts).some(s => /function buildMap\(|function mapDescribe\(/.test(s.textContent)));
T.data().meta.title = 'Saved without the maps add-on'; T.edit(); T.save(); await saved();
ck('saving works as before, and keeps the maps', /^Saved /.test(T.status()) && !T.dirty() && (T.data().maps || []).length === 1);
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
