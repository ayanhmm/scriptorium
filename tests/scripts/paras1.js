const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s);
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest, M1 = 'bodies/episode--m1.json';
const saved = async () => { for (let i = 0; i < 30 && !/^Saved /.test(q('#saveState').textContent); i++) await wait(100); return /^Saved /.test(q('#saveState').textContent); };
const theirs = (p, fn) => { const o = JSON.parse(T.savedText(p)); fn(o); o._by = 'Priya'; o._at = '2026-11-23T11:00:00'; return { text: JSON.stringify(o), stamp: T.stampOf(p), fp: T.fp(p) }; };   // (their save as the host would hand it over: the file's stamp and fingerprint on disk)

await wait(300); await T.load(['episode:m1']);
const en = () => T.data().details['episode:m1'], tid = Object.keys(en().scenes)[0], sc = () => en().scenes[tid].find(s => s.id === 's1'), loc = ['scenes', tid, 's1'];
const p0 = T.paras('episode:m1', loc);
ck('a text is kept as paragraphs, one per line, each with an id', Array.isArray(p0) && p0.length === 3 && p0.every(p => /^p[0-9a-z]+$/.test(p.id)) && new Set(p0.map(p => p.id)).size === 3);
// edit the first paragraph a little, add one at the end, move nothing
sc().text = sc().text.replace('still warm', 'still warm to the touch') + '\nA new last line.'; T.edit(); T.flush(); await wait(100);
const p1 = T.paras('episode:m1', loc);
ck('an edited paragraph keeps its id, an untouched one keeps its id, a new one gets its own', p1.length === 4 && p1[0].id === p0[0].id && p1[2].id === p0[2].id && !p0.some(p => p.id === p1[3].id));
// swap the two text paragraphs: ids follow the words
const lines = sc().text.split('\n'); sc().text = [lines[2], lines[1], lines[0], lines[3]].join('\n'); T.edit(); T.flush(); await wait(100);
const p2 = T.paras('episode:m1', loc);
ck('a moved paragraph keeps its id', p2[0].id === p1[2].id && p2[2].id === p1[0].id);
sc().text = lines.join('\n'); T.edit(); T.flush();
// the review
T.review(); await wait(200);
const rv = q('#dlgReview');
ck('Review Unsaved Changes shows each changed text paragraph by paragraph, with words added marked', !!rv && /scene “The lantern”/.test(rv.textContent) && /changed/.test(rv.textContent) && /added/.test(rv.textContent) && Array.from(rv.querySelectorAll('ins')).some(x => /to the touch/.test(x.textContent)));
const ub = rv && Array.from(rv.querySelectorAll('button')).find(b => /Undo these edits/.test(b.textContent));
if (ub) { ub.click(); await wait(300); }
ck('a text’s changes can be undone from the review', !/to the touch/.test(sc().text) && !/A new last line/.test(sc().text) && /still warm\./.test(sc().text));
const rv2 = q('#dlgReview'); ck('after that the review has nothing left to show for it', !!rv2 && !/scene “The lantern”/.test(rv2.textContent) && T.changes().files.length === 0);
if (rv2) Array.from(rv2.querySelectorAll('button')).find(b => b.textContent === 'Close').click();
// two people, different paragraphs of the same scene: merged without a question
sc().text = sc().text.replace('The gulls go quiet', 'The gulls fall silent'); T.edit(); T.flush(); await wait(100);
window.__tlSaved(false, '', '', { conflicts: { [M1]: theirs(M1, o => { const l = o.scenes[tid].s1; l[0] = { id: l[0].id, t: l[0].t.replace('lantern of green glass', 'lantern of blue glass') }; }) } });
ck('different paragraphs of one scene changed by two people merge without asking, and it saves', await saved() && !q('#dlgConflicts') && /blue glass/.test(sc().text) && /fall silent/.test(sc().text));
// a paragraph both changed: the choice shows the differing words
sc().text = sc().text.replace('blue glass', 'red glass'); T.edit(); T.flush(); await wait(100);
window.__tlSaved(false, '', '', { conflicts: { [M1]: theirs(M1, o => { const l = o.scenes[tid].s1; l[0] = { id: l[0].id, t: l[0].t.replace('blue glass', 'amber glass') }; }) } });
await wait(300);
const cd = q('#dlgConflicts');
ck('a paragraph you both changed is the only question, shown side by side with the differing words marked', !!cd && cd.querySelectorAll('.m3r.k-conflict').length === 1 && /red/.test((cd.querySelector('.side-m ins') || {}).textContent || '') && /amber/.test((cd.querySelector('.side-t ins') || {}).textContent || '') && !cd.querySelector('.m3 del'));
if (cd) { cd.querySelector('[data-c="mine"]').click(); q('#confDone').click(); }
ck('choosing yours keeps yours, and it saves', await saved() && /red glass/.test(sc().text));
// an older copy saved the same scene as plain text, with one word changed: only that line differs, nothing else is flagged
sc().text = sc().text.replace('fall silent', 'fall very silent'); T.edit(); T.flush(); await wait(100);
window.__tlSaved(false, '', '', { conflicts: { [M1]: theirs(M1, o => { o.scenes[tid].s1 = o.scenes[tid].s1.map(p => p.t).join('\n').replace('heavy', 'heavier'); }) } });
ck('plain text from an older copy is matched line by line: a one-word change elsewhere merges without asking', await saved() && !q('#dlgConflicts') && /heavier/.test(sc().text) && /very silent/.test(sc().text));
// a clash resolved by editing the line, and another by keeping both with theirs first
sc().text = sc().text.replace('heavier', 'heaviest'); T.edit(); T.flush(); await wait(100);
window.__tlSaved(false, '', '', { conflicts: { [M1]: theirs(M1, o => { const l = o.scenes[tid].s1; l[0] = { id: l[0].id, t: l[0].t.replace('heavier', 'weighty') }; }) } });
await wait(300);
const ce = q('#dlgConflicts');
ck('the merge shows yours, the result and theirs side by side, line by line, with unchanged lines for context', !!ce && !!ce.querySelector('.m3r.k-conflict .side-m') && !!ce.querySelector('.m3r.k-conflict .res') && !!ce.querySelector('.m3r.k-conflict .side-t') && !!ce.querySelector('.m3r.k-same'));
if (ce) { const rs = ce.querySelector('.m3r.k-conflict .res'); rs.textContent = 'An edited first line.'; rs.dispatchEvent(new Event('input')); q('#confDone').click(); }
ck('a result line edited by hand is kept as written', await saved() && sc().text.split('\n')[0] === 'An edited first line.');
sc().text = sc().text.replace('An edited first line.', 'Mine first.'); T.edit(); T.flush(); await wait(100);
window.__tlSaved(false, '', '', { conflicts: { [M1]: theirs(M1, o => { const l = o.scenes[tid].s1; l[0] = { id: l[0].id, t: 'Theirs first.' }; }) } });
await wait(300);
const cf = q('#dlgConflicts'); if (cf) { cf.querySelector('[data-c="both2"]').click(); q('#confDone').click(); }
ck('Both, theirs first puts their line above yours', await saved() && sc().text.indexOf('Theirs first.\nMine first.') === 0);
// the review: undo one line, keep the others
sc().text = sc().text.replace('Mine first.', 'Mine changed.') + '\nAnother new line.'; T.edit(); T.flush(); await wait(100);
T.review(); await wait(200);
const rv3 = q('#dlgReview'), lineUndo = rv3 && Array.from(rv3.querySelectorAll('.pdrow.add .pdundo'))[0];
if (lineUndo) { lineUndo.click(); await wait(300); }
ck('in the review each changed line has its own Undo: undoing the added line keeps your other change', !!lineUndo && !/Another new line/.test(sc().text) && /Mine changed\./.test(sc().text));
const rv4 = q('#dlgReview'); if (rv4) Array.from(rv4.querySelectorAll('button')).find(b => b.textContent === 'Close').click();

