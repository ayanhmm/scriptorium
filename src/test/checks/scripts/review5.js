// The fourth review's fixes (2026-12-08): deleting, renaming onto a deleted name, renaming by capitals only, and limits that refuse instead of cutting
const T = window.__tlTest;
const there = () => T.data().weapons.some(w => w.id === 'Silver compass');
// ==== on every page
await wait(400);
// 7. a belonging deleted before its text was read, then a save, then Undo: it comes back with its text
ck('the Silver compass and Mira have not been read yet', T.unread('weapon:Silver compass') && T.unread('char:Mira') && T.unread('char:Tomas'));
T.remove('weapon', 'Silver compass'); T.flush(); T.save(); await saved();
ck('the deletion is saved', !T.dirty() && !there());
// (its connection went with it, so Undo first goes to the Connections page)
await goMenu('undo');
// ==== next page
ck('Undo shows where the change is: the Connections page', T.viewKey() === 'connections' && !there());
for (let i = 0; i < 4 && !there(); i++) { window.__tlMenu('undo'); await wait(300); }
const sc = T.data().details['weapon:Silver compass'];
ck('Undo brings it back with its text', !!sc && /\S/.test(JSON.stringify((sc.text || {}).powers || '')) && !T.unread('weapon:Silver compass'));
T.save(); await saved();
// 8. delete Mira (never opened), then rename Tomas to Mira: Mira's file gets Tomas's text, never the deleted Mira's
T.remove('char', 'Mira'); T.flush();
const rn = await T.rename('char', 'Tomas', 'Mira'); T.flush();
const nm = T.data().details['char:Mira'];
ck('renaming onto the deleted name keeps the renamed one’s own text', rn === true && !!nm && /Tomas own text/.test(JSON.stringify(nm.text || {})));
T.save(); await saved();
ck('and it is saved', !T.dirty());
// 1. a rename that changes only capitals
const r1 = await T.rename('char', 'Mira', 'MIRA'); T.flush(); T.save(); await saved();
ck('a rename by capitals only is saved without a merge window', r1 === true && !T.dirty() && !document.querySelector('dialog[open]'));
// 12. a 601st callback link is not cut: the save says so, and nothing is lost
const d = T.data(), keep = (d.links || []).slice();
for (let i = 0; i < 601; i++) d.links.push({ id: 'lx' + i, a: { m: 'm1' }, b: { m: 'm2' }, note: '' });
T.edit(); T.flush(); T.save(); await wait(800);
ck('601 callback links: the save is refused, saying why', T.dirty() && /^NOT SAVED/.test(T.status()) && /callback links/.test(T.status()) && T.data().links.length === keep.length + 601);
d.links = keep; T.edit(); T.flush(); T.save(); await saved();
ck('back within the limit, it saves', !T.dirty());
note();
