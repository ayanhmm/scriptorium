// Site Settings ▸ Developer tools (item 29, 2026-12-25): three switches, off at first; Alt+Shift+click names what you click (and does nothing else) with Copy as a prompt;
// Copy page state in the Settings menu, without the secret; Show errors on screen puts page errors in the error box; a tool that is off does nothing.
const alt = el => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, altKey: true, shiftKey: true, button: 0, clientX: 40, clientY: 40 }));
// ==== on every page
await until(() => q('#filtersBtn'));
alt(q('#filtersBtn')); await wait(100);
ck('while the tools are off, Alt+Shift+click names nothing', !q('#devNamePop'));
q('#filtersBtn').click(); q('#filtersBtn').click(); await wait(50);
await openSite();
// ==== next page
await sitePart('devtools');
ck('Site Settings has Developer tools, with three switches, each off', ['dev-naming', 'dev-pagestate', 'dev-errors'].every(id => { const b = q('[data-setting="' + id + '"] .seg button.on'); return b && b.textContent === 'Off'; }));
ck('it comes before Feature flags', qa('#siteSettings .ss-cat').map(b => b.getAttribute('data-group')).join().indexOf('devtools,flags') >= 0);
['dev-naming', 'dev-pagestate', 'dev-errors'].forEach(id => siteButton(id, 'On').click()); await wait(50);
ck('each turns on, kept in this browser', ['naming', 'pagestate', 'errors'].every(k => localStorage.getItem('scriptorium:dev-' + k) === 'on'));
await fromSite();
// ==== next page
await until(() => q('#filtersBtn'));
let copied = ''; navigator.clipboard.writeText = t => { copied = t; return Promise.resolve(); };
const wasOpen = q('#filtersBtn').getAttribute('aria-expanded');
alt(q('#filtersBtn')); await wait(150);
ck('Alt+Shift+click shows the name of what was clicked', q('#devNamePop') && /Top bar > "Filters" button/.test(q('#devNamePop .dev-name').textContent));
ck('and does nothing else', q('#filtersBtn').getAttribute('aria-expanded') === wasOpen);
q('#devNamePop [data-dev-copy="prompt"]').click(); await wait(50);
ck('Copy as a prompt gives a ready sentence with the selector and the page', /^In Scriptorium, on .*Top bar, the "Filters" button \(selector #filtersBtn, page \/story\/[^)?]*\): <write what to change here>$/.test(copied));
ck('the pop-up fits a phone-wide window', q('#devNamePop').getBoundingClientRect().width <= innerWidth - 16);
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(50); ck('Esc closes it', !q('#devNamePop'));
q('#settingsBtn').click(); await wait(100);
const item = qa('#railMenu .rm-item').find(b => /Copy page state/.test(b.textContent));
ck('Copy page state is in the Settings menu', !!item);
copied = ''; item.click(); await wait(100);
ck('it copies the page state, with the requests but never the secret', /Scriptorium page state/.test(copied) && /Address: \/story\//.test(copied) && !/[?&]t=/.test(copied) && copied.indexOf(document.cookie.split('=').pop() || 'no secret') < 0);
setTimeout(() => { throw new Error('a page error for the check'); }, 0); await wait(200);
ck('Show errors on screen puts a page error in the error box', q('#errbox') && !q('#errbox').hidden && /Page error: .*a page error for the check/.test(q('#errbox').textContent));
['naming', 'pagestate', 'errors'].forEach(k => localStorage.setItem('scriptorium:dev-' + k, ''));
note();
return JSON.stringify({ checks });
