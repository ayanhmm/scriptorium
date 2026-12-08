const T = window.__tlTest;
const titles = () => qa(".card:not(.new) h2").map(e => e.textContent);
const card = name => qa(".card:not(.new)").find(c => c.querySelector("h2").textContent === name);

ck('the stories screen is the first screen', !!q('#grid') && !q('#projTitle'));
const ic = q('#importLink');
ck('the stories screen offers Import a story… as a link at the bottom, beside the folder link (no card)', !!ic && !ic.hidden && ic.closest('footer') && /Import a story…/.test(ic.textContent) && !q('#importCard'));
if (ic) ic.click(); await wait(150);
const di = q('#dlgImport'), gt = (q('#aiGuide') || {}).textContent || '';
ck('it explains how, with the AI guide to copy or save (no website link in the app)', !!di && di.open && /word for word/.test(di.textContent) && !!q('#importCopy') && !!q('#importSave') && q('#importWeb').hidden && /name: scriptorium-import/.test(gt) && /exactly as the author wrote it/.test(gt));
if (di && di.open) q('#importClose').click(); await wait(100);
ck('the old single story was moved into the list', titles().length === 2 && titles().indexOf('The Salt Road') >= 0 && titles().indexOf('Harbour Notes') >= 0);
const c = card('The Salt Road');
ck('a card shows its number of chapters and when it was edited, and nothing that needs the story opened', c.querySelector('.meta').textContent === '8 chapters' && /edited|ago|just now/.test(c.querySelector('.when').textContent) && !/words|characters|scenes/.test(c.textContent));
ck('there is a New story card', !!q('.card.new'));
q('.card.new').click(); await wait(200);
ck('the example box is not ticked once there are stories', q('#dlg').open && q('#dlgDemo').checked === false);
q('#dlgInput').value = 'Fresh One'; q('#form').requestSubmit(); note(); await wait(2000);
return 'navigated';
