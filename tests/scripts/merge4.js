const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest, MIRA = 'bodies/char--Mira.json', M1 = 'bodies/episode--m1.json';
// what someone else saved: the file as it is on disk (what the page read) with their change; the stamp is the real one on disk, so the save after merging goes through
const theirs = (p, fn) => { const o = JSON.parse(T.savedText(p)); fn(o); o._by = 'Priya'; o._at = '2026-11-22T11:00:00'; return { text: JSON.stringify(o), stamp: T.stampOf(p), fp: T.fp(p) }; };   // (their save as the host would hand it over: the file's stamp and fingerprint on disk)
const P = (t, old) => Array.isArray(old) && old.length ? [{ id: old[0].id, t }].concat(old.slice(1)) : t;   // their edit of a text's first paragraph, as their page writes it (the paragraph keeps its id)
const saved = async () => { for (let i = 0; i < 30 && !/^Saved /.test(q('#saveState').textContent); i++) await wait(100); return /^Saved /.test(q('#saveState').textContent); };

await wait(300); await T.loadAll();   // this test edits texts directly: read them first, as the panel would
const id1 = T.newId('p'), id2 = T.newId('p');
ck('new ids are random, so two people adding things never hand out the same one', /^p[0-9a-z]{6}$/.test(id1) && id1 !== id2);
ck('the page knows who saved each file (from the files) and their stamps', T.whoOf(MIRA).by === 'Someone' && /^\d+:\d+$/.test(T.stampOf(MIRA)));

// 1. different fields of the same file: merged without asking
const D = T.data(); D.details['char:Mira'].text.premise = 'My premise'; T.edit(); T.flush(); await wait(100);
window.__tlSaved(false, '', '', { conflicts: { [MIRA]: theirs(MIRA, o => { o.text.backstory = 'Their backstory'; }) } });
await saved();
ck('their change to another field is merged in, yours is kept, nothing asked, and it saves', !q('#dlgConflicts') && T.data().details['char:Mira'].text.backstory === 'Their backstory' && T.data().details['char:Mira'].text.premise === 'My premise' && /Merged changes saved by Priya/.test(q('#toast').textContent));
// undo takes back only your own change
T.openTab('char', 'Mira', 'text'); await wait(200);
window.__tlMenu('undo'); await wait(200); if (T.data().details['char:Mira'].text.premise === 'My premise') { window.__tlMenu('undo'); await wait(200); }
ck('undo takes back only your own change: their merged change stays', T.data().details['char:Mira'].text.premise !== 'My premise' && T.data().details['char:Mira'].text.backstory === 'Their backstory');
window.__tlMenu('redo'); await wait(200); if (T.data().details['char:Mira'].text.premise !== 'My premise') { window.__tlMenu('redo'); await wait(200); }
q('#saveBtn').click(); await saved();

// 2. the same field: you choose
T.data().details['char:Mira'].text.premise = 'My second premise'; T.edit(); T.flush(); await wait(100);
window.__tlSaved(false, '', '', { conflicts: { [MIRA]: theirs(MIRA, o => { o.text.premise = P('Their premise', o.text.premise); }) } });
await wait(300);
const dlg = q('#dlgConflicts');
ck('a field you both changed opens a choice: yours or theirs, saying who they are', !!dlg && /Mira/.test(dlg.textContent) && /My second premise/.test(dlg.textContent) && /Priya/.test(dlg.textContent) && /Their premise/.test(dlg.textContent) && !!dlg.querySelector('ins, del'));
if (dlg) { dlg.querySelector('[data-c="theirs"]').click(); q('#confDone').click(); }
await saved();
ck('choosing theirs keeps theirs', T.data().details['char:Mira'].text.premise === 'Their premise');

// 3. a scene's text: keep both
const tid = Object.keys(T.data().details['episode:m1'].scenes)[0];
T.data().details['episode:m1'].scenes[tid].forEach(sc => { if (sc.id === 's1') sc.text = sc.text.replace(/^[^\n]*/, 'My lantern scene'); }); T.edit(); T.flush(); await wait(100);
window.__tlSaved(false, '', '', { conflicts: { [M1]: theirs(M1, o => { o.scenes[tid].s1 = P('Their lantern scene', o.scenes[tid].s1); }) } });
await wait(300);
const d2 = q('#dlgConflicts');
ck('a paragraph you both changed has a third choice: both', !!d2 && !!d2.querySelector('[data-c="both"]'));
if (d2) { d2.querySelector('[data-c="both"]').click(); q('#confDone').click(); }
await saved();
const s1 = T.data().details['episode:m1'].scenes[tid].find(sc => sc.id === 's1');
ck('both: your paragraph stays, and theirs follows it', s1.text.indexOf('My lantern scene\nTheir lantern scene\n\nThe gulls') === 0);

// 4. who changed what, and the history of one item
T.openTab('char', 'Mira', 'text'); await wait(300);
ck('the details panel says who last saved this item, and when', /Last saved by (Tester|Priya), 20\d\d-/.test((q('#dWho') || {}).textContent || ''));
q('#histBtn').click(); await wait(500);
const hd = q('#dlgHistory'), rows = hd ? Array.from(hd.querySelectorAll('.hrow')) : [];
ck('History lists the earlier versions of this item, with who saved each', !!hd && rows.length >= 1 && rows.some(r => /Someone/.test(r.textContent) && /text/.test(r.textContent)));
const oldRow = rows.find(r => /Someone/.test(r.textContent) && /text/.test(r.textContent));
if (oldRow) { Array.from(oldRow.querySelectorAll('button')).find(b => /Bring back/.test(b.textContent)).click(); await wait(600); }
ck('bringing an earlier version back changes only that item, as an unsaved change', T.dirty() && T.data().details['char:Mira'].text.premise !== 'Their premise' && !q('#dlgHistory'));
window.__tlMenu('undo'); await wait(200); if (T.dirty() && T.data().details['char:Mira'].text.premise !== 'Their premise') { window.__tlMenu('undo'); await wait(200); }
note();
