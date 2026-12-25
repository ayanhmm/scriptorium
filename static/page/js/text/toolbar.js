function richBar() {
  var bar = h('div', { 'class': 'bar rtbar' }), btns = {}, api = { el: bar, cur: null };
  function cur() { var c = api.cur; if (!c || !c.ed.isConnected) { toast('Click in the text you want to format first.'); return null; } return c; }
  var TB_ICONS = {   // small line icons for the toolbar (fixed strings, drawn in the text colour)
    dialogue: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4.5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7.5L6.5 20.5V16.5H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z"/><path d="M7.5 9h9M7.5 12h5.5"/></svg>',
    link: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14.5a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2"/><path d="M14 9.5a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2"/></svg>',
    pair: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="3.5" width="9" height="8" rx="1.8"/><rect x="12.5" y="12.5" width="9" height="8" rx="1.8"/><path d="M7 11.5v1.5a3 3 0 0 0 3 3h2.5"/><path d="M10.7 13.5l2 2.5-2 2.5"/></svg>',
    unlink: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 6.5l1.2-1.2a4 4 0 0 1 5.7 5.7l-1.7 1.7"/><path d="M14 17.5l-1.2 1.2a4 4 0 0 1-5.7-5.7l1.7-1.7"/><path d="M3.5 3.5l17 17"/></svg>',
    people: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8.5" r="3.3"/><path d="M2.8 20c0-3.6 2.7-6 6.2-6s6.2 2.4 6.2 6"/><path d="M15.8 6.2l2.2 2.2 4-4.4"/></svg>'
  };
  function btn(text, title, fn, extra, words) {   // words: its name beside its picture or letter. Only what everyone knows (B, I, U, S) goes without
    var b = h('button', { 'class': 'btn small tb', type: 'button', title: title, 'aria-label': title }), pic = TB_ICONS[text] ? h('span', { 'class': 'tbpic' }) : words ? h('span', { 'class': 'tbpic', text: text }) : null;
    if (TB_ICONS[text]) pic.innerHTML = TB_ICONS[text];
    if (pic) { b.classList.add('ico'); b.appendChild(pic); if (words) b.appendChild(h('span', { text: words })); } else b.textContent = text;
    if (extra) (pic || b).setAttribute('style', extra);
    b.addEventListener('mousedown', function (ev) { ev.preventDefault(); }); b.addEventListener('click', function () { fn(b); }); bar.appendChild(b); return b;
  }
  function sep() { bar.appendChild(h('span', { 'class': 'tsep' })); }
  btn('Font ▾', 'Font of the selected words', function (b) {
    var c = cur(); if (!c) return;
    openPop(b, 'Font', function (pop) {
      pop.appendChild(menuItem('Default font (Typewriter)', function () { closePop(); c.exec('fontName', getComputedStyle(c.ed).fontFamily); }));
      FONTS.forEach(function (f) {
        pop.appendChild(menuItem(f.label, function () {
          closePop();
          c.exec('fontName', f.css);
        }, { style: 'font-family:' + f.css + ';font-size:14px' }));
      });
    }, false, true);
  });
  btn('Size ▾', 'Size of the selected words (a number)', function (b) {
    var c = cur(); if (!c) return;
    var apply = function (n) {
      n = Math.round(+n);
      if (!isFinite(n) || n < 6 || n > 99) {
        toast('Choose a size between 6 and 99.');
        return false;
      } closePop();
      SIZE_PENDING = n;
      try { c.exec('fontSize', '7'); } finally { SIZE_PENDING = null; } return true;
    };
    openPop(b, 'Size', function (pop) {
      var inp = h('input', { type: 'number', min: 6, max: 99, step: 1, value: SIZE_DEFAULT, 'aria-label': 'Font size', style: 'width:72px;' + FIELD_CSS }), go = h('button', { 'class': 'btn small', type: 'button', text: 'Apply' });
      go.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
      go.addEventListener('click', function () { apply(inp.value); });
      inp.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          apply(inp.value);
        }
      });
      pop.appendChild(h('div', { 'class': 'row', style: 'align-items:center;gap:8px;margin-bottom:6px' }, [inp, h('span', { 'class': 'muted', text: 'px' }), go]));
      SIZE_PRESETS.forEach(function (n) {
        pop.appendChild(menuItem(n + (n === SIZE_DEFAULT ? '   (default)' : ''), function () { apply(n); }, { style: 'font-size:' + Math.min(n, 26) + 'px' }));
      });
      setTimeout(function () { inp.select(); }, 0);
    }, false, true);
  });
  sep();
  btns.bold = btn('B', 'Bold  (⌘B while writing here)', function () { var c = cur(); if (c) c.exec('bold'); }, 'font-weight:700');
  btns.italic = btn('I', 'Italic  (⌘I)', function () { var c = cur(); if (c) c.exec('italic'); }, 'font-style:italic');
  btns.underline = btn('U', 'Underline  (⌘U)', function () { var c = cur(); if (c) c.exec('underline'); }, 'text-decoration:underline');
  btns.strikeThrough = btn('S', 'Strike-through  (⇧⌘X)', function () { var c = cur(); if (c) c.exec('strikeThrough'); }, 'text-decoration:line-through');
  sep();
  btn('A', 'Text colour', function (b) {
    var c = cur();
    if (c) colorPop(b, 'Text colour', TEXT_COLORS, 'Standard colour', function (v) { c.exec('foreColor', v || getComputedStyle(c.ed).color); });
  }, 'font-weight:700;border-bottom:3px solid #e5484d;line-height:13px', 'Colour');
  btn('ab', 'Highlight colour', function (b) {
    var c = cur();
    if (c) colorPop(b, 'Highlight', HILITE_COLORS, 'No highlight', function (v) { c.exec('hiliteColor', v || 'transparent'); });
  }, 'background:#fff3a3;color:' + AUTO_INK + ';padding:0 3px;border-radius:3px', 'Highlight');
  btn('Clear', 'Clear: take the formatting off the selected words', function () { var c = cur(); if (c) c.exec('removeFormat'); });
  sep();
  btn('dialogue', 'Dialogue: add a line “Name :: what they say”, indented so the speech stays beside the name (scenes). Press Enter to finish the line; press this again inside a dialogue line to turn it back into plain text.', function (b) {
    var c = cur();
    if (!c) return;
    if (!c.dialog) {
      toast('Dialogue lines belong in a scene: open the Plot column, press Edit scenes, then click in a scene.');
      return;
    }
    var wasDl = c.inDialogue();
    openSpeakerPicker(b, 'Dialogue', function (nm) { c.insertDialogue(nm); }, wasDl ? [menuItem('Turn this line back into plain text', function () {
      closePop();
      c.undialogue();
    })] : null);
  }, '', 'Dialogue');
  btn('link', 'Side note: link the selected words to a side note', function (b) {
    var c = cur();
    if (!c) return;
    if (!c.links) {
      toast('Side-note links work in text columns and scenes, not inside side notes.');
      return;
    } c.doLink(b);
  }, '', 'Side note');
  btn('pair', 'Callback: tie the selected words to a setup or a callback in another chapter or scene (scenes only)', function (b) {
    var c = cur();
    if (!c) return;
    if (!c.sid) {
      toast('Callback anchors belong in a scene: open the Plot column, press Edit scenes, then select words in a scene.');
      return;
    } c.doFs(b);
  }, '', 'Callback');
  btn('unlink', 'Remove link: take the side-note or callback link off the selected words', function () { var c = cur(); if (c && c.links) c.exec('unlink'); }, '', 'Remove link');
  {
    var msep = h('span', { 'class': 'tsep' }); bar.appendChild(msep);
    btns.mark = btn('people', 'Mark appearances: add every character, belonging and location named in this chapter’s text to its Appearances tab (one press, nothing is removed)', function () { markNow(DT.id); }, '', 'Mark appearances');
    api.refresh = function () { msep.hidden = btns.mark.hidden = DT.kind !== 'episode'; };
  }
  api.sync = function () {
    ['bold', 'italic', 'underline', 'strikeThrough'].forEach(function (c) {
      var b = btns[c], on = false;
      try { on = document.queryCommandState(c); } catch (e) {} b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  };
  var onSel = function () {
    var s0 = getSelection();
    if (api.cur && api.cur.ed.isConnected && s0.rangeCount && api.cur.ed.contains(s0.anchorNode)) api.sync();
  };
  document.addEventListener('selectionchange', onSel); api.dispose = function () { document.removeEventListener('selectionchange', onSel); };
  return api;
}
