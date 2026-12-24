// Review 2026-12-24: what is removed leaves nothing pointing at it (a belonging carried, a chapter in a name's stretch)
const T = window.__tlTest; window.confirm = () => true;
const D = () => T.data(), plot = k => Object.keys(D().details[k].scenes)[0], scs = m => D().details['episode:' + m].scenes[plot('episode:' + m)];
const menuPick = async t => { const b = qa('#colPop .mi, #colPop button, #colPop [role=menuitem]').find(x => x.textContent.indexOf(t) >= 0); b.click(); await wait(150); };
try {
await wait(500);
// a belonging removed: nobody carries it any more
D().entities[0].arms = [{ w: 'Silver compass', m: 'm1' }, { w: 'Salt-iron knife', m: 'm2' }]; T.edit(); T.flush();
T.remove('weapon', 'Silver compass'); T.flush();
ck('a removed belonging is carried by nobody', JSON.stringify(D().entities[0].arms) === '[{"w":"Salt-iron knife","m":"m2"}]');
// a chapter removed: names used in it, and belongings carried from it, go with it (characters, belongings and locations alike)
D().weapons[0].aliases = [{ name: 'The knife', m: 'm3', to: 'm3' }]; D().places[0].aliases = [{ name: 'Old harbour', m: 'm1', to: 'm3' }, { name: 'The ruins', m: 'm3', to: 'm5' }];
D().entities[0].aliases = [{ name: 'The girl', m: 'm3' }]; D().entities[0].arms = [{ w: 'Salt-iron knife', m: 'm3', to: 'm3' }, { w: 'Salt-iron knife', m: 'm1', to: 'm3' }];
T.edit(); T.flush();
q('#toolsBtn') ? q('#toolsBtn').click() : window.__tlMenu('x'); await wait(150); await menuPick('Chapters…');
const row = qa('#dlgMoments tr').find(r => { const i = r.querySelector('input[type=text]'); return i && i.value === 'The salt road'; });
qa('button', row); Array.from(row.querySelectorAll('button')).find(b => /Remove|✕/.test((b.getAttribute('aria-label') || '') + b.textContent + b.title)).click(); await wait(200); T.flush();
ck('(chapter 3 is gone)', !D().moments.some(m => m.id === 'm3'));
ck('a belonging’s name used only in a removed chapter goes', !D().weapons[0].aliases);
ck('a location’s names keep the chapters that are left: up to the one before, or from the one after', JSON.stringify((D().places[0].aliases || []).map(a => [a.name, a.m, a.to])) === '[["Old harbour","m1","m2"],["The ruins","m4","m5"]]');
ck('a character’s name used from it to the end starts at the next chapter', JSON.stringify((D().entities[0].aliases || []).map(a => [a.name, a.m, a.to || ''])) === '[["The girl","m4",""]]');
ck('a belonging carried only in it goes, one carried until it is carried until the chapter before', JSON.stringify(D().entities[0].arms) === '[{"w":"Salt-iron knife","m":"m1","to":"m2"}]');
qa('dialog[open]').forEach(d => d.close());
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
