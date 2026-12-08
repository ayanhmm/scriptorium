const post = m => window.webkit.messageHandlers.tl.postMessage(m);
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);
const rows = () => qa("#folderList .fr").map(r => r.querySelector(".fn").firstChild.textContent);
const base = () => window.__LIB.folders[0].path.replace(/\/lib$/, "");
ck('with one folder left, the footer shows its full path again and no card says which folder it is in', /\/lib$/.test(q('#where').textContent) && !qa('.card:not(.new) .when').some(w => /^in /.test(w.textContent)));
ck('the last folder cannot be removed', q('#dlgFolders').open && qa('#folderList .fr').length === 1 && qa('#folderList .fr button')[1].disabled);
note();
return 'done';
