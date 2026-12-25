function saveFailed(msg) {
  afterSaved = [];   // (going back to the stories, waiting on this save, does not happen later on some other save)
  restoreSaveEnded(msg);   // a restore waiting on this save doesn't happen
  setStatus('NOT SAVED: ' + msg, 'err');
  if (NATIVE) toApp({ type: 'saveEnded', ok: false, msg: msg });
}
function saveToApp() {
  if (RESTORE.busy) { setStatus('Restoring…', 'warn'); return; }   // nothing is saved while a restore runs: the story reloads when it ends
  if (saving) { saveAgainAfter = true; return; }
  if (MERGE_PENDING) { saveFailed('the merge window is open: choose what to keep there first, and the save goes on'); return; }
  if (OPEN_CUTS.length) { saveFailed('when this story was opened, ' + OPEN_CUTS[0] + ', so it could not be shown whole; saving is off so the full version on disk is not written over'); return; }
  var clean, cuts = [];   // never a save that quietly leaves out the end of a text, a scene, a comment or a link
  try { clean = validateData(D, cuts); } catch (e) { saveFailed(e.message); return; }
  if (cuts.length) { saveFailed(cuts[0] + (cuts.length > 1 ? ' (and ' + (cuts.length - 1) + ' more)' : '') + '. Nothing was saved; shorten or split it, then save'); return; }
  clean.meta.id = clean.meta.id || EMBEDDED.meta.id || rand(16); if (D.meta.id !== clean.meta.id) { D.meta.id = clean.meta.id; idIntoSteps(clean.meta.id); }   // the story's identity is made once, not again on every save
  var pf = pendingFiles(clean), pcs = pf.pcs, texts = pf.texts, writes = pf.writes, removed = pf.removed, by = writerName(), at = localISO(), fresh = FRESH, bases = {};
  // an entry deleted before its text was read: its files go too, but first its text is read into the undo steps that still hold the entry, so Undo after this save brings it back whole
  var gone = pf.gone.filter(function (p) { return GONE_KEPT[p] !== 'keep'; }), toRead = gone.filter(function (p) { return !GONE_KEPT[p]; });
  if (toRead.length) { keepGoneTexts(toRead); return; }
  gone.forEach(function (p) { if (removed.indexOf(p) < 0) removed.push(p); });
  writes.sort(function (a, b) { return (a === 'data.json') - (b === 'data.json'); });
  writes.concat(removed).forEach(function (p) { bases[p] = STAMPS[p] || null; });
  // a rename that changes only capitals ("mira" -> "Mira"): on a Mac's disk the old and new file are one file, so the old one is removed first and the new one written
  // after it (not checked at the start of the save: until the old one is gone the new name finds it)
  var lowW = {}; writes.forEach(function (p) { lowW[p.toLowerCase()] = p; });
  var first = removed.filter(function (p) { var w = lowW[p.toLowerCase()]; return w && w !== p; }), twins = first.map(function (p) { return lowW[p.toLowerCase()]; });
  var ops = first.map(function (p) { return ['remove', p]; }).concat(writes.filter(function (p) { return p !== 'data.json'; }).map(function (p) { return ['write', p]; })).concat(removed.filter(function (p) { return first.indexOf(p) < 0; }).map(function (p) { return ['remove', p]; })).concat(writes.indexOf('data.json') >= 0 ? [['write', 'data.json']] : []);   // data.json last
  saving = true; saveAgainAfter = false; sentSeq = editSeq; setStatus('Saving…'); var btn = $('#saveBtn'); if (btn) btn.disabled = true;
  // this save's turn ends early (someone else's change to merge first, or an error)
  var letGo = function () {
    var lk = LOCK;
    LOCK = null;
    return lk ? hostCall({ op: 'unlock', lock: lk }) : Promise.resolve();
  };
  var stop = function (msg) {
    handOver();
    letGo();
    saving = false;
    afterSaved = [];
    saveFailed(msg);
    updateSaveBtn();
  }, merge = function (paths) {
    restoreSaveEnded('changes saved in another window need merging first');
    if (fresh) { FRESH = false; baseFromOpening(); }   // review 2026-12-09 #1: this page's first save into pieces was refused because another window has split the story since; from now on it saves file by file, merging theirs against the story as this page opened it
    handOver();
    return letGo().then(function () { return readConflicts(paths); }).then(function (conf) {
      saving = false;
      mergeConflicts(conf);
    });
  };
  // Google Drive: sign in again, then the save goes on
  var reauth = function () {
    handOver();
    letGo();   // (the turn is let go of: after signing in again the save starts afresh)
    saving = false;
    askReauth({ type: 'resave' });
    setStatus('NOT SAVED: your Google sign-in has run out.', 'err');
    updateSaveBtn();
  };
  var wrote = [], found = [];
  // lost saves this save heard of before it stopped part way (merge, sign-in, error, a lapsed turn) are handed on too, never dropped
  var handOver = function () { if (!found.length) return; var f = found.slice(); found.length = 0; setTimeout(function () { handleFound(f, []); }, 200); };
  var begin = { op: 'begin', paths: writes.concat(removed).filter(function (p) { return twins.indexOf(p) < 0; }), bases: bases, fresh: fresh, migrate: fresh && LEGACY_DETAILS, backup: !fresh && (!sessionBackedUp || forceBackup), writer: by };
  if (SERVER && !SERVER.web) begin.restored = SERVER.restored || '';   // the story's last restore as this page opened it: after a newer one the server refuses the save
  hostCall(begin).then(function (r) {
    if (r.busy) {   // someone else is saving this story right now: saves take turns, so this one waits and tries again
      saving = false; updateSaveBtn();
      if (++busyTries > 45) {
        busyTries = 0;
        saveFailed((r.busy.by || 'someone else') + ' is still saving. Press Save again in a moment.');
        return;
      }
      setStatus('Waiting: ' + (r.busy.by || 'someone else') + ' is saving…', 'warn'); retrySave(700); return;
    }
    busyTries = 0;
    if (r.conflicts) return merge(Object.keys(r.conflicts));   // (the host already let go of the turn)
    if (r.reauth) return reauth();
    if (!r.ok) return stop(r.error || 'the story could not be saved');
    if (r.backedUp) { sessionBackedUp = true; forceBackup = false; }
    LOCK = r.lock || null;
    var step = function (i) {
      if (i < ops.length) {
        var op = ops[i][0], p = ops[i][1]; setStatus('Saving… ' + (i + 1) + ' of ' + ops.length);
        // each file says which version it was built on, and which lost saves it brought back
        var meta = { _by: by, _at: at };
        if (!fresh && FP[p]) meta._parent = FP[p];
        if (MERGED[p] && MERGED[p].length) meta._merged = MERGED[p].slice(0, 4);
        var msg = op === 'write' ? { op: 'write', path: p, text: JSON.stringify(Object.assign({}, pcs[p], meta), null, 1), fresh: fresh } : { op: 'remove', path: p };
        if (meta._merged) msg.merged = meta._merged;
        if (LOCK) msg.lock = LOCK;
        if (!fresh) { msg.base = STAMPS[p] || null; msg.parent = FP[p] === undefined ? null : FP[p]; }
        return hostCall(msg).then(function (w) {
          // this save took so long that its turn lapsed: it starts again (what is written stays written)
          if (w.lockLost) {
            handOver();
            LOCK = null;
            saving = false;
            retrySave(30);
            return;
          }
          if (w.conflict) return merge([p]);   // changed by someone else a moment ago: merge it, and the save starts again (what is already written stays written)
          if (w.reauth) return reauth();
          if (!w.ok) return stop(w.error || 'a file could not be written');
          if (op === 'write') {
            WROTE[p] = { fp: w.fp || fingerprint(msg.text), stamp: w.stamp || null, base: SAVED[p] === undefined ? null : SAVED[p] };
            FP[p] = WROTE[p].fp;
            wrote.push(p);
            SAVED[p] = texts[p];
            STAMPS[p] = w.stamp || null;
            WHO[p] = { by: by, at: at };
            delete MERGED[p];
            delete FORCE[p];
            delete GONE_KEPT[p];   // (on disk again: deleted unread once more, its text is read into the undo steps once more)
            if (p.indexOf('bodies/') === 0) recordParas(pcs[p]);
            (w.lost || []).forEach(function (x) { found.push(x); });   // a save of this file that no later save was built on: brought back after this save
          } else { delete SAVED[p]; delete STAMPS[p]; delete WHO[p]; delete FP[p]; delete MERGED[p]; delete FORCE[p]; delete GONE_KEPT[p]; }
          return step(i + 1);
        });
      }
      var endMsg = { op: 'end', card: { title: clean.meta.title || '', chapters: clean.moments.length }, writer: by };
      if (LOCK) endMsg.lock = LOCK;
      LOCK = null;
      return hostCall(endMsg).then(function (e) {
        saving = false; FRESH = false; hideReauth();
        if (!e.ok) return stop(e.error || 'the story could not be saved');
        savedDone(e.time || clock());
        if (DROPS.length) dropCopies();
        if (found.length) setTimeout(function () { handleFound(found, []); }, 200);
        scheduleVerify(wrote);
        if (saveAgainAfter) { saveAgainAfter = false; if (dirty) saveToApp(); }
      });
    };
    return step(0);
  }).catch(function (e) { stop((e && e.message) || 'something went wrong while saving'); });   // anything that goes wrong mid-way ends this save cleanly (never a Save button stuck on "Saving…")
}
function savedDone(time) {
  PRES.saved = new Date().toISOString(); if (PRES.timer) setTimeout(function () { presenceTick(); }, 300);   // others see the save soon
  // changed again while it was being saved: still waiting for Save
  if (sentSeq === editSeq) {
    dirty = false;
    setStatus('Saved ' + time + (AUTO.saving ? ' (autosave)' : ''), 'ok');
  } else setStatus('Unsaved changes', 'warn');
  AUTO.saving = false;
  if ($('#autoWarn')) $('#autoWarn').hidden = true;
  draftAfresh(); draftSend();
  updateSaveBtn(); if (DT.kind) buildWhoLine(); setTimeout(trimTexts, 0);
  if (!dirty) { var l = afterSaved; afterSaved = []; l.forEach(function (cb) { cb(); }); } else if (afterSaved.length && !saveAgainAfter) saveToApp();   // changed while saving, with a leave waiting (the person chose Save): that is saved too, then it leaves
}
function saveNow() { if (APP && dirty) saveToApp(); }   // the Save button, ⌘S and File ▸ Save
// the same save, pressed by the person, going on after waiting its turn (never a save on its own)
function retrySave(ms) {
  setTimeout(function () { if (dirty || Object.keys(FORCE).length) saveToApp(); }, ms);
}
