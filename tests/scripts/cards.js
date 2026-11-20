const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);

await wait(300);
ck('all three stories are listed', titles().length === 3);
ck('a story with no card shows its real title and counts', !!card('Alpha') && /8 chapters · 8 characters · 6 scenes/.test(card('Alpha').querySelector('.meta').textContent));
ck('a card that matches is trusted: its title and word count are shown without reading the story', !!card('Bravo from the card') && !card('Bravo') && /4[,.  ]?242/.test(card('Bravo from the card').querySelector('.when').textContent));
ck('a card that no longer matches is not trusted: the real title is shown', !!card('Charlie') && !card('Charlie stale'));
note();
