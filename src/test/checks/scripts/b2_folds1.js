// B2: the side panels and every Cast group start folded, what someone opens stays open, and older saved choices fold once.
const T = window.__tlTest;
const KEY = 'scriptorium:prefs:story';   // (the test's story folder is "story")
const prefs = () => JSON.parse(localStorage.getItem(KEY) || '{}');
const shut = id => q(id).classList.contains('collapsed') && q(id + ' > .ph').getAttribute('aria-expanded') === 'false';
const open = id => !q(id).classList.contains('collapsed') && q(id + ' > .ph').getAttribute('aria-expanded') === 'true';
const heads = () => qa('#cast .ghead');
const folded = () => heads().filter(x => x.classList.contains('fold') && x.getAttribute('aria-expanded') === 'false').length;
const press = async sel => { q(sel).click(); await wait(150); };
const reload = () => leave(() => location.reload());
// ==== on every page
await until(() => q('#cast'));
await wait(300);
const part = kept('part') || 1;
if (part === 1) {
  ck('a first visit: Cast, Formatting and Scene settings start folded', shut('#side') && shut('#pFormat') && shut('#pScene'));
  ck('a first visit: Filters still starts folded, Editing as it was', shut('#pFilters') && !q('#pEdit').classList.contains('collapsed'));
  const before = q('#chartArea').getBoundingClientRect().width;
  q('#side > .ph').focus();
  ck('a folded panel is a strip with its name, a button the keyboard reaches', q('#side > .ph').tagName === 'BUTTON' && document.activeElement === q('#side > .ph') && /Cast/.test(q('#side > .ph').textContent) && q('#side').getBoundingClientRect().width < 80);
  q('#side > .ph').click(); await wait(200);
  const after = q('#chartArea').getBoundingClientRect().width;
  ck('opening Cast shows it, and the chart had the room while it was folded', open('#side') && after < before);
  ck('a first visit: every Cast group starts folded', heads().length === 5 && folded() === 5 && qa('#cast .crow').length === 0 && q('#castFoldAll').textContent === 'Open all');
  heads()[0].click(); await wait(120);
  const h1 = heads()[1]; h1.focus(); h1.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait(120);
  ck('a group opens by click and by keyboard, with aria-expanded right', heads()[0].getAttribute('aria-expanded') === 'true' && heads()[1].getAttribute('aria-expanded') === 'true' && folded() === 3);
  ck('the choices are saved with their mark, open saved as open', prefs().foldsV === 2 && prefs().collapsed.side === false && Object.values(prefs().cfold).filter(v => v === false).length === 2);
  keep('part', 2); await reload();
}
// ==== next page
if ((kept('part') || 1) === 2) {
  ck('opened, then reloaded: Cast and the two groups stay open, the rest folded', open('#side') && heads()[0].getAttribute('aria-expanded') === 'true' && heads()[1].getAttribute('aria-expanded') === 'true' && folded() === 3);
  ck('with some groups open the button reads Close all', q('#castFoldAll').textContent === 'Close all');
  await press('#castFoldAll');
  ck('Close all folds every group, and the button then reads Open all', folded() === 5 && q('#castFoldAll').textContent === 'Open all');
  await press('#castFoldAll');
  ck('Open all opens every group', folded() === 0);
  keep('part', 3); await reload();
}
// ==== next page
if ((kept('part') || 1) === 3) {
  ck('Open all, then reloaded: every group still open', open('#side') && folded() === 0 && q('#castFoldAll').textContent === 'Close all');
  await press('#castFoldAll');
  keep('part', 4); await reload();
}
// ==== next page
if ((kept('part') || 1) === 4) {
  ck('Close all, then reloaded: every group folded', open('#side') && folded() === 5);
  // older saved choices: no mark, everything open, and other choices that must stay
  const old = prefs(); delete old.foldsV; old.collapsed = Object.assign({}, old.collapsed, { side: false, format: false, scene: false });
  Object.keys(old.cfold).forEach(k => { old.cfold[k] = false; }); old.sideW = 300; old.boardZoom = 1.5; old.hidden = ['_w'];
  localStorage.setItem(KEY, JSON.stringify(old));
  keep('part', 5); await leave(() => { window.onbeforeunload = null; location.reload(); });
}
// ==== next page
if ((kept('part') || 1) === 5) {
  ck('older saved choices without the mark: the panels start folded once', shut('#side') && shut('#pFormat') && shut('#pScene'));
  ck('older saved choices: nothing else is reset (width, zoom, what is hidden)', getComputedStyle(document.documentElement).getPropertyValue('--sideW').trim() === '300px' && prefs().boardZoom === 1.5 && prefs().hidden.indexOf('_w') >= 0);
  await press('#side > .ph');
  ck('older saved choices: every Cast group starts folded once', folded() === 5);
  heads()[4].click(); await wait(120);
  keep('part', 6); await reload();
}
// ==== next page
if ((kept('part') || 1) === 6) {
  ck('from then on what the person did is kept', open('#side') && heads()[4].getAttribute('aria-expanded') === 'true' && folded() === 4 && prefs().foldsV === 2);
  await press('#castFoldAll'); if (q('#castFoldAll').textContent !== 'Open all') await press('#castFoldAll');
  keep('part', 7); await leave(() => { location.href = '/story/story/chart?popup=characters'; });
}
// ==== next page
if ((kept('part') || 1) === 7) {
  const dlg = q('#dlgChars');
  ck('(the Characters window is open, every Cast group folded)', !!dlg && dlg.open && folded() === 5);
  const name = dlg.querySelector('input[placeholder="Name"]'), sel = dlg.querySelector('select'), opt = sel.options[2];
  name.value = 'Zed Tester'; name.dispatchEvent(new Event('input', { bubbles: true }));
  sel.value = opt.value; sel.dispatchEvent(new Event('change', { bubbles: true }));
  Array.from(dlg.querySelectorAll('button')).find(b => b.textContent === 'Add').click(); await wait(300);
  dlg.close(); await wait(150);
  const zed = () => q('#cast .crow[data-id="Zed Tester"]');
  ck('a new character in a folded group opens that group, and shows them', prefs().cfold['char:' + opt.value] === false && !!zed());
  await press('#castFoldAll'); await press('#castFoldAll');   // open all, then close all: every group folded again
  await press('#castFoldAll');
  const tgid = sel.options[3].value, tkey = 'char:' + tgid, dt = new DataTransfer();
  heads().find(hd => hd.getAttribute('data-gid') === opt.value).click(); await wait(150);   // only Zed's own group open
  ck('(only the new character\'s group is open)', folded() === heads().length - 1 && !!zed());
  zed().dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
  const th = heads().find(hd => hd.getAttribute('data-gid') === tgid), tr = th.getBoundingClientRect();
  th.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, clientX: tr.left + 20, clientY: tr.top + 5, dataTransfer: dt }));
  th.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, clientX: tr.left + 20, clientY: tr.top + 5, dataTransfer: dt })); await wait(300);
  ck('dragging a character onto a folded group moves them there and opens it', prefs().cfold[tkey] === false && !!zed() && T.data().entities.find(e => e.id === 'Zed Tester').group === tgid);
  await press('#castFoldAll'); if (q('#castFoldAll').textContent !== 'Open all') await press('#castFoldAll');
  q('#castSearch').value = 'mira'; q('#castSearch').dispatchEvent(new Event('input', { bubbles: true })); await wait(150);
  ck('a search opens every group with a match', qa('#cast .crow .nm').map(n => n.textContent).join() === 'Mira');
  q('#castSearch').value = ''; q('#castSearch').dispatchEvent(new Event('input', { bubbles: true })); await wait(150);
  ck('and with the search cleared they are folded again', folded() === heads().length);
  T.openTab('char', 'Mira', 'text'); await wait(300);
  const mg = 'char:' + (T.data().entities.find(e => e.id === 'Mira').group || '');
  ck('arriving on a character opens the Cast group that holds them', prefs().cfold[mg] === false && !!q('#cast .crow[data-id="Mira"]'));
  note();
}
return JSON.stringify({ checks });
