/* ---------- foreshadowing: a setup in one chapter, its payoff in another; one record, shown in both ---------- */
function fsTab() { return tabsFor('episode').filter(function (x) { return x.type === 'foreshadow'; })[0]; }
function fsRe(lid) { return new RegExp('\\[([^\\[\\]\\n]{1,600})\\]\\(#f:' + lid + '\\)', 'g'); }
function unwrapAnchors(lid) {   // a link was removed: the words that were tied to it go back to plain text
  if (anyUnloaded() && !failedUnread().length) loadAll().then(function () { unwrapAnchors(lid); touch({ noRender: true }); });   // texts not read yet are read and cleaned too (not again while one cannot be read)
  Object.keys(D.details || {}).forEach(function (k) {
    var en = D.details[k];
    Object.keys(en.text || {}).forEach(function (t) { en.text[t] = en.text[t].replace(fsRe(lid), '$1'); });
    entryScenes(en, function (sc, t) { sc.text = String(sc.text || '').replace(fsRe(lid), '$1'); });
  });
}
function anchorPhrases(l, end) {   // the words tied to this link at its setup ('a') or payoff ('b') end
  var e = l[end], en = D.details && D.details['episode:' + e.m], out = []; if (!en) return out;
  textsOf(en).forEach(function (it) {
    if (e.s && it.scene !== e.s) return;
    var re = fsRe(l.id), m;
    while ((m = re.exec(it.text))) out.push(stripLinks(m[1]));
  });
  return out;
}
function showFsTip(el, lid) {
  var l = (D.links || []).filter(function (x) { return x.id === lid; })[0]; if (!l) return;
  var card = el.closest ? el.closest('.ncard.scene') : null, sid = card ? card.getAttribute('data-sid') : '', mine = l.a.m === DT.id && (!sid || !l.a.s || l.a.s === sid) ? 'a' : 'b', ot = mine === 'a' ? l.b : l.a;
  tip.replaceChildren(); tip.appendChild(h('strong', { text: mine === 'a' ? 'Sets up' : 'Pays off' }));
  tip.appendChild(h('div', { style: 'margin-top:4px;max-width:320px', text: endText(ot) }));
  if (l.note) tip.appendChild(h('div', { 'class': 'muted', style: 'margin-top:4px;max-width:320px;white-space:pre-wrap', text: l.note }));
  var ph = anchorPhrases(l, mine === 'a' ? 'b' : 'a');
  if (ph.length) tip.appendChild(h('div', { style: 'margin-top:4px;max-width:320px;font-style:italic', text: '“' + ph[0].slice(0, 140) + '”' }));
  tip.appendChild(h('div', { 'class': 'muted', style: 'margin-top:4px', text: 'Click to go there' })); tip.hidden = false;
  placeTip(el);
}
function goFsAnchor(lid, el) {   // click on tied words: go to the other end (its scene, with the matching words lit)
  var l = (D.links || []).filter(function (x) { return x.id === lid; })[0]; if (!l) return;
  var card = el && el.closest ? el.closest('.ncard.scene') : null, sid = card ? card.getAttribute('data-sid') : '', mine = l.a.m === DT.id && (!sid || !l.a.s || l.a.s === sid) ? 'a' : 'b', ot = mine === 'a' ? l.b : l.a;
  if (WR) { openWrSide('fs', lid); return; }
  DT.flashAnchor = lid; if (ot.s) openChapterScene(ot.m, ot.s); else goForeshadow(ot.m, lid);
}
function goForeshadow(mid, lid) {
  if (WR) {
    openWrSide('fs', lid);
    return;
  } var t = fsTab();
  openDetail('episode', mid);
  if (t) {
    DT.flashLink = lid || null;
    selectTab(t.id);
  }
}
function scenesOfChapter(mid) { var pt = planTab(), en = D.details && D.details['episode:' + mid]; return (pt && en && en.scenes && en.scenes[pt.id]) || []; }
function sceneTitleOf(mid, sid) { var sc = scenesOfChapter(mid).filter(function (x) { return x.id === sid; })[0]; return sc ? (sc.title || 'Scene') : ''; }
function chapLabel(mid) { if (!mid) return '(not specified yet)'; var i = CIDX[mid]; return i === undefined ? '?' : chapTitle(i, CH[i]); }
function endText(e) { return chapLabel(e.m) + (e.m && e.s ? ' › ' + sceneTitleOf(e.m, e.s) : ''); }
function sceneLinkChips(row, mid, sid) {   // on a scene: where it sets up, or what it pays off
  (D.links || []).forEach(function (l) {
    var out = l.a.m === mid && l.a.s === sid, inn = l.b.m === mid && l.b.s === sid; if (!out && !inn) return; var other = out ? l.b : l.a;
    var chip = h('button', { 'class': 'btn small lkchip', type: 'button', title: (out ? 'This scene sets up ' : 'This scene pays off ') + endText(other) + (l.note ? ': ' + l.note : '') + ' (click to open the link)', text: (other.m ? (out ? '▶ sets up ch ' : '◀ pays off ch ') + (CIDX[other.m] + 1) : (out ? '▶ sets up (chapter not specified yet)' : '◀ pays off (chapter not specified yet)')) });
    chip.addEventListener('click', function () { goForeshadow(mid, l.id); }); row.appendChild(chip);
  });
}
function sceneOpts(sel, mid, cur) {
  sel.replaceChildren();
  sel.appendChild(h('option', { value: '', text: '(the whole chapter)' }));
  scenesOfChapter(mid).forEach(function (sc) { sel.appendChild(h('option', { value: sc.id, text: sc.title || 'Scene' })); });
  sel.value = cur || '';
  if (sel.value !== (cur || '')) sel.value = '';
}
function chapOpts2(sel, cur, none) {
  sel.replaceChildren();
  if (none) sel.appendChild(h('option', { value: '', text: '(not specified)' }));
  D.moments.forEach(function (m, i) { sel.appendChild(h('option', { value: m.id, text: chapTitle(i, m) })); });
  sel.value = cur;
}
function bodyForeshadow(body, tb, info) {
  if (DT.kind !== 'episode') {
    body.appendChild(h('div', { 'class': 'muted', text: 'Callbacks link chapters to each other, so they belong to chapters.' }));
    return;
  }
  var mid = DT.id, redo = function () { touch({ noRender: true }); buildDetailBody(); };
  body.appendChild(h('div', { 'class': 'hintline', style: 'margin:0 0 8px', text: 'Link a setup (a hint, a promise, a planted object) to its payoff in another chapter, optionally down to the scenes. One link shows on both chapters: add it from either, change or remove it from either.' }));
  var sets = D.links.filter(function (l) { return l.a.m === mid; }), pays = D.links.filter(function (l) { return l.b.m === mid; });
  var row = function (l, side) {   // side 'out': this chapter holds the setup (a end); 'in': this chapter holds the payoff (b end)
    var me = side === 'out' ? l.a : l.b, ot = side === 'out' ? l.b : l.a, card = h('div', { 'class': 'ncard lk', 'data-lid': l.id });
    var head = h('div', { 'class': 'nh' }), warn = CIDX[l.a.m] > CIDX[l.b.m];
    var go = h('button', { 'class': 'link', type: 'button', title: 'Open that chapter’s Callbacks', text: (side === 'out' ? '▶ pays off in  ' : '◀ set up in  ') + endText(ot) });
    go.addEventListener('click', function () { if (ot.m) goForeshadow(ot.m, l.id); });
    head.appendChild(go); head.appendChild(h('span', { 'class': 'sp' }));
    if (warn) head.appendChild(h('span', { 'class': 'abadge', style: 'color:var(--critical);border-color:var(--critical)', title: 'In the chapter order the payoff comes before its setup', text: '⚠ payoff before setup' }));
    if (APP) {
      var rm = removeBtn();
      rm.title = 'Remove the link from both chapters';
      rm.addEventListener('click', function () {
        D.links = D.links.filter(function (x) { return x !== l; });
        unwrapAnchors(l.id);
        redo();
      });
      head.appendChild(rm);
    }
    card.appendChild(head);
    {
      var mph = anchorPhrases(l, side === 'out' ? 'a' : 'b'), oph = anchorPhrases(l, side === 'out' ? 'b' : 'a');
      if (mph.length) card.appendChild(h('div', { 'class': 'fsq', text: 'here: “' + mph[0].slice(0, 120) + '”' }));
      if (oph.length) card.appendChild(h('div', { 'class': 'fsq', text: 'there: “' + oph[0].slice(0, 120) + '”' }));
    }
    if (APP) {
      var oc = h('select', { 'aria-label': 'The other chapter' }), os = h('select', { 'aria-label': 'Scene in the other chapter' }), ms = h('select', { 'aria-label': 'Scene in this chapter' });
      chapOpts2(oc, ot.m, true); sceneOpts(os, ot.m, ot.s); sceneOpts(ms, mid, me.s);
      var bothHere = function (o0, m0) {   // both ends at the same place (the save drops such a link): refused, as adding one is, and the old choice put back (review 2026-12-09 mac/web #31)
        if (ot.m !== me.m || (ot.s || '') !== (me.s || '')) return false;
        ot.m = o0.m; if (o0.s) ot.s = o0.s; else delete ot.s; if (m0) me.s = m0; else delete me.s;
        toast('A callback needs two different places: pick another chapter, or two different scenes.'); redo(); return true;
      };
      oc.addEventListener('change', function () { var o0 = { m: ot.m, s: ot.s }; ot.m = oc.value; delete ot.s; if (bothHere(o0, me.s)) return; redo(); });
      os.addEventListener('change', function () {
        var o0 = { m: ot.m, s: ot.s };
        if (os.value) ot.s = os.value;
        else delete ot.s;
        if (bothHere(o0, me.s)) return;
        redo();
      });
      ms.addEventListener('change', function () {
        var m0 = me.s;
        if (ms.value) me.s = ms.value;
        else delete me.s;
        if (bothHere({ m: ot.m, s: ot.s }, m0)) return;
        redo();
      });
      card.appendChild(h('div', { 'class': 'lkgrid' }, [h('span', { 'class': 'muted', text: side === 'out' ? 'Pays off in' : 'Set up in' }), oc, h('span', { 'class': 'muted', text: 'scene there' }), os, h('span', { 'class': 'muted', text: 'scene here' }), ms]));
      var nt = h('input', { type: 'text', value: l.note || '', maxlength: 600, placeholder: 'What is planted / what pays it off…', 'aria-label': 'Note on this link', style: 'width:100%;margin-top:6px;' + FIELD_CSS });
      nt.addEventListener('input', function () { l.note = nt.value; touch({ noRender: true }); }); card.appendChild(nt);
    } else {
      if (me.s) card.appendChild(h('div', { 'class': 'muted', text: 'in this chapter: ' + sceneTitleOf(mid, me.s) }));
      if (l.note) card.appendChild(h('div', { text: l.note }));
    }
    return card;
  };
  var section = function (title, list, side) {
    body.appendChild(h('div', { 'class': 'agroup', text: title + ' · ' + list.length }));
    if (!list.length) body.appendChild(h('div', { 'class': 'muted', style: 'font-size:12px', text: side === 'out' ? 'Nothing planted here is linked to a payoff yet.' : 'Nothing here is linked to an earlier setup yet.' }));
    list.forEach(function (l) { body.appendChild(row(l, side)); });
  };
  section('This chapter sets up (planted here, paid off later)', sets, 'out'); section('This chapter pays off (planted earlier)', pays, 'in');
  if (APP && NCH > 1) {
    var form = function (dir, label) {
      var btn = h('button', { 'class': 'btn small', type: 'button', style: 'margin-top:12px;margin-right:6px', 'aria-expanded': 'false', text: label + ' ▾' }), box = h('div', { 'class': 'aadd', style: 'margin-top:8px' });
      box.hidden = true;
      var oc = h('select', { 'aria-label': 'The other chapter' }), os = h('select', { 'aria-label': 'Scene there' }), ms = h('select', { 'aria-label': 'Scene here' }), nt = h('input', { type: 'text', placeholder: 'Note (optional)', maxlength: 600, 'aria-label': 'Note' }), add = h('button', { 'class': 'btn small', type: 'button', text: 'Add the link' });
      chapOpts2(oc, '', true); sceneOpts(os, '', ''); sceneOpts(ms, mid, ''); oc.addEventListener('change', function () { sceneOpts(os, oc.value, ''); });
      add.addEventListener('click', function () {
        // the same place at both ends (also the same scene twice)
        var o = oc.value, os2 = os.value || undefined, ms2 = ms.value || undefined;
        if (o === mid && os2 === ms2) {
          toast('Pick two different scenes, or another chapter.');
          return;
        }
        var l = { id: nextId(D.links, 'lk'), a: dir === 'out' ? { m: mid } : { m: o }, b: dir === 'out' ? { m: o } : { m: mid }, note: nt.value.trim().slice(0, 600) };
        if (dir === 'out') { if (ms2) l.a.s = ms2; if (os2) l.b.s = os2; } else { if (ms2) l.b.s = ms2; if (os2) l.a.s = os2; }
        D.links.push(l); DT.flashLink = l.id; redo();
      });
      box.appendChild(h('span', { 'class': 'muted', text: dir === 'out' ? 'It pays off in chapter' : 'It was set up in chapter' }));
      box.appendChild(oc);
      box.appendChild(h('span', { 'class': 'muted', text: 'the scene there (optional)' }));
      box.appendChild(os);
      box.appendChild(h('span', { 'class': 'muted', text: 'the scene here (optional)' })); box.appendChild(ms); box.appendChild(nt); box.appendChild(add);
      btn.addEventListener('click', function () {
        box.hidden = !box.hidden;
        btn.textContent = label + (box.hidden ? ' ▾' : ' ▴');
        btn.setAttribute('aria-expanded', String(!box.hidden));
      });
      body.appendChild(btn); body.appendChild(box);
    };
    form('out', '＋ This sets up a payoff'); form('in', '＋ This pays off a setup');
  }
  if (DT.flashLink) {
    var fc = body.querySelector('[data-lid="' + DT.flashLink + '"]');
    DT.flashLink = null;
    if (fc) {
      fc.classList.add('flash');
      fc.scrollIntoView({ block: 'nearest' });
      setTimeout(function () { fc.classList.remove('flash'); }, 1600);
    }
  }
}
function foreshadowText(mid) {
  return D.links.map(function (l) { return l.a.m === mid ? 'Sets up ' + endText(l.b) + (l.note ? ': ' + l.note : '') : (l.b.m === mid ? 'Pays off ' + endText(l.a) + (l.note ? ': ' + l.note : '') : ''); }).filter(Boolean).join('\n');
}
