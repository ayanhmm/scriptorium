// Review 2026-12-09 mac/web #2: a merge window stays open while a text is read; choosing in the window keeps that text (it was saved empty), on screen and on disk
const T = window.__tlTest, CH = 'index/chapters.json';
const theirs = async (path, change) => { const r = await T.host({ op: 'read', path }); const o = JSON.parse(r.text); change(o); o._by = 'Priya'; o._parent = r.fp; return T.host({ op: 'write', path, text: JSON.stringify(o, null, 1) }); };
try {
await wait(500);
await theirs(CH, o => { o.moments.find(m => m.id === 'm2').title = 'Priya’s title'; });
T.data().moments.find(m => m.id === 'm2').title = 'My title'; T.edit(); T.flush(); T.save();
await until(() => q('#dlgConflicts') && q('#dlgConflicts').open, 8000);
ck('(the merge window is open)', !!q('#dlgConflicts') && q('#dlgConflicts').open);
await T.load(['char:Mira']); await wait(300);
const before = JSON.stringify(T.data().details['char:Mira'].text || {});
ck('(Mira\'s text was read while the window was open)', /net-mender/.test(before));
q('#confDone').click(); await saved();
ck('#2 after choosing in the window, Mira\'s text read meanwhile is still in the story', /net-mender/.test(JSON.stringify(T.data().details['char:Mira'].text || {})));
const disk = JSON.parse((await T.host({ op: 'read', path: 'bodies/char--Mira.json' })).text || '{}');
ck('#2 and on disk her text was not saved empty', /net-mender/.test(JSON.stringify(disk)));
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
