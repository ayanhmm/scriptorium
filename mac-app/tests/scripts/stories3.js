const T = window.__tlTest;
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);

ck('the new story is in the list', titles().length === 3 && !!card('Fresh One'));
card('Fresh One').querySelectorAll('.acts button')[0].click(); await wait(200);
ck('Rename asks with the current name', q('#dlgTitle').textContent === 'Rename story' && q('#dlgInput').value === 'Fresh One');
q('#dlgInput').value = 'Renamed'; q('#form').requestSubmit(); note(); await wait(2000);
return 'navigated';
