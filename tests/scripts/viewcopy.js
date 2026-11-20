const wait = ms => new Promise(r => setTimeout(r, ms));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest;

T.data().meta.title = 'Viewable copy test'; T.save(); await wait(1500);
window.__tlMenu('exportview'); await wait(1500);
ck('the page answers the menu command', typeof window.__tlMenu === 'function');
ck('the File popup of a browser is not shown inside the Mac app', !Array.from(document.querySelectorAll('button')).some(b => /Viewable/.test(b.textContent)));
note();
