/* ---------- an add-on that runs on its own (its start.sh) and has nothing to show yet. In Scriptorium itself the chart takes the page's place and says why (insteadChart); here there is no chart, so the
   page says it itself, and the writing desk can start the first scene (going to the chart would only lead back here, again and again) ---------- */
function nothingAlone(why) {
  if ($('#aloneEmpty')) return;
  var box = h('div', { id: 'aloneEmpty', 'class': 'bigempty', 'data-skip-to': '' }, [lineIcon('writing', 34), h('h2', { text: why })]);
  var btn = function (words, go) { var b = h('button', { type: 'button', 'class': 'btn primary', text: words }); b.addEventListener('click', go); box.appendChild(b); };
  if (APP && planTab() && !flatScenes().length) btn('Write the first scene', function () {
    var m = CH[0] || addMoment(), l = scenesOf(dEntry('episode', m.id, true), planTab(), true), id = nextId(l, 's');
    l.push({ id: id, title: 'Scene ' + (l.length + 1), text: '', t: newSceneTime(m.id, l.length) });
    touch({ now: true }); NAV = false; box.remove(); enterWriting(m.id, id);
  });
  else if (planTab()) btn('Try again', function () { leaveAllowed = true; location.reload(); });
  document.body.appendChild(box);
}
