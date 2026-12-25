/* ---------- the timeline chart add-on: what stands in the chart's place while there is nothing to draw, and how to begin ---------- */
function updateEmpty() {
  var e = $('#empty'); e.replaceChildren();
  if (M && PLACES.length) { e.hidden = true; return; }
  e.hidden = false;
  if (PLACES.length && NCH && SCENEV && !M && !plotsOn()) {
    e.appendChild(h('h2', { text: 'No scenes yet' }));
    e.appendChild(h('div', { text: (SPLITV ? 'Split scene wise shows only scenes. Add scenes to your chapters (a chapter’s Plot tab), or untick it.' : 'Chronological order shows only scenes. Add scenes to your chapters (a chapter’s Plot tab), or switch back to Reading order.') }));
    return;
  }
  if (PLACES.length && NCH && plotsOn() && !M) {
    e.appendChild(h('h2', { text: 'Nothing is on those storylines' }));
    e.appendChild(h('div', { text: 'No scene is on the storylines switched on in Filters. Switch them off, or put scenes on them.' }));
    return;
  }
  if (!PLACES.length) {
    e.appendChild(h('h2', { text: 'No locations yet' }));
    e.appendChild(withHelp(h('span', { text: 'Add them under Elements ▸ Locations….' }), 'Locations are the rows of the chart: the places where your characters can be.'));
    return;
  }
  e.appendChild(h('h2', { text: 'The chart is empty' }));
  e.appendChild(withHelp(h('span', { text: S.edit ? 'Start with a chapter.' : 'Turn on Edit to fill it.' }), 'Each chapter you add becomes a column. Then pick someone in the Cast list on the left and click where they were in that chapter.'));
  if (S.edit) {
    var b = h('button', { 'class': 'btn primary', type: 'button', text: '＋ Add the first chapter' });
    b.addEventListener('click', function () { addMoment(); });
    e.appendChild(b);
  }
  else if (APP) {
    var b2 = h('button', { 'class': 'btn primary', type: 'button', text: 'Turn on Edit' });
    b2.addEventListener('click', function () { setEdit(true); });
    e.appendChild(b2);
  }
}
