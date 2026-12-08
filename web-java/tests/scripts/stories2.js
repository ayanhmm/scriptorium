const T = window.__tlTest;
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);

ck('a new story opens in the editor', q('#projTitle').textContent === 'Fresh One' && !q('#homeBtn').classList.contains('plain'));
ck('the new story is empty', T.data().entities.length === 0 && T.data().moments.length === 0);
note(); q('#homeBtn').click(); await wait(2000);
return 'navigated';
