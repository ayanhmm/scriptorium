/* ---------- editing: placing people, weapons, chapters, places ---------- */
// ids are random, so two people adding things to a shared story at the same time never hand out the same one
function rid() {
  var s = '';
  while (s.length < 6) s += Math.floor(Math.random() * 36).toString(36);
  return s;
}
function newId(prefix) { var whole = JSON.stringify(D), id; do { id = prefix + rid(); } while (whole.indexOf('"' + id + '"') >= 0); return id; }
function arm(id) {
  if (id) { S.sel = id; openCastGroupOf(id); }   // arriving on someone opens the Cast group that holds them
  S.armed = id || null;
  renderArmed(); applyFocus(); render(); updateHint(); buildCast();
}
function renderArmed() {
  var chip = $('#armedChip'); chip.replaceChildren();
  if (!APP || !S.armed || !entOf(S.armed)) { chip.hidden = true; return; }
  var e = entOf(S.armed); chip.hidden = false;
  chip.appendChild(iconFor(e, 13)); chip.appendChild(h('span', { text: (S.edit ? 'Placing ' : 'Selected: ') + e.name }));
  var x = h('button', { type: 'button', 'aria-label': 'Deselect', title: 'Deselect (Esc)', text: '✕' });
  x.addEventListener('click', function () { arm(null); });
  chip.appendChild(x);
}
function targetFor(e, cell, pt) {
  if (cell.gone) return { p: '' };
  if (e.kind === 'weapon' && ADDONS['timeline-chart']) { var hk = holderNear(cell.t, pt.y); if (hk) return { h: hk }; }
  return { p: PLACES[cell.ri].id };
}
function keyList(e) { return e.kind === 'weapon' ? { list: D.wkeys, idk: 'w' } : { list: D.keys, idk: 'e' }; }
// what a column stands for when a position is set on it: a chapter, or one scene
function colRef(t) {
  var c = MOM[t];
  return { m: c.id, s: (SCENEV && c.sid) ? c.sid : '' };
}
function findKey(e, mid, sid) {
  var k = keyList(e);
  return k.list.findIndex(function (x) { return x[k.idk] === e.id && x.m === mid && (x.s || '') === (sid || ''); });
}
function sameTarget(k, target) { return (target.h !== undefined && k.h === target.h) || (target.p !== undefined && k.p === target.p && k.h === undefined); }
function setKey(e, t, target) {   // "from this chapter on, e is here" (replaces a position already set at that chapter)
  var k = keyList(e), ref = colRef(t), i = findKey(e, ref.m, ref.s), rec = {};
  rec[k.idk] = e.id;
  rec.m = ref.m;
  if (ref.s) rec.s = ref.s;
  if (target.h !== undefined) rec.h = target.h;
  else rec.p = target.p;
  if (i >= 0) k.list[i] = rec; else k.list.push(rec);
}
function placeAt(cell, pt) {
  var e = entOf(S.armed); if (!e) return;
  var target = targetFor(e, cell, pt), rf = colRef(cell.t), i = findKey(e, rf.m, rf.s);
  if (i >= 0) { toast(e.name + ' already has a position at this ' + (rf.s ? 'scene' : 'chapter') + ': drag its mark to move it.'); return; }
  // never changes or deletes an existing position
  if (SCENEV && rf.s && !S.sceneHint) {
    S.sceneHint = true;
    toast('With a column for every scene, a position belongs to that scene only; the other scenes keep what their chapter says.');
  }
  setKey(e, cell.t, target); touch({ now: true });
}
function removeMarkPositions(kd) {   // ⌥-click on a solid mark
  var many = kd.getAttribute('data-ents'), ids = many ? JSON.parse(many) : [kd.getAttribute('data-ent')], t0 = +kd.getAttribute('data-kd'), n = 0, names = [];
  ids.forEach(function (id) {
    var e = entOf(id);
    if (!e) return;
    var k = keyList(e), rf1 = colRef(t0), i = findKey(e, rf1.m, rf1.s);
    if (i >= 0) {
      k.list.splice(i, 1);
      n++;
      names.push(e.name);
    }
  });
  if (!n) { toast('Nothing to remove here: only solid marks are positions you set.'); return; }
  touch({ now: true });
  toast('Removed ' + names.join(', ') + (n > 1 ? ' (positions)' : '’s position') + ' at ' + (MOM[t0].title || 'Chapter ' + (t0 + 1)) + '. ' + undoKey() + ' undoes it.');
}
function moveKey(e, t0, cell, pt) {   // a position set by hand is dragged to another place and/or chapter
  var target = targetFor(e, cell, pt), k = keyList(e), rf0 = colRef(t0), i0 = findKey(e, rf0.m, rf0.s);
  if (i0 >= 0 && t0 === cell.t && sameTarget(k.list[i0], target)) return;
  if (i0 < 0 && t0 === cell.t && target.p !== undefined && e.kind !== 'weapon' && posOf(e)[t0] === target.p) return;
  if (i0 >= 0) k.list.splice(i0, 1);
  setKey(e, cell.t, target); touch({ now: true });
}
var cdrag = null, suppressClick = false;
function addMoment(after, title) {
  var inMiddle = after !== undefined && after !== null && after < D.moments.length - 1;
  var m = { id: newId('m'), title: title || (inMiddle ? 'New chapter' : 'Chapter ' + (D.moments.length + 1)) };
  var at = after === undefined || after === null ? D.moments.length : after + 1; D.moments.splice(at, 0, m);
  touch({ now: true }); setTimeout(function () { plot.scrollLeft = Math.max(0, LEFT + at * G.colW - plot.clientWidth / 2); applySticky(); }, 160);
  return m;
}
function addPlace(name) {
  name = (name || '').trim(); if (!name) return false;
  if (name.length > 80) { alert('Keep location names under 80 characters.'); return false; }
  if (D.places.some(function (p) { return p.name.toLowerCase() === name.toLowerCase(); })) {
    alert('There is already a location called “' + name + '”.');
    return false;
  }
  D.places.push({ id: newId('p'), name: name, group: '' }); touch({ now: true }); return true;
}
function nameTaken(name, except) {   // is a character or belonging (other than except) already called this, in any capitals?
  var n = String(name || '').toLowerCase();
  return D.entities.concat(D.weapons).some(function (x) { return x.id !== except && x.id.toLowerCase() === n; });
}
function addEntity(name, group) {
  name = (name || '').trim(); if (!name) return null;
  if (name.length > 60) { alert('Keep names under 60 characters.'); return null; }
  if (reservedName(name)) { alert(reservedSay(name)); return null; }
  if (nameTaken(name)) {
    alert('There is already a character or belonging called “' + name + '”.');
    return null;
  }
  D.entities.push({ id: name, name: name, group: group || FIRSTC, role: '' }); touch({ now: true }); openCastGroupOf(name); return name;
}
function remapRefs(oldId, nm) {   // a character or belonging renamed: its relationships, place on the Connections page, filters and view settings follow it
  (D.relations || []).forEach(function (r) {
    if (r.a === oldId) r.a = nm;
    if (r.b === oldId) r.b = nm;
  });
  if (D.relpos && D.relpos[oldId]) {
    D.relpos[nm] = D.relpos[oldId];
    delete D.relpos[oldId];
  }
  (D.filters || []).forEach(function (fl) { fl.members = fl.members.map(function (m) { return m === oldId ? nm : m; }); });
  [S.follow, S.hiddenEnt, S.blackEnt, S.extra].forEach(function (set) { if (set.has(oldId)) { set.delete(oldId); set.add(nm); } });
  if (S.armed === oldId) S.armed = nm; if (S.sel === oldId) S.sel = nm;
}
function dropRefs(id) {   // a character or belonging removed: the same, taken away
  D.relations = (D.relations || []).filter(function (r) { return r.a !== id && r.b !== id; }); if (D.relpos) delete D.relpos[id];
  (D.filters || []).forEach(function (fl) { fl.members = fl.members.filter(function (m) { return m !== id; }); });
  [S.follow, S.hiddenEnt, S.blackEnt, S.extra].forEach(function (set) { set.delete(id); }); if (S.armed === id) S.armed = null;
}
/* A character or belonging whose text is not read yet is read before a rename moves it: its files are named after it, so a rename that moved only its description
   would save it with no text and take the old file away. go() runs once it is read (at once if it was); after(ok), if given, runs when it had to wait. */
