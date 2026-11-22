const wait = ms => new Promise(r => setTimeout(r, ms));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest;
ck('the story kept in pieces is open as it is', T.data().meta.title === 'The Salt Road' && T.data().entities.length === 8 && !!T.data().details['episode:m2']);
note(); window.webkit.messageHandlers.tl.postMessage({ type: 'restoreTest', file: 'data-20260101-120000.json' }); await wait(2500);
return 'navigated';
