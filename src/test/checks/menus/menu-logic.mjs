// The page menus' own logic (static/page/js/shell/page-menus.js), run outside a browser by the Java server group "menus":
// node menu-logic.mjs prints {check: true/false, …} as JSON. A fresh copy of the file is loaded for each part, with its own storage.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const CODE = fs.readFileSync(path.join(ROOT, 'static/page/js/shell/page-menus.js'), 'utf8');
const checks = {};
const ck = (n, c) => { checks[n] = !!c; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function load(addons) {   // the file in a page of its own: localStorage, window.__ADDONS (the add-ons that are on)
  const store = new Map();
  const box = { localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) }, window: { __ADDONS: addons }, store };
  vm.createContext(box); vm.runInContext(CODE, box);
  return box;
}

// ---- item 2: Sort
{
  const M = load({ 'scene-board': true, storylines: true });
  const stories = [
    { folder: 'a', title: 'bravo', modified: 3000, created: 100 },
    { folder: 'b', title: 'Alpha', modified: 0, created: 300 },
    { folder: 'c', title: 'charlie', modified: 5000 },
    { folder: 'd', title: 'alpha', modified: 1000, created: 'yesterday' },
    { folder: 'e', title: 'Story 10', modified: NaN, created: 200 },
    { folder: 'f', title: 'Story 9', created: 0 }];
  const copy = JSON.stringify(stories), ids = (l) => l.map((s) => s.folder).join('');
  ck('Last changed: newest change first, a story with no known date last (in the order it came)', ids(M.sortStories(stories, 'changed')) === 'cadbef');
  ck('Newest: the latest made first, stories with no known date last, never given one', ids(M.sortStories(stories, 'newest')) === 'beacdf');
  ck('Oldest: the first made first, stories with no known date still last', ids(M.sortStories(stories, 'oldest')) === 'aebcdf');
  ck('Name A–Z ignores capitals, counts numbers as numbers, and keeps equal names in their order', ids(M.sortStories(stories, 'az')) === 'bdacfe');
  ck('Name Z–A is the other way round', ids(M.sortStories(stories, 'za')) === 'efcabd');
  ck('sorting never changes the list it was given (nor any story in it)', JSON.stringify(stories) === copy);
  ck('an order that is not known leaves the list as it came', ids(M.sortStories(stories, 'nonsense')) === 'abcdef');
  const names = [{ n: 'Mira' }, { n: 'ash' }, { n: 'Bo' }];
  ck('a list sorted by name (cast, table) is a copy: the story order stays', same(M.sortNamed(names, 'az', (x) => x.n).map((x) => x.n), ['ash', 'Bo', 'Mira']) && same(names.map((x) => x.n), ['Mira', 'ash', 'Bo']) && same(M.sortNamed(names, 'story', (x) => x.n), names));
  ck('Home starts on Last changed', M.sortChoice('home') === 'changed');
  M.sortChoice('home', 'za');
  ck('the order picked is remembered in this browser', M.sortChoice('home') === 'za' && /"home":"za"/.test(M.store.get('scriptorium:sort')));
  M.sortChoice('home', 'changed');
  ck('going back to where it starts keeps nothing', !M.store.has('scriptorium:sort') && M.sortChoice('home') === 'changed');
  M.store.set('scriptorium:sort', '{"home":"bogus","cast":"az"}');
  ck('a kept order that is not an option is not used; the others are', M.sortChoice('home') === 'changed' && M.sortChoice('cast') === 'az');
  M.store.set('scriptorium:sort', 'not json');
  ck('damaged storage is ignored', M.sortChoice('home') === 'changed');
}

