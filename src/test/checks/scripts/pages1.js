// Each view of a story is a page of its own, /story/<name>/<view>: it holds only its own code, the left menu leads to the others, an unsaved edit and Undo go along,
// and undoing something another page shows goes there first.
const T = window.__tlTest;
const view = () => location.pathname.split('/').slice(3).join('/'), code = () => qa('script').map(s => s.textContent).join('\n');
const menu = async k => { note(); q('#rail [data-view="' + k + '"]').click(); await wait(6000); };
const zz = async z => { document.activeElement.blur(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', metaKey: true, bubbles: true, cancelable: true })); await wait(300); };
const shown = s => !!q(s) && q(s).getClientRects().length > 0, only = (has, not) => has.every(f => code().includes('function ' + f + '(')) && not.every(f => !code().includes('function ' + f + '('));
// ==== on every page
ck('a story opens on the chart’s own page', view() === 'chart' && shown('#chart') && T.viewKey() === 'chart');
ck('the chart’s page has none of the other views’ code', only(['renderChart'], ['buildBoard', 'buildRel', 'buildMap', 'enterWriting']));
ck('the left menu lists every view, the add-ons’ too', ['chart', 'scenes', 'connections', 'table', 'writing', 'map'].every(k => q('#rail [data-view="' + k + '"]').getAttribute('href').endsWith('/' + k)));
await T.rename('char', 'Mira', 'Mirabel'); T.flush(); T.openTab('char', 'Mirabel', 'text');
await menu('table');
// ==== next page
ck('Table is a page', view() === 'table' && shown('#tableView') && !shown('#chart') && q('#rail .on').getAttribute('data-view') === 'table');
ck('without the chart’s code', only(['buildTable'], ['renderChart', 'buildBoard', 'enterWriting']));
ck('the unsaved edit came along', q('#tableView').textContent.includes('Mirabel') && q('#saveBtn').getAttribute('data-state') === 'unsaved');
ck('so did the open details panel', /open=char.Mirabel/.test(location.search));
await menu('scenes');
// ==== next page
ck('Scenes is a page', view() === 'scenes' && shown('#boardView') && !shown('#chartArea') && only(['buildBoard'], ['renderChart', 'buildRel']));
await menu('connections');
// ==== next page
ck('Connections is a page', view() === 'connections' && shown('#relView') && only(['buildRel'], ['renderChart', 'buildBoard']));
await menu('map');
// ==== next page
ck('Map is a page', view() === 'map' && shown('#mapView') && only(['buildMap'], ['renderChart', 'buildRel']));
note(); await zz(); await wait(6000);
// ==== next page
ck('undoing what is not on this page goes to the page that shows it, and undoes nothing yet', view() === 'chart' && T.history().n === 2);
ck('which says so', view() === 'chart' && !q('#undoNote').hidden && /Press .* again/.test(q('#undoNote').textContent));
await zz();
ck('the second press undid it', T.history().n === 1 && T.history().future === 1 && document.body.textContent.includes('Mira'));
await menu('writing');
// ==== next page
ck('Writing is a page, at a scene', view() === 'writing' && document.body.classList.contains('writing') && /scene=m\d+\./.test(location.search) && only(['enterWriting'], ['renderChart', 'buildBoard']));
ck('Redo came along', T.history().future === 1);
document.activeElement.blur(); note(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await wait(6000);
// ==== next page
ck('Esc leaves the desk for the chart', view() === 'chart' && shown('#chart'));
note(); location.href = location.pathname.replace(/\/chart$/, '') + '?view=scenes&open=char.Mira&tab=notes'; await wait(6000);
// ==== next page
ck('an old link (?view=) goes to that view’s page, with what it opens', view() === 'scenes' && /open=char.Mira&tab=notes/.test(location.search) && !q('#detail').hidden);
note(); location.href = location.pathname.replace(/\/scenes$/, ''); await wait(6000);
// ==== next page
ck('the story’s own address opens the chart, unless Site Settings says another', view() === 'chart');
localStorage.setItem('scriptorium:openview', 'last'); localStorage.setItem('scriptorium:prefs:story', JSON.stringify({ view: 'table' }));
window.addEventListener('pagehide', () => localStorage.setItem('scriptorium:prefs:story', JSON.stringify({ view: 'table' })));
note(); location.href = location.pathname.replace(/\/chart$/, ''); await wait(6000);
// ==== next page
ck('and then the view the story was left on', view() === 'table');
note(); location.href = location.pathname.replace(/\/table$/, '/nowhere'); await wait(6000);
// ==== next page
ck('a view there is not goes to the chart', view() === 'chart');
return JSON.stringify({ checks });
