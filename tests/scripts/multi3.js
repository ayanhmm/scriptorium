const post = m => window.webkit.messageHandlers.tl.postMessage(m);
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);
const rows = () => qa("#folderList .fr").map(r => r.querySelector(".fn").firstChild.textContent);
const base = () => window.__LIB.folders[0].path.replace(/\/lib$/, "");

ck('a story made in the third folder opens', q('#projTitle').textContent === 'Third Tale' && window.__tlTest.data().meta.title === 'Third Tale');
note(); q('#homeBtn').click(); await wait(2000);
return 'navigated';
