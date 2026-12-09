/* ---------- the Cast list ---------- */
function setHint(text) { var el = $('#editbar .hint'); if (el) el.textContent = text; }
function hintText() {
  if (!APP) return 'This is a read-only copy. Open the ' + APP_NAME + ' app to edit.';
  if (!S.armed || !entOf(S.armed)) return 'Pick someone in the Cast list (left) or click a line, then click the chart: the column is the chapter, the row is where they were. Or drag a name from the Cast list onto the chart, and drag any mark to move it (⌥-click a solid mark to remove it). Until you place them again they stay there.';
  var e = entOf(S.armed);
  return e.kind === 'weapon'
    ? 'Placing ' + e.name + ': click a location row for where it was, or click a character’s mark to say who holds it. To move a position, drag its mark (⌥-click a solid mark removes it). Bottom row = gone.'
    : 'Placing ' + e.name + ': click the row of the location they were in, in the chapter column. To move a position, drag its mark (⌥-click a solid mark removes it). Bottom row = gone from here on.';
}
function updateHint() { setHint(hintText()); }
function toggleFollow(id) { S.sel = id; if (S.follow.has(id)) S.follow.delete(id); else S.follow.add(id); render(); buildCast(); }
var visWords = { show: 'Shown', black: 'Shown, blacked out', hide: 'Hidden', out: 'Not in the filter' };
function visState(id) { return S.hiddenEnt.has(id) ? 'hide' : (S.blackEnt.has(id) ? 'black' : 'show'); }   // blacked-out and hidden are separate flags; hidden wins
var toastTimer = null;
function toast(msg) {
  var n = $('#toast');
  n.textContent = msg;
  n.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { n.hidden = true; }, Math.min(15000, Math.max(1900, 1900 + 55 * (String(msg).length - 30))));   // long enough to read: a longer message stays longer (review 2026-12-09 mac/web #36)
}
function selected(key) {
  var e = S.sel ? entOf(S.sel) : null;
  if (!e) toast('Click a character’s line (or a name in the Cast list) first, then press ' + key + '.');
  return e;
}
function afterVisChange(e) { persistPrefs(); derive(); renderAll(); }
function toggleBlackSelected() {   // ⌘B: blacked out <-> in colour
  var e = selected('⌘B'); if (!e) return;
  if (S.hiddenEnt.has(e.id)) { S.hiddenEnt.delete(e.id); S.blackEnt.add(e.id); }
  else if (S.blackEnt.has(e.id)) S.blackEnt.delete(e.id); else S.blackEnt.add(e.id);
  afterVisChange(e); toast(e.name + (S.blackEnt.has(e.id) ? ': blacked out' : ': back in colour'));
}
function toggleHideSelected() {   // ⌘V: hidden <-> shown (a blacked-out character comes back blacked out)
  var e = selected('⌘V'); if (!e) return;
  if (S.hiddenEnt.has(e.id)) S.hiddenEnt.delete(e.id); else S.hiddenEnt.add(e.id);
  afterVisChange(e); toast(e.name + (S.hiddenEnt.has(e.id) ? ': hidden' : (S.blackEnt.has(e.id) ? ': shown, blacked out' : ': shown')));
}
function cycleVis(id) {   // the box in the Cast list: shown -> blacked out -> hidden -> shown
  var s = visState(id);
  if (s === 'show') S.blackEnt.add(id); else if (s === 'black') S.hiddenEnt.add(id); else { S.hiddenEnt.delete(id); S.blackEnt.delete(id); }
  persistPrefs(); derive(); renderAll();
}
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
  var r = anchor.getBoundingClientRect(), w = pop.offsetWidth, hh = pop.offsetHeight;
  if (bare) { pop.style.left = clamp(r.left, 8, innerWidth - w - 8) + 'px'; pop.style.top = clamp(r.bottom + 4, 8, innerHeight - hh - 8) + 'px'; }
  else { pop.style.left = clamp(r.right + 8, 8, innerWidth - w - 8) + 'px'; pop.style.top = clamp(r.top - 10, 8, innerHeight - hh - 8) + 'px'; }
  setTimeout(function () { document.addEventListener('mousedown', popOutside, true); document.addEventListener('keydown', popKey, true); }, 0);
  if (anchor.setAttribute) anchor.setAttribute('aria-expanded', 'true');
  var first = pop.querySelector('.mi:not([disabled]), input, select, textarea, button:not(.x)'); if (first && first.focus) first.focus({ preventScroll: true });   // the keyboard lands in it
  return pop;
}
function setColor(id, hex) {
  var rec = D.entities.filter(function (x) { return x.id === id; })[0]; if (!rec) return;
  if (hex) rec.color = hex.toLowerCase(); else delete rec.color;
  touch({ now: true });
}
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

