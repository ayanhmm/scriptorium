/* ---------- geometry ---------- */
var BAND = [], GONE = null, TOTAL_H = 0, TOP = 60, LEFT = 150, FLATT = false;   // FLATT: the chapter names are written straight, on up to three lines
function layoutChart() {
  var maxP = 0; PLACES.forEach(function (p) { maxP = Math.max(maxP, p.name.length); });
  var anyPG = PLACES.some(function (p) { return p.group && GBY[p.group]; });
  LEFT = UI.placesFold ? 40 : G.leftW ? G.leftW : clamp(maxP * 7 + 40 + (anyPG ? 18 : 0), 158, 320);
  if (G.auto) { G.colW = 64; G.slotH = 11; if (M && plot.clientWidth) G.colW = clamp(Math.floor((plot.clientWidth - LEFT - 42) / M), 64, 190); }
  FLATT = !SPLITV && G.colW >= 92;
  var maxT = 0, lines = 1; MOM.forEach(function (m) {
    maxT = Math.max(maxT, (m.title || '').length, (m.chap || '').length);
    if (FLATT) lines = Math.max(lines, wrapText(m.title || '', G.colW - 16, 12, 3).length);
  });
  TOP = G.topH ? G.topH : !M ? 58 : FLATT ? 34 + lines * 15 : clamp(26 + 0.82 * Math.min(maxT * 6.2, 190), 58, 220);
  ARCH = (COLMAP ? 0 : ((APP && S.edit && M) || ARCI.length || SUBI.length) ? 2 * ARC_H : 0); TOP += ARCH;
  if (G.auto && M && plot.clientHeight) {   // rows a little taller when there is room
    var slots = 0; PLACES.forEach(function (p, i) { slots += Math.max(1, VISITORS[i].length); });
    G.slotH = clamp(Math.floor((plot.clientHeight - TOP - G.goneH - 64 - PLACES.length * 2 * G.padY) / Math.max(slots, 1) * 10) / 10, 11, 17);
  }
  var y = TOP; BAND = [];
  PLACES.forEach(function (p, i) { var K = Math.max(1, VISITORS[i].length), hh = K * G.slotH + 2 * G.padY; BAND.push({ y0: y, h: hh, K: K }); y += hh; });
  GONE = { y0: y, h: G.goneH }; TOTAL_H = y + G.goneH + G.bottom;
}
function X(t) { return LEFT + t * G.colW + G.colW / 2; }
function yOf(ri, id) { var b = BAND[ri], s = SLOT[ri][id]; return b.y0 + G.padY + (s === undefined ? (b.K - 1) / 2 : s) * G.slotH + G.slotH / 2; }
var CELLM = {}, EXPLODED = new Set(), FANBOX = {}, fanTimer = null, fanTimerCk = '';   // EXPLODED: shared cells currently fanned out (while the pointer is on them)
var mctx = document.createElement('canvas').getContext('2d'), mcache = {};
function textW(s, px) {
  var k = px + '|' + s;
  if (mcache[k] === undefined) {
    mctx.font = px + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    mcache[k] = mctx.measureText(s).width;
  } return mcache[k];
}
function wrapText(s, w, px, most) {   // the words of s on at most `most` lines of width w; the last one is cut with … when more is left
  var out = [], cur = '', words = String(s).split(/\s+/).filter(Boolean);
  for (var i = 0; i < words.length; i++) {
    var next = cur ? cur + ' ' + words[i] : words[i];
    if (cur && textW(next, px) > w) {
      if (out.length === most - 1) { cur = words.slice(i - cur.split(' ').length).join(' '); break; }
      out.push(cur); cur = words[i];
    } else cur = next;
  }
  if (cur) out.push(cur);
  return out.map(function (l) { return textW(l, px) > w ? fitText(l, w, px) || l.slice(0, 1) : l; });
}
function hashOf(s) { var h0 = 7; for (var i = 0; i < s.length; i++) h0 = (h0 * 31 + s.charCodeAt(i)) >>> 0; return h0; }
function computeCells() {
  CELLM = {};
  ORDER.forEach(function (e) {
    if (!isVisible(e)) return;
    var arr = posOf(e);
    for (var t = 0; t < M; t++) {
      var p = arr[t], ri = p ? PIDX[p] : undefined;
      if (ri === undefined) continue;
      var k = ri + '|' + t;
      (CELLM[k] = CELLM[k] || []).push(e.id);
    }
  });
}
function memAt(ri, t) { return CELLM[ri + '|' + t] || []; }
function yAt(id, ri, t) {   // people in the same cell are drawn at one shared height: their lines meet
  var m = memAt(ri, t); if (m.length < 2) return yOf(ri, id);
  var s = 0; m.forEach(function (x) { s += yOf(ri, x); }); return s / m.length;
}
function markR() { return clamp(G.slotH * 0.32, 2.6, 4.8); }

