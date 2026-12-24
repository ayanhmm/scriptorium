// Review 2026-12-24: the shortcuts shown are the ones that work in a browser, and Option+E still types an accent in a text
const T = window.__tlTest;
const press = (code, el) => { const ev = new KeyboardEvent('keydown', { code, key: code, altKey: true, bubbles: true, cancelable: true }); (el || document.body).dispatchEvent(ev); return ev.defaultPrevented; };
const view = () => new URLSearchParams(location.search).get('view') || 'chart';
try {
await wait(400);
q('#viewBtn').click(); await wait(150); const menu = q('#colPop').textContent;
ck('the View menu names the browser’s keys: ⌥J, ⌥T and ⌥W', /⌥J/.test(menu) && /⌥T/.test(menu) && /⌥W/.test(menu) && !/⌘[JTW]/.test(menu));
document.body.click(); q('#viewBtn').click(); await wait(100);
const titles = qa('[title]').map(x => x.title + ' ' + x.textContent.slice(0, 0)).join('\n');
ck('no button names a key only the old Mac app had', !/⌘[EJTVB\\0+−-]/.test(titles.replace(/Bold {2}\(⌘B[^)]*\)/, '')));
ck('Edit says ⌥E, the panels say ⌥F', /⌥E/.test(q('#editBtn2').title) && /⌥F/.test(q('#focusBtn2').title));
const w0 = T.geo().colW; press('Equal'); await wait(200); const w1 = T.geo().colW; press('Minus'); await wait(200);
ck('⌥+ and ⌥− zoom the view', w1 > w0 && T.geo().colW < w1);
press('KeyE'); await wait(150); ck('⌥E turns editing on', T.state().edit === true); press('KeyE'); await wait(150);
const box = q('#castSearch'); box.focus();
ck('⌥E and ⌥− in a text field are left to the keyboard (é, –)', !press('KeyE', box) && !press('Minus', box) && T.state().edit === false);
box.blur();
press('KeyB'); await wait(50); ck('the hint for blacking out names ⌥B', /⌥B/.test(q('#toast').textContent));
press('KeyH'); await wait(50); ck('the hint for hiding names ⌥H', /⌥H/.test(q('#toast').textContent));
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
