// Put in front of every script in src/test/checks/scripts/ by page_test.py (each script then runs inside its own block, so one can still define its own variant of any of these).
const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };   // a check: its sentence and whether it held
const note = () => console.log("NOTE " + JSON.stringify(checks));   // hands what was found so far to the runner (before the page is replaced): browser-run.js reads the console
const saved = ms => until(() => !window.__tlTest.dirty() && /^Saved /.test(window.__tlTest.status()), ms || 10000);   // waits until the last save went through (10 s at most)
const until = async (f, ms) => { for (let i = 0; i < (ms || 6000) / 100 && !f(); i++) await wait(100); return f(); };   // waits until f() holds (6 s at most) and answers it
const leave = async go => { note(); go(); await wait(9000); };   // goes to another page, the last thing a part does (the next part, after "// ==== next page", runs there)
const goTo = key => leave(() => q('#rail [data-view="' + key + '"]').click());   // another view, from the left menu (chart, scenes, connections, table, writing, map)
const goMenu = cmd => leave(() => window.__tlMenu(cmd));   // the same by its command (its keys, the menu)
const keep = (k, v) => sessionStorage.setItem('kept:' + k, JSON.stringify(v)), kept = k => JSON.parse(sessionStorage.getItem('kept:' + k));   // something a later part needs
const setMenu = async words => { q('#settingsBtn').click(); await wait(100); const b = qa('#railMenu .rm-item').find(x => x.textContent.indexOf(words) === 0); if (b) b.click(); await wait(150); return !!b; };   // a line of the Settings menu in the left menu
const openSite = () => setMenu('Site Settings');   // Site Settings, a pop-up over this page
const sitePart = async group => { q('#siteSettings [data-group="' + group + '"]').click(); await wait(80); };   // one of its categories
const fromSite = async () => { q('#siteSettings .ss-x').click(); await wait(150); };   // and closed again
const siteButton = (id, words) => qa('#siteSettings [data-setting="' + id + '"] .seg button').find(b => b.textContent.indexOf(words) >= 0);
const askServer = (path, body, method) => fetch('/api/stories/story' + path, { method: method || (body === undefined ? 'GET' : 'POST'), headers: { 'X-TL': '1' }, body: body === undefined ? undefined : JSON.stringify(body) }).then(r => r.json());   // a request of another program, with the page's secret
const saveAs = async (who, changes) => {   // someone else changes these files of the story and saves, while this page has it open: {path: what they do to it}
  const id = (await askServer('/drafts', { by: who })).id, files = {}, bases = {};
  for (const p of Object.keys(changes)) { const t = window.__tlTest.savedText(p), o = JSON.parse(t); bases[p] = t; changes[p](o); files[p] = JSON.stringify(o); }
  await askServer('/drafts/' + id + '/step', { files, bases });
  const r = await askServer('/drafts/' + id + '/save', { by: who }); await askServer('/drafts/' + id + '/discard', {});
  if (!r.ok) throw new Error('the other writer could not save: ' + JSON.stringify(r).slice(0, 300));
};
const host = m => fetch('/api/test/call/story', { method: 'POST', headers: { 'X-TL': '1' }, body: JSON.stringify(m) }).then(r => r.json());   // one step of a save by itself, as another computer would make it (only a server started for the checks answers it)
const openCast = async () => {   // the Cast panel and its groups start folded: open them as a person would (the panel's head, then Open all)
  if (q('#side') && q('#side').classList.contains('collapsed')) { q('#side .ph').click(); await wait(150); }
  if (q('#castFoldAll') && q('#castFoldAll').textContent === 'Open all') { q('#castFoldAll').click(); await wait(150); }
};
