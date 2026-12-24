// Review 2026-12-24: a see-through webp added as a picture is kept on white, not black; Escape closes the large picture and gives the focus back
const T = window.__tlTest;
try {
await wait(400);
const pt = (T.data().tabs.char.find(t => t.type === 'images') || {}).type;
T.openTab('char', 'Mira', pt); await until(() => T.loaded('char:Mira'), 4000); await wait(200);
const cv = document.createElement('canvas'); cv.width = 60; cv.height = 40; const blob = await new Promise(f => cv.toBlob(f, 'image/webp'));
T.addFiles([new File([blob], 'mark.webp', { type: 'image/webp' })]);
await until(() => T.data().details['char:Mira'].images.length, 6000); await wait(200);
const get = qa('#dBody button').find(b => b.textContent === 'Fetch image'); get.click(); await wait(300);
const img = q('#dBody .thumb img'); const pic = await createImageBitmap(await (await fetch(img.src)).blob());
const c = document.createElement('canvas'); c.width = c.height = 1; c.getContext('2d').drawImage(pic, 0, 0); const px = c.getContext('2d').getImageData(0, 0, 1, 1).data;
ck('the see-through parts are white', px[0] > 240 && px[1] > 240 && px[2] > 240);
const cap = q('#dBody .thumb input'); cap.focus(); img.click(); await wait(80);
ck('(the large picture is open and has the focus)', document.activeElement === q('#lightbox'));
q('#lightbox').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await wait(50);
ck('Escape closes it and gives the focus back', !q('#lightbox') && document.activeElement === cap);
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
