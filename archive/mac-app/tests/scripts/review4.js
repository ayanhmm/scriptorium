// The third review's fixes (2026-12-01): leaving the story with Save chosen, when the save does not go through, keeps you on the story (the Mac app never goes on by itself)
const T = window.__tlTest;
try {
await wait(400);
T.openTab('episode', 'm1', 'plot'); await until(() => T.loaded('episode:m1'));
const m1 = T.data().details['episode:m1']; m1.scenes[Object.keys(m1.scenes)[0]][0].text = 'z'.repeat(400001); T.edit(); T.flush();   // a save that cannot go through (too long)
ck('there are unsaved changes', T.dirty());
window.webkit.messageHandlers.tl.postMessage({ type: 'home' });   // back to the stories: in the checks' mode the app chooses Save
await until(() => window.__tlSaveFailHeard === true, 4000);
ck('the Mac app heard that the save did not go through', window.__tlSaveFailHeard === true);
await wait(500);
ck('so it stayed on the story, with the changes still unsaved and the reason in the top bar', !!q('#saveState') && T.dirty() && /^NOT SAVED/.test(T.status()));
} catch (e) { ck('ERROR ' + e.message, false); }
note();
