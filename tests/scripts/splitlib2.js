const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);

ck('the copy is listed next to the original', titles().length === 2 && !!card('Split Story') && !!card('Split Story copy'));
card('Split Story').querySelectorAll('.acts button')[0].click(); await wait(200);   // Rename
q('#dlgInput').value = 'Renamed Pieces'; note(); q('#form').requestSubmit(); await wait(2000);
