// Item 3, Contents on the scene board: where it happens, storylines, status colour; the name always shows; dragging a card still works
const T = window.__tlTest;
const ptr = (el, t, x, y) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons: 1, pointerId: 7, pointerType: 'mouse' }));
// ==== on every page
await goTo('scenes');
// ==== next page
await until(() => q('.bcol .bcard'), 4000);
const btn = q('#boardView .bbar .pm-menu[data-menu="contents"]'), box = id => q('#boardView [data-menu="contents"] [data-ct-opt="' + id + '"]');
const vis = sel => qa('#boardView .bcard ' + sel).filter(e => getComputedStyle(e).display !== 'none').length;
ck('the scene board has a Contents button', !!btn && q('#boardView').getAttribute('data-ct-page') === 'scenes');
const places = vis('[data-ct="place"]'), lines = vis('[data-ct="storylines"]');
ck('at first the cards look as before: places and storylines show', places > 0 && lines > 0);
btn.open = true; await wait(50);
ck('it lists the name (always) and where it happens, storylines and status colour', !!q('#boardView [data-menu="contents"] .pm-fixed') && ['place', 'storylines', 'status'].every(id => !!box(id) && box(id).checked));
box('place').click(); await wait(80);
ck('unticking Where it happens hides every place on the cards, nothing else', vis('[data-ct="place"]') === 0 && vis('[data-ct="storylines"]') === lines);
box('storylines').click(); await wait(80);
ck('unticking Storylines hides them', vis('[data-ct="storylines"]') === 0);
const edged = qa('#boardView .bcard').find(c => c.style.borderLeftColor), was = edged && getComputedStyle(edged).borderLeftColor;
box('status').click(); await wait(80);
const seen = () => new Set(qa('#boardView .bcard').map(c => getComputedStyle(c).borderLeftColor)); await until(() => seen().size === 1); const edges = seen();   // (the colour fades)
ck('unticking Status colour gives every card the same plain edge', !!edged && edges.size === 1 && !edges.has(was));
ck('the names of the scenes still show', qa('#boardView .bcard .bct').every(e => e.offsetHeight > 0));
ck('nothing in the story changed', !T.dirty());
btn.open = false;
const cols = () => qa('#boardView .bcol'), from = cols().findIndex(c => c.querySelector('.bcard')), to = from ? 0 : 1;
const c = cols()[from].querySelector('.bcard'), r = c.getBoundingClientRect(), n0 = cols()[to].querySelectorAll('.bcard').length;
ptr(c, 'pointerdown', r.left + 30, r.top + 10); ptr(c, 'pointermove', r.left + 60, r.top + 30);
const t = cols()[to].getBoundingClientRect(); ptr(document.body, 'pointermove', t.left + 40, t.top + 90); ptr(document.body, 'pointerup', t.left + 40, t.top + 90);
await until(() => cols()[to].querySelectorAll('.bcard').length === n0 + 1, 4000);
ck('dragging a card to another chapter still works with parts hidden', cols()[to].querySelectorAll('.bcard').length === n0 + 1);
ck('and the parts stay hidden after the board is drawn again', vis('[data-ct="place"]') === 0 && /"scenes":\["place","storylines","status"\]/.test(localStorage.getItem('scriptorium:contents') || ''));
window.__tlMenu('undo'); await wait(300);
note();
return JSON.stringify({ checks });
