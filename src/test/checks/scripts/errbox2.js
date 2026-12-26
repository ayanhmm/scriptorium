// The error box on the stories screen and in Site Settings (item 6, 2026-12-25): a request that fails shows it, one the server refuses shows what it said.
// ==== on every page
await until(() => qa('.card').length > 1);
const box = () => q('#errbox'), realFetch = window.fetch;
window.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
qa('.card:not(.new) button').find(b => b.textContent === 'Rename').click(); await wait(150);
q('#dlgInput').value = 'A new name'; q('#form').requestSubmit(); await wait(200);
ck('Home: "Scriptorium isn’t answering" when the server cannot be reached (no alert)', box() && !box().hidden && /isn’t answering/.test(box().textContent));
window.fetch = realFetch; await until(() => box().hidden, 9000);
ck('Home: it goes once the server answers', box().hidden);
window.fetch = () => Promise.resolve(new Response(JSON.stringify({ error: 'That name is taken.' }), { status: 409 }));
qa('.card:not(.new) button').find(b => b.textContent === 'Rename').click(); await wait(150);
q('#dlgInput').value = 'Taken'; q('#form').requestSubmit(); await wait(200);
ck('Home: what the server said shows in the box, with Copy full error', !box().hidden && /That name is taken/.test(box().textContent) && !!q('#errbox .eb-copy'));
window.fetch = realFetch;
await openSite();
await sitePart('flags'); await until(() => q('[data-flag]'));
const realFetch2 = window.fetch; window.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
q('[data-flag]').click(); await wait(200);
ck('Site Settings: the box says when Scriptorium isn’t answering, over the window', q('#siteSettings').contains(q('#errbox')) && q('#errbox') && !q('#errbox').hidden && /isn’t answering/.test(q('#errbox').textContent));
window.fetch = realFetch2;
note();
return JSON.stringify({ checks });
