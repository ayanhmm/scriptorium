// 16 (fourth review, Mac app): restoring a whole-story backup; the saves it replaced are not brought back as lost saves later
const T = window.__tlTest;
try {
await wait(500);
T.openTab('char', 'Mira', 'text'); await until(() => T.loaded('char:Mira'));
for (const v of ['Second version', 'Third version']) { T.data().details['char:Mira'].text.premise = v; T.edit(); T.flush(); T.save(); await saved(); }
ck('two saves made', !T.dirty());
note(); window.webkit.messageHandlers.tl.postMessage({ type: 'restoreTest', file: 'data-20260101-120000.json' }); await wait(2500);
return 'navigated';
} catch (e) { ck('ERROR ' + e.message, false); note(); }
