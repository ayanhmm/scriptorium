const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);

ck('the rename shows', !!card('Renamed Pieces') && !card('Split Story'));
return JSON.stringify({ checks });
