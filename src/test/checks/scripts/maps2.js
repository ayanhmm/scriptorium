// Maps add-on, step 1 (2026-12-09): a story's index/maps.json written by hand (or by another tool) is checked before it is drawn: a colour that is not
// a plain #rrggbb never reaches a style, an unknown kind of shape or a second shape with the same id is left out, a label's words stay words, and a
// picture to trace is only a name in the story's images/
const T = window.__tlTest;
// ==== on every page
await wait(400);
const m = (T.data().maps || [])[0];
ck('the map in the story was read (index/maps.json)', !!m && m.name === 'Hand made');
ck('a colour that is not #rrggbb is replaced, never kept', !!m && m.shapes.every(s => /^#[0-9a-f]{6}$/.test(s.stroke) && (s.fill === 'none' || /^#[0-9a-f]{6}$/.test(s.fill))));
ck('a shape of an unknown kind, and a second one with the same id, are left out', !!m && m.shapes.length === 3 && !m.shapes.some(s => s.k === 'script'));
ck('a picture to trace that is not a plain file name is left out', !!m && !m.trace);
ck('a line with a style not known is drawn plain', !!m && m.shapes.filter(s => s.k === 'path')[0].st === '');
await goTo('map');
// ==== next page
await wait(300);
await until(() => q('#mapView .msvg'), 3000);
const all = qa('#mapView .msvg *');
ck('nothing on the map carries the file’s cursor:url(…)', all.every(el => !/url\(/.test(el.getAttribute('fill') || '') && !/url\(/.test(el.getAttribute('stroke') || '') && !/url\(/.test(el.getAttribute('style') || '')));
const lab = q('#mapView .mlayer[data-layer="labels"] text');
ck('a label holding markup is shown as its words, with no element made from it', !!lab && /<img/.test(lab.textContent) && !q('#mapView .msvg img') && !q('#mapView .msvg foreignObject'));
note();
return JSON.stringify({ checks });
