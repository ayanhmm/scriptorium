// 12 (fourth review): a story whose files go past a limit (601 callback links) opens with saving off, so the full version on disk is not written over
const T = window.__tlTest;
try {
await wait(500);
T.data().meta.title = T.data().meta.title + ' changed'; T.edit(); T.flush(); T.save(); await wait(1000);
ck('saving is off, and the top bar says why', T.dirty() && /saving is off/.test(T.status()) && /callback links/.test(T.status()));
} catch (e) { ck('ERROR ' + e.message, false); }
note();
