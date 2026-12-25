// The "?" button, the text boxes, the keys and the feature flags in a story (after Pixel Studios), 2026-12-25
const T = window.__tlTest;
const press = (code, more) => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ code, key: code.replace('Key', '').toLowerCase(), bubbles: true, cancelable: true }, more)));
const pop = () => q('#helpPop');
const says = async (v, words) => { q('#capBtn').click(); await wait(50); ck('the ? of ' + v + ' says what it is for', pop() && words.test(pop().textContent)); q('#capBtn').click(); await wait(30); };
// ==== on every page
await wait(400);
await says('chart', /Who was where/);
await goTo('scenes');
// ==== next page
await says('scenes', /Every scene/);
await goTo('connections');
// ==== next page
await says('connections', /How your characters are related/);
await goTo('table');
// ==== next page
await says('table', /story as text/);
await goTo('map');
// ==== next page
await says('map', /Draw your story/);
ck('a second click closes it', !pop());
await goTo('writing');
// ==== next page
await until(() => document.body.classList.contains('writing'));
const wh = q('#writeBar .help-i'); wh.click(); await wait(50); ck('the writing desk has one in its own bar', wh.offsetWidth > 0 && pop() && /\w{4}/.test(pop().textContent)); wh.click();
await goTo('chart');
// ==== next page
q('#capBtn').dispatchEvent(new MouseEvent('mouseenter')); q('#capBtn').matches = () => true; await wait(350); ck('pointing at it opens it too', !!pop());
delete q('#capBtn').matches; press('Escape', { key: 'Escape' }); await wait(50); ck('Esc closes it', !pop());
q('#capBtn').click(); await wait(50); const r = pop().getBoundingClientRect(); ck('its words are whole in the window', r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight);
document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); document.body.click(); await wait(50); ck('a click elsewhere closes it', !pop());
q('#toolsBtn').click(); await wait(100); qa('#colPop .mi').find(b => /Characters…/.test(b.textContent)).click(); await wait(150);
const dh = q('#dlgChars .dlg-h .help-i'); dh.click(); await wait(50); ck('a window has its instructions behind the ? by its title, shown above the window', !!pop() && q('#dlgChars').contains(pop()) && q('#dlgChars p.muted') === null); dh.click(); q('#dlgChars').close();
ck('every ? on the page is the same button', qa('.help-i').length > 1 && qa('button, summary').filter(b => b.textContent.trim() === '?').every(b => b.classList.contains('help-i')));
// text boxes
await openSite('appearance');
const boxes = () => document.documentElement.getAttribute('data-boxes');
ck('the text boxes start as Quiet mix', boxes() === 'quiet');
for (const [w, v] of [['Classic', null], ['Plain until hover', 'plain'], ['Side bar', 'bar'], ['Quiet mix', 'quiet']]) { siteButton('boxes', w).click(); await wait(30); ck('Text boxes: ' + w, boxes() === v); }
siteButton('help', 'Hide').click(); await wait(30); ck('the ? buttons can be hidden', getComputedStyle(q('#capBtn')).display === 'none'); siteButton('help', 'Show').click(); await wait(30); ck('and shown again', q('#capBtn').offsetWidth > 0);
// keys
q('#dlgSettings [data-group="shortcuts"]').click(); await wait(50);
const row = c => q('#dlgSettings [data-keys="' + c + '"]');
row('table').querySelector('.ss-addkey').click(); press('KeyJ', { altKey: true }); await wait(50); ck('a key that another shortcut has is refused, and says whose it is', /taken: Scene Board/.test(row('table').textContent));
row('table').querySelector('.ss-addkey').click(); press('KeyG', { altKey: true }); await wait(50); ck('a key can be added', row('table').querySelectorAll('kbd').length === 2);
row('table').querySelector('.ss-keyx').click(); await wait(50); ck('and one taken away', row('table').querySelectorAll('kbd').length === 1);
q('#dlgSettings').close(); await wait(50); document.activeElement.blur();
press('KeyT', { altKey: true }); await wait(200); ck('the old key does nothing', T.viewKey() === 'chart');
await leave(() => press('KeyG', { altKey: true }));
// ==== next page
ck('the new one works', T.viewKey() === 'table'); ck('and the left menu names it', /G\)/.test(q('#rail [data-view="table"]').title));
await openSite('shortcuts');
const row = c => q('#dlgSettings [data-keys="' + c + '"]');
row('table').querySelector('.ss-keyback').click(); await wait(50); ck('its own key can be given back', /T/.test(row('table').querySelector('kbd').textContent) && !row('table').querySelector('.ss-keyback'));
// feature flags
q('#dlgSettings [data-group="flags"]').click(); await until(() => q('[data-flag="scene-board"]'));
ck('every part has a switch', qa('#dlgSettings [data-flag]').length === 8 && qa('#dlgSettings [data-flag]').every(b => b.getAttribute('aria-checked') === 'true'));
q('[data-flag="scene-board"]').click(); await until(() => q('#flagsBar')); ck('a switch turns a part off and offers to load the page again', q('[data-flag="scene-board"]').getAttribute('aria-checked') === 'false' && /Reload now/.test(q('#flagsBar').textContent));
note(); location.href = location.pathname.replace(/[^/]*$/, 'chart'); await wait(2000);
return 'navigated';