function clearDropMarks() { qa('.drop-before,.drop-after,.dropin').forEach(function (n) { n.classList.remove('drop-before', 'drop-after', 'dropin'); }); }
function listOf(kind) { return kind === 'weapon' ? D.weapons : D.entities; }
function moveEntityTo(id, groupId, beforeId) {   // the Cast list: rearrange, and change group by dropping on another group
  var e = entOf(id); if (!e) return;
  var list = listOf(e.kind), i = list.findIndex(function (x) { return x.id === id; }); if (i < 0) return;
  var rec = list.splice(i, 1)[0]; rec.group = groupId || '';
  var j = beforeId ? list.findIndex(function (x) { return x.id === beforeId; }) : -1;
  if (j < 0) { var last = -1; list.forEach(function (x, k) { if ((x.group || '') === (groupId || '')) last = k; }); j = last >= 0 ? last + 1 : list.length; }
  list.splice(j, 0, rec); touch({ now: true });
}
function startRename(r, e) {
  var nm = r.querySelector('.nm'); if (!nm || r.querySelector('input.rn')) return;
  var inp = h('input', { type: 'text', 'class': 'rn', value: e.name, maxlength: e.kind === 'weapon' ? 80 : 60, 'aria-label': 'New name for ' + e.name }), done = false;   // characters' names stop at 60, belongings' at 80, as their rename checks say
  var finish = function (ok) {
    if (done) return;
    done = true;
    var v = inp.value.trim();
    if (ok && v && v !== e.name) {
      var res = e.kind === 'weapon' ? renameWeapon(e.id, v, buildCast) : renameEntity(e.id, v, buildCast);
      if (!res) buildCast();
    } else buildCast();
  };
  inp.addEventListener('keydown', function (ev) { ev.stopPropagation(); if (ev.key === 'Enter') finish(true); else if (ev.key === 'Escape') finish(false); });
  inp.addEventListener('click', function (ev) { ev.stopPropagation(); }); inp.addEventListener('dblclick', function (ev) { ev.stopPropagation(); });
  inp.addEventListener('blur', function () { finish(true); });
  r.draggable = false; r.removeAttribute('draggable'); nm.replaceWith(inp); inp.focus(); inp.select();
}
function buildCast() {
  var box = $('#cast'), f = ($('#castSearch').value || '').trim().toLowerCase(), foldKeys = []; box.replaceChildren();
  function membersOf(kind, gid) { return Array.from(kind === 'weapon' ? WEP.values() : ENT.values()).filter(function (e) { return (e.group || '') === gid; }); }
  function row(e, siblings) {
    var counts = e.kind === 'weapon' ? (KEYS_W.get(e.id) || []).length : (KEYS_C.get(e.id) || []).length;
    var r = h('div', { 'class': 'crow' + (S.armed === e.id ? ' armed' : '') + (S.follow.has(e.id) ? ' follow' : '') + (S.hiddenEnt.has(e.id) ? ' off' : '') + (S.blackEnt.has(e.id) ? ' blk' : '') + (S.sel === e.id ? ' sel' : ''), 'data-id': e.id, title: S.edit ? 'Click to pick ' + e.name + ', then click the chart to place them. Double-click to rename; drag to rearrange.' : (APP ? 'Click to select ' + e.name + '. Double-click to rename; drag to rearrange or change group.' : 'Click to follow ' + e.name) });
    var gHid = S.hidden.has(e.kind === 'weapon' ? (e.group || '_w') : e.group), fOut = !!(FILTERSET && !FILTERSET.has(e.id)), outAny = gHid || fOut, inEx = S.extra.has(e.id), noFocus = !!(FOCUS && !FOCUS.set.has(e.id));
    var vs = noFocus ? 'out' : (outAny && !inEx ? 'out' : visState(e.id));   // the box shows what you actually see: not shown because of a filter / group / chapter focus => dashed +
    var why = noFocus ? 'Not in the chapter the chart is focused on (turn that off in Filters ▸ Chart).' : (fOut ? 'Not in the filter you have on. Click to show it too.' : 'Its group is switched off. Click to show just this one.');
    var vb = h('button', { 'class': 'vis ' + vs, type: 'button', 'aria-label': e.name + ': ' + (vs === 'out' ? 'not shown' : visWords[vs]), title: vs === 'out' ? why : (outAny ? 'Added next to the ' + (fOut ? 'filter' : 'hidden group') + ': ' + visWords[vs].toLowerCase() + '. Click: shown, then blacked out, then hidden, then back out of the view.' : visWords[vs] + ' (click to change)') });
    vb.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (noFocus) { toast('Chapter focus is on: only what appears in that chapter shows. Turn it off in Filters ▸ Chart.'); return; }
      if (outAny) {   // next to a filter or a hidden group: not shown -> added (shown) -> blacked out -> hidden -> not shown again
        if (!inEx) { S.extra.add(e.id); S.hiddenEnt.delete(e.id); S.blackEnt.delete(e.id); }
        else {
          var cs = visState(e.id);
          if (cs === 'show') S.blackEnt.add(e.id);
          else if (cs === 'black') S.hiddenEnt.add(e.id);
          else {
            S.extra.delete(e.id);
            S.hiddenEnt.delete(e.id);
            S.blackEnt.delete(e.id);
          }
        }
        persistPrefs(); derive(); renderAll();
      } else cycleVis(e.id);
    });
    vb.addEventListener('keydown', function (ev) { ev.stopPropagation(); });
    if (vs === 'out') r.classList.add('out'); else if (outAny) r.classList.add('extra');
    var sw = h('span', { 'class': 'sw', title: e.kind === 'weapon' ? 'Click to choose a mini icon for ' + e.name : 'Click to choose a colour and a mini icon for ' + e.name }, [iconFor(e, 13)]);
    if (APP) { sw.addEventListener('click', function (ev) { ev.stopPropagation(); openColorPop(e.id, sw); }); keyable(sw, function () { openColorPop(e.id, sw); }); }
    r.appendChild(vb);
    r.appendChild(sw);
    r.appendChild(h('span', { 'class': 'nm', text: e.name, role: 'button', tabindex: '0' }));   // the name is the row's button (a row that is a button holding buttons is flattened for screen readers: review 2026-12-09 mac/web #37)
    r.appendChild(h('span', { 'class': 'ct', text: counts ? String(counts) : '' }));
    var act = function () { if (APP) arm(S.armed === e.id ? null : e.id); else toggleFollow(e.id); };
    if (APP) {
      r.setAttribute('draggable', 'true');
      r.addEventListener('dragstart', function (ev) {
        S.dragEnt = e.id;
        try {
          ev.dataTransfer.setData('text/plain', e.id);
          ev.dataTransfer.effectAllowed = 'copyMove';
        } catch (x) {}
      });
      r.addEventListener('dragend', function () { S.dragEnt = null; clearDropMarks(); moveHighlights(null); moveGhost(null); });
      r.addEventListener('dragover', function (ev) {
        var d = S.dragEnt ? entOf(S.dragEnt) : null; if (!d || d.kind !== e.kind || d.id === e.id) return;
        ev.preventDefault();
        ev.stopPropagation();
        var rc = r.getBoundingClientRect();
        clearDropMarks();
        r.classList.add(ev.clientY < rc.top + rc.height / 2 ? 'drop-before' : 'drop-after');
      });
      r.addEventListener('dragleave', function () { r.classList.remove('drop-before', 'drop-after'); });
      r.addEventListener('drop', function (ev) {
        var d = S.dragEnt ? entOf(S.dragEnt) : null; if (!d || d.kind !== e.kind || d.id === e.id) return; ev.preventDefault(); ev.stopPropagation();
        var rc = r.getBoundingClientRect(), before = ev.clientY < rc.top + rc.height / 2, idx = siblings.indexOf(e), nxt = before ? e : siblings[idx + 1];
        S.dragEnt = null;
        clearDropMarks();
        moveEntityTo(d.id, e.group || '', nxt && nxt.id !== d.id ? nxt.id : (nxt ? (siblings[siblings.indexOf(nxt) + 1] || {}).id : null));
      });
    }
    r.addEventListener('click', function (ev) {
      if (ev.detail >= 2 && APP) {
        startRename(r, e);
        return;
      } act();
      openDetail(e.kind === 'weapon' ? 'weapon' : 'char', e.id);
    });
    r.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        act();
        openDetail(e.kind === 'weapon' ? 'weapon' : 'char', e.id);
      } else if (ev.key === 'F2' && APP) {
        ev.preventDefault();
        startRename(r, e);
      }
    });
    return r;
  }
  function section(g, kind, gid, label, iconEl) {
    var all = membersOf(kind, gid), members = all.filter(function (e) { return !f || e.name.toLowerCase().indexOf(f) >= 0; });
    if (f && !members.length) return;
    // each group is a dropdown: fold it shut with its heading (a search opens every group that matches)
    var key = kind + ':' + gid, folded = !f && !!UI.cfold[key];
    foldKeys.push(key);
    var head = h('div', { 'class': 'ghead' + (folded ? ' fold' : ''), 'data-gid': gid, role: 'button', tabindex: '0', 'aria-expanded': folded ? 'false' : 'true', title: folded ? 'Open ' + label : 'Fold ' + label + ' shut' }, [h('span', { 'class': 'gchev', 'aria-hidden': 'true', text: '▾' }), iconEl, label, h('span', { 'class': 'cnt', text: String(all.length) })]);
    var flip = function () { UI.cfold[key] = !UI.cfold[key]; persistPrefs(); buildCast(); };
    head.addEventListener('click', flip);
    head.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        flip();
      }
    });
    if (APP) {
      head.addEventListener('dragover', function (ev) {
        var d = S.dragEnt ? entOf(S.dragEnt) : null;
        if (!d || d.kind !== kind) return;
        ev.preventDefault();
        clearDropMarks();
        head.classList.add('dropin');
      });
      head.addEventListener('dragleave', function () { head.classList.remove('dropin'); });
      head.addEventListener('drop', function (ev) {
        var d = S.dragEnt ? entOf(S.dragEnt) : null;
        if (!d || d.kind !== kind) return;
        ev.preventDefault();
        S.dragEnt = null;
        clearDropMarks();
        moveEntityTo(d.id, gid, null);
      });
    }
    box.appendChild(head); if (!folded) members.forEach(function (e) { box.appendChild(row(e, members)); });
  }
  CGROUPS.forEach(function (g) { section(g, 'char', g.id, g.label, keyIcon(g.icon, gcolor(g), 11)); });
  var wi = sv('svg', { width: 11, height: 11, viewBox: '0 0 11 11', 'aria-hidden': 'true' }); marker('diamond', 5.5, 5.5, 3, wi, 'mk w');
  WGROUPS.forEach(function (g) { var ic = keyIcon(g.icon, gcolor(g), 11); section(g, 'weapon', g.id, g.label, ic); });
  if (!WGROUPS.length || membersOf('weapon', '').length) section(null, 'weapon', '', WGROUPS.length ? 'Belongings (no group)' : 'Belongings', wi);
  var fb = $('#castFoldAll');
  if (fb) {
    var allShut = foldKeys.length > 0 && foldKeys.every(function (k) { return UI.cfold[k]; });
    fb.textContent = allShut ? 'Open all' : 'Close all';
    fb.hidden = foldKeys.length < 2;
    fb.onclick = function () {
      if (allShut) foldKeys.forEach(function (k) { delete UI.cfold[k]; });
      else foldKeys.forEach(function (k) { UI.cfold[k] = true; });
      persistPrefs();
      buildCast();
    };
  }
  if (!box.children.length) box.appendChild(h('div', { 'class': 'muted', text: f ? 'Nobody matches “' + f + '”.' : 'No characters or belongings yet. Use Characters… or Belongings… in the Elements menu (top bar).' }));
}
$('#castSearch').addEventListener('input', buildCast);

