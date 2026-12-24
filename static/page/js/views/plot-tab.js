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
        moveSceneAges(id, sc.id, null);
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
