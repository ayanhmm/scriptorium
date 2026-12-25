// Invented stories, varied by chance (the same ones for the same seed): good ones, old ones, and ones with something wrong in them.
export function chance(seed) {   // (mulberry32)
  let a = seed >>> 0;
  const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.n = n => Math.floor(r() * n);
  r.of = l => l[r.n(l.length)];
  r.is = p => r() < p;
  return r;
}
const WORDS = ['salt', 'road', 'Mira', 'lantern', 'don’t', 'it\'s', '3', 'रास्ता', 'Чай', '“quoted”', '⟦b⟧bold⟦/b⟧', '[a link](#n:n1)', 'a\u00a0b', '👩‍🚀', '\t', 'É', '\ud800', '⟦dn⟧Mira⟦/dn⟧hello', '⟦d:Asha⟧ yes', '\u2028', '"', '\\', '\u0007', '</script>', ''];
const JUNK = [null, true, false, 0, 1, -1, 2.5, 1e9, 1e21, 1e-7, '', ' ', 'x', 'm1', 'constructor ', '#ABCDEF', '#abc', [], {}, [1], [null], { id: 'x' }, 'a b', '99999999999999999999999', '7'];

export function text(r, lines = 6) {
  const out = [];
  for (let i = r.n(lines) + 1; i > 0; i--) { const w = []; for (let j = r.n(9); j > 0; j--) w.push(r.of(WORDS)); out.push(w.join(' ')); }
  return out.join('\n');
}
export function edited(r, t) {   // the same text after some writing
  let l = t.split('\n');
  for (let i = r.n(3) + 1; i > 0; i--) {
    const at = r.n(l.length + 1), what = r.n(5);
    if (what === 0) l.splice(at, 0, text(r, 2)); else if (what === 1 && l.length > 1) l.splice(at, 1);
    else if (what === 2 && l[at] !== undefined) l[at] += ' ' + r.of(WORDS); else if (what === 3 && l[at] !== undefined) l[at] = l[at].split(' ').slice(1).join(' ') + ' more';
    else if (what === 4 && l.length > 1) l.push(l.splice(r.n(l.length), 1)[0]);
  }
  return l.join('\n');
}
function shape(r, i) {
  const n = () => r.is(0.1) ? r.of(JUNK) : Math.round((r() * 2000 - 200) * 100) / 100, k = r.of(['rect', 'ellipse', 'path', 'label', 'sym', 'sym', 'blob']), l = r.of(['water', 'land', 'terrain', 'routes', 'borders', 'symbols', 'labels', 'pins', 'sky']);
  const s = { id: r.is(0.1) ? 's1' : 'q' + i, l, k, fill: r.of(['none', '#AABBCC', '#abc', 'url(#x)', undefined]), stroke: r.of(['#112233', 'none', undefined]), sw: n() };
  if (k === 'rect') Object.assign(s, { x: n(), y: n(), w: n(), h: n(), r: n() });
  if (k === 'ellipse') Object.assign(s, { cx: n(), cy: n(), rx: n(), ry: n() });
  if (k === 'path') Object.assign(s, { p: Array.from({ length: r.n(5) }, () => r.is(0.1) ? r.of(JUNK) : [n(), n()]), c: r.of([true, false, 1]), s: r.of([true, undefined]), st: r.of(['river', 'wall', 'moat', '', undefined]) });
  if (k === 'label') Object.assign(s, { x: n(), y: n(), t: r.of(['The coast', '  ', ' a '.repeat(50)]), fs: n() });
  if (k === 'sym') Object.assign(s, { x: n(), y: n(), w: n(), h: n(), vb: r.of([[24, 24], [0, 1], [24], [24.55, 1e6], undefined]), name: r.of([' Tree ', undefined, 'x'.repeat(99)]), els: Array.from({ length: r.n(4) }, () => ({ t: r.of(['path', 'circle', 'script', 'rect', 'line', 'polygon']), a: r.is(0.05) ? undefined : attrs(r) })) });
  return s;
}
function attrs(r) {
  const o = {}, v = { d: ['M0 0L1 1Z', 'M0,0 javascript:x', '', 'M\u00a01 2'], cx: ['1', 2.5, '1e5', '-.5', 'x', ' 4 ', '1.'], r: [3, '3px', 1e21], points: ['0,0 1,1', 'a'], fill: ['#ABC', '#AABBCC', 'none', 'url(#a)', 'red'], stroke: ['none', '#123456'], 'stroke-linecap': ['round', 'x'], 'stroke-linejoin': ['bevel'], 'fill-rule': ['evenodd', 'x'], 'stroke-dasharray': ['1 2', '', '1,2'], transform: ['rotate(45)', 'translate(1 2) scale(2)', 'url(x)', '', 'matrix(1,0,0,1,0,0) '], opacity: ['0.5', 1, true], onload: ['x'], style: ['a'], width: ['5'] };
  Object.keys(v).forEach(k => { if (r.is(0.35)) o[k] = r.of(v[k]); });
  return o;
}

