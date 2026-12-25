// Reading a story by its addresses (/api/stories/…) tells it as the page itself has it, before and after a save
const T = window.__tlTest, same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const sorted = x => Array.isArray(x) ? x.map(sorted) : x && typeof x === 'object' ? Object.keys(x).sort().reduce((o, k) => { o[k] = sorted(x[k]); return o; }, {}) : x;
const get = p => fetch('/api/stories/story' + p, { credentials: 'same-origin' }).then(r => r.json());
const plain = e => { const o = Object.assign({ text: {}, notes: [], images: [], scenes: {}, appears: [] }, e); delete o.key; return o; };
const compare = async when => {
  const D = JSON.parse(await T.whole()), list = (await get('/chapters')), all = (await get('/scenes')).scenes;
  ck(when + 'the lists are the page’s', same((await get('/characters')).items, D.entities) && same((await get('/belongings')).items, D.weapons) && same((await get('/locations')).items, D.places) && same((await get('/storylines')).storylines, D.plotlines));
  ck(when + 'the arcs are the page’s', same([list.arcs, list.subarcs], [D.arcs, D.subarcs]));
  const conn = await get('/connections'), pos = await get('/positions'), set = await get('/settings');
  ck(when + 'connections, positions and columns are the page’s', same(conn, { callbacks: D.links, relationships: D.relations, places: D.relpos }) && same(pos, { characters: D.keys, belongings: D.wkeys }) && same(set, { filters: D.filters, columns: D.tabs }));
  const bad = [];
  for (const m of D.moments) if (!same(plain((await get('/chapters/' + m.id)).details), plain(D.details['episode:' + m.id]))) bad.push(m.id);
  for (const e of D.entities) if (!same(plain((await get('/characters/' + encodeURIComponent(e.id))).details), plain(D.details['char:' + e.id]))) bad.push(e.id);
  for (const p of D.places) if (!same(plain((await get('/locations/' + p.id)).details), plain(D.details['place:' + p.id]))) bad.push(p.id);
  ck(when + 'what is written on every chapter, character and location is the page’s' + (bad.length ? ' (not: ' + bad.join(', ') + ')' : ''), !bad.length);
  const mine = []; D.moments.forEach(m => (((D.details['episode:' + m.id] || {}).scenes || {}).plot || []).forEach(s => mine.push([m.id, s.id, s.title])));
  ck(when + 'the scenes are the page’s, in its order', same(all.map(s => [s.chapter, s.id, s.title]), mine));
  return { D, all };
};
try {
await wait(500);
await compare('');
const name = 'नमकीन रास्ते की लालटेन वाली लड़की और उसका भाई', D = T.data();
D.entities.push({ id: name, name: name, group: D.groups[0].id, role: '' });
D.details['char:' + name] = { text: { premise: 'A long name, in ⟦b⟧Hindi⟦/b⟧' }, notes: [{ id: 'n1', text: 'A note', title: 'Note' }], images: [], scenes: {}, appears: [] };
D.details['episode:m1'].scenes.plot[0].text = 'New words,\u00a0with a hard space\n  \n[a link](#n:n1) “quoted” 👩‍🚀';
T.edit(); T.flush(); T.save(); await saved();
const after = await compare('after a save: ');
const kept = JSON.parse(T.savedText('entries/episode--m1.json')).scenes.plot[0];
const told = after.all.filter(s => s.chapter === 'm1')[0];
ck('a scene’s words and preview are counted as the page counts them', told.words === kept.words && told.preview === kept.preview && kept.words > 0);
} catch (e) { ck('ERROR ' + e.message, false); }
return JSON.stringify({ checks });
