const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s);
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest;
const order = () => T.data().places.map(p => p.id).join(',');

await wait(300);
const before = order(), b = q('#rowsBtn'), lh0 = T.data().places.findIndex(p => /lighthouse/i.test(p.name));
ck('the chart\'s toolbar has the button, next to Fit and Edit, waiting for a chapter', !!b && b.closest('#chartTools') && b.disabled);
T.openTab('episode', 'm7', 'plot'); await wait(400);
ck('opening a chapter no longer moves its locations by itself', order() === before);
ck('with a chapter open the button can be pressed', !q('#rowsBtn').disabled);
q('#rowsBtn').click(); await wait(300);
const after = order(), lighthouse = T.data().places.findIndex(p => /lighthouse/i.test(p.name));
ck('pressing it moves that chapter\'s locations to the top, in the order they had, and nothing is lost', after !== before && after.split(',').sort().join() === before.split(',').sort().join() && lighthouse < lh0 && T.dirty());
window.__tlMenu('undo'); await wait(300); if (order() !== before) { window.__tlMenu('undo'); await wait(300); }
ck('undo puts them back', order() === before);
note();
