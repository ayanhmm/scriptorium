const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);

await wait(300);
ck('all three stories are listed', titles().length === 3);
ck('a story with no card shows its real title and number of chapters, and no other counts', !!card('Alpha') && card('Alpha').querySelector('.meta').textContent === '8 chapters');
ck('a card that is right is trusted: its title is shown without reading the story', !!card('Bravo from the card') && !card('Bravo') && card('Bravo from the card').querySelector('.meta').textContent === '8 chapters');
ck('a card that names another folder is not trusted: the real title and chapters are shown', !!card('Charlie') && !card('Charlie stale') && card('Charlie').querySelector('.meta').textContent === '8 chapters');
note();
