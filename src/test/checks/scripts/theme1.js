const chosen = words => siteButton('theme', words).getAttribute('aria-pressed') === 'true';
// ==== on every page
await wait(400);
await openSite();
// ==== next page
ck('Site Settings opens at Appearance, with Light or dark: Auto, Light and Dark, Auto chosen', !!siteButton('theme', 'Light') && !!siteButton('theme', 'Dark') && chosen('Auto') && !chosen('Dark'));
siteButton('theme', 'Dark').click(); await wait(200);
ck('choosing Dark makes the page dark at once, and the button shows it', document.documentElement.getAttribute('data-theme') === 'dark' && chosen('Dark') && !chosen('Auto') && document.activeElement === siteButton('theme', 'Dark'));
ck('the choice is kept for every page', localStorage.getItem('scriptorium:theme') === 'dark');
siteButton('theme', 'Auto').click(); await wait(200);
ck('Auto follows the computer again', !document.documentElement.hasAttribute('data-theme') && chosen('Auto'));
siteButton('theme', 'Dark').click(); await wait(50); await fromSite();
// ==== next page
ck('the story follows it', document.documentElement.getAttribute('data-theme') === 'dark');
note();
