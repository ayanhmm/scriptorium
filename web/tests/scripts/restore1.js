const T = window.__tlTest;
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);

ck('the story starts as the current version', T.data().meta.title === 'The Salt Road' && T.data().entities.length === 8);
note(); window.webkit.messageHandlers.tl.postMessage({ type: 'restoreTest', file: 'data-20260101-120000.json' }); await wait(2500);
return 'navigated';
