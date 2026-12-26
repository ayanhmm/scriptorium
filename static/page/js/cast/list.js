
function clearDropMarks() { qa('.drop-before,.drop-after,.dropin').forEach(function (n) { n.classList.remove('drop-before', 'drop-after', 'dropin'); }); }
function listOf(kind) { return kind === 'weapon' ? D.weapons : D.entities; }
function openCastGroupOf(id) {   // what someone just added, moved or arrived on is never hidden in a folded group
  var e = entOf(id); if (!e) return;
  var key = e.kind + ':' + (e.group || '');
  if (UI.cfold[key] !== false) { UI.cfold[key] = false; persistPrefs(); if ($('#cast')) buildCast(); }
}
function moveEntityTo(id, groupId, beforeId) {   // the Cast list: rearrange, and change group by dropping on another group
  var e = entOf(id); if (!e) return;
  var list = listOf(e.kind), i = list.findIndex(function (x) { return x.id === id; }); if (i < 0) return;
  var rec = list.splice(i, 1)[0]; rec.group = groupId || '';
  var j = beforeId ? list.findIndex(function (x) { return x.id === beforeId; }) : -1;
  if (j < 0) { var last = -1; list.forEach(function (x, k) { if ((x.group || '') === (groupId || '')) last = k; }); j = last >= 0 ? last + 1 : list.length; }
  list.splice(j, 0, rec); touch({ now: true });
  openCastGroupOf(id);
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
  var box = $('#cast'), f = ($('#castSearch').value || '').trim().toLowerCase(), foldKeys = [], wasAt = {};
  qa('.cgrows', box).forEach(function (l) { if (l.scrollTop) wasAt[l.getAttribute('data-key')] = l.scrollTop; });   // each group's list keeps its place when the cast is drawn again
  box.replaceChildren();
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
    var all = membersOf(kind, gid), members = sortNamed(all.filter(function (e) { return !f || e.name.toLowerCase().indexOf(f) >= 0; }), sortChoice('cast'), function (e) { return e.name; });   // (Sort shows them in another order; the story keeps its own)
    if (f && !members.length) return;
    // each group is a dropdown: fold it shut with its heading (a search opens every group that matches)
    var key = kind + ':' + gid, folded = !f && UI.cfold[key] !== false;   // (folded unless opened: state.js)
    foldKeys.push(key);
    var head = h('div', { 'class': 'ghead' + (folded ? ' fold' : ''), 'data-gid': gid, role: 'button', tabindex: '0', 'aria-expanded': folded ? 'false' : 'true', title: folded ? 'Open ' + label : 'Fold ' + label + ' shut' }, [h('span', { 'class': 'gchev', 'aria-hidden': 'true', text: '▾' }), iconEl, label, h('span', { 'class': 'cnt', text: String(all.length) })]);
    var flip = function () { UI.cfold[key] = !folded; persistPrefs(); buildCast(); };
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
    box.appendChild(head); if (folded) return;
    var list = h('div', { 'class': 'cgrows cap-list', role: 'group', 'aria-label': label, 'data-key': key });   // a group shows 10 rows at a time (js/shell/long-lists.js)
    members.forEach(function (e) { list.appendChild(row(e, members)); });
    box.appendChild(list);
    if (wasAt[key]) { capOne(list); list.scrollTop = wasAt[key]; }
  }
  CGROUPS.forEach(function (g) { section(g, 'char', g.id, g.label, keyIcon(g.icon, gcolor(g), 11)); });
  var wi = sv('svg', { width: 11, height: 11, viewBox: '0 0 11 11', 'aria-hidden': 'true' }); marker('diamond', 5.5, 5.5, 3, wi, 'mk w');
  WGROUPS.forEach(function (g) { var ic = keyIcon(g.icon, gcolor(g), 11); section(g, 'weapon', g.id, g.label, ic); });
  if (!WGROUPS.length || membersOf('weapon', '').length) section(null, 'weapon', '', WGROUPS.length ? 'Belongings (no group)' : 'Belongings', wi);
  var ct = $('#castTools'), sb = ct && !ct.querySelector('.pm-menu[open]') ? pageMenuButton('sort', 'cast', buildCast) : null;   // Sort, beside Close all
  if (ct && !ct.querySelector('.pm-menu[open]')) { var was = ct.querySelector('.pm-menu'); if (was) was.remove(); if (sb) ct.appendChild(sb); }
  var fb = $('#castFoldAll');
  if (fb) {
    var allShut = foldKeys.length > 0 && foldKeys.every(function (k) { return UI.cfold[k] !== false; });
    fb.textContent = allShut ? 'Open all' : 'Close all';
    fb.hidden = foldKeys.length < 2;
    fb.onclick = function () {
      foldKeys.forEach(function (k) { UI.cfold[k] = !allShut; });   // open is saved as open: a group with no entry starts folded
      persistPrefs();
      buildCast();
    };
  }
  if (!box.children.length) box.appendChild(h('div', { 'class': 'muted', text: f ? 'Nobody matches “' + f + '”.' : 'No characters or belongings yet. Use Characters… or Belongings… under Elements in the left menu.' }));
}
$('#castSearch').addEventListener('input', buildCast);

