/* ---------- Site Settings ▸ Feature flags: one On / Off switch for each add-on, as in Pixel Studios. Off works as if its folder were not there, except that its places say it was turned off here.
   The server follows a switch at once (/api/feature-flags): the next page opened is made with it, and the page behind Site Settings is loaded again when the window closes. ---------- */
var FLAGS = { rows: null, failed: '', loading: false, moved: false };
function flagsCall(change) {   // change: { id, on }, or nothing to read them
  return fetchKept('/api/feature-flags', { method: change ? 'POST' : 'GET', credentials: 'same-origin', headers: { 'X-TL': '1', 'Content-Type': 'text/plain;charset=utf-8' }, body: change ? JSON.stringify(change) : undefined })
    .then(function (r) {
      return r.json().then(function (j) { if (!r.ok) { showError(j.error || 'That could not be done.', { method: change ? 'POST' : 'GET', path: '/api/feature-flags', status: r.status, answer: j }); throw new Error(j.error || 'That could not be done.'); } FLAGS.rows = j.addons; FLAGS.failed = ''; });
    });   // (fetchKept tells the error box when Scriptorium isn't answering)
}
function flagsLoad(redraw) {
  if (FLAGS.loading) return;
  FLAGS.loading = true;
  flagsCall().catch(function () { FLAGS.rows = []; FLAGS.failed = 'The switches could not be read. Is Scriptorium still running?'; }).then(function () { FLAGS.loading = false; redraw(); });
}
function flagMoved() {   // the page behind still has the parts it was made with: it is made anew once the window closes (at an address that no longer names the window, or it would open again)
  if (FLAGS.moved) return;
  FLAGS.moved = true;
  document.getElementById('siteSettings').addEventListener('close', function () {
    var to = new URL(location.href); to.searchParams.delete('popup'); history.replaceState(history.state, '', to); SITE.again();
  }, { once: true });
}
function flagWhy(r) { return !r.present ? 'Not installed here' : r.locked ? 'Off for good: marked false in the settings file' : ''; }   // why a switch cannot be moved
function flagRow(r, redraw) {
  var why = flagWhy(r), line = why || (r.on ? '' : 'Turned off by you');
  var b = h('button', { type: 'button', role: 'switch', 'class': 'ss-switch', 'aria-checked': String(!why && r.on), 'aria-label': r.name, 'data-flag': r.id }, [h('span', { 'class': 'ss-knob' })]);
  b.disabled = !!why;
  b.addEventListener('click', function () {
    b.disabled = true;
    flagsCall({ id: r.id, on: !r.on }).then(flagMoved, function (e) { FLAGS.failed = e.message || 'That could not be done.'; }).then(function () {
      redraw(); var again = document.querySelector('#siteSettings [data-flag="' + r.id + '"]'); if (again) again.focus({ preventScroll: true });
    });
  });
  var name = h('span', { 'class': 'ss-flag' }, [h('span', { 'class': 'help-line' }, [h('b', { text: r.name }), helpButton(r.what, { label: 'About: ' + r.name })])]);
  if (line) name.appendChild(h('span', { 'class': 'ss-fixed', text: line }));
  return [name, b];
}
SITE_SETTINGS.push({ id: 'flags', group: 'flags', heading: 'Feature flags', when: function () { return !!SITE.server; },
  tip: 'Turn whole parts of Scriptorium on or off, for every story. A part that is off disappears from the page; its place says it was turned off here.\n\nNothing is lost: what you wrote with it stays in your story, and is there again when you turn it back on.\n\nWhen you close Site Settings, the page behind it is loaded again to follow (edits not saved yet stay). A story open in another tab has to be loaded again. A switch that cannot be moved belongs to a part that is not installed here, or one marked false in src/main/resources/configs/features/feature-flags.json.',
  before: function () { return FLAGS.failed ? h('p', { 'class': 'ss-none', role: 'alert', text: FLAGS.failed }) : FLAGS.rows ? null : h('p', { 'class': 'ss-none', text: 'Loading…' }); },
  rows: function (redraw) { if (!FLAGS.rows) { flagsLoad(redraw); return []; } return FLAGS.rows.map(function (r) { return flagRow(r, redraw); }); } });
