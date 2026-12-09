/* ---------- nothing is lost when two saves land at the same moment ----------
   Saves take turns (the host's lock), and before a file is written its fingerprint is checked, so normally a save that someone else's overtook is merged first. Where a
   folder is synced between computers, or on Google Drive, two saves can still land at nearly the same instant. So: every saved version is kept (versions/), each file says
   which version it was built on, this page looks again at what it wrote a moment after saving, and on opening the host lists saves that no later save was built on and
   syncing services' conflicted copies. Each is merged back in like any other change (the line-by-line merge when the same lines differ). */
function scheduleVerify(paths) {
  if (!paths.length) return;
  setTimeout(function () { verifyWrites(paths, false); }, 1500);
  setTimeout(function () { verifyWrites(paths, true); }, 6000);
}
function verifyWrites(paths, last) {
  paths = paths.filter(function (p) { return WROTE[p]; }); if (!paths.length) return;
  if (saving) { setTimeout(function () { verifyWrites(paths, last); }, 1500); return; }
  hostCall({ op: 'stamps', paths: paths }).then(function (r) {
    if (!r || !r.ok) return;
    var changed = paths.filter(function (p) { return WROTE[p] && (r.stamps || {})[p] !== WROTE[p].stamp; });
    if (last) paths.forEach(function (p) { if (changed.indexOf(p) < 0) delete WROTE[p]; });
    if (!changed.length) return;
    return readConflicts(changed).then(function (conf) {
      var over = {};
      changed.forEach(function (p) {
        var c = conf[p], w = WROTE[p]; if (!w) return; delete WROTE[p];
        if (c.text == null || c.fp === w.fp || parentsOfText(c.text).indexOf(w.fp) >= 0) return;   // removed, or a later save built on ours: nothing of ours was lost
        // ours was replaced by a save that never saw it
        (MERGED[p] = MERGED[p] || []).push(w.fp);
        over[p] = { text: c.text, stamp: c.stamp, fp: c.fp, base: w.base };
      });
      if (Object.keys(over).length) mergeConflicts(over, 'overwritten');
    });
  });
}
var FOUND_BUSY = false, FOUND_LATER = [];   // lost saves reported while a batch is being handled wait here for their turn (review 2026-12-09 mac/web #32)
