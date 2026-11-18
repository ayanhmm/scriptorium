const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest;
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);

const D = T.data();
ck('an empty story has nothing in it', D.meta.title === 'Blank Tale' && D.entities.length === 0 && D.moments.length === 0 && D.weapons.length === 0);
ck('an empty story still gets the standard groups', D.groups.length === 4);
return JSON.stringify({ checks });
