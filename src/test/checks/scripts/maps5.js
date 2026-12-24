// Maps add-on, step 3 (2026-12-09): Symbols, from the packs in the add-on's user-map-symbols/ folder (one .json file each, read when the desk opens), stamped
// on the map as plain shapes: a pack's scripts, links, url(…) colours and anything but plain shapes are left out, a pack that can't be read is named;
// your own pieces (shapes picked with ⇧-click, kept with ★) are offered with them and stamp as copies
const T = window.__tlTest;
const board = () => q('#mapView .msvg');
const at = (x, y) => { const p = board().createSVGPoint(); p.x = x; p.y = y; const c = p.matrixTransform(board().getScreenCTM()); return { clientX: c.x, clientY: c.y }; };
const fireOn = (el, type, x, y, extra) => el.dispatchEvent(new PointerEvent(type, Object.assign({ bubbles: true, cancelable: true, pointerId: 1, button: 0, isPrimary: true }, at(x, y), extra || {})));
const fire = (type, x, y, extra) => fireOn(board(), type, x, y, extra);
const shapes = () => T.data().maps[0].shapes;
const cat = async label => { const cs = q('#mapView .msymcat'); const o = qa('option', cs).find(x => x.textContent.indexOf(label) === 0); cs.value = o.value; cs.dispatchEvent(new Event('change')); await wait(100); };
try {
await wait(400);
q('#viewBtn').click(); await wait(150);
qa('#colPop .mi, #colPop button, #colPop [role=menuitem]').find(x => /Map/.test(x.textContent) && !/Timeline/.test(x.textContent)).click(); await wait(250);
window.prompt = () => 'Symbols test'; const pick = q('#mapView .mpick'); pick.value = '__new'; pick.dispatchEvent(new Event('change')); await until(() => board(), 3000);
const sd = q('#mapView .msymdet'); sd.open = true; sd.dispatchEvent(new Event('toggle'));
await until(() => qa('#mapView .msym').length > 0, 5000);
ck('Symbols lists the pack\'s categories, with a ? that says where packs come from', qa('#mapView .msymcat option').some(o => /^Land/.test(o.textContent)) && /user-map-symbols/.test(q('#mapView .msymdet button[aria-label="About symbol packs"]').title));
await cat('Land');
q('#mapView .msym[aria-label="Stamp Mountain"]').click(); await wait(100);
fire('pointerdown', 400, 300); fire('pointerup', 400, 300); await wait(150);
let s = shapes()[0];
ck('a symbol is stamped where the map is clicked, on the Symbols layer, as plain shapes', !!s && s.k === 'sym' && s.l === 'symbols' && s.name === 'Mountain' && s.els.length >= 2 && s.els.every(e => ['path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon'].indexOf(e.t) >= 0) && Math.abs(s.x + s.w / 2 - 400) < 1);
ck('the stamped symbol is drawn on the map', !!q('#mapView .mlayer[data-layer="symbols"] .mshape[data-id="' + s.id + '"] svg path'));
// a pack with a script, a link, an event, a url(…) colour: only the plain shape is kept, and its colour if it is a plain colour
await cat('Traps');
q('#mapView .msym[aria-label="Stamp Trap"]').click(); await wait(100);
fire('pointerdown', 900, 300); fire('pointerup', 900, 300); await wait(150);
const trap = shapes().find(x => x.name === 'Trap');
ck('from a pack, scripts, pictures, links and text are left out; a part\'s event handler and url(…) colour too', !!trap && trap.els.length === 1 && trap.els[0].t === 'path' && trap.els[0].a.stroke === '#ff0000' && !('fill' in trap.els[0].a) && !('onclick' in trap.els[0].a));
ck('nothing on the map runs or links out from a pack', !q('#mapView .msvg script') && !q('#mapView .msvg image:not(.mtrace)') && !q('#mapView .msvg foreignObject') && !q('#mapView .msvg [onclick]') && window.__trapRan !== true);
ck('a pack that cannot be read is named as left out', /broken\.json/.test(q('#mapView .msymbody').textContent));
// Fill recolours a symbol's main colour
q('#mapView .mtool[data-tool="fill"]').click(); await wait(60);
const fi = q('#mapView .mfill'); fi.value = '#123456'; fi.dispatchEvent(new Event('input'));
fireOn(q('#mapView .mshape[data-id="' + s.id + '"] .mapHit'), 'pointerdown', 400, 300); await wait(100);
ck('Fill on a symbol changes its main colour', shapes()[0].els.some(e => e.a.fill === '#123456'));
// your own pieces: pick two shapes, keep them, stamp them again
q('#mapView .mtool[data-tool="select"]').click(); await wait(60);
fireOn(q('#mapView .mshape[data-id="' + s.id + '"] .mapHit'), 'pointerdown', 400, 300); fire('pointerup', 400, 300); await wait(60);
fireOn(q('#mapView .mshape[data-id="' + trap.id + '"] .mapHit'), 'pointerdown', 900, 300, { shiftKey: true }); fire('pointerup', 900, 300); await wait(60);
ck('⇧-click picks a second shape', qa('#mapView .mover .mframe').length === 2);
window.prompt = () => 'Pass and trap';
q('#mapView .msel button[data-act="piece"]').click(); await wait(150);
const pc = (T.data().mapPieces || [])[0];
ck('★ keeps the picked shapes as a piece of your own, round their middle', !!pc && pc.name === 'Pass and trap' && pc.shapes.length === 2);
await cat('★ Your pieces');
q('#mapView .msym[aria-label="Stamp Pass and trap"]').click(); await wait(100);
const n0 = shapes().length;
fire('pointerdown', 800, 800); fire('pointerup', 800, 800); await wait(150);
ck('a piece stamps as copies of its shapes, where the map is clicked', shapes().length === n0 + 2);
T.save(); await saved();
ck('the save went through', /^Saved /.test(T.status()));
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
