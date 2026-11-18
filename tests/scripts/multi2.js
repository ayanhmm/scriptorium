const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const post = m => window.webkit.messageHandlers.tl.postMessage(m);
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);
const rows = () => qa("#folderList .fr").map(r => r.querySelector(".fn").firstChild.textContent);
const base = () => window.__LIB.folders[0].path.replace(/\/lib$/, "");

ck('adding a folder reopens the dialog with three folders', q('#dlgFolders').open && rows().join() === 'lib,lib2,lib3');
q('#foldersClose').click(); await wait(100);
ck('the footer now names all three', /lib, lib2, lib3/.test(q('footer').textContent));
q('.card.new').click(); await wait(200);
const opts = qa('#dlgFolder option');
ck('New story asks which folder to keep it in', !q('#folderRow').hidden && opts.length === 3);
q('#dlgFolder').value = opts[2].value; q('#dlgDemo').checked = false; q('#dlgInput').value = 'Third Tale'; q('#form').requestSubmit(); note(); await wait(2000);
return 'navigated';
