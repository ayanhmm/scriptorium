// Clip 3: the scenes board, moving a scene to another chapter.
window.__tlMenu('board'); await wait(600);
caption('Every scene, chapter by chapter, as a card'); await frame(10);
const card = qa('.bcard').find(c => /Brann/.test(c.textContent)) || qa('.bcard')[1];
const r = card.getBoundingClientRect(), x0 = r.left + 50, y0 = r.top + 16;
caption('Pick a card up'); await glide(x0, y0, 6); ripple(x0, y0);
card.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x0, clientY: y0, button: 0, pointerId: 9 })); await frame(3);
caption('Drag it to another chapter');
const target = qa('.bcol')[3].getBoundingClientRect(), tx = target.left + target.width / 2, ty = target.top + 120;
for (let i = 1; i <= 10; i++) { const x = x0 + (tx - x0) * i / 10, y = y0 + (ty - y0) * i / 10; place(x, y); ripple(x, y); card.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: x, clientY: y, button: 0, pointerId: 9 })); await wait(40); await frame(); }
await frame(3);
card.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: tx, clientY: ty, button: 0, pointerId: 9 })); unripple(); await wait(500);
caption('Dropped: the scene is now in that chapter'); await frame(16);
return JSON.stringify({ frames: N });
