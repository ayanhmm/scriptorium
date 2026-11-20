const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);

await wait(300);
ck('all three stories are listed', titles().length === 3);
ck('a story with no card shows its real title and number of chapters, and no other counts', !!card('Alpha') && card('Alpha').querySelector('.meta').textContent === '8 chapters');
ck('a card that is right is trusted: its title is shown without reading the story', !!card('Bravo from the card') && !card('Bravo') && card('Bravo from the card').querySelector('.meta').textContent === '8 chapters');
ck('a card that names another folder is not trusted: the real title and chapters are shown', !!card('Charlie') && !card('Charlie stale') && card('Charlie').querySelector('.meta').textContent === '8 chapters');
note();
