// What a save would have to cut (every limit validateData applies): [plain sentence], empty when everything fits
function textCuts(doc) { var c = []; validateData(doc, c); return c; }
// room for one more side note on this entry? Says so when there is not
function roomForNote(e) {
  if (((e && e.notes) || []).length < MAX_NOTES) return true;
  toast('One entry holds at most ' + MAX_NOTES + ' side notes.');
  return false;
}
// room for one more scene in this list? Says so when there is not
function roomForScene(list) {
  if ((list || []).length < MAX_SCENES) return true;
  toast('A chapter holds at most ' + MAX_SCENES + ' scenes. Join two, or move some to another chapter.');
  return false;
}
var KINDS = ['char', 'weapon', 'place'];

