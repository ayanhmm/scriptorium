// Clip 2: every scene its own column, then the order things happen.
const D = T.data(); const sc = Object.values(D.details['episode:m1'].scenes)[0]; sc[1].t = 5; T.flush();   // the second scene of chapter 1 happens much later
caption('One column for each chapter, in reading order'); await frame(9);
caption('Tick "Split scene wise": every scene gets its own column'); await press(q('#splitLbl'), () => q('#splitChk').click(), 3); await wait(300); await frame(10);
caption('A chapter’s scenes always stay together'); await frame(8);
caption('Or switch to the order things happen'); await press(q('#storyBtn'), () => q('#storyBtn').click(), 3); await wait(300); await frame(10);
caption('Drag a scene along the top to change when it happens'); await frame(12);
return JSON.stringify({ frames: N });
