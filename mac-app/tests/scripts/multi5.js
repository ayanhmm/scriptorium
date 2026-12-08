const post = m => window.webkit.messageHandlers.tl.postMessage(m);
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);
const rows = () => qa("#folderList .fr").map(r => r.querySelector(".fn").firstChild.textContent);
const base = () => window.__LIB.folders[0].path.replace(/\/lib$/, "");
ck('a story in another folder can be renamed', !!card('Far Isle') && !card('Far Island'));
note(); card('Harbour Notes').querySelectorAll('.acts button')[1].click(); await wait(2000);
return 'navigated';
