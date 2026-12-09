/* ---------- each view has its own address in a browser: ?view=chart | scenes | connections | table | writing, so Back and Forward move between views ---------- */
var NAV = true, viewTimer = 0;   // NAV: the page is setting a view from the address (start, Back, Forward), which must not add a history entry
var VIEW_KEYS = { chart: 'chart', scenes: 'scenes', connections: 'rel', table: 'table', writing: 'write' };   // address value -> goView() name
function viewKey() { return WR ? 'writing' : S.rel ? 'connections' : S.board ? 'scenes' : S.table ? 'table' : 'chart'; }
function viewHref(k) { var u = new URL(location.href); u.searchParams.set('view', k); return u.pathname + u.search + u.hash; }
function viewOfAddress() { var v = new URLSearchParams(location.search).get('view'); return v && VIEW_KEYS.hasOwnProperty(v) ? v : 'chart'; }
// one change of view runs several steps: only where it ends up is recorded
function scheduleViewUrl() {
  if (!SERVER || NAV) return;
  clearTimeout(viewTimer);
  viewTimer = setTimeout(syncViewUrl, 0);
}
function syncViewUrl() {
  if (!SERVER || NAV) return;
  var k = viewKey();
  if (k !== new URLSearchParams(location.search).get('view')) {
    try { history.pushState({ tlView: k }, '', viewHref(k)); } catch (e) {}
  }
}
function applyViewAddress() {   // show the view the address names (the page just opened, or Back / Forward was pressed)
  var want = viewOfAddress(); NAV = true;
  try { goView(VIEW_KEYS[want]); } catch (e) {}
  NAV = false;
  // it could not be shown (no scenes to write, say): the address says what is really on screen
  var got = viewKey();
  if (got !== want) {
    try { history.replaceState({ tlView: got }, '', viewHref(got)); } catch (e) {}
  }
}
function goView(v) {   // one of the main views: chart, scenes board, relationships, table, writing
  if (v !== 'write' && WR) leaveWriting();
  if (v === 'chart') { if (S.board) setBoard(false); if (S.rel) setRel(false); if (S.table) setTable(false); }
  else if (v === 'scenes') { if (!S.board) setBoard(true); }
  else if (v === 'rel') { if (!S.rel) setRel(true); }
  else if (v === 'table') { if (!S.table) setTable(true); }
  else if (v === 'write') { if (!WR && needAddon('writing-desk')) enterWriting(); }
  updateViewBtn();
}
function openFileMenu(anchor) {   // in a browser there is no menu bar: the File menu lives here, grouped like the Mac app's (Export, Import, Compile and Autosave open to the side)
  var autos = [[0, 'Off'], [2, 'Every 2 Minutes'], [5, 'Every 5 Minutes'], [10, 'Every 10 Minutes']].map(function (a) {
    return [tick(AUTO.min === a[0]) + a[1], function () { setAutosave(a[0]); }];
  });
  var items = [['Review Unsaved Changes…', openReview],
    ['Autosave', autos],
    ['Rename Story…', renameStory],
    null,
    ['Export', [['Export a Copy…', exportCopy], ['Export a Viewable Application Copy…', exportViewable], ['Export Story Bible or Script…', openBible]]],
    ['Import', [['Import a Copy…', function () { $('#fileIn').click(); }], ['Import Agent Suggestions…', openSuggestions]]],
    ['Compile', [['Compile to Manuscript (Reading Order)…', function () { compileManuscript('read'); }], ['Compile to Manuscript (Chronological Order)…', function () { compileManuscript('chrono'); }]]]];
  openPop(anchor, 'File', function (pop) {
    items.forEach(function (it) {
      if (!it) { pop.appendChild(h('div', { 'class': 'msep', role: 'separator' })); return; }
      if (typeof it[1] === 'function') { pop.appendChild(menuItem(it[0], function () { closePop(); it[1](); })); return; }
      pop.appendChild(subMenuItem(it[0], it[1]));
    });
  }, false, true);
}
function subMenuItem(label, list) {   // a line of a dropdown menu that opens its own list to the side (on hover, click or the right arrow key)
  var shutT = 0, wrap = h('div', { 'class': 'msub' }), b = menuItem(label, function () { open(); }), panel = h('div', { 'class': 'msubp', role: 'menu', 'aria-label': label });
  b.classList.add('hassub');
  b.setAttribute('aria-haspopup', 'menu');
  b.setAttribute('aria-expanded', 'false');
  b.appendChild(h('span', { 'class': 'subarrow', text: '▸', 'aria-hidden': 'true' }));
  list.forEach(function (x) { panel.appendChild(menuItem(x[0], function () { closePop(); x[1](); })); });
  var open = function () {
    Array.prototype.forEach.call(document.querySelectorAll('#colPop .msubp.open'), function (o) {
      if (o !== panel) {
        o.classList.remove('open');
        o.previousSibling.setAttribute('aria-expanded', 'false');
      }
    });
    panel.classList.add('open'); b.setAttribute('aria-expanded', 'true');
    // touching the line, so the pointer can cross into it
    clearTimeout(shutT);
    var r = b.getBoundingClientRect(), w = panel.offsetWidth, hh = panel.offsetHeight, left = r.right - 2;
    if (left + w > innerWidth - 8) left = Math.max(8, r.left - w + 2);   // no room on the right: open to the left
    panel.style.left = left + 'px'; panel.style.top = Math.max(8, Math.min(r.top - 6, innerHeight - hh - 8)) + 'px';
  };
  var shut = function () { clearTimeout(shutT); panel.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); };
  // a moment's grace, for a pointer on its way into the list
  wrap.addEventListener('mouseenter', open);
  wrap.addEventListener('mouseleave', function () {
    clearTimeout(shutT);
    shutT = setTimeout(shut, 220);
  });
  b.addEventListener('keydown', function (ev) {
    if (ev.key === 'ArrowRight' || ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      open();
      var f = panel.querySelector('button');
      if (f) f.focus();
    }
  });
  panel.addEventListener('keydown', function (ev) { if (ev.key === 'ArrowLeft') { ev.preventDefault(); shut(); b.focus(); } });
  wrap.appendChild(b); wrap.appendChild(panel); return wrap;
}
function openToolsMenu(anchor) {   // the same tools as the editing bar, always at hand
  var items = [['＋ Add a chapter', function () { addMoment(); }], ['Chapters…', openMoments], ['Locations…', openPlaces], ['Storylines…', openPlotlines], ['Characters…', openChars], ['Belongings…', openWeapons], ['Groups…', openGroups], ['Columns…', openAllColumns]];
  openPop(anchor, 'Elements', function (pop) {
    items.forEach(function (it) {
      pop.appendChild(menuItem(it[0], function () {
        closePop();
        it[1]();
      }));
    });
  }, false, true);
}
function openViewMenu(anchor) {
  openPop(anchor, 'View', function (pop) {
    [['chart', 'Timeline Chart', ''], ['scenes', 'Scene Board', '⌘J'], ['rel', 'Connections', ''], ['table', 'Table View', '⌘T'], ['write', 'Writing Desk', '⌥⌘W']].forEach(function (v) {
      var on = viewName() === v[1];
      pop.appendChild(menuItem(tick(on) + v[1] + (v[2] ? '    ' + v[2] : ''), function () {
        closePop();
        goView(v[0]);
      }, { cur: on }));
    });
    pop.appendChild(h('div', { 'class': 'msep', role: 'separator' }));   // light or dark: also in the Mac app's View menu; a browser has only this one
    var cur = document.documentElement.getAttribute('data-theme') || 'system';
    pop.appendChild(subMenuItem('Appearance', [['system', 'Match System'], ['light', 'Light'], ['dark', 'Dark']].map(function (t) {
      return [tick(cur === t[0]) + t[1], function () { setTheme(t[0]); }];
    })));
  }, false, true);
}
function pinchZoom(host, o) {   // pinch (Safari's gesture events) and ctrl + scroll zoom an area: o.get() the zoom now, o.set(z, ev) sets it, o.pow and o.k how fast, o.when() whether it is on now
  var base = 1, wt = 0, on = o.when || function () { return true; };
  host.addEventListener('gesturestart', function (ev) { if (!on()) return; ev.preventDefault(); base = o.get(); }, { passive: false });
  host.addEventListener('gesturechange', function (ev) {
    if (!on()) return;
    ev.preventDefault();
    o.set(base * Math.pow(ev.scale, o.pow), ev);
  }, { passive: false });
  host.addEventListener('gestureend', function (ev) { if (!on()) return; ev.preventDefault(); persistPrefs(); }, { passive: false });
  host.addEventListener('wheel', function (ev) {
    if (!on() || !ev.ctrlKey) return;
    ev.preventDefault();
    o.set(o.get() * Math.exp(-ev.deltaY * o.k), ev);
    clearTimeout(wt);
    wt = setTimeout(persistPrefs, 200);
  }, { passive: false });
}
// a − / + button of a zoom control
function zoomBtn(txt, title, fn) {
  var b = h('button', { 'class': 'btn small', type: 'button', title: title, 'aria-label': title, text: txt });
  b.addEventListener('click', fn);
  return b;
}
function addPlotline(name) {
  name = (name || '').trim().slice(0, 60);
  if (!name) return null;
  var ex = D.plotlines.filter(function (x) { return x.name.toLowerCase() === name.toLowerCase(); })[0];
  if (ex) return ex;
  var pl = { id: newId('pl'), name: name, color: ARC_COLORS[D.plotlines.length % ARC_COLORS.length] }; D.plotlines.push(pl); touch({ now: true }); return pl;
}
function removePlotline(id) {
  var used = plotlineUses(id);
  var pl = plotOf(id);
  if (!pl || (used && !confirm('Remove the storyline “' + pl.name + '”? It is on ' + used + ' scene' + (used > 1 ? 's' : '') + '; they stay, just without it. (Undo brings it back.)'))) return false;
  D.plotlines = D.plotlines.filter(function (x) { return x.id !== id; });
  eachScene(function (sc) {
    if (sc.plotlines) {
      sc.plotlines = sc.plotlines.filter(function (x) { return x !== id; });
      if (!sc.plotlines.length) delete sc.plotlines;
    }
  });
  touch({ now: true }); return true;
}
function fillPlotlines() {
  var dlg = $('#dlgPlotlines'), sh = dlgShell(dlg, 'Storylines'), body = sh.body;
  body.appendChild(h('p', { 'class': 'muted', text: 'A storyline is a thread that runs through the story (“The main plot”, “A rivalry”…). Put a scene on one or several from the scene’s “＋ Storyline” button; the scenes board shows them as coloured edges and can show just one storyline.' }));
  var tb = h('table', { 'class': 'ed' }); tableHead(tb, ['Colour', 'Name', 'Description (shown when you hover the storyline)', '', 'Scenes', '']);
  var tbody = h('tbody');
  D.plotlines.forEach(function (pl, i) {
    var used = plotlineUses(pl.id);
    var col = h('input', { type: 'color', value: pl.color, 'aria-label': 'Colour of ' + pl.name }), nm = h('input', { type: 'text', value: pl.name, maxlength: 60, 'aria-label': 'Storyline name' });
    col.addEventListener('change', function () { pl.color = col.value.toLowerCase(); touch({ now: true }); });
    nm.addEventListener('change', function () {
      var v = nm.value.trim();
      if (!v) {
        nm.value = pl.name;
        return;
      } pl.name = v.slice(0, 60);
      touch({ now: true });
    });
    var del = removeBtn(function () { if (removePlotline(pl.id)) fillPlotlines(); });
    var dsc = h('input', { type: 'text', value: pl.desc || '', maxlength: 400, placeholder: 'What this storyline is about…', 'aria-label': 'Description of ' + pl.name, style: 'width:100%;min-width:180px' });
    dsc.addEventListener('change', function () {
      var v = dsc.value.trim();
      if (v) pl.desc = v.slice(0, 400);
      else delete pl.desc;
      touch({ now: true });
    });
    tbody.appendChild(h('tr', {}, [h('td', {}, [col]), h('td', {}, [nm]), h('td', {}, [dsc]), h('td', { style: 'white-space:nowrap' }, moveButtons(D.plotlines, i, fillPlotlines)), h('td', { 'class': 'muted', text: used ? String(used) : '' }), h('td', {}, [del])]));
  });
  tb.appendChild(tbody); body.appendChild(tb);
  if (!D.plotlines.length) body.appendChild(h('p', { 'class': 'muted', text: 'No storylines yet.' }));
  var nn = h('input', { type: 'text', placeholder: 'New storyline', maxlength: 60, 'aria-label': 'New storyline' }), nb = h('button', { 'class': 'btn', type: 'button', text: 'Add' });
  addRow(nn, nb, function () { if (addPlotline(nn.value)) fillPlotlines(); });
  body.appendChild(h('div', { 'class': 'addrow' }, [nn, nb])); sh.restore();
}
function openPlotlines() { if (!APP) return; fillPlotlines(); showDlg('#dlgPlotlines'); }
function startSceneDrag(ev, grip, sc, scenes, body) {   // drag a scene by its handle: a line shows where it will land
  if (ev.button !== 0) return; ev.preventDefault();
  var cards = Array.prototype.slice.call(body.querySelectorAll('.ncard.scene')), from = scenes.indexOf(sc), me = cards[from], line = h('div', { 'class': 'dropline' }), ins = from, moved = false, y0 = ev.clientY;
  try { grip.setPointerCapture(ev.pointerId); } catch (e) {}
  document.body.appendChild(line); line.hidden = true;
  var place = function (y) {
    var n = 0; cards.forEach(function (c) { var r = c.getBoundingClientRect(); if (r.top + r.height / 2 < y) n++; }); ins = n;
    var ref = cards[Math.min(n, cards.length - 1)].getBoundingClientRect(), top = n >= cards.length ? ref.bottom + 3 : ref.top - 5;
    line.style.left = ref.left + 'px'; line.style.width = ref.width + 'px'; line.style.top = top + 'px'; line.hidden = false;
  };
  var move = function (e) {
    if (!moved && Math.abs(e.clientY - y0) < 4) return;
    if (!moved) {
      moved = true;
      me.classList.add('dragging');
      document.body.style.cursor = 'grabbing';
    } place(e.clientY);
  };
  var end = function (e, cancel) {
    grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', cancelUp);
    try { grip.releasePointerCapture(ev.pointerId); } catch (x) {} line.remove(); document.body.style.cursor = ''; me.classList.remove('dragging');
    if (cancel || !moved) return; var to = ins > from ? ins - 1 : ins; if (to === from) return;
    scenes.splice(from, 1); scenes.splice(to, 0, sc); DT.flashScene = sc.id; touch(SCENEV ? {} : { noRender: true }); buildDetailBody();
  };
  var up = function (e) { end(e, false); }, cancelUp = function (e) { end(e, true); };
  grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', cancelUp);
}
function allFolds(kind, id) {   // every scene and side note of an entry: they start folded shut (opening one, jumping to it or writing in it opens it)
  var out = new Set(), e = D.details && D.details[kind + ':' + id]; if (!e) return out;
  entryScenes(e, function (sc, t) { out.add(sc.id); });
  (e.notes || []).forEach(function (n) { out.add(n.id); });
  return out;
}
function bodyPlot(body, tb, info) {
  var kind = DT.kind, id = DT.id, en = dEntry(kind, id, APP);
  if (!en) { body.appendChild(h('div', { 'class': 'muted', text: '(no plot written yet)' })); return; }
  var scenes = scenesOf(en, tb, APP), editing = APP && (DT.editPlot || !scenes.length), save = function () { touch({ noRender: true }); }, saveS = function () { touch(SCENEV ? {} : { noRender: true }); };
  var bar = h('div', { 'class': 'bar' });
  if (APP) {
    var tg = h('button', { 'class': 'btn small', type: 'button', text: editing && scenes.length ? 'Done' : 'Edit scenes' });
    if (!scenes.length) tg.hidden = true;
    tg.addEventListener('click', function () { DT.editPlot = !DT.editPlot; buildDetailBody(); }); bar.appendChild(tg);
    var add = h('button', { 'class': 'btn small', type: 'button', text: '＋ Add a scene' });
    add.addEventListener('click', function () {
      if (!roomForScene(scenes)) return;
      var sid = nextId(scenes, 's');
      scenes.push({ id: sid, title: 'Scene ' + (scenes.length + 1), text: '', t: newSceneTime(id, scenes.length) });
      DT.editPlot = true;
      DT.focusScene = sid;
      saveS();
      buildDetailBody();
    });
    bar.appendChild(add);
  }
  if (scenes.length > 1) {
    var allClosed = scenes.every(function (s) { return DT.closed.has(s.id); }), co = h('button', { 'class': 'btn small', type: 'button', text: allClosed ? 'Open all' : 'Close all' });
    co.addEventListener('click', function () {
      if (allClosed) DT.closed.clear();
      else scenes.forEach(function (s) { DT.closed.add(s.id); });
      buildDetailBody();
    });
    bar.appendChild(co);
  }
  body.appendChild(bar);
  if (!scenes.length) body.appendChild(h('div', { 'class': 'muted', text: 'No scenes yet. A plot is a list of scenes, each with its own heading that you can fold away. Press “＋ Add a scene” to start.' }));
  scenes.forEach(function (sc, i) {
    var closed = DT.closed.has(sc.id), card = h('div', { 'class': 'ncard scene' + (WR && WR.sid === sc.id ? ' wr' : ''), 'data-sid': sc.id }), head = h('div', { 'class': 'nh scenehead' });
    var tgl = h('button', { 'class': 'btn small', type: 'button', 'aria-expanded': closed ? 'false' : 'true', 'aria-label': (closed ? 'Open ' : 'Fold ') + (sc.title || 'scene ' + (i + 1)), text: closed ? '▸' : '▾' });
    if (APP && scenes.length > 1) {   // drag this handle to move the scene up or down
      var grip = h('span', { 'class': 'sgrip', role: 'button', 'aria-label': 'Drag to reorder the scene', title: 'Drag to move this scene', text: '⋮⋮' });
      grip.addEventListener('pointerdown', function (ev) { startSceneDrag(ev, grip, sc, scenes, body); }); head.appendChild(grip);
    }
    tgl.addEventListener('click', function () {
      if (DT.closed.has(sc.id)) DT.closed.delete(sc.id);
      else DT.closed.add(sc.id);
      buildDetailBody();
    });
    head.appendChild(tgl);
    if (editing) {
      var ti = h('input', { type: 'text', value: sc.title, maxlength: 120, placeholder: 'Scene ' + (i + 1) + ' heading', 'aria-label': 'Scene heading', style: 'flex:1;min-width:0;font-weight:600' });
      ti.addEventListener('input', function () {
        sc.title = ti.value;
        saveS();
      });
      head.appendChild(ti);
      var up = h('button', { 'class': 'btn small', type: 'button', text: '▲', 'aria-label': 'Move up' }), dn = h('button', { 'class': 'btn small', type: 'button', text: '▼', 'aria-label': 'Move down' }), rm = crossBtn('Remove this scene');
      up.addEventListener('click', function () {
        if (swap(scenes, i, i - 1)) {
          saveS();
          buildDetailBody();
        }
      });
      dn.addEventListener('click', function () {
        if (swap(scenes, i, i + 1)) {
          saveS();
          buildDetailBody();
        }
      });
      rm.addEventListener('click', function () {
        if (sc.text.trim() && !confirm('Remove the scene “' + (sc.title || 'untitled') + '” and its text? (Undo brings it back.)')) return;
        (D.links || []).forEach(function (l) {
          ['a', 'b'].forEach(function (k) { if (l[k].m === id && l[k].s === sc.id) delete l[k].s; });
        });
        scenes.splice(i, 1);
        saveS();
        buildDetailBody();
      });
      head.appendChild(up); head.appendChild(dn); head.appendChild(rm);
    } else {
      var hd = h('strong', { style: 'flex:1;cursor:pointer;color:var(--text-primary);font-size:13.5px', text: sc.title || 'Scene ' + (i + 1) });
      hd.addEventListener('click', function (ev) {
        if (ev.detail >= 2) return;
        tgl.click();
      });
      if (APP) {
        hd.title = 'Double-click to rename or edit the scene';
        hd.addEventListener('dblclick', function () {
          DT.editPlot = true;
          DT.closed.delete(sc.id);
          DT.focusScene = sc.id;
          buildDetailBody();
        });
      } head.appendChild(hd);
    }
    card.addEventListener('mousedown', function () {
      DT.lastScene = sc.id;
      DT.lastSceneMid = id;
    });
    card.addEventListener('focusin', function () {
      DT.lastScene = sc.id;
      DT.lastSceneMid = id;
    });
    card.appendChild(head); { var edge = statusEdge(sc); if (edge) card.style.borderLeftColor = edge; }
    if (!editing) { var sub = sceneSub(sc); if (sub) card.appendChild(sub); }
    if (!closed) { var smeta = sceneMeta(sc, id, scenes, editing); if (smeta) card.appendChild(smeta); }
    if (!closed) {
      if (editing) richEditor(card, en, function () { return sc.text; }, function (v) {
        sc.text = v;
        save();
      }, { placeholder: 'What happens in this scene…', label: 'Scene text', links: true, sid: sc.id, mid: id, small: true, dialog: true });
      else {
        var rb = h('div', { 'class': 'rich' });
        richInto(rb, sc.text || '(empty scene)', en.notes, goNote, markOf(en));
        card.appendChild(rb);
        if (APP) {
          rb.title = 'Double-click to edit this scene';
          rb.addEventListener('dblclick', function (ev) {
        var dnR = ev.target.closest && ev.target.closest('.dn');
        if (dnR) return;   // the speaker of a line can be changed only while editing the scene
        if (ev.target.closest && ev.target.closest('a')) return; DT.editPlot = true; DT.focusEditor = sc.id; buildDetailBody();
      }); } }
    }
    body.appendChild(card);
  });
  if (DT.focusEditor) { var fe = body.querySelector('[data-sid="' + DT.focusEditor + '"] .rte'); DT.focusEditor = null; if (fe) caretEnd(fe); }
  if (DT.focusScene) {
    var fc = body.querySelector('[data-sid="' + DT.focusScene + '"]');
    DT.focusScene = null;
    if (fc) {
      var fi = fc.querySelector('input[type=text]');
      if (fi) {
        fi.focus();
        fi.select();
      }
    }
  }
  if (DT.flashAnchor) {
    var fa = body.querySelector('.flink[data-f="' + DT.flashAnchor + '"]');
    DT.flashAnchor = null;
    if (fa) {
      fa.classList.add('flash');
      fa.scrollIntoView({ block: 'center' });
      setTimeout(function () { fa.classList.remove('flash'); }, 1800);
    }
  }
  if (DT.flashScene) {
    var sc2 = body.querySelector('[data-sid="' + DT.flashScene + '"]');
    DT.flashScene = null;
    if (sc2) {
      sc2.classList.add('flash');
      sc2.scrollIntoView({ block: 'nearest' });
      setTimeout(function () { sc2.classList.remove('flash'); }, 1600);
    }
  }
}
