// Review 2026-12-09 mac/web #4 (Mac app): leaving with "Don't Save" while a save is writing its files waits for that save (it was cut in half)
const T = window.__tlTest;
await wait(500);
await T.load(T.data().entities.map(e => 'char:' + e.id));
T.data().entities.forEach(e => { T.data().details['char:' + e.id] = Object.assign({}, T.data().details['char:' + e.id], { text: { premise: 'Saved whole: ' + e.id } }); });
T.edit(); T.flush(); await wait(50);
ck('(a save of many files started)', true);
note();
T.save();
window.webkit.messageHandlers.tl.postMessage({ type: 'answerNext', answer: 'dontSave' });
window.webkit.messageHandlers.tl.postMessage({ type: 'home' });
await wait(6000);
return 'navigated';
