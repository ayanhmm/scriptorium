const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s);
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest, M2 = 'bodies/episode--m2.json';
const until = async (f, ms) => { for (let i = 0; i < (ms || 6000) / 100 && !f(); i++) await wait(100); return f(); };
const saved = () => until(() => /^Saved /.test((q('#saveState') || {}).textContent || '') && !T.dirty(), 8000);
const en = k => T.data().details[k], plot = k => Object.keys(en(k).scenes)[0];

await wait(300); T.keepTexts(2);
const words0 = JSON.stringify(T.order());
// 1. reading more texts than are kept lets go of the ones used least recently (no unsaved change, not on screen)
await T.load(['episode:m1']); await T.load(['episode:m2']); await T.load(['episode:m3']); await T.load(['episode:m4']); await wait(100);
const held = ['m1', 'm2', 'm3', 'm4'].filter(m => T.loaded('episode:' + m));
ck('past the number kept, the texts used least recently are let go', held.join() === 'm3,m4');
ck('an entry let go is "not read yet" again: its description stays, its text is not in memory', !!en('episode:m1') && en('episode:m1').scenes[plot('episode:m1')].length > 0 && !/lantern of green glass/.test(JSON.stringify(en('episode:m1'))));
ck('letting go is not a change: nothing to save', !T.dirty() && T.changes().files.length === 0);
ck('the board still has its word counts (kept from before)', JSON.stringify(T.order()) === words0);
// 2. an entry with an unsaved change is never let go, nor the one open in the panel
en('episode:m3').text.premise = 'An unsaved premise'; T.edit(); T.flush();
T.openTab('char', 'Mira', 'premise'); await until(() => T.loaded('char:Mira'), 4000);
await T.load(['episode:m5']); await T.load(['episode:m6']); await wait(100);
ck('an entry with an unsaved change keeps its text', T.loaded('episode:m3') && en('episode:m3').text.premise === 'An unsaved premise');
ck('the entry open in the panel keeps its text', T.loaded('char:Mira'));
T.save(); ck('it saves', await saved());
await T.load(['episode:m1']); await wait(100);
ck('after saving it can be let go too', !T.loaded('episode:m3'));
await T.load(['episode:m3']);
ck('read again, it has its saved text back', en('episode:m3').text.premise === 'An unsaved premise');
// 3. undo still works across a text that was let go
await T.load(['episode:m2']); const old2 = en('episode:m2').text.premise;
en('episode:m2').text.premise = 'A premise to undo later'; T.edit(); T.flush(); T.save(); await saved();
await T.load(['episode:m4']); await T.load(['episode:m5']); await T.load(['episode:m6']); await wait(100);
ck('(the edited chapter was let go after saving)', !T.loaded('episode:m2'));
window.__tlMenu('undo'); await wait(200); if (!T.dirty()) { window.__tlMenu('undo'); await wait(200); }
ck('undo brings back the earlier text of a chapter that was let go, as a change to save', T.loaded('episode:m2') && en('episode:m2').text.premise === old2 && T.dirty());
T.save(); ck('and saving it writes it', await saved() && JSON.stringify(JSON.parse((await T.host({ op: 'read', path: M2 })).text).text.premise).indexOf(old2.slice(0, 20)) >= 0);
// 4. the undo history has a size limit as well as a number of steps
T.histBudget(4000); await T.load(['char:Mira']);
for (let i = 0; i < 8; i++) { en('char:Mira').text.premise = 'Long text ' + i + ' ' + 'x'.repeat(1500); T.edit(); T.flush(); await wait(30); }
ck('past its size limit, the oldest undo steps are let go', T.histN() <= 3);
note();
