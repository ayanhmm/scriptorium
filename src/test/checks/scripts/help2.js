// After help1.js: the scene board was turned off in Feature flags, and the page loaded again
const T = window.__tlTest;
try {
await wait(400);
ck('a part turned off is gone from the left menu', !q('#rail [data-view="scenes"]') && !!q('#rail [data-view="table"]'));
window.__tlMenu('board'); await wait(100); ck('its place says it was turned off here', /turned off here/.test((q('#toast') || {}).textContent || ''));
await openSite('flags'); await until(() => q('[data-flag="scene-board"]')); q('[data-flag="scene-board"]').click(); await until(() => q('#flagsBar'));
ck('it can be turned on again', q('[data-flag="scene-board"]').getAttribute('aria-checked') === 'true');
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
