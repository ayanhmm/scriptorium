const T = window.__tlTest;
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);

const D = T.data();
ck('a file with the old column name is upgraded', D.tabs.episode.some(t => t.type === 'foreshadow' && t.label === 'Callbacks') && !D.tabs.episode.some(t => t.label === 'Foreshadowing'));
ck('and the data is kept', D.entities.length === 8 && D.moments.length === 8);
return JSON.stringify({ checks });
