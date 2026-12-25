/* ---------- scene snapshots: a named copy of a scene to compare with and go back to ---------- */
function snapNow() {
  var d = new Date(), z = function (n) { return (n < 10 ? '0' : '') + n; };
  return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes());
}
function saveSnap(sc, name) {
  var l = sc.snaps || (sc.snaps = []); if (l.length >= 30) { toast('A scene keeps 30 snapshots. Delete an old one first.'); return null; }
  var sn = { id: nextId(l, 'sn'), name: (name || '').trim().slice(0, 80) || 'Snapshot ' + (l.length + 1), at: snapNow(), title: sc.title || '', text: sc.text || '' };
  l.push(sn);
  touch({ noRender: true });
  return sn;
}
function openSnapDiff(sc, sn, other, after) {   // a snapshot (right) next to the scene as it is now, or another snapshot (left), line by line: take lines from the snapshot into the scene
  var l = sc.snaps || [], o2 = other ? l.filter(function (z) { return z.id === other; })[0] : null, leftText = o2 ? o2.text : sc.text || '';
  var wrap = function (t) { return { key: 'snap', text: {}, notes: {}, scenes: { s: { s: paraList(t || '', null) } } }; };
  var heads = (o2 ? o2.title : sc.title) !== sn.title ? ' The heading was “' + sn.title + '”, ' + (o2 ? 'in the other “' + o2.title + '”' : 'now “' + sc.title + '”') + '.' : '';
  openCompareBodies('bodies/snap.json', 'snap', wrap(leftText), wrap(sn.text), {
    title: 'Compare snapshots', where: 'Scene “' + (sc.title || 'Untitled') + '”', mine: o2 ? 'Snapshot “' + o2.name + '”' : 'The scene now', theirName: 'Snapshot “' + sn.name + '”',
    lead: 'Left: ' + (o2 ? 'snapshot “' + o2.name + '” (' + o2.at + ')' : 'the scene as it is now') + '. Right: snapshot “' + sn.name + '” (' + sn.at + ').' + heads + ' Take any line from the right with «; pressing “Use the result” puts the result in the scene (' + undoKey() + ' undoes it).',
    against: {
      label: 'Compare it with:', value: other || '', options: [['', 'The scene now']].concat(l.filter(function (z) { return z !== sn; }).map(function (z) { return [z.id, 'Snapshot “' + z.name + '” · ' + z.at]; })), onChange: function (val) { openSnapDiff(sc, sn, val, after); }
    },
    apply: function (res) {
      sc.text = paraStr(res.scenes.s.s);
      touch(SCENEV ? {} : { noRender: true });
      if (after) after();
      if (DT.kind && !SCENEV) showDetail();
      toast('The scene now has the lines you chose. ' + undoKey() + ' undoes it.');
    }
  });
}
function openSnapshots(anchor, sc, after) {
  openPop(anchor, 'Snapshots of “' + (sc.title || 'this scene') + '”', function (pop) {
    var list = h('div'), nm = h('input', { type: 'text', maxlength: 80, placeholder: 'Name, e.g. before the rewrite', 'aria-label': 'Name of the snapshot', style: 'width:100%;' + FIELD_CSS + ';margin-bottom:6px' });
    var save = h('button', { 'class': 'btn small', type: 'button', text: '＋ Save a snapshot of the scene as it is now' });
    var paint = function () {
      list.replaceChildren(); var l = (sc.snaps || []).slice().reverse();
      if (!l.length) list.appendChild(h('div', { 'class': 'small', style: 'margin-top:8px', text: 'No snapshots yet.' }));
      l.forEach(function (sn) {
        var row = h('div', { 'class': 'snrow' }), cmp = h('button', { 'class': 'btn small', type: 'button', title: 'See it next to the scene now, line by line, and take lines from it', text: 'Compare' }), rs = h('button', { 'class': 'btn small', type: 'button', title: 'Put the scene back as it was (the scene as it is now is kept as a snapshot first)', text: 'Restore' }), del = h('button', { 'class': 'btn small danger', type: 'button', 'aria-label': 'Delete this snapshot', text: '✕' });
        cmp.addEventListener('click', function () { closePop(); openSnapDiff(sc, sn, '', after); });
        rs.addEventListener('click', function () {
          if ((sc.text || '') !== sn.text || (sc.title || '') !== sn.title) { if (!saveSnap(sc, 'Before restoring “' + sn.name + '”')) return; }
          sc.text = sn.text;
          sc.title = sn.title;
          touch(SCENEV ? {} : { noRender: true });
          closePop();
          if (after) after();
          toast('Restored “' + sn.name + '”. The scene as it was is saved as a snapshot, and ' + undoKey() + ' undoes this.');
        });
        del.addEventListener('click', function () {
          sc.snaps = (sc.snaps || []).filter(function (z) { return z !== sn; });
          if (!sc.snaps.length) delete sc.snaps;
          touch({ noRender: true });
          paint();
          if (after) after();
        });
        row.appendChild(h('div', { 'class': 'snm' }, [h('strong', { text: sn.name }), h('span', { 'class': 'muted', text: ' ' + sn.at + ' · ' + wordCount(sn.text) + ' words' })]));
        row.appendChild(h('div', { 'class': 'snb' }, [cmp, rs, del]));
        list.appendChild(row);
      });
    };
    save.addEventListener('click', function () {
      if (saveSnap(sc, nm.value)) {
        nm.value = '';
        paint();
        if (after) after();
      }
    });
    nm.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') save.click(); });
    pop.appendChild(nm); pop.appendChild(save); pop.appendChild(list); paint();
  }, true);
}
