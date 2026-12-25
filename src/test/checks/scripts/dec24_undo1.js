// Review 2026-12-24 #1: something deleted unread, brought back with Undo, changed and saved, then deleted again: Undo still brings back its text, as last saved
const T = window.__tlTest, K = 'weapon:Silver compass';
const there = () => T.data().weapons.some(w => w.id === 'Silver compass');
const back = async () => { for (let i = 0; i < 6 && !there(); i++) { window.__tlMenu('undo'); await wait(250); } };
// ==== on every page
await wait(400);
ck('(the compass has not been read yet)', T.unread(K));
T.remove('weapon', 'Silver compass'); T.flush(); T.save(); await saved();
await goMenu('undo');   // (its connection went with it: Undo first goes to the Connections page)
// ==== next page
await back();
ck('Undo after the first deletion brings it back with its text', there() && /\S/.test((T.data().details[K].text || {}).powers || ''));
T.data().details[K].text.powers = 'It points at whoever is lying.'; T.edit(); T.flush(); T.save(); await saved();
// its text is let go of after a while; the undo steps taken since then hold only its card
T.lastUse(K, 0); T.idle(1); T.idle(600000); await wait(50);
ck('(its text was let go of)', T.unread(K));
T.histBudget(1); T.data().meta.title = 'One more step'; T.edit(); T.flush();
T.data().meta.title = 'And one more'; T.edit(); T.flush(); T.histBudget(1e9);
T.remove('weapon', 'Silver compass'); T.flush(); T.save(); await saved();
await goMenu('undo');   // (the belonging itself is shown on the chart)
// ==== next page
await back(); if (there()) await T.load([K]);
ck('Undo after the second deletion brings back its text too', there() && ((T.data().details[K] || {}).text || {}).powers === 'It points at whoever is lying.');
note();
return JSON.stringify({ checks });
