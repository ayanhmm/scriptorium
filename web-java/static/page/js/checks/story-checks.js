
var AGES = [{ k: 'baby', label: 'Baby' }, { k: 'pre', label: 'Pre-teen' }, { k: 'late', label: 'Late teen' }, { k: 'adult', label: 'Adult' }, { k: 'old', label: 'Old' }, { k: 'elder', label: 'Elder' }];   // the life stage a character is shown at: for a whole chapter, or one scene
function ageOf(k) { return AGES.filter(function (x) { return x.k === k; })[0] || null; }
var STATUSES = [{ k: 'idea', label: 'Idea', c: '#8a8a8a' }, { k: 'outlined', label: 'Outlined', c: '#3987e5' }, { k: 'draft', label: 'Draft', c: '#d9a400' }, { k: 'written', label: 'Written', c: '#e8743b' }, { k: 'revised', label: 'Revised', c: '#9b5de5' }, { k: 'final', label: 'Final', c: '#2f9e5f' }];
function statusOf(k) { return STATUSES.filter(function (x) { return x.k === k; })[0] || null; }
function cleanAliases(raw, mids) {   // other names for something, each for a stretch of chapters: {m: first chapter, to: last chapter (optional), name}
  // an alias without chapters is just another name for it (not shown on the chart)
  return (Array.isArray(raw) ? raw : []).filter(function (a) { return a && (a.m === undefined || mids[a.m]) && typeof a.name === 'string' && a.name.trim(); }).map(function (a) {
    var o = { name: a.name.trim().slice(0, 60) };
    if (a.m !== undefined) {
      o.m = a.m;
      if (typeof a.to === 'string' && mids[a.to]) o.to = a.to;
    } return o;
  }).slice(0, 60);
}
// a column id not used yet in this list
function freeTabId(list, base) {
  var used = {};
  list.forEach(function (x) { used[x.id] = 1; });
  while (used[base]) base += 'x';
  return base;
}
// names that are words of JavaScript itself ("constructor", "toString"…): a character's or belonging's name is its id, and the page keeps ids as keys, so these
// can't be names (review 2026-12-09 mac/web #8: one made every save fail with "duplicate … name", which pointed nowhere)
function reservedName(n) { return n === '__proto__' || n in Object.prototype; }
function reservedSay(n) { return '“' + n + '” is a word Scriptorium uses itself, so it cannot be a name. Change it a little, for example “' + n.charAt(0).toUpperCase() + n.slice(1) + '”.'; }
function validateData(d, cuts) {   // cuts (an array, optional): every limit the story goes past is said there, so a save, an import or a read can refuse instead of cutting
  function bad(m) { throw new Error(m); }
  function capL(list, n, what) { if (cuts && list.length > n) cuts.push('there are ' + list.length + ' ' + what() + ' (at most ' + n + ')'); return list.slice(0, n); }
  function capS(s, n, what) { if (cuts && s.length > n) cuts.push(what() + ' is ' + s.length.toLocaleString('en') + ' characters long (at most ' + n.toLocaleString('en') + ')'); return s.slice(0, n); }
  function who(key) {   // an entry, in words (only worked out when something is too long)
    var i = key.indexOf(':'), kind = key.slice(0, i), id = key.slice(i + 1), ms = Array.isArray(d.moments) ? d.moments : [];
    if (kind === 'episode') { var mi = ms.findIndex(function (m) { return m && m.id === id; }); return mi >= 0 ? 'chapter ' + (mi + 1) + (ms[mi].title ? ' “' + ms[mi].title + '”' : '') : 'a chapter'; }
    if (kind === 'place') { var pl = (Array.isArray(d.places) ? d.places : []).filter(function (p) { return p && p.id === id; })[0]; return pl && pl.name ? '“' + pl.name + '”' : 'a location'; }
    return '“' + id + '”';
  }
  function str(v, f, n) { if (typeof v !== 'string') bad(f + ' must be text'); if (v.length > n) bad(f + ' is too long'); return v; }
  if (!d || typeof d !== 'object' || Array.isArray(d)) bad('this is not a story file');
  if (d.version !== 3 && d.version !== 4) bad('this story file is from an older version');
  ['entities', 'places', 'moments', 'weapons', 'keys', 'wkeys'].forEach(function (k) { if (!Array.isArray(d[k])) bad('the file has no "' + k + '" list'); });
  var groups = [], gkind = Object.create(null);
  (Array.isArray(d.groups) && d.groups.length ? d.groups : DEFAULT_GROUPS).forEach(function (g) {
    if (!g || typeof g !== 'object') return;
    var gid = str(g.id, 'group id', 20); if (!ID_RE.test(gid) || gkind[gid]) bad('bad or duplicate group id');
    var kind = KINDS.indexOf(g.kind) >= 0 ? g.kind : 'char', slot = (typeof g.slot === 'number' && g.slot % 1 === 0 && g.slot >= 0 && g.slot <= 8) ? g.slot : 0;
    var col = typeof g.color === 'string' && HEXRE.test(g.color) ? g.color.toLowerCase() : '';
    var label = (typeof g.label === 'string' ? g.label : gid).trim().slice(0, 40) || gid, icon = typeof g.icon === 'string' && g.icon ? g.icon.slice(0, 24) : (typeof g.shape === 'string' ? g.shape.slice(0, 24) : 'circle');
    gkind[gid] = kind; groups.push({ id: gid, label: label, kind: kind, slot: slot, color: col, icon: icon });
  });
  var firstChar = null; groups.forEach(function (g) { if (!firstChar && g.kind === 'char') firstChar = g.id; });
  if (!firstChar) { groups.push({ id: 'other', label: 'Others', kind: 'char', slot: 8, color: '', icon: 'ring' }); gkind.other = 'char'; firstChar = 'other'; }
  var mids = Object.create(null), moments = [];
  d.moments.forEach(function (m) {
    var mid = str(m && m.id, 'episode id', 20);
    if (!ID_RE.test(mid) || mids[mid]) bad('bad or duplicate episode id');
    mids[mid] = true; moments.push({ id: mid, title: str(m.title == null ? '' : m.title, 'episode title', 120).replace(/^Episode (\d+)$/, 'Chapter $1') });
  });
  var spans = cleanSpans(moments, d.arcs, d.subarcs);
  var plotlines = [], plIds = Object.create(null);   // storylines you can put scenes on (like places or characters, a list of their own)
  capL(Array.isArray(d.plotlines) ? d.plotlines : [], 80, function () { return 'storylines'; }).forEach(function (pl, i) {
    if (!pl || typeof pl.id !== 'string' || !ID_RE.test(pl.id) || plIds[pl.id]) return; plIds[pl.id] = 1;
    plotlines.push({ id: pl.id, name: (typeof pl.name === 'string' ? pl.name : pl.id).trim().slice(0, 60) || pl.id, color: typeof pl.color === 'string' && HEXRE.test(pl.color) ? pl.color.toLowerCase() : ARC_COLORS[i % ARC_COLORS.length] });
    if (typeof pl.desc === 'string' && pl.desc.trim()) plotlines[plotlines.length - 1].desc = pl.desc.trim().slice(0, 400);
  });
  var names = Object.create(null), ents = [], armsRaw = Object.create(null);   // (no prototype: a character named "constructor" is not taken already, review 2026-12-09 mac/web #8)
  d.entities.forEach(function (e) {
    var id = str(e && e.id, 'character name', 60).trim();
    if (id && reservedName(id)) bad('the character name ' + reservedSay(id));
    if (!id || names[id]) bad('duplicate or empty character name ' + JSON.stringify(id));
    var ecol = e.color == null ? '' : e.color; if (ecol !== '' && !HEXRE.test(ecol)) bad('bad colour for ' + id);
    names[id] = true;
    var ne = { id: id, name: id, group: gkind[e.group] === 'char' ? e.group : firstChar, role: str(e.role == null ? '' : e.role, 'role', 120) };
    if (ecol) ne.color = ecol.toLowerCase();
    if (typeof e.mini === 'string' && /^[a-z0-9]{1,12}$/.test(e.mini)) ne.mini = e.mini;
    if (typeof e.miniColor === 'string' && HEXRE.test(e.miniColor)) ne.miniColor = e.miniColor.toLowerCase();
    var al = cleanAliases(e.aliases, mids); armsRaw[id] = e.arms;
    if (al.length) ne.aliases = al; ents.push(ne);
  });
  var pids = Object.create(null), pnames = Object.create(null), places = [];
  d.places.forEach(function (p) {
    var pid = str(p && p.id, 'location id', 20), nm = str(p.name, 'location name', 80).trim();
    if (!ID_RE.test(pid) || pids[pid]) bad('bad or duplicate location id');
    if (!nm || pnames[nm.toLowerCase()]) bad('duplicate or empty location name ' + JSON.stringify(nm));
    pids[pid] = true;
    pnames[nm.toLowerCase()] = true;
    var np = { id: pid, name: nm, group: gkind[p.group] === 'place' ? p.group : '' }, pal = cleanAliases(p.aliases, mids);
    if (pal.length) np.aliases = pal;
    places.push(np);
  });
  var wids = Object.create(null), weapons = [];
  d.weapons.forEach(function (w) {
    var wid = str(w && w.id, 'belonging name', 80).trim();
    if (wid && reservedName(wid)) bad('the belonging name ' + reservedSay(wid));
    if (!wid || wids[wid]) bad('duplicate or empty belonging name ' + JSON.stringify(wid));
    if (names[wid]) bad('a belonging and a character are both called ' + JSON.stringify(wid));
    wids[wid] = true; var nw = { id: wid, note: str(w.note == null ? '' : w.note, 'note', 600), group: gkind[w.group] === 'weapon' ? w.group : '' };
    if (typeof w.mini === 'string' && /^[a-z0-9]{1,12}$/.test(w.mini)) nw.mini = w.mini;
    if (typeof w.miniColor === 'string' && HEXRE.test(w.miniColor)) nw.miniColor = w.miniColor.toLowerCase();
    var wal = cleanAliases(w.aliases, mids);
    if (wal.length) nw.aliases = wal;
    weapons.push(nw);
  });
  ents.forEach(function (e) {   // weapons a character carries, each for a stretch of chapters (several at once are fine)
    var seenA = Object.create(null), arms = [];
    capL(Array.isArray(armsRaw[e.id]) ? armsRaw[e.id] : [], 200, function () { return 'belongings held by “' + e.id + '”'; }).forEach(function (a) {
      if (!a || !wids[a.w] || !mids[a.m]) return; var o = { w: a.w, m: a.m }; if (typeof a.to === 'string' && mids[a.to]) o.to = a.to;
      var k = o.w + '|' + o.m + '|' + (o.to || ''); if (!seenA[k]) { seenA[k] = 1; arms.push(o); }
    });
    if (arms.length) e.arms = arms;
  });
  var seen = Object.create(null), keys = [];
  d.keys.forEach(function (k) {
    if (!k || !names[k.e] || !mids[k.m] || typeof k.p !== 'string' || (k.p !== '' && !pids[k.p])) bad('a position points at something that does not exist');
    var sk = k.e + '\u0001' + k.m + '\u0001' + (typeof k.s === 'string' ? k.s : '');
    if (seen[sk]) bad('a character has two positions at the same chapter');
    seen[sk] = true;
    var rk = { e: k.e, m: k.m, p: k.p }; if (typeof k.s === 'string' && ID_RE.test(k.s)) rk.s = k.s; keys.push(rk);
  });
  var wseen = Object.create(null), wkeys = [];
  d.wkeys.forEach(function (k) {
    if (!k || !wids[k.w] || !mids[k.m]) bad('a belonging position points at something that does not exist');
    var sk = k.w + '\u0001' + k.m + '\u0001' + (typeof k.s === 'string' ? k.s : '');
    if (wseen[sk]) bad('a belonging has two positions at the same chapter');
    wseen[sk] = true;
    var rs = typeof k.s === 'string' && ID_RE.test(k.s) ? { s: k.s } : {};
    if (k.h !== undefined) {
      if (!names[k.h]) bad('a belonging is held by someone who does not exist');
      wkeys.push(Object.assign({ w: k.w, m: k.m, h: k.h }, rs));
    }
    else if (typeof k.p === 'string' && (k.p === '' || pids[k.p])) wkeys.push(Object.assign({ w: k.w, m: k.m, p: k.p }, rs));
    else bad('a belonging position needs a location or a holder');
  });
  var filters = [], fids = Object.create(null);
  (Array.isArray(d.filters) ? d.filters : []).forEach(function (f) {
    if (!f || typeof f !== 'object') return;
    var fid = str(f.id, 'filter id', 20); if (!ID_RE.test(fid) || fids[fid]) bad('bad or duplicate filter id'); fids[fid] = true;
    filters.push({
      id: fid, name: (typeof f.name === 'string' ? f.name : fid).trim().slice(0, 40) || fid, members: (Array.isArray(f.members) ? f.members : []).filter(function (m) { return names[m] || wids[m]; })
    });
  });
  var tabs = {};
  DKINDS.forEach(function (k) {
    var src = d.tabs && Array.isArray(d.tabs[k]) && d.tabs[k].length ? d.tabs[k] : DEFAULT_TABS[k], seenT = Object.create(null), out = [];
    src.forEach(function (tb) {
      if (!tb || typeof tb.id !== 'string' || !ID_RE.test(tb.id) || seenT[tb.id]) return; seenT[tb.id] = 1;
      out.push({ id: tb.id, label: (typeof tb.label === 'string' ? tb.label : tb.id).trim().slice(0, 40) || tb.id, type: TAB_TYPES.indexOf(tb.type) >= 0 ? tb.type : 'text' });
    });
    tabs[k] = out.length ? out : DEFAULT_TABS[k].map(function (x) { return Object.assign({}, x); });
    if (!(d.tabsRev >= 2) && k !== 'episode' && !tabs[k].some(function (x) { return x.type === 'notes'; })) {   // files saved before side notes came to every kind: add the column once
      var nid = freeTabId(tabs[k], 'sidenotes');
      var at = tabs[k].findIndex(function (x) { return x.type === 'images'; });
      tabs[k].splice(at < 0 ? tabs[k].length : at, 0, { id: nid, label: 'Side notes', type: 'notes' });
    }
  });
  if (!(d.tabsRev >= 3)) {   // one column = one name everywhere: the same id means the same column in every kind
    tabs.episode.forEach(function (x) {
      if (x.id === 'notes' && x.type === 'notes' && !tabs.episode.some(function (y) { return y.id === 'sidenotes'; })) x.id = 'sidenotes';
    });
    var firstOf = Object.create(null);
    ['char', 'weapon', 'place', 'episode'].forEach(function (k) {
      tabs[k].forEach(function (x) {
        var f = firstOf[x.id];
        if (!f) firstOf[x.id] = x;
        else if (f.type === x.type) x.label = f.label;
      });
    });
  }
  if (!(d.tabsRev >= 4) && !tabs.episode.some(function (x) { return x.type === 'appearances'; })) {   // files saved before chapters had an Appearances column: add it once, after the plot
    var ap = freeTabId(tabs.episode, 'appears');
    var pi2 = tabs.episode.findIndex(function (x) { return x.type === 'plot'; });
    tabs.episode.splice(pi2 < 0 ? Math.min(1, tabs.episode.length) : pi2 + 1, 0, { id: ap, label: 'Appearances', type: 'appearances' });
  }
  if (!(d.tabsRev >= 7)) {   // an Aliases column for characters, weapons and places, after the premise
    ['char', 'weapon', 'place'].forEach(function (k) {
      if (tabs[k].some(function (x) { return x.type === 'aliases'; })) return;
      var al2 = freeTabId(tabs[k], 'aliases');
      tabs[k].splice(Math.min(1, tabs[k].length), 0, { id: al2, label: 'Aliases', type: 'aliases' });
    });
  }
  if (!(d.tabsRev >= 8)) tabs.char.forEach(function (x) { if (x.id === 'abilities' && x.type === 'text') x.type = 'weapons'; });   // "Belongings & abilities" becomes a list of weapons by chapter (its text stays below it)
  if (!(d.tabsRev >= 10) && !tabs.episode.some(function (x) { return x.type === 'foreshadow'; })) {   // chapters get a Callbacks column (setup and payoff links), after Appearances
    var fid = freeTabId(tabs.episode, 'foreshadow');
    var ai = tabs.episode.findIndex(function (x) { return x.type === 'appearances'; });
    if (ai < 0) ai = tabs.episode.findIndex(function (x) { return x.type === 'plot'; });
    tabs.episode.splice(ai < 0 ? tabs.episode.length : ai + 1, 0, { id: fid, label: 'Callbacks', type: 'foreshadow' });
  }
  // Weapons are now called Belongings
  if (!(d.tabsRev >= 11)) DKINDS.forEach(function (k) {
    tabs[k].forEach(function (x) { if (/weapon/i.test(x.label)) x.label = x.label.replace(/Weapons/g, 'Belongings').replace(/Weapon/g, 'Belonging').replace(/weapons/g, 'belongings').replace(/weapon/g, 'belonging'); });
  });
  if (!(d.tabsRev >= 12)) tabs.episode.forEach(function (x) { if (x.type === 'foreshadow' && x.label === 'Foreshadowing') x.label = 'Callbacks'; });   // Foreshadowing is now called Callbacks
  var ownersMig = false;
  if (!(d.tabsRev >= 9)) {   // a weapon's "History & owners" becomes "Owners": the characters who carried it, in sync with each character's Weapons (its text stays below)
    var ht = tabs.weapon.filter(function (x) { return x.id === 'history' && x.type === 'text'; })[0];
    if (ht && !tabs.weapon.some(function (x) { return x.id === 'owners'; })) {
      ht.id = 'owners';
      ht.type = 'owners';
      if (ht.label === 'History & owners') ht.label = 'Owners';
      ownersMig = true;
    }
  }
  var premiseMig = {};
  if (!(d.tabsRev >= 6)) {   // "Summary" is now "Premise" for every kind (one column, one name); what was written there moves across
    DKINDS.forEach(function (k) {
      var st = tabs[k].filter(function (x) { return x.id === 'summary' && x.type === 'text'; })[0];
      if (st && !tabs[k].some(function (x) { return x.id === 'premise'; })) {
        st.id = 'premise';
        if (st.label === 'Summary') st.label = 'Premise';
        premiseMig[k] = true;
      }
    });
  }
  var details = {}, rawD = d.details && typeof d.details === 'object' && !Array.isArray(d.details) ? d.details : {}, FILE_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
  Object.keys(rawD).forEach(function (key) {
    var m = /^(episode|char|weapon|place):([\s\S]+)$/.exec(key); if (!m) return;
    var ok = m[1] === 'episode' ? mids[m[2]] : m[1] === 'char' ? names[m[2]] : m[1] === 'weapon' ? wids[m[2]] : pids[m[2]]; if (!ok) return;
    var v = rawD[key]; if (!v || typeof v !== 'object') return;
    var o = { text: {}, notes: [], images: [], scenes: {} };
    if (v.scenes && typeof v.scenes === 'object') Object.keys(v.scenes).forEach(function (tid) {
      if (!ID_RE.test(tid) || !Array.isArray(v.scenes[tid])) return; var list = [], sid = Object.create(null);
      capL(v.scenes[tid], MAX_SCENES, function () { return 'scenes in ' + who(key); }).forEach(function (sc) {
        if (sc && typeof sc.id === 'string' && ID_RE.test(sc.id) && !sid[sc.id] && typeof sc.text === 'string') {
          sid[sc.id] = 1;
          var ns = { id: sc.id, title: (typeof sc.title === 'string' ? sc.title : '').slice(0, 120), text: capS(sc.text, MAX_TEXT, function () { return 'the scene “' + (sc.title || 'untitled') + '” in ' + who(key); }) };
          if (statusOf(sc.status)) ns.status = sc.status;
          if (typeof sc.place === 'string' && pids[sc.place]) ns.place = sc.place;
          if (typeof sc.t === 'number' && isFinite(sc.t) && Math.abs(sc.t) < 1e9) ns.t = sc.t;
        var pls = [];
        (Array.isArray(sc.plotlines) ? sc.plotlines : []).forEach(function (x) { if (typeof x === 'string' && plIds[x] && pls.indexOf(x) < 0) pls.push(x); });
        if (pls.length) ns.plotlines = pls;
          var sn = [];
          capL(Array.isArray(sc.snaps) ? sc.snaps : [], 30, function () { return 'snapshots of the scene “' + (sc.title || 'untitled') + '” in ' + who(key); }).forEach(function (q) {
            if (q && typeof q.id === 'string' && ID_RE.test(q.id) && !sn.some(function (z) { return z.id === q.id; }) && typeof q.text === 'string') sn.push({ id: q.id, name: (typeof q.name === 'string' ? q.name : '').slice(0, 80), at: (typeof q.at === 'string' ? q.at : '').slice(0, 40), title: (typeof q.title === 'string' ? q.title : '').slice(0, 120), text: capS(q.text, MAX_TEXT, function () { return 'a snapshot of the scene “' + (sc.title || 'untitled') + '” in ' + who(key); }) });
          });
          if (sn.length) ns.snaps = sn;
          list.push(ns); } });
      if (list.length) o.scenes[tid] = list;
    });
    if (v.text && typeof v.text === 'object') Object.keys(v.text).forEach(function (tid) { if (ID_RE.test(tid) && typeof v.text[tid] === 'string' && v.text[tid].trim()) o.text[tid] = capS(v.text[tid], MAX_TEXT, function () { return 'a text of ' + who(key); }); });
    capL(Array.isArray(v.notes) ? v.notes : [], MAX_NOTES, function () { return 'side notes on ' + who(key); }).forEach(function (n) {
      if (n && typeof n.id === 'string' && ID_RE.test(n.id) && typeof n.text === 'string') {
        var on = { id: n.id, text: capS(n.text, MAX_NOTE, function () { return 'the side note “' + (n.title || 'untitled') + '” of ' + who(key); }) };
        if (typeof n.title === 'string' && n.title.trim()) on.title = n.title.trim().slice(0, 120);
      var cm = [];
      capL(Array.isArray(n.comments) ? n.comments : [], 100, function () { return 'comments on the side note “' + (n.title || 'untitled') + '” of ' + who(key); }).forEach(function (c) {
        if (c && typeof c.text === 'string' && c.text.trim() && typeof c.id === 'string' && ID_RE.test(c.id) && !cm.some(function (x) { return x.id === c.id; })) cm.push({ id: c.id, text: capS(c.text, 2000, function () { return 'a comment on a side note of ' + who(key); }), at: typeof c.at === 'string' ? c.at.slice(0, 40) : '' });
      });
      if (cm.length) on.comments = cm; o.notes.push(on); } });
    capL(Array.isArray(v.images) ? v.images : [], 60, function () { return 'pictures on ' + who(key); }).forEach(function (im) { if (im && typeof im.f === 'string' && FILE_RE.test(im.f)) o.images.push({ f: im.f, cap: (typeof im.cap === 'string' ? im.cap : '').slice(0, 200) }); });
    if (premiseMig[m[1]] && o.text.summary !== undefined && o.text.premise === undefined) { o.text.premise = o.text.summary; delete o.text.summary; }
    if (ownersMig && m[1] === 'weapon' && o.text.history !== undefined && o.text.owners === undefined) {
      o.text.owners = o.text.history;
      delete o.text.history;
    }
    o.appears = []; var aseen = Object.create(null);
    capL(Array.isArray(v.appears) ? v.appears : [], 600, function () { return 'appearances listed for ' + who(key); }).forEach(function (a) {
      if (!a || typeof a.id !== 'string' || ['char', 'weapon', 'place'].indexOf(a.k) < 0) return;
      var ex = a.k === 'char' ? names[a.id] : a.k === 'weapon' ? wids[a.id] : pids[a.id], ak = a.k + ':' + a.id; if (!ex || aseen[ak]) return; aseen[ak] = 1;
      var oa = { k: a.k, id: a.id };
      if (a.src === 'plot') oa.src = 'plot';
      if (a.k === 'char') {
        if (ageOf(a.age)) oa.age = a.age;
        if (a.sages && typeof a.sages === 'object') {
          var sg = Object.create(null);
          Object.keys(a.sages).slice(0, 60).forEach(function (sk) { if (ID_RE.test(sk) && ageOf(a.sages[sk])) sg[sk] = a.sages[sk]; });
          if (Object.keys(sg).length) oa.sages = sg;
        }
      } if (Array.isArray(a.via)) {
        var vv = a.via.filter(function (q) { return typeof q === 'string' && q.trim(); }).map(function (q) { return q.slice(0, 60); }).slice(0, 8);
        if (vv.length) oa.via = vv;
      } o.appears.push(oa);
    });
    if (Object.keys(o.text).length || o.notes.length || o.images.length || Object.keys(o.scenes).length || o.appears.length) details[key] = o;
  });
  var pt0 = tabs.episode.filter(function (x) { return x.type === 'plot'; })[0];
  if (pt0) {   // every scene has a story time (a float): scenes that have none yet get one between their neighbours in reading order, so the order they are read in is also the order they happen in until you say otherwise
    var flatT = [];
    moments.forEach(function (m) {
      var en = details['episode:' + m.id];
      ((en && en.scenes && en.scenes[pt0.id]) || []).forEach(function (sc) { flatT.push(sc); });
    });
    var prevT = null; flatT.forEach(function (sc, i) {
      if (typeof sc.t === 'number') { prevT = sc.t; return; }
      var nxT = null; for (var j = i + 1; j < flatT.length; j++) if (typeof flatT[j].t === 'number') { nxT = flatT[j].t; break; }
      sc.t = prevT !== null && nxT !== null ? (prevT + nxT) / 2 : (prevT !== null ? prevT + 1 : (nxT !== null ? nxT - 1 : 1)); prevT = sc.t;
    });
  }
  var links = [], lids = Object.create(null);   // setup -> payoff links between chapters (and optionally scenes); one record, seen from both chapters
  var hasScene = function (mid, sid) {
    var en = details['episode:' + mid];
    return !!(en && Object.keys(en.scenes || {}).some(function (t) {
      return en.scenes[t].some(function (x) { return x.id === sid; });
    }));
  };
  // a position of one scene goes when its scene goes
  keys = keys.filter(function (k) { return !k.s || hasScene(k.m, k.s); });
  wkeys = wkeys.filter(function (k) { return !k.s || hasScene(k.m, k.s); });
  capL(Array.isArray(d.links) ? d.links : [], 600, function () { return 'callback links'; }).forEach(function (l) {
    if (!l || typeof l.id !== 'string' || !ID_RE.test(l.id) || lids[l.id] || !l.a || !l.b) return;
    var am = typeof l.a.m === 'string' && mids[l.a.m] ? l.a.m : '', bm = typeof l.b.m === 'string' && mids[l.b.m] ? l.b.m : '';   // one end may be a chapter not chosen yet ('')
    if ((l.a.m && !am) || (l.b.m && !bm) || (!am && !bm)) return;
    var A = { m: am }, Bn = { m: bm };
    if (am && typeof l.a.s === 'string' && hasScene(am, l.a.s)) A.s = l.a.s;
    if (bm && typeof l.b.s === 'string' && hasScene(bm, l.b.s)) Bn.s = l.b.s;
    if (A.m === Bn.m && A.s === Bn.s) return;
    lids[l.id] = 1;
    links.push({ id: l.id, a: A, b: Bn, note: capS(typeof l.note === 'string' ? l.note : '', 600, function () { return 'the note of a callback link'; }) });
  });
  var relations = [], rids = Object.create(null);   // how characters are related (a -> b, with a label) and where they sit on the Relationships page
  capL(Array.isArray(d.relations) ? d.relations : [], 1500, function () { return 'relationships'; }).forEach(function (r) {
    if (!r || typeof r.id !== 'string' || !ID_RE.test(r.id) || rids[r.id] || !(names[r.a] || wids[r.a]) || !(names[r.b] || wids[r.b]) || r.a === r.b) return;
    rids[r.id] = 1;
    var o = { id: r.id, a: r.a, b: r.b, label: (typeof r.label === 'string' ? r.label : '').trim().slice(0, 60) };
    if (r.dir === false) o.dir = false;
    relations.push(o);
  });
  var relpos = {};
  if (d.relpos && typeof d.relpos === 'object' && !Array.isArray(d.relpos)) Object.keys(d.relpos).slice(0, 400).forEach(function (k) {
    var v = d.relpos[k];
    if ((names[k] || wids[k]) && v && typeof v.x === 'number' && typeof v.y === 'number' && isFinite(v.x) && isFinite(v.y)) relpos[k] = { x: Math.round(v.x), y: Math.round(v.y) };
  });
  var maps = validMaps(d.maps, capL, capS, pids), mapPieces = validMapPieces(d.mapPieces, capL, capS);   // maps drawn (or traced) in the story, and your own pieces for them: kept whether or not the Maps add-on is in, so taking it out loses nothing
  if (ents.length > 400 || places.length > 300 || moments.length > 400|| weapons.length > 200 || keys.length > 20000 || wkeys.length > 5000 || groups.length > 80 || filters.length > 100) bad('the timeline is larger than expected');
  var meta = d.meta || {}, nxt = meta.nextId == null ? places.length + moments.length + 1 : meta.nextId;
  if (typeof nxt !== 'number' || nxt % 1 !== 0 || nxt < 1) bad('bad id counter');
  if (!(d.placesRev >= 1)) {   // two places every story has: before someone is born and after they die (added once; delete them if you don't want them)
    ['Not born', 'Dead'].forEach(function (nm) {
      if (places.some(function (p) { return p.name.toLowerCase() === nm.toLowerCase(); })) return;
      while (pids['p' + nxt]) nxt++; pids['p' + nxt] = true; places.push({ id: 'p' + nxt, name: nm, group: '' }); nxt++;
    });
  }
  return { version: 4, meta: { nextId: nxt, saved: String(meta.saved || '').slice(0, 40), source: String(meta.source || '').slice(0, 120), id: String(meta.id || '').slice(0, 40), rev: String(meta.rev || '').slice(0, 40), title: String(meta.title || '').trim().slice(0, 120) },
    groups: groups, places: places, entities: ents, weapons: weapons, moments: moments, arcs: spans.arcs, subarcs: spans.subarcs, keys: keys, wkeys: wkeys, filters: filters, tabs: tabs, tabsRev: 12, placesRev: 1, plotlines: plotlines, links: links, relations: relations, relpos: relpos, maps: maps, mapPieces: mapPieces, details: details };
}
