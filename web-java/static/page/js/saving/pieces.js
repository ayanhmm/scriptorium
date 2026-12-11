/* ---------- editing: history, saving ---------- */
/* ---------- how a story is kept on disk (layout 4) ----------
   A story is a set of small JSON files, each about one thing, so that several people sharing a story folder rarely touch the same file, and a save writes only what changed:
   data.json (the title and settings); index/chapters.json, index/cast.json, index/places.json, index/belongings.json, index/storylines.json, index/links.json, index/maps.json (maps and your own pieces for them);
   chart/<chapter>.json (the positions in one chapter); entries/<kind>--<id>.json (one chapter, character, belonging or location: its scenes' titles, status, place, storylines,
   time, a word count and a preview; its notes' titles; pictures; appearances); bodies/<kind>--<id>.json (its text); snaps/<kind>--<id>.json (its scenes' snapshots).
   Each file saved says who saved it and when (_by, _at). Before a file is written it is checked: if someone else changed it since it was read, the two changes are merged item by
   item, and only a field you both changed is a conflict, which you settle. Undo history keeps the same pieces (sharing the text of every piece a step did not touch), and is
   rebased when someone else's change is merged in, so undo takes back only your own changes. */
function areas() { return [['index/chapters.json', ['moments', 'arcs', 'subarcs']], ['index/cast.json', ['groups', 'entities']], ['index/places.json', ['places']], ['index/belongings.json', ['weapons']], ['index/storylines.json', ['plotlines']], ['index/links.json', ['links', 'relations', 'relpos']], ['index/maps.json', ['maps', 'mapPieces']]]; }
function pieceName(key) {
  var i = key.indexOf(':'), id = key.slice(i + 1);
  var enc = /^[A-Za-z0-9_-]{1,20}$/.test(id) ? id : encodeURIComponent(id).replace(/[!'()*~.]/g, function (c) { return '%' + c.charCodeAt(0).toString(16).toUpperCase(); });
  // too long for a file name once encoded (a name in Devanagari or Cyrillic grows 6 to 9 times): named by its fingerprint instead ("x." never starts an encoded name)
  if (enc.length > 180) {   // (its own small hash, FNV-1a twice: fingerprint() is not ready yet while the story is first put together)
    var a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
    for (var j = 0; j < id.length; j++) { var c = id.charCodeAt(j); a = Math.imul(a ^ c, 0x01000193) >>> 0; b = Math.imul(b ^ c, 0x01000193 + 0x1000) >>> 0; }
    enc = 'x.' + ('0000000' + a.toString(16)).slice(-8) + ('0000000' + b.toString(16)).slice(-8);
  }
  return key.slice(0, i) + '--' + enc + '.json';
}
function toPieces(doc, cache) {   // a whole story -> { path: object }. cache: put each scene's word count and preview in its entries/ file (what is written to disk)
  var out = {}, used = { details: 1, keys: 1, wkeys: 1, meta: 1, version: 1 }, m0 = doc.meta || {}, data = { version: doc.version, meta: { layout: 4 } };
  ['id', 'title', 'source'].forEach(function (f) { if (m0[f] !== undefined && m0[f] !== '') data.meta[f] = m0[f]; });
  areas().forEach(function (a) { var o = {}; a[1].forEach(function (f) { used[f] = 1; if (doc[f] !== undefined) o[f] = doc[f]; }); out[a[0]] = o; });
  if (!(doc.maps && doc.maps.length) && !(doc.mapPieces && doc.mapPieces.length) && (SAVED || {})['index/maps.json'] === undefined && (STAMPS || {})['index/maps.json'] === undefined) delete out['index/maps.json'];   // a story with no maps gets no maps file (only one that has, or had, a map keeps it); (SAVED and STAMPS are filled in later, as the page opens)
  Object.keys(doc).forEach(function (f) { if (!used[f]) data[f] = doc[f]; });
  out['data.json'] = data;
  var ch = {}, chart = function (m) {
    var p = 'chart/' + (typeof m === 'string' && /^[A-Za-z0-9_-]{1,20}$/.test(m) ? m : '_') + '.json';
    return ch[p] || (ch[p] = { keys: [], wkeys: [] });
  };
  (doc.keys || []).forEach(function (k) { chart(k.m).keys.push(k); }); (doc.wkeys || []).forEach(function (k) { chart(k.m).wkeys.push(k); });
  Object.keys(ch).forEach(function (p) { out[p] = ch[p]; });
  var det = doc.details || {};
  Object.keys(det).forEach(function (k) {
    var e = det[k] || {}, m = { key: k }, txt = Object.assign({}, e.text || {}), body, sn = { key: k, scenes: {} }, hasBody, hasSnaps = false, nm = pieceName(k), unreadB = BODY_LOADED[k] === false, unreadS = SNAPS_LOADED[k] === false, cc = SCACHE[k] || {};
    delete txt.__unloaded;
    Object.keys(txt).forEach(function (tid) { txt[tid] = paraList(txt[tid], PARAS[k + '|t|' + tid]); });
    body = { key: k, text: txt, notes: {}, scenes: {} };
    hasBody = Object.keys(txt).length > 0;
    Object.keys(e).forEach(function (f) { if (f !== 'text' && f !== 'notes' && f !== 'scenes') m[f] = e[f]; });
    m.notes = (e.notes || []).map(function (n) {
      var o = {};
      Object.keys(n).forEach(function (f) { if (f !== 'text' && f !== 'comments') o[f] = n[f]; });
      var nb = { text: paraList(n.text || '', PARAS[k + '|n|' + n.id]) };
      if (n.comments) nb.comments = n.comments;
      body.notes[n.id] = nb;
      hasBody = true;
      return o;
    });
    m.scenes = {};
    Object.keys(e.scenes || {}).forEach(function (tid) {
      m.scenes[tid] = (e.scenes[tid] || []).map(function (sc) {
        var o = {}; Object.keys(sc).forEach(function (f) { if (f !== 'text' && f !== 'snaps' && f !== 'words' && f !== 'preview') o[f] = sc[f]; });
        if (cache) {
          var cv = unreadB && cc[tid] && cc[tid][sc.id];
          o.words = cv ? cv.words : wordCount(sc.text || '');
          o.preview = cv ? cv.preview : sceneSnippet(sc).slice(0, 300);
        }
        (body.scenes[tid] = body.scenes[tid] || {})[sc.id] = paraList(sc.text || '', PARAS[k + '|s|' + tid + '|' + sc.id]); hasBody = true;
        if (sc.snaps && sc.snaps.length) { (sn.scenes[tid] = sn.scenes[tid] || {})[sc.id] = sc.snaps; hasSnaps = true; }
        return o;
      });
    });
    out['entries/' + nm] = m;
    if (hasBody && !unreadB) out['bodies/' + nm] = body;   // not read yet: left as it is on disk
    if (hasSnaps && !unreadS) out['snaps/' + nm] = sn;
  });
  return out;
}
function fromPieces(pcs) {   // { path: object } -> the whole story (the shape the page works on, and a backup is written in). The objects are used, not copied.
  var data = pcs['data.json'] || {}, doc = {}, det = {};
  Object.keys(data).forEach(function (f) { if (!META_F[f]) doc[f] = data[f]; });
  doc.meta = Object.assign({}, data.meta || {}); delete doc.meta.layout;
  areas().forEach(function (a) { var o = pcs[a[0]] || {}; a[1].forEach(function (f) { if (o[f] !== undefined) doc[f] = o[f]; }); });
  ['moments', 'groups', 'entities', 'places', 'weapons', 'plotlines'].forEach(function (f) { if (!Array.isArray(doc[f])) doc[f] = []; });
  var order = {}; doc.moments.forEach(function (m, i) { order['chart/' + m.id + '.json'] = i; });
  doc.keys = []; doc.wkeys = [];
  Object.keys(pcs).filter(function (p) { return p.indexOf('chart/') === 0; }).sort(function (a, b) {
    var x = order[a] === undefined ? 1e9 : order[a], y = order[b] === undefined ? 1e9 : order[b];
    return x - y || (a < b ? -1 : a > b ? 1 : 0);
  })
    .forEach(function (p) { doc.keys = doc.keys.concat(pcs[p].keys || []); doc.wkeys = doc.wkeys.concat(pcs[p].wkeys || []); });
  Object.keys(pcs).forEach(function (p) {
    if (p.indexOf('entries/') === 0 && typeof pcs[p].key === 'string' && KEY_OK.test(pcs[p].key)) {
      var e = {};
      Object.keys(pcs[p]).forEach(function (f) { if (f !== 'key' && !META_F[f]) e[f] = pcs[p][f]; });
      det[pcs[p].key] = e;
    }
  });
  Object.keys(pcs).forEach(function (p) {
    var o = pcs[p]; if (typeof o.key !== 'string' || !KEY_OK.test(o.key)) return; var e = det[o.key] || (det[o.key] = {});
    if (p.indexOf('bodies/') === 0) {
      applyBody(e, o, o.key);
    } else if (p.indexOf('snaps/') === 0) applySnaps(e, o);
  });
  Object.keys(det).forEach(function (k) {
    var e = det[k], unread = BODY_LOADED[k] === false && !pcs['bodies/' + pieceName(k)];
    if (!e.text) e.text = {}; if (unread) e.text.__unloaded = 'x';   // not read yet: a marker, so it is never mistaken for an empty entry (it is never written)
    (e.notes || []).forEach(function (n) { if (typeof n.text !== 'string') n.text = ''; });
    entryScenes(e, function (sc, tid) {
      if (unread && typeof sc.words === 'number') ((SCACHE[k] = SCACHE[k] || {})[tid] = SCACHE[k][tid] || {})[sc.id] = { words: sc.words, preview: sc.preview || '' };
      delete sc.words;
      delete sc.preview;
      if (typeof sc.text !== 'string') sc.text = '';
    });
  });
  doc.details = det; return doc;
}
function parsePieces(texts) { var o = {}; Object.keys(texts).forEach(function (p) { o[p] = JSON.parse(texts[p]); }); return o; }
