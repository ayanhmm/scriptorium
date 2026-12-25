/* ---------- who else has the story open: each window writes a small file in the story's .presence/ folder about every 45 seconds (who, what they have open,
   what they have changed and not saved yet, when they last saved), and reads everyone else's. Clashes become rarer because people can see them coming. ---------- */
var PRES = { id: '', people: [], timer: 0, seen: {}, edits: {}, opens: {}, saved: null, first: true }, PRES_EVERY = 45000, PRES_FRESH = 150000;
function presName() { return WRITER || knownWriter() || 'Someone'; }   // never asks: the name is asked for on the first save
function myEdits() {   // the entries this window has changed and not saved yet
  if (!dirty) return [];
  try {
    var now = toPieces(validateData(D), true), out = {};
    Object.keys(now).forEach(function (p) {
      if ((p.indexOf('entries/') === 0 || p.indexOf('bodies/') === 0) && SAVED[p] !== JSON.stringify(now[p], null, 1)) {
        var k = now[p].key || PATHKEY[p];
        if (k) out[k] = 1;
      }
    });
    return Object.keys(out);
  } catch (e) { return []; }
}
function presenceTick(leave) {
  if (!APP) return Promise.resolve();
  // the same window keeps its id when reloaded, so it is not taken for someone else
  if (!PRES.id) {
    var sk = 'scriptorium:presence:' + ((SERVER && SERVER.story) || '');
    try { PRES.id = sessionStorage.getItem(sk) || ''; } catch (e) {} if (!/^[a-f0-9]{16}$/.test(PRES.id)) PRES.id = rand(16);
    try { sessionStorage.setItem(sk, PRES.id); } catch (e) {}
  }
  var me = { id: PRES.id, name: presName(), editing: leave ? [] : myEdits(), open: DT.kind ? DT.kind + ':' + DT.id : '', saved: PRES.saved };
  return hostCall({ op: leave ? 'leave' : 'presence', me: me }).then(function (r) { if (r && r.ok && !leave) showPresence(r.people || [], r.now || Date.now()); });
}
function startPresence() { if (!APP) return; clearInterval(PRES.timer); PRES.timer = setInterval(function () { presenceTick(); }, PRES_EVERY); presenceTick(); }
function agoText(iso) {
  var t = Date.parse(iso || '');
  if (!t) return '';
  var s = Math.max(0, Math.round((Date.now() - t) / 1000));
  return s < 60 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' minute' + (Math.round(s / 60) === 1 ? '' : 's') + ' ago' : s < 86400 ? Math.round(s / 3600) + ' hour' + (Math.round(s / 3600) === 1 ? '' : 's') + ' ago' : fmtWhen(iso);
}
function keyName(k) {
  var i = String(k).indexOf(':'), kind = k.slice(0, i), id = k.slice(i + 1);
  if (kind === 'episode') {
    var mi = (D.moments || []).findIndex(function (m) { return m.id === id; });
    return mi >= 0 ? 'Chapter ' + (mi + 1) + ' ' + (D.moments[mi].title || '') : 'a chapter';
  } if (kind === 'place') {
    var pl = (D.places || []).filter(function (p) { return p.id === id; })[0];
    return pl ? pl.name : 'a location';
  } return id;
}
function presLine(p) {   // "Priya has this story open, last saved 2 minutes ago, changing Chapter 3 The harbour"
  var t = p.name + ' has this story open' + (p.saved ? ', last saved ' + agoText(p.saved) : ', not saved yet');
  if (p.editing && p.editing.length) t += '; changing ' + p.editing.slice(0, 3).map(keyName).join(', ') + (p.editing.length > 3 ? ' and ' + (p.editing.length - 3) + ' more' : '');
  else if (p.open) t += '; looking at ' + keyName(p.open);
  return t;
}
function presColor(n) {
  var c = ['#2a78d6', '#c2410c', '#15803d', '#7c3aed', '#be185d', '#0e7490'];
  var x = 0;
  for (var i = 0; i < n.length; i++) x = (x * 31 + n.charCodeAt(i)) | 0;
  return c[Math.abs(x) % c.length];
}
function presInitials(n) {
  var w = String(n).trim().split(/\s+/);
  return ((w[0] || '?').charAt(0) + (w.length > 1 ? w[w.length - 1].charAt(0) : '')).toUpperCase();
}
function showPresence(list, now) {
  var others = list.filter(function (p) { return p && p.id !== PRES.id && typeof p.t === 'number' && now - p.t < PRES_FRESH; });
  others.sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
  var edits = {}, opens = {};
  others.forEach(function (p) {
    (p.editing || []).forEach(function (k) { (edits[k] = edits[k] || []).push(p.name); });
    if (p.open) (opens[p.open] = opens[p.open] || []).push(p.name);
  });
  var chOld = Object.keys(PRES.edits).filter(function (k) { return /^episode:/.test(k); }).sort().join(), chNew = Object.keys(edits).filter(function (k) { return /^episode:/.test(k); }).sort().join();
  others.forEach(function (p) {
    if (!PRES.seen[p.id]) {
      PRES.seen[p.id] = 1;
      if (!PRES.first || others.length) toast(PRES.first ? presLine(p) + '.' : p.name + ' opened this story.');
    }
  });
  PRES.first = false; PRES.people = others; PRES.edits = edits; PRES.opens = opens;
  var el = $('#presence'); if (el) {
    el.replaceChildren(); el.hidden = !others.length;
    others.slice(0, 3).forEach(function (p) { el.appendChild(h('span', { 'class': 'pface', style: 'background:' + presColor(p.name), text: presInitials(p.name) })); });
    if (others.length > 3) el.appendChild(h('span', { 'class': 'pface more', text: '+' + (others.length - 3) }));
    el.title = others.map(presLine).join('\n');
    el.setAttribute('aria-label', others.length === 1 ? others[0].name + ' also has this story open' : others.length + ' others have this story open');
  }
  if (chOld !== chNew) renderAll();   // the chart marks the chapters someone else is changing
  buildWhoLine();
}
function openPresence(anchor) {
  openPop(anchor, 'Who else has this story open', function (pop) {
    PRES.people.forEach(function (p) { pop.appendChild(h('div', { 'class': 'prow' }, [h('span', { 'class': 'pface', style: 'background:' + presColor(p.name), text: presInitials(p.name) }), h('span', { text: presLine(p) + '.' })])); });
    pop.appendChild(h('p', { 'class': 'muted small', style: 'margin:8px 0 0', text: 'Checked about every 45 seconds. Saves take turns, and if two of you change the same text, the merge window lets you choose line by line.' }));
  }, true, false);
}
function runChecks() {
  if (!APP || !LOADED_SPLIT || FRESH) return;
  hostCall({ op: 'checks' }).then(function (r) { if (r && r.ok) handleFound(r.lost, r.copies); });
}
function nextFound() { if (FOUND_LATER.length) { var l = FOUND_LATER; FOUND_LATER = []; setTimeout(function () { handleFound([].concat.apply([], l.map(function (x) { return x[0]; })), [].concat.apply([], l.map(function (x) { return x[1]; }))); }, 0); } }
function handleFound(lost, copies) {   // saves no later save was built on, and syncing services' conflicted copies: read them (and what they were built on), then merge them back in
  var items = (lost || []).map(function (x) { return { path: x.path, version: x.name, base: x.base }; }).concat((copies || []).map(function (x) { return { path: x.path, copy: x.copy, base: x.base }; })).filter(function (x) { return x && typeof x.path === 'string'; });
  if (!items.length) return;
  if (FOUND_BUSY) { FOUND_LATER.push([lost || [], copies || []]); return; }   // (never dropped: handled when this batch is done)
  FOUND_BUSY = true;
  var got = [], ask = function (path, name) { return new Promise(function (res) { askVersion(path, name, res); }); };
  items.reduce(function (pr, x) { return pr.then(function () {
    return (x.copy ? hostCall({ op: 'readCopy', copy: x.copy }).then(function (r) { return r && r.ok ? r.text : null; }) : ask(x.path, x.version)).then(function (t) {
      if (t == null) return;
      return (x.base === '@current' ? hostCall({ op: 'read', path: x.path }).then(function (r) { return r && r.ok ? r.text : null; }) : x.base ? ask(x.path, x.base) : Promise.resolve(null)).then(function (bt) { got.push({ path: x.path, text: t, baseText: bt, copy: x.copy || null, fp: fingerprint(t) }); });
    });
  }); }, Promise.resolve()).then(function () {
    var keys = [];
    got.forEach(function (g) {
      var k = PATHKEY[g.path];
      if (!k) {
        try { k = JSON.parse(g.text).key; } catch (e) {}
      } if (k && keys.indexOf(k) < 0) keys.push(k);
    });
    return loadPieces(keys, true);
  }).then(function () { FOUND_BUSY = false; if (got.length) mergeFound(got); nextFound(); }, function () { FOUND_BUSY = false; nextFound(); });
}
function blindBase(path, theirs, ours) {   // nothing kept says what a lost save or a copy was built on: every line that differs is a question (lines both have alike are kept)
  if (path.indexOf('bodies/') !== 0 || !isObj(theirs) || !isObj(ours)) return {};
  var o = bodyUp(ours), t = alignBody(theirs, o), b = { key: o.key, text: {}, notes: {}, scenes: {} };
  var blank = function (lo, lt) {
    var mo = {}, mt = {}, out = [], seen = {};
    (lo || []).forEach(function (q) { mo[q.id] = q.t; });
    (lt || []).forEach(function (q) { mt[q.id] = q.t; });
    (lo || []).concat(lt || []).forEach(function (q) {
      if (seen[q.id]) return;
      seen[q.id] = 1;
      out.push({ id: q.id, t: mo[q.id] !== undefined && mo[q.id] === mt[q.id] ? q.t : '\u0000' });
    });
    return out;
  };
  Object.keys(Object.assign({}, o.text, t.text)).forEach(function (k) { b.text[k] = blank(o.text[k], t.text[k]); });
  Object.keys(Object.assign({}, o.notes, t.notes)).forEach(function (k) { b.notes[k] = { text: blank((o.notes[k] || {}).text, (t.notes[k] || {}).text) }; });
  Object.keys(Object.assign({}, o.scenes, t.scenes)).forEach(function (tid) {
    b.scenes[tid] = {};
    Object.keys(Object.assign({}, o.scenes[tid], t.scenes[tid])).forEach(function (sid) { b.scenes[tid][sid] = blank((o.scenes[tid] || {})[sid], (t.scenes[tid] || {})[sid]); });
  });
  return b;
}
function mergeFound(list) {   // bring lost saves and copies back into the story as it is now (an unsaved change; nothing is asked unless the same lines differ)
  var clean; try { clean = validateData(D); } catch (e) { return; }
  var now = toPieces(clean, true), merged = {}, issues = [], trio = {}, names = [], noop = true;
  list.forEach(function (x) {
    var theirs; try { theirs = JSON.parse(x.text); } catch (e) { return; }
    var who = { by: theirs._by || '', at: theirs._at || '' }; stripMeta(theirs);
    var ours = merged[x.path] !== undefined ? merged[x.path] : (now[x.path] === undefined ? null : now[x.path]), base = null;
    if (x.baseText) { try { base = stripMeta(JSON.parse(x.baseText)); } catch (e) { base = null; } }
    if (!base) base = blindBase(x.path, theirs, ours);
    if (x.path.indexOf('bodies/') === 0) { var bb = bodyUp(base); trio[x.path] = { base: bb, theirs: alignBody(theirs, bb), ours: alignBody(ours, bb) }; }
    var before = issues.length; merged[x.path] = mergePiece(x.path, base, theirs, ours, issues, (who.by || 'someone') + (who.at ? ', ' + fmtWhen(who.at) : ''));
    if (issues.length > before || (x.path.indexOf('bodies/') === 0 ? JSON.stringify(bodyUp(merged[x.path])) !== JSON.stringify(bodyUp(ours)) : JSON.stringify(merged[x.path]) !== JSON.stringify(ours))) noop = false;   // (bodyUp only for texts: a description compares as it is)
    MERGED[x.path] = MERGED[x.path] || []; if (MERGED[x.path].indexOf(x.fp) < 0) MERGED[x.path].push(x.fp); FORCE[x.path] = true;
    if (x.copy && DROPS.indexOf(x.copy) < 0) DROPS.push(x.copy);
    if (who.by && names.indexOf(who.by) < 0) names.push(who.by);
  });
  var finish = function () {
    clearTimeout(histTimer); pushHistory();
    useStory(overlayPieces(piecesNow(now), merged)); pushHistory();   // (over the story as it is now: review 2026-12-09 mac/web #2)
    if (noop) return;   // nothing to bring back after all (it is in the version in use already): only noted, and written with the next save
    dirty = true; editSeq++; setStatus('Unsaved changes', 'warn'); updateSaveBtn();
    var nl = list.filter(function (x) { return !x.copy; }).length, nc = list.length - nl, parts = [];
    if (nl) parts.push(nl === 1 ? 'a save that another save made at the same moment had replaced' : nl + ' saves that other saves made at the same moment had replaced');
    if (nc) parts.push(nc === 1 ? 'a conflicted copy left by a syncing service' : nc + ' conflicted copies left by a syncing service');
    toast('Found ' + parts.join(' and ') + (names.length ? ' (' + names.join(', ') + ')' : '') + '. ' + (list.length === 1 ? 'Its changes are' : 'Their changes are') + ' merged back in: press Save to keep them.');
  };
  if (!issues.length) { finish(); return; }
  openConflicts(issues, merged, finish, trio, { title: 'Bring back a lost save', lead: 'A save made at the same moment as another was replaced by it. Lines only it changed are back in the result.', mine: 'In use now', done: 'Keep the result' });
}
function dropCopies() {
  var l = DROPS.splice(0);
  l.reduce(function (p, c) {
    return p.then(function () { return hostCall({ op: 'dropCopy', copy: c }); });
  }, Promise.resolve());
}
window.__tlSaved = function (ok, msg, time, info) {   // (the older one-request save; the checks use it to hand the page someone else's change)
  info = info || {};
  if (!ok && info.conflicts) { mergeConflicts(info.conflicts); return; }
  if (!ok) { setStatus('NOT SAVED: ' + msg, 'err'); updateSaveBtn(); return; }
  savedDone(time);
};
var leaveAllowed = false;
function confirmLeave(go) {   // a browser leaving the story by the page's own buttons with unsaved changes: Save, Don't Save or Cancel (closing the tab or reloading shows the browser's own warning)
  if (!dirty) { leaveAllowed = true; go(); return; }
  var d = tempDialog('dlgLeave', 'Unsaved changes');
  d.appendChild(h('h3', { text: 'Save the changes to “' + (projectTitle() || 'this story') + '”?' }));
  d.appendChild(h('p', { 'class': 'muted', text: 'Your story has changes that have not been saved. If you don’t save them, they are lost.' }));
  var sv = h('button', { 'class': 'btn primary', type: 'button', id: 'leaveSave', text: 'Save' }), ds = h('button', { 'class': 'btn', type: 'button', id: 'leaveDiscard', text: 'Don’t Save' }), cn = h('button', { 'class': 'btn', type: 'button', id: 'leaveCancel', text: 'Cancel' });
  var close = function () { dropDlg(d); };
  sv.addEventListener('click', function () { close(); afterSaved.push(function () { leaveAllowed = true; go(); }); saveToApp(); });
  ds.addEventListener('click', function () { close(); leaveAllowed = true; draftDrop().then(go); });
  cn.addEventListener('click', close); d.addEventListener('cancel', function (ev) { ev.preventDefault(); close(); });
  d.appendChild(h('div', { 'class': 'row', style: 'margin-top:12px;gap:8px;display:flex;justify-content:flex-end' }, [cn, ds, sv]));
  document.body.appendChild(d); d.showModal(); sv.focus();
}
// the Mac app, after the person chose Save while leaving
window.__tlFlush = function () {   // 'clean', or 'flushed': a save was asked for, and the app hears how it ends (a save that cannot go through says so with saveEnded)
  if (!APP || !dirty) return 'clean';
  saveToApp();
  return 'flushed';
};
window.__tlDirty = function () { return !!(APP && dirty); };
window.__tlSaving = function () { return !!(APP && saving); };   // a save is writing its files right now: the Mac app waits for it before leaving, even after "Don't Save" (review 2026-12-09 mac/web #4)   // the Mac app asks before leaving the story, quitting or restoring a version
