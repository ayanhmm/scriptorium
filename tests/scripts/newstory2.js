const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest;
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);

const D = T.data();
ck('the example story carries the typed name', D.meta.title === 'Example Tale' && q('#projTitle').textContent === 'Example Tale');
ck('it has names for groups, characters, belongings, locations, chapters and storylines', D.groups.length === 4 && D.entities.length === 8 && D.weapons.length === 2 && D.places.length >= 6 && D.moments.length === 8 && D.plotlines.length === 3);
ck('nothing is plotted or written', D.keys.length === 0 && D.wkeys.length === 0 && Object.keys(D.details || {}).length === 0 && (D.relations || []).length === 0 && D.arcs.length === 0 && (D.links || []).length === 0);
ck('characters have no descriptions', D.entities.every(e => !e.role));
note(); q('#homeBtn').click(); await wait(2000);
return 'navigated';
