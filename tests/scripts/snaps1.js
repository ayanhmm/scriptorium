const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest, K = 'episode:m1';
const until = async (f, ms) => { for (let i = 0; i < (ms || 6000) / 100 && !f(); i++) await wait(100); return f(); };
const saved = async () => until(() => /^Saved /.test(q('#saveState').textContent) && !T.dirty(), 8000);
const sc1 = () => { const e = T.data().details[K]; const tid = Object.keys(e.scenes)[0]; return e.scenes[tid][0]; };
const editScenes = async () => { const b = qa('#dBody button').find(x => x.textContent === 'Edit scenes'); if (b) { b.click(); await wait(300); } const t = q('#dBody .ncard.scene .scenehead button[aria-expanded="false"]'); if (t) { t.click(); await wait(300); } };   // scenes start folded: open the first one
const snapBtn = () => qa('#dBody button').find(b => /^Snapshots/.test(b.textContent));
const addSnap = async name => {
  snapBtn().click(); await until(() => q('#colPop'));
  const inp = q('#colPop input[type=text]'); inp.value = name;
  Array.from(q('#colPop').querySelectorAll('button')).find(b => /Save a snapshot/.test(b.textContent)).click(); await wait(150);
  const n = q('#colPop') ? q('#colPop').querySelectorAll('.snrow').length : -1; if (q('#colPop')) q('#colPop .x').click(); await wait(100); return n;
};

try {
await wait(400);
ck('on opening, the snapshots are not read yet (lazy)', !T.loaded(K) && !sc1().snaps);
T.openTab('episode', 'm1', 'plot'); await until(() => T.loaded(K)); await wait(300);
await editScenes();
ck('opening the chapter reads its snapshots: the one on disk is there', T.loaded(K) && (sc1().snaps || []).length === 1 && sc1().snaps[0].name === 'First go' && !!snapBtn() && /\(1\)/.test(snapBtn().textContent));
const n2 = await addSnap('Second go');
ck('a new snapshot is added to the list, and is an unsaved change', n2 === 2 && sc1().snaps.length === 2 && T.dirty());
T.save(); await saved();
ck('it is saved with Save', !T.dirty() && /Second go/.test(T.savedText('snaps/' + 'episode--m1.json') || ''));
// let it go from memory, then read it back
T.keepTexts(0); T.openTab('char', 'Mira', 'text'); await wait(300); T.trim(); await wait(100);
ck('once saved and not on screen, the chapter\'s snapshots are let go from memory', !T.loaded(K) && !sc1().snaps && !T.dirty());
T.openTab('episode', 'm1', 'plot'); await until(() => T.loaded(K)); await wait(300); await editScenes();
ck('opening it again reads them back from disk, intact', (sc1().snaps || []).map(s => s.name).join('|') === 'First go|Second go' && sc1().snaps[0].text === 'An earlier draft of the lantern scene.');
// an unsaved snapshot is never let go
await addSnap('Third go');
T.openTab('char', 'Mira', 'text'); await wait(300); T.trim(); await wait(100);
ck('a snapshot not saved yet is never let go: the chapter stays in memory with it', T.loaded(K) && sc1().snaps.length === 3 && T.dirty());
window.__tlMenu('undo'); await wait(200); const firstPress = sc1().snaps.length; if (firstPress === 3) { window.__tlMenu('undo'); await wait(200); }
ck('undo of a change out of sight: the first press shows the chapter, the second takes it back', firstPress === 3 && T.detail().id === 'm1');
ck('undo takes the unsaved snapshot back', sc1().snaps.length === 2);
window.__tlMenu('redo'); await wait(200); if (sc1().snaps.length === 2) { window.__tlMenu('redo'); await wait(200); }
ck('redo brings it back', sc1().snaps.length === 3 && sc1().snaps[2].name === 'Third go');
T.keepTexts(12); T.save(); await saved();
ck('it saves too', !T.dirty());
} catch (e) { ck('ERROR ' + e.message + ' | ' + (e.stack||'').split('\n')[1], false); }
note();
