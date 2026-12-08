// 11 (2026-12-01 review, Mac app): a restore while someone else is saving is refused, and the story is left as it was
const T = window.__tlTest;
try {
await wait(500);
const pri = await T.host({ op: 'begin', paths: [], bases: {}, writer: 'Priya' });
const title0 = T.data().meta.title;
window.webkit.messageHandlers.tl.postMessage({ type: 'restoreTest', file: 'data-20260101-120000.json' });
await wait(8000);
ck('a restore while someone else holds the save turn does nothing (the story is as it was)', !!window.__tlTest && T.data().meta.title === title0);
await T.host({ op: 'end', lock: pri.lock });
} catch (e) { ck('ERROR ' + e.message, false); }
note();
