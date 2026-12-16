const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);

ck('a story kept in pieces is listed with its title and chapters, from its index', titles().length === 1 && !!card('Split Story') && card('Split Story').querySelector('.meta').textContent === '8 chapters');
note(); card('Split Story').querySelectorAll('.acts button')[1].click(); await wait(2000);   // Duplicate: the page comes back reloaded
