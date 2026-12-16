var EDITORS = [];
function dropEditors() { EDITORS.forEach(function (x) { x.dispose(); }); EDITORS = []; RTE_ACTIVE = null; if (RBAR) RBAR.cur = null; }

function goNote(nid) {
  if (WR) { openWrSide('notes', nid); return; }
  var nt = tabsFor(DT.kind).filter(function (x) { return x.type === 'notes'; })[0];
  if (!nt) {
    toast('This panel has no side-notes column (Columns… → add one).');
    return;
  }
  DT.flash = nid; selectTab(nt.id);
}
function textsOf(en) {   // every piece of text that can hold links, with where it lives
  var out = []; Object.keys(en.text || {}).forEach(function (tid) { if (tid !== '__unloaded') out.push({ tab: tid, text: en.text[tid] }); });
  entryScenes(en, function (sc, tid) { out.push({ tab: tid, scene: sc.id, text: sc.text }); });
  return out;
}
function refsOf(en, nid) {
  var out = [];
  textsOf(en).forEach(function (it) {
    var re = linkRe(), m;
    while ((m = re.exec(it.text))) if (m[2] === nid) out.push({ tab: it.tab, scene: it.scene || null, phrase: stripLinks(m[1]) });
  });
  return out;
}
function jumpToRef(r) {
  if (WR) {   // the words are in the scene being written: light them up; another scene: say so
    if (r.scene === WR.sid || !r.scene) {
      var hit = Array.prototype.slice.call(document.querySelectorAll('#dBody .ncard.wr a.nlink')).filter(function (x) { return (x.textContent || '').indexOf(r.phrase) >= 0; })[0];
      if (hit) {
        hit.classList.add('flash');
        hit.scrollIntoView({ block: 'center' });
        setTimeout(function () { hit.classList.remove('flash'); }, 1800);
      }
    }
    else toast('Those words are in another scene (“' + sceneTitleOf(WR.mid, r.scene) + '”). Use the ◀ ▶ arrows to go there.');
    return;
  }
  selectTab(r.tab); if (r.scene) { DT.closed.delete(r.scene); DT.flashScene = r.scene; buildDetailBody(); } }
