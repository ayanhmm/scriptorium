// Maps add-on, steps 2 and 4 (2026-12-09): the Places tab pins the story's locations (dragged onto the map, or 📍 then a click), one pin per location on
// each map (as fractions of the map's size); a pin is named by its location (renaming the location renames it), moves by dragging, opens its location;
// several maps, and a pin that opens another map, with a way back
const T = window.__tlTest;
const board = () => q('#mapView .msvg');
const at = (x, y) => { const p = board().createSVGPoint(); p.x = x; p.y = y; const c = p.matrixTransform(board().getScreenCTM()); return { clientX: c.x, clientY: c.y }; };
const fireOn = (el, type, x, y, extra) => el.dispatchEvent(new PointerEvent(type, Object.assign({ bubbles: true, cancelable: true, pointerId: 1, button: 0, isPrimary: true }, at(x, y), extra || {})));
const fire = (type, x, y, extra) => fireOn(board(), type, x, y, extra);
const view = async name => { q('#viewBtn').click(); await wait(150); qa('#colPop .mi, #colPop button, #colPop [role=menuitem]').find(x => x.textContent.indexOf(name) >= 0 && (name !== 'Map' || !/Timeline/.test(x.textContent))).click(); await wait(250); };
const newMap = async name => { window.prompt = () => name; const pick = q('#mapView .mpick'); pick.value = '__new'; pick.dispatchEvent(new Event('change')); await until(() => board(), 3000); };
const tab = async t => { q('#mapView .mtab[data-tab="' + t + '"]').click(); await wait(80); };
const pins = () => (T.data().maps.find(m => m.name === q('#mapView .mpick').selectedOptions[0].textContent.replace(/\s+\(in .*\)$/, '')) || {}).pins || [];
try {
await wait(400);
await view('Map');
await newMap('World');
await tab('places');
const rows = qa('#mapView .mplrow');
ck('Places lists the story\'s locations, in folding groups', rows.length >= 6 && qa('#mapView .mplgroup').length >= 1 && /pinned/.test(q('#mapView .mplgroup summary').textContent));
// drag a location onto the map
const dt = new DataTransfer(); dt.setData('text/x-tl-place', 'p1');
q('#mapView .mplrow[data-place="p1"]').dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
board().dispatchEvent(new DragEvent('drop', Object.assign({ bubbles: true, cancelable: true, dataTransfer: dt }, at(400, 250))));
await wait(120);
let ps = T.data().maps[0].pins;
ck('dragging a location onto the map pins it there, kept as fractions of the map\'s size', ps.length === 1 && ps[0].place === 'p1' && Math.abs(ps[0].x - 0.25) < 0.002 && Math.abs(ps[0].y - 0.25) < 0.002);   // (a drag's position comes in whole screen pixels)
ck('the pin shows its location\'s name', /Wren harbour/.test((q('#mapView .mpin[data-place="p1"] text') || {}).textContent || ''));
// 📍 then a click
q('#mapView .mplrow[data-place="p5"] button[aria-label^="Pin "]').click(); await wait(80);
fire('pointerdown', 1200, 800); fire('pointerup', 1200, 800); await wait(120);
ps = T.data().maps[0].pins;
ck('📍 then a click on the map pins a location too', ps.length === 2 && ps.some(p => p.place === 'p5' && p.x === 0.75 && p.y === 0.8));
// one pin per location on this map: pinning it again moves it
q('#mapView .mplrow[data-place="p1"] button[aria-label^="Move the pin"]').click(); await wait(80);
fire('pointerdown', 800, 500); fire('pointerup', 800, 500); await wait(120);
ps = T.data().maps[0].pins;
ck('a location has one pin on a map: pinning it again moves that pin', ps.filter(p => p.place === 'p1').length === 1 && ps.find(p => p.place === 'p1').x === 0.5);
// renaming the location renames its pin
T.data().places.find(p => p.id === 'p1').name = 'Wren Harbour Town'; T.flush(); await wait(150);
ck('renaming the location renames its pin on the map', /Wren Harbour Town/.test((q('#mapView .mpin[data-place="p1"] text') || {}).textContent || ''));
// drag a pin to move it
await tab('map');
q('#mapView .mtool[data-tool="select"]').click(); await wait(60);
const pinG = q('#mapView .mpin[data-place="p5"] circle:last-of-type') || q('#mapView .mpin[data-place="p5"] circle');
fireOn(pinG, 'pointerdown', 1200, 800); fire('pointermove', 1280, 600); fire('pointerup', 1280, 600); await wait(150);
ck('dragging a pin moves it', T.data().maps[0].pins.find(p => p.place === 'p5').x === 0.8 && T.data().maps[0].pins.find(p => p.place === 'p5').y === 0.6);
// clicking a pin opens its location
fireOn(q('#mapView .mpin[data-place="p5"] circle'), 'pointerdown', 1280, 600); fire('pointerup', 1280, 600); await wait(200);
ck('clicking a pin opens its location\'s details', T.detail().kind === 'place' && T.detail().id === 'p5');
// a second map, the same location pinned on it too
await newMap('Harbour Town');
ck('a second map is made and shown', T.data().maps.length === 2 && q('#mapView .mpick').selectedOptions[0].textContent === 'Harbour Town');
await tab('places');
q('#mapView .mplrow[data-place="p1"] button[aria-label^="Pin "]').click(); await wait(60);
fire('pointerdown', 300, 300); fire('pointerup', 300, 300); await wait(120);
ck('the same location can have a pin on another map too (one per map)', T.data().maps[1].pins.length === 1 && T.data().maps[0].pins.some(p => p.place === 'p1'));
// back on the world map: the harbour's pin opens the town's map
const pick = q('#mapView .mpick'); pick.value = T.data().maps[0].id; pick.dispatchEvent(new Event('change')); await wait(150);
await tab('places');
const to = q('#mapView .mplrow[data-place="p1"] .mplto'); to.value = T.data().maps[1].id; to.dispatchEvent(new Event('change')); await wait(120);
ck('a pin can be set to open another map, and says so', T.data().maps[0].pins.find(p => p.place === 'p1').to === T.data().maps[1].id && / ▸$/.test(q('#mapView .mpin[data-place="p1"] text').textContent));
ck('the map a pin opens says which map it is in', / \(in World\)$/.test(qa('#mapView .mpick option').find(o => o.value === T.data().maps[1].id).textContent));
await tab('map');
fireOn(q('#mapView .mpin[data-place="p1"] circle'), 'pointerdown', 800, 500); fire('pointerup', 800, 500); await wait(200);
ck('clicking that pin goes to the map it opens', q('#mapView .mpick').value === T.data().maps[1].id);
const back = qa('#mapView .mbar button').find(b => /^‹ World/.test(b.textContent));
ck('with a way back to the map it came from', !!back);
back.click(); await wait(150);
ck('‹ goes back', q('#mapView .mpick').value === T.data().maps[0].id);
// take a pin off; undo puts it back, and says what it did
await tab('places');
q('#mapView .mplrow[data-place="p5"] button[aria-label^="Take the pin"]').click(); await wait(120);
ck('✕ takes a pin off this map', !T.data().maps[0].pins.some(p => p.place === 'p5'));
T.flush();
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', metaKey: true, bubbles: true })); await wait(200);
ck('⌘Z puts it back, and says so', T.data().maps[0].pins.some(p => p.place === 'p5') && /Corvane Keep/.test(q('#undoNote').textContent));
T.save(); await saved();
ck('the save went through', /^Saved /.test(T.status()));
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
