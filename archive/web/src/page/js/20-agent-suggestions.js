/* ---------- File ▸ Import ▸ Import Agent Suggestions…: what an AI agent suggests for a story is kept in agent-suggestions/<story folder>/<set>/ beside the stories, never in the story itself; each story sees only its own sets.
   Every difference from the story now is listed, git-like, to keep or leave; texts can be taken line by line. Nothing changes until Apply, and then only as an unsaved change. ---------- */
var SUG_SKIP = { 'meta.id': 1, 'meta.nextId': 1, 'meta.saved': 1, 'meta.rev': 1, 'meta.source': 1, 'meta.layout': 1, 'tabsRev': 1, 'placesRev': 1, 'version': 1 };
function sugAgentStory(files) {   // the agent's files -> a whole story (it may have written one whole file, or the story's own small files)
  var dj = JSON.parse(files['data.json']);
  if (!(dj && dj.meta && dj.meta.layout === 4)) return dj;
  var pcs = {}; Object.keys(files).forEach(function (p) { if (p === 'about.json') return; pcs[p] = stripMeta(JSON.parse(files[p])); });
  PARA_FREEZE = true; try { return fromPieces(pcs); } finally { PARA_FREEZE = false; }
}
function sugUnits(now, sug) {   // every difference between the story now and the agent's, as small units to keep or leave
  var out = [], J = JSON.stringify, isList = function (l) {
    return Array.isArray(l) && l.length && l.every(function (x) { return isObj(x) && (typeof x.id === 'string' || x.e !== undefined || x.w !== undefined); });
  };
  var walk = function (p, x, y, path) {
    if (J(x) === J(y) || SUG_SKIP[path.join('.')]) return;
    if (isObj(x) && isObj(y)) {
      var ks = {};
      Object.keys(x).concat(Object.keys(y)).forEach(function (k) { ks[k] = 1; });
      Object.keys(ks).forEach(function (k) { walk(p, x[k], y[k], path.concat([k])); });
      return;
    }
    if ((isList(x) || isList(y)) && Array.isArray(x || []) && Array.isArray(y || [])) {
      var ma = {}, mb = {}; (x || []).forEach(function (q) { ma[itemId(q)] = q; }); (y || []).forEach(function (q) { mb[itemId(q)] = q; });
      (y || []).forEach(function (q) {
        var id = itemId(q);
        if (!(id in ma)) out.push({ p: p, path: path.concat(['#' + id]), a: undefined, b: q, op: 'add', list: y });
        else if (J(ma[id]) !== J(q)) out.push({ p: p, path: path.concat(['#' + id]), a: ma[id], b: q, op: 'change' });
      });
      (x || []).forEach(function (q) {
        var id = itemId(q);
        if (!(id in mb)) out.push({ p: p, path: path.concat(['#' + id]), a: q, b: undefined, op: 'remove' });
      });
      var common = (y || []).map(itemId).filter(function (id) { return id in ma; }), mine = (x || []).map(itemId).filter(function (id) { return id in mb; });
      if (J(common) !== J(mine)) out.push({ p: p, path: path, a: x, b: y, op: 'order' });
      return;
    }
    out.push({ p: p, path: path, a: x, b: y, op: x === undefined ? 'add' : y === undefined ? 'remove' : 'change' });
  };
  var paths = {}; Object.keys(now).concat(Object.keys(sug)).forEach(function (p) { paths[p] = 1; });
  Object.keys(paths).sort().forEach(function (p) {
    var a = now[p], b = sug[p];
    if (p.indexOf('snaps/') === 0 && b === undefined) return;   // the agent does not keep snapshots: theirs missing is not a removal
    if (p.indexOf('bodies/') === 0) {
      var ba = a ? bodyUp(a) : null, bb = b ? alignBody(b, ba) : null, seen = {};
      bodyTexts(bb).concat(bodyTexts(ba)).forEach(function (t) {
        var k = t.loc.join('|'); if (seen[k]) return; seen[k] = 1;
        var A = getAt(ba, t.loc) || [], B = getAt(bb, t.loc) || []; if (paraStr(A) === paraStr(B)) return;
        out.push({ p: p, path: t.loc, a: A, b: B, op: 'text', key: (bb || ba).key });
      });
      return;
    }
    if (p.indexOf('entries/') === 0 && (!a || !b)) { out.push({ p: p, path: [], a: a, b: b, op: a ? 'remove' : 'add' }); return; }
    walk(p, a || {}, b || {}, []);
  });
  out.forEach(function (u) {   // what is kept unless you say otherwise: additions and changes; never a removal, a new order, or a change to words already written
    u.keep = u.op === 'add' || u.op === 'change';
    if (u.op === 'text') { u.rewrites = !!paraStr(u.a).trim(); u.keep = !u.rewrites; }
    if (u.p === 'data.json' && u.path[0] === 'tabs') u.keep = false;
  });
  return out;
}
function sugArea(u) {
  if (u.op === 'text') return 'Texts';
  var fixed = { 'index/cast.json': 'Characters and groups', 'index/chapters.json': 'Chapters and arcs', 'index/places.json': 'Locations', 'index/belongings.json': 'Belongings', 'index/storylines.json': 'Storylines', 'index/links.json': 'Callbacks and relationships', 'data.json': 'Story settings' };
  if (fixed[u.p]) return fixed[u.p];
  if (u.p.indexOf('chart/') === 0) return 'Positions on the chart';
  if (u.p.indexOf('entries/') === 0) return 'Details of chapters, characters, belongings and locations';
  return 'Other';
}
function sugDescribe(u, look) {   // one unit in words
  var it = u.b !== undefined ? u.b : u.a, last = u.path[u.path.length - 1] || '', field = u.path.filter(function (s) { return s.charAt(0) !== '#'; }).join(' › ');
  var verb = { add: 'Add', change: 'Change', remove: 'Remove', order: 'Reorder', text: '' }[u.op];
  if (u.op === 'text') return textWhere(u.key, u.path);
  if (u.path.length === 0 && u.p.indexOf('entries/') === 0) return verb + ' the details of ' + pieceLabel(u.p);
  if (u.op === 'order') return 'Put ' + (field || 'the list') + ' in the agent’s order';
  var nm = function (x) {
    if (!isObj(x)) return issueText(x);
    if (x.e !== undefined && x.m !== undefined) return x.e + ' at ' + (x.p === '' ? 'gone / not in the story' : look.place(x.p)) + ', from ' + look.ch(x.m) + (x.s ? ' (one scene)' : '');
    if (x.w !== undefined && x.m !== undefined) return x.w + (x.h !== undefined ? ' held by ' + x.h : ' at ' + (x.p === '' ? 'gone' : look.place(x.p))) + ', from ' + look.ch(x.m);
    if (x.a !== undefined && x.b !== undefined && typeof x.a === 'string') return x.a + ' → ' + x.b + (x.label ? ': ' + x.label : '');
    if (isObj(x.a) && isObj(x.b)) return look.ch(x.a.m) + ' → ' + look.ch(x.b.m) + (x.note ? ': ' + x.note : '');
    if (Array.isArray(x.members)) return 'the filter “' + (x.name || x.id) + '” (' + x.members.join(', ') + ')';
    if (x.from !== undefined && x.to !== undefined) return (x.name || 'an arc') + ' (' + look.ch(x.from) + ' to ' + look.ch(x.to) + ')';
    var n = x.name || x.title || x.label || x.id || ''; return n + (x.role ? ' (' + x.role + ')' : '') + (x.k && x.id && !x.name ? ' (' + x.k + ')' : '');
  };
  var FIELD = { p: 'location', place: 'location', e: 'character', w: 'belonging', h: 'holder', m: 'chapter', s: 'scene', plotlines: 'storylines', t: 'story time', title: 'title', status: 'status', role: 'role', group: 'group', label: 'label', note: 'note', name: 'name', color: 'colour', desc: 'description', aliases: 'other names', arms: 'belongings carried', appears: 'appearances', from: 'first chapter', to: 'last chapter', members: 'members', icon: 'icon', images: 'pictures', notes: 'side notes', mini: 'small picture' };
  var fieldName = function (k) { return FIELD[k] || k; };
  if (u.op === 'change' && isObj(u.a) && isObj(u.b) && u.a.e !== undefined && u.a.m !== undefined && u.a.p !== u.b.p) return 'Move ' + u.a.e + ' from ' + (u.a.p === '' ? 'gone' : look.place(u.a.p)) + ' to ' + (u.b.p === '' ? 'gone / not in the story' : look.place(u.b.p)) + ', from ' + look.ch(u.a.m) + (u.a.s ? ' (one scene)' : '');
  if (u.op === 'change' && isObj(u.a) && isObj(u.b) && u.a.w !== undefined && u.a.m !== undefined) return 'Move ' + u.a.w + ' to ' + nm(u.b).replace(/^[^ ]+ /, '').replace(u.a.w + ' ', '');
  var inScene = u.path.length >= 3 && u.path[0] === 'scenes' && last.charAt(0) === '#';
  if (inScene) return verb + ' scene “' + ((it && it.title) || last.slice(4)) + '”' + (u.op === 'change' ? ': ' + Object.keys(Object.assign({}, u.a, u.b)).filter(function (k) { return JSON.stringify(u.a[k]) !== JSON.stringify(u.b[k]); }).map(fieldName).join(', ') : '');
  var where = field && !/^(entities|places|weapons|moments|groups|plotlines|keys|wkeys|relations|links|arcs|subarcs|filters)$/.test(field) ? field.split(' › ').map(fieldName).join(' › ') + ': ' : '';
  if (last.charAt(0) === '#') return verb + ' ' + where + nm(it) + (u.op === 'change' ? '  (changes its ' + Object.keys(Object.assign({}, u.a, u.b)).filter(function (k) { return JSON.stringify(u.a[k]) !== JSON.stringify(u.b[k]); }).map(fieldName).join(', ') + ')' : '');
  return verb + ' ' + (field || 'value') + ': ' + (u.op === 'change' ? issueText(u.a) + ' → ' + issueText(u.b) : issueText(it));
}
function sugApply(now, units) {   // the story now with the kept units: { pcs } or { error }
  var res = JSON.parse(JSON.stringify(now));
  units.forEach(function (u) {
    if (!u.keep) return;
    if (u.op === 'text') {
      var body = res[u.p] || (res[u.p] = { key: u.key, text: {}, notes: {}, scenes: {} }), cur = body;
      for (var i = 0; i < u.path.length - 1; i++) { if (!isObj(cur[u.path[i]])) cur[u.path[i]] = {}; cur = cur[u.path[i]]; }
      cur[u.path[u.path.length - 1]] = JSON.parse(JSON.stringify(u.custom || u.b)); return;
    }
    if (!u.path.length) { if (u.b === undefined || u.b === null) delete res[u.p]; else res[u.p] = JSON.parse(JSON.stringify(u.b)); return; }
    var obj = res[u.p] || (res[u.p] = {}), par = obj;
    for (var j = 0; j < u.path.length - 1 && par; j++) {
      var s = u.path[j];
      if (s.charAt(0) === '#') par = Array.isArray(par) ? par.filter(function (y) { return '#' + itemId(y) === s; })[0] : undefined;
      else {
        if (par[s] === undefined) par[s] = u.path[j + 1].charAt(0) === '#' ? [] : {};
        par = par[s];
      }
    }
    if (!par) return;
    var last = u.path[u.path.length - 1], val = u.b === undefined ? undefined : JSON.parse(JSON.stringify(u.b));
    if (u.op === 'order') {
      var have = {};
      (par[last] || []).forEach(function (q) { have[itemId(q)] = q; });
      var l2 = [];
      (u.b || []).forEach(function (q) {
        var id = itemId(q);
        if (have[id]) {
          l2.push(have[id]);
          delete have[id];
        }
      });
      Object.keys(have).forEach(function (id) { l2.push(have[id]); });
      par[last] = l2;
      return;
    }
    if (last.charAt(0) !== '#') { if (val === undefined) delete par[last]; else par[last] = val; return; }
    if (!Array.isArray(par)) return;
    var at = par.findIndex(function (y) { return '#' + itemId(y) === last; });
    if (val === undefined) { if (at >= 0) par.splice(at, 1); return; }
    if (at >= 0) { par[at] = val; return; }
    var ins = 0, src = u.list || [], si = src.findIndex(function (y) { return '#' + itemId(y) === last; });   // a new item goes after the one before it in the agent's list
    for (var k = si - 1; k >= 0; k--) {
      var pid = '#' + itemId(src[k]), pk = par.findIndex(function (y) { return '#' + itemId(y) === pid; });
      if (pk >= 0) {
        ins = pk + 1;
        break;
      }
    }
    par.splice(ins, 0, val);
  });
  var doc; PARA_FREEZE = true; try { doc = fromPieces(JSON.parse(JSON.stringify(res))); } finally { PARA_FREEZE = false; }
  var ok = {};
  (doc.entities || []).forEach(function (e) { ok['e' + e.id] = 1; });
  (doc.weapons || []).forEach(function (w) { ok['w' + w.id] = 1; });
  (doc.places || []).forEach(function (p) { ok['p' + p.id] = 1; });
  (doc.moments || []).forEach(function (m) { ok['m' + m.id] = 1; });
  doc.keys = (doc.keys || []).filter(function (k) { return ok['e' + k.e] && ok['m' + k.m] && (k.p === '' || ok['p' + k.p]); });   // a position whose character, chapter or location was left out goes too
  doc.wkeys = (doc.wkeys || []).filter(function (k) { return ok['w' + k.w] && ok['m' + k.m] && (k.h !== undefined ? ok['e' + k.h] : (k.p === '' || ok['p' + k.p])); });
  try { validateData(doc); } catch (e) { return { error: e.message }; }
  return { doc: doc };
}
function openSuggestions() {
  if (!APP) return;
  hostCall({ op: 'suggestions' }).then(function (r) {
    var sets = (r && r.ok && r.sets) || [];
    var d = tempDialog('dlgSug', 'Agent suggestions');
    var sh = dlgShell(d, 'Import agent suggestions'), body = sh.body;
    if (!r || !r.ok) body.appendChild(h('p', { text: 'The suggestions could not be read: ' + ((r && r.error) || 'no answer') + '.' }));
    else if (!sets.length) {
      body.appendChild(h('p', { text: 'There are no agent suggestions for this story yet.' }));
      body.appendChild(h('p', { 'class': 'muted', text: 'An AI agent following the guide (Legend and help ▸ For AI agents) never changes your story: it puts what it suggests for this story in “agent-suggestions/' + (r.folder || 'this story’s folder name') + '/” in your stories folder, one folder per set. Suggestions for other stories are kept apart and never shown here. Come back here to see each change and choose what to keep.' }));
    } else {
      body.appendChild(h('p', { 'class': 'muted', text: 'Suggestions for this story (from agent-suggestions/' + (r.folder || '') + '/). Choose a set to look through. Nothing changes until you choose what to keep and press Apply.' }));
      sets.slice().sort(function (a, b) { return b.at - a.at; }).forEach(function (s) {
        var b = h('button', { 'class': 'sugset', type: 'button' }, [h('strong', { text: s.title || s.name }), h('span', { 'class': 'muted', text: '  ' + s.name + ' · ' + fmtWhen(new Date(s.at - new Date().getTimezoneOffset() * 60000).toISOString()) }), s.about ? h('span', { 'class': 'sugabout', text: s.about }) : null].filter(Boolean));
        b.addEventListener('click', function () { dropDlg(d); openSuggestionSet(s); });
        body.appendChild(b);
      });
    }
    document.body.appendChild(d); d.addEventListener('close', function () { d.remove(); }); d.showModal();
  });
}
function openSuggestionSet(set) {
  toast('Reading the suggestions…');
  Promise.all([loadAll(), hostCall({ op: 'suggestion', name: set.name })]).then(function (rr) {
    var r = rr[1]; if (!r || !r.ok) { toast('The suggestions could not be read: ' + ((r && r.error) || 'no answer') + '.'); return; }
    // every text must be read to compare them: one that is not would look empty, and the agent's version would win
    if (anyUnloaded()) { toast('Part of the story could not be read, so the suggestions cannot be compared with it: ' + (unreadWhy() || 'a text did not arrive') + '. If a file is damaged, repair or remove it in the story’s folder, then try again.'); return; }
    var agent, now, sug, clean;
    var ac = [];
    try { agent = validateData(sugAgentStory(r.files), ac); } catch (e) { toast('The agent’s file is not a story Scriptorium can read: ' + e.message); return; }
    if (ac.length) { toast('The agent’s suggestions hold more than Scriptorium keeps: ' + ac[0] + '. Nothing was compared, so nothing in them is cut.'); return; }
    try { clean = validateData(D); } catch (e) { return; }
    now = toPieces(clean, false); sug = toPieces(agent, false);
    var units = sugUnits(now, sug), openedD = D, openedSeq = editSeq;   // the story the choices were worked out against (review 2026-12-09 mac/web #5)
    var look = {
      place: function (id) {
        var p = (agent.places || []).concat(clean.places || []).filter(function (x) { return x.id === id; })[0];
        return p ? p.name : id;
      }, ch: function (id) {
        var i = (agent.moments || []).findIndex(function (m) { return m.id === id; });
        return i >= 0 ? 'chapter ' + (i + 1) + ' “' + (agent.moments[i].title || '') + '”' : id || 'a chapter not chosen';
      }
    };
    var d = tempDialog('dlgSugSet', 'Agent suggestions');
    var sh = footShell(d, 'Suggestions: ' + (set.title || set.name)), body = sh.body, box = sh.box;
    var count = h('span', { 'class': 'muted small', style: 'flex:1;align-self:center' }), apply = h('button', { 'class': 'btn primary', type: 'button', id: 'sugApply', text: 'Apply' });
    var upd = function () {
      var n = units.filter(function (u) { return u.keep; }).length;
      count.textContent = n + ' of ' + units.length + ' kept';
      apply.textContent = n ? 'Apply ' + n : 'Apply';
      apply.disabled = !n;
    };
    body.appendChild(h('p', { 'class': 'muted revlead', text: (set.about ? set.about + ' ' : '') + (units.length ? units.length + ' suggested change' + (units.length === 1 ? '' : 's') + '. Tick what to keep. Removals, new orders and changes to words you already wrote are not ticked: look at those first. Nothing changes in your story until you press Apply, and then only as an unsaved change (⌘Z undoes it).' : 'Nothing here differs from your story.') }));
    var qs = [];
    try {
      qs = (JSON.parse(r.files['about.json'] || '{}').questions || []).filter(function (x) { return typeof x === 'string' && x.trim(); }).slice(0, 40);
    } catch (e) {}
    if (qs.length) body.appendChild(h('div', { 'class': 'sugq' }, [h('strong', { text: 'The agent asks you' }), h('ul', {}, qs.map(function (x) { return h('li', { text: x.slice(0, 600) }); })), h('span', { 'class': 'muted small', text: 'Answer these in your chat with the agent; it leaves those parts out until you do.' })]));
    var bulk = h('div', { 'class': 'row', style: 'gap:8px;margin:0 0 10px' });
    [['Keep all', true], ['Keep none', false]].forEach(function (o) {
      var b = h('button', { 'class': 'btn small', type: 'button', text: o[0] });
      b.addEventListener('click', function () {
        units.forEach(function (u) { u.keep = o[1]; });
        paint();
      });
      bulk.appendChild(b);
    });
    if (units.length) body.appendChild(bulk);
    var list = h('div'); body.appendChild(list);
    var refocus = function (sel) { var el = list.querySelector(sel); if (el) el.focus(); };
    var paint = function () {
      list.replaceChildren(); var areas = [];
      units.forEach(function (u) { var a = sugArea(u); if (areas.indexOf(a) < 0) areas.push(a); });
      var ORDER = ['Characters and groups', 'Locations', 'Belongings', 'Chapters and arcs', 'Storylines', 'Positions on the chart', 'Callbacks and relationships', 'Details of chapters, characters, belongings and locations', 'Texts', 'Story settings', 'Other'];
      areas.sort(function (x, y) { return ORDER.indexOf(x) - ORDER.indexOf(y); });
      areas.forEach(function (a) {
        var us = units.filter(function (u) { return sugArea(u) === a; }), all = h('input', { type: 'checkbox', 'aria-label': 'Keep every change in ' + a, 'data-area': a });
        all.checked = us.every(function (u) { return u.keep; }); all.indeterminate = !all.checked && us.some(function (u) { return u.keep; });
        all.addEventListener('change', function () { us.forEach(function (u) { u.keep = all.checked; }); paint(); refocus('[data-area="' + CSS.escape(a) + '"]'); });
        list.appendChild(h('h4', { 'class': 'sughead' }, [all, document.createTextNode(' ' + a + ' · ' + us.length)]));
        var ul = h('div', { 'class': 'revlist sugl' });
        us.forEach(function (u) {
          var cb = h('input', { type: 'checkbox', 'data-u': String(units.indexOf(u)) });   // named by the row's own words (its label), not "Keep this change" for every row (review 2026-12-09 mac/web #21)
          cb.checked = !!u.keep;
          cb.addEventListener('change', function () {
            u.keep = cb.checked;
            paint(); refocus('[data-u="' + units.indexOf(u) + '"]');   // the list is drawn again: the keyboard stays on this row
          });
          var row = h('div', { 'class': 'sugrow op-' + u.op }, [h('label', { 'class': 'sugl1' }, [cb, h('span', { text: sugDescribe(u, look) })])]);
          if (u.op === 'text') {
            if (u.rewrites) row.appendChild(h('div', { 'class': 'sugwarn', text: '⚠ The agent changed words you already wrote here. Keep only what you agree with.' }));
            if (u.custom) row.appendChild(h('div', { 'class': 'muted small', text: 'Your choice of lines is kept.' }));
            row.appendChild(paraDiffEl(u.a, u.custom || u.b));
            var cl = h('button', { 'class': 'btn small', type: 'button', text: 'Choose lines…' });
            cl.addEventListener('click', function () {
              var ours = { key: u.key, text: {}, notes: {}, scenes: {} }, theirs = { key: u.key, text: {}, notes: {}, scenes: {} };
              setLoc(ours, u.path, u.a); setLoc(theirs, u.path, u.b);
              openCompareBodies(u.p, u.key, ours, theirs, { title: 'Choose lines', mine: 'Your story', theirName: 'Agent', only: u.path, where: textWhere(u.key, u.path), done: 'Use these lines',
                lead: 'Left: your story now. Right: the agent’s suggestion. Take the lines you want with «; “Use these lines” keeps your choice for this text when you press Apply.',
                apply: function (resB) { u.custom = getAt(resB, u.path); u.keep = true; paint(); } });
            });
            row.appendChild(h('div', { style: 'margin-top:4px' }, [cl]));
          } else if (u.op === 'change' && u.path.length && u.path[u.path.length - 1].charAt(0) !== '#' && typeof u.a === 'string' && typeof u.b === 'string' && (u.a.length > 60 || u.b.length > 60)) row.appendChild(h('div', { 'class': 'pdlist' }, [diffEl(wordDiff(u.a, u.b), 'both')]));
          ul.appendChild(row);
        });
        list.appendChild(ul);
      });
      upd();
    };
    var setLoc = function (o, loc, v) {
      var cur = o;
      for (var i = 0; i < loc.length - 1; i++) {
        if (!isObj(cur[loc[i]])) cur[loc[i]] = {};
        cur = cur[loc[i]];
      } cur[loc[loc.length - 1]] = JSON.parse(JSON.stringify(v || []));
    };
    paint();
    var cancel = h('button', { 'class': 'btn', type: 'button', id: 'sugCancel', text: 'Close without changes' });
    cancel.addEventListener('click', function () { d.close(); });
    apply.addEventListener('click', function () {
      if (D !== openedD || editSeq !== openedSeq) {   // a save merged someone else's changes in (or an undo) while this window was open: applying would put back the story as it was
        toast('The story changed while this window was open (a save brought in someone else’s changes). Close it and open the suggestions again: nothing was applied.');
        return;
      }
      var r2 = sugApply(now, units);
      if (r2.error) {
        toast('These choices do not fit together (' + r2.error + '). Keep what the others need, for example the location a position uses.');
        return;
      }
      var n = units.filter(function (u) { return u.keep; }).length;
      clearTimeout(histTimer); pushHistory();
      D = r2.doc; Object.keys(D.details || {}).forEach(function (k) { BODY_LOADED[k] = true; SNAPS_LOADED[k] = true; });
      derive(); renderAll(); renderArmed(); if (DT.kind) showDetail(); if (S.rel) buildRel(); touch({ now: true });
      d.close(); toast('Applied ' + n + ' suggestion' + (n === 1 ? '' : 's') + '. Press Save to keep them, or ⌘Z to undo.');
    });
    box.appendChild(h('div', { 'class': 'dlg-f' }, [count, cancel, apply]));
    d.addEventListener('close', function () { d.remove(); });
    document.body.appendChild(d); d.showModal(); upd();
  });
}
function openReview() {
  if (!APP) return; var old = $('#dlgReview'); if (old) { old.close(); old.remove(); }
  var ch; try { ch = unsavedChanges(); } catch (e) { toast('The changes cannot be shown: ' + e.message); return; }
  var d = tempDialog('dlgReview', 'Unsaved changes');
  var sh = footShell(d, 'Unsaved changes'), body = sh.body, box = sh.box;   // Close is in the footer
  var lead = function (t) { body.appendChild(h('p', { 'class': 'muted revlead', text: t })); };
  if (FRESH) lead('This story has not been saved in its own files yet. The first Save writes all of it.');
  else if (!ch.files.length) lead('Nothing to save. Everything is as it was last saved.');
  else {
    var nT = ch.texts.length;
    lead('Save will write ' + ch.files.length + ' file' + (ch.files.length === 1 ? '' : 's') + (nT ? ', with changes to ' + nT + ' text' + (nT === 1 ? '' : 's') : '') + '.');
    var groups = [['chart', 'On the chart'], ['chap', 'Chapters and arcs'], ['detail', 'Details'], ['rel', 'Relationships'], ['any', 'The story']], shown = ch.texts.length;
    var textEdit = /^(Edited the text of|Edited scene|Wrote the notes of|Changed a side note of)/;
    groups.forEach(function (g) {
      var items = ch.summary.filter(function (c) { return (c.area && c.area.k || 'any') === g[0] && !(shown && textEdit.test(c.desc)); });
      if (!items.length) return;
      body.appendChild(h('h4', { text: g[1] + ' · ' + items.length }));
      body.appendChild(h('ul', { 'class': 'revlist' }, items.map(function (c) { return h('li', { text: c.desc }); })));
    });
    if (ch.texts.length) body.appendChild(h('h4', { text: 'Texts · ' + ch.texts.length }));
    ch.texts.forEach(function (x) {
      var card = h('div', { 'class': 'revtext' }), undoB = h('button', { 'class': 'btn small', type: 'button', text: 'Undo these edits', title: 'Put this text back as it was last saved' });
      undoB.addEventListener('click', function () {
        if (!setLocText(x.key, x.loc, x.A.length ? paraStr(x.A) : (x.loc[0] === 'text' ? null : ''))) { toast('That text is no longer there.'); return; }
        pushHistory(); derive(); renderAll(); if (DT.kind) showDetail(); scheduleSave(); openReview();
      });
      card.appendChild(h('div', { 'class': 'revhead' }, [h('span', { 'class': 'revwhere', text: textWhere(x.key, x.loc) }), undoB]));
      card.appendChild(paraDiffEl(x.A, x.B, function (list) {   // one line put back
        if (!setLocText(x.key, x.loc, paraStr(list))) { toast('That text is no longer there.'); return; }
        pushHistory(); derive(); renderAll(); if (DT.kind) showDetail(); scheduleSave(); openReview();
      })); body.appendChild(card);
    });
  }
  var save = h('button', { 'class': 'btn primary', type: 'button', id: 'reviewSave', text: 'Save' }), cl = h('button', { 'class': 'btn', type: 'button', text: 'Close' });
  save.disabled = !dirty;
  save.classList.toggle('dirty', !!dirty);
  save.style.minWidth = '72px';
  save.addEventListener('click', function () {
    dropDlg(d);
    saveNow();
  });
  cl.addEventListener('click', function () { dropDlg(d); });
  box.appendChild(h('div', { 'class': 'dlg-f' }, [cl, save]));
  d.addEventListener('close', function () { d.remove(); });
  document.body.appendChild(d); d.showModal(); save.focus();
}
function restore(sn) {
  Object.keys(sn.files).forEach(function (p) {
    var k = PATHKEY[p];
    if (!k) return;
    if (p.indexOf('bodies/') === 0 && BODY_LOADED[k] === false) BODY_LOADED[k] = true;
    if (p.indexOf('snaps/') === 0 && SNAPS_LOADED[k] === false) SNAPS_LOADED[k] = true;
    // a step holding an entry whose text (or snapshots) is on disk but was never read, and not in the step: unread again, never taken for empty
    // (Import a Copy forgets what was unread, so this is worked out from the step and the files on disk)
    if (p.indexOf('entries/') === 0) {
      var nm = p.slice(8);
      if (sn.files['bodies/' + nm] === undefined && STAMPS['bodies/' + nm] !== undefined && SAVED['bodies/' + nm] === undefined) BODY_LOADED[k] = false;
      if (sn.files['snaps/' + nm] === undefined && STAMPS['snaps/' + nm] !== undefined && SAVED['snaps/' + nm] === undefined) SNAPS_LOADED[k] = false;
    }
  });
  D = snapDoc(sn); derive();
  if (S.armed && !entOf(S.armed)) S.armed = null;
  renderAll(); renderArmed(); updateUndo(); scheduleSave(); if (DT.kind) showDetail(); if (S.rel) buildRel();
}
/* Undo and redo change the whole story back one step, so they must never do it out of sight: if what would change is not on screen, the first press only takes you to it and says what it is; the next press does it. Every undo / redo says what it did, bottom left. */
var undoPend = null, undoNoteTimer = 0;
function undoNote(text, warn) {
  var n = $('#undoNote');
  if (!n) return;
  n.textContent = text;
  n.classList.toggle('warn', !!warn);
  n.hidden = false;
  clearTimeout(undoNoteTimer);
  undoNoteTimer = setTimeout(function () { n.hidden = true; }, warn ? 9000 : 4500);
}
function histDescribe(a, b, all) {   // all: list every position change on its own (the review), instead of one line with a count (undo)   // what changed going from snapshot a to snapshot b: a list of { desc, area }, where area says which view shows it
  var out = [], add = function (desc, area) { out.push({ desc: desc, area: area }); }, J = JSON.stringify, by = function (l) {
    var o = {};
    (l || []).forEach(function (x) { o[x.id] = x; });
    return o;
  };
  var chT = function (d, id) {
    var m = (d.moments || []).filter(function (x) { return x.id === id; })[0];
    return m ? '“' + (m.title || 'a chapter') + '”' : 'a chapter';
  };
  var plN = function (d, id) {
    var p = (d.places || []).filter(function (x) { return x.id === id; })[0];
    return id === '' ? 'gone' : (p ? p.name : 'a location');
  };
  var plotId = function (d) { var t = ((d.tabs || {}).episode || []).filter(function (x) { return x.type === 'plot'; })[0]; return t ? t.id : 'plot'; };
  var scT = function (d, m, sid) {
    if (!sid) return chT(d, m);
    var en = (d.details || {})['episode:' + m], l = en && en.scenes && en.scenes[plotId(d)] || [], sc = l.filter(function (x) { return x.id === sid; })[0];
    return sc ? '“' + (sc.title || 'a scene') + '”' : 'a scene';
  };
  // chapters
  var am = (a.moments || []).map(function (x) { return x.id; }), bm = (b.moments || []).map(function (x) { return x.id; }), addedM = 0;
  bm.forEach(function (id) { if (am.indexOf(id) < 0) { addedM++; add('Added chapter ' + chT(b, id), { k: 'chap' }); } });
  am.forEach(function (id) { if (bm.indexOf(id) < 0) { addedM++; add('Removed chapter ' + chT(a, id), { k: 'chap' }); } });
  (b.moments || []).forEach(function (m) {
    var o = (a.moments || []).filter(function (x) { return x.id === m.id; })[0];
    if (o && o.title !== m.title) add('Renamed chapter “' + o.title + '” to “' + m.title + '”', { k: 'chap' });
  });
  if (!addedM && am.join() !== bm.join()) add('Moved a chapter', { k: 'chap' });
  // positions
  [['keys', 'e'], ['wkeys', 'w']].forEach(function (pr) {
    var mk = function (l) {
      var o = {};
      (l || []).forEach(function (k) { o[k[pr[1]] + '|' + k.m + '|' + (k.s || '')] = k; });
      return o;
    }, A = mk(a[pr[0]]), B = mk(b[pr[0]]), items = [];
    Object.keys(B).forEach(function (k) {
      var x = B[k], y = A[k], who = x[pr[1]], at = scT(b, x.m, x.s) + (all && x.s ? ' in ' + chT(b, x.m) : ''), tg = x.h !== undefined ? 'held by ' + x.h : plN(b, x.p);
      if (!y) items.push('Placed ' + who + ' (' + tg + ') at ' + at);
      else if (J(x) !== J(y)) items.push('Moved ' + who + ' to ' + tg + ' at ' + at);
    });
    Object.keys(A).forEach(function (k) { if (!B[k]) items.push('Removed ' + A[k][pr[1]] + '’s position at ' + scT(a, A[k].m, A[k].s)); });
    if (all) items.forEach(function (it) { add(it, { k: 'chart' }); });
    else if (items.length) add(items[0] + (items.length > 1 ? ' (and ' + (items.length - 1) + ' more position' + (items.length > 2 ? 's' : '') + ')' : ''), { k: 'chart' });
  });
  // lists of things
  [['entities', 'character'], ['weapons', 'belonging'], ['places', 'place'], ['groups', 'group'], ['filters', 'filter'], ['plotlines', 'storyline']].forEach(function (pr) {
    var A = by(a[pr[0]]), B = by(b[pr[0]]), nm = function (x) { return x.name || x.label || x.id; };
    Object.keys(B).forEach(function (id) {
      if (!A[id]) add('Added ' + pr[1] + ' “' + nm(B[id]) + '”', { k: 'chart' });
      else if (J(A[id]) !== J(B[id])) add('Changed ' + pr[1] + ' “' + nm(B[id]) + '”', { k: 'chart' });
    });
    Object.keys(A).forEach(function (id) { if (!B[id]) add('Removed ' + pr[1] + ' “' + nm(A[id]) + '”', { k: 'chart' }); });
  });
  if (J(a.arcs) !== J(b.arcs) || J(a.subarcs) !== J(b.subarcs)) add('Changed the arcs', { k: 'chap' });
  if (J(a.tabs) !== J(b.tabs)) add('Changed the columns of the details panel', { k: 'any' });
  if (((a.meta || {}).title || '') !== ((b.meta || {}).title || '')) add('Named the story “' + ((b.meta || {}).title || '') + '”', { k: 'any' });
  // callback links, relationships
  var LA = by(a.links), LB = by(b.links);
  Object.keys(LB).forEach(function (id) {
    var l = LB[id];
    if (!LA[id]) add('Added a callback link from ' + chT(b, l.a.m) + ' to ' + chT(b, l.b.m), { k: 'detail', dk: 'episode', id: l.a.m, tt: 'foreshadow' });
    else if (J(LA[id]) !== J(l)) add('Changed a callback link of ' + chT(b, l.a.m), { k: 'detail', dk: 'episode', id: l.a.m, tt: 'foreshadow' });
  });
  Object.keys(LA).forEach(function (id) { if (!LB[id]) add('Removed a callback link from ' + chT(a, LA[id].a.m) + ' to ' + chT(a, LA[id].b.m), { k: 'detail', dk: 'episode', id: LA[id].a.m, tt: 'foreshadow' }); });
  var RA = by(a.relations), RB = by(b.relations);
  Object.keys(RB).forEach(function (id) {
    var r = RB[id];
    if (!RA[id]) add('Linked ' + r.a + ' and ' + r.b + (r.label ? ' (' + r.label + ')' : ''), { k: 'rel' });
    else if (J(RA[id]) !== J(r)) add('Changed the link between ' + r.a + ' and ' + r.b, { k: 'rel' });
  });
  Object.keys(RA).forEach(function (id) { if (!RB[id]) add('Removed the link between ' + RA[id].a + ' and ' + RA[id].b, { k: 'rel' }); });
  var pa = a.relpos || {}, pb = b.relpos || {};
  Object.keys(pb).forEach(function (k) {
    if (!pa[k]) add('Put ' + k + ' on the Relationships page', { k: 'rel' });
    else if (J(pa[k]) !== J(pb[k])) add('Moved ' + k + ' on the Relationships page', { k: 'rel' });
  });
  Object.keys(pa).forEach(function (k) { if (!pb[k]) add('Took ' + k + ' off the Relationships page', { k: 'rel' }); });
  // the details panels: scenes, text, side notes, pictures, appearances
  var da = a.details || {}, db = b.details || {}, keys = {}; Object.keys(da).concat(Object.keys(db)).forEach(function (k) { keys[k] = 1; });
  Object.keys(keys).forEach(function (key) {
    var m = /^(episode|char|weapon|place):([\s\S]+)$/.exec(key); if (!m) return; var dk = m[1], id = m[2], x = da[key], y = db[key];
    var who = dk === 'episode' ? 'chapter ' + chT(y ? b : a, id) : (dk === 'place' ? plN(b, id) : id), ar = function (o) { return Object.assign({ k: 'detail', dk: dk, id: id }, o); };
    if (!x || !y) {
      if (!(dk === 'episode' && (addedM || am.indexOf(id) < 0 || bm.indexOf(id) < 0))) add((y ? 'Wrote' : 'Cleared') + ' the notes of ' + who, ar({}));
      return;
    }
    Object.keys(Object.assign({}, x.text || {}, y.text || {})).forEach(function (t) { if (((x.text || {})[t] || '') !== ((y.text || {})[t] || '')) add('Edited the text of ' + who, ar({ tab: t })); });
    var sT = {}; Object.keys(x.scenes || {}).concat(Object.keys(y.scenes || {})).forEach(function (t) { sT[t] = 1; });
    Object.keys(sT).forEach(function (t) {
      var sa = (x.scenes || {})[t] || [], sb = (y.scenes || {})[t] || [], SA = by(sa), SB = by(sb), sar = function (sid) { return ar({ tab: t, sid: sid, alt: 'board' }); };
      sb.forEach(function (sc) {
        if (!SA[sc.id]) add('Added scene “' + (sc.title || 'Scene') + '” to ' + who, sar(sc.id));
        else {
          var o = SA[sc.id];
          if (J(o) !== J(sc)) {
            var what = o.title !== sc.title ? 'Renamed scene “' + o.title + '” to “' + sc.title + '”' : (o.text !== sc.text ? 'Edited scene “' + (sc.title || 'Scene') + '”' : J(o.snaps) !== J(sc.snaps) ? 'Changed the snapshots of scene “' + (sc.title || 'Scene') + '”' : 'Changed scene “' + (sc.title || 'Scene') + '” (status, location, storylines or time)');
            add(what + ' in ' + who, sar(sc.id));
          }
        }
      });
      sa.forEach(function (sc) { if (!SB[sc.id]) add('Removed scene “' + (sc.title || 'Scene') + '” from ' + who, sar('')); });
      if (!out.some(function (z) { return z.area.id === id && z.area.tab === t && /scene/.test(z.desc); }) && sa.map(function (q) { return q.id; }).join() !== sb.map(function (q) { return q.id; }).join()) add('Reordered the scenes of ' + who, sar(''));
    });
    if (J(x.notes) !== J(y.notes)) add('Changed a side note of ' + who, ar({ tt: 'notes' }));
    if (J(x.images) !== J(y.images)) add('Changed the pictures of ' + who, ar({ tt: 'images' }));
    if (J(x.appears) !== J(y.appears)) add('Changed the Appearances of ' + who, ar({ tt: 'appearances' }));
  });
  return out;
}
function areaVisible(ar) {
  if (ar.k === 'any') return true;
  if (ar.k === 'rel') return !!S.rel;
  if (ar.k === 'chart') return !S.rel && !S.board;                  // chart or table
  if (ar.k === 'chap') return !S.rel;                                // chapters show on the chart, table and board
  if (ar.k === 'detail') {
    if (WR) {
      if (ar.dk !== 'episode' || ar.id !== WR.mid) return false;
      var sidemap = { notes: 'notes', foreshadow: 'fs', appearances: 'appears' };
      if (ar.tt && ar.tt !== 'plot') return !!WSIDE && WSIDE.tab === sidemap[ar.tt];
      var ptab = planTab();
      return !ar.tab || (ptab && ar.tab === ptab.id);
    }
    if (ar.alt === 'board' && S.board) return true;
    var det = $('#detail'); if (!det || det.hidden || DT.kind !== ar.dk || DT.id !== ar.id) return false;
    if (ar.tab) return DT.tab === ar.tab;
    if (ar.tt) { var tb = tabsFor(DT.kind).filter(function (x) { return x.id === DT.tab; })[0]; return !!tb && tb.type === ar.tt; }
    return true;
  }
  return true;
}
function areaReveal(ar) {   // take the person to where the change is
  if (ar.k === 'rel') { setRel(true); return; }
  if (ar.k === 'chart' || ar.k === 'chap') { if (S.rel) setRel(false); if (S.board && ar.k === 'chart') setBoard(false); return; }
  if (ar.k === 'detail') {
    if (WR) {
      var sm = { notes: 'notes', foreshadow: 'fs', appearances: 'appears' }[ar.tt];
      if (sm && ar.dk === 'episode' && ar.id === WR.mid) openWrSide(sm);
      else toast('That change is not in the scene you are writing. Leave writing mode (Esc) to see it.');
      return;
    }
    openDetail(ar.dk, ar.id);
    var tb = ar.tab ? tabsFor(ar.dk).filter(function (x) { return x.id === ar.tab; })[0] : (ar.tt ? tabsFor(ar.dk).filter(function (x) { return x.type === ar.tt; })[0] : null);
    if (tb) selectTab(tb.id);
    if (ar.sid) { DT.closed.delete(ar.sid); DT.flashScene = ar.sid; buildDetailBody(); }
  }
}
function stepHistory(dir) {   // dir: 'undo' or 'redo'
  if (document.querySelector('dialog[open], #colPop')) {   // a window or pop-up holds parts of the story as they are now: undo would leave it editing a copy no longer in use (review 2026-12-09 mac/web #7)
    undoNote('Close the open window first, then ' + (dir === 'undo' ? 'undo' : 'redo') + '.'); return;
  }
  if (dir === 'undo') {
    if (hist.length < 2) {
      undoNote('Nothing to undo.');
      return;
    } clearTimeout(histTimer);
    pushHistory();
    if (hist.length < 2) {
      undoNote('Nothing to undo.');
      return;
    }
  } else if (!future.length) {
    undoNote('Nothing to redo.');
    return;
  }
  var from = snapDoc(dir === 'undo' ? hist[hist.length - 2] : hist[hist.length - 1]), to = snapDoc(dir === 'undo' ? hist[hist.length - 1] : future[future.length - 1]);
  var ch = histDescribe(from, to), desc = ch.length ? ch[0].desc + (ch.length > 1 ? ' (and ' + (ch.length - 1) + ' more change' + (ch.length > 2 ? 's' : '') + ')' : '') : 'a small change', sig = dir + hist.length + '/' + future.length + '/' + hist[hist.length - 1].n;
  var hidden = ch.filter(function (c) { return !areaVisible(c.area); })[0];
  if (hidden && !(undoPend === sig)) {   // not on screen: show it first, apply on the next press
    undoPend = sig; areaReveal(hidden.area);
    undoNote('That ' + (dir === 'undo' ? 'undo' : 'redo') + ' would change something that was not on screen: “' + hidden.desc + '”. Now showing it. Press ' + (dir === 'undo' ? '⌘Z' : '⇧⌘Z') + ' again to ' + dir + ' it.', true);
    return;
  }
  undoPend = null;
  if (dir === 'undo') { future.push(hist.pop()); restore(hist[hist.length - 1]); } else { var s2 = future.pop(); hist.push(s2); restore(s2); }
  undoNote((dir === 'undo' ? '↶ Undid: ' : '↷ Redid: ') + desc);
}
function undo() { stepHistory('undo'); }
function redo() { stepHistory('redo'); }
document.addEventListener('keydown', function (ev) {
  var t = ev.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  if (ev.key === 'Escape' && EXPLODED.size && !typing) { EXPLODED.clear(); render(); return; }
  if (ev.key === 'Escape' && S.armed && !typing) { arm(null); return; }
  if (!APP || typing || !(ev.metaKey || ev.ctrlKey) || ev.key.toLowerCase() !== 'z') return;
  ev.preventDefault(); if (ev.shiftKey) redo(); else undo();
});

