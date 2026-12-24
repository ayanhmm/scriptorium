// The fourth review's low fixes (2026-12-08): a save that fails part way while leaving the story keeps you on it (Mac app)
const T = window.__tlTest;
try {
await wait(500);
T.openTab('char', 'Mira', 'text'); await until(() => T.loaded('char:Mira'));
T.data().details['char:Mira'].text.premise = 'A change that cannot be written'; T.edit(); T.flush();
ck('there are unsaved changes', T.dirty());
window.webkit.messageHandlers.tl.postMessage({ type: 'home' });   // back to the stories: in the checks' mode the app chooses Save
await until(() => window.__tlSaveFailHeard === true, 8000);
ck('the save failed part way (a file could not be written), and the Mac app heard so', window.__tlSaveFailHeard === true);
await wait(500);
ck('so it stayed on the story, with the change still unsaved and the reason in the top bar', !!q('#saveState') && T.dirty() && /^NOT SAVED/.test(T.status()));
} catch (e) { ck('ERROR ' + e.message, false); }
note();
