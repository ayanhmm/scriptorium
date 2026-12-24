/* ---------- the storylines add-on: the Storylines window, and putting scenes on storylines (user-additional-features/storylines/; the server puts this into the page's script) ---------- */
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
  body.appendChild(h('p', { 'class': 'muted', text: 'A storyline is a thread that runs through the story (“The main plot”, “A rivalry”…). Put a scene on one or several from the scene’s “＋ Storyline” button; the scenes board names them on each card and can show just one storyline.' }));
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
          var on = sc.plotlines || (sc.plotlines = []);
          if (on.indexOf(pl.id) < 0) on.push(pl.id);   // (the name of a storyline it is on already)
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
