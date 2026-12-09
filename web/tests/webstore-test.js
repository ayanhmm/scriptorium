// Checks the folder store of the web version (web/src/webstore.js) against a fake folder in memory.
// Run by tests/run-tests.py; prints {"checks": {...}} on the last line.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const RealDate = Date; let skew = 0;
global.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + skew); } static now() { return RealDate.now() + skew; } };

function err(name) { const e = new Error(name); e.name = name; return e; }
function fileH(parent, name) {
  const h = { kind: 'file', name, data: new Uint8Array(0), mod: Date.now() };
  h.getFile = async () => ({ lastModified: h.mod, size: h.data.length, text: async () => Buffer.from(h.data).toString('utf8'), arrayBuffer: async () => h.data.buffer.slice(h.data.byteOffset, h.data.byteOffset + h.data.byteLength) });
  h.createWritable = async () => { let buf = null; return { write: async d => { buf = typeof d === 'string' ? new Uint8Array(Buffer.from(d, 'utf8')) : (d instanceof ArrayBuffer ? new Uint8Array(d) : new Uint8Array(d)); }, close: async () => { h.data = buf || new Uint8Array(0); h.mod = Date.now(); } }; };
  return h;
}
function dirH(name) {
  const ch = new Map(), d = { kind: 'directory', name, ch };
  d.getDirectoryHandle = async (n, o) => { const c = ch.get(n); if (c) { if (c.kind !== 'directory') throw err('TypeMismatchError'); return c; } if (!(o && o.create)) throw err('NotFoundError'); const nd = dirH(n); ch.set(n, nd); return nd; };
  d.getFileHandle = async (n, o) => { const c = ch.get(n); if (c) { if (c.kind !== 'file') throw err('TypeMismatchError'); return c; } if (!(o && o.create)) throw err('NotFoundError'); const nf = fileH(d, n); ch.set(n, nf); return nf; };
  d.removeEntry = async (n, o) => { const c = ch.get(n); if (!c) throw err('NotFoundError'); if (c.kind === 'directory' && c.ch.size && !(o && o.recursive)) throw err('InvalidModificationError'); ch.delete(n); };
  d.isSameEntry = async o => o === d;
  d.entries = async function* () { for (const e of Array.from(ch.entries())) yield e; };
  return d;
}
const R = ref => ref.slice(ref.indexOf('/') + 1);
const detailFile = key => { const i = key.indexOf(':'), id = key.slice(i + 1); return key.slice(0, i) + '--' + (/^[A-Za-z0-9_-]{1,20}$/.test(id) ? id : encodeURIComponent(id).replace(/[!'()*~.]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase())) + '.json'; };
const split3 = (text) => {   // a whole story in layout 3, as the page splits it: the index (entries as descriptions, no text) and { 'bodies/…json' | 'snaps/…json': text }
  const d = JSON.parse(text), det = d.details || {}, files = {}, meta = {}; d.meta = Object.assign({}, d.meta, { layout: 3 });
  Object.keys(det).forEach(k => {
    const e = det[k], m = {}, body = { key: k, text: e.text || {}, notes: {}, scenes: {} }, sn = { key: k, scenes: {} }; let hasB = Object.keys(body.text).length > 0, hasS = false;
    Object.keys(e).forEach(f => { if (!['text', 'notes', 'scenes'].includes(f)) m[f] = e[f]; });
    m.notes = (e.notes || []).map(n => { const o = {}; Object.keys(n).forEach(f => { if (f !== 'text' && f !== 'comments') o[f] = n[f]; }); body.notes[n.id] = { text: n.text || '' }; hasB = true; return o; });
    m.scenes = {}; Object.keys(e.scenes || {}).forEach(t => { m.scenes[t] = e.scenes[t].map(sc => { const o = {}; Object.keys(sc).forEach(f => { if (f !== 'text' && f !== 'snaps') o[f] = sc[f]; }); o.words = (sc.text || '').split(/\s+/).filter(Boolean).length; o.preview = (sc.text || '').slice(0, 300); (body.scenes[t] = body.scenes[t] || {})[sc.id] = sc.text || ''; hasB = true; if (sc.snaps && sc.snaps.length) { (sn.scenes[t] = sn.scenes[t] || {})[sc.id] = sc.snaps; hasS = true; } return o; }); });
    meta[k] = m; if (hasB) files['bodies/' + detailFile(k)] = JSON.stringify(body); if (hasS) files['snaps/' + detailFile(k)] = JSON.stringify(sn);
  });
  d.details = meta; return { index: d, files };
};
const P = (text, o = {}) => {   // a save message the way the page sends it: the index, the piece files (all, or only the paths in o.only), what to remove, a backup, and the fresh / migrate flags
  const sp = split3(text), files = {}; Object.keys(sp.files).forEach(f => { if (!o.only || o.only.includes(f)) files[f] = sp.files[f]; });
  return { index: JSON.stringify(sp.index), files, removed: o.removed || [], backup: o.backup || null, fresh: !!o.fresh, migrate: !!o.migrate };
};
const AREAS4 = [['index/chapters.json', ['moments', 'arcs', 'subarcs']], ['index/cast.json', ['groups', 'entities']], ['index/places.json', ['places']], ['index/belongings.json', ['weapons']], ['index/storylines.json', ['plotlines']], ['index/links.json', ['links', 'relations', 'relpos']]];
const split4 = (text) => {   // a whole story in layout 4, as the page splits it: { path: object }
  const sp = split3(text), d = sp.index, out = {}, used = new Set(['details', 'keys', 'wkeys', 'meta', 'version']), data = { version: d.version, meta: { layout: 4 } };
  ['id', 'title', 'source'].forEach(f => { if (d.meta[f] !== undefined && d.meta[f] !== '') data.meta[f] = d.meta[f]; });
  AREAS4.forEach(([p, fs]) => { const o = {}; fs.forEach(f => { used.add(f); if (d[f] !== undefined) o[f] = d[f]; }); out[p] = o; });
  Object.keys(d).forEach(f => { if (!used.has(f)) data[f] = d[f]; }); out['data.json'] = data;
  (d.keys || []).forEach(k => { (out['chart/' + k.m + '.json'] = out['chart/' + k.m + '.json'] || { keys: [], wkeys: [] }).keys.push(k); });
  (d.wkeys || []).forEach(k => { (out['chart/' + k.m + '.json'] = out['chart/' + k.m + '.json'] || { keys: [], wkeys: [] }).wkeys.push(k); });
  Object.keys(d.details || {}).forEach(k => { out['entries/' + detailFile(k)] = Object.assign({ key: k }, d.details[k]); });
  Object.keys(sp.files).forEach(f => { out[f] = JSON.parse(sp.files[f]); });
  return out;
};
const S4 = async (ref, text, o = {}) => {   // a save message the way the page sends it (layout 4): the changed files (all, or the paths in o.only), the removed ones, and the stamps they were read with (by default: what is on disk now)
  const pcs = split4(text), files = {}, removed = o.removed || [], bases = o.bases || {};
  Object.keys(pcs).forEach(p => { if (!o.only || o.only.includes(p)) files[p] = JSON.stringify(Object.assign({}, pcs[p], { _by: o.by || 'Tester', _at: '2026-11-22T10:00:00' })); });
  if (!o.bases) for (const p of Object.keys(files).concat(removed)) bases[p] = await globalThis.WS.pieceStampOf(ref, p).catch(() => null);
  const d = JSON.parse(text); return { files, removed, bases, backup: o.backup || null, fresh: !!o.fresh, migrate: !!o.migrate, card: { title: (d.meta || {}).title || '', chapters: (d.moments || []).length } };
};
const saveVia = async (ref, msg) => {   // a save as the page makes it, file by file through WS.call (begin, each write, remove, end); a conflict answers each file's words and stamp
  // (review 2026-12-09 mac/web #27: the one-request WS.save the page never used is gone)
  if (!msg || typeof msg !== 'object' || !msg.files || typeof msg.files !== 'object' || Array.isArray(msg.files)) return { ok: false, error: 'That is not a story file.' };
  const files = msg.files, removed = msg.removed || [], fresh = !!msg.fresh;
  const b = await globalThis.WS.call(ref, { op: 'begin', paths: Object.keys(files).concat(removed), bases: msg.bases || {}, fresh, migrate: !!msg.migrate, writer: 'Tester' }).catch(e => ({ ok: false, error: String((e && e.message) || e) }));
  if (!b.ok) {
    if (!b.conflicts) return b;
    const conflicts = {};
    for (const p of Object.keys(b.conflicts)) { const r = await globalThis.WS.call(ref, { op: 'read', path: p }); conflicts[p] = { text: r.text == null ? null : r.text, stamp: b.conflicts[p] }; }
    return { ok: false, error: 'Someone else changed this story.', conflicts };
  }
  const stamps = {};
  for (const p of Object.keys(files).sort((x, y) => (x === 'data.json') - (y === 'data.json'))) {
    const w = await globalThis.WS.call(ref, { op: 'write', path: p, text: files[p], lock: b.lock, fresh }).catch(e => ({ ok: false, error: String((e && e.message) || e) }));
    if (!w.ok) { await globalThis.WS.call(ref, { op: 'end', lock: b.lock }).catch(() => {}); return w; }
    stamps[p] = w.stamp;
  }
  for (const p of removed) { await globalThis.WS.call(ref, { op: 'remove', path: p, lock: b.lock }); stamps[p] = null; }
  const e = await globalThis.WS.call(ref, { op: 'end', lock: b.lock, card: msg.card });
  return { ok: true, time: e.time, stamps };
};
const openWhole = async (WS, ref) => {   // a story opened as the page would end up with it: the description files it opens with, plus every text and snapshot read on request
  const o = JSON.parse((await WS.openStory(ref)).text); if (!o.__pieces) return o;
  for (const p of Object.keys(o.stamps || {})) if (!(p in o.files)) { const r = await WS.call(ref, { op: 'read', path: p }); if (r.text != null) o.files[p] = r.text; }
  return whole(JSON.stringify(o));
};
const whole = (text) => {   // what the page makes of a story's text: a whole story as it is, or (layout 4) its files put together
  const o = JSON.parse(text); if (!o.__pieces) return o;
  const pcs = {}; Object.keys(o.files).forEach(p => { pcs[p] = JSON.parse(o.files[p]); });
  const data = pcs['data.json'] || {}, doc = Object.assign({}, data); delete doc._by; delete doc._at; doc.meta = Object.assign({}, data.meta); doc.meta.layout = 4;
  AREAS4.forEach(([p, fs]) => { fs.forEach(f => { if (pcs[p] && pcs[p][f] !== undefined) doc[f] = pcs[p][f]; }); });
  doc.keys = []; doc.wkeys = []; Object.keys(pcs).filter(p => p.startsWith('chart/')).forEach(p => { doc.keys.push(...(pcs[p].keys || [])); doc.wkeys.push(...(pcs[p].wkeys || [])); });
  const det = {}; Object.keys(pcs).filter(p => p.startsWith('entries/')).forEach(p => { const e = Object.assign({}, pcs[p]); delete e.key; delete e._by; delete e._at; det[pcs[p].key] = e; });
  Object.keys(pcs).filter(p => p.startsWith('bodies/')).forEach(p => { const b = pcs[p], e = det[b.key] || (det[b.key] = {}); if (b.text && Object.keys(b.text).length) e.text = b.text; (e.notes || []).forEach(n => { if (b.notes[n.id]) n.text = b.notes[n.id].text; }); Object.keys(b.scenes || {}).forEach(t => { ((e.scenes || {})[t] || []).forEach(sc => { if (b.scenes[t][sc.id] !== undefined) sc.text = b.scenes[t][sc.id]; }); }); });
  Object.keys(pcs).filter(p => p.startsWith('snaps/')).forEach(p => { const b = pcs[p], e = det[b.key] || {}; Object.keys(b.scenes || {}).forEach(t => { ((e.scenes || {})[t] || []).forEach(sc => { if (b.scenes[t][sc.id]) sc.snaps = b.scenes[t][sc.id]; }); }); });
  doc.details = det; return doc;
};
const text = async (dir, ...p) => { let d = dir; for (const x of p.slice(0, -1)) d = await d.getDirectoryHandle(x); return (await (await d.getFileHandle(p[p.length - 1])).getFile()).text(); };
const entries = async (dir, ...p) => { let d = dir; for (const x of p) d = await d.getDirectoryHandle(x); const out = []; const it = d.entries(); for (let r = await it.next(); !r.done; r = await it.next()) out.push(r.value[0]); return out; };
const exists = async (dir, ...p) => { try { await text(dir, ...p); return true; } catch (e) { return false; } };
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

// Everything a story store has to do, on any folder-like thing (a fake folder on the computer, or a fake Google Drive).
async function core(WS, root, ck, demo) {
    const st = await WS.init({ handle: root });
  ck('the folder is ready to use', st.perm === 'granted' && st.name === root.name);
  ck('an empty folder has no stories', (await WS.list()).length === 0);

  const a = await WS.create('The Salt Road', null), b = await WS.create('The Salt Road', demo), c = await WS.create('Café Ünïcode!', null);
  ck('a story gets a folder named after its title', a === 'r1/the-salt-road' && c === 'r1/cafe-unicode');
  ck('a second story with the same title gets its own folder', b === 'r1/the-salt-road-2');
  const made = JSON.parse(await text(root, R(b), 'data.json'));
  ck('a story can start with the example names', made.meta.title === 'The Salt Road' && made.entities.length === demo.entities.length && made.keys.length === 0);
  ck('a story without examples starts empty', JSON.parse(await text(root, R(a), 'data.json')).entities.length === 0);
  const l1 = await WS.list();
  ck('the stories are listed with their title and number of chapters', l1.length === 3 && l1.find(s => s.folder === b).chapters === demo.moments.length && l1.find(s => s.folder === b).title === 'The Salt Road');
  ck('names starting with a dot, and the deleted-stories folder, are not stories', (await (async () => { await root.getDirectoryHandle('.hidden', { create: true }); await (await (await root.getDirectoryHandle('.hidden')).getFileHandle('data.json', { create: true })); await root.getDirectoryHandle('Notes', { create: true }); return (await WS.list()).length; })()) === 3);

  // the stories screen's cards come from a small card.json: only the title, the number of chapters, its own version and the folder it belongs to
  const settle = () => new Promise(r => setTimeout(r, 40));   // the card is written in the background, after the answer is already given
  const cardOf = async ref => { await settle(); return JSON.parse(await text(root, R(ref), 'card.json')); };
  const putCard = async (ref, v) => { const d = await root.getDirectoryHandle(R(ref)), fh = await d.getFileHandle('card.json', { create: true }), w = await fh.createWritable(); await w.write(typeof v === 'string' ? v : JSON.stringify(v)); await w.close(); };
  const cb = await cardOf(b);
  ck('a story made with the app gets a small card.json: version, folder, title, number of chapters, when last saved, and nothing else', JSON.stringify(Object.keys(cb).sort()) === JSON.stringify(['chapters', 'folder', 'saved', 'title', 'v']) && typeof cb.saved === 'number' && cb.v === 1 && cb.folder === R(b) && cb.title === 'The Salt Road' && cb.chapters === demo.moments.length && JSON.stringify(cb).length < 200 && (await exists(root, R(a), 'card.json')) && (await exists(root, R(c), 'card.json')));
  await putCard(b, Object.assign({}, cb, { title: 'From the card' }));
  const lc = (await WS.list()).find(s => s.folder === b);
  ck('the card is trusted: the stories screen does not open the story to draw its card', lc.title === 'From the card' && lc.chapters === demo.moments.length);
  ck('a card gives the stories screen only a title, chapters and a date: no counts of characters, scenes or words', !('characters' in lc) && !('scenes' in lc) && !('words' in lc) && lc.modified > 0);
  await putCard(b, Object.assign({}, cb, { folder: 'another-story', title: 'A copied card' }));
  ck('a card that names another folder (a story copied by hand) is ignored and made again', (await WS.list()).find(s => s.folder === b).title === 'The Salt Road' && (await cardOf(b)).folder === R(b));
  await putCard(b, 'not json {');
  ck('a damaged card is treated as missing and made again', (await WS.list()).find(s => s.folder === b).title === 'The Salt Road' && (await cardOf(b)).v === 1);
  { const d = await root.getDirectoryHandle(R(b)); await d.removeEntry('card.json', { permanent: true }); }
  ck('a missing card is made again', (await WS.list()).find(s => s.folder === b).title === 'The Salt Road' && (await settle(), await exists(root, R(b), 'card.json')));
  // a save changes the card only when the title or the number of chapters changed
  const oc = await WS.openStory(c), edc = whole(oc.text), cc0 = await cardOf(c);
  await putCard(c, Object.assign({}, cc0, { marker: 'untouched' }));
  edc.meta.note = 'something else changed'; skew += 61000; let rs = await saveVia(c, await S4(c, JSON.stringify(edc))); await settle();
  ck('a save that changes neither the title nor the number of chapters keeps them on the card (it is rewritten at most once a minute, for the time of the last save)', rs.ok && (await cardOf(c)).title === cc0.title && (await cardOf(c)).chapters === cc0.chapters);
  edc.meta.title = 'Café, edited at length'; skew += 61000; rs = await saveVia(c, await S4(c, JSON.stringify(edc))); await settle();
  ck('a save that changes the title rewrites the card', rs.ok && (await cardOf(c)).title === 'Café, edited at length' && (await cardOf(c)).marker === undefined && (await WS.list()).find(s => s.folder === c).title === 'Café, edited at length');
  await putCard(c, Object.assign({}, await cardOf(c), { marker: 'again' })); const known0 = (await WS.list()).length;
  edc.moments.push({ id: 'mx', title: 'A new chapter' }); skew += 61000; rs = await saveVia(c, await S4(c, JSON.stringify(edc))); await settle();
  ck('a save that changes the number of chapters rewrites the card', rs.ok && (await cardOf(c)).chapters === 1 && (await cardOf(c)).marker === undefined && known0 === 3);
  const rn = await WS.act({ type: 'rename', folder: c, title: 'Renamed in the app' }, demo); await settle();
  ck('renaming a story updates its card', (await cardOf(c)).title === 'Renamed in the app' && (await cardOf(c)).chapters === 1);

  // saving
  const op = await WS.openStory(a); ck('a story opens with its text', op && whole(op.text).meta.title === 'The Salt Road' && !('stamp' in op));
  const ed = whole(op.text); ed.meta.title = 'The Salt Road (edited)'; const edText = JSON.stringify(ed);
  const onDrive = !!root._drive;
  if (!onDrive) { const sd = await root.getDirectoryHandle(R(a)), fh = await sd.getFileHandle('story.html', { create: true }), w = await fh.createWritable(); await w.write('an old automatic copy'); await w.close(); }   // what older versions left behind in a folder on the computer (Drive never had one)
  skew += 61000; const r1 = await saveVia(a, await S4(a, edText, { fresh: true, migrate: true }));
  ck('a save is written to the story file, and answers only that it worked and when', r1.ok && !('stamp' in r1) && /^\d\d:\d\d:\d\d$/.test(r1.time) && JSON.parse(await text(root, R(a), 'data.json')).meta.title === 'The Salt Road (edited)');
  ck('saving writes no story.html, and an old automatic copy is removed', !(await exists(root, R(a), 'story.html')));
  ck('nothing else appears in the story folder besides data.json, backups and images', (await root.getDirectoryHandle(R(a))).kind === 'directory' && !(await exists(root, R(a), 'timeline.html')));
  ck('the first save into pieces keeps the old single file as a backup (before-split)', (await entries(root, R(a), 'backups')).length === 1 && (await entries(root, R(a), 'backups')).every(n => /before-split/.test(n)));
  { const other = JSON.parse(edText); other.meta.title = 'Changed somewhere else'; const dd = await root.getDirectoryHandle(R(a)), fh = await dd.getFileHandle('data.json'), w = await fh.createWritable(); await w.write(JSON.stringify(other) + '\n'); await w.close(); }   // another window or the Mac app saved meanwhile
  const r1b = await saveVia(a, await S4(a, edText));
  ck('the older one-request save (still used by these checks) writes over a change made elsewhere when sent with fresh stamps, and the earlier version is in the backups', r1b.ok && JSON.parse(await text(root, R(a), 'data.json')).meta.title === 'The Salt Road (edited)');
  const r2 = await saveVia(a, await S4(a, edText));
  ck('a save adds no backup by itself (the page asks for a folder copy once a visit)', r2.ok && (await entries(root, R(a), 'backups')).length === 1);
  {   // a folder copy (made when a save begins) trims only folder copies: whole-story files stay
    const bd = await root.getDirectoryHandle(R(a)).then(d => d.getDirectoryHandle('backups'));
    for (let i = 0; i < 70; i++) { const fh = await bd.getFileHandle('data-2000' + String(Math.floor(i / 28) + 1).padStart(2, '0') + String(i % 28 + 1).padStart(2, '0') + '-000000.json', { create: true }), w = await fh.createWritable(); await w.write('{}'); await w.close(); }
    skew += 61000; const st = await WS.pieceStampOf(a, 'data.json'), bg = await WS.call(a, { op: 'begin', paths: ['data.json'], bases: { 'data.json': st }, backup: true }); await WS.call(a, { op: 'end', lock: bg.lock });
    const bk = await entries(root, R(a), 'backups'), files = bk.filter(n => /\.json$/.test(n)), dirs = bk.filter(n => !/\.json$/.test(n));
    ck('a folder copy trims only older folder copies, never the whole-story backups (each kind keeps its newest 60)', bg.ok && bg.backedUp && files.length === 71 && dirs.length === 1);
  }
  {   // the whole-story backup a first save into pieces keeps (before-split) trims whole-story files to the newest 60, as the removed one-request save did
    const wb = (await WS.act({ type: 'new', title: 'Many backups', demo: false }, demo)).open, bd = await (await root.getDirectoryHandle(R(wb))).getDirectoryHandle('backups', { create: true });
    for (let i = 0; i < 70; i++) { const fh = await bd.getFileHandle('data-2000' + String(Math.floor(i / 28) + 1).padStart(2, '0') + String(i % 28 + 1).padStart(2, '0') + '-000000.json', { create: true }), w = await fh.createWritable(); await w.write('{}'); await w.close(); }
    skew += 61000; const sw = await saveVia(wb, await S4(wb, (await WS.openStory(wb)).text, { fresh: true }));
    const bk = (await entries(root, R(wb), 'backups')).filter(n => /\.json$/.test(n));
    ck('(review 2026-12-09 mac/web #27) a first save into pieces keeps the story whole and keeps only the newest 60 whole-story backups', sw.ok && bk.length === 60 && bk.some(n => /-before-split\.json$/.test(n)));
  }
  ck('something that is not a save message is refused', !(await saveVia(a, 'nope')).ok && !(await saveVia(a, { index: 'nope' })).ok);
  ck('a file over the size limit is refused', !(await saveVia(a, { files: { 'data.json': ' '.repeat(12000001) }, bases: {} })).ok);
  ck('nothing was damaged by the refused saves', JSON.parse(await text(root, R(a), 'data.json')).meta.title === 'The Salt Road (edited)');

  // a story kept in pieces (layout 4): each area, chapter chart, description, text and snapshots in a file of its own
  const pb = await WS.openStory(c), pd = whole(pb.text); delete pd.meta.layout;
  pd.details = { 'char:Mira': { text: { premise: 'First premise' }, notes: [], images: [], scenes: {}, appears: [] }, 'episode:m1': { text: {}, notes: [], images: [], scenes: { plot: [{ id: 's1', title: 'One', text: 'Words of the scene', snaps: [{ id: 'q1', name: 'Draft', at: '', title: 'One', text: 'An earlier draft' }] }] }, appears: [] } };
  // (the story is already in pieces here, so the page saves it file by file, never "fresh": a fresh save on a story in pieces is refused, review 2026-12-09 #1)
  const pr1 = await saveVia(c, await S4(c, JSON.stringify(pd))), fMira = detailFile('char:Mira'), fM1 = detailFile('episode:m1');
  const dj = JSON.parse(await text(root, R(c), 'data.json')), ent1 = JSON.parse(await text(root, R(c), 'entries', fM1)).scenes.plot[0];
  ck('a story is kept in pieces (layout 4): data.json holds the title and settings; areas in index/, descriptions in entries/ (word count and preview, no text), text in bodies/, snapshots in snaps/', pr1.ok && dj.meta.layout === 4 && !('moments' in dj) && !('details' in dj) && dj._by === 'Tester' && (await exists(root, R(c), 'index', 'chapters.json')) && ent1.words === 4 && !('text' in ent1) && !('snaps' in ent1) && (await entries(root, R(c), 'bodies')).sort().join() === [fM1, fMira].sort().join() && (await entries(root, R(c), 'snaps')).join() === fM1);
  ck('a save answers with each written file\'s new stamp', pr1.stamps && pr1.stamps['data.json'] === await WS.pieceStampOf(c, 'data.json') && pr1.stamps['bodies/' + fMira] === await WS.pieceStampOf(c, 'bodies/' + fMira));
  const pk = JSON.parse((await WS.openStory(c)).text), w1 = (await openWhole(WS, c)), wsc = w1.details['episode:m1'].scenes.plot[0];
  { const rb = await WS.call(c, { op: 'read', path: 'bodies/' + fMira }), rs = await WS.call(c, { op: 'read', path: 'snaps/' + fM1 });
    ck('it opens with descriptions only (lazy): text and snapshots are not sent, but every file has its stamp, and each is read on request', pk.__pieces === 4 && pk.lazy === true && !Object.keys(pk.files).some(p => /^(bodies|snaps)\//.test(p)) && pk.stamps['bodies/' + fMira] === pr1.stamps['bodies/' + fMira] && 'snaps/' + fM1 in pk.stamps && w1.details['episode:m1'].scenes.plot[0].words === 4
      && JSON.parse(rb.text).text.premise === 'First premise' && rb.stamp === pr1.stamps['bodies/' + fMira] && JSON.parse(rs.text).scenes.plot[wsc.id][0].text === 'An earlier draft'); }
  { const dd = await (await root.getDirectoryHandle(R(c))).getDirectoryHandle('bodies'), fh = await dd.getFileHandle(fM1), w = await fh.createWritable(); await w.write(JSON.stringify(Object.assign(JSON.parse(await text(root, R(c), 'bodies', fM1)), { marker: 'untouched' }))); await w.close(); }
  pd.details['char:Mira'].text.premise = 'Second premise';
  const pr2 = await saveVia(c, await S4(c, JSON.stringify(pd), { only: ['bodies/' + fMira] }));
  const vl = await WS.versions(c, ['bodies/' + fMira, '../x.json']), vts = await Promise.all(vl.map(v => WS.readVersion(c, v.path, v.name))), vt = vts.find(x => x && /First premise/.test(x)) || null;   // (every saved version is kept, the new one too)
  ck('a save writes only the files that changed; another is left exactly as it was', pr2.ok && JSON.parse(await text(root, R(c), 'bodies', fMira)).text.premise === 'Second premise' && JSON.parse(await text(root, R(c), 'bodies', fM1)).marker === 'untouched');
  ck('the file it replaced is kept as an earlier version that can be listed (who, when) and read', vl.length >= 1 && vl.every(v => v.path === 'bodies/' + fMira && v.by === 'Tester') && !!vt && JSON.parse(vt).text.premise === 'First premise' && (await WS.readVersion(c, '../x.json', vl[0].name)) === null);
  // a file someone else changed since it was read is never overwritten unseen
  const staleM = await WS.pieceStampOf(c, 'bodies/' + fMira); skew += 5;
  { const dd = await (await root.getDirectoryHandle(R(c))).getDirectoryHandle('bodies'), fh = await dd.getFileHandle(fMira), w = await fh.createWritable(); const o = JSON.parse(await text(root, R(c), 'bodies', fMira)); o.text.premise = 'Their premise'; o._by = 'Priya'; await w.write(JSON.stringify(o)); await w.close(); }
  pd.details['char:Mira'].text.premise = 'My premise';
  const pr5 = await saveVia(c, await S4(c, JSON.stringify(pd), { only: ['bodies/' + fMira], bases: { ['bodies/' + fMira]: staleM } }));
  ck('a file someone else changed since it was read is refused, nothing is written, and their file and stamp come back to be merged', !pr5.ok && pr5.conflicts && /Their premise/.test(pr5.conflicts['bodies/' + fMira].text) && pr5.conflicts['bodies/' + fMira].stamp === await WS.pieceStampOf(c, 'bodies/' + fMira) && JSON.parse(await text(root, R(c), 'bodies', fMira)).text.premise === 'Their premise');
  const pr6 = await saveVia(c, await S4(c, JSON.stringify(pd), { only: ['bodies/' + fMira], bases: { ['bodies/' + fMira]: pr5.conflicts['bodies/' + fMira].stamp } }));
  ck('with their stamp (after merging) the save goes through', pr6.ok && JSON.parse(await text(root, R(c), 'bodies', fMira)).text.premise === 'My premise');
  delete pd.details['episode:m1'];
  const pr3 = await saveVia(c, await S4(c, JSON.stringify(pd), { only: [], removed: ['bodies/' + fM1, 'snaps/' + fM1, 'entries/' + fM1] }));
  ck('files the page says are gone are deleted (and kept as earlier versions)', pr3.ok && !(await exists(root, R(c), 'bodies', fM1)) && !(await exists(root, R(c), 'snaps', fM1)) && (await exists(root, R(c), 'bodies', fMira)) && (await WS.versions(c, ['bodies/' + fM1])).length >= 1);
  { const cd = await root.getDirectoryHandle(R(c)), dd = await cd.getDirectoryHandle('details', { create: true }), fh = await dd.getFileHandle('stray.json', { create: true }), w = await fh.createWritable(); await w.write('{}'); await w.close(); }
  { const cd = await root.getDirectoryHandle(R(c)), fh = await cd.getFileHandle('data.json'), w = await fh.createWritable(); await w.write(JSON.stringify(Object.assign({}, pd, { meta: Object.assign({}, pd.meta, { layout: 2 }) }))); await w.close(); }   // (the story as an older layout wrote it: a first save into pieces is for a story not yet in pieces, review 2026-12-09 #1)
  const pr4 = await saveVia(c, await S4(c, JSON.stringify(pd), { fresh: true }));
  ck('a first save into pieces (fresh) clears the older layout\'s folders, then writes every file', pr4.ok && !(await exists(root, R(c), 'details', 'stray.json')) && (await entries(root, R(c), 'bodies')).join() === fMira);
  const badNames = [];
  for (const nm of ['../x.json', 'bodies/a.txt', 'sub/x.json', 'bodies/.hidden.json', fMira, 'bodies/../x.json', 'index/other.json', 'chart/../x.json']) badNames.push((await saveVia(c, { files: { [nm]: JSON.stringify({ key: 'a:b' }) }, bases: {} })).ok);
  ck('files with unsafe or unknown names are refused', badNames.every(x => !x));
  ck('a file that is not a JSON object is refused, and data.json must be a story', !(await saveVia(c, { files: { ['bodies/' + fMira]: '[1]' }, bases: {} })).ok && !(await saveVia(c, { files: { 'data.json': '{}' }, bases: {} })).ok);
  const rn0 = await WS.rename(c, 'Pieces renamed'), dv = await WS.versions(c, ['data.json']);
  ck('renaming a story kept in pieces keeps the title\'s earlier version, and keeps the layout', rn0 && dv.length >= 1 && JSON.parse(await text(root, R(c), 'data.json')).meta.layout === 4 && JSON.parse(await text(root, R(c), 'data.json')).meta.title === 'Pieces renamed');
  const dupc = await WS.duplicate(c);
  ck('a copy of a story kept in pieces has every piece folder too', !!dupc && (await entries(root, R(dupc), 'bodies')).join() === fMira && (await exists(root, R(dupc), 'index', 'cast.json')) && (await openWhole(WS, dupc)).details['char:Mira'].text.premise === 'My premise');
  await WS.act({ type: 'delete', folder: dupc }, demo);
  // saving file by file: each request carries one file
  {
    const cp = 'index/cast.json', st0 = await WS.pieceStampOf(c, cp);
    const b1 = await WS.call(c, { op: 'begin', paths: [cp], bases: { [cp]: '1:1' } });
    ck('begin checks every file\'s stamp first: one someone else changed comes back, with nothing written', !b1.ok && b1.conflicts && b1.conflicts[cp] === st0);
    const rd = await WS.call(c, { op: 'read', path: cp });
    ck('read gives a file\'s text and stamp, to merge it', rd.ok && rd.stamp === st0 && /entities/.test(rd.text));
    const b2 = await WS.call(c, { op: 'begin', paths: [cp], bases: { [cp]: st0 }, backup: true }), bk2 = (await entries(root, R(c), 'backups')).filter(n => /^data-2/.test(n) && !/\.json$/.test(n));
    ck('begin with a matching stamp goes ahead, and a backup is a folder copy of the story\'s files made by the store (nothing large sent)', b2.ok && b2.backedUp && bk2.length >= 1 && (await exists(root, R(c), 'backups', bk2.sort().pop(), 'index', 'cast.json')));
    const cd = JSON.parse(rd.text); cd.groups = (cd.groups || []).concat([{ id: 'gx', label: 'New group', kind: 'char', slot: 1, color: '', icon: 'circle' }]);
    const w1 = await WS.call(c, { op: 'write', path: cp, text: JSON.stringify(cd), base: '1:1' });
    ck('write checks that one file\'s stamp again: changed a moment ago by someone else, it is refused', w1.conflict === true && !/New group/.test(await text(root, R(c), 'index', 'cast.json')));
    const w2 = await WS.call(c, { op: 'write', path: cp, text: JSON.stringify(cd), base: st0 });
    ck('write with the right stamp writes that one file, keeps the one it replaced, and answers its new stamp', w2.ok && w2.stamp === await WS.pieceStampOf(c, cp) && /New group/.test(await text(root, R(c), 'index', 'cast.json')) && (await WS.versions(c, [cp])).length >= 1);
    const w3 = await WS.call(c, { op: 'write', path: '../escape.json', text: '{}' }), w4 = await WS.call(c, { op: 'write', path: 'data.json', text: '{}' });
    ck('write refuses unsafe names, and a data.json that is not a story', !w3.ok && !w4.ok);
    const rm1 = await WS.call(c, { op: 'remove', path: cp, base: '1:1' });
    ck('remove checks the stamp too', rm1.conflict === true && (await exists(root, R(c), 'index', 'cast.json')));
    // turns, fingerprints, every version kept, lost saves, conflicted copies
    const sha = t => require('crypto').createHash('sha256').update(Buffer.from(t, 'utf8')).digest('hex').slice(0, 16), lk = b2.lock, isDrive = !!root._drive;
    const putAt = async (parts, v) => { let d = root; for (const x of parts.slice(0, -1)) d = await d.getDirectoryHandle(x, { create: true }); const fh = await d.getFileHandle(parts[parts.length - 1], { create: true }), w = await fh.createWritable(); await w.write(v); await w.close(); };
    const busy = await WS.call(c, { op: 'begin', paths: [], bases: {}, writer: 'Sam' });
    ck('saves take turns: while one saves, the next is told so, and waits', !!lk && !busy.ok && !!busy.busy && typeof busy.busy.until === 'number');
    const nt = await WS.call(c, { op: 'write', path: cp, text: JSON.stringify(cd), lock: 'not-the-turn' });
    ck('a write that does not hold the turn is refused', nt.lockLost === true);
    const cur = await text(root, R(c), 'index', 'cast.json'), curFp = WS.fingerprint(cur), rd2 = await WS.call(c, { op: 'read', path: cp });
    ck('a fingerprint is the first 16 hex digits of the SHA-256 of the file, and read answers it', curFp === sha(cur) && rd2.fp === curFp && WS.fingerprint('é漢字🙂') === sha('é漢字🙂'));
    const cd2 = JSON.parse(cur); cd2.groups[0].label = 'Again'; cd2._parent = '0'.repeat(16);
    const w5 = await WS.call(c, { op: 'write', path: cp, text: JSON.stringify(cd2), base: await WS.pieceStampOf(c, cp), parent: '0'.repeat(16), lock: lk });
    ck('a write is refused if the file is not the version it was built on, even when its stamp matches', w5.conflict === true && !/Again/.test(await text(root, R(c), 'index', 'cast.json')));
    cd2._parent = curFp; const t2 = JSON.stringify(cd2), fp2 = WS.fingerprint(t2);
    const w6 = await WS.call(c, { op: 'write', path: cp, text: t2, base: await WS.pieceStampOf(c, cp), parent: curFp, lock: lk });
    ck('with the right fingerprint it is written, and kept under a name saying its fingerprint and the version it was built on', w6.ok && w6.fp === fp2 && (await entries(root, R(c), 'versions', 'index', 'cast')).some(n => n.endsWith('-' + fp2 + '-' + curFp + '.json')) && Array.isArray(w6.lost) && !w6.lost.length);
    const ld = JSON.parse(cur); ld.groups[0].label = 'Lost'; ld._parent = curFp; const lt = JSON.stringify(ld), lfp = WS.fingerprint(lt);
    await putAt([R(c), 'versions', 'index', 'cast', '20260101-000000-' + lfp + '-' + curFp + '.json'], lt);   // a save another one replaced at the same moment (as a syncing service can leave it)
    const chk = await WS.call(c, { op: 'checks' });
    if (isDrive) ck('Drive is not scanned at opening (a request per file): its writes are checked instead', chk.ok && chk.skipped === true);
    else ck('checks finds a save no later save was built on, and the version it was built on', (chk.lost || []).some(x => x.path === cp && x.name.endsWith('-' + lfp + '-' + curFp + '.json') && (x.base || '').indexOf('-' + curFp + '-') > 0));
    const cd3 = JSON.parse(t2); cd3._parent = fp2; const t3 = JSON.stringify(cd3);
    const w7 = await WS.call(c, { op: 'write', path: cp, text: t3, base: await WS.pieceStampOf(c, cp), parent: fp2, lock: lk });
    ck('a write also says which saves of that file no later save was built on', w7.ok && (w7.lost || []).some(x => x.name.indexOf('-' + lfp + '-') > 0));
    const cd4 = JSON.parse(t3); cd4._parent = WS.fingerprint(t3); cd4._merged = [lfp]; const t4 = JSON.stringify(cd4);
    const w8 = await WS.call(c, { op: 'write', path: cp, text: t4, base: await WS.pieceStampOf(c, cp), parent: WS.fingerprint(t3), merged: [lfp], lock: lk });
    ck('once a save merges it in (and says so), it is no longer lost', w8.ok && Array.isArray(w8.lost) && !w8.lost.length && (await entries(root, R(c), 'versions', 'index', 'cast')).some(n => n.endsWith('-' + WS.fingerprint(t3) + '+' + lfp + '.json')));
    const mb = fMira.replace(/\.json$/, ''), mt = await text(root, R(c), 'bodies', fMira), cdoc = JSON.parse(mt); cdoc._parent = WS.fingerprint(mt); cdoc.text = Object.assign({}, cdoc.text, { premise: 'From the other computer' });
    await putAt([R(c), 'bodies', mb + ' 2.json'], JSON.stringify(cdoc));
    const ec = JSON.parse(await text(root, R(c), 'entries', fMira)); ec.role = 'COPY-ONLY'; await putAt([R(c), 'entries', mb + ' 2.json'], JSON.stringify(ec));
    if (!isDrive) { const ch2 = await WS.call(c, { op: 'checks' }); ck('checks finds a syncing service\'s conflicted copy, with the file it is a copy of', (ch2.copies || []).some(x => x.copy === 'bodies/' + mb + ' 2.json' && x.path === 'bodies/' + fMira && x.base === '@current')); }
    const op2 = JSON.parse((await WS.openStory(c)).text);
    ck('a conflicted copy is never read as part of the story, and a story opens with every file\'s fingerprint', !Object.keys(op2.files).some(k => / 2\.json$/.test(k)) && !/COPY-ONLY/.test(JSON.stringify(op2.files)) && !!op2.fps && op2.fps['data.json'] === WS.fingerprint(op2.files['data.json']));
    const rcp = await WS.call(c, { op: 'readCopy', copy: 'bodies/' + mb + ' 2.json' }), dcp = await WS.call(c, { op: 'dropCopy', copy: 'bodies/' + mb + ' 2.json' }), bcp = await WS.call(c, { op: 'readCopy', copy: '../data.json' });
    await WS.call(c, { op: 'dropCopy', copy: 'entries/' + mb + ' 2.json' });
    ck('a copy can be read, and taken away once merged (kept with the file\'s versions first); nothing else can', rcp.ok && /other computer/.test(rcp.text || '') && dcp.ok && !(await exists(root, R(c), 'bodies', mb + ' 2.json')) && !bcp.ok);
    const en = await WS.call(c, { op: 'end', lock: lk, card: { title: 'Pieces renamed', chapters: 1 } });
    ck('end answers the time', en.ok && /^\d\d:\d\d:\d\d$/.test(en.time));
    const nx = await WS.call(c, { op: 'begin', paths: [], bases: {}, writer: 'Sam' });
    await putAt([R(c), '.saving'], JSON.stringify({ token: 'old', by: 'Gone', until: Date.now() - 1000 }));
    const st5 = await WS.call(c, { op: 'begin', paths: [], bases: {}, writer: 'Sam' });
    ck('when a save ends the next gets its turn, and a turn that lapsed is taken over', nx.ok && !!nx.lock && st5.ok && !!st5.lock && st5.lock !== 'old');
    await WS.call(c, { op: 'end', lock: st5.lock });
    const pa = await WS.call(c, { op: 'presence', me: { id: 'winA1234', name: 'Sam', editing: ['episode:m1'], open: 'char:Mira', saved: null } });
    const pb = await WS.call(c, { op: 'presence', me: { id: 'winB5678', name: 'Priya', editing: [], saved: '2026-11-26T10:00:00Z' } });
    ck('presence: each window writes its own small file in .presence/, and gets everyone\'s', pa.ok && pb.ok && (pb.people || []).map(p => p.name).sort().join() === 'Priya,Sam' && (pb.people || []).some(p => p.name === 'Sam' && p.editing[0] === 'episode:m1' && p.open === 'char:Mira') && typeof pb.now === 'number' && await exists(root, R(c), '.presence', 'winA1234.json'));
    const pl = await WS.call(c, { op: 'leave', me: { id: 'winA1234' } }), pbad = await WS.call(c, { op: 'presence', me: { id: '../x', name: 'Bad' } });
    ck('presence: leaving takes the window\'s file away; a bad id writes nothing', pl.ok && !(await exists(root, R(c), '.presence', 'winA1234.json')) && pbad.ok && (pbad.people || []).length === 1);
    const sg0 = await WS.call(c, { op: 'suggestions' });
    const sgStory = { version: 4, meta: { title: 'Salt Plan' }, moments: [], entities: [], places: [], weapons: [], keys: [], wkeys: [] };
    await putAt(['agent-suggestions', R(c), 'salt-plan', 'data.json'], JSON.stringify(sgStory));
    await putAt(['agent-suggestions', R(c), 'salt-plan', 'about.json'], JSON.stringify({ summary: 'Added a cellar.' }));
    await putAt(['agent-suggestions', R(c), 'salt-plan', 'bodies', 'char--Elda.json'], JSON.stringify({ key: 'char:Elda', text: {} }));
    await putAt(['agent-suggestions', 'someone-else', 'decoy', 'data.json'], JSON.stringify(Object.assign({}, sgStory, { meta: { title: 'Decoy' } })));
    await putAt(['agent-suggestions', 'loose', 'data.json'], JSON.stringify(Object.assign({}, sgStory, { meta: { title: 'Loose' } })));
    const sg1 = await WS.call(c, { op: 'suggestions' }), sg2 = await WS.call(c, { op: 'suggestion', name: 'salt-plan' }), sg3 = await WS.call(c, { op: 'suggestion', name: '../x' }), sg4 = await WS.call(c, { op: 'suggestion', name: 'decoy' });
    ck('agent suggestions are kept per story: another story\'s sets, and sets in no story\'s folder, are never listed or read', sg1.folder === R(c) && !sg1.sets.some(x => x.title === 'Decoy' || x.title === 'Loose') && sg4.ok === false);
    ck('agent suggestions: listed from agent-suggestions/ beside the stories, read with their files; nothing outside it', sg0.ok && sg0.sets.length === 0 && sg1.ok && sg1.sets.length === 1 && sg1.sets[0].name === 'salt-plan' && sg1.sets[0].title === 'Salt Plan' && sg1.sets[0].about === 'Added a cellar.' && typeof sg1.sets[0].at === 'number' && sg2.ok && Object.keys(sg2.files).sort().join() === 'about.json,bodies/char--Elda.json,data.json' && sg3.ok === false);
    ck('agent-suggestions/ is never listed as a story', !(await WS.list()).some(x => x.title === 'Salt Plan' || /agent-suggestions/.test(x.folder || '')));
  }
  // a story in the layout before this one (details/) still opens whole, and its first save converts it, keeping it whole as it was
  {
    const put = async (dir, name, v) => { const fh = await dir.getFileHandle(name, { create: true }), w = await fh.createWritable(); await w.write(typeof v === 'string' ? v : JSON.stringify(v)); await w.close(); };
    const od = await root.getDirectoryHandle('older-layout', { create: true }), odd = await od.getDirectoryHandle('details', { create: true });
    const ix2 = { version: 4, meta: { title: 'Older layout', layout: 2 }, groups: [], places: [], entities: [], weapons: [], moments: [{ id: 'm1', title: 'One' }], keys: [], wkeys: [], filters: [] };
    await put(od, 'data.json', ix2); await put(odd, 'episode--m1.json', { key: 'episode:m1', entry: { text: {}, notes: [], images: [], scenes: { plot: [{ id: 's1', title: 'Old', text: 'Old words' }] }, appears: [] } });
    const ref2 = R(c) === c ? 'older-layout' : c.split('/')[0] + '/older-layout', op2 = await WS.openStory(ref2), w2 = op2 && whole(op2.text);
    ck('a story in the layout before this one (details/) opens whole, and the page knows it must be converted', !!w2 && w2.meta.layout === 2 && w2.details['episode:m1'].scenes.plot[0].text === 'Old words');
    for (const nm of ['Récit dété', 'Re\u0301cit', 'रामायण (old) — the owner\'s']) {   // accented folder names (composed and decomposed, as macOS writes them) open, as in the Mac app; and any name the shared rule allows
      const ad = await root.getDirectoryHandle(nm, { create: true }), add = await ad.getDirectoryHandle('details', { create: true });
      await put(ad, 'data.json', Object.assign({}, ix2, { meta: { title: 'Accented ' + nm, layout: 2 } })); await put(add, 'episode--m1.json', { key: 'episode:m1', entry: { text: {}, notes: [], images: [], scenes: { plot: [{ id: 's1', title: 'Old', text: 'Old words' }] }, appears: [] } });
    }
    const pre = R(c) === c ? '' : c.split('/')[0] + '/', lsA = await WS.list(), oa = await WS.openStory(pre + 'Récit dété'), ob = await WS.openStory(pre + 'Re\u0301cit');
    ck('story folders with accented names are listed and open, as in the Mac app; a slash never passes', lsA.some(s => s.folder === pre + 'Récit dété') && lsA.some(s => s.folder === pre + 'Re\u0301cit') && !!oa && !!ob && (await WS.act({ type: 'delete', folder: 'a/b' })).error === 'No such story.');
    ck('story folder names follow the shared rule: Devanagari, apostrophes, brackets and dashes are listed and open', lsA.some(s => s.folder === pre + 'रामायण (old) — the owner\'s') && !!(await WS.openStory(pre + 'रामायण (old) — the owner\'s')));
    for (const nm of ['Récit dété', 'Re\u0301cit', 'रामायण (old) — the owner\'s']) await root.removeEntry(nm, { recursive: true, permanent: true });
    delete w2.meta.layout; const cv = await saveVia(ref2, await S4(ref2, JSON.stringify(w2), { fresh: true, migrate: true }));
    const bko = (await entries(root, 'older-layout', 'backups')).find(n => /before-split/.test(n));
    ck('its first save converts it: details/ is gone, bodies/ is written, and the story as it was is kept whole (before-split)', cv.ok && !(await exists(root, 'older-layout', 'details', 'episode--m1.json')) && (await exists(root, 'older-layout', 'bodies', 'episode--m1.json')) && JSON.parse(await text(root, 'older-layout', 'data.json')).meta.layout === 4 && !!bko && JSON.parse(await text(root, 'older-layout', 'backups', bko)).details['episode:m1'].scenes.plot[0].text === 'Old words');
    await WS.act({ type: 'delete', folder: ref2 }, demo);
  }

  // pictures
  const im = await WS.addImage(a, 'png', png);
  ck('a picture is saved in the story\'s images folder', im.ok && /^img-\d+-[0-9a-f]{4}\.png$/.test(im.name) && (await (await (await (await root.getDirectoryHandle(R(a))).getDirectoryHandle('images')).getFileHandle(im.name)).getFile()).size === Buffer.from(png, 'base64').length);
  ck('a picture of another kind is refused', !(await WS.addImage(a, 'exe', png)).ok && !(await WS.addImage(a, 'png', '***not base64***')).ok);

  // rename, duplicate, delete
  ck('renaming changes the title and keeps the earlier one (a whole backup in an older layout, the title\'s earlier version in pieces)', (await WS.rename(a, '  Salt  ')) && JSON.parse(await text(root, R(a), 'data.json')).meta.title === 'Salt' && ((await entries(root, R(a), 'backups')).some(n => /before-rename/.test(n)) || (await WS.versions(a, ['data.json'])).length > 0));
  ck('an empty name is refused', (await WS.rename(a, '   ')) === false);
  const dup = await WS.duplicate(a), dd = JSON.parse(await text(root, R(dup), 'data.json'));
  ck('a copy has its own folder, a "copy" title, no identity, and the pictures', dup === 'r1/salt-copy' && dd.meta.title === 'Salt copy' && dd.meta.id === '' && await exists(root, R(dup), 'images', im.name));
  ck('the original is untouched by copying', JSON.parse(await text(root, R(a), 'data.json')).meta.title === 'Salt');
  const del = await WS.act({ type: 'delete', folder: dup });
  ck('delete moves the story into "Deleted stories", pictures and all', del.ok && !(await exists(root, R(dup), 'data.json')) && await exists(root, WS.TRASH, R(dup), 'data.json') && await exists(root, WS.TRASH, R(dup), 'images', im.name));
  ck('a deleted story is no longer listed', !(await WS.list()).some(s => s.folder === dup));
  const dup2 = await WS.duplicate(a); await WS.act({ type: 'delete', folder: dup2 });
  ck('a second deletion with the same name does not overwrite the first', await exists(root, WS.TRASH, R(dup), 'data.json') && await exists(root, WS.TRASH, R(dup) + ' 2', 'data.json'));
  ck('a bad folder name is refused', (await WS.act({ type: 'delete', folder: '../x' })).error === 'No such story.' && (await WS.act({ type: 'rename', folder: WS.TRASH, title: 'x' })).error === 'No such story.');
  ck('the stories screen messages work (new with and without examples)', (await WS.act({ type: 'new', title: 'Via screen', demo: true }, demo)).open === 'r1/via-screen' && JSON.parse(await text(root, 'via-screen', 'data.json')).entities.length === demo.entities.length);
  {   // fixes of the 2026-12-09 web-java review, ported to the web store: #3 every first save into pieces keeps the story whole first; #1 a "fresh" save on a story
      // split since is refused with every file to merge; #5 renaming, copying and deleting wait for a save in progress
    const nf = (await WS.act({ type: 'new', title: 'Review fresh', demo: false }, demo)).open, nt = (await WS.openStory(nf)).text;
    skew += 61000; const s1 = await saveVia(nf, await S4(nf, nt, { fresh: true }));
    const bk = (await entries(root, R(nf), 'backups').catch(() => [])).filter(n => /-before-split\.json$/.test(n));
    ck('#3 (2026-12-09) the first save of a new story into pieces keeps it whole first (before-split), though it had no texts', s1.ok && bk.length === 1 && JSON.parse(await text(root, R(nf), 'backups', bk[0])).meta.title === 'Review fresh');
    const late = JSON.parse(nt); late.meta.title = 'Late window';
    skew += 61000; const s2 = await saveVia(nf, await S4(nf, JSON.stringify(late), { fresh: true }));
    ck('#1 (2026-12-09) the older one-request save marked fresh, on a story split since, is refused with every file to merge (its pieces stay)', s2.ok === false && s2.conflicts && 'data.json' in s2.conflicts && 'index/cast.json' in s2.conflicts && JSON.parse(await text(root, R(nf), 'index', 'cast.json')) && JSON.parse(await text(root, R(nf), 'data.json')).meta.title === 'Review fresh');
    const b1 = await WS.call(nf, { op: 'begin', paths: [], bases: {}, fresh: true, writer: 'Late' });
    ck('#1 (2026-12-09) a save marked fresh on a story split since is refused at begin with every file to merge, and the pieces stay', b1.ok === false && b1.conflicts && 'index/cast.json' in b1.conflicts && await exists(root, R(nf), 'index', 'cast.json'));
    const busy = await WS.call(nf, { op: 'begin', paths: [], bases: {}, writer: 'Priya' });
    const rn = await WS.act({ type: 'rename', folder: nf, title: 'Renamed while saving' }), dp = await WS.act({ type: 'duplicate', folder: nf }), dl = await WS.act({ type: 'delete', folder: nf });
    ck('#5 (2026-12-09) rename, copy and delete wait while someone is saving, and say who', busy.ok && [rn, dp, dl].every(r => /Priya is saving/.test(r.error || '')) && JSON.parse(await text(root, R(nf), 'data.json')).meta.title === 'Review fresh' && !(await WS.list()).some(s => /review-fresh-copy/.test(s.folder)) && await exists(root, R(nf), 'data.json'));
    await WS.call(nf, { op: 'end', lock: busy.lock });
    const rn2 = await WS.act({ type: 'rename', folder: nf, title: 'Renamed after' });
    ck('#5 (2026-12-09) once the save is over, rename goes ahead and leaves no turn behind', rn2.ok && JSON.parse(await text(root, R(nf), 'data.json')).meta.title === 'Renamed after' && !(await exists(root, R(nf), '.saving')));
    {   // fixes of the 2026-12-09 mac/web review (Low) in the web store
      // 38: "Agent suggestions" as a title never takes the suggestions folder
      const ag = (await WS.act({ type: 'new', title: 'Agent suggestions', demo: false }, demo)).open;
      ck('#38 (2026-12-09) a story titled "Agent suggestions" gets a folder of its own, not the suggestions folder', !!ag && R(ag) !== 'agent-suggestions');
      // 39: the stories screen's time is the last save's, though a save of a story in pieces does not write data.json
      const c0 = (await WS.list()).find(s => s.folder === nf).modified;
      cardKnown0: { const cd = await root.getDirectoryHandle(R(nf)), fh = await cd.getFileHandle('card.json'), o = JSON.parse(await (await fh.getFile()).text()); o.saved = 1; const w = await fh.createWritable(); await w.write(JSON.stringify(o)); await w.close(); }
      skew += 120000; const sb = await WS.call(nf, { op: 'begin', paths: [], bases: {}, writer: 'A' }); await WS.call(nf, { op: 'end', lock: sb.lock, card: { title: 'Renamed after', chapters: 0 } });
      const c1 = (await WS.list()).find(s => s.folder === nf).modified;
      ck('#39 (2026-12-09) the stories screen shows the last save\'s time, kept on the card', c1 > c0 && c1 >= Date.now() - 1000);
      // 40: a set of suggestions over 60 MB is refused, never cut short
      if (!root._drive) {
        const sg = await (await (await root.getDirectoryHandle('agent-suggestions', { create: true })).getDirectoryHandle(R(nf), { create: true })).getDirectoryHandle('huge', { create: true });
        const put = async (d, n, s) => { const fh = await d.getFileHandle(n, { create: true }), w = await fh.createWritable(); await w.write(s); await w.close(); };
        await put(sg, 'data.json', JSON.stringify({ version: 4, meta: { title: 'Huge' } })); const bd = await sg.getDirectoryHandle('bodies', { create: true });
        for (let i = 0; i < 7; i++) await put(bd, 'x' + i + '.json', '{"a":"' + 'é'.repeat(4500000) + '"}');
        const hs = await WS.call(nf, { op: 'suggestion', name: 'huge' });
        ck('#40 (2026-12-09) a set of suggestions over 60 MB (counted in bytes) is refused with a message, never cut short', hs.ok === false && /60 MB/.test(hs.error || ''));
      }
      // 22: a fresh save on a split story whose data.json is gone for a moment
      const hf = (await WS.act({ type: 'new', title: 'Half there', demo: false }, demo)).open; skew += 61000; await saveVia(hf, await S4(hf, (await WS.openStory(hf)).text, { fresh: true }));
      await (await root.getDirectoryHandle(R(hf))).removeEntry('data.json', { permanent: true });
      const hb = await WS.call(hf, { op: 'begin', paths: [], bases: {}, fresh: true, writer: 'Late' }); if (hb.lock) await WS.call(hf, { op: 'end', lock: hb.lock });
      ck('#22 (2026-12-09) a fresh save on a split story whose data.json is gone for a moment is refused, and its pieces stay', hb.ok === false && await exists(root, R(hf), 'index', 'cast.json') && await exists(root, R(hf), 'index', 'chapters.json'));   // (refused: with every file to merge, or as no story while data.json is gone; never cleared)
    }
    if (!root._drive) {   // #11 (mac/web review): on a folder on the device, Delete copies the story and then removes it: the save turn is held all the while, and the copy has no lock of its own
      const victim = (await WS.act({ type: 'new', title: 'Delete while held', demo: true }, demo)).open;
      const tr = await root.getDirectoryHandle(WS.TRASH, { create: true }), g0 = tr.getDirectoryHandle; let heldDuringCopy = null;
      tr.getDirectoryHandle = async (n, o) => { if (o && o.create && heldDuringCopy === null) heldDuringCopy = await exists(root, R(victim), '.saving'); return g0(n, o); };
      const dv = await WS.act({ type: 'delete', folder: victim }); tr.getDirectoryHandle = g0;
      ck('#11 (2026-12-09) Delete holds the story\'s save turn while it copies the story into "Deleted stories", and the copy carries no lock', dv.ok && heldDuringCopy === true && !(await exists(root, WS.TRASH, R(victim), '.saving')) && !(await exists(root, R(victim), 'data.json')));
      {   // #12 (mac/web review): one file that fails while the visit's folder backup is copied: the half copy is taken away and the save still begins
        const sd = await root.getDirectoryHandle(R(nf)), cast = await (await sd.getDirectoryHandle('index')).getFileHandle('cast.json'), g1 = cast.getFile;
        const before = (await entries(root, R(nf), 'backups')).filter(n => !/\.json$/.test(n)).length;
        cast.getFile = async () => { throw Object.assign(new Error('Google Drive answered 503.'), { name: 'DriveError' }); };
        const st = await WS.pieceStampOf(nf, 'data.json'), bb = await WS.call(nf, { op: 'begin', paths: ['data.json'], bases: { 'data.json': st }, backup: true, writer: 'A' });
        cast.getFile = g1; if (bb.lock) await WS.call(nf, { op: 'end', lock: bb.lock });
        const after = (await entries(root, R(nf), 'backups')).filter(n => !/\.json$/.test(n)).length;
        ck('#12 (2026-12-09) a folder backup that fails part way is taken away, and the save still begins (without a backup)', bb.ok === true && bb.backedUp === false && after === before);
      }
      {   // #13 (mac/web review): a damaged text kept as an earlier version does not empty History
        const sd = await root.getDirectoryHandle(R(nf)), bo = await sd.getDirectoryHandle('bodies', { create: true }), fh = await bo.getFileHandle('x.json', { create: true }), w = await fh.createWritable();
        await w.write(new Uint8Array([0x7b, 0xff, 0xfe, 0x7d])); await w.close();
        const b2 = await WS.call(nf, { op: 'begin', paths: ['bodies/x.json'], bases: { 'bodies/x.json': await WS.pieceStampOf(nf, 'bodies/x.json') }, writer: 'A' });
        await WS.call(nf, { op: 'write', lock: b2.lock, path: 'bodies/x.json', text: JSON.stringify({ key: 'c:1', text: { a: 'hello' } }) }); await WS.call(nf, { op: 'end', lock: b2.lock });
        const hv = await WS.versions(nf, ['bodies/x.json', 'data.json']).catch(() => null);
        ck('#13 (2026-12-09) History still lists everything when one kept version is not readable text (that one too, without its details)', Array.isArray(hv) && hv.some(v => v.path === 'bodies/x.json') && hv.some(v => v.path === 'data.json'));
      }
    }
  }
  return { a, b, im };
}

(async () => {
  require(path.join(ROOT, 'src/webstore.js')); require(path.join(ROOT, 'src/webdrive.js')); const WS = globalThis.WS, WD = globalThis.WSDrive;
  const demo = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/demo-story.json'), 'utf8'));
  const checks = {}, ck = (n, c) => { checks[n] = !!c; };

  // 1. a folder on the computer
  const root = dirH('Stories');
  await core(WS, root, ck, demo);
  {   // fixes of the 2026-12-01 review (findings 10–37) in the web store: renaming, unreadable files, version names, sizes, History order, an unreadable lock
    const fr = dirH('Fixes'); await WS.init({ handle: fr });
    const ref = await WS.create('Fix checks', null), sd = await fr.getDirectoryHandle(R(ref));
    const putRaw = async (dir, parts, bytes) => { let d = dir; for (const x of parts.slice(0, -1)) d = await d.getDirectoryHandle(x, { create: true }); const w = await (await d.getFileHandle(parts[parts.length - 1], { create: true })).createWritable(); await w.write(bytes); await w.close(); };
    const saveData = async title => { const cur = await WS.call(ref, { op: 'read', path: 'data.json' }), o = JSON.parse(cur.text); o.meta = Object.assign({}, o.meta, { title }); o._parent = cur.fp;
      const b = await WS.call(ref, { op: 'begin', paths: ['data.json'], bases: { 'data.json': cur.stamp }, writer: 'A' }); await WS.call(ref, { op: 'write', path: 'data.json', text: JSON.stringify(o), base: cur.stamp, parent: cur.fp, lock: b.lock }); await WS.call(ref, { op: 'end', lock: b.lock }); };
    // 12. renaming a story records its new data.json as built on the old one: no lost save afterwards
    await saveData('Fix checks one'); await saveData('Fix checks two');
    await WS.rename(ref, 'Fix checks renamed');
    const lostAfter = (await WS.call(ref, { op: 'checks' })).lost || [];
    ck('renaming a story leaves no lost save behind (the new data.json is built on the old one)', lostAfter.length === 0);
    // 26. versions are named in UTC
    const vn = (await entries(sd, 'versions', 'data')).filter(n => /^\d{8}-\d{6}/.test(n)).sort().pop() || '', nowU = new Date(), p2 = n => String(n).padStart(2, '0');
    const utcNow = nowU.getUTCFullYear() + p2(nowU.getUTCMonth() + 1) + p2(nowU.getUTCDate()) + '-' + p2(nowU.getUTCHours());
    ck('versions are named by the time in UTC (writers in other time zones share them)', vn.slice(0, 11) === utcNow);
    // 30. sizes are counted in bytes: a text of 4,000,001 Devanagari letters (12 MB of UTF-8) is too large for one file
    const big = JSON.stringify({ key: 'char:Big', text: { premise: 'क'.repeat(4000001) } });
    const bb = await WS.call(ref, { op: 'begin', paths: [], bases: {}, writer: 'A' });
    const wb = await WS.call(ref, { op: 'write', path: 'bodies/char--Big.json', text: big, lock: bb.lock });
    ck('a file over 12 MB in UTF-8 (though fewer characters) is refused, as the Mac app counts it', wb.ok === false);
    // 14. a file that is not UTF-8 text is refused as unreadable (never read as garbled text); writing over it keeps its exact bytes
    await putRaw(sd, ['bodies', 'char--Bad.json'], new Uint8Array([0x7b, 0xff, 0xfe, 0x7d]));
    const rbad = await WS.call(ref, { op: 'read', path: 'bodies/char--Bad.json' });
    ck('a file that is not UTF-8 text is refused as unreadable, never read as garbled text', rbad.ok === false && /not readable text/.test(rbad.error || ''));
    const st = (await WS.call(ref, { op: 'stamps', paths: ['bodies/char--Bad.json'] })).stamps['bodies/char--Bad.json'];
    const wbad = await WS.call(ref, { op: 'write', path: 'bodies/char--Bad.json', text: JSON.stringify({ key: 'char:Bad', text: {} }), base: st, parent: null, lock: bb.lock });
    const kept = await entries(sd, 'versions', 'bodies', 'char--Bad').catch(() => []);
    let rawKept = false; for (const n of kept) { const f = await (await (await (await (await sd.getDirectoryHandle('versions')).getDirectoryHandle('bodies')).getDirectoryHandle('char--Bad')).getFileHandle(n)).getFile(); const u = new Uint8Array(await f.arrayBuffer()); if (u.length === 4 && u[1] === 0xff) rawKept = true; }
    ck('writing over such a file keeps its exact bytes among its versions', wbad.ok === true && rawKept);
    await WS.call(ref, { op: 'end', lock: bb.lock });
    // 36. History: newest first by time, then name; a version with no time lists last (as the Mac app and the local server list it)
    await putRaw(sd, ['versions', 'bodies', 'char--Hist', '20260101-000000.json'], JSON.stringify({ key: 'char:Hist' }));
    await putRaw(sd, ['versions', 'bodies', 'char--Hist', '20200101-000000.json'], JSON.stringify({ key: 'char:Hist', _at: '2020-01-01T00:00:00', _by: 'A' }));
    const hv = await WS.versions(ref, ['bodies/char--Hist.json']);
    ck('History lists a version with no time last, as the other versions do', hv.length === 2 && hv[0].at === '2020-01-01T00:00:00' && !hv[1].at);
    // 36. a lock file that cannot be read (being written this instant) is someone's turn for its 20 seconds, as the others see it
    await putRaw(sd, ['.saving'], 'not finished');
    const busy = await WS.call(ref, { op: 'begin', paths: [], bases: {}, writer: 'A' });
    ck('a lock file that cannot be read counts as someone saving (for its 20 seconds), never as free', !!busy.busy);
    await sd.removeEntry('.saving');
  }

  // several folders
  const f1 = dirH('Stories'), f2 = dirH('Stories'), f3 = dirH('Drafts');
  await WS.init({ handles: [f1, f2] });
  ck('two folders with the same name are told apart', WS.folders().map(f => f.name).join() === 'Stories,Stories (2)' && WS.state().perm === 'granted');
  const x1 = await WS.create('Tale', null), x2 = await WS.create('Tale', null, 'r2');
  ck('the same story name can live in two folders', x1 === 'r1/tale' && x2 === 'r2/tale' && await exists(f1, 'tale', 'data.json') && await exists(f2, 'tale', 'data.json'));
  const both = await WS.list();
  ck('the stories screen lists every folder together, each story knowing its folder', both.length === 2 && both.every(s => s.rootName.indexOf('Stories') === 0) && new Set(both.map(s => s.folder)).size === 2 && new Set(both.map(s => s.rootName)).size === 2);
  const o2 = await WS.openStory(x2); const e2 = whole(o2.text); e2.meta.title = 'Second'; const sv = await saveVia(x2, await S4(x2, JSON.stringify(e2)));
  ck('saving goes to the right folder', sv.ok && JSON.parse(await text(f2, 'tale', 'data.json')).meta.title === 'Second' && JSON.parse(await text(f1, 'tale', 'data.json')).meta.title === 'Tale');
  const d2 = await WS.duplicate(x2); await WS.act({ type: 'delete', folder: d2 });
  ck('a copy stays in its own folder, and Deleted stories is per folder', d2 === 'r2/second-copy' && await exists(f2, WS.TRASH, 'second-copy', 'data.json') && !(await exists(f1, WS.TRASH, 'second-copy', 'data.json')) && !(await exists(f2, 'second-copy', 'data.json')));
  ck('a new story can be put in a chosen folder', (await WS.act({ type: 'new', title: 'Chosen', demo: false, root: 'r2' })).open === 'r2/chosen' && await exists(f2, 'chosen', 'data.json') && !(await exists(f1, 'chosen', 'data.json')));
  globalThis.showDirectoryPicker = async () => f3;
  const added = await WS.addFolder();
  ck('a folder can be added', !added.existed && WS.folders().length === 3 && WS.folders()[2].name === 'Drafts');
  const again = await WS.addFolder();
  ck('adding the same folder again does not duplicate it', again.existed && WS.folders().length === 3);
  const before = JSON.stringify(await entries(f1));
  await WS.removeFolder('r1');
  const left = await WS.list();
  ck('removing a folder only forgets it: its stories are no longer listed, and nothing inside it changed', WS.folders().length === 2 && left.every(s => s.root !== 'r1') && JSON.stringify(await entries(f1)) === before && await exists(f1, 'tale', 'data.json'));
  ck('a story of a removed folder cannot be opened or saved', (await WS.openStory(x1)) === null && !(await saveVia(x1, await S4(x1, o2.text))).ok);
  delete globalThis.showDirectoryPicker;

  // the folder itself
  const one = dirH('One story'); await (await one.getFileHandle('data.json', { create: true }));
  await WS.init({ handle: one }); ck('a folder that is itself a story is noticed', await WS.looksLikeStory());
  const bad = dirH('Lost'); bad.getDirectoryHandle = async () => { throw err('NotAllowedError'); };
  await WS.init({ handle: bad }); const lost = await saveVia('r1/x', await S4('r1/x', JSON.stringify({ version: 4, meta: {}, places: [], moments: [], entities: [], weapons: [] })));
  ck('lost permission is explained in plain words', !lost.ok && /Reconnect/.test(lost.error));
  ck('slugs are plain', WS.slug('  ¡Hola, Mundo! ') === 'hola-mundo' && WS.slug('日本語') === 'story' && WS.slug('x'.repeat(100)).length <= 40);

  // the viewable application copy: made only when asked for
  const fetch0 = globalThis.fetch; globalThis.location = { href: 'https://x.test/choose-story' };
  globalThis.fetch = async u => u === 'story-page.html' ? { ok: true, text: async () => '<html><body>__SERVER__|__DATA__</body></html>' } : { ok: false };
  const vc = await WS.viewableCopy(JSON.stringify({ version: 4, meta: { title: 'A </script> title <!--<script> too\u2028' }, moments: [], places: [], entities: [], weapons: [] }));
  ck('a viewable copy is the page with the story inside and no server settings', /^<html><body>null\|\{/.test(vc) && vc.includes('A \\u003c/script> title') && !vc.includes('</script>'));
  ck('#9 (2026-12-09) a viewable copy escapes every "<" in the story ("<!--<script>" too) and line separators, as the website\'s own page does', vc.includes('\\u003c!--\\u003cscript>') && !/<!--|\u2028/.test(vc.slice(vc.indexOf('|'))) && JSON.parse(vc.slice(vc.indexOf('|') + 1, vc.lastIndexOf('</body>'))).meta.title.endsWith('\u2028'));
  ck('a viewable copy is not made from something that is not JSON', (await WS.viewableCopy('nope')) === null);
  globalThis.fetch = fetch0; delete globalThis.location;
  ck('without the page to build from there is simply no copy', (await WS.viewableCopy('{"a":1}')) === null);

  // 2. the same checks again on a fake Google Drive, plus what only Drive does
  globalThis.SCRIPTORIUM_CONFIG = { googleClientId: 'test-client', googleSignInScript: 'https://signin.test/gsi/client', googleDriveApi: 'https://www.googleapis.com/drive/v3', googleDriveUpload: 'https://www.googleapis.com/upload/drive/v3' };   // as the build writes them from settings.txt (one without a trailing slash, to check it is added)
  const fake = require('./fake-drive.js')(); WD.testFetch = fake.fetch; WD.retryMs = 0;
  fake.files.set('APP', { id: 'APP', name: 'Scriptorium', mimeType: 'application/vnd.google-apps.folder', parents: ['ROOT'], trashed: false, content: Buffer.alloc(0), modified: 1, created: 0 });
  WD.setToken('d1', 'tok1', 1e9);   // long-lived: the test moves the clock on by hours
  const droot = WD.dir({ email: fake.email, folderId: 'APP' }, 'd1');
  const ckD = (n, c) => ck('Google Drive: ' + n, c);
  const r = await core(WS, droot, ckD, demo);
  {   // #14 (mac/web review): a story in pieces on Drive opens and is renamed without downloading every text one by one
    const big = await WS.create('Big on Drive', null), files = { 'data.json': JSON.stringify({ version: 4, meta: { layout: 4, title: 'Big on Drive' } }), 'index/chapters.json': '{"moments":[]}' };
    for (let i = 0; i < 50; i++) { files['bodies/c--' + i + '.json'] = JSON.stringify({ key: 'c:' + i, text: { a: 'x'.repeat(200) } }); files['entries/c--' + i + '.json'] = JSON.stringify({ key: 'c:' + i }); }
    await saveVia(big, { files, removed: [], bases: {}, fresh: true });
    const dr2 = WD.dir({ email: fake.email, folderId: 'APP' }, 'd1'); await WS.init({ handle: dr2 });
    const ref2 = (await WS.list()).find(s => /big-on-drive$/.test(s.folder)).folder;
    let c0 = fake.calls.length; const op = JSON.parse((await WS.openStory(ref2)).text), opened = fake.calls.length - c0;
    c0 = fake.calls.length; const rn = await WS.act({ type: 'rename', folder: ref2, title: 'Big, renamed' }), renamed = fake.calls.length - c0;
    ckD('#14 (2026-12-09) a story of 102 files opens with far fewer requests than files (texts are not downloaded to stamp them), with every stamp and fingerprint', opened < 60 && Object.keys(op.stamps).length === 102 && Object.keys(op.fps).length === 102 && op.fps['bodies/c--3.json'] === WS.fingerprint(files['bodies/c--3.json']) && !Object.keys(op.files).some(p => p.startsWith('bodies/')));
    ckD('#14 (2026-12-09) renaming it does not read the whole story', rn.ok && renamed < 40);
    await WS.init({ handle: droot });
  }
  {   // two lock files of one name made at the same instant (Drive allows it): the earliest made wins, the other is taken away
    const sd = await droot.getDirectoryHandle('lock-test', { create: true }), fh = await sd.getFileHandle('.saving', { create: true }), w = await fh.createWritable(); await w.write('{"token":"mine"}'); await w.close();
    fake.files.set('early', { id: 'early', name: '.saving', mimeType: 'application/json', parents: [sd._id], trashed: false, content: Buffer.from('{"token":"theirs"}'), modified: Date.now(), created: 1 });
    const won = await sd._electOne('.saving'), left = [...fake.files.values()].filter(f => f.name === '.saving' && f.parents.includes(sd._id) && !f.trashed);
    ckD('two lock files made at the same instant: the earliest made wins, and the other is taken away', won === false && left.length === 1 && left[0].id === 'early' && (await sd._electOne('.saving')) === true);
  }
  {   // Drive file ids this page remembered go stale when someone else removes a file (or removes it and makes it again): Drive is asked again, never stuck until a reload
    const ref = await WS.create('Stale ids', null), sid = [...fake.files.values()].find(f => f.name === 'stale-ids' && !f.trashed).id;
    const put = (id, name, text) => fake.files.set(id, { id, name, mimeType: 'application/json', parents: [sid], trashed: false, content: Buffer.from(text), modified: Date.now(), created: Date.now() });
    put('lockB', '.saving', JSON.stringify({ token: 'b', by: 'B', until: Date.now() + 20000 }));   // B is saving while this page opens the story
    await WS.openStory(ref);
    const busy = await WS.call(ref, { op: 'begin', paths: [], bases: {}, writer: 'A' });
    fake.files.delete('lockB');   // B is done, and its lock file is gone for good
    const b2 = await WS.call(ref, { op: 'begin', paths: [], bases: {}, writer: 'A' });
    ckD('a lock file someone else took away after it was seen here: the next save takes its turn (no "cannot be found" until a reload)', !!busy.busy && b2.ok === true && !!b2.lock);
    if (b2.lock) await WS.call(ref, { op: 'end', lock: b2.lock });
    const rd0 = await WS.call(ref, { op: 'read', path: 'data.json' }), old = [...fake.files.values()].find(f => f.name === 'data.json' && f.parents.includes(sid) && !f.trashed);
    old.trashed = true; put('dataB', 'data.json', JSON.stringify({ version: 4, meta: { title: 'Made again by B', layout: 4 } }));   // B removes data.json and makes it again
    const rd1 = await WS.call(ref, { op: 'read', path: 'data.json' });
    ckD('a file someone else removed and made again is read from its new copy, not taken for missing', rd0.ok && rd1.ok && /Made again by B/.test(rd1.text || ''));
    const b3 = await WS.call(ref, { op: 'begin', paths: ['data.json'], bases: { 'data.json': rd1.stamp }, writer: 'A' });
    const t2 = JSON.stringify({ version: 4, meta: { title: 'Written by A', layout: 4 } });
    const w2 = await WS.call(ref, { op: 'write', path: 'data.json', text: t2, base: rd1.stamp, parent: rd1.fp, lock: b3.lock }); await WS.call(ref, { op: 'end', lock: b3.lock });
    ckD('a write after that goes to the new copy, never into the trash', w2.ok && fake.files.get('dataB').content.toString() === t2 && !/Written by A/.test(old.content.toString()));
    {   // removed by someone else, read here as missing, then made again by them: read from their new copy, and a write goes to it (never a second file of one name)
      const d0 = [...fake.files.values()].find(f => f.name === 'data.json' && f.parents.includes(sid) && !f.trashed);
      await WS.call(ref, { op: 'read', path: 'data.json' });
      fake.files.delete(d0.id);
      const gone = await WS.call(ref, { op: 'read', path: 'data.json' });
      put('dataC', 'data.json', JSON.stringify({ version: 4, meta: { title: 'Made again by B, once more', layout: 4 } }));
      const back = await WS.call(ref, { op: 'read', path: 'data.json' });
      const bb = await WS.call(ref, { op: 'begin', paths: ['data.json'], bases: { 'data.json': back.stamp }, writer: 'A' });
      const tA = JSON.stringify({ version: 4, meta: { title: 'Written by A again', layout: 4 } });
      const wc = await WS.call(ref, { op: 'write', path: 'data.json', text: tA, base: back.stamp, parent: back.fp, lock: bb.lock });
      if (bb.lock) await WS.call(ref, { op: 'end', lock: bb.lock });
      const live = [...fake.files.values()].filter(f => f.name === 'data.json' && f.parents.includes(sid) && !f.trashed);
      ckD('a file removed and then made again by someone else is read from their new copy, and written there (never two files of one name)', gone.ok && gone.text == null && /once more/.test(back.text || '') && wc.ok && live.length === 1 && live[0].id === 'dataC' && live[0].content.toString() === tA);
    }
    // one failed step while taking the turn lets go of this tab's turn too (with the browser's Web Locks, as in a real browser)
    const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator'), held = {}, queue = {};
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { locks: { request(name, opts, cb) {
      return new Promise(res => {
        const run = () => { held[name] = true; Promise.resolve(cb()).then(v => { held[name] = false; const nx = (queue[name] || []).shift(); if (nx) nx(); res(v); }); };
        if (!held[name]) run(); else { (queue[name] = queue[name] || []).push(run); if (opts.signal) opts.signal.addEventListener('abort', () => { queue[name] = queue[name].filter(f => f !== run); }); }
      });
    } } } });
    const realFetch = WD.testFetch; let failOnce = true;
    WD.testFetch = (url, init) => { if (failOnce && /uploadType=multipart/.test(String(url))) { failOnce = false; return Promise.reject(new TypeError('Failed to fetch')); } return realFetch(url, init); };
    failOnce = false; const story2 = await WS.create('Tab turn', null); await WS.openStory(story2);
    failOnce = true; const f1 = await WS.call(story2, { op: 'begin', paths: [], bases: {}, writer: 'A' }).catch(e => ({ thrown: e.message }));
    WD.testFetch = realFetch;
    const f2 = await WS.call(story2, { op: 'begin', paths: [], bases: {}, writer: 'A' });
    ckD('a turn that failed half way (Drive out of reach) does not block every later save in this tab', !(f1 && f1.ok) && f2.ok === true && !(f2.busy && f2.busy.by === 'another tab'));
    if (f2.lock) await WS.call(story2, { op: 'end', lock: f2.lock });
    // the turn lapses mid-save (someone else took it), or the sign-in runs out mid-save: this tab's turn goes too, so its next save can start
    const story3 = await WS.create('Turn lapses', null); await WS.openStory(story3);
    const sid3 = [...fake.files.values()].find(f => f.name === 'turn-lapses' && !f.trashed).id;
    const b4 = await WS.call(story3, { op: 'begin', paths: [], bases: {}, writer: 'A' });
    const lockF = [...fake.files.values()].find(f => f.name === '.saving' && f.parents.includes(sid3) && !f.trashed);
    lockF.content = Buffer.from(JSON.stringify({ token: 'someone-else', by: 'B', until: Date.now() + 20000 }));   // B took the turn after ours lapsed
    const w4 = await WS.call(story3, { op: 'write', path: 'index/cast.json', text: '{}', lock: b4.lock });
    fake.files.delete(lockF.id);   // B is done
    const b5 = await WS.call(story3, { op: 'begin', paths: [], bases: {}, writer: 'A' });
    ckD('a save whose turn lapsed (someone else took it) lets go of this tab’s turn: the next save can start', w4.lockLost === true && b5.ok === true);
    fake.token = 'expired';
    const w5 = await WS.call(story3, { op: 'write', path: 'index/cast.json', text: '{}', lock: b5.lock });
    fake.token = 'tok1';
    const b6 = await WS.call(story3, { op: 'begin', paths: [], bases: {}, writer: 'A' });
    ckD('a sign-in that runs out mid-save lets go of this tab’s turn: after signing in again it is never “another tab” (at most its own lock file, for its 20 seconds)', w5.reauth === true && !(b6.busy && b6.busy.by === 'another tab'));
    if (b6.lock) await WS.call(story3, { op: 'end', lock: b6.lock });
    // a step that fails after the lock file was written (the check for two lock files made at once): the file is taken away too, so the next save starts at once
    {
      const story4 = await WS.create('Lock file left', null); await WS.openStory(story4);
      const sid4 = [...fake.files.values()].find(f => f.name === 'lock-file-left' && !f.trashed).id, real2 = WD.testFetch; let once = true;
      WD.testFetch = (url, init) => { if (once && /files\?q=/.test(String(url)) && /\.saving/.test(decodeURIComponent(String(url)))) { once = false; return Promise.reject(new TypeError('Failed to fetch')); } return real2(url, init); };
      const f4 = await WS.call(story4, { op: 'begin', paths: [], bases: {}, writer: 'A' });
      WD.testFetch = real2;
      const left = [...fake.files.values()].filter(f => f.name === '.saving' && f.parents.includes(sid4) && !f.trashed);
      const g4 = await WS.call(story4, { op: 'begin', paths: [], bases: {}, writer: 'A' });
      ckD('a step that fails after the lock file was written takes that file away too: the next save starts at once (never waiting on itself)', !(f4 && f4.ok) && left.length === 0 && g4.ok === true);
      if (g4.lock) await WS.call(story4, { op: 'end', lock: g4.lock });
    }
    if (nav) Object.defineProperty(globalThis, 'navigator', nav); else delete globalThis.navigator;
    fake.files.delete(old.id);   // (B's trashed file: the check below counts what is in the trash)
  }
  {   // the hidden test storage only on this computer (a link to the website never switches it on); Google's sign-in ready only once loaded
    const loc = Object.getOwnPropertyDescriptor(globalThis, 'location'), ss = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
    Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: { getItem: () => 'browser-test', setItem() {}, removeItem() {} } });
    Object.defineProperty(globalThis, 'location', { configurable: true, value: { hostname: 'scriptorium.example.org' } });
    const onSite = WS.testMode();
    Object.defineProperty(globalThis, 'location', { configurable: true, value: { hostname: 'scriptorium.localhost' } });
    const here = WS.testMode();
    if (loc) Object.defineProperty(globalThis, 'location', loc); else delete globalThis.location;
    if (ss) Object.defineProperty(globalThis, 'sessionStorage', ss); else delete globalThis.sessionStorage;
    ck('the hidden test storage is switched on only on this computer, never on the website', onSite === 0 && here === 1);
    const hadG = globalThis.google; delete globalThis.google;
    const before = WS.driveReady(); globalThis.google = { accounts: { oauth2: {} } }; const after = WS.driveReady();
    if (hadG) globalThis.google = hadG; else delete globalThis.google;
    ckD('a press on "Add Google Drive…" knows whether Google’s sign-in is ready (not before its script loaded)', before === false && after === true);
  }
  const trashedStories = [...fake.files.values()].filter(f => f.trashed).length;
  ckD('a story deleted from Drive is moved, not destroyed', [...fake.files.values()].some(f => f.name === 'salt-copy' && !f.trashed && f.parents.some(p => fake.files.get(p) && fake.files.get(p).name === WS.TRASH)) && trashedStories === 0);
  // (backups beyond the newest 60: checked for every place in core(), with the whole-story backup a first save into pieces keeps)
  const imgFile = [...fake.files.values()].find(f => f.name === r.im.name);
  ckD('a picture arrives byte for byte', imgFile && Buffer.compare(imgFile.content, Buffer.from(png, 'base64')) === 0 && imgFile.mimeType === 'image/png');
  ckD('no automatic story.html copy is made, in Drive either', ![...fake.files.values()].some(f => f.name === 'story.html'));
  // a listing that lags behind what was just made
  fake.lagMs = 60000; const lagged = await WS.create('Lagging', null); const seen = await WS.list();
  ckD('a story made a moment ago is listed even if Google\'s listing has not caught up', seen.some(s => s.folder === lagged) && !!(await WS.openStory(lagged)));
  fake.lagMs = 0;
  // Google saying "slow down"
  fake.fail.push(429, 500); const slow = await WS.list();
  ckD('"slow down" and server hiccups are retried quietly', slow.length > 0 && fake.fail.length === 0);
  // the sign-in running out
  const o3 = await WS.openStory(lagged); fake.token = 'expired';
  const ex = await saveVia(lagged, await S4(lagged, o3.text));
  ckD('an expired sign-in is reported so the page can ask again', !ex.ok && ex.reauth === true && /Sign in again/.test(ex.error));
  fake.token = 'tok1'; const back = await saveVia(lagged, await S4(lagged, o3.text));
  ckD('saving works again once the sign-in is back', back.ok);
  WD.setToken('d1', 'tok1', -10);
  ckD('a sign-in past its time is not used', !WD.hasToken('d1') && (await saveVia(lagged, await S4(lagged, o3.text))).reauth === true);
  WD.setToken('d1', 'tok1', 1e9);
  // adding an account (Google's sign-in script stands in)
  let lastConf = null;
  globalThis.google = { accounts: { oauth2: { initTokenClient: o => { lastConf = o; return { requestAccessToken() { o.callback({ access_token: 'tok1', expires_in: '3600' }); } }; }, hasGrantedAllScopes: () => true } } };
  fake.files.delete('APP'); await WS.init({ handles: [] });
  ckD('Drive is offered only when a client id is set up', WS.driveAvailable() === true);
  const keep = globalThis.SCRIPTORIUM_CONFIG; globalThis.SCRIPTORIUM_CONFIG = Object.assign({}, keep, { googleDriveApi: '' });
  ckD('Drive is not offered when any of Google\'s addresses is missing from the settings', WS.driveAvailable() === false && WD.configured() === false);
  globalThis.SCRIPTORIUM_CONFIG = keep;
  const add1 = await WS.addDrive(), appFolders = [...fake.files.values()].filter(f => f.name === 'Scriptorium' && f.parents.includes('ROOT'));
  ckD('an account can be added: its "Scriptorium" folder is made and it appears among the folders', !add1.existed && WS.folders().length === 1 && WS.folders()[0].kind === 'drive' && WS.folders()[0].name === 'Google Drive (' + fake.email + ')' && WS.folders()[0].perm === 'granted' && appFolders.length === 1);
  ckD('Google is sent only real settings (nothing empty or undefined) and only the narrow permission', lastConf && Object.keys(lastConf).every(k => lastConf[k] !== undefined && lastConf[k] !== '' && lastConf[k] !== null) && lastConf.scope === 'https://www.googleapis.com/auth/drive.file' && lastConf.client_id === 'test-client' && !('hint' in lastConf));
  {   // signing in again with a different Google account is refused (its sign-in is never kept for this folder)
    const realEmail = fake.email; fake.email = 'someone.else@example.org';
    const wrong = await WD.signIn(add1.id, realEmail).then(() => 'ok', e => e && e.name);
    fake.email = realEmail;
    const right = await WD.signIn(add1.id, realEmail).then(() => 'ok', e => e && e.name);
    ckD('"Sign in again" with another Google account is refused; with the same account it works', wrong === 'WrongAccount' && right === 'ok');
  }
  {   // a request that makes a file is not repeated after a server hiccup (it may have been made already: two files of one name)
    const real3 = WD.testFetch; let posts = 0;
    WD.testFetch = (url, init) => { if (init && init.method === 'POST' && /uploadType=multipart/.test(String(url))) { posts++; if (posts === 1) return real3(url, init).then(() => new Response('{"error":{"message":"backend"}}', { status: 503 })); } return real3(url, init); };
    const madeRef = await WS.create('Hiccup', null).then(r => r, () => null);
    WD.testFetch = real3;
    const names = [...fake.files.values()].filter(f => !f.trashed && f.name === 'data.json' && fake.files.get(f.parents[0]) && fake.files.get(f.parents[0]).name === 'hiccup');
    ckD('a request that made a file is not sent again after a hiccup (never two files of one name)', posts === 1 && names.length <= 1);
  }
  const add2 = await WS.addDrive();
  ckD('adding the same account again reuses it and its folder', add2.existed && WS.folders().length === 1 && [...fake.files.values()].filter(f => f.name === 'Scriptorium' && f.parents.includes('ROOT')).length === 1);
  const made = await WS.act({ type: 'new', title: 'In the cloud', demo: true }, demo);
  ckD('a story made there is kept in that folder in Drive and listed', /\/in-the-cloud$/.test(made.open) && (await WS.list()).some(s => s.folder === made.open && s.chapters === demo.moments.length));
  await WS.removeFolder(add1.id);
  ckD('removing the account forgets it and its sign-in, and leaves the files in Drive alone', WS.folders().length === 0 && !WD.hasToken(add1.id) && [...fake.files.values()].some(f => f.name === 'in-the-cloud' && !f.trashed));
  console.log(JSON.stringify({ checks }));
})().catch(e => { console.log('CRASH ' + (e && e.stack || e)); process.exit(1); });
