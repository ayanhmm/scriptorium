function openConflicts(issues, merged, finish, trio, opts) {   // what both of you changed. A text is merged like in IntelliJ / git: yours | result | theirs, line by line; take any line from either side, add both, or edit the result
  trio = trio || {}; opts = opts || {};
  var d = tempDialog('dlgConflicts', 'Merge changes');
  var sh = footShell(d, opts.title || 'Merge changes'), body = sh.body, box = sh.box;
  var names = []; issues.forEach(function (x) { if (x.by && names.indexOf(x.by) < 0) names.push(x.by); }); var who = names.join(', ') || 'Theirs';
  var lead = h('p', { 'class': 'muted revlead' }); body.appendChild(lead);
  var txt = function (v) { return isObj(v) && typeof v.t === 'string' ? v.t : typeof v === 'string' ? v : null; };
  var groups = opts.groups || [], byKey = {}, others = [];
  if (!opts.groups) issues.forEach(function (iss) {
    var pth = iss.path, bm = /^bodies\/([a-z]+)--(.+)\.json$/.exec(iss.piece), pi = pth.findIndex(function (s) { return /^#id:/.test(s); });
    var loc0 = pth.slice(0, pi), paras = (loc0[0] === 'text' && loc0.length === 2) || (loc0[0] === 'notes' && loc0.length === 3 && loc0[2] === 'text') || (loc0[0] === 'scenes' && loc0.length === 3);   // a text, a side note's text, a scene: lists of paragraphs (not a note's comments)
    if (!bm || pi < 0 || !trio[iss.piece] || !paras) { others.push(iss); return; }
    var gk = iss.piece + '|' + pth.slice(0, pi).join('|');
    if (!byKey[gk]) {
      byKey[gk] = { piece: iss.piece, key: PATHKEY[iss.piece] || bm[1] + ':' + decodeURIComponent(bm[2]), loc: pth.slice(0, pi), n: 0, by: iss.by || '' };
      groups.push(byKey[gk]);
    } byKey[gk].n++;
  });
  var allRows = [], unresolved = function () { return allRows.filter(function (r) { return r.kind === 'conflict' && !r.touched; }).length; };
  var updLead = function () {
    var u = unresolved();
    if (opts.compare) {
      var nd = allRows.filter(function (r) { return r.kind !== 'same'; }).length;
      lead.textContent = opts.lead + ' ' + (nd ? nd + ' line' + (nd === 1 ? ' differs' : 's differ') + '.' : 'The two are the same.');
      return;
    } if (opts.lead) {
      lead.textContent = opts.lead + ' ' + (u ? u + ' line' + (u === 1 ? '' : 's') + ' changed on both sides ' + (u === 1 ? 'needs' : 'need') + ' a look.' : 'Nothing else needs a look.');
      return;
    } lead.textContent = who + ' saved changes to the same ' + (groups.length === 1 ? 'text' : 'texts') + ' while you were working. Lines only one of you changed are already in the result. ' + (u ? u + ' line' + (u === 1 ? '' : 's') + ' changed by both of you ' + (u === 1 ? 'needs' : 'need') + ' a look (yours is in the result until you choose).' : 'Every clash has been looked at.');
  };
  groups.forEach(function (g) {
    var t3 = trio[g.piece], lb = getAt(t3.base, g.loc) || [], lm = getAt(t3.ours, g.loc) || [], lt = getAt(t3.theirs, g.loc) || [], lr = getAt(merged[g.piece], g.loc) || [];
    var B = Object.create(null), M = Object.create(null), T = Object.create(null);   // (keyed by paragraph ids from other people's files: review 2026-12-09 mac/web #8)
    lb.forEach(function (p) { B[p.id] = p.t; });
    lm.forEach(function (p) { M[p.id] = p.t; });
    lt.forEach(function (p) { T[p.id] = p.t; });
    var order = lr.map(function (p) { return p.id; }), seen = Object.create(null); order.forEach(function (id) { seen[id] = 1; });
    // lines someone removed stay in view, where they were
    [lm, lt, lb].forEach(function (l) {
      l.forEach(function (p, i) {
        if (seen[p.id]) return;
        var at = 0;
        for (var j = i - 1; j >= 0; j--) {
          var k = order.indexOf(l[j].id);
          if (k >= 0) {
            at = k + 1;
            break;
          }
        } order.splice(at, 0, p.id);
        seen[p.id] = 1;
      });
    });
    var rows = order.map(function (id) {
      var b = B[id], m = M[id], t = T[id], kind, r;
      // comparing: every difference can be taken from either side; nothing has to be decided
      if (opts.compare) {
        kind = m === t ? 'same' : 'conflict';
        r = m === undefined ? [] : [m];
        return { id: id, b: t, m: m, t: t, kind: kind, r: r, touched: true };
      }
      if (m === t) {
        kind = m === b ? 'same' : 'both';
        r = m === undefined ? [] : [m];
      } else if (m === b) {
        kind = 'theirs';
        r = t === undefined ? [] : [t];
      } else if (t === b) {
        kind = 'mine';
        r = m === undefined ? [] : [m];
      } else {
        kind = 'conflict';
        r = m === undefined ? [] : [m];
      }
      return { id: id, b: b, m: m, t: t, kind: kind, r: r, touched: false };
    });
    g.rows = rows; allRows = allRows.concat(rows);
    var card = h('div', { 'class': 'revtext mcard' });
    card.appendChild(h('div', { 'class': 'revhead' }, [h('span', { 'class': 'revwhere', text: g.where || textWhere(g.key, g.loc) }), h('span', {}, [
      (function () {
        var b = h('button', { 'class': 'btn small', type: 'button', text: opts.mineAll || (opts.mine ? 'All ' + opts.mine.toLowerCase() : 'All yours') });
        b.addEventListener('click', function () {
          rows.forEach(function (r) {
            r.r = r.m === undefined ? [] : [r.m];
            r.touched = true;
          });
          draw();
        });
        return b;
      })(), ' ',
      (function () {
        var b = h('button', { 'class': 'btn small', type: 'button', text: opts.theirsAll || 'All theirs' });
        b.addEventListener('click', function () {
          rows.forEach(function (r) {
            r.r = r.t === undefined ? [] : [r.t];
            r.touched = true;
          });
          draw();
        });
        return b;
      })()])]));
    var grid = h('div', { 'class': 'm3' }); card.appendChild(grid); body.appendChild(card);
    var open = {};
    var draw = function () {
      grid.replaceChildren(h('div', { 'class': 'm3h' }, [h('span', { text: opts.mine || 'Yours' }), h('span', { text: 'Result' }), h('span', { text: g.by || who })]));
      var near = {}; rows.forEach(function (r, i) { if (r.kind !== 'same') for (var k = i - 2; k <= i + 2; k++) near[k] = 1; });
      var i = 0;
      while (i < rows.length) {
        if (!near[i] && !open[i]) {
          var s0 = i;
          while (i < rows.length && !near[i]) i++;
          (function (a, z) {
            var f = h('button', { type: 'button', 'class': 'm3fold', text: '… ' + (z - a) + ' unchanged line' + (z - a === 1 ? '' : 's') + ' (show)' });
            f.addEventListener('click', function () {
              for (var k = a; k < z; k++) open[k] = 1;
              draw();
            });
            grid.appendChild(f);
          })(s0, i);
          continue;
        }
        grid.appendChild(rowEl(rows[i])); i++;
      }
      updLead();
    };
    var cell = function (v, cls, ops) {
      var c = h('div', { 'class': 'm3c ' + cls });
      if (v === undefined) c.appendChild(h('span', { 'class': 'muted m3none', text: '—' }));
      else c.appendChild(ops ? diffEl(ops, cls.indexOf('side-m') === 0 ? '+' : '-', cls.indexOf('side-m') === 0 ? 'm' : 't') : h('span', { 'class': 'pdiff', text: stripLinks(v) || ' ' }));
      return c;
    };
    var rowEl = function (r) {
      var el = h('div', { 'class': 'm3r k-' + r.kind + (r.kind === 'conflict' && !r.touched ? ' open' : '') });
      var mOps = r.kind === 'conflict' && r.m !== undefined && r.t !== undefined ? wordDiff(r.t, r.m) : null;
      var cm = cell(r.m, 'side-m' + (r.m !== r.b || (opts.compare && r.m !== r.t) ? ' chg' : ''), mOps), ct = cell(r.t, 'side-t' + (r.t !== r.b || (opts.compare && r.m !== r.t) ? ' chg' : ''), mOps);
      var act = function (side, v) {
        var w = h('div', { 'class': 'm3act' }); if (r.kind === 'same') return w;
        var take = h('button', { type: 'button', 'class': 'm3btn', 'data-c': side === 'm' ? 'mine' : 'theirs', title: v === undefined ? 'Use this side: the line is left out' : 'Use this line', text: side === 'm' ? '»' : '«' });
        take.addEventListener('click', function () { r.r = v === undefined ? [] : [v]; r.touched = true; draw(); }); w.appendChild(take);
        if (v !== undefined) {
          var add = h('button', { type: 'button', 'class': 'm3btn', 'data-c': side === 'm' ? 'add-mine' : 'add-theirs', title: 'Add this line to the result too', text: '+' });
          add.addEventListener('click', function () {
            r.r = r.r.concat([v]);
            r.touched = true;
            draw();
          });
          w.appendChild(add);
        }
        return w;
      };
      var res = h('div', { 'class': 'm3c res', contenteditable: 'plaintext-only', spellcheck: 'false', 'data-ph': r.r.length ? '(blank line)' : '(line left out)' });
      // read as text; the formatting marks and links show only while editing, so they are kept
      var shown = function () {
        res.textContent = r.r.map(function (x) { return stripLinks(x); }).join('\n');
      };
      shown(); res.title = 'Click to edit. While you edit, the line shows its formatting marks and links: keep them as they are.';
      res.addEventListener('focus', function () { res.textContent = r.r.join('\n'); res.classList.add('raw'); });
      res.addEventListener('blur', function () { res.classList.remove('raw'); shown(); });
      res.addEventListener('input', function () {
        var v = res.innerText.replace(/\n$/, '');
        r.r = v === '' ? [] : v.split('\n');
        res.setAttribute('data-ph', '(line left out)');
        r.touched = true;
        el.classList.remove('open');
        updLead();
      });
      cm.appendChild(act('m', r.m)); ct.insertBefore(act('t', r.t), ct.firstChild);
      el.appendChild(cm); el.appendChild(res); el.appendChild(ct);
      if (r.kind === 'conflict' && r.m !== undefined && r.t !== undefined) {   // shortcuts for the usual answers
        var q = h('div', { 'class': 'm3quick' });
        [['both', 'Both'], ['both2', 'Both, theirs first']].forEach(function (o) {
          var b = h('button', { type: 'button', 'class': 'btn small', 'data-c': o[0], text: o[1] });
          b.addEventListener('click', function () {
            r.r = o[0] === 'both' ? [r.m, r.t] : [r.t, r.m];
            r.touched = true;
            draw();
          });
          q.appendChild(b);
        });
        el.appendChild(q);
      }
      return el;
    };
    draw();
  });
  others.forEach(function (iss, i) {   // anything that is not a line of text: a plain choice
    var where = pieceLabel(iss.piece) + (iss.path.length ? ' › ' + iss.path.map(function (s) { return s.replace(/^#(id|k|v):/, ''); }).join(' › ') : '');
    var row = h('fieldset', { 'class': 'conf revtext' }); row.appendChild(h('legend', { text: where }));
    [['mine', 'Yours: ' + issueText(iss.mine)], ['theirs', (iss.by || 'Theirs') + ': ' + issueText(iss.theirs)]].forEach(function (o) {
      var r = h('input', { type: 'radio', name: 'cfo' + i, value: o[0] });
      if (o[0] === iss.choice) r.checked = true;
      r.addEventListener('change', function () { iss.choice = o[0]; });
      row.appendChild(h('label', { style: 'display:block;margin:3px 0' }, [r, document.createTextNode(' ' + o[1])]));
    });
    body.appendChild(row);
  });
  updLead();
  if (opts.against) {   // what the left side is compared with: a choice that opens the window again
    var sel = h('select', { id: 'cmpAgainst', 'aria-label': opts.against.label });
    opts.against.options.forEach(function (o) {
      var op = h('option', { value: o[0], text: o[1] });
      if (o[0] === opts.against.value) op.selected = true;
      sel.appendChild(op);
    });
    sel.addEventListener('change', function () { dropDlg(d); opts.against.onChange(sel.value); });
    body.insertBefore(h('label', { 'class': 'cmpwith' }, [document.createTextNode(opts.against.label + ' '), sel]), lead.nextSibling);
  }
  if (opts.compare && !groups.length) body.appendChild(h('p', { 'class': 'muted', text: 'No text differs.' }));
  var done = h('button', { 'class': 'btn primary dirty', type: 'button', id: 'confDone', text: opts.done || 'Keep the result and save' });
  var close = function () {
    others.forEach(function (iss) {
      if (iss.choice !== 'theirs') return;
      if (!iss.path.length) merged[iss.piece] = iss.theirs === null ? null : iss.theirs;
      else if (merged[iss.piece]) setAt(merged[iss.piece], iss.path, iss.theirs);
    });
    groups.forEach(function (g) {
      var m = merged[g.piece]; if (!m) return; var used = {}, out = [];
      g.rows.forEach(function (r) {
        r.r.forEach(function (t, k) {
          var id = k === 0 && !used[r.id] ? r.id : hashId(t), c = 1;
          while (used[id]) id = hashId(t + '#' + (c++));
          used[id] = 1;
          out.push({ id: id, t: t });
        });
      });
      var parent = m;
      for (var q = 0; q < g.loc.length - 1 && parent; q++) {
        if (!isObj(parent[g.loc[q]])) parent[g.loc[q]] = {};
        parent = parent[g.loc[q]];
      } if (parent) parent[g.loc[g.loc.length - 1]] = out;
    });
    dropDlg(d); finish([]);
  };
  var cancel = function () { dropDlg(d); if (typeof opts.cancel === 'function') opts.cancel(); };
  done.addEventListener('click', close); d.addEventListener('cancel', function (ev) { ev.preventDefault(); if (opts.cancel) cancel(); else close(); });
  var foot = [h('span', { style: 'flex:1;align-self:center' }, [helpButton('» or « puts that side’s line in the result; + adds it as well. Click a result line to edit it.', { label: 'How to merge' })])];
  if (opts.cancel) {
    var cb = h('button', { 'class': 'btn', type: 'button', id: 'confCancel', text: 'Close without changes' });
    cb.addEventListener('click', cancel);
    foot.push(cb);
  }
  foot.push(done); box.appendChild(h('div', { 'class': 'dlg-f' }, foot));
  document.body.appendChild(d); d.showModal();
}
