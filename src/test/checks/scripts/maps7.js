// Maps add-on, step 6 (2026-12-09): ⬇ SVG and ⬇ PNG save the map as a picture: the layers shown now (a hidden one stays out), pins with their names,
// no traced picture, nothing of the desk (no classes, no ids of shapes); the PNG twice the map's size
const T = window.__tlTest;
const got = [];
const realClick = HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click = function () { if (this.download) got.push({ name: this.download, href: this.href }); else realClick.call(this); };
try {
await wait(400);
q('#viewBtn').click(); await wait(150);
qa('#colPop .mi, #colPop button, #colPop [role=menuitem]').find(x => /Map/.test(x.textContent) && !/Timeline/.test(x.textContent)).click(); await wait(300);
const ls = q('#mapView .mlaylist select[data-layer="borders"]'); ls.value = 'hide'; ls.dispatchEvent(new Event('change')); await wait(80);
q('#mapView .mbar button[aria-label="Save this map as an SVG picture"]').click(); await until(() => got.length === 1, 3000);
const svgText = got[0] ? await (await fetch(got[0].href)).text() : '';
ck('⬇ SVG saves a file named after the map', !!got[0] && got[0].name === 'old-realm.svg');
const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml'), root = doc.documentElement;
ck('it is a whole SVG picture of the map\'s size', root && root.nodeName === 'svg' && root.getAttribute('viewBox') === '0 0 1600 1000' && !doc.getElementsByTagName('parsererror').length);
ck('with the layers shown, the pins and their names', !!doc.getElementById('layer-land') && !!doc.getElementById('layer-pins') && /Wren harbour/.test(svgText) && /The salt road/.test(svgText));
ck('a hidden layer stays out', !doc.getElementById('layer-borders') && !/#8e3b46/.test(svgText));
ck('the traced picture stays out, and nothing of the desk is in it', !doc.getElementsByTagName('image').length && !/class=|data-id|data-pin|mapHit/.test(svgText));
q('#mapView .mbar button[aria-label="Save this map as a PNG picture"]').click(); await until(() => got.length === 2, 6000);
const blob = got[1] ? await (await fetch(got[1].href)).blob() : null;
const bmp = blob ? await createImageBitmap(blob) : null;
ck('⬇ PNG saves a picture of it, twice the map\'s size', !!got[1] && got[1].name === 'old-realm.png' && blob.type === 'image/png' && bmp && bmp.width === 3200 && bmp.height === 2000);
} catch (e) { ck('ERROR ' + e.message, false); }
HTMLAnchorElement.prototype.click = realClick;
note();
return JSON.stringify({ checks });
