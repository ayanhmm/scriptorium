// Review 2026-12-09 mac/web #25: a shortcut deep inside an old backup does not stop saving (backups are checked when listed or restored); the walk stays quick
const T = window.__tlTest;
try {
await wait(500);
T.data().meta.title = 'Saved past an old backup'; T.edit(); T.flush(); T.save(); await saved();
ck('#25 the save went through', !T.dirty() && /^Saved /.test(T.status()));
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
