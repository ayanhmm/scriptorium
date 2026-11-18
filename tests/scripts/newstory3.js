const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest;
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);

q('.card.new').click(); await wait(200);
ck('the box is not ticked for the next one', q('#dlgDemo').checked === false);
q('#dlgInput').value = 'Blank Tale'; q('#form').requestSubmit(); note(); await wait(2000);
return 'navigated';
