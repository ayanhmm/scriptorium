// Clip 5: search everything.
caption('Search names, scenes, dialogue and notes'); await frame(8);
window.__tlMenu('search'); await wait(400); const inp = q('#searchIn'); await frame(4);
for (const w of ['c', 'co', 'com', 'comp', 'compa', 'compas', 'compass']) { inp.value = w; inp.dispatchEvent(new Event('input', { bubbles: true })); await wait(250); await frame(w.length < 7 ? 2 : 1); }
caption('Results from the whole story, as you type'); await frame(16);
return JSON.stringify({ frames: N });