function buildDetailBody() {
  var lk = DT.kind && dKey(DT.kind, DT.id); if (lk) touchUse([lk]);
  if (lk && unread(lk) && readFailed(lk)) {
    var bd1 = $('#dBody'), tr = h('button', { 'class': 'btn small', type: 'button', text: 'Try again' });
    tr.addEventListener('click', function () {
      delete READ_FAIL[lk];
      buildDetailBody();
    });
    if (bd1) bd1.replaceChildren(h('div', { 'class': 'muted', style: 'padding:14px' }, [document.createTextNode('This could not be read just now. '), tr]));
    return;
  }
  if (lk && unread(lk)) {
    var bd0 = $('#dBody');
    if (bd0) bd0.replaceChildren(h('div', { 'class': 'muted', style: 'padding:14px', text: 'Loading…' }));
    loadPieces([lk], true).then(function () { if (DT.kind && dKey(DT.kind, DT.id) === lk) buildDetailBody(); });
    return;
  }
  var body = $('#dBody'); dropEditors(); body.replaceChildren(); body.classList.toggle('scriptAll', !!(WR && WR.all)); if (RBAR) RBAR.refresh();
  var tb = tabsFor(DT.kind).filter(function (x) { return x.id === DT.tab; })[0]; if (!tb) return;
  var info = dInfo(); if (!info) return;
  if (tb.type === 'foreshadow') bodyForeshadow(body, tb, info);
  else if (tb.type === 'owners') bodyOwners(body, tb, info);
  else if (tb.type === 'weapons') bodyWeapons(body, tb, info);
  else if (tb.type === 'aliases') bodyAliases(body, tb, info);
  else if (tb.type === 'appearances') bodyAppears(body, tb, info);
  else if (tb.type === 'plot') {
    if (WR && WR.all) bodyScriptAll(body, tb);
    else bodyPlot(body, tb, info);
  } else if (tb.type === 'notes') bodyNotes(body, tb, info);
  else if (tb.type === 'images') { if (ADDONS.pictures) bodyImages(body, tb, info); else body.appendChild(h('p', { 'class': 'muted', text: 'Pictures cannot connect. Contact the app administrator to get it. (The pictures and their captions are kept in the story.)' })); }
  else bodyText(body, tb, info);
  if (DT.kind !== 'episode' && tb.type !== 'appearances') appearsFooter(body, DT.kind, DT.id);
  var tl = h('div', { 'class': 'hintline', style: 'margin-top:14px' }), tbn = h('button', { 'class': 'btn small', type: 'button', title: 'List this column for every character, belonging, location or chapter that has it', text: '▦ Table of every “' + tb.label + '”' });
  tbn.addEventListener('click', function () { S.tableMode = 'col:' + tb.id; persistPrefs(); setTable(true); }); tl.appendChild(tbn); body.appendChild(tl);
  if (WR && WSIDE) buildWrSide();
}
function editingState() {   // 'plot' while scenes are being edited, 'text' while a text column is a text box, else null
  if (!APP || !DT.kind || !$('#dBody') || (WR && WR.all)) return null;
  var tb = tabsFor(DT.kind).filter(function (x) { return x.id === DT.tab; })[0]; if (!tb) return null;
  if (tb.type === 'plot') {
    var en = dEntry(DT.kind, DT.id, false), sc = en && en.scenes && en.scenes[tb.id];
    return DT.editPlot && sc && sc.length ? 'plot' : null;
  }
  if (['text', 'weapons', 'owners'].indexOf(tb.type) >= 0 && DT.editTab === tb.id) return 'text';
  return null;
}
var downOutside = false;
document.addEventListener('mousedown', function (ev) {   // remember whether the press began outside the box being edited (the close happens after the click is handled)
  var st = editingState(), t = ev.target; downOutside = false; if (!st || !t || !t.closest) return;
  if (t.closest('#colPop, dialog, #ask, #toast, #pFormat, #tip, #dBody .bar')) return;
  downOutside = st === 'plot' ? !t.closest('#dBody .ncard.scene') : !t.closest('#dBody .rte');
}, true);
document.addEventListener('click', function () {
  if (!downOutside) return; downOutside = false;
  setTimeout(function () {
    var st = editingState();
    if (st === 'plot') {
      DT.editPlot = false;
      buildDetailBody();
    } else if (st === 'text') {
      DT.editTab = null;
      buildDetailBody();
    }
  }, 0);
});
function setSceneSpeaker(sc, idx, name) {   // change the speaker of the idx-th line of dialogue in a scene's saved text
  name = cleanSpeaker(name); if (!name) return;
  var lines = sc.text.split('\n'), k = -1;
  for (var i = 0; i < lines.length; i++) {
    var m = DLRE.exec(lines[i]);
    if (m) {
      k++;
      if (k === idx) {
        lines[i] = '\u27e6dn\u27e7' + name + '\u27e6/dn\u27e7' + lines[i].slice(m[0].length);
        break;
      }
    }
  }
  sc.text = lines.join('\n');
}
function caretEnd(ed) {
  ed.focus();
  var r = document.createRange();
  r.selectNodeContents(ed);
  r.collapse(false);
  var s0 = getSelection();
  s0.removeAllRanges();
  s0.addRange(r);
  try { ed.scrollIntoView({ block: 'nearest' }); } catch (e) {}
}
function bodyText(body, tb, info) {
  var kind = DT.kind, id = DT.id, en = dEntry(kind, id, false), val = (en && en.text[tb.id]) || '', notes = en ? en.notes : [];
  var hasText = !!(val && val.trim());   // a column that already has text opens as reading; it becomes a text box when you press Edit or double-click it, and closes again when you click elsewhere
  if (!APP || (hasText && DT.editTab !== tb.id)) {
    if (APP) {
      var rb = h('div', { 'class': 'bar' }), ed = h('button', { 'class': 'btn small', type: 'button', text: 'Edit' });
      ed.addEventListener('click', function () {
        DT.editTab = tb.id;
        DT.focusText = true;
        buildDetailBody();
      });
      rb.appendChild(ed);
      rb.appendChild(h('span', { 'class': 'muted', style: 'font-size:12px', text: 'Dotted-underlined words lead to a side note.' }));
      body.appendChild(rb);
    }
    var box = h('div', { 'class': 'rich' }); richInto(box, val || '(nothing written here yet)', notes, goNote, markOf(en)); body.appendChild(box);
    if (APP) {
      box.title = 'Double-click to edit';
      box.addEventListener('dblclick', function (ev) {
        if (ev.target.closest && ev.target.closest('a')) return;
        DT.editTab = tb.id;
        DT.focusText = true;
        buildDetailBody();
      });
    }
    return;
  }
  en = dEntry(kind, id, true); DT.editTab = tb.id;
  var ed2 = richEditor(body, en, function () { return en.text[tb.id] || ''; }, function (v) {
    if (v) en.text[tb.id] = v;
    else delete en.text[tb.id];
    touch({ noRender: true });
  }, { placeholder: tb.label + ' of ' + info.name + '…', label: tb.label, links: true });
  var rd = h('button', { 'class': 'btn small', type: 'button', text: 'Read' });
  rd.addEventListener('click', function () {
    DT.editTab = null;
    buildDetailBody();
  });
  ed2.ed.parentNode.insertBefore(h('div', { 'class': 'bar' }, [rd]), ed2.ed);
  if (DT.focusText) { DT.focusText = false; caretEnd(ed2.ed); }
}
// random, like newId
function nextId(list, prefix) {
  var id, taken = function (x) {
    return (list || []).some(function (n) { return n.id === x; });
  };
  do { id = prefix + rid(); } while (taken(id));
  return id;
}
function nextNoteId(en) { return nextId(en.notes, 'n'); }
function scenesOf(en, tb, writable) {   // the scenes of a plot column; a plot written before scenes existed becomes Scene 1
  if (!en.scenes) en.scenes = {};
  var l = en.scenes[tb.id];
  if (!l) {
    l = [];
    var old = en.text[tb.id];
    if (old) l.push({ id: 's1', title: 'Scene 1', text: old });
    if (writable) {
      en.scenes[tb.id] = l;
      if (old) {
        delete en.text[tb.id];
        touch({ noRender: true });
      }
    }
  }
  return l;
}
