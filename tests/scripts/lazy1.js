const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s);
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest, MIRA = 'bodies/char--Mira.json';
const saved = async () => { for (let i = 0; i < 30 && !/^Saved /.test(q('#saveState').textContent); i++) await wait(100); return /^Saved /.test(q('#saveState').textContent); };
const until = async f => { for (let i = 0; i < 40 && !f(); i++) await wait(100); return f(); };

await wait(300);
ck('a story opens without its text: nothing of an entry\'s words or snapshots is in memory, but every file\'s stamp is known', !T.loaded('char:Mira') && !T.loaded('episode:m1') && !T.loaded('episode:m2') && T.savedText(MIRA) === undefined && /^\d+:\d+$/.test(T.stampOf(MIRA)) );
ck('entries not read yet are still there, with their scenes, so nothing looks empty', !!T.data().details['episode:m3'] && T.data().details['episode:m3'].scenes.plot[0].id === 's4' && !!T.data().details['char:Mira']);
// change things around unread entries, delete one that was never read, and save
T.data().moments.find(m => m.id === 'm1').title = 'Lazy title'; delete T.data().details['episode:m3']; T.edit(); T.flush(); T.save();
ck('a save with entries never read goes through', await saved());
ck('nothing was read to save', !T.loaded('episode:m1') && !T.loaded('episode:m2') && !T.loaded('char:Mira'));
// the details panel reads the entry it shows
T.openTab('char', 'Mira', 'text');
ck('the details panel reads its entry\'s text when opened, and shows it', await until(() => T.loaded('char:Mira') && /net-mender/.test((q('#dBody') || {}).textContent || '')));
ck('what was read is known as saved, with who saved it', !!T.savedText(MIRA) && T.whoOf(MIRA).by === 'Someone' && !T.dirty());
ck('only that entry was read', !T.loaded('episode:m2') && !T.loaded('episode:m1'));
// undo steps made before it was read still have its text
T.data().details['char:Mira'].text.premise = 'Lazy premise'; T.edit(); T.flush(); await wait(100);
window.__tlMenu('undo'); await wait(200); if (T.data().details['char:Mira'].text.premise === 'Lazy premise') { window.__tlMenu('undo'); await wait(200); }
ck('undo after reading brings back its words, not an empty entry', /net-mender/.test(T.data().details['char:Mira'].text.premise || ''));
window.__tlMenu('redo'); await wait(200); if (T.data().details['char:Mira'].text.premise !== 'Lazy premise') { window.__tlMenu('redo'); await wait(200); }
ck('redo brings the change again', T.data().details['char:Mira'].text.premise === 'Lazy premise');
T.save(); ck('it saves', await saved());
// features that only read the whole story work on a copy: the story being edited keeps just what was opened
const wc = JSON.parse(await T.whole());
ck('a whole-story copy has every text and snapshot, read one at a time, while the story itself still has only what was opened', /grain store/.test(JSON.stringify(wc.details['episode:m2'].text)) && !/__unloaded/.test(JSON.stringify(wc.details)) && !T.loaded('episode:m2') && !T.loaded('episode:m1') && !T.dirty());
T.search(); for (let i = 0; i < 40 && q('#search').hidden; i++) await wait(100);
const si = q('#searchIn'); si.value = 'grain store'; si.dispatchEvent(new Event('input')); await wait(200);
ck('search finds words in a chapter never opened, without reading it into the story', /grain store/i.test(q('#searchRes').textContent) && !T.loaded('episode:m2'));
si.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); await wait(100);
// a feature that changes every text reads everything into the story itself
await T.loadAll();
ck('reading the whole story leaves nothing unread', T.loaded('episode:m1') && T.loaded('episode:m2') && /lantern/.test(T.data().details['episode:m1'].text.premise) && T.data().details['episode:m1'].scenes.plot.every(s => typeof s.text === 'string') && !T.dirty());
note();
