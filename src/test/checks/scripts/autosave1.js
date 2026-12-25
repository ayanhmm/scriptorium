const T = window.__tlTest;
try {
await wait(400); await T.loadAll();
const mira = () => T.data().details['char:Mira'];
mira().text.premise = 'Autosave first change'; T.edit(); T.flush();
T.autosave(300); await wait(400); T.autosave(); await wait(800);
ck('autosave is off unless chosen: nothing is saved on its own', T.dirty() && !T.autosave().on);
window.__tlMenu('autosave'); await wait(150);
ck('Autosave every 5 minutes turns on, and says so', T.autosave().on && /Autosave is on/.test(q('#toast').textContent));
T.autosave(300); await wait(400);
T.review(); await wait(200); T.autosave(); await wait(600);
ck('never while a window is open (here, the review)', T.dirty() && !!q('#dlgReview'));
q('#dlgReview').close(); await wait(100);
T.autosave(); for (let i = 0; i < 40 && T.dirty(); i++) await wait(100);
ck('once the time is up, the change is saved as if Save were pressed, and the status says it was an autosave', !T.dirty() && /^Saved .*\(autosave\)/.test(q('#saveState').textContent));
mira().text.premise = 'Autosave second change'; T.edit(); T.flush();
T.autosave(60000); await wait(300); T.autosave(); await wait(300);
ck('before the time is up, nothing is saved', T.dirty());
window.__tlMenu('autosave'); await wait(150);
ck('choosing it again turns it off', !T.autosave().on && /Autosave is off/.test(q('#toast').textContent));
T.save(); for (let i = 0; i < 40 && T.dirty(); i++) await wait(100);
// the File menu (the browser's; the Mac app has the same groups in its menu bar)
const qa = s => Array.from(document.querySelectorAll(s));
T.fileMenu(); await wait(150);
const top = qa('#colPop > .mi, #colPop > .msub > .mi').map(b => b.textContent.replace('▸', '').trim());
ck('the File menu groups Export, Import, and Compile into their own lists, and has no Autosave or All Stories', ['Export', 'Import', 'Compile'].every(t => top.indexOf(t) >= 0) && !top.some(t => /Autosave|All Stories|Export a Copy|Compile to Manuscript/.test(t)));
const sub = name => qa('#colPop .msub').find(w => w.querySelector('.mi').textContent.replace('▸', '').trim() === name);
sub('Export').dispatchEvent(new MouseEvent('mouseenter')); await wait(80);
ck('pointing at Export opens its list to the side, with the three exports', sub('Export').querySelector('.msubp').classList.contains('open') && sub('Export').querySelectorAll('.msubp .mi').length === 3);
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(100);
await openSite('saving');
const ao = qa('#dlgSettings [data-setting="autosave"] .seg button');
ck('Site Settings ▸ Saving ▸ Autosave offers Off, 2, 5 and 10 minutes, with Off chosen', ao.map(b => b.textContent).join() === 'Off,2 min,5 min,10 min' && ao[0].getAttribute('aria-pressed') === 'true');
ao[1].click(); await wait(150); q('#dlgSettings').close(); await wait(100);
ck('choosing every 2 minutes turns it on for 2 minutes', T.autosave().on && T.autosave().min === 2 && /2 minutes/.test(q('#toast').textContent) && !q('#colPop'));
// a failed autosave
mira().text.premise = 'Autosave third change'; T.edit(); T.flush();
const F0 = window.fetch; window.fetch = (u, o) => /\/save$/.test(String(u)) ? Promise.resolve(new Response(JSON.stringify({ ok: false, error: 'the disk is full' }))) : F0(u, o);
const w = q('#autoWarn'); T.save(); T.autoSaving(true); await until(() => !w.hidden); window.fetch = F0;
ck('when an autosave fails, a small warning says so, with why, and offers Save now', !!w && !w.hidden && /Autosave failed/.test(w.textContent) && /the disk is full/.test(w.textContent) && /Save now/.test(w.textContent));
T.save(); for (let i = 0; i < 40 && T.dirty(); i++) await wait(100);
ck('the warning goes once a save works', w.hidden);
window.__tlMenu('autosave:0'); await wait(100);
ck('Off turns it off', !T.autosave().on);
} catch (e) { ck('ERROR ' + e.message, false); }
note();
