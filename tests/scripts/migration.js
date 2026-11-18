const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest;
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);

const D = T.data();
ck('a file with the old column name is upgraded', D.tabs.episode.some(t => t.type === 'foreshadow' && t.label === 'Callbacks') && !D.tabs.episode.some(t => t.label === 'Foreshadowing'));
ck('and the data is kept', D.entities.length === 8 && D.moments.length === 8);
return JSON.stringify({ checks });
