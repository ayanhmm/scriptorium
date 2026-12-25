function openSpan(key, anchor) {
  var row = +key.charAt(0), id = key.slice(2), cur = function () {
    return spanList(row).filter(function (x) { return x.id === id; })[0];
  }, sp = cur();
  if (!sp) return;
  var li = spanList(row).indexOf(sp), label = spanLabel(row, sp, li);
  if (!S.edit) {
    toast(label + ': chapters ' + (CIDX[sp.from] + 1) + (sp.to !== sp.from ? '–' + (CIDX[sp.to] + 1) : '') + (sp.desc ? '. ' + sp.desc : '') + '. Turn on Edit to change it.');
    return;
  }
  openPop(anchor, spanWord(row), function (pop) {
    var nm = h('input', { type: 'text', value: sp.name, maxlength: 80, placeholder: spanWord(row) + ' name', 'aria-label': spanWord(row) + ' name' });
    nm.addEventListener('input', function () {
      var c = cur();
      if (c) {
        c.name = nm.value;
        touch();
      }
    });
    nm.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') closePop(); });
    pop.appendChild(h('div', { 'class': 'row' }, [nm]));
    var ds = h('textarea', { rows: 3, maxlength: 400, placeholder: 'Description: what this ' + spanWord(row).toLowerCase() + ' is about (shown when you hover it, and in writing mode)', 'aria-label': spanWord(row) + ' description', style: 'width:100%;margin-top:6px;background:var(--surface-1);border:1px solid var(--ring);border-radius:8px;padding:6px 8px;color:var(--text-primary);font:inherit;resize:vertical' });
    ds.value = sp.desc || '';
    ds.addEventListener('input', function () {
      var c = cur();
      if (c) {
        var v = ds.value.trim();
        if (v) c.desc = v.slice(0, 400);
        else delete c.desc;
        touch();
      }
    });
    pop.appendChild(ds);
    var info = h('div', { 'class': 'small', style: 'margin:8px 0 4px' }), paint = function () {
      var c = cur();
      if (!c) return;
      var i0 = CIDX[c.from], i1 = CIDX[c.to];
      info.textContent = 'Chapters ' + (i0 + 1) + (i1 > i0 ? '–' + (i1 + 1) : '') + ' (' + (i1 - i0 + 1) + ' in this ' + spanWord(row).toLowerCase() + ')';
    };
    pop.appendChild(info); paint();
    [['from', 'Starts at'], ['to', 'Ends at']].forEach(function (w) {
      var r = h('div', { 'class': 'row', style: 'margin-top:4px;align-items:center' }), l = h('span', { 'class': 'small', style: 'min-width:62px', text: w[1] }), e1 = h('button', { 'class': 'btn small', type: 'button', text: '◀ earlier' }), l1 = h('button', { 'class': 'btn small', type: 'button', text: 'later ▶' });
      e1.addEventListener('click', function () {
        nudgeSpan(row, id, w[0], -1);
        paint();
      });
      l1.addEventListener('click', function () {
        nudgeSpan(row, id, w[0], 1);
        paint();
      });
      r.appendChild(l); r.appendChild(e1); r.appendChild(l1); pop.appendChild(r);
    });
    pop.appendChild(h('div', { 'class': 'small', style: 'margin:10px 0 4px', text: 'Colour' }));
    var grid = h('div', { style: 'display:grid;grid-template-columns:repeat(8,22px);gap:5px;margin-bottom:6px' });
    ARC_COLORS.forEach(function (c) {
      var b = h('button', { type: 'button', title: c, 'aria-label': c, style: 'width:22px;height:22px;border-radius:6px;border:1px solid var(--ring);cursor:pointer;background:' + c });
      b.addEventListener('click', function () {
        var cc = cur();
        if (cc) {
          cc.color = c;
          touch({ now: true });
        }
      });
      grid.appendChild(b);
    });
    pop.appendChild(grid);
    hexRow(pop, '', function (v) { var cc = cur(); if (cc) { cc.color = v; touch({ now: true }); } });
    var auto = h('button', { 'class': 'btn small', type: 'button', text: 'Automatic colour' });
    auto.addEventListener('click', function () {
      var cc = cur();
      if (cc) {
        delete cc.color;
        touch({ now: true });
      }
    });
    pop.appendChild(auto);
    var del = h('button', { 'class': 'btn small danger', type: 'button', style: 'margin:10px 0 0 6px', text: 'Remove this ' + spanWord(row).toLowerCase() });
    del.title = 'The chapters stay; only the grouping goes. ' + undoKey() + ' brings it back.';
    del.addEventListener('click', function () {
      if (row) D.subarcs = D.subarcs.filter(function (x) { return x.id !== id; });
      else D.arcs = D.arcs.filter(function (x) { return x.id !== id; });
      closePop();
      touch({ now: true });
    });
    pop.appendChild(del);
    setTimeout(function () { nm.focus(); nm.select(); }, 0);
  });
}
function arcT(ev) { var pt = svgPoint(ev); return clamp(Math.floor((pt.x - LEFT) / G.colW), 0, Math.max(0, M - 1)); }
var aedge = null;
function edgeRange(d, t) { var a = d.a0, b = d.b0; if (d.which === 'from') a = Math.min(t, d.b0); else b = Math.max(t, d.a0); return [a, b]; }
function drawEdgePreview() {
  var d = aedge; if (!d) return; if (d.sel) d.sel.remove();
  var r = edgeRange(d, d.t), ok = spanFits(d.row, d.id, r[0], r[1]), col = ok ? 'var(--s1)' : 'var(--critical)';
  d.ok = ok;
  d.sel = sv('rect', { x: X(r[0]) - G.colW / 2 + 1, y: d.row * ARC_H + 1, width: (r[1] - r[0] + 1) * G.colW - 2, height: ARC_H - 2, rx: 5, fill: col, 'fill-opacity': 0.18, stroke: col, 'stroke-width': 1.5, 'stroke-dasharray': '4 3', 'pointer-events': 'none' }, gTop);
}
function drawArcSel() {
  if (!adrag) return; if (adrag.sel) adrag.sel.remove();
  var a = Math.min(adrag.t0, adrag.t1), b = Math.max(adrag.t0, adrag.t1);
  adrag.sel = sv('rect', { x: X(a) - G.colW / 2, y: adrag.row * ARC_H + 1, width: (b - a + 1) * G.colW, height: ARC_H - 2, rx: 5, fill: 'var(--s1)', 'fill-opacity': 0.3, stroke: 'var(--s1)', 'stroke-dasharray': '4 3', 'pointer-events': 'none' }, gTop);
}
