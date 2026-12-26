// Item 2, Sort in a story: the cast list and the Table View by name; only shown so: the story's own order never changes, nothing is unsaved
const T = window.__tlTest;
const castIds = () => qa('#cast .crow').map(r => r.getAttribute('data-id'));
const pickIn = async (box, words) => { const m = q(box + ' .pm-menu[data-menu="sort"]'); m.open = true; await wait(50); qa(box + ' .pm-menu[data-menu="sort"] .pm-opt').find(b => b.textContent.indexOf(words) >= 0).click(); await wait(250); };
// ==== on every page
await wait(400);
await openCast();   // Cast and its groups start folded: opened as a person would
const ents = JSON.stringify(T.data().entities.map(e => e.id)), weps = JSON.stringify(T.data().weapons.map(w => w.id)), start = castIds();
ck('the cast list has a Sort button, on Story order', !!q('#castTools .pm-menu[data-menu="sort"]') && q('#castTools [data-menu="sort"] .pm-opt.on').getAttribute('data-id') === 'story');
await pickIn('#castTools', 'Name Z–A');
const za = castIds();
ck('Name Z–A sorts the names inside each group', za.slice(0, 3).join() === 'Tomas,Pip,Mira' && za.slice(3, 5).join() === 'Sister Ione,Brann' && za.length === start.length);
await pickIn('#castTools', 'Name A–Z');
ck('Name A–Z', castIds().slice(0, 3).join() === 'Mira,Pip,Tomas');
ck('the story keeps its own order of characters and belongings, and nothing is unsaved', JSON.stringify(T.data().entities.map(e => e.id)) === ents && JSON.stringify(T.data().weapons.map(w => w.id)) === weps && !T.dirty());
await pickIn('#castTools', 'Story order');
ck('Story order shows them as the story keeps them again', castIds().join() === start.join());
keep('ents', ents);
await goTo('table');
// ==== next page
await until(() => q('#tableView .tbar select'));
const sel = q('#tableView .tbar select'), opt = Array.from(sel.options).find(o => o.value.indexOf('col:') === 0);
sel.value = opt.value; sel.dispatchEvent(new Event('change', { bubbles: true })); await wait(300);
qa('#tableView .tbar label.tog input').slice(-1)[0].click(); await wait(300);   // also the items where it is empty: every name is listed
const names = kind => qa('#tableView tbody tr').filter(tr => tr.children[0].textContent === kind).map(tr => tr.children[1].textContent);
const before = names('Character');
ck('a column of the table lists every character', before.length === 8);
await pickIn('#tableView .tbar', 'Name Z–A');
const after = names('Character');
ck('the table sorts its rows by name, each kind on its own', JSON.stringify(after) === JSON.stringify(before.slice().sort((a, b) => b.localeCompare(a))));
ck('and the story is left as it was', JSON.stringify(T.data().entities.map(e => e.id)) === kept('ents') && !T.dirty());
await pickIn('#tableView .tbar', 'Story order');
note();
return JSON.stringify({ checks });
