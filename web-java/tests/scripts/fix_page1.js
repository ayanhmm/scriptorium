// Tests for page fixes of the fourth review (2026-12-08): 12 limits refuse (comments, snapshots), 19 colours, 20 a queued leave dropped on a failed save,
// 21 one question for one failed save, 23 four reads at a time, 26 the side-note limit, 27 texts not read again after an edit, 33 screen readers and keyboard
const T = window.__tlTest, tl = window.webkit.messageHandlers.tl, sent = [];
let inflight = 0, maxIn = 0;
try {
  const orig = tl.postMessage.bind(tl); tl.postMessage = m => { if (m && m.type === 'call' && m.op === 'read') { inflight++; maxIn = Math.max(maxIn, inflight); } return orig(m); };
  const R = window.__tlReply; window.__tlReply = function (t, r) { if (r && 'text' in r) { sent.push('read'); if (inflight > 0) inflight--; } return R.apply(this, arguments); };   // (reads counted from the answers, which always arrive here)
} catch (e) {}
const m1 = () => T.data().details['episode:m1'];
try {
await wait(500);
// 23. reading many texts: several at a time
T.keepTexts(100); await T.loadAll(); await wait(300);
ck('(the page’s reads can be counted)', sent.length > 0);
ck('reading the whole story reads several texts at a time (at most four)', maxIn >= 2 && maxIn <= 4);
// 27. a whole copy for searches and the table: an edit does not read every text again
T.keepTexts(1); T.trim(); await wait(200);
await T.whole(); const n0 = sent.filter(o => o === 'read').length;
T.data().meta.title = T.data().meta.title + ' '; T.edit(); T.data().meta.title = T.data().meta.title.trim(); T.edit();
await T.whole(); const n1 = sent.filter(o => o === 'read').length;
ck('after an edit, the whole copy is made again without reading the texts again', n0 > 0 && n1 === n0);
T.keepTexts(100); await T.loadAll();
// 12. a 101st comment on a side note, a snapshot over the limit: the save is refused, saying why, and nothing is cut
const n1note = m1().notes.find(n => n.id === 'n1'), keepC = n1note.comments.slice();
for (let i = 0; i < 101; i++) n1note.comments.push({ id: 'cx' + i, text: 'comment ' + i, at: '' });
T.edit(); T.flush(); T.save(); await wait(800);
ck('a 101st comment: the save is refused, saying why', T.dirty() && /^NOT SAVED/.test(T.status()) && /comments/.test(T.status()) && n1note.comments.length === keepC.length + 101);
n1note.comments = keepC; T.edit(); T.flush(); T.save(); await saved();
const sc = m1().scenes.plot[0]; sc.snaps = [{ id: 'snx', name: 'big', at: '', title: '', text: 'z'.repeat(400001) }];
T.edit(); T.flush(); T.save(); await wait(800);
ck('a snapshot over 400,000 characters: the save is refused, saying why', T.dirty() && /snapshot/.test(T.status()));
delete sc.snaps; T.edit(); T.flush(); T.save(); await saved();
// 26. the side-note limit for every way of adding one
const notes = m1().notes, keepN = notes.slice();
while (notes.length < 200) notes.push({ id: 'nx' + notes.length, text: '' });
ck('with 200 side notes there is no room for another', T.roomForNote('episode:m1') === false);
m1().notes = keepN; T.edit(); T.flush();
ck('with fewer there is', T.roomForNote('episode:m1') === true);
// 19. a colour that is not a colour is never written into a style (it could make the app contact a server)
const g0 = T.data().groups[0], keepCol = g0.color;
g0.color = 'url(https://example.invalid/beacon)'; T.edit(); T.flush(); await wait(400);
const leaked = Array.from(document.querySelectorAll('*')).some(e => /url\(https:\/\/example\.invalid/.test((e.getAttribute('style') || '') + (e.getAttribute('fill') || '') + (e.getAttribute('stroke') || '')));
ck('a group colour like url(…) never reaches a style on screen', !leaked);
g0.color = keepCol; T.edit(); T.flush(); T.save(); await saved();
// 33. while something is unsaved, "Unsaved changes" is a button the keyboard reaches; a save is not read out file by file
T.data().meta.title = T.data().meta.title + '!'; T.edit(); T.flush(); await wait(200);
const st = q('#saveState');
ck('"Unsaved changes" can be reached and opened from the keyboard', st.getAttribute('role') === 'button' && st.tabIndex === 0);
T.data().meta.title = T.data().meta.title.slice(0, -1); T.edit(); T.save(); await saved();
ck('after the save the status is no longer busy, nor a button', st.getAttribute('aria-busy') === 'false' && st.getAttribute('role') === null);
// 20. a leave waiting on a save is dropped when that save fails; a later save does not suddenly leave
let left = false; T.queueAfterSaved(() => { left = true; });
sc.text = 'x'.repeat(400001); T.edit(); T.flush(); T.save(); await wait(800);
sc.text = 'Back to a normal length'; T.edit(); T.flush(); T.save(); await saved();
ck('a leave that waited on a failed save does not happen on a later save', left === false && !T.dirty());
// 21. one failed save while leaving the story: the app is told once
sc.text = 'y'.repeat(400001); T.edit(); T.flush();
window.webkit.messageHandlers.tl.postMessage({ type: 'home' });
await until(() => window.__tlSaveFailCount >= 1, 6000); await wait(1500);
ck('a save that fails while leaving is reported to the app once', window.__tlSaveFailCount === 1);
sc.text = 'Back again'; T.edit();
} catch (e) { ck('ERROR ' + e.message, false); }
note();