function afterReading(kind, id, go, after) {
  var k = dKey(kind, id);
  if (!unread(k)) return go();
  loadPieces([k], true).then(function () {
    if (unread(k)) {
      showError('“' + id + '” could not be read just now, so it was not renamed (its text would have been lost). Try again in a moment.');
      if (after) after(false);
      return;
    }
    var ok = go(); if (after) after(ok);
  });
  return 'reading';
}
function renameThing(kind, oldId, name, after) {   // a character ('char') or belonging ('weapon') renamed: checked, its text read first, then changed
  name = (name || '').trim(); if (!name || name === oldId) return false;
  var max = kind === 'weapon' ? 80 : 60;
  if (name.length > max) { alert('Keep names under ' + max + ' characters.'); return false; }
  if (reservedName(name)) { alert(reservedSay(name)); return false; }
  var taken = function () { if (!nameTaken(name, oldId)) return false; alert('That name is already used.'); return true; };
  if (taken()) return false;
  return afterReading(kind, oldId, function () { return (kind === 'weapon' ? renameWeaponNow : renameEntityNow)(oldId, name, taken); }, after);
}
function renameEntity(oldId, name, after) { return renameThing('char', oldId, name, after); }
function renameEntityNow(oldId, name, taken) {
  if (!D.entities.some(function (e) { return e.id === oldId; }) || taken()) return false;   // (it may have changed while its text was read)
  D.entities.forEach(function (e) {
    if (e.id === oldId) {
      e.id = name;
      e.name = name;
    }
  });
  moveDetails('char', oldId, name);
  setTimeout(function () { offerOldName('char', name, oldId); }, 250);
  D.keys.forEach(function (k) { if (k.e === oldId) k.e = name; });
  D.wkeys.forEach(function (k) { if (k.h === oldId) k.h = name; });
  remapRefs(oldId, name);
  touch({ now: true }); renderArmed(); return true;
}
function removeEntity(id) {
  var n = D.keys.filter(function (k) { return k.e === id; }).length;
  if (!confirm('Remove “' + id + '”' + (n ? ' and its ' + n + ' position' + (n > 1 ? 's' : '') : '') + '? (Undo brings it back.)')) return false;
  removeEntityNow(id); return true;
}
function removeEntityNow(id) {   // (after asking)
  D.entities = D.entities.filter(function (e) { return e.id !== id; }); dropDetails('char', id);
  D.keys = D.keys.filter(function (k) { return k.e !== id; }); D.wkeys = D.wkeys.filter(function (k) { return k.h !== id; });
  dropRefs(id); touch({ now: true });
}
function removeWeapon(id) {   // (after asking) a belonging, its positions and everything that names it
  D.weapons = D.weapons.filter(function (x) { return x.id !== id; }); dropDetails('weapon', id);
  D.wkeys = D.wkeys.filter(function (k) { return k.w !== id; }); dropRefs(id); touch({ now: true });
}
function removePlace(id) {
  var used = D.keys.filter(function (k) { return k.p === id; }).length + D.wkeys.filter(function (k) { return k.p === id; }).length;
  var nm = placeOf(id).name;
  if (!confirm('Remove the location “' + nm + '”' + (used ? ' and the ' + used + ' position' + (used > 1 ? 's' : '') + ' that use it' : '') + '? (Undo brings it back.)')) return false;
  D.places = D.places.filter(function (p) { return p.id !== id; }); dropDetails('place', id);
  D.keys = D.keys.filter(function (k) { return k.p !== id; }); D.wkeys = D.wkeys.filter(function (k) { return k.p !== id; });
  touch({ now: true }); return true;
}
function moveChapter(mid, to) {   // put chapter mid before the chapter now at index `to` (0..M = the end); the chart, the board and Chapters… all read this one order
  var from = CIDX[mid];
  if (from === undefined) return false;
  var dest = to > from ? to - 1 : to;
  dest = clamp(dest, 0, D.moments.length - 1);
  if (dest === from) return false;
  var ids = D.moments.map(function (x) { return x.id; }), keep = {};
  ['arcs', 'subarcs'].forEach(function (k) {   // a group that ended on this chapter keeps the chapters that were really in it, instead of stretching to wherever it lands
    (D[k] || []).forEach(function (g) {
      var a = ids.indexOf(g.from), b = ids.indexOf(g.to); if (a > b) { var t = a; a = b; b = t; }
      if (a < b && (g.from === mid || g.to === mid)) {
        var rest = ids.slice(a, b + 1).filter(function (i) { return i !== mid; });
        keep[k + ':' + g.id] = [rest[0], rest[rest.length - 1]];
      }
    });
  });
  var m = D.moments.splice(from, 1)[0]; D.moments.splice(dest, 0, m);
  ['arcs', 'subarcs'].forEach(function (k) {
    (D[k] || []).forEach(function (g) {
      var kk = keep[k + ':' + g.id];
      if (kk) {
        g.from = kk[0];
        g.to = kk[1];
      }
    });
  });
  touch({ now: true }); toast('Moved “' + (m.title || 'Chapter') + '” to position ' + (dest + 1) + '. ' + undoKey() + ' undoes it.'); return true;
}
function shrinkStretches(id, before, after) {   // chapter `id` goes: a name or belonging used over a stretch of chapters keeps the others, and one used only in it goes
  D.entities.concat(D.weapons, D.places).forEach(function (rec) {
    ['aliases', 'arms'].forEach(function (k) {
      if (!rec[k]) return;
      rec[k] = rec[k].filter(function (a) { return a.m !== id || (a.to !== id && after); });
      rec[k].forEach(function (a) {
        if (a.m === id) a.m = after.id;
        if (a.to === id) a.to = before.id;
      });
      if (!rec[k].length) delete rec[k];
    });
  });
}
function removeMoment(id) {
  var m = D.moments.filter(function (x) { return x.id === id; })[0];
  var used = D.keys.filter(function (k) { return k.m === id; }).length + D.wkeys.filter(function (k) { return k.m === id; }).length;
  if (!confirm('Remove the chapter “' + (m.title || '') + '”' + (used ? ' and its ' + used + ' position' + (used > 1 ? 's' : '') : '') + '? (Undo brings it back.)')) return false;
  var ix = CIDX[id]; ['arcs', 'subarcs'].forEach(function (k) {   // a group that ends on the removed chapter shrinks; one that was only that chapter goes
    D[k] = D[k].filter(function (g) { return !(g.from === id && g.to === id); }).map(function (g) {
      if (g.from === id) g.from = D.moments[ix + 1].id;
      else if (g.to === id) g.to = D.moments[ix - 1].id;
      return g;
    });
  });
  (D.links || []).filter(function (l) { return l.a.m === id || l.b.m === id; }).forEach(function (l) { unwrapAnchors(l.id); });
  D.links = (D.links || []).filter(function (l) { return l.a.m !== id && l.b.m !== id; });
  shrinkStretches(id, D.moments[ix - 1], D.moments[ix + 1]);
  D.moments = D.moments.filter(function (x) { return x.id !== id; }); dropDetails('episode', id);
  D.keys = D.keys.filter(function (k) { return k.m !== id; }); D.wkeys = D.wkeys.filter(function (k) { return k.m !== id; });
  touch({ now: true }); return true;
}
function renameWeapon(oldId, nm, after) { return renameThing('weapon', oldId, nm, after); }
function renameWeaponNow(oldId, nm, taken) {
  if (!D.weapons.some(function (x) { return x.id === oldId; }) || taken()) return false;
  D.wkeys.forEach(function (k) { if (k.w === oldId) k.w = nm; }); remapRefs(oldId, nm);
  D.weapons.forEach(function (w) { if (w.id === oldId) w.id = nm; });
  moveDetails('weapon', oldId, nm);
  touch({ now: true });
  setTimeout(function () { offerOldName('weapon', nm, oldId); }, 250);
  return true;
}
function swap(arr, i, j) { if (j < 0 || j >= arr.length) return false; var t = arr[i]; arr[i] = arr[j]; arr[j] = t; return true; }

