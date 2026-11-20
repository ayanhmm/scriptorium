const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const boardOrder = () => qa('#boardView .bflow .bcard').map(c => c.getAttribute('data-mid') + ':' + c.getAttribute('data-sid'));
const scriptOrder = () => qa('#dBody .ncard.wr').map(c => c.getAttribute('data-mid') + ':' + c.getAttribute('data-sid'));

await wait(300);
const reading = T.reading();
ck('reading order to start with', !T.story() && same(T.order(), reading) && reading.length === 6);
window.__tlMenu('board'); await wait(400);
ck('reading order: the board has a column per chapter, no flow', qa('#boardView .bcol').length === 8 && !q('#boardView .bflow') && q('#bOrder').textContent === 'Reading order');

q('#bOrder').click(); await wait(500);
const chrono = T.order();
ck('this story really differs between the two orders', !same(chrono, reading));
ck('chronological order on the board: one flow of cards, no chapter columns', !!q('#boardView .bflow') && qa('#boardView .bcol').length === 0 && q('#bOrder').textContent === 'Chronological order' && q('#bOrder').getAttribute('aria-pressed') === 'true');
ck('the board shows the scenes in chronological order', same(boardOrder(), chrono));
ck('every card is numbered 1, 2, 3… in order, and says which chapter it is in', same(qa('#boardView .bflow .bnum').map(e => e.textContent), ['1', '2', '3', '4', '5', '6']) && qa('#boardView .bflow .bcw').length === 6 && qa('#boardView .bflow .bcw').every(e => /^Chapter \d+/.test(e.textContent)));
ck('every card shows when it happens, and the times never go down along the flow', (ts => ts.length === 6 && ts.every(Number.isFinite) && ts.every((t, i) => i === 0 || t >= ts[i - 1]))(qa('#boardView .bflow .btime').map(e => parseFloat(e.textContent))));
{ const hs = qa('#boardView .bflow .bcard').map(c => Math.round(c.offsetHeight)); ck('all the cards in the flow are the same height, whatever each one holds', hs.length === 6 && new Set(hs).size === 1 && hs[0] > 40); }
ck('the heading and the subheading of a card do not overlap', qa('#boardView .bflow .bcard').every(c => { const a = c.querySelector('.bcw'), b = c.querySelector('.ssub'); return !b || a.getBoundingClientRect().bottom <= b.getBoundingClientRect().top + 0.5; }));
ck('the chart follows the same setting: its columns are the same scenes in the same order', same(T.cols(), chrono) && q('#storyBtn').textContent === 'Chronological order');

window.__tlMenu('writing'); await wait(500);
ck('the writing desk follows it: its order box says chronological', q('#wrOrder').value === 'chrono');
q('#wrAll').click(); await wait(600);
ck('the whole script is in the same chronological order', same(scriptOrder(), chrono));
q('#wrOrder').value = 'read'; q('#wrOrder').dispatchEvent(new Event('change', { bubbles: true })); await wait(600);
ck('changing the order on the writing desk changes it everywhere: reading order again', !T.story() && same(scriptOrder(), reading) && T.cols().length === 8 && q('#storyBtn').textContent === 'Reading order');
window.__tlMenu('writing'); await wait(500);   // leave the writing desk
window.__tlMenu('board'); await wait(500);
ck('and the scenes board is back to chapter columns', qa('#boardView .bcol').length === 8 && !q('#boardView .bflow'));

q('#bOrder').click(); await wait(500);
const before = boardOrder(), cs = qa('#boardView .bflow .bcard'), a = cs[0], z = cs[cs.length - 1];
const r0 = a.getBoundingClientRect(), r1 = z.getBoundingClientRect(), pe = (t, x, y) => new PointerEvent(t, { bubbles: true, clientX: x, clientY: y, button: 0, pointerId: 1 });
a.dispatchEvent(pe('pointerdown', r0.left + 10, r0.top + 10)); a.dispatchEvent(pe('pointermove', r0.left + 40, r0.top + 40)); a.dispatchEvent(pe('pointermove', r1.right + 6, r1.bottom + 6)); a.dispatchEvent(pe('pointerup', r1.right + 6, r1.bottom + 6)); await wait(600);
const after = boardOrder(), id0 = before[0];
ck('dragging the first card to the end of the flow moves that scene to the end of the story', after[after.length - 1] === id0 && same(after.slice(0, -1), before.slice(1)));
ck('the order everywhere follows that change', same(T.order(), after) && same(T.cols(), after));
q('#bOrder').click(); await wait(400);
ck('switching back to reading order brings the chapter columns back', qa('#boardView .bcol').length === 8 && !T.story());
note();
