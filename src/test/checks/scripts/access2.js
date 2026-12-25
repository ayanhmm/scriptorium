// Item 8: the skip link on the stories screen
await until(() => qa('.card').length > 1); await wait(200);
const s = q('.skip-link');
ck('the stories screen: the skip link is the first thing in the page', !!s && s.textContent === 'Skip to the page' && document.body.firstElementChild === s);
ck('the stories screen: out of sight until Tab reaches it', s.getBoundingClientRect().bottom <= 0);
s.focus(); ck('the stories screen: it shows when it has the focus', s.getBoundingClientRect().top >= 0);
s.click();
ck('the stories screen: pressing it puts the focus on the page itself (main)', document.activeElement === q('main'));
q('#railNav [data-place="new"]').click(); await wait(200);
const d = q('#dlg'), id = d.getAttribute('aria-labelledby'), hd = id && document.getElementById(id);
ck('the stories screen: an open window is named by its heading', d.open && !!hd && d.contains(hd));
d.close();
return JSON.stringify({ checks });
