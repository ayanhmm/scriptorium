// Review 2026-12-24: away from a Mac (here Linux: PLATFORM in page_test.py) the shortcuts are written Alt+E, never ⌥E, and are the same keys
const T = window.__tlTest;
const press = code => document.body.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, altKey: true, bubbles: true, cancelable: true }));
try {
await wait(400);
ck('(the page takes this computer for Linux)', navigator.platform === 'Linux x86_64');
q('#viewBtn').click(); await wait(150); const menu = q('#colPop').textContent;
ck('the View menu names Alt+J, Alt+T and Alt+W', /Alt\+J/.test(menu) && /Alt\+T/.test(menu) && /Alt\+W/.test(menu) && !/[⌥⌘][JTW]/.test(menu));
document.body.click(); q('#viewBtn').click(); await wait(100);
ck('Edit says Alt+E, the panels say Alt+F', /Alt\+E/.test(q('#editBtn2').title) && /Alt\+F/.test(q('#focusBtn2').title) && !/⌥/.test(q('#editBtn2').title + q('#focusBtn2').title));
press('KeyE'); await wait(150); ck('Alt+E turns editing on', T.state().edit === true); press('KeyE'); await wait(150);
press('KeyB'); await wait(50); ck('the hint for blacking out names Alt+B', /Alt\+B/.test(q('#toast').textContent));
press('KeyH'); await wait(50); ck('the hint for hiding names Alt+H', /Alt\+H/.test(q('#toast').textContent));
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
