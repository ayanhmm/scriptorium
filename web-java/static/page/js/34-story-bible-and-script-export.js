/* ---------- story bible and script export ---------- */
var BIBLE = { mode: 'bible', fmt: 'md', parts: { outline: true, premise: true, scenes: true, appears: true, links: true, notes: true, chars: true, weapons: true, relations: true, places: true }, from: 0, to: -1 };
function inlineOut(text, fmt, notes) {   // the stored markup as Markdown or HTML
  var html = fmt === 'html', re = new RegExp(TAG_SRC, 'g'), out = '', last = 0, m, stack = [];
  var esc = function (t) { return html ? t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') : t.replace(/([\\*_`])/g, '\\$1'); };
  var open = function (t, v) {
    if (t === 'b') return html ? '<b>' : '**';
    if (t === 'i') return html ? '<i>' : '*';
    if (t === 'u') return '<u>';
    if (t === 's') return html ? '<s>' : '~~';
    if (!html) return '';
    if (t === 'c' && HEXRE.test(v || '')) return '<span style="color:' + v + '">';
    if (t === 'h' && HEXRE.test(v || '')) return '<span style="background:' + v + '">';
    return ''; };
  var close = function (t, v) {
    if (t === 'b') return html ? '</b>' : '**';
    if (t === 'i') return html ? '</i>' : '*';
    if (t === 'u') return '</u>';
    if (t === 's') return html ? '</s>' : '~~';
    if (html && (t === 'c' || t === 'h') && HEXRE.test(v || '')) return '</span>';
    return '';
  };
  while ((m = re.exec(text))) {
    if (m.index > last) out += esc(text.slice(last, m.index)); last = m.index + m[0].length;
    if (m[1] !== undefined) {
      var ni = m[2] === 'f' ? -1 : (notes || []).findIndex(function (n) { return n.id === m[3]; });
      out += inlineOut(m[1], fmt, notes) + (ni >= 0 ? (html ? '<sup class="nref">[note ' + (ni + 1) + ']</sup>' : ' [note ' + (ni + 1) + ']') : '');
    }
    else if (m[4]) { for (var k = stack.length - 1; k >= 0; k--) if (stack[k].t === m[5]) { out += close(stack[k].t, stack[k].v); stack.splice(k, 1); break; } }
    else { stack.push({ t: m[5], v: m[6] }); out += open(m[5], m[6]); }
  }
  out += esc(text.slice(last)); for (var j = stack.length - 1; j >= 0; j--) out += close(stack[j].t, stack[j].v);
  return out;
}
function textBlocks(text, notes, fmt) {   // a scene or column of text as paragraphs and lines of dialogue
  var blocks = [];
  String(text || '').split('\n').forEach(function (ln) {
    if (!ln.trim()) return; var dm = DLRE.exec(ln);
    if (dm) blocks.push({ t: 'dlg', name: dm[2] !== undefined ? inlineOut(dm[2], fmt, null) : inlineOut(dm[1], fmt, notes), say: inlineOut(ln.slice(dm[0].length), fmt, notes) });
    else blocks.push({ t: 'p', x: inlineOut(ln, fmt, notes) });
  });
  return blocks;
}
function ageText(a, sceneTitle) {   // 'Pre-teen (Adult in “Scene”)' for one Appearances record
  if (!a) return ''; var parts = []; if (ageOf(a.age)) parts.push(ageOf(a.age).label);
  var sg = Object.keys(a.sages || {}).filter(function (sid) { return ageOf(a.sages[sid]); }).map(function (sid) { return ageOf(a.sages[sid]).label + ' in “' + (sceneTitle ? sceneTitle(sid) : sid) + '”'; });
  if (sg.length) parts.push((parts.length ? '(' : '') + sg.join(', ') + (parts.length ? ')' : '')); return parts.join(' ');
}
function relLines(id) {   // what the Relationships page says about one character or belonging: [{label, other, out}]
  var res = [];
  (D.relations || []).forEach(function (r) {
    if (r.a === id) res.push({ label: r.label, other: r.b, out: true, dir: r.dir !== false });
    else if (r.b === id) res.push({ label: r.label, other: r.a, out: false, dir: r.dir !== false });
  });
  return res;
}
function relPhrase(id, l) { return (l.out || !l.dir ? (l.label || 'linked to') + ' ' + l.other : l.other + ' ' + (l.label || 'linked to') + ' (them)'); }
function buildBible(o) {   // the document as blocks: {t: h1|h2|h3|p|dlg|li|meta, ...}
  var fmt = o.fmt, B = [], html = fmt === 'html', esc = function (t) { return html ? String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') : String(t); };
  var script = o.mode === 'script', P = o.parts, from = Math.min(o.from, o.to), to = Math.max(o.from, o.to);
  B.push({ t: 'h1', x: esc((projectTitle() || 'Untitled story') + (script ? ' — script' : ' — story bible')) });
  B.push({ t: 'meta', x: esc('Exported ' + new Date().toLocaleDateString() + ' · chapters ' + (from + 1) + '–' + (to + 1) + ' of ' + NCH) });
  var colsOf = function (kind, types) { return tabsFor(kind).filter(function (x) { return types.indexOf(x.type) >= 0; }); };
  if (!script && P.outline && (ARCI.length || SUBI.length)) {
    B.push({ t: 'h2', x: 'Outline' });
    ARCI.forEach(function (ar, ai) {
      B.push({ t: 'li', d: 0, x: '<arc>' + esc(spanLabel(0, ar, ai)) + ' (chapters ' + (ar.a + 1) + '–' + (ar.b + 1) + ')' });
      SUBI.forEach(function (sb, si) { if (sb.a >= ar.a && sb.b <= ar.b) B.push({ t: 'li', d: 1, x: esc(spanLabel(1, sb, si)) + ' (chapters ' + (sb.a + 1) + '–' + (sb.b + 1) + ')' }); });
    });
    SUBI.forEach(function (sb, si) {
      if (!ARCI.some(function (ar) { return sb.a >= ar.a && sb.b <= ar.b; })) B.push({ t: 'li', d: 0, x: esc(spanLabel(1, sb, si)) + ' (sub-arc, chapters ' + (sb.a + 1) + '–' + (sb.b + 1) + ')' });
    });
  }
  for (var i = from; i <= to; i++) {
    var m = CH[i]; if (!m) continue; var en = D.details && D.details['episode:' + m.id], notes = en ? en.notes : [];
    B.push({ t: 'h2', x: esc('Chapter ' + (i + 1) + (m.title && m.title !== 'Chapter ' + (i + 1) ? ' — ' + m.title : '')) });
    var where = [];
    [ARCI, SUBI].forEach(function (l, r) {
      var g = l.filter(function (x) { return i >= x.a && i <= x.b; })[0];
      if (g) where.push(spanWord(r) + ': ' + spanLabel(r, g, l.indexOf(g)));
    });
    if (!script && where.length) B.push({ t: 'meta', x: esc(where.join(' · ')) });
    if (!script && P.premise && en) colsOf('episode', ['text']).forEach(function (c) {
      if (en.text[c.id] && en.text[c.id].trim()) {
        B.push({ t: 'h3', x: esc(c.label) });
        textBlocks(en.text[c.id], notes, fmt).forEach(function (b) { B.push(b); });
      }
    });
    if (!script && P.appears) {
      var al = appearsList(m.id);
      if (al.length) {
        APP_KINDS.forEach(function (g) {
          var nm = al.filter(function (a) { return a.k === g[0]; }).map(function (a) {
            var ag = g[0] === 'char' ? ageText(a, function (sid) { return sceneTitleOf(m.id, sid) || sid; }) : '';
            return esc(appearInfo(a.k, a.id).name + (a.via && a.via.length ? ' (as ' + a.via.join(', ') + ')' : '') + (ag ? ', age: ' + ag : ''));
          });
          if (nm.length) B.push({ t: 'p', x: '<b>' + g[1] + ':</b> ' + nm.join(', ') });
        });
      }
    }
    if ((script || P.scenes) && en) colsOf('episode', ['plot']).forEach(function (c) {
      (en.scenes && en.scenes[c.id] || []).forEach(function (sc) {
        B.push({ t: 'h3', x: esc(sc.title || 'Scene') });
        if (!script) {
          var sm = [placeOf(sc.place) ? 'Location: ' + placeOf(sc.place).name : '', hasT(sc) ? 'Chronological order: ' + fmtT(sc.t) : '', statusOf(sc.status) ? 'Status: ' + statusOf(sc.status).label : '', (sc.plotlines || []).map(plotOf).filter(Boolean).length ? 'Storylines: ' + sc.plotlines.map(plotOf).filter(Boolean).map(function (p) { return p.name; }).join(', ') : ''].filter(Boolean);
          if (sm.length) B.push({ t: 'meta', x: esc(sm.join(' · ')) });
        } textBlocks(sc.text, notes, fmt).forEach(function (b) { B.push(b); });
      });
    });
    if (!script && P.links) {
      var fl = D.links.filter(function (l) { return l.a.m === m.id || l.b.m === m.id; });
      if (fl.length) {
        B.push({ t: 'h3', x: 'Callbacks' });
        fl.forEach(function (l) { B.push({ t: 'li', d: 0, x: (l.a.m === m.id ? 'Sets up ' + esc(endText(l.b)) : 'Pays off ' + esc(endText(l.a)) + ' (set up there)') + (l.note ? ': ' + esc(l.note) : '') }); });
      }
    }
    if (!script && P.notes && notes.length) {
      B.push({ t: 'h3', x: 'Side notes' });
      notes.forEach(function (n, ni) {
        B.push({ t: 'p', x: '<b>' + esc(noteName(n, ni)) + '</b> [note ' + (ni + 1) + ']' });
        textBlocks(n.text, null, fmt).forEach(function (b) { B.push(b); });
        (n.comments || []).forEach(function (c) { B.push({ t: 'li', d: 1, x: '<i>comment:</i> ' + esc(c.text) }); });
      });
    }
  }
  if (!script) {
    var entity = function (kind, title, key, extra) {
      var en = D.details && D.details[kind + ':' + key], notes = en ? en.notes : [];
      B.push({ t: 'h3', x: esc(title) }); (extra || []).forEach(function (l) { B.push(l); });
      if (en) tabsFor(kind).forEach(function (c) {
        if (['text', 'weapons', 'owners'].indexOf(c.type) >= 0 && en.text[c.id] && en.text[c.id].trim()) {
          B.push({ t: 'p', x: '<b>' + esc(c.label) + '</b>' });
          textBlocks(en.text[c.id], notes, fmt).forEach(function (b) { B.push(b); });
        } if (c.type === 'plot' && en.scenes && en.scenes[c.id]) en.scenes[c.id].forEach(function (sc) {
          B.push({ t: 'p', x: '<b>' + esc(sc.title || c.label) + '</b>' });
          textBlocks(sc.text, notes, fmt).forEach(function (b) { B.push(b); });
        });
      });
      if (en && P.notes && notes.length) notes.forEach(function (n, ni) {
        B.push({ t: 'p', x: '<b>' + esc(noteName(n, ni)) + '</b>' });
        textBlocks(n.text, null, fmt).forEach(function (b) { B.push(b); });
        (n.comments || []).forEach(function (c) { B.push({ t: 'li', d: 1, x: '<i>comment:</i> ' + esc(c.text) }); });
      });
    };
    var spanTxt = function (a) { return esc(aliasSpanText(a)); };
    if (P.chars && D.entities.length) {
      B.push({ t: 'h2', x: 'Characters' });
      D.entities.slice().sort(function (a, b) { return a.id.toLowerCase() < b.id.toLowerCase() ? -1 : 1; }).forEach(function (e) {
        var ex = [];
        var g = GBY[(ENT.get(e.id) || {}).group];
        var meta = [g ? g.label : '', e.role || ''].filter(Boolean).join(' · ');
        if (meta) ex.push({ t: 'meta', x: esc(meta) });
        if ((e.aliases || []).length) ex.push({
          t: 'p', x: '<b>Also called:</b> ' + e.aliases.map(function (a) { return esc(a.name) + (a.m ? ' (' + spanTxt(a) + ')' : ''); }).join(', ')
        });
        if ((e.arms || []).length) ex.push({
          t: 'p', x: '<b>Belongings carried:</b> ' + e.arms.map(function (a) { return esc(a.w) + ' (' + spanTxt(a) + ')'; }).join(', ')
        });
      if (P.relations) {
        var rl = relLines(e.id), rW = rl.filter(function (l) { return WEP.has(l.other); }), rC = rl.filter(function (l) { return !WEP.has(l.other); });
        if (rW.length) ex.push({
          t: 'p', x: '<b>Belongings (relationships page):</b> ' + rW.map(function (l) { return esc((l.label || 'linked to') + ' ' + l.other); }).join(', ')
        });
        if (rC.length) ex.push({
          t: 'p', x: '<b>Relationships:</b> ' + rC.map(function (l) { return esc(relPhrase(e.id, l)); }).join('; ')
        });
      }
      {
        var ages = [];
        CH.forEach(function (cm, ci) {
          var en2 = D.details && D.details['episode:' + cm.id], a = en2 && en2.appears ? en2.appears.filter(function (q) { return q.k === 'char' && q.id === e.id; })[0] : null, t = ageText(a, function (sid) { return sceneTitleOf(cm.id, sid) || sid; });
          if (t) ages.push('chapter ' + (ci + 1) + ': ' + t);
        });
        if (ages.length) ex.push({ t: 'p', x: '<b>Age:</b> ' + esc(ages.join('; ')) });
      }
      entity('char', e.id, e.id, ex); }); }
    if (P.weapons && D.weapons.length) {
      B.push({ t: 'h2', x: 'Belongings' });
      D.weapons.forEach(function (w) {
        var ex = [], owners = [];
        if (w.note) ex.push({ t: 'meta', x: esc(w.note) });
        D.entities.forEach(function (e) {
          (e.arms || []).forEach(function (a) { if (a.w === w.id) owners.push(esc(e.id) + ' (' + spanTxt(a) + ')'); });
        });
        if (owners.length) ex.push({ t: 'p', x: '<b>Owners:</b> ' + owners.join(', ') });
        if (P.relations) {
          var wl = relLines(w.id);
          if (wl.length) ex.push({
            t: 'p', x: '<b>Linked on the relationships page:</b> ' + wl.map(function (l) { return esc(l.other + ' ' + (l.label || 'linked') ); }).join(', ')
          });
        } if ((w.aliases || []).length) ex.push({
          t: 'p', x: '<b>Also called:</b> ' + w.aliases.map(function (a) { return esc(a.name); }).join(', ')
        });
        entity('weapon', w.id, w.id, ex);
      });
    }
    if (P.relations && (D.relations || []).length) {
      B.push({ t: 'h2', x: 'Relationships' });
      D.relations.forEach(function (r) { B.push({ t: 'li', d: 0, x: esc(r.a + (r.dir === false ? ' — ' : ' → ') + (r.label || 'linked') + (r.dir === false ? ' — ' : ' → ') + r.b) }); });
    }
    if (P.places && D.places.length) {
      B.push({ t: 'h2', x: 'Locations' });
      D.places.forEach(function (p) {
        var ex = [];
        if ((p.aliases || []).length) ex.push({
          t: 'p', x: '<b>Also called:</b> ' + p.aliases.map(function (a) { return esc(a.name); }).join(', ')
        });
        entity('place', p.name, p.id, ex);
      });
    }
  }
  return B;
}
// File menu only: the story itself as one Markdown file, scenes in the order chosen (no scene titles, a scene break between scenes)
function compileManuscript(order) {
  if (anyUnloaded()) {
    var a_ = arguments;
    withWhole(function () { compileManuscript.apply(null, a_); });
    return;
  }
  if (!APP) return; var pt = planTab(); if (!pt || !NCH) { toast('There are no scenes to compile yet.'); return; }
  var chrono = order === 'chrono', B = [{ t: 'h1', x: chrono ? 'Manuscript (in the order things happen)' : 'Manuscript' }], flat = flatScenes(), n = 0, lastC = -1, first = true;
  if (chrono) flat.sort(byTime);
  var heading = function (ci) { B.push({ t: 'h2', x: chapTitle(ci, CH[ci]) }); };
  if (!chrono) {
    CH.forEach(function (m, ci) {
      var fs = flat.filter(function (f) { return f.ci === ci && String(f.sc.text || '').trim(); }); if (!fs.length) return; heading(ci);
      fs.forEach(function (f, i) { if (i) B.push({ t: 'p', x: '* * *' }); textBlocks(f.sc.text, [], 'md').forEach(function (b) { B.push(b); }); n++; });
    });
  } else {
    flat.forEach(function (f) {
      if (!String(f.sc.text || '').trim()) return; if (f.ci !== lastC) { heading(f.ci); lastC = f.ci; } else B.push({ t: 'p', x: '* * *' });
      textBlocks(f.sc.text, [], 'md').forEach(function (b) { B.push(b); }); n++;
    });
  }
  if (!n) { toast('The scenes have no text yet.'); return; }
  toApp({ type: 'exportText', name: fileBase() + '-manuscript-' + (chrono ? 'chronological' : 'reading') + '-' + stampName() + '.md', ext: 'md', text: renderBible(B, 'md', false) });
}
function renderBible(B, fmt, script) {
  var html = fmt === 'html', out = [], plain = function (x) { return html ? x : x.replace(/<\/?b>/g, '**').replace(/<\/?i>/g, '*').replace(/<arc>/g, '').replace(/<\/?(?:u|s|em|strong|small|br|sup|span)\b[^>]*>/g, ''); };   // only the page's own tags go: a writer's own <words> stay
  B.forEach(function (b) {
    var x = (b.x || '').replace('<arc>', '');
    if (html) {
      if (b.t === 'h1') out.push('<h1>' + b.x + '</h1>');
      else if (b.t === 'h2') out.push('<h2>' + b.x + '</h2>');
      else if (b.t === 'h3') out.push('<h3>' + b.x + '</h3>');
      else if (b.t === 'meta') out.push('<p class="meta">' + b.x + '</p>'); else if (b.t === 'p') out.push('<p>' + b.x + '</p>');
      else if (b.t === 'li') out.push('<p class="li d' + (b.d || 0) + '">• ' + x + '</p>');
      else if (b.t === 'dlg') out.push('<div class="dlg ' + (script ? 'scr' : '') + '"><span class="who">' + (script ? b.name.toUpperCase() : b.name + ':') + '</span> <span class="say">“' + b.say + '”</span></div>');
    } else {
      if (b.t === 'h1') out.push('# ' + b.x + '\n');
      else if (b.t === 'h2') out.push('\n## ' + b.x + '\n');
      else if (b.t === 'h3') out.push('\n### ' + b.x + '\n');
      else if (b.t === 'meta') out.push('*' + plain(b.x) + '*\n'); else if (b.t === 'p') out.push(plain(b.x) + '\n');
      else if (b.t === 'li') out.push('  '.repeat(b.d || 0) + '- ' + plain(x));
      else if (b.t === 'dlg') out.push(script ? '**' + b.name.toUpperCase() + '**  \n> “' + b.say + '”\n' : '**' + b.name + ':** “' + b.say + '”\n');
    }
  });
  if (!html) return out.join('\n');
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>' + (projectTitle() || 'Story').replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</title><style>body{font:16px/1.6 -apple-system,Helvetica,Arial,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;color:#1b1b1b}h1{font-size:30px}h2{margin-top:2.2em;border-bottom:1px solid #ccc;padding-bottom:4px}h3{margin-top:1.6em}.meta{color:#666;font-size:14px}.li{margin:2px 0}.li.d1{margin-left:24px}.dlg{margin:6px 0 6px 0;padding-left:150px;text-indent:-150px}.dlg .who{display:inline-block;width:140px;text-indent:0;font-weight:700}.dlg.scr{padding-left:70px;text-indent:0;margin:14px 0}.dlg.scr .who{display:block;width:auto;margin-left:100px;letter-spacing:.06em}.dlg.scr .say{display:block;margin-left:60px;margin-right:60px}.nref{color:#2a78d6}@media print{body{margin:0}h2{break-after:avoid}}</style></head><body>' + out.join('\n') + '</body></html>';
}
function fillBible() {
  var dlg = $('#dlgBible'), sh = dlgShell(dlg, 'Export the story'), body = sh.body;
  body.appendChild(h('p', { 'class': 'muted', text: 'Makes one file on your computer: nothing is sent anywhere. Open the .html file in a browser and print it to make a PDF.' }));
  var radio = function (name, val, label, cur, on) {
    var r = h('input', { type: 'radio', name: name, value: val });
    r.checked = cur === val;
    r.addEventListener('change', function () {
      on(val);
      fillBible();
    });
    return h('label', { style: 'display:block;margin:4px 0' }, [r, ' ' + label]);
  };
  body.appendChild(h('h4', { text: 'What' }));
  body.appendChild(radio('bmode', 'bible', 'Story bible: chapters, plot, who appears, side notes and the character, belonging and location pages', BIBLE.mode, function (v) { BIBLE.mode = v; }));
  body.appendChild(radio('bmode', 'script', 'Script only: just the scenes, with the dialogue set out as a script', BIBLE.mode, function (v) { BIBLE.mode = v; }));
  if (BIBLE.mode === 'bible') {
    body.appendChild(h('h4', { text: 'Include' }));
    [['outline', 'Arcs and sub-arcs outline'], ['premise', 'Chapter premises'], ['scenes', 'Plot scenes (with dialogue)'], ['appears', 'Who appears in each chapter'], ['links', 'Callbacks: setups and payoffs'], ['notes', 'Side notes and their comments'], ['chars', 'Characters'], ['weapons', 'Belongings'], ['relations', 'Relationships (who is linked to whom, and who has which belonging)'], ['places', 'Locations']].forEach(function (p) {
      var cb = h('input', { type: 'checkbox' });
      cb.checked = !!BIBLE.parts[p[0]];
      cb.addEventListener('change', function () { BIBLE.parts[p[0]] = cb.checked; });
      body.appendChild(h('label', { style: 'display:block;margin:3px 0' }, [cb, ' ' + p[1]]));
    });
  }
  body.appendChild(h('h4', { text: 'Chapters' }));
  var f = h('select', { 'aria-label': 'From chapter' }), t = h('select', { 'aria-label': 'To chapter' });
  D.moments.forEach(function (m, i) {
    var lab = chapTitle(i, m);
    f.appendChild(h('option', { value: String(i), text: lab }));
    t.appendChild(h('option', { value: String(i), text: lab }));
  });
  if (BIBLE.to < 0 || BIBLE.to >= NCH) BIBLE.to = Math.max(0, NCH - 1);
  if (BIBLE.from >= NCH) BIBLE.from = 0;
  f.value = String(BIBLE.from);
  t.value = String(BIBLE.to);
  f.addEventListener('change', function () { BIBLE.from = +f.value; }); t.addEventListener('change', function () { BIBLE.to = +t.value; });
  body.appendChild(h('div', { 'class': 'addrow' }, [f, h('span', { 'class': 'muted', text: 'to', style: 'align-self:center' }), t]));
  body.appendChild(h('h4', { text: 'Format' }));
  body.appendChild(radio('bfmt', 'md', 'Markdown (.md): plain text with simple formatting', BIBLE.fmt, function (v) { BIBLE.fmt = v; }));
  body.appendChild(radio('bfmt', 'html', 'Web page (.html): looks good, and prints to PDF', BIBLE.fmt, function (v) { BIBLE.fmt = v; }));
  var go = h('button', { 'class': 'btn', type: 'button', style: 'margin-top:14px', text: 'Export…' });
  go.addEventListener('click', function () {
    if (!NCH) { toast('Add a chapter first.'); return; }
    dlg.close();
    withWhole(function () { var B = buildBible(BIBLE), text = renderBible(B, BIBLE.fmt, BIBLE.mode === 'script');
      toApp({ type: 'exportText', name: fileBase() + '-' + (BIBLE.mode === 'script' ? 'script' : 'story-bible') + '-' + stampName() + '.' + BIBLE.fmt, ext: BIBLE.fmt, text: text }); });
  });
  body.appendChild(h('div', { 'class': 'row' }, [go, closeBtn(dlg)])); sh.restore();
}
var HELP_TAB = 'legend';
function aiGuideText() { var el = document.getElementById('aiGuide'); return el ? el.textContent.trim() + '\n' : ''; }
function copyText(t, done) {   // the clipboard, with a fallback for pages the clipboard API does not reach
  var ok = function () { done(true); }, fall = function () {
    var ta = h('textarea', { style: 'position:fixed;left:-9999px;top:0' });
    ta.value = t;
    document.body.appendChild(ta);
    ta.select();
    var r = false;
    try { r = document.execCommand('copy'); } catch (e) {} ta.remove();
    done(r);
  };
  try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(ok, fall); return; } } catch (e) {} fall();
}
function openHelp(tab) {   // Legend and help, and a guide for AI agents (how a story is stored, and how to import one word for word)
  if (typeof tab === 'string') HELP_TAB = tab;
  var d = $('#dlgHelp'), sh = dlgShell(d, 'Legend and help'), tabs = h('div', { 'class': 'helptabs', role: 'tablist' });
  [['legend', 'Legend and help'], ['ai', 'For AI agents']].forEach(function (t) {
    var b = h('button', { 'class': 'btn small' + (HELP_TAB === t[0] ? ' on' : ''), type: 'button', role: 'tab', 'aria-selected': String(HELP_TAB === t[0]), text: t[1] });
    b.addEventListener('click', function () { openHelp(t[0]); });
    tabs.appendChild(b);
  });
  sh.body.appendChild(tabs);
  if (HELP_TAB === 'ai' && !ADDONS['ai-agents']) sh.body.appendChild(h('p', { 'class': 'muted', text: 'AI agents cannot connect. Contact the app administrator to get it.' }));   // (the guide for AI agents is the AI agents add-on's place here)
  else if (HELP_TAB === 'ai') {
    var g = aiGuideText(), st = h('span', { 'class': 'muted small' });
    sh.body.appendChild(h('p', { 'class': 'muted', text: 'Give this guide to an AI assistant to import a story written somewhere else (a PDF, Word or Pages file, a Google Doc, plain text) with every word, line of dialogue and turn of phrase exactly as you wrote it, or to build the rest from a story you wrote here: characters, locations, who is where, relationships, storylines, arcs and callbacks. The assistant never changes your story: it asks you about anything unclear and leaves its work in the “agent-suggestions” folder beside your stories, in a folder for each story. File ▸ Import ▸ Import Agent Suggestions… in that story then shows each change for you to keep or leave. It is also a ready-made skill for Claude.' }));
    var cp = h('button', { 'class': 'btn small', type: 'button', id: 'aiCopy', text: 'Copy the guide' }), sv = h('button', { 'class': 'btn small', type: 'button', id: 'aiSave', text: 'Save as SKILL.md…' });
    cp.addEventListener('click', function () {
      copyText(g, function (ok) { st.textContent = ok ? 'Copied.' : 'Could not copy: select the text below instead.'; });
    });
    sv.addEventListener('click', function () { toApp({ type: 'exportText', name: 'SKILL.md', ext: 'md', text: g }); });
    sh.body.appendChild(h('div', { 'class': 'row', style: 'gap:8px;align-items:center;margin:4px 0 10px' }, [cp, sv, st]));
    sh.body.appendChild(h('pre', { 'class': 'aiguide', text: g }));
  } else { var box = h('div', { 'class': 'helpbox' }); sh.body.appendChild(box); buildCaption(box); }
  if (!d.open) d.showModal();
}
$('#capBtn').addEventListener('click', function () { openHelp(); });
function openBible() { if (!APP) return; fillBible(); showDlg('#dlgBible'); }
