const T = window.__tlTest;
await wait(600);
T.openTab('char', 'Mira', 'text'); await until(() => T.loaded('char:Mira'));
ck('the folder copy is back (Mira\'s text as it was before the two saves)', !/version/.test(JSON.stringify(T.data().details['char:Mira'].text.premise || '')));
const c = await T.host({ op: 'checks' });
ck('no save it replaced is taken for a lost save (nothing would be merged back over the restore)', c && c.ok !== false && !(c.lost || []).length);
await wait(1500);
ck('and the story is not changed by opening it', !T.dirty());
return JSON.stringify({ checks });
