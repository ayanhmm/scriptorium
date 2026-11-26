const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest;
const saved = async () => { for (let i = 0; i < 40 && !(/^Saved /.test(q('#saveState').textContent) && !T.dirty()); i++) await wait(100); return /^Saved /.test(q('#saveState').textContent); };
const until = async (f, ms) => { for (let i = 0; i < (ms || 6000) / 100 && !f(); i++) await wait(100); return f(); };

await wait(300); await T.loadAll();
const mira = () => T.data().details['char:Mira'];
const p0 = mira().text.premise;
// two saves of the same text, so History has an earlier version of it
mira().text.premise = 'First line now\nA middle line\nLast line now'; T.edit(); T.flush(); T.save(); await saved();
mira().text.premise = 'First line changed again\nA middle line\nLast line now\nAn added line'; T.edit(); T.flush(); T.save(); await saved();
const cur = mira().text.premise;

// 1. History: compare an earlier version with the text now
T.openTab('char', 'Mira', 'text'); await wait(300);
q('#histBtn').click(); await until(() => q('#dlgHistory'));
const rows = qa('#dlgHistory .hrow'), textRows = rows.filter(r => /text/.test(r.textContent));
const cmpBtns = textRows.map(r => Array.from(r.querySelectorAll('button')).find(b => b.textContent === 'Compare')).filter(Boolean);
ck('History: every earlier text version has a Compare button (not the one in use)', cmpBtns.length >= 2 && textRows.some(r => /In use now/.test(r.textContent) && !Array.from(r.querySelectorAll('button')).some(b => b.textContent === 'Compare')));
// the newest earlier one: 'First line now…'
cmpBtns[0].click(); await until(() => q('#dlgConflicts'));
let d = q('#dlgConflicts');
ck('compare opens the three-pane window: now | result | that version', !!d && /Compare versions/.test(d.textContent) && /Now/.test(d.querySelector('.m3h').textContent) && /Saved /.test(d.querySelector('.m3h').textContent));
ck('compare: only the lines that differ are marked, with a choice of what to compare with', !!q('#cmpAgainst') && q('#cmpAgainst').options.length >= 2 && d.querySelectorAll('.m3r.k-conflict').length >= 2 && /differ/.test(d.querySelector('.revlead').textContent));
ck('compare: nothing needs deciding before using the result (no red "needs a look" marks)', !d.querySelector('.m3r.open'));
// take their first line (the « button on the right side of the first differing row)
const r1 = Array.from(d.querySelectorAll('.m3r.k-conflict')).find(r => /First line/.test(r.textContent));
r1.querySelector('[data-c="theirs"]').click(); await wait(100);
d = q('#dlgConflicts'); q('#confDone').click(); await wait(400);
ck('using the result takes that line, keeps the rest of the text now, as an unsaved change', mira().text.premise === 'First line now\nA middle line\nLast line now\nAn added line' && T.dirty() && !q('#dlgConflicts') && !q('#dlgHistory'));
window.__tlMenu('undo'); await wait(200);
ck('undo takes the compare result back', mira().text.premise === cur);

// 2. compare two saved versions with each other, and close without changes
q('#histBtn').click(); await until(() => q('#dlgHistory'));
const b2 = qa('#dlgHistory .hrow').map(r => Array.from(r.querySelectorAll('button')).find(b => b.textContent === 'Compare')).filter(Boolean);
b2[0].click(); await until(() => q('#cmpAgainst'));
const sel = q('#cmpAgainst'); sel.value = sel.options[sel.options.length - 1].value; sel.dispatchEvent(new Event('change'));
await until(() => q('#dlgConflicts') && /Left: the version saved/.test(q('#dlgConflicts').textContent));
ck('compare it with another saved version: the left side becomes that version', !!q('#dlgConflicts') && /Left: the version saved/.test(q('#dlgConflicts').textContent));
q('#confCancel').click(); await wait(200);
ck('closing without changes changes nothing', !q('#dlgConflicts') && mira().text.premise === cur);
if (q('#dlgHistory')) { q('#dlgHistory').close(); q('#dlgHistory').remove(); }

// 3. scene snapshots: line by line, take lines into the scene
const m1 = T.data().details['episode:m1'], tid = Object.keys(m1.scenes)[0], sc = m1.scenes[tid][0];
const was = sc.text;
sc.text = 'Scene line one\nScene line two\nScene line three';
sc.snaps = [{ id: 'snA', name: 'Old draft', at: '2026-11-20 10:00', title: sc.title || '', text: 'Scene line one\nOld line two\nScene line three\nOld ending' },
            { id: 'snB', name: 'Older draft', at: '2026-11-19 10:00', title: sc.title || '', text: 'Very old line' }];
T.edit(); T.flush();
T.snapCompare(sc, sc.snaps[0]); await until(() => q('#dlgConflicts'));
d = q('#dlgConflicts');
ck('snapshots: compare opens the same three-pane window, the scene now against the snapshot', !!d && /Compare snapshots/.test(d.textContent) && /The scene now/.test(d.querySelector('.m3h').textContent) && /Old draft/.test(d.querySelector('.m3h').textContent));
const rs = Array.from(d.querySelectorAll('.m3r.k-conflict'));
ck('snapshots: the changed line and the extra line are the differences', rs.length === 2);
const rTwo = rs.find(r => /Old line two/.test(r.textContent)), rEnd = rs.find(r => /Old ending/.test(r.textContent));
rTwo.querySelector('[data-c="both"]').click(); await wait(50);
rEnd.querySelector('[data-c="theirs"]').click(); await wait(50);
q('#confDone').click(); await wait(300);
ck('snapshots: the lines taken are in the scene (both lines kept, the ending added)', sc.text === 'Scene line one\nScene line two\nOld line two\nScene line three\nOld ending' && T.dirty());
T.snapCompare(sc, sc.snaps[0], 'snB'); await until(() => q('#dlgConflicts'));
ck('snapshots: a snapshot can be compared with another snapshot', /Left: snapshot “Older draft”/.test(q('#dlgConflicts').textContent));
q('#confCancel').click(); await wait(100);
sc.text = was; delete sc.snaps; T.edit(); T.flush();
note();
