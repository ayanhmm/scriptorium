// Maps add-on, step 1 (2026-12-09): View ▸ Map opens the map desk; a new map; each tool draws its shape on the layer chosen; fill, move, reshape,
// layers shown, dimmed or hidden and reordered; undo and redo one shape at a time; the address says /map; saved as index/maps.json
const T = window.__tlTest;
const board = () => q('#mapView .msvg');
const at = (x, y) => { const p = board().createSVGPoint(); p.x = x; p.y = y; const c = p.matrixTransform(board().getScreenCTM()); return { clientX: c.x, clientY: c.y }; };   // map units to the screen, as the board itself does
const fire = (type, x, y, extra) => board().dispatchEvent(new PointerEvent(type, Object.assign({ bubbles: true, cancelable: true, pointerId: 1, button: 0, isPrimary: true }, at(x, y), extra || {})));
const fireOn = (el, type, x, y, extra) => el.dispatchEvent(new PointerEvent(type, Object.assign({ bubbles: true, cancelable: true, pointerId: 1, button: 0, isPrimary: true }, at(x, y), extra || {})));
const drag = async (x0, y0, x1, y1) => { fire('pointerdown', x0, y0); fire('pointermove', (x0 + x1) / 2, (y0 + y1) / 2); fire('pointermove', x1, y1); fire('pointerup', x1, y1); await wait(60); };
const click = async (x, y) => { fire('pointerdown', x, y); fire('pointerup', x, y); await wait(40); };
const tool = async t => { const b = q('#mapView .mtool[data-tool="' + t + '"]'); if (b) b.click(); else { q('#mapView .mtool[data-set="' + (/^(line|pen|route)$/.test(t) ? 'Line' : 'Shape') + '"]').click(); await wait(40); q('#colPop [data-tool="' + t + '"]').click(); } await wait(60); };
const look = async (sel, v) => { if (!q('#colPop ' + sel)) { q('#mapView .mlook').click(); await wait(40); } const i = q('#colPop ' + sel); i.value = v; i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change')); await wait(60); };
const terrain = async c => { q('#mapView .mlook').click(); await wait(40); q('#colPop [data-colour="' + c + '"]').click(); await wait(50); };
const shapes = () => (T.data().maps[0] || { shapes: [] }).shapes;
const key = (k, o) => board().dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, o || {})));
// ==== on every page
await wait(400);
const item = q('#rail [data-view="map"]');
ck('the left menu lists Map', !!item && item.textContent === 'Map');
await leave(() => item.click());
// ==== next page
await until(() => q('#mapView') && !q('#mapView').hidden, 3000);
ck('View ▸ Map shows the map desk, and the chart is out of the way', !q('#mapView').hidden && getComputedStyle(q('#chartArea')).display === 'none');
ck('the address says /map', /\/map$/.test(location.pathname));
ck('a story with no maps says how to start one', /New map/.test(q('#mapView .bigempty').textContent));
window.prompt = () => 'Kingdom of Salt';
const pick = q('#mapView .mpick'); pick.value = '__new'; pick.dispatchEvent(new Event('change')); await until(() => board(), 3000);
ck('＋ New map makes a map with its name, and the desk opens on it', T.data().maps.length === 1 && T.data().maps[0].name === 'Kingdom of Salt' && !!board());
ck('the tools are there: Select, Fill, Ellipse, Rectangle, Rounded box, Freehand, Line, Coast or region, River or road, Label', await (async () => { let got = qa('#mapView .mtool[data-tool]').map(b => b.getAttribute('data-tool')); for (const s of ['Shape', 'Line']) { q('#mapView .mtool[data-set="' + s + '"]').click(); await wait(40); got = got.concat(qa('#colPop [data-tool]').map(b => b.getAttribute('data-tool'))); } q('#mapView .mtool[data-set="Line"]').click(); return got.sort().join() === 'coast,ellipse,fill,label,line,pen,rect,round,route,select'; })());
ck('the layers: Water, Land, Terrain, Rivers and roads, Borders, Symbols, Labels, Pins', qa('#mapLayerSel option').map(o => o.value).join() === 'water,land,terrain,routes,borders,symbols,labels,pins');
// water: a rectangle of sea
const ls = q('#mapLayerSel'); ls.value = 'water'; ls.dispatchEvent(new Event('change')); await wait(50);
await terrain('#8fbcdc');
await tool('rect'); await drag(0, 0, 1600, 1000);
let s = shapes();
ck('Rectangle: a drag makes a rectangle on the layer you draw on, in the terrain colour picked', s.length === 1 && s[0].k === 'rect' && s[0].l === 'water' && s[0].w === 1600 && s[0].fill === '#8fbcdc');
// land: a coast drawn point by point, closed on its first point
q('#mapLayerSel').value = 'land'; q('#mapLayerSel').dispatchEvent(new Event('change')); await wait(50);
await terrain('#a8c98a');
await tool('coast');
await click(300, 300); await click(900, 250); await click(1100, 700); await click(400, 750);
ck('Coast or region: the points clicked so far are shown, not yet a shape', shapes().length === 1 && !!q('#mapView .mover .mdraft'));
await click(301, 301);
s = shapes();
const coast = s[1];
ck('Coast or region: clicking the first point again closes it into a region with those points', !!coast && coast.k === 'path' && coast.c === true && coast.p.length === 4 && coast.l === 'land' && coast.fill === '#a8c98a');
// rivers and roads: a river, then a road ended with Enter
q('#mapLayerSel').value = 'routes'; q('#mapLayerSel').dispatchEvent(new Event('change')); await wait(50);
await tool('route');
await click(500, 300); await click(600, 500); await click(700, 690); key('Enter'); await wait(80);
const river = shapes()[2];
ck('River or road: points clicked, then Enter, make an open line in the river style and colour', !!river && river.k === 'path' && !river.c && river.st === 'river' && river.stroke === '#3f7fbf' && river.p.length === 3);
await look('.mst', 'road');
await tool('route'); await click(320, 700); await click(900, 650); key('Enter'); await wait(80);
const road = shapes()[3];
ck('a road takes the road style, colour and width', !!road && road.st === 'road' && road.stroke === '#8a6a45' && road.sw === 5);
// the other drag tools
q('#mapLayerSel').value = 'symbols'; q('#mapLayerSel').dispatchEvent(new Event('change')); await wait(50);
await tool('ellipse'); await drag(700, 400, 760, 440);
await tool('round'); await drag(800, 400, 860, 450);
await tool('pen'); fire('pointerdown', 100, 100); for (let i = 1; i <= 20; i++) fire('pointermove', 100 + i * 10, 100 + (i % 3) * 8); fire('pointerup', 300, 116); await wait(60);
await tool('line'); await drag(100, 900, 400, 950);
s = shapes();
ck('Ellipse, Rounded box, Freehand and Line each make their shape', s[4].k === 'ellipse' && s[4].rx === 30 && s[5].k === 'rect' && s[5].r > 0 && s[6].k === 'path' && s[6].s === true && s[6].p.length > 5 && s[7].k === 'path' && s[7].p.length === 2);
// labels
q('#mapLayerSel').value = 'labels'; q('#mapLayerSel').dispatchEvent(new Event('change')); await wait(50);
window.prompt = () => 'The Salt Sea <b>x</b>';
await tool('label'); await click(200, 150);
const lab = shapes()[8], labEl = q('#mapView .mlayer[data-layer="labels"] text');
ck('Label: a click asks for the words and puts them there, as plain words (never markup)', !!lab && lab.k === 'label' && lab.t === 'The Salt Sea <b>x</b>' && !!labEl && labEl.textContent === 'The Salt Sea <b>x</b>' && !labEl.querySelector('b'));
// select, move, fill
await tool('select');
const ellG = q('#mapView .mshape[data-id="' + s[4].id + '"]');
fireOn(ellG.firstChild, 'pointerdown', 730, 420); fire('pointermove', 780, 470); fire('pointerup', 780, 470); await wait(80);
const ell = shapes().find(x => x.id === s[4].id);
ck('Select: dragging a shape moves it', ell.cx === 780 && ell.cy === 470);
await look('.mfill', '#aa3311');
ck('the fill colour given to the picked shape', shapes().find(x => x.id === s[4].id).fill === '#aa3311');
await tool('fill'); await look('.mfill', '#225577');
fireOn(q('#mapView .mshape[data-id="' + s[5].id + '"]').firstChild, 'pointerdown', 830, 425); await wait(60);
ck('Fill: clicking a shape gives it the fill colour', shapes().find(x => x.id === s[5].id).fill === '#225577');
// reshape the river by its points
await tool('select');
fireOn(q('#mapView .mshape[data-id="' + river.id + '"] .mapHit'), 'pointerdown', 600, 500); fire('pointerup', 600, 500); await wait(60);
const pt1 = qa('#mapView .mover .mpt')[1];
ck('a picked river shows its points', qa('#mapView .mover .mpt').length === 3);
fireOn(pt1, 'pointerdown', 600, 500); fire('pointermove', 650, 520); fire('pointerup', 650, 520); await wait(80);
ck('dragging a point reshapes the line', JSON.stringify(shapes().find(x => x.id === river.id).p[1]) === '[650,520]');
// layers: hide, dim, order
qa('#mapView .mlaydet')[0].open = true; await wait(30);
const hideSel = q('#mapView .mlaylist select[data-layer="water"]'); hideSel.value = 'hide'; hideSel.dispatchEvent(new Event('change')); await wait(50);
const dimSel = q('#mapView .mlaylist select[data-layer="symbols"]'); dimSel.value = 'dim'; dimSel.dispatchEvent(new Event('change')); await wait(50);
ck('a layer can be hidden or dimmed while you work', q('#mapView .mlayer[data-layer="water"]').classList.contains('off') && q('#mapView .mlayer[data-layer="symbols"]').classList.contains('dim'));
const order0 = qa('#mapView .mlayer').map(g => g.getAttribute('data-layer')).join();
q('#mapView .mlaylist button[aria-label="Bring Water forward"]').click(); await wait(80);
const order1 = qa('#mapView .mlayer').map(g => g.getAttribute('data-layer')).join();
ck('a layer moves forward over the one above it, and the story keeps the order', order0.indexOf('water,land') === 0 && order1.indexOf('land,water') === 0 && (T.data().maps[0].order || [])[1] === 'water');
// undo and redo: one shape at a time
const n0 = shapes().length;
T.flush();
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', metaKey: true, bubbles: true })); await wait(150);
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', metaKey: true, bubbles: true })); await wait(150);
ck('⌘Z undoes one change at a time, on the map (the layer order, then the river’s point)', !(T.data().maps[0].order) && JSON.stringify(shapes().find(x => x.id === river.id).p[1]) === '[600,500]' && shapes().length === n0);
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', metaKey: true, shiftKey: true, bubbles: true })); await wait(150);
ck('⇧⌘Z redoes it', JSON.stringify(shapes().find(x => x.id === river.id).p[1]) === '[650,520]');
ck('undo said what it undid on the map', /map “Kingdom of Salt”/.test(q('#undoNote').textContent));
// delete with the key (its layer shown again: a dimmed layer's shapes can't be picked)
qa('#mapView .mlaydet')[0].open = true; const sym = q('#mapView .mlaylist select[data-layer="symbols"]'); sym.value = 'show'; sym.dispatchEvent(new Event('change')); await wait(50);
await tool('select');
fireOn(q('#mapView .mshape[data-id="' + s[7].id + '"] .mapHit'), 'pointerdown', 250, 925); fire('pointerup', 250, 925); await wait(50);
key('Delete'); await wait(80);
ck('Delete removes the picked shape', !shapes().some(x => x.id === s[7].id));
// leaving and coming back
await goTo('chart');
// ==== next page
ck('Chart in the left menu leaves the map', !q('#mapView') && getComputedStyle(q('#chartArea')).display !== 'none' && /\/chart$/.test(location.pathname));
T.save(); await saved();
ck('the save went through', !T.status || /^Saved /.test(T.status()));
note();
return JSON.stringify({ checks });
