// The third review's fixes (2026-12-01): Import a Copy, then undo, then save never empties texts that were never opened
const T = window.__tlTest, saved = () => until(() => !T.dirty() && /^Saved /.test(T.status()), 8000);
try {
await wait(400);
// 4. Import a Copy, then undo, then save: texts never read are not emptied
ck('chapter 2 has not been read yet', T.unread('episode:m2'));
const whole = JSON.parse(await T.whole()); whole.meta.title = 'Imported copy';
const imp = await T.importCopy(whole);
ck('the copy was imported (after reading the whole story)', imp === true && T.data().meta.title === 'Imported copy');
window.__tlMenu('undo'); await wait(300); if (T.data().meta.title === 'Imported copy') { window.__tlMenu('undo'); await wait(300); }
ck('undo brought the story back', T.data().meta.title !== 'Imported copy');
T.save(); await saved();
ck('and it saves', !T.dirty());
} catch (e) { ck('ERROR ' + e.message, false); }
note();
