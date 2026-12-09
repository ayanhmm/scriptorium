// Tests for fixes of the fourth review that merge with another writer (2026-12-08): 6 no save while the merge window is open, 4 comments survive a merge,
// 5 a text changed by someone else since opening is merged, 3 an automatic merge does not stop going back to the stories (continued in fix_merge2.js)
const T = window.__tlTest, CH = 'index/chapters.json';
const theirs = async (path, change) => {   // Priya saves this file, built on what is on disk now
  const r = await T.host({ op: 'read', path }); const o = JSON.parse(r.text); change(o); o._by = 'Priya'; o._parent = r.fp;
  return T.host({ op: 'write', path, text: JSON.stringify(o, null, 1) });
};
const chap = (o, id) => o.moments.find(m => m.id === id);
try {
await wait(500);
// 6. both renamed chapter 2: the merge window asks; while it is open, Save is refused and nothing is written over Priya's
await theirs(CH, o => { chap(o, 'm2').title = 'Priya’s title'; });
T.data().moments.find(m => m.id === 'm2').title = 'My title'; T.edit(); T.flush(); T.save();
await until(() => q('#dlgConflicts'), 8000);
ck('both renamed chapter 2: the merge window opens and asks', !!q('#dlgConflicts') && T.mergePending());
T.save(); await wait(800);
const disk1 = JSON.parse((await T.host({ op: 'read', path: CH })).text);
ck('while the merge window is open, Save is refused (it says so), and Priya’s title is still on disk', /merge window is open/.test(T.status()) && chap(disk1, 'm2').title === 'Priya’s title');
q('#confDone').click(); await saved();
ck('after choosing in the window, the save goes through', !T.dirty() && !T.mergePending());
// 4. both changed the same comment on a side note: the merge keeps the comments (never an empty list)
await T.load(['episode:m1']);
await theirs('bodies/episode--m1.json', o => { o.notes.n1.comments[0].text = 'Priya’s comment'; });
T.data().details['episode:m1'].notes.find(n => n.id === 'n1').comments[0].text = 'My comment'; T.edit(); T.flush(); T.save();
await until(() => q('#dlgConflicts') || /^Saved /.test(T.status()), 8000);
if (q('#confDone')) q('#confDone').click();
await saved();
const n1 = T.data().details['episode:m1'].notes.find(n => n.id === 'n1'), diskN = JSON.parse((await T.host({ op: 'read', path: 'bodies/episode--m1.json' })).text).notes.n1;
ck('a comment both changed: the merge keeps the note’s comments, in the story and on disk', (n1.comments || []).length === 1 && /comment/.test(n1.comments[0].text) && (diskN.comments || []).length === 1);
// 5. Priya added a scene to chapter 2 after this page opened it; reading chapter 2 and editing another of its scenes keeps her scene's words
const sB = { id: 'sPri', title: 'Priya’s scene', words: 4, preview: 'Priya wrote this scene.' };
await theirs('entries/episode--m2.json', o => { o.scenes.plot.push(sB); });
await theirs('bodies/episode--m2.json', o => { o.scenes.plot.sPri = [{ id: 'pPri1', t: 'Priya wrote this scene.' }]; });
await T.load(['episode:m2']);
const m2 = T.data().details['episode:m2']; m2.scenes.plot[0].text = 'My edit to the first scene'; T.edit(); T.flush(); T.save();
await until(() => q('#dlgConflicts') || /^Saved /.test(T.status()), 10000);
if (q('#confDone')) q('#confDone').click();
await saved();
const b2 = JSON.parse((await T.host({ op: 'read', path: 'bodies/episode--m2.json' })).text);
ck('her new scene keeps its words on disk after my save', JSON.stringify(b2.scenes.plot.sPri || []).includes('Priya wrote this scene.') && JSON.stringify(b2.scenes.plot).includes('My edit to the first scene'));
// 3. Priya renamed chapter 3 while I renamed chapter 4 (no question to ask): going back to the stories with Save merges, saves and goes
await theirs(CH, o => { chap(o, 'm3').title = 'Priya renamed three'; });
T.data().moments.find(m => m.id === 'm4').title = 'I renamed four'; T.edit(); T.flush();
note();
q('#homeBtn').click(); await wait(400);   // back to the stories (the website: the page's question, answered Save: review 2026-12-09 mac/web #18)
const saveIt = qa('dialog[open] button').find(b => /^Save$/.test(b.textContent.trim())); if (saveIt) saveIt.click();
await wait(6000);
ck('an automatic merge does not stop going back to the stories (still on the story 6 s later)', false);
} catch (e) { ck('ERROR ' + e.message, false); }
note();