// line by line from both sides: one line from yours, the next from theirs
const two = sc().text.split('\n'); sc().text = ['My A', 'My B'].concat(two.slice(2)).join('\n'); T.edit(); T.flush(); await wait(100);
window.__tlSaved(false, '', '', { conflicts: { [M1]: theirs(M1, o => { const l = o.scenes[tid].s1; l[0] = { id: l[0].id, t: 'Their A' }; l[1] = { id: l[1].id, t: 'Their B' }; }) } });
await wait(300);
const cg = q('#dlgConflicts'), cr = cg ? Array.from(cg.querySelectorAll('.m3r.k-conflict')) : [];
if (cr.length === 2) { cr[1].querySelector('[data-c="theirs"]').click(); await wait(50); }
const cr2 = cg ? Array.from(cg.querySelectorAll('.m3r.k-conflict')) : []; if (cr2[0]) { cr2[0].querySelector('[data-c="add-theirs"]').click(); await wait(50); }
if (cg) q('#confDone').click();
ck('each line can come from either side: yours for one, theirs for the next, and a line can take both', cr.length === 2 && await saved() && sc().text.indexOf('My A\nTheir A\nTheir B\n') === 0);
// a real second window: its first save gives the story its hidden id, and its scene edit changes the cached word count and preview; none of that is a question
const E1 = 'entries/episode--m1.json';
sc().text = sc().text.replace('My A', 'My A again'); T.edit(); T.flush(); await wait(100);
window.__tlSaved(false, '', '', { conflicts: {
  'data.json': theirs('data.json', o => { o.meta = Object.assign({}, o.meta, { id: 'someoneelsesid1' }); }),
  [E1]: theirs(E1, o => { const s0 = o.scenes[tid].find(x => x.id === 's1'); s0.words = 999; s0.preview = 'Their preview'; }),
  [M1]: theirs(M1, o => { const l = o.scenes[tid].s1; l[l.length - 1] = { id: l[l.length - 1].id, t: l[l.length - 1].t + ' (their end)' }; }) } });
ck('the hidden story id and a scene’s cached word count and preview are never asked about; different lines merge on their own', await saved() && !q('#dlgConflicts') && /My A again/.test(sc().text) && /\(their end\)/.test(sc().text));
note();
