// Opening an address again brings back what it names: run once for each address (page_test.py lists this script as many times as VISITS has), each run ends by opening the next one
const n = Number(sessionStorage.getItem('visit')), at = k => new URLSearchParams(location.search).get(k), view = () => location.pathname.split('/').pop();
const win = (name, id) => ['/chart?popup=' + name, () => q('#' + id) && q('#' + id).open && at('popup') === name];
const VISITS = [
  ['/scenes?open=char.Mira&tab=notes', () => view() === 'scenes' && at('open') === 'char.Mira' && at('tab') === 'notes' && !q('#detail').hidden && !q('#boardView').hidden],
  ['', () => view() === 'table'],   // (the view chosen in Site Settings by shell1.js)
  ['/writing?scene=m1.s2', () => at('scene') === 'm1.s2' && document.body.classList.contains('writing')],
  ['/chart?open=char.Nobody&popup=nothing', () => view() === 'chart' && !at('open') && !at('popup') && q('#detail').hidden],
  win('chapters', 'dlgMoments'), win('locations', 'dlgPlaces'), win('characters', 'dlgChars'), win('belongings', 'dlgWeap'), win('groups', 'dlgGroups'), win('columns', 'dlgTabs'), win('storylines', 'dlgPlotlines'),
  win('help.ai', 'dlgHelp'), win('export', 'dlgBible'), win('names.Mira', 'dlgAlias'), ['/chart?popup=settings.flags', () => location.pathname === '/settings' && at('part') === 'flags' && q('#backLink').getAttribute('href') === '/story/story/chart'],   // (its address while it was a window)
  ['/chart?popup=search', () => !q('#search').hidden && at('popup') === 'search']
];
await until(() => VISITS[n][1](), 4000);
ck('the address "' + VISITS[n][0] + '" opens what it names', VISITS[n][1]());
const next = VISITS[n + 1]; sessionStorage.setItem('visit', String(n + 1)); note();
if (next) { location.href = '/story/story' + next[0]; await wait(2000); return 'navigated'; }
return JSON.stringify({ checks });
