function bodyNotes(body, tb, info) {
  var kind = DT.kind, id = DT.id, en = dEntry(kind, id, APP), notes = en ? en.notes : [];
  if (DT.flash) DT.closed.delete(DT.flash);   // a note you just made or jumped to is open
  if (notes.length > 1) {   // fold or open every note at once
    var allClosed = notes.every(function (n) { return DT.closed.has(n.id); }), co = h('button', { 'class': 'btn small', type: 'button', text: allClosed ? 'Open all' : 'Close all' });
    co.addEventListener('click', function () {
      if (allClosed) notes.forEach(function (n) { DT.closed.delete(n.id); });
      else notes.forEach(function (n) { DT.closed.add(n.id); });
      buildDetailBody();
    });
    body.appendChild(h('div', { 'class': 'bar' }, [co]));
  }
  if (!notes.length) body.appendChild(h('div', { 'class': 'muted', style: 'margin-bottom:8px', text: 'No side notes yet. Add one here, or select words in any text column or scene and link them to a new note.' }));
  notes.forEach(function (n, i) {
    var card = h('div', { 'class': 'ncard', 'data-nid': n.id }), refs = h('div', { 'class': 'refs' });
    var head = h('div', { 'class': 'nh' }), closedN = DT.closed.has(n.id);
    var ntg = h('button', { 'class': 'btn small', type: 'button', 'aria-expanded': closedN ? 'false' : 'true', 'aria-label': (closedN ? 'Open ' : 'Fold ') + noteName(n, i), text: closedN ? '▸' : '▾' });
    ntg.addEventListener('click', function () {
      if (DT.closed.has(n.id)) DT.closed.delete(n.id);
      else DT.closed.add(n.id);
      buildDetailBody();
    });
    head.appendChild(ntg);
    if (APP) {
      var nt = h('input', { type: 'text', 'class': 'ntitle', value: n.title || '', maxlength: 120, placeholder: 'Side note ' + (i + 1) + ' — give it a name', 'aria-label': 'Name of side note ' + (i + 1) });
      nt.addEventListener('input', function () {
        var v = nt.value.trim();
        if (v) n.title = v.slice(0, 120);
        else delete n.title;
        touch({ noRender: true });
      });
      head.appendChild(nt);
    }
    else head.appendChild(h('strong', { 'class': 'ntitle', text: noteName(n, i) }));
    head.appendChild(h('span', { 'class': 'sp' }));
    if (APP) { var rm = removeBtn(function () { removeNote(en, n); }); head.appendChild(rm); }
    card.appendChild(head);
    if (closedN) {   // folded: just the heading and the first words
      var pv = stripLinks(n.text || '').replace(/\s+/g, ' ').trim();
      card.appendChild(h('div', { 'class': 'muted', style: 'font-size:12px;cursor:pointer', title: 'Open this note', text: pv ? (pv.length > 110 ? pv.slice(0, 110) + '…' : pv) : '(empty note)' }));
      card.lastChild.addEventListener('click', function () { DT.closed.delete(n.id); buildDetailBody(); }); body.appendChild(card); return;
    }
    if (APP) richEditor(card, en, function () { return n.text; }, function (v) {
      n.text = v;
      touch({ noRender: true });
    }, { placeholder: 'The side note…', label: 'Side note ' + (i + 1), links: false, small: true });
    else { var rv = h('div', { 'class': 'rich' }); markupInto(rv, n.text || '(empty note)', { plain: true }); card.appendChild(rv); }
    var rs = refsOf(en, n.id), tabLabel = function (tid) { var x = tabsFor(kind).filter(function (z) { return z.id === tid; })[0]; return x ? x.label : tid; };
    if (rs.length) {   // where this note is linked from: a dropdown
      var rt = h('button', { 'class': 'btn small', type: 'button', 'aria-expanded': 'false' }), rwrap = h('div', { 'class': 'ncm' }); refs.hidden = true;
      var rlab = function () { rt.textContent = '🔗 Linked from (' + rs.length + ')' + (refs.hidden ? ' ▾' : ' ▴'); }; rlab();
      rs.forEach(function (r) {
        var b = h('button', { type: 'button', title: 'Show it in the text (' + tabLabel(r.tab) + ')', text: '“' + r.phrase + '” · ' + tabLabel(r.tab) });
        b.addEventListener('click', function () { jumpToRef(r); });
        refs.appendChild(b);
      });
      rt.addEventListener('click', function () { refs.hidden = !refs.hidden; rt.setAttribute('aria-expanded', String(!refs.hidden)); rlab(); });
      rwrap.appendChild(rt); rwrap.appendChild(refs); card.appendChild(rwrap);
    }
    noteComments(card, n);
    body.appendChild(card);
  });
  if (APP) {
    var add = h('button', { 'class': 'btn', type: 'button', text: '＋ Add a side note' });
    add.addEventListener('click', function () {
      var e2 = dEntry(kind, id, true), nid = nextNoteId(e2);
      if (!roomForNote(e2)) return;
      e2.notes.push({ id: nid, text: '' });
      touch({ noRender: true });
      DT.flash = nid;
      buildDetailBody();
    });
    body.appendChild(add);
  }
  if (DT.flash) {
    var card2 = body.querySelector('[data-nid="' + DT.flash + '"]');
    DT.flash = null;
    if (card2) {
      card2.classList.add('flash');
      card2.scrollIntoView({ block: 'nearest' });
      var ta2 = card2.querySelector('.rte');
      if (ta2 && APP) ta2.focus();
      setTimeout(function () { card2.classList.remove('flash'); }, 1600);
    }
  }
}
function noteComments(card, n) {   // comments on a side note: a dropdown with the list and a box to add one
  var count = (n.comments || []).length, open = DT.openCmt && DT.openCmt[n.id], wrap = h('div', { 'class': 'ncm' });
  var tg = h('button', { 'class': 'btn small', type: 'button', 'aria-expanded': open ? 'true' : 'false' }), box = h('div', { 'class': 'ncmbox' });
  box.hidden = !open;
  var label = function () { var c = (n.comments || []).length; tg.textContent = '💬 Comments' + (c ? ' (' + c + ')' : '') + (box.hidden ? ' ▾' : ' ▴'); };
  var paint = function () {
    box.replaceChildren();
    (n.comments || []).forEach(function (c) {
      var ctEl = h('div', { 'class': 'ct', text: c.text }), row = h('div', { 'class': 'ncomment' }, [ctEl, h('div', { 'class': 'muted cmeta', text: (c.at ? c.at.replace('T', ' ').slice(0, 16) : '') })]);
      if (APP) { ctEl.title = 'Double-click to edit'; ctEl.addEventListener('dblclick', function () {
        var ta = h('textarea', { rows: '2', maxlength: 2000, 'aria-label': 'Edit comment' });
        ta.value = c.text;
        row.replaceChild(ta, ctEl);
        ta.focus();
        ta.select();
        var done = false;
        var fin = function (save) {
          if (done) return;
          done = true;
          var v = ta.value.trim();
          if (save && v) {
            c.text = v.slice(0, 2000);
            touch({ noRender: true });
          } paint();
        };
        ta.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' && !ev.shiftKey) {
            ev.preventDefault();
            fin(true);
          } else if (ev.key === 'Escape') fin(false);
        });
        ta.addEventListener('blur', function () { fin(true); });
      }); }
      if (APP) {
        var x = h('button', { 'class': 'btn small', type: 'button', 'aria-label': 'Remove comment', text: '✕' });
        x.addEventListener('click', function () {
          n.comments = n.comments.filter(function (q) { return q !== c; });
          if (!n.comments.length) delete n.comments;
          touch({ noRender: true });
          paint();
          label();
        });
        row.appendChild(x);
      }
      box.appendChild(row);
    });
    if (!(n.comments || []).length) box.appendChild(h('div', { 'class': 'muted', style: 'font-size:12px', text: 'No comments yet.' }));
    if (APP) {
      var inp = h('input', { type: 'text', placeholder: 'Add a comment…', maxlength: 2000, 'aria-label': 'New comment' }), add = h('button', { 'class': 'btn small', type: 'button', text: 'Add' });
      var go = function () {
        var v = inp.value.trim();
        if (!v) {
          inp.focus();
          return;
        } if (!n.comments) n.comments = [];
        n.comments.push({ id: nextId(n.comments, 'c'), text: v.slice(0, 2000), at: localISO() });
        touch({ noRender: true });
        paint();
        label();
        var i2 = box.querySelector('input');
        if (i2) i2.focus();
      };
      add.addEventListener('click', go); inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') go(); });
      box.appendChild(h('div', { 'class': 'ncadd' }, [inp, add]));
    }
  };
  tg.addEventListener('click', function () {
    box.hidden = !box.hidden;
    if (!DT.openCmt) DT.openCmt = {};
    DT.openCmt[n.id] = !box.hidden;
    tg.setAttribute('aria-expanded', String(!box.hidden));
    label();
  });
  paint(); label(); wrap.appendChild(tg); wrap.appendChild(box); card.appendChild(wrap);
}
function removeNote(en, n) {
  var used = refsOf(en, n.id).length;
  if (!confirm('Remove this side note' + (used ? ' (the ' + used + ' link' + (used > 1 ? 's' : '') + ' to it become plain text)' : '') + '? (Undo brings it back.)')) return;
  en.notes = en.notes.filter(function (x) { return x !== n; });
  var re = new RegExp('\\[([^\\[\\]\\n]{1,600})\\]\\(#n:' + n.id + '\\)', 'g');
  Object.keys(en.text).forEach(function (tid) { en.text[tid] = en.text[tid].replace(re, '$1'); });
  entryScenes(en, function (sc, tid) { sc.text = sc.text.replace(re, '$1'); });
  touch({ noRender: true }); buildDetailBody();
}
