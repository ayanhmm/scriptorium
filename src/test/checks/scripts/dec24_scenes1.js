// Review 2026-12-24, scenes: a storyline is put on a scene once and leaves the filter when it is removed; a scene keeps its ages when it moves to another chapter; a column is not removed while its texts are unread; a save asked for once is one save
const T = window.__tlTest, D = () => T.data(); let asked = []; window.confirm = m => { asked.push(m); return true; };
const pt = m => Object.keys(D().details['episode:' + m].scenes)[0], scs = m => D().details['episode:' + m].scenes[pt(m)];
const pop = t => qa('#colPop .mi, #colPop button, #colPop [role=menuitem]').find(x => x.textContent.indexOf(t) >= 0);
const elements = async t => { q('#toolsBtn').click(); await wait(150); pop(t).click(); await wait(200); };
try {
await wait(500);
// the board's ＋ Scene on a chapter whose text is not read yet loses nothing
ck('(chapter 4 has not been read yet)', T.unread('episode:m4'));
const before = scs('m4').length; window.__tlMenu('board'); await wait(300);
const col = q('#boardView .bcol[data-mid="m4"]'); col.querySelector('.badd').click(); await until(() => T.loaded('episode:m4'), 4000); await wait(200);
ck('＋ Scene on a chapter not read yet keeps its scenes and their words, and adds one', scs('m4').length === before + 1 && scs('m4').slice(0, before).every(s => /\S/.test(s.text)));
// a scene moved to another chapter keeps the age someone has in it
await T.load(['episode:m1']); await T.load(['episode:m2']);
const sid = scs('m1')[0].id, ap = D().details['episode:m1'].appears.find(a => a.id === 'Mira'); ap.sages = {}; ap.sages[sid] = 'adult'; const title = scs('m1')[0].title; T.edit(); T.flush();
window.__tlMenu('board'); await wait(150); window.__tlMenu('board'); await wait(250);
let card = q('#boardView .bcard[data-mid="m1"][data-sid="' + sid + '"]');
if (!card.classList.contains('open')) { card.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait(250); card = q('#boardView .bcard[data-mid="m1"][data-sid="' + sid + '"]'); }
Array.from(card.querySelectorAll('button')).find(b => /Move to chapter/.test(b.textContent)).click(); await wait(200); pop('Chapter 2').click(); await wait(400);
const moved = scs('m2').find(s => s.title === title), a2 = D().details['episode:m2'].appears.find(a => a.id === 'Mira'), a1 = D().details['episode:m1'].appears.find(a => a.id === 'Mira');
ck('(the scene moved to chapter 2)', !!moved);
ck('an age given in a scene goes with the scene to its new chapter', !!moved && !!a2 && !!a2.sages && a2.sages[moved.id] === 'adult' && !(a1 && a1.sages));
// an existing storyline typed as a new one is not put on the scene twice
window.__tlMenu('board'); await wait(200);
T.openTab('episode', 'm5', 'plot'); await until(() => T.loaded('episode:m5'), 4000); await wait(300);
const sc = scs('m5')[0]; delete sc.plotlines; T.edit(); T.openTab('episode', 'm5', 'premise'); T.openTab('episode', 'm5', 'plot'); await wait(200);
qa('#dBody button').find(b => b.textContent === 'Edit scenes').click(); await wait(250);
const shut = qa('#dBody button').find(b => b.textContent === '▸'); if (shut) { shut.click(); await wait(200); }
const add = qa('#dBody button').find(b => b.textContent === '＋ Storyline');
add.click(); await wait(200);
const type = async v => { const i = q('#colPop input'); i.value = v; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait(120); };
await type('The compass'); await type('the compass');
ck('typing the name of a storyline the scene is on does not add it twice', JSON.stringify(sc.plotlines) === '["pl1"]');
document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await wait(100);
// a storyline switched on in Filters, then removed: the chart is not left filtered by something that is gone
const rows = () => qa('.frow'), pl = () => rows().find(r => /The compass/.test(r.textContent));
if (pl()) pl().click(); await wait(200); const few = T.cols().length;
ck('(the chart is filtered by the storyline)', few < 8);
await elements('Storylines…'); const tr = qa('#dlgPlotlines tr').find(r => { const i = r.querySelector('input[type=text]'); return i && i.value === 'The compass'; });
const bs = tr.querySelectorAll('button'); bs[bs.length - 1].click(); await wait(250); qa('dialog[open]').forEach(d => d.close()); T.flush();
ck('removing a storyline that was switched on in Filters shows every chapter again', !D().plotlines.some(p => p.name === 'The compass') && T.cols().length === 8);
window.__tlMenu('undo'); await wait(250); if (!D().plotlines.some(p => p.name === 'The compass')) { window.__tlMenu('undo'); await wait(250); }
ck('Undo brings the storyline back', D().plotlines.some(p => p.name === 'The compass'));
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
