const T = window.__tlTest;
const vis = el => !!(el && el.offsetParent !== null && el.getBoundingClientRect().height > 0);

// ==== on every page
const D = T.data();
ck('the top bar names the story and the view', q('#bar h1 #projTitle').textContent === 'The Salt Road' && q('#viewTitle').textContent === 'Timeline Chart');
ck('Home and Save are in the left menu, not in the top bar', !!q('#rail #homeBtn') && !!q('#rail #saveBtn') && !q('#bar #homeBtn') && !q('#bar #saveBtn') && !q('#viewBtn'));
ck('there is no top-bar Edit button', !q('#editBtn'));
ck('the chart has its own Edit button', !!q('#editBtn2'));
ck('Legend and help is a button, not a panel', !!q('#capBtn') && !q('#pCap'));
q('#capBtn').click(); await wait(100); qa('#helpPop .help-go')[0].click(); await wait(200);
ck('Legend and help opens a window with text', q('#dlgHelp').open && q('#dlgHelp h2').textContent === 'Legend and help' && q('#dlgHelp .helpbox').children.length >= 3);
q('#dlgHelp').close();
ck('the chapters column is called Callbacks', D.tabs.episode.some(t => t.type === 'foreshadow' && t.label === 'Callbacks'));
q('#toolsBtn').click(); await wait(120);
const menu = q('#colPop') ? q('#colPop').textContent : '';
ck('the Elements menu lists the tools', ['Chapters…', 'Locations…', 'Storylines…', 'Characters…', 'Belongings…', 'Groups…', 'Columns…'].every(x => menu.indexOf(x) >= 0));
ck('Elements is a caption in the left menu, above Saved and Settings, not in the top bar', q('#rail > #toolsBtn').textContent === 'Elements' && !q('#bar #toolsBtn') && q('#toolsBtn').getBoundingClientRect().bottom <= q('#railFoot').getBoundingClientRect().top + 1);
const mp = q('#colPop').getBoundingClientRect(); ck('its menu opens beside the left menu, whole in the window', mp.left >= q('#rail').getBoundingClientRect().right && mp.top >= 0 && mp.bottom <= innerHeight);
ck('Search is a symbol, named for screen readers and on hover; there is no File button', !q('#fileBtn') && [['#searchBtn', 'Search']].every(x => { const b = q(x[0]); return b.textContent === '' && b.querySelector('svg') && b.getAttribute('aria-label') === x[1] && b.title.indexOf(x[1]) === 0; }));
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
await goMenu('board');
// ==== next page
window.__tlMenu('edit'); await wait(80);
ck('Edit does nothing outside the chart', T.state().edit === false);
await goMenu('board');
// ==== next page
window.__tlMenu('edit'); await wait(80);
ck('Edit works on the chart', T.state().edit === true);
return JSON.stringify({ checks });
