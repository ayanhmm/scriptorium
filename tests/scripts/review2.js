// The third review's fixes (2026-12-01): nothing a writer wrote is ever lost without a word
const T = window.__tlTest, saved = () => until(() => !T.dirty() && /^Saved /.test(T.status()), 8000);
try {
await wait(400);
// 1. renaming a character or belonging whose text was never opened keeps its text (it is read first)
ck('Mira and the Silver compass have not been read yet', T.unread('char:Mira') && T.unread('weapon:Silver compass'));
const r1 = await T.rename('char', 'Mira', 'Mirabel'); const r2 = await T.rename('weapon', 'Silver compass', 'Old compass');
const mb = T.data().details['char:Mirabel'], oc = T.data().details['weapon:Old compass'];
ck('the renames went through, after reading their texts', r1 === true && r2 === true && !T.unread('char:Mirabel') && mb && /\S/.test(JSON.stringify(mb.text.premise || '')) && oc && /\S/.test(JSON.stringify(oc.text.powers || '')));
T.save(); await saved();
ck('the rename is saved', !T.dirty());
// 2. a text file that is there but damaged (not JSON) is never taken for an empty one
T.openTab('episode', 'm3', 'plot'); await wait(1200);
ck('a damaged text file stays unread (never taken for an empty one)', T.unread('episode:m3'));
// 3. a text longer than the limit is never cut: the save is refused, with a message, and nothing is lost
T.openTab('episode', 'm1', 'plot'); await until(() => T.loaded('episode:m1'));
const sc = () => { const m1 = T.data().details['episode:m1']; return m1.scenes[Object.keys(m1.scenes)[0]][0]; };
sc().text = 'x'.repeat(400001); T.edit(); T.flush(); T.save(); await wait(800);
ck('a scene over 400,000 characters is not saved, and the top bar says why', T.dirty() && /^NOT SAVED/.test(T.status()) && /characters long/.test(T.status()) && T.textCuts().length === 1);
ck('the text is still all there in the story', sc().text.length === 400001);
sc().text = 'y'.repeat(70000); T.edit(); T.flush(); T.save(); await saved();
ck('a scene of 70,000 characters (over the old limit) is saved whole', !T.dirty());
} catch (e) { ck('ERROR ' + e.message, false); }
note();
