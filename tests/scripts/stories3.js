const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest;
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);

ck('the new story is in the list', titles().length === 3 && !!card('Fresh One'));
card('Fresh One').querySelectorAll('.acts button')[0].click(); await wait(200);
ck('Rename asks with the current name', q('#dlgTitle').textContent === 'Rename story' && q('#dlgInput').value === 'Fresh One');
q('#dlgInput').value = 'Renamed'; q('#form').requestSubmit(); note(); await wait(2000);
return 'navigated';
