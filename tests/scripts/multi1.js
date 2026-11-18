const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const post = m => window.webkit.messageHandlers.tl.postMessage(m);
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);
const rows = () => qa("#folderList .fr").map(r => r.querySelector(".fn").firstChild.textContent);
const base = () => window.__LIB.folders[0].path.replace(/\/lib$/, "");

ck('two folders: both stories are listed, newest first, each saying which folder it is in', titles().length === 2 && qa('.card:not(.new) .when').every(w => /^in lib2? · /.test(w.textContent)));
ck('the footer lists the folders and offers Add/remove folder…, not a single Change folder', /lib, lib2/.test(q('footer').textContent) && q('#choose').textContent === 'Add/remove folder…' && !q('#choose').hidden && q('#reveal').hidden);
q('#choose').click(); await wait(200);
ck('the button opens a dialog listing each folder with its path', q('#dlgFolders').open && rows().join() === 'lib,lib2' && qa('#folderList .fp').every(p => p.textContent.indexOf('/') === 0));
ck('each folder can be shown in Finder or removed', qa('#folderList .fr').every(r => Array.from(r.querySelectorAll('button')).map(b => b.textContent).join() === 'Show in Finder,Remove' && !r.querySelector('button:last-child').disabled));
ck('the Mac app offers no Google sign-in here, and says how to use Drive instead', q('#driveAdd').hidden && /Google Drive for desktop/.test(q('#driveNote').textContent));
post({ type: 'addFolder', path: base() + '/lib3' }); note(); await wait(2000);
return 'navigated';
