const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest;
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);

ck('the stories screen is the first screen', !!q('#grid') && !q('#projTitle'));
ck('the old single story was moved into the list', titles().length === 2 && titles().indexOf('The Salt Road') >= 0 && titles().indexOf('Harbour Notes') >= 0);
const c = card('The Salt Road');
ck('a card shows its number of chapters and when it was edited, and nothing that needs the story opened', c.querySelector('.meta').textContent === '8 chapters' && /edited|ago|just now/.test(c.querySelector('.when').textContent) && !/words|characters|scenes/.test(c.textContent));
ck('there is a New story card', !!q('.card.new'));
q('.card.new').click(); await wait(200);
ck('the example box is not ticked once there are stories', q('#dlg').open && q('#dlgDemo').checked === false);
q('#dlgInput').value = 'Fresh One'; q('#form').requestSubmit(); note(); await wait(2000);
return 'navigated';
