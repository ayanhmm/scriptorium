/* A formatted-text box. o: {placeholder, label, links (offer side-note links)}; returns its handle. */
function richEditor(parent, en, getVal, setVal, o) {
  var chips = h('div', { 'class': 'refs' });
  var ed = h('div', { 'class': 'rte', contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': o.label || 'Text', 'data-ph': o.placeholder || '' });
  var saved = null, lastText = '';
  function inEd(n) { return n && ed.contains(n); }
  function tidy() {   // keep what the browser made tidy: sizes in the page's own scale, dark ink on highlights, links drawn as links
    ed.querySelectorAll('span,font').forEach(function (el) {
      var mu = sizeMult(el.style && el.style.fontSize);
      if (mu && !/var\(--rb\)/.test(el.style.fontSize)) el.style.fontSize = 'calc(var(--rb) * ' + ((SIZE_PENDING && mu === 1.6) ? (SIZE_PENDING / SIZE_BASE).toFixed(4) : mu) + ')';
      else if (el.tagName === 'FONT' && el.getAttribute('size') && SIZE_ATTR[el.getAttribute('size')]) {
        el.style.fontSize = 'calc(var(--rb) * ' + ((SIZE_PENDING && SIZE_ATTR[el.getAttribute('size')] === 1.6) ? (SIZE_PENDING / SIZE_BASE).toFixed(4) : SIZE_ATTR[el.getAttribute('size')]) + ')';
        el.removeAttribute('size');
      }
      if (el.style.backgroundColor && rgbHex(el.style.backgroundColor) && !el.style.color) el.style.color = AUTO_INK;
    });
    ed.querySelectorAll('.dl').forEach(function (d) {   // keep every dialogue line as: name, then speech
      var dn = d.querySelector('.dn'), dt = d.querySelector('.dt');
      if (!dn) {
        dn = document.createElement('span');
        dn.className = 'dn';
        dn.appendChild(document.createTextNode('\u200b'));
        d.insertBefore(dn, d.firstChild);
      }
      if (!dt) {
        dt = document.createElement('span');
        dt.className = 'dt';
        var rest = [];
        for (var n3 = dn.nextSibling; n3; n3 = n3.nextSibling) rest.push(n3);
        rest.forEach(function (n4) { dt.appendChild(n4); });
        d.appendChild(dt);
      }
      if (dn.nextSibling !== dt) d.insertBefore(dt, dn.nextSibling);
    });
    setDlWidth(ed);
    ed.querySelectorAll('a').forEach(function (a) {
      if (/#[nf]:[A-Za-z0-9_-]{1,20}$/.test(a.getAttribute('href') || '')) {
        a.className = /#f:/.test(a.getAttribute('href')) ? 'flink' : 'nlink';
        a.removeAttribute('style');
      } else {
        while (a.firstChild) a.parentNode.insertBefore(a.firstChild, a);
        a.remove();
      }
    });
  }
  function commit() {
    ed.classList.toggle('empty', !ed.textContent && !ed.querySelector('br'));
    var v = serializeRich(ed); if (v === lastText) return; lastText = v; setVal(v); if (o.links) linkChips(chips, v, en); if (o.onChange) o.onChange(v);
  }
  function currentDl() {
    var s0 = getSelection(), n = s0.anchorNode, el = n && (n.nodeType === 1 ? n : n.parentNode), d = el && el.closest ? el.closest('.dl') : null;
    return d && ed.contains(d) ? d : null;
  }
  function undialogue() {   // turn the dialogue line the cursor is in back into an ordinary line "Name: speech"
    restore(); var d = currentDl(); if (!d) return; var frag = document.createDocumentFragment(), dn = d.querySelector('.dn'), dt = d.querySelector('.dt');
    if (dn) while (dn.firstChild) frag.appendChild(dn.firstChild);
    frag.appendChild(document.createTextNode(': '));
    if (dt) while (dt.firstChild) frag.appendChild(dt.firstChild);
    // the block used to start a new line
    var pv = d.previousSibling;
    if (pv && pv.nodeName !== 'BR' && !(pv.nodeType === 1 && BLOCKS[pv.tagName])) frag.insertBefore(document.createElement('br'), frag.firstChild);
    frag.appendChild(document.createElement('br')); d.parentNode.replaceChild(frag, d); tidy(); commit();
  }
  function insertDialogue(name) {   // a new line of dialogue at the cursor: the name chip, then the cursor ready for the speech
    name = cleanSpeaker(String(name || '').replace(/::+/g, ':')); if (!name) return;
    restore(); var s0 = getSelection(), rg = s0.rangeCount ? s0.getRangeAt(0) : null, node = null, selFrag = null;
    if (rg && !rg.collapsed && ed.contains(rg.commonAncestorContainer) && (rg.toString() || '').trim()) {   // words are selected: they become what is said
      var sce = rg.startContainer.nodeType === 1 ? rg.startContainer : rg.startContainer.parentNode;
      if (!(sce && sce.closest && sce.closest('.dl'))) selFrag = rg.extractContents();
    }
    if (rg) {
      if (rg.startContainer === ed) node = ed.childNodes[rg.startOffset] || ed.childNodes[rg.startOffset - 1] || null;
      else {
        node = rg.startContainer;
        while (node && node.parentNode !== ed) node = node.parentNode;
      }
    }
    var dl = document.createElement('div'); dl.className = 'dl';
    var dn = document.createElement('span'); dn.className = 'dn'; dn.textContent = name; dl.appendChild(dn);
    var dt = document.createElement('span'); dt.className = 'dt'; var zw = document.createTextNode('\u200b'); dl.appendChild(dt);
    if (selFrag) {
      selFrag.querySelectorAll('br').forEach(function (b2) { b2.replaceWith(document.createTextNode(' ')); });
      selFrag.querySelectorAll('div,p,li,h1,h2,h3,h4,blockquote,pre').forEach(function (b3) {
        while (b3.firstChild) b3.parentNode.insertBefore(b3.firstChild, b3);
        b3.remove();
      });
      dt.appendChild(selFrag); if (!dt.firstChild) dt.appendChild(zw);
    } else dt.appendChild(zw);
    var isBr = function (n) { return n && n.nodeName === 'BR'; }, isBlk = function (n) { return n && n.nodeType === 1 && BLOCKS[n.tagName]; };
    if (selFrag) {   // put the dialogue line where the words were
      rg.insertNode(dl);
      if (dl.parentNode !== ed) {
        var anc = dl;
        while (anc.parentNode && anc.parentNode !== ed) anc = anc.parentNode;
        if (anc.parentNode === ed) ed.insertBefore(dl, anc.nextSibling);
        else ed.appendChild(dl);
      }
      // no stray spaces where the words were taken out
      var nx = dl.nextSibling, pv = dl.previousSibling;
      if (nx && nx.nodeType === 3) nx.nodeValue = nx.nodeValue.replace(/^\s+/, '');
      if (pv && pv.nodeType === 3) pv.nodeValue = pv.nodeValue.replace(/\s+$/, '');
    }
    else if (!node) ed.appendChild(dl);
    else if (isBlk(node)) ed.insertBefore(dl, node.nextSibling);
    else {
      var a = node, b = node, term = null;
      if (isBr(node)) term = node;
      else {
        while (a.previousSibling && !isBr(a.previousSibling) && !isBlk(a.previousSibling)) a = a.previousSibling;
        while (b.nextSibling && !isBr(b.nextSibling) && !isBlk(b.nextSibling)) b = b.nextSibling;
        term = isBr(b.nextSibling) ? b.nextSibling : null;
      }
      var hasText = false;
      if (!isBr(node)) for (var n2 = a; n2; n2 = n2.nextSibling) {
        if ((n2.textContent || '').replace(/[\u200b\s]/g, '')) hasText = true;
        if (n2 === b) break;
      }
      if (!hasText) { if (term) ed.replaceChild(dl, term); else ed.appendChild(dl); }   // an empty line becomes the dialogue line
      else if (term) ed.insertBefore(dl, term.nextSibling); else ed.appendChild(dl);
    }
    tidy();
    var r2 = document.createRange();
    if (selFrag) {
      r2.selectNodeContents(dt);
      r2.collapse(false);
    } else {
      r2.setStart(zw, 1);
      r2.collapse(true);
    } s0.removeAllRanges();
    s0.addRange(r2);
    ed.focus();
    commit();
  }
  function restore() { ed.focus(); if (!saved) return; var s0 = getSelection(); s0.removeAllRanges(); s0.addRange(saved); }
  function exec(name, val) {
    restore(); try { document.execCommand('styleWithCSS', false, true); } catch (e) {}
    document.execCommand(name, false, val === undefined ? null : val); tidy(); commit(); if (RBAR) RBAR.sync();
  }
  function tooLongToLink(phrase) {   // a link's words (with their formatting) must stay under 600 characters, or it is no longer read as a link (review 2026-12-09 mac/web #30)
    if (phrase.length <= 500) return false;
    toast('That is ' + phrase.length + ' characters: select at most 500 (about a paragraph) to link. A longer link could not be kept.'); return true;
  }
  function doLink(anchor) {
    restore(); var s0 = getSelection();
    if (!s0.rangeCount || s0.isCollapsed || !inEd(s0.anchorNode)) { toast('Select some words first, then press Link.'); return; }
    var phrase = s0.toString().replace(/\s+/g, ' ').trim(); if (!phrase) { toast('Select some words first.'); return; }
    if (tooLongToLink(phrase)) return;
    if (!tabsFor(DT.kind).some(function (x) { return x.type === 'notes'; })) { toast('Add a side-notes column first (Columns… → add one).'); return; }
    var e2 = dEntry(DT.kind, DT.id, true), apply = function (nid) { exec('createLink', '#n:' + nid); };
    openPop(anchor, 'Link “' + (phrase.length > 28 ? phrase.slice(0, 28) + '…' : phrase) + '”', function (pop) {
      var nb = h('button', { 'class': 'btn', type: 'button', text: '＋ New side note' });
      nb.addEventListener('click', function () { if (!roomForNote(e2)) return; var nid = nextNoteId(e2); e2.notes.push({ id: nid, text: '' }); apply(nid); closePop(); goNote(nid); });
      pop.appendChild(h('div', { 'class': 'row' }, [nb]));
      if (e2.notes.length) pop.appendChild(h('div', { 'class': 'small', style: 'margin-top:8px', text: 'or an existing one:' }));
      e2.notes.forEach(function (n, i) {
        pop.appendChild(menuItem((i + 1) + '. ' + (n.title || stripLinks(n.text).trim().slice(0, 46) || '(empty note)'), function () {
          apply(n.id);
          closePop();
          toast('Linked to side note ' + (i + 1) + '.');
        }));
      });
    });
  }
  function doFs(anchor) {   // tie the selected words of a scene to a setup / payoff link
    restore(); var s0 = getSelection();
    if (!s0.rangeCount || s0.isCollapsed || !inEd(s0.anchorNode)) { toast('Select some words first, then press the callback button.'); return; }
    var phrase = s0.toString().replace(/\s+/g, ' ').trim(); if (!phrase) { toast('Select some words first.'); return; }
    if (tooLongToLink(phrase)) return;
    var mid = o.mid || DT.id, sid = o.sid, apply = function (lid) { exec('createLink', '#f:' + lid); };
    openPop(anchor, 'Callback: “' + (phrase.length > 24 ? phrase.slice(0, 24) + '…' : phrase) + '”', function (pop) {
      var mine = (D.links || []).filter(function (l) { return (l.a.m === mid && (!l.a.s || l.a.s === sid)) || (l.b.m === mid && (!l.b.s || l.b.s === sid)); });
      if (mine.length) {
        pop.appendChild(h('div', { 'class': 'small', text: 'Tie these words to a link this scene already has:' }));
        mine.forEach(function (l) {
          var isA = l.a.m === mid && (!l.a.s || l.a.s === sid), ot = isA ? l.b : l.a;
          pop.appendChild(menuItem((isA ? '▶ sets up ' : '◀ pays off ') + endText(ot), function () {
            var me = isA ? l.a : l.b;
            if (!me.s && sid) me.s = sid;
            apply(l.id);
            closePop();
            toast('These words are now tied to the link.');
          }));
        });
        pop.appendChild(h('div', { 'class': 'small', style: 'margin-top:10px', text: 'or a new one:' }));
      }
      var dir = h('select', { 'aria-label': 'Setup or payoff' });
      dir.appendChild(h('option', { value: 'out', text: 'These words set up…' }));
      dir.appendChild(h('option', { value: 'in', text: 'These words pay off…' }));
      var oc = h('select', { 'aria-label': 'The other chapter' }), os = h('select', { 'aria-label': 'Scene there' }), nt = h('input', { type: 'text', placeholder: 'Note (optional)', maxlength: 600, 'aria-label': 'Note' }), add = h('button', { 'class': 'btn', type: 'button', text: 'Add the link' });
      chapOpts2(oc, '', true); sceneOpts(os, '', ''); oc.addEventListener('change', function () { sceneOpts(os, oc.value, ''); });
      add.addEventListener('click', function () {
        var other = { m: oc.value }; if (os.value) other.s = os.value; var me = { m: mid }; if (sid) me.s = sid;
        if (other.m === me.m && other.s === me.s) { toast('Pick another chapter, or another scene.'); return; }
        var l = { id: nextId(D.links, 'lk'), a: dir.value === 'out' ? me : other, b: dir.value === 'out' ? other : me, note: nt.value.trim().slice(0, 600) };
        D.links.push(l);
        apply(l.id); closePop(); toast('Linked. The words show in both chapters’ Callbacks.');
      });
      pop.appendChild(h('div', { 'class': 'aadd', style: 'margin-top:6px' }, [dir, oc, h('span', { 'class': 'muted', text: 'scene there (optional)' }), os, nt, add]));
    });
  }
  markupInto(ed, getVal(), { edit: true, notes: en.notes }); lastText = getVal(); ed.classList.toggle('empty', !ed.textContent && !ed.querySelector('br'));
  ed.addEventListener('input', function () { tidy(); commit(); });
  ed.addEventListener('focus', function () { RTE_ACTIVE = api; if (RBAR) { RBAR.cur = api; RBAR.sync(); } });
  ed.addEventListener('blur', function () { if (RTE_ACTIVE === api) RTE_ACTIVE = null; });
  ed.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') {
      ev.preventDefault(); var dl0 = currentDl();
      if (dl0) {   // Enter finishes the line of dialogue and starts an ordinary line under it
        var nd = document.createElement('div'); nd.appendChild(document.createElement('br')); dl0.parentNode.insertBefore(nd, dl0.nextSibling);
        var rn = document.createRange();
        rn.setStart(nd, 0);
        rn.collapse(true);
        var sn = getSelection();
        sn.removeAllRanges();
        sn.addRange(rn);
        tidy();
        commit();
        return;
      }
      document.execCommand('insertLineBreak'); tidy(); commit(); return;
    }
    if ((ev.metaKey || ev.ctrlKey) && !ev.altKey) {
      var k = ev.key.toLowerCase(), cmd = k === 'b' ? 'bold' : k === 'i' ? 'italic' : k === 'u' ? 'underline' : (ev.shiftKey && k === 'x') ? 'strikeThrough' : null;
      if (cmd) { ev.preventDefault(); exec(cmd); }
    }
  });
  ed.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a');
    if (a && inEd(a)) {
      ev.preventDefault();
      var mm = /#n:([A-Za-z0-9_-]{1,20})$/.exec(a.getAttribute('href') || '');
      if (mm && (WR || ev.metaKey || ev.ctrlKey)) goNote(mm[1]);
      else if (WR) {
        var mf2 = /#f:([A-Za-z0-9_-]{1,20})$/.exec(a.getAttribute('href') || '');
        if (mf2) openWrSide('fs', mf2[1]);
      }
    }
  });
  ed.addEventListener('paste', function (ev) {
    var t = ev.clipboardData && ev.clipboardData.getData('text/plain');
    ev.preventDefault();
    if (t) {
      t = t.replace(/\r\n?/g, '\n');
      if (currentDl()) t = t.replace(/\n+/g, ' ');
      document.execCommand('insertText', false, t);
      tidy();
      commit();
    }
  });
  ed.addEventListener('drop', function (ev) { ev.preventDefault(); });
  ed.addEventListener('dblclick', function (ev) {   // double-click the name of a line of dialogue to change who is speaking
    var dnE = ev.target.closest && ev.target.closest('.dn'); if (!dnE || !inEd(dnE)) return; ev.preventDefault();
    openSpeakerPicker(dnE, 'Who is speaking?', function (nm) { nm = cleanSpeaker(nm); if (!nm) return; dnE.textContent = nm; tidy(); commit(); ed.focus(); });
  });
  ed.addEventListener('mouseover', function (ev) {
    var a = ev.target.closest && ev.target.closest('a');
    if (!a || !inEd(a)) return;
    var mm = /#n:([A-Za-z0-9_-]{1,20})$/.exec(a.getAttribute('href') || '');
    if (mm) showNoteTip(a, mm[1], en.notes);
    else {
      var mf = /#f:([A-Za-z0-9_-]{1,20})$/.exec(a.getAttribute('href') || '');
      if (mf) showFsTip(a, mf[1]);
    }
  });
  ed.addEventListener('mouseout', function (ev) { var a = ev.target.closest && ev.target.closest('a'); if (a && inEd(a)) hideNoteTip(); });
  var onSel = function () { var s0 = getSelection(); if (s0.rangeCount && inEd(s0.anchorNode)) saved = s0.getRangeAt(0).cloneRange(); };
  document.addEventListener('selectionchange', onSel);
  var api = {
    exec: exec, commit: commit, ed: ed, links: !!o.links, dialog: !!o.dialog, insertDialogue: insertDialogue, undialogue: undialogue, inDialogue: function () { return !!currentDl(); }, doLink: doLink, doFs: doFs, sid: o.sid || '', mid: o.mid || '', dispose: function () { document.removeEventListener('selectionchange', onSel); }
  };
  EDITORS.push(api);
  parent.appendChild(ed); if (o.links) { parent.appendChild(chips); linkChips(chips, getVal(), en); }
  return api;
}
