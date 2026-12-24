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
  var sg = Object.keys(a.sages || {}).filter(function (sid) { return ageOf(a.sages[sid]) && (!sceneTitle || sceneTitle(sid)); }).map(function (sid) { return ageOf(a.sages[sid]).label + ' in “' + (sceneTitle ? sceneTitle(sid) : sid) + '”'; });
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
            var ag = g[0] === 'char' ? ageText(a, function (sid) { return sceneTitleOf(m.id, sid); }) : '';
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
