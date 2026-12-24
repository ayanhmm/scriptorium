// Review 2026-12-24, smaller ones: a cancelled drag on the Connections page, a filter that is gone, a pin set after an undo, an age in a scene that is gone
const T = window.__tlTest, D = () => T.data();
const pop = t => qa('#colPop .mi, #colPop button, #colPop [role=menuitem]').find(x => x.textContent.indexOf(t) >= 0);
const view = async t => { q('#viewBtn').click(); await wait(150); pop(t).click(); await wait(300); };
try {
await wait(500);
// a filter switched on, then taken away by an undo: it hides nobody
const lines = () => qa('#chart .ln').length, n0 = lines();
D().filters = [{ id: 'fx', name: 'Two people', members: ['Mira', 'Tomas'] }]; T.edit(); T.flush(); await wait(100);
const row = qa('.frow').find(r => /Two people/.test(r.textContent)); row.click(); await wait(200);
ck('(the filter shows fewer lines)', lines() < n0);
for (let i = 0; i < 3 && (D().filters || []).length; i++) { window.__tlMenu('undo'); await wait(200); }
ck('a filter that is gone hides nobody', lines() === n0);
// Connections: a drag the system takes away leaves the card where it was
D().relpos = { Mira: { x: 300, y: 200 }, Tomas: { x: 600, y: 300 } }; T.edit(); T.flush(); await view('Connections');
const g = q('#relView .rnode[data-id="Mira"]'), b = g.getBoundingClientRect(), s = q('#relView svg');
const fire = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, button: 0, isPrimary: true, clientX: x, clientY: y }));
fire(g.querySelector('rect'), 'pointerdown', b.left + 20, b.top + 10); fire(s, 'pointermove', b.left + 120, b.top + 90); fire(s, 'pointercancel', b.left + 120, b.top + 90); await wait(100);
ck('a cancelled drag of a card changes nothing', JSON.stringify(D().relpos.Mira) === '{"x":300,"y":200}');
// an age given in a scene that is no longer there is not written with a code in the story bible
const a = D().details['episode:m1'].appears.find(x => x.id === 'Mira'); a.age = 'adult'; a.sages = { sgone: 'teen' }; T.edit(); T.flush();
ck('an age in a scene that is gone is left out of the bible', !/sgone/.test(T.bible()));
// a map pin set right after an undo is in the story
window.prompt = () => 'Realm'; await view('Map'); const pk = q('#mapView .mpick'); pk.value = '__new'; pk.dispatchEvent(new Event('change')); await until(() => q('#mapView .msvg'), 3000);
const arm = async (name, x, y) => { if (!q('#mapView .mplrow')) { qa('#mapView button').find(z => /^Places/.test(z.textContent)).click(); await wait(150); } qa('#mapView .mplgroup').forEach(d => { d.open = true; }); await wait(80);
  Array.from(qa('#mapView .mplrow').find(r => r.textContent.indexOf(name) >= 0).querySelectorAll('button'))[0].click(); await wait(100); const r = q('#mapView .msvg').getBoundingClientRect(); fire(q('#mapView .msvg'), 'pointerdown', r.left + x, r.top + y); await wait(120); };
await arm('Wren harbour', 80, 80); await arm('Toll bridge', 160, 120);
ck('(two pins)', D().maps[0].pins.length === 2);
window.__tlMenu('undo'); await wait(250); await arm('Corvane Keep', 200, 200);
ck('a pin set right after an undo is kept in the story', D().maps[0].pins.length === 2 && D().maps[0].pins.some(p => p.place === 'p5'));
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
