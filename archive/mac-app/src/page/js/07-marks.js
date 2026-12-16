/* ---------- marks ---------- */
var ICONS = {   // the catalogue: the first eleven are drawn as plain shapes, the rest from a 24 x 24 outline
  circle: { label: 'Circle' }, ring: { label: 'Ring' }, square: { label: 'Square' }, diamond: { label: 'Diamond' }, triangle: { label: 'Triangle' }, invtriangle: { label: 'Down triangle' },
  pentagon: { label: 'Pentagon' }, hexagon: { label: 'Hexagon' }, star: { label: 'Star' }, burst: { label: 'Sun burst' }, cross: { label: 'Cross' },
  heart: { label: 'Heart', d: 'M12 21.5C4 15 1.5 11 1.5 7.5A5.2 5.2 0 0 1 12 5.5A5.2 5.2 0 0 1 22.5 7.5C22.5 11 20 15 12 21.5Z' },
  moon: { label: 'Moon', d: 'M15.5 2.5A10 10 0 1 0 21.5 16.5A8.2 8.2 0 0 1 15.5 2.5Z' },
  drop: { label: 'Drop', d: 'M12 1.5C12 1.5 5 9.5 5 15A7 7 0 0 0 19 15C19 9.5 12 1.5 12 1.5Z' },
  bolt: { label: 'Lightning', d: 'M13.5 1.5L4.5 13.5H11L9.5 22.5L19.5 9.5H13Z' },
  flame: { label: 'Flame', d: 'M13 1C13.5 5 19.5 8 19.5 14.5A7.5 7.5 0 0 1 4.5 14.5C4.5 11.5 6 9.5 7.5 8C7.8 10 8.8 11 10 10.8C10.5 7 11 4 13 1ZM12 21A3 3 0 0 1 9 18C9 16.5 10.5 15.5 12 13.5C13.5 15.5 15 16.5 15 18A3 3 0 0 1 12 21Z', evenodd: true },
  shield: { label: 'Shield', d: 'M12 1.5L21 4.5V12C21 17 17.5 20.5 12 22.5C6.5 20.5 3 17 3 12V4.5Z' },
  crown: { label: 'Crown', d: 'M2.5 19L1.5 6.5L7.5 11.5L12 3.5L16.5 11.5L22.5 6.5L21.5 19Z' },
  flag: { label: 'Flag', d: 'M4.5 1.5H6.5V22.5H4.5ZM6.5 2.5H20.5L16.5 7.5L20.5 12.5H6.5Z' },
  mountain: { label: 'Mountain', d: 'M0.5 21L9 5.5L13 13L16 9L23.5 21Z' },
  house: { label: 'House / temple', d: 'M1.5 11.5L12 2L22.5 11.5H19.5V21.5H4.5V11.5Z' },
  tower: { label: 'Fort / tower', d: 'M3 22.5V8H6V4.5H9V8H10.5V4.5H13.5V8H15V4.5H18V8H21V22.5Z' },
  tree: { label: 'Tree', d: 'M12 1L19 11H15.5L21 18.5H13V23H11V18.5H3L8.5 11H5Z' },
  sword: { label: 'Sword', d: 'M12 1L14.2 4V15.5H17.5V17.5H13V22.5H11V17.5H6.5V15.5H9.8V4Z' },
  spear: { label: 'Spear', d: 'M12 1L16.5 9H13V23H11V9H7.5Z' },
  book: { label: 'Book', d: 'M2 5C6 3 10 3.5 12 5.5C14 3.5 18 3 22 5V20C18 18 14 18.5 12 20.5C10 18.5 6 18 2 20Z' },
  eye: { label: 'Eye', d: 'M1 12C5 5 19 5 23 12C19 19 5 19 1 12ZM12 8.3A3.7 3.7 0 1 0 12.01 8.3Z', evenodd: true },
  gem: { label: 'Gem', d: 'M6 3H18L22.5 9L12 22L1.5 9Z' }
};
var ICON_ORDER = Object.keys(ICONS);
function marker(shape, x, y, r, parent, cls) {
  var a = { 'class': cls || 'mk' }, n;
  var poly = function (pts) {
    return sv('polygon', Object.assign({
      points: pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ')
    }, a), parent);
  };
  var ic = ICONS[shape];
  if (ic && ic.d) {
    var k = r * 2.7 / 24;
    n = sv('path', Object.assign({ d: ic.d, transform: 'translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ') scale(' + k.toFixed(3) + ') translate(-12,-12)', 'vector-effect': 'non-scaling-stroke' }, ic.evenodd ? { 'fill-rule': 'evenodd' } : {}, a), parent);
    return n;
  }
  if (shape === 'square') n = sv('rect', Object.assign({ x: x - r, y: y - r, width: 2 * r, height: 2 * r, rx: 1 }, a), parent);
  else if (shape === 'triangle') n = poly([[x, y - r * 1.2], [x + r * 1.15, y + r * 0.95], [x - r * 1.15, y + r * 0.95]]);
  else if (shape === 'invtriangle') n = poly([[x, y + r * 1.2], [x + r * 1.15, y - r * 0.95], [x - r * 1.15, y - r * 0.95]]);
  else if (shape === 'diamond') n = poly([[x, y - r * 1.35], [x + r * 1.35, y], [x, y + r * 1.35], [x - r * 1.35, y]]);
  else if (shape === 'star') {
    var sp = [];
    for (var k2 = 0; k2 < 10; k2++) {
      var rr = (k2 % 2 ? 0.62 : 1.45) * r, an = -Math.PI / 2 + k2 * Math.PI / 5;
      sp.push([x + rr * Math.cos(an), y + rr * Math.sin(an)]);
    } n = poly(sp);
  }
  else if (shape === 'burst') {
    var bp = [];
    for (var k3 = 0; k3 < 16; k3++) {
      var r3 = (k3 % 2 ? 0.7 : 1.5) * r, a3 = -Math.PI / 2 + k3 * Math.PI / 8;
      bp.push([x + r3 * Math.cos(a3), y + r3 * Math.sin(a3)]);
    } n = poly(bp);
  }
  else if (shape === 'pentagon') {
    var pp = [];
    for (var j = 0; j < 5; j++) pp.push([x + r * 1.2 * Math.cos(-Math.PI / 2 + j * 2 * Math.PI / 5), y + r * 1.2 * Math.sin(-Math.PI / 2 + j * 2 * Math.PI / 5)]);
    n = poly(pp);
  }
  else if (shape === 'hexagon') {
    var hp = [];
    for (var j2 = 0; j2 < 6; j2++) hp.push([x + r * 1.25 * Math.cos(j2 * Math.PI / 3), y + r * 1.25 * Math.sin(j2 * Math.PI / 3)]);
    n = poly(hp);
  }
  else if (shape === 'cross') {
    var u = r * 1.3, w = r * 0.55;
    n = poly([[x - w, y - u], [x + w, y - u], [x + w, y - w], [x + u, y - w], [x + u, y + w], [x + w, y + w], [x + w, y + u], [x - w, y + u], [x - w, y + w], [x - u, y + w], [x - u, y - w], [x - w, y - w]]);
  }
  else n = sv('circle', Object.assign({ cx: x, cy: y, r: r }, a), parent);
  return n;
}
var MINI = { none: 'No mini icon', dot: 'Dot', small: 'Small dot', big: 'Large dot', ring: 'Ring', target: 'Dot in a ring', initial: 'First letter' };
var MINI_ORDER = Object.keys(MINI), MINI_AUTO = ['dot'];   // every mini icon is a circle; members of a group are told apart by colour
var MINI_COLORS = ['#ffffff', '#111111', '#ffd23f', '#ff4fa3', '#19c3e6', '#7bd957', '#ff7a1a', '#b388ff', '#ff3b3b', '#2b6cff'];
function miniOf(e) {   // a small dot inside the group's icon, unless the author chose another circle (or none)
  var m = e.mini; if (m === 'none') return null; if (m && MINI[m]) return m;
  return 'dot';
}
function drawMini(parent, g, x, y, r, col, name) {
  if (!g || g === 'none') return;
  var m = Math.max(r * 0.52, 1.2), f = 'fill:' + col + ';stroke:none', ln = 'fill:none;stroke:' + col + ';stroke-width:' + Math.max(m * 0.5, 0.75).toFixed(2) + ';stroke-linecap:round', o = { 'pointer-events': 'none', 'class': 'mini' };
  var P = function (pts) {
    return sv('polygon', Object.assign({
      points: pts.map(function (q) { return q[0].toFixed(2) + ',' + q[1].toFixed(2); }).join(' '), style: f
    }, o), parent);
  };
  if (g === 'dot') sv('circle', Object.assign({ cx: x, cy: y, r: m * 0.85, style: f }, o), parent);
  else if (g === 'small') sv('circle', Object.assign({ cx: x, cy: y, r: m * 0.55, style: f }, o), parent);
  else if (g === 'big') sv('circle', Object.assign({ cx: x, cy: y, r: m * 1.2, style: f }, o), parent);
  else if (g === 'ring') sv('circle', Object.assign({ cx: x, cy: y, r: m * 0.9, style: ln }, o), parent);
  else if (g === 'target') {
    sv('circle', Object.assign({ cx: x, cy: y, r: m * 1.2, style: ln }, o), parent);
    sv('circle', Object.assign({ cx: x, cy: y, r: m * 0.42, style: f }, o), parent);
  }
  else if (g === 'initial') {
    var ch = (String(name || '?').match(/[A-Za-z0-9]/) || ['?'])[0].toUpperCase(), tx = sv('text', Object.assign({ x: x, y: y + m * 0.95, 'text-anchor': 'middle', style: 'fill:' + col + ';font-size:' + (m * 2.8).toFixed(2) + 'px;font-weight:700;stroke:none' }, o), parent);
    tx.textContent = ch;
  }
}
function miniColOf(e) { return e.miniColor ? safeColor(e.miniColor, MINI_COLORS[0]) : MINI_COLORS[(e.idx || 0) % MINI_COLORS.length]; }   // (checked: review 2026-12-09 mac/web #10)   // each member of a group gets its own colour unless you chose one
function keyIcon(shape, color, size, mini, miniColor, name) {
  var s = size || 13, svg = sv('svg', { width: s, height: s, viewBox: '0 0 ' + s + ' ' + s, 'aria-hidden': 'true' });
  var g = marker(shape, s / 2, s / 2, s * 0.32, svg); g.setAttribute('style', 'fill:' + color + '; stroke:none');
  if (shape === 'ring') sv('circle', { cx: s / 2, cy: s / 2, r: s * 0.14, 'class': 'mk-hole' }, svg);
  if (mini) drawMini(svg, mini, s / 2, s / 2, s * 0.32, miniColor || 'var(--surface-1)', name);
  return svg;
}
function iconFor(e, size) {
  var s = size || 13, shape = iconOfEnt(e);
  if (e.kind === 'weapon') {
    var svg = sv('svg', { width: s, height: s, viewBox: '0 0 ' + s + ' ' + s, 'aria-hidden': 'true' }), m = marker(shape, s / 2, s / 2, s * 0.27, svg, 'mk w');
    m.setAttribute('style', 'stroke:' + colOf(e)); drawMini(svg, miniOf(e), s / 2, s / 2, s * 0.27, miniColOf(e), e.name); return svg;
  }
  return keyIcon(shape, colOf(e), size, miniOf(e), miniColOf(e), e.name);
}

