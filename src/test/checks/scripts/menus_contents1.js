// Item 3, Contents on Home: tick the parts a story card shows; the name always shows; nothing hidden at first; kept per page in this browser; a hidden part takes no space
const ctBtn = () => q('#homeMenus .pm-menu[data-menu="contents"]');
const box = id => q('#homeMenus [data-menu="contents"] [data-ct-opt="' + id + '"]');
const card = () => q('#grid .card:not(.new)');
const shown = sel => { const e = card().querySelector(sel); return !!e && getComputedStyle(e).display !== 'none' && e.offsetHeight > 0; };
// ==== on every page
await until(() => qa('#grid .card').length > 3);
ck('Home has a Contents button', !!ctBtn() && !!ctBtn().querySelector('summary').title);
ctBtn().open = true; await wait(50);
ck('it lists the name (always ticked, cannot be unticked) and each part of a card', !!q('#homeMenus [data-menu="contents"] .pm-fixed input:disabled:checked') && ['cover', 'chapters', 'when', 'buttons'].every(id => !!box(id)));
ck('at first everything is ticked and the cards look as before', ['cover', 'chapters', 'when', 'buttons'].every(id => box(id).checked) && shown('[data-ct="cover"]') && shown('.meta') && shown('.when') && card().querySelector('.acts') && !localStorage.getItem('scriptorium:contents'));
const h0 = card().offsetHeight;
box('cover').click(); await wait(80);
ck('unticking Cover hides the cover on every card', qa('#grid .card:not(.new) [data-ct="cover"]').every(e => getComputedStyle(e).display === 'none'));
ck('and it takes no space: the card is shorter', card().offsetHeight < h0 - 20);
ck('the name still shows', shown('h2'));
box('chapters').click(); await wait(80);
ck('Number of chapters can be hidden too', !shown('.meta') && shown('.when'));
ck('kept in this browser, for Home only', /"home":\["cover","chapters"\]/.test(localStorage.getItem('scriptorium:contents') || ''));
ck('the button shows something is hidden', ctBtn().querySelector('summary').classList.contains('on'));
await leave(() => location.reload());
// ==== next page
await until(() => qa('#grid .card').length > 3);
ck('after a reload the same parts are hidden', !shown('[data-ct="cover"]') && !shown('.meta') && shown('.when') && shown('h2'));
ctBtn().open = true; await wait(50);
q('#homeMenus [data-menu="contents"] .pm-all').click(); await wait(80);
ck('Show everything brings every part back', shown('[data-ct="cover"]') && shown('.meta') && !localStorage.getItem('scriptorium:contents'));
note();
return JSON.stringify({ checks });
