// (after fix_restore_whole1.js) the whole-story backup is open in the old layout: its first save writes the pieces again; then no lost saves are found
const T = window.__tlTest;
await wait(600);
T.data().meta.title = T.data().meta.title + ' again'; T.edit(); T.flush(); T.save(); await saved(12000);
ck('the restored story saves (into pieces again)', !T.dirty());
const c = await T.host({ op: 'checks' });
ck('none of the saves it replaced is taken for a lost save', c && c.ok !== false && !(c.lost || []).length);
return JSON.stringify({ checks });
