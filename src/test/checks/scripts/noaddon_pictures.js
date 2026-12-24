// The pictures add-on taken out (user-additional-features/pictures/ missing): its places say to contact the app administrator, and the rest works.
const T = window.__tlTest;
const addonsLine = (Array.from(document.scripts).map(s => s.textContent).join('\n').match(/var ADDONS = (\{[^;]*\});/) || [])[1] || '';
ck('the page is told pictures are not installed (and the others are)', addonsLine !== '' && !/"pictures"/.test(addonsLine) && /"scene-board"/.test(addonsLine));
T.data().details['char:Mira'].images = [{ f: 'img-1.png', cap: 'The harbour at dusk' }]; T.flush(); await wait(200);
T.openTab('char', 'Mira', 'images'); await wait(400);
ck('an item\'s Pictures tab says pictures cannot connect, and to contact the app administrator', /Pictures cannot connect\. Contact the app administrator to get it\./.test(q('#dBody').textContent) && !q('#dBody .thumbs'));
ck('the test hooks offer no picture sending without it', T.sendImage === null && T.addFiles === null);
ck('none of the pictures add-on\'s code is in the page', !Array.from(document.scripts).some(s => /function bodyImages\(|function sendImage\(/.test(s.textContent)));
// tracing a picture under a map needs it too (review 2026-12-24)
window.prompt = () => 'Realm'; q('#viewBtn').click(); await wait(150); qa('#colPop .mi, #colPop button').find(x => /Map/.test(x.textContent)).click(); await until(() => q('#mapView .mpick'), 3000);
const pk = q('#mapView .mpick'); pk.value = '__new'; pk.dispatchEvent(new Event('change')); await until(() => q('#mapView .mtracedet input[type=file]'), 3000); q('#toast').textContent = '';
const dt = new DataTransfer(); dt.items.add(new File(['x'], 'a.png', { type: 'image/png' })); const fi = q('#mapView .mtracedet input[type=file]'); fi.files = dt.files; fi.dispatchEvent(new Event('change')); await wait(300);
ck('Trace a picture on the map desk says so too', /Contact the app administrator/.test(q('#toast').textContent));
const r = await fetch('/api/image/story', { method: 'POST', headers: { 'X-TL': '1' }, body: JSON.stringify({ ext: 'png', data: 'iVBORw0KGgo=' }) }).catch(() => null);
ck('the server takes no pictures without it', !!r && r.status === 404);
T.data().meta.title = 'Saved without the pictures add-on'; T.edit(); T.save(); await saved();
ck('saving works as before, and keeps the captions', /^Saved /.test(T.status()) && !T.dirty() && T.data().details['char:Mira'].images[0].cap === 'The harbour at dusk');
return JSON.stringify({ checks });
