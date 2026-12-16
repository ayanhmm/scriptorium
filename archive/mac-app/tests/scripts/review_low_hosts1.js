// Review 2026-12-09 mac/web #40: a set of suggestions over 60 MB is refused, never cut short; #39: a save keeps its time on the card
const T = window.__tlTest;
try {
await wait(400);
const r = await T.host({ op: 'suggestion', name: 'huge' });
ck('#40 a set of suggestions over 60 MB (in bytes) is refused with a message, never cut short', r.ok === false && /60 MB/.test(r.error || ''));
T.data().meta.title = 'The Salt Road'; T.data().details['char:Mira'] && T.load && await T.load(['char:Mira']);
T.data().details['char:Mira'].text.premise = 'A save that writes only her text'; T.edit(); T.flush(); T.save(); await saved();
ck('(the save went through)', !T.dirty() && /^Saved /.test(T.status()));
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
