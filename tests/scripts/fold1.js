const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest;
try {
await wait(400);
T.openTab('episode', 'm1', 'plot'); await wait(400);
const tog = () => qa('#dBody .ncard.scene .scenehead > button[aria-expanded]');
ck('a chapter\'s scenes start folded in the details panel', tog().length >= 2 && tog().every(b => b.getAttribute('aria-expanded') === 'false'));
tog()[0].click(); await wait(200);
ck('a scene opens when you press it, the others stay folded', tog()[0].getAttribute('aria-expanded') === 'true' && tog().slice(1).every(b => b.getAttribute('aria-expanded') === 'false'));
T.openTab('char', 'Mira', 'text'); await wait(200); T.openTab('episode', 'm1', 'plot'); await wait(300);
ck('opening the entry again, they start folded again', tog().every(b => b.getAttribute('aria-expanded') === 'false'));
window.__tlMenu('writing'); await wait(500);
const all = q('.wrAll input'); if (all && !all.checked) { all.click(); await wait(600); }
const chaps = qa('#dBody .wrChap'), cards = qa('#dBody .ncard.wr');
ck('the entire script starts with every chapter and every scene folded', chaps.length >= 5 && chaps.every(c => c.classList.contains('closed')) && cards.length >= 5 && cards.every(c => c.classList.contains('folded')));
chaps[0].querySelector('.wrChapHead').click(); await wait(200);
ck('opening a chapter shows its scene headings, still folded', !chaps[0].classList.contains('closed') && qa('#dBody .wrChap')[0].querySelectorAll('.ncard.wr.folded').length >= 1);
if (all && all.checked) { all.click(); await wait(300); }
} catch (e) { ck('ERROR ' + e.message, false); }
note();
