/* ---------- story order: every scene has a time of its own (a float), chapters keep the reading order ---------- */
var SCENEV = false, SPLITV = false;   // SCENEV: every scene is a column; SPLITV: ... in reading order (a chapter's scenes sit together, where the chapter is)
function CE() { return S.edit; }
function timeBetween(a, b) { return a !== null && b !== null ? (a + b) / 2 : (a !== null ? a + 1 : (b !== null ? b - 1 : 1)); }   // new scene: the mean of its neighbours; after the last one +1; before the first -1
function hasT(sc) { return typeof sc.t === 'number' && isFinite(sc.t); }
function flatScenes() {   // every scene in reading order with the story time it has (or would get: scenes without one sit between their neighbours)
  var pt = planTab(), out = []; if (!pt) return out;
  CH.forEach(function (m, ci) {
    var en = D.details && D.details['episode:' + m.id], list = [];
    if (en) {
      if (en.scenes && en.scenes[pt.id]) list = en.scenes[pt.id];
      else if (en.text && en.text[pt.id]) list = [{ id: 's1', title: 'Scene 1', text: en.text[pt.id] }];
    }
    list.forEach(function (sc, si) { out.push({ mid: m.id, ci: ci, si: si, sc: sc, t: 0 }); });
  });
  var prev = null;
  out.forEach(function (f, i) {
    if (hasT(f.sc)) { f.t = f.sc.t; prev = f.t; return; }
    var nx = null; for (var j = i + 1; j < out.length; j++) if (hasT(out[j].sc)) { nx = out[j].sc.t; break; }
    f.t = timeBetween(prev, nx); prev = f.t;
  });
  return out;
}
function newSceneTime(mid, at) {   // the time for a scene about to be put into chapter mid at position `at`: between the scene before it and the scene after it in reading order
  var flat = flatScenes(), ci = CIDX[mid], before = null, after = null;
  flat.forEach(function (f) { if (f.ci < ci || (f.ci === ci && f.si < at)) before = f.t; else if (after === null) after = f.t; });
  return timeBetween(before, after);
}
function byTime(a, b) { return a.t - b.t || a.ci - b.ci || a.si - b.si; }   // chronological order of flat scenes; ties keep reading order
function orderedScenes() {   // every scene in the order the story is set to be read in: reading order, or (Chronological order) by the time it happens. The chart, the scenes board and the writing desk all use this one setting.
  var fl = flatScenes(); if (S.story) fl.sort(byTime); return fl;
}
function fmtT(t) { return String(Math.round(t * 10000) / 10000); }
function renumberTimes() {   // the gaps got too small to halve again: keep the order, space everything out by one
  var flat = flatScenes(); flat.sort(byTime);
  var pt = planTab();
  flat.forEach(function (f, i) {
    var en = dEntry('episode', f.mid, true), l = scenesOf(en, pt, true), sc = l.filter(function (x) { return x.id === f.sc.id; })[0];
    if (sc) sc.t = i + 1;
  });
}
function timeOfRef(r) { var f = flatScenes().filter(function (x) { return x.mid === r.mid && x.sc.id === r.sid; })[0]; return f ? f.t : null; }
function setSceneTimeAt(mid, sid, bref, aref) {   // story order drag: the scene lands after `bref` and before `aref` (either may be missing): its time becomes the mean of theirs
  var pt = planTab(), en = dEntry('episode', mid, true), sc = scenesOf(en, pt, true).filter(function (x) { return x.id === sid; })[0]; if (!sc) return false;
  var b = bref ? timeOfRef(bref) : null, a = aref ? timeOfRef(aref) : null, t = timeBetween(b, a);
  if ((b !== null && !(t > b)) || (a !== null && !(t < a))) {
    renumberTimes();
    b = bref ? timeOfRef(bref) : null;
    a = aref ? timeOfRef(aref) : null;
    t = timeBetween(b, a);
  }
  sc.t = t; touch({ now: true }); return true;
}
function plotsOn() {   // the storylines switched on in Filters that the story still has (one removed since filters nothing, and Undo switches it on again), or null
  var on = !ADDONS.storylines ? [] : (D.plotlines || []).filter(function (p) { return S.plotOn.has(p.id); });   // (without the storylines add-on nothing could switch it off)
  return on.length ? new Set(on.map(function (p) { return p.id; })) : null;
}
function buildCols() {   // the chart's columns: chapters, or (chronological order) scenes sorted by their time; with storylines switched on in Filters, only those that are on them
  var list = [], pt = planTab(); SCENEV = !!(S.story || S.split) && !!pt && NCH > 0; SPLITV = SCENEV && !S.story;
  var pf = pt ? plotsOn() : null, okSc = function (sc) {
    return !pf || (sc.plotlines || []).some(function (id) { return pf.has(id); });
  };
  var byC = {}; if (SCENEV || pf) flatScenes().forEach(function (f) { (byC[f.ci] = byC[f.ci] || []).push(f); });
  if (SCENEV) {
    var ord = 0;
    CH.forEach(function (m, ci) {
      var fs = byC[ci], nm = m.title || ('Chapter ' + (ci + 1));
      if (!fs) return;   // a chapter with no scenes has no column here: only scenes are shown
      fs.forEach(function (f) {
        if (!okSc(f.sc)) return;
        var sn = f.sc.title || 'Scene ' + (f.si + 1);
        list.push({ id: m.id, ci: ci, sid: f.sc.id, si: f.si, t: f.t, ord: ord++, title: (ci + 1) + '.' + (f.si + 1) + ' ' + sn, chap: nm, full: nm + ' › ' + sn });
      });
    });
    if (!SPLITV) list.sort(function (a, b) { return a.t - b.t || a.ord - b.ord; });   // chronological order sorts by time; split reading order keeps chapter, then scene
  } else CH.forEach(function (m, ci) {
    if (pf && !(byC[ci] || []).some(function (f) { return okSc(f.sc); })) return;
    list.push({ id: m.id, ci: ci, sid: null, title: m.title, full: m.title || ('Chapter ' + (ci + 1)) });
  });
  COLMAP = SCENEV || list.length !== NCH; COLS = MOM = list; M = list.length; MIDX = {}; CFIRST = new Array(NCH);
  list.forEach(function (c, i) { if (MIDX[c.id] === undefined) MIDX[c.id] = i; if (CFIRST[c.ci] === undefined) CFIRST[c.ci] = i; });
}
function setStory(on) {   // the one switch between reading order and chronological order: the chart, the scenes board and the writing desk all follow it
  if (on && !planTab()) { toast('Chapters have no Plot column, so there are no scenes to order by time.'); return; }
  S.story = !!on; derive(); renderAll(); persistPrefs(); buildStoryBtn();   // renderAll rebuilds the chart and, when it is showing, the scenes board
  var wo = $('#wrOrder'); if (wo) wo.value = S.story ? 'chrono' : 'read';
  if (WR) enterWriting(WR.mid, WR.sid, true);   // the writing desk: the whole script and the next / previous scene follow the order
  if (S.story && !S.board && !WR && !S.rel && !S.table) toast('Chronological order: every scene is a column, in the order things happen. Drag a scene’s name along the top to change when it happens.');
  else if (S.story && (S.board || WR)) toast('Chronological order: scenes are in the order things happen, on the chart, the scenes board and the writing desk.');
  else if (!S.story && (S.board || WR)) toast('Reading order: chapter by chapter, on the chart, the scenes board and the writing desk.');
}
function setSplit(on) {
  if (on && !planTab()) { toast('Chapters have no Plot column, so there are no scenes to split into.'); buildStoryBtn(); return; }
  S.split = !!on; derive(); renderAll(); persistPrefs(); buildStoryBtn();
  if (on) toast('Split scene wise: every scene is its own column, still in reading order. A chapter’s scenes stay together; drag one to move the whole chapter.');
}
function buildStoryBtn() {
  // chronological order already has a column per scene
  var sl = $('#splitLbl'), sc = $('#splitChk');
  if (sl && sc) {
    sl.hidden = !!S.story;
    sc.checked = !!S.split;
  }
  var b = $('#storyBtn');
  if (!b) return;
  b.setAttribute('aria-pressed', String(!!S.story));
  b.replaceChildren(lineIcon(S.story ? 'clock' : 'order', 16), document.createTextNode(S.story ? 'Chronological order' : 'Reading order'));
  b.title = S.story ? 'Columns are scenes, in the order things happen. Click to go back to reading order (chapters).' : 'Columns are chapters, in the order they are read. Click to see every scene in the order things happen.'; }
function aliasAt(e, t) {   // the name the chart shows for this character at chapter t (their main name until an alias starts)
  var nm = e.name, best = -1; if (!e.aliases) return nm; if (COLS[t]) t = COLS[t].ci;
  // a name applies from one chapter to another (or to the end); the latest start wins
  for (var i = 0; i < e.aliases.length; i++) {
    var a = e.aliases[i];
    if (a.t <= t && t <= a.to && a.t >= best) {
      nm = a.name;
      best = a.t;
    }
  }
  return nm;
}
function posOf(e) { return (e.kind === 'weapon' ? POS_W : POS_C).get(e.id); }
function entOf(id) { return ENT.get(id) || WEP.get(id) || null; }
derive();

