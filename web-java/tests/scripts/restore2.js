const T = window.__tlTest;
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);

const D = T.data();
ck('the chosen earlier version is now open', D.meta.title === 'Old Version' && D.entities.length === 7);
ck('the page shows it', q('#projTitle').textContent === 'Old Version');
return JSON.stringify({ checks });
