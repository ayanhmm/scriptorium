// After help1.js: the scene board was turned off in Feature flags, and the page loaded again
const T = window.__tlTest;
// ==== on every page
await wait(400);
ck('a part turned off is gone from the left menu', !q('#rail [data-view="scenes"]') && !!q('#rail [data-view="table"]'));
window.__tlMenu('board'); await wait(100); ck('its place says it was turned off here', /turned off here/.test((q('#toast') || {}).textContent || ''));
await openSite();
await sitePart('flags'); await until(() => q('[data-flag="scene-board"]')); q('[data-flag="scene-board"]').click(); await until(() => q('[data-flag="scene-board"]').getAttribute('aria-checked') === 'true');
ck('it can be turned on again', q('[data-flag="scene-board"]').getAttribute('aria-checked') === 'true');
T.data().meta.title = 'Not saved, and kept'; T.edit(); T.flush();
await leave(() => q('#siteSettings .ss-x').click());
// ==== next page
ck('closing Site Settings loads the page again, and an edit not saved yet stays', T.dirty() && T.data().meta.title === 'Not saved, and kept' && !location.search.includes('popup'));
ck('and is back in the story at once', !!q('#rail [data-view="scenes"]'));
note();
return JSON.stringify({ checks });
