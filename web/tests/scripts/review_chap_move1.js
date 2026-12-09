// Review 2026-12-09 mac/web #6: moving a chapter with ▲ in Elements ▸ Chapters… across the start of an arc keeps every arc (one was silently dropped)
const T = window.__tlTest;
try {
await wait(400);
q('#toolsBtn').click(); await wait(150);
const item = qa('#colPop .mi, #colPop button, #colPop [role=menuitem]').find(x => /^Chapters…/.test(x.textContent.trim()));
item.click(); await until(() => q('#dlgMoments') && q('#dlgMoments').open, 3000);
const rows = qa('#dlgMoments tbody tr'), up = rows[3] && rows[3].querySelector('button[aria-label="Move up"]');
ck('(the Chapters window is open, with ▲ on chapter 4)', !!up);
up.click(); await wait(300);
ck('#6 chapter 4 moved up', T.data().moments[2].id === 'm4');
ck('#6 every arc is still there, with its name and description', ['a1', 'a2', 'a3'].every(id => (T.data().arcs || []).some(a => a.id === id && a.name && a.desc)));
q('#dlgMoments').close();
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
