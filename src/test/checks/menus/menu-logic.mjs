// The page menus' own logic (static/page/js/shell/page-menus.js), run outside a browser by api_test.py's group "menus":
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
  ck('Contents: a hidden part is display:none (it takes no space), on its own page only', M.contentsRules().split('\n').length === 2 && M.contentsRules().indexOf('[data-ct-page="home"] [data-ct="cover"] { display: none !important; }') >= 0);
  M.contentsSet('scenes', ['status']);
  ck('Contents: the status colour falls back to the plain edge', /\[data-ct-page="scenes"\] \.bcard \{ border-left-color/.test(M.contentsRules()));
  M.store.set('scriptorium:contents', JSON.stringify({ home: ['cover', 'name', 'bogus'] }));
  ck('Contents: a kept part that is not one of the page\'s (or the name) is not hidden', same(M.contentsHidden('home'), ['cover']));
  M.contentsSet('home', []);
  ck('Contents: Show everything keeps nothing', !M.store.has('scriptorium:contents'));
}

process.stdout.write(JSON.stringify(checks));