// ---- item 3: Contents
{
  const M = load({ 'scene-board': true });
  ck('Contents: nothing is hidden at first (the cards look as before)', M.contentsHidden('home').length === 0 && M.contentsRules() === '');
  M.contentsSet('home', ['cover', 'buttons']);
  ck('Contents: the parts unticked are kept per page', same(M.contentsHidden('home'), ['cover', 'buttons']) && M.contentsHidden('scenes').length === 0);
  ck('Contents: a hidden part is display:none (it takes no space), on its own page only', M.contentsRules().split('\n').every(r => /^\[data-ct-page="(home|scenes)"\] /.test(r)) && M.contentsRules().indexOf('[data-ct-page="home"] [data-ct="cover"] { display: none !important; }') >= 0);
  M.contentsSet('scenes', ['status']);
  ck('Contents: the status colour falls back to the plain edge', /\[data-ct-page="scenes"\] \.bcard \{ border-left-color/.test(M.contentsRules()));
  M.store.set('scriptorium:contents', JSON.stringify({ home: ['cover', 'name', 'bogus'] }));
  ck('Contents: a kept part that is not one of the page\'s (or the name) is not hidden', same(M.contentsHidden('home'), ['cover']));
  M.contentsSet('home', []);
  ck('Contents: Show everything keeps nothing', !M.store.has('scriptorium:contents'));
}

// ---- item 7: filters and order in the address
{
  const M = load({});
  const spec = [['filter', 'many', []], ['focus', 'one', ''], ['kinds', 'many', ['char', 'place']], ['empty', 'flag', false], ['sort', 'one', 'story']];
  const w = (st) => JSON.stringify(M.menuAddressWrite(spec, st));
  ck('address: what is at its start is left out', w({ filter: [], focus: '', kinds: ['place', 'char'], empty: false, sort: 'story' }) === '[]');
  ck('address: ids, sorted, one name each', w({ filter: ['f2', 'f1'], focus: 'm3', kinds: ['char'], empty: true, sort: 'za' }) === '[["filter","f1,f2"],["focus","m3"],["kinds","char"],["empty","1"],["sort","za"]]');
  ck('address: a list emptied from a start that is not empty is written as -', w({ kinds: [] }) === '[["kinds","-"]]');
  const known = { filter: ['f1', 'f2'], focus: ['m1', 'm3'], kinds: ['char', 'place'], sort: ['story', 'az', 'za'] };
  const r = (q) => { const u = new URLSearchParams(q); return M.menuAddressRead(spec, (n) => u.get(n), (n) => known[n]); };
  ck('address: read back the same', JSON.stringify(r('filter=f1,f2&focus=m3&kinds=char&empty=1&sort=za')) === '{"filter":["f1","f2"],"focus":"m3","kinds":["char"],"empty":true,"sort":"za"}');
  ck('address: an id that is not known is left out, the rest is kept', JSON.stringify(r('filter=f1,zz,%3Cb%3E&focus=nope&sort=bogus&empty=yes')) === '{"filter":["f1"]}');
  ck('address: what it does not name is not answered (the page keeps what it had)', JSON.stringify(r('')) === '{}');
  ck('address: - is an emptied list', JSON.stringify(r('kinds=-')) === '{"kinds":[]}');
  const st = { filter: ['f2'], focus: 'm1', kinds: ['place'], empty: true, sort: 'az' }, back = r(M.menuAddressWrite(spec, st).map((x) => x[0] + '=' + encodeURIComponent(x[1])).join('&'));
  ck('address: written and read again comes to the same', JSON.stringify(back) === JSON.stringify(st));
}

// ---- item 10: Site Settings ▸ Page menus
{
  const M = load({ 'scene-board': true, storylines: true });
  const all = M.menuSettingList();
  ck('Page menus: every option of every page is listed, and on at first', all.length > 20 && all.every((o) => o.on) && all.some((o) => o.words === 'Home ▸ Sort ▸ Name Z–A') && all.some((o) => o.words === 'Scene Board ▸ Contents ▸ Status colour'));
  M.sortChoice('home', 'za'); M.contentsSet('home', ['cover']);
  M.menuOnSet('home', 'sort', 'za', false); M.menuOnSet('home', 'contents', 'cover', false); M.menuOnSet('chart', 'filters', 'custom', false);
  ck('Page menus: an option turned off leaves its menu', !M.menuOptions('home', 'sort').some((o) => o[0] === 'za') && !M.filterShown('chart', 'custom') && M.filterShown('chart', 'groups'));
  ck('Page menus: an order turned off is no longer used: the list goes back to its start', M.sortChoice('home') === 'changed');
  ck('Page menus: a card part turned off shows again (nothing stays hidden where it cannot be unticked)', M.contentsHidden('home').length === 0 && M.contentsRules() === '');
  ck('Page menus: the switch says it is off', M.menuSettingList().filter((o) => !o.on).map((o) => o.page + '.' + o.kind + '.' + o.id).sort().join() === 'chart.filters.custom,home.contents.cover,home.sort.za');
  M.menuReset();
  ck('Page menus: Restore defaults turns every option on again', M.menuSettingList().every((o) => o.on) && !M.store.has('scriptorium:pagemenus'));
  const N = load({});
  ck('Page menus: the options of an add-on that is turned off are not listed', !N.menuSettingList().some((o) => o.page === 'scenes' || o.id === 'storylines') && N.menuSettingList().some((o) => o.page === 'home'));
  ck('Page menus: a filter of an add-on that is off is not offered on the page either', !N.filterShown('chart', 'storylines') && N.filterShown('chart', 'custom'));
}

process.stdout.write(JSON.stringify(checks));
