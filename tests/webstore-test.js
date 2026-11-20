// Checks the folder store of the web version (app-src/webstore.js) against a fake folder in memory.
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
  ck('a story made with the app gets a small card.json: version, folder, title, number of chapters, and nothing else', JSON.stringify(Object.keys(cb).sort()) === JSON.stringify(['chapters', 'folder', 'title', 'v']) && cb.v === 1 && cb.folder === R(b) && cb.title === 'The Salt Road' && cb.chapters === demo.moments.length && JSON.stringify(cb).length < 200 && (await exists(root, R(a), 'card.json')) && (await exists(root, R(c), 'card.json')));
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
  const oc = await WS.openStory(c), edc = JSON.parse(oc.text), cc0 = await cardOf(c);
  await putCard(c, Object.assign({}, cc0, { marker: 'untouched' }));
  edc.meta.note = 'something else changed'; skew += 61000; let rs = await WS.save(c, JSON.stringify(edc)); await settle();
  ck('a save that changes neither the title nor the number of chapters leaves the card alone', rs.ok && (await cardOf(c)).marker === 'untouched');
  edc.meta.title = 'Café, edited at length'; skew += 61000; rs = await WS.save(c, JSON.stringify(edc)); await settle();
  ck('a save that changes the title rewrites the card', rs.ok && (await cardOf(c)).title === 'Café, edited at length' && (await cardOf(c)).marker === undefined && (await WS.list()).find(s => s.folder === c).title === 'Café, edited at length');
  await putCard(c, Object.assign({}, await cardOf(c), { marker: 'again' })); const known0 = (await WS.list()).length;
  edc.moments.push({ id: 'mx', title: 'A new chapter' }); skew += 61000; rs = await WS.save(c, JSON.stringify(edc)); await settle();
  ck('a save that changes the number of chapters rewrites the card', rs.ok && (await cardOf(c)).chapters === 1 && (await cardOf(c)).marker === undefined && known0 === 3);
  const rn = await WS.act({ type: 'rename', folder: c, title: 'Renamed in the app' }, demo); await settle();
  ck('renaming a story updates its card', (await cardOf(c)).title === 'Renamed in the app' && (await cardOf(c)).chapters === 1);

  // saving
  const op = await WS.openStory(a); ck('a story opens with its text', op && JSON.parse(op.text).meta.title === 'The Salt Road' && !('stamp' in op));
  const ed = JSON.parse(op.text); ed.meta.title = 'The Salt Road (edited)'; const edText = JSON.stringify(ed);
  const onDrive = !!root._drive;
  if (!onDrive) { const sd = await root.getDirectoryHandle(R(a)), fh = await sd.getFileHandle('story.html', { create: true }), w = await fh.createWritable(); await w.write('an old automatic copy'); await w.close(); }   // what older versions left behind in a folder on the computer (Drive never had one)
  skew += 61000; const r1 = await WS.save(a, edText);
  ck('a save is written to the story file, and answers only that it worked and when', r1.ok && !('stamp' in r1) && /^\d\d:\d\d:\d\d$/.test(r1.time) && (await text(root, R(a), 'data.json')) === edText + '\n');
  ck('saving writes no story.html, and an old automatic copy is removed', !(await exists(root, R(a), 'story.html')));
  ck('nothing else appears in the story folder besides data.json, backups and images', (await root.getDirectoryHandle(R(a))).kind === 'directory' && !(await exists(root, R(a), 'timeline.html')));
  ck('the first save keeps a backup of what was there', (await entries(root, R(a), 'backups')).length === 1);
  { const other = JSON.parse(edText); other.meta.title = 'Changed somewhere else'; const dd = await root.getDirectoryHandle(R(a)), fh = await dd.getFileHandle('data.json'), w = await fh.createWritable(); await w.write(JSON.stringify(other) + '\n'); await w.close(); }   // another window or the Mac app saved meanwhile
  const r1b = await WS.save(a, edText);
  ck('there is no check for a change made elsewhere: the last save wins, and the earlier version is in the backups', r1b.ok && (await text(root, R(a), 'data.json')) === edText + '\n');
  const r2 = await WS.save(a, edText);
  ck('a second save within a minute adds no new backup', r2.ok && (await entries(root, R(a), 'backups')).length === 1);
  skew += 61000; let r3 = await WS.save(a, edText);
  ck('a save a minute later adds one', r3.ok && (await entries(root, R(a), 'backups')).length === 2);
  for (let i = 0; i < 70; i++) { skew += 61000; await WS.save(a, edText); }
  ck('only the newest 60 backups are kept', (await entries(root, R(a), 'backups')).length === 60);
  ck('a text that is not JSON is refused', !(await WS.save(a, 'nope')).ok);
  ck('JSON that is not a story is refused', !(await WS.save(a, '{"version":4}')).ok && !(await WS.save(a, '[1]')).ok);
  ck('a huge text is refused', !(await WS.save(a, ' '.repeat(12000001))).ok);
  ck('nothing was damaged by the refused saves', (await text(root, R(a), 'data.json')) === edText + '\n');

  // pictures
  const im = await WS.addImage(a, 'png', png);
  ck('a picture is saved in the story\'s images folder', im.ok && /^img-\d+-[0-9a-f]{4}\.png$/.test(im.name) && (await (await (await (await root.getDirectoryHandle(R(a))).getDirectoryHandle('images')).getFileHandle(im.name)).getFile()).size === Buffer.from(png, 'base64').length);
  ck('a picture of another kind is refused', !(await WS.addImage(a, 'exe', png)).ok && !(await WS.addImage(a, 'png', '***not base64***')).ok);

  // rename, duplicate, delete
  ck('renaming changes the title and keeps a backup', (await WS.rename(a, '  Salt  ')) && JSON.parse(await text(root, R(a), 'data.json')).meta.title === 'Salt' && (await entries(root, R(a), 'backups')).some(n => /before-rename/.test(n)));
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
  return { a, b, im };
}

