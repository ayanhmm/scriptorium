// Site Settings ▸ Storage ▸ Your link (static/page/settings/link.js), against the real server
await wait(400);
await openSite();
q('#siteSettings .ss-cat[data-group="storage"]').click(); await wait(150);
const row = () => q('#siteSettings [data-setting="link"]'), btn = () => row().querySelector('.bk-btn');
ck('Storage has Your link, with Make a new link and a ?', !!row() && btn().textContent === 'Make a new link' && !!btn().title && !!row().querySelector('.help-i'));
btn().click();
await until(() => /^Done\./.test(row().querySelector('.bk-said').textContent), 8000);
ck('it says what happened and where the new link is', /old link no longer works/.test(row().textContent) && /window Scriptorium runs in/.test(row().textContent), row().textContent);
ck('the keyboard keeps its place on the button', document.activeElement === btn());
ck('the link itself is not on the page', !/[?]t=/.test(document.body.innerText));
const r = await fetch('/api/stories', { credentials: 'same-origin' });
ck('this browser goes on with the new link', r.status === 200, r.status);
const find = q('#siteSettings .ss-q'); find.value = 'bookmark'; find.dispatchEvent(new Event('input')); await wait(150);
ck('Search settings finds it', !!row());
find.value = 'read a backup'; find.dispatchEvent(new Event('input')); await wait(150);
ck('and the backups, which have buttons and no lines', !!q('#siteSettings [data-setting="readbackup"]'));
note();
