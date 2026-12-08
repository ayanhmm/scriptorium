// The fourth review's medium fixes (2026-12-08): undo across Import a Copy, a damaged chart file, a key that is not an entry's, a premise not read yet
const T = window.__tlTest, saved = () => until(() => !T.dirty() && /^Saved /.test(T.status()), 10000);
try {
await wait(600);
// 18. a file whose key is "__proto__" changes nothing outside the story
ck('a description file with the key __proto__ did not change every object in the page', ({}).text === undefined && ({}).appears === undefined);
// 14. a damaged chart file: named at opening, and a save that rewrites it goes through (the damaged copy is kept among its versions)
const d = T.data(), pl = d.places[0].id;
d.keys.push({ e: 'Tomas', m: 'm1', p: pl }); T.edit(); T.flush(); T.save(); await saved();
ck('a save that rewrites the damaged chart file goes through (no "Unexpected end of JSON input")', !T.dirty() && !/JSON/.test(T.status()));
// 13. delete Mira (never opened), Import a Copy, undo back past the delete, save: her text is still on disk
ck('Mira has not been read yet', T.unread('char:Mira'));
T.remove('char', 'Mira'); T.flush();
const whole = JSON.parse(await T.whole()); whole.meta.title = 'Imported copy';
const imp = await T.importCopy(whole);
for (let i = 0; i < 6 && !T.data().entities.some(e => e.id === 'Mira'); i++) { window.__tlMenu('undo'); await wait(300); }
ck('undo brought Mira back, as not read yet (never as empty)', imp === true && T.data().entities.some(e => e.id === 'Mira') && T.unread('char:Mira'));
T.save(); await saved();
ck('and it saves', !T.dirty());
} catch (e) { ck('ERROR ' + e.message, false); }
note();