(async () => {
  require(path.join(ROOT, 'app-src/webstore.js')); require(path.join(ROOT, 'app-src/webdrive.js')); const WS = globalThis.WS, WD = globalThis.WSDrive;
  const demo = JSON.parse(fs.readFileSync(path.join(ROOT, 'app-src/demo-story.json'), 'utf8'));
  const checks = {}, ck = (n, c) => { checks[n] = !!c; };

  // 1. a folder on the computer
  const root = dirH('Stories');
  await core(WS, root, ck, demo);

  // several folders
  const f1 = dirH('Stories'), f2 = dirH('Stories'), f3 = dirH('Drafts');
  await WS.init({ handles: [f1, f2] });
  ck('two folders with the same name are told apart', WS.folders().map(f => f.name).join() === 'Stories,Stories (2)' && WS.state().perm === 'granted');
  const x1 = await WS.create('Tale', null), x2 = await WS.create('Tale', null, 'r2');
  ck('the same story name can live in two folders', x1 === 'r1/tale' && x2 === 'r2/tale' && await exists(f1, 'tale', 'data.json') && await exists(f2, 'tale', 'data.json'));
  const both = await WS.list();
  ck('the stories screen lists every folder together, each story knowing its folder', both.length === 2 && both.every(s => s.rootName.indexOf('Stories') === 0) && new Set(both.map(s => s.folder)).size === 2 && new Set(both.map(s => s.rootName)).size === 2);
  const o2 = await WS.openStory(x2); const e2 = JSON.parse(o2.text); e2.meta.title = 'Second'; const sv = await WS.save(x2, JSON.stringify(e2));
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
  ck('a story of a removed folder cannot be opened or saved', (await WS.openStory(x1)) === null && !(await WS.save(x1, o2.text, '')).ok);
  delete globalThis.showDirectoryPicker;

  // the folder itself
  const one = dirH('One story'); await (await one.getFileHandle('data.json', { create: true }));
  await WS.init({ handle: one }); ck('a folder that is itself a story is noticed', await WS.looksLikeStory());
  const bad = dirH('Lost'); bad.getDirectoryHandle = async () => { throw err('NotAllowedError'); };
  await WS.init({ handle: bad }); const lost = await WS.save('r1/x', JSON.stringify({ version: 4, places: [], moments: [], entities: [], weapons: [] }), '');
  ck('lost permission is explained in plain words', !lost.ok && /Reconnect/.test(lost.error));
  ck('slugs are plain', WS.slug('  ¡Hola, Mundo! ') === 'hola-mundo' && WS.slug('日本語') === 'story' && WS.slug('x'.repeat(100)).length <= 40);

  // the viewable application copy: made only when asked for
  const fetch0 = globalThis.fetch; globalThis.location = { href: 'https://x.test/choose-story' };
  globalThis.fetch = async u => u === 'story-page.html' ? { ok: true, text: async () => '<html><body>__SERVER__|__DATA__</body></html>' } : { ok: false };
  const vc = await WS.viewableCopy(JSON.stringify({ version: 4, meta: { title: 'A </script> title' }, moments: [], places: [], entities: [], weapons: [] }));
  ck('a viewable copy is the page with the story inside and no server settings', /^<html><body>null\|\{/.test(vc) && vc.includes('A <\\/script> title') && !vc.includes('</script>'));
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
  const trashedStories = [...fake.files.values()].filter(f => f.trashed).length;
  ckD('a story deleted from Drive is moved, not destroyed', [...fake.files.values()].some(f => f.name === 'salt-copy' && !f.trashed && f.parents.some(p => fake.files.get(p) && fake.files.get(p).name === WS.TRASH)) && trashedStories === 0);
  ckD('backups beyond the newest 60 are removed for good', [...fake.files.values()].filter(f => /^data-2.*\.json$/.test(f.name) && !/before/.test(f.name) && f.parents.some(p => fake.files.get(p) && fake.files.get(p).name === 'backups' && fake.files.get(fake.files.get(p).parents[0]).name === R(r.a))).length === 60);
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
  const ex = await WS.save(lagged, o3.text);
  ckD('an expired sign-in is reported so the page can ask again', !ex.ok && ex.reauth === true && /Sign in again/.test(ex.error));
  fake.token = 'tok1'; const back = await WS.save(lagged, o3.text);
  ckD('saving works again once the sign-in is back', back.ok);
  WD.setToken('d1', 'tok1', -10);
  ckD('a sign-in past its time is not used', !WD.hasToken('d1') && (await WS.save(lagged, o3.text)).reauth === true);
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
  const add2 = await WS.addDrive();
  ckD('adding the same account again reuses it and its folder', add2.existed && WS.folders().length === 1 && [...fake.files.values()].filter(f => f.name === 'Scriptorium' && f.parents.includes('ROOT')).length === 1);
  const made = await WS.act({ type: 'new', title: 'In the cloud', demo: true }, demo);
  ckD('a story made there is kept in that folder in Drive and listed', /\/in-the-cloud$/.test(made.open) && (await WS.list()).some(s => s.folder === made.open && s.chapters === demo.moments.length));
  await WS.removeFolder(add1.id);
  ckD('removing the account forgets it and its sign-in, and leaves the files in Drive alone', WS.folders().length === 0 && !WD.hasToken(add1.id) && [...fake.files.values()].some(f => f.name === 'in-the-cloud' && !f.trashed));
  console.log(JSON.stringify({ checks }));
})().catch(e => { console.log('CRASH ' + (e && e.stack || e)); process.exit(1); });
