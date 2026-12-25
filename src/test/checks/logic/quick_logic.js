// Item 1: how the ⌘K box ranks and groups what it finds (no browser).
module.exports = (load) => {
  const T = load('static/page/js/shell/text-match.js', ['FOLD_MORE', 'foldText']), c = {};
  const Q = load('static/page/js/shell/quick-open.js', ['quickRank', 'quickFind'], 'var foldText = (' + String(T.foldText) + '), FOLD_MORE = ' + JSON.stringify(T.FOLD_MORE) + ';');
  const x = (label, group, note) => ({ label, group, note }), r = (l, w) => Q.quickRank(x(l, 'G', 'near the harbour'), w);
  c['the whole name, its start, the start of a word, inside a word: in that order'] = r('Mira', 'mira') === 0 && r('Mirabel', 'mira') === 1 && r('Old Mira', 'mira') === 2 && r('Admiral', 'mira') === 3;
  c['every word must be there, in the name or beside it'] = r('Old Mira', 'mira harbour') > 3 && r('Old Mira', 'mira castle') === -1;
  c['accents and capitals are left aside'] = r('Élise', 'ELISE') === 0 && r('Elise', 'élise') === 0;
  c['a word after a sign counts as a start'] = r('3. The harbour', 'the') === 2;
  const all = [x('Pip’s map', 'Pages'), x('Map', 'Pages'), x('Mapmaker', 'Characters'), x('Roadmap', 'Scenes')], g = Q.quickFind(all, 'map', 8);
  c['the group with the best match comes first, the best first in it'] = g.map(o => o.name).join() === 'Pages,Characters,Scenes' && g[0].items[0].label === 'Map';
  const many = Q.quickFind(Array.from({ length: 30 }, (_, i) => x('Scene ' + i, 'Scenes')), 'scene', 8);
  c['a long group shows its first ones and how many more'] = many[0].items.length === 8 && many[0].more === 22;
  return c;
};
