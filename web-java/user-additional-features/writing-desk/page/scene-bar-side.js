/* ---------- the writing desk add-on: one scene (or the entire script), everything else out of the way (web-java/user-additional-features/writing-desk/; the server puts this into the page's script) ---------- */
function wrUpdate() {
  var bar = $('#writeBar');
  if (!WR || !bar) return;
  var sc = scenesOfChapter(WR.mid).filter(function (x) { return x.id === WR.sid; })[0];
  if (!sc) return;
  var wel = $('#wrWords');
  if (!wel) return;
  var n = wordCount(sc.text), txt = n + ' word' + (n === 1 ? '' : 's');
  if (WR.all) {   // the whole script's words are counted again only after an edit or a text arriving, not twice a second (review 2026-12-09 mac/web #35)
    var key = editSeq + ':' + Object.keys(BODY_LOADED).filter(function (k) { return BODY_LOADED[k]; }).length;
    if (WR_TOTAL.key !== key) { var tot = 0; flatScenes().forEach(function (f) { tot += wordCount(f.sc.text); }); WR_TOTAL = { key: key, n: tot }; }
    txt += ' here · ' + WR_TOTAL.n + ' in the script';
  } wel.textContent = txt;
}
function openWrJump(anchor) {   // every chapter as a section that opens to show its scenes (all closed at first); choosing a scene goes there
  openPop(anchor, 'Jump to', function (pop) {
    pop.classList.add('wrjump');
    CH.forEach(function (m, ci) {
      var l = scenesOfChapter(m.id), here = WR && WR.mid === m.id;
      var head = h('button', { 'class': 'mi wjh' + (here ? ' cur' : ''), type: 'button', 'aria-expanded': 'false', 'data-m': m.id }, [h('span', { 'class': 'wjarrow', text: '▸', 'aria-hidden': 'true' }), h('span', { 'class': 'wjt', text: chapTitle(ci, m) }), h('span', { 'class': 'wjn', text: l.length ? String(l.length) : '' })]);
      var list = h('div', { 'class': 'wjl', role: 'group', hidden: 'hidden' });
      if (!l.length) list.appendChild(h('div', { 'class': 'mi wje muted', text: '(no scenes yet)' }));
      l.forEach(function (sc, si) {
        var on = here && WR.sid === sc.id;
        var b = menuItem(tick(on) + (sc.title || 'Scene ' + (si + 1)), function () {
          closePop();
          if (!WR) return;
          blurActive();
          enterWriting(m.id, sc.id);
        }, { cur: on });
        b.setAttribute('data-v', m.id + '|' + sc.id); list.appendChild(b);
      });
      head.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
      head.addEventListener('click', function () {
        var open = list.hidden;
        list.hidden = !open;
        head.setAttribute('aria-expanded', String(open));
        head.querySelector('.wjarrow').textContent = open ? '▾' : '▸';
      });
      pop.appendChild(head); pop.appendChild(list);
    });
  }, false, true);
}
function buildSceneBar() {   // writing mode: the scene's settings (status, place, storylines, chronological order, snapshots, links) in a panel of their own
  var bar = $('#sceneBar'); if (!bar) return; bar.replaceChildren(); if (!WR) return;
  var l = scenesOfChapter(WR.mid), sc = l.filter(function (x) { return x.id === WR.sid; })[0]; if (!sc) return;
  var ci = CIDX[WR.mid], row = sceneMeta(sc, WR.mid, l, true, function () { buildSceneBar(); wrRefreshSub(); });
  var where = h('div', { 'class': 'smeta', style: 'margin-bottom:14px' });
  [[ARCI, 0, 'Arc'], [SUBI, 1, 'Sub-arc']].forEach(function (lr) {
    var g = lr[0].filter(function (x) { return ci >= x.a && ci <= x.b; })[0]; if (!g) return;
    var f = h('div', { 'class': 'sfield' }), v = h('div', { 'class': 'sfv', style: 'display:block' });
    f.appendChild(h('div', { 'class': 'sflab', text: lr[2] }));
    v.appendChild(h('div', { style: 'font-weight:600', text: spanLabel(lr[1], g, lr[0].indexOf(g)) + '  ·  chapters ' + (g.a + 1) + (g.b > g.a ? '–' + (g.b + 1) : '') }));
    if (g.desc) v.appendChild(h('div', { 'class': 'muted', style: 'font-size:12px;margin-top:3px;white-space:pre-wrap', text: g.desc }));
    f.appendChild(v);
    where.appendChild(f);
  });
  var wf = h('div', { 'class': 'sfield' }), wv = h('div', { 'class': 'sfv', style: 'display:block' });
  wf.appendChild(h('div', { 'class': 'sflab', text: 'Words' }));
  wv.appendChild(h('span', { id: 'wrWords' }));
  wf.appendChild(wv);
  where.insertBefore(wf, where.firstChild);
  bar.appendChild(where);
  if (row) bar.appendChild(row);
  wrUpdate();
}
var WSIDE = null, WHIST = [], WFWD = [], wrFree = false;   // writing mode's right-hand tab: { tab: 'notes' | 'fs' | 'appears' | 'entity', arg, arg0 }; WHIST: where Back goes; wrFree: the writing mode itself may switch the main panel
function openWrSide(tab, arg, noPush) {
  if (!WR) return;
  var cur = WSIDE;
  if (!noPush) WFWD = [];
  if (cur && !noPush && !(cur.tab === tab && JSON.stringify(cur.arg0 || null) === JSON.stringify(arg || null))) WHIST.push({ tab: cur.tab, arg: cur.arg0 });
  WSIDE = { tab: tab, arg: arg || null, arg0: arg || null }; buildWrSide();
  var sb = $('#wrSideBody'); var fl = sb && sb.querySelector('.flash'); if (fl && fl.scrollIntoView) fl.scrollIntoView({ block: 'nearest' });
}
function wrBack() { var p = WHIST.pop(); if (!p) return; if (WSIDE) WFWD.push({ tab: WSIDE.tab, arg: WSIDE.arg0 }); openWrSide(p.tab, p.arg, true); }
function wrForward() { var n = WFWD.pop(); if (!n) return; if (WSIDE) WHIST.push({ tab: WSIDE.tab, arg: WSIDE.arg0 }); openWrSide(n.tab, n.arg, true); }
function wrOpenOther(kind, id) {   // something that would open elsewhere (a character, a chapter…) opens in the side tab instead
  if (kind === 'episode' && id === WR.mid) return; openWrSide('entity', { k: kind, id: id });
}
function buildWrSide() {
  var sd = $('#wrSide'); if (!sd) return; if (!WR || !WSIDE) { sd.hidden = true; return; }
  sd.hidden = false;
  var tabsEl = $('#wrSideTabs'), body = $('#wrSideBody'), info = dInfo();
  tabsEl.replaceChildren();
  body.replaceChildren();
  $('#wrSideBack').disabled = !WHIST.length;
  $('#wrSideFwd').disabled = !WFWD.length;
  if (!info) return;
  var kinds = [['notes', 'notes', 'Side notes'], ['fs', 'foreshadow', 'Callbacks'], ['appears', 'appearances', 'Appearances']];
  kinds.forEach(function (k) {
    var tb = tabsFor('episode').filter(function (x) { return x.type === k[1]; })[0];
    if (!tb) return;
    var b = h('button', { type: 'button', role: 'tab', 'class': WSIDE.tab === k[0] ? 'on' : '', text: tb.label || k[2] });
    b.addEventListener('click', function () { openWrSide(k[0]); });
    tabsEl.appendChild(b);
  });
  if (WSIDE.tab === 'entity') { var eb = h('button', { type: 'button', role: 'tab', 'class': 'on', text: 'Info' }); tabsEl.appendChild(eb); }
  $('#wrSideTitle').textContent = 'Notes and links · ' + (CH[CIDX[WR.mid]].title || 'Chapter');
  if (WSIDE.tab === 'entity') { wrEntity(body, WSIDE.arg0); return; }
  var type = WSIDE.tab === 'notes' ? 'notes' : WSIDE.tab === 'fs' ? 'foreshadow' : 'appearances', tb = tabsFor('episode').filter(function (x) { return x.type === type; })[0];
  if (!tb) { body.appendChild(h('div', { 'class': 'muted', text: 'This panel has no such column (Columns… in the chapter details).' })); return; }
  if (WSIDE.tab === 'notes') {
    DT.flash = WSIDE.arg || null;
    bodyNotes(body, tb, info);
  } else if (WSIDE.tab === 'fs') {
    DT.flashLink = WSIDE.arg || null;
    bodyForeshadow(body, tb, info);
  } else bodyAppears(body, tb, info);
  WSIDE.arg = null;
}
function wrEntity(body, ent) {   // a name clicked in the text: what the story says about it, with a way to open its full details
  if (!ent) return;
  var inf = ent.k === 'episode' ? (CIDX[ent.id] !== undefined ? { name: chapName(CIDX[ent.id]), icon: null } : null) : appearInfo(ent.k, ent.id);
  if (!inf) {
    body.appendChild(h('div', { 'class': 'muted', text: 'That no longer exists.' }));
    return;
  }
  var top = h('div', { style: 'display:flex;gap:8px;align-items:center;margin-bottom:8px' });
  if (inf.icon) top.appendChild(inf.icon);
  top.appendChild(h('strong', { style: 'font-size:16px', text: inf.name }));
  body.appendChild(top);
  var rec = ent.k === 'char' || ent.k === 'weapon' ? aliasRec(ent.k, ent.id) : null, sub = ent.k === 'char' && ENT.get(ent.id) ? [GBY[ENT.get(ent.id).group] ? GBY[ENT.get(ent.id).group].label : '', rec && rec.role || ''].filter(Boolean).join(' · ') : (ent.k === 'weapon' ? 'Belonging' + (WEP.get(ent.id) && WEP.get(ent.id).group && GBY[WEP.get(ent.id).group] ? ' · ' + GBY[WEP.get(ent.id).group].label : '') : (ent.k === 'place' ? 'Location' : ''));
  if (sub) body.appendChild(h('div', { 'class': 'muted', style: 'margin:-4px 0 8px;font-size:12px', text: sub }));
  if (rec && (rec.aliases || []).length) body.appendChild(h('div', {
    'class': 'muted', style: 'margin-bottom:8px;font-size:12px', text: 'Also called: ' + rec.aliases.map(function (a) { return a.name; }).join(', ')
  }));
  var en = D.details && D.details[ent.k + ':' + ent.id], pt = tabsFor(ent.k).filter(function (x) { return x.id === 'premise'; })[0], txt = pt && en && en.text ? en.text[pt.id] : '';
  if (txt && txt.trim()) {
    var rv = h('div', { 'class': 'rich' });
    markupInto(rv, txt, { plain: true });
    body.appendChild(rv);
  } else body.appendChild(h('div', { 'class': 'muted', text: unread(ent.k + ':' + ent.id) ? 'Premise not read yet: open it to read it.' : 'No premise written yet.' }));
  var ch = ent.k === 'episode' ? [] : chaptersOf(ent.k, ent.id);
  if (ch.length) body.appendChild(h('div', {
    'class': 'muted', style: 'margin-top:10px;font-size:12px', text: 'Appears in: ' + ch.map(function (c) { return chapName(c.i); }).join(' · ')
  }));
}
