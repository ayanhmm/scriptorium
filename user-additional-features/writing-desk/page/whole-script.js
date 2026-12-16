var WRC = { c: new Set(), s: new Set(), init: false };   // whole script: the chapters (by id) and scenes ('mid|sid') that are folded shut; init: everything starts folded the first time
function wrScrollTo(card) {
  var cb = card.parentElement, tg = cb && cb.classList.contains('wrChapBody') && cb.firstElementChild === card ? cb.previousElementSibling : card;
  tg.scrollIntoView({ block: 'start' });
}
function wrRefreshSub() {   // whole script: the location and storylines shown under a scene's heading follow the Scene settings
  if (!WR || !WR.all) return; var card = $('#dBody').querySelector('[data-mid="' + WR.mid + '"][data-sid="' + WR.sid + '"]'); if (!card) return;
  var old = card.querySelector('.ssub');
  if (old) old.remove();
  var sc = scenesOfChapter(WR.mid).filter(function (x) { return x.id === WR.sid; })[0], nb = sc && sceneSub(sc), hd = card.querySelector('.scenehead');
  if (nb && hd) hd.after(nb);
}
function wrApplyFolds() {
  var body = $('#dBody');
  body.querySelectorAll('.wrChap').forEach(function (c) {
    var cl = WRC.c.has(c.getAttribute('data-mid'));
    c.classList.toggle('closed', cl);
    var b = c.querySelector('.wrChapHead .wrTog');
    if (b) {
      b.textContent = cl ? '▸' : '▾';
      b.setAttribute('aria-expanded', cl ? 'false' : 'true');
    }
  });
  body.querySelectorAll('.ncard.wr').forEach(function (c) {
    var k = c.getAttribute('data-mid') + '|' + c.getAttribute('data-sid'), f = WRC.s.has(k);
    c.classList.toggle('folded', f);
    var b = c.querySelector('.scenehead .wrTog');
    if (b) {
      b.textContent = f ? '▸' : '▾';
      b.setAttribute('aria-expanded', f ? 'false' : 'true');
    }
  });
}
function wrUnfold(mid, sid) { var ch = WRC.c.delete(mid), sh = WRC.s.delete(mid + '|' + sid); if (ch || sh) wrApplyFolds(); }
var WRE = null;   // whole-script mode: the scene being edited as 'mid|sid'; null = everything is in reading mode (the default)
function scriptFlat() {
  return orderedScenes().filter(function (f) { return scenesOfChapter(f.mid).indexOf(f.sc) >= 0; });
}
function scriptCard(f) {   // one scene of the whole script: read-only text with its heading, or (for the one being edited) a writing box
  var sc = f.sc, mid = f.mid, key = mid + '|' + sc.id, editing = WRE === key, en = dEntry('episode', mid, true), saveS = function () { touch(SCENEV ? {} : { noRender: true }); }, save = function () { touch({ noRender: true }); };
  var card = h('div', { 'class': 'ncard scene wr' + (WR.sid === sc.id && WR.mid === mid ? ' cur' : '') + (editing ? ' editing' : ''), 'data-sid': sc.id, 'data-mid': mid }), head = h('div', { 'class': 'nh scenehead' }), folded = WRC.s.has(key);
  if (folded) card.classList.add('folded');
  var tg = h('button', { 'class': 'btn small wrTog', type: 'button', 'aria-expanded': folded ? 'false' : 'true', 'aria-label': 'Fold or open this scene', text: folded ? '▸' : '▾' });
  var toggleScene = function () { if (WRC.s.has(key)) WRC.s.delete(key); else { if (WRE === key) setScriptEdit(null); WRC.s.add(key); } wrApplyFolds(); };
  tg.addEventListener('click', toggleScene); head.appendChild(tg);
  if (editing) {
    var ti = h('input', { type: 'text', value: sc.title, maxlength: 120, placeholder: 'Scene ' + (f.si + 1) + ' heading', 'aria-label': 'Scene heading', style: 'flex:1;min-width:0;font-weight:600' });
    ti.addEventListener('input', function () { sc.title = ti.value; saveS(); if (WR.sid === sc.id && WR.mid === mid) wrLabels(); }); head.appendChild(ti);
  } else {
    var wt2 = h('strong', { 'class': 'wrTitle', text: sc.title || 'Scene ' + (f.si + 1), title: 'Click to fold or open this scene' });
    wt2.addEventListener('click', toggleScene);
    head.appendChild(wt2);
  }
  var eb = h('button', { 'class': 'btn small wrEd', type: 'button', text: editing ? 'Done' : '✎ Edit', title: editing ? 'Back to reading this scene' : 'Edit this scene (or double-click its text)' });
  eb.addEventListener('click', function () { setScriptEdit(editing ? null : key); }); head.appendChild(eb); card.appendChild(head);
  { var sb = sceneSub(sc); if (sb) card.appendChild(sb); }
  var enter = function () { if (WR && (WR.mid !== mid || WR.sid !== sc.id)) wrFocus(mid, sc.id, false); };
  card.addEventListener('mousedown', enter); card.addEventListener('focusin', enter);
  if (editing) richEditor(card, en, function () { return sc.text; }, function (v) {
    sc.text = v;
    save();
  }, { placeholder: 'What happens in this scene…', label: 'Scene text', links: true, sid: sc.id, mid: mid, small: true, dialog: true });
  else {
    var rb = h('div', { 'class': 'rich' }); richInto(rb, sc.text || '(empty scene)', en.notes, goNote, markOf(en)); card.appendChild(rb);
    rb.title = 'Double-click to edit this scene';
    rb.addEventListener('dblclick', function (ev) {
      if (ev.target.closest && (ev.target.closest('a') || ev.target.closest('.dn'))) return;
      setScriptEdit(key, true);
    });
  }
  return card;
}
function setScriptEdit(key, atEnd) {   // switch which scene is being edited, swapping only the cards that change so the page keeps its place
  if (!WR || !WR.all || WRE === key) return; var prev = WRE, body = $('#dBody'), top = body.scrollTop;
  if (RTE_ACTIVE && RTE_ACTIVE.commit) RTE_ACTIVE.commit();
  WRE = key; if (key) { var kp = key.split('|'); WRC.s.delete(key); WRC.c.delete(kp[0]); }
  [prev, key].forEach(function (k) {
    if (!k) return;
    var pr = k.split('|'), old = body.querySelector('[data-mid="' + pr[0] + '"][data-sid="' + pr[1] + '"]'), f = scriptFlat().filter(function (x) { return x.mid === pr[0] && x.sc.id === pr[1]; })[0];
    if (!old || !f) return;
    var nc = scriptCard(f); old.replaceWith(nc);
  });
  EDITORS = EDITORS.filter(function (x) { if (document.body.contains(x.ed)) return true; x.dispose(); return false; });
  wrApplyFolds(); body.scrollTop = top;
  if (key) {
    var pk = key.split('|');
    wrFocus(pk[0], pk[1], false);
    var c = body.querySelector('[data-mid="' + pk[0] + '"][data-sid="' + pk[1] + '"] .rte');
    if (c) caretEnd(c);
  }
}
function bodyScriptAll(body, tb) {   // the writing desk with "Show entire script" on: every scene of the story on one page, in reading mode until you edit one
  var fl = scriptFlat();
  if (!fl.length) {
    body.appendChild(h('div', { 'class': 'muted', text: 'There are no scenes yet. Add one in a chapter’s Plot tab.' }));
    return;
  }
  var bar = h('div', { 'class': 'wrAllBar' }), ca = h('button', { 'class': 'btn small', type: 'button', text: 'Close all', title: 'Fold every chapter and scene shut' }), oa = h('button', { 'class': 'btn small', type: 'button', text: 'Open all', title: 'Open every chapter and scene' });
  ca.addEventListener('click', function () {
    if (WRE) setScriptEdit(null);
    fl.forEach(function (f) {
      WRC.c.add(f.mid);
      WRC.s.add(f.mid + '|' + f.sc.id);
    });
    wrApplyFolds();
  });
  oa.addEventListener('click', function () { WRC.c.clear(); WRC.s.clear(); wrApplyFolds(); });
  bar.appendChild(ca); bar.appendChild(oa); body.appendChild(bar);
  var lastM = null, grp = null, gb = null;
  fl.forEach(function (f) {
    if (f.mid !== lastM) {
      lastM = f.mid; grp = h('div', { 'class': 'wrChap', 'data-mid': f.mid }); gb = h('div', { 'class': 'wrChapBody' });
      var hd = h('div', { 'class': 'wrChapHead', title: 'Click to fold or open this chapter' }), ct = h('button', { 'class': 'btn small wrTog', type: 'button', 'aria-label': 'Fold or open this chapter', text: '▾' });
      hd.appendChild(ct); hd.appendChild(h('span', { text: chapTitle(f.ci, CH[f.ci]) }));
      hd.addEventListener('click', function () {
        var m = f.mid;
        if (WRC.c.has(m)) WRC.c.delete(m);
        else {
          if (WRE && WRE.split('|')[0] === m) setScriptEdit(null);
          WRC.c.add(m);
        } wrApplyFolds();
      });
      grp.appendChild(hd); grp.appendChild(gb); body.appendChild(grp);
    }
    gb.appendChild(scriptCard(f));
  });
  var curKey = WR.mid + '|' + WR.sid;
  // the first time: every chapter and scene folded shut
  if (!WRC.init) {
    WRC.init = true;
    WRC.cur = curKey;
    fl.forEach(function (f) {
      WRC.c.add(f.mid);
      WRC.s.add(f.mid + '|' + f.sc.id);
    });
    wrApplyFolds();
  }
  // moving to another scene (jump, ◀ ▶) opens it; a rebuild keeps the folds as they were
  else {
    if (WRC.cur !== curKey) {
      WRC.cur = curKey;
      WRC.c.delete(WR.mid);
      WRC.s.delete(curKey);
    } wrApplyFolds();
  }
  var cur = body.querySelector('[data-sid="' + WR.sid + '"][data-mid="' + WR.mid + '"]');
  if (cur) { wrScrollTo(cur); if (WRE && DT.focusEditor) { var fe = cur.querySelector('.rte'); if (fe) caretEnd(fe); } }
  DT.focusEditor = null;
}
