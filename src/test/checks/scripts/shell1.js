// The left menu, Site Settings and the addresses in a story (after Pixel Studios), 2026-12-24
const T = window.__tlTest, at = n => new URLSearchParams(location.search).get(n), view = () => location.pathname.split('/').pop();
const key = (el, k) => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
const names = { scenes: 'Scene Board', connections: 'Connections', table: 'Table View', writing: 'Writing Desk', map: 'Map', chart: 'Timeline Chart' };
const opened = v => { ck('the menu opens ' + v + ', marks it, names it and puts it in the address', view() === v && qa('#railNav .on').length === 1 && q('#railNav .on').getAttribute('data-view') === v && q('#railNav .on').getAttribute('aria-current') === 'page' && q('#viewTitle').textContent === names[v]); };
// ==== on every page
await wait(500);
// the menu
const caps = qa('#railNav .rail-item').map(b => b.textContent);
ck('the left menu: Home, then every view, each a picture above its name', caps.join() === 'Home,Chart,Scenes,Connections,Table,Writing,Map' && qa('#railNav .rail-pic svg, #railNav .rail-pic img').length === 7);
ck('Home leads to the stories', q('#homeBtn').getAttribute('href') === '/');
ck('each view is a real link, so it can open in another tab', qa('#rail [data-view]').every(a => a.tagName === 'A' && a.getAttribute('href').endsWith('/story/story/' + a.getAttribute('data-view'))));
await goTo('scenes');
// ==== next page
opened('scenes');
await goTo('connections');
// ==== next page
opened('connections');
await goTo('table');
// ==== next page
opened('table');
await goTo('map');
// ==== next page
opened('map');
const app = q('#app').getBoundingClientRect(), rail = q('#rail').getBoundingClientRect();
ck('the page starts where the menu ends, and nothing is wider than the window', app.left >= rail.right && app.right <= innerWidth + 1);
await goTo('writing');
// ==== next page
await until(() => document.body.classList.contains('writing')); opened('writing');
{ const rail = q('#rail').getBoundingClientRect(); ck('the writing desk keeps the menu, and its own bar starts beside it', q('#writeBar').getBoundingClientRect().left >= rail.right - 1 && q('#rail').getBoundingClientRect().width > 0); }
await goTo('chart');
// ==== next page
opened('chart');
const rail = q('#rail').getBoundingClientRect(); window.__tlMenu('focus'); await wait(150); ck('Focus Chart hides the menu too', getComputedStyle(q('#rail')).display === 'none' && q('#app').getBoundingClientRect().left === 0); window.__tlMenu('focus'); await wait(150);
// Save
const save = () => q('#saveBtn'), wordsShow = () => q('#saveBtn .save-txt').getBoundingClientRect().width > 10;
ck('with everything saved the button is a picture, said in words to screen readers', save().getAttribute('data-state') === 'saved' && save().textContent === 'Saved' && !wordsShow());
T.data().meta.title = 'Changed'; T.edit(); T.flush(); await wait(150);
ck('an unsaved change writes Save out', save().getAttribute('data-state') === 'unsaved' && save().textContent === 'Save' && wordsShow() && !save().disabled);
save().click(); await saved(); await wait(100); ck('pressing it saves', save().getAttribute('data-state') === 'saved' && save().disabled);
// the small menu of Settings
const sb = q('#settingsBtn'); sb.focus(); sb.click(); await wait(100);
ck('Settings opens a small menu: Site Settings, Import and export, Restore, the guide, Legend and help, the tour; Shortcuts are only in Site Settings', qa('#railMenu .rm-item').map(b => b.textContent).join() === 'Site Settings…,Import and export…,Restore a previous version…,Go to anything…,Guide,Legend and help…,Take the tour' && q('#railMenu').contains(document.activeElement) && sb.getAttribute('aria-expanded') === 'true');
ck('the tour is the intro page', q('#railMenu a').getAttribute('href') === '/homepage');
const m = q('#railMenu').getBoundingClientRect(); ck('the small menu is whole in the window', m.top >= 0 && m.bottom <= innerHeight && m.left >= rail.right);
const f0 = document.activeElement; key(f0, 'ArrowDown'); ck('the arrow keys move in it', document.activeElement !== f0 && q('#railMenu').contains(document.activeElement));
key(document.activeElement, 'Escape'); ck('Escape closes it, back on its button', !q('#railMenu') && document.activeElement === sb && sb.getAttribute('aria-expanded') === 'false');
// Site Settings
T.openTab('char', 'Mira', 'notes'); await wait(200); keep('from', location.pathname + location.search);
T.data().meta.title = 'Not saved yet'; T.edit(); T.flush(); await wait(150);
await openSite();
ck('Site Settings is a pop-up over the page you are on', q('#siteSettings').matches('dialog:modal') && q('#siteSettings h2').textContent === 'Site Settings' && location.pathname === kept('from').split('?')[0] && !q('#detail').hidden);
await sitePart('saving'); ck('its category is in the address', at('popup') === 'settings.saving');
{ const ev = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(ev); ck('with edits not saved in the story, closing the tab asks first', ev.defaultPrevented); }
const qIn = q('#siteSettings .ss-q'); qIn.value = 'undo'; qIn.dispatchEvent(new Event('input')); await wait(50);
ck('its search looks through every category', /Undo/.test(q('.ss-pane').textContent) && !q('.ss-pane [data-setting="autosave"]'));
qIn.value = 'zzz'; qIn.dispatchEvent(new Event('input')); ck('and says when nothing is found', /Nothing is called that/.test(q('.ss-pane').textContent));
q('#siteSettings [data-group="shortcuts"]').click(); await wait(50); ck('Shortcuts lists the keys', qa('.ss-pane kbd').length > 12 && qa('.ss-pane .ss-line').every(l => !/undefined/.test(l.textContent) && ((l.querySelector('kbd') || {}).textContent || /Add key/.test(l.textContent))));
q('#siteSettings [data-group="stories"]').click(); await wait(50); const pick = q('[data-setting="openview"] select'); pick.value = 'table'; pick.dispatchEvent(new Event('change')); await sitePart('saving'); siteButton('autosave', '10 min').click(); await wait(50);
await fromSite();
ck('back in the story: what was open, and the edits not saved yet', !q('#siteSettings').open && location.pathname + location.search === kept('from') && T.dirty() && T.data().meta.title === 'Not saved yet');
ck('and what was chosen there counts here at once', T.autosave().on && T.autosave().min === 10); window.__tlMenu('autosave:0');
T.save(); await saved(); qa('#detail button').find(b => /^Close/.test(b.getAttribute('aria-label') || b.title)).click(); await wait(100);
await openSite();
{ const ev = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(ev); ck('with everything saved it does not ask', !ev.defaultPrevented); }
{ const d = q('#siteSettings'), r = d.getBoundingClientRect(), press = (x, y) => d.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: x, clientY: y })); press(r.left + 4, r.top + 4); const stayed = d.open; press(r.left - 20, r.top + 4); ck('a press beside it closes it, one on its own edge does not', stayed && !d.open); }
await leave(() => { location.href = '/settings?part=saving&back=' + encodeURIComponent('https://example.com/story/x'); });
// ==== next page
ck('the old address of Site Settings opens it over Home, at the same part', location.origin === origin && location.pathname === '/' && q('#siteSettings').open && at('popup') === 'settings.saving');
await leave(() => { location.href = '/story/story/chart'; });
// ==== next page
document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Comma', key: '≤', altKey: true, bubbles: true, cancelable: true })); await wait(150);
ck('⌥, opens Site Settings', q('#siteSettings').open && view() === 'chart'); await fromSite();
// windows in the address: each is written when it opens, and gone when it closes
q('#toolsBtn').click(); await wait(100); qa('#colPop .mi').find(b => /Chapters…/.test(b.textContent)).click(); await wait(150);
ck('Elements ▸ Chapters… is in the address', at('popup') === 'chapters'); q('#dlgMoments').close(); await wait(100); ck('and gone when closed', at('popup') === null);
q('#searchBtn').click(); await until(() => at('popup') === 'search'); ck('Search is in the address', at('popup') === 'search');   // (it reads the whole story first: longer on a slow computer)
await until(() => document.activeElement.id === 'searchIn'); key(document.activeElement, 'Escape'); await until(() => at('popup') === null); ck('and gone when closed ', at('popup') === null);
const steps = history.length; T.openTab('char', 'Mira', 'notes'); await wait(200); ck('the open character and its column are in the address, without a step in the history', at('open') === 'char.Mira' && !!at('tab') && history.length === steps);
qa('#detail button').find(b => /^Close/.test(b.getAttribute('aria-label') || b.title)).click(); await wait(100); ck('and gone when the panel closes', at('open') === null && at('tab') === null);
await goTo('scenes');
// ==== next page
await leave(() => history.back());
// ==== next page
ck('Back goes to the view before', view() === 'chart' && q('#railNav .on').getAttribute('data-view') === 'chart');
sessionStorage.setItem('visit', '0');   // shell3.js takes the addresses one by one
note(); location.href = location.pathname.replace(/[^/]*$/, 'scenes') + '?open=char.Mira&tab=notes'; await wait(2000);
return 'navigated';
