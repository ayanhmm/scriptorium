// Clip 1: place people on the chart. Starts from the empty example story.
caption('Start with an empty chart: places down the side, chapters across the top'); await frame(9);
caption('Turn on Edit'); await press(q('#editBtn2'), () => q('#editBtn2').click());
const pick = async n => { caption('Pick a character in the Cast list'); await press(castRow(n), () => castRow(n).click()); closeDetail(); await wait(250); await frame(2); };
const cells = [[0, 0], [2, 1], [4, 2], [6, 3]];
await pick(T.data().entities[0].name);
caption('Then click the chart to say where they are, chapter by chapter');
for (const [t, ri] of cells) { const p = T.cell(t, ri); await glide(p.x, p.y, 5); ripple(p.x, p.y); clickAt(p.x, p.y); await wait(400); await frame(2); unripple(); }
await pick(T.data().entities[2].name);
caption('Add another character the same way');
for (const [t, ri] of [[1, 3], [3, 2], [5, 1], [7, 0]]) { const p = T.cell(t, ri); await glide(p.x, p.y, 5); ripple(p.x, p.y); clickAt(p.x, p.y); await wait(400); await frame(2); unripple(); }
caption('Every line shows who is where, when'); await frame(16);
return JSON.stringify({ frames: N });
