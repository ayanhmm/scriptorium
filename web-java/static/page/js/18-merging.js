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
  var id = decodeURIComponent(m[3]), nm = m[2] === 'episode' ? (CIDX[id] !== undefined ? 'Chapter ' + (CIDX[id] + 1) + ' ' + (CH[CIDX[id]].title || '') : id) : ((ENT.get(id) || WEP.get(id) || {}).name || id);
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
function openConflicts(issues, merged, finish, trio, opts) {   // what both of you changed. A text is merged like in IntelliJ / git: yours | result | theirs, line by line; take any line from either side, add both, or edit the result
  trio = trio || {}; opts = opts || {};
  var d = tempDialog('dlgConflicts', 'Merge changes');
  var sh = footShell(d, opts.title || 'Merge changes'), body = sh.body, box = sh.box;
  var names = []; issues.forEach(function (x) { if (x.by && names.indexOf(x.by) < 0) names.push(x.by); }); var who = names.join(', ') || 'Theirs';
  var lead = h('p', { 'class': 'muted revlead' }); body.appendChild(lead);
  var txt = function (v) { return isObj(v) && typeof v.t === 'string' ? v.t : typeof v === 'string' ? v : null; };
  var groups = opts.groups || [], byKey = {}, others = [];
  if (!opts.groups) issues.forEach(function (iss) {
    var pth = iss.path, bm = /^bodies\/([a-z]+)--(.+)\.json$/.exec(iss.piece), pi = pth.findIndex(function (s) { return /^#id:/.test(s); });
    var loc0 = pth.slice(0, pi), paras = (loc0[0] === 'text' && loc0.length === 2) || (loc0[0] === 'notes' && loc0.length === 3 && loc0[2] === 'text') || (loc0[0] === 'scenes' && loc0.length === 3);   // a text, a side note's text, a scene: lists of paragraphs (not a note's comments)
    if (!bm || pi < 0 || !trio[iss.piece] || !paras) { others.push(iss); return; }
    var gk = iss.piece + '|' + pth.slice(0, pi).join('|');
    if (!byKey[gk]) {
      byKey[gk] = { piece: iss.piece, key: bm[1] + ':' + decodeURIComponent(bm[2]), loc: pth.slice(0, pi), n: 0, by: iss.by || '' };
      groups.push(byKey[gk]);
    } byKey[gk].n++;
  });
  var allRows = [], unresolved = function () { return allRows.filter(function (r) { return r.kind === 'conflict' && !r.touched; }).length; };
  var updLead = function () {
    var u = unresolved();
    if (opts.compare) {
      var nd = allRows.filter(function (r) { return r.kind !== 'same'; }).length;
      lead.textContent = opts.lead + ' ' + (nd ? nd + ' line' + (nd === 1 ? ' differs' : 's differ') + '.' : 'The two are the same.');
      return;
    } if (opts.lead) {
      lead.textContent = opts.lead + ' ' + (u ? u + ' line' + (u === 1 ? '' : 's') + ' changed on both sides ' + (u === 1 ? 'needs' : 'need') + ' a look.' : 'Nothing else needs a look.');
      return;
    } lead.textContent = who + ' saved changes to the same ' + (groups.length === 1 ? 'text' : 'texts') + ' while you were working. Lines only one of you changed are already in the result. ' + (u ? u + ' line' + (u === 1 ? '' : 's') + ' changed by both of you ' + (u === 1 ? 'needs' : 'need') + ' a look (yours is in the result until you choose).' : 'Every clash has been looked at.');
  };
  groups.forEach(function (g) {
    var t3 = trio[g.piece], lb = getAt(t3.base, g.loc) || [], lm = getAt(t3.ours, g.loc) || [], lt = getAt(t3.theirs, g.loc) || [], lr = getAt(merged[g.piece], g.loc) || [];
    var B = Object.create(null), M = Object.create(null), T = Object.create(null);   // (keyed by paragraph ids from other people's files: review 2026-12-09 mac/web #8)
    lb.forEach(function (p) { B[p.id] = p.t; });
    lm.forEach(function (p) { M[p.id] = p.t; });
    lt.forEach(function (p) { T[p.id] = p.t; });
    var order = lr.map(function (p) { return p.id; }), seen = Object.create(null); order.forEach(function (id) { seen[id] = 1; });
    // lines someone removed stay in view, where they were
    [lm, lt, lb].forEach(function (l) {
      l.forEach(function (p, i) {
        if (seen[p.id]) return;
        var at = 0;
        for (var j = i - 1; j >= 0; j--) {
          var k = order.indexOf(l[j].id);
          if (k >= 0) {
            at = k + 1;
            break;
          }
        } order.splice(at, 0, p.id);
        seen[p.id] = 1;
      });
    });
    var rows = order.map(function (id) {
      var b = B[id], m = M[id], t = T[id], kind, r;
      // comparing: every difference can be taken from either side; nothing has to be decided
      if (opts.compare) {
        kind = m === t ? 'same' : 'conflict';
        r = m === undefined ? [] : [m];
        return { id: id, b: t, m: m, t: t, kind: kind, r: r, touched: true };
      }
      if (m === t) {
        kind = m === b ? 'same' : 'both';
        r = m === undefined ? [] : [m];
      } else if (m === b) {
        kind = 'theirs';
        r = t === undefined ? [] : [t];
      } else if (t === b) {
        kind = 'mine';
        r = m === undefined ? [] : [m];
      } else {
        kind = 'conflict';
        r = m === undefined ? [] : [m];
      }
      return { id: id, b: b, m: m, t: t, kind: kind, r: r, touched: false };
    });
    g.rows = rows; allRows = allRows.concat(rows);
    var card = h('div', { 'class': 'revtext mcard' });
    card.appendChild(h('div', { 'class': 'revhead' }, [h('span', { 'class': 'revwhere', text: g.where || textWhere(g.key, g.loc) }), h('span', {}, [
      (function () {
        var b = h('button', { 'class': 'btn small', type: 'button', text: opts.mineAll || (opts.mine ? 'All ' + opts.mine.toLowerCase() : 'All yours') });
        b.addEventListener('click', function () {
          rows.forEach(function (r) {
            r.r = r.m === undefined ? [] : [r.m];
            r.touched = true;
          });
          draw();
        });
        return b;
      })(), ' ',
      (function () {
        var b = h('button', { 'class': 'btn small', type: 'button', text: opts.theirsAll || 'All theirs' });
        b.addEventListener('click', function () {
          rows.forEach(function (r) {
            r.r = r.t === undefined ? [] : [r.t];
            r.touched = true;
          });
          draw();
        });
        return b;
      })()])]));
    var grid = h('div', { 'class': 'm3' }); card.appendChild(grid); body.appendChild(card);
    var open = {};
    var draw = function () {
      grid.replaceChildren(h('div', { 'class': 'm3h' }, [h('span', { text: opts.mine || 'Yours' }), h('span', { text: 'Result' }), h('span', { text: g.by || who })]));
      var near = {}; rows.forEach(function (r, i) { if (r.kind !== 'same') for (var k = i - 2; k <= i + 2; k++) near[k] = 1; });
      var i = 0;
      while (i < rows.length) {
        if (!near[i] && !open[i]) {
          var s0 = i;
          while (i < rows.length && !near[i]) i++;
          (function (a, z) {
            var f = h('button', { type: 'button', 'class': 'm3fold', text: '… ' + (z - a) + ' unchanged line' + (z - a === 1 ? '' : 's') + ' (show)' });
            f.addEventListener('click', function () {
              for (var k = a; k < z; k++) open[k] = 1;
              draw();
            });
            grid.appendChild(f);
          })(s0, i);
          continue;
        }
        grid.appendChild(rowEl(rows[i])); i++;
      }
      updLead();
    };
    var cell = function (v, cls, ops) {
      var c = h('div', { 'class': 'm3c ' + cls });
      if (v === undefined) c.appendChild(h('span', { 'class': 'muted m3none', text: '—' }));
      else c.appendChild(ops ? diffEl(ops, cls.indexOf('side-m') === 0 ? '+' : '-', cls.indexOf('side-m') === 0 ? 'm' : 't') : h('span', { 'class': 'pdiff', text: stripLinks(v) || ' ' }));
      return c;
    };
    var rowEl = function (r) {
      var el = h('div', { 'class': 'm3r k-' + r.kind + (r.kind === 'conflict' && !r.touched ? ' open' : '') });
      var mOps = r.kind === 'conflict' && r.m !== undefined && r.t !== undefined ? wordDiff(r.t, r.m) : null;
      var cm = cell(r.m, 'side-m' + (r.m !== r.b || (opts.compare && r.m !== r.t) ? ' chg' : ''), mOps), ct = cell(r.t, 'side-t' + (r.t !== r.b || (opts.compare && r.m !== r.t) ? ' chg' : ''), mOps);
      var act = function (side, v) {
        var w = h('div', { 'class': 'm3act' }); if (r.kind === 'same') return w;
        var take = h('button', { type: 'button', 'class': 'm3btn', 'data-c': side === 'm' ? 'mine' : 'theirs', title: v === undefined ? 'Use this side: the line is left out' : 'Use this line', text: side === 'm' ? '»' : '«' });
        take.addEventListener('click', function () { r.r = v === undefined ? [] : [v]; r.touched = true; draw(); }); w.appendChild(take);
        if (v !== undefined) {
          var add = h('button', { type: 'button', 'class': 'm3btn', 'data-c': side === 'm' ? 'add-mine' : 'add-theirs', title: 'Add this line to the result too', text: '+' });
          add.addEventListener('click', function () {
            r.r = r.r.concat([v]);
            r.touched = true;
            draw();
          });
          w.appendChild(add);
        }
        return w;
      };
      var res = h('div', { 'class': 'm3c res', contenteditable: 'plaintext-only', spellcheck: 'false', 'data-ph': r.r.length ? '(blank line)' : '(line left out)' });
      // read as text; the formatting marks and links show only while editing, so they are kept
      var shown = function () {
        res.textContent = r.r.map(function (x) { return stripLinks(x); }).join('\n');
      };
      shown(); res.title = 'Click to edit. While you edit, the line shows its formatting marks and links: keep them as they are.';
      res.addEventListener('focus', function () { res.textContent = r.r.join('\n'); res.classList.add('raw'); });
      res.addEventListener('blur', function () { res.classList.remove('raw'); shown(); });
      res.addEventListener('input', function () {
        var v = res.innerText.replace(/\n$/, '');
        r.r = v === '' ? [] : v.split('\n');
        res.setAttribute('data-ph', '(line left out)');
        r.touched = true;
        el.classList.remove('open');
        updLead();
      });
      cm.appendChild(act('m', r.m)); ct.insertBefore(act('t', r.t), ct.firstChild);
      el.appendChild(cm); el.appendChild(res); el.appendChild(ct);
      if (r.kind === 'conflict' && r.m !== undefined && r.t !== undefined) {   // shortcuts for the usual answers
        var q = h('div', { 'class': 'm3quick' });
        [['both', 'Both'], ['both2', 'Both, theirs first']].forEach(function (o) {
          var b = h('button', { type: 'button', 'class': 'btn small', 'data-c': o[0], text: o[1] });
          b.addEventListener('click', function () {
            r.r = o[0] === 'both' ? [r.m, r.t] : [r.t, r.m];
            r.touched = true;
            draw();
          });
          q.appendChild(b);
        });
        el.appendChild(q);
      }
      return el;
    };
    draw();
  });
  others.forEach(function (iss, i) {   // anything that is not a line of text: a plain choice
    var where = pieceLabel(iss.piece) + (iss.path.length ? ' › ' + iss.path.map(function (s) { return s.replace(/^#(id|k|v):/, ''); }).join(' › ') : '');
    var row = h('fieldset', { 'class': 'conf revtext' }); row.appendChild(h('legend', { text: where }));
    [['mine', 'Yours: ' + issueText(iss.mine)], ['theirs', (iss.by || 'Theirs') + ': ' + issueText(iss.theirs)]].forEach(function (o) {
      var r = h('input', { type: 'radio', name: 'cfo' + i, value: o[0] });
      if (o[0] === iss.choice) r.checked = true;
      r.addEventListener('change', function () { iss.choice = o[0]; });
      row.appendChild(h('label', { style: 'display:block;margin:3px 0' }, [r, document.createTextNode(' ' + o[1])]));
    });
    body.appendChild(row);
  });
  updLead();
  if (opts.against) {   // what the left side is compared with: a choice that opens the window again
    var sel = h('select', { id: 'cmpAgainst', 'aria-label': opts.against.label });
    opts.against.options.forEach(function (o) {
      var op = h('option', { value: o[0], text: o[1] });
      if (o[0] === opts.against.value) op.selected = true;
      sel.appendChild(op);
    });
    sel.addEventListener('change', function () { dropDlg(d); opts.against.onChange(sel.value); });
    body.insertBefore(h('label', { 'class': 'cmpwith' }, [document.createTextNode(opts.against.label + ' '), sel]), lead.nextSibling);
  }
  if (opts.compare && !groups.length) body.appendChild(h('p', { 'class': 'muted', text: 'No text differs.' }));
  var done = h('button', { 'class': 'btn primary dirty', type: 'button', id: 'confDone', text: opts.done || 'Keep the result and save' });
  var close = function () {
    others.forEach(function (iss) {
      if (iss.choice !== 'theirs') return;
      if (!iss.path.length) merged[iss.piece] = iss.theirs === null ? null : iss.theirs;
      else if (merged[iss.piece]) setAt(merged[iss.piece], iss.path, iss.theirs);
    });
    groups.forEach(function (g) {
      var m = merged[g.piece]; if (!m) return; var used = {}, out = [];
      g.rows.forEach(function (r) {
        r.r.forEach(function (t, k) {
          var id = k === 0 && !used[r.id] ? r.id : hashId(t), c = 1;
          while (used[id]) id = hashId(t + '#' + (c++));
          used[id] = 1;
          out.push({ id: id, t: t });
        });
      });
      var parent = m;
      for (var q = 0; q < g.loc.length - 1 && parent; q++) {
        if (!isObj(parent[g.loc[q]])) parent[g.loc[q]] = {};
        parent = parent[g.loc[q]];
      } if (parent) parent[g.loc[g.loc.length - 1]] = out;
    });
    dropDlg(d); finish([]);
  };
  var cancel = function () { dropDlg(d); if (typeof opts.cancel === 'function') opts.cancel(); };
  done.addEventListener('click', close); d.addEventListener('cancel', function (ev) { ev.preventDefault(); if (opts.cancel) cancel(); else close(); });
  var foot = [h('span', { 'class': 'muted small', style: 'flex:1;align-self:center', text: '» or « puts that side’s line in the result; + adds it as well. Click a result line to edit it.' })];
  if (opts.cancel) {
    var cb = h('button', { 'class': 'btn', type: 'button', id: 'confCancel', text: 'Close without changes' });
    cb.addEventListener('click', cancel);
    foot.push(cb);
  }
  foot.push(done); box.appendChild(h('div', { 'class': 'dlg-f' }, foot));
  document.body.appendChild(d); d.showModal();
}