export function story(r) {   // a story that is mostly right, from any version
  const id = (p, n) => p + (r.n(n) + 1), opt = (o, k, p, f) => { if (r.is(p)) o[k] = f(); }, nCh = r.n(6) + 1, mid = () => id('m', nCh), sid = () => id('s', 4), names = ['Mira', r.is(0.03) ? 'toString' : 'Asha', 'Old Tom', 'नमकीन रास्ते की लालटेन वाली लड़की और उसका भाई', 'A/B 50% #?', '7', 'Bell (cracked)'].slice(0, r.n(7) + 1), things = ['Lantern', 'Rope', '12'].slice(0, r.n(4));
  const who = () => r.of(names.concat(things, r.is(0.1) ? ['Nobody'] : [])), pl = () => id('p', 4), at = o => { opt(o, 's', 0.15, sid); return o; };
  const aliases = () => Array.from({ length: r.n(4) }, () => { const a = { name: r.of(['Mi', ' The Girl ', '', 'x'.repeat(70)]) }; opt(a, 'm', 0.7, mid); opt(a, 'to', 0.4, mid); return a; });
  const look = o => { opt(o, 'mini', 0.2, () => r.of(['sword', 'No!', 'a1'])); opt(o, 'miniColor', 0.2, () => r.of(['#FF00aa', 'red'])); opt(o, 'aliases', 0.4, aliases); return o; };
  const d = { version: r.of([3, 4, 4, 4]), meta: { nextId: r.of([9, 30, 100]), saved: '2026-11-01T10:00:00', source: '', id: 'abc', rev: 'r1', title: ' The Salt Road ' } };
  opt(d, 'groups', 0.85, () => [{ id: 'crew', label: 'Crew', kind: 'char', slot: 2, color: '#AABBCC', icon: 'star' }, { id: 'gear', label: ' ', kind: 'weapon', slot: 99, shape: 'square' }, { id: 'land', label: 'Lands', kind: 'place', color: 'red' }, { id: 'odd', kind: 'ship' }].filter(() => r.is(0.8)));
  d.places = [['p1', 'Harbour'], ['p2', 'Salt road'], ['p3', 'dead'], ['p4', 'Inn']].slice(0, r.n(3) + 2).map(([i, n]) => { const o = { id: i, name: n, group: r.of(['land', 'crew', '']) }; opt(o, 'aliases', 0.3, aliases); return o; });
  d.entities = names.map(n => { const o = look({ id: n, name: n, group: r.of(['crew', 'gear', 'gone', '']), role: r.of(['lead', '']) }); opt(o, 'color', 0.4, () => r.of(['#00FF00', ''])); opt(o, 'arms', 0.4, () => Array.from({ length: r.n(4) }, () => { const a = { w: r.of(['Lantern', 'Rope', 'Gone']), m: mid() }; opt(a, 'to', 0.4, mid); return a; })); return o; });
  d.weapons = things.map(n => look({ id: n, note: r.of(['', 'heavy']), group: r.of(['gear', 'crew']) }));
  d.moments = Array.from({ length: nCh }, (_, i) => ({ id: 'm' + (i + 1), title: r.of(['', 'Episode 3', 'Dawn', 'Episode x']) }));
  const span = i => { const o = { id: 'a' + i, name: r.of(['One', undefined]), from: mid(), to: mid() }; opt(o, 'color', 0.4, () => '#A0B0C0'); opt(o, 'desc', 0.3, () => ' why '); return o; };
  opt(d, 'arcs', 0.7, () => Array.from({ length: r.n(4) }, (_, i) => span(i))); opt(d, 'subarcs', 0.6, () => Array.from({ length: r.n(5) }, (_, i) => span(i)));
  const once = (n, make, key) => { const seen = {}, out = []; for (let i = 0; i < n; i++) { const x = make(), k = key(x); if (!seen[k]) { seen[k] = 1; out.push(x); } } return out; };
  d.keys = once(r.n(12), () => at({ e: r.of(names), m: mid(), p: r.of(['p1', 'p2', '']) }), k => [k.e, k.m, k.s || '']);
  d.wkeys = things.length ? once(r.n(8), () => at(Object.assign({ w: r.of(things), m: mid() }, r.is(0.5) ? { h: r.of(names) } : { p: r.of(['p1', '']) })), k => [k.w, k.m, k.s || '']) : [];
  opt(d, 'filters', 0.6, () => [{ id: 'f1', name: 'Crew', members: [who(), who(), 4] }, { id: 'f2', members: 'x' }]);
  opt(d, 'tabs', 0.6, () => { const t = {}; ['episode', 'char', 'weapon', 'place'].forEach(k => { if (r.is(0.7)) t[k] = [['summary', 'Summary', 'text'], ['plot', 'Plot', 'plot'], ['notes', 'My notes', r.of(['notes', 'text'])], ['history', r.of(['History & owners', 'Past']), 'text'], ['abilities', 'Weapons and weapon lore', 'text'], ['images', 'Pictures', 'images'], ['premise', 'Premise', 'text'], ['fs', 'Foreshadowing', 'foreshadow'], ['aliases', 'Names', r.of(['aliases', 'text'])], ['9', 'Nine', 'text'], ['odd', '', 'video']].filter(() => r.is(0.45)).map(([id, label, type]) => ({ id, label, type })); }); return t; });
  opt(d, 'tabsRev', 0.7, () => r.n(14)); opt(d, 'placesRev', 0.5, () => 1);
  opt(d, 'plotlines', 0.7, () => Array.from({ length: r.n(10) }, (_, i) => ({ id: 'l' + (i % 7), name: r.of(['Love', ' ', undefined]), color: r.of(['#ABCDEF', undefined]), desc: r.of([undefined, 'about']) })));
  opt(d, 'links', 0.6, () => Array.from({ length: r.n(5) }, (_, i) => ({ id: 'k' + (i % 4), a: at({ m: r.of([mid(), '']) }), b: at({ m: mid() }), note: r.of(['', 'see', undefined]) })));
  opt(d, 'relations', 0.6, () => Array.from({ length: r.n(5) }, (_, i) => { const o = { id: 'r' + (i % 4), a: who(), b: who(), label: ' knows ' }; opt(o, 'dir', 0.4, () => r.of([false, true, 0])); return o; }));
  opt(d, 'relpos', 0.4, () => ({ [who()]: { x: r() * 900, y: -r() * 90 }, [who()]: { x: 'a', y: 1 } }));
  opt(d, 'maps', 0.5, () => Array.from({ length: r.n(3) + 1 }, (_, i) => { const m = { id: 'mp' + r.n(3), name: r.of([' Coast ', '', 'x'.repeat(90)]), w: r.of([1600, 20, 1e9, undefined]), h: r.of([1000, 333.333, '5']), shapes: Array.from({ length: r.n(8) }, (_, j) => shape(r, j)), pins: Array.from({ length: r.n(5) }, (_, j) => ({ id: 'n' + (j % 4), place: pl(), x: r.of([0.5, 0.123456, 2, -1, 'x']), y: r(), to: r.of(['mp0', 'mp1', 'zz', undefined]) })) }; opt(m, 'order', 0.4, () => ['pins', 'labels', 'symbols', 'borders', 'routes', 'terrain', 'land', 'water'].slice(r.n(2))); opt(m, 'trace', 0.4, () => ({ f: r.of(['a.png', '../x', '.x']), on: r.of([true, false, undefined]), op: r.of([0.5, 0.123, undefined, 9]) })); return m; }));
  opt(d, 'mapPieces', 0.4, () => [{ id: 'c1', name: ' ', shapes: [shape(r, 1), shape(r, 2)] }, { id: 'c1', name: 'Again', shapes: [shape(r, 3)] }]);
  opt(d, 'details', 0.95, () => details(r, d, names, things, { mid, sid, who, pl }));
  return d;
}
function details(r, d, names, things, { mid, who, pl }) {
  const out = {}, keys = d.moments.map(m => 'episode:' + m.id).concat(names.map(n => 'char:' + n), things.map(n => 'weapon:' + n), d.places.map(p => 'place:' + p.id), ['char:Nobody', 'ship:x']);
  const scene = i => { const s = { id: 's' + (i + 1), title: r.of(['', 'At dusk', 'x'.repeat(130)]), text: text(r) }; if (r.is(0.4)) s.t = r.of([1, 2, 2.5, 7, -3, 1e9, 0.1 + 0.2]); if (r.is(0.4)) s.status = r.of(['idea', 'draft', 'lost']); if (r.is(0.3)) s.place = pl(); if (r.is(0.3)) s.plotlines = ['l1', 'l2', 'l1', 'zz']; if (r.is(0.3)) s.snaps = [{ id: 'q1', name: 'Before', at: '2026', title: 'Old', text: text(r, 2) }, { id: 'q1', text: 'again' }, { id: 'q2', text: '' }]; if (r.is(0.2)) s.words = 4; return s; };
  keys.forEach(k => {
    if (r.is(0.25)) return;
    const e = {}, ep = k.startsWith('episode:');
    if (r.is(0.7)) { e.text = {}; ['premise', 'summary', 'history', 'notes', '9', 'owners', 'bad id', 'plot'].forEach(c => { if (r.is(0.3)) e.text[c] = r.is(0.1) ? r.of(JUNK) : text(r); }); }
    if (r.is(0.6)) e.notes = Array.from({ length: r.n(4) }, (_, i) => { const n = { id: 'n' + (i + 1), text: text(r, 3) }; if (r.is(0.5)) n.title = r.of([' Why ', '']); if (r.is(0.3)) n.comments = [{ id: 'c1', text: 'Hm', at: '2026' }, { id: 'c1', text: 'x' }, { id: 'c2', text: ' ' }]; return n; });
    if (r.is(0.4)) e.images = [{ f: 'a.png', cap: 'A' }, { f: '../b' }, { f: 'c.jpg' }];
    if (r.is(ep ? 0.85 : 0.1)) e.scenes = { [r.is(0.9) ? 'plot' : '9']: Array.from({ length: r.n(5) }, (_, i) => scene(i)) };
    if (r.is(ep ? 0.6 : 0.1)) e.appears = Array.from({ length: r.n(5) }, () => { const a = { k: r.of(['char', 'weapon', 'place', 'ship']), id: r.is(0.8) ? who() : pl() }; if (r.is(0.4)) a.src = r.of(['plot', 'x']); if (r.is(0.4)) a.age = r.of(['baby', 'old', 'dead']); if (r.is(0.3)) a.sages = { s1: 'adult', s2: 'x' }; if (r.is(0.3)) a.via = ['Mi', ' ', 3]; return a; });
    out[k] = e;
  });
  return out;
}

