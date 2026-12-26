// B2 on a phone (375 wide; page_test.py's SIZE): the panels and every Cast group start folded, and open as on a computer
const box = s => q(s).getBoundingClientRect(), fits = () => innerWidth === 375 && document.documentElement.scrollWidth <= 375;
const heads = () => qa('#cast .ghead'), folded = () => heads().filter(x => x.getAttribute('aria-expanded') === 'false').length;
// ==== on every page
await wait(600);
ck('on a phone, a first visit: Cast, Formatting and Scene settings start folded', ['#side', '#pFormat', '#pScene'].every(s => q(s).classList.contains('collapsed')) && fits());
q('#side .ph').click(); await wait(200);
ck('on a phone, opening Cast shows every group folded, in the window', heads().length === 5 && folded() === 5 && box('#side').right <= 375 && fits());
heads()[0].click(); await wait(120);
ck('on a phone, a group opens with a tap', heads()[0].getAttribute('aria-expanded') === 'true' && folded() === 4 && qa('#cast .crow').length > 0 && fits());
q('#castFoldAll').click(); await wait(120);
ck('on a phone, Close all and Open all work', folded() === 5);
note();
return JSON.stringify({ checks });
