/* ---------- arcs: runs of consecutive chapters grouped into sub-arcs, and sub-arcs grouped into arcs ---------- */
// rules: begin (the same numbers as src/main/resources/configs/storage-rules.json: change both, the checks compare them)
var MAX_SCENES = 60, MAX_TEXT = 400000, MAX_NOTES = 200, MAX_NOTE = 100000;   // how much a story may hold: never cut, a save past one is refused
// rules: end
var ARC_H = 22, ARCH = 0, ARCI = [], SUBI = [], adrag = null;
var ARC_COLORS = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'];
function cleanSpans(moments, arcs, subs) {   // keeps only well-formed groups: no overlaps in a row, and a sub-arc never crosses the edge of an arc
  var idx = {}; moments.forEach(function (m, i) { idx[m.id] = i; });
  function norm(list) {
    var seen = {}, out = [];
    (Array.isArray(list) ? list : []).slice(0, 300).forEach(function (sp) {
      if (!sp || typeof sp.id !== 'string' || !/^[A-Za-z0-9_-]{1,20}$/.test(sp.id) || seen[sp.id] || idx[sp.from] === undefined || idx[sp.to] === undefined) return;
      seen[sp.id] = 1; var a = idx[sp.from], b = idx[sp.to]; if (a > b) { var t = a; a = b; b = t; }
      var o = { id: sp.id, name: (typeof sp.name === 'string' ? sp.name : '').slice(0, 80), from: moments[a].id, to: moments[b].id, a: a, b: b };
      if (typeof sp.color === 'string' && HEXRE.test(sp.color)) o.color = sp.color.toLowerCase();
      if (typeof sp.desc === 'string' && sp.desc.trim()) o.desc = sp.desc.trim().slice(0, 400);
      out.push(o);
    });
    out.sort(function (x, y) { return x.a - y.a; });
    var res = []; out.forEach(function (o) { if (!res.length || o.a > res[res.length - 1].b) res.push(o); });
    return res;
  }
  var A = norm(arcs), B = norm(subs).filter(function (sb) {
    return !A.some(function (ar) { return sb.a <= ar.b && sb.b >= ar.a && !(sb.a >= ar.a && sb.b <= ar.b); });
  });
  function strip(l) {
    return l.map(function (o) {
      var r = { id: o.id, name: o.name, from: o.from, to: o.to };
      if (o.color) r.color = o.color;
      if (o.desc) r.desc = o.desc;
      return r;
    });
  }
  return { arcs: strip(A), subarcs: strip(B) };
}
function spanIdx(list) {
  return list.map(function (sp) { return { id: sp.id, name: sp.name, color: sp.color, desc: sp.desc, a: CIDX[sp.from], b: CIDX[sp.to] }; }).filter(function (sp) { return sp.a !== undefined && sp.b !== undefined; });
}
function arcColor(row, sp, i) {
  if (sp.color) return safeColor(sp.color, 'var(--s1)');   // (checked: a story that opened unvalidated could carry anything here, review 2026-12-09 mac/web #10)
  if (row === 0) return 'var(--s' + (i % 8 + 1) + ')';
  var par = ARCI.filter(function (ar) { return sp.a >= ar.a && sp.b <= ar.b; })[0];
  return par ? arcColor(0, par, ARCI.indexOf(par)) : 'var(--s' + ((i + 3) % 8 + 1) + ')';
}
function fitText(label, maxW, px) {
  if (maxW < 16) return ''; if (textW(label, px) <= maxW) return label;
  var t = label; while (t.length > 1 && textW(t + '…', px) > maxW) t = t.slice(0, -1); return t.length > 1 ? t + '…' : '';
}
function spanWord(row) { return row ? 'Sub-arc' : 'Arc'; }
function spanList(row) { return row === 0 ? D.arcs : D.subarcs; }
function spanLabel(row, sp, i) { return sp.name || spanWord(row) + ' ' + (i + 1); }
function drawArcRows(W) {   // the two rows above the chapter names: arcs, and the sub-arcs inside them
  if (!ARCH) return;
  [ARCI, SUBI].forEach(function (list, row) {
    var y0 = row * ARC_H, covered = {};
    sv('line', { x1: 0, x2: W, y1: y0 + ARC_H, y2: y0 + ARC_H, stroke: 'var(--grid)', 'stroke-width': 1 }, gTop);
    list.forEach(function (sp, i) {
      for (var t = sp.a; t <= sp.b; t++) covered[t] = 1;
      var x = X(sp.a) - G.colW / 2 + 1, w = (sp.b - sp.a + 1) * G.colW - 2, col = arcColor(row, sp, i), label = spanLabel(row, sp, i);
      var g = sv('g', { 'data-arc': row + ':' + sp.id, 'class': 'arcspan' }, gTop);
      sv('rect', { x: x, y: y0 + 2, width: w, height: ARC_H - 4, rx: 5, style: 'fill:' + col + ';fill-opacity:.26;stroke:' + col + ';stroke-width:1' }, g);
      var shown = fitText(label, w - 12, 11);
      if (shown) {
        var tx = sv('text', { x: x + 6, y: y0 + ARC_H / 2 + 4, 'class': 'arct' }, g);
        tx.textContent = shown;
      }
      if (S.edit) {
        var hw = Math.min(8, w / 2);
        [['from', x], ['to', x + w - hw]].forEach(function (e) {
          var eh = sv('rect', { x: e[1], y: y0 + 2, width: hw, height: ARC_H - 4, rx: 3, 'class': 'arcedge', 'data-edge': row + ':' + sp.id + ':' + e[0] }, gTop);
          sv('title', {}, eh).textContent = 'Drag to change where this ' + spanWord(row).toLowerCase() + ' ' + (e[0] === 'from' ? 'starts' : 'ends');
        });
      }
      sv('title', {}, g).textContent = label + ' · ' + spanWord(row).toLowerCase() + ' · chapters ' + (sp.a + 1) + (sp.b > sp.a ? '–' + (sp.b + 1) : '') + (S.edit ? ' (click to change)' : '') + (sp.desc ? '\n' + sp.desc : '');
    });
    if (S.edit) {
      for (var t2 = 0; t2 < M; t2++) if (!covered[t2]) {
        var sl = sv('rect', { x: X(t2) - G.colW / 2, y: y0, width: G.colW, height: ARC_H, fill: 'transparent', 'data-arcrow': row, 'data-t': t2, 'class': 'arcslot' }, gTop);
        sv('title', {}, sl).textContent = 'Drag across chapters to make a ' + spanWord(row).toLowerCase();
      }
      if (!list.length && M) {
        var hn = sv('text', { x: LEFT + 8, y: y0 + ARC_H / 2 + 4, 'class': 'muted', style: 'font-size:10.5px;pointer-events:none' }, gTop);
        hn.textContent = row ? 'drag across chapters to make a sub-arc' : 'drag across chapters to make an arc';
      }
    }
  });
}
function createSpan(row, a, b) {
  var lst = spanList(row), kw = spanWord(row).toLowerCase();
  // an arc holds whole sub-arcs
  if (row === 0) {
    var ch = true;
    while (ch) {
      ch = false;
      D.subarcs.forEach(function (sp) {
        var sa = CIDX[sp.from], sb = CIDX[sp.to];
        if (sa <= b && sb >= a && (sa < a || sb > b)) {
          a = Math.min(a, sa);
          b = Math.max(b, sb);
          ch = true;
        }
      });
    }
  }
  var clash = lst.filter(function (sp) { return CIDX[sp.from] <= b && CIDX[sp.to] >= a; })[0];
  if (clash) { toast('“' + (clash.name || kw) + '” already covers some of those chapters.'); return; }
  if (row === 1) {
    var cross = D.arcs.filter(function (ar) { var fa = CIDX[ar.from], fb = CIDX[ar.to]; return fa <= b && fb >= a && !(a >= fa && b <= fb); })[0];
    if (cross) { toast('A sub-arc has to sit inside one arc, so it can’t cross the edge of “' + (cross.name || 'arc') + '”.'); return; }
  }
  var id = newId(row ? 'sa' : 'a'); lst.push({ id: id, name: spanWord(row) + ' ' + (lst.length + 1), from: CH[a].id, to: CH[b].id });
  touch({ now: true });
  setTimeout(function () { var el = svg.querySelector('[data-arc="' + row + ':' + id + '"]'); if (el) openSpan(row + ':' + id, el); }, 80);
}
function spanFits(row, id, a, b) {   // could this group take chapters a..b without overlapping a neighbour or crossing an arc's edge?
  if (a < 0 || b >= NCH || a > b) return false;
  var cand = JSON.parse(JSON.stringify({ arcs: D.arcs, subarcs: D.subarcs }));
  (row ? cand.subarcs : cand.arcs).forEach(function (x) { if (x.id === id) { x.from = D.moments[a].id; x.to = D.moments[b].id; } });
  var fixed = cleanSpans(D.moments, cand.arcs, cand.subarcs);
  return fixed.arcs.length === cand.arcs.length && fixed.subarcs.length === cand.subarcs.length;
}
function setSpanEnds(row, id, a, b) {
  var sp = spanList(row).filter(function (x) { return x.id === id; })[0]; if (!sp) return false;
  if (a < 0 || b >= NCH || a > b) { toast('A group needs at least one chapter, inside the chart.'); return false; }
  if (!spanFits(row, id, a, b)) { toast('That would overlap a neighbouring group, or put a sub-arc across the edge of an arc.'); return false; }
  sp.from = D.moments[a].id; sp.to = D.moments[b].id; touch({ now: true }); return true;
}
function nudgeSpan(row, id, which, delta) {
  var sp = spanList(row).filter(function (x) { return x.id === id; })[0]; if (!sp) return false;
  var a = CIDX[sp.from], b = CIDX[sp.to]; if (which === 'from') a += delta; else b += delta;
  return setSpanEnds(row, id, a, b);
}
