// The map's Shape ▾ also has the landmarks (2026-12-26): rivers and roads to draw, and every symbol of the packs to put on the map
const T = window.__tlTest, shapes = () => T.data().maps[0].shapes, openShapes = async () => { q('#mapView [data-set="Shape"]').click(); await until(() => qa('#colPop .msym').length > 10, 5000); };
const at = (x, y) => { const v = q('#mapView .msvg'), r = v.getBoundingClientRect(); return { clientX: r.left + r.width * x, clientY: r.top + r.height * y }; };
const tap = (x, y) => { const v = q('#mapView .msvg'), o = Object.assign({ bubbles: true, cancelable: true, button: 0, pointerId: 3, pointerType: 'mouse' }, at(x, y)); v.dispatchEvent(new PointerEvent('pointerdown', o)); v.dispatchEvent(new PointerEvent('pointerup', o)); };
// ==== on every page
await goTo('map');
// ==== next page
window.prompt = () => 'Realm'; q('#mapView .bigempty .btn').click(); await until(() => q('#mapView .msvg'), 3000);
await openShapes();
ck('the shapes are still first', qa('#colPop [data-tool]').map(b => b.getAttribute('data-tool')).join() === 'rect,round,ellipse,coast');
ck('then the lines: river, road, path, border, wall', qa('#colPop [data-line]').map(b => b.getAttribute('data-line')).join() === 'river,road,path,border,wall');
const heads = qa('#colPop .mlmh').map(e => e.textContent);
ck('then the symbols, with a heading for each kind and a picture each', heads[0] === 'Rivers and roads' && heads.includes('Land') && heads.includes('Places') && qa('#colPop .msym').every(b => b.querySelector('svg') && b.title));
const p = q('#colPop').getBoundingClientRect(); ck('the menu is whole in the window', p.top >= 0 && p.left >= 0 && p.bottom <= innerHeight && p.right <= innerWidth);
q('#colPop .msym[aria-label="Stamp Mountain"]').click(); await wait(100);
ck('picking one closes the menu, and the button says what will be put', !q('#colPop') && /^Mountain/.test(q('#mapView [data-set="Shape"]').textContent) && q('#mapView [data-set="Shape"]').getAttribute('aria-pressed') === 'true');
tap(0.3, 0.3); tap(0.5, 0.3); await wait(50);
ck('each click on the map puts one there, on the Symbols layer', shapes().length === 2 && shapes().every(s => s.k === 'sym' && s.name === 'Mountain' && s.l === 'symbols'));
q('#mapView .msvg').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await wait(80); tap(0.7, 0.3); await wait(50);
ck('Esc stops', shapes().length === 2 && /^Shape/.test(q('#mapView [data-set="Shape"]').textContent));
await openShapes(); q('#colPop [data-line="river"]').click(); await wait(100);
tap(0.2, 0.6); tap(0.4, 0.7); tap(0.6, 0.6); q('#mapView .msvg').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await wait(80);
const river = shapes()[2]; ck('River draws a river, on Rivers and roads, in its own colour', !!river && river.k === 'path' && river.st === 'river' && river.l === 'routes' && river.stroke === '#3f7fbf' && river.p.length === 3);
await openShapes(); q('#colPop [data-line="wall"]').click(); await wait(80); tap(0.2, 0.8); tap(0.4, 0.8); q('#mapView .msvg').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await wait(80);
ck('Wall goes on Borders', shapes()[3] && shapes()[3].st === 'wall' && shapes()[3].l === 'borders');
q('#mapView [data-tool="label"]').click(); await wait(60); tap(0.5, 0.5); await wait(120);   // its words come from the question above
const label = shapes().find(s => s.k === 'label'), drawn = label && q('#mapView .mshape[data-id="' + label.id + '"] text'), look = drawn && getComputedStyle(drawn), rgb = h => 'rgb(' + [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)).join(', ') + ')';
ck('a label is drawn in its own size and colour, not as the chart writes', !!look && label.fs >= 14 && look.fontSize === label.fs + 'px' && look.fill === rgb(label.fill === 'none' ? label.stroke : label.fill));
note();
return JSON.stringify({ checks });
