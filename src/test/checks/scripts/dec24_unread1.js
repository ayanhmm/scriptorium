// Review 2026-12-24: removing a column counts what is written in texts not read yet, and Save pressed twice during a save that fails does not save by itself later
const T = window.__tlTest, D = () => T.data(); const asked = []; window.confirm = m => { asked.push(m); return true; };
const pop = t => qa('#colPop .mi, #colPop button, #colPop [role=menuitem]').find(x => x.textContent.indexOf(t) >= 0);
try {
await wait(500);
ck('(most chapters have not been read yet)', T.unread('episode:m6') && T.unread('episode:m7'));
q('#toolsBtn').click(); await wait(150); pop('Columns…').click(); await wait(250);
const tr = qa('#dlgTabs tr').find(r => { const i = r.querySelector('input[type=text]'); return i && /premise/i.test(i.value); });
const bs = tr.querySelectorAll('button'); bs[bs.length - 1].click(); await until(() => asked.length, 5000); await wait(300);
ck('removing a column says how many items have something written in it, read or not', /for 8 items/.test(asked[0] || ''));
qa('dialog[open]').forEach(d => d.close());
window.__tlMenu('undo'); await wait(300);
// Save pressed again while a save that will fail is on its way: nothing is saved by itself afterwards
const real = window.fetch; let fail = true, begins = 0;
window.fetch = function (u, o) { if (/\/api\/call\//.test(String(u)) && o && /"op":"begin"/.test(o.body || '')) { begins++; if (fail) return new Promise(r => setTimeout(() => r(new Response('{"ok":false,"error":"a test"}', { headers: { 'Content-Type': 'application/json' } })), 300)); } return real.apply(this, arguments); };
D().meta.title = 'Pressed twice'; T.edit(); T.flush(); T.save(); await wait(80); T.save(); await wait(700);
ck('(the save failed)', /^NOT SAVED/.test(T.status()));
fail = false; begins = 0; T.save(); await wait(0); D().meta.title = 'Changed during the save'; T.edit(); T.flush(); await wait(2500);
ck('a change made during the next save waits for Save', begins === 1 && T.dirty());
window.fetch = real;
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
