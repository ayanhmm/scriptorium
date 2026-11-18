// Clip 4: the writing desk.
window.__tlMenu('writing'); await wait(700);
caption('The writing desk: one scene at a time'); await frame(10);
caption('Show the entire script on one page'); await press(q('#wrAll').parentElement, () => q('#wrAll').click(), 3); await wait(500); await frame(10);
const heads = qa('.wrChapHead');
if (heads[1]) { caption('Chapters and scenes fold like dropdowns'); await press(heads[1], () => heads[1].click(), 3); await wait(300); await frame(8); }
caption('Zoom the text to suit you'); window.__tlMenu('zoomin'); await wait(300); await frame(4); window.__tlMenu('zoomin'); await wait(300); await frame(10);
return JSON.stringify({ frames: N });
