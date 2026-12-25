var popAnchor = null;
function closePop() {
  var o = $('#colPop'), had = o && o.contains(document.activeElement);
  if (o) o.remove();
  if (popAnchor) { popAnchor.setAttribute('aria-expanded', 'false'); if (had && popAnchor.focus) popAnchor.focus(); }   // focus back where it was
  popAnchor = null;
  document.removeEventListener('mousedown', popOutside, true);
  document.removeEventListener('keydown', popKey, true);
}
function popOutside(ev) {
  var o = $('#colPop');
  if (o && !o.contains(ev.target) && !(popAnchor && popAnchor.contains && popAnchor.contains(ev.target))) closePop();
}
function popKey(ev) {
  if (ev.key === 'Escape') { ev.stopPropagation(); closePop(); return; }
  var pop = $('#colPop'); if (!pop || !pop.classList.contains('menu') || (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp')) return;
  var items = qa('.mi', pop).filter(function (x) { return !x.disabled && x.offsetParent !== null; }); if (!items.length) return;
  var i = items.indexOf(document.activeElement); ev.preventDefault(); ev.stopPropagation();
  items[(i + (ev.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus();   // up and down through the menu, round the ends
}
function openPop(anchor, title, fill, wide, bare) {   // bare: a light dropdown menu under the button, with no title bar
  closePop(); refreshBase(); popAnchor = anchor;
  var pop = h('div', { id: 'colPop', role: bare ? 'menu' : 'dialog', 'aria-label': title || 'Menu' }), close = h('button', { 'class': 'x', type: 'button', 'aria-label': 'Close', text: '✕' });
  close.addEventListener('click', closePop); if (bare) pop.classList.add('menu'); else pop.appendChild(h('h3', {}, [h('span', { text: title }), close]));
  if (wide) pop.style.width = '300px';
  fill(pop);
  (document.querySelector('dialog[open]') || document.body).appendChild(pop);   // inside an open dialog, or it would hide behind it
  placePop();
  setTimeout(function () { document.addEventListener('mousedown', popOutside, true); document.addEventListener('keydown', popKey, true); }, 0);
  if (anchor.setAttribute) anchor.setAttribute('aria-expanded', 'true');
  var first = pop.querySelector('.mi:not([disabled]), input, select, textarea, button:not(.x)'); if (first && first.focus) first.focus({ preventScroll: true });   // the keyboard lands in it
  return pop;
}
function placePop() {   // beside what it belongs to; called again when that moves (a scroll, a card dragged with its menu open)
  var pop = $('#colPop'), anchor = popAnchor; if (!pop || !anchor || !anchor.isConnected) return;
  var bare = pop.classList.contains('menu'), r = anchor.getBoundingClientRect(), w = pop.offsetWidth, hh = pop.offsetHeight;
  if (bare && anchor.closest && anchor.closest('#rail')) { pop.style.left = $('#rail').getBoundingClientRect().right + 8 + 'px'; pop.style.top = clamp(r.bottom - hh, 8, innerHeight - hh - 8) + 'px'; }   // a button of the left menu opens its menu beside it
  else if (bare) { pop.style.left = clamp(r.left, 8, innerWidth - w - 8) + 'px'; pop.style.top = clamp(r.bottom + 4, 8, innerHeight - hh - 8) + 'px'; }
  else { pop.style.left = clamp(r.right + 8, 8, innerWidth - w - 8) + 'px'; pop.style.top = clamp(r.top - 10, 8, innerHeight - hh - 8) + 'px'; }
}
document.addEventListener('scroll', function (ev) { var pop = $('#colPop'); if (pop && !pop.contains(ev.target) && ev.target.contains && ev.target.contains(popAnchor)) placePop(); }, true);
window.addEventListener('resize', placePop);
function hexRow(pop, cur, apply) {
  var hexIn = h('input', { type: 'text', placeholder: '#rrggbb', maxlength: 7, 'aria-label': 'Colour as #rrggbb', value: cur || '' }), pick = h('input', { type: 'color', 'aria-label': 'Pick a colour', value: cur || '#888888' }), go = h('button', { 'class': 'btn small', type: 'button', text: 'Set' });
  var run = function (v) {
    v = (v || '').trim();
    if (v && v[0] !== '#') v = '#' + v;
    if (HEXRE.test(v)) apply(v.toLowerCase());
    else hexIn.style.borderColor = 'var(--critical)';
  };
  go.addEventListener('click', function () { run(hexIn.value); });
  hexIn.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') run(hexIn.value); });
  pick.addEventListener('change', function () { run(pick.value); });
  pop.appendChild(h('div', { 'class': 'row' }, [hexIn, pick, go]));
}
function setItemField(id, field, val) {
  var e = entOf(id); if (!e) return; var rec = (e.kind === 'weapon' ? D.weapons : D.entities).filter(function (x) { return x.id === id; })[0]; if (!rec) return;
  if (val) rec[field] = val; else delete rec[field]; touch({ now: true });
}
function openColorPop(id, anchor) {   // the icon beside a name: the character's own colour, and the mini icon drawn inside the group's icon
  var e0 = entOf(id); if (!e0) return;
  openPop(anchor, e0.name, function (pop) {
    pop.style.maxHeight = '84vh'; pop.style.overflow = 'auto'; var box = h('div'); pop.appendChild(box);
    var paint = function () {
      var e = entOf(id); if (!e) { closePop(); return; } box.replaceChildren(); var isW = e.kind === 'weapon', cur = (e.color || '').toLowerCase();
      if (!isW) {
        box.appendChild(h('div', { 'class': 'small', text: cur ? 'Custom colour: ' + cur : 'Using the default shade of ' + GBY[e.group].label + '.' }));
        var grid = h('div', { 'class': 'grid' });
        [-0.24, -0.12, 0, 0.12, 0.24].forEach(function (off) {
          for (var s = 1; s <= 8; s++) {
            var hx = slotHex(s, off); if (!hx) continue;
            var b = h('button', { type: 'button', title: hx, 'aria-label': 'Colour ' + hx, style: 'background:' + hx }); if (hx === cur) b.className = 'cur';
            b.addEventListener('click', function (hx2) { return function () { setItemField(id, 'color', hx2); paint(); }; }(hx)); grid.appendChild(b);
          }
        });
        box.appendChild(grid); hexRow(box, cur, function (v) { setItemField(id, 'color', v); paint(); });
        var dflt = h('button', { 'class': 'btn small', type: 'button', text: 'Use the group’s shade' });
        dflt.disabled = !cur;
        dflt.addEventListener('click', function () {
          setItemField(id, 'color', '');
          paint();
        });
        box.appendChild(h('div', { 'class': 'row' }, [dflt]));
      } else box.appendChild(h('div', { 'class': 'small', text: 'A belonging takes its group’s colour and icon (Groups…).' }));
      // the mini icon
      var auto = MINI_AUTO[(e.idx || 0) % MINI_AUTO.length], chosen = e.mini || '';
      box.appendChild(h('div', { 'class': 'small', style: 'margin-top:12px;font-weight:600;color:var(--text-primary)', text: 'Mini icon inside the main icon' }));
      box.appendChild(h('div', { 'class': 'small', text: chosen ? (chosen === 'none' ? 'No mini icon.' : 'You chose: ' + MINI[chosen] + '.') : 'Automatic: a dot (each member of a group gets its own colour instead).' }));
      var mg = h('div', { 'class': 'minis' }), baseCol = colOf(e), shape = iconOfEnt(e);
      MINI_ORDER.forEach(function (g) {
        var b = h('button', { type: 'button', title: MINI[g], 'aria-label': MINI[g] }); if ((chosen || auto) === g) b.className = 'cur';
        var prev = isW ? (function () {
          var sv0 = sv('svg', { width: 24, height: 24, viewBox: '0 0 24 24', 'aria-hidden': 'true' }), mm = marker(shape, 12, 12, 8, sv0, 'mk w');
          mm.setAttribute('style', 'stroke:' + baseCol);
          drawMini(sv0, g === 'none' ? null : g, 12, 12, 8, miniColOf(e), e.name);
          return sv0;
        })() : keyIcon(shape, baseCol, 24, g === 'none' ? null : g, e.miniColor, e.name);
        b.appendChild(prev); b.addEventListener('click', function () { setItemField(id, 'mini', g); paint(); }); mg.appendChild(b);
      });
      box.appendChild(mg);
      var au = h('button', { 'class': 'btn small', type: 'button', text: 'Automatic' });
      au.disabled = !chosen;
      au.addEventListener('click', function () {
        setItemField(id, 'mini', '');
        paint();
      });
      box.appendChild(h('div', { 'class': 'row' }, [au]));
      box.appendChild(h('div', { 'class': 'small', style: 'margin-top:8px', text: 'Mini icon colour: ' + (e.miniColor ? e.miniColor : 'automatic (' + miniColOf(e) + ', one for each member of the group)') }));
      var cr = h('div', { 'class': 'row' }), mkc = function (label, val, bg) {
        var b = h('button', { 'class': 'btn small', type: 'button', text: label, title: label || val, 'aria-label': label || val, style: bg ? 'background:' + bg + ';color:' + (val === '#ffffff' ? '#111' : '#fff') + (label ? '' : ';min-width:28px;height:26px') : '' });
        b.addEventListener('click', function () {
          setItemField(id, 'miniColor', val);
          paint();
        });
        cr.appendChild(b);
      };
      mkc('Auto', '', null); MINI_COLORS.forEach(function (c) { mkc('', c, c); }); box.appendChild(cr);
      hexRow(box, e.miniColor || '', function (v) { setItemField(id, 'miniColor', v); paint(); });
    };
    paint();
  }, true);
}
function openGroupColor(g, anchor) {   // a group's colour: a palette slot (follows light/dark) or your own
  openPop(anchor, 'Colour of “' + g.label + '”', function (pop) {
    pop.appendChild(h('div', { 'class': 'small', text: 'Palette colours follow light and dark mode; or choose your own.' }));
    var grid = h('div', { 'class': 'grid' });
    for (var s = 1; s <= 8; s++) {
      var b = h('button', { type: 'button', title: 'Palette colour ' + s, 'aria-label': 'Palette colour ' + s, style: 'background:var(--s' + s + ')' });
      if (!g.color && g.slot === s) b.className = 'cur';
      b.addEventListener('click', function (s2) {
        return function () {
          g.slot = s2;
          g.color = '';
          touch({ now: true });
          closePop();
          refreshGroups();
        };
      }(s));
      grid.appendChild(b);
    }
    var nb = h('button', { type: 'button', title: 'Neutral grey', 'aria-label': 'Neutral grey', style: 'background:var(--text-secondary)' });
    if (!g.color && !g.slot) nb.className = 'cur';
    nb.addEventListener('click', function () { g.slot = 0; g.color = ''; touch({ now: true }); closePop(); refreshGroups(); }); grid.appendChild(nb);
    pop.appendChild(grid); hexRow(pop, g.color, function (v) { g.color = v; touch({ now: true }); closePop(); refreshGroups(); });
  });
}
function openIconPop(g, anchor) {   // the catalogue of icons
  openPop(anchor, 'Icon for “' + g.label + '”', function (pop) {
    var grid = h('div', { 'class': 'icons' });
    ICON_ORDER.forEach(function (name) {
      var b = h('button', { type: 'button', title: ICONS[name].label, 'aria-label': ICONS[name].label });
      b.appendChild(keyIcon(name, gcolor(g), 22));
      if (name === g.icon) b.className = 'cur';
      b.addEventListener('click', function () { g.icon = name; touch({ now: true }); closePop(); refreshGroups(); }); grid.appendChild(b);
    });
    pop.appendChild(grid);
  }, true);
}
function refreshGroups() { if ($('#dlgGroups').open) fillGroups(); }
