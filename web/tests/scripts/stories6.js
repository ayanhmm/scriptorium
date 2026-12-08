const T = window.__tlTest;
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);

ck('Delete removes the story', titles().length === 3 && !card('Renamed copy') && !!card('Renamed'));
return JSON.stringify({ checks });
