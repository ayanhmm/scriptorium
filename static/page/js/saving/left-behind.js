/* ---------- edits left behind ----------
   A tab closed with unsaved edits leaves them on the server (saving/draft.js). The next time the story is opened they are offered back: brought back with every Undo step, thrown away,
   or left for later. Not offered: what a tab still open in this browser holds, and someone else's in a shared folder. Nothing is ever thrown away without being asked. */
var LEFT_KEY = SERVER ? 'scriptorium:leftlater:' + SERVER.story : '';
function leftOver(list, held, mine, me) {   // of the server's drafts, the ones to offer, newest first (pure: checked under node)
  return list.filter(function (d) { return d.id !== mine && held.indexOf('draft:' + d.id) < 0 && (!d.by || !me || d.by === me); })
    .sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
}
function leftWords(list, ago) {
  return 'Unsaved edits from ' + (ago || 'earlier') + ', from a window that was closed' + (list.length > 1 ? '. There ' + (list.length === 2 ? 'is an older set' : 'are ' + (list.length - 1) + ' older sets') + ' too' : '') + '.';
}
function leftLook() {
  if (!DRAFT_KEY || DRAFT.off || dirty) return;
  try { if (sessionStorage.getItem(LEFT_KEY)) return; } catch (e) {}
  Promise.all([fetch(DRAFT_AT).then(function (r) { return r.ok ? r.json() : { drafts: [] }; }), navigator.locks ? navigator.locks.query() : { held: [] }]).then(function (got) {
    var list = leftOver(got[0].drafts || [], got[1].held.map(function (l) { return l.name; }), DRAFT.id, knownWriter());
    if (list.length && !dirty) leftOffer(list);
  }).catch(function () {});   // (offered the next time the story opens)
}
function leftOffer(list) {
  var old = $('#leftEdits'), d = list[0], box = h('div', { id: 'leftEdits', role: 'region', 'aria-label': 'Unsaved edits from before' });
  if (old) old.remove();
  var button = function (text, title, act) { var b = h('button', { type: 'button', 'class': 'btn small', text: text, title: title }); b.addEventListener('click', act); return b; };
  var said = function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || 'no answer'); return j; }); };
  var ask = function (what) { return serverPost(DRAFT_AT + '/' + d.id + '/' + what, '{}').then(said); };
  var failed = function (e) { showError('That did not work, and the edits are still kept (' + ((e && e.message) || 'no answer') + ').'); };
  var back = button('Bring them back', 'Open the story with these edits, and their Undo. Nothing is saved until you save.', function () {
    if (dirty) { toast('Save or undo what you have changed here first, then bring these back.'); return; }
    ask('take').then(function (j) {
      DRAFT.off = true; leaveAllowed = true;
      sessionStorage.setItem(DRAFT_KEY, j.id); location.reload();
    }).catch(failed);
  });
  back.classList.add('primary');
  box.appendChild(h('div', { 'class': 'le-t', text: leftWords(list, agoText(d.at)) }));
  box.appendChild(h('div', { 'class': 'le-b' }, [back,
    button('Not now', 'Keep them, and ask again the next time this story is opened', function () { try { sessionStorage.setItem(LEFT_KEY, '1'); } catch (e) {} box.remove(); }),
    button('Throw away…', 'Delete these edits for good', function () {
      if (!confirm('Throw away these unsaved edits? They can’t be brought back after this.')) return;
      ask('discard').then(function () { box.remove(); if (list.length > 1) leftOffer(list.slice(1)); }).catch(failed);
    })]));
  document.body.appendChild(box);
}
