function saveFailed(msg) {
  afterSaved = [];   // (going back to the stories, waiting on this save, does not happen later on some other save)
  restoreSaveEnded(msg);   // a restore waiting on this save doesn't happen
  setStatus('NOT SAVED: ' + msg, 'err');
  showError('Not saved: ' + msg, { method: 'POST', path: STORY_AT + '/save' });   // (the status says it too; the box can be copied)
}
/* Saving: the server has the unsaved edits already (saving/draft.js), so Save only makes sure it has the last of them and asks it to write them into the story. The
   server takes the save's turn, writes the files that changed and nothing else, and answers what it wrote. What someone else changed meanwhile it only tells: this page
   merges it (merging/merge.js), asks about what both changed, and saves again. */
function storyNow() {   // the story as a save would write it, or null when it can't be saved (why is said)
  var clean, cuts = [];   // never a save that quietly leaves out the end of a text, a scene, a comment or a link
  try { clean = validateData(D, cuts); } catch (e) { saveFailed(e.message); return null; }
  if (cuts.length) { saveFailed(cuts[0] + (cuts.length > 1 ? ' (and ' + (cuts.length - 1) + ' more)' : '') + '. Nothing was saved; shorten or split it, then save'); return null; }
  clean.meta.id = clean.meta.id || EMBEDDED.meta.id || rand(16);
  if (D.meta.id !== clean.meta.id) { D.meta.id = clean.meta.id; idIntoSteps(clean.meta.id); draftAfresh(); }   // the story's identity is made once, not again on every save
  return clean;
}
function saveToApp() {
  if (RESTORE.busy) { setStatus('Restoring…', 'warn'); return; }   // nothing is saved while a restore runs: the story reloads when it ends
  if (saving) { saveAgainAfter = true; return; }
  if (MERGE_PENDING) { saveFailed('the merge window is open: choose what to keep there first, and the save goes on'); return; }
  if (OPEN_CUTS.length) { saveFailed('when this story was opened, ' + OPEN_CUTS[0] + ', so it could not be shown whole; saving is off so the full version on disk is not written over'); return; }
  var clean = storyNow(); if (!clean) return;
  // an entry deleted before its text was read: its files go too, but first its text is read into the undo steps that still hold the entry, so Undo after this save brings it back whole
  var gone = pendingFiles(clean).gone.filter(function (p) { return !GONE_KEPT[p]; });
  if (gone.length) { keepGoneTexts(gone); return; }
  saving = true; saveAgainAfter = false; setStatus('Saving…'); var btn = $('#saveBtn'); if (btn) btn.disabled = true;
  draftUpToDate(3).then(sendSave).catch(function (e) { saveStopped((e && e.message) || 'something went wrong while saving'); });   // anything that goes wrong ends this save cleanly (never a Save button stuck on "Saving…")
}
function saveStopped(msg) {
  saving = false;
  saveFailed(msg);
  updateSaveBtn();
}
function sendSave() {   // the server has every edit up to this moment: it writes them into the story
  var clean = storyNow(); if (!clean) { saving = false; updateSaveBtn(); return; }
  var pf = pendingFiles(clean), by = writerName(), at = localISO(), fresh = FRESH, merged = {}, force = {};
  Object.keys(MERGED).forEach(function (p) { if (MERGED[p] && MERGED[p].length) merged[p] = MERGED[p].slice(0, 4); });
  Object.keys(FORCE).forEach(function (p) { force[p] = STAMPS[p] || null; });
  sentSeq = editSeq;
  return draftSave({ by: by, merge: false, merged: merged, force: force, backup: forceBackup, fresh: fresh }).then(function (r) {
    // lost saves this save heard of are handed on however it ends (merged, stopped by an error), never dropped
    if (r.lost && r.lost.length) setTimeout(function () { handleFound(r.lost, []); }, 200);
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
    if (r.conflicts) {
      if (++mergeTries > 12) { mergeTries = 0; return saveStopped('someone else keeps saving this story; press Save again in a moment'); }
      restoreSaveEnded('changes saved in another window need merging first');
      if (fresh) { FRESH = false; baseFromOpening(); }   // review 2026-12-09 #1: this page's first save into pieces was refused because another window has split the story since; from now on it merges theirs against the story as this page opened it
      saving = false;
      mergeConflicts(r.conflicts);
      return;
    }
    if (!r.ok) return saveStopped(r.error || 'the story could not be saved');
    forceBackup = false; mergeTries = 0;
    var wrote = keepWritten(r, pf, by, at);
    saving = false; FRESH = false;
    savedDone(r.time || clock());
    if (DROPS.length) dropCopies();
    scheduleVerify(wrote);
    if (saveAgainAfter) { saveAgainAfter = false; if (dirty) saveToApp(); }
  });
}
function keepWritten(r, pf, by, at) {   // what is on disk now, as the server wrote it (a file taken away: null); answers the files written
  var wrote = [];
  Object.keys(r.files || {}).forEach(function (p) {
    var f = r.files[p]; delete MERGED[p]; delete FORCE[p]; delete GONE_KEPT[p];   // (on disk again: deleted unread once more, its text is read into the undo steps once more)
    if (!f) { delete SAVED[p]; delete STAMPS[p]; delete WHO[p]; delete FP[p]; return; }
    WROTE[p] = { fp: f.fp, stamp: f.stamp || null, base: SAVED[p] === undefined ? null : SAVED[p] };
    FP[p] = f.fp;
    STAMPS[p] = f.stamp || null;
    WHO[p] = { by: by, at: at };
    if (pf.texts[p] !== undefined) SAVED[p] = pf.texts[p];
    if (p.indexOf('bodies/') === 0 && pf.pcs[p]) recordParas(pf.pcs[p]);
    wrote.push(p);
  });
  return wrote;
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
