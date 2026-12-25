/* ---------- who changed what: the last save of the open item, and its earlier versions ---------- */
function entryPieces(kind, id) { var nm = pieceName(kind + ':' + id); return ['entries/' + nm, 'bodies/' + nm, 'snaps/' + nm]; }
function whoOf(kind, id) {
  var best = null;
  entryPieces(kind, id).forEach(function (p) {
    var w = WHO[p];
    if (w && w.at && (!best || w.at > best.at)) best = w;
  });
  return best;
}
function fmtWhen(iso) { return String(iso || '').replace('T', ' ').slice(0, 16); }
function buildWhoLine() {
  var el = $('#dWho');
  if (!el || !DT.kind) return;
  var w = whoOf(DT.kind, DT.id);
  el.querySelector('.wt').textContent = w ? 'Last saved by ' + (w.by || 'someone') + ', ' + fmtWhen(w.at) : 'Not saved in pieces yet';
  var k = DT.kind + ':' + DT.id, PR = PRES || {}, ed = (PR.edits || {})[k] || [], op = ((PR.opens || {})[k] || []).filter(function (n) { return ed.indexOf(n) < 0; }), wp = el.querySelector('.wp');   // someone else changing this too: said before it clashes
  var msg = ed.length ? ed.join(' and ') + (ed.length === 1 ? ' is' : ' are') + ' changing this too (not saved yet)' : op.length ? op.join(' and ') + ' also ' + (op.length === 1 ? 'has' : 'have') + ' this open' : '';
  if (!msg) { if (wp) wp.remove(); return; } if (!wp) { wp = h('span', { 'class': 'wp' }); el.insertBefore(wp, el.firstChild); } wp.textContent = msg; }
