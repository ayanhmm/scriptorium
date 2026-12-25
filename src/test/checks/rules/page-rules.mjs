// The page's own rules (checking, splitting, merging), run outside a browser: the page's files as they are, nothing copied.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const APP = path.resolve(HERE, '../../../..');
const FILES = ['core/validation.js', 'core/arcs.js', 'checks/limits.js', 'checks/story-checks.js', 'checks/map-checks.js', 'merging/paragraphs.js', 'merging/merge.js', 'saving/pieces.js', 'text/markup.js', 'scenes/helpers.js'];

export function pageRules() {
  const js = f => fs.readFileSync(path.join(APP, 'static/page/js', f), 'utf8');
  const lines = (f, re) => js(f).split('\n').filter(l => re.test(l)).join('\n');
  const parts = [lines('core/opening.js', /^var (META_F|BODY_LOADED|KEY_OK) =/), lines('core/opening.js', /^function clamp\(/), 'var SAVED = {}, STAMPS = {}, D = null;'];
  const code = js('details/appears.js'), at = code.indexOf('function entryScenes(');
  parts.push(code.slice(at, code.indexOf('\n}', at) + 2), ...FILES.map(js));
  const box = vm.createContext({ console });
  vm.runInContext(parts.join('\n') + `
    function __limits(l) { MAX_SCENES = l[0]; MAX_TEXT = l[1]; MAX_NOTES = l[2]; MAX_NOTE = l[3]; }
    function __check(json, limits) { __limits(limits); var cuts = []; try { return { story: validateData(JSON.parse(json), cuts), cuts: cuts }; } catch (e) { if (e.name === 'ReferenceError') throw e; return { error: e.message, bug: e.name !== 'Error' }; } }
    function __split(story, before) { PARAS = {}; SAVED = before; Object.keys(before).forEach(function (p) { if (p.indexOf('bodies/') === 0) recordParas(bodyUp(before[p])); }); var o = toPieces(story, true), r = {}; Object.keys(o).forEach(function (p) { r[p] = JSON.stringify(o[p], null, 1); }); return r; }
    function __join(pieces) { return fromPieces(pieces); }
    function __merge(p, b, t, o) { var issues = []; var m = mergePiece(p, b, t, o, issues, 'Asha'), r = { merged: m === undefined ? null : m, issues: issues.map(function (i) { return { path: i.path, mine: i.mine, theirs: i.theirs }; }) };
      r = JSON.parse(JSON.stringify(r)); r.chosen = m && JSON.parse(JSON.stringify(m)); JSON.parse(JSON.stringify(r.issues)).forEach(function (i) { if (r.chosen && i.path.length) setAt(r.chosen, i.path, i.theirs); }); return r; }`, box);
  // everything goes in and out as text, so nothing is shared between the page's side and this one
  const call = (f, ...a) => JSON.parse(vm.runInContext(`JSON.stringify(${f}(${a.map(x => JSON.stringify(x === undefined ? null : x)).join(', ')}))`, box));
  return {
    check: (story, limits) => call('__check', JSON.stringify(story), limits),
    split: (story, before) => call('__split', story, before),
    join: pieces => call('__join', pieces),
    merge: (p, b, t, o) => call('__merge', p, b, t, o),
  };
}
