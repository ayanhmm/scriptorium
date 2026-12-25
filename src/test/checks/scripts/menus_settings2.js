// Item 10 in a story: a filter turned off in Site Settings ▸ Page menus is not offered and is never left on, unseen
const T = window.__tlTest;
const at = n => new URLSearchParams(location.search).get(n);
// ==== on every page
await leave(() => { location.href = '/story/story/chart?filter=f1&focus=' + window.__tlTest.data().moments[1].id; });
// ==== next page
await wait(600);
ck('to start: the custom filter and a chapter focus are on', !!qa('#filters .frow.on').find(r => r.querySelector('.pen') && /The crew/.test(r.textContent)) && at('filter') === 'f1' && !!at('focus'));
await openSite();
// ==== next page
await sitePart('menus');
const sw = key => q('#siteSettings [data-menu-opt="' + key + '"]');
sw('chart.filters.custom').click(); await wait(60); sw('chart.filters.focus').click(); await wait(60);
ck('they can be turned off', sw('chart.filters.custom').getAttribute('aria-checked') === 'false' && sw('chart.filters.focus').getAttribute('aria-checked') === 'false');
await fromSite();
// ==== next page
await wait(600);
const col = qa('#filters .fhead').find(b => /Custom filters/.test(b.textContent));
ck('the Custom filters column is no longer offered', !!col && col.hidden);
ck('and its filter no longer filters: no filter is left on where it cannot be seen', !qa('#filters .frow.on').find(r => r.querySelector('.pen') && /The crew/.test(r.textContent)) && at('filter') === null);
ck('the chapter focus is gone too', at('focus') === null && qa('#filters select').every(s => s.hidden || s.value === ''));
ck('the story itself is untouched', !T.dirty());
await leave(() => { location.href = '/story/story/chart?filter=f1'; });
// ==== next page
await wait(600);
ck('a link that names a filter turned off does not turn it on', !qa('#filters .frow.on').find(r => r.querySelector('.pen') && /The crew/.test(r.textContent)) && at('filter') === null);
await openSite();
// ==== next page
await sitePart('menus');
q('#siteSettings [data-menu-restore]').click(); await wait(80);
note();
return JSON.stringify({ checks });
