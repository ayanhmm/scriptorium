/* ---------- merging someone else's change ---------- */
function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
function itemId(x) {
  if (isObj(x)) {
    if (typeof x.id === 'string') return 'id:' + x.id;
    if (x.e !== undefined || x.w !== undefined) return 'k:' + (x.e || '') + '|' + (x.w || '') + '|' + (x.m || '') + '|' + (x.s || '');
  } return 'v:' + JSON.stringify(x);
}
function merge3(b, t, o, path, ctx) {   // base, theirs, ours: what only one side changed is kept; a field both changed differently is a conflict (yours is kept until you choose)
  var J = JSON.stringify; if (J(o) === J(t)) return o; if (J(b) === J(o)) return t; if (J(b) === J(t)) return o;
  if (isObj(o) && isObj(t)) {
    var r = {}, bb = isObj(b) ? b : {}, ks = {};
    [o, t, bb].forEach(function (x) {
      Object.keys(x).forEach(function (k) { ks[k] = 1; });
    });
    Object.keys(ks).forEach(function (k) {
      var v = merge3(bb[k], t[k], o[k], path.concat([k]), ctx);
      if (v !== undefined) r[k] = v;
    });
    return r;
  }
  if (Array.isArray(o) && Array.isArray(t)) return mergeList(Array.isArray(b) ? b : [], t, o, path, ctx);
  if (ctx.piece === 'data.json' && path.join('.') === 'meta.id') return t;
  if (ctx.piece.indexOf('entries/') === 0 && (path[path.length - 1] === 'words' || path[path.length - 1] === 'preview')) return o;   // a scene's cached word count and preview come from its text: worked out again after the merge, never a question   // the story's hidden identity: whoever saved first named it; never a question
  ctx.issues.push({ piece: ctx.piece, path: path, mine: o, theirs: t, by: ctx.by, choice: 'mine' }); return o;
}
function mergeList(b, t, o, path, ctx) {   // lists of things with an id (or a position's character, chapter and scene) merge item by item; their new items go after the one before them in their list
  var J = JSON.stringify, mb = {}, mt = {}, mo = {}, out = [];
  b.forEach(function (x) { mb[itemId(x)] = x; }); t.forEach(function (x) { mt[itemId(x)] = x; }); o.forEach(function (x) { mo[itemId(x)] = x; });
  o.forEach(function (x) {
    var id = itemId(x);
    // they removed it, you changed it
    if (!(id in mt) && (id in mb)) {
      if (J(mb[id]) === J(x)) return;
      ctx.issues.push({ piece: ctx.piece, path: path.concat(['#' + id]), mine: x, theirs: undefined, by: ctx.by, choice: 'mine' });
      out.push(x);
      return;
    }
    out.push(id in mt ? merge3(mb[id], mt[id], x, path.concat(['#' + id]), ctx) : x);
  });
  t.forEach(function (x, i) {
    var id = itemId(x);
    if (id in mo) return;
    // you removed it, they changed it
    if (id in mb) {
      if (J(mb[id]) !== J(x)) ctx.issues.push({ piece: ctx.piece, path: path.concat(['#' + id]), mine: undefined, theirs: x, by: ctx.by, choice: 'mine' });
      return;
    }
    var at = 0;
    for (var j = i - 1; j >= 0; j--) {
      var pid = itemId(t[j]), k = out.findIndex(function (y) { return itemId(y) === pid; });
      if (k >= 0) {
        at = k + 1;
        break;
      }
    }
    out.splice(at, 0, x);
  });
  // their order: when they moved items around and you did not, the items you both have follow their order (yours alone stay where they were)
  var order = function (l, inOther) { return J(l.map(itemId).filter(function (id) { return id in inOther; })); };
  if (order(t, mb) !== order(b, mt) && order(o, mb) === order(b, mo)) {
    var rank = {}; t.forEach(function (x, i) { rank[itemId(x)] = i; });
    var theirsFirst = out.filter(function (x) { return itemId(x) in rank; }).sort(function (x, y) { return rank[itemId(x)] - rank[itemId(y)]; }), q = 0;
    out = out.map(function (x) { return itemId(x) in rank ? theirsFirst[q++] : x; });
  }
  return out;
}
function mergePiece(p, base, theirs, ours, issues, by) {   // one file: base (what you read), theirs (on disk now), ours (yours now); null = no such file
  var ctx = { issues: issues, piece: p, by: by };
  // texts merge paragraph by paragraph: only a paragraph you both changed is a question
  if (p.indexOf('bodies/') === 0) {
    base = bodyUp(base);
    theirs = alignBody(theirs, base);
    ours = alignBody(ours, base);
  }
  if (theirs === null && ours === null) return null;
  if (base === null) return theirs === null ? ours : ours === null ? theirs : merge3({}, theirs, ours, [], ctx);
  if (theirs === null) {
    if (JSON.stringify(base) === JSON.stringify(ours)) return null;
    issues.push({ piece: p, path: [], mine: ours, theirs: null, by: by, choice: 'mine' });
    return ours;
  }
  if (ours === null) {
    if (JSON.stringify(base) === JSON.stringify(theirs)) return null;
    issues.push({ piece: p, path: [], mine: null, theirs: theirs, by: by, choice: 'mine' });
    return null;
  }
  return merge3(base, theirs, ours, [], ctx);
}
function setAt(obj, path, val) {   // put val at path ('#id' picks an item of a list); undefined removes it
  var cur = obj;
  for (var i = 0; i < path.length - 1; i++) {
    var s = path[i];
    cur = s.charAt(0) === '#' ? (cur || []).filter(function (y) { return itemId(y) === s.slice(1); })[0] : cur[s];
    if (!cur) return;
  }
  var last = path[path.length - 1];
  if (last.charAt(0) === '#') {
    var k = cur.findIndex(function (y) { return itemId(y) === last.slice(1); });
    if (val === undefined) { if (k >= 0) cur.splice(k, 1); } else if (k >= 0) cur[k] = val;
    else cur.push(val);
  }
  else if (val === undefined) delete cur[last]; else cur[last] = val;
}
function pieceLabel(p) {
  var fixed = { 'data.json': 'Story title and settings', 'index/chapters.json': 'Chapters and arcs', 'index/cast.json': 'Characters and groups', 'index/places.json': 'Locations', 'index/belongings.json': 'Belongings', 'index/storylines.json': 'Storylines', 'index/links.json': 'Links and relationships', 'index/maps.json': 'Maps' };
  if (fixed[p]) return fixed[p];
  var m = /^chart\/(.+)\.json$/.exec(p);
  if (m) {
    var ci = CIDX[m[1]];
    return 'Chart, chapter ' + (ci === undefined ? m[1] : (ci + 1) + ' ' + (CH[ci].title || ''));
  }
  m = /^(entries|bodies|snaps)\/([a-z]+)--(.+)\.json$/.exec(p); if (!m) return p;
  var id = PATHKEY[p] ? PATHKEY[p].slice(m[2].length + 1) : decodeURIComponent(m[3]), nm = m[2] === 'episode' ? (CIDX[id] !== undefined ? 'Chapter ' + (CIDX[id] + 1) + ' ' + (CH[CIDX[id]].title || '') : id) : ((ENT.get(id) || WEP.get(id) || {}).name || id);
  return nm + (m[1] === 'bodies' ? ' (text)' : m[1] === 'snaps' ? ' (snapshots)' : '');
}
function issueText(v) {
  if (v === undefined || v === null) return '(removed)';
  if (isObj(v) && typeof v.t === 'string' && typeof v.id === 'string') v = v.t;
  var s = typeof v === 'string' ? stripLinks(v) : JSON.stringify(v);
  s = s.replace(/\s+/g, ' ').trim();
  return s.length > 140 ? s.slice(0, 140) + '…' : (s || '(empty)');
}
function rebaseHistory(p, base, theirs) {   // so undo takes back only your own changes: their change is merged into every step of the history too
  draftAfresh();
  [hist, future].forEach(function (list) { list.forEach(function (sn) {
    var mine = sn.files[p] === undefined ? null : JSON.parse(sn.files[p]), r = mergePiece(p, base, theirs, mine, [], '');
    if (r === null) delete sn.files[p]; else sn.files[p] = JSON.stringify(r, null, 1);
  }); });
}
function mergeConflicts(conf, why) {   // the host refused some files because someone else changed them (why: 'overwritten' when a save of ours was replaced a moment after it was written): merge, settle what both changed, and save again
  var clean; try { clean = validateData(D); } catch (e) { setStatus('NOT SAVED: ' + e.message, 'err'); updateSaveBtn(); return; }
  // someone else's version that cannot be read (damaged) cannot be merged: the save stops and says which file
  var bad = Object.keys(conf).filter(function (p) { var t = (conf[p] || {}).text; if (t == null) return false; try { return !isObj(JSON.parse(t)); } catch (x) { return true; } });
  if (bad.length) { saving = false; saveFailed(bad[0] + ' was changed by someone else and is damaged (it cannot be read), so it cannot be merged; repair or remove it, then save'); updateSaveBtn(); return; }
  var now = toPieces(clean, true), merged = {}, issues = [], names = [], trio = {};
  Object.keys(conf).forEach(function (p) {
    var c = conf[p] || {}, theirs = c.text == null ? null : JSON.parse(c.text), who = { by: theirs && theirs._by || '', at: theirs && theirs._at || '' };
    if (theirs) stripMeta(theirs);
    if (c.text == null) delete FP[p]; else FP[p] = c.fp || fingerprint(c.text);
    var base = c.base !== undefined ? (c.base == null ? null : JSON.parse(c.base)) : SAVED[p] ? JSON.parse(SAVED[p]) : null, ours = now[p] === undefined ? null : now[p];
    // the three versions, for the line-by-line merge
    if (p.indexOf('bodies/') === 0) {
      var bb = bodyUp(base);
      trio[p] = { base: bb, theirs: alignBody(theirs, bb), ours: alignBody(ours, bb) };
    }
    merged[p] = mergePiece(p, base, theirs, ours, issues, who.by || 'someone else');
    if (theirs) {
      SAVED[p] = JSON.stringify(theirs, null, 1);
      STAMPS[p] = c.stamp || null;
      WHO[p] = who;
    } else {
      delete SAVED[p];
      delete STAMPS[p];
      delete WHO[p];
    }
    if (who.by && names.indexOf(who.by) < 0) names.push(who.by);
    rebaseHistory(p, base, theirs);
  });
  var finish = function () {
    MERGE_PENDING = false;
    useStory(overlayPieces(piecesNow(now), merged)); dirty = true; editSeq++;
    toast((why === 'overwritten' ? (names.length ? names.join(', ') : 'Someone else') + ' saved at the same moment as you and replaced part of your save; both are merged now' : (names.length ? 'Merged changes saved by ' + names.join(', ') : 'Merged changes saved elsewhere')) + (issues.length ? '; ' + issues.length + ' settled by you.' : '.') + ' Saving again.');
    saveToApp();
  };
  if (!issues.length) { finish([]); return; }
  setStatus('Merging…', 'warn'); $('#saveState').title = 'Merging: choose what to keep in the window';
  // until the person has chosen, no save may go on (theirs is already recorded as what is on disk: a save now would write over it)
  MERGE_PENDING = true;
  if (NATIVE) toApp({ type: 'saveEnded', ok: false, merging: true, msg: 'someone else changed the same part of the story a moment ago. Choose what to keep in the merge window, then save' });
  openConflicts(issues, merged, finish, trio);
}
// the story as it is at this moment, in pieces (review 2026-12-09 mac/web #2: a window ends by laying its choices over the story as it is when the button is pressed,
// never over the copy taken when it opened: texts read and merges finished meanwhile stay)
function piecesNow(fallback) { try { return toPieces(validateData(D), true); } catch (e) { return fallback; } }
// the story's pieces with merged ones put in (null: that file is gone)
function overlayPieces(now, merged) {
  var pcs = {};
  Object.keys(now).forEach(function (p) { pcs[p] = now[p]; });
  Object.keys(merged).forEach(function (p) {
    if (merged[p] === null) delete pcs[p];
    else pcs[p] = merged[p];
  });
  return pcs;
}
// the story becomes these pieces, and every view shows it
// an open editing window shows the story as it was: after the story is replaced (a merge), it is drawn again from the story now, or closed (review 2026-12-09 mac/web #7)
function refreshOpenDialogs() {
  if ($('#colPop')) closePop();
  var fills = { dlgMoments: fillMoments, dlgPlaces: fillPlaces, dlgChars: fillChars, dlgWeap: fillWeapons, dlgGroups: fillGroups, dlgPlotlines: ADDONS.storylines ? fillPlotlines : null, dlgTabs: fillAllTabs };
  Array.prototype.forEach.call(document.querySelectorAll('dialog[open]'), function (d) {
    if (fills[d.id]) fills[d.id]();
    else if (d.id === 'dlgAlias' || d.id === 'dlgFilter') d.close();
  });
}
function useStory(pcs) {
  D = fromPieces(JSON.parse(JSON.stringify(pcs)));
  // checked like a story at opening (a merged-in file from someone else is no more trusted than one read); past a limit it is kept whole, and the save says so
  try { var uc = [], vd = validateData(D, uc); if (!uc.length) D = vd; } catch (e) {}
  derive();
  renderAll();
  renderArmed();
  if (DT.kind) showDetail();
  if (S.rel && ADDONS.connections) buildRel();
  refreshOpenDialogs();
}
function getAt(obj, path) {
  var cur = obj;
  for (var i = 0; i < path.length && cur; i++) {
    var s = path[i];
    cur = s.charAt(0) === '#' ? (Array.isArray(cur) ? cur.filter(function (y) { return itemId(y) === s.slice(1); })[0] : undefined) : cur[s];
  } return cur;
}
