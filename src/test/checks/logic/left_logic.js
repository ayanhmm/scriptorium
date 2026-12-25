// Which unsaved edits a closed window left are offered back (no browser).
module.exports = (load) => {
  const L = load('static/page/js/saving/left-behind.js', ['leftOver', 'leftWords'], 'var SERVER = null;'), c = {};
  const d = (id, by, at) => ({ id, by, at }), ids = (...a) => L.leftOver(...a).map(x => x.id).join();
  const all = [d('a', 'Tester', '2026-12-20T10:00:00'), d('b', 'Tester', '2026-12-22T10:00:00'), d('c', 'Priya', '2026-12-23T10:00:00'), d('e', '', '2026-12-21T10:00:00')];
  c['the newest first, and never someone else’s'] = ids(all, [], '', 'Tester') === 'b,e,a';
  c['not what an open tab holds, nor this tab’s own'] = ids(all, ['draft:b', 'something'], 'a', 'Tester') === 'e';
  c['a writer with no name yet is offered them all'] = ids(all, [], '', '') === 'c,b,e,a';
  c['the words say when, and how many more there are'] = /from 2 hours ago/.test(L.leftWords([1], '2 hours ago')) && !/older/.test(L.leftWords([1], 'x')) && /is an older set too/.test(L.leftWords([1, 2], 'x')) && /are 2 older sets too/.test(L.leftWords([1, 2, 3], 'x'));
  return c;
};