export function long(r) {   // past every fixed limit, one list at a time or all at once
  const d = story(r), many = (n, f) => Array.from({ length: n }, (_, i) => f(i)), all = r.is(0.3), on = () => all || r.is(0.25), x = 'x'.repeat(2500), m = 'm1', who = d.entities[0].id;
  d.version = 4;
  if (on()) d.links = many(610, i => ({ id: 'k' + i, a: { m: '' }, b: { m }, note: x }));
  if (on()) { d.entities.push({ id: 'Zed', name: 'Zed' }); d.relations = many(1510, i => ({ id: 'r' + i, a: who, b: 'Zed', label: x })); }
  if (on()) d.relpos = Object.fromEntries(many(410, i => ['No' + i, { x: 1, y: 1 }]).concat([[who, { x: 1.5, y: -1.5 }]]));
  if (on()) d.plotlines = many(90, i => ({ id: 'l' + i, name: x, desc: x }));
  if (on()) d.arcs = many(310, i => ({ id: 'a' + i, name: x, from: m, to: m, desc: x }));
  if (on()) d.maps = many(52, i => ({ id: 'mp' + i, name: x, w: 1000, h: 500, shapes: i ? [] : many(4010, j => ({ id: 's' + j, k: 'path', l: 'land', p: many(j ? 2 : 2010, k => [k, j]) })).concat([{ id: 'e', k: 'label', l: 'labels', x: 1, y: 1, t: x }]), pins: i ? [] : many(310, j => ({ id: 'n' + j, place: 'p1', x: 0, y: 0 })) }));
  if (on()) d.mapPieces = many(205, i => ({ id: 'c' + i, name: x, shapes: many(i ? 1 : 410, j => ({ id: 's' + j, k: 'sym', l: 'symbols', vb: [9, 9], name: x, els: many(j ? 1 : 310, () => ({ t: 'path', a: { d: 'M0 0' } })) })) }));
  if (on()) d.entities[0].aliases = many(70, i => ({ name: 'n' + i + x }));
  if (on()) d.entities[0].arms = many(210, () => ({ w: 'Rope', m }));
  if (on()) d.details = { ['char:' + who]: { notes: many(210, i => ({ id: 'n' + i, title: x, text: i ? 'a' : x.repeat(50), comments: many(i ? 0 : 110, j => ({ id: 'c' + j, text: x, at: x })) })), images: many(70, i => ({ f: i + '.png', cap: x })) }, 'episode:m1': { text: { premise: x.repeat(170) }, appears: many(610, () => ({ k: 'char', id: who, via: many(12, () => x), sages: Object.fromEntries(many(70, i => ['s' + i, 'old'])) })), scenes: { plot: many(65, i => ({ id: 's' + i, title: x, text: i ? 'a' : x.repeat(170), snaps: many(i ? 0 : 35, j => ({ id: 'q' + j, name: x, at: x, title: x, text: 'b' })) })) } } };
  if (!all && r.is(0.3)) d[r.of(['moments', 'places', 'entities', 'weapons', 'groups', 'filters'])] = many(r.of([80, 101, 201, 301, 401]), i => ({ id: 'g' + i, name: 'g' + i }));
  return d;
}

