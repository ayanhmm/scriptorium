const T = window.__tlTest;
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);

ck('Duplicate adds a copy', titles().length === 4 && !!card('Renamed copy'));
card('Renamed copy').querySelectorAll('.acts button')[2].click(); note(); await wait(2000);
return 'navigated';
