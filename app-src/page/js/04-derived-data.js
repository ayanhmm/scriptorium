/* ---------- derived data (rebuilt after every edit) ---------- */
var FOCUS = null;   // chapter focus: only what appears in that chapter (and the places that go with it, which the toolbar's button can bring to the top)
var GROUPS, CGROUPS, WGROUPS, PGROUPS, FIRSTC, FILTERSET, GBY, ENT, WEP, ORDER, PLACES, PIDX, MOM, MIDX, M, CH, CIDX, NCH, COLS, CFIRST, COLMAP, MARKS_C, MARKS_W, HOLD_W, KEYS_C, KEYS_W, POS_C, POS_W, VISITORS, SLOT;
function gcolor(g) { return safeColor(g.color || (g.slot ? 'var(--s' + g.slot + ')' : 'var(--text-secondary)')); }
function gcol(id) { return gcolor(GBY[id]); }
function groupBase(g) { return g.color || (g.slot ? BASE[g.slot] : '#8a8985'); }
var BASE = {};
function refreshBase() { var cs = getComputedStyle(document.body); for (var i = 1; i <= 8; i++) BASE[i] = (cs.getPropertyValue('--s' + i) || '').trim(); }
function hexToHsl(hx) {
  var r = parseInt(hx.slice(1, 3), 16) / 255, g = parseInt(hx.slice(3, 5), 16) / 255, b = parseInt(hx.slice(5, 7), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, s = 0, hh = 0, d = mx - mn;
  if (d) {
    s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
    hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hh /= 6;
  }
  return [hh, s, l];
}
function hslToHex(hh, s, l) {
  function f(n) {
    var k = (n + hh * 12) % 12, a = s * Math.min(l, 1 - l), v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255).toString(16).padStart(2, '0');
  }
  return '#' + f(0) + f(8) + f(4);
}
function slotHex(slot, off) {
  var b = BASE[slot];
  if (!HEXRE.test(b || '')) return null;
  var c = hexToHsl(b);
  return hslToHex(c[0], c[1], clamp(c[2] + off, 0.16, 0.84));
}
function shadeFor(g, idx) {   // every character of a group gets its own lightness of the group's colour (stable: depends only on creation order)
  var v = 0, bit = 0.5, n = idx; while (n) { if (n & 1) v += bit; bit /= 2; n >>= 1; }   // 0, .5, .25, .75, .125 ...: spreads out evenly however many there are
  var u = ((v + 0.5) % 1) - 0.5, off = u < 0 ? u * 0.24 : u * 0.44;     // a little darker, a fair bit lighter than the group colour
  var b = groupBase(g); if (!HEXRE.test(b || '')) return gcolor(g);
  var c = hexToHsl(b), floor = Math.min(c[2], 0.3); return hslToHex(c[0], c[1], clamp(c[2] + off, floor, 0.8));
}
function colOf(e) {
  if (S.blackEnt.has(e.id)) return 'var(--blackout)';
  if (e.kind === 'weapon') return (e.group && GBY[e.group]) ? gcolor(GBY[e.group]) : 'var(--text-primary)';
  return e.color ? safeColor(e.color) : shadeFor(GBY[e.group], e.idx || 0);
}
function iconOfEnt(e) { return e.kind === 'weapon' ? ((e.group && GBY[e.group]) ? GBY[e.group].icon : 'diamond') : GBY[e.group].icon; }
function isVisible(e) {
  if (S.hiddenEnt.has(e.id)) return false;
  if (FOCUS && !FOCUS.set.has(e.id)) return false;
  if (S.extra.has(e.id)) return true;   // added by hand next to a filter or a hidden group: shown whatever they say
  if (FILTERSET && !FILTERSET.has(e.id)) return false;
  return !S.hidden.has(e.kind === 'weapon' ? (e.group || '_w') : e.group);
}
function focusChapter() {   // the chapter the chart is focused on ('' = none); '@open' follows the chapter whose details are open
  var f = S.chapFocus || ''; if (f === '@open') f = (DT && DT.kind === 'episode') ? DT.id : '';
  return f && D.moments.some(function (m) { return m.id === f; }) ? f : '';
}
function derive() {
  GROUPS = D.groups; GBY = {}; GROUPS.forEach(function (g) { GBY[g.id] = g; });
  CGROUPS = GROUPS.filter(function (g) { return g.kind === 'char'; });
  WGROUPS = GROUPS.filter(function (g) { return g.kind === 'weapon'; });
  PGROUPS = GROUPS.filter(function (g) { return g.kind === 'place'; });
  FIRSTC = CGROUPS[0] ? CGROUPS[0].id : '';
  FILTERSET = null;
  if (S.filterOn.size) {
    FILTERSET = new Set();
    (D.filters || []).forEach(function (f) {
      if (S.filterOn.has(f.id)) f.members.forEach(function (m) { FILTERSET.add(m); });
    });
  }
  var gcount = {};
  ENT = new Map();
  D.entities.forEach(function (e) {
    var gk = (GBY[e.group] && GBY[e.group].kind === 'char') ? e.group : FIRSTC;
    gcount[gk] = gcount[gk] === undefined ? 0 : gcount[gk] + 1;
    ENT.set(e.id, { id: e.id, name: e.name, group: gk, role: e.role || '', kind: 'char', color: e.color || '', idx: gcount[gk], mini: e.mini || '', miniColor: e.miniColor || '', aliasRaw: e.aliases || [] });
  });
  var wcount = {};
  WEP = new Map();
  D.weapons.forEach(function (w) {
    var wg = (w.group && GBY[w.group] && GBY[w.group].kind === 'weapon') ? w.group : '';
    wcount[wg] = wcount[wg] === undefined ? 0 : wcount[wg] + 1;
    WEP.set(w.id, { id: w.id, name: w.id, note: w.note || '', kind: 'weapon', group: wg, idx: wcount[wg], mini: w.mini || '', miniColor: w.miniColor || '', aliasRaw: w.aliases || [] });
  });
  FOCUS = null; var fmid = focusChapter();
  if (fmid) {
    var fen = D.details && D.details['episode:' + fmid], fset = new Set(), fpl = {}, ft = -1, mi = {};
    D.moments.forEach(function (m, i) { mi[m.id] = i; if (m.id === fmid) ft = i; });
    ((fen && fen.appears) || []).forEach(function (a) { if (a.k === 'place') fpl[a.id] = 1; else fset.add(a.id); });
    var bestC = {}, bestW = {};   // where each person / weapon is at that chapter (their latest position up to it)
    D.keys.forEach(function (k) {
      var i = mi[k.m];
      if (i === undefined || i > ft || !fset.has(k.e)) return;
      var b = bestC[k.e];
      if (!b || i >= b.i) bestC[k.e] = { i: i, p: k.p };
    });
    D.wkeys.forEach(function (k) {
      var i = mi[k.m];
      if (i === undefined || i > ft || !fset.has(k.w) || k.p === undefined) return;
      var b = bestW[k.w];
      if (!b || i >= b.i) bestW[k.w] = { i: i, p: k.p };
    });
    [bestC, bestW].forEach(function (bm) { Object.keys(bm).forEach(function (e) { if (bm[e].p) fpl[bm[e].p] = 1; }); });
    FOCUS = { mid: fmid, set: fset, places: fpl };
  }
  PLACES = D.places;   // the rows stay in the story's own order; “Sort places” on the chart's toolbar reorders them when you ask
  PIDX = {}; PLACES.forEach(function (p, i) { PIDX[p.id] = i; });
  CH = D.moments; CIDX = {}; CH.forEach(function (m, i) { CIDX[m.id] = i; }); NCH = CH.length;
  buildCols();
  if (!D.plotlines) D.plotlines = [];
  if (!D.links) D.links = [];
  if (!D.relations) D.relations = [];
  if (!D.relpos) D.relpos = {};
  if (!D.arcs) D.arcs = [];
  if (!D.subarcs) D.subarcs = [];
  ARCI = spanIdx(D.arcs);
  SUBI = spanIdx(D.subarcs);
  [ENT, WEP].forEach(function (mp) {
    mp.forEach(function (e) {
      e.aliases = e.aliasRaw.map(function (a) {
        var to = (a.to && CIDX[a.to] !== undefined && CIDX[a.to] >= CIDX[a.m]) ? CIDX[a.to] : Infinity;
        return { t: CIDX[a.m], to: to, name: a.name };
      }).filter(function (a) { return a.t !== undefined; }).sort(function (x, y) { return x.t - y.t; });
    });
  });
  // k.s: a position of one scene only (chronological order), not a chapter's
  KEYS_C = new Map();
  D.keys.forEach(function (k) {
    var t = CIDX[k.m];
    if (t === undefined || k.s || !ENT.has(k.e)) return;
    var a = KEYS_C.get(k.e);
    if (!a) KEYS_C.set(k.e, a = []);
    a.push({ t: t, c: t, p: k.p });
  });
  KEYS_C.forEach(function (a) { a.sort(function (x, y) { return x.t - y.t; }); });
  KEYS_W = new Map();
  D.wkeys.forEach(function (k) {
    var t = CIDX[k.m];
    if (t === undefined || k.s || !WEP.has(k.w)) return;
    var a = KEYS_W.get(k.w);
    if (!a) KEYS_W.set(k.w, a = []);
    a.push({ t: t, c: t, p: k.p, h: k.h });
  });
  KEYS_W.forEach(function (a) { a.sort(function (x, y) { return x.t - y.t; }); });
  // where is everyone at every moment? (until the next key they stay where they were)
  POS_C = new Map();
  ENT.forEach(function (e, id) {
    var arr = new Array(NCH), ks = KEYS_C.get(id) || [], j = 0, cur = null;
    for (var t = 0; t < NCH; t++) { while (j < ks.length && ks[j].t <= t) { cur = ks[j].p === '' ? null : ks[j].p; j++; } arr[t] = cur; }
    POS_C.set(id, arr);
  });
  POS_W = new Map(); HOLD_W = new Map();
  WEP.forEach(function (w, id) {
    var arr = new Array(NCH), hold = new Array(NCH), ks = KEYS_W.get(id) || [], j = 0, cur = null;
    for (var t = 0; t < NCH; t++) {
      while (j < ks.length && ks[j].t <= t) { var k = ks[j]; cur = k.h !== undefined ? { h: k.h } : (k.p === '' ? null : { p: k.p }); j++; }
      arr[t] = cur ? (cur.h !== undefined ? (POS_C.get(cur.h) ? POS_C.get(cur.h)[t] : null) : cur.p) : null;
      hold[t] = cur && cur.h !== undefined ? cur.h : null;
    }
    POS_W.set(id, arr); HOLD_W.set(id, hold);
  });
  MARKS_C = KEYS_C; MARKS_W = KEYS_W;
  if (COLMAP) {   // columns are not simply the chapters (scenes, or only some chapters): each column takes what its chapter has
    POS_C.forEach(function (arr, id) { POS_C.set(id, COLS.map(function (c) { return arr[c.ci]; })); });
    var colAt = {}; COLS.forEach(function (c, i) { if (c.sid) colAt[c.id + '|' + c.sid] = i; });
    var mk = function (src, idk, store) {   // the hand-set marks: in chapter columns the chapters' own (those that are shown); in scenes, only the scene's own
      var res = new Map();
      if (!SCENEV) {
        src.forEach(function (a, id) {
          var l = a.map(function (k) { return Object.assign({}, k, { t: CFIRST[k.c] }); }).filter(function (k) { return k.t !== undefined; });
          if (l.length) res.set(id, l);
        });
        return res;
      }
      store.forEach(function (k) {
        var i = colAt[k.m + '|' + k.s];
        if (i === undefined) return;
        var id = k[idk];
        if (!res.has(id)) res.set(id, []);
        res.get(id).push({ t: i, c: COLS[i].ci, p: k.p, h: k.h });
      });
      res.forEach(function (l) { l.sort(function (x, y) { return x.t - y.t; }); }); return res;
    };
    MARKS_C = mk(KEYS_C, 'e', SCENEV ? D.keys.filter(function (k) { return k.s && ENT.has(k.e); }) : null);
    MARKS_W = mk(KEYS_W, 'w', SCENEV ? D.wkeys.filter(function (k) { return k.s && WEP.has(k.w); }) : null);
    // this scene's own position replaces its chapter's
    if (SCENEV) MARKS_C.forEach(function (l, id) {
      l.forEach(function (k) { POS_C.get(id)[k.t] = k.p === '' ? null : k.p; });
    });
    POS_W.forEach(function (arr, id) {
      var hold = HOLD_W.get(id);
      POS_W.set(id, COLS.map(function (c, i) {
        var hd = hold[c.ci];
        return hd && POS_C.get(hd) ? POS_C.get(hd)[i] : arr[c.ci];
      }));
    });
    if (SCENEV) MARKS_W.forEach(function (l, id) {
      l.forEach(function (k) { POS_W.get(id)[k.t] = k.h !== undefined ? (POS_C.get(k.h) ? POS_C.get(k.h)[k.t] : null) : (k.p === '' ? null : k.p); });
    });
  }
  var chars = Array.from(ENT.values()).sort(function (a, b) {
    return GROUPS.findIndex(function (g) { return g.id === a.group; }) - GROUPS.findIndex(function (g) { return g.id === b.group; }) || byName(a, b);
  });
  ORDER = chars.concat(Array.from(WEP.values()).sort(byName));
  // each place gives every visitor a fixed slot, so someone who stays put draws a perfectly level line
  VISITORS = PLACES.map(function () { return []; });
  ORDER.forEach(function (e) {
    if (!isVisible(e)) return;
    var arr = posOf(e), seen = {};
    arr.forEach(function (p) { if (p && PIDX[p] !== undefined && !seen[p]) { seen[p] = 1; VISITORS[PIDX[p]].push(e.id); } });
  });
  SLOT = VISITORS.map(function (list) { var o = {}; list.forEach(function (id, k) { o[id] = k; }); return o; });
}

