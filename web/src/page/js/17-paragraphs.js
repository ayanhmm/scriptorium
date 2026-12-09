/* ---------- paragraphs: texts are kept as lists of paragraphs, each with an id ----------
   In bodies/ every text (an entry's columns, its side notes, its scenes) is a list [{ id, t }], one item per line. The ids let a merge, a review and a diff say for certain
   "this paragraph changed" instead of guessing: a paragraph keeps its id while it is edited, moved or added around. Older files keep plain text; they are read the same,
   given ids made from their words (so everyone reading the same old file gets the same ids), and written as lists the next time they change. */
// PARAS (declared at the top, with the other story state): where a text lives ("key|t|tab", "key|n|note", "key|s|tab|scene") -> its paragraphs as last read, saved or kept in history, so ids carry over
function hashId(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return 'p' + (h >>> 0).toString(36); }
function paraStr(v) {
  return Array.isArray(v) ? v.map(function (p) { return p && typeof p.t === 'string' ? p.t : ''; }).join('\n') : (typeof v === 'string' ? v : '');
}
function paraWords(s) { var o = {}; (String(s).toLowerCase().match(/[\p{L}\p{N}']+/gu) || []).forEach(function (w) { o[w] = 1; }); return o; }
function paraSim(a, b) {
  var A = paraWords(a), B = paraWords(b), n = 0, u = 0, k;
  for (k in A) {
    u++;
    if (B[k]) n++;
  } for (k in B) if (!A[k]) u++;
  return u ? n / u : 0;
}
function paraList(text, old) {   // a text -> its paragraphs, keeping the ids of the old ones: same words first, then an edited one by likeness between the same neighbours
  var lines = String(text || '').split('\n'), oldL = Array.isArray(old) ? old : [], at = new Array(lines.length), took = {}, q = Object.create(null), i, j;   // (keyed by a line's words: a line "constructor" is a line like any other, review 2026-12-09 mac/web #8)
  oldL.forEach(function (p, k) { (q[p.t] = q[p.t] || []).push(k); });
  lines.forEach(function (t, k) { var a = q[t]; if (a && a.length) { var m = a.shift(); at[k] = m; took[m] = 1; } });
  if (oldL.length) for (i = 0; i < lines.length; i++) {
    if (at[i] !== undefined || !lines[i].trim()) continue;
    var lo = -1, hi = oldL.length;
    for (j = i - 1; j >= 0; j--) if (at[j] !== undefined) {
      lo = at[j];
      break;
    } for (j = i + 1; j < lines.length; j++) if (at[j] !== undefined) {
      hi = at[j];
      break;
    }
    var best = -1, bs = 0.34;
    for (j = lo + 1; j < hi; j++) if (!took[j] && oldL[j].t.trim()) {
      var s = paraSim(lines[i], oldL[j].t);
      if (s > bs) {
        bs = s;
        best = j;
      }
    }
    if (best >= 0) { at[i] = best; took[best] = 1; }
  }
  if (oldL.length) for (i = 0; i < lines.length; i++) {   // what is left between two kept paragraphs: as many rewritten as were there before, so they pair up in order
    if (at[i] !== undefined) continue;
    var s0 = i; while (i < lines.length && at[i] === undefined) i++;
    var lo2 = s0 > 0 ? at[s0 - 1] : -1, hi2 = i < lines.length ? at[i] : oldL.length, fresh = [], olds = [];
    for (j = s0; j < i; j++) fresh.push(j); for (j = lo2 + 1; j < hi2; j++) if (!took[j]) olds.push(j);
    if (fresh.length === olds.length) fresh.forEach(function (f, x) { at[f] = olds[x]; took[olds[x]] = 1; });
  }
  var used = {}, out = lines.map(function (t, k) { var id = at[k] !== undefined ? oldL[at[k]].id : null; if (id) used[id] = 1; return { id: id, t: t }; });
  out.forEach(function (p) { if (p.id) return; var id = hashId(p.t), n = 1; while (used[id]) id = hashId(p.t + '#' + (n++)); used[id] = 1; p.id = id; });
  return out;
}
function paraUp(v) { return Array.isArray(v) ? v : paraList(typeof v === 'string' ? v : '', null); }   // plain text from an older file -> paragraphs with ids made from its words
function bodyUp(o) {   // a bodies/ file with every text as paragraphs (a copy; null stays null)
  if (!isObj(o)) return o; var r = {}; Object.keys(o).forEach(function (f) { r[f] = o[f]; });
  r.text = {}; Object.keys(o.text || {}).forEach(function (tid) { r.text[tid] = paraUp(o.text[tid]); });
  r.notes = {}; Object.keys(o.notes || {}).forEach(function (nid) { var nb = Object.assign({}, o.notes[nid]); nb.text = paraUp(nb.text); r.notes[nid] = nb; });
  r.scenes = {};
  Object.keys(o.scenes || {}).forEach(function (tid) {
    r.scenes[tid] = {};
    Object.keys(o.scenes[tid] || {}).forEach(function (sid) { r.scenes[tid][sid] = paraUp(o.scenes[tid][sid]); });
  });
  return r;
}
function alignBody(o, base) {   // a bodies/ file whose paragraph ids come from somewhere else (plain text from an older copy, or another writer's own ids): give each text the base's ids by matching words, so only real changes show
  if (!isObj(o)) return o; o = bodyUp(o); if (!isObj(base)) return o;
  var fix = function (list, bl) {
    if (!Array.isArray(bl) || !bl.length || !Array.isArray(list)) return list;
    var bi = {}; bl.forEach(function (p) { bi[p.id] = 1; }); var shared = list.filter(function (p) { return bi[p.id]; }).length;
    return shared * 2 >= Math.min(list.length, bl.length) ? list : paraList(paraStr(list), bl);
  };
  Object.keys(o.text || {}).forEach(function (tid) { o.text[tid] = fix(o.text[tid], (base.text || {})[tid]); });
  Object.keys(o.notes || {}).forEach(function (nid) { if (o.notes[nid]) o.notes[nid].text = fix(o.notes[nid].text, ((base.notes || {})[nid] || {}).text); });
  Object.keys(o.scenes || {}).forEach(function (tid) {
    Object.keys(o.scenes[tid] || {}).forEach(function (sid) { o.scenes[tid][sid] = fix(o.scenes[tid][sid], ((base.scenes || {})[tid] || {})[sid]); });
  });
  return o;
}
function recordParas(b) {   // remember a bodies/ file's paragraph ids, so the next save keeps them
  if (!isObj(b) || typeof b.key !== 'string') return; var k = b.key;
  Object.keys(b.text || {}).forEach(function (tid) { if (Array.isArray(b.text[tid])) PARAS[k + '|t|' + tid] = b.text[tid]; });
  Object.keys(b.notes || {}).forEach(function (nid) { var nb = b.notes[nid]; if (nb && Array.isArray(nb.text)) PARAS[k + '|n|' + nid] = nb.text; });
  Object.keys(b.scenes || {}).forEach(function (tid) {
    Object.keys(b.scenes[tid] || {}).forEach(function (sid) { if (Array.isArray(b.scenes[tid][sid])) PARAS[k + '|s|' + tid + '|' + sid] = b.scenes[tid][sid]; });
  });
}
var PARA_FREEZE = false;   // set while putting together a version only to compare it, so its ids are not remembered
// a snaps/ file put into its entry's scenes
function applySnaps(e, o) {
  Object.keys(o.scenes || {}).forEach(function (tid) {
    ((e.scenes || {})[tid] || []).forEach(function (sc) { if (o.scenes[tid][sc.id]) sc.snaps = o.scenes[tid][sc.id]; });
  });
}
function applyBody(e, o, k) {   // a bodies/ file (paragraphs or older plain text) put into its entry as plain text, the shape the page edits
  if (!PARA_FREEZE) recordParas(bodyUp(o));   // older plain text gets its word-made ids remembered too, so an edit keeps them
  var tx = {}; Object.keys(o.text || {}).forEach(function (tid) { tx[tid] = paraStr(o.text[tid]); }); e.text = tx;
  (e.notes || []).forEach(function (n) {
    var nb = o.notes && o.notes[n.id];
    if (nb) {
      n.text = paraStr(nb.text);
      if (nb.comments) n.comments = nb.comments;
    }
  });
  Object.keys(o.scenes || {}).forEach(function (tid) {
    ((e.scenes || {})[tid] || []).forEach(function (sc) { if (o.scenes[tid][sc.id] !== undefined) sc.text = paraStr(o.scenes[tid][sc.id]); });
  });
}
function wordDiff(a, b) {   // a -> b, word by word: [['=', text] | ['-', only in a] | ['+', only in b]]
  var tok = /(\s+|[.,;:!?…"“”‘’()—–-])/, A = String(a).split(tok).filter(Boolean), B = String(b).split(tok).filter(Boolean), n = A.length, m = B.length, i, j;
  if (n * m > 2500000) return [['-', a], ['+', b]];
  var L = []; for (i = 0; i <= n; i++) L.push(new Uint16Array(m + 1));
  for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  var out = [], push = function (op, t) { var l = out[out.length - 1]; if (l && l[0] === op) l[1] += t; else out.push([op, t]); };
  i = 0;
  j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) {
      push('=', A[i]);
      i++;
      j++;
    } else if (L[i + 1][j] >= L[i][j + 1]) push('-', A[i++]);
    else push('+', B[j++]);
  }
  while (i < n) push('-', A[i++]); while (j < m) push('+', B[j++]);
  return out;
}
function lineDiff(a, b) {   // word by word, unless the line was mostly rewritten: then the old line, then the new one (mixed words would be hard to read)
  var ops = wordDiff(a, b), same = 0; ops.forEach(function (o) { if (o[0] === '=' && /\S/.test(o[1])) same += o[1].length; });
  return same < 0.4 * Math.max(String(a).length, String(b).length) ? [['-', a], ['=', ' '], ['+', b]] : ops;
}
function diffEl(ops, show, side) {   // show: '-' (the old side: removed words marked), '+' (the new side: added words marked), or 'both' (one line: removed struck through, added marked). side: one column of a side-by-side merge, whose own words are marked, not struck through
  var el = h('div', { 'class': 'pdiff' });
  ops.forEach(function (o) {
    if (o[0] === '=') el.appendChild(document.createTextNode(stripLinks(o[1])));
    else if (show === 'both' || show === o[0]) el.appendChild(side ? h('ins', { 'class': 'own-' + side, text: stripLinks(o[1]) }) : h(o[0] === '+' ? 'ins' : 'del', { text: stripLinks(o[1]) }));
  });
  return el;
}
function textWhere(key, loc) {   // where a text lives, in words: "Chapter 3 The harbour › scene “At dusk”"
  var kind = key.split(':')[0], en = D.details && D.details[key], parts = [pieceLabel('entries/' + pieceName(key))];
  if (loc[0] === 'scenes') {
    var sc = en && ((en.scenes || {})[loc[1]] || []).filter(function (x) { return x.id === loc[2]; })[0];
    parts.push('scene “' + ((sc && sc.title) || loc[2]) + '”');
  }
  else if (loc[0] === 'text') { var tb = tabsFor(kind).filter(function (x) { return x.id === loc[1]; })[0]; parts.push(tb ? tb.label : loc[1]); }
  else if (loc[0] === 'notes') {
    var nt = en && (en.notes || []).filter(function (x) { return x.id === loc[1]; })[0];
    parts.push('side note' + (nt && nt.title ? ' “' + nt.title + '”' : ''));
  }
  return parts.join(' › ');
}
function bodyTexts(b) {   // every text of a bodies/ file (as paragraphs): [{ loc, list }]
  var out = []; if (!b) return out;
  Object.keys(b.text || {}).forEach(function (tid) { out.push({ loc: ['text', tid], list: b.text[tid] }); });
  Object.keys(b.notes || {}).forEach(function (nid) { out.push({ loc: ['notes', nid, 'text'], list: (b.notes[nid] || {}).text || [] }); });
  Object.keys(b.scenes || {}).forEach(function (tid) {
    Object.keys(b.scenes[tid] || {}).forEach(function (sid) { out.push({ loc: ['scenes', tid, sid], list: b.scenes[tid][sid] }); });
  });
  return out;
}
function paraDiffEl(A, B, onUndo) {   // two versions of one text, line by line (by id): changed lines word by word, added and removed lines marked, unchanged ones left out. onUndo(list): a line's Undo puts just that line back
  var wrap = h('div', { 'class': 'pdlist' }), inB = Object.create(null), inA = Object.create(null), gone = Object.create(null), prev = ''; gone[''] = [];
  B.forEach(function (p) { inB[p.id] = p; }); A.forEach(function (p) { inA[p.id] = p; });
  A.forEach(function (p) { if (inB[p.id]) prev = p.id; else (gone[prev] = gone[prev] || []).push(p); });
  var undo = function (fn) {
    if (!onUndo) return null;
    var b = h('button', { 'class': 'btn small pdundo', type: 'button', text: 'Undo', title: 'Put back just this line as it was last saved' });
    b.addEventListener('click', function () {
      onUndo(fn(B.map(function (p) { return { id: p.id, t: p.t }; })));
    });
    return b;
  };
  var row = function (cls, tag, el, u) { wrap.appendChild(h('div', { 'class': 'pdrow ' + cls }, [h('span', { 'class': 'pdtag', text: tag }), el, u].filter(Boolean))); };
  var removed = function (after) {
    (gone[after] || []).forEach(function (p) {
      if (!p.t.trim()) return;
      row('del', 'removed', diffEl([['-', p.t]], 'both'), undo(function (l) {
        var k = after ? l.findIndex(function (x) { return x.id === after; }) + 1 : 0;
        l.splice(k, 0, { id: p.id, t: p.t });
        return l;
      }));
    });
  };
  removed('');
  B.forEach(function (p) {
    var o = inA[p.id];
    if (!o) {
      if (p.t.trim()) row('add', 'added', diffEl([['+', p.t]], 'both'), undo(function (l) {
        return l.filter(function (x) { return x.id !== p.id; });
      }));
    }
    else if (o.t !== p.t) row('chg', 'changed', diffEl(lineDiff(o.t, p.t), 'both'), undo(function (l) {
      l.forEach(function (x) { if (x.id === p.id) x.t = o.t; });
      return l;
    }));
    removed(p.id);
  });
  return wrap;
}
