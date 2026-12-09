/* ---------- scene status, plotlines ---------- */
function cleanSpeaker(nm) { return String(nm || '').replace(/[\u27e6\u27e7\n]+/g, ' ').trim().slice(0, 60); }   // a speaker's name as stored: no markup brackets or line breaks, at most 60 characters
function blurActive() { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }   // let go of the typing focus (so an edit is committed first)
function placeOf(id) { return id ? D.places.filter(function (x) { return x.id === id; })[0] || null : null; }   // a location's record by id
function plotOf(id) { return (D.plotlines || []).filter(function (x) { return x.id === id; })[0] || null; }
function statusEdge(sc) { var st = statusOf(sc.status); return st ? st.c : ''; }   // the colour of a scene's side edge: its status (none = plain grey)
function showPlTip(el, pl) {   // hovering a storyline: its description
  if (!pl || !pl.desc) return;
  tip.replaceChildren();
  tip.appendChild(h('strong', { text: pl.name }));
  tip.appendChild(h('div', { style: 'margin-top:4px;max-width:320px;white-space:pre-wrap', text: pl.desc }));
  tip.hidden = false;
  placeTip(el);
}
function plHover(el, pl) { el.addEventListener('mouseenter', function () { showPlTip(el, pl); }); el.addEventListener('mouseleave', hideNoteTip); return el; }
function sceneSub(sc) {   // the subheading of a scene: where it happens and the storylines it is on
  var pls = (sc.plotlines || []).map(plotOf).filter(Boolean), pi = placeOf(sc.place); if (!pls.length && !pi) return null;
  var w = h('div', { 'class': 'ssub' }), n = 0;
  if (pi) { w.appendChild(h('span', { 'class': 'plname', title: 'Where this scene happens' }, [document.createTextNode('📍 ' + pi.name)])); n++; }
  pls.forEach(function (pl) {
    if (n++) w.appendChild(document.createTextNode(' · '));
    w.appendChild(plHover(h('span', { 'class': 'plname' }, [h('i', { style: 'background:' + safeColor(pl.color) }), document.createTextNode(pl.name)]), pl));
  });
  return w;
}
function openPlotPicker(anchor, sc, after) {   // which plotlines this scene is on
  openPop(anchor, 'Storylines', function (pop) {
    var paint = function () {
      pop.querySelectorAll('.pl-item').forEach(function (n) { n.remove(); });
      var ref = pop.querySelector('.msep');
      (D.plotlines || []).forEach(function (pl) {
        var on = (sc.plotlines || []).indexOf(pl.id) >= 0, it = menuItem(tick(on) + pl.name, function () {
          var l = sc.plotlines || (sc.plotlines = []), i = l.indexOf(pl.id);
          if (i >= 0) l.splice(i, 1);
          else l.push(pl.id);
          if (!l.length) delete sc.plotlines;
          touch({ noRender: true });
          paint();
          if (after) after();
        }, { style: 'border-left:5px solid ' + pl.color }); plHover(it, pl); it.classList.add('pl-item'); pop.insertBefore(it, ref);
      });
    };
    pop.appendChild(h('div', { 'class': 'msep' }));
    var nn = h('input', { type: 'text', placeholder: '＋ New storyline… (Enter)', maxlength: 60, 'aria-label': 'New storyline', style: 'width:100%;' + FIELD_CSS + ';margin:4px 0' });
    nn.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && nn.value.trim()) {
        var pl = addPlotline(nn.value);
        nn.value = '';
        if (pl) {
          (sc.plotlines || (sc.plotlines = [])).push(pl.id);
          touch({ noRender: true });
          paint();
          if (after) after();
        }
      }
    });
    pop.appendChild(nn); pop.appendChild(menuItem('Manage storylines…', function () { closePop(); openPlotlines(); }));
    paint();
  }, false, true);
}
function sceneMeta(sc, mid, scenes, editing, refreshFn) {   // while editing a scene: its status, place, storylines, chronological order, snapshots; always: its callback links. refreshFn: in the Scene settings panel (laid out as labelled fields)
  var V = !!refreshFn, row = h('div', { 'class': 'smeta' }), refresh = refreshFn || function () { buildDetailBody(); };
  var put = function (label, nodes) {
    nodes = [].concat(nodes);
    if (!V) {
      nodes.forEach(function (n) { row.appendChild(n); });
      return;
    } var f = h('div', { 'class': 'sfield' }), v = h('div', { 'class': 'sfv' });
    f.appendChild(h('div', { 'class': 'sflab', text: label }));
    nodes.forEach(function (n) { v.appendChild(n); });
    f.appendChild(v);
    row.appendChild(f);
  };
  if (APP && (editing || V)) {
    var st = statusOf(sc.status), sel = h('select', { 'class': 'sstatus', 'aria-label': 'Status of this scene', title: 'How far along this scene is. Reading it, the colour of its side edge shows this' });
    sel.appendChild(h('option', { value: '', text: 'No status' }));
    STATUSES.forEach(function (x) { sel.appendChild(h('option', { value: x.k, text: x.label })); });
    sel.value = sc.status || '';
    if (st) sel.style.borderColor = st.c;
    sel.addEventListener('change', function () {
      if (sel.value) sc.status = sel.value;
      else delete sc.status;
      touch({ noRender: true });
      var s2 = statusOf(sc.status);
      sel.style.borderColor = s2 ? s2.c : '';
      var cd = sel.closest('.ncard');
      if (cd) cd.style.borderLeftColor = s2 ? s2.c : '';
      if (S.board && ADDONS['scene-board']) buildBoard();
    });
    put('Status', [sel]);
    var ps = h('select', { 'class': 'sstatus', 'aria-label': 'Location of this scene', title: 'Where this scene happens' });
    ps.appendChild(h('option', { value: '', text: 'No location' }));
    D.places.forEach(function (x) { ps.appendChild(h('option', { value: x.id, text: x.name })); });
    ps.value = sc.place || '';
    ps.addEventListener('change', function () {
      if (ps.value) sc.place = ps.value;
      else delete sc.place;
      touch({ noRender: true });
      if (S.board && ADDONS['scene-board']) buildBoard();
      if (WR) wrRefreshSub();
    });
    var chips = []; (sc.plotlines || []).forEach(function (pid) {
      var pl = plotOf(pid);
      if (!pl) return;
      var chip = h('span', { 'class': 'plchip', title: pl.name + ' (click to change)', text: pl.name, style: 'border-color:' + safeColor(pl.color) + ';background:color-mix(in srgb, ' + safeColor(pl.color) + ' 22%, transparent);cursor:pointer' });
      chip.removeAttribute('title'); plHover(chip, pl); chip.addEventListener('click', function () { openPlotPicker(chip, sc, refresh); }); chips.push(chip);
    });
    var pb = h('button', { 'class': 'btn small', type: 'button', title: 'Put this scene on a storyline', text: (sc.plotlines || []).length ? '＋' : '＋ Storyline' });
    pb.addEventListener('click', function () { openPlotPicker(pb, sc, refresh); });
    if (V) { put('Location', [ps]); put('Storylines', chips.concat([pb])); } else { put('', [ps]); put('', chips); put('', [pb]); }
    var fl = flatScenes().filter(function (f) { return f.mid === mid && f.sc.id === sc.id; })[0];
    var ti = h('input', { type: 'number', step: 'any', value: fl ? fmtT(fl.t) : '', 'aria-label': 'Chronological order of this scene', title: 'When this scene happens in the story. Any number: scenes are ordered by it in Chronological order. Drag a scene along the chart’s top in Chronological order to set it from its neighbours.' });
    ti.addEventListener('change', function () {
      var v = parseFloat(ti.value);
      if (!isFinite(v) || Math.abs(v) >= 1e9) {
        ti.value = fl ? fmtT(fl.t) : '';
        return;
      } sc.t = v;
      touch();
    });
    if (V) put('Chronological order', [ti]);
    else {
      var tl = h('label', { 'class': 'stime' }, [document.createTextNode('Chronological order ')]);
      tl.appendChild(ti);
      row.appendChild(tl);
    }
    var snb = h('button', { 'class': 'btn small', type: 'button', title: 'Save a named copy of this scene, compare it with the scene later, or go back to it', text: 'Snapshots' + ((sc.snaps || []).length ? ' (' + sc.snaps.length + ')' : '') + ' ▾' });
    snb.addEventListener('click', function () { openSnapshots(snb, sc, refresh); });
    put('Snapshots', [snb]);
    if (!WR) {
      var wb = h('button', { 'class': 'btn small', type: 'button', title: 'Write this scene with everything else out of the way (Esc leaves)', text: '✎ Write' });
      wb.addEventListener('click', function () { if (needAddon('writing-desk')) enterWriting(mid, sc.id); });
      row.appendChild(wb);
    }
  }
  if (V) {
    var lb = h('div', { 'class': 'sfv' });
    sceneLinkChips(lb, mid, sc.id);
    if (lb.firstChild) {
      var f2 = h('div', { 'class': 'sfield' });
      f2.appendChild(h('div', { 'class': 'sflab', text: 'Callbacks' }));
      f2.appendChild(lb);
      row.appendChild(f2);
    }
  } else sceneLinkChips(row, mid, sc.id);
  return row.firstChild ? row : null;
}