function historyAt(path) { return '/history/' + path.split('/').map(encodeURIComponent).join('/'); }
function askVersions(paths, cb) {   // the kept versions of these files, newest first
  var when = function (v) { return v.name.slice(0, 15) + ' ' + v.at + ' ' + v.name; };   // (by the name's UTC time, not by "at", the time where each writer was)
  Promise.all(paths.map(function (p) { return askStory(historyAt(p)); })).then(function (all) {
    var list = all.reduce(function (l, r) { return l.concat(r.versions || []); }, []);
    cb(list.sort(function (a, b) { return when(a) < when(b) ? 1 : -1; }));
  });
}
function askVersion(path, name, cb) { askStory(historyAt(path) + '/' + encodeURIComponent(name)).then(function (r) { cb(typeof r.text === 'string' ? r.text : null); }); }
function openCompareBodies(path, key, ours, theirs, o) {   // two copies of one bodies/ file side by side, line by line, like the merge window: take lines from the right into the left. o: { lead, mine, theirName, against, done, where, apply(result), only: one text's loc }
  var empty = function () { return { key: key, text: {}, notes: {}, scenes: {} }; };
  var tb = bodyUp(isObj(theirs) ? theirs : empty()), ob = bodyUp(isObj(ours) ? ours : empty()), orig = bodyUp(isObj(ours) ? ours : empty());
  var seen = {}, groups = [];
  bodyTexts(ob).concat(bodyTexts(tb)).forEach(function (x) {
    var k = x.loc.join('|'); if (seen[k]) return; seen[k] = 1;
    if (o.only && o.only.join('|') !== k) return;
    if (x.loc[0] !== 'text' && getAt(ob, x.loc) === undefined) return;   // a scene or side note that is gone now: nothing to put its lines into
    var lm = getAt(ob, x.loc) || [], lt = getAt(tb, x.loc) || [];
    if (paraStr(lm) === paraStr(lt)) return;
    setAt(ob, x.loc, paraList(paraStr(lm), lt));   // the left side gets the right side's line ids by matching words, so only real differences show
    groups.push({ piece: path, key: key, loc: x.loc, by: o.theirName, where: o.where });
  });
  var trio = {}; trio[path] = { base: tb, theirs: tb, ours: ob };
  var merged = {}; merged[path] = JSON.parse(JSON.stringify(ob));
  openConflicts([], merged, function () {
    var res = merged[path], changed = false;
    // back to the left side's own line ids, so a save sees only the lines that changed
    groups.forEach(function (g) {
      var before = getAt(orig, g.loc) || [], now = getAt(res, g.loc) || [];
      if (paraStr(before) !== paraStr(now)) changed = true;
      setAt(res, g.loc, paraList(paraStr(now), before));
    });
    if (!changed) { toast('Nothing was changed.'); return; }
    o.apply(res);
  }, trio, { compare: true, groups: groups, title: o.title || 'Compare', lead: o.lead, mine: o.mine, theirsAll: 'All from ' + (o.theirName || 'the other'), mineAll: 'Keep the left as it is', against: o.against, done: o.done || 'Use the result', cancel: true });
}
function versionLabel(v) { return fmtWhen(v.at) + ' · ' + (v.by || 'someone'); }
function openVersionCompare(path, list, name, other, after) {   // a saved version of an entry's text (right) next to the text in use now, or another saved version (left)
  var bm = /^bodies\/([a-z]+)--(.+)\.json$/.exec(path); if (!bm) return; var key = PATHKEY[path] || bm[1] + ':' + decodeURIComponent(bm[2]);
  var vs = list.filter(function (x) { return x.path === path; }), vOf = function (nm) {
    return vs.filter(function (x) { return x.name === nm; })[0];
  }, right = vOf(name);
  var read = function (nm, cb) {
    askVersion(path, nm, function (txt) {
      var ob;
      if (txt == null) return cb(undefined);
      try { ob = JSON.parse(txt); } catch (e) { return cb(undefined); } cb(ob && ob._removed ? null : stripMeta(ob));
    });
  };
  loadPieces([key], false).then(function () {
    read(name, function (th) {
      if (th === undefined) { showError('That version could not be read.'); return; }
      var go = function (ours, leftName) {
        openCompareBodies(path, key, ours, th, {
          title: 'Compare versions', mine: leftName, theirName: 'Saved ' + versionLabel(right),
          lead: 'Left: ' + (other ? 'the version saved ' + versionLabel(vOf(other)) : 'the text in use now') + '. Right: the version saved ' + versionLabel(right) + '. Take any line from the right with «, or edit the result; nothing changes until you press “Use the result”.',
          against: {
            label: 'Compare it with:', value: other || '', options: [['', 'The text in use now']].concat(vs.filter(function (x) { return x.name !== name; }).map(function (x) { return [x.name, 'Saved ' + versionLabel(x)]; })), onChange: function (val) { openVersionCompare(path, list, name, val, after); }
          },
          apply: function (res) {
            var clean; try { clean = validateData(D); } catch (e) { return; }
            clearTimeout(histTimer); pushHistory(); BODY_LOADED[key] = true;
            var pcs = toPieces(clean, false); pcs[path] = res; useStory(pcs); scheduleSave(); pushHistory();
            if (after) after(); toast('The text now has the lines you chose. Press Save to keep it, or ' + undoKey() + ' to undo.');
          }
        });
      };
      if (!other) { var clean; try { clean = validateData(D); } catch (e) { return; } go(toPieces(clean, false)[path], 'Now'); }
      else read(other, function (o2) {
        if (o2 === undefined) {
          showError('That version could not be read.');
          return;
        } go(o2, 'Saved ' + versionLabel(vOf(other)));
      });
    });
  });
}
function openHistory(kind, id) {   // the earlier versions of this item's files (each save keeps the one it replaced): who saved each, and when; one can be brought back as an unsaved change
  var info = dInfo(); askVersions(entryPieces(kind, id), function (list) {
    var d = tempDialog('dlgHistory', 'History');
    d.appendChild(h('h3', { text: 'History of ' + (info ? info.name : id) }));
    var w = whoOf(kind, id);
    d.appendChild(h('p', { 'class': 'muted', text: (w ? 'Last saved by ' + (w.by || 'someone') + ', ' + fmtWhen(w.at) + '. ' : '') + 'Every saved version is kept (the newest 30 of each file). Bringing one back changes only this item, as an unsaved change: press Save to keep it.' }));
    var box = h('div', { style: 'max-height:50vh;overflow:auto' });
    if (!list.length) box.appendChild(h('p', { 'class': 'muted', text: 'No earlier versions yet.' }));
    list.forEach(function (v) {
      var what = /^bodies\//.test(v.path) ? 'text' : /^snaps\//.test(v.path) ? 'snapshots' : 'details';
      var inUse = !!v.fp && v.fp === FP[v.path], use = h('button', { 'class': 'btn small', type: 'button', text: inUse ? 'In use now' : 'Bring back' });
      if (inUse) use.disabled = true;
      var cmpB = null;
      if (what === 'text' && !inUse) {
        cmpB = h('button', { 'class': 'btn small', type: 'button', title: 'See this version next to the text now, line by line, and take lines from it', text: 'Compare' });
        cmpB.addEventListener('click', function () {
          openVersionCompare(v.path, list, v.name, '', function () { dropDlg(d); });
        });
      }
      use.addEventListener('click', function () { askVersion(v.path, v.name, function (txt) {
        if (txt == null) { showError('That version could not be read.'); return; }
        var o; try { o = JSON.parse(txt); } catch (e) { showError('That version could not be read.'); return; } stripMeta(o);
        var clean; try { clean = validateData(D); } catch (e) { return; }
        clearTimeout(histTimer); pushHistory();
        // the brought-back text is in memory now
        var vk = PATHKEY[v.path] || o.key;
        if (vk && v.path.indexOf('bodies/') === 0) BODY_LOADED[vk] = true;
        if (vk && v.path.indexOf('snaps/') === 0) SNAPS_LOADED[vk] = true;
        var pcs = toPieces(clean, false); pcs[v.path] = o; useStory(pcs); scheduleSave(); pushHistory();
        dropDlg(d); toast('The ' + what + ' saved by ' + (v.by || 'someone') + ' at ' + fmtWhen(v.at) + ' is back. Press Save to keep it, or ' + undoKey() + ' to undo.');
      }); });
      box.appendChild(h('div', { 'class': 'hrow', style: 'display:flex;gap:10px;align-items:center;padding:6px 0;border-top:1px solid var(--ring)' }, [h('span', { style: 'flex:1', text: fmtWhen(v.at) + ' · ' + (v.by || 'someone') + ' · ' + what }), cmpB, use].filter(Boolean)));
    });
    d.appendChild(box);
    var cl = h('button', { 'class': 'btn', type: 'button', text: 'Close' }); cl.addEventListener('click', function () { dropDlg(d); });
    d.appendChild(h('div', { 'class': 'row', style: 'margin-top:10px' }, [cl])); document.body.appendChild(d); d.showModal();
  });
}
