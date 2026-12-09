// Review 2026-12-09 #1: a new story open in two windows. This page opened it while it was one file (its first save would be "fresh"); meanwhile another
// window saved it into pieces with a new character, Zed. This page then saves: nothing of the other window's may be lost.
const T = window.__tlTest;
await wait(300); await T.loadAll && T.loadAll();
const before = (await T.host({ op: 'stamps', paths: ['data.json'] })).stamps['data.json'];
let other = false;
for (let i = 0; i < 150 && !other; i++) { await wait(100); const st = (await T.host({ op: 'stamps', paths: ['data.json', 'entries/char--Zed.json'] })).stamps; other = st['data.json'] !== before && !!st['entries/char--Zed.json']; }
ck('(the other window saved the story into pieces while this page was open)', other);
T.data().details['char:Mira'].text.premise = 'Written in the late window'; T.edit(); T.flush(); await wait(100);
T.save();
for (let i = 0; i < 60 && (T.dirty() || !/^Saved /.test(T.status())); i++) { await wait(200); if (q('#dlgConflicts') && q('#dlgConflicts').open) { const keep = q('#confDone'); if (keep) keep.click(); } if (!T.dirty() && !/^Saved /.test(T.status()) && i % 10 === 9) T.save(); }
ck('the late window\'s save went through in the end', !T.dirty() && /^Saved /.test(T.status()));
ck('the late window now has the other window\'s new character', T.data().entities.some(e => e.id === 'Zed'));
note();
return JSON.stringify({ checks });
