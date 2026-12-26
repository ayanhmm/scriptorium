// Item 8 (after Pixel Studios' page-access.js): the skip link, windows named by their headings, the tab's title "<page> · <story>"; a story, then Site Settings
const T = window.__tlTest;
const tabbable = () => qa('a[href], button, input, select, textarea, [tabindex]').filter(e => !e.disabled && e.tabIndex >= 0 && !e.closest('[hidden], dialog:not([open])') && (e.getClientRects().length || e.classList.contains('skip-link')));
const skipChecks = (where, target) => {
  const s = q('.skip-link');
  ck(where + ': the skip link "Skip to the page" is the first stop of Tab', !!s && s.textContent === 'Skip to the page' && tabbable()[0] === s);
  ck(where + ': it is out of sight until Tab reaches it', !!s && s.getBoundingClientRect().bottom <= 0);
  s.focus();
  ck(where + ': and shows when it has the focus', s.getBoundingClientRect().top >= 0 && s.getBoundingClientRect().height > 10);
  const before = location.href; s.click();
  ck(where + ': pressing it puts the focus on the page itself, and leaves the address as it was', document.activeElement === target() && location.href === before);
};
// ==== on every page
await wait(600);
if (location.pathname.indexOf('/story/') === 0 && !sessionStorage.getItem('acc:scenes')) {
  const title = T.data().meta.title;
  skipChecks('a story page', () => q('#chartArea'));
  ck('the tab says the page, then the story: "Chart · <story>"', document.title === 'Chart · ' + title);
  q('#capBtn').click(); await wait(120); qa('#helpPop .help-go')[0].click(); await wait(300);
  const d = q('#dlgHelp'), id = d.getAttribute('aria-labelledby'), hd = id && document.getElementById(id);
  ck('an open window is named by its heading (aria-labelledby)', d.open && !!hd && /^H[123]$/.test(hd.tagName) && d.contains(hd) && hd.textContent.length > 0);
  d.close(); await wait(100);
  sessionStorage.setItem('acc:scenes', '1');
  await goTo('scenes');
} else if (location.pathname.indexOf('/story/') === 0) {
  ck('on another view the tab says that page: "Scenes · <story>"', document.title === 'Scenes · ' + T.data().meta.title);
  skipChecks('the scenes page', () => q('#boardView'));
  await openSite();
  const d = q('#siteSettings'); ck('Site Settings is named by its heading', d.open && d.getAttribute('aria-labelledby') === 'ssTitle' && q('#ssTitle').textContent === 'Site Settings');
  note();
}
