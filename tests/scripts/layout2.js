const T = window.__tlTest;
await wait(300);
const D = T.data();
ck('a story in the older pieces layout (details/) opens whole', D.entities.length === 8 && !!D.details['episode:m1'] && !!D.details['char:Mira'] && !T.dirty());
D.meta.title = 'Converted'; T.edit(); await wait(200); q('#saveBtn').click(); await wait(1500);
ck('it saved', /^Saved /.test(q('#saveState').textContent));
note();
