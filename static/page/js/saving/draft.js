/* ---------- unsaved edits, kept by the server ----------
   Every undo step is also sent to the server (/api/stories/<story>/drafts), so another page of this story, or this one reloaded, opens with the same unsaved edits
   and the same Undo. It is this tab's own: its id is in the tab's sessionStorage. Nothing here changes the story; only Save does. */
var DRAFT = { id: null, sent: [], at: 0, afresh: true, busy: null, again: false, tries: 0 };
var DRAFT_KEY = SERVER ? 'scriptorium:draft:' + SERVER.story : null, DRAFT_AT = DRAFT_KEY ? '/api/stories/' + encodeURIComponent(SERVER.story) + '/drafts' : '';
var BASE0 = FRESH ? Object.assign({}, hist[0].files) : {};   // a story still kept the old way has no files to compare with: the story as it was opened
function draftSteps() { return hist.concat(future.slice().reverse()); }
function draftPlain(p, t) {   // a file as the undo steps have it: without each scene's count and preview
  if (t == null || p.indexOf('entries/') !== 0) return t == null ? null : t;
  var o = JSON.parse(t);
  entryScenes(o, function (sc) { delete sc.words; delete sc.preview; });
  return JSON.stringify(o, null, 1);
}
function draftBase(p, now) {   // what is on disk; now: the step to write it like, when only the order of its fields is another
  var b = draftPlain(p, FRESH ? BASE0[p] : SAVED[p]);
  return b !== null && now !== undefined && sameText(b, now) ? now : b;
}
function draftLetGo(p, files) {   // not in this step only because its text was let go of (it is as it was saved), not because it was taken away
  if (p.indexOf('bodies/') !== 0 && p.indexOf('snaps/') !== 0) return false;
  return !!files['entries/' + p.slice(p.indexOf('/') + 1)] && (p.charAt(0) === 'b' ? BODY_LOADED : SNAPS_LOADED)[PATHKEY[p]] === false;
}
function draftChanges(from, to) {   // {path: text, or null when it is gone}
  var out = {};
  Object.keys(to).forEach(function (p) { if (to[p] !== from[p] && !(from[p] === undefined && draftLetGo(p, from) && to[p] === draftBase(p, to[p]))) out[p] = to[p]; });
  Object.keys(from).forEach(function (p) { if (to[p] === undefined && !draftLetGo(p, to)) out[p] = null; });
  return out;
}
function draftWhole() {   // the whole draft: the first step's touched files, then what each next step changed
  var steps = draftSteps(), rest = [], touched = {}, first = {}, bases = {}, now = hist[hist.length - 1].files;
  for (var i = 1; i < steps.length; i++) rest.push(draftChanges(steps[i - 1].files, steps[i].files));
  rest.forEach(function (c) { Object.keys(c).forEach(function (p) { touched[p] = 1; }); });
  Object.keys(now).forEach(function (p) { if (now[p] !== draftBase(p, now[p])) touched[p] = 1; });
  Object.keys(FRESH ? BASE0 : SAVED).forEach(function (p) { if (now[p] === undefined && !draftLetGo(p, now)) touched[p] = 1; });
  Object.keys(touched).forEach(function (p) {
    var t = steps[0].files[p]; bases[p] = draftBase(p, now[p]);
    first[p] = t !== undefined ? t : draftLetGo(p, steps[0].files) ? bases[p] : null;
  });
  return { steps: [first].concat(rest), now: hist.length - 1, bases: bases };
}
function draftRequest() {   // what the server has not heard yet: [what, request], or null
  var steps = draftSteps(), at = hist.length - 1, same = function (n) { for (var i = 0; i < n; i++) if (steps[i] !== DRAFT.sent[i]) return false; return true; };
  if (!DRAFT.afresh && steps.length === DRAFT.sent.length && same(steps.length)) {
    if (at === DRAFT.at) return null;
    if (at === DRAFT.at - 1) return ['undo', {}];
    if (at === DRAFT.at + 1) return ['redo', {}];
  }
  if (!DRAFT.afresh && !future.length && at === DRAFT.at + 1 && same(at)) {
    var files = draftChanges(steps[at - 1].files, steps[at].files), bases = {};
    Object.keys(files).forEach(function (p) { if (files[p] !== null || draftBase(p) !== null) bases[p] = draftBase(p, steps[at - 1].files[p]); });
    return ['step', { files: files, bases: bases }];
  }
  if (steps.length < 2 && !dirty && !saving && !DRAFT.id) return null;
  return ['all', draftWhole()];
}
function draftSend() {   // one request at a time; answers a promise kept once the server has everything
  if (!DRAFT_KEY || DRAFT.off || MERGE_PENDING) return Promise.resolve();   // (while the merge window asks, the server keeps the edits as they were before it: left now, the save asks again)
  if (DRAFT.busy) { DRAFT.again = true; return DRAFT.busy; }
  var r = draftRequest(); if (!r) return Promise.resolve();
  var steps = draftSteps(), at = hist.length - 1, ask = function (path, body) {
    return serverPost(DRAFT_AT + path, JSON.stringify(body)).then(function (x) { return x.json().then(function (j) { if (!x.ok) throw Object.assign(new Error(j.error || 'no answer'), { gone: x.status === 404, said: true }); return j; }); });
  };
  DRAFT.afresh = false; DRAFT.again = false;
  var begun = DRAFT.id ? Promise.resolve() : ask('', { by: knownWriter(), restored: SERVER.restored || '' }).then(function (j) { draftIs(j.id); });
  DRAFT.busy = begun.then(function () { return ask('/' + DRAFT.id + '/' + r[0], r[1]); }).then(function () {
    DRAFT.busy = null; DRAFT.sent = steps; DRAFT.at = at; DRAFT.tries = 0;
    return draftSend();   // (what changed meanwhile)
  }, function (e) {   // not kept (the server stopped, the disk is full): all of it is sent again in a moment
    DRAFT.busy = null; DRAFT.afresh = true; DRAFT.why = (e && e.gone) || !e || !e.said ? '' : e.message;
    if (e && e.gone) draftIs(null);
    if (++DRAFT.tries < 20) setTimeout(draftSend, 3000);
  });
  return DRAFT.busy;
}
function draftIs(id) {   // this tab's draft, held for as long as the page is open: a copied tab gets one of its own
  DRAFT.id = id;
  try { if (id) sessionStorage.setItem(DRAFT_KEY, id); else sessionStorage.removeItem(DRAFT_KEY); } catch (e) {}
  if (!id || !navigator.locks) return;
  var late = new AbortController(), t = setTimeout(function () { late.abort(); }, 2000);
  navigator.locks.request('draft:' + id, { signal: late.signal }, function () { clearTimeout(t); return new Promise(function () {}); }).catch(function () {
    if (DRAFT.id !== id) return;
    draftIs(null); DRAFT.afresh = true; draftSend();
  });
}
function draftAfresh() { DRAFT.afresh = true; }   // a merge or a save changed what the steps are built on
function draftKept() {   // everything on the server, an edit made this moment too: before going to another page of this story
  clearTimeout(histTimer); pushHistory();
  return draftSend();
}
function draftUpToDate(tries) {   // for a save: kept once the server has every edit made up to that moment (while people type, more may come in between)
  return draftKept().then(function () {
    if (DRAFT.tries && tries < 2) throw new Error(DRAFT.why || 'the local server cannot be reached (is it still running?)');
    clearTimeout(histTimer); pushHistory();
    if (DRAFT.tries || DRAFT.busy || draftRequest()) return draftUpToDate(DRAFT.tries ? tries - 1 : tries);
  });
}
function draftSave(request) {   // the server writes the draft into the story; what is edited meanwhile is sent after it
  var p = serverPost(DRAFT_AT + '/' + DRAFT.id + '/save', JSON.stringify(request)).then(function (x) {
    return x.json().catch(function () { return { error: 'The server answered with something unexpected.' }; }).then(function (j) { if (x.status === 404) { draftIs(null); DRAFT.afresh = true; } return j; });
  }, function () { DRAFT.afresh = true; throw new Error('the local server cannot be reached (is it still running?)'); });
  var done = function () { if (DRAFT.busy === held) DRAFT.busy = null; }, held = DRAFT.busy = p.then(done, done);
  return held.then(function () { return p; });
}
function goPage(href) {   // another page of this story: the unsaved edits and Undo go along, so nothing is asked (only if the server could not keep them)
  draftKept().then(function () {
    if (DRAFT.tries && dirty) { confirmLeave(function () { location.href = href; }); return; }
    leaveAllowed = true; location.href = href;
  });
}
function draftDrop() {   // Don't Save: these edits are not wanted
  var id = DRAFT.id; DRAFT.off = true;
  if (!id) return Promise.resolve();
  try { sessionStorage.removeItem(DRAFT_KEY); } catch (e) {}
  return serverPost(DRAFT_AT + '/' + id + '/discard', '{}').catch(function () {});
}
function openDraft() {   // as the page opens, before anything is drawn: the edits another page of this tab left
  var id = null, r = null; if (!DRAFT_KEY || OPEN_CUTS.length) { DRAFT.off = true; return; }
  try { id = sessionStorage.getItem(DRAFT_KEY); } catch (e) {}
  if (!id) return;
  try {
    var x = new XMLHttpRequest();   // (waited for, so the story is never shown without them; it is this computer's own server)
    x.open('GET', DRAFT_AT + '/' + encodeURIComponent(id), false); x.send();
    if (x.status === 200) r = JSON.parse(x.responseText);
  } catch (e) { r = null; }
  if (!r || !r.steps) { try { sessionStorage.removeItem(DRAFT_KEY); } catch (e) {} return; }
  if (r.steps.length > 1 || r.unsaved) takeDraft(r);
  draftIs(id);
}
function takeDraft(r) {
  var files = hist[0].files, all = [];
  Object.keys(r.built).forEach(function (p) {   // what each file was built on: a text not read yet is known now
    var b = r.built[p], old = r.stale.indexOf(p) >= 0 && !FRESH, o = null;
    r.steps.forEach(function (st) { if (st[p] && !o) o = JSON.parse(st[p]); });
    if (o && typeof o.key === 'string' && KEY_OK.test(o.key)) {
      PATHKEY[p] = o.key;
      if (p.indexOf('bodies/') === 0) BODY_LOADED[o.key] = true; else if (p.indexOf('snaps/') === 0) SNAPS_LOADED[o.key] = true;
    }
    if (FRESH || !(old || (o && SAVED[p] === undefined))) return;
    if (b === null) delete SAVED[p]; else SAVED[p] = b;
    if (old) STAMPS[p] = b === null ? null : 'older';   // someone else changed it since: the save finds that and merges
  });
  r.steps.forEach(function (st) {
    files = Object.assign({}, files);
    Object.keys(st).forEach(function (p) { if (st[p] === null) delete files[p]; else files[p] = st[p]; });
    all.push({ files: files, n: ++snapN });
  });
  hist = all.slice(0, r.undo + 1); future = all.slice(r.undo + 1).reverse();
  Object.keys(hist[r.undo].files).forEach(function (p) { if (p.indexOf('bodies/') === 0) recordParas(JSON.parse(hist[r.undo].files[p])); });
  D = fromPieces(parsePieces(hist[r.undo].files));
  try { var cuts = [], vd = validateData(D, cuts); if (!cuts.length) D = vd; } catch (e) {}   // (checked like a story at opening)
  DRAFT.sent = draftSteps(); DRAFT.at = r.undo; DRAFT.afresh = false;
  if (r.unsaved) scheduleSave();
  updateUndo();
}
window.addEventListener('pagehide', function () { if (DRAFT_KEY && !DRAFT.off && (dirty || DRAFT.id)) { clearTimeout(histTimer); pushHistory(); } });
