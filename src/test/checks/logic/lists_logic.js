// Item 4: where a long list is cut (after its 10th line), and how fast dragging near its edge scrolls it.
module.exports = (load) => {
  const L = load('static/page/js/shell/long-lists.js', ['CAP_ROWS', 'capLineBottom', 'capEdgeStep']), c = {};
  const rows = (n, h, perLine) => Array.from({ length: n }, (_, i) => { const t = Math.floor(i / (perLine || 1)) * h; return { top: t, bottom: t + h }; });
  c['the cut is at 10 rows'] = L.CAP_ROWS === 10;
  c['10 rows or fewer are not cut'] = L.capLineBottom(rows(10, 24), 10) === 0 && L.capLineBottom(rows(3, 24), 10) === 0;
  c['11 rows are cut after the 10th'] = L.capLineBottom(rows(11, 24), 10) === 240;
  c['a grid counts its lines, not its cells: 3 a line, 30 cells = 10 lines, not cut'] = L.capLineBottom(rows(30, 20, 3), 10) === 0;
  c['a grid of 31 cells, 3 a line, is cut after its 10th line'] = L.capLineBottom(rows(31, 20, 3), 10) === 200;
  c['rows of different heights: the cut is at the 10th row\'s bottom'] = L.capLineBottom([{ top: 0, bottom: 40 }].concat(rows(12, 20).map((r) => ({ top: r.top + 40, bottom: r.bottom + 40 }))), 10) === 220;
  c['hidden rows (no height) do not count'] = L.capLineBottom(rows(11, 24).concat([{ top: 0, bottom: 0 }]), 10) === 240 && L.capLineBottom(rows(10, 24).concat([{ top: 300, bottom: 300 }]), 10) === 0;
  const box = { top: 100, bottom: 340 };
  c['dragging in the middle of a list does not scroll it'] = L.capEdgeStep(box, 220) === 0;
  c['near the bottom edge it scrolls down'] = L.capEdgeStep(box, 335) > 0;
  c['near the top edge it scrolls up'] = L.capEdgeStep(box, 104) < 0;
  c['closer to the edge scrolls faster'] = L.capEdgeStep(box, 338) > L.capEdgeStep(box, 320) && L.capEdgeStep(box, 101) < L.capEdgeStep(box, 120);
  c['outside the list it does not scroll'] = L.capEdgeStep(box, 90) === 0 && L.capEdgeStep(box, 360) === 0;
  return c;
};
