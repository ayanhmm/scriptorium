// Item 2, Sort on Home: last changed, newest, oldest, name A–Z and Z–A; remembered; only from two stories; a story whose date isn't known goes last
const titles = () => qa('#grid .card:not(.new) h2').map(e => e.textContent);
const sortBtn = () => q('#homeMenus .pm-menu[data-menu="sort"]');
const pick = async words => { sortBtn().open = true; await wait(50); qa('#homeMenus .pm-menu[data-menu="sort"] .pm-opt').find(b => b.textContent.indexOf(words) >= 0).click(); await wait(150); };
// ==== on every page
await until(() => qa('#grid .card').length > 3);
ck('Home has Sort and Contents beside Find a story', !!sortBtn() && !!q('#homeMenus .pm-menu[data-menu="contents"]') && !!sortBtn().querySelector('summary').title);
ck('Sort offers last changed, newest, oldest, name A–Z and Z–A', JSON.stringify(qa('#homeMenus [data-menu="sort"] .pm-opt').map(b => b.getAttribute('data-id'))) === '["changed","newest","oldest","az","za"]');
ck('it starts on Last changed (the most recently changed first)', sortBtn().querySelector('.pm-opt.on').getAttribute('data-id') === 'changed' && titles()[0] === 'Charlie');
await pick('Name Z–A');
ck('Name Z–A', JSON.stringify(titles()) === '["Charlie","Bravo","Alpha"]');
await pick('Name A–Z');
ck('Name A–Z', JSON.stringify(titles()) === '["Alpha","Bravo","Charlie"]');
await pick('Newest');
ck('Newest: the story made last first; one whose making date is not known goes last', JSON.stringify(titles()) === '["Bravo","Alpha","Charlie"]');
await pick('Oldest');
ck('Oldest: the first made first; the unknown one still last, never given a date', JSON.stringify(titles()) === '["Alpha","Bravo","Charlie"]');
ck('the button shows an order other than the start is on', sortBtn().querySelector('summary').classList.contains('on'));
await leave(() => location.reload());
// ==== next page
await until(() => qa('#grid .card').length > 3);
ck('the order is remembered after a reload', JSON.stringify(titles()) === '["Alpha","Bravo","Charlie"]' && q('#homeMenus [data-menu="sort"] .pm-opt.on').getAttribute('data-id') === 'oldest');
for (const f of ['bravo', 'charlie']) await fetch('/api/stories/' + f, { method: 'DELETE', headers: { 'X-TL': '1', 'Content-Type': 'text/plain;charset=utf-8' }, body: '{}' });
await leave(() => location.reload());
// ==== next page
await until(() => qa('#grid .card').length > 1);
ck('with one story there is nothing to sort: no Sort button (Contents stays)', titles().length === 1 && !q('#homeMenus [data-menu="sort"]') && !!q('#homeMenus [data-menu="contents"]'));
note();
return JSON.stringify({ checks });
