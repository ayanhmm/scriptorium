// Review 2026-12-09 mac/web #37: icon buttons have names, search results are announced as you arrow through them, the picture viewer takes focus, and a cast row's
// button is its name (not a button holding buttons)
const T = window.__tlTest;
try {
await wait(400);
ck('#37 the writing bar\'s and panel buttons have spoken names, not their symbols', ['#wrPrev', '#wrNext', '#wrZoomOut', '#wrZoomIn', '#focusBtn2'].every(s => q(s) && (q(s).getAttribute('aria-label') || '').length > 3));
await openCast();   // Cast and its groups start folded: opened as a person would
const row = q('.crow');
ck('#37 a cast row is not itself a button; its name is', !!row && row.getAttribute('role') === null && row.querySelector('.nm').getAttribute('role') === 'button' && row.querySelector('.nm').tabIndex === 0);
T.search(); for (let i = 0; i < 30 && q('#search').hidden; i++) await wait(100);
const si = q('#searchIn'); si.value = 'Mira'; si.dispatchEvent(new Event('input')); await wait(300);
si.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); await wait(150);
const act = q('#searchRes .sres.act');
ck('#37 the search box points a screen reader at the result the arrows are on', !!act && si.getAttribute('aria-activedescendant') === act.id && act.getAttribute('aria-selected') === 'true');
si.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(200);
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
