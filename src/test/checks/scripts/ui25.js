// Names on hover, columns that fold, dragging scenes, menus that follow their card, the map desk's grouped tools, named formatting buttons (2026-12-25)
const T = window.__tlTest;
const over = el => el.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse', clientX: 300, clientY: 300 }));
const key = (k, more) => document.body.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: k, code: 'Key' + k.toUpperCase(), bubbles: true, cancelable: true }, more || {})));
const tip = () => q('#hoverTip'), ptr = (el, t, x, y) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons: 1, pointerId: 7, pointerType: 'mouse' }));
// ==== on every page
await wait(400);
const sb = q('#searchBtn'), was = sb.title;
ck('Search is the last button of the top bar, after File', !!(q('#fileBtn').compareDocumentPosition(sb) & 4));
over(sb); await until(tip, 1500);
ck('pointing at a symbol shows its name, and what it does', !!tip() && tip().querySelector('b').textContent === 'Search' && /Find anything/.test(tip().textContent));
ck('meanwhile the browser’s own label stays away', !sb.hasAttribute('title'));
over(document.body); await wait(30);
ck('and the title is back once the pointer is elsewhere', !tip() && sb.title === was);
key('l', { metaKey: true, ctrlKey: false, shiftKey: true }); over(sb); await wait(450);
ck('the shortcut turns the names off, the browser’s own too', !tip() && !sb.hasAttribute('title') && localStorage.getItem('scriptorium:hover') === 'off');
over(document.body); key('l', { metaKey: true, shiftKey: true });
ck('and on again', !localStorage.getItem('scriptorium:hover'));
await openCast();   // Cast and its groups start folded: opened as a person would
q('#side .foldic').click(); await wait(50);
ck('the symbol on Cast folds it to a strip, and the strip opens it', q('#side').classList.contains('collapsed') && !!q('#side .foldic svg'));
q('#side .ph').click(); ck('(open again)', !q('#side').classList.contains('collapsed'));
const left = T.geo().LEFT; q('#chart .pfold').dispatchEvent(new MouseEvent('click', { bubbles: true })); await wait(80);
ck('the symbol in the chart’s corner folds the locations to initials', T.geo().LEFT === 40 && left > 100 && qa('#chart .plc').every(t => t.textContent.length <= 2 || t.querySelector('title')));
q('#chart .pfold').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait(80);
ck('the keyboard opens them again', T.geo().LEFT === left);
await goTo('scenes');
// ==== next page
await until(() => q('.bcol .bcard'), 3000);
const cols = () => qa('#boardView .bcol'), stuck = () => qa('.bghost, .dropline').length + (document.body.style.cursor ? 1 : 0), from = cols().findIndex(c => c.querySelector('.bcard')), to = from ? 0 : 1;
let c = cols()[from].querySelector('.bcard'), r = c.getBoundingClientRect(), n0 = cols()[to].querySelectorAll('.bcard').length;
ptr(c, 'pointerdown', r.left + 30, r.top + 10); ptr(c, 'pointermove', r.left + 60, r.top + 30);
window.__tlMenu('undo'); T.renderAll ? T.renderAll() : window.dispatchEvent(new Event('resize')); await wait(200);
ck('a card held is never thrown away by a redraw', c.isConnected && qa('.bghost').length === 1);
let t = cols()[to].getBoundingClientRect(); ptr(document.body, 'pointermove', t.left + 40, t.top + 90); ptr(document.body, 'pointerup', t.left + 40, t.top + 90);
await until(() => cols()[to].querySelectorAll('.bcard').length === n0 + 1, 4000);
ck('let go anywhere on the page, the scene lands and nothing stays stuck', cols()[to].querySelectorAll('.bcard').length === n0 + 1 && !stuck());
c = cols()[to].querySelector('.bcard'); r = c.getBoundingClientRect(); ptr(c, 'pointerdown', r.left + 30, r.top + 10); ptr(c, 'pointermove', r.left + 60, r.top + 40); key('Escape', { code: 'Escape' }); await wait(60);
ck('Esc gives a drag up: nothing moves, nothing stays', !stuck() && cols()[to].querySelectorAll('.bcard').length === n0 + 1);
c = cols()[to].querySelector('.bcard'); r = c.getBoundingClientRect(); ptr(c, 'pointerdown', r.left + 30, r.top + 10); ptr(c, 'pointermove', r.left + 60, r.top + 40); window.dispatchEvent(new Event('blur'));
ck('so does leaving the window', !stuck());
await goTo('connections');
// ==== next page
await wait(300);
q('.rbar .btn').click(); await wait(80);
ck('＋ Add lists characters and belongings, with a box to find one', !!q('#colPop .radd-find') && qa('#colPop .mi').length > 1);
if (!q('.rnode')) { q('#colPop .mi').click(); await until(() => q('.rnode'), 2000); } else q('.rbar .btn').click();
const card = () => q('.rnode rect'), gap = () => { const p = q('#colPop'), a = p && p.getBoundingClientRect(), b = card().getBoundingClientRect(); return p ? Math.round(a.left - b.left) + ',' + Math.round(a.top - b.bottom) : 'none'; };
r = card().getBoundingClientRect(); const x = r.left + 20, y = r.top + 12;
ptr(card(), 'pointerdown', x, y); ptr(card(), 'pointerup', x, y); await wait(80); const at = gap();
ptr(card(), 'pointerdown', x, y); ptr(card(), 'pointermove', x + 60, y + 50); const during = gap(); ptr(card(), 'pointerup', x + 60, y + 50); await wait(80);
ck('the menu of a card goes with it while it is dragged, and stays with it after', at !== 'none' && during === at && gap() === at);
ck('Filters is away where it changes nothing', getComputedStyle(q('#filtersBtn')).display === 'none');
await goTo('writing');
// ==== next page
await until(() => q('#formatBar .tb'), 4000);
const words = qa('#formatBar .tb').map(b => b.textContent.trim());
ck('the formatting tools say their names', ['Highlight', 'Clear', 'Dialogue', 'Side note', 'Callback', 'Remove link'].every(w => words.some(v => v.indexOf(w) >= 0)));
