// Item 7 on Home: the order is in the address (?sort=az), so a link and a reload show the same order; the start (Last changed) is left out
const titles = () => qa('#grid .card:not(.new) h2').map(e => e.textContent);
const at = n => new URLSearchParams(location.search).get(n);
// ==== on every page
await until(() => qa('#grid .card').length > 3);
ck('Home starts with no order in its address', at('sort') === null);
await leave(() => { location.href = '/?sort=za'; });
// ==== next page
await until(() => qa('#grid .card').length > 3);
ck('a link with ?sort=za shows the stories Z–A', JSON.stringify(titles()) === '["Charlie","Bravo","Alpha"]' && at('sort') === 'za');
const m = q('#homeMenus [data-menu="sort"]'); m.open = true; await wait(50);
qa('#homeMenus [data-menu="sort"] .pm-opt').find(b => b.getAttribute('data-id') === 'changed').click(); await wait(100);
ck('back to Last changed leaves the order out of the address', at('sort') === null);
await leave(() => { location.href = '/?sort=nonsense'; });
// ==== next page
await until(() => qa('#grid .card').length > 3);
ck('an order that is not one is left out', at('sort') === null && titles()[0] === 'Charlie');
note();
return JSON.stringify({ checks });
