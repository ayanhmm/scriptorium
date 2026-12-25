// Review 2026-12-24, the map desk: a double-click ends a coast or a river; a cancelled drag changes nothing; a traced picture stays with the map it was chosen for; a line too long says so
const T = window.__tlTest;
const board = () => q('#mapView .msvg');
const at = (x, y) => { const p = board().createSVGPoint(); p.x = x; p.y = y; const c = p.matrixTransform(board().getScreenCTM()); return { clientX: c.x, clientY: c.y }; };
const fire = (type, x, y, extra, el) => (el || board()).dispatchEvent(new (type === 'dblclick' ? MouseEvent : PointerEvent)(type, Object.assign({ bubbles: true, cancelable: true, pointerId: 1, button: 0, isPrimary: true }, at(x, y), extra || {})));
const click = async (x, y) => { fire('pointerdown', x, y); fire('pointerup', x, y); await wait(30); };
const dbl = async (x, y) => { await click(x, y); await click(x, y); fire('dblclick', x, y); await wait(60); };   // as a browser sends one: two presses, then dblclick
const tool = async t => { const b = q('#mapView .mtool[data-tool="' + t + '"]'); if (b) b.click(); else { q('#mapView .mtool[data-set="' + (/^(line|pen|route)$/.test(t) ? 'Line' : 'Shape') + '"]').click(); await wait(40); q('#colPop [data-tool="' + t + '"]').click(); } await wait(60); };
const map = i => T.data().maps[i || 0], shapes = () => map().shapes;
const newMap = async name => { window.prompt = () => name; const pick = q('#mapView .mpick'), n = (T.data().maps || []).length; pick.value = '__new'; pick.dispatchEvent(new Event('change')); await until(() => T.data().maps.length === n + 1 && board(), 3000); };
const pickMap = async id => { const p = q('#mapView .mpick'); p.value = id; p.dispatchEvent(new Event('change')); await wait(80); };
// ==== on every page
await wait(400);
await goTo('map');
// ==== next page
await wait(300);
await until(() => q('#mapView .mpick'), 3000);
await newMap('First');
await tool('coast'); await click(200, 200); await click(600, 200); await click(600, 500); await dbl(300, 600);
ck('a double-click closes a coast, with one point where it was double-clicked', shapes().length === 1 && shapes()[0].c === true && shapes()[0].p.length === 4 && !q('#mapView .mdraft'));
await tool('route'); await click(700, 200); await click(800, 300); await dbl(900, 400);
ck('a double-click ends a river', shapes().length === 2 && shapes()[1].st === 'river' && shapes()[1].p.length === 3 && !q('#mapView .mdraft'));
// a drag the system takes away (a touch, a gesture) is no change
await tool('rect'); fire('pointerdown', 1000, 200); fire('pointermove', 1200, 400); fire('pointermove', 1300, 500); fire('pointercancel', 1300, 500); await wait(60);
ck('a cancelled drag draws nothing', shapes().length === 2 && !q('#mapView .mdraft'));
await tool('rect'); fire('pointerdown', 1000, 200); fire('pointermove', 1300, 500); fire('pointerup', 1300, 500); await wait(60);
await tool('select'); const last = f => shapes().filter(f).pop(), r = last(s => s.k === 'rect'), x0 = r.x, el = () => q('#mapView .mshape[data-id="' + r.id + '"] rect');
fire('pointerdown', 1100, 300, null, el()); fire('pointermove', 1200, 400); fire('pointercancel', 1200, 400); await wait(60);
ck('a cancelled move leaves the shape where it was', r.x === x0 && last(s => s.k === 'rect').x === x0 && !q('#mapView .mshape[data-id="' + r.id + '"]').getAttribute('transform'));
if (!last(s => s.st === 'river')) { await tool('route'); await click(700, 200); await click(800, 300); await click(900, 400); board().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait(60); await tool('select'); }
const rv = last(s => s.st === 'river'), p1 = JSON.stringify(rv.p);
fire('pointerdown', 800, 300, null, q('#mapView .mshape[data-id="' + rv.id + '"] .mapHit')); fire('pointerup', 800, 300); await wait(60);
fire('pointerdown', 800, 300, null, q('#mapView .mpt[data-i="1"]')); fire('pointermove', 850, 600); fire('pointercancel', 850, 600); await wait(60);
ck('a cancelled point drag leaves the line as it was', JSON.stringify(last(s => s.st === 'river').p) === p1);
// a freehand line with more points than one line may have says so, instead of losing its end quietly
await tool('pen'); q('#toast').textContent = ''; fire('pointerdown', 10, 10);
for (let i = 0; i < 2300; i++) fire('pointermove', 10 + (i % 2) * 300, 10 + i * 0.4);
fire('pointerup', 310, 930); await wait(100);
const pen = shapes()[shapes().length - 1];
ck('a very long freehand line reaches where it was let go', !!pen && pen.p.length <= 2000 && Math.abs(pen.p[pen.p.length - 1][1] - 930) < 6);
// a picture to trace goes under the map it was chosen for, even when another map is opened while it is being read
const first = map().id; await newMap('Second'); await pickMap(first);
const cv = document.createElement('canvas'); cv.width = 1200; cv.height = 900; const blob = await new Promise(f => cv.toBlob(f, 'image/webp'));
const dt = new DataTransfer(); dt.items.add(new File([blob], 'scan.webp', { type: 'image/webp' }));
const fi = q('#mapView .mtracedet input[type=file]'); fi.files = dt.files; fi.dispatchEvent(new Event('change'));
await pickMap(T.data().maps[1].id);
await until(() => T.data().maps.some(m => m.trace), 8000);
ck('a traced picture stays with the map it was chosen for', !!map(0).trace && !map(1).trace && map(1).h === 1000);
await pickMap(first); await until(() => q('#mapView .mtrace'), 3000);
const src = q('#mapView .mtrace').getAttribute('href'), pic = await createImageBitmap(await (await fetch(src)).blob());
const c2 = document.createElement('canvas'); c2.width = c2.height = 1; c2.getContext('2d').drawImage(pic, 0, 0); const px = c2.getContext('2d').getImageData(0, 0, 1, 1).data;
ck('the see-through parts of a traced picture are white, not black', px[0] > 240 && px[1] > 240 && px[2] > 240);
// a detailed png too large for the server to take as one is kept as a jpg, instead of being refused
const nz = document.createElement('canvas'); nz.width = 2400; nz.height = 1800; const nc = nz.getContext('2d'), id = nc.createImageData(2400, 1800), u = new Uint32Array(id.data.buffer);
for (let i = 0; i < u.length; i += 16384) crypto.getRandomValues(u.subarray(i, i + 16384)); for (let i = 0; i < u.length; i++) u[i] |= 0xff000000; nc.putImageData(id, 0, 0);
const big = await new Promise(f => nz.toBlob(f, 'image/png')), old = map(0).trace.f, d3 = new DataTransfer(); d3.items.add(new File([big], 'big.png', { type: 'image/png' }));
const f3 = q('#mapView .mtracedet input[type=file]'); f3.files = d3.files; f3.dispatchEvent(new Event('change')); await until(() => map(0).trace.f !== old, 15000);
ck('(the png is past what the server takes as one picture)', big.size * 4 / 3 > 14000000);
ck('a very detailed png is kept as a jpg', map(0).trace.f !== old && /\.jpg$/.test(map(0).trace.f));
note();
return JSON.stringify({ checks });
