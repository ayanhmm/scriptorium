const post = m => window.webkit.messageHandlers.tl.postMessage(m);
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);
const rows = () => qa("#folderList .fr").map(r => r.querySelector(".fn").firstChild.textContent);
const base = () => window.__LIB.folders[0].path.replace(/\/lib$/, "");
ck('all three stories are listed, each in its own folder', titles().sort().join() === 'Far Island,Harbour Notes,Third Tale' && /in lib3/.test(card('Third Tale').textContent) && /in lib2/.test(card('Far Island').textContent));
card('Far Island').querySelectorAll('.acts button')[0].click(); await wait(200);
q('#dlgInput').value = 'Far Isle'; q('#form').requestSubmit(); note(); await wait(2000);
return 'navigated';
