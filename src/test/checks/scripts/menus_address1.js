// Item 7, filters and order in the address: a link opens with them, an unknown id is left out, a change replaces the address (no Back step),
// a reload and Back come to the same filters, and opening such a link never changes the story or marks it unsaved
const T = window.__tlTest;
const at = n => new URLSearchParams(location.search).get(n);
const go = url => leave(() => { location.href = url; });
// ==== on every page
await wait(300);
ck('a story opens with no filters in its address', at('filter') === null && at('hide') === null);
await go('/story/story/chart?filter=f1,zzz&hide=allies&focus=nope&castsort=za');
// ==== next page
await wait(600);
ck('the link’s custom filter is on, its unknown id left out', !!qa('#filters .frow.on').find(r => r.querySelector('.pen') && /The crew/.test(r.textContent)) && at('filter') === 'f1');
ck('the group it hides is hidden', qa('#filters .frow').find(r => /Allies/.test(r.textContent)).getAttribute('aria-checked') === 'false' && at('hide') === 'allies');
ck('a chapter focus that is not in the story is left out of the address', at('focus') === null);
await openCast();   // Cast and its groups start folded: opened as a person would
ck('the cast list follows its order (Z–A)', qa('#cast .crow').map(r => r.getAttribute('data-id')).slice(0, 3).join() === 'Tomas,Pip,Mira' && at('castsort') === 'za');
ck('opening the link changed nothing in the story: nothing is unsaved', !T.dirty());
const n0 = history.length;
qa('#filters .frow').find(r => r.querySelector('.pen') && /The crew/.test(r.textContent)).click(); await wait(200);
ck('turning a filter off takes it out of the address at once', at('filter') === null && at('hide') === 'allies');
ck('without adding a Back step', history.length === n0);
qa('#filters .frow').find(r => r.querySelector('.pen') && /The crew/.test(r.textContent)).click(); await wait(200);
ck('and on again puts it back', at('filter') === 'f1');
await leave(() => location.reload());
// ==== next page
await wait(500);
ck('a reload comes back with the same filters', at('filter') === 'f1' && at('hide') === 'allies' && !!qa('#filters .frow.on').find(r => r.querySelector('.pen') && /The crew/.test(r.textContent)));
await goTo('table');
// ==== next page
await wait(300);
history.back(); await wait(9000);
// ==== next page
await wait(500);
ck('Back from another view comes to the chart with the same filters', /\/chart/.test(location.pathname) && at('filter') === 'f1' && !!qa('#filters .frow.on').find(r => r.querySelector('.pen') && /The crew/.test(r.textContent)));
qa('#filters .frow.act').find(r => /Show everyone/.test(r.textContent)).click(); await wait(200);
ck('Show everyone empties the address', at('filter') === null && at('hide') === null);
await go('/story/story/table?show=bogus');
// ==== next page
await until(() => q('#tableView .tbar select'));
const col = Array.from(q('#tableView .tbar select').options).find(o => o.value.indexOf('col:') === 0).value;
ck('an unknown table column is left out: the table shows where everyone is', q('#tableView .tbar select').value === 'pos' && at('show') === null);
keep('col', col);
await go('/story/story/table?show=' + encodeURIComponent(col) + '&kinds=char&empty=1&sort=za');
// ==== next page
await until(() => q('#tableView tbody tr'));
const col = kept('col');
const kinds = new Set(qa('#tableView tbody tr').map(tr => tr.children[0].textContent)), names = qa('#tableView tbody tr').map(tr => tr.children[1].textContent);
ck('a table link opens on its column, only characters, empty ones too, Z–A', q('#tableView .tbar select').value === col && kinds.size === 1 && kinds.has('Character') && names.length === 8 && names.join() === names.slice().sort((a, b) => b.localeCompare(a)).join());
ck('the table’s address keeps them', at('kinds') === 'char' && at('empty') === '1' && at('sort') === 'za');
qa('#tableView .tbar label.tog input')[1].click(); await wait(200);
ck('ticking a kind changes the address in place', /char/.test(at('kinds')) && at('kinds').split(',').length === 2);
ck('nothing in the story changed', !T.dirty());
await go('/story/story/scenes?status=draft&storyline=zzz');
// ==== next page
await until(() => q('#boardView .bbar'), 4000);
const sels = qa('#boardView .bfilt select');
ck('a board link opens with its status filter; an unknown storyline is left out', sels[0].value === 'draft' && sels[1].value === '' && at('status') === 'draft' && at('storyline') === null);
sels[1].value = 'pl1'; sels[1].dispatchEvent(new Event('change', { bubbles: true })); await wait(200);
ck('picking a storyline on the board puts its id in the address', at('storyline') === 'pl1' && at('status') === 'draft');
ck('and the story is still as it was', !T.dirty());
note();
return JSON.stringify({ checks });
