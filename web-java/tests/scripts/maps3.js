// Maps add-on, step 1 (2026-12-09): Trace a picture: a map drawn elsewhere lies faintly under a new map, to draw over; a very large one is made smaller
// (4000 pixels at most, the owner 2026-12-09) and kept in the story's images/; the new map takes its shape; it can be hidden, made stronger, or taken away
const T = window.__tlTest;
try {
await wait(400);
q('#viewBtn').click(); await wait(150);
qa('#colPop .mi, #colPop button, #colPop [role=menuitem]').find(x => /Map/.test(x.textContent) && !/Timeline/.test(x.textContent)).click();
await until(() => q('#mapView .mpick'), 3000);
window.prompt = () => 'Old scan';
const pick = q('#mapView .mpick'); pick.value = '__new'; pick.dispatchEvent(new Event('change')); await until(() => q('#mapView .msvg'), 3000);
const cv = document.createElement('canvas'); cv.width = 5000; cv.height = 2000;
const cx = cv.getContext('2d'); cx.fillStyle = '#c8b27a'; cx.fillRect(0, 0, 5000, 2000); cx.fillStyle = '#3a6ea5'; cx.fillRect(0, 0, 1200, 2000);
const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
const dt = new DataTransfer(); dt.items.add(new File([blob], 'scan.png', { type: 'image/png' }));
const td = q('#mapView .mtracedet'); td.open = true;
const fi = td.querySelector('input[type=file]'); fi.files = dt.files; fi.dispatchEvent(new Event('change'));
await until(() => (T.data().maps[0] || {}).trace, 15000);
const m = T.data().maps[0];
ck('the picture is kept in the story and put under the map', !!m.trace && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(m.trace.f) && m.trace.on === true);
await until(() => q('#mapView .mtrace'), 3000);
ck('it is shown faintly under the shapes', !!q('#mapView .mtrace') && Number(q('#mapView .mtrace').getAttribute('opacity')) < 0.5 && q('#mapView .mtrace').nextElementSibling.classList.contains('mlayer'));
ck('a new map takes the picture’s shape (1600 wide, so 640 high for 5000 × 2000)', m.w === 1600 && m.h === 640);
const show = q('#mapView .mtracedet input[type=checkbox]'); show.checked = false; show.dispatchEvent(new Event('change')); await wait(120);
ck('Show it, unticked, hides the picture (and the story keeps that)', !q('#mapView .mtrace') && T.data().maps[0].trace.on === false);
T.save(); await saved();
ck('the save went through', /^Saved /.test(T.status()));
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