export function spoil(r, d, times) {   // something wrong anywhere in it: a value of the wrong kind, missing, there twice, or in another order
  const all = [], walk = x => { if (x && typeof x === 'object') Object.keys(x).forEach(k => { all.push([x, k]); walk(x[k]); }); };
  for (; times > 0; times--) {
    all.length = 0; walk(d);
    const [x, k] = r.of(all), what = r.n(5);
    if (what < 2) x[k] = structuredClone(r.of(JUNK)); else if (what === 2) { if (Array.isArray(x)) x.splice(k, 1); else delete x[k]; }
    else if (what === 3 && Array.isArray(x)) x.push(structuredClone(x[k])); else { const [y, j] = r.of(all); if (!inside(y[j], x)) x[k] = structuredClone(y[j]); }
  }
  return d;
}
function inside(v, x) { return v === x || (v && typeof v === 'object' && Object.values(v).some(y => inside(y, x))); }

export function changed(r, d) {   // a checked story after some work: things added, taken out, moved, written
  d = structuredClone(d);
  const lists = ['moments', 'arcs', 'groups', 'entities', 'places', 'weapons', 'plotlines', 'keys', 'wkeys', 'links', 'relations', 'filters', 'maps'];
  for (let i = r.n(6) + 1; i > 0; i--) {
    const l = d[r.of(lists)], x = l[r.n(l.length)], what = r.n(4);
    if (what === 0 && l.length) l.splice(r.n(l.length), 1); else if (what === 1 && l.length > 1) l.splice(r.n(l.length), 0, l.pop());
    else if (what === 2 && x) l.splice(r.n(l.length + 1), 0, Object.assign({}, x, x.id ? { id: 'z' + r.n(9) } : { s: 'z' + r.n(3) })); else if (what === 3 && x) x[r.of(['name', 'title', 'p', 'note', 'label', 'color'])] = r.of(['A', 'B', '']);
  }
  Object.keys(d.details).forEach(k => {
    const e = d.details[k], cut = l => { if (l && l.length && r.is(0.2)) l.splice(r.n(l.length), 1); };
    if (r.is(0.08)) { delete d.details[k]; return; }
    if (r.is(0.4)) return;
    Object.keys(e.text).forEach(c => { if (r.is(0.5)) e.text[c] = edited(r, e.text[c]); });
    e.notes.forEach(n => { if (r.is(0.5)) n.text = edited(r, n.text); }); cut(e.notes); cut(e.images); cut(e.appears);
    Object.values(e.scenes).forEach(l => { l.forEach(s => { if (r.is(0.5)) s.text = edited(r, s.text); if (r.is(0.2)) s.title = r.of(['A', 'B']); if (r.is(0.2)) s.t = r.n(5); }); cut(l); if (l.length > 1 && r.is(0.2)) l.reverse(); });
  });
  if (r.is(0.3)) d.meta.title = r.of(['X', 'Y']);
  if (r.is(0.2)) d.meta.id = r.of(['i1', 'i2']);
  return d;
}
