// The left menu, Site Settings, the tour and the addresses on the stories screen, 2026-12-24
const at = n => new URLSearchParams(location.search).get(n);
// ==== on every page
await until(() => qa('.card').length > 1);
ck('the left menu: Home (open), New story, Import, Tour', qa('#railNav .rail-item').map(b => b.textContent).join() === 'Home,New story,Import,Tour' && q('#railNav .on').textContent === 'Home');
ck('the page has a link to the intro page', q('#tour').getAttribute('href') === '/homepage' && q('#tour').offsetWidth > 0);
ck('Saved and Settings are at the bottom of the menu', q('#saveBtn').getAttribute('data-state') === 'saved' && q('#settingsBtn').getBoundingClientRect().bottom > innerHeight - 40);
ck('the page starts beside the menu', q('main').getBoundingClientRect().left >= q('#rail').getBoundingClientRect().right && document.documentElement.scrollWidth <= innerWidth);
q('#railNav [data-place="new"]').click(); await wait(150); ck('New story opens its window, in the address', q('#dlg').open && at('popup') === 'new_story'); q('#dlg').close(); await wait(100); ck('and gone when closed', at('popup') === null);
qa('.card:not(.new) button').find(b => b.textContent === 'Rename').click(); await wait(150); ck('Rename says which story', /^rename\../.test(at('popup') || '')); q('#dlg').close(); await wait(100);
q('#railNav [data-place="import"]').click(); await wait(150); ck('Import opens its window, in the address', q('#dlgImport').open && at('popup') === 'import'); q('#dlgImport').close(); await wait(100);
await openSite();
// ==== next page
ck('from Home, Site Settings leads back to your stories', q('#backLink').getAttribute('href') === '/' && /Your stories/.test(q('#backLink').textContent));
await sitePart('storage'); ck('Site Settings tells where the stories are kept', at('part') === 'storage' && q('[data-setting="root"] .ss-said').textContent === window.__LIB.root);
await sitePart('appearance'); siteButton('threads', 'Hide').click(); await wait(50);
ck('the threads can be hidden', qa('.bgthreads').every(e => getComputedStyle(e).display === 'none') && localStorage.getItem('scriptorium:threads') === 'off');
siteButton('theme', 'Dark').click(); await wait(50); ck('light or dark is the same choice as in a story', document.documentElement.getAttribute('data-theme') === 'dark' && localStorage.getItem('scriptorium:theme') === 'dark');
await sitePart('saving'); siteButton('autosave', '5 min').click(); ck('Autosave can be chosen here too', localStorage.getItem('scriptorium:autosave') === '5'); siteButton('autosave', 'Off').click();
ck('nothing is wider than the window', document.documentElement.scrollWidth <= innerWidth && q('main').getBoundingClientRect().left >= q('#rail').getBoundingClientRect().right);
await fromSite();
// ==== next page
ck('Home follows what was chosen', document.documentElement.getAttribute('data-theme') === 'dark' && qa('.bgthreads').every(e => getComputedStyle(e).display === 'none'));
await openSite();
// ==== next page
await sitePart('appearance'); siteButton('threads', 'Show').click(); siteButton('theme', 'Auto').click();
note();
return JSON.stringify({ checks });
