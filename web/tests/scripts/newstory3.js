const T = window.__tlTest;
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);

q('.card.new').click(); await wait(200);
ck('the box is not ticked for the next one', q('#dlgDemo').checked === false);
q('#dlgInput').value = 'Blank Tale'; q('#form').requestSubmit(); note(); await wait(2000);
return 'navigated';
