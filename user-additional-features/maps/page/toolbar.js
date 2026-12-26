/* ---------- the map desk's one bar: which map, the drawing tools, colours and line. Tools of a kind share a button (Shape, Line), and what can be done to picked shapes
   comes up under the board only while something is picked. ---------- */
var MAP_PIC = {   // the tools' line pictures
  select: '<path d="M6 3.5l12.5 8-5.6 1.3-2.9 5.4z"/>', fill: '<path d="M5 11.5L12 4.5l7 7-6.5 6.5a1.6 1.6 0 0 1-2.2 0L5 12.7a.9.9 0 0 1 0-1.2z"/><path d="M5 12h13.5M20.5 15.5c1 1.6 1.4 2.4 1.4 3a1.4 1.4 0 0 1-2.8 0c0-.6.4-1.4 1.4-3z"/>',
  ellipse: '<ellipse cx="12" cy="12" rx="8.5" ry="6.5"/>', rect: '<path d="M3.5 6h17v12h-17z"/>', round: '<rect x="3.5" y="6" width="17" height="12" rx="4.5"/>', coast: '<path d="M5 9l5-4.5 6 2 4 6-3.5 6.5-8 .5L4 15z"/>',
  line: '<path d="M5 19L19 5"/><circle cx="5" cy="19" r="1.4"/><circle cx="19" cy="5" r="1.4"/>', pen: '<path d="M4 17c3-8 5-9 6-6s-1 7 2 6 3-7 8-9"/>', route: '<path d="M8 20c-3-5 8-5 5-9.5S9 5 14 4M13 20c-1.5-3.5 7-6 4.5-10"/>',
  label: '<path d="M5.5 7V5h13v2M12 5v14M9.5 19h5"/>'
};
var MAP_TOOL_SETS = [['select'], ['Shape', 'rect', 'round', 'ellipse', 'coast'], ['Line', 'line', 'pen', 'route'], ['label'], ['fill']];   // a name first: a button with a menu
function mapToolOf(k) { return MAP_TOOLS.filter(function (t) { return t[0] === k; })[0]; }
function mapToolbar() {
  var tb = h('div', { 'class': 'mtools', role: 'toolbar', 'aria-label': 'Drawing tools' }), now = MAPV.pinArm || MAPV.stamp ? '' : MAPV.tool;
  MAP_TOOL_SETS.forEach(function (set) {
    var one = set.length === 1, on = set.indexOf(now) >= 0, t = mapToolOf(on ? now : set[one ? 0 : 1]), name = one || on ? t[1] : set[0], stamp = set[0] === 'Shape' && MAPV.stamp;
    if (stamp) { on = true; name = stamp.sym ? stamp.sym.name : stamp.piece.name; }   // (a landmark ready to put on the map: its name is on the button)
    var b = h('button', one ? { 'class': 'btn small mtool', type: 'button', 'data-tool': t[0], 'aria-pressed': String(on), title: t[2] } : { 'class': 'btn small mtool', type: 'button', 'data-set': set[0], 'aria-haspopup': 'menu', 'aria-pressed': String(on), title: set[0] + ': ' + set.slice(1).map(function (k) { return mapToolOf(k)[1].toLowerCase(); }).join(', ') + (set[0] === 'Shape' ? '; rivers, roads, mountains, towns and other landmarks' : '') }, [lineIcon(MAP_PIC[t[0]], 16), h('span', { text: name + (one ? '' : ' ▾') })]);
    b.addEventListener('click', function () {
      if (one) { mapTool(t[0]); return; }
      openPop(b, set[0], function (pop) {
        set.slice(1).forEach(function (k) {
          var it = menuItem(mapToolOf(k)[1], function () { closePop(); mapTool(k); }, { cur: k === now, title: mapToolOf(k)[2] });
          it.setAttribute('data-tool', k); it.classList.add('withpic'); it.insertBefore(lineIcon(MAP_PIC[k], 17), it.firstChild); pop.appendChild(it);
        });
        if (set[0] === 'Shape') { pop.classList.add('mshapepop'); mapLandmarks(pop); }
      }, false, true);
    });
    tb.appendChild(b);
  });
  var look = h('button', { 'class': 'btn small mlook', type: 'button', 'aria-haspopup': 'dialog', title: 'Colours and line: the fill, the line and its width, for what you draw next and for the picked shapes' }, [h('i', { 'class': 'mdot' }), h('i', { 'class': 'mdot line' }), h('span', { text: 'Colours ▾' })]);
  look.addEventListener('click', function () { openPop(look, 'Colours and line', mapLookPop); });
  var un = h('button', { 'class': 'btn small', type: 'button', title: 'Undo the last change' + keyNote('undo'), text: 'Undo' }), re = h('button', { 'class': 'btn small', type: 'button', title: 'Redo' + keyNote('redo'), text: 'Redo' });
  un.addEventListener('click', undo); re.addEventListener('click', redo);
  [h('span', { 'class': 'mtsep' }), look, h('span', { 'class': 'mtsep' }), un, re].forEach(function (x) { tb.appendChild(x); });
  mapLookShown(tb);
  return tb;
}
function mapLookShown(root) {   // the two colours, on the Colours button
  var d = qa('.mdot', root || $('#mapView')); if (d.length) { d[0].style.background = MAPV.fill; d[1].style.borderColor = MAPV.stroke; }
}
function mapLookPop(pop) {
  pop.classList.add('mlookpop'); pop.setAttribute('data-undo', 'ok');
  var fill = h('input', { type: 'color', 'class': 'mfill', 'aria-label': 'Fill colour' }), line = h('input', { type: 'color', 'class': 'mstroke', 'aria-label': 'Line colour' });
  var width = h('input', { type: 'number', min: '0', max: '40', step: '0.5', 'class': 'msw', 'aria-label': 'Line width', title: '0 draws no line' });
  var style = h('select', { 'class': 'mst', 'aria-label': 'Kind of line', title: 'Of a river or road, and of a line drawn next; it brings its usual colour and width' }), smooth = h('input', { type: 'checkbox', 'class': 'msmooth' });
  var show = function () { fill.value = MAPV.fill; line.value = MAPV.stroke; width.value = String(MAPV.sw); style.value = MAPV.st; smooth.checked = MAPV.smooth; mapLookShown(); };
  MAP_LINE_STYLES.forEach(function (k) { style.appendChild(h('option', { value: k, text: MAP_STYLE_LOOK[k][0] })); });
  var setFill = function (v, areas) {   // the picked shapes take it too; areas: a terrain, which a line never takes
    MAPV.fill = v;
    var sel = mapSelShapes().filter(function (s) { return !(areas && s.k === 'path' && !s.c); });
    sel.forEach(function (s) { if (s.k === 'sym') mapRecolourSym(s, v); else if (s.k === 'path' && !s.c) s.stroke = v; else s.fill = v; });
    if (sel.length) mapChanged(); show();
  };
  var terrain = h('div', { 'class': 'mterrs', role: 'group', 'aria-label': 'Terrain colours' }, MAP_TERRAIN.map(function (t) {
    var b = h('button', { type: 'button', 'class': 'mterr', 'data-colour': t[1] }, [h('i', { style: 'background:' + t[1] }), h('span', { text: t[0] })]);
    b.addEventListener('click', function () { setFill(t[1], true); }); return b;
  }));
  fill.addEventListener('input', function () { MAPV.fill = fill.value; mapLookShown(); }); fill.addEventListener('change', function () { setFill(fill.value); });
  line.addEventListener('input', function () { MAPV.stroke = line.value; mapLookShown(); });
  line.addEventListener('change', function () { MAPV.stroke = line.value; var sel = mapSelShapes().filter(function (s) { return s.k !== 'sym'; }); sel.forEach(function (s) { s.stroke = line.value; }); if (sel.length) mapChanged(); });
  width.addEventListener('change', function () {
    MAPV.sw = clamp(Number(width.value) || 0, 0, 40); var sel = mapSelShapes().filter(function (s) { return s.k !== 'label' && s.k !== 'sym'; });
    sel.forEach(function (s) { s.sw = MAPV.sw; }); if (sel.length) mapChanged(); show();
  });
  style.addEventListener('change', function () {   // a style brings its usual colour and width (both can be changed after)
    MAPV.st = style.value; var lk = MAP_STYLE_LOOK[MAPV.st], s = mapShape(MAPV.sel); MAPV.stroke = lk[1]; MAPV.sw = lk[2];
    if (s && s.k === 'path' && !s.c) { s.st = MAPV.st; s.stroke = lk[1]; s.sw = lk[2]; mapChanged(); }
    show();
  });
  smooth.addEventListener('change', function () { MAPV.smooth = smooth.checked; var s = mapShape(MAPV.sel); if (s && s.k === 'path') { s.s = MAPV.smooth; mapChanged(); } });
  var row = function (words, el) { return h('label', { 'class': 'mlrow' }, [h('span', { text: words }), el]); };
  [h('b', { text: 'Fill' }), terrain, row('Any colour', fill), h('b', { text: 'Line' }), row('Colour', line), row('Width', width), row('Kind', style),
    h('label', { 'class': 'mlrow', title: 'Coasts, regions and rivers as smooth curves through their points; without it, straight lines between them' }, [h('span', { text: 'Smooth curves' }), smooth])].forEach(function (x) { pop.appendChild(x); });
  show();
}
function mapSelBar() {   // under the board, while shapes are picked: what can be done with them
  var bar = h('div', { 'class': 'msel', role: 'toolbar', 'aria-label': 'The picked shapes', hidden: 'hidden' }), n = h('span', { 'class': 'mseln' }); bar.appendChild(n);
  var act = function (a, words, tip) {
    var b = h('button', { 'class': 'btn small', type: 'button', 'data-act': a, title: tip, text: words }); b.addEventListener('click', function () { mapAct(a); }); return b;
  };
  var order = h('button', { 'class': 'btn small', type: 'button', 'data-act': 'order', 'aria-haspopup': 'menu', title: 'Order: in front of or behind the other shapes on its layer', text: 'Order ▾' });
  order.addEventListener('click', function () {
    openPop(order, 'Order', function (pop) {
      [['front', 'Bring to front'], ['fwd', 'Bring forward'], ['back', 'Send backward']].forEach(function (a) { var it = menuItem(a[1], function () { closePop(); mapAct(a[0]); }); it.setAttribute('data-act', a[0]); pop.appendChild(it); });
    }, false, true);
  });
  [act('smaller', 'Smaller', 'Make it a little smaller'), act('bigger', 'Bigger', 'Make it a little bigger'), act('dup', 'Duplicate', 'Make a copy beside it'), order, act('piece', 'Keep as piece', 'Keep as a piece of your own, to stamp again (under Symbols)'), act('del', 'Delete', 'Delete (' + (ON_MAC ? '⌫' : 'Delete') + ')')].forEach(function (b) { bar.appendChild(b); });
  return h('div', { 'class': 'mselat' }, [bar]);
}
function mapSelBarShown() {
  var bar = $('#mapView .msel'), sel = mapSelShapes().length; if (!bar) return;
  bar.hidden = !sel || !!MAPV.drag; bar.querySelector('.mseln').textContent = sel === 1 ? '1 shape' : sel + ' shapes';
  bar.querySelector('[data-act="order"]').disabled = sel !== 1;
}
function mapMenu(m) {   // This map ▾: its name, a picture of it, removing it
  var b = h('button', { 'class': 'btn small mthis', type: 'button', 'aria-haspopup': 'menu', title: 'This map: save it as a picture' + (APP ? ', rename it, remove it' : ''), text: 'This map ▾' });
  b.addEventListener('click', function () {
    openPop(b, 'This map', function (pop) {
      var add = function (key, words, fn, o) { var it = menuItem(words, function () { closePop(); fn(); }, o); it.setAttribute('data-do', key); pop.appendChild(it); };
      if (APP) add('rename', 'Rename…', function () { var v = prompt('The map’s name:', m.name); if (v === null || !v.trim()) return; m.name = v.trim().slice(0, MAP_MAX.name); mapChanged(); buildMap(); });
      add('svg', 'Save as a picture that stays sharp (SVG)', function () { mapExport('svg'); }, { title: 'Sharp at any size. The layers shown now, without the traced picture' });
      add('png', 'Save as a picture (PNG)', function () { mapExport('png'); }, { title: 'For a book or a post. The layers shown now, without the traced picture' });
      if (APP) { pop.appendChild(h('div', { 'class': 'msep' })); add('remove', 'Remove this map', function () { mapRemove(m); }, { style: 'color:var(--critical)' }); }
    }, false, true);
  });
  return b;
}
function mapRemove(m) {
  if (!confirm('Remove the map “' + m.name + '”? ' + undoKey() + ' brings it back.')) return;
  D.maps = D.maps.filter(function (x) { return x !== m; });
  D.maps.forEach(function (x) { x.pins.forEach(function (p) { if (p.to === m.id) delete p.to; }); });
  mapPrefs().cur = ''; MAPV.sel = ''; MAPV.more = []; persistPrefs(); touch({ noRender: true, now: true }); buildMap();
}
