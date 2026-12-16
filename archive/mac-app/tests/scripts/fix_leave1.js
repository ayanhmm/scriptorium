// 28 (fourth review, Mac app): a second "leave" while the app waits on a save keeps the first. Priya holds the save turn; Restore is asked, then Home;
// when her turn ends the save goes through and the RESTORE happens (fix_leave2.js), not Home
const T = window.__tlTest;
try {
await wait(500);
const pri = await T.host({ op: 'begin', paths: [], bases: {}, writer: 'Priya' });
ck('(Priya holds the turn)', pri.ok && !!pri.lock);
T.data().meta.title = T.data().meta.title + ' (edited)'; T.edit(); T.flush();
note();
window.webkit.messageHandlers.tl.postMessage({ type: 'restoreTest', file: 'data-20260101-120000.json' });   // first: restore (Save chosen in the checks' mode)
await wait(1500);
window.webkit.messageHandlers.tl.postMessage({ type: 'home' });   // second, while the first waits: kept out
await wait(1500);
await T.host({ op: 'end', lock: pri.lock });
await wait(8000);
ck('(still here 8 s after her turn ended: neither happened)', false);
} catch (e) { ck('ERROR ' + e.message, false); }
note();
