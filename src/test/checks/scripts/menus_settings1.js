// Item 10, Site Settings ▸ Page menus on Home: a switch for each Filters / Sort / Contents option, Restore defaults; an order or a part turned off stops applying
const titles = () => qa('#grid .card:not(.new) h2').map(e => e.textContent);
const sw = key => q('#siteSettings [data-menu-opt="' + key + '"]');
// ==== on every page
await until(() => qa('#grid .card').length > 3);
{ const m = q('#homeMenus [data-menu="sort"]'); m.open = true; await wait(50); qa('#homeMenus [data-menu="sort"] .pm-opt').find(b => b.getAttribute('data-id') === 'za').click(); await wait(100); }
{ const m = q('#homeMenus [data-menu="contents"]'); m.open = true; await wait(50); q('#homeMenus [data-ct-opt="cover"]').click(); await wait(100); }
ck('to start: Home is Z–A and its covers are hidden', JSON.stringify(titles()) === '["Charlie","Bravo","Alpha"]' && getComputedStyle(q('#grid .card:not(.new) [data-ct="cover"]')).display === 'none');
await openSite();
// ==== next page
await sitePart('menus');
ck('Site Settings has Page menus, with a switch for each option, all on', !!q('#siteSettings [data-setting="pagemenus"]') && !!sw('home.sort.za') && !!sw('home.contents.cover') && !!sw('chart.filters.custom') && qa('#siteSettings [data-menu-opt]').every(b => b.getAttribute('aria-checked') === 'true'));
ck('each switch says which page, menu and option', sw('home.sort.za').getAttribute('aria-label') === 'Home ▸ Sort ▸ Name Z–A');
ck('the options of an add-on that is on are listed (the scene board)', !!sw('scenes.contents.status') && !!sw('scenes.filters.status'));
sw('home.sort.za').click(); await wait(80); sw('home.contents.cover').click(); await wait(80);
ck('a switch turns an option off, and keeps the keyboard there', sw('home.sort.za').getAttribute('aria-checked') === 'false' && sw('home.contents.cover').getAttribute('aria-checked') === 'false' && document.activeElement === sw('home.contents.cover'));
q('#siteSettings .ss-q').value = 'Name Z'; q('#siteSettings .ss-q').dispatchEvent(new Event('input')); await wait(80);
ck('Search settings finds an option by its name', qa('#siteSettings [data-menu-opt]').length >= 1 && !!sw('home.sort.za'));
q('#siteSettings .ss-q').value = ''; q('#siteSettings .ss-q').dispatchEvent(new Event('input')); await wait(80);
await fromSite();
// ==== next page
await until(() => qa('#grid .card').length > 3);
const m = q('#homeMenus [data-menu="sort"]'); m.open = true; await wait(50);
ck('Home’s Sort no longer offers Name Z–A, and the list went back to Last changed (nothing sorts where it can’t be seen)', !q('#homeMenus [data-menu="sort"] [data-id="za"]') && titles()[0] === 'Charlie' && q('#homeMenus [data-menu="sort"] .pm-opt.on').getAttribute('data-id') === 'changed' && new URLSearchParams(location.search).get('sort') === null);
ck('the cover turned off shows again, and Contents no longer offers it', getComputedStyle(q('#grid .card:not(.new) [data-ct="cover"]')).display !== 'none' && !q('#homeMenus [data-ct-opt="cover"]'));
await openSite();
// ==== next page
await sitePart('menus');
q('#siteSettings [data-menu-restore]').click(); await wait(80);
ck('Restore defaults turns every option on again', qa('#siteSettings [data-menu-opt]').every(b => b.getAttribute('aria-checked') === 'true') && !localStorage.getItem('scriptorium:pagemenus'));
ck('nothing is wider than the window', document.documentElement.scrollWidth <= innerWidth);
note();
return JSON.stringify({ checks });
