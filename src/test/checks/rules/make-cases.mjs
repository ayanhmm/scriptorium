// Writes what the page's rules answer for many invented stories, one case a line, for the Java test group story_rules to compare with.
//   node src/test/checks/rules/make-cases.mjs <file> [stories] [first seed] [long]      (long: stories past every limit; large, so not kept)
// The kept file, src/test/resources/rules/cases.jsonl, is made with 6 stories from seed 1. It stays true once the page's own rules are gone: change it by hand from then on.
import fs from 'node:fs';
import { pageRules } from './page-rules.mjs';
import { chance, changed, long, spoil, story } from './vary.mjs';

const [file, count = 6, first = 1, size] = process.argv.slice(2), page = pageRules(), out = fs.openSync(file, 'w');
const put = c => fs.writeSync(out, JSON.stringify(c) + '\n'), parsed = files => Object.fromEntries(Object.entries(files).map(([p, t]) => [p, JSON.parse(t)]));
const LISTS = ['moments', 'entities', 'weapons', 'places'];   // (an empty text instead of a thing)
let cases = 0, skipped = 0;
for (let seed = +first; seed < +first + +count; seed++) {
  const r = chance(seed), limits = r.is(0.2) ? [2, 40, 2, 20] : [60, 400000, 200, 100000], d = size === 'long' ? long(r) : story(r);
  for (let i = 0; i < 3; i++) {   // as it is, then with things wrong in it
    const s = i ? spoil(r, structuredClone(d), r.n(3) + 1) : d, a = page.check(s, limits);
    if (a.bug || LISTS.some(l => Array.isArray(s[l]) && s[l].includes(''))) { skipped++; continue; }   // (the page trips over it, or names the wrong reason: nothing to be the same as)
    put({ seed, kind: 'check', limits, story: s, answer: a }); cases++;
  }
  const good = page.check(d, [60, 400000, 200, 100000]);
  if (good.error) continue;
  const base = page.split(good.story, {}), one = page.split(changed(r, good.story), parsed(base)), other = page.split(changed(r, good.story), parsed(r.is(0.8) ? base : {}));
  put({ seed, kind: 'split', story: good.story, before: {}, answer: base });
  const mine = changed(r, good.story);
  put({ seed, kind: 'split', story: mine, before: parsed(base), answer: page.split(mine, parsed(base)) });
  put({ seed, kind: 'join', pieces: parsed(one), answer: page.join(parsed(one)) });
  cases += 3;
  for (const p of new Set([...Object.keys(base), ...Object.keys(one), ...Object.keys(other)])) {
    const [b, t, o] = [base, one, other].map(x => x[p] === undefined ? null : JSON.parse(x[p]));
    if (JSON.stringify(b) === JSON.stringify(t) && JSON.stringify(b) === JSON.stringify(o)) continue;
    put({ seed, kind: 'merge', piece: p, base: b, theirs: t, ours: o, answer: page.merge(p, b, t, o) }); cases++;
  }
}
fs.closeSync(out);
console.log(cases + ' cases; ' + skipped + ' left out (the page has no sound answer)');
