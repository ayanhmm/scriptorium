
function showTip(ev, cell, id, pt) {
  tip.replaceChildren();
  var m = MOM[cell.t], title = m.full || m.title || ('Chapter ' + (cell.t + 1));
  if (id) {
    var e = entOf(id);
    if (e) {
      var an = aliasAt(e, cell.t); tip.appendChild(h('strong', { text: e.name }));
      if (an !== e.name) tip.appendChild(h('div', { 'class': 'l', text: 'shown as “' + an + '” at this point' }));
      tip.appendChild(h('div', { 'class': 'l', text: e.kind === 'weapon' ? 'Belonging' + (e.group ? ' · ' + GBY[e.group].label : '') : GBY[e.group].label + (e.role ? ' · ' + e.role : '') }));
      { var ag = e.kind === 'weapon' ? null : ageAtCol(e.id, cell.t); if (ag) tip.appendChild(h('div', { 'class': 'l', text: 'Age: ' + ag })); }
      var p = posOf(e)[cell.t];
      tip.appendChild(h('div', { text: (p && PIDX[p] !== undefined ? PLACES[PIDX[p]].name : 'Not in the story yet / gone') + ' · ' + title }));
      if (e.kind === 'weapon') { var hk = holderOf(e.id, cell.t); if (hk) tip.appendChild(h('div', { 'class': 'l', text: 'Held by ' + hk })); }
      tip.appendChild(h('div', { 'class': 'muted', text: CE() ? 'Click to pick this one for placing' : (APP ? 'Click to select this one' : 'Click to follow this line') }));
      place(ev); return;
    }
  }
  if (cell.gone) {
    tip.appendChild(h('strong', { text: 'Gone / not in the story' }));
    tip.appendChild(h('div', { 'class': 'l', text: title }));
    if (CE() && S.armed) tip.appendChild(h('div', { text: 'Click to mark ' + entOf(S.armed).name + ' as gone from here on' }));
    place(ev);
    return;
  }
  var occ = occupants(cell.t, cell.ri);
  tip.appendChild(h('strong', { text: PLACES[cell.ri].name }));
  tip.appendChild(h('div', { 'class': 'l', text: title }));
  tip.appendChild(h('div', { text: occ.length ? occ.map(function (o) { return o.name; }).join(', ') : 'Nobody here at this point' }));
  if (CE() && S.armed) {
    var ar = entOf(S.armed), hk2 = ar.kind === 'weapon' ? holderNear(cell.t, pt.y) : null;
    tip.appendChild(h('div', { 'class': 'muted', text: hk2 ? 'Click: ' + ar.name + ' is held by ' + hk2 : 'Click: ' + ar.name + ' is here' }));
  }
  place(ev);
}
function showSegTip(ev, ids, seg) {
  tip.replaceChildren();
  var names = ids.map(function (i) { var e = entOf(i); return e ? e.name : i; }), a = PLACES[seg[1]].name, b = PLACES[seg[2]].name;
  tip.appendChild(h('strong', { text: 'Together' }));
  tip.appendChild(h('div', { text: names.join(', ') }));
  tip.appendChild(h('div', { 'class': 'l', text: (a === b ? 'in ' + a : a + ' → ' + b) + ' · ' + (MOM[seg[0]].full || 'Chapter ' + (seg[0] + 1)) + ' to ' + (MOM[seg[0] + 1].full || 'Chapter ' + (seg[0] + 2)) }));
  place(ev);
}
function ageAtCol(id, t) {   // the life stage a character is shown at in this column (a scene's own, else the chapter's)
  var c = COLS[t];
  if (!c) return '';
  var en = D.details && D.details['episode:' + c.id], a = en && en.appears ? en.appears.filter(function (q) { return q.k === 'char' && q.id === id; })[0] : null;
  if (!a) return '';
  var k = (SCENEV && c.sid && a.sages && a.sages[c.sid]) || a.age || ''; return ageOf(k) ? ageOf(k).label : '';
}
function holderOf(wid, t) {   // who carries the weapon at column t (in scenes: this scene's own setting first)
  var ci = COLS[t] ? COLS[t].ci : t;
  if (SCENEV) { var ov = (MARKS_W.get(wid) || []).filter(function (k) { return k.t === t; })[0]; if (ov) return ov.h !== undefined ? ov.h : null; }
  var hd = HOLD_W.get(wid); return hd ? hd[ci] : null;
}
function showChapterTip(ev, mid, sid) {   // hovering a chapter name: its premise (a scene column: the scene, and when it happens)
  var i = CIDX[mid]; if (i === undefined) { tip.hidden = true; return; }
  if (sid) {
    var fl = flatScenes().filter(function (f) { return f.mid === mid && f.sc.id === sid; })[0];
    if (fl) {
      tip.replaceChildren(); tip.appendChild(h('strong', { text: fl.sc.title || 'Scene ' + (fl.si + 1) }));
      tip.appendChild(h('div', { 'class': 'l', text: 'Scene ' + (fl.si + 1) + ' of chapter ' + (i + 1) + ' · ' + (CH[i].title || 'Chapter ' + (i + 1)) }));
      tip.appendChild(h('div', { 'class': 'l', text: 'Chronological order: ' + fmtT(fl.t) + (hasT(fl.sc) ? '' : ' (not set yet)') }));
      var sn = sceneSnippet(fl.sc);
      if (sn) tip.appendChild(h('div', { style: 'margin-top:4px;white-space:pre-wrap;max-width:340px', text: sn.length > 360 ? sn.slice(0, 360).trim() + '…' : sn }));
      tip.appendChild(h('div', { 'class': 'muted', style: 'margin-top:4px', text: 'Click to open this scene' + (APP ? ' · drag to change when it happens' : '') }));
      place(ev);
      return;
    }
  }
  tip.replaceChildren(); tip.appendChild(h('strong', { text: chapTitle(i, CH[i]) }));
  [ARCI, SUBI].forEach(function (l, r) {
    var g = l.filter(function (x) { return i >= x.a && i <= x.b; })[0];
    if (g) tip.appendChild(h('div', { 'class': 'l', text: spanWord(r) + ': ' + spanLabel(r, g, l.indexOf(g)) }));
  });
  var en = D.details && D.details['episode:' + mid], pt = tabsFor('episode').filter(function (x) { return x.id === 'premise'; })[0], txt = pt && en && en.text ? stripLinks(en.text[pt.id]).trim() : '';
  if (txt) tip.appendChild(h('div', { style: 'margin-top:4px;white-space:pre-wrap;max-width:340px', text: txt.length > 520 ? txt.slice(0, 520).trim() + '…' : txt }));
  else tip.appendChild(h('div', { 'class': 'muted', style: 'margin-top:4px', text: unread('episode:' + mid) ? 'Premise not read yet: open the chapter to read it.' : 'No premise written yet.' }));
  tip.appendChild(h('div', { 'class': 'muted', style: 'margin-top:4px', text: 'Click to open this chapter' }));
  place(ev);
}
function place(ev) {
  tip.hidden = false;
  var w = tip.offsetWidth, hh = tip.offsetHeight, x = ev.clientX + 16, y = ev.clientY + 16;
  if (x + w > innerWidth - 8) x = ev.clientX - w - 16; if (y + hh > innerHeight - 8) y = ev.clientY - hh - 16;
  tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px';
}
function applyFocusChart() {
  var act = new Set(S.follow);
  if (S.hoverEnt) act.add(S.hoverEnt);
  (S.hoverIds || []).forEach(function (i) { act.add(i); });
  if (APP && S.armed) act.add(S.armed);
  var strong = S.follow.size > 0 || !!S.hoverEnt, soft = !!(APP && S.armed && !S.edit);
  svg.classList.toggle('dim', strong || soft); svg.classList.toggle('soft', !strong && soft);
  qa('[data-ent]', svg).forEach(function (n) {
    var many = n.getAttribute('data-ents'), ids = many ? JSON.parse(many) : [n.getAttribute('data-ent')];
    n.classList.toggle('on', ids.some(function (i) { return act.has(i); }));
  });
}

