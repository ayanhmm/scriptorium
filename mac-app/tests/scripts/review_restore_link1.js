// Review 2026-12-09 mac/web #3 (Mac app): a backup planted as a shortcut (to another story's folder, and to another story's file) is never restored
const T = window.__tlTest;
try {
await wait(500);
window.webkit.messageHandlers.tl.postMessage({ type: 'restoreTest', file: 'data-20991231-000000' });
await wait(1500);
window.webkit.messageHandlers.tl.postMessage({ type: 'restoreTest', file: 'data-20991231-000001.json' });
await wait(1500);
const r = await T.host({ op: 'read', path: 'data.json' });
ck('#3 this story is still itself (nothing was restored through a shortcut)', !/PRIVATE/.test(r.text || ''));
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
