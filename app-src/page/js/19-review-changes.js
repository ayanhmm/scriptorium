/* ---------- reviewing your unsaved changes (File ▸ Review Unsaved Changes…, or clicking "Unsaved changes" in the top bar) ---------- */
function setLocText(key, loc, str) {   // put a text back (str null: it was not there)
  var en = D.details && D.details[key]; if (!en) return false;
  if (loc[0] === 'text') { en.text = en.text || {}; if (str === null) delete en.text[loc[1]]; else en.text[loc[1]] = str; return true; }
  if (loc[0] === 'notes') {
    var n = (en.notes || []).filter(function (x) { return x.id === loc[1]; })[0];
    if (!n) return false;
    n.text = str || '';
    return true;
  }
  var sc = ((en.scenes || {})[loc[1]] || []).filter(function (x) { return x.id === loc[2]; })[0]; if (!sc) return false; sc.text = str || ''; return true;
}
function unsavedChanges() {   // what a save would write now: { files: [path], texts: [{ key, loc, A, B }], summary: [text] }
  var clean = validateData(D), now = toPieces(clean, true), files = [], texts = [];
  Object.keys(now).forEach(function (p) { if (SAVED[p] !== JSON.stringify(now[p], null, 1)) files.push(p); });
  if (!FRESH) Object.keys(SAVED).forEach(function (p) { if (!(p in now)) files.push(p); });
  goneUnread(clean, now).forEach(function (p) { if (files.indexOf(p) < 0) files.push(p); });   // as the save does
  files.filter(function (p) { return p.indexOf('bodies/') === 0 && (SAVED[p] || now[p]); }).forEach(function (p) {   // (a text never read has nothing to compare: it is only listed)
    var a = SAVED[p] ? bodyUp(JSON.parse(SAVED[p])) : null, b = now[p] ? bodyUp(now[p]) : null, key = (b || a).key, seen = {};
    bodyTexts(b).concat(bodyTexts(a)).forEach(function (x) {
      var lk = x.loc.join('|'); if (seen[lk]) return; seen[lk] = 1;
      var A = getAt(a, x.loc) || [], B = getAt(b, x.loc) || []; if (JSON.stringify(A) === JSON.stringify(B)) return;
      texts.push({ key: key, loc: x.loc, A: A, B: B });
    });
  });
  // the story as saved = the story now with just the changed files as they were saved, so unread texts are not mistaken for changes
  var summary = [];
  try { if (!FRESH && files.length) {
    var pn = toPieces(clean, false), po = {}; Object.keys(pn).forEach(function (p) { po[p] = pn[p]; });
    files.forEach(function (p) { if (SAVED[p]) po[p] = JSON.parse(SAVED[p]); else delete po[p]; });
    PARA_FREEZE = true; var a0 = fromPieces(JSON.parse(JSON.stringify(po))), b0 = fromPieces(JSON.parse(JSON.stringify(pn))); PARA_FREEZE = false;
    summary = histDescribe(a0, b0, true);
  } } catch (e) { PARA_FREEZE = false; }
  return { files: files, texts: texts, summary: summary };
}
