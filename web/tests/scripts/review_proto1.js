// Review 2026-12-09 mac/web #8: a location named "Constructor" or "toString" and a line of text that is just "constructor" save like any other; a belonging
// named "toString" (a word the page uses itself, and its id) is refused with a plain message, never a save that fails with "duplicate … name"
const T = window.__tlTest;
const openTool = async (label, id) => { q('#toolsBtn').click(); await wait(150); qa('#colPop .mi, #colPop button, #colPop [role=menuitem]').find(x => x.textContent.trim().indexOf(label) === 0).click(); await until(() => q(id) && q(id).open, 3000); };
const addIn = async (id, label, name) => { const inp = q(id + ' input[aria-label="' + label + '"]'); inp.value = name; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.parentElement.querySelector('button').click(); await wait(200); };
try {
await wait(400);
await openTool('Locations…', '#dlgPlaces'); await addIn('#dlgPlaces', 'New location', 'Constructor'); await addIn('#dlgPlaces', 'New location', 'toString'); q('#dlgPlaces').close();
T.data().details['char:Mira'].text.premise = 'He said:\nconstructor\nhasOwnProperty';
T.edit(); T.flush(); T.save(); await saved();
ck('#8 a story with locations "Constructor" and "toString" and a line "constructor" saves', T.data().places.some(p => p.name === 'toString') && !T.dirty() && /^Saved /.test(T.status()));
await openTool('Belongings…', '#dlgWeap'); await addIn('#dlgWeap', 'New belonging', 'toString'); q('#dlgWeap').close();
ck('#8 adding a belonging called "toString" is refused (it would stop every save)', !T.data().weapons.some(w => w.id === 'toString'));
T.data().entities.push({ id: 'constructor', group: T.data().entities[0].group }); T.edit(); T.flush(); T.save(); await wait(800);
ck('#8 a story that holds a character "constructor" (from a file) says plainly why it can\'t be saved', /uses itself/.test(T.status()));
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
