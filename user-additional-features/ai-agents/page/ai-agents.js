/* ---------- the AI agents add-on (user-additional-features/ai-agents/; the server puts this into the page's script). Settings ▸ Import and export… ▸ Agent suggestions: what an AI agent suggests for a story is kept in agent-suggestions/<story folder>/<set>/ beside the stories, never in the story itself; each story sees only its own sets.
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
  var fixed = { 'index/cast.json': 'Characters and groups', 'index/chapters.json': 'Chapters and arcs', 'index/places.json': 'Locations', 'index/belongings.json': 'Belongings', 'index/storylines.json': 'Storylines', 'index/links.json': 'Callbacks and relationships', 'index/maps.json': 'Maps', 'data.json': 'Story settings' };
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
  askStory('/addons/suggestions', {}).then(function (r) {
    var sets = (r && r.ok && r.sets) || [];
    var d = tempDialog('dlgSug', 'Agent suggestions');
    var sh = dlgShell(d, 'Import agent suggestions'), body = sh.body;
    if (!r || !r.ok) body.appendChild(h('p', { text: 'The suggestions could not be read: ' + ((r && r.error) || 'no answer') + '.' }));
    else if (!sets.length) {
      body.appendChild(h('p', { text: 'There are no agent suggestions for this story yet.' }));
    body.appendChild(withHelp(h('strong', { text: 'Sets for this story' }), 'An AI agent following the guide (Legend and help ▸ For AI agents) never changes your story: it puts what it suggests for this story in “agent-suggestions/' + (r.folder || 'this story’s folder name') + '/” in your stories folder, one folder per set. Suggestions for other stories are kept apart and never shown here. Come back here to see each change and choose what to keep.'));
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
  Promise.all([loadAll(), askStory('/addons/suggestion', { name: set.name })]).then(function (rr) {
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
    body.appendChild(h('p', { 'class': 'muted revlead', text: (set.about ? set.about + ' ' : '') + (units.length ? units.length + ' suggested change' + (units.length === 1 ? '' : 's') + '. Tick what to keep. Removals, new orders and changes to words you already wrote are not ticked: look at those first. Nothing changes in your story until you press Apply, and then only as an unsaved change (' + undoKey() + ' undoes it).' : 'Nothing here differs from your story.') }));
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
      var ORDER = ['Characters and groups', 'Locations', 'Belongings', 'Maps', 'Chapters and arcs', 'Storylines', 'Positions on the chart', 'Callbacks and relationships', 'Details of chapters, characters, belongings and locations', 'Texts', 'Story settings', 'Other'];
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
      derive(); renderAll(); renderArmed(); if (DT.kind) showDetail(); if (S.rel && ADDONS.connections) buildRel(); touch({ now: true });
      d.close(); toast('Applied ' + n + ' suggestion' + (n === 1 ? '' : 's') + '. Press Save to keep them, or ' + undoKey() + ' to undo.');
    });
    box.appendChild(h('div', { 'class': 'dlg-f' }, [count, cancel, apply]));
    d.addEventListener('close', function () { d.remove(); });
    document.body.appendChild(d); d.showModal(); upd();
  });
}
