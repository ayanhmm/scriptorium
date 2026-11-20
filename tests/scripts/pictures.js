const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest;
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const add = () => new Promise(res => T.sendImage('png', PNG, res));

// two pictures belong to Mira: one with a caption, one without
const n1 = await add(), n2 = await add();
T.data().details['char:Mira'].images = [{ f: n1, cap: 'The harbour at dusk' }, { f: n2, cap: '' }];
T.flush(); await wait(200);
T.openTab('char', 'Mira', 'images'); await wait(300);
const body = '#dBody';
ck('the Pictures tab lists each picture by its caption, with a Fetch image button', qa(body + ' .pget').length === 2 && qa(body + ' .pget .btn').every(b => b.textContent === 'Fetch image') && qa(body + ' .pget .btn').length === 2 && qa(body + ' .plab')[0].textContent === 'The harbour at dusk' && qa(body + ' .plab')[1].textContent === 'Picture 2');
ck('no picture is loaded until Fetch image is pressed', qa('img[data-f]').length === 0 && qa(body + ' img').length === 0);
ck('no picture was requested from the folder', !performance.getEntriesByType('resource').some(e => /tlimg:/.test(e.name)));
qa(body + ' .pget .btn')[0].click(); await wait(500);
const shown = qa(body + ' img[data-f]');
ck('Fetch image fetches that one picture and shows it', shown.length === 1 && shown[0].getAttribute('data-f') === n1 && /^tlimg:/.test(shown[0].src) && shown[0].complete && shown[0].naturalWidth > 0);
ck('the other picture is still only a caption and a Fetch image button', qa(body + ' .pget').length === 1 && qa(body + ' .plab')[0].textContent === 'Picture 2');
ck('the caption can still be edited under a shown picture', qa(body + ' .thumb input').length === 2);
T.openTab('char', 'Mira', 'images'); await wait(250);
ck('redrawing the same item keeps what was fetched', qa(body + ' img[data-f]').length === 1 && qa(body + ' .pget').length === 1);
T.openTab('char', 'Tomas', 'images'); await wait(200); T.openTab('char', 'Mira', 'images'); await wait(250);
ck('another item starts again from captions only', qa(body + ' img[data-f]').length === 0 && qa(body + ' .pget').length === 2);
const inp = qa(body + ' .thumb input')[1]; inp.value = 'Brann on the quay'; inp.dispatchEvent(new Event('input', { bubbles: true })); await wait(100);
ck('typing a caption updates the label', qa(body + ' .plab')[1].textContent === 'Brann on the quay' && T.data().details['char:Mira'].images[1].cap === 'Brann on the quay');
note();
