// The ⌘K box on Home, in Site Settings and in the guide (item 1)
const box = () => q('#quickOpen'), rows = () => qa('#quickOpen .qo-i .qo-l').map(e => e.textContent), mac = /Mac/.test(navigator.platform);
const press = (el, o) => el.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ bubbles: true, cancelable: true }, o))), cmdK = () => press(document.activeElement || document.body, { code: 'KeyK', key: 'k', metaKey: mac, ctrlKey: !mac });
const type = t => { const i = q('#quickOpen .qo-q'); i.value = t; i.dispatchEvent(new Event('input', { bubbles: true })); };
// ==== on every page
await until(() => qa('.card').length > 1);
cmdK(); await until(() => rows().includes('Harbour Notes')); ck('on Home it lists the stories at once', box().open && rows().includes('Harbour Notes') && !rows().includes('Home'));
type('new story'); press(document.activeElement, { key: 'Enter' }); await wait(200); ck('a command of Home', !box().open && q('#dlg').open); q('#dlg').close(); await wait(50);
cmdK(); type('import'); ck('Import is there', rows().some(r => /^Import/.test(r)));
type('flags'); await leave(() => press(document.activeElement, { key: 'Enter' }));
// ==== next page
ck('a part of Site Settings opens there', location.pathname === '/settings' && new URLSearchParams(location.search).get('part') === 'flags');
cmdK(); type('saving'); press(document.activeElement, { key: 'Enter' }); await wait(200); ck('in Site Settings it changes the part', new URLSearchParams(location.search).get('part') === 'saving' && !box().open);
cmdK(); await until(() => { type('chart: placing'); return rows().some(r => /placing people/.test(r)); }); await leave(() => press(document.activeElement, { key: 'Enter' }));
// ==== next page
ck('a part of the guide opens', location.pathname === '/guide/02-the-chart');
cmdK(); await until(() => { type('harbour'); return rows().includes('Harbour Notes'); }); await leave(() => press(document.activeElement, { key: 'Enter' }));
// ==== next page
ck('a story opens from the guide', /^\/story\/harbour-notes\//.test(location.pathname));
note();
return JSON.stringify({ checks });
