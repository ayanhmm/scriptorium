const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s);
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest, MIRA = 'bodies/char--Mira.json';
const until = async (f, ms) => { for (let i = 0; i < (ms || 8000) / 100 && !f(); i++) await wait(100); return f(); };
const state = () => (q('#saveState') || {}).textContent || '';

await wait(300); await T.load(['char:Mira']);
// 1. someone else holds the turn (the story's lock file says Priya is saving): this save waits, then goes through
T.data().details['char:Mira'].text.premise = 'Waited my turn'; T.edit(); T.save();
ck('while someone else is saving, Save waits its turn and says who it is waiting for', await until(() => /Waiting: Priya is saving/.test(state()), 3000));
ck('when their turn ends, the save goes through', await until(() => /^Saved /.test(state()), 16000));
// 2. a save of ours is replaced a moment later by one that never saw it: noticed, merged back, saved again
const before = await T.host({ op: 'read', path: MIRA });
T.data().details['char:Mira'].text.premise = 'My premise, saved'; T.edit(); T.save();
await until(() => /^Saved /.test(state()) && !T.dirty(), 5000);
const ourFp = T.fp(MIRA), theirs = JSON.parse(before.text);
theirs.text = Object.assign({}, theirs.text, { backstory: [{ id: 'pzz1', t: 'Their backstory, saved at the same moment' }] }); theirs._by = 'Priya'; theirs._parent = before.fp;
const w = await T.host({ op: 'write', path: MIRA, text: JSON.stringify(theirs, null, 1) });   // the other save lands right after ours, built on the version before ours
ck('(the other save landed)', w.ok);
ck('a moment after saving, the page notices that its save was replaced by one that never saw it', await until(() => /same moment/.test((q('#toast') || {}).textContent || ''), 6000));
ck('both are merged and saved again: your premise and their backstory', await until(() => /^Saved /.test(state()) && !T.dirty() && /Their backstory/.test(T.data().details['char:Mira'].text.backstory || '') && T.data().details['char:Mira'].text.premise === 'My premise, saved', 8000));
const disk = JSON.parse((await T.host({ op: 'read', path: MIRA })).text);
ck('on disk the merged file says it brought back the replaced save', (disk._merged || []).indexOf(ourFp) >= 0 && /Their backstory/.test(JSON.stringify(disk.text.backstory)) && /My premise, saved/.test(JSON.stringify(disk.text.premise)));
note();
