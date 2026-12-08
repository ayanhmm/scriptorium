const T = window.__tlTest;
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);

ck('the story was renamed', !!card('Renamed') && !card('Fresh One'));
card('Renamed').querySelectorAll('.acts button')[1].click(); note(); await wait(2000);
return 'navigated';
