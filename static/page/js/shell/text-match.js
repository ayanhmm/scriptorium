/* ---------- the page's one search by letters: accents and capitals aside, every word typed somewhere in the text. Used by the searchable drop-downs, the ⌘K box and the connections page's Add menu. ---------- */
var FOLD_MORE = { 'ø': 'o', 'æ': 'ae', 'œ': 'oe', 'ß': 'ss', 'đ': 'd', 'ł': 'l', 'ı': 'i', 'þ': 'th', 'ð': 'd' };
function foldText(s) {   // lower case without accents: "Élise" → "elise" (pure: checked under node)
  return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[øæœßđłıþð]/g, function (c) { return FOLD_MORE[c]; });
}
function textMatches(q, text) {   // every word typed is somewhere in the text, accents and capitals aside
  var t = foldText(text);
  return foldText(q).split(/\s+/).filter(Boolean).every(function (w) { return t.indexOf(w) >= 0; });
}
